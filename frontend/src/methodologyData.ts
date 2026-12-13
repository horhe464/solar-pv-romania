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

export interface CriterionMethodRow {
  key: CriterionKey;
  pillar: string;
  source: string;
  ahpPct: string;
  thresholds: string;
}

export interface ExclusionBufferRow {
  feature: string;
  source: string;
  buffer: string;
  rule: string;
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

  // Section 5: 8 Criteria Thresholds & Data Sources
  s4Title: string;
  s4Intro: string;
  s4ColCriterion: string;
  s4ColPillar: string;
  s4ColSource: string;
  s4ColAhp: string;
  s4ColThresholds: string;
  s4Rows: CriterionMethodRow[];
  s4EconNote: string;

  // Section 6: Hard Exclusion Mask & Buffers
  s5Title: string;
  s5Intro: string;
  s5ColFeature: string;
  s5ColSource: string;
  s5ColBuffer: string;
  s5ColRule: string;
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
    panelTitle: 'Metodologie GIS-MCDA & Zone RAA (RENewLand)',
    panelSubtitle:
      'Documentație tehnică completă a modelului spațial multicriterial, surselor oficiale de date, pragurilor de scorare și restricțiilor legale/ecologice.',
    expandAll: 'Deschide toate',
    collapseAll: 'Restrânge toate',
    openModalBtn: 'Vizualizare extinsă',
    closeModalBtn: 'Închide',

    wlcFormulaLatex: WLC_LATEX,
    ahpFormulaLatex: AHP_LATEX,
    raaFormulaLatex: RAA_LATEX,

    s1Title: '1. Cadrul Legislativ European (RED III) & Metodologia RENewLand',
    s1Paragraphs: [
      'Directiva revizuită privind energia regenerabilă — Directiva (UE) 2023/2413 (RED III, Articolul 15c) — prevede desemnarea de către statele membre a Zonelor de Accelerare a Energiei Regenerabile (RAA — Renewable Acceleration Areas), areale terestre în care implementarea proiectelor fotovoltaice nu generează un impact semnificativ asupra mediului și poate beneficia de proceduri simplificate de autorizare, conform Ghidului Comisiei Europene SWD(2024) 333 final.',
      'Platforma implementează și extinde la nivelul întregii Românii (42 județe și 3.186 UAT-uri) metodologia științifică elaborată în cadrul proiectului regional RENewLand (Energy Policy Group — EPG, HUMEA, WWF, HUN-REN, finanțat prin EUKI — European Climate Initiative; Ghid metodologic HUMEA 2024 și Raportul de analiză RENewLand Decembrie 2025).',
    ],
    s1Highlights: [
      { label: 'Acoperire națională', value: '42 județe · 3.186 UAT-uri' },
      { label: 'Bază metodologică', value: 'RED III (Art. 15c) · RENewLand' },
      { label: 'Sistem geodezic calcul', value: 'EPSG:3844 (Stereo70)' },
      { label: 'Prag desemnare RAA', value: 'Scor WLC ≥ 5.0 / 10' },
    ],

    s2Title: '2. Arhitectura Spațială Multi-Scară (100m Național / 30m Județean)',
    s2Intro:
      'Pentru a combina viziunea strategică națională cu precizia necesară la nivel de comună/oraș (UAT), întreaga conductă geospațială rulează în proiecția oficială metrică Stereo70 (EPSG:3844) pe două niveluri de rezoluție:',
    s2Items: [
      {
        title: 'Grila națională unitară la 100 m (1,00 ha / pixel)',
        desc: 'Acoperă întregul teritoriu al României (~23,8 mil. ha) într-o matrice continuă, permițând recalcularea instantanee a scenariilor de ponderare și ierarhizarea comparativă a celor 42 de județe.',
      },
      {
        title: 'Grile județene de înaltă rezoluție la 30 m (0,09 ha / pixel)',
        desc: 'Oferă o densitate spațială de 11,1× mai fină pe unitatea de suprafață pentru fiecare județ, surprinzând fidel coridoarele rutiere/feroviare, văile înguste, fragmentele forestiere și limitele intravilanelor.',
      },
      {
        title: 'Zonă tampon exterioară de 10 km la granița județului',
        desc: 'La generarea fiecărei grile județene de 30 m, straturile vectoriale și DEM-ul sunt extrase cu o extensie exterioară de 10.000 m înaintea calculului distanțelor euclidiene și al pantei (kernel Horn 3×3), eliminând artefactele de margine produse de stații electrice, arii protejate sau păduri aflate imediat în județul vecin.',
      },
    ],

    sDataTitle: '3. Seturi de Date & Surse Oficiale',
    sDataIntro:
      'Toate straturile geospațiale și statistice utilizate în preprocesare provin din baze de date deschise oficiale europene și naționale, reproiectate unitar în Stereo70 (EPSG:3844):',
    sDataColDataset: 'Set de Date',
    sDataColProvider: 'Furnizor & Sursa Oficiala',
    sDataColFormat: 'Format Brut',
    sDataColUsage: 'Utilizare in Model',
    sDataRows: [
      {
        dataset: 'Radiație solară (GHI)',
        provider: 'Global Solar Atlas (World Bank / Solargis)',
        detail: 'Fișier: LTAym_YearlyMonthlyTotals (medie multianuală kWh/m²/an)',
        urlLabel: 'globalsolaratlas.info/download/romania',
        url: 'https://globalsolaratlas.info/download/romania',
        format: 'GeoTIFF (.tif)',
        usage: 'Scor criteriu Radiație solară (GHI)',
      },
      {
        dataset: 'Model Digital de Elevație (DEM 30m)',
        provider: 'OpenTopography — Copernicus GLO-30 DEM',
        detail: 'Dataset ID: OTSDEM.032021.4326.3 (rezoluție nativă 30 m)',
        urlLabel: 'portal.opentopography.org (OTSDEM.032021.4326.3)',
        url: 'https://portal.opentopography.org/raster?opentopoID=OTSDEM.032021.4326.3',
        format: 'GeoTIFF (.tif)',
        usage: 'Calcul pantă Horn 3×3 (scor + excludere > 15°)',
      },
      {
        dataset: 'Acoperirea terenului (CLC 2018)',
        provider: 'Copernicus Land Monitoring Service',
        detail: 'Corine Land Cover 2018 (v20b2 · Romania_18_st.shp -> .gpkg)',
        urlLabel: 'land.copernicus.eu',
        url: 'https://land.copernicus.eu',
        format: 'Shapefile (.shp) -> .gpkg',
        usage: 'Scor CLC & Vegetație + excludere ape, zone umede, păduri, construit',
      },
      {
        dataset: 'Arii naturale protejate',
        provider: 'Ministerul Mediului, Apelor și Pădurilor (MMAP)',
        detail: 'Arii protejate de interes național și internațional (Natura 2000 SCI/SPA)',
        urlLabel: 'mmediu.ro/portal-gis/date-spatiale/...',
        url: 'https://mmediu.ro/portal-gis/date-spatiale/arii-naturale-protejate-de-interes-national-si-international/',
        format: 'Shapefile (.shp)',
        usage: 'Scor distanță arii protejate + tampon excludere 500 m',
      },
      {
        dataset: 'Limite Județe & UAT-uri',
        provider: 'geo-spatial.org (prelucrare ANCPI)',
        detail: '42 județe (counties.gpkg) și 3.186 UAT-uri cu cod SIRUTA (UAT.gpkg)',
        urlLabel: 'geo-spatial.org/.../administrative-boundaries',
        url: 'https://geo-spatial.org/descarcare/date/administrative-boundaries/',
        format: 'GeoPackage (.gpkg)',
        usage: 'Decupare grilă, agregare statistică județe/UAT și join SIRUTA',
      },
      {
        dataset: 'Rețea electrică, drumuri, căi ferate, localități, râuri',
        provider: 'Geofabrik — OpenStreetMap România',
        detail: 'romania.osm.pbf (power=line/substation, highway, railway, place, waterway)',
        urlLabel: 'download.geofabrik.de/europe/romania.html',
        url: 'https://download.geofabrik.de/europe/romania.html',
        format: 'OSM (.pbf)',
        usage: 'Scor Rețea electrică & Acces rutier + măști tampon 50 m / 500 m / 0 m',
      },
      {
        dataset: 'Populație pe UAT (2025)',
        provider: 'Institutul Național de Statistică — TEMPO Online',
        detail: 'Matricea POP107D (Populația după domiciliu pe localități/UAT, 2025)',
        urlLabel: 'statistici.insse.ro:8077/tempo-online',
        url: 'http://statistici.insse.ro:8077/tempo-online/#/pages/tables/insse-table',
        format: 'Excel (.xlsx)',
        usage: 'Numitor pentru venitul bugetar pe locuitor pe UAT',
      },
      {
        dataset: 'Venituri bugetare UAT (Dec. 2025)',
        provider: 'MDLPA — Dir. Politici Fiscale și Bugetare Locale (DPFBL)',
        detail: 'Situația veniturilor și cheltuielilor UAT — Anexa 24 (decembrie 2025)',
        urlLabel: 'dpfbl.mdrap.ro/sit_ven_si_chelt_uat.html',
        url: 'http://www.dpfbl.mdrap.ro/sit_ven_si_chelt_uat.html',
        format: 'Excel (.xlsx)',
        usage: 'Venituri totale [RON] pentru scorul Dezvoltare economică UAT',
      },
    ],
    sDataOsmNote:
      'Notă privind rețeaua electrică din OpenStreetMap (Geofabrik): acoperirea este bună pentru liniile electrice de transport de înaltă tensiune (IT) și stațiile majore de transformare, dar este incompletă pe rețelele de distribuție de medie și joasă tensiune (MT/JT).',

    s3Title: '4. Modelul Matematic MCDA (WLC) & Ponderarea AHP Saaty',
    s3WlcCaption: 'Combinație Liniară Ponderată (Weighted Linear Combination — WLC):',
    s3WlcNotes: [
      'Fiecare criteriu continuu sau categorial este reclasificat pe o scară discretă unitară de adecvare s_i ∈ {1, ..., 10}, unde 1 reprezintă adecvarea minimă acceptabilă, iar 10 condiții optime pentru parcuri fotovoltaice.',
      'Restricțiile stricte acționează multiplicativ (veto absolut): orice pixel încadrat în masca de excludere (M_excl = 1) sau cu valoare lipsă pe oricare criteriu devine NoData, indiferent de scorul obținut la celelalte criterii.',
    ],
    s3AhpCaption: 'Procesul Analitic Ierarhic (Saaty AHP, 1990) & Verificarea Consistenței:',
    s3AhpNotes: [
      'Ponderile w_i sunt derivate din vectorul propriu principal asociat valorii proprii maxime λ_max a matricei reciproce de comparații în perechi A = [a_ij] (unde a_ji = 1 / a_ij și a_ii = 1).',
      'Coerența judecăților este validată prin Raportul de Consistență CR = CI / RI_8 (cu indicele aleatoriu Saaty RI_8 = 1.41 pentru n = 8 criterii). Matricea este consistentă științific dacă CR < 0.10.',
    ],
    s3Pillars: [
      {
        name: 'Pilonul de Mediu & Utilizare Teren',
        share: '57.6%',
        desc: 'Arii naturale protejate (24.9%) + Vegetație valoroasă (21.0%) + Utilizarea terenului CLC (11.7%) — pondere majoritară justificată de regimul de avizare accelerată al zonelor RAA.',
      },
      {
        name: 'Pilonul Tehnic & Energetic',
        share: '36.0%',
        desc: 'Rețea electrică (13.5%) + Radiație solară GHI (10.4%) + Panta terenului (7.3%) + Acces rutier (4.8%) — fezabilitate inginerească, randament și cost de racordare.',
      },
      {
        name: 'Pilonul Socio-Economic',
        share: '6.5%',
        desc: 'Dezvoltare economică UAT (6.5%) — direcționarea investițiilor către comunitățile locale cu venituri bugetare reduse pe locuitor.',
      },
    ],

    s4Title: '5. Cele 8 Criterii MCDA: Surse de Date & Praguri de Scorare (1–10)',
    s4Intro:
      'Distanțele sunt calculate euclidian în metri în proiecția Stereo70 (EPSG:3844), iar clasificarea folosește intervale închise la dreapta (x ≤ prag]. Toate pragurile de mai jos reflectă exact implementarea din motorul de scorare:',
    s4ColCriterion: 'Criteriu',
    s4ColPillar: 'Pilon',
    s4ColSource: 'Sursa Date',
    s4ColAhp: 'AHP [%]',
    s4ColThresholds: 'Praguri Exacte de Scorare (1 -> 10)',
    s4Rows: [
      {
        key: 'protected_areas',
        pillar: 'Mediu',
        source: 'MMAP Portal GIS (mmediu.ro · Natura 2000 & arii naționale, .shp)',
        ahpPct: '24.9%',
        thresholds:
          '≤500 m: exclus · 500–600 m: 1 · 600–700 m: 2 · 700–800 m: 3 · 800–900 m: 4 · 900–1000 m: 5 · 1000–1100 m: 6 · 1100–1200 m: 7 · 1200–1300 m: 8 · 1300–1400 m: 9 · >1400 m: 10',
      },
      {
        key: 'vegetation',
        pillar: 'Mediu',
        source: 'Copernicus CLC 2018 (land.copernicus.eu · coduri 311–313, 321–324)',
        ahpPct: '21.0%',
        thresholds:
          '≤250 m: exclus · 250–300 m: 2 · 300–350 m: 4 · 350–400 m: 6 · 400–450 m: 8 · >450 m: 10',
      },
      {
        key: 'power_grid',
        pillar: 'Tehnic',
        source: 'Geofabrik OSM (romania.osm.pbf · power=line & substation; incomplet MT/JT)',
        ahpPct: '13.5%',
        thresholds:
          'min(d_linie, d_stație): ≤1 km: 10 · 1–2 km: 9 · 2–3 km: 8 · 3–4 km: 7 · 4–5 km: 6 · 5–6 km: 5 · 6–7 km: 4 · 7–8 km: 3 · 8–10 km: 2 · >10 km: 1',
      },
      {
        key: 'land_use',
        pillar: 'Mediu',
        source: 'Copernicus Corine Land Cover 2018 (Romania_18_st.shp)',
        ahpPct: '11.7%',
        thresholds:
          'Arabil & terenuri descoperite (211–213, 331–334): 10 · Pășuni & agricol mixt (231, 241–244): 7 · Vii & livezi (221–223): 1 · Alte clase (construite, păduri, ape): exclus',
      },
      {
        key: 'ghi',
        pillar: 'Tehnic',
        source: 'Global Solar Atlas (LTAym_YearlyMonthlyTotals · GHI [kWh/m²/an])',
        ahpPct: '10.4%',
        thresholds:
          '≤1100: 1 · 1100–1150: 2 · 1150–1200: 3 · 1200–1250: 4 · 1250–1300: 5 · 1300–1350: 6 · 1350–1400: 7 · 1400–1450: 8 · 1450–1500: 9 · >1500: 10',
      },
      {
        key: 'slope',
        pillar: 'Tehnic',
        source: 'OpenTopography — Copernicus GLO-30 DEM (30m · pantă Horn 3×3 [°])',
        ahpPct: '7.3%',
        thresholds:
          '≤5°: 10 · 5–9°: 8 · 9–11°: 6 · 11–13°: 4 · 13–15°: 2 · >15°: exclus',
      },
      {
        key: 'uat_economic',
        pillar: 'Socio-ec.',
        source: 'DPFBL Anexa 24 (dec. 2025) + INS TEMPO POP107D (2025) + geo-spatial.org UAT',
        ahpPct: '6.5%',
        thresholds:
          'Rang național venit bugetar / locuitor [RON/loc.] (scorare inversă): ≤25%: 10 · 25–50%: 7 · 50–80%: 4 · >80%: 1',
      },
      {
        key: 'roads',
        pillar: 'Tehnic',
        source: 'Geofabrik OSM (romania.osm.pbf · highway: motorway..tertiary)',
        ahpPct: '4.8%',
        thresholds:
          '≤50 m: exclus · 50 m–1 km: 10 · 1–2 km: 9 · 2–3 km: 8 · 3–4 km: 7 · 4–5 km: 6 · 5–6 km: 5 · 6–7 km: 4 · 7–8 km: 3 · 8–10 km: 2 · >10 km: 1',
      },
    ],
    s4EconNote:
      'Notă echitate socio-economică: criteriul Dezvoltare economică UAT este scorat invers față de venitul bugetar pe locuitor (UAT-urile din primul sfert cel mai puțin dezvoltat primesc scorul 10), conform principiului RENewLand de stimulare a investițiilor și a veniturilor fiscale locale în comunitățile defavorizate.',

    s5Title: '6. Masca de Excludere Strictă & Distanțele Tampon (No-Go Areas)',
    s5Intro:
      'Reuniunea tuturor constrângerilor fizice, ecologice și de infrastructură formează masca binară de excludere (valoare 1 = exclus, 0 = eligibil, 255 = în afara ariei de analiză):',
    s5ColFeature: 'Element Supus Restrictiei',
    s5ColSource: 'Sursa Vectoriala / Raster',
    s5ColBuffer: 'Zona Tampon',
    s5ColRule: 'Regim Aplicat',
    s5Rows: [
      {
        feature: 'Arii naturale protejate (Natura 2000 SCI/SPA & arii naționale)',
        source: 'MMAP Portal GIS (mmediu.ro · .shp)',
        buffer: '500 m',
        rule: 'Excludere integrală + tampon protecție 500 m',
      },
      {
        feature: 'Corpuri de apă, lacuri și ape costiere (CLC 511–523)',
        source: 'Copernicus CLC 2018 (land.copernicus.eu)',
        buffer: '500 m',
        rule: 'Excludere integrală + tampon protecție 500 m',
      },
      {
        feature: 'Cursuri de apă permanente și canale majore (river, canal)',
        source: 'Geofabrik OSM (romania.osm.pbf)',
        buffer: '500 m',
        rule: 'Coridor tampon riveran 500 m',
      },
      {
        feature: 'Zone umede continentale și costiere, mlaștini (CLC 411–423)',
        source: 'Copernicus CLC 2018 (land.copernicus.eu)',
        buffer: '500 m',
        rule: 'Excludere integrală + tampon protecție 500 m',
      },
      {
        feature: 'Păduri, pajiști naturale și tufărișuri valoroase (CLC 311–313, 321–324)',
        source: 'Copernicus CLC 2018 (land.copernicus.eu)',
        buffer: '250 m',
        rule: 'Excludere habitat + tampon lizieră 250 m',
      },
      {
        feature: 'Rețea rutieră principală (motorway, trunk, primary, secondary, tertiary)',
        source: 'Geofabrik OSM (romania.osm.pbf)',
        buffer: '50 m',
        rule: 'Zonă siguranță ampriză rutieră 50 m',
      },
      {
        feature: 'Rețea feroviară (railway = rail)',
        source: 'Geofabrik OSM (romania.osm.pbf)',
        buffer: '50 m',
        rule: 'Zonă siguranță infrastructură feroviară 50 m',
      },
      {
        feature: 'Așezări umane / intravilan rezidențial și zone construite sau industriale',
        source: 'Geofabrik OSM (place/residential) + CLC 2018 (111–142)',
        buffer: '0 m',
        rule: 'Excludere directă pe conturul poligonului',
      },
      {
        feature: 'Versanți abrupți cu declivitate ridicată',
        source: 'OpenTopography Copernicus GLO-30 DEM (30m)',
        buffer: '> 15°',
        rule: 'Excludere tehnică directă la nivel de pixel',
      },
    ],

    s6Title: '7. Delimitarea Zonelor RAA & Estimarea Potențialului Fotovoltaic',
    s6Intro:
      'Pixelii eligibili sunt agregați în clase întregi de pretabilitate prin partea întreagă ⌊S⌋ ∈ {1, ..., 10}, aliniate exact cu pragul continuu de eligibilitate RAA (S ≥ 5.0):',
    s6Params: [
      {
        label: 'Prag eligibilitate RAA',
        value: 'S ≥ 5.0 (Clasele 5–10)',
        desc: 'Recomandarea consorțiului RENewLand pentru selectarea arealelor cu conflict de mediu redus și fezabilitate tehnică peste medie.',
      },
      {
        label: 'Densitate capacitate tehnică',
        value: '0.50 MW / ha (50 MW / km²)',
        desc: 'Capacitate nominală DC instalabilă specifică parcurilor fotovoltaice la sol (inclusiv distanțarea între șiruri și căi de acces interne).',
      },
      {
        label: 'Factor potențial economic',
        value: '10% din potențialul tehnic (0.05 MW / ha)',
        desc: 'Coeficient realist de utilizare teritorială calibrat în studiile pilot RENewLand din România (Brașov și Prahova).',
      },
    ],
    s6Factor10WhyTitle: 'De ce se aplică factorul de corecție economică de 10%?',
    s6Factor10WhyDesc:
      'Conform Raportului de analiză RENewLand (Decembrie 2025, p. 11 și 17), potențialul tehnic brut însumează întreaga suprafață fizică cu scor ≥ 5.0, însă modelarea la scară națională/județeană nu diferențiază clasele superioare de calitate (bonitate) ale terenurilor agricole, fragmentarea cadastrală și regimul proprietății (public vs. privat), siturile arheologice punctuale, servituțile aeronautice/militare specifice și suprafețele ocupate deja de parcuri solare existente sau în curs de avizare. Aplicarea factorului de 10% oferă o estimare prudentă și realistă a capacității efectiv dezvoltabile.',

    s7Title: '8. Limitări Metodologice în România & Comparația Ponderilor Active',
    s7CaveatsTitle: 'Limitări ale datelor deschise și recomandări pentru desemnarea oficială RAA:',
    s7Caveats: [
      'Acoperirea incompletă a rețelei electrice pe MT/JT în OSM: datele Geofabrik OpenStreetMap reflectă fidel rețeaua de transport de înaltă tensiune (IT) și stațiile majore, dar sunt incomplete pentru liniile de medie și joasă tensiune (MT/JT); în plus, proximitatea geometrică nu garantează capacitate disponibilă de racordare (Grid Hosting Capacity), fiind necesară validarea cu datele operatorilor de distribuție și Transelectrica.',
      'Bonitatea terenurilor agricole & Agrivoltaic: în legislația din România, amplasarea în extravilan este restricționată la terenurile agricole de calitate inferioară (clasele III–V) sau degradate; pentru terenurile arabile fertile identificate cu scor ridicat în CLC 2018, raportul RENewLand recomandă filtrarea pedologică detaliată și soluții duale agrivoltaice.',
      'Suprafețe artificiale, brownfields & SEA: rezoluția Corine Land Cover exclude global țesutul urban și industrial, însă acoperișurile mari, halele logistice, parcările și siturile industriale dezafectate reprezintă oportunități RAA prioritare conform RED III, ce trebuie cartografiate la scară locală (PUG/PUZ) și supuse Evaluării Strategice de Mediu (SEA).',
    ],
    s7WeightsTitle: 'Ponderi Active Curente vs. Referința Standard AHP RENewLand',
  },

  en: {
    panelTitle: 'GIS-MCDA & RAA Methodology (RENewLand)',
    panelSubtitle:
      'Comprehensive technical documentation of the spatial multi-criteria model, official open datasets, scoring thresholds, and environmental/technical exclusion buffers.',
    expandAll: 'Expand all',
    collapseAll: 'Collapse all',
    openModalBtn: 'Expanded view',
    closeModalBtn: 'Close',

    wlcFormulaLatex: WLC_LATEX,
    ahpFormulaLatex: AHP_LATEX,
    raaFormulaLatex: RAA_LATEX,

    s1Title: '1. EU Regulatory Context (RED III) & RENewLand Framework',
    s1Paragraphs: [
      'The revised EU Renewable Energy Directive — Directive (EU) 2023/2413 (RED III, Article 15c) — requires Member States to designate Renewable Acceleration Areas (RAAs): low-conflict terrestrial zones where utility-scale solar PV deployment is expected to have no significant environmental impact and qualifies for streamlined permitting, following European Commission Guidance SWD(2024) 333 final.',
      'This platform implements and scales nationwide across all 42 Romanian counties and 3,186 UATs (municipalities, towns, and communes) the peer-agreed GIS-MCDA methodology developed by the RENewLand consortium (Energy Policy Group — EPG, HUMEA, WWF, HUN-REN, funded by EUKI — European Climate Initiative; HUMEA 2024 Methodology Guide and RENewLand Analysis Report December 2025).',
    ],
    s1Highlights: [
      { label: 'National coverage', value: '42 counties · 3,186 UATs' },
      { label: 'Regulatory basis', value: 'RED III (Art. 15c) · RENewLand' },
      { label: 'Processing CRS', value: 'EPSG:3844 (Stereo70)' },
      { label: 'RAA threshold', value: 'WLC Score ≥ 5.0 / 10' },
    ],

    s2Title: '2. Multi-Scale Spatial Architecture (100m National / 30m County)',
    s2Intro:
      'To bridge national strategic screening with municipal-level precision, all spatial operations run in Romania’s official metric projection Stereo70 (EPSG:3844) across two complementary grid resolutions:',
    s2Items: [
      {
        title: 'Unified National 100 m Grid (1.00 ha / pixel)',
        desc: 'Covers Romania’s entire territory (~23.8M ha) in a seamless matrix, enabling sub-second live weight sensitivity analysis and consistent ranking of all 42 counties.',
      },
      {
        title: 'High-Resolution County 30 m Grids (0.09 ha / pixel)',
        desc: 'Delivers 11.1× finer areal resolution for every county, accurately resolving road/rail corridors, narrow valleys, forest edges, and settlement boundaries across all UATs.',
      },
      {
        title: '10 km Exterior County Buffer against Edge Artifacts',
        desc: 'Each 30 m county grid extracts input vectors and DEM rasters with a 10,000 m outer collar prior to Euclidean distance transforms and 3×3 Horn slope calculation, preventing artificial boundary distortion near substations, protected sites, or forests located just across county lines.',
      },
    ],

    sDataTitle: '3. Datasets & Official Open Data Sources',
    sDataIntro:
      'All geospatial and socio-economic layers ingested by the preprocessing pipeline come from official European and Romanian open repositories, harmonized in Stereo70 (EPSG:3844):',
    sDataColDataset: 'Dataset',
    sDataColProvider: 'Provider & Official Source',
    sDataColFormat: 'Raw Format',
    sDataColUsage: 'Model Usage',
    sDataRows: [
      {
        dataset: 'Solar Irradiation (GHI)',
        provider: 'Global Solar Atlas (World Bank / Solargis)',
        detail: 'Layer: LTAym_YearlyMonthlyTotals (long-term annual average kWh/m²/yr)',
        urlLabel: 'globalsolaratlas.info/download/romania',
        url: 'https://globalsolaratlas.info/download/romania',
        format: 'GeoTIFF (.tif)',
        usage: 'Solar Irradiance (GHI) criterion score',
      },
      {
        dataset: 'Digital Elevation Model (DEM 30m)',
        provider: 'OpenTopography — Copernicus GLO-30 DEM',
        detail: 'Dataset ID: OTSDEM.032021.4326.3 (30 m native resolution)',
        urlLabel: 'portal.opentopography.org (OTSDEM.032021.4326.3)',
        url: 'https://portal.opentopography.org/raster?opentopoID=OTSDEM.032021.4326.3',
        format: 'GeoTIFF (.tif)',
        usage: '3×3 Horn terrain slope (score + > 15° exclusion)',
      },
      {
        dataset: 'Land Cover (CLC 2018)',
        provider: 'Copernicus Land Monitoring Service',
        detail: 'Corine Land Cover 2018 (v20b2 · Romania_18_st.shp -> .gpkg)',
        urlLabel: 'land.copernicus.eu',
        url: 'https://land.copernicus.eu',
        format: 'Shapefile (.shp) -> .gpkg',
        usage: 'Land Use & Vegetation scores + water, wetland, forest, built-up exclusions',
      },
      {
        dataset: 'Protected Natural Areas',
        provider: 'Ministry of Environment, Waters and Forests (MMAP)',
        detail: 'National & international protected areas (Natura 2000 SCI/SPA)',
        urlLabel: 'mmediu.ro/portal-gis/date-spatiale/...',
        url: 'https://mmediu.ro/portal-gis/date-spatiale/arii-naturale-protejate-de-interes-national-si-international/',
        format: 'Shapefile (.shp)',
        usage: 'Protected Areas proximity score + 500 m exclusion buffer',
      },
      {
        dataset: 'County & UAT Boundaries',
        provider: 'geo-spatial.org (processed ANCPI boundaries)',
        detail: '42 counties (counties.gpkg) and 3,186 UATs with SIRUTA codes (UAT.gpkg)',
        urlLabel: 'geo-spatial.org/.../administrative-boundaries',
        url: 'https://geo-spatial.org/descarcare/date/administrative-boundaries/',
        format: 'GeoPackage (.gpkg)',
        usage: 'Spatial clipping, county/UAT zonal statistics, and SIRUTA join',
      },
      {
        dataset: 'Power grid, roads, railways, settlements, rivers',
        provider: 'Geofabrik — OpenStreetMap Romania Extract',
        detail: 'romania.osm.pbf (power=line/substation, highway, railway, place, waterway)',
        urlLabel: 'download.geofabrik.de/europe/romania.html',
        url: 'https://download.geofabrik.de/europe/romania.html',
        format: 'OSM (.pbf)',
        usage: 'Power Grid & Road Access scores + 50 m / 500 m / 0 m exclusion buffers',
      },
      {
        dataset: 'UAT Population (2025)',
        provider: 'National Institute of Statistics (INS) — TEMPO Online',
        detail: 'Table POP107D (Domicile population by UAT/locality, 2025)',
        urlLabel: 'statistici.insse.ro:8077/tempo-online',
        url: 'http://statistici.insse.ro:8077/tempo-online/#/pages/tables/insse-table',
        format: 'Excel (.xlsx)',
        usage: 'Denominator for UAT per-capita municipal revenue',
      },
      {
        dataset: 'UAT Budget Revenues (Dec 2025)',
        provider: 'MDLPA — Dir. for Local Fiscal and Budgetary Policies (DPFBL)',
        detail: 'Local budget revenue & expenditure execution — Annex 24 (December 2025)',
        urlLabel: 'dpfbl.mdrap.ro/sit_ven_si_chelt_uat.html',
        url: 'http://www.dpfbl.mdrap.ro/sit_ven_si_chelt_uat.html',
        format: 'Excel (.xlsx)',
        usage: 'Total municipal revenues [RON] for UAT Economic Standing score',
      },
    ],
    sDataOsmNote:
      'Note on OpenStreetMap power grid coverage (Geofabrik): OSM reliably captures high-voltage (HV) transmission lines and primary substations, but coverage of medium- and low-voltage (MV/LV) distribution lines is incomplete.',

    s3Title: '4. Mathematical Model: WLC Aggregation & Saaty AHP Weighting',
    s3WlcCaption: 'Weighted Linear Combination (WLC):',
    s3WlcNotes: [
      'Each criterion is standardized onto a discrete suitability scale s_i ∈ {1, ..., 10}, where 1 denotes marginal suitability and 10 optimal conditions for ground-mounted solar PV.',
      'Hard exclusions act as an absolute veto: any pixel flagged by the exclusion mask (M_excl = 1) or lacking valid data on any criterion evaluates to NoData regardless of its score on other layers.',
    ],
    s3AhpCaption: 'Analytic Hierarchy Process (Saaty AHP, 1990) & Consistency Verification:',
    s3AhpNotes: [
      'Criterion weights w_i are derived from the principal right eigenvector corresponding to λ_max of the reciprocal pairwise comparison matrix A = [a_ij] (with a_ji = 1 / a_ij and a_ii = 1).',
      'Judgment coherence is verified via the Consistency Ratio CR = CI / RI_8 (using Saaty’s random index RI_8 = 1.41 for n = 8 criteria). Pairwise matrices are consistent when CR < 0.10.',
    ],
    s3Pillars: [
      {
        name: 'Environmental & Land Cover Pillar',
        share: '57.6%',
        desc: 'Protected Natural Areas (24.9%) + Valuable Vegetation (21.0%) + Land Use CLC (11.7%) — prioritized to safeguard biodiversity under accelerated RAA permitting.',
      },
      {
        name: 'Technical & Resource Pillar',
        share: '36.0%',
        desc: 'Power Grid (13.5%) + Solar Irradiance GHI (10.4%) + Terrain Slope (7.3%) + Road Access (4.8%) — engineering feasibility, energy yield, and grid connection cost.',
      },
      {
        name: 'Socio-Economic Pillar',
        share: '6.5%',
        desc: 'UAT Economic Standing (6.5%) — channels clean energy investment and local tax benefits toward lower-income municipalities.',
      },
    ],

    s4Title: '5. The 8 MCDA Criteria: Datasets & Exact Scoring Thresholds (1–10)',
    s4Intro:
      'Euclidean distances are computed in meters in EPSG:3844 using right-closed intervals (x ≤ threshold]. The table below documents the exact rules implemented in the scoring engine:',
    s4ColCriterion: 'Criterion',
    s4ColPillar: 'Pillar',
    s4ColSource: 'Data Source',
    s4ColAhp: 'AHP [%]',
    s4ColThresholds: 'Exact Scoring Thresholds (1 -> 10)',
    s4Rows: [
      {
        key: 'protected_areas',
        pillar: 'Environ.',
        source: 'MMAP GIS Portal (mmediu.ro · Natura 2000 & national sites, .shp)',
        ahpPct: '24.9%',
        thresholds:
          '≤500 m: excluded · 500–600 m: 1 · 600–700 m: 2 · 700–800 m: 3 · 800–900 m: 4 · 900–1000 m: 5 · 1000–1100 m: 6 · 1100–1200 m: 7 · 1200–1300 m: 8 · 1300–1400 m: 9 · >1400 m: 10',
      },
      {
        key: 'vegetation',
        pillar: 'Environ.',
        source: 'Copernicus CLC 2018 (land.copernicus.eu · codes 311–313, 321–324)',
        ahpPct: '21.0%',
        thresholds:
          '≤250 m: excluded · 250–300 m: 2 · 300–350 m: 4 · 350–400 m: 6 · 400–450 m: 8 · >450 m: 10',
      },
      {
        key: 'power_grid',
        pillar: 'Technical',
        source: 'Geofabrik OSM (romania.osm.pbf · power=line & substation; MV/LV incomplete)',
        ahpPct: '13.5%',
        thresholds:
          'min(d_line, d_substation): ≤1 km: 10 · 1–2 km: 9 · 2–3 km: 8 · 3–4 km: 7 · 4–5 km: 6 · 5–6 km: 5 · 6–7 km: 4 · 7–8 km: 3 · 8–10 km: 2 · >10 km: 1',
      },
      {
        key: 'land_use',
        pillar: 'Environ.',
        source: 'Copernicus Corine Land Cover 2018 (Romania_18_st.shp)',
        ahpPct: '11.7%',
        thresholds:
          'Arable & bare/sparse land (211–213, 331–334): 10 · Pastures & mixed agri (231, 241–244): 7 · Vineyards & orchards (221–223): 1 · Other classes (built-up, forests, water): excluded',
      },
      {
        key: 'ghi',
        pillar: 'Technical',
        source: 'Global Solar Atlas (LTAym_YearlyMonthlyTotals · GHI [kWh/m²/yr])',
        ahpPct: '10.4%',
        thresholds:
          '≤1100: 1 · 1100–1150: 2 · 1150–1200: 3 · 1200–1250: 4 · 1250–1300: 5 · 1300–1350: 6 · 1350–1400: 7 · 1400–1450: 8 · 1450–1500: 9 · >1500: 10',
      },
      {
        key: 'slope',
        pillar: 'Technical',
        source: 'OpenTopography — Copernicus GLO-30 DEM (30m · 3×3 Horn slope [°])',
        ahpPct: '7.3%',
        thresholds:
          '≤5°: 10 · 5–9°: 8 · 9–11°: 6 · 11–13°: 4 · 13–15°: 2 · >15°: excluded',
      },
      {
        key: 'uat_economic',
        pillar: 'Socio-ec.',
        source: 'DPFBL Annex 24 (Dec 2025) + INS TEMPO POP107D (2025) + geo-spatial.org UAT',
        ahpPct: '6.5%',
        thresholds:
          'National UAT budget revenue per capita rank [RON/cap] (inverse scoring): ≤25%: 10 · 25–50%: 7 · 50–80%: 4 · >80%: 1',
      },
      {
        key: 'roads',
        pillar: 'Technical',
        source: 'Geofabrik OSM (romania.osm.pbf · highway: motorway..tertiary)',
        ahpPct: '4.8%',
        thresholds:
          '≤50 m: excluded · 50 m–1 km: 10 · 1–2 km: 9 · 2–3 km: 8 · 3–4 km: 7 · 4–5 km: 6 · 5–6 km: 5 · 6–7 km: 4 · 7–8 km: 3 · 8–10 km: 2 · >10 km: 1',
      },
    ],
    s4EconNote:
      'Socio-economic equity note: UAT Economic Standing is scored inversely to per-capita municipal budget revenue (bottom-quartile UATs receive score 10), aligning with RENewLand principles to support economically disadvantaged communities.',

    s5Title: '6. Hard Exclusion Mask & Safety Buffers (No-Go Areas)',
    s5Intro:
      'The union of all environmental, physical, and infrastructure constraints produces the binary exclusion mask (1 = excluded, 0 = eligible, 255 = outside study boundary):',
    s5ColFeature: 'Restricted Feature',
    s5ColSource: 'Vector / Raster Source',
    s5ColBuffer: 'Buffer Zone',
    s5ColRule: 'Exclusion Rule',
    s5Rows: [
      {
        feature: 'Protected natural areas (Natura 2000 SCI/SPA & national reserves)',
        source: 'MMAP GIS Portal (mmediu.ro · .shp)',
        buffer: '500 m',
        rule: 'Full polygon exclusion + 500 m protection buffer',
      },
      {
        feature: 'Inland & coastal water bodies (CLC 511–523)',
        source: 'Copernicus CLC 2018 (land.copernicus.eu)',
        buffer: '500 m',
        rule: 'Full polygon exclusion + 500 m riparian buffer',
      },
      {
        feature: 'Major rivers and canals (waterway = river, canal)',
        source: 'Geofabrik OSM (romania.osm.pbf)',
        buffer: '500 m',
        rule: '500 m riparian protection corridor',
      },
      {
        feature: 'Inland & coastal wetlands, marshes, peatbogs (CLC 411–423)',
        source: 'Copernicus CLC 2018 (land.copernicus.eu)',
        buffer: '500 m',
        rule: 'Full polygon exclusion + 500 m wetland buffer',
      },
      {
        feature: 'Forests, natural grasslands, and woodland-shrub (CLC 311–313, 321–324)',
        source: 'Copernicus CLC 2018 (land.copernicus.eu)',
        buffer: '250 m',
        rule: 'Habitat exclusion + 250 m forest-edge buffer',
      },
      {
        feature: 'Primary & secondary road network (motorway to tertiary)',
        source: 'Geofabrik OSM (romania.osm.pbf)',
        buffer: '50 m',
        rule: '50 m road right-of-way safety setback',
      },
      {
        feature: 'Railway corridors (railway = rail)',
        source: 'Geofabrik OSM (romania.osm.pbf)',
        buffer: '50 m',
        rule: '50 m rail corridor safety setback',
      },
      {
        feature: 'Residential settlements and industrial/commercial built-up areas',
        source: 'Geofabrik OSM (place/residential) + CLC 2018 (111–142)',
        buffer: '0 m',
        rule: 'Direct exclusion within polygon footprint',
      },
      {
        feature: 'Steep terrain slopes',
        source: 'OpenTopography Copernicus GLO-30 DEM (30m)',
        buffer: '> 15°',
        rule: 'Direct pixel-level engineering exclusion',
      },
    ],

    s6Title: '7. RAA Zone Delineation & PV Capacity Potential Estimation',
    s6Intro:
      'Eligible pixels are grouped into discrete integer suitability classes via ⌊S⌋ ∈ {1, ..., 10}, aligning cleanly with the continuous RAA threshold (S ≥ 5.0):',
    s6Params: [
      {
        label: 'RAA eligibility threshold',
        value: 'S ≥ 5.0 (Classes 5–10)',
        desc: 'RENewLand consortium benchmark selecting low-conflict areas with above-average technical and environmental suitability.',
      },
      {
        label: 'Technical capacity density',
        value: '0.50 MW / ha (50 MW / km²)',
        desc: 'Standard ground-mounted utility PV packing density (accounting for inter-row shading pitch, inverters, and internal access roads).',
      },
      {
        label: 'Economic potential factor',
        value: '10% of technical potential (0.05 MW / ha)',
        desc: 'Realistic deployment factor calibrated in the RENewLand Romanian pilot assessments (Brașov and Prahova).',
      },
    ],
    s6Factor10WhyTitle: 'Why is the 10% realistic economic correction factor applied?',
    s6Factor10WhyDesc:
      'As documented in the RENewLand Analysis Report (December 2025, pp. 11 & 17), theoretical technical capacity aggregates every physical hectare scoring ≥ 5.0, whereas macro-scale GIS screening does not filter out high-fertility agricultural soil classes, parcel fragmentation and public/private tenure, local archaeological sites, specific defense/aviation easements, or land already occupied by operational and permitted renewable plants. Applying the 10% factor yields a realistic estimate of bankable, practically deployable capacity.',

    s7Title: '8. Methodological Limitations in Romania & Active Weights Comparison',
    s7CaveatsTitle: 'Open-data caveats and key considerations for official RAA designation:',
    s7Caveats: [
      'Incomplete MV/LV power grid coverage in OSM & Grid Hosting Capacity: Geofabrik OpenStreetMap data captures high-voltage (HV) transmission corridors and major substations well, but medium- and low-voltage (MV/LV) distribution lines are incomplete; moreover, geometric proximity does not guarantee available transformer hosting capacity, requiring validation against official TSO/DSO network data.',
      'Agricultural soil quality & Agrivoltaics: Romanian law restricts greenfield utility PV outside built-up limits primarily to lower-grade (classes III–V) or degraded agricultural land; where non-irrigated arable land scores highly in CLC 2018, official RAA plans should overlay national pedological maps and promote dual-use agrivoltaic systems.',
      'Artificial Land Surfaces (ALS), Brownfields & SEA: Corine Land Cover excludes urban/industrial polygons at macro scale, yet rooftops, logistics parks, parking lots, and industrial brownfields represent top-priority low-conflict RAA targets under RED III that require local urban-plan (PUG/PUZ) mapping and Strategic Environmental Assessment (SEA).',
    ],
    s7WeightsTitle: 'Active Weights vs. Standard RENewLand AHP Reference',
  },
};
