import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Download,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import {
  buildRasterPngUrl,
  fetchAnalysis,
  fetchBoundaries,
  fetchMeta,
  formatNumber,
  formatPower,
  inspectPixel,
} from './api';
import { AhpMatrixModal } from './components/AhpMatrixModal';
import { MapViewport } from './components/MapViewport';
import { SidebarControls } from './components/SidebarControls';
import { WorkspaceDrawer } from './components/WorkspaceDrawer';
import { CRITERIA_ORDER, UI_TEXT } from './i18n';
import type {
  AnalyzeResponse,
  BasemapKey,
  CriterionKey,
  DrawerTab,
  Lang,
  LayerKey,
  MetaResponse,
  PixelInspectResponse,
  WeightsMap,
  ZoneRow,
} from './types';

const FALLBACK_WEIGHTS: WeightsMap = {
  power_grid: 0.135,
  roads: 0.048,
  ghi: 0.104,
  slope: 0.073,
  vegetation: 0.21,
  protected_areas: 0.249,
  land_use: 0.117,
  uat_economic: 0.065,
};

export const App: React.FC = () => {
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [lang, setLang] = useState<Lang>('ro');
  const [scope, setScope] = useState<string>('national');
  const [selectedCounty, setSelectedCounty] = useState<string>('BH');
  const [layer, setLayer] = useState<LayerKey>('wlc');
  const [basemap, setBasemap] = useState<BasemapKey>('esri_dark');
  const [showBoundaries, setShowBoundaries] = useState<boolean>(true);
  const [opacity, setOpacity] = useState<number>(0.82);

  const [draftWeights, setDraftWeights] = useState<WeightsMap>(() => ({
    ...FALLBACK_WEIGHTS,
  }));
  const [activeWeights, setActiveWeights] = useState<WeightsMap>(() => ({
    ...FALLBACK_WEIGHTS,
  }));

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('stats');
  const [ahpModalOpen, setAhpModalOpen] = useState(false);

  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [boundariesGeoJson, setBoundariesGeoJson] = useState<GeoJSON.FeatureCollection | null>(
    null
  );
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [selectedZoneId, setSelectedZoneId] = useState<number | null>(null);
  const [focusBbox, setFocusBbox] = useState<{
    bbox: [number, number, number, number];
    seq: number;
  } | null>(null);

  const [inspectedCoords, setInspectedCoords] = useState<{ lat: number; lon: number } | null>(
    null
  );
  const [inspectedPixel, setInspectedPixel] = useState<PixelInspectResponse | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const boundariesCacheRef = useRef<Map<string, GeoJSON.FeatureCollection>>(new Map());
  const txt = UI_TEXT[lang];

  // Keep browser URL clean without query parameters
  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  // Update HTML title on language change
  useEffect(() => {
    document.title = `${txt.appTitle} — MCDA & RAA`;
  }, [txt.appTitle]);

  // 1. Load metadata once at startup
  useEffect(() => {
    fetchMeta()
      .then((m) => {
        setMeta(m);
        setDraftWeights(m.default_weights);
        setActiveWeights(m.default_weights);
      })
      .catch((err) => setErrorMsg(String(err)));
  }, []);

  // 2. Debounce slider changes by 250ms before triggering backend analysis & PNG fetch
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setActiveWeights(draftWeights);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [draftWeights]);

  // 4. Fetch Boundaries GeoJSON when scope changes (cached in memory per scope)
  useEffect(() => {
    let cancelled = false;
    const cached = boundariesCacheRef.current.get(scope);
    if (cached) {
      setBoundariesGeoJson(cached);
    } else {
      fetchBoundaries(scope)
        .then((gj) => {
          boundariesCacheRef.current.set(scope, gj);
          if (!cancelled) setBoundariesGeoJson(gj);
        })
        .catch((err) => console.error(err));
    }
    return () => {
      cancelled = true;
    };
  }, [scope]);

  // 5. Run live WLC analysis when scope or debounced weights change
  useEffect(() => {
    const ctrl = new AbortController();
    setIsRecalculating(true);
    setErrorMsg(null);

    fetchAnalysis(scope, activeWeights, ctrl.signal)
      .then((res) => {
        setAnalysis(res);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setErrorMsg(String(err));
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) {
          setIsRecalculating(false);
        }
      });

    return () => ctrl.abort();
  }, [scope, activeWeights]);

  // 6. Keep inspected pixel card updated live when weights or scope change
  useEffect(() => {
    if (!inspectedCoords) {
      setInspectLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setInspectLoading(true);
    inspectPixel(scope, inspectedCoords.lat, inspectedCoords.lon, activeWeights, ctrl.signal)
      .then((res) => setInspectedPixel(res))
      .catch((err) => {
        if (err.name !== 'AbortError') console.error(err);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setInspectLoading(false);
      });
    return () => ctrl.abort();
  }, [scope, activeWeights, inspectedCoords]);

  const scopedAnalysis = analysis && analysis.scope === scope ? analysis : null;

  const rasterUrl = useMemo(() => {
    if (!scopedAnalysis) return null;
    return buildRasterPngUrl(scopedAnalysis.scope, layer, activeWeights);
  }, [scopedAnalysis, layer, activeWeights]);

  const handleSelectNational = useCallback(() => {
    setScope('national');
    setSelectedZoneId(null);
    setInspectedCoords(null);
    setInspectedPixel(null);
    setInspectLoading(false);
  }, []);

  const handleSelectCounty = useCallback((mnemonic: string) => {
    const mn = mnemonic.toUpperCase();
    setSelectedCounty(mn);
    setScope(mn);
    setSelectedZoneId(null);
    setInspectedCoords(null);
    setInspectedPixel(null);
    setInspectLoading(false);
  }, []);

  const handleChangeWeight = useCallback((key: CriterionKey, val: number) => {
    setDraftWeights((prev) => ({ ...prev, [key]: val }));
  }, []);

  const handleResetWeights = useCallback(() => {
    const defW = meta?.default_weights || FALLBACK_WEIGHTS;
    setDraftWeights({ ...defW });
    setActiveWeights({ ...defW });
  }, [meta]);

  const handleApplyAhpWeights = useCallback((w: WeightsMap) => {
    const next = { ...FALLBACK_WEIGHTS };
    for (const k of CRITERIA_ORDER) {
      next[k] = Number((w[k] ?? FALLBACK_WEIGHTS[k]).toFixed(4));
    }
    setDraftWeights(next);
    setActiveWeights(next);
  }, []);

  const handleFocusZone = useCallback((zone: ZoneRow) => {
    setSelectedZoneId(zone.zone_id);
    if (zone.bbox && zone.bbox.length === 4) {
      setFocusBbox((prev) => ({
        bbox: zone.bbox as [number, number, number, number],
        seq: (prev?.seq || 0) + 1,
      }));
    }
  }, []);

  const handleInspectPoint = useCallback((lat: number, lon: number) => {
    setInspectedCoords({ lat, lon });
  }, []);

  const openDrawerTab = (tab: DrawerTab) => {
    if (drawerOpen && drawerTab === tab) {
      setDrawerOpen(false);
    } else {
      setDrawerTab(tab);
      setDrawerOpen(true);
      if (window.innerWidth <= 1120) {
        setSidebarCollapsed(true);
      }
    }
  };

  const handleToggleDrawer = () => {
    setDrawerOpen((prev) => {
      const next = !prev;
      if (next && window.innerWidth <= 1120) {
        setSidebarCollapsed(true);
      }
      return next;
    });
  };

  const handleToggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      if (!next && window.innerWidth <= 1120) {
        setDrawerOpen(false);
      }
      return next;
    });
  }, []);

  const activeCountyMeta = useMemo(
    () => meta?.counties.find((c) => c.mnemonic === scope),
    [meta, scope]
  );

  const scopeBadgeLabel =
    scope === 'national'
      ? txt.scopeNational
      : activeCountyMeta
      ? `${activeCountyMeta.mnemonic} — ${activeCountyMeta.name} · 30m`
      : `${scope} · 30m`;

  const kpis = analysis?.kpis;

  return (
    <div className="sp-app">
      {/* Top Institutional Header */}
      <header className="sp-topbar">
        <div className="sp-brand-block">
          <div className="sp-brand-titles">
            <div className="sp-eyebrow">{txt.eyebrow}</div>
            <div className="sp-title-row">
              <h1 className="sp-title">{txt.appTitle}</h1>
              <span className="sp-subtitle">{txt.appSubtitle}</span>
            </div>
          </div>

          <span className="sp-scope-badge">{scopeBadgeLabel}</span>

          {scope !== 'national' && (
            <button
              type="button"
              className="sp-btn sp-btn-sm"
              onClick={handleSelectNational}
            >
              <ArrowLeft size={13} />
              <span>{txt.backToNational}</span>
            </button>
          )}
        </div>

        <div className="sp-topbar-actions">
          <button
            type="button"
            className={`sp-btn sp-btn-sm ${
              drawerOpen && drawerTab === 'stats' ? 'sp-btn-active' : ''
            }`}
            onClick={() => openDrawerTab('stats')}
          >
            <BarChart3 size={13} />
            <span>{txt.tabStats}</span>
          </button>

          <button
            type="button"
            className={`sp-btn sp-btn-sm ${
              drawerOpen && drawerTab === 'method' ? 'sp-btn-active' : ''
            }`}
            onClick={() => openDrawerTab('method')}
          >
            <BookOpen size={13} />
            <span>{txt.tabMethod}</span>
          </button>

          <button
            type="button"
            className={`sp-btn sp-btn-sm ${
              drawerOpen && drawerTab === 'export' ? 'sp-btn-active' : ''
            }`}
            onClick={() => openDrawerTab('export')}
          >
            <Download size={13} />
            <span>{txt.tabExport}</span>
          </button>

          <button
            type="button"
            className="sp-btn sp-btn-sm"
            onClick={handleToggleDrawer}
            title={drawerOpen ? txt.toggleDrawerClose : txt.toggleDrawerOpen}
          >
            {drawerOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
          </button>

          <button
            type="button"
            className="sp-btn sp-btn-sm mono"
            onClick={() => setLang((l) => (l === 'ro' ? 'en' : 'ro'))}
          >
            {lang === 'ro' ? 'RO | en' : 'ro | EN'}
          </button>

          <a
            href="https://github.com/horhe464/solar-pv-romania"
            target="_blank"
            rel="noopener noreferrer"
            className="sp-btn sp-btn-sm"
            title={
              lang === 'ro'
                ? 'Cod sursă GitHub — Blidar George Luca'
                : 'GitHub Repository — Blidar George Luca'
            }
            aria-label="GitHub Repository"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 0.3C5.37 0.3 0 5.67 0 12.3c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.05-.02-2.06-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.49 1 .11-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.63-5.48 5.92.43.37.81 1.1.81 2.22 0 1.61-.01 2.9-.01 3.29 0 .32.22.7.83.58C20.57 22.1 24 17.6 24 12.3 24 5.67 18.63 0.3 12 0.3z" />
            </svg>
            <span>GitHub</span>
          </a>
        </div>
      </header>

      {/* Compact 4-KPI Strip */}
      <div className="sp-kpi-strip">
        <div className="sp-kpi-item">
          <div className="sp-kpi-top">
            <span className="sp-kpi-label">{txt.kpiArea}</span>
            <span className="sp-kpi-val">
              {kpis ? `${formatNumber(kpis.total_area_ha, 0)} ha` : '—'}
            </span>
          </div>
          <div className="sp-kpi-sub">{txt.kpiAreaSub}</div>
        </div>

        <div className="sp-kpi-item">
          <div className="sp-kpi-top">
            <span className="sp-kpi-label">{txt.kpiRaa}</span>
            <span className="sp-kpi-val" style={{ color: 'var(--sp-accent)' }}>
              {kpis ? `${formatNumber(kpis.raa_area_ha, 0)} ha` : '—'}
            </span>
          </div>
          <div className="sp-kpi-sub">
            {kpis ? `${kpis.raa_area_pct.toFixed(2)}% ${txt.kpiRaaSub}` : '—'}
          </div>
        </div>

        <div className="sp-kpi-item">
          <div className="sp-kpi-top">
            <span className="sp-kpi-label">{txt.kpiMean}</span>
            <span className="sp-kpi-val">{kpis ? kpis.mean_wlc_score.toFixed(2) : '—'}</span>
          </div>
          <div className="sp-kpi-sub">{txt.kpiMeanSub}</div>
        </div>

        <div className="sp-kpi-item">
          <div className="sp-kpi-top">
            <span className="sp-kpi-label">{txt.kpiEcon}</span>
            <span className="sp-kpi-val" style={{ color: 'var(--sp-accent)' }}>
              {kpis ? formatPower(kpis.economic_potential_mw) : '—'}
            </span>
          </div>
          <div className="sp-kpi-sub">
            {kpis ? `${txt.kpiEconSub} ${formatPower(kpis.technical_potential_mw)}` : '—'}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div
          style={{
            background: 'var(--sp-danger-bg)',
            borderBottom: '1px solid var(--sp-danger)',
            color: 'var(--sp-danger)',
            padding: '6px 14px',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Main GIS Split Workspace */}
      <main className="sp-workspace">
        <SidebarControls
          collapsed={sidebarCollapsed}
          lang={lang}
          scope={scope}
          selectedCounty={selectedCounty}
          counties={meta?.counties || []}
          layer={layer}
          basemap={basemap}
          showBoundaries={showBoundaries}
          opacity={opacity}
          draftWeights={draftWeights}
          onSelectNational={handleSelectNational}
          onSelectCounty={handleSelectCounty}
          onChangeLayer={setLayer}
          onChangeBasemap={setBasemap}
          onToggleBoundaries={setShowBoundaries}
          onChangeOpacity={setOpacity}
          onChangeWeight={handleChangeWeight}
          onResetWeights={handleResetWeights}
          onOpenAhpModal={() => setAhpModalOpen(true)}
        />

        <MapViewport
          lang={lang}
          scope={scope}
          layer={layer}
          basemap={basemap}
          opacity={opacity}
          showBoundaries={showBoundaries}
          sidebarCollapsed={sidebarCollapsed}
          drawerOpen={drawerOpen}
          isRecalculating={isRecalculating}
          rasterUrl={rasterUrl}
          imageCoordinates={scopedAnalysis?.image_coordinates || null}
          scopeBounds={scopedAnalysis?.bounds_wgs84 || null}
          boundariesGeoJson={boundariesGeoJson}
          zones={scopedAnalysis?.zones || []}
          selectedZoneId={selectedZoneId}
          focusBbox={focusBbox}
          inspectedPixel={inspectedPixel}
          inspectLoading={inspectLoading}
          onToggleSidebar={handleToggleSidebar}
          onInspectPoint={handleInspectPoint}
          onCloseInspector={() => {
            setInspectedCoords(null);
            setInspectedPixel(null);
            setInspectLoading(false);
          }}
          onDrillDownCounty={handleSelectCounty}
          onSelectZoneId={setSelectedZoneId}
        />

        <WorkspaceDrawer
          open={drawerOpen}
          activeTab={drawerTab}
          lang={lang}
          scope={scope}
          layer={layer}
          weights={activeWeights}
          defaultWeights={meta?.default_weights || FALLBACK_WEIGHTS}
          analysis={analysis}
          selectedZoneId={selectedZoneId}
          onFocusZone={handleFocusZone}
          onDrillDownCounty={handleSelectCounty}
        />
      </main>

      {/* Interactive Saaty AHP Matrix Modal */}
      <AhpMatrixModal
        open={ahpModalOpen}
        lang={lang}
        defaultMatrix={meta?.default_ahp_matrix || []}
        currentWeights={activeWeights}
        onApplyWeights={handleApplyAhpWeights}
        onClose={() => setAhpModalOpen(false)}
      />
    </div>
  );
};
