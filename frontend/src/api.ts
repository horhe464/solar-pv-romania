import { CRITERIA_ORDER } from './i18n';
import type {
  AhpEvaluateResponse,
  AnalyzeResponse,
  ExportArtifact,
  Lang,
  LayerKey,
  MetaResponse,
  PixelInspectResponse,
  WeightsMap,
} from './types';

export async function fetchMeta(): Promise<MetaResponse> {
  const res = await fetch('/api/meta');
  if (!res.ok) throw new Error(`Failed to load metadata (${res.status})`);
  return res.json();
}

export async function fetchBoundaries(scope: string): Promise<GeoJSON.FeatureCollection> {
  const res = await fetch(`/api/boundaries/${encodeURIComponent(scope)}`);
  if (!res.ok) throw new Error(`Failed to load boundaries (${res.status})`);
  return res.json();
}

export async function fetchAnalysis(
  scope: string,
  weights: WeightsMap,
  signal?: AbortSignal
): Promise<AnalyzeResponse> {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope, weights }),
    signal,
  });
  if (!res.ok) throw new Error(`Analysis failed (${res.status})`);
  return res.json();
}

export function buildRasterPngUrl(scope: string, layer: LayerKey, weights: WeightsMap): string {
  const base = `/api/raster/${encodeURIComponent(scope)}/${encodeURIComponent(layer)}.png`;
  if (layer !== 'wlc' && layer !== 'raa') return base;
  const params = new URLSearchParams();
  for (const k of CRITERIA_ORDER) {
    params.set(k, weights[k].toFixed(4));
  }
  return `${base}?${params.toString()}`;
}

export async function inspectPixel(
  scope: string,
  lat: number,
  lon: number,
  weights: WeightsMap,
  signal?: AbortSignal
): Promise<PixelInspectResponse> {
  const params = new URLSearchParams({
    scope,
    lat: lat.toFixed(6),
    lon: lon.toFixed(6),
  });
  for (const k of CRITERIA_ORDER) {
    params.set(k, weights[k].toFixed(4));
  }
  const res = await fetch(`/api/inspect?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(`Inspect failed (${res.status})`);
  return res.json();
}

export async function evaluateAhpMatrix(matrix: number[][]): Promise<AhpEvaluateResponse> {
  const res = await fetch('/api/ahp/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ matrix }),
  });
  if (!res.ok) throw new Error(`AHP evaluation failed (${res.status})`);
  return res.json();
}

export async function downloadArtifact(
  artifact: ExportArtifact,
  scope: string,
  weights: WeightsMap,
  layer: LayerKey,
  lang: Lang
): Promise<void> {
  const res = await fetch(`/api/export/${artifact}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope, weights, layer, lang }),
  });
  if (!res.ok) throw new Error(`Export failed (${res.status})`);

  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : `solar_export_${scope}_${artifact}`;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function formatPower(mw: number): string {
  if (mw >= 1000) {
    return `${(mw / 1000).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} GW`;
  }
  return `${mw.toLocaleString('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} MW`;
}

export function formatNumber(val: number, decimals = 0): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
