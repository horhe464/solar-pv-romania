from __future__ import annotations

import numpy as np
from fastapi import APIRouter, HTTPException, Query, Response

from scoring import CRITERIA_KEYS, SOLAR_AHP_WEIGHTS, default_ahp_matrix, evaluate_ahp_matrix

from ..raster_render import render_raa_png, render_static_layer_png, render_wlc_png
from ..schemas import (
    AhpEvaluateRequest,
    AhpEvaluateResponse,
    AnalyzeRequest,
    AnalyzeResponse,
    PixelInspectResponse,
)
from ..state import app_state, normalize_weights

router = APIRouter(prefix="/api", tags=["analysis"])


def _extract_query_weights(
    power_grid: float | None,
    roads: float | None,
    ghi: float | None,
    slope: float | None,
    vegetation: float | None,
    protected_areas: float | None,
    land_use: float | None,
    uat_economic: float | None,
) -> dict[str, float] | None:
    raw = {
        "power_grid": power_grid,
        "roads": roads,
        "ghi": ghi,
        "slope": slope,
        "vegetation": vegetation,
        "protected_areas": protected_areas,
        "land_use": land_use,
        "uat_economic": uat_economic,
    }
    if all(v is None for v in raw.values()):
        return None
    return {
        k: float(SOLAR_AHP_WEIGHTS[k] if v is None else v)
        for k, v in raw.items()
    }


@router.api_route("/health", methods=["GET", "HEAD"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/meta")
def get_metadata() -> dict:
    app_state.ensure_loaded()
    counties_list = sorted(
        [
            c
            for mn, c in app_state.county_by_mn.items()
            if mn in app_state.available_counties
        ],
        key=lambda x: x["name"],
    )
    mat = np.round(default_ahp_matrix(SOLAR_AHP_WEIGHTS), 4).tolist()
    return {
        "criteria_keys": list(CRITERIA_KEYS),
        "default_weights": dict(SOLAR_AHP_WEIGHTS),
        "default_ahp_matrix": mat,
        "counties": counties_list,
        "raa_params": {
            "min_score": 5.0,
            "mw_per_ha": 0.5,
            "economic_factor": 0.10,
        },
    }


@router.get("/boundaries/{scope}")
def get_boundaries(scope: str) -> dict:
    try:
        return app_state.get_boundaries_geojson(scope)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/analyze", response_model=AnalyzeResponse)
def run_analysis(req: AnalyzeRequest) -> AnalyzeResponse:
    try:
        return app_state.analyze(req.scope, req.weights)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/raster/{scope}/{layer}.png")
def get_raster_png(
    scope: str,
    layer: str,
    power_grid: float | None = Query(default=None),
    roads: float | None = Query(default=None),
    ghi: float | None = Query(default=None),
    slope: float | None = Query(default=None),
    vegetation: float | None = Query(default=None),
    protected_areas: float | None = Query(default=None),
    land_use: float | None = Query(default=None),
    uat_economic: float | None = Query(default=None),
) -> Response:
    try:
        ctx = app_state.get_scope_context(scope)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    if layer in ("wlc", "raa"):
        q_weights = _extract_query_weights(
            power_grid, roads, ghi, slope, vegetation, protected_areas, land_use, uat_economic
        )
        norm_w = normalize_weights(q_weights)
        png_bytes = (
            render_wlc_png(ctx.display_grid, norm_w)
            if layer == "wlc"
            else render_raa_png(ctx.display_grid, norm_w)
        )
        cache_ctrl = "public, max-age=300"
    elif layer == "exclusion" or layer in CRITERIA_KEYS:
        png_bytes = render_static_layer_png(ctx.display_grid, layer)
        cache_ctrl = "public, max-age=86400"
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported layer '{layer}'.")

    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"Cache-Control": cache_ctrl},
    )


@router.get("/inspect", response_model=PixelInspectResponse)
def inspect_location(
    scope: str = Query(default="national"),
    lat: float = Query(...),
    lon: float = Query(...),
    power_grid: float | None = Query(default=None),
    roads: float | None = Query(default=None),
    ghi: float | None = Query(default=None),
    slope: float | None = Query(default=None),
    vegetation: float | None = Query(default=None),
    protected_areas: float | None = Query(default=None),
    land_use: float | None = Query(default=None),
    uat_economic: float | None = Query(default=None),
) -> PixelInspectResponse:
    q_weights = _extract_query_weights(
        power_grid, roads, ghi, slope, vegetation, protected_areas, land_use, uat_economic
    )
    try:
        return app_state.inspect_pixel(scope=scope, lat=lat, lon=lon, raw_weights=q_weights)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/ahp/evaluate", response_model=AhpEvaluateResponse)
def evaluate_ahp(req: AhpEvaluateRequest) -> AhpEvaluateResponse:
    try:
        mat = np.asarray(req.matrix, dtype="float64")
        weights, cr, lambda_max = evaluate_ahp_matrix(mat, CRITERIA_KEYS)
        return AhpEvaluateResponse(
            weights=weights,
            cr=round(float(cr), 4),
            lambda_max=round(float(lambda_max), 4),
            is_consistent=bool(cr < 0.10),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
