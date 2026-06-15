/**
 * WFM Forecast Engine
 * Supports: MA, WMA, Exponential Smoothing, Holt Trend, Holt-Winters Seasonal, Linear Regression
 * CSV: pivot (dates-as-columns) and flat (Date/Interval/Channel/Volume) formats
 */

export const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DOW_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

// ── Types ─────────────────────────────────────────────────────────────────────

export type ForecastModelId = 'ma3' | 'ma6' | 'wma' | 'es' | 'holt' | 'hw' | 'linear' | 'auto';

export interface MonthlyPoint {
  label: string;
  year: number;
  month: number;  // 0-11
  volume: number;
}

export interface DailyPoint {
  dateStr: string;
  date: Date;
  dow: number;     // 0=Sun..6=Sat
  volume: number;
}

export interface IntervalPoint {
  label: string;
  share: number;
}

export interface ModelResult {
  id: ForecastModelId;
  label: string;
  forecasted: number[];
  mape: number | null;
  mad: number | null;
  rmse: number | null;
  confidence: number;
}

export interface OutlierInfo {
  index: number;
  label: string;
  value: number;
  zscore: number;
}

export interface SpecialDateEffect {
  type: 'payday' | 'twin' | 'promo';
  label: string;
  avgRatio: number;
}

export interface ParsedData {
  channel: string;
  monthlyPoints: MonthlyPoint[];
  dailyPoints: DailyPoint[];
  intervalPattern: IntervalPoint[];
  dowPattern: number[];          // [Sun, Mon, Tue, Wed, Thu, Fri, Sat] fractions (sum=7-values weights)
  monthlyOutliers: OutlierInfo[];
  specialEffects: SpecialDateEffect[];
  intervalMinutes: number;
}

interface RawRecord {
  date: Date;
  intervalLabel: string;
  volume: number;
}

// ── CSV Parser ─────────────────────────────────────────────────────────────────

function detectDelimiter(text: string): string {
  const first = text.split('\n')[0] || '';
  return first.split(';').length > first.split(',').length ? ';' : ',';
}

function parseDateStr(s: string): Date | null {
  const iso = s.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]);
  const dmy = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) return new Date(+dmy[3], +dmy[2] - 1, +dmy[1]);
  return null;
}

function parsePivotCSV(lines: string[], delimiter: string): { records: RawRecord[]; intervalMin: number } {
  const records: RawRecord[] = [];
  const dateCols = lines[0].split(delimiter).slice(1).map(s => s.trim());
  const dates = dateCols.map(parseDateStr).filter((d): d is Date => d !== null);
  if (dates.length === 0) return { records, intervalMin: 60 };

  // Detect start row: skip "Days" and "Total Volume" rows
  let startRow = 1;
  for (let i = 1; i < Math.min(5, lines.length); i++) {
    if (lines[i].split(delimiter)[0].match(/^\d{1,2}:\d{2}/)) { startRow = i; break; }
    startRow = i + 1;
  }

  const intervalMins: number[] = [];
  let prevMinutes = -1;

  for (let i = startRow; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map(s => s.trim());
    const m = cols[0].match(/^(\d{1,2}):(\d{2})/);
    if (!m) continue;

    const startH = +m[1], startMin = +m[2];
    const label = `${String(startH).padStart(2, '0')}:${String(startMin).padStart(2, '0')}`;
    const totalMin = startH * 60 + startMin;

    if (prevMinutes >= 0) {
      const diff = totalMin - prevMinutes;
      if (diff > 0 && diff <= 60) intervalMins.push(diff);
    }
    prevMinutes = totalMin;

    for (let j = 1; j < cols.length && j - 1 < dates.length; j++) {
      const vol = parseFloat(cols[j].replace(/[^\d.-]/g, ''));
      if (isNaN(vol) || vol < 0) continue;
      const date = new Date(dates[j - 1]);
      date.setHours(startH, startMin, 0, 0);
      records.push({ date, intervalLabel: label, volume: vol });
    }
  }

  const intervalMin = intervalMins.length
    ? Math.round(intervalMins.reduce((a, b) => a + b, 0) / intervalMins.length)
    : 60;

  return { records, intervalMin };
}

function parseFlatCSV(lines: string[], delimiter: string): { records: RawRecord[]; channel: string; intervalMin: number } {
  const records: RawRecord[] = [];
  const header = lines[0].split(delimiter).map(s => s.trim().toLowerCase());
  const dateIdx  = header.findIndex(h => h === 'date' || h === 'tanggal');
  const intIdx   = header.findIndex(h => h.includes('interval') || h === 'time' || h === 'jam');
  const chanIdx  = header.findIndex(h => h === 'channel' || h === 'kanal');
  const volIdx   = header.findIndex(h => h === 'volume' || h === 'vol' || h === 'count');
  if (dateIdx < 0 || volIdx < 0) return { records, channel: 'Unknown', intervalMin: 60 };

  const channelSet = new Set<string>();
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map(s => s.trim());
    const date = parseDateStr(cols[dateIdx] || '');
    if (!date) continue;
    const vol = parseFloat((cols[volIdx] || '').replace(/[^\d.-]/g, ''));
    if (isNaN(vol)) continue;
    const intervalLabel = intIdx >= 0 ? (cols[intIdx] || '00:00').substring(0, 5) : '00:00';
    if (chanIdx >= 0 && cols[chanIdx]) channelSet.add(cols[chanIdx]);
    records.push({ date, intervalLabel, volume: vol });
  }
  const channel = channelSet.size === 1 ? [...channelSet][0] : channelSet.size > 1 ? 'All' : 'Volume';
  return { records, channel, intervalMin: 60 };
}

export function parseCSV(text: string, channelName = 'Volume'): ParsedData | null {
  const delimiter = detectDelimiter(text);
  const lines = text.split('\n').map(l => l.replace(/\r/g, '')).filter(l => l.trim().length > 0);
  if (lines.length < 3) return null;

  let records: RawRecord[];
  let channel: string;
  let intervalMin = 60;

  const firstCell = lines[0].split(delimiter)[0].trim().toLowerCase();
  if (firstCell === 'dates') {
    const parsed = parsePivotCSV(lines, delimiter);
    records = parsed.records;
    channel = channelName;
    intervalMin = parsed.intervalMin;
  } else {
    const parsed = parseFlatCSV(lines, delimiter);
    records = parsed.records;
    channel = parsed.channel;
    intervalMin = parsed.intervalMin;
  }

  if (records.length === 0) return null;

  // ── Daily aggregation ────────────────────────────────────────
  const dailyMap = new Map<string, { date: Date; volume: number }>();
  for (const r of records) {
    const ds = `${r.date.getFullYear()}-${String(r.date.getMonth() + 1).padStart(2, '0')}-${String(r.date.getDate()).padStart(2, '0')}`;
    const ex = dailyMap.get(ds);
    if (ex) ex.volume += r.volume;
    else dailyMap.set(ds, { date: new Date(r.date.getFullYear(), r.date.getMonth(), r.date.getDate()), volume: r.volume });
  }

  const dailyPoints: DailyPoint[] = [...dailyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateStr, { date, volume }]) => ({ dateStr, date, dow: date.getDay(), volume }));

  // ── Monthly aggregation ───────────────────────────────────────
  const monthMap = new Map<string, { year: number; month: number; volume: number }>();
  for (const dp of dailyPoints) {
    const key = `${dp.date.getFullYear()}-${dp.date.getMonth()}`;
    const ex = monthMap.get(key);
    if (ex) ex.volume += dp.volume;
    else monthMap.set(key, { year: dp.date.getFullYear(), month: dp.date.getMonth(), volume: dp.volume });
  }

  const monthlyPoints: MonthlyPoint[] = [...monthMap.values()]
    .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)
    .map(({ year, month, volume }) => ({ label: `${MONTH_NAMES[month]} ${year}`, year, month, volume }));

  // ── DoW pattern ────────────────────────────────────────────────
  const dowTotals = new Array(7).fill(0);
  const dowCounts = new Array(7).fill(0);
  for (const dp of dailyPoints) { dowTotals[dp.dow] += dp.volume; dowCounts[dp.dow]++; }
  const dowAvgs = dowTotals.map((t, i) => dowCounts[i] > 0 ? t / dowCounts[i] : 0);
  const dowSum = dowAvgs.reduce((a, b) => a + b, 0);
  const dowPattern = dowAvgs.map(v => dowSum > 0 ? v / (dowSum / 7) : 1.0);

  // ── Intraday pattern ───────────────────────────────────────────
  const dayTotals = new Map<string, number>();
  for (const r of records) {
    const ds = `${r.date.getFullYear()}-${String(r.date.getMonth() + 1).padStart(2, '0')}-${String(r.date.getDate()).padStart(2, '0')}`;
    dayTotals.set(ds, (dayTotals.get(ds) || 0) + r.volume);
  }
  const intervalMap = new Map<string, number[]>();
  for (const r of records) {
    const ds = `${r.date.getFullYear()}-${String(r.date.getMonth() + 1).padStart(2, '0')}-${String(r.date.getDate()).padStart(2, '0')}`;
    const dt = dayTotals.get(ds) || 1;
    if (!intervalMap.has(r.intervalLabel)) intervalMap.set(r.intervalLabel, []);
    intervalMap.get(r.intervalLabel)!.push(r.volume / dt);
  }
  const rawIntervals: IntervalPoint[] = [...intervalMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, shares]) => ({ label, share: shares.reduce((a, b) => a + b, 0) / shares.length }));
  const shareSum = rawIntervals.reduce((a, b) => a + b.share, 0);
  const intervalPattern = rawIntervals.map(ip => ({ ...ip, share: shareSum > 0 ? ip.share / shareSum : 1 / rawIntervals.length }));

  const monthlyOutliers = detectMonthlyOutliers(monthlyPoints);
  const specialEffects = detectSpecialDateEffects(dailyPoints);

  return { channel, monthlyPoints, dailyPoints, intervalPattern, dowPattern, monthlyOutliers, specialEffects, intervalMinutes: intervalMin };
}

// ── Outlier Detection ──────────────────────────────────────────────────────────

export function detectMonthlyOutliers(points: MonthlyPoint[], threshold = 3): OutlierInfo[] {
  if (points.length < 3) return [];
  const values = points.map(p => p.volume);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const std = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
  if (std === 0) return [];
  return values
    .map((v, i) => ({ index: i, label: points[i].label, value: v, zscore: Math.abs((v - mean) / std) }))
    .filter(o => o.zscore > threshold);
}

export function adjustOutliers(
  values: number[],
  outlierIndices: Set<number>,
  method: 'ignore' | 'adjust' | 'replace',
): number[] {
  if (method === 'ignore' || outlierIndices.size === 0) return [...values];
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const std = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
  return values.map((v, i) => {
    if (!outlierIndices.has(i)) return v;
    if (method === 'replace') return Math.round(mean);
    // 'adjust': cap to mean ± 2.5σ
    return Math.round(Math.max(0, mean + Math.sign(v - mean) * 2.5 * std));
  });
}

// ── Metrics ────────────────────────────────────────────────────────────────────

function calcMAPE(actual: number[], predicted: number[]): number {
  const pairs = actual.map((a, i) => ({ a, p: predicted[i] })).filter(({ a }) => a > 0);
  if (pairs.length === 0) return Infinity;
  return pairs.reduce((sum, { a, p }) => sum + Math.abs((a - p) / a), 0) / pairs.length * 100;
}

function calcMAD(actual: number[], predicted: number[]): number {
  if (!actual.length) return Infinity;
  return actual.reduce((sum, a, i) => sum + Math.abs(a - (predicted[i] ?? 0)), 0) / actual.length;
}

function calcRMSE(actual: number[], predicted: number[]): number {
  if (!actual.length) return Infinity;
  return Math.sqrt(actual.reduce((sum, a, i) => sum + (a - (predicted[i] ?? 0)) ** 2, 0) / actual.length);
}

function mapeToConf(mape: number | null, n: number): number {
  if (mape === null || mape === Infinity) return 0;
  const base = Math.max(0, 100 - mape * 2.5);
  const dataBonus = Math.min(10, Math.max(0, (n - 3)));
  return Math.min(100, Math.max(5, Math.round(base + dataBonus / 2)));
}

// ── Holdout evaluation helper ──────────────────────────────────────────────────

function evalHoldout(
  values: number[],
  fn: (train: number[], h: number) => number[],
): { mape: number; mad: number; rmse: number } {
  const HOLD = Math.min(3, Math.floor(values.length / 3));
  if (values.length <= HOLD + 2) return { mape: Infinity, mad: Infinity, rmse: Infinity };
  try {
    const train = values.slice(0, -HOLD);
    const test = values.slice(-HOLD);
    const pred = fn(train, HOLD);
    return { mape: calcMAPE(test, pred), mad: calcMAD(test, pred), rmse: calcRMSE(test, pred) };
  } catch {
    return { mape: Infinity, mad: Infinity, rmse: Infinity };
  }
}

// ── Model: Moving Average ──────────────────────────────────────────────────────

function _ma(values: number[], h: number, w: number): number[] {
  const res: number[] = [];
  for (let i = 0; i < h; i++) {
    const all = [...values, ...res];
    const slice = all.slice(-Math.min(w, all.length));
    res.push(Math.round(slice.reduce((a, b) => a + b, 0) / slice.length));
  }
  return res;
}

export function movingAverage3(values: number[], horizon: number): ModelResult {
  const forecasted = _ma(values, horizon, 3);
  const { mape, mad, rmse } = evalHoldout(values, (t, h) => _ma(t, h, 3));
  return { id: 'ma3', label: 'Moving Avg 3M', forecasted, mape: isFinite(mape) ? mape : null, mad: isFinite(mad) ? mad : null, rmse: isFinite(rmse) ? rmse : null, confidence: mapeToConf(mape, values.length) };
}

export function movingAverage6(values: number[], horizon: number): ModelResult {
  const w = Math.min(6, values.length);
  const forecasted = _ma(values, horizon, w);
  const { mape, mad, rmse } = evalHoldout(values, (t, h) => _ma(t, h, Math.min(6, t.length)));
  return { id: 'ma6', label: 'Moving Avg 6M', forecasted, mape: isFinite(mape) ? mape : null, mad: isFinite(mad) ? mad : null, rmse: isFinite(rmse) ? rmse : null, confidence: mapeToConf(mape, values.length) };
}

// ── Model: Weighted Moving Average ─────────────────────────────────────────────

function _wma(values: number[], h: number, w = 6): number[] {
  const ww = Math.min(w, values.length);
  const weights = Array.from({ length: ww }, (_, i) => i + 1);
  const wSum = weights.reduce((a, b) => a + b, 0);
  const res: number[] = [];
  for (let i = 0; i < h; i++) {
    const all = [...values, ...res];
    const slice = all.slice(-ww);
    res.push(Math.round(slice.reduce((s, v, j) => s + v * weights[j], 0) / wSum));
  }
  return res;
}

export function weightedMovingAverage(values: number[], horizon: number): ModelResult {
  const forecasted = _wma(values, horizon);
  const { mape, mad, rmse } = evalHoldout(values, (t, h) => _wma(t, h));
  return { id: 'wma', label: 'Weighted MA', forecasted, mape: isFinite(mape) ? mape : null, mad: isFinite(mad) ? mad : null, rmse: isFinite(rmse) ? rmse : null, confidence: mapeToConf(mape, values.length) };
}

// ── Model: Exponential Smoothing ───────────────────────────────────────────────

function _es(values: number[], h: number, alpha = 0.3): number[] {
  if (!values.length) return Array(h).fill(0);
  let L = values[0];
  for (let i = 1; i < values.length; i++) L = alpha * values[i] + (1 - alpha) * L;
  return Array(h).fill(Math.round(L));
}

export function exponentialSmoothing(values: number[], horizon: number): ModelResult {
  let bestA = 0.3, bestMAPE = Infinity;
  for (const a of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7]) {
    const { mape } = evalHoldout(values, (t, h) => _es(t, h, a));
    if (mape < bestMAPE) { bestMAPE = mape; bestA = a; }
  }
  const forecasted = _es(values, horizon, bestA);
  const { mape, mad, rmse } = evalHoldout(values, (t, h) => _es(t, h, bestA));
  return { id: 'es', label: 'Exp Smoothing', forecasted, mape: isFinite(mape) ? mape : null, mad: isFinite(mad) ? mad : null, rmse: isFinite(rmse) ? rmse : null, confidence: mapeToConf(mape, values.length) };
}

// ── Model: Holt Trend (Double ES) ──────────────────────────────────────────────

function _holt(values: number[], h: number, alpha = 0.4, beta = 0.1): number[] {
  if (values.length < 2) return Array(h).fill(values[0] ?? 0);
  let L = values[0], T = values[1] - values[0];
  for (let i = 1; i < values.length; i++) {
    const Lp = L;
    L = alpha * values[i] + (1 - alpha) * (L + T);
    T = beta * (L - Lp) + (1 - beta) * T;
  }
  return Array.from({ length: h }, (_, i) => Math.round(Math.max(0, L + (i + 1) * T)));
}

export function holtTrend(values: number[], horizon: number): ModelResult {
  let bestA = 0.4, bestB = 0.1, bestMAPE = Infinity;
  for (const a of [0.2, 0.4, 0.6]) {
    for (const b of [0.05, 0.1, 0.2]) {
      const { mape } = evalHoldout(values, (t, h) => _holt(t, h, a, b));
      if (mape < bestMAPE) { bestMAPE = mape; bestA = a; bestB = b; }
    }
  }
  const forecasted = _holt(values, horizon, bestA, bestB);
  const { mape, mad, rmse } = evalHoldout(values, (t, h) => _holt(t, h, bestA, bestB));
  return { id: 'holt', label: 'Holt Trend', forecasted, mape: isFinite(mape) ? mape : null, mad: isFinite(mad) ? mad : null, rmse: isFinite(rmse) ? rmse : null, confidence: mapeToConf(mape, values.length) };
}

// ── Model: Holt-Winters Seasonal (Multiplicative) ─────────────────────────────

function _hw(values: number[], h: number, alpha: number, beta: number, gamma: number, m = 12): number[] {
  if (values.length < m) throw new Error('Insufficient data');
  const L0 = values.slice(0, m).reduce((a, b) => a + b, 0) / m;
  let T0 = values.length >= 2 * m
    ? (values.slice(m, 2 * m).reduce((a, b) => a + b, 0) - values.slice(0, m).reduce((a, b) => a + b, 0)) / (m * m)
    : (values[Math.min(m, values.length) - 1] - values[0]) / (m - 1);
  const S: number[] = values.slice(0, m).map(v => L0 > 0 ? v / L0 : 1.0);

  let L = L0, T = T0;
  for (let t = m; t < values.length; t++) {
    const Lp = L;
    const s_prev = S[t - m];
    L = alpha * (values[t] / Math.max(0.001, s_prev)) + (1 - alpha) * (L + T);
    T = beta * (L - Lp) + (1 - beta) * T;
    S.push(gamma * (values[t] / Math.max(0.001, L)) + (1 - gamma) * s_prev);
  }
  const n = values.length;
  return Array.from({ length: h }, (_, i) => {
    const hh = i + 1;
    const sIdx = n - m + ((hh - 1) % m);
    return Math.round(Math.max(0, (L + hh * T) * (S[sIdx] || 1)));
  });
}

export function holtWinters(values: number[], horizon: number): ModelResult {
  if (values.length < 12) {
    return { id: 'hw', label: 'Holt-Winters', forecasted: Array(horizon).fill(0), mape: null, mad: null, rmse: null, confidence: 0 };
  }
  let best = { alpha: 0.4, beta: 0.1, gamma: 0.3, mape: Infinity };
  for (const a of [0.2, 0.4, 0.6]) {
    for (const b of [0.05, 0.1, 0.2]) {
      for (const g of [0.1, 0.3, 0.5]) {
        const { mape } = evalHoldout(values, (t, h) => {
          if (t.length < 12) return Array(h).fill(0);
          return _hw(t, h, a, b, g);
        });
        if (mape < best.mape) best = { alpha: a, beta: b, gamma: g, mape };
      }
    }
  }
  try {
    const forecasted = _hw(values, horizon, best.alpha, best.beta, best.gamma);
    const { mape, mad, rmse } = evalHoldout(values, (t, h) => {
      if (t.length < 12) return Array(h).fill(0);
      return _hw(t, h, best.alpha, best.beta, best.gamma);
    });
    return { id: 'hw', label: 'Holt-Winters', forecasted, mape: isFinite(mape) ? mape : null, mad: isFinite(mad) ? mad : null, rmse: isFinite(rmse) ? rmse : null, confidence: mapeToConf(mape, values.length) };
  } catch {
    return { id: 'hw', label: 'Holt-Winters', forecasted: Array(horizon).fill(0), mape: null, mad: null, rmse: null, confidence: 0 };
  }
}

// ── Model: Linear Regression ───────────────────────────────────────────────────

function _linear(values: number[], h: number): number[] {
  const n = values.length;
  const sumX = n * (n - 1) / 2;
  const sumX2 = n * (n - 1) * (2 * n - 1) / 6;
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = values.reduce((acc, y, x) => acc + x * y, 0);
  const denom = n * sumX2 - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;
  return Array.from({ length: h }, (_, i) => Math.round(Math.max(0, intercept + slope * (n + i))));
}

export function linearRegression(values: number[], horizon: number): ModelResult {
  const forecasted = _linear(values, horizon);
  const { mape, mad, rmse } = evalHoldout(values, _linear);
  return { id: 'linear', label: 'Linear Regression', forecasted, mape: isFinite(mape) ? mape : null, mad: isFinite(mad) ? mad : null, rmse: isFinite(rmse) ? rmse : null, confidence: mapeToConf(mape, values.length) };
}

// ── Auto Select ────────────────────────────────────────────────────────────────

export function autoSelectModelId(n: number): ForecastModelId {
  if (n < 6) return 'holt';
  if (n < 12) return 'es';
  return 'hw';
}

// ── Run All Models ─────────────────────────────────────────────────────────────

export function runAllModels(values: number[], horizon: number): ModelResult[] {
  const models: ModelResult[] = [
    movingAverage3(values, horizon),
    movingAverage6(values, horizon),
    weightedMovingAverage(values, horizon),
    exponentialSmoothing(values, horizon),
    holtTrend(values, horizon),
    holtWinters(values, horizon),
    linearRegression(values, horizon),
  ];
  const autoId = autoSelectModelId(values.length);
  const autoBase = models.find(m => m.id === autoId)!;
  models.push({ ...autoBase, id: 'auto', label: `Auto (${autoBase.label})` });
  return models;
}

// ── Forecast date helpers ──────────────────────────────────────────────────────

export function generateForecastMonths(
  startYear: number,
  startMonth: number,
  horizon: number,
): Array<{ label: string; year: number; month: number }> {
  return Array.from({ length: horizon }, (_, i) => {
    const d = new Date(startYear, startMonth + i, 1);
    return { label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`, year: d.getFullYear(), month: d.getMonth() };
  });
}

// ── Daily distribution from monthly forecast ──────────────────────────────────

export function buildDailyForecast(
  monthlyForecasts: Array<{ label: string; year: number; month: number; volume: number }>,
  dowPattern: number[],
  adjustments: {
    adjustPayday: boolean;
    paydayRatio: number;
    adjustWeekend: boolean;
  } = { adjustPayday: false, paydayRatio: 1, adjustWeekend: false },
): Array<{ dateStr: string; label: string; volume: number; dow: number; dowName: string }> {
  const result: Array<{ dateStr: string; label: string; volume: number; dow: number; dowName: string }> = [];
  const dowNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  for (const mf of monthlyForecasts) {
    const daysInMonth = new Date(mf.year, mf.month + 1, 0).getDate();
    const rawWeights: number[] = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(mf.year, mf.month, d).getDay();
      let w = dowPattern[dow] ?? 1.0;
      if (adjustments.adjustWeekend && (dow === 0 || dow === 6)) w *= 0.5;
      if (adjustments.adjustPayday && d >= 25) w *= adjustments.paydayRatio;
      rawWeights.push(w);
    }

    const wSum = rawWeights.reduce((a, b) => a + b, 0);
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(mf.year, mf.month, d).getDay();
      const ds = `${mf.year}-${String(mf.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const share = wSum > 0 ? rawWeights[d - 1] / wSum : 1 / daysInMonth;
      result.push({
        dateStr: ds,
        label: `${String(d).padStart(2, '0')}-${MONTH_NAMES[mf.month]}-${mf.year}`,
        volume: Math.round(mf.volume * share),
        dow,
        dowName: dowNames[dow],
      });
    }
  }
  return result;
}

// ── Interval distribution ─────────────────────────────────────────────────────

export function buildIntervalForecast(
  dailyForecasts: Array<{ volume: number }>,
  intervalPattern: IntervalPoint[],
  targetIntervalMin: number,
  sourceIntervalMin: number,
): Array<{ label: string; avgVolume: number; share: number }> {
  if (!intervalPattern.length || !dailyForecasts.length) return [];

  const avgDaily = dailyForecasts.reduce((a, b) => a + b.volume, 0) / dailyForecasts.length;
  let pattern = [...intervalPattern];

  // Resample if target differs from source
  if (targetIntervalMin !== sourceIntervalMin && targetIntervalMin < sourceIntervalMin) {
    // Subdivide: split each source interval into n sub-intervals
    const n = Math.round(sourceIntervalMin / targetIntervalMin);
    const expanded: IntervalPoint[] = [];
    for (const ip of pattern) {
      const [h, min] = ip.label.split(':').map(Number);
      for (let k = 0; k < n; k++) {
        const totalMin = h * 60 + min + k * targetIntervalMin;
        const newH = Math.floor(totalMin / 60) % 24;
        const newMin = totalMin % 60;
        expanded.push({
          label: `${String(newH).padStart(2, '0')}:${String(newMin).padStart(2, '0')}`,
          share: ip.share / n,
        });
      }
    }
    pattern = expanded;
  } else if (targetIntervalMin > sourceIntervalMin) {
    // Aggregate: merge source intervals into larger buckets
    const ratio = Math.round(targetIntervalMin / sourceIntervalMin);
    const merged: IntervalPoint[] = [];
    for (let i = 0; i < pattern.length; i += ratio) {
      const bucket = pattern.slice(i, i + ratio);
      merged.push({
        label: bucket[0].label,
        share: bucket.reduce((a, b) => a + b.share, 0),
      });
    }
    pattern = merged;
  }

  return pattern.map(ip => ({
    label: ip.label,
    share: ip.share,
    avgVolume: Math.round(avgDaily * ip.share),
  }));
}

// ── Special Date Detection ────────────────────────────────────────────────────

export function detectSpecialDateEffects(dailyPoints: DailyPoint[]): SpecialDateEffect[] {
  if (dailyPoints.length < 20) return [];
  const overallAvg = dailyPoints.reduce((a, b) => a + b.volume, 0) / dailyPoints.length;
  const effects: SpecialDateEffect[] = [];

  const paydayDays = dailyPoints.filter(d => d.date.getDate() >= 25);
  if (paydayDays.length >= 4) {
    const avg = paydayDays.reduce((a, b) => a + b.volume, 0) / paydayDays.length;
    if (avg / overallAvg > 1.15) effects.push({ type: 'payday', label: 'Payday Effect (25–31)', avgRatio: avg / overallAvg });
  }

  const twinDays = dailyPoints.filter(d => d.date.getDate() === d.date.getMonth() + 1);
  if (twinDays.length >= 2) {
    const avg = twinDays.reduce((a, b) => a + b.volume, 0) / twinDays.length;
    if (avg / overallAvg > 1.2) effects.push({ type: 'twin', label: 'Twin Dates (01/01, 11/11…)', avgRatio: avg / overallAvg });
  }

  return effects;
}

export function confidenceCategory(score: number): { label: string; color: string } {
  if (score >= 90) return { label: 'Excellent', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' };
  if (score >= 80) return { label: 'Good', color: 'text-blue-600 bg-blue-50 border-blue-200' };
  if (score >= 70) return { label: 'Fair', color: 'text-amber-600 bg-amber-50 border-amber-200' };
  return { label: 'Low Reliability', color: 'text-rose-600 bg-rose-50 border-rose-200' };
}
