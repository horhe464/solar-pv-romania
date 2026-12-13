from __future__ import annotations

import ctypes
import gc
import json
import math
import os
import sys
import tempfile
import threading
from collections import OrderedDict
from contextlib import ExitStack
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
from rasterio.crs import CRS
from rasterio.transform import Affine
from rasterio.warp import transform as rio_transform
from rasterio.windows import Window

from scoring import (
    BOUNDARIES_DIR,
    CRITERIA_KEYS,
    PRECOMPUTED_DIR,
    SOLAR_AHP_WEIGHTS,
    PrecomputedBundle,
    compute_wlc_fast,
    export_geotiff_bytes,
    list_available_counties,
    load_bundle,
    summarize_by_zone_fast,
    summarize_classes_fast,
)

from .raster_render import DisplayGrid, build_display_grid, build_display_grid_from_dir
from .schemas import (
    AnalyzeResponse,
    ClassRow,
    KpiSummary,
    PixelCriterionDetail,
    PixelInspectResponse,
    ZoneRow,
)


def _is_low_memory_mode() -> bool:
    return os.environ.get("LOW_MEMORY", "0").strip().lower() in ("1", "true", "yes")


if _is_low_memory_mode():
    os.environ.setdefault("GDAL_CACHEMAX", "16")
    os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")


_LIBC = None
if sys.platform.startswith("linux"):
    try:
        _LIBC = ctypes.CDLL("libc.so.6")
    except OSError:
        _LIBC = None


def _release_memory() -> None:
    """Force Python GC and ask glibc on Linux to return freed heap pages to the OS."""
    gc.collect()
    if _LIBC is not None:
        try:
            _LIBC.malloc_trim(0)
        except Exception:
            pass


def _scope_base_dir(scope: str) -> Path:
    if scope == "national":
        return PRECOMPUTED_DIR / "national_100m"
    return PRECOMPUTED_DIR / "counties_30m" / scope


def normalize_weights(weights: dict[str, float] | None) -> dict[str, float]:
    if not weights:
        return dict(SOLAR_AHP_WEIGHTS)
    cleaned: dict[str, float] = {}
    for k in CRITERIA_KEYS:
        val = float(weights.get(k, SOLAR_AHP_WEIGHTS[k]))
        cleaned[k] = max(0.0, val)
    total = sum(cleaned.values())
    if total <= 0.0:
        return dict(SOLAR_AHP_WEIGHTS)
    return {k: v / total for k, v in cleaned.items()}


def weights_cache_key(norm_weights: dict[str, float]) -> tuple[tuple[str, float], ...]:
    return tuple((k, round(float(norm_weights[k]), 6)) for k in CRITERIA_KEYS)


@dataclass
class ScopeContext:
    scope: str
    base_dir: Path
    display_grid: DisplayGrid
    bundle: PrecomputedBundle | None
    shape: tuple[int, int]
    transform: Affine
    crs: CRS
    pixel_ha: float
    inside_pixel_count: int
    has_county_id: bool


class AppState:
    """Thread-safe GIS data manager with full in-memory mode and LOW_MEMORY streaming mode (<=512MB)."""

    def __init__(self, max_county_bundles: int = 3, max_analysis_cache: int = 16) -> None:
        self._lock = threading.RLock()
        self.low_memory = _is_low_memory_mode()
        self._max_county_bundles = 1 if self.low_memory else max_county_bundles
        self._max_analysis_cache = 8 if self.low_memory else max_analysis_cache

        self._initialized = False
        self.available_counties: list[str] = []
        self.counties_gdf: gpd.GeoDataFrame | None = None
        self.uats_gdf: gpd.GeoDataFrame | None = None
        self.baseline_30m_by_mn: dict[str, dict[str, float | None]] = {}

        self.county_by_idx: dict[int, dict[str, Any]] = {}
        self.county_by_mn: dict[str, dict[str, Any]] = {}
        self.uat_by_idx: dict[int, dict[str, Any]] = {}
        self.county_bboxes: dict[int, list[float]] = {}
        self.uat_bboxes: dict[int, list[float]] = {}

        self._national_ctx: ScopeContext | None = None
        self._county_ctxs: OrderedDict[str, ScopeContext] = OrderedDict()
        self._boundaries_geojson_cache: OrderedDict[str, dict[str, Any]] = OrderedDict()
        self._analysis_cache: OrderedDict[tuple[str, tuple[tuple[str, float], ...]], AnalyzeResponse] = OrderedDict()
        self._wlc_cache: OrderedDict[tuple[str, tuple[tuple[str, float], ...]], np.ndarray] = OrderedDict()

    def ensure_loaded(self) -> None:
        if self._initialized:
            return
        with self._lock:
            if self._initialized:
                return

            self.available_counties = list_available_counties()
            counties_path = BOUNDARIES_DIR / "counties_wgs84.gpkg"
            uats_path = BOUNDARIES_DIR / "uat_wgs84.gpkg"

            if not counties_path.exists() or not uats_path.exists():
                raise FileNotFoundError(
                    f"Boundary files missing in {BOUNDARIES_DIR}. Run pipeline.build_romania_cache first."
                )

            counties = gpd.read_file(counties_path)
            uats = gpd.read_file(uats_path)
            if counties.crs is not None and counties.crs.to_epsg() != 4326:
                counties = counties.to_crs(4326)
            if uats.crs is not None and uats.crs.to_epsg() != 4326:
                uats = uats.to_crs(4326)

            self.counties_gdf = counties
            self.uats_gdf = uats

            c_bounds = counties.geometry.bounds
            for idx, row in counties.iterrows():
                c_id = int(row["county_idx"])
                mn = str(row["mnemonic"])
                b = c_bounds.loc[idx]
                bbox = [
                    round(float(b["minx"]), 5),
                    round(float(b["miny"]), 5),
                    round(float(b["maxx"]), 5),
                    round(float(b["maxy"]), 5),
                ]
                self.county_bboxes[c_id] = bbox
                rec = {
                    "county_idx": c_id,
                    "mnemonic": mn,
                    "name": str(row["name"]),
                    "region": str(row["region"]),
                    "bbox": bbox,
                }
                self.county_by_idx[c_id] = rec
                self.county_by_mn[mn] = rec

            u_bounds = uats.geometry.bounds
            for idx, row in uats.iterrows():
                u_id = int(row["uat_idx"])
                b = u_bounds.loc[idx]
                bbox = [
                    round(float(b["minx"]), 5),
                    round(float(b["miny"]), 5),
                    round(float(b["maxx"]), 5),
                    round(float(b["maxy"]), 5),
                ]
                self.uat_bboxes[u_id] = bbox
                self.uat_by_idx[u_id] = {
                    "uat_idx": u_id,
                    "name": str(row["name"]),
                    "uat_type": str(row["uat_type"]),
                    "county": str(row["county"]),
                    "countyMn": str(row["countyMn"]),
                    "bbox": bbox,
                }

            baseline_path = PRECOMPUTED_DIR / "baseline_30m_county_summary.csv"
            if baseline_path.exists():
                bdf = pd.read_csv(baseline_path)
                for _, row in bdf.iterrows():
                    mn = str(row["mnemonic"])
                    ms = row.get("mean_score_30m")
                    em = row.get("econ_mw_30m")
                    self.baseline_30m_by_mn[mn] = {
                        "mean_wlc_score_30m": None if pd.isna(ms) else round(float(ms), 2),
                        "economic_potential_mw_30m": None if pd.isna(em) else round(float(em), 2),
                    }

            self._initialized = True

    def validate_scope(self, scope: str) -> str:
        self.ensure_loaded()
        s = scope.strip()
        if s.lower() == "national":
            return "national"
        s_up = s.upper()
        if s_up not in self.available_counties:
            raise KeyError(f"Scope '{scope}' is not available.")
        return s_up

    def _build_low_mem_context(self, valid_scope: str) -> ScopeContext:
        base_dir = _scope_base_dir(valid_scope)
        excl_path = base_dir / "exclusion_mask.tif"
        if not excl_path.exists():
            raise FileNotFoundError(f"Precomputed rasters not found at {base_dir}")

        inside_px = 0
        with rasterio.open(excl_path) as src:
            h, w = src.height, src.width
            transform = src.transform
            crs = src.crs
            res_x, res_y = src.res
            pixel_ha = abs(res_x * res_y) / 10_000.0
            for r0 in range(0, h, 512):
                nrows = min(512, h - r0)
                chunk = src.read(1, window=Window(0, r0, w, nrows))
                inside_px += int(np.count_nonzero(chunk != 255))

        if valid_scope == "national":
            clip_geom = self.counties_gdf.geometry if self.counties_gdf is not None else None
        else:
            assert self.uats_gdf is not None
            clip_geom = self.uats_gdf[self.uats_gdf["countyMn"] == valid_scope].geometry

        dgrid = build_display_grid_from_dir(valid_scope, base_dir, clip_geom, max_dim=1000)
        return ScopeContext(
            scope=valid_scope,
            base_dir=base_dir,
            display_grid=dgrid,
            bundle=None,
            shape=(h, w),
            transform=transform,
            crs=crs,
            pixel_ha=pixel_ha,
            inside_pixel_count=inside_px,
            has_county_id=(base_dir / "county_id.tif").exists(),
        )

    def get_scope_context(self, scope: str) -> ScopeContext:
        valid_scope = self.validate_scope(scope)
        with self._lock:
            if valid_scope == "national":
                if self._national_ctx is None:
                    if self.low_memory:
                        self._national_ctx = self._build_low_mem_context("national")
                    else:
                        bundle = load_bundle("national")
                        clip_geom = self.counties_gdf.geometry if self.counties_gdf is not None else None
                        dgrid = build_display_grid(bundle, clip_geom, max_dim=1800)
                        self._national_ctx = ScopeContext(
                            scope="national",
                            base_dir=_scope_base_dir("national"),
                            display_grid=dgrid,
                            bundle=bundle,
                            shape=bundle.exclusion_u8.shape,
                            transform=bundle.transform,
                            crs=bundle.crs,
                            pixel_ha=bundle.pixel_ha,
                            inside_pixel_count=bundle.inside_pixel_count,
                            has_county_id=bundle.county_id is not None,
                        )
                return self._national_ctx

            if valid_scope in self._county_ctxs:
                self._county_ctxs.move_to_end(valid_scope)
                return self._county_ctxs[valid_scope]

            if self.low_memory:
                # Evict old county context(s) BEFORE building the new one to avoid 2x peak RAM
                while len(self._county_ctxs) >= self._max_county_bundles:
                    self._county_ctxs.popitem(last=False)
                _release_memory()
                ctx = self._build_low_mem_context(valid_scope)
            else:
                bundle = load_bundle(valid_scope)
                assert self.uats_gdf is not None
                sub_uats = self.uats_gdf[self.uats_gdf["countyMn"] == valid_scope]
                dgrid = build_display_grid(bundle, sub_uats.geometry, max_dim=1800)
                ctx = ScopeContext(
                    scope=valid_scope,
                    base_dir=_scope_base_dir(valid_scope),
                    display_grid=dgrid,
                    bundle=bundle,
                    shape=bundle.exclusion_u8.shape,
                    transform=bundle.transform,
                    crs=bundle.crs,
                    pixel_ha=bundle.pixel_ha,
                    inside_pixel_count=bundle.inside_pixel_count,
                    has_county_id=bundle.county_id is not None,
                )

            self._county_ctxs[valid_scope] = ctx
            while len(self._county_ctxs) > self._max_county_bundles:
                self._county_ctxs.popitem(last=False)
            if self.low_memory:
                _release_memory()
            return ctx

    def get_boundaries_geojson(self, scope: str) -> dict[str, Any]:
        valid_scope = self.validate_scope(scope)
        with self._lock:
            cached = self._boundaries_geojson_cache.get(valid_scope)
            if cached is not None:
                self._boundaries_geojson_cache.move_to_end(valid_scope)
                return cached

            assert self.counties_gdf is not None and self.uats_gdf is not None
            if valid_scope == "national":
                gdf = self.counties_gdf[["county_idx", "name", "mnemonic", "region", "geometry"]].copy()
                gdf["zone_id"] = gdf["county_idx"].astype(int)
            else:
                gdf = self.uats_gdf[self.uats_gdf["countyMn"] == valid_scope][
                    ["uat_idx", "name", "uat_type", "county", "countyMn", "SIRUTA", "geometry"]
                ].copy()
                gdf["zone_id"] = gdf["uat_idx"].astype(int)

            raw = json.loads(gdf.to_json())
            for feat in raw.get("features", []):
                props = feat.get("properties", {})
                zid = int(props["zone_id"])
                feat["id"] = zid
                props["bbox"] = (
                    self.county_bboxes.get(zid)
                    if valid_scope == "national"
                    else self.uat_bboxes.get(zid)
                )

            self._boundaries_geojson_cache[valid_scope] = raw
            max_gj = 2 if self.low_memory else 44
            while len(self._boundaries_geojson_cache) > max_gj:
                self._boundaries_geojson_cache.popitem(last=False)
            return raw

    def get_or_compute_wlc(self, scope: str, norm_weights: dict[str, float]) -> tuple[ScopeContext, np.ndarray]:
        ctx = self.get_scope_context(scope)
        assert ctx.bundle is not None, "get_or_compute_wlc is only used in full-memory mode."
        wkey = (ctx.scope, weights_cache_key(norm_weights))
        with self._lock:
            cached = self._wlc_cache.get(wkey)
            if cached is not None:
                self._wlc_cache.move_to_end(wkey)
                return ctx, cached

        wlc = compute_wlc_fast(ctx.bundle, weights=norm_weights)
        with self._lock:
            self._wlc_cache[wkey] = wlc
            while len(self._wlc_cache) > 3:
                self._wlc_cache.popitem(last=False)
        return ctx, wlc

    def _analyze_streaming(
        self,
        ctx: ScopeContext,
        norm_weights: dict[str, float],
    ) -> tuple[KpiSummary, list[ClassRow], list[ZoneRow]]:
        """Windowed 512-row streaming WLC + class + zonal aggregation (<25 MB peak RAM)."""
        assert self.counties_gdf is not None and self.uats_gdf is not None
        h, w = ctx.shape
        pixel_ha = ctx.pixel_ha
        total_area_ha = float(ctx.inside_pixel_count) * pixel_ha

        if ctx.scope == "national":
            zone_meta = self.counties_gdf[["county_idx", "name", "mnemonic", "region"]].copy()
            id_col = "county_idx"
            zone_tif = ctx.base_dir / "county_id.tif"
        else:
            sub_uats = self.uats_gdf[self.uats_gdf["countyMn"] == ctx.scope].copy()
            zone_meta = sub_uats[["uat_idx", "name", "uat_type", "county"]].copy()
            id_col = "uat_idx"
            zone_tif = ctx.base_dir / "uat_id.tif"

        max_id = int(zone_meta[id_col].max())
        minlen = max_id + 1

        class_counts = np.zeros(11, dtype=np.int64)
        total_valid_px = 0
        total_raa_px = 0
        total_score_sum = 0.0

        total_px = np.zeros(minlen, dtype=np.int64)
        excl_px = np.zeros(minlen, dtype=np.int64)
        valid_px = np.zeros(minlen, dtype=np.int64)
        raa_px = np.zeros(minlen, dtype=np.int64)
        score_sum = np.zeros(minlen, dtype=np.float64)

        chunk_rows = 512
        with ExitStack() as stack:
            excl_ds = stack.enter_context(rasterio.open(ctx.base_dir / "exclusion_mask.tif"))
            zone_ds = stack.enter_context(rasterio.open(zone_tif))
            score_dss = {
                k: stack.enter_context(rasterio.open(ctx.base_dir / f"{k}_score.tif"))
                for k in CRITERIA_KEYS
            }

            for r0 in range(0, h, chunk_rows):
                nrows = min(chunk_rows, h - r0)
                win = Window(0, r0, w, nrows)
                excl_c = excl_ds.read(1, window=win)
                valid_c = excl_c == 0
                acc_c = np.zeros((nrows, w), dtype=np.float32)

                for key in CRITERIA_KEYS:
                    layer_c = score_dss[key].read(1, window=win)
                    valid_c &= layer_c > 0
                    wt = float(norm_weights.get(key, 0.0))
                    if wt > 0.0:
                        acc_c += layer_c * np.float32(wt)

                if np.any(valid_c):
                    v_scores = acc_c[valid_c]
                    total_valid_px += int(v_scores.size)
                    total_score_sum += float(np.sum(v_scores, dtype=np.float64))
                    total_raa_px += int(np.count_nonzero(v_scores >= 5.0))
                    cls_idx = np.clip(np.floor(v_scores).astype(np.int32), 0, 10)
                    class_counts += np.bincount(cls_idx, minlength=11)

                z_c = zone_ds.read(1, window=win).ravel()
                inside = z_c > 0
                if np.any(inside):
                    z_in = z_c[inside]
                    e_in = excl_c.ravel()[inside]
                    v_in = valid_c.ravel()[inside]
                    s_in = acc_c.ravel()[inside]

                    total_px += np.bincount(z_in, minlength=minlen)
                    excl_px += np.bincount(z_in[e_in == 1], minlength=minlen)
                    if np.any(v_in):
                        z_v = z_in[v_in]
                        s_v = s_in[v_in]
                        valid_px += np.bincount(z_v, minlength=minlen)
                        score_sum += np.bincount(z_v, weights=s_v, minlength=minlen)
                        raa_m = s_v >= 5.0
                        if np.any(raa_m):
                            raa_px += np.bincount(z_v[raa_m], minlength=minlen)

        raa_ha = float(total_raa_px) * pixel_ha
        raa_pct = (raa_ha / total_area_ha * 100.0) if total_area_ha > 0 else 0.0
        mean_score = (total_score_sum / total_valid_px) if total_valid_px > 0 else 0.0
        tech_mw = raa_ha * 0.5
        econ_mw = tech_mw * 0.10

        kpis = KpiSummary(
            total_area_ha=round(total_area_ha, 1),
            raa_area_ha=round(raa_ha, 1),
            raa_area_pct=round(raa_pct, 2),
            mean_wlc_score=round(mean_score, 2),
            technical_potential_mw=round(tech_mw, 1),
            economic_potential_mw=round(econ_mw, 2),
        )

        class_rows: list[ClassRow] = []
        for cls in range(1, 11):
            px_cnt = int(class_counts[cls])
            if px_cnt == 0:
                continue
            area = px_cnt * pixel_ha
            pct = (area / total_area_ha * 100.0) if total_area_ha > 0 else 0.0
            tmw = area * 0.5
            emw = tmw * 0.10
            class_rows.append(
                ClassRow(
                    suitability_class=str(cls),
                    is_total=False,
                    raa_eligible=bool(cls >= 5),
                    area_ha=round(area, 1),
                    area_pct=round(pct, 2),
                    technical_potential_mw=round(tmw, 1),
                    economic_potential_mw=round(emw, 2),
                )
            )

        class_rows.append(
            ClassRow(
                suitability_class="TOTAL RAA (>=5)",
                is_total=True,
                raa_eligible=True,
                area_ha=round(raa_ha, 1),
                area_pct=round(raa_pct, 2),
                technical_potential_mw=round(tech_mw, 1),
                economic_potential_mw=round(econ_mw, 2),
            )
        )

        ids = zone_meta[id_col].to_numpy(dtype=np.int64)
        tot_ha_arr = total_px[ids] * pixel_ha
        excl_ha_arr = excl_px[ids] * pixel_ha
        raa_ha_arr = raa_px[ids] * pixel_ha
        v_px_arr = valid_px[ids]
        mean_arr = np.where(v_px_arr > 0, score_sum[ids] / np.maximum(v_px_arr, 1), np.nan)
        tech_arr = raa_ha_arr * 0.5
        econ_arr = tech_arr * 0.10
        raa_share_arr = np.where(tot_ha_arr > 0, (raa_ha_arr / np.maximum(tot_ha_arr, 1e-9)) * 100.0, 0.0)
        excl_share_arr = np.where(tot_ha_arr > 0, (excl_ha_arr / np.maximum(tot_ha_arr, 1e-9)) * 100.0, 0.0)

        zone_rows: list[ZoneRow] = []
        for pos, (_, r) in enumerate(zone_meta.iterrows()):
            ms = None if np.isnan(mean_arr[pos]) else round(float(mean_arr[pos]), 2)
            if ctx.scope == "national":
                zid = int(r["county_idx"])
                mn = str(r["mnemonic"])
                b30 = self.baseline_30m_by_mn.get(mn, {})
                zone_rows.append(
                    ZoneRow(
                        zone_id=zid,
                        name=str(r["name"]),
                        mnemonic=mn,
                        region=str(r["region"]),
                        total_area_ha=round(float(tot_ha_arr[pos]), 1),
                        excluded_area_pct=round(float(excl_share_arr[pos]), 2),
                        raa_area_ha=round(float(raa_ha_arr[pos]), 1),
                        raa_area_pct=round(float(raa_share_arr[pos]), 2),
                        mean_wlc_score=ms,
                        technical_potential_mw=round(float(tech_arr[pos]), 1),
                        economic_potential_mw=round(float(econ_arr[pos]), 2),
                        bbox=self.county_bboxes.get(zid),
                        mean_wlc_score_30m=b30.get("mean_wlc_score_30m"),
                        economic_potential_mw_30m=b30.get("economic_potential_mw_30m"),
                    )
                )
            else:
                zid = int(r["uat_idx"])
                zone_rows.append(
                    ZoneRow(
                        zone_id=zid,
                        name=str(r["name"]),
                        county=str(r["county"]),
                        uat_type=str(r["uat_type"]),
                        total_area_ha=round(float(tot_ha_arr[pos]), 1),
                        excluded_area_pct=round(float(excl_share_arr[pos]), 2),
                        raa_area_ha=round(float(raa_ha_arr[pos]), 1),
                        raa_area_pct=round(float(raa_share_arr[pos]), 2),
                        mean_wlc_score=ms,
                        technical_potential_mw=round(float(tech_arr[pos]), 1),
                        economic_potential_mw=round(float(econ_arr[pos]), 2),
                        bbox=self.uat_bboxes.get(zid),
                    )
                )

        zone_rows.sort(key=lambda z: z.economic_potential_mw, reverse=True)
        return kpis, class_rows, zone_rows

    def analyze(self, scope: str, raw_weights: dict[str, float] | None) -> AnalyzeResponse:
        norm_weights = normalize_weights(raw_weights)
        ctx = self.get_scope_context(scope)
        ckey = (ctx.scope, weights_cache_key(norm_weights))

        with self._lock:
            cached_resp = self._analysis_cache.get(ckey)
            if cached_resp is not None:
                self._analysis_cache.move_to_end(ckey)
                return cached_resp

        if self.low_memory or ctx.bundle is None:
            with self._lock:
                kpis, class_rows, zone_rows = self._analyze_streaming(ctx, norm_weights)
                if self.low_memory:
                    _release_memory()
        else:
            _, wlc = self.get_or_compute_wlc(ctx.scope, norm_weights)
            bundle = ctx.bundle

            classes_df = summarize_classes_fast(
                wlc,
                inside_pixel_count=bundle.inside_pixel_count,
                pixel_ha=bundle.pixel_ha,
            )

            assert self.counties_gdf is not None and self.uats_gdf is not None
            if ctx.scope == "national":
                zone_meta = self.counties_gdf[["county_idx", "name", "mnemonic", "region"]].copy()
                assert bundle.county_id is not None
                zones_df = summarize_by_zone_fast(
                    wlc,
                    bundle.exclusion_u8,
                    bundle.county_id,
                    zone_meta,
                    id_col="county_idx",
                    pixel_ha=bundle.pixel_ha,
                )
            else:
                sub_uats = self.uats_gdf[self.uats_gdf["countyMn"] == ctx.scope].copy()
                zone_meta = sub_uats[["uat_idx", "name", "uat_type", "county"]].copy()
                zones_df = summarize_by_zone_fast(
                    wlc,
                    bundle.exclusion_u8,
                    bundle.uat_id,
                    zone_meta,
                    id_col="uat_idx",
                    pixel_ha=bundle.pixel_ha,
                )

            total_area_ha = float(bundle.inside_pixel_count) * bundle.pixel_ha
            valid_mask = np.isfinite(wlc)
            raa_mask = valid_mask & (wlc >= 5.0)
            raa_ha = float(np.count_nonzero(raa_mask)) * bundle.pixel_ha
            raa_pct = (raa_ha / total_area_ha * 100.0) if total_area_ha > 0 else 0.0
            mean_score = float(np.mean(wlc[valid_mask])) if np.any(valid_mask) else 0.0
            tech_mw = raa_ha * 0.5
            econ_mw = tech_mw * 0.10

            kpis = KpiSummary(
                total_area_ha=round(total_area_ha, 1),
                raa_area_ha=round(raa_ha, 1),
                raa_area_pct=round(raa_pct, 2),
                mean_wlc_score=round(mean_score, 2),
                technical_potential_mw=round(tech_mw, 1),
                economic_potential_mw=round(econ_mw, 2),
            )

            class_rows = []
            for _, r in classes_df.iterrows():
                cls_name = str(r["suitability_class"])
                class_rows.append(
                    ClassRow(
                        suitability_class=cls_name,
                        is_total=cls_name.startswith("TOTAL"),
                        raa_eligible=bool(r["raa_eligible"]),
                        area_ha=float(r["area_ha"]),
                        area_pct=float(r["area_pct"]),
                        technical_potential_mw=float(r["technical_potential_mw"]),
                        economic_potential_mw=float(r["economic_potential_mw"]),
                    )
                )

            zone_rows = []
            for _, r in zones_df.iterrows():
                if ctx.scope == "national":
                    zid = int(r["county_idx"])
                    mn = str(r["mnemonic"])
                    b30 = self.baseline_30m_by_mn.get(mn, {})
                    ms_val = r["mean_wlc_score"]
                    zone_rows.append(
                        ZoneRow(
                            zone_id=zid,
                            name=str(r["name"]),
                            mnemonic=mn,
                            region=str(r["region"]),
                            total_area_ha=float(r["total_area_ha"]),
                            excluded_area_pct=float(r["excluded_area_pct"]),
                            raa_area_ha=float(r["raa_area_ha"]),
                            raa_area_pct=float(r["raa_area_pct"]),
                            mean_wlc_score=None if pd.isna(ms_val) else float(ms_val),
                            technical_potential_mw=float(r["technical_potential_mw"]),
                            economic_potential_mw=float(r["economic_potential_mw"]),
                            bbox=self.county_bboxes.get(zid),
                            mean_wlc_score_30m=b30.get("mean_wlc_score_30m"),
                            economic_potential_mw_30m=b30.get("economic_potential_mw_30m"),
                        )
                    )
                else:
                    zid = int(r["uat_idx"])
                    ms_val = r["mean_wlc_score"]
                    zone_rows.append(
                        ZoneRow(
                            zone_id=zid,
                            name=str(r["name"]),
                            county=str(r["county"]),
                            uat_type=str(r["uat_type"]),
                            total_area_ha=float(r["total_area_ha"]),
                            excluded_area_pct=float(r["excluded_area_pct"]),
                            raa_area_ha=float(r["raa_area_ha"]),
                            raa_area_pct=float(r["raa_area_pct"]),
                            mean_wlc_score=None if pd.isna(ms_val) else float(ms_val),
                            technical_potential_mw=float(r["technical_potential_mw"]),
                            economic_potential_mw=float(r["economic_potential_mw"]),
                            bbox=self.uat_bboxes.get(zid),
                        )
                    )

        resp = AnalyzeResponse(
            scope=ctx.scope,
            resolution_m=100 if ctx.scope == "national" else 30,
            normalized_weights=norm_weights,
            bounds_wgs84=ctx.display_grid.bounds_wgs84,
            image_coordinates=ctx.display_grid.image_coordinates,
            kpis=kpis,
            classes=class_rows,
            zones=zone_rows,
        )

        with self._lock:
            self._analysis_cache[ckey] = resp
            while len(self._analysis_cache) > self._max_analysis_cache:
                self._analysis_cache.popitem(last=False)

        return resp

    def export_raster_geotiff_bytes(
        self,
        scope: str,
        norm_weights: dict[str, float],
        layer: str = "wlc",
    ) -> bytes:
        """Generate compressed float32 GeoTIFF either from memory or via 512-row disk streaming."""
        ctx = self.get_scope_context(scope)

        if not self.low_memory and ctx.bundle is not None:
            if layer == "wlc":
                _, wlc = self.get_or_compute_wlc(ctx.scope, norm_weights)
                return export_geotiff_bytes(wlc, ctx.transform, ctx.crs, nodata=np.nan)
            if layer == "raa":
                _, wlc = self.get_or_compute_wlc(ctx.scope, norm_weights)
                raa_only = np.where(np.isfinite(wlc) & (wlc >= 5.0), wlc, np.nan).astype(np.float32)
                return export_geotiff_bytes(raa_only, ctx.transform, ctx.crs, nodata=np.nan)
            if layer == "exclusion":
                return export_geotiff_bytes(
                    ctx.bundle.exclusion_u8.astype(np.float32),
                    ctx.transform,
                    ctx.crs,
                    nodata=255.0,
                )
            if layer in CRITERIA_KEYS:
                raw_u8 = ctx.bundle.scores_u8[layer]
                arr_f32 = np.where(raw_u8 > 0, raw_u8, np.nan).astype(np.float32)
                return export_geotiff_bytes(arr_f32, ctx.transform, ctx.crs, nodata=np.nan)
            raise KeyError(f"Unknown layer '{layer}'.")

        h, w = ctx.shape
        nodata_val = 255.0 if layer == "exclusion" else np.nan
        profile = {
            "driver": "GTiff",
            "height": h,
            "width": w,
            "count": 1,
            "dtype": "float32",
            "crs": ctx.crs,
            "transform": ctx.transform,
            "nodata": nodata_val,
            "compress": "deflate",
            "predictor": 2,
            "tiled": True,
            "blockxsize": 256,
            "blockysize": 256,
        }

        chunk_rows = 512
        with tempfile.TemporaryDirectory() as tmpdir:
            out_path = Path(tmpdir) / "export.tif"
            with ExitStack() as stack:
                dst = stack.enter_context(rasterio.open(out_path, "w", **profile))
                if layer == "exclusion":
                    src = stack.enter_context(rasterio.open(ctx.base_dir / "exclusion_mask.tif"))
                    for r0 in range(0, h, chunk_rows):
                        nrows = min(chunk_rows, h - r0)
                        win = Window(0, r0, w, nrows)
                        dst.write(src.read(1, window=win).astype(np.float32), 1, window=win)
                elif layer in CRITERIA_KEYS:
                    src = stack.enter_context(rasterio.open(ctx.base_dir / f"{layer}_score.tif"))
                    for r0 in range(0, h, chunk_rows):
                        nrows = min(chunk_rows, h - r0)
                        win = Window(0, r0, w, nrows)
                        raw_c = src.read(1, window=win)
                        out_c = np.where(raw_c > 0, raw_c, np.nan).astype(np.float32)
                        dst.write(out_c, 1, window=win)
                elif layer in ("wlc", "raa"):
                    excl_ds = stack.enter_context(rasterio.open(ctx.base_dir / "exclusion_mask.tif"))
                    score_dss = {
                        k: stack.enter_context(rasterio.open(ctx.base_dir / f"{k}_score.tif"))
                        for k in CRITERIA_KEYS
                    }
                    for r0 in range(0, h, chunk_rows):
                        nrows = min(chunk_rows, h - r0)
                        win = Window(0, r0, w, nrows)
                        valid_c = excl_ds.read(1, window=win) == 0
                        acc_c = np.zeros((nrows, w), dtype=np.float32)
                        for key in CRITERIA_KEYS:
                            layer_c = score_dss[key].read(1, window=win)
                            valid_c &= layer_c > 0
                            wt = float(norm_weights.get(key, 0.0))
                            if wt > 0.0:
                                acc_c += layer_c * np.float32(wt)
                        if layer == "raa":
                            valid_c &= acc_c >= 5.0
                        out_c = np.where(valid_c, acc_c, np.nan).astype(np.float32)
                        dst.write(out_c, 1, window=win)
                else:
                    raise KeyError(f"Unknown layer '{layer}'.")
            return out_path.read_bytes()

    def inspect_pixel(
        self,
        scope: str,
        lat: float,
        lon: float,
        raw_weights: dict[str, float] | None,
    ) -> PixelInspectResponse:
        ctx = self.get_scope_context(scope)
        norm_weights = normalize_weights(raw_weights)

        with rasterio.Env():
            xs, ys = rio_transform("EPSG:4326", ctx.crs, [lon], [lat])
        x_3844, y_3844 = float(xs[0]), float(ys[0])
        col_f, row_f = ~ctx.transform * (x_3844, y_3844)
        r_idx, c_idx = int(math.floor(row_f)), int(math.floor(col_f))
        h, w = ctx.shape

        if r_idx < 0 or r_idx >= h or c_idx < 0 or c_idx >= w:
            return PixelInspectResponse(
                inside=False,
                scope=ctx.scope,
                lat=round(lat, 6),
                lon=round(lon, 6),
                x_3844=round(float(x_3844), 1),
                y_3844=round(float(y_3844), 1),
            )

        if ctx.bundle is not None:
            excl_val = int(ctx.bundle.exclusion_u8[r_idx, c_idx])
            uat_idx = int(ctx.bundle.uat_id[r_idx, c_idx])
            c_idx_val = int(ctx.bundle.county_id[r_idx, c_idx]) if ctx.bundle.county_id is not None else 0
            raw_scores = {k: int(ctx.bundle.scores_u8[k][r_idx, c_idx]) for k in CRITERIA_KEYS}
        else:
            win = Window(c_idx, r_idx, 1, 1)
            with rasterio.open(ctx.base_dir / "exclusion_mask.tif") as src:
                excl_val = int(src.read(1, window=win)[0, 0])
            if excl_val == 255:
                return PixelInspectResponse(
                    inside=False,
                    scope=ctx.scope,
                    lat=round(lat, 6),
                    lon=round(lon, 6),
                    x_3844=round(float(x_3844), 1),
                    y_3844=round(float(y_3844), 1),
                )
            with rasterio.open(ctx.base_dir / "uat_id.tif") as src:
                uat_idx = int(src.read(1, window=win)[0, 0])
            c_idx_val = 0
            if ctx.has_county_id:
                with rasterio.open(ctx.base_dir / "county_id.tif") as src:
                    c_idx_val = int(src.read(1, window=win)[0, 0])
            raw_scores = {}
            for k in CRITERIA_KEYS:
                with rasterio.open(ctx.base_dir / f"{k}_score.tif") as src:
                    raw_scores[k] = int(src.read(1, window=win)[0, 0])

        if excl_val == 255:
            return PixelInspectResponse(
                inside=False,
                scope=ctx.scope,
                lat=round(lat, 6),
                lon=round(lon, 6),
                x_3844=round(float(x_3844), 1),
                y_3844=round(float(y_3844), 1),
            )

        is_excluded = excl_val == 1
        uat_info = self.uat_by_idx.get(uat_idx)

        county_name: str | None = None
        county_mn: str | None = None
        if c_idx_val > 0:
            c_info = self.county_by_idx.get(c_idx_val)
            if c_info:
                county_name = c_info["name"]
                county_mn = c_info["mnemonic"]
        if not county_name and uat_info:
            county_name = uat_info["county"]
            county_mn = uat_info["countyMn"]
        if not county_name and ctx.scope != "national":
            c_info = self.county_by_mn.get(ctx.scope)
            if c_info:
                county_name = c_info["name"]
                county_mn = c_info["mnemonic"]

        criteria_details: list[PixelCriterionDetail] = []
        all_criteria_valid = True
        wlc_sum = 0.0
        for key in CRITERIA_KEYS:
            raw_s = raw_scores[key]
            w_val = float(norm_weights[key])
            if raw_s <= 0:
                all_criteria_valid = False
                criteria_details.append(
                    PixelCriterionDetail(
                        key=key,
                        score=None,
                        weight=round(w_val, 6),
                        weighted_contribution=None,
                    )
                )
            else:
                contrib = raw_s * w_val
                wlc_sum += contrib
                criteria_details.append(
                    PixelCriterionDetail(
                        key=key,
                        score=raw_s,
                        weight=round(w_val, 6),
                        weighted_contribution=round(contrib, 3),
                    )
                )

        wlc_score: float | None = None
        raa_eligible: bool | None = None
        if not is_excluded and all_criteria_valid:
            wlc_score = round(wlc_sum, 2)
            raa_eligible = wlc_score >= 5.0
        elif is_excluded:
            raa_eligible = False

        return PixelInspectResponse(
            inside=True,
            scope=ctx.scope,
            lat=round(lat, 6),
            lon=round(lon, 6),
            x_3844=round(float(x_3844), 1),
            y_3844=round(float(y_3844), 1),
            excluded=is_excluded,
            wlc_score=wlc_score,
            raa_eligible=raa_eligible,
            county_name=county_name,
            county_mnemonic=county_mn,
            uat_name=uat_info["name"] if uat_info else None,
            uat_type=uat_info["uat_type"] if uat_info else None,
            criteria=criteria_details,
        )


app_state = AppState()
