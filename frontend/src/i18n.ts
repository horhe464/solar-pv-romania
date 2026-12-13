import type { BasemapKey, CriterionKey, Lang } from './types';

export const CRITERIA_ORDER: CriterionKey[] = [
  'power_grid',
  'roads',
  'ghi',
  'slope',
  'vegetation',
  'protected_areas',
  'land_use',
  'uat_economic',
];

export const CRITERIA_LABELS: Record<Lang, Record<CriterionKey, string>> = {
  ro: {
    power_grid: 'Rețea electrică',
    roads: 'Acces rutier',
    ghi: 'Radiație solară (GHI)',
    slope: 'Panta terenului',
    vegetation: 'Vegetație valoroasă',
    protected_areas: 'Arii naturale protejate',
    land_use: 'Utilizarea terenului (CLC)',
    uat_economic: 'Dezvoltare economică UAT',
  },
  en: {
    power_grid: 'Power Grid',
    roads: 'Road Access',
    ghi: 'Solar Irradiance (GHI)',
    slope: 'Terrain Slope',
    vegetation: 'Valuable Vegetation',
    protected_areas: 'Protected Natural Areas',
    land_use: 'Land Use (CLC)',
    uat_economic: 'UAT Economic Standing',
  },
};

export const CRITERIA_SHORT: Record<Lang, Record<CriterionKey, string>> = {
  ro: {
    power_grid: 'Retea el.',
    roads: 'Drumuri',
    ghi: 'GHI Solar',
    slope: 'Panta',
    vegetation: 'Vegetatie',
    protected_areas: 'Arii prot.',
    land_use: 'Teren CLC',
    uat_economic: 'Econ. UAT',
  },
  en: {
    power_grid: 'Grid',
    roads: 'Roads',
    ghi: 'GHI',
    slope: 'Slope',
    vegetation: 'Vegetation',
    protected_areas: 'Protected',
    land_use: 'Land CLC',
    uat_economic: 'UAT Econ',
  },
};

export const UAT_TYPE_LABELS: Record<Lang, Record<string, string>> = {
  ro: {
    comuna: 'Comună',
    oras: 'Oraș',
    municipiu: 'Municipiu',
    municipiu_resedinta: 'Municipiu reședință',
    sector: 'Sector',
  },
  en: {
    comuna: 'Commune',
    oras: 'Town',
    municipiu: 'Municipality',
    municipiu_resedinta: 'County Seat',
    sector: 'Sector',
  },
};

export interface BasemapConfig {
  key: BasemapKey;
  label: Record<Lang, string>;
  tiles: string[];
  attribution: string;
  tileSize?: number;
}

export const BASEMAPS: Record<BasemapKey, BasemapConfig> = {
  esri_dark: {
    key: 'esri_dark',
    label: { ro: 'Esri Dark Gray', en: 'Esri Dark Gray' },
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: 'Esri, HERE, Garmin',
  },
  esri_sat: {
    key: 'esri_sat',
    label: { ro: 'Esri Satelit', en: 'Esri Satellite' },
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: 'Esri, Maxar, Earthstar Geographics',
  },
  esri_light: {
    key: 'esri_light',
    label: { ro: 'Esri Light Gray', en: 'Esri Light Gray' },
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: 'Esri, HERE, Garmin',
  },
  osm: {
    key: 'osm',
    label: { ro: 'OpenStreetMap', en: 'OpenStreetMap' },
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '© OpenStreetMap contributors',
  },
  opentopo: {
    key: 'opentopo',
    label: { ro: 'OpenTopoMap', en: 'OpenTopoMap' },
    tiles: [
      'https://a.tile.opentopomap.org/{z}/{x}/{y}.png',
      'https://b.tile.opentopomap.org/{z}/{x}/{y}.png',
    ],
    attribution: '© OpenTopoMap (CC-BY-SA)',
  },
};

export const UI_TEXT = {
  ro: {
    eyebrow: 'PLATFORMA NAȚIONALĂ MCDA · METODOLOGIE RENEWLAND',
    appTitle: 'Solar PV România',
    appSubtitle: 'Pretabilitate Fotovoltaică și Zone de Accelerare Regenerabilă (RAA)',
    backToNational: 'România (100m)',
    recalculating: 'Se recalculează WLC...',
    loadingBundle: 'Se încarcă grila spațială...',

    // Sidebar
    secScope: 'SCARĂ SPAȚIALĂ',
    scopeNational: 'Național (100m)',
    scopeCounty: 'Județ (30m)',
    selectCounty: 'Selectează județul',
    secMapControls: 'STRATURI & HARTĂ',
    rasterLayer: 'Strat raster activ',
    layerWlc: 'Scor pretabilitate (MCDA)',
    layerRaa: 'Doar zone RAA (scor ≥ 5)',
    layerExclusion: 'Mască excludere',
    basemap: 'Hartă fundal',
    adminBoundaries: 'Limite administrative',
    rasterOpacity: 'Opacitate raster',
    secWeights: 'PONDERI MCDA (WLC)',
    openAhpMatrix: 'Matrice AHP Saaty',
    resetAhp: 'Resetează AHP',
    weightSumLabel: 'Sumă brută',
    normalizedLabel: 'Normalizată: 100%',
    liveModeHint: 'Recalculare live automată (250 ms)',

    // KPIs
    kpiArea: 'Suprafață totală',
    kpiAreaSub: 'Teritoriu analizat valid',
    kpiRaa: 'Suprafață RAA (≥ 5)',
    kpiRaaSub: 'din suprafața totală',
    kpiMean: 'Scor mediu WLC',
    kpiMeanSub: 'Scală 1.0 – 10.0',
    kpiEcon: 'Potențial economic',
    kpiEconSub: 'Potențial tehnic (factor 10%):',

    // Map Legend & Tooltips
    legendTitle: 'LEGENDĂ',
    legendLow: 'Scăzut (1)',
    legendRaaLow: 'Prag RAA (5)',
    legendHigh: 'Ridicat (10)',
    legendEligible: 'Eligibil',
    legendExcluded: 'Exclus',
    mapNoteNational: 'Grilă națională 100 m · Click: inspector pixel · Dublu-click: județ 30m',
    mapNoteCounty: 'Grilă județeană 30 m · Click oriunde pe hartă pentru profilul pixelului',
    ttCounty: 'Județ',
    ttUat: 'UAT',
    ttMeanScore: 'Scor mediu WLC',
    ttRaaArea: 'Suprafață RAA',
    ttEconMw: 'Potențial economic',
    ttDoubleClickHint: 'Dublu-click pentru grila 30m',

    // Pixel Inspector
    inspectorTitle: 'INSPECTOR LOCAȚIE (PIXEL)',
    inspectorOutside: 'Punct în afara ariei active de analiză.',
    inspectorStatusRaa: 'ELIGIBIL RAA (S ≥ 5.0)',
    inspectorStatusLow: 'ELIGIBIL · SUB PRAG RAA (< 5.0)',
    inspectorStatusExcl: 'EXCLUS (RESTRICȚIE STRICTĂ)',
    inspectorOpenCounty30m: 'Deschide',
    inspectorCriteriaTitle: 'Profil criterii în acest pixel (1–10)',
    inspectorContrib: 'contribuție',

    // Drawer Tabs
    tabStats: 'Statistici',
    tabMethod: 'Metodologie',
    tabExport: 'Descărcare',
    toggleDrawerOpen: 'Panou Date',
    toggleDrawerClose: 'Ascunde Panou',

    // Stats Tab
    statsPanelTitle: 'Statistici & Clasament Teritorial',
    statsOpenModal: 'Vizualizare extinsă',
    statsCloseModal: 'Închide',
    statsModalSubtitleNat:
      'Sinteză națională la 100m pe toate cele 42 de județe · Click pe un rând sau pe o bară pentru zoom pe hartă',
    statsModalSubtitleCty:
      'Sinteză județeană la 30m pe UAT-uri · Click pe un rând sau pe o bară pentru zoom pe hartă',
    statsClassesTitle: 'Distribuție pe clase de pretabilitate',
    statsChartClasses: 'Suprafață pe clase de pretabilitate [ha]',
    classBarPrefix: 'Clasa',
    colClass: 'Clasa Pretabilitate',
    colRaa: 'Eligibil RAA (>=5)',
    colAreaHa: 'Suprafata [ha]',
    colTotalAreaHa: 'Suprafata Totala [ha]',
    colSharePct: 'Suprafata [%]',
    colTechMw: 'Potential Tehnic [MW]',
    colEconMw: 'Potential Economic [MW]',
    yes: 'Da',
    no: 'Nu',
    statsZonesNat: 'Clasament județe (click pe rând pentru zoom)',
    statsZonesCty: 'Clasament UAT-uri (click pe rând pentru zoom)',
    searchPlaceholder: 'Caută județ sau UAT după nume...',
    noResults: 'Niciun rezultat găsit.',
    colName: 'Nume',
    colCode: 'Cod Judet',
    colType: 'Tip UAT',
    colRegion: 'Regiune',
    colExclPct: 'Suprafata Exclusa [%]',
    colRaaHa: 'Suprafata RAA [ha]',
    colRaaPct: 'Suprafata RAA [%]',
    colMean: 'Scor Mediu WLC',
    colAction: 'Grila 30m',
    statsTop15: 'Top 15 după potențial economic [MW]',
    compareAhp30m: 'Comparație cu valorile AHP standard precalculate la 30m',
    colMean100m: 'Scor Mediu WLC 100m',
    colMean30m: 'Scor Mediu WLC 30m (AHP)',
    colEcon100m: 'Potential Economic 100m [MW]',
    colEcon30m: 'Potential Economic 30m [MW]',

    // Methodology Tab
    methodTitle: 'Metodologie MCDA & RAA (RENewLand)',
    methodWlcTitle: '1. Combinație Liniară Ponderată (WLC)',
    methodWlcDesc:
      'Pretabilitatea fotovoltaică S ∈ [1, 10] este calculată pentru fiecare pixel eligibil (100m național / 30m județean) prin agregarea celor 8 criterii normalizate:',
    methodExclTitle: '2. Mască de Excludere Strictă',
    methodExclItems: [
      'Zone construite, localități, corpuri de apă și zone umede (Corine Land Cover 2018)',
      'Arii naturale strict protejate și zone tampon incompatibile',
      'Pantă teren excesivă (> 15°) sau categorii de folosință restricționate',
    ],
    methodRaaTitle: '3. Parametri Ficși Zone de Accelerare Regenerabilă (RAA)',
    methodRaaItems: [
      'Prag de eligibilitate RAA: pixeli cu scor MCDA S ≥ 5.0',
      'Densitate capacitate tehnică instalabilă: 0.5 MW / ha',
      'Factor potențial economic realist: 10% din potențialul tehnic',
    ],
    methodWeightsTitle: '4. Ponderi Active vs. Referința AHP RENewLand',
    colCriterion: 'Criteriu',
    colAhpStd: 'AHP Standard [%]',
    colActiveW: 'Pondere Activa [%]',
    colDelta: 'Diferenta [pp]',

    // Export Tab
    exportTitle: 'Descărcare Date GIS & Tabele',
    exportSubtitle: 'Fișierele sunt generate la cerere pe baza scării active și a ponderilor curente.',
    exportRasterSec: 'STRATURI RASTER (GEOTIFF · EPSG:3844)',
    exportTableSec: 'TABELE STATISTICE & CONFIGURAȚIE (CSV / JSON)',
    exportVectorSec: 'LIMITE ADMINISTRATIVE CU SCORURI (WGS84)',
    dlWlcTif: 'Scor Pretabilitate MCDA (.tif)',
    dlLayerTif: 'Stratul Activ Afișat pe Hartă (.tif)',
    dlExclTif: 'Mască Excludere (.tif)',
    dlClassesCsv: 'Distribuție Clase Pretabilitate (.csv)',
    dlZonesCsv: 'Clasament și Statistici Zone (.csv)',
    dlWeightsJson: 'Configurație Ponderi Active (.json)',
    dlGeojson: 'Limite + Scoruri Calculate (.geojson)',
    dlGpkg: 'Limite + Scoruri Calculate (.gpkg)',
    downloading: 'Se generează...',

    // AHP Modal
    ahpTitle: 'Matrice Interactivă AHP Saaty (Comparare în Perechi)',
    ahpSubtitle:
      'Ajustează raportul de importanță între criteriul pe rând (i) și criteriul pe coloană (j). Celulele de sub diagonală se actualizează automat reciproc (1 / a_ij).',
    ahpConsistent: 'CONSISTENTĂ (CR < 0.10)',
    ahpInconsistent: 'INCONSISTENTĂ (CR ≥ 0.10 — revizuiește comparațiile)',
    ahpApply: 'Aplică ponderile AHP',
    ahpReset: 'Resetează la RENewLand',
    ahpClose: 'Închide',
    ahpResultingWeights: 'Ponderi rezultate din vectorul propriu principal',
  },
  en: {
    eyebrow: 'NATIONAL MCDA SPATIAL PLATFORM · RENEWLAND METHODOLOGY',
    appTitle: 'Solar PV Romania',
    appSubtitle: 'Photovoltaic Suitability and Renewable Acceleration Areas (RAA)',
    backToNational: 'Romania (100m)',
    recalculating: 'Recomputing WLC...',
    loadingBundle: 'Loading spatial grid...',

    // Sidebar
    secScope: 'SPATIAL SCALE',
    scopeNational: 'National (100m)',
    scopeCounty: 'County (30m)',
    selectCounty: 'Select county',
    secMapControls: 'LAYERS & MAP',
    rasterLayer: 'Active raster layer',
    layerWlc: 'Suitability Score (MCDA)',
    layerRaa: 'RAA Zones Only (score ≥ 5)',
    layerExclusion: 'Exclusion Mask',
    basemap: 'Basemap',
    adminBoundaries: 'Admin boundaries',
    rasterOpacity: 'Raster opacity',
    secWeights: 'MCDA WEIGHTS (WLC)',
    openAhpMatrix: 'Saaty AHP Matrix',
    resetAhp: 'Reset AHP',
    weightSumLabel: 'Raw sum',
    normalizedLabel: 'Normalized: 100%',
    liveModeHint: 'Automatic live recalculation (250 ms)',

    // KPIs
    kpiArea: 'Total Area',
    kpiAreaSub: 'Valid analyzed territory',
    kpiRaa: 'RAA Area (≥ 5)',
    kpiRaaSub: 'of total area',
    kpiMean: 'Mean WLC Score',
    kpiMeanSub: 'Scale 1.0 – 10.0',
    kpiEcon: 'Economic Potential',
    kpiEconSub: 'Technical potential (10% factor):',

    // Map Legend & Tooltips
    legendTitle: 'LEGEND',
    legendLow: 'Low (1)',
    legendRaaLow: 'RAA Threshold (5)',
    legendHigh: 'High (10)',
    legendEligible: 'Eligible',
    legendExcluded: 'Excluded',
    mapNoteNational: 'National 100 m grid · Click: pixel inspector · Double-click: 30m county',
    mapNoteCounty: 'County 30 m grid · Click anywhere on map for pixel profile',
    ttCounty: 'County',
    ttUat: 'UAT',
    ttMeanScore: 'Mean WLC score',
    ttRaaArea: 'RAA area',
    ttEconMw: 'Economic potential',
    ttDoubleClickHint: 'Double-click for 30m grid',

    // Pixel Inspector
    inspectorTitle: 'LOCATION (PIXEL) INSPECTOR',
    inspectorOutside: 'Point is outside the active analysis boundary.',
    inspectorStatusRaa: 'RAA ELIGIBLE (S ≥ 5.0)',
    inspectorStatusLow: 'ELIGIBLE · BELOW RAA (< 5.0)',
    inspectorStatusExcl: 'EXCLUDED (HARD RESTRICTION)',
    inspectorOpenCounty30m: 'Open',
    inspectorCriteriaTitle: 'Criterion scores at this pixel (1–10)',
    inspectorContrib: 'contrib.',

    // Drawer Tabs
    tabStats: 'Statistics',
    tabMethod: 'Methodology',
    tabExport: 'Download',
    toggleDrawerOpen: 'Data Panel',
    toggleDrawerClose: 'Hide Panel',

    // Stats Tab
    statsPanelTitle: 'Spatial Statistics & Ranking',
    statsOpenModal: 'Expanded view',
    statsCloseModal: 'Close',
    statsModalSubtitleNat:
      'National 100m summary across all 42 counties · Click any row or bar to zoom on map',
    statsModalSubtitleCty:
      'County 30m summary across UATs · Click any row or bar to zoom on map',
    statsClassesTitle: 'Suitability Class Distribution',
    statsChartClasses: 'Area by suitability class [ha]',
    classBarPrefix: 'Class',
    colClass: 'Suitability Class',
    colRaa: 'RAA Eligible (>=5)',
    colAreaHa: 'Area [ha]',
    colTotalAreaHa: 'Total Area [ha]',
    colSharePct: 'Area [%]',
    colTechMw: 'Technical Potential [MW]',
    colEconMw: 'Economic Potential [MW]',
    yes: 'Yes',
    no: 'No',
    statsZonesNat: 'County Ranking (click row to zoom)',
    statsZonesCty: 'UAT Ranking (click row to zoom)',
    searchPlaceholder: 'Search county or UAT by name...',
    noResults: 'No matching records found.',
    colName: 'Name',
    colCode: 'County Code',
    colType: 'UAT Type',
    colRegion: 'Region',
    colExclPct: 'Excluded Area [%]',
    colRaaHa: 'RAA Area [ha]',
    colRaaPct: 'RAA Area [%]',
    colMean: 'Mean WLC Score',
    colAction: '30m Grid',
    statsTop15: 'Top 15 by economic potential [MW]',
    compareAhp30m: 'Comparison with precomputed 30m standard AHP baseline',
    colMean100m: 'Mean WLC Score 100m',
    colMean30m: 'Mean WLC Score 30m (AHP)',
    colEcon100m: 'Economic Potential 100m [MW]',
    colEcon30m: 'Economic Potential 30m [MW]',

    // Methodology Tab
    methodTitle: 'MCDA & RAA Methodology (RENewLand)',
    methodWlcTitle: '1. Weighted Linear Combination (WLC)',
    methodWlcDesc:
      'Photovoltaic suitability S ∈ [1, 10] is calculated per eligible pixel (100m national / 30m county) across 8 normalized criteria:',
    methodExclTitle: '2. Hard Exclusion Mask',
    methodExclItems: [
      'Urban built-up areas, settlements, water bodies, and wetlands (Corine Land Cover 2018)',
      'Strictly protected natural areas and incompatible buffer zones',
      'Excessive terrain slope (> 15°) or restricted land cover classes',
    ],
    methodRaaTitle: '3. Fixed Renewable Acceleration Areas (RAA) Parameters',
    methodRaaItems: [
      'RAA eligibility threshold: pixels with MCDA score S ≥ 5.0',
      'Technical installable capacity density: 0.5 MW / ha',
      'Realistic economic potential factor: 10% of technical capacity',
    ],
    methodWeightsTitle: '4. Active Weights vs. RENewLand AHP Reference',
    colCriterion: 'Criterion',
    colAhpStd: 'Standard AHP [%]',
    colActiveW: 'Active Weight [%]',
    colDelta: 'Difference [pp]',

    // Export Tab
    exportTitle: 'Download GIS Data & Tables',
    exportSubtitle: 'Files are generated on demand for the active spatial scale and current weights.',
    exportRasterSec: 'RASTER LAYERS (GEOTIFF · EPSG:3844)',
    exportTableSec: 'STATISTICAL TABLES & CONFIG (CSV / JSON)',
    exportVectorSec: 'SCORED ADMINISTRATIVE BOUNDARIES (WGS84)',
    dlWlcTif: 'MCDA Suitability Score (.tif)',
    dlLayerTif: 'Currently Displayed Active Layer (.tif)',
    dlExclTif: 'Exclusion Mask (.tif)',
    dlClassesCsv: 'Suitability Class Distribution (.csv)',
    dlZonesCsv: 'Zone Ranking & Statistics (.csv)',
    dlWeightsJson: 'Active Weights Configuration (.json)',
    dlGeojson: 'Boundaries + Computed Scores (.geojson)',
    dlGpkg: 'Boundaries + Computed Scores (.gpkg)',
    downloading: 'Generating...',

    // AHP Modal
    ahpTitle: 'Interactive Saaty AHP Pairwise Matrix',
    ahpSubtitle:
      'Adjust relative importance between row criterion (i) and column criterion (j). Lower-diagonal cells update reciprocally (1 / a_ij).',
    ahpConsistent: 'CONSISTENT (CR < 0.10)',
    ahpInconsistent: 'INCONSISTENT (CR ≥ 0.10 — review comparisons)',
    ahpApply: 'Apply AHP Weights',
    ahpReset: 'Reset to RENewLand',
    ahpClose: 'Close',
    ahpResultingWeights: 'Resulting principal eigenvector weights',
  },
} as const;
