from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    scope: str = Field(default="national", description="'national' or county mnemonic (e.g. 'BH')")
    weights: dict[str, float] | None = Field(default=None, description="Raw or normalized criterion weights")


class AhpEvaluateRequest(BaseModel):
    matrix: list[list[float]] = Field(..., description="8x8 reciprocal pairwise Saaty matrix")


class AhpEvaluateResponse(BaseModel):
    weights: dict[str, float]
    cr: float
    lambda_max: float
    is_consistent: bool


class KpiSummary(BaseModel):
    total_area_ha: float
    raa_area_ha: float
    raa_area_pct: float
    mean_wlc_score: float
    technical_potential_mw: float
    economic_potential_mw: float


class ClassRow(BaseModel):
    suitability_class: str
    is_total: bool
    raa_eligible: bool
    area_ha: float
    area_pct: float
    technical_potential_mw: float
    economic_potential_mw: float


class ZoneRow(BaseModel):
    zone_id: int
    name: str
    mnemonic: str | None = None
    region: str | None = None
    county: str | None = None
    uat_type: str | None = None
    total_area_ha: float
    excluded_area_pct: float
    raa_area_ha: float
    raa_area_pct: float
    mean_wlc_score: float | None
    technical_potential_mw: float
    economic_potential_mw: float
    bbox: list[float] | None = None
    mean_wlc_score_30m: float | None = None
    economic_potential_mw_30m: float | None = None


class AnalyzeResponse(BaseModel):
    scope: str
    resolution_m: int
    normalized_weights: dict[str, float]
    bounds_wgs84: list[float]  # [west, south, east, north]
    image_coordinates: list[list[float]]  # [[west, north], [east, north], [east, south], [west, south]]
    kpis: KpiSummary
    classes: list[ClassRow]
    zones: list[ZoneRow]


class ExportRequest(BaseModel):
    scope: str = Field(default="national")
    weights: dict[str, float] | None = Field(default=None)
    layer: str = Field(default="wlc")
    lang: Literal["ro", "en"] = Field(default="ro")


class PixelCriterionDetail(BaseModel):
    key: str
    score: int | None
    weight: float
    weighted_contribution: float | None


class PixelInspectResponse(BaseModel):
    inside: bool
    scope: str
    lat: float
    lon: float
    x_3844: float
    y_3844: float
    excluded: bool | None = None
    wlc_score: float | None = None
    raa_eligible: bool | None = None
    county_name: str | None = None
    county_mnemonic: str | None = None
    uat_name: str | None = None
    uat_type: str | None = None
    criteria: list[PixelCriterionDetail] = Field(default_factory=list)
