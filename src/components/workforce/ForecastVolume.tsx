import { useState, useMemo, useRef, useCallback } from "react";
import {
  Upload, FileText, X, Play, Download, AlertTriangle, CheckCircle2,
  TrendingUp, TrendingDown, BarChart2, Calendar, Zap, Info, Star,
  ChevronDown, ChevronUp, Eye, Table2,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine,
} from "recharts";

import {
  parseCSV, runAllModels, buildDailyForecast, buildIntervalForecast,
  adjustOutliers, generateForecastMonths, confidenceCategory,
  MONTH_NAMES,
  type ParsedData, type ModelResult, type ForecastModelId, type OutlierInfo,
} from "../../lib/forecast";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ForecastConfig {
  forecastStartMonth: number;
  forecastStartYear: number;
  horizon: number;
  model: ForecastModelId;
  intervalMinutes: 15 | 30 | 60;
  adjustWeekend: boolean;
  adjustPayday: boolean;
  adjustHoliday: boolean;
  adjustRamadhan: boolean;
  removeOutlier: boolean;
  smoothSpike: boolean;
  includeMarketing: boolean;
  outlierHandling: 'ignore' | 'adjust' | 'replace';
}

interface ForecastResults {
  allModels: ModelResult[];
  selected: ModelResult;
  monthlyForecast: Array<{ label: string; year: number; month: number; volume: number }>;
  dailyForecast: Array<{ dateStr: string; label: string; volume: number; dow: number; dowName: string }>;
  intervalForecast: Array<{ label: string; avgVolume: number; share: number }>;
  chartData: Array<{ month: string; actual: number | null; forecast: number | null }>;
  dowSummary: Array<{ dow: string; share: number }>;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const MODEL_OPTIONS: { id: ForecastModelId; label: string; desc: string; minMonths: number }[] = [
  { id: 'auto',   label: 'Auto Select',        desc: 'Best model by data length (recommended)', minMonths: 3  },
  { id: 'ma3',    label: 'Moving Avg 3M',       desc: 'Simple 3-month rolling average',          minMonths: 3  },
  { id: 'ma6',    label: 'Moving Avg 6M',       desc: 'Simple 6-month rolling average',          minMonths: 6  },
  { id: 'wma',    label: 'Weighted MA',          desc: 'Recent months weighted higher',           minMonths: 3  },
  { id: 'es',     label: 'Exp Smoothing',        desc: "Holt's single exponential smoothing",    minMonths: 4  },
  { id: 'holt',   label: 'Holt Trend',           desc: 'Double ES with trend component',          minMonths: 6  },
  { id: 'hw',     label: 'Holt-Winters',         desc: 'Triple ES with seasonal component',       minMonths: 12 },
  { id: 'linear', label: 'Linear Regression',    desc: 'Least-squares trend line',                minMonths: 3  },
];

// ── Small UI helpers ──────────────────────────────────────────────────────────

function SCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white border border-gray-100 rounded-2xl p-5 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

function SLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray mb-2">{children}</p>;
}

function ChartTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-100 rounded-xl p-3 shadow-lg text-xs">
      <p className="font-black text-black mb-1">{label}</p>
      {payload.map((p: any, i: number) => p.value != null && (
        <p key={i} style={{ color: p.color }} className="font-medium">
          {p.name}: <span className="font-black">{Number(p.value).toLocaleString()}</span>
        </p>
      ))}
    </div>
  );
}

function ConfBadge({ score }: { score: number }) {
  const cat = confidenceCategory(score);
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest border ${cat.color}`}>
      {score}% — {cat.label}
    </span>
  );
}

function ModelBadge({ rank, selected }: { rank: number; selected: boolean }) {
  if (rank === 1) return <span className="flex items-center gap-1 text-[9px] font-black text-amber-600"><Star className="w-3 h-3" />Best</span>;
  if (selected) return <span className="text-[9px] font-black text-active-red">Selected</span>;
  return null;
}

function OutlierBadge({ info }: { info: OutlierInfo }) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl text-xs">
      <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
      <span className="font-black text-amber-700">{info.label}</span>
      <span className="text-amber-600">{info.value.toLocaleString()}</span>
      <span className="text-amber-500">Z={info.zscore.toFixed(1)}</span>
    </div>
  );
}

function TabBtn({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
        active ? 'bg-black text-white shadow-xl shadow-black/20' : 'text-neutral-gray hover:bg-gray-50'
      }`}
    >
      {label}
    </button>
  );
}

// ── Summary stat card ─────────────────────────────────────────────────────────

function StatCard({ label, value, sub, highlight = false }: {
  label: string; value: string; sub?: string; highlight?: boolean;
}) {
  return (
    <div className={`rounded-2xl p-4 border ${highlight ? 'bg-active-red/5 border-active-red/20' : 'bg-white border-gray-100'}`}>
      <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray">{label}</p>
      <p className={`text-xl font-black mt-0.5 ${highlight ? 'text-active-red' : 'text-black'}`}>{value}</p>
      {sub && <p className="text-[10px] text-neutral-gray mt-0.5">{sub}</p>}
    </div>
  );
}

// ── File Upload Zone ──────────────────────────────────────────────────────────

function UploadZone({ onFile }: { onFile: (text: string, name: string) => void }) {
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const process = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = e => onFile(e.target?.result as string, file.name);
    reader.readAsText(file);
  }, [onFile]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDrag(false);
    const f = e.dataTransfer.files[0];
    if (f) process(f);
  }, [process]);

  return (
    <div
      onDragOver={e => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
      className={`cursor-pointer border-2 border-dashed rounded-2xl p-10 text-center transition-all ${
        drag ? 'border-active-red bg-active-red/5' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50/50'
      }`}
    >
      <input
        ref={inputRef} type="file" accept=".csv,.txt" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) process(f); }}
      />
      <div className="w-12 h-12 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
        <Upload className="w-6 h-6 text-neutral-gray" />
      </div>
      <p className="text-sm font-black text-black">Drop CSV file here</p>
      <p className="text-[11px] text-neutral-gray mt-1">Supports pivot format (dates-as-columns) and flat format (Date / Interval / Channel / Volume)</p>
      <p className="text-[10px] text-neutral-gray/60 mt-3">Minimum 3 months historical data · Ideal 12–24 months</p>
    </div>
  );
}

// ── SAMPLE DATA generator (based on template pattern) ─────────────────────────

function generateSampleCSV(): string {
  const now = new Date();
  const lines: string[] = ['Date,Interval,Channel,Volume'];
  for (let m = 11; m >= 0; m--) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const baseMon = 80000 + (11 - m) * 2000 + Math.sin(m * 0.5) * 8000;
    for (let day = 1; day <= days; day++) {
      const dow = new Date(d.getFullYear(), d.getMonth(), day).getDay();
      const dowFactor = [0.85, 1.0, 1.05, 1.02, 0.98, 0.9, 0.75][dow];
      const paydayFactor = day >= 25 ? 1.2 : 1.0;
      const dailyVol = Math.round((baseMon / days) * dowFactor * paydayFactor);
      const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const intradayShare = [0.01,0.005,0.005,0.01,0.02,0.03,0.05,0.07,0.09,0.1,0.09,0.08,0.07,0.07,0.06,0.06,0.06,0.05,0.05,0.04,0.03,0.02,0.02,0.01];
      for (let h = 0; h < 24; h++) {
        const vol = Math.round(dailyVol * intradayShare[h] * (0.9 + Math.random() * 0.2));
        if (vol > 0) {
          const label = `${String(h).padStart(2, '0')}:00`;
          lines.push(`${ds},${label},Phone,${vol}`);
        }
      }
    }
  }
  return lines.join('\n');
}

// ── CONFIG section ────────────────────────────────────────────────────────────

function ConfigSection({
  data, config, onConfig, onRun, loading,
}: {
  data: ParsedData;
  config: ForecastConfig;
  onConfig: (update: Partial<ForecastConfig>) => void;
  onRun: () => void;
  loading: boolean;
}) {
  const now = new Date();
  const n = data.monthlyPoints.length;
  const lastPoint = data.monthlyPoints[n - 1];
  const dataOk = n >= 3;

  const availableModels = MODEL_OPTIONS.filter(m => m.id === 'auto' || n >= m.minMonths);

  return (
    <div className="space-y-4">
      {/* Data summary */}
      <SCard>
        <div className="flex items-start justify-between gap-4">
          <div>
            <SLabel>Historical Data Loaded</SLabel>
            <p className="text-base font-black text-black">
              {n} months &nbsp;·&nbsp; {data.monthlyPoints[0]?.label} – {lastPoint?.label}
            </p>
            <p className="text-[11px] text-neutral-gray mt-0.5">
              Channel: <span className="font-black text-black">{data.channel}</span>
              &nbsp;·&nbsp;
              {data.dailyPoints.length.toLocaleString()} daily records
              &nbsp;·&nbsp;
              {data.intervalPattern.length} interval slots ({data.intervalMinutes}-min)
            </p>
          </div>
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black border ${
            n >= 12 ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
            : n >= 6 ? 'bg-blue-50 border-blue-200 text-blue-700'
            : n >= 3 ? 'bg-amber-50 border-amber-200 text-amber-700'
            : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}>
            <CheckCircle2 className="w-3.5 h-3.5" />
            {n >= 12 ? 'Optimal (12+ months)' : n >= 6 ? 'Good (6+ months)' : n >= 3 ? 'Minimum (3 months)' : 'Insufficient'}
          </div>
        </div>

        {/* Outlier alerts */}
        {data.monthlyOutliers.length > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-100">
            <p className="text-[9px] font-black uppercase tracking-widest text-amber-600 mb-2">
              Outliers Detected ({data.monthlyOutliers.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {data.monthlyOutliers.map((o, i) => <OutlierBadge key={i} info={o} />)}
            </div>
          </div>
        )}

        {/* Special effects */}
        {data.specialEffects.length > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-100">
            <p className="text-[9px] font-black uppercase tracking-widest text-blue-600 mb-2">
              Special Date Effects Detected
            </p>
            <div className="flex flex-wrap gap-2">
              {data.specialEffects.map((e, i) => (
                <div key={i} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-xl text-[10px] font-black text-blue-700">
                  <Info className="w-3 h-3" />
                  {e.label}
                  <span className="text-blue-500">×{e.avgRatio.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </SCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Forecast period */}
        <SCard>
          <SLabel>Forecast Period</SLabel>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[9px] font-medium text-neutral-gray mb-1">Start Month</p>
                <select
                  value={config.forecastStartMonth}
                  onChange={e => onConfig({ forecastStartMonth: +e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-active-red/30"
                >
                  {MONTH_NAMES.map((m, i) => <option key={i} value={i}>{m}</option>)}
                </select>
              </div>
              <div>
                <p className="text-[9px] font-medium text-neutral-gray mb-1">Year</p>
                <select
                  value={config.forecastStartYear}
                  onChange={e => onConfig({ forecastStartYear: +e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-active-red/30"
                >
                  <option value={now.getFullYear()}>{now.getFullYear()}</option>
                  <option value={now.getFullYear() + 1}>{now.getFullYear() + 1}</option>
                  <option value={now.getFullYear() + 2}>{now.getFullYear() + 2}</option>
                </select>
              </div>
            </div>
            <div>
              <p className="text-[9px] font-medium text-neutral-gray mb-1">Duration (months)</p>
              <div className="flex gap-1">
                {[1, 3, 6, 12].map(n => (
                  <button key={n} onClick={() => onConfig({ horizon: n })}
                    className={`flex-1 py-1.5 rounded-lg text-[10px] font-black transition-all ${
                      config.horizon === n ? 'bg-black text-white' : 'border border-gray-100 text-neutral-gray hover:bg-gray-50'
                    }`}
                  >{n}M</button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[9px] font-medium text-neutral-gray mb-1">Interval Output</p>
              <div className="flex gap-1">
                {([15, 30, 60] as const).map(m => (
                  <button key={m} onClick={() => onConfig({ intervalMinutes: m })}
                    className={`flex-1 py-1.5 rounded-lg text-[10px] font-black transition-all ${
                      config.intervalMinutes === m ? 'bg-black text-white' : 'border border-gray-100 text-neutral-gray hover:bg-gray-50'
                    }`}
                  >{m}min</button>
                ))}
              </div>
            </div>
          </div>
        </SCard>

        {/* Model selection */}
        <SCard>
          <SLabel>Forecast Model</SLabel>
          <div className="space-y-1">
            {availableModels.map(m => (
              <button
                key={m.id}
                onClick={() => onConfig({ model: m.id })}
                className={`w-full text-left px-3 py-2 rounded-xl transition-all ${
                  config.model === m.id
                    ? 'bg-black text-white'
                    : 'border border-gray-100 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className={`text-[10px] font-black uppercase tracking-widest ${config.model === m.id ? 'text-white' : 'text-black'}`}>
                    {m.label}
                    {m.id === 'auto' && <span className="ml-1.5 text-[8px] font-black tracking-widest opacity-60">★ REC</span>}
                  </p>
                </div>
                <p className={`text-[9px] mt-0.5 ${config.model === m.id ? 'text-white/60' : 'text-neutral-gray'}`}>{m.desc}</p>
              </button>
            ))}
          </div>
        </SCard>

        {/* Adjustments */}
        <div className="space-y-4">
          <SCard>
            <SLabel>Adjustments</SLabel>
            <div className="space-y-2">
              {([
                ['adjustWeekend',   'Adjust Weekend Pattern'],
                ['adjustPayday',    'Adjust Payday Effect'],
                ['adjustHoliday',   'Adjust Public Holiday'],
                ['adjustRamadhan',  'Adjust Ramadhan / Seasonal'],
                ['removeOutlier',   'Remove Outlier'],
                ['smoothSpike',     'Smooth Extreme Spike'],
                ['includeMarketing','Marketing Campaign Effect'],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2.5 cursor-pointer group">
                  <div
                    onClick={() => onConfig({ [key]: !config[key] })}
                    className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                      config[key] ? 'bg-black border-black' : 'border-gray-300 group-hover:border-gray-400'
                    }`}
                  >
                    {config[key] && <span className="text-white text-[8px] font-black">✓</span>}
                  </div>
                  <span className="text-[10px] font-medium text-black">{label}</span>
                </label>
              ))}
            </div>
          </SCard>

          {(data.monthlyOutliers.length > 0 || config.removeOutlier) && (
            <SCard>
              <SLabel>Outlier Handling</SLabel>
              <div className="space-y-1">
                {(['ignore', 'adjust', 'replace'] as const).map(opt => (
                  <label key={opt} className="flex items-center gap-2 cursor-pointer">
                    <div
                      onClick={() => onConfig({ outlierHandling: opt })}
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                        config.outlierHandling === opt ? 'bg-black border-black' : 'border-gray-300'
                      }`}
                    >
                      {config.outlierHandling === opt && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                    </div>
                    <span className="text-[10px] font-medium text-black capitalize">{opt}</span>
                    <span className="text-[9px] text-neutral-gray">
                      {opt === 'ignore' ? '— keep as-is' : opt === 'adjust' ? '— cap to ±2.5σ' : '— replace with mean'}
                    </span>
                  </label>
                ))}
              </div>
            </SCard>
          )}
        </div>
      </div>

      {/* Run button */}
      <button
        onClick={onRun}
        disabled={!dataOk || loading}
        className={`w-full flex items-center justify-center gap-3 py-4 rounded-2xl text-sm font-black uppercase tracking-widest transition-all shadow-xl ${
          dataOk && !loading
            ? 'bg-black text-white hover:bg-neutral-800 shadow-black/20'
            : 'bg-gray-100 text-gray-300 cursor-not-allowed shadow-none'
        }`}
      >
        {loading ? (
          <>
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Computing forecast…
          </>
        ) : (
          <>
            <Play className="w-4 h-4" />
            Run Forecast
          </>
        )}
      </button>
    </div>
  );
}

// ── Results section ──────────────────────────────────────────────────────────

function ResultsSection({
  results, data, config,
}: {
  results: ForecastResults;
  data: ParsedData;
  config: ForecastConfig;
}) {
  const [resultTab, setResultTab] = useState<'monthly' | 'daily' | 'interval'>('monthly');
  const [showAllModels, setShowAllModels] = useState(false);

  const sel = results.selected;
  const totalForecast = results.monthlyForecast.reduce((a, b) => a + b.volume, 0);
  const avgMonthly = results.monthlyForecast.length
    ? Math.round(totalForecast / results.monthlyForecast.length)
    : 0;
  const peakMonth = results.monthlyForecast.reduce(
    (a, b) => b.volume > a.volume ? b : a,
    results.monthlyForecast[0] ?? { label: '—', volume: 0 },
  );

  const rankedModels = [...results.allModels]
    .filter(m => m.id !== 'auto' && m.mape !== null)
    .sort((a, b) => (a.mape ?? Infinity) - (b.mape ?? Infinity));

  const visibleModels = showAllModels ? rankedModels : rankedModels.slice(0, 4);

  function downloadCSV(type: 'monthly' | 'daily' | 'interval') {
    let rows: string[];
    if (type === 'monthly') {
      rows = ['Month,Forecasted Volume', ...results.monthlyForecast.map(r => `${r.label},${r.volume}`)];
    } else if (type === 'daily') {
      rows = ['Date,Day,Forecasted Volume', ...results.dailyForecast.map(r => `${r.label},${r.dowName},${r.volume}`)];
    } else {
      rows = ['Interval,Avg Volume,Share %', ...results.intervalForecast.map(r => `${r.label},${r.avgVolume},${(r.share * 100).toFixed(2)}%`)];
    }
    const csv = rows.join('\n');
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = `forecast_${type}.csv`;
    a.click();
  }

  return (
    <div className="space-y-5">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          label={`Total Forecast (${config.horizon}M)`}
          value={totalForecast.toLocaleString()}
          sub={`${MONTH_NAMES[config.forecastStartMonth]} ${config.forecastStartYear}`}
        />
        <StatCard
          label="Avg / Month"
          value={avgMonthly.toLocaleString()}
          sub="forecasted"
        />
        <StatCard
          label="Peak Month"
          value={peakMonth.label}
          sub={peakMonth.volume.toLocaleString()}
          highlight
        />
        <div className="bg-white border border-gray-100 rounded-2xl p-4">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray mb-1">Confidence Score</p>
          <p className="text-xl font-black text-black">{sel.confidence}%</p>
          <div className="mt-1"><ConfBadge score={sel.confidence} /></div>
        </div>
      </div>

      {/* Chart */}
      <SCard>
        <div className="flex items-center justify-between mb-4">
          <SLabel>Historical vs Forecast — {data.channel}</SLabel>
          <span className="text-[9px] font-black uppercase tracking-widest text-neutral-gray bg-gray-100 px-2 py-1 rounded-lg">
            {sel.label}
          </span>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={results.chartData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
            <defs>
              <linearGradient id="grad-actual" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="grad-fcst" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
            <XAxis dataKey="month" tick={{ fontSize: 9, fill: '#9ca3af' }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 9, fill: '#9ca3af' }} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
            <Tooltip content={<ChartTip />} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            <Area type="monotone" dataKey="actual" name="Historical"
              stroke="#ef4444" fill="url(#grad-actual)" strokeWidth={2} connectNulls={false} dot={false} />
            <Area type="monotone" dataKey="forecast" name="Forecast"
              stroke="#6366f1" fill="url(#grad-fcst)" strokeWidth={2}
              strokeDasharray="6 3" connectNulls={false} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </SCard>

      {/* Model comparison */}
      <SCard>
        <div className="flex items-center justify-between mb-3">
          <SLabel>Model Comparison</SLabel>
          <button
            onClick={() => setShowAllModels(v => !v)}
            className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-neutral-gray hover:text-black transition-colors"
          >
            {showAllModels ? <><ChevronUp className="w-3 h-3" /> Show less</> : <><ChevronDown className="w-3 h-3" /> Show all</>}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100">
                {['Rank', 'Model', 'MAPE', 'MAD', 'RMSE', 'Confidence', ''].map(h => (
                  <th key={h} className="text-left py-2 px-2 text-[9px] font-black uppercase tracking-widest text-neutral-gray">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleModels.map((m, i) => (
                <tr key={m.id} className={`border-b border-gray-50 hover:bg-gray-50/50 transition-colors ${m.id === sel.id ? 'bg-active-red/3' : ''}`}>
                  <td className="py-2 px-2 text-[10px] font-black text-neutral-gray">#{i + 1}</td>
                  <td className="py-2 px-2 font-black text-black">{m.label}</td>
                  <td className="py-2 px-2">
                    <span className={`font-black ${i === 0 ? 'text-emerald-600' : 'text-black'}`}>
                      {m.mape !== null ? `${m.mape.toFixed(1)}%` : '—'}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-neutral-gray font-medium">{m.mad !== null ? m.mad.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '—'}</td>
                  <td className="py-2 px-2 text-neutral-gray font-medium">{m.rmse !== null ? m.rmse.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '—'}</td>
                  <td className="py-2 px-2"><ConfBadge score={m.confidence} /></td>
                  <td className="py-2 px-2"><ModelBadge rank={i + 1} selected={m.id === sel.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SCard>

      {/* Result tabs */}
      <div>
        <div className="flex items-center gap-2 p-1 bg-white border border-gray-100 rounded-2xl shadow-sm w-fit mb-4">
          <TabBtn active={resultTab === 'monthly'}  onClick={() => setResultTab('monthly')}  label="Monthly"  />
          <TabBtn active={resultTab === 'daily'}    onClick={() => setResultTab('daily')}    label="Daily"    />
          <TabBtn active={resultTab === 'interval'} onClick={() => setResultTab('interval')} label="Interval" />
        </div>

        {resultTab === 'monthly' && (
          <MonthlyTable
            rows={results.monthlyForecast}
            chartData={results.chartData}
            onDownload={() => downloadCSV('monthly')}
          />
        )}
        {resultTab === 'daily' && (
          <DailyTable
            rows={results.dailyForecast}
            dowSummary={results.dowSummary}
            onDownload={() => downloadCSV('daily')}
          />
        )}
        {resultTab === 'interval' && (
          <IntervalTable
            rows={results.intervalForecast}
            onDownload={() => downloadCSV('interval')}
          />
        )}
      </div>
    </div>
  );
}

// ── Monthly table ─────────────────────────────────────────────────────────────

function MonthlyTable({
  rows, chartData, onDownload,
}: {
  rows: Array<{ label: string; year: number; month: number; volume: number }>;
  chartData: Array<{ month: string; actual: number | null; forecast: number | null }>;
  onDownload: () => void;
}) {
  const maxVol = Math.max(...rows.map(r => r.volume), 1);
  const totalVol = rows.reduce((a, b) => a + b.volume, 0);

  return (
    <SCard>
      <div className="flex items-center justify-between mb-4">
        <SLabel>Monthly Forecast</SLabel>
        <button onClick={onDownload}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-[10px] font-black uppercase tracking-widest text-neutral-gray hover:bg-gray-50 transition-all"
        >
          <Download className="w-3 h-3" /> Export CSV
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left py-2 px-3 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Month</th>
              <th className="text-right py-2 px-3 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Forecasted Volume</th>
              <th className="text-right py-2 px-3 text-[9px] font-black uppercase tracking-widest text-neutral-gray">% of Total</th>
              <th className="py-2 px-3 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Distribution</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                <td className="py-2.5 px-3 font-black text-black">{r.label}</td>
                <td className="py-2.5 px-3 text-right font-black text-black">{r.volume.toLocaleString()}</td>
                <td className="py-2.5 px-3 text-right font-medium text-neutral-gray">
                  {totalVol > 0 ? ((r.volume / totalVol) * 100).toFixed(1) : '0'}%
                </td>
                <td className="py-2.5 px-3">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-gray-100 rounded-full h-1.5 max-w-[100px]">
                      <div
                        className="h-1.5 rounded-full bg-indigo-500 transition-all"
                        style={{ width: `${(r.volume / maxVol) * 100}%` }}
                      />
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            <tr className="border-t-2 border-gray-200 bg-gray-50">
              <td className="py-2.5 px-3 font-black text-black">Total</td>
              <td className="py-2.5 px-3 text-right font-black text-active-red">{totalVol.toLocaleString()}</td>
              <td className="py-2.5 px-3 text-right font-black text-neutral-gray">100%</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>
    </SCard>
  );
}

// ── Daily table ───────────────────────────────────────────────────────────────

function DailyTable({
  rows, dowSummary, onDownload,
}: {
  rows: Array<{ dateStr: string; label: string; volume: number; dow: number; dowName: string }>;
  dowSummary: Array<{ dow: string; share: number }>;
  onDownload: () => void;
}) {
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 31;
  const pages = Math.ceil(rows.length / PAGE_SIZE);
  const visible = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const maxVol = Math.max(...rows.map(r => r.volume), 1);

  const DOW_COLORS = [
    'text-orange-600 bg-orange-50',
    'text-emerald-600 bg-emerald-50',
    'text-blue-600 bg-blue-50',
    'text-violet-600 bg-violet-50',
    'text-cyan-600 bg-cyan-50',
    'text-rose-600 bg-rose-50',
    'text-amber-600 bg-amber-50',
  ];

  return (
    <div className="space-y-4">
      {/* DoW summary */}
      <SCard>
        <SLabel>Day-of-Week Pattern</SLabel>
        <div className="grid grid-cols-7 gap-2">
          {dowSummary.map((d, i) => (
            <div key={i} className={`rounded-xl p-2 text-center ${DOW_COLORS[i]}`}>
              <p className="text-[9px] font-black uppercase tracking-widest">{d.dow}</p>
              <p className="text-sm font-black mt-0.5">{(d.share * 100).toFixed(1)}%</p>
            </div>
          ))}
        </div>
      </SCard>

      <SCard>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <SLabel>Daily Forecast</SLabel>
            {pages > 1 && (
              <div className="flex items-center gap-1">
                <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
                  className="w-6 h-6 flex items-center justify-center rounded border border-gray-200 text-neutral-gray disabled:opacity-30 hover:bg-gray-50"
                >‹</button>
                <span className="text-[10px] text-neutral-gray font-black px-2">{page + 1}/{pages}</span>
                <button onClick={() => setPage(p => Math.min(pages - 1, p + 1))} disabled={page === pages - 1}
                  className="w-6 h-6 flex items-center justify-center rounded border border-gray-200 text-neutral-gray disabled:opacity-30 hover:bg-gray-50"
                >›</button>
              </div>
            )}
          </div>
          <button onClick={onDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-[10px] font-black uppercase tracking-widest text-neutral-gray hover:bg-gray-50 transition-all"
          >
            <Download className="w-3 h-3" /> Export CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left py-2 px-2 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Date</th>
                <th className="text-left py-2 px-2 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Day</th>
                <th className="text-right py-2 px-2 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Volume</th>
                <th className="py-2 px-2 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Relative</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r, i) => (
                <tr key={i} className={`border-b border-gray-50 hover:bg-gray-50/50 transition-colors ${r.dow === 0 || r.dow === 6 ? 'opacity-60' : ''}`}>
                  <td className="py-1.5 px-2 font-black text-black">{r.label}</td>
                  <td className="py-1.5 px-2">
                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${DOW_COLORS[r.dow]}`}>{r.dowName}</span>
                  </td>
                  <td className="py-1.5 px-2 text-right font-black text-black">{r.volume.toLocaleString()}</td>
                  <td className="py-1.5 px-2">
                    <div className="w-full bg-gray-100 rounded-full h-1.5 max-w-[80px]">
                      <div className="h-1.5 rounded-full bg-indigo-400" style={{ width: `${(r.volume / maxVol) * 100}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SCard>
    </div>
  );
}

// ── Interval table ────────────────────────────────────────────────────────────

function IntervalTable({
  rows, onDownload,
}: {
  rows: Array<{ label: string; avgVolume: number; share: number }>;
  onDownload: () => void;
}) {
  const maxVol = Math.max(...rows.map(r => r.avgVolume), 1);

  return (
    <div className="space-y-4">
      <SCard>
        <div className="flex items-center justify-between mb-4">
          <SLabel>Intraday Distribution (avg volume per interval)</SLabel>
          <button onClick={onDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-[10px] font-black uppercase tracking-widest text-neutral-gray hover:bg-gray-50 transition-all"
          >
            <Download className="w-3 h-3" /> Export CSV
          </button>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={rows} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 8, fill: '#9ca3af' }} interval={Math.floor(rows.length / 8)} />
            <YAxis tick={{ fontSize: 9, fill: '#9ca3af' }} />
            <Tooltip content={<ChartTip />} />
            <Bar dataKey="avgVolume" name="Avg Volume" fill="#6366f1" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </SCard>

      <SCard>
        <SLabel>Interval Forecast Table</SLabel>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left py-2 px-2 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Interval</th>
                <th className="text-right py-2 px-2 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Avg Volume</th>
                <th className="text-right py-2 px-2 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Share %</th>
                <th className="py-2 px-2 text-[9px] font-black uppercase tracking-widest text-neutral-gray">Distribution</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                  <td className="py-1.5 px-2 font-black text-black">{r.label}</td>
                  <td className="py-1.5 px-2 text-right font-black text-black">{r.avgVolume.toLocaleString()}</td>
                  <td className="py-1.5 px-2 text-right font-medium text-neutral-gray">{(r.share * 100).toFixed(2)}%</td>
                  <td className="py-1.5 px-2">
                    <div className="w-full bg-gray-100 rounded-full h-1.5 max-w-[100px]">
                      <div className="h-1.5 rounded-full bg-indigo-400" style={{ width: `${(r.avgVolume / maxVol) * 100}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SCard>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════

export default function ForecastVolume() {
  const now = new Date();
  const [parsedData, setParsedData] = useState<ParsedData | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ForecastResults | null>(null);

  const [config, setConfig] = useState<ForecastConfig>({
    forecastStartMonth: (now.getMonth() + 1) % 12,
    forecastStartYear: now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear(),
    horizon: 3,
    model: 'auto',
    intervalMinutes: 30,
    adjustWeekend: false,
    adjustPayday: false,
    adjustHoliday: false,
    adjustRamadhan: false,
    removeOutlier: false,
    smoothSpike: false,
    includeMarketing: false,
    outlierHandling: 'ignore',
  });

  function handleFile(text: string, name: string) {
    setParseError(null);
    setResults(null);
    const data = parseCSV(text);
    if (!data) {
      setParseError('Unable to parse file. Ensure it is in pivot (Dates;date1;...) or flat (Date,Interval,Channel,Volume) CSV format.');
      setParsedData(null);
    } else if (data.monthlyPoints.length < 3) {
      setParseError(`Only ${data.monthlyPoints.length} month(s) detected. Minimum 3 months required.`);
      setParsedData(null);
    } else {
      setParsedData(data);
      setFileName(name);
      // Pre-set forecast start to the month after the last historical month
      const last = data.monthlyPoints[data.monthlyPoints.length - 1];
      const nextM = (last.month + 1) % 12;
      const nextY = last.month === 11 ? last.year + 1 : last.year;
      setConfig(c => ({ ...c, forecastStartMonth: nextM, forecastStartYear: nextY }));
    }
  }

  function handleSampleData() {
    handleFile(generateSampleCSV(), 'sample_data.csv');
  }

  function handleRun() {
    if (!parsedData) return;
    setLoading(true);
    // Run in next tick so UI can show loading state
    setTimeout(() => {
      try {
        const n = parsedData.monthlyPoints.length;
        let monthlyValues = parsedData.monthlyPoints.map(p => p.volume);

        // Outlier adjustment
        if (config.removeOutlier || config.outlierHandling !== 'ignore') {
          const outlierSet = new Set(parsedData.monthlyOutliers.map(o => o.index));
          monthlyValues = adjustOutliers(monthlyValues, outlierSet, config.outlierHandling);
        }

        const allModels = runAllModels(monthlyValues, config.horizon);

        // Determine selected model
        let selectedModelId = config.model;
        if (config.model === 'auto') {
          // Auto: pick model with best MAPE that is available
          const withMape = allModels.filter(m => m.id !== 'auto' && m.mape !== null && isFinite(m.mape));
          selectedModelId = withMape.length > 0
            ? withMape.reduce((a, b) => (a.mape! < b.mape! ? a : b)).id
            : 'holt';
        }

        const selected = allModels.find(m => m.id === selectedModelId) ?? allModels[0];

        // Build forecast months
        const forecastMonths = generateForecastMonths(config.forecastStartYear, config.forecastStartMonth, config.horizon);
        const monthlyForecast = forecastMonths.map((fm, i) => ({
          ...fm,
          volume: selected.forecasted[i] ?? 0,
        }));

        // Detect payday ratio
        const paydayEffect = parsedData.specialEffects.find(e => e.type === 'payday');
        const dailyForecast = buildDailyForecast(monthlyForecast, parsedData.dowPattern, {
          adjustPayday: config.adjustPayday && !!paydayEffect,
          paydayRatio: paydayEffect?.avgRatio ?? 1.2,
          adjustWeekend: config.adjustWeekend,
        });

        const intervalForecast = buildIntervalForecast(
          dailyForecast,
          parsedData.intervalPattern,
          config.intervalMinutes,
          parsedData.intervalMinutes,
        );

        // Chart data: historical + forecast stitched
        const historicalChart = parsedData.monthlyPoints.map(p => ({
          month: p.label,
          actual: p.volume,
          forecast: null as number | null,
        }));
        // Overlap the last historical point into forecast start for visual continuity
        const forecastChart = monthlyForecast.map((f, i) => ({
          month: f.label,
          actual: i === 0 ? (parsedData.monthlyPoints[n - 1]?.volume ?? null) : null,
          forecast: f.volume,
        }));
        const chartData = [...historicalChart, ...forecastChart];

        // DoW summary
        const DOW_NAMES_LOCAL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const dowSummary = DOW_NAMES_LOCAL.map((dow, i) => ({
          dow,
          share: parsedData.dowPattern[i] / parsedData.dowPattern.reduce((a, b) => a + b, 0),
        }));

        setResults({ allModels, selected, monthlyForecast, dailyForecast, intervalForecast, chartData, dowSummary });
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }, 50);
  }

  return (
    <div className="space-y-5">
      {/* Upload section */}
      {!parsedData ? (
        <div className="space-y-4">
          <UploadZone onFile={handleFile} />
          {parseError && (
            <div className="flex items-start gap-2 px-4 py-3 bg-rose-50 border border-rose-200 rounded-xl text-xs">
              <AlertTriangle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <p className="text-rose-700 font-medium">{parseError}</p>
            </div>
          )}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-gray-100" />
            <span className="text-[9px] font-black uppercase tracking-widest text-neutral-gray">or</span>
            <div className="flex-1 h-px bg-gray-100" />
          </div>
          <button
            onClick={handleSampleData}
            className="w-full flex items-center justify-center gap-2 py-3 border border-dashed border-gray-300 rounded-2xl text-[10px] font-black uppercase tracking-widest text-neutral-gray hover:bg-gray-50 hover:border-gray-400 transition-all"
          >
            <FileText className="w-4 h-4" />
            Use Sample Data (12-month synthetic)
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* File loaded header */}
          <div className="flex items-center justify-between px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span className="text-xs font-black text-emerald-700">{fileName}</span>
              <span className="text-[10px] text-emerald-600">— {parsedData.monthlyPoints.length} months loaded</span>
            </div>
            <button
              onClick={() => { setParsedData(null); setFileName(null); setResults(null); }}
              className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-emerald-100 transition-colors"
            >
              <X className="w-3.5 h-3.5 text-emerald-600" />
            </button>
          </div>

          <ConfigSection
            data={parsedData}
            config={config}
            onConfig={update => setConfig(c => ({ ...c, ...update }))}
            onRun={handleRun}
            loading={loading}
          />

          {results && (
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="h-px flex-1 bg-gray-100" />
                <span className="text-[9px] font-black uppercase tracking-[0.3em] text-neutral-gray">Forecast Results</span>
                <div className="h-px flex-1 bg-gray-100" />
              </div>
              <ResultsSection results={results} data={parsedData} config={config} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
