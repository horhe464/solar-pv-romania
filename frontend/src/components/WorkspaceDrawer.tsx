import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import 'katex/dist/katex.min.css';
import { ArrowRight, ChevronDown, ChevronUp, Download, Maximize2, Search, X } from 'lucide-react';
import { downloadArtifact, formatNumber } from '../api';
import { UAT_TYPE_LABELS, UI_TEXT } from '../i18n';
import { MethodologyPanel } from './MethodologyPanel';
import type {
  AnalyzeResponse,
  DrawerTab,
  ExportArtifact,
  Lang,
  LayerKey,
  WeightsMap,
  ZoneRow,
} from '../types';

interface WorkspaceDrawerProps {
  open: boolean;
  activeTab: DrawerTab;
  lang: Lang;
  scope: string;
  layer: LayerKey;
  weights: WeightsMap;
  defaultWeights: WeightsMap;
  analysis: AnalyzeResponse | null;
  selectedZoneId: number | null;
  onFocusZone: (zone: ZoneRow) => void;
  onDrillDownCounty: (mnemonic: string) => void;
}

type ZoneSortKey =
  | 'name'
  | 'code_or_type'
  | 'region'
  | 'total_area_ha'
  | 'excluded_area_pct'
  | 'raa_area_ha'
  | 'raa_area_pct'
  | 'mean_wlc_score'
  | 'technical_potential_mw'
  | 'economic_potential_mw';

export const WorkspaceDrawer: React.FC<WorkspaceDrawerProps> = ({
  open,
  activeTab,
  lang,
  scope,
  layer,
  weights,
  defaultWeights,
  analysis,
  selectedZoneId,
  onFocusZone,
  onDrillDownCounty,
}) => {
  const txt = UI_TEXT[lang];
  const [searchQuery, setSearchQuery] = useState('');
  const [showBaselineCompare, setShowBaselineCompare] = useState(false);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [sortKey, setSortKey] = useState<ZoneSortKey>('economic_potential_mw');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [busyExport, setBusyExport] = useState<ExportArtifact | null>(null);

  useEffect(() => {
    if (!statsModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStatsModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [statsModalOpen]);

  const handleSort = (key: ZoneSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'code_or_type' || key === 'region' ? 'asc' : 'desc');
    }
  };

  const sortIndicator = (key: ZoneSortKey) => {
    if (sortKey !== key) return '';
    return sortDir === 'desc' ? ' ▼' : ' ▲';
  };

  const filteredAndSortedZones = useMemo(() => {
    if (!analysis) return [];
    const q = searchQuery.trim().toLowerCase();
    const base = q
      ? analysis.zones.filter(
          (z) =>
            z.name.toLowerCase().includes(q) ||
            (z.mnemonic && z.mnemonic.toLowerCase().includes(q)) ||
            (z.region && z.region.toLowerCase().includes(q))
        )
      : analysis.zones;

    const sorted = [...base].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') {
        cmp = a.name.localeCompare(b.name, lang);
      } else if (sortKey === 'code_or_type') {
        const va = scope === 'national' ? a.mnemonic || '' : a.uat_type || '';
        const vb = scope === 'national' ? b.mnemonic || '' : b.uat_type || '';
        cmp = va.localeCompare(vb, lang);
      } else if (sortKey === 'region') {
        cmp = (a.region || '').localeCompare(b.region || '', lang);
      } else if (sortKey === 'mean_wlc_score') {
        cmp = (a.mean_wlc_score ?? -1) - (b.mean_wlc_score ?? -1);
      } else {
        cmp = (a[sortKey] ?? 0) - (b[sortKey] ?? 0);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [analysis, searchQuery, sortKey, sortDir, scope, lang]);

  const nonTotalClasses = useMemo(
    () => (analysis ? analysis.classes.filter((c) => !c.is_total) : []),
    [analysis]
  );

  const maxClassArea = useMemo(
    () => Math.max(1, ...nonTotalClasses.map((c) => c.area_ha)),
    [nonTotalClasses]
  );

  const top15Zones = useMemo(
    () => (analysis ? analysis.zones.slice(0, 15) : []),
    [analysis]
  );
  const maxTopEcon = useMemo(
    () => Math.max(1, ...top15Zones.map((z) => z.economic_potential_mw)),
    [top15Zones]
  );

  const handleDownload = async (artifact: ExportArtifact) => {
    try {
      setBusyExport(artifact);
      await downloadArtifact(artifact, scope, weights, layer, lang);
    } catch (err) {
      console.error(err);
    } finally {
      setBusyExport(null);
    }
  };

  const handleSelectZoneAndCloseModal = (z: ZoneRow) => {
    setStatsModalOpen(false);
    onFocusZone(z);
  };

  const handleDrillAndCloseModal = (mnemonic: string) => {
    setStatsModalOpen(false);
    onDrillDownCounty(mnemonic);
  };

  const renderTop15Chart = (closeOnClick: boolean, noMarginBottom = false) => (
    <div className="sp-chart-box" style={noMarginBottom ? { marginBottom: 0 } : undefined}>
      <div className="sp-chart-title">{txt.statsTop15}</div>
      {top15Zones.map((z) => (
        <div
          key={z.zone_id}
          className="sp-hbar-row"
          onClick={() => (closeOnClick ? handleSelectZoneAndCloseModal(z) : onFocusZone(z))}
        >
          <span className="sp-hbar-label" title={z.name}>
            {z.mnemonic ? `${z.mnemonic} · ` : ''}
            {z.name}
          </span>
          <div className="sp-hbar-track">
            <div
              className="sp-hbar-fill"
              style={{
                width: `${(z.economic_potential_mw / maxTopEcon) * 100}%`,
              }}
            />
          </div>
          <span className="sp-hbar-val">{formatNumber(z.economic_potential_mw, 0)} MW</span>
        </div>
      ))}
    </div>
  );

  const renderBaseline30mTable = (maxH: string, closeOnClick: boolean, noMarginBottom = false) => {
    if (!analysis) return null;
    return (
      <div
        className="sp-table-wrap"
        style={{
          maxHeight: maxH,
          overflowY: 'auto',
          marginBottom: noMarginBottom ? 0 : undefined,
        }}
      >
        <table className="sp-table">
          <thead>
            <tr>
              <th>{txt.colCode}</th>
              <th>{txt.colName}</th>
              <th className="num">{txt.colMean100m}</th>
              <th className="num">{txt.colMean30m}</th>
              <th className="num">{txt.colEcon100m}</th>
              <th className="num">{txt.colEcon30m}</th>
            </tr>
          </thead>
          <tbody>
            {analysis.zones.map((z) => (
              <tr
                key={z.zone_id}
                className="clickable-row"
                onClick={() =>
                  closeOnClick ? handleSelectZoneAndCloseModal(z) : onFocusZone(z)
                }
              >
                <td className="mono">{z.mnemonic}</td>
                <td style={{ fontWeight: 600 }}>{z.name}</td>
                <td className="num">
                  {z.mean_wlc_score !== null ? z.mean_wlc_score.toFixed(2) : '—'}
                </td>
                <td className="num">
                  {z.mean_wlc_score_30m !== null && z.mean_wlc_score_30m !== undefined
                    ? z.mean_wlc_score_30m.toFixed(2)
                    : '—'}
                </td>
                <td className="num">{formatNumber(z.economic_potential_mw, 1)}</td>
                <td className="num" style={{ color: 'var(--sp-accent)' }}>
                  {z.economic_potential_mw_30m !== null && z.economic_potential_mw_30m !== undefined
                    ? formatNumber(z.economic_potential_mw_30m, 1)
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderClassesTable = (noMarginBottom = false) => {
    if (!analysis) return null;
    return (
      <div className="sp-table-wrap" style={noMarginBottom ? { marginBottom: 0 } : undefined}>
        <table className="sp-table">
          <thead>
            <tr>
              <th>{txt.colClass}</th>
              <th>{txt.colRaa}</th>
              <th className="num">{txt.colAreaHa}</th>
              <th className="num">{txt.colSharePct}</th>
              <th className="num">{txt.colTechMw}</th>
              <th className="num">{txt.colEconMw}</th>
            </tr>
          </thead>
          <tbody>
            {analysis.classes.map((row) => (
              <tr key={row.suitability_class} className={row.is_total ? 'total-row' : ''}>
                <td className="mono">{row.suitability_class}</td>
                <td>{row.raa_eligible ? txt.yes : txt.no}</td>
                <td className="num">{formatNumber(row.area_ha, 1)}</td>
                <td className="num">{row.area_pct.toFixed(2)}%</td>
                <td className="num">{formatNumber(row.technical_potential_mw, 1)}</td>
                <td className="num">{formatNumber(row.economic_potential_mw, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderClassesChart = (noMarginBottom = false) => {
    if (nonTotalClasses.length === 0) return null;
    return (
      <div className="sp-chart-box" style={noMarginBottom ? { marginBottom: 0 } : undefined}>
        <div className="sp-chart-title">{txt.statsChartClasses}</div>
        {nonTotalClasses.map((c) => (
          <div
            key={c.suitability_class}
            className="sp-hbar-row"
            style={{ gridTemplateColumns: '64px 1fr 95px', cursor: 'default' }}
          >
            <span className="sp-hbar-label mono">
              {txt.classBarPrefix} {c.suitability_class}
            </span>
            <div className="sp-hbar-track">
              <div
                className="sp-hbar-fill"
                style={{
                  width: `${(c.area_ha / maxClassArea) * 100}%`,
                  background: c.raa_eligible ? 'var(--sp-primary)' : '#eab308',
                }}
              />
            </div>
            <span className="sp-hbar-val">{formatNumber(c.area_ha, 0)} ha</span>
          </div>
        ))}
      </div>
    );
  };

  const renderSearchBox = () => (
    <div style={{ position: 'relative', marginBottom: '10px' }}>
      <Search
        size={14}
        style={{
          position: 'absolute',
          left: '9px',
          top: '50%',
          transform: 'translateY(-50%)',
          color: 'var(--sp-muted)',
        }}
      />
      <input
        type="text"
        className="sp-input"
        style={{ paddingLeft: '29px' }}
        placeholder={txt.searchPlaceholder}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />
    </div>
  );

  return (
    <section className={`sp-drawer ${open ? '' : 'closed'}`}>
      <div className="sp-drawer-body">
        {/* TAB 1: STATISTICS (Order: 1. Top 15 & 30m Compare -> 2. Ranking Table -> 3. Classes Table & Chart) */}
        {activeTab === 'stats' && analysis && (
          <div>
            <div className="sp-stats-toolbar">
              <h3 className="sp-panel-title" style={{ margin: 0, borderBottom: 'none', paddingBottom: 0 }}>
                {txt.statsPanelTitle}
              </h3>
              <button
                type="button"
                className="sp-btn sp-btn-primary sp-btn-sm"
                onClick={() => setStatsModalOpen(true)}
              >
                <Maximize2 size={13} />
                <span>{txt.statsOpenModal}</span>
              </button>
            </div>

            {/* 1. Top 15 & National 100m vs 30m AHP Baseline Comparison */}
            {top15Zones.length > 0 && renderTop15Chart(false)}

            {scope === 'national' && (
              <div style={{ marginBottom: '16px' }}>
                <button
                  type="button"
                  className="sp-btn"
                  style={{ width: '100%', justifyContent: 'space-between' }}
                  onClick={() => setShowBaselineCompare((v) => !v)}
                >
                  <span>{txt.compareAhp30m}</span>
                  {showBaselineCompare ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {showBaselineCompare && (
                  <div style={{ marginTop: '8px' }}>
                    {renderBaseline30mTable('260px', false, true)}
                  </div>
                )}
              </div>
            )}

            {/* 2. County / UAT Ranking Table */}
            <h3 className="sp-panel-title">
              {scope === 'national' ? txt.statsZonesNat : txt.statsZonesCty}
            </h3>

            {renderSearchBox()}

            {filteredAndSortedZones.length === 0 ? (
              <div
                style={{
                  padding: '12px',
                  marginBottom: '16px',
                  background: 'var(--sp-bg)',
                  border: '1px solid var(--sp-border)',
                  color: 'var(--sp-muted)',
                }}
              >
                {txt.noResults}
              </div>
            ) : (
              <div className="sp-table-wrap" style={{ maxHeight: '320px', overflowY: 'auto' }}>
                <table className="sp-table">
                  <thead>
                    <tr>
                      <th className="sp-th-sort" onClick={() => handleSort('name')}>
                        {txt.colName}
                        {sortIndicator('name')}
                      </th>
                      <th className="sp-th-sort" onClick={() => handleSort('code_or_type')}>
                        {scope === 'national' ? txt.colCode : txt.colType}
                        {sortIndicator('code_or_type')}
                      </th>
                      <th className="num sp-th-sort" onClick={() => handleSort('mean_wlc_score')}>
                        {txt.colMean}
                        {sortIndicator('mean_wlc_score')}
                      </th>
                      <th className="num sp-th-sort" onClick={() => handleSort('raa_area_ha')}>
                        {txt.colRaaHa}
                        {sortIndicator('raa_area_ha')}
                      </th>
                      <th className="num sp-th-sort" onClick={() => handleSort('raa_area_pct')}>
                        {txt.colRaaPct}
                        {sortIndicator('raa_area_pct')}
                      </th>
                      <th
                        className="num sp-th-sort"
                        onClick={() => handleSort('economic_potential_mw')}
                      >
                        {txt.colEconMw}
                        {sortIndicator('economic_potential_mw')}
                      </th>
                      {scope === 'national' && <th>{txt.colAction}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAndSortedZones.map((z) => {
                      const isSel = selectedZoneId === z.zone_id;
                      return (
                        <tr
                          key={z.zone_id}
                          className={`clickable-row ${isSel ? 'selected-row' : ''}`}
                          onClick={() => onFocusZone(z)}
                        >
                          <td style={{ fontWeight: 600 }}>{z.name}</td>
                          {scope === 'national' ? (
                            <td className="mono">{z.mnemonic}</td>
                          ) : (
                            <td>
                              {z.uat_type
                                ? UAT_TYPE_LABELS[lang][z.uat_type] || z.uat_type
                                : '—'}
                            </td>
                          )}
                          <td className="num">
                            {z.mean_wlc_score !== null ? z.mean_wlc_score.toFixed(2) : '—'}
                          </td>
                          <td className="num">{formatNumber(z.raa_area_ha, 0)}</td>
                          <td className="num">{z.raa_area_pct.toFixed(1)}%</td>
                          <td className="num" style={{ color: 'var(--sp-accent)' }}>
                            {formatNumber(z.economic_potential_mw, 1)}
                          </td>
                          {scope === 'national' && (
                            <td>
                              {z.mnemonic && (
                                <button
                                  type="button"
                                  className="sp-btn sp-btn-sm"
                                  style={{ padding: '2px 6px', fontSize: '10.5px' }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDrillDownCounty(z.mnemonic!);
                                  }}
                                >
                                  <span>30m</span>
                                  <ArrowRight size={11} />
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* 3. Suitability Classes Table & Chart */}
            <h3 className="sp-panel-title">{txt.statsClassesTitle}</h3>
            {renderClassesTable()}
            {renderClassesChart()}

            {/* Expanded Full-Screen Statistics Modal */}
            {statsModalOpen &&
              createPortal(
                <div className="sp-modal-backdrop" onClick={() => setStatsModalOpen(false)}>
                  <div
                    className="sp-modal sp-stats-modal"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="sp-modal-header">
                      <div>
                        <div style={{ fontSize: '15.5px', fontWeight: 700, color: 'var(--sp-text)' }}>
                          {txt.statsPanelTitle}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--sp-muted)', marginTop: '3px' }}>
                          {scope === 'national' ? txt.statsModalSubtitleNat : txt.statsModalSubtitleCty}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="sp-btn sp-btn-sm"
                        onClick={() => setStatsModalOpen(false)}
                      >
                        <X size={14} />
                        <span>{txt.statsCloseModal}</span>
                      </button>
                    </div>

                    <div className="sp-modal-body">
                      {/* 1. FIRST: Top 15 + 30m Baseline Comparison */}
                      {scope === 'national' ? (
                        <div className="sp-stats-grid-2">
                          <div>{renderTop15Chart(true, true)}</div>
                          <div>
                            <div
                              style={{
                                fontSize: '12px',
                                fontWeight: 700,
                                color: 'var(--sp-accent)',
                                marginBottom: '6px',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                              }}
                            >
                              {txt.compareAhp30m}
                            </div>
                            {renderBaseline30mTable('335px', true, true)}
                          </div>
                        </div>
                      ) : (
                        <div className="sp-stats-section-block">
                          {renderTop15Chart(true, true)}
                        </div>
                      )}

                      {/* 2. SECOND: Full-Width Extended Counties / UATs Ranking Table */}
                      <div className="sp-stats-section-block">
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            marginBottom: '8px',
                          }}
                        >
                          <h3
                            className="sp-panel-title"
                            style={{ margin: 0, borderBottom: 'none', paddingBottom: 0 }}
                          >
                            {scope === 'national' ? txt.statsZonesNat : txt.statsZonesCty}
                          </h3>
                          <div style={{ width: 'min(340px, 100%)' }}>
                            <div style={{ position: 'relative' }}>
                              <Search
                                size={14}
                                style={{
                                  position: 'absolute',
                                  left: '9px',
                                  top: '50%',
                                  transform: 'translateY(-50%)',
                                  color: 'var(--sp-muted)',
                                }}
                              />
                              <input
                                type="text"
                                className="sp-input"
                                style={{ paddingLeft: '29px' }}
                                placeholder={txt.searchPlaceholder}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>

                        {filteredAndSortedZones.length === 0 ? (
                          <div
                            style={{
                              padding: '12px',
                              background: 'var(--sp-bg)',
                              border: '1px solid var(--sp-border)',
                              color: 'var(--sp-muted)',
                            }}
                          >
                            {txt.noResults}
                          </div>
                        ) : (
                          <div
                            className="sp-table-wrap"
                            style={{ maxHeight: '380px', overflowY: 'auto', marginBottom: 0 }}
                          >
                            <table className="sp-table">
                              <thead>
                                <tr>
                                  <th className="sp-th-sort" onClick={() => handleSort('name')}>
                                    {txt.colName}
                                    {sortIndicator('name')}
                                  </th>
                                  <th
                                    className="sp-th-sort"
                                    onClick={() => handleSort('code_or_type')}
                                  >
                                    {scope === 'national' ? txt.colCode : txt.colType}
                                    {sortIndicator('code_or_type')}
                                  </th>
                                  {scope === 'national' && (
                                    <th className="sp-th-sort" onClick={() => handleSort('region')}>
                                      {txt.colRegion}
                                      {sortIndicator('region')}
                                    </th>
                                  )}
                                  <th
                                    className="num sp-th-sort"
                                    onClick={() => handleSort('total_area_ha')}
                                  >
                                    {txt.colTotalAreaHa}
                                    {sortIndicator('total_area_ha')}
                                  </th>
                                  <th
                                    className="num sp-th-sort"
                                    onClick={() => handleSort('excluded_area_pct')}
                                  >
                                    {txt.colExclPct}
                                    {sortIndicator('excluded_area_pct')}
                                  </th>
                                  <th
                                    className="num sp-th-sort"
                                    onClick={() => handleSort('raa_area_ha')}
                                  >
                                    {txt.colRaaHa}
                                    {sortIndicator('raa_area_ha')}
                                  </th>
                                  <th
                                    className="num sp-th-sort"
                                    onClick={() => handleSort('raa_area_pct')}
                                  >
                                    {txt.colRaaPct}
                                    {sortIndicator('raa_area_pct')}
                                  </th>
                                  <th
                                    className="num sp-th-sort"
                                    onClick={() => handleSort('mean_wlc_score')}
                                  >
                                    {txt.colMean}
                                    {sortIndicator('mean_wlc_score')}
                                  </th>
                                  <th
                                    className="num sp-th-sort"
                                    onClick={() => handleSort('technical_potential_mw')}
                                  >
                                    {txt.colTechMw}
                                    {sortIndicator('technical_potential_mw')}
                                  </th>
                                  <th
                                    className="num sp-th-sort"
                                    onClick={() => handleSort('economic_potential_mw')}
                                  >
                                    {txt.colEconMw}
                                    {sortIndicator('economic_potential_mw')}
                                  </th>
                                  {scope === 'national' && <th>{txt.colAction}</th>}
                                </tr>
                              </thead>
                              <tbody>
                                {filteredAndSortedZones.map((z) => {
                                  const isSel = selectedZoneId === z.zone_id;
                                  return (
                                    <tr
                                      key={z.zone_id}
                                      className={`clickable-row ${isSel ? 'selected-row' : ''}`}
                                      onClick={() => handleSelectZoneAndCloseModal(z)}
                                    >
                                      <td style={{ fontWeight: 600 }}>{z.name}</td>
                                      {scope === 'national' ? (
                                        <td className="mono">{z.mnemonic}</td>
                                      ) : (
                                        <td>
                                          {z.uat_type
                                            ? UAT_TYPE_LABELS[lang][z.uat_type] || z.uat_type
                                            : '—'}
                                        </td>
                                      )}
                                      {scope === 'national' && (
                                        <td style={{ color: 'var(--sp-muted)' }}>
                                          {z.region || '—'}
                                        </td>
                                      )}
                                      <td className="num">{formatNumber(z.total_area_ha, 0)}</td>
                                      <td className="num">{z.excluded_area_pct.toFixed(1)}%</td>
                                      <td className="num">{formatNumber(z.raa_area_ha, 0)}</td>
                                      <td className="num">{z.raa_area_pct.toFixed(1)}%</td>
                                      <td className="num">
                                        {z.mean_wlc_score !== null
                                          ? z.mean_wlc_score.toFixed(2)
                                          : '—'}
                                      </td>
                                      <td className="num">
                                        {formatNumber(z.technical_potential_mw, 1)}
                                      </td>
                                      <td
                                        className="num"
                                        style={{ color: 'var(--sp-accent)', fontWeight: 700 }}
                                      >
                                        {formatNumber(z.economic_potential_mw, 1)}
                                      </td>
                                      {scope === 'national' && (
                                        <td>
                                          {z.mnemonic && (
                                            <button
                                              type="button"
                                              className="sp-btn sp-btn-sm"
                                              style={{ padding: '2px 7px', fontSize: '11px' }}
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleDrillAndCloseModal(z.mnemonic!);
                                              }}
                                            >
                                              <span>30m</span>
                                              <ArrowRight size={11} />
                                            </button>
                                          )}
                                        </td>
                                      )}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* 3. THIRD: Suitability Classes Table & Class Area Chart side-by-side */}
                      <h3 className="sp-panel-title">{txt.statsClassesTitle}</h3>
                      <div className="sp-stats-grid-2" style={{ marginBottom: 0 }}>
                        <div>{renderClassesTable(true)}</div>
                        <div>{renderClassesChart(true)}</div>
                      </div>
                    </div>
                  </div>
                </div>,
                document.body
              )}
          </div>
        )}

        {/* TAB 2: METHODOLOGY */}
        {activeTab === 'method' && (
          <MethodologyPanel
            lang={lang}
            activeWeights={analysis?.normalized_weights || weights}
            defaultWeights={defaultWeights}
          />
        )}

        {/* TAB 3: EXPORT / DOWNLOAD */}
        {activeTab === 'export' && (
          <div>
            <h3 className="sp-panel-title">{txt.exportTitle}</h3>
            <p style={{ margin: '0 0 14px 0', fontSize: '12.5px', color: 'var(--sp-muted)' }}>
              {txt.exportSubtitle}
            </p>

            <div className="sp-export-group">
              <div className="sp-export-group-title">{txt.exportRasterSec}</div>
              <div className="sp-export-grid">
                {(
                  [
                    ['wlc_tif', txt.dlWlcTif, true],
                    ['layer_tif', txt.dlLayerTif, false],
                    ['exclusion_tif', txt.dlExclTif, false],
                  ] as [ExportArtifact, string, boolean][]
                ).map(([art, label, primary]) => (
                  <button
                    key={art}
                    type="button"
                    className={`sp-btn ${primary ? 'sp-btn-primary' : ''}`}
                    style={{ justifyContent: 'space-between', padding: '9px 12px' }}
                    disabled={busyExport !== null}
                    onClick={() => handleDownload(art)}
                  >
                    <span>{busyExport === art ? txt.downloading : label}</span>
                    <Download size={14} />
                  </button>
                ))}
              </div>
            </div>

            <div className="sp-export-group">
              <div className="sp-export-group-title">{txt.exportTableSec}</div>
              <div className="sp-export-grid">
                {(
                  [
                    ['classes_csv', txt.dlClassesCsv],
                    ['zones_csv', txt.dlZonesCsv],
                    ['weights_json', txt.dlWeightsJson],
                  ] as [ExportArtifact, string][]
                ).map(([art, label]) => (
                  <button
                    key={art}
                    type="button"
                    className="sp-btn"
                    style={{ justifyContent: 'space-between', padding: '9px 12px' }}
                    disabled={busyExport !== null}
                    onClick={() => handleDownload(art)}
                  >
                    <span>{busyExport === art ? txt.downloading : label}</span>
                    <Download size={14} />
                  </button>
                ))}
              </div>
            </div>

            <div className="sp-export-group">
              <div className="sp-export-group-title">{txt.exportVectorSec}</div>
              <div className="sp-export-grid">
                {(
                  [
                    ['boundaries_geojson', txt.dlGeojson],
                    ['boundaries_gpkg', txt.dlGpkg],
                  ] as [ExportArtifact, string][]
                ).map(([art, label]) => (
                  <button
                    key={art}
                    type="button"
                    className="sp-btn"
                    style={{ justifyContent: 'space-between', padding: '9px 12px' }}
                    disabled={busyExport !== null}
                    onClick={() => handleDownload(art)}
                  >
                    <span>{busyExport === art ? txt.downloading : label}</span>
                    <Download size={14} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
