import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ArrowRight, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { formatNumber } from '../api';
import { BASEMAPS, CRITERIA_LABELS, CRITERIA_ORDER, UAT_TYPE_LABELS, UI_TEXT } from '../i18n';
import type {
  BasemapKey,
  Lang,
  LayerKey,
  PixelInspectResponse,
  ZoneRow,
} from '../types';

interface MapViewportProps {
  lang: Lang;
  scope: string;
  layer: LayerKey;
  basemap: BasemapKey;
  opacity: number;
  showBoundaries: boolean;
  sidebarCollapsed: boolean;
  drawerOpen: boolean;
  isRecalculating: boolean;
  rasterUrl: string | null;
  imageCoordinates: [[number, number], [number, number], [number, number], [number, number]] | null;
  scopeBounds: [number, number, number, number] | null;
  boundariesGeoJson: GeoJSON.FeatureCollection | null;
  zones: ZoneRow[];
  selectedZoneId: number | null;
  focusBbox: { bbox: [number, number, number, number]; seq: number } | null;
  inspectedPixel: PixelInspectResponse | null;
  inspectLoading: boolean;
  onToggleSidebar: () => void;
  onInspectPoint: (lat: number, lon: number) => void;
  onCloseInspector: () => void;
  onDrillDownCounty: (mnemonic: string) => void;
  onSelectZoneId: (zoneId: number | null) => void;
}

interface HoverState {
  x: number;
  y: number;
  zoneId: number;
  fallbackName: string;
  mnemonic?: string;
}

const ROMANIA_INITIAL_BOUNDS: [[number, number], [number, number]] = [
  [20.2, 43.6],
  [29.75, 48.3],
];

export const MapViewport: React.FC<MapViewportProps> = ({
  lang,
  scope,
  layer,
  basemap,
  opacity,
  showBoundaries,
  sidebarCollapsed,
  drawerOpen,
  isRecalculating,
  rasterUrl,
  imageCoordinates,
  scopeBounds,
  boundariesGeoJson,
  zones,
  selectedZoneId,
  focusBbox,
  inspectedPixel,
  inspectLoading,
  onToggleSidebar,
  onInspectPoint,
  onCloseInspector,
  onDrillDownCounty,
  onSelectZoneId,
}) => {
  const txt = UI_TEXT[lang];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const hoveredIdRef = useRef<number | null>(null);
  const lastFittedScopeRef = useRef<string>('');
  const [mapLoaded, setMapLoaded] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverState | null>(null);

  // Keep latest callbacks in refs for MapLibre event handlers
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const onInspectRef = useRef(onInspectPoint);
  onInspectRef.current = onInspectPoint;
  const onDrillRef = useRef(onDrillDownCounty);
  onDrillRef.current = onDrillDownCounty;

  const zoneById = useMemo(() => {
    const m = new Map<number, ZoneRow>();
    for (const z of zones) {
      m.set(z.zone_id, z);
    }
    return m;
  }, [zones]);

  // 1. Initialize MapLibre GL JS once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const bm = BASEMAPS[basemap];
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          basemap: {
            type: 'raster',
            tiles: bm.tiles,
            tileSize: bm.tileSize || 256,
            attribution: bm.attribution,
          },
        },
        layers: [
          {
            id: 'basemap-layer',
            type: 'raster',
            source: 'basemap',
          },
        ],
      },
      bounds: ROMANIA_INITIAL_BOUNDS,
      fitBoundsOptions: { padding: 28 },
      doubleClickZoom: false,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-right');

    map.on('load', () => {
      // Empty boundaries source & layers ready above raster
      map.addSource('boundaries-src', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'boundaries-fill',
        type: 'fill',
        source: 'boundaries-src',
        paint: {
          'fill-color': '#38bdf8',
          'fill-opacity': [
            'case',
            ['boolean', ['feature-state', 'hover'], false],
            0.14,
            0.0,
          ],
        },
      });

      map.addLayer({
        id: 'boundaries-line',
        type: 'line',
        source: 'boundaries-src',
        paint: {
          'line-color': [
            'case',
            ['boolean', ['feature-state', 'hover'], false],
            '#38bdf8',
            '#cbd5e1',
          ],
          'line-width': [
            'case',
            ['boolean', ['feature-state', 'hover'], false],
            2.6,
            0.9,
          ],
          'line-opacity': [
            'case',
            ['boolean', ['feature-state', 'hover'], false],
            1.0,
            0.78,
          ],
        },
      });

      map.addLayer({
        id: 'boundaries-selected',
        type: 'line',
        source: 'boundaries-src',
        filter: ['==', ['get', 'zone_id'], -1],
        paint: {
          'line-color': '#38bdf8',
          'line-width': 3.0,
        },
      });

      map.on('mousemove', 'boundaries-fill', (e) => {
        if (!e.features || e.features.length === 0) return;
        map.getCanvas().style.cursor = 'crosshair';
        const feat = e.features[0];
        const zid = Number(feat.properties?.zone_id ?? feat.id ?? -1);
        if (zid > 0) {
          if (hoveredIdRef.current !== null && hoveredIdRef.current !== zid) {
            map.setFeatureState(
              { source: 'boundaries-src', id: hoveredIdRef.current },
              { hover: false }
            );
          }
          hoveredIdRef.current = zid;
          map.setFeatureState({ source: 'boundaries-src', id: zid }, { hover: true });
          setHoverInfo({
            x: e.point.x,
            y: e.point.y,
            zoneId: zid,
            fallbackName: String(feat.properties?.name || ''),
            mnemonic: feat.properties?.mnemonic ? String(feat.properties.mnemonic) : undefined,
          });
        }
      });

      map.on('mouseleave', 'boundaries-fill', () => {
        map.getCanvas().style.cursor = '';
        if (hoveredIdRef.current !== null) {
          map.setFeatureState(
            { source: 'boundaries-src', id: hoveredIdRef.current },
            { hover: false }
          );
          hoveredIdRef.current = null;
        }
        setHoverInfo(null);
      });

      map.on('click', (e) => {
        onInspectRef.current(e.lngLat.lat, e.lngLat.lng);
      });

      map.on('dblclick', (e) => {
        if (scopeRef.current === 'national') {
          const feats = map.queryRenderedFeatures(e.point, { layers: ['boundaries-fill'] });
          if (feats.length > 0 && feats[0].properties?.mnemonic) {
            onDrillRef.current(String(feats[0].properties.mnemonic));
            return;
          }
        }
        map.easeTo({ center: e.lngLat, zoom: map.getZoom() + 1, duration: 280 });
      });

      setMapLoaded(true);
    });

    mapRef.current = map;
    return () => {
      markerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resize MapLibre smoothly when sidebar or drawer toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const id = window.setTimeout(() => map.resize(), 40);
    return () => window.clearTimeout(id);
  }, [sidebarCollapsed, drawerOpen]);

  // 2. Update Basemap dynamically
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const bm = BASEMAPS[basemap];
    if (map.getLayer('basemap-layer')) map.removeLayer('basemap-layer');
    if (map.getSource('basemap')) map.removeSource('basemap');

    map.addSource('basemap', {
      type: 'raster',
      tiles: bm.tiles,
      tileSize: bm.tileSize || 256,
      attribution: bm.attribution,
    });
    const beforeId = map.getLayer('mcda-raster-layer')
      ? 'mcda-raster-layer'
      : 'boundaries-fill';
    map.addLayer(
      {
        id: 'basemap-layer',
        type: 'raster',
        source: 'basemap',
      },
      beforeId
    );
  }, [basemap, mapLoaded]);

  // 3. Update or mount Raster ImageOverlay without flicker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    if (!rasterUrl || !imageCoordinates) {
      if (map.getLayer('mcda-raster-layer')) {
        map.setLayoutProperty('mcda-raster-layer', 'visibility', 'none');
      }
      return;
    }

    const existing = map.getSource('mcda-raster-src') as maplibregl.ImageSource | undefined;
    if (existing) {
      existing.updateImage({
        url: rasterUrl,
        coordinates: imageCoordinates,
      });
      if (map.getLayer('mcda-raster-layer')) {
        map.setLayoutProperty('mcda-raster-layer', 'visibility', 'visible');
      }
    } else {
      map.addSource('mcda-raster-src', {
        type: 'image',
        url: rasterUrl,
        coordinates: imageCoordinates,
      });
      map.addLayer(
        {
          id: 'mcda-raster-layer',
          type: 'raster',
          source: 'mcda-raster-src',
          paint: {
            'raster-opacity': opacity,
            'raster-fade-duration': 0,
            'raster-resampling': 'nearest',
          },
        },
        'boundaries-fill'
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rasterUrl, imageCoordinates, mapLoaded]);

  // 4. Instant 60 FPS GPU Opacity
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    if (map.getLayer('mcda-raster-layer')) {
      map.setPaintProperty('mcda-raster-layer', 'raster-opacity', opacity);
    }
  }, [opacity, mapLoaded]);

  // 5. Update Boundaries GeoJSON & Visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || !boundariesGeoJson) return;
    const src = map.getSource('boundaries-src') as maplibregl.GeoJSONSource | undefined;
    if (src) {
      hoveredIdRef.current = null;
      setHoverInfo(null);
      src.setData(boundariesGeoJson);
    }
  }, [boundariesGeoJson, mapLoaded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const vis = showBoundaries ? 'visible' : 'none';
    for (const lid of ['boundaries-fill', 'boundaries-line', 'boundaries-selected']) {
      if (map.getLayer(lid)) {
        map.setLayoutProperty(lid, 'visibility', vis);
      }
    }
  }, [showBoundaries, mapLoaded]);

  // 6. Highlight Selected Zone from Table
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    if (map.getLayer('boundaries-selected')) {
      map.setFilter('boundaries-selected', [
        '==',
        ['get', 'zone_id'],
        selectedZoneId ?? -1,
      ]);
    }
  }, [selectedZoneId, mapLoaded]);

  // 7. Fit bounds when Scope changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || !scopeBounds) return;
    if (lastFittedScopeRef.current !== scope) {
      lastFittedScopeRef.current = scope;
      const [w, s, e, n] = scopeBounds;
      map.fitBounds(
        [
          [w, s],
          [e, n],
        ],
        { padding: 34, duration: 680 }
      );
    }
  }, [scope, scopeBounds, mapLoaded]);

  // 8. FlyTo specific County or UAT clicked in table
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || !focusBbox) return;
    const [w, s, e, n] = focusBbox.bbox;
    map.fitBounds(
      [
        [w, s],
        [e, n],
      ],
      { padding: 55, duration: 650, maxZoom: 13 }
    );
  }, [focusBbox, mapLoaded]);

  // 9. Pinned Crosshair Marker for Inspected Pixel
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    markerRef.current?.remove();
    markerRef.current = null;

    if (inspectedPixel) {
      const el = document.createElement('div');
      el.style.width = '14px';
      el.style.height = '14px';
      el.style.border = '2px solid #4ADE80';
      el.style.backgroundColor = 'rgba(5, 46, 22, 0.75)';
      el.style.boxShadow = '0 0 0 1px #090D0B';
      markerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([inspectedPixel.lon, inspectedPixel.lat])
        .addTo(map);
    }
  }, [inspectedPixel, mapLoaded]);

  const hoveredZone = hoverInfo ? zoneById.get(hoverInfo.zoneId) : undefined;
  const isExclusionLayer = layer === 'exclusion';
  const isRaaLayer = layer === 'raa';

  return (
    <div className="sp-map-area">
      <div ref={containerRef} className="sp-map-canvas" />

      {/* Sidebar collapse button */}
      <button
        type="button"
        className="sp-btn sp-btn-sm sp-sidebar-toggle"
        onClick={onToggleSidebar}
        title={sidebarCollapsed ? 'Show controls' : 'Hide controls'}
      >
        {sidebarCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
      </button>

      {/* Non-blocking live recalculation indicator */}
      {isRecalculating && (
        <div className="sp-live-banner">
          <div className="sp-live-text">{txt.recalculating}</div>
          <div className="sp-live-track">
            <div className="sp-live-bar" />
          </div>
        </div>
      )}

      {/* Polygon Hover Tooltip */}
      {hoverInfo && showBoundaries && (
        <div
          className="sp-hover-tooltip"
          style={{
            left: Math.min(hoverInfo.x + 16, (containerRef.current?.clientWidth || 800) - 235),
            top: Math.max(12, hoverInfo.y - 12),
          }}
        >
          <div className="sp-tt-title">
            {scope === 'national' ? `${txt.ttCounty}: ` : `${txt.ttUat}: `}
            {hoveredZone?.name || hoverInfo.fallbackName}
            {hoveredZone?.mnemonic ? ` (${hoveredZone.mnemonic})` : ''}
          </div>
          {hoveredZone && (
            <>
              <div className="sp-tt-row">
                <span>{txt.ttMeanScore}:</span>
                <span>
                  {hoveredZone.mean_wlc_score !== null
                    ? hoveredZone.mean_wlc_score.toFixed(2)
                    : '—'}
                </span>
              </div>
              <div className="sp-tt-row">
                <span>{txt.ttRaaArea}:</span>
                <span>
                  {formatNumber(hoveredZone.raa_area_ha, 0)} ha (
                  {hoveredZone.raa_area_pct.toFixed(1)}%)
                </span>
              </div>
              <div className="sp-tt-row">
                <span>{txt.ttEconMw}:</span>
                <span>{formatNumber(hoveredZone.economic_potential_mw, 1)} MW</span>
              </div>
            </>
          )}
          {scope === 'national' && (
            <div className="sp-tt-hint">{txt.ttDoubleClickHint}</div>
          )}
        </div>
      )}

      {/* Floating Pixel Inspector Card */}
      {(inspectedPixel || inspectLoading) && (
        <div className="sp-inspector-card">
          <div className="sp-inspector-head">
            <span className="sp-inspector-title">{txt.inspectorTitle}</span>
            <button
              type="button"
              className="sp-btn sp-btn-sm"
              style={{ padding: '2px 5px' }}
              onClick={() => {
                onCloseInspector();
                onSelectZoneId(null);
              }}
            >
              <X size={13} />
            </button>
          </div>

          {inspectLoading && !inspectedPixel ? (
            <div style={{ fontSize: '12px', color: 'var(--sp-muted)' }}>{txt.recalculating}</div>
          ) : inspectedPixel && !inspectedPixel.inside ? (
            <div>
              <div style={{ fontSize: '12px', color: 'var(--sp-muted)', marginBottom: '6px' }}>
                {txt.inspectorOutside}
              </div>
              <div className="mono" style={{ fontSize: '11px', color: 'var(--sp-muted)' }}>
                WGS84: {inspectedPixel.lat.toFixed(5)}, {inspectedPixel.lon.toFixed(5)}
              </div>
            </div>
          ) : inspectedPixel ? (
            <div>
              {inspectedPixel.excluded ? (
                <span className="sp-status-pill sp-status-excl">{txt.inspectorStatusExcl}</span>
              ) : inspectedPixel.raa_eligible ? (
                <span className="sp-status-pill sp-status-raa">{txt.inspectorStatusRaa}</span>
              ) : (
                <span className="sp-status-pill sp-status-low">{txt.inspectorStatusLow}</span>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  marginBottom: '6px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                    {inspectedPixel.uat_name || '—'}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--sp-muted)' }}>
                    {inspectedPixel.uat_type
                      ? `${UAT_TYPE_LABELS[lang][inspectedPixel.uat_type] || inspectedPixel.uat_type} · `
                      : ''}
                    {inspectedPixel.county_name || ''}
                    {inspectedPixel.county_mnemonic ? ` (${inspectedPixel.county_mnemonic})` : ''}
                  </div>
                </div>
                {inspectedPixel.wlc_score !== null && inspectedPixel.wlc_score !== undefined && (
                  <div
                    className="mono"
                    style={{
                      fontSize: '19px',
                      fontWeight: 700,
                      color: 'var(--sp-accent)',
                    }}
                  >
                    {inspectedPixel.wlc_score.toFixed(2)}
                  </div>
                )}
              </div>

              <div
                className="mono"
                style={{
                  fontSize: '10.5px',
                  color: 'var(--sp-muted)',
                  padding: '4px 6px',
                  background: 'var(--sp-bg)',
                  border: '1px solid var(--sp-border)',
                  marginBottom: '8px',
                }}
              >
                WGS84: {inspectedPixel.lat.toFixed(5)}°N, {inspectedPixel.lon.toFixed(5)}°E
                <br />
                EPSG:3844: {formatNumber(inspectedPixel.x_3844, 0)} m,{' '}
                {formatNumber(inspectedPixel.y_3844, 0)} m
              </div>

              {scope === 'national' && inspectedPixel.county_mnemonic && (
                <button
                  type="button"
                  className="sp-btn sp-btn-primary sp-btn-sm"
                  style={{ width: '100%', marginBottom: '10px' }}
                  onClick={() => onDrillDownCounty(inspectedPixel.county_mnemonic!)}
                >
                  <span>
                    {txt.inspectorOpenCounty30m} {inspectedPixel.county_name} (30m)
                  </span>
                  <ArrowRight size={13} />
                </button>
              )}

              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: 'var(--sp-accent)',
                  marginBottom: '6px',
                  textTransform: 'uppercase',
                }}
              >
                {txt.inspectorCriteriaTitle}
              </div>

              {CRITERIA_ORDER.map((k) => {
                const det = inspectedPixel.criteria.find((c) => c.key === k);
                const sc = det?.score ?? null;
                return (
                  <div key={k} className="sp-crit-bar-row">
                    <div className="sp-crit-bar-top">
                      <span>{CRITERIA_LABELS[lang][k]}</span>
                      <span className="mono" style={{ color: 'var(--sp-text)' }}>
                        <strong>{sc !== null ? `${sc}/10` : '—'}</strong>
                        {det?.weighted_contribution !== null &&
                        det?.weighted_contribution !== undefined ? (
                          <span style={{ color: 'var(--sp-muted)', marginLeft: '5px' }}>
                            (+{det.weighted_contribution.toFixed(2)})
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <div className="sp-crit-track">
                      <div
                        className="sp-crit-fill"
                        style={{
                          width: `${sc !== null ? sc * 10 : 0}%`,
                          background:
                            sc === null
                              ? 'transparent'
                              : sc >= 7
                              ? 'var(--sp-primary)'
                              : sc >= 5
                              ? '#eab308'
                              : '#ef4444',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      )}

      {/* Map Legend Bottom-Left */}
      <div className="sp-map-legend">
        <strong style={{ color: 'var(--sp-accent)' }}>{txt.legendTitle}:</strong>
        {isExclusionLayer ? (
          <>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span
                style={{
                  width: 12,
                  height: 12,
                  background: '#22C55E',
                  display: 'inline-block',
                  border: '1px solid var(--sp-border)',
                }}
              />
              {txt.legendEligible}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span
                style={{
                  width: 12,
                  height: 12,
                  background: '#DC2626',
                  display: 'inline-block',
                  border: '1px solid var(--sp-border)',
                }}
              />
              {txt.legendExcluded}
            </span>
          </>
        ) : (
          <>
            <span>{isRaaLayer ? txt.legendRaaLow : txt.legendLow}</span>
            <span className="sp-legend-gradient" />
            <span>{txt.legendHigh}</span>
          </>
        )}
        <span className="sp-legend-note">
          {scope === 'national' ? txt.mapNoteNational : txt.mapNoteCounty}
        </span>
      </div>
    </div>
  );
};
