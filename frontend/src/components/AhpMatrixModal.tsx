import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, RotateCcw, X } from 'lucide-react';
import { evaluateAhpMatrix } from '../api';
import { CRITERIA_LABELS, CRITERIA_ORDER, CRITERIA_SHORT, UI_TEXT } from '../i18n';
import type { AhpEvaluateResponse, Lang, WeightsMap } from '../types';

interface AhpMatrixModalProps {
  open: boolean;
  lang: Lang;
  defaultMatrix: number[][];
  currentWeights: WeightsMap;
  onApplyWeights: (weights: WeightsMap) => void;
  onClose: () => void;
}

const SAATY_OPTIONS: { label: string; value: number }[] = [
  { label: '1/9', value: 1 / 9 },
  { label: '1/8', value: 1 / 8 },
  { label: '1/7', value: 1 / 7 },
  { label: '1/6', value: 1 / 6 },
  { label: '1/5', value: 1 / 5 },
  { label: '1/4', value: 1 / 4 },
  { label: '1/3', value: 1 / 3 },
  { label: '1/2', value: 1 / 2 },
  { label: '1', value: 1 },
  { label: '2', value: 2 },
  { label: '3', value: 3 },
  { label: '4', value: 4 },
  { label: '5', value: 5 },
  { label: '6', value: 6 },
  { label: '7', value: 7 },
  { label: '8', value: 8 },
  { label: '9', value: 9 },
];

function buildMatrixFromWeights(weights: WeightsMap): number[][] {
  const vals = CRITERIA_ORDER.map((k) => Math.max(0.001, weights[k] || 0.001));
  return vals.map((wi) => vals.map((wj) => Number((wi / wj).toFixed(4))));
}

function formatRatio(val: number): string {
  if (Math.abs(val - 1) < 0.01) return '1.00';
  if (val >= 1) return val.toFixed(2);
  const inv = 1 / val;
  if (Math.abs(inv - Math.round(inv)) < 0.06 && Math.round(inv) <= 9) {
    return `1/${Math.round(inv)}`;
  }
  return val.toFixed(2);
}

export const AhpMatrixModal: React.FC<AhpMatrixModalProps> = ({
  open,
  lang,
  defaultMatrix,
  currentWeights,
  onApplyWeights,
  onClose,
}) => {
  const txt = UI_TEXT[lang];
  const [matrix, setMatrix] = useState<number[][]>(() => buildMatrixFromWeights(currentWeights));
  const [evalRes, setEvalRes] = useState<AhpEvaluateResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setMatrix(buildMatrixFromWeights(currentWeights));
    }
  }, [open, currentWeights]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    evaluateAhpMatrix(matrix)
      .then((res) => {
        if (!cancelled) setEvalRes(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, matrix]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCellChange = (i: number, j: number, newVal: number) => {
    setMatrix((prev) => {
      const next = prev.map((row) => [...row]);
      next[i][j] = newVal;
      next[j][i] = Number((1 / newVal).toFixed(6));
      return next;
    });
  };

  const handleReset = () => {
    if (defaultMatrix && defaultMatrix.length === CRITERIA_ORDER.length) {
      setMatrix(defaultMatrix.map((row) => [...row]));
    }
  };

  return createPortal(
    <div className="sp-modal-backdrop" onClick={onClose}>
      <div className="sp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sp-modal-header">
          <div>
            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--sp-text)' }}>
              {txt.ahpTitle}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--sp-muted)', marginTop: '3px' }}>
              {txt.ahpSubtitle}
            </div>
          </div>
          <button type="button" className="sp-btn sp-btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="sp-modal-body">
          {/* Consistency Status Banner */}
          {evalRes && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '8px 12px',
                marginBottom: '12px',
                background: evalRes.is_consistent ? 'var(--sp-badge-bg)' : 'var(--sp-danger-bg)',
                border: `1px solid ${
                  evalRes.is_consistent ? 'var(--sp-primary)' : 'var(--sp-danger)'
                }`,
              }}
            >
              <div
                className="mono"
                style={{
                  fontWeight: 700,
                  color: evalRes.is_consistent ? 'var(--sp-accent)' : 'var(--sp-danger)',
                }}
              >
                CR = {evalRes.cr.toFixed(4)} ·{' '}
                {evalRes.is_consistent ? txt.ahpConsistent : txt.ahpInconsistent}
              </div>
              <div className="mono" style={{ fontSize: '11.5px', color: 'var(--sp-muted)' }}>
                λ_max = {evalRes.lambda_max.toFixed(4)} {loading ? '· ...' : ''}
              </div>
            </div>
          )}

          {/* 8x8 Pairwise Table */}
          <div className="sp-table-wrap" style={{ marginBottom: '14px' }}>
            <table className="sp-table sp-ahp-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>i \ j</th>
                  {CRITERIA_ORDER.map((k) => (
                    <th key={k} title={CRITERIA_LABELS[lang][k]}>
                      {CRITERIA_SHORT[lang][k]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CRITERIA_ORDER.map((rowKey, i) => (
                  <tr key={rowKey}>
                    <td
                      style={{
                        textAlign: 'left',
                        fontWeight: 600,
                        background: 'var(--sp-surface-alt)',
                        color: 'var(--sp-text)',
                      }}
                    >
                      {CRITERIA_SHORT[lang][rowKey]}
                    </td>
                    {CRITERIA_ORDER.map((colKey, j) => {
                      const cellVal = matrix[i]?.[j] ?? 1;
                      if (i === j) {
                        return (
                          <td key={colKey} className="sp-ahp-diag">
                            1
                          </td>
                        );
                      }
                      if (i > j) {
                        return (
                          <td key={colKey} className="sp-ahp-recip">
                            {formatRatio(cellVal)}
                          </td>
                        );
                      }
                      const hasExact = SAATY_OPTIONS.some(
                        (opt) => Math.abs(opt.value - cellVal) < 0.002
                      );
                      return (
                        <td key={colKey}>
                          <select
                            className="sp-ahp-select"
                            value={
                              hasExact
                                ? SAATY_OPTIONS.find(
                                    (opt) => Math.abs(opt.value - cellVal) < 0.002
                                  )!.value
                                : cellVal
                            }
                            onChange={(e) => handleCellChange(i, j, Number(e.target.value))}
                          >
                            {!hasExact && (
                              <option value={cellVal}>{cellVal.toFixed(2)}*</option>
                            )}
                            {SAATY_OPTIONS.map((opt) => (
                              <option key={opt.label} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Resulting Weights Preview */}
          {evalRes && (
            <div className="sp-chart-box" style={{ marginBottom: 0 }}>
              <div className="sp-chart-title">{txt.ahpResultingWeights}</div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: '8px 16px',
                }}
              >
                {CRITERIA_ORDER.map((k) => {
                  const pct = (evalRes.weights[k] || 0) * 100;
                  return (
                    <div key={k}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '11.5px',
                          marginBottom: '2px',
                        }}
                      >
                        <span>{CRITERIA_LABELS[lang][k]}</span>
                        <span className="mono" style={{ color: 'var(--sp-accent)' }}>
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="sp-hbar-track">
                        <div
                          className="sp-hbar-fill"
                          style={{ width: `${Math.min(100, pct * 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="sp-modal-footer">
          <button type="button" className="sp-btn" onClick={handleReset}>
            <RotateCcw size={13} />
            <span>{txt.ahpReset}</span>
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="sp-btn" onClick={onClose}>
              {txt.ahpClose}
            </button>
            <button
              type="button"
              className="sp-btn sp-btn-primary"
              disabled={!evalRes}
              onClick={() => {
                if (evalRes) {
                  onApplyWeights(evalRes.weights);
                  onClose();
                }
              }}
            >
              <Check size={14} />
              <span>{txt.ahpApply}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
