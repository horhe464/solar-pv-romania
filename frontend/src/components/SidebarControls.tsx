import React from 'react';
import { Grid3X3, RotateCcw } from 'lucide-react';
import { BASEMAPS, CRITERIA_LABELS, CRITERIA_ORDER, UI_TEXT } from '../i18n';
import type { BasemapKey, CountyMeta, CriterionKey, Lang, LayerKey, WeightsMap } from '../types';

interface SidebarControlsProps {
  collapsed: boolean;
  lang: Lang;
  scope: string;
  selectedCounty: string;
  counties: CountyMeta[];
  layer: LayerKey;
  basemap: BasemapKey;
  showBoundaries: boolean;
  opacity: number;
  draftWeights: WeightsMap;
  onSelectNational: () => void;
  onSelectCounty: (mnemonic: string) => void;
  onChangeLayer: (layer: LayerKey) => void;
  onChangeBasemap: (bm: BasemapKey) => void;
  onToggleBoundaries: (show: boolean) => void;
  onChangeOpacity: (op: number) => void;
  onChangeWeight: (key: CriterionKey, val: number) => void;
  onResetWeights: () => void;
  onOpenAhpModal: () => void;
}

export const SidebarControls: React.FC<SidebarControlsProps> = ({
  collapsed,
  lang,
  scope,
  selectedCounty,
  counties,
  layer,
  basemap,
  showBoundaries,
  opacity,
  draftWeights,
  onSelectNational,
  onSelectCounty,
  onChangeLayer,
  onChangeBasemap,
  onToggleBoundaries,
  onChangeOpacity,
  onChangeWeight,
  onResetWeights,
  onOpenAhpModal,
}) => {
  const txt = UI_TEXT[lang];
  const isNational = scope === 'national';

  const rawSum = CRITERIA_ORDER.reduce((acc, k) => acc + (draftWeights[k] || 0), 0);

  return (
    <aside className={`sp-sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* 1. Spatial Scale */}
      <div className="sp-sec">
        <div className="sp-sec-header">
          <span className="sp-sec-title">{txt.secScope}</span>
        </div>

        <div className="sp-segmented">
          <button
            type="button"
            className={`sp-seg-btn ${isNational ? 'active' : ''}`}
            onClick={onSelectNational}
          >
            {txt.scopeNational}
          </button>
          <button
            type="button"
            className={`sp-seg-btn ${!isNational ? 'active' : ''}`}
            onClick={() => onSelectCounty(selectedCounty || counties[0]?.mnemonic || 'BH')}
          >
            {txt.scopeCounty}
          </button>
        </div>

        {!isNational && (
          <div className="sp-field">
            <label className="sp-label" htmlFor="county-select">
              <span>{txt.selectCounty}</span>
              <span className="mono" style={{ color: 'var(--sp-accent)', fontSize: '11px' }}>
                30m
              </span>
            </label>
            <select
              id="county-select"
              className="sp-select"
              value={scope}
              onChange={(e) => onSelectCounty(e.target.value)}
            >
              {counties.map((c) => (
                <option key={c.mnemonic} value={c.mnemonic}>
                  {c.mnemonic} — {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 2. Map & Raster Controls */}
      <div className="sp-sec">
        <div className="sp-sec-header">
          <span className="sp-sec-title">{txt.secMapControls}</span>
        </div>

        <div className="sp-field" style={{ marginTop: 0 }}>
          <label className="sp-label" htmlFor="layer-select">
            <span>{txt.rasterLayer}</span>
          </label>
          <select
            id="layer-select"
            className="sp-select"
            value={layer}
            onChange={(e) => onChangeLayer(e.target.value as LayerKey)}
          >
            <option value="wlc">{txt.layerWlc}</option>
            <option value="raa">{txt.layerRaa}</option>
            <option value="exclusion">{txt.layerExclusion}</option>
            {CRITERIA_ORDER.map((k) => (
              <option key={k} value={k}>
                {CRITERIA_LABELS[lang][k]}
              </option>
            ))}
          </select>
        </div>

        <div className="sp-field">
          <label className="sp-label" htmlFor="basemap-select">
            <span>{txt.basemap}</span>
          </label>
          <select
            id="basemap-select"
            className="sp-select"
            value={basemap}
            onChange={(e) => onChangeBasemap(e.target.value as BasemapKey)}
          >
            {(Object.keys(BASEMAPS) as BasemapKey[]).map((bmKey) => (
              <option key={bmKey} value={bmKey}>
                {BASEMAPS[bmKey].label[lang]}
              </option>
            ))}
          </select>
        </div>

        <div className="sp-field">
          <div className="sp-label">
            <span>{txt.rasterOpacity}</span>
            <span className="mono" style={{ color: 'var(--sp-accent)' }}>
              {Math.round(opacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            className="sp-range"
            min={0.15}
            max={1.0}
            step={0.03}
            value={opacity}
            onChange={(e) => onChangeOpacity(Number(e.target.value))}
          />
        </div>

        <label className="sp-checkbox-row">
          <input
            type="checkbox"
            checked={showBoundaries}
            onChange={(e) => onToggleBoundaries(e.target.checked)}
          />
          <span>{txt.adminBoundaries}</span>
        </label>
      </div>

      {/* 3. MCDA Weights */}
      <div className="sp-sec" style={{ borderBottom: 'none', flex: 1 }}>
        <div className="sp-sec-header">
          <span className="sp-sec-title">{txt.secWeights}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px', marginBottom: '10px' }}>
          <button type="button" className="sp-btn sp-btn-sm" onClick={onOpenAhpModal}>
            <Grid3X3 size={13} />
            <span>{txt.openAhpMatrix}</span>
          </button>
          <button
            type="button"
            className="sp-btn sp-btn-sm"
            onClick={onResetWeights}
            title={txt.resetAhp}
          >
            <RotateCcw size={13} />
            <span>{txt.resetAhp}</span>
          </button>
        </div>

        {CRITERIA_ORDER.map((key) => {
          const val = draftWeights[key] ?? 0;
          const normPct = rawSum > 0 ? (val / rawSum) * 100 : 0;
          return (
            <div key={key} className="sp-weight-item">
              <div className="sp-weight-meta">
                <span>{CRITERIA_LABELS[lang][key]}</span>
                <span className="sp-weight-vals">
                  {val.toFixed(3)}
                  <span className="sp-weight-pct">({normPct.toFixed(1)}%)</span>
                </span>
              </div>
              <input
                type="range"
                className="sp-range"
                min={0}
                max={0.5}
                step={0.005}
                value={val}
                onChange={(e) => onChangeWeight(key, Number(e.target.value))}
              />
            </div>
          );
        })}

        <div className="sp-weight-sum-box">
          {txt.weightSumLabel}: {rawSum.toFixed(3)} · {txt.normalizedLabel}
        </div>
        <div style={{ fontSize: '11px', color: 'var(--sp-muted)' }}>{txt.liveModeHint}</div>
      </div>
    </aside>
  );
};
