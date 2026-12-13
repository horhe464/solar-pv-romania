# Solar PV România — Platformă Web GIS pentru Zone RAA (MCDA / AHP)

Platformă web GIS interactivă (**FastAPI + React + MapLibre GL JS**) pentru identificarea **Zonelor de Accelerare a Energiei Regenerabile (RAA)** și estimarea potențialului tehnic și economic fotovoltaic la nivelul întregii Românii (**42 județe, 3.186 UAT-uri**).

Modelul spațial implementează și extinde la scară națională metodologia **GIS-MCDA / Saaty AHP** elaborată în cadrul proiectului **RENewLand** (*Directiva (UE) 2023/2413 — RED III, Art. 15c*).

> **Demo live:** [solar-pv-romania.onrender.com](https://solar-pv-romania.onrender.com) *(pe planul gratuit Render, prima accesare după inactivitate poate dura ~30–60 s până pornește containerul)*.

---

## Funcționalități principale

- **Hartă interactivă multi-scară (WebGL / MapLibre GL JS)**:
  - **Grilă națională (`100 × 100 m`, `1,00 ha / pixel`)** pentru analiza comparativă a celor 42 de județe.
  - **Drill-down județean (`30 × 30 m`, `0,09 ha / pixel`)** prin dublu-click pe orice județ, cu detalii la nivel de UAT.
  - **Pixel Inspector** (click pe orice punct din hartă) cu profilul detaliat al celor 8 criterii și scorul agregat WLC.
- **Analiză de senzitivitate în timp real**:
  - Ajustare directă a ponderilor din slidere sau prin **Matricea interactivă Saaty AHP** cu verificarea automată a consistenței (`CR < 0,10`).
- **Statistici, Metodologie și Export GIS**:
  - Tabele sortabile pe județe și UAT-uri, distribuția pe clase de adecvare (`1–10`) și calculul potențialului tehnic (`0,50 MW/ha`) și economic (`0,05 MW/ha`).
  - Export la cerere în **GeoTIFF**, **GeoPackage**, **GeoJSON**, **CSV** și **JSON**.
  - Interfață bilingvă **RO | EN**.

---

## Metodologie pe scurt

Fiecare pixel eligibil din proiecția oficială **Stereo70 (`EPSG:3844`)** primește un scor agregat prin **Combinație Liniară Ponderată (WLC)** pe scara `1–10`, folosind 8 criterii ponderate prin **AHP Saaty**:

| Criteriu | Pilon | Pondere AHP standard |
| :--- | :--- | ---: |
| Arii naturale protejate | Mediu | 24,9% |
| Vegetație valoroasă | Mediu | 21,0% |
| Rețea electrică | Tehnic | 13,5% |
| Utilizarea terenului (CLC) | Mediu | 11,7% |
| Radiație solară (GHI) | Tehnic | 10,4% |
| Panta terenului | Tehnic | 7,3% |
| Dezvoltare economică UAT | Socio-economic | 6,5% |
| Acces rutier | Tehnic | 4,8% |

- **Eligibilitate RAA:** pixeli neexcluși cu scor agregat **`S ≥ 5,0`** (clasele `5–10`).
- **Excluderi stricte (zone tampon):** arii protejate, ape și zone umede (`500 m`), păduri și vegetație naturală (`250 m`), drumuri principale și căi ferate (`50 m`), zone construite/intravilan (`0 m`, contur direct) și pante `> 15°`.

---

## Seturi de date și surse oficiale

Toate straturile provin din surse deschise europene și naționale și sunt reproiectate unitar în **Stereo70 (`EPSG:3844`)**:

| Set de date | Furnizor și sursă oficială | Detalii | Format |
| :--- | :--- | :--- | :--- |
| **Radiație solară (GHI)** | [Global Solar Atlas](https://globalsolaratlas.info/download/romania) | Medie multianuală (`kWh/m²/an`) | GeoTIFF |
| **Model Digital de Elevație (DEM)** | [OpenTopography — Copernicus GLO-30](https://portal.opentopography.org/raster?opentopoID=OTSDEM.032021.4326.3) | Rezoluție nativă `30 m`, pantă Horn 3×3 | GeoTIFF |
| **Acoperirea terenului (CLC 2018)** | [Copernicus Land Monitoring Service](https://land.copernicus.eu) | Corine Land Cover 2018 (`v20b2`) | Shapefile |
| **Arii naturale protejate** | [MMAP — Portal GIS](https://mmediu.ro/portal-gis/date-spatiale/arii-naturale-protejate-de-interes-national-si-international/) | Arii naționale și Natura 2000 (SCI/SPA) | Shapefile |
| **Limite județe și UAT-uri** | [geo-spatial.org](https://geo-spatial.org/descarcare/date/administrative-boundaries/) *(prelucrare ANCPI)* | 42 județe și 3.186 UAT-uri cu cod SIRUTA | GeoPackage |
| **Infrastructură, localități și râuri** | [Geofabrik — OpenStreetMap România](https://download.geofabrik.de/europe/romania.html) | Categorii OSM (`power`, `highway`, `railway`, `place`, `waterway`)* | OSM (`.pbf`) |
| **Populație pe UAT (2025)** | [INS — TEMPO Online](http://statistici.insse.ro:8077/tempo-online/#/pages/tables/insse-table) | Matricea `POP107D` | Excel |
| **Venituri bugetare UAT (dec. 2025)** | [MDLPA — DPFBL](http://www.dpfbl.mdrap.ro/sit_ven_si_chelt_uat.html) | Execuția veniturilor și cheltuielilor UAT — `Anexa 24` | Excel |

*\*Notă: acoperirea OpenStreetMap pentru rețeaua electrică este bună pentru liniile de înaltă tensiune (IT) și stațiile majore, dar incompletă pentru distribuția de medie/joasă tensiune (MT/JT).*

---

## Structura proiectului

```text
├── backend/              # API REST FastAPI, randare raster PNG, exporturi GIS
├── frontend/             # Aplicație React 18 + TypeScript + Vite + MapLibre GL JS
├── scoring/              # Motorul de scorare MCDA (8 criterii) și masca de excludere
├── pipeline/             # Generarea cache-ului național (100 m) și județean (30 m)
├── transform_data/       # Scripturi de preprocesare și armonizare a datelor brute
├── data/precomputed/     # Straturi raster și vectoriale precalculate pentru API
├── scripts/              # Scripturi de pornire locală și utilitare de deploy
├── Dockerfile            # Build multi-stage (Node 20 frontend + Python 3.12 GDAL backend)
├── render.yaml           # Configurație de deploy automat pe Render
├── environment.yml       # Mediu Conda pentru rulare și preprocesare locală
└── requirements-prod.txt # Dependențe Python pentru producție
```

---

## Rulare locală

### Cerințe
- Mediu Python/GDAL (recomandat prin Conda folosind `environment.yml`)
- Node.js 20+ (pentru compilarea sau dezvoltarea frontend-ului)

### Pornire rapidă (Windows PowerShell)
Pornește serverul FastAPI + interfața compilată pe `http://127.0.0.1:7860`:

```powershell
.\scripts\start_local.ps1
```

După modificări în `frontend/src/`, rulează cu flag-ul de recompilare:

```powershell
.\scripts\start_local.ps1 -RebuildFrontend
```

### Mod dezvoltare (Hot-Reload)
```powershell
# Terminal 1 — Backend FastAPI (port 7860)
uvicorn backend.main:app --reload --port 7860

# Terminal 2 — Frontend Vite (port 5173, cu proxy /api -> 7860)
cd frontend
npm install
npm run dev
```

---

## Deploy (Render · Docker)

Aplicația este configurată pentru deploy continuu prin [`render.yaml`](render.yaml) și [`Dockerfile`](Dockerfile) (multi-stage: compilează automat frontend-ul în Node 20 și rulează FastAPI + GDAL în Python 3.12 pe portul `7860`, cu healthcheck la `/api/health`).

Pentru publicarea unei noi versiuni pe Render:
```powershell
git add .
git commit -m "Descriere modificări"
git push origin main
```
Render va prelua automat commit-ul de pe branch-ul `main` (sau poți porni manual build-ul din **Render Dashboard → Manual Deploy → Deploy latest commit**).

---

## Referințe

- **Directiva (UE) 2023/2413 (RED III)** — Articolul 15c și Ghidul Comisiei Europene `SWD(2024) 333 final` privind desemnarea Zonelor de Accelerare a Energiei Regenerabile (RAA).
- **Proiectul RENewLand** (EPG, HUMEA, WWF, HUN-REN; finanțat prin EUKI) — *Ghid metodologic HUMEA (2024)* și *Raportul de analiză RENewLand (decembrie 2025)*.
- **Saaty, T. L. (1990)** — *How to make a decision: The Analytic Hierarchy Process*, European Journal of Operational Research.
