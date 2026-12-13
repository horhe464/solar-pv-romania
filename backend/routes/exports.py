from __future__ import annotations

import json
import tempfile
from pathlib import Path

import geopandas as gpd
import pandas as pd
from fastapi import APIRouter, HTTPException, Response

from scoring import CRITERIA_KEYS

from ..schemas import ExportRequest
from ..state import app_state, normalize_weights

router = APIRouter(prefix="/api/export", tags=["export"])

_UAT_TYPE_LABELS = {
    "ro": {
        "comuna": "Comună",
        "oras": "Oraș",
        "municipiu": "Municipiu",
        "municipiu_resedinta": "Municipiu reședință",
        "sector": "Sector",
    },
    "en": {
        "comuna": "Commune",
        "oras": "Town",
        "municipiu": "Municipality",
        "municipiu_resedinta": "County Seat",
        "sector": "Sector",
    },
}


_CRITERIA_EXPORT_KEYS_RO = {
    "power_grid": "retea_electrica",
    "roads": "acces_rutier",
    "ghi": "radiatie_solara_ghi",
    "slope": "panta_terenului",
    "vegetation": "vegetatie_valoroasa",
    "protected_areas": "arii_naturale_protejate",
    "land_use": "utilizarea_terenului_clc",
    "uat_economic": "dezvoltare_economica_uat",
}

_CLASSES_COLUMN_MAP = {
    "ro": {
        "suitability_class": "clasa_pretabilitate",
        "raa_eligible": "eligibil_raa",
        "area_ha": "suprafata_ha",
        "area_pct": "suprafata_pct",
        "technical_potential_mw": "potential_tehnic_mw",
        "economic_potential_mw": "potential_economic_mw",
    },
    "en": {
        "suitability_class": "suitability_class",
        "raa_eligible": "raa_eligible",
        "area_ha": "area_ha",
        "area_pct": "area_pct",
        "technical_potential_mw": "technical_potential_mw",
        "economic_potential_mw": "economic_potential_mw",
    },
}

_ZONES_COLUMN_MAP = {
    "ro": {
        "SIRUTA": "siruta",
        "name": "nume",
        "mnemonic": "cod_judet",
        "region": "regiune",
        "county": "judet",
        "countyMn": "cod_judet",
        "uat_type": "tip_uat",
        "Population": "populatie",
        "Total Revenues": "venituri_buget_ron",
        "Revenue per capita": "venit_pe_locuitor_ron",
        "Economy Percentile": "rang_venit_pct",
        "score": "scor_economic_uat",
        "total_area_ha": "suprafata_totala_ha",
        "excluded_area_pct": "suprafata_exclusa_pct",
        "raa_area_ha": "suprafata_raa_ha",
        "raa_area_pct": "suprafata_raa_pct",
        "mean_wlc_score": "scor_mediu_wlc",
        "technical_potential_mw": "potential_tehnic_mw",
        "economic_potential_mw": "potential_economic_mw",
    },
    "en": {
        "SIRUTA": "siruta",
        "name": "name",
        "mnemonic": "county_code",
        "region": "region",
        "county": "county",
        "countyMn": "county_code",
        "uat_type": "uat_type",
        "Population": "population",
        "Total Revenues": "budget_revenues_ron",
        "Revenue per capita": "revenue_per_capita_ron",
        "Economy Percentile": "income_rank_pct",
        "score": "uat_economic_score",
        "total_area_ha": "total_area_ha",
        "excluded_area_pct": "excluded_area_pct",
        "raa_area_ha": "raa_area_ha",
        "raa_area_pct": "raa_area_pct",
        "mean_wlc_score": "mean_wlc_score",
        "technical_potential_mw": "technical_potential_mw",
        "economic_potential_mw": "economic_potential_mw",
    },
}

_DROP_EXPORT_COLS = ["county_idx", "uat_idx", "area_ha", "natLevName"]


def _norm_lang(lang: str) -> str:
    return "en" if str(lang).lower() == "en" else "ro"


def _localize_classes_df(df: pd.DataFrame, lang: str) -> pd.DataFrame:
    if df.empty:
        return df
    lkey = _norm_lang(lang)
    rename_map = _CLASSES_COLUMN_MAP[lkey]
    return df.rename(columns={k: v for k, v in rename_map.items() if k in df.columns}).copy()


_PREFERRED_ZONE_ORDER = [
    "SIRUTA",
    "name",
    "uat_type",
    "mnemonic",
    "county",
    "countyMn",
    "region",
    "total_area_ha",
    "excluded_area_pct",
    "raa_area_ha",
    "raa_area_pct",
    "mean_wlc_score",
    "technical_potential_mw",
    "economic_potential_mw",
    "Population",
    "Total Revenues",
    "Revenue per capita",
    "Economy Percentile",
    "score",
    "geometry",
]


def _localize_zones_table(df: pd.DataFrame | gpd.GeoDataFrame, lang: str):
    if df.empty:
        return df
    lkey = _norm_lang(lang)
    out = df.drop(columns=_DROP_EXPORT_COLS, errors="ignore").copy()
    ordered = [c for c in _PREFERRED_ZONE_ORDER if c in out.columns] + [
        c for c in out.columns if c not in _PREFERRED_ZONE_ORDER
    ]
    out = out[ordered]
    if "uat_type" in out.columns:
        out["uat_type"] = out["uat_type"].map(
            lambda v: _UAT_TYPE_LABELS[lkey].get(str(v), str(v))
        )
    rename_map = _ZONES_COLUMN_MAP[lkey]
    return out.rename(columns={k: v for k, v in rename_map.items() if k in out.columns})


def _build_scored_boundaries_gdf(scope: str, norm_weights: dict[str, float]) -> gpd.GeoDataFrame:
    analysis = app_state.analyze(scope, norm_weights)
    assert app_state.counties_gdf is not None and app_state.uats_gdf is not None

    id_col = "county_idx" if analysis.scope == "national" else "uat_idx"
    scores_df = pd.DataFrame(
        [
            {
                id_col: z.zone_id,
                "total_area_ha": z.total_area_ha,
                "excluded_area_pct": z.excluded_area_pct,
                "raa_area_ha": z.raa_area_ha,
                "raa_area_pct": z.raa_area_pct,
                "mean_wlc_score": z.mean_wlc_score,
                "technical_potential_mw": z.technical_potential_mw,
                "economic_potential_mw": z.economic_potential_mw,
            }
            for z in analysis.zones
        ]
    )

    if analysis.scope == "national":
        return app_state.counties_gdf.merge(scores_df, on="county_idx", how="left")
    sub_uats = app_state.uats_gdf[app_state.uats_gdf["countyMn"] == analysis.scope].copy()
    return sub_uats.merge(scores_df, on="uat_idx", how="left")


@router.post("/{artifact}")
def export_artifact(artifact: str, req: ExportRequest) -> Response:
    try:
        valid_scope = app_state.validate_scope(req.scope)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    norm_weights = normalize_weights(req.weights)
    lkey = _norm_lang(req.lang)
    is_ro = lkey == "ro"
    tag = "romania_100m" if valid_scope == "national" else f"{valid_scope}_30m"

    if artifact == "wlc_tif":
        data = app_state.export_raster_geotiff_bytes(valid_scope, norm_weights, layer="wlc")
        filename = f"solar_pretabilitate_mcda_{tag}.tif" if is_ro else f"solar_suitability_mcda_{tag}.tif"
        media_type = "image/tiff"

    elif artifact == "exclusion_tif":
        data = app_state.export_raster_geotiff_bytes(valid_scope, norm_weights, layer="exclusion")
        filename = f"solar_masca_excludere_{tag}.tif" if is_ro else f"solar_exclusion_mask_{tag}.tif"
        media_type = "image/tiff"

    elif artifact == "layer_tif":
        layer = req.layer
        if layer == "wlc":
            filename = f"solar_pretabilitate_mcda_{tag}.tif" if is_ro else f"solar_suitability_mcda_{tag}.tif"
        elif layer == "raa":
            filename = f"solar_zone_raa_{tag}.tif" if is_ro else f"solar_raa_zones_{tag}.tif"
        elif layer == "exclusion":
            filename = f"solar_masca_excludere_{tag}.tif" if is_ro else f"solar_exclusion_mask_{tag}.tif"
        elif layer in CRITERIA_KEYS:
            layer_slug = _CRITERIA_EXPORT_KEYS_RO.get(layer, layer) if is_ro else layer
            filename = f"solar_{layer_slug}_{tag}.tif"
        else:
            raise HTTPException(status_code=400, detail=f"Unknown layer '{layer}'.")
        data = app_state.export_raster_geotiff_bytes(valid_scope, norm_weights, layer=layer)
        media_type = "image/tiff"

    elif artifact == "classes_csv":
        analysis = app_state.analyze(valid_scope, norm_weights)
        classes_df = pd.DataFrame(
            [
                {
                    "suitability_class": c.suitability_class,
                    "raa_eligible": c.raa_eligible,
                    "area_ha": c.area_ha,
                    "area_pct": c.area_pct,
                    "technical_potential_mw": c.technical_potential_mw,
                    "economic_potential_mw": c.economic_potential_mw,
                }
                for c in analysis.classes
            ]
        )
        data = _localize_classes_df(classes_df, lkey).to_csv(index=False).encode("utf-8-sig")
        filename = f"solar_clase_{tag}.csv" if is_ro else f"solar_classes_{tag}.csv"
        media_type = "text/csv; charset=utf-8"

    elif artifact == "zones_csv":
        zone_gdf = _build_scored_boundaries_gdf(valid_scope, norm_weights)
        zones_full = zone_gdf.drop(columns=["geometry"], errors="ignore")
        if "economic_potential_mw" in zones_full.columns:
            zones_full = zones_full.sort_values("economic_potential_mw", ascending=False)
        data = _localize_zones_table(zones_full, lkey).to_csv(index=False).encode("utf-8-sig")
        filename = f"solar_clasament_{tag}.csv" if is_ro else f"solar_zones_{tag}.csv"
        media_type = "text/csv; charset=utf-8"

    elif artifact == "weights_json":
        res_m = 100 if valid_scope == "national" else 30
        if is_ro:
            payload = {
                "scara_spatiala": valid_scope,
                "rezolutie_m": res_m,
                "ponderi_normalizate": {
                    _CRITERIA_EXPORT_KEYS_RO.get(k, k): round(float(v), 6)
                    for k, v in norm_weights.items()
                },
                "parametri_raa": {
                    "scor_minim_wlc": 5.0,
                    "densitate_tehnica_mw_ha": 0.5,
                    "factor_economic": 0.10,
                },
            }
            filename = f"solar_ponderi_{tag}.json"
        else:
            payload = {
                "scope": valid_scope,
                "resolution_m": res_m,
                "normalized_weights": {k: round(float(v), 6) for k, v in norm_weights.items()},
                "raa_parameters": {
                    "min_wlc_score": 5.0,
                    "technical_density_mw_ha": 0.5,
                    "economic_factor": 0.10,
                },
            }
            filename = f"solar_weights_{tag}.json"
        data = json.dumps(payload, indent=2, ensure_ascii=False).encode("utf-8")
        media_type = "application/json"

    elif artifact == "boundaries_geojson":
        zone_gdf = _build_scored_boundaries_gdf(valid_scope, norm_weights)
        localized_gdf = _localize_zones_table(zone_gdf, lkey)
        data = localized_gdf.to_json().encode("utf-8")
        filename = f"solar_limite_{tag}.geojson" if is_ro else f"solar_boundaries_{tag}.geojson"
        media_type = "application/geo+json"

    elif artifact == "boundaries_gpkg":
        zone_gdf = _build_scored_boundaries_gdf(valid_scope, norm_weights)
        localized_gdf = _localize_zones_table(zone_gdf, lkey)
        gpkg_layer = "limite_scoruri" if is_ro else "scored_boundaries"
        with tempfile.TemporaryDirectory() as tmpdir:
            out_path = Path(tmpdir) / f"{gpkg_layer}.gpkg"
            localized_gdf.to_file(out_path, driver="GPKG", layer=gpkg_layer)
            data = out_path.read_bytes()
        filename = f"solar_limite_{tag}.gpkg" if is_ro else f"solar_boundaries_{tag}.gpkg"
        media_type = "application/geopackage+sqlite3"

    else:
        raise HTTPException(status_code=400, detail=f"Unsupported export artifact '{artifact}'.")

    return Response(
        content=data,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )
