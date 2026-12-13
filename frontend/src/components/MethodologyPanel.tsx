import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import katex from 'katex';
import {
  ChevronDown,
  ChevronUp,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  Maximize2,
  X,
} from 'lucide-react';
import { CRITERIA_LABELS, CRITERIA_ORDER, UI_TEXT } from '../i18n';
import { METHODOLOGY_CONTENT } from '../methodologyData';
import type { Lang, WeightsMap } from '../types';

interface MethodologyPanelProps {
  lang: Lang;
  activeWeights: WeightsMap;
  defaultWeights: WeightsMap;
}

const ALL_SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export const MethodologyPanel: React.FC<MethodologyPanelProps> = ({
  lang,
  activeWeights,
  defaultWeights,
}) => {
  const txt = UI_TEXT[lang];
  const m = METHODOLOGY_CONTENT[lang];

  const [openSections, setOpenSections] = useState<Record<number, boolean>>({
    1: true,
    2: false,
    3: false,
    4: false,
    5: false,
    6: false,
    7: false,
    8: false,
  });
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  const wlcHtml = useMemo(
    () => katex.renderToString(m.wlcFormulaLatex, { displayMode: true, throwOnError: false }),
    [m.wlcFormulaLatex]
  );
  const ahpHtml = useMemo(
    () => katex.renderToString(m.ahpFormulaLatex, { displayMode: true, throwOnError: false }),
    [m.ahpFormulaLatex]
  );
  const raaHtml = useMemo(
    () => katex.renderToString(m.raaFormulaLatex, { displayMode: true, throwOnError: false }),
    [m.raaFormulaLatex]
  );

  const allExpanded = ALL_SECTIONS.every((id) => openSections[id]);

  const toggleSection = (id: number) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAll = () => {
    const nextState = !allExpanded;
    const next: Record<number, boolean> = {};
    for (const id of ALL_SECTIONS) next[id] = nextState;
    setOpenSections(next);
  };

  const fmtPct = (v: number) => {
    const s = v.toFixed(2);
    return lang === 'ro' ? s.replace('.', ',') : s;
  };

  const renderWeightsComparisonTable = () => (
    <div className="sp-table-wrap">
      <table className="sp-table">
        <thead>
          <tr>
            <th>{txt.colCriterion}</th>
            <th className="num">{txt.colAhpStd}</th>
            <th className="num">{txt.colActiveW}</th>
            <th className="num">{txt.colDelta}</th>
          </tr>
        </thead>
        <tbody>
          {CRITERIA_ORDER.map((k) => {
            const stdPct = (defaultWeights[k] || 0) * 100;
            const actPct = (activeWeights[k] || 0) * 100;
            const delta = actPct - stdPct;
            return (
              <tr key={k}>
                <td style={{ fontWeight: 600 }}>{CRITERIA_LABELS[lang][k]}</td>
                <td className="num">{fmtPct(stdPct)}%</td>
                <td className="num" style={{ color: 'var(--sp-accent)', fontWeight: 700 }}>
                  {fmtPct(actPct)}%
                </td>
                <td
                  className="num"
                  style={{
                    color:
                      Math.abs(delta) < 0.05
                        ? 'var(--sp-muted)'
                        : delta > 0
                        ? 'var(--sp-accent)'
                        : '#f97316',
                  }}
                >
                  {delta > 0 ? `+${fmtPct(delta)}` : fmtPct(delta)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderSections = (forceAllOpen: boolean) => {
    const isOpen = (id: number) => forceAllOpen || !!openSections[id];

    const SectionCard = ({
      id,
      title,
      children,
    }: {
      id: number;
      title: string;
      children: React.ReactNode;
    }) => {
      const expanded = isOpen(id);
      return (
        <div className="sp-method-sec">
          {forceAllOpen ? (
            <div className="sp-method-sec-head static">
              <span>{title}</span>
            </div>
          ) : (
            <button
              type="button"
              className="sp-method-sec-head"
              onClick={() => toggleSection(id)}
              aria-expanded={expanded}
            >
              <span>{title}</span>
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
          {expanded && <div className="sp-method-sec-body">{children}</div>}
        </div>
      );
    };

    return (
      <div className="sp-method-stack">
        {/* 1. Legislative & RENewLand Context */}
        <SectionCard id={1} title={m.s1Title}>
          {m.s1Paragraphs.map((p) => (
            <p key={p} className="sp-method-p">
              {p}
            </p>
          ))}
          <div className="sp-method-kv-grid">
            {m.s1Highlights.map((h) => (
              <div key={h.label} className="sp-method-kv">
                <span className="sp-method-kv-label">{h.label}</span>
                <span className="sp-method-kv-val mono">{h.value}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* 2. Spatial Architecture */}
        <SectionCard id={2} title={m.s2Title}>
          <p className="sp-method-p">{m.s2Intro}</p>
          <div className="sp-method-list">
            {m.s2Items.map((it) => (
              <div key={it.title} className="sp-method-callout">
                <div className="sp-method-callout-title">{it.title}</div>
                <div className="sp-method-callout-desc">{it.desc}</div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* 3. Datasets & Official Sources */}
        <SectionCard id={3} title={m.sDataTitle}>
          <p className="sp-method-p">{m.sDataIntro}</p>
          <div className="sp-table-wrap">
            <table className="sp-table sp-method-table">
              <thead>
                <tr>
                  <th>{m.sDataColDataset}</th>
                  <th>{m.sDataColProvider}</th>
                  <th>{m.sDataColFormat}</th>
                  <th>{m.sDataColUsage}</th>
                </tr>
              </thead>
              <tbody>
                {m.sDataRows.map((row) => (
                  <tr key={row.dataset}>
                    <td style={{ fontWeight: 700 }}>{row.dataset}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{row.provider}</div>
                      <div style={{ fontSize: '11px', color: 'var(--sp-muted)', margin: '2px 0' }}>
                        {row.detail}
                      </div>
                      <a
                        href={row.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="sp-method-link mono"
                      >
                        <span>{row.urlLabel}</span>
                        <ExternalLink size={11} />
                      </a>
                    </td>
                    <td className="mono" style={{ whiteSpace: 'nowrap', color: 'var(--sp-accent)' }}>
                      {row.format}
                    </td>
                    <td>{row.usage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sp-method-note">{m.sDataOsmNote}</div>
        </SectionCard>

        {/* 4. Mathematical Model (WLC + AHP) */}
        <SectionCard id={4} title={m.s3Title}>
          <div className="sp-method-sublabel">{m.s3WlcCaption}</div>
          <div
            className="sp-method-formula"
            dangerouslySetInnerHTML={{ __html: wlcHtml }}
          />
          <ul className="sp-method-ul">
            {m.s3WlcNotes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>

          <div className="sp-method-sublabel" style={{ marginTop: '10px' }}>
            {m.s3AhpCaption}
          </div>
          <div
            className="sp-method-formula"
            dangerouslySetInnerHTML={{ __html: ahpHtml }}
          />
          <ul className="sp-method-ul">
            {m.s3AhpNotes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>

          <div className="sp-method-list" style={{ marginTop: '8px' }}>
            {m.s3Pillars.map((pil) => (
              <div key={pil.name} className="sp-method-callout">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '8px',
                  }}
                >
                  <span className="sp-method-callout-title">{pil.name}</span>
                  <span className="mono" style={{ color: 'var(--sp-accent)', fontWeight: 700, fontSize: '12px' }}>
                    {pil.share}
                  </span>
                </div>
                <div className="sp-method-callout-desc">{pil.desc}</div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* 5. 8 Criteria Scoring Thresholds */}
        <SectionCard id={5} title={m.s4Title}>
          <p className="sp-method-p">{m.s4Intro}</p>
          <div className="sp-table-wrap">
            <table className="sp-table sp-method-table sp-method-scoring-table">
              <thead>
                <tr>
                  <th>{m.s4ColCriterion}</th>
                  <th className="num">{m.s4ColAhp}</th>
                  <th>{m.s4ColExclusion}</th>
                  <th>{m.s4ColThresholds}</th>
                </tr>
              </thead>
              <tbody>
                {m.s4Rows.map((row) => (
                  <tr key={row.key}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{CRITERIA_LABELS[lang][row.key]}</div>
                      <div className="sp-method-pillar-sub">{row.pillar}</div>
                    </td>
                    <td className="num mono" style={{ color: 'var(--sp-accent)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {row.ahpPct}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {row.exclusion === '—' ? (
                        <span className="mono" style={{ color: 'var(--sp-muted)' }}>—</span>
                      ) : (
                        <span className="sp-method-excl-badge mono">{row.exclusion}</span>
                      )}
                    </td>
                    <td>
                      {row.unitNote && (
                        <div className="sp-method-unit-note mono">{row.unitNote}</div>
                      )}
                      <div className="sp-method-chips">
                        {row.scoringSteps.map((step) => (
                          <span
                            key={`${row.key}-${step.range}`}
                            className={`sp-method-chip ${
                              step.tone === 'max'
                                ? 'is-max'
                                : step.tone === 'step'
                                ? 'is-step'
                                : ''
                            }`}
                          >
                            <span className="sp-method-chip-range">{step.range}</span>
                            <span className="sp-method-chip-score mono">{step.score}</span>
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sp-method-note">{m.s4EconNote}</div>
        </SectionCard>

        {/* 6. Hard Exclusion Mask & Buffers */}
        <SectionCard id={6} title={m.s5Title}>
          <p className="sp-method-p">{m.s5Intro}</p>
          <div className="sp-table-wrap">
            <table className="sp-table sp-method-table">
              <thead>
                <tr>
                  <th>{m.s5ColFeature}</th>
                  <th>{m.s5ColBuffer}</th>
                  <th>{m.s5ColSource}</th>
                </tr>
              </thead>
              <tbody>
                {m.s5Rows.map((row) => (
                  <tr key={row.feature}>
                    <td style={{ fontWeight: 600 }}>{row.feature}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span className="sp-method-excl-badge mono">{row.buffer}</span>
                    </td>
                    <td className="mono" style={{ color: 'var(--sp-muted)', whiteSpace: 'nowrap', fontSize: '11px' }}>
                      {row.source}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        {/* 7. RAA Delineation & Capacity Estimation */}
        <SectionCard id={7} title={m.s6Title}>
          <p className="sp-method-p">{m.s6Intro}</p>
          <div
            className="sp-method-formula"
            dangerouslySetInnerHTML={{ __html: raaHtml }}
          />
          <div className="sp-method-list" style={{ marginBottom: '10px' }}>
            {m.s6Params.map((p) => (
              <div key={p.label} className="sp-method-callout">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span className="sp-method-callout-title">{p.label}</span>
                  <span className="mono" style={{ color: 'var(--sp-accent)', fontWeight: 700, fontSize: '11.5px' }}>
                    {p.value}
                  </span>
                </div>
                <div className="sp-method-callout-desc">{p.desc}</div>
              </div>
            ))}
          </div>
          <div className="sp-method-note">
            <strong>{m.s6Factor10WhyTitle}</strong> {m.s6Factor10WhyDesc}
          </div>
        </SectionCard>

        {/* 8. Methodological Limitations & Active Weights Comparison */}
        <SectionCard id={8} title={m.s7Title}>
          <div className="sp-method-sublabel">{m.s7CaveatsTitle}</div>
          <ul className="sp-method-ul" style={{ marginBottom: '12px' }}>
            {m.s7Caveats.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>

          <div className="sp-method-sublabel">{m.s7WeightsTitle}</div>
          {renderWeightsComparisonTable()}
        </SectionCard>

        {/* Author & Source Code Credit */}
        <div className="sp-method-author-card">
          <div className="sp-method-author-meta">
            <span className="sp-method-author-label">
              {lang === 'ro' ? 'Autor & Cod sursă' : 'Author & Source Code'}
            </span>
            <span className="sp-method-author-name">Blidar George Luca</span>
          </div>
          <a
            href="https://github.com/horhe464/solar-pv-romania"
            target="_blank"
            rel="noopener noreferrer"
            className="sp-method-link mono"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 0.3C5.37 0.3 0 5.67 0 12.3c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.05-.02-2.06-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.49 1 .11-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.63-5.48 5.92.43.37.81 1.1.81 2.22 0 1.61-.01 2.9-.01 3.29 0 .32.22.7.83.58C20.57 22.1 24 17.6 24 12.3 24 5.67 18.63 0.3 12 0.3z" />
            </svg>
            <span>horhe464/solar-pv-romania</span>
            <ExternalLink size={11} />
          </a>
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="sp-method-toolbar">
        <div>
          <h3 className="sp-panel-title" style={{ margin: 0 }}>
            {m.panelTitle}
          </h3>
          <p style={{ margin: '3px 0 0 0', fontSize: '11.5px', color: 'var(--sp-muted)' }}>
            {m.panelSubtitle}
          </p>
        </div>

        <div className="sp-method-actions">
          <button type="button" className="sp-btn sp-btn-sm" onClick={toggleAll}>
            {allExpanded ? <ChevronsDownUp size={13} /> : <ChevronsUpDown size={13} />}
            <span>{allExpanded ? m.collapseAll : m.expandAll}</span>
          </button>
          <button
            type="button"
            className="sp-btn sp-btn-primary sp-btn-sm"
            onClick={() => setModalOpen(true)}
          >
            <Maximize2 size={13} />
            <span>{m.openModalBtn}</span>
          </button>
        </div>
      </div>

      {renderSections(false)}

      {modalOpen &&
        createPortal(
          <div className="sp-modal-backdrop" onClick={() => setModalOpen(false)}>
            <div
              className="sp-modal sp-method-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sp-modal-header">
                <div>
                  <div style={{ fontSize: '15.5px', fontWeight: 700, color: 'var(--sp-text)' }}>
                    {m.panelTitle}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--sp-muted)', marginTop: '3px' }}>
                    {m.panelSubtitle}
                  </div>
                </div>
                <button
                  type="button"
                  className="sp-btn sp-btn-sm"
                  onClick={() => setModalOpen(false)}
                >
                  <X size={14} />
                  <span>{m.closeModalBtn}</span>
                </button>
              </div>
              <div className="sp-modal-body">{renderSections(true)}</div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
