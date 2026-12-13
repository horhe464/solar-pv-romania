from __future__ import annotations

import json
import math
import threading
from collections import OrderedDict
from dataclasses import dataclass
from typing import Any

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
from rasterio.warp import transform as rio_transform

from scoring import (
    BOUNDARIES_DIR,
    CRITERIA_KEYS,
    PRECOMPUTED_DIR,
    SOLAR_AHP_WEIGHTS,
    PrecomputedBundle,
    compute_wlc_fast,
    list_available_counties,
    load_bundle,
    summarize_by_zone_fast,
    summarize_classes_fast,
)

from .raster_render import DisplayGrid, build_display_grid
from .schemas import (
    AnalyzeResponse,
    ClassRow,
    KpiSummary,
    PixelCriterionDetail,
    PixelInspectResponse,
    ZoneRow,
)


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
    bundle: PrecomputedBundle
    display_grid: DisplayGrid


class AppState:
    """Thread-safe GIS data manager with LRU caching for bundles, display grids, and WLC results."""

    def __init__(self, max_county_bundles: int = 3, max_analysis_cache: int = 16) -> None:
        self._lock = threading.RLock()
        self._max_county_bundles = max_county_bundles
        self._max_analysis_cache = max_analysis_cache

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
        self._boundaries_geojson_cache: dict[str, dict[str, Any]] = {}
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
                bbox = [round(float(b["minx"]), 5), round(float(b["miny"]), 5), round(float(b["maxx"]), 5), round(float(b["maxy"]), 5)]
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
                bbox = [round(float(b["minx"]), 5), round(float(b["miny"]), 5), round(float(b["maxx"]), 5), round(float(b["maxy"]), 5)]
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

    def get_scope_context(self, scope: str) -> ScopeContext:
        valid_scope = self.validate_scope(scope)
        with self._lock:
            if valid_scope == "national":
                if self._national_ctx is None:
                    bundle = load_bundle("national")
                    clip_geom = self.counties_gdf.geometry if self.counties_gdf is not None else None
                    dgrid = build_display_grid(bundle, clip_geom, max_dim=1800)
                    self._national_ctx = ScopeContext(scope="national", bundle=bundle, display_grid=dgrid)
                return self._national_ctx

            if valid_scope in self._county_ctxs:
                self._county_ctxs.move_to_end(valid_scope)
                return self._county_ctxs[valid_scope]

        # Build outside lock if heavy, or under lock to prevent duplicate disk loads
        with self._lock:
            if valid_scope in self._county_ctxs:
                self._county_ctxs.move_to_end(valid_scope)
                return self._county_ctxs[valid_scope]

            bundle = load_bundle(valid_scope)
            assert self.uats_gdf is not None
            sub_uats = self.uats_gdf[self.uats_gdf["countyMn"] == valid_scope]
            dgrid = build_display_grid(bundle, sub_uats.geometry, max_dim=1800)
            ctx = ScopeContext(scope=valid_scope, bundle=bundle, display_grid=dgrid)
            self._county_ctxs[valid_scope] = ctx
            while len(self._county_ctxs) > self._max_county_bundles:
                self._county_ctxs.popitem(last=False)
            return ctx

    def get_boundaries_geojson(self, scope: str) -> dict[str, Any]:
        valid_scope = self.validate_scope(scope)
        with self._lock:
            cached = self._boundaries_geojson_cache.get(valid_scope)
            if cached is not None:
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
            return raw

    def get_or_compute_wlc(self, scope: str, norm_weights: dict[str, float]) -> tuple[ScopeContext, np.ndarray]:
        ctx = self.get_scope_context(scope)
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

    def analyze(self, scope: str, raw_weights: dict[str, float] | None) -> AnalyzeResponse:
        norm_weights = normalize_weights(raw_weights)
        ctx = self.get_scope_context(scope)
        ckey = (ctx.scope, weights_cache_key(norm_weights))

        with self._lock:
            cached_resp = self._analysis_cache.get(ckey)
            if cached_resp is not None:
                self._analysis_cache.move_to_end(ckey)
                return cached_resp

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

        class_rows: list[ClassRow] = []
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

        zone_rows: list[ZoneRow] = []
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

    def inspect_pixel(
        self,
        scope: str,
        lat: float,
        lon: float,
        raw_weights: dict[str, float] | None,
    ) -> PixelInspectResponse:
        ctx = self.get_scope_context(scope)
        bundle = ctx.bundle
        norm_weights = normalize_weights(raw_weights)

        with rasterio.Env():
            xs, ys = rio_transform("EPSG:4326", bundle.crs, [lon], [lat])
        x_3844, y_3844 = float(xs[0]), float(ys[0])
        col_f, row_f = ~bundle.transform * (x_3844, y_3844)
        r_idx, c_idx = int(math.floor(row_f)), int(math.floor(col_f))
        h, w = bundle.exclusion_u8.shape

        if r_idx < 0 or r_idx >= h or c_idx < 0 or c_idx >= w:
            return PixelInspectResponse(
                inside=False,
                scope=ctx.scope,
                lat=round(lat, 6),
                lon=round(lon, 6),
                x_3844=round(float(x_3844), 1),
                y_3844=round(float(y_3844), 1),
            )

        excl_val = int(bundle.exclusion_u8[r_idx, c_idx])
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
        uat_idx = int(bundle.uat_id[r_idx, c_idx])
        uat_info = self.uat_by_idx.get(uat_idx)

        county_name: str | None = None
        county_mn: str | None = None
        if bundle.county_id is not None:
            c_idx_val = int(bundle.county_id[r_idx, c_idx])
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
            raw_s = int(bundle.scores_u8[key][r_idx, c_idx])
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
