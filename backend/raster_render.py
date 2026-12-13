from __future__ import annotations

import io
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.crs import CRS
from rasterio.features import geometry_mask
from rasterio.warp import Resampling, calculate_default_transform, reproject, transform_bounds

from scoring import CRITERIA_KEYS, PrecomputedBundle

# High-contrast Slope-style palette (1 -> 10): coral-red -> orange -> gold -> emerald -> neon green
_SLOPE_STOPS = np.array(
    [
        [239, 68, 68],    # 1.0: #EF4444
        [249, 115, 22],   # 3.5: #F97316
        [234, 179, 8],    # 5.5: #EAB308
        [34, 197, 94],    # 8.0: #22C55E
        [74, 222, 128],   # 10.0: #4ADE80
    ],
    dtype=np.float32,
)
_SLOPE_XP = np.array([1.0, 3.5, 5.5, 8.0, 10.0], dtype=np.float32)

_LUT_SIZE = 1024
_LUT_X = np.linspace(1.0, 10.0, _LUT_SIZE, dtype=np.float32)
_COLOR_LUT = np.zeros((_LUT_SIZE, 4), dtype=np.uint8)
_COLOR_LUT[:, 0] = np.interp(_LUT_X, _SLOPE_XP, _SLOPE_STOPS[:, 0]).astype(np.uint8)
_COLOR_LUT[:, 1] = np.interp(_LUT_X, _SLOPE_XP, _SLOPE_STOPS[:, 1]).astype(np.uint8)
_COLOR_LUT[:, 2] = np.interp(_LUT_X, _SLOPE_XP, _SLOPE_STOPS[:, 2]).astype(np.uint8)
_COLOR_LUT[:, 3] = 225


@dataclass
class DisplayGrid:
    """Pre-projected EPSG:3857 (Web Mercator) display buffers for sub-40ms PNG rendering."""

    scope: str
    height: int
    width: int
    bounds_wgs84: list[float]  # [west, south, east, north]
    image_coordinates: list[list[float]]  # MapLibre [[W,N], [E,N], [E,S], [W,S]]
    inside_clip: np.ndarray
    exclusion_u8: np.ndarray
    scores_u8: dict[str, np.ndarray]
    valid_wlc_indices: np.ndarray
    valid_scores_u8: dict[str, np.ndarray]
    static_png_cache: dict[str, bytes] = field(default_factory=dict)


def _finalize_display_grid(
    scope: str,
    dst_transform,
    dst_crs: CRS,
    dst_w: int,
    dst_h: int,
    excl_3857: np.ndarray,
    scores_3857: dict[str, np.ndarray],
    clip_geometries_wgs84,
) -> DisplayGrid:
    if clip_geometries_wgs84 is not None and len(clip_geometries_wgs84) > 0:
        clip_3857 = clip_geometries_wgs84.to_crs(3857)
        inside_clip = geometry_mask(
            clip_3857,
            out_shape=(dst_h, dst_w),
            transform=dst_transform,
            invert=True,
            all_touched=False,
        )
    else:
        inside_clip = excl_3857 != 255

    valid_wlc_mask = inside_clip & (excl_3857 == 0)
    for key in CRITERIA_KEYS:
        valid_wlc_mask &= scores_3857[key] > 0

    valid_indices = np.flatnonzero(valid_wlc_mask.ravel()).astype(np.int32)
    valid_scores_u8 = {
        key: scores_3857[key].ravel()[valid_indices].copy()
        for key in CRITERIA_KEYS
    }

    left = dst_transform.c
    top = dst_transform.f
    right = left + dst_w * dst_transform.a
    bottom = top + dst_h * dst_transform.e
    west, south, east, north = transform_bounds(dst_crs, CRS.from_epsg(4326), left, bottom, right, top)
    bounds_wgs84 = [float(west), float(south), float(east), float(north)]
    image_coordinates = [
        [float(west), float(north)],
        [float(east), float(north)],
        [float(east), float(south)],
        [float(west), float(south)],
    ]

    return DisplayGrid(
        scope=scope,
        height=dst_h,
        width=dst_w,
        bounds_wgs84=bounds_wgs84,
        image_coordinates=image_coordinates,
        inside_clip=inside_clip,
        exclusion_u8=excl_3857,
        scores_u8=scores_3857,
        valid_wlc_indices=valid_indices,
        valid_scores_u8=valid_scores_u8,
    )


def build_display_grid(
    bundle: PrecomputedBundle,
    clip_geometries_wgs84,
    max_dim: int = 1800,
) -> DisplayGrid:
    """Warp uint8 score layers & exclusion mask once to EPSG:3857 so live WLC PNGs take ~25ms."""
    dst_crs = CRS.from_epsg(3857)
    h, w = bundle.exclusion_u8.shape
    scale = min(1.0, max_dim / max(h, w))

    dst_transform, dst_w, dst_h = calculate_default_transform(
        bundle.crs,
        dst_crs,
        w,
        h,
        *bundle.bounds_3844,
        dst_width=max(1, int(w * scale)),
        dst_height=max(1, int(h * scale)),
    )

    def _warp_u8(src_u8: np.ndarray, nodata_val: int) -> np.ndarray:
        dst = np.full((dst_h, dst_w), nodata_val, dtype=np.uint8)
        reproject(
            source=src_u8,
            destination=dst,
            src_transform=bundle.transform,
            src_crs=bundle.crs,
            src_nodata=nodata_val,
            dst_transform=dst_transform,
            dst_crs=dst_crs,
            dst_nodata=nodata_val,
            resampling=Resampling.nearest,
        )
        return dst

    excl_3857 = _warp_u8(bundle.exclusion_u8, nodata_val=255)
    scores_3857: dict[str, np.ndarray] = {
        key: _warp_u8(bundle.scores_u8[key], nodata_val=0)
        for key in CRITERIA_KEYS
    }

    return _finalize_display_grid(
        bundle.scope,
        dst_transform,
        dst_crs,
        dst_w,
        dst_h,
        excl_3857,
        scores_3857,
        clip_geometries_wgs84,
    )


def build_display_grid_from_dir(
    scope: str,
    base_dir: Path,
    clip_geometries_wgs84,
    max_dim: int = 1200,
) -> DisplayGrid:
    """Stream-warp each GeoTIFF one by one directly from disk (minimal peak RAM for 512MB tiers)."""
    dst_crs = CRS.from_epsg(3857)
    excl_path = base_dir / "exclusion_mask.tif"
    with rasterio.open(excl_path) as src:
        h, w = src.height, src.width
        src_crs = src.crs
        src_bounds = (src.bounds.left, src.bounds.bottom, src.bounds.right, src.bounds.top)
        scale = min(1.0, max_dim / max(h, w))
        dst_transform, dst_w, dst_h = calculate_default_transform(
            src_crs,
            dst_crs,
            w,
            h,
            *src_bounds,
            dst_width=max(1, int(w * scale)),
            dst_height=max(1, int(h * scale)),
        )
        excl_3857 = np.full((dst_h, dst_w), 255, dtype=np.uint8)
        reproject(
            source=rasterio.band(src, 1),
            destination=excl_3857,
            src_nodata=255,
            dst_transform=dst_transform,
            dst_crs=dst_crs,
            dst_nodata=255,
            resampling=Resampling.nearest,
            warp_mem_limit=16,
        )

    scores_3857: dict[str, np.ndarray] = {}
    for key in CRITERIA_KEYS:
        with rasterio.open(base_dir / f"{key}_score.tif") as src:
            dst = np.full((dst_h, dst_w), 0, dtype=np.uint8)
            reproject(
                source=rasterio.band(src, 1),
                destination=dst,
                src_nodata=0,
                dst_transform=dst_transform,
                dst_crs=dst_crs,
                dst_nodata=0,
                resampling=Resampling.nearest,
                warp_mem_limit=16,
            )
            scores_3857[key] = dst

    return _finalize_display_grid(
        scope,
        dst_transform,
        dst_crs,
        dst_w,
        dst_h,
        excl_3857,
        scores_3857,
        clip_geometries_wgs84,
    )


def _encode_rgba_png_fast(rgba: np.ndarray) -> bytes:
    img = Image.fromarray(rgba, mode="RGBA")
    buf = io.BytesIO()
    img.save(buf, format="PNG", compress_level=1)
    return buf.getvalue()


def render_wlc_png(grid: DisplayGrid, norm_weights: dict[str, float]) -> bytes:
    """Fast LUT-based RGBA rendering for live WLC weights."""
    total_px = grid.height * grid.width
    rgba_flat = np.zeros((total_px, 4), dtype=np.uint8)

    if grid.valid_wlc_indices.size > 0:
        acc = np.zeros(grid.valid_wlc_indices.size, dtype=np.float32)
        for key in CRITERIA_KEYS:
            w = float(norm_weights.get(key, 0.0))
            if w > 0.0:
                acc += grid.valid_scores_u8[key] * np.float32(w)

        scale = np.float32((_LUT_SIZE - 1) / 9.0)
        lut_idx = np.clip(((acc - np.float32(1.0)) * scale).astype(np.int32), 0, _LUT_SIZE - 1)
        rgba_flat[grid.valid_wlc_indices] = _COLOR_LUT[lut_idx]

    return _encode_rgba_png_fast(rgba_flat.reshape((grid.height, grid.width, 4)))


def render_raa_png(
    grid: DisplayGrid,
    norm_weights: dict[str, float],
    min_score: float = 5.0,
) -> bytes:
    """Fast LUT-based RGBA rendering showing only RAA-eligible pixels (WLC >= 5.0) scaled 5 -> 10."""
    total_px = grid.height * grid.width
    rgba_flat = np.zeros((total_px, 4), dtype=np.uint8)

    if grid.valid_wlc_indices.size > 0:
        acc = np.zeros(grid.valid_wlc_indices.size, dtype=np.float32)
        for key in CRITERIA_KEYS:
            w = float(norm_weights.get(key, 0.0))
            if w > 0.0:
                acc += grid.valid_scores_u8[key] * np.float32(w)

        threshold = np.float32(min_score)
        raa_mask = acc >= threshold
        if np.any(raa_mask):
            raa_vals = acc[raa_mask]
            raa_indices = grid.valid_wlc_indices[raa_mask]
            span = max(1e-3, 10.0 - float(min_score))
            scale = np.float32((_LUT_SIZE - 1) / span)
            lut_idx = np.clip(((raa_vals - threshold) * scale).astype(np.int32), 0, _LUT_SIZE - 1)
            rgba_flat[raa_indices] = _COLOR_LUT[lut_idx]

    return _encode_rgba_png_fast(rgba_flat.reshape((grid.height, grid.width, 4)))


def render_static_layer_png(grid: DisplayGrid, layer: str) -> bytes:
    """Render and memoize static exclusion or single-criterion score layer."""
    cached = grid.static_png_cache.get(layer)
    if cached is not None:
        return cached

    rgba = np.zeros((grid.height, grid.width, 4), dtype=np.uint8)
    if layer == "exclusion":
        eligible = grid.inside_clip & (grid.exclusion_u8 == 0)
        excluded = grid.inside_clip & (grid.exclusion_u8 == 1)
        rgba[eligible] = [34, 197, 94, 155]   # Green eligible
        rgba[excluded] = [220, 38, 38, 180]   # Red excluded
    elif layer in grid.scores_u8:
        arr = grid.scores_u8[layer]
        valid = grid.inside_clip & (arr > 0)
        if np.any(valid):
            vals = np.clip(arr[valid].astype(np.float32), 1.0, 10.0)
            scale = np.float32((_LUT_SIZE - 1) / 9.0)
            lut_idx = np.clip(((vals - np.float32(1.0)) * scale).astype(np.int32), 0, _LUT_SIZE - 1)
            rgba[valid] = _COLOR_LUT[lut_idx]
    else:
        raise KeyError(f"Unknown raster layer '{layer}'.")

    png_bytes = _encode_rgba_png_fast(rgba)
    grid.static_png_cache[layer] = png_bytes
    return png_bytes
