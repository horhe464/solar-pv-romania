# Solar PV România — Platformă Web GIS MCDA / AHP & Zone RAA

Platformă web GIS de înaltă performanță (**FastAPI + React + MapLibre GL JS**) pentru identificarea **Zonelor de Accelerare a Energiei Regenerabile (RAA)** și estimarea potențialului tehnic și economic fotovoltaic la nivelul întregii Românii (**42 județe, 3.186 UAT-uri**), bazată pe metodologia **RENewLand (Decembrie 2025)**.

*(Vechea interfață prototip în Streamlit este arhivată complet în directorul `Archive/`.)*

---

## Arhitectură

1. **Motor GIS & Pre-procesare (`scoring/` & `pipeline/build_romania_cache.py`)**:
   - Straturi de scor compacte `uint8` (`1–10`, compresie `DEFLATE`) în `data/precomputed/`:
     - `national_100m/` — grilă națională unitară la **100m** (`EPSG:3844`).
     - `counties_30m/<MNEMONIC>/` — grile detaliate la **30m** pentru toate cele **42 de județe**.
     - `boundaries/` — limite județene și UAT (`EPSG:4326`) cu indicatori demografici și economici.
2. **Backend REST API (`backend/` — FastAPI + Rasterio + NumPy)**:
   - Cache LRU în memorie pentru `PrecomputedBundle` + **grilă WebMercator (`EPSG:3857`) pre-proiectată** per scop pentru randare PNG în `< 40–170 ms`.
   - Interogare instantanee la nivel de pixel (`/api/inspect`), evaluare matrice Saaty AHP (`/api/ahp/evaluate`, verificare `CR < 0.10`) și exporturi generate strict la cerere (`/api/export/*`: GeoTIFF, GeoPackage, GeoJSON, CSV, JSON).
3. **Frontend GIS Dashboard (`frontend/` — React 18 + TypeScript + Vite + MapLibre GL JS)**:
   - Hartă interactivă WebGL la 60 FPS (5 hărți de fundal, opacitate GPU instantanee, hover pe județe/UAT-uri, **dublu-click pe județ pentru drill-down la 30m**, **click pe orice punct pentru Pixel Inspector** cu profilul celor 8 criterii).
   - Recalculare live automată (debounce `250 ms`) din slidere sau din **Matricea Interactivă AHP Saaty**, vizualizare extinsă pentru **Statistici** și **Metodologie**, bilingv **RO | EN**, temă instituțională **Dark Green (`0px`)**.

---

## Seturi de Date & Surse Oficiale

Toate seturile de date brute (`raw_data/`) sunt reproiectate și armonizate unitar în sistemul oficial **Stereo70 (`EPSG:3844`)**:

| Set de date | Furnizor & Sursă oficială | Detalii fișier / indicator | Format brut | Utilizare în model |
| :--- | :--- | :--- | :--- | :--- |
| **Radiație solară (GHI)** | [Global Solar Atlas](https://globalsolaratlas.info/download/romania) | `LTAym_YearlyMonthlyTotals` (`GHI.tif`, medie anuală `kWh/m²/an`) | `.tif` | Scor criteriu *Radiație solară (GHI)* |
| **DEM (Panta terenului)** | [OpenTopography — Copernicus GLO-30](https://portal.opentopography.org/raster?opentopoID=OTSDEM.032021.4326.3) | `OTSDEM.032021.4326.3` (model `30 m`, pantă Horn 3×3) | `.tif` | Scor *Panta terenului* + excludere `> 15°` |
| **Acoperirea terenului** | [Copernicus Land Monitoring Service](https://land.copernicus.eu) | Corine Land Cover 2018 (`v20b2`, `Romania_18_st.shp` → `.gpkg`) | `.shp` → `.gpkg` | Scor *Utilizarea terenului (CLC)* & *Vegetație valoroasă* + excludere păduri, ape, zone umede, construit |
| **Arii naturale protejate** | [MMAP — Portal GIS](https://mmediu.ro/portal-gis/date-spatiale/arii-naturale-protejate-de-interes-national-si-international/) | Arii protejate de interes național și internațional / Natura 2000 | `.shp` | Scor *Arii naturale protejate* + tampon excludere `500 m` |
| **Limite Județe & UAT-uri** | [geo-spatial.org](https://geo-spatial.org/descarcare/date/administrative-boundaries/) | 42 județe (`counties.gpkg`) și 3.186 UAT-uri cu cod `SIRUTA` (`UAT.gpkg`) | `.gpkg` | Decupare spațială, statistici zonale județe/UAT și join `SIRUTA` |
| **Rețea electrică, drumuri, căi ferate, localități, râuri** | [Geofabrik — OpenStreetMap România](https://download.geofabrik.de/europe/romania.html) | `romania.osm.pbf` (`power=line/substation`, `highway`, `railway`, `place`, `waterway`) | `.pbf` | Scor *Rețea electrică* & *Acces rutier* + măști tampon (`50 m` / `500 m` / `0 m`)* |
| **Populație pe UAT (2025)** | [INS — TEMPO Online](http://statistici.insse.ro:8077/tempo-online/#/pages/tables/insse-table) | Matricea `POP107D` (*Populația după domiciliu pe localități/UAT, 2025*) | `.xlsx` | Numitor pentru venitul bugetar pe locuitor |
| **Venituri bugetare UAT (Dec. 2025)** | [MDLPA — DPFBL](http://www.dpfbl.mdrap.ro/sit_ven_si_chelt_uat.html) | Execuția veniturilor și cheltuielilor UAT — `Anexa 24` (decembrie 2025) | `.xlsx` | Venituri totale `[RON]` pentru scorul *Dezvoltare economică UAT* |

*\*Notă: datele OpenStreetMap (Geofabrik) pentru rețeaua electrică surprind fidel liniile de înaltă tensiune (IT) și stațiile majore de transformare, dar sunt incomplete pe rețelele de distribuție de medie și joasă tensiune (MT/JT).*

---

## Rulare Locală

### Pornire rapidă (Windows PowerShell)
Compilează automat frontend-ul (dacă nu este deja compilat în `frontend/dist`) și pornește serverul pe `http://127.0.0.1:7860`:

```powershell
.\scripts\start_local.ps1
```
*(Folosește `.\scripts\start_local.ps1 -RebuildFrontend` după modificări în `frontend/`.)*

### Mod dezvoltare (Hot-Reload Frontend + Backend)
```bash
# Terminal 1 — Backend FastAPI (port 7860)
uvicorn backend.main:app --reload --port 7860

# Terminal 2 — Frontend Vite (port 5173, cu proxy /api -> 7860)
cd frontend
npm install
npm run dev
```

---

## Publicare Gratuită ca Site Public (Hugging Face Spaces · Docker 16 GB RAM)

Proiectul include un `Dockerfile` multi-stage configurat pe portul `7860` și sincronizare automată prin `huggingface_hub` API (evitând limitările Git LFS pentru cele 434 fișiere `.tif` / `.gpkg` din `data/precomputed/`).

### Varianta A: Deploy automat la fiecare `git push` pe GitHub (Recomandat)
1. Creează un cont pe [huggingface.co](https://huggingface.co) și generează un **Access Token** cu permisiune **`Write`** din *Settings → Access Tokens*.
2. În repository-ul tău de GitHub, mergi la **Settings → Secrets and variables → Actions** și adaugă două secrete:
   - `HF_TOKEN`: token-ul tău `hf_...`
   - `HF_SPACE_ID`: numele Space-ului dorit, de ex. `horhe464/solar-pv-romania`
3. La următorul `git push` pe branch-ul `main` (sau apăsând *Run workflow* din tab-ul *Actions*), workflow-ul `.github/workflows/deploy-hf.yml` creează/actualizează automat Space-ul Docker.

### Varianta B: Deploy direct din linia de comandă
```powershell
$env:HF_TOKEN = "hf_tokenul_tau"
python scripts/deploy_hf.py --space horhe464/solar-pv-romania --create
```

### Link-ul public full-screen al site-ului
După ce containerul Docker termină build-ul pe Hugging Face (~3 minute), site-ul poate fi accesat direct full-screen (fără bara Hugging Face) la:
`https://<username>-solar-pv-romania.hf.space`
