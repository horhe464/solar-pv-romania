import type { CriterionKey, Lang } from './types';

export interface DataSourceRow {
  dataset: string;
  provider: string;
  detail: string;
  urlLabel: string;
  url: string;
  format: string;
  usage: string;
}

export interface ScoringStep {
  range: string;
  score: string;
  tone?: 'max' | 'step' | 'normal';
}

export interface CriterionMethodRow {
  key: CriterionKey;
  pillar: string;
  ahpPct: string;
  exclusion: string;
  unitNote?: string;
  scoringSteps: ScoringStep[];
}

export interface ExclusionBufferRow {
  feature: string;
  buffer: string;
  source: string;
}

export interface MethodologyContent {
  panelTitle: string;
  panelSubtitle: string;
  expandAll: string;
  collapseAll: string;
  openModalBtn: string;
  closeModalBtn: string;

  // Formulas (LaTeX)
  wlcFormulaLatex: string;
  ahpFormulaLatex: string;
  raaFormulaLatex: string;

  // Section 1: Legislative & RENewLand Context
  s1Title: string;
  s1Paragraphs: string[];
  s1Highlights: { label: string; value: string }[];

  // Section 2: Multi-Scale Spatial Architecture
  s2Title: string;
  s2Intro: string;
  s2Items: { title: string; desc: string }[];

  // Section 3: Datasets & Official Sources
  sDataTitle: string;
  sDataIntro: string;
  sDataColDataset: string;
  sDataColProvider: string;
  sDataColFormat: string;
  sDataColUsage: string;
  sDataRows: DataSourceRow[];
  sDataOsmNote: string;

  // Section 4: Mathematical Model (WLC + Saaty AHP)
  s3Title: string;
  s3WlcCaption: string;
  s3WlcNotes: string[];
  s3AhpCaption: string;
  s3AhpNotes: string[];
  s3Pillars: { name: string; share: string; desc: string }[];

  // Section 5: 8 Criteria Thresholds
  s4Title: string;
  s4Intro: string;
  s4ColCriterion: string;
  s4ColAhp: string;
  s4ColExclusion: string;
  s4ColThresholds: string;
  s4Rows: CriterionMethodRow[];
  s4EconNote: string;

  // Section 6: Hard Exclusion Mask & Buffers
  s5Title: string;
  s5Intro: string;
  s5ColFeature: string;
  s5ColBuffer: string;
  s5ColSource: string;
  s5Rows: ExclusionBufferRow[];

  // Section 7: RAA Threshold & PV Potential Estimation
  s6Title: string;
  s6Intro: string;
  s6Params: { label: string; value: string; desc: string }[];
  s6Factor10WhyTitle: string;
  s6Factor10WhyDesc: string;

  // Section 8: Limitations in Romania & Active Weights Comparison
  s7Title: string;
  s7CaveatsTitle: string;
  s7Caveats: string[];
  s7WeightsTitle: string;
}

const WLC_LATEX =
  'S(x,y) = \\sum_{i=1}^{8} w_i \\cdot s_i(x,y), \\quad \\sum_{i=1}^{8} w_i = 1, \\quad s_i \\in \\{1,\\dots,10\\}, \\quad S \\in [1, 10]';

const AHP_LATEX =
  'A \\cdot w = \\lambda_{\\max} \\cdot w, \\quad CI = \\frac{\\lambda_{\\max} - n}{n - 1}, \\quad CR = \\frac{CI}{RI_n} < 0.10 \\;\\; (n = 8,\\; RI_8 = 1.41)';

const RAA_LATEX =
  'P_{\\text{tech}} = A_{\\text{RAA}} \\times 0.5\\;\\text{MW/ha}, \\qquad P_{\\text{econ}} = 0.10 \\times P_{\\text{tech}} = A_{\\text{RAA}} \\times 0.05\\;\\text{MW/ha}';

export const METHODOLOGY_CONTENT: Record<Lang, MethodologyContent> = {
  ro: {
    panelTitle: 'Metodologie GIS-MCDA și Zone RAA (RENewLand)',
    panelSubtitle:
      'Sinteza tehnică a modelului multicriterial, a surselor de date oficiale, a pragurilor de scorare și a restricțiilor spațiale.',
    expandAll: 'Deschide toate',
    collapseAll: 'Restrânge toate',
    openModalBtn: 'Vizualizare extinsă',
    closeModalBtn: 'Închide',

    wlcFormulaLatex: WLC_LATEX,
    ahpFormulaLatex: AHP_LATEX,
    raaFormulaLatex: RAA_LATEX,

    s1Title: '1. Cadru legislativ (RED III) și metodologia RENewLand',
    s1Paragraphs: [
      'Directiva (UE) 2023/2413 (RED III, Art. 15c) și Ghidul SWD(2024) 333 final prevăd desemnarea Zonelor de Accelerare a Energiei Regenerabile (RAA) — areale cu impact redus asupra mediului, eligibile pentru avizare simplificată.',
      'Platforma aplică la scară națională (42 județe, 3.186 UAT-uri) metodologia GIS-MCDA elaborată în proiectul RENewLand (EPG, HUMEA, WWF, HUN-REN; Ghidul HUMEA 2024 și Raportul RENewLand, dec. 2025).',
    ],
    s1Highlights: [
      { label: 'Acoperire națională', value: '42 județe · 3.186 UAT-uri' },
      { label: 'Referință metodologică', value: 'RED III (Art. 15c) · RENewLand' },
      { label: 'Sistem de proiecție', value: 'EPSG:3844 (Stereo70)' },
      { label: 'Prag eligibilitate RAA', value: 'Scor WLC ≥ 5,0 / 10' },
    ],

    s2Title: '2. Arhitectură spațială multi-scară (100 m / 30 m)',
    s2Intro:
      'Întregul flux de prelucrare geospațială rulează în proiecția metrică Stereo70 (EPSG:3844), pe două rezoluții complementare:',
    s2Items: [
      {
        title: 'Grilă națională la 100 × 100 m (1,00 ha / pixel)',
        desc: 'Acoperă întregul teritoriu (~23,8 mil. ha) pentru analiza comparativă a celor 42 de județe și recalcularea interactivă a ponderilor.',
      },
      {
        title: 'Grile județene la 30 × 30 m (0,09 ha / pixel)',
        desc: 'Rezoluție de 11,1× mai fină pe unitatea de suprafață, fidelă coridoarelor de infrastructură, reliefului local și limitelor de intravilan.',
      },
      {
        title: 'Extensie exterioară de 10 km la limita județului',
        desc: 'Straturile vectoriale și DEM-ul sunt prelucrate cu o margine exterioară de 10 km înaintea calculului distanțelor euclidiene și al pantei (kernel Horn 3×3), eliminând efectele de margine.',
      },
    ],

    sDataTitle: '3. Seturi de date și surse oficiale',
    sDataIntro:
      'Datele provin din surse deschise europene și naționale, aduse unitar în proiecția Stereo70 (EPSG:3844):',
    sDataColDataset: 'Set de date',
    sDataColProvider: 'Furnizor și sursă oficială',
    sDataColFormat: 'Format',
    sDataColUsage: 'Utilizare în model',
    sDataRows: [
      {
        dataset: 'Radiație solară (GHI)',
        provider: 'Global Solar Atlas (World Bank / Solargis)',
        detail: 'Medie multianuală pe termen lung (kWh/m²/an)',
        urlLabel: 'globalsolaratlas.info/download/romania',
        url: 'https://globalsolaratlas.info/download/romania',
        format: 'GeoTIFF',
        usage: 'Scor radiație solară (GHI)',
      },
      {
        dataset: 'Model Digital de Elevație (DEM)',
        provider: 'OpenTopography — Copernicus GLO-30',
        detail: 'Rezoluție nativă 30 m',
        urlLabel: 'portal.opentopography.org (OTSDEM.032021.4326.3)',
        url: 'https://portal.opentopography.org/raster?opentopoID=OTSDEM.032021.4326.3',
        format: 'GeoTIFF',
        usage: 'Pantă Horn 3×3 (scor și excludere > 15°)',
      },
      {
        dataset: 'Acoperirea terenului (CLC 2018)',
        provider: 'Copernicus Land Monitoring Service',
        detail: 'Corine Land Cover 2018 (versiunea v20b2)',
        urlLabel: 'land.copernicus.eu',
        url: 'https://land.copernicus.eu',
        format: 'Shapefile',
        usage: 'Scor utilizare teren și vegetație; mască de excludere',
      },
      {
        dataset: 'Arii naturale protejate',
        provider: 'Ministerul Mediului, Apelor și Pădurilor (MMAP)',
        detail: 'Arii de interes național și internațional (Natura 2000 SCI/SPA)',
        urlLabel: 'mmediu.ro/portal-gis/date-spatiale/...',
        url: 'https://mmediu.ro/portal-gis/date-spatiale/arii-naturale-protejate-de-interes-national-si-international/',
        format: 'Shapefile',
        usage: 'Scor arii protejate și zonă tampon 500 m',
      },
      {
        dataset: 'Limite județe și UAT-uri',
        provider: 'geo-spatial.org (prelucrare ANCPI)',
        detail: '42 județe și 3.186 UAT-uri cu cod SIRUTA',
        urlLabel: 'geo-spatial.org/.../administrative-boundaries',
        url: 'https://geo-spatial.org/descarcare/date/administrative-boundaries/',
        format: 'GeoPackage',
        usage: 'Decupare, statistici zonale și corelare SIRUTA',
      },
      {
        dataset: 'Infrastructură, localități și râuri',
        provider: 'Geofabrik — OpenStreetMap România',
        detail: 'Categorii OSM: power=line/substation, highway, railway, place, waterway',
        urlLabel: 'download.geofabrik.de/europe/romania.html',
        url: 'https://download.geofabrik.de/europe/romania.html',
        format: 'OSM (.pbf)',
        usage: 'Scor rețea electrică și acces rutier; zone tampon de excludere',
      },
      {
        dataset: 'Populație pe UAT (2025)',
        provider: 'Institutul Național de Statistică — TEMPO Online',
        detail: 'Matricea POP107D (populația după domiciliu pe UAT, 2025)',
        urlLabel: 'statistici.insse.ro:8077/tempo-online',
        url: 'http://statistici.insse.ro:8077/tempo-online/#/pages/tables/insse-table',
        format: 'Excel',
        usage: 'Numitor pentru venitul bugetar pe locuitor',
      },
      {
        dataset: 'Venituri bugetare UAT (dec. 2025)',
        provider: 'MDLPA — Dir. Politici Fiscale și Bugetare Locale (DPFBL)',
        detail: 'Execuția veniturilor și cheltuielilor UAT — Anexa 24 (dec. 2025)',
        urlLabel: 'dpfbl.mdrap.ro/sit_ven_si_chelt_uat.html',
        url: 'http://www.dpfbl.mdrap.ro/sit_ven_si_chelt_uat.html',
        format: 'Excel',
        usage: 'Scor dezvoltare economică UAT (venituri totale [RON])',
      },
    ],
    sDataOsmNote:
      'Notă rețea electrică OSM: liniile de înaltă tensiune (IT) și stațiile majore sunt bine reprezentate, însă rețelele de medie și joasă tensiune (MT/JT) au acoperire incompletă.',

    s3Title: '4. Model matematic: agregare WLC și ponderare AHP',
    s3WlcCaption: 'Combinație Liniară Ponderată (WLC):',
    s3WlcNotes: [
      'Fiecare criteriu este standardizat pe o scară discretă de adecvare s_i ∈ {1, ..., 10} (1 = minim acceptabil, 10 = optim).',
      'Masca de excludere are efect de veto absolut: orice pixel exclus sau cu date lipsă devine NoData.',
    ],
    s3AhpCaption: 'Procesul Analitic Ierarhic (Saaty AHP, 1990):',
    s3AhpNotes: [
      'Ponderile w_i rezultă din vectorul propriu principal al matricei reciproce de comparații în perechi A = [a_ij].',
      'Consistența matricei este validată prin CR = CI / RI_8 < 0,10 (cu RI_8 = 1,41 pentru n = 8 criterii).',
    ],
    s3Pillars: [
      {
        name: 'Mediu și utilizarea terenului',
        share: '57,6%',
        desc: 'Arii protejate (24,9%) + Vegetație (21,0%) + Utilizare teren CLC (11,7%) — prioritate acordată protecției mediului în zonele RAA.',
      },
      {
        name: 'Tehnic și energetic',
        share: '36,0%',
        desc: 'Rețea electrică (13,5%) + Radiație GHI (10,4%) + Pantă (7,3%) + Acces rutier (4,8%) — fezabilitate, randament și racordare.',
      },
      {
        name: 'Socio-economic',
        share: '6,5%',
        desc: 'Dezvoltare economică UAT (6,5%) — încurajează investițiile în UAT-urile cu venituri bugetare reduse pe locuitor.',
      },
    ],

    s4Title: '5. Cele 8 criterii MCDA și scările de scorare (1–10)',
    s4Intro:
      'Distanțele sunt euclidiene, calculate în Stereo70 (EPSG:3844), cu intervale închise la dreapta (x ≤ prag]. Sursele corespunzătoare sunt detaliate în Secțiunea 3.',
    s4ColCriterion: 'Criteriu',
    s4ColAhp: 'AHP',
    s4ColExclusion: 'Exclus',
    s4ColThresholds: 'Scară de scorare (1 → 10)',
    s4Rows: [
      {
        key: 'protected_areas',
        pillar: 'Mediu',
        ahpPct: '24,9%',
        exclusion: '≤ 500 m',
        scoringSteps: [
          { range: '500–600 m', score: '1' },
          { range: '600–700 m', score: '2' },
          { range: '700–800 m', score: '3' },
          { range: '800–900 m', score: '4' },
          { range: '900–1.000 m', score: '5' },
          { range: '1.000–1.100 m', score: '6' },
          { range: '1.100–1.200 m', score: '7' },
          { range: '1.200–1.300 m', score: '8' },
          { range: '1.300–1.400 m', score: '9' },
          { range: '> 1.400 m', score: '10', tone: 'max' },
        ],
      },
      {
        key: 'vegetation',
        pillar: 'Mediu',
        ahpPct: '21,0%',
        exclusion: '≤ 250 m',
        unitNote: 'CLC 311–313, 321–324',
        scoringSteps: [
          { range: '250–300 m', score: '2' },
          { range: '300–350 m', score: '4' },
          { range: '350–400 m', score: '6' },
          { range: '400–450 m', score: '8' },
          { range: '> 450 m', score: '10', tone: 'max' },
        ],
      },
      {
        key: 'power_grid',
        pillar: 'Tehnic',
        ahpPct: '13,5%',
        exclusion: '—',
        unitNote: 'min(d_linie, d_stație)',
        scoringSteps: [
          { range: '≤ 1 km', score: '10', tone: 'max' },
          { range: '1–2 km', score: '9' },
          { range: '2–3 km', score: '8' },
          { range: '3–4 km', score: '7' },
          { range: '4–5 km', score: '6' },
          { range: '5–6 km', score: '5' },
          { range: '6–7 km', score: '4' },
          { range: '7–8 km', score: '3' },
          { range: '8–10 km', score: '2' },
          { range: '> 10 km', score: '1' },
        ],
      },
      {
        key: 'land_use',
        pillar: 'Mediu',
        ahpPct: '11,7%',
        exclusion: 'Alte clase',
        scoringSteps: [
          { range: 'Arabil și teren descoperit (211–213, 331–334)', score: '10', tone: 'max' },
          { range: 'Pășuni și agricol mixt (231, 241–244)', score: '7' },
          { range: 'Vii și livezi (221–223)', score: '1' },
        ],
      },
      {
        key: 'ghi',
        pillar: 'Tehnic',
        ahpPct: '10,4%',
        exclusion: '—',
        unitNote: 'kWh/m²/an',
        scoringSteps: [
          { range: '≤ 1.100', score: '1' },
          { range: '1.100–1.150', score: '2' },
          { range: '1.150–1.200', score: '3' },
          { range: '1.200–1.250', score: '4' },
          { range: '1.250–1.300', score: '5' },
          { range: '1.300–1.350', score: '6' },
          { range: '1.350–1.400', score: '7' },
          { range: '1.400–1.450', score: '8' },
          { range: '1.450–1.500', score: '9' },
          { range: '> 1.500', score: '10', tone: 'max' },
        ],
      },
      {
        key: 'slope',
        pillar: 'Tehnic',
        ahpPct: '7,3%',
        exclusion: '> 15°',
        scoringSteps: [
          { range: '≤ 5°', score: '10', tone: 'max' },
          { range: '5–9°', score: '8' },
          { range: '9–11°', score: '6' },
          { range: '11–13°', score: '4' },
          { range: '13–15°', score: '2' },
        ],
      },
      {
        key: 'uat_economic',
        pillar: 'Socio-ec.',
        ahpPct: '6,5%',
        exclusion: '—',
        unitNote: 'percentilă venit/loc. (invers)',
        scoringSteps: [
          { range: '≤ 25%', score: '10', tone: 'max' },
          { range: '25–50%', score: '7' },
          { range: '50–80%', score: '4' },
          { range: '> 80%', score: '1' },
        ],
      },
      {
        key: 'roads',
        pillar: 'Tehnic',
        ahpPct: '4,8%',
        exclusion: '≤ 50 m',
        scoringSteps: [
          { range: '50 m–1 km', score: '10', tone: 'max' },
          { range: '1–2 km', score: '9' },
          { range: '2–3 km', score: '8' },
          { range: '3–4 km', score: '7' },
          { range: '4–5 km', score: '6' },
          { range: '5–6 km', score: '5' },
          { range: '6–7 km', score: '4' },
          { range: '7–8 km', score: '3' },
          { range: '8–10 km', score: '2' },
          { range: '> 10 km', score: '1' },
        ],
      },
    ],
    s4EconNote:
      'Echitate socio-economică: criteriul Dezvoltare economică UAT este scorat invers, pentru a direcționa investițiile către comunitățile defavorizate.',

    s5Title: '6. Masca de excludere strictă și zonele tampon',
    s5Intro:
      'Reuniunea restricțiilor de mediu, infrastructură și relief generează masca binară (1 = exclus, 0 = eligibil, 255 = în afara ariei de studiu):',
    s5ColFeature: 'Element restricționat',
    s5ColBuffer: 'Zonă tampon / Prag',
    s5ColSource: 'Sursă',
    s5Rows: [
      {
        feature: 'Arii naturale protejate (Natura 2000 SCI/SPA, arii naționale)',
        buffer: '500 m',
        source: 'MMAP',
      },
      {
        feature: 'Corpuri de apă, lacuri și ape costiere (CLC 511–523)',
        buffer: '500 m',
        source: 'CLC 2018',
      },
      {
        feature: 'Cursuri de apă permanente și canale majore',
        buffer: '500 m',
        source: 'OSM',
      },
      {
        feature: 'Zone umede și mlaștini (CLC 411–423)',
        buffer: '500 m',
        source: 'CLC 2018',
      },
      {
        feature: 'Păduri, pajiști naturale și tufărișuri (CLC 311–313, 321–324)',
        buffer: '250 m',
        source: 'CLC 2018',
      },
      {
        feature: 'Rețea rutieră principală (autostrăzi – drumuri județene)',
        buffer: '50 m',
        source: 'OSM',
      },
      {
        feature: 'Rețea feroviară',
        buffer: '50 m',
        source: 'OSM',
      },
      {
        feature: 'Așezări umane și zone construite sau industriale (CLC 111–142)',
        buffer: '0 m',
        source: 'OSM + CLC 2018',
      },
      {
        feature: 'Pantă ridicată a terenului',
        buffer: '> 15°',
        source: 'Copernicus GLO-30',
      },
    ],

    s6Title: '7. Delimitarea zonelor RAA și potențialul fotovoltaic',
    s6Intro:
      'Pixelii eligibili sunt clasificați în 10 clase de adecvare prin partea întreagă ⌊S⌋ ∈ {1, ..., 10}, aliniată cu pragul RAA (S ≥ 5,0):',
    s6Params: [
      {
        label: 'Prag eligibilitate RAA',
        value: 'S ≥ 5,0 (Clasele 5–10)',
        desc: 'Pragul RENewLand pentru selectarea arealelor cu conflict de mediu redus și adecvare peste medie.',
      },
      {
        label: 'Densitate capacitate tehnică',
        value: '0,50 MW / ha (50 MW / km²)',
        desc: 'Capacitate nominală DC specifică parcurilor fotovoltaice la sol (incluzând spațierea între rânduri și căile interne).',
      },
      {
        label: 'Factor potențial economic',
        value: '10% din potențialul tehnic (0,05 MW / ha)',
        desc: 'Coeficient de utilizare calibrat în studiile pilot RENewLand (Brașov și Prahova).',
      },
    ],
    s6Factor10WhyTitle: 'De ce se aplică factorul de 10%?',
    s6Factor10WhyDesc:
      'Conform Raportului RENewLand (dec. 2025, pp. 11, 17), modelarea la scară macro nu exclude bonitatea ridicată a solurilor agricole, fragmentarea cadastrală, siturile arheologice, servituțile militare/aeronautice sau parcurile solare deja autorizate. Factorul de 10% oferă o estimare realistă a capacității efectiv dezvoltabile.',

    s7Title: '8. Limitări metodologice și comparația ponderilor',
    s7CaveatsTitle: 'Limitări ale datelor deschise și aspecte necesare desemnării oficiale RAA:',
    s7Caveats: [
      'Rețea electrică (OSM): liniile MT/JT sunt incomplete, iar proximitatea geometrică nu garantează capacitate disponibilă de racordare; validarea cu operatorii de rețea (OTS/OD) rămâne necesară.',
      'Bonitatea terenurilor agricole: legislația limitează parcurile în extravilan la terenuri de clasele III–V sau degradate; pe terenurile arabile fertile se recomandă filtrare pedologică sau soluții agrivoltaice.',
      'Zone artificiale și evaluare SEA: acoperișurile, parcările și terenurile industriale scoase din uz necesită cartografiere la scară locală (PUG/PUZ) și Evaluare Strategică de Mediu (SEA).',
    ],
    s7WeightsTitle: 'Ponderi active vs. referința standard AHP RENewLand',
  },

  en: {
    panelTitle: 'GIS-MCDA & RAA Methodology (RENewLand)',
    panelSubtitle:
      'Concise technical reference for the spatial multi-criteria model, official datasets, scoring scales, and exclusion constraints.',
    expandAll: 'Expand all',
    collapseAll: 'Collapse all',
    openModalBtn: 'Expanded view',
    closeModalBtn: 'Close',

    wlcFormulaLatex: WLC_LATEX,
    ahpFormulaLatex: AHP_LATEX,
    raaFormulaLatex: RAA_LATEX,

    s1Title: '1. Regulatory Context (RED III) & RENewLand Framework',
    s1Paragraphs: [
      'Directive (EU) 2023/2413 (RED III, Art. 15c) and EC Guidance SWD(2024) 333 final establish Renewable Acceleration Areas (RAAs) — low-conflict zones eligible for streamlined permitting.',
      'This platform scales the RENewLand GIS-MCDA methodology (EPG, HUMEA, WWF, HUN-REN; HUMEA 2024 Guide and RENewLand Report, Dec. 2025) across all 42 Romanian counties and 3,186 UATs.',
    ],
    s1Highlights: [
      { label: 'National coverage', value: '42 counties · 3,186 UATs' },
      { label: 'Methodological basis', value: 'RED III (Art. 15c) · RENewLand' },
      { label: 'Coordinate system', value: 'EPSG:3844 (Stereo70)' },
      { label: 'RAA threshold', value: 'WLC Score ≥ 5.0 / 10' },
    ],

    s2Title: '2. Multi-Scale Spatial Architecture (100 m / 30 m)',
    s2Intro:
      'The entire geospatial workflow runs in Romania’s metric projection Stereo70 (EPSG:3844) across two complementary grid resolutions:',
    s2Items: [
      {
        title: 'National Grid at 100 × 100 m (1.00 ha / pixel)',
        desc: 'Covers Romania’s full territory (~23.8M ha) for nationwide county ranking and interactive weight sensitivity analysis.',
      },
      {
        title: 'County Grids at 30 × 30 m (0.09 ha / pixel)',
        desc: 'Delivers 11.1× finer areal detail, accurately capturing infrastructure corridors, local terrain slope, and settlement boundaries.',
      },
      {
        title: '10 km External County Processing Buffer',
        desc: 'Vector layers and DEM inputs are buffered by 10 km beyond each county boundary before Euclidean distance and 3×3 Horn slope calculations to prevent edge artifacts.',
      },
    ],

    sDataTitle: '3. Datasets & Official Sources',
    sDataIntro:
      'All spatial and statistical inputs come from official European and national open sources, reprojected into Stereo70 (EPSG:3844):',
    sDataColDataset: 'Dataset',
    sDataColProvider: 'Provider & Official Source',
    sDataColFormat: 'Format',
    sDataColUsage: 'Role in Model',
    sDataRows: [
      {
        dataset: 'Solar Irradiation (GHI)',
        provider: 'Global Solar Atlas (World Bank / Solargis)',
        detail: 'Long-term annual average (kWh/m²/yr)',
        urlLabel: 'globalsolaratlas.info/download/romania',
        url: 'https://globalsolaratlas.info/download/romania',
        format: 'GeoTIFF',
        usage: 'Solar irradiation (GHI) score',
      },
      {
        dataset: 'Digital Elevation Model (DEM)',
        provider: 'OpenTopography — Copernicus GLO-30',
        detail: '30 m native resolution',
        urlLabel: 'portal.opentopography.org (OTSDEM.032021.4326.3)',
        url: 'https://portal.opentopography.org/raster?opentopoID=OTSDEM.032021.4326.3',
        format: 'GeoTIFF',
        usage: '3×3 Horn slope (score & > 15° exclusion)',
      },
      {
        dataset: 'Land Cover (CLC 2018)',
        provider: 'Copernicus Land Monitoring Service',
        detail: 'Corine Land Cover 2018 (version v20b2)',
        urlLabel: 'land.copernicus.eu',
        url: 'https://land.copernicus.eu',
        format: 'Shapefile',
        usage: 'Land use & vegetation scores; exclusion mask',
      },
      {
        dataset: 'Protected Natural Areas',
        provider: 'Ministry of Environment, Waters and Forests (MMAP)',
        detail: 'National & international sites (Natura 2000 SCI/SPA)',
        urlLabel: 'mmediu.ro/portal-gis/date-spatiale/...',
        url: 'https://mmediu.ro/portal-gis/date-spatiale/arii-naturale-protejate-de-interes-national-si-international/',
        format: 'Shapefile',
        usage: 'Protected areas score & 500 m buffer',
      },
      {
        dataset: 'County & UAT Boundaries',
        provider: 'geo-spatial.org (processed ANCPI boundaries)',
        detail: '42 counties and 3,186 UATs with SIRUTA codes',
        urlLabel: 'geo-spatial.org/.../administrative-boundaries',
        url: 'https://geo-spatial.org/descarcare/date/administrative-boundaries/',
        format: 'GeoPackage',
        usage: 'Clipping, zonal statistics, and SIRUTA matching',
      },
      {
        dataset: 'Infrastructure, Settlements & Rivers',
        provider: 'Geofabrik — OpenStreetMap Romania',
        detail: 'OSM tags: power=line/substation, highway, railway, place, waterway',
        urlLabel: 'download.geofabrik.de/europe/romania.html',
        url: 'https://download.geofabrik.de/europe/romania.html',
        format: 'OSM (.pbf)',
        usage: 'Power grid & road access scores; exclusion buffers',
      },
      {
        dataset: 'UAT Population (2025)',
        provider: 'National Institute of Statistics (INS) — TEMPO Online',
        detail: 'Table POP107D (domicile population by UAT, 2025)',
        urlLabel: 'statistici.insse.ro:8077/tempo-online',
        url: 'http://statistici.insse.ro:8077/tempo-online/#/pages/tables/insse-table',
        format: 'Excel',
        usage: 'Denominator for per-capita UAT budget revenue',
      },
      {
        dataset: 'UAT Budget Revenues (Dec. 2025)',
        provider: 'MDLPA — Dir. for Local Fiscal and Budgetary Policies (DPFBL)',
        detail: 'Local budget execution — Annex 24 (Dec. 2025)',
        urlLabel: 'dpfbl.mdrap.ro/sit_ven_si_chelt_uat.html',
        url: 'http://www.dpfbl.mdrap.ro/sit_ven_si_chelt_uat.html',
        format: 'Excel',
        usage: 'UAT economic standing score (total revenue [RON])',
      },
    ],
    sDataOsmNote:
      'OSM power grid note: high-voltage (HV) transmission lines and major substations are well mapped, whereas medium- and low-voltage (MV/LV) distribution networks are incomplete.',

    s3Title: '4. Mathematical Model: WLC Aggregation & AHP Weighting',
    s3WlcCaption: 'Weighted Linear Combination (WLC):',
    s3WlcNotes: [
      'Each criterion is standardized onto a discrete suitability scale s_i ∈ {1, ..., 10} (1 = marginal, 10 = optimal).',
      'Hard exclusions act as an absolute veto: any excluded pixel or missing criterion value evaluates to NoData.',
    ],
    s3AhpCaption: 'Analytic Hierarchy Process (Saaty AHP, 1990):',
    s3AhpNotes: [
      'Weights w_i are derived from the principal eigenvector of the reciprocal pairwise comparison matrix A = [a_ij].',
      'Judgment consistency is verified via CR = CI / RI_8 < 0.10 (with RI_8 = 1.41 for n = 8 criteria).',
    ],
    s3Pillars: [
      {
        name: 'Environmental & Land Cover',
        share: '57.6%',
        desc: 'Protected Areas (24.9%) + Vegetation (21.0%) + Land Use CLC (11.7%) — prioritizes biodiversity protection in RAA siting.',
      },
      {
        name: 'Technical & Resource',
        share: '36.0%',
        desc: 'Power Grid (13.5%) + Solar GHI (10.4%) + Slope (7.3%) + Road Access (4.8%) — engineering feasibility, yield, and grid access.',
      },
      {
        name: 'Socio-Economic',
        share: '6.5%',
        desc: 'UAT Economic Standing (6.5%) — directs clean energy investment toward lower-income municipalities.',
      },
    ],

    s4Title: '5. The 8 MCDA Criteria & Scoring Scales (1–10)',
    s4Intro:
      'Distances are Euclidean in Stereo70 (EPSG:3844) with right-closed intervals (x ≤ threshold]. Source details are listed in Section 3.',
    s4ColCriterion: 'Criterion',
    s4ColAhp: 'AHP',
    s4ColExclusion: 'Excluded',
    s4ColThresholds: 'Scoring Scale (1 → 10)',
    s4Rows: [
      {
        key: 'protected_areas',
        pillar: 'Environ.',
        ahpPct: '24.9%',
        exclusion: '≤ 500 m',
        scoringSteps: [
          { range: '500–600 m', score: '1' },
          { range: '600–700 m', score: '2' },
          { range: '700–800 m', score: '3' },
          { range: '800–900 m', score: '4' },
          { range: '900–1,000 m', score: '5' },
          { range: '1,000–1,100 m', score: '6' },
          { range: '1,100–1,200 m', score: '7' },
          { range: '1,200–1,300 m', score: '8' },
          { range: '1,300–1,400 m', score: '9' },
          { range: '> 1,400 m', score: '10', tone: 'max' },
        ],
      },
      {
        key: 'vegetation',
        pillar: 'Environ.',
        ahpPct: '21.0%',
        exclusion: '≤ 250 m',
        unitNote: 'CLC 311–313, 321–324',
        scoringSteps: [
          { range: '250–300 m', score: '2' },
          { range: '300–350 m', score: '4' },
          { range: '350–400 m', score: '6' },
          { range: '400–450 m', score: '8' },
          { range: '> 450 m', score: '10', tone: 'max' },
        ],
      },
      {
        key: 'power_grid',
        pillar: 'Technical',
        ahpPct: '13.5%',
        exclusion: '—',
        unitNote: 'min(d_line, d_substation)',
        scoringSteps: [
          { range: '≤ 1 km', score: '10', tone: 'max' },
          { range: '1–2 km', score: '9' },
          { range: '2–3 km', score: '8' },
          { range: '3–4 km', score: '7' },
          { range: '4–5 km', score: '6' },
          { range: '5–6 km', score: '5' },
          { range: '6–7 km', score: '4' },
          { range: '7–8 km', score: '3' },
          { range: '8–10 km', score: '2' },
          { range: '> 10 km', score: '1' },
        ],
      },
      {
        key: 'land_use',
        pillar: 'Environ.',
        ahpPct: '11.7%',
        exclusion: 'Other classes',
        scoringSteps: [
          { range: 'Arable & bare/sparse land (211–213, 331–334)', score: '10', tone: 'max' },
          { range: 'Pastures & mixed agri (231, 241–244)', score: '7' },
          { range: 'Vineyards & orchards (221–223)', score: '1' },
        ],
      },
      {
        key: 'ghi',
        pillar: 'Technical',
        ahpPct: '10.4%',
        exclusion: '—',
        unitNote: 'kWh/m²/yr',
        scoringSteps: [
          { range: '≤ 1,100', score: '1' },
          { range: '1,100–1,150', score: '2' },
          { range: '1,150–1,200', score: '3' },
          { range: '1,200–1,250', score: '4' },
          { range: '1,250–1,300', score: '5' },
          { range: '1,300–1,350', score: '6' },
          { range: '1,350–1,400', score: '7' },
          { range: '1,400–1,450', score: '8' },
          { range: '1,450–1,500', score: '9' },
          { range: '> 1,500', score: '10', tone: 'max' },
        ],
      },
      {
        key: 'slope',
        pillar: 'Technical',
        ahpPct: '7.3%',
        exclusion: '> 15°',
        scoringSteps: [
          { range: '≤ 5°', score: '10', tone: 'max' },
          { range: '5–9°', score: '8' },
          { range: '9–11°', score: '6' },
          { range: '11–13°', score: '4' },
          { range: '13–15°', score: '2' },
        ],
      },
      {
        key: 'uat_economic',
        pillar: 'Socio-ec.',
        ahpPct: '6.5%',
        exclusion: '—',
        unitNote: 'revenue/capita percentile (inverse)',
        scoringSteps: [
          { range: '≤ 25%', score: '10', tone: 'max' },
          { range: '25–50%', score: '7' },
          { range: '50–80%', score: '4' },
          { range: '> 80%', score: '1' },
        ],
      },
      {
        key: 'roads',
        pillar: 'Technical',
        ahpPct: '4.8%',
        exclusion: '≤ 50 m',
        scoringSteps: [
          { range: '50 m–1 km', score: '10', tone: 'max' },
          { range: '1–2 km', score: '9' },
          { range: '2–3 km', score: '8' },
          { range: '3–4 km', score: '7' },
          { range: '4–5 km', score: '6' },
          { range: '5–6 km', score: '5' },
          { range: '6–7 km', score: '4' },
          { range: '7–8 km', score: '3' },
          { range: '8–10 km', score: '2' },
          { range: '> 10 km', score: '1' },
        ],
      },
    ],
    s4EconNote:
      'Socio-economic equity: UAT Economic Standing is scored inversely (the bottom 25% of UATs by per-capita budget revenue score 10) to encourage investment in disadvantaged communities.',

    s5Title: '6. Hard Exclusion Mask & Buffer Zones',
    s5Intro:
      'The union of environmental, infrastructure, and terrain constraints forms the binary exclusion mask (1 = excluded, 0 = eligible, 255 = outside study boundary):',
    s5ColFeature: 'Restricted Feature',
    s5ColBuffer: 'Buffer / Threshold',
    s5ColSource: 'Source',
    s5Rows: [
      {
        feature: 'Protected natural areas (Natura 2000 SCI/SPA, national sites)',
        buffer: '500 m',
        source: 'MMAP',
      },
      {
        feature: 'Inland and coastal water bodies (CLC 511–523)',
        buffer: '500 m',
        source: 'CLC 2018',
      },
      {
        feature: 'Major rivers and canals',
        buffer: '500 m',
        source: 'OSM',
      },
      {
        feature: 'Inland and coastal wetlands (CLC 411–423)',
        buffer: '500 m',
        source: 'CLC 2018',
      },
      {
        feature: 'Forests, natural grasslands, and woodland-shrub (CLC 311–313, 321–324)',
        buffer: '250 m',
        source: 'CLC 2018',
      },
      {
        feature: 'Primary and secondary road network (motorway to tertiary)',
        buffer: '50 m',
        source: 'OSM',
      },
      {
        feature: 'Railway corridors',
        buffer: '50 m',
        source: 'OSM',
      },
      {
        feature: 'Residential settlements and built-up / industrial areas (CLC 111–142)',
        buffer: '0 m (direct footprint)',
        source: 'OSM + CLC 2018',
      },
      {
        feature: 'Steep terrain slope',
        buffer: '> 15°',
        source: 'Copernicus GLO-30',
      },
    ],

    s6Title: '7. RAA Delineation & PV Capacity Potential',
    s6Intro:
      'Eligible pixels are grouped into 10 suitability classes via ⌊S⌋ ∈ {1, ..., 10}, aligned with the RAA eligibility threshold (S ≥ 5.0):',
    s6Params: [
      {
        label: 'RAA eligibility threshold',
        value: 'S ≥ 5.0 (Classes 5–10)',
        desc: 'RENewLand benchmark selecting low-conflict areas with above-average overall suitability.',
      },
      {
        label: 'Technical capacity density',
        value: '0.50 MW / ha (50 MW / km²)',
        desc: 'Nominal DC packing density for utility-scale ground-mounted PV (including row spacing and internal access).',
      },
      {
        label: 'Economic potential factor',
        value: '10% of technical potential (0.05 MW / ha)',
        desc: 'Deployment factor calibrated in the RENewLand Romanian pilot studies (Brașov and Prahova).',
      },
    ],
    s6Factor10WhyTitle: 'Why apply the 10% factor?',
    s6Factor10WhyDesc:
      'Per the RENewLand Report (Dec. 2025, pp. 11, 17), macro-scale screening does not filter high-fertility soil grades, parcel fragmentation, archaeological sites, defense/aviation easements, or already permitted PV sites. The 10% factor provides a realistic estimate of practically deployable capacity.',

    s7Title: '8. Methodological Limitations & Active Weights',
    s7CaveatsTitle: 'Open-data limitations and prerequisites for official RAA designation:',
    s7Caveats: [
      'Power grid (OSM): MV/LV distribution lines are incomplete and geometric proximity does not guarantee grid hosting capacity; validation with TSO/DSO network data is required.',
      'Agricultural soil quality: Romanian regulations restrict non-urban PV mainly to lower-grade (classes III–V) or degraded land; fertile arable areas require soil screening or agrivoltaic designs.',
      'Artificial surfaces & SEA: rooftops, parking lots, and industrial brownfields require local-scale urban mapping (PUG/PUZ) and Strategic Environmental Assessment (SEA).',
    ],
    s7WeightsTitle: 'Active Weights vs. Standard RENewLand AHP Reference',
  },
};
