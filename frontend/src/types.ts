export type Lang = 'ro' | 'en';

export type CriterionKey =
  | 'power_grid'
  | 'roads'
  | 'ghi'
  | 'slope'
  | 'vegetation'
  | 'protected_areas'
  | 'land_use'
  | 'uat_economic';

export type LayerKey = 'wlc' | 'raa' | 'exclusion' | CriterionKey;

export type BasemapKey = 'esri_dark' | 'esri_sat' | 'esri_light' | 'osm' | 'opentopo';

export type DrawerTab = 'stats' | 'method' | 'export';

export type WeightsMap = Record<CriterionKey, number>;

export interface CountyMeta {
  county_idx: number;
  mnemonic: string;
  name: string;
  region: string;
  bbox: [number, number, number, number];
}

export interface MetaResponse {
  criteria_keys: CriterionKey[];
  default_weights: WeightsMap;
  default_ahp_matrix: number[][];
  counties: CountyMeta[];
  raa_params: {
    min_score: number;
    mw_per_ha: number;
    economic_factor: number;
  };
}

export interface KpiSummary {
  total_area_ha: number;
  raa_area_ha: number;
  raa_area_pct: number;
  mean_wlc_score: number;
  technical_potential_mw: number;
  economic_potential_mw: number;
}

export interface ClassRow {
  suitability_class: string;
  is_total: boolean;
  raa_eligible: boolean;
  area_ha: number;
  area_pct: number;
  technical_potential_mw: number;
  economic_potential_mw: number;
}

export interface ZoneRow {
  zone_id: number;
  name: string;
  mnemonic?: string | null;
  region?: string | null;
  county?: string | null;
  uat_type?: string | null;
  total_area_ha: number;
  excluded_area_pct: number;
  raa_area_ha: number;
  raa_area_pct: number;
  mean_wlc_score: number | null;
  technical_potential_mw: number;
  economic_potential_mw: number;
  bbox?: [number, number, number, number] | null;
  mean_wlc_score_30m?: number | null;
  economic_potential_mw_30m?: number | null;
}

export interface AnalyzeResponse {
  scope: string;
  resolution_m: number;
  normalized_weights: WeightsMap;
  bounds_wgs84: [number, number, number, number];
  image_coordinates: [[number, number], [number, number], [number, number], [number, number]];
  kpis: KpiSummary;
  classes: ClassRow[];
  zones: ZoneRow[];
}

export interface PixelCriterionDetail {
  key: CriterionKey;
  score: number | null;
  weight: number;
  weighted_contribution: number | null;
}

export interface PixelInspectResponse {
  inside: boolean;
  scope: string;
  lat: number;
  lon: number;
  x_3844: number;
  y_3844: number;
  excluded?: boolean | null;
  wlc_score?: number | null;
  raa_eligible?: boolean | null;
  county_name?: string | null;
  county_mnemonic?: string | null;
  uat_name?: string | null;
  uat_type?: string | null;
  criteria: PixelCriterionDetail[];
}

export interface AhpEvaluateResponse {
  weights: WeightsMap;
  cr: number;
  lambda_max: number;
  is_consistent: boolean;
}

export type ExportArtifact =
  | 'wlc_tif'
  | 'layer_tif'
  | 'exclusion_tif'
  | 'classes_csv'
  | 'zones_csv'
  | 'weights_json'
  | 'boundaries_geojson'
  | 'boundaries_gpkg';
