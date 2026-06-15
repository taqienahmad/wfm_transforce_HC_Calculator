import { useState, useMemo } from "react";
import {
  TrendingUp, BarChart2, Calendar, Plus, Trash2, Download,
  ChevronLeft, ChevronRight, Settings2, RefreshCw,
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceLine, Area, AreaChart,
} from "recharts";

// @ts-ignore
import { staffVoice, staffChat, staffEmail } from "../../lib/wfm.js";
import ForecastVolume from "./ForecastVolume.tsx";

// ── Types ─────────────────────────────────────────────────────────────────────

type ForecastMethod = "moving_avg_3" | "moving_avg_6" | "linear" | "growth_pct";
type Channel = "voice" | "chat" | "whatsapp" | "email";
type ShiftType = "morning" | "afternoon" | "night";

interface HistoricalRow {
  month: string;
  volume: number;
}

interface ForecastedMonth {
  month: string;
  volume: number;
  isForecast: boolean;
}

interface PlanRow {
  month: string;
  volume: number;
  rawFTE: number;
  finalFTE: number;
  isForecast: boolean;
}

interface ChannelPlan {
  channel: Channel;
  label: string;
  aht: number;
  sla: number;
  threshold: number;
  shrinkage: number;
  concurrency: number;
  tatHours: number;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const CHANNEL_META: Record<Channel, { label: string; color: string }> = {
  voice:    { label: "Voice",     color: "#ef4444" },
  chat:     { label: "Live Chat", color: "#3b82f6" },
  whatsapp: { label: "WhatsApp",  color: "#22c55e" },
  email:    { label: "Email",     color: "#f59e0b" },
};

const FORECAST_METHODS: { id: ForecastMethod; label: string; desc: string }[] = [
  { id: "moving_avg_3", label: "Moving Avg 3M",  desc: "Average of last 3 months" },
  { id: "moving_avg_6", label: "Moving Avg 6M",  desc: "Average of last 6 months" },
  { id: "linear",       label: "Linear Trend",   desc: "Least-squares regression" },
  { id: "growth_pct",   label: "% Growth",       desc: "Fixed monthly growth rate" },
];

const SHIFT_COLORS: Record<ShiftType, string> = {
  morning:   "bg-amber-100 text-amber-700 border-amber-200",
  afternoon: "bg-blue-100 text-blue-700 border-blue-200",
  night:     "bg-indigo-100 text-indigo-700 border-indigo-200",
};

// ── Forecast math ─────────────────────────────────────────────────────────────

function buildForecast(
  history: HistoricalRow[],
  method: ForecastMethod,
  horizon: number,
  growthPct: number,
): ForecastedMonth[] {
  const all: ForecastedMonth[] = history.map(r => ({
    month: r.month,
    volume: r.volume,
    isForecast: false,
  }));

  const vols = history.map(r => r.volume).filter(v => v > 0);
  if (vols.length === 0) return all;

  const lastDate = parseMonthLabel(history[history.length - 1]?.month ?? "");

  for (let i = 1; i <= horizon; i++) {
    const d = new Date(lastDate);
    d.setMonth(d.getMonth() + i);
    const label = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;

    let predicted = 0;

    if (method === "moving_avg_3") {
      const window = [...vols, ...all.filter(r => r.isForecast).map(r => r.volume)].slice(-3);
      predicted = window.reduce((a, b) => a + b, 0) / window.length;
    } else if (method === "moving_avg_6") {
      const window = [...vols, ...all.filter(r => r.isForecast).map(r => r.volume)].slice(-6);
      predicted = window.reduce((a, b) => a + b, 0) / window.length;
    } else if (method === "linear") {
      const n = vols.length;
      const sumX = (n * (n - 1)) / 2;
      const sumX2 = ((n - 1) * n * (2 * n - 1)) / 6;
      const sumY = vols.reduce((a, b) => a + b, 0);
      const sumXY = vols.reduce((acc, y, x) => acc + x * y, 0);
      const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
      const intercept = (sumY - slope * sumX) / n;
      predicted = intercept + slope * (n - 1 + i);
    } else {
      const base = all[all.length - 1]?.volume ?? 0;
      predicted = base * (1 + growthPct / 100);
    }

    all.push({ month: label, volume: Math.max(0, Math.round(predicted)), isForecast: true });
  }

  return all;
}

function parseMonthLabel(label: string): Date {
  const parts = label.split(" ");
  const idx = MONTH_NAMES.indexOf(parts[0]);
  const year = parseInt(parts[1] ?? String(new Date().getFullYear()));
  return new Date(isNaN(year) ? new Date().getFullYear() : year, idx < 0 ? 0 : idx, 1);
}

function buildInitialHistory(): HistoricalRow[] {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    return {
      month: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`,
      volume: 0,
    };
  });
}

// ── FTE calculation per month ─────────────────────────────────────────────────

function calcMonthlyFTE(vol: number, plan: ChannelPlan, opsHoursPerDay: number, daysPerMonth: number): { raw: number; final: number } {
  if (vol <= 0) return { raw: 0, final: 0 };
  const dailyVol = vol / daysPerMonth;
  const intervalSec = opsHoursPerDay * 3600;

  // @ts-ignore — wfm.js exports untyped JS functions that accept object params
  let result: { rawAgents: number; finalAgents: number };

  if (plan.channel === "voice") {
    // @ts-ignore
    result = staffVoice({
      volume: dailyVol,
      AHT_sec: plan.aht,
      interval_sec: intervalSec,
      targetSL: plan.sla / 100,
      threshold_sec: plan.threshold,
      shrinkagePct: plan.shrinkage,
    });
  } else if (plan.channel === "email") {
    // @ts-ignore
    result = staffEmail({
      volume: dailyVol,
      AHT_sec: plan.aht,
      interval_sec: intervalSec,
      targetSL: plan.sla / 100,
      TAT_hours: plan.tatHours,
      shrinkagePct: plan.shrinkage,
      concurrency: plan.concurrency,
    });
  } else {
    // @ts-ignore
    result = staffChat({
      volume: dailyVol,
      AHT_sec: plan.aht,
      interval_sec: intervalSec,
      targetSL: plan.sla / 100,
      FRT_sec: plan.threshold,
      shrinkagePct: plan.shrinkage,
      concurrency: plan.concurrency,
    });
  }

  return { raw: result.rawAgents ?? 0, final: result.finalAgents ?? 0 };
}

// ── Small UI helpers ──────────────────────────────────────────────────────────

function TabButton({ active, onClick, icon: Icon, label }: {
  active: boolean; onClick: () => void; icon: React.ElementType; label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
        active ? "bg-black text-white shadow-xl shadow-black/20" : "text-neutral-gray hover:bg-gray-50"
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
    </button>
  );
}

function NumberInput({ value, onChange, min = 0, max, step = 1, className = "" }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; className?: string;
}) {
  return (
    <input
      type="number"
      value={value || ""}
      min={min}
      max={max}
      step={step}
      onChange={e => onChange(parseFloat(e.target.value) || 0)}
      className={`border border-gray-200 rounded-lg px-2 py-1 text-xs font-medium text-black text-right focus:outline-none focus:ring-1 focus:ring-active-red/30 focus:border-active-red/50 ${className}`}
    />
  );
}

function SectionCard({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
      {title && <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray mb-4">{title}</p>}
      {children}
    </div>
  );
}

// ── Custom tooltip for Recharts ───────────────────────────────────────────────

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-100 rounded-xl p-3 shadow-lg text-xs">
      <p className="font-black text-black mb-1">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ color: p.color }} className="font-medium">
          {p.name}: <span className="font-black">{Number(p.value).toLocaleString()}</span>
        </p>
      ))}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB 1 — FORECAST VOLUME
// ══════════════════════════════════════════════════════════════════════════════

function ForecastVolumeTab() {
  const [channel, setChannel] = useState<Channel>("voice");
  const [method, setMethod] = useState<ForecastMethod>("moving_avg_6");
  const [horizon, setHorizon] = useState(3);
  const [growthPct, setGrowthPct] = useState(2);
  const [history, setHistory] = useState<Record<Channel, HistoricalRow[]>>({
    voice:    buildInitialHistory(),
    chat:     buildInitialHistory(),
    whatsapp: buildInitialHistory(),
    email:    buildInitialHistory(),
  });

  const currentHistory = history[channel];

  const forecasted = useMemo(
    () => buildForecast(currentHistory, method, horizon, growthPct),
    [currentHistory, method, horizon, growthPct],
  );

  const chartData = forecasted.map(r => ({
    month:    r.month,
    volume:   r.isForecast ? null : r.volume,
    forecast: r.isForecast ? r.volume : null,
    blended:  r.volume,
  }));

  const histVols = currentHistory.map(r => r.volume).filter(v => v > 0);
  const forecastVols = forecasted.filter(r => r.isForecast).map(r => r.volume);
  const avg = histVols.length ? Math.round(histVols.reduce((a, b) => a + b, 0) / histVols.length) : 0;
  const growth = histVols.length >= 2
    ? (((histVols[histVols.length - 1] - histVols[0]) / (histVols[0] || 1)) * 100).toFixed(1)
    : "–";
  const forecastTotal = forecastVols.reduce((a, b) => a + b, 0);

  function updateVolume(idx: number, val: number) {
    setHistory(prev => ({
      ...prev,
      [channel]: prev[channel].map((r, i) => i === idx ? { ...r, volume: val } : r),
    }));
  }

  function downloadCSV() {
    const rows = forecasted.map(r => `${r.month},${r.volume},${r.isForecast ? "forecast" : "actual"}`);
    const csv = ["Month,Volume,Type", ...rows].join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = `forecast_${channel}.csv`;
    a.click();
  }

  return (
    <div className="space-y-5">
      {/* Controls */}
      <SectionCard title="Configuration">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {/* Channel */}
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray mb-1.5">Channel</p>
            <div className="flex flex-col gap-1">
              {(Object.keys(CHANNEL_META) as Channel[]).map(c => (
                <button
                  key={c}
                  onClick={() => setChannel(c)}
                  className={`text-left px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                    channel === c ? "bg-black text-white" : "text-neutral-gray hover:bg-gray-50 border border-gray-100"
                  }`}
                >
                  {CHANNEL_META[c].label}
                </button>
              ))}
            </div>
          </div>

          {/* Method */}
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray mb-1.5">Method</p>
            <div className="flex flex-col gap-1">
              {FORECAST_METHODS.map(m => (
                <button
                  key={m.id}
                  onClick={() => setMethod(m.id)}
                  title={m.desc}
                  className={`text-left px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                    method === m.id ? "bg-black text-white" : "text-neutral-gray hover:bg-gray-50 border border-gray-100"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Params */}
          <div className="space-y-3">
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray mb-1.5">
                Forecast Horizon
              </p>
              <div className="flex gap-1">
                {[1, 2, 3, 6].map(n => (
                  <button
                    key={n}
                    onClick={() => setHorizon(n)}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${
                      horizon === n ? "bg-black text-white" : "text-neutral-gray hover:bg-gray-50 border border-gray-100"
                    }`}
                  >
                    {n}M
                  </button>
                ))}
              </div>
            </div>
            {method === "growth_pct" && (
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray mb-1.5">
                  Monthly Growth %
                </p>
                <NumberInput value={growthPct} onChange={setGrowthPct} min={-50} step={0.1} className="w-20" />
              </div>
            )}
          </div>

          {/* Summary stats */}
          <div className="space-y-3">
            <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray">Summary</p>
            <StatChip label="Avg Monthly" value={avg.toLocaleString()} />
            <StatChip label="Hist. Growth" value={`${growth}%`} />
            <StatChip label={`Next ${horizon}M Total`} value={forecastTotal.toLocaleString()} color="text-active-red" />
          </div>
        </div>
      </SectionCard>

      {/* Chart */}
      <SectionCard title="Volume Trend & Forecast">
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
            <defs>
              <linearGradient id="grad-actual" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={CHANNEL_META[channel].color} stopOpacity={0.2} />
                <stop offset="95%" stopColor={CHANNEL_META[channel].color} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="grad-forecast" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#a3a3a3" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#a3a3a3" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
            <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#9ca3af" }} />
            <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
            <Tooltip content={<ChartTooltip />} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            <Area
              type="monotone" dataKey="volume" name="Actual"
              stroke={CHANNEL_META[channel].color} fill="url(#grad-actual)"
              strokeWidth={2} connectNulls={false} dot={{ r: 3 }}
            />
            <Area
              type="monotone" dataKey="forecast" name="Forecast"
              stroke="#a3a3a3" fill="url(#grad-forecast)"
              strokeWidth={2} strokeDasharray="5 3" connectNulls={false} dot={{ r: 3 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </SectionCard>

      {/* Historical data input */}
      <SectionCard title="Historical Data Input">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs text-neutral-gray">
            Enter monthly volume for <span className="font-black text-black">{CHANNEL_META[channel].label}</span>
          </p>
          <button
            onClick={downloadCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-[10px] font-black uppercase tracking-widest text-neutral-gray hover:bg-gray-50 transition-all"
          >
            <Download className="w-3 h-3" /> Export CSV
          </button>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          {currentHistory.map((row, i) => (
            <div key={i} className="space-y-1">
              <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray">{row.month}</p>
              <NumberInput
                value={row.volume}
                onChange={v => updateVolume(i, v)}
                className="w-full"
              />
            </div>
          ))}
        </div>

        {/* Forecast rows preview */}
        {forecastVols.length > 0 && (
          <div className="mt-4 pt-4 border-t border-dashed border-gray-100">
            <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray mb-2">
              Forecasted Values
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
              {forecasted.filter(r => r.isForecast).map((row, i) => (
                <div key={i} className="space-y-1">
                  <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray/70">{row.month}</p>
                  <div className="border border-dashed border-gray-200 rounded-lg px-2 py-1 text-xs font-black text-neutral-gray bg-gray-50 text-right">
                    {row.volume.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

function StatChip({ label, value, color = "text-black" }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-gray-50 rounded-xl px-3 py-2">
      <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray">{label}</p>
      <p className={`text-sm font-black ${color}`}>{value}</p>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB 2 — PLANNING SCHEDULE
// ══════════════════════════════════════════════════════════════════════════════

const DEFAULT_PLANS: ChannelPlan[] = [
  { channel: "voice",    label: "Voice",     aht: 240, sla: 80, threshold: 20, shrinkage: 25, concurrency: 1, tatHours: 4  },
  { channel: "chat",     label: "Live Chat", aht: 600, sla: 80, threshold: 30, shrinkage: 25, concurrency: 3, tatHours: 4  },
  { channel: "whatsapp", label: "WhatsApp",  aht: 480, sla: 80, threshold: 60, shrinkage: 25, concurrency: 4, tatHours: 4  },
  { channel: "email",    label: "Email",     aht: 300, sla: 80, threshold: 60, shrinkage: 25, concurrency: 5, tatHours: 24 },
];

function PlanningScheduleTab() {
  const [plans, setPlans] = useState<ChannelPlan[]>(DEFAULT_PLANS);
  const [opsHours, setOpsHours] = useState(8);
  const [daysPerMonth, setDaysPerMonth] = useState(22);
  const [horizon, setHorizon] = useState(3);
  const [baseVolumes, setBaseVolumes] = useState<Record<Channel, number>>({
    voice: 12000, chat: 8000, whatsapp: 5000, email: 3000,
  });
  const [growthPct, setGrowthPct] = useState(5);
  const [activeChannel, setActiveChannel] = useState<Channel>("voice");

  const plan = plans.find(p => p.channel === activeChannel)!;

  function updatePlan(key: keyof ChannelPlan, val: number) {
    setPlans(prev => prev.map(p => p.channel === activeChannel ? { ...p, [key]: val } : p));
  }

  const planRows: PlanRow[] = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 + horizon }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const isForecast = i >= 6;
      const base = baseVolumes[activeChannel];
      const growthFactor = isForecast ? Math.pow(1 + growthPct / 100, i - 5) : Math.pow(1 + growthPct / 100, Math.max(0, i - 5));
      const vol = isForecast ? Math.round(base * growthFactor) : Math.round(base * (0.85 + Math.random() * 0.3));
      const { raw, final } = calcMonthlyFTE(vol, plan, opsHours, daysPerMonth);
      return {
        month:      `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`,
        volume:     vol,
        rawFTE:     raw,
        finalFTE:   final,
        isForecast,
      };
    });
  }, [plans, opsHours, daysPerMonth, horizon, baseVolumes, growthPct, activeChannel]);

  const maxFTE = Math.max(...planRows.map(r => r.finalFTE), 1);

  function downloadCSV() {
    const rows = planRows.map(r => `${r.month},${r.volume},${r.rawFTE},${r.finalFTE},${r.isForecast ? "forecast" : "actual"}`);
    const csv = ["Month,Volume,Raw FTE,Final FTE,Type", ...rows].join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = `planning_schedule_${activeChannel}.csv`;
    a.click();
  }

  return (
    <div className="space-y-5">
      {/* Channel selector */}
      <div className="flex items-center gap-2 p-1 bg-white border border-gray-100 rounded-2xl shadow-sm w-fit">
        <span className="text-[9px] font-black uppercase tracking-widest text-neutral-gray px-3">Channel:</span>
        <div className="w-px h-4 bg-gray-100" />
        {plans.map(p => (
          <button
            key={p.channel}
            onClick={() => setActiveChannel(p.channel)}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
              activeChannel === p.channel
                ? "bg-black text-white shadow-xl shadow-black/20"
                : "text-neutral-gray hover:bg-gray-50"
            }`}
          >
            {CHANNEL_META[p.channel].label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Parameters */}
        <SectionCard title="Channel Parameters">
          <div className="space-y-3">
            <ParamRow label="Base Monthly Volume" hint="contacts/month">
              <NumberInput value={baseVolumes[activeChannel]} onChange={v => setBaseVolumes(prev => ({ ...prev, [activeChannel]: v }))} className="w-24" />
            </ParamRow>
            <ParamRow label="Monthly Growth %" hint="%">
              <NumberInput value={growthPct} onChange={setGrowthPct} step={0.1} className="w-20" />
            </ParamRow>
            <div className="border-t border-gray-100 pt-3 mt-1" />
            <ParamRow label="AHT" hint="seconds">
              <NumberInput value={plan.aht} onChange={v => updatePlan("aht", v)} className="w-20" />
            </ParamRow>
            <ParamRow label="SLA Target" hint="%">
              <NumberInput value={plan.sla} onChange={v => updatePlan("sla", v)} min={1} className="w-20" />
            </ParamRow>
            {activeChannel === "email" ? (
              <ParamRow label="TAT" hint="hours">
                <NumberInput value={plan.tatHours} onChange={v => updatePlan("tatHours", v)} className="w-20" />
              </ParamRow>
            ) : (
              <ParamRow label="SLA Threshold" hint="seconds">
                <NumberInput value={plan.threshold} onChange={v => updatePlan("threshold", v)} className="w-20" />
              </ParamRow>
            )}
            {activeChannel !== "voice" && (
              <ParamRow label="Concurrency" hint="chats/agent">
                <NumberInput value={plan.concurrency} onChange={v => updatePlan("concurrency", v)} min={1} className="w-20" />
              </ParamRow>
            )}
            <ParamRow label="Shrinkage" hint="%">
              <NumberInput value={plan.shrinkage} onChange={v => updatePlan("shrinkage", v)} className="w-20" />
            </ParamRow>
            <div className="border-t border-gray-100 pt-3 mt-1" />
            <ParamRow label="Ops Hours/Day" hint="hrs">
              <NumberInput value={opsHours} onChange={setOpsHours} min={1} max={24} className="w-20" />
            </ParamRow>
            <ParamRow label="Working Days/Month" hint="days">
              <NumberInput value={daysPerMonth} onChange={setDaysPerMonth} min={1} max={31} className="w-20" />
            </ParamRow>
            <ParamRow label="Forecast Horizon" hint="months">
              <div className="flex gap-1">
                {[1, 2, 3, 6].map(n => (
                  <button key={n} onClick={() => setHorizon(n)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                      horizon === n ? "bg-black text-white" : "text-neutral-gray border border-gray-100 hover:bg-gray-50"
                    }`}
                  >{n}M</button>
                ))}
              </div>
            </ParamRow>
          </div>
        </SectionCard>

        {/* Chart */}
        <div className="lg:col-span-2 space-y-4">
          <SectionCard title="FTE Requirement — Monthly">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={planRows} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 9, fill: "#9ca3af" }} />
                <YAxis tick={{ fontSize: 9, fill: "#9ca3af" }} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="finalFTE" name="Final FTE (incl. shrinkage)"
                  fill={CHANNEL_META[activeChannel].color}
                  radius={[4, 4, 0, 0]}
                  fillOpacity={0.85}
                />
                <Bar dataKey="rawFTE" name="Raw FTE"
                  fill={CHANNEL_META[activeChannel].color}
                  radius={[4, 4, 0, 0]}
                  fillOpacity={0.35}
                />
              </BarChart>
            </ResponsiveContainer>
          </SectionCard>

          {/* Table */}
          <SectionCard>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray">Staffing Plan Table</p>
              <button onClick={downloadCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-[10px] font-black uppercase tracking-widest text-neutral-gray hover:bg-gray-50 transition-all"
              >
                <Download className="w-3 h-3" /> Export
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-100">
                    {["Month", "Volume", "Raw FTE", "Final FTE", "Utilization"].map(h => (
                      <th key={h} className="text-left py-2 px-2 text-[9px] font-black uppercase tracking-widest text-neutral-gray">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {planRows.map((r, i) => (
                    <tr key={i} className={`border-b border-gray-50 transition-colors hover:bg-gray-50/50 ${r.isForecast ? "opacity-70" : ""}`}>
                      <td className="py-2 px-2 font-black text-black">
                        {r.month}
                        {r.isForecast && (
                          <span className="ml-1.5 text-[8px] font-black uppercase tracking-widest text-neutral-gray bg-gray-100 px-1.5 py-0.5 rounded">fcst</span>
                        )}
                      </td>
                      <td className="py-2 px-2 font-medium text-neutral-gray">{r.volume.toLocaleString()}</td>
                      <td className="py-2 px-2 font-medium text-neutral-gray">{r.rawFTE}</td>
                      <td className="py-2 px-2 font-black text-black">{r.finalFTE}</td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-gray-100 rounded-full h-1.5 max-w-[60px]">
                            <div
                              className="h-1.5 rounded-full transition-all"
                              style={{
                                width: `${Math.min(100, (r.finalFTE / maxFTE) * 100)}%`,
                                backgroundColor: CHANNEL_META[activeChannel].color,
                              }}
                            />
                          </div>
                          <span className="text-[9px] font-black text-neutral-gray w-8">
                            {maxFTE > 0 ? Math.round((r.finalFTE / maxFTE) * 100) : 0}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function ParamRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div>
        <p className="text-xs font-medium text-black">{label}</p>
        {hint && <p className="text-[9px] text-neutral-gray">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB 3 — VIEW SCHEDULE
// ══════════════════════════════════════════════════════════════════════════════

function ViewScheduleTab() {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [activeShift, setActiveShift] = useState<ShiftType | "all">("all");

  const SHIFT_DEFS: { id: ShiftType; label: string; start: string; end: string; ratio: number }[] = [
    { id: "morning",   label: "Morning",   start: "07:00", end: "15:00", ratio: 0.45 },
    { id: "afternoon", label: "Afternoon", start: "15:00", end: "23:00", ratio: 0.40 },
    { id: "night",     label: "Night",     start: "23:00", end: "07:00", ratio: 0.15 },
  ];

  const monthName = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  }

  function getDayData(day: number) {
    const date = new Date(viewYear, viewMonth, day);
    const dow = date.getDay();
    const isWeekend = dow === 0 || dow === 6;
    if (isWeekend) return null;

    const seed = day * 7 + viewMonth * 31 + viewYear;
    const base = 8 + (seed % 8);
    return {
      total: base,
      morning:   Math.round(base * SHIFT_DEFS[0].ratio),
      afternoon: Math.round(base * SHIFT_DEFS[1].ratio),
      night:     Math.round(base * SHIFT_DEFS[2].ratio),
    };
  }

  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const totalStaff = Array.from({ length: daysInMonth }, (_, i) => getDayData(i + 1))
    .filter(Boolean)
    .reduce((acc, d) => acc + (d?.total ?? 0), 0);

  const workingDays = Array.from({ length: daysInMonth }, (_, i) => {
    const dow = new Date(viewYear, viewMonth, i + 1).getDay();
    return dow !== 0 && dow !== 6;
  }).filter(Boolean).length;

  const barData = SHIFT_DEFS.map(s => ({
    shift: s.label,
    agents: Array.from({ length: daysInMonth }, (_, i) => {
      const d = getDayData(i + 1);
      return d ? d[s.id] : 0;
    }).reduce((a, b) => a + b, 0),
  }));

  return (
    <div className="space-y-5">
      {/* Header controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={prevMonth}
            className="w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 hover:bg-gray-50 text-neutral-gray transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-base font-black text-black min-w-[140px] text-center">{monthName}</span>
          <button onClick={nextMonth}
            className="w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 hover:bg-gray-50 text-neutral-gray transition-all"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Shift filter */}
        <div className="flex items-center gap-1 p-1 bg-white border border-gray-100 rounded-xl">
          <button onClick={() => setActiveShift("all")}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
              activeShift === "all" ? "bg-black text-white" : "text-neutral-gray hover:bg-gray-50"
            }`}
          >All</button>
          {SHIFT_DEFS.map(s => (
            <button key={s.id} onClick={() => setActiveShift(s.id)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                activeShift === s.id ? "bg-black text-white" : "text-neutral-gray hover:bg-gray-50"
              }`}
            >{s.label}</button>
          ))}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatChip label="Working Days" value={String(workingDays)} />
        <StatChip label="Total Agent-Days" value={totalStaff.toLocaleString()} />
        <StatChip label="Avg/Day" value={workingDays ? String(Math.round(totalStaff / workingDays)) : "–"} />
        <StatChip label="Peak Day" value={
          String(Math.max(...Array.from({ length: daysInMonth }, (_, i) => getDayData(i + 1)?.total ?? 0)))
        } color="text-active-red" />
      </div>

      {/* Calendar grid */}
      <SectionCard title="Monthly Schedule View">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 mb-1">
          {weekdays.map(d => (
            <div key={d} className="text-[9px] font-black uppercase tracking-widest text-neutral-gray text-center py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {/* Empty cells for first week offset */}
          {Array.from({ length: firstDay }, (_, i) => (
            <div key={`empty-${i}`} className="aspect-square" />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const data = getDayData(day);
            const isToday = day === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear();
            const dow = new Date(viewYear, viewMonth, day).getDay();
            const isWeekend = dow === 0 || dow === 6;

            const displayCount = data
              ? (activeShift === "all" ? data.total : data[activeShift as ShiftType])
              : 0;

            return (
              <div
                key={day}
                className={`rounded-xl p-1.5 min-h-[56px] flex flex-col transition-all ${
                  isToday
                    ? "bg-active-red/5 border border-active-red/20"
                    : isWeekend
                    ? "bg-gray-50/50"
                    : "bg-white border border-gray-100 hover:border-gray-200"
                }`}
              >
                <span className={`text-[10px] font-black ${
                  isToday ? "text-active-red" : isWeekend ? "text-gray-300" : "text-black"
                }`}>
                  {day}
                </span>
                {data && (
                  <div className="flex-1 flex flex-col justify-end gap-0.5 mt-1">
                    {activeShift === "all" ? (
                      SHIFT_DEFS.map(s => (
                        <div key={s.id} className={`flex items-center justify-between px-1 py-0.5 rounded text-[8px] font-black border ${SHIFT_COLORS[s.id]}`}>
                          <span className="truncate">{s.label.slice(0, 3)}</span>
                          <span>{data[s.id]}</span>
                        </div>
                      ))
                    ) : (
                      <div className={`flex items-center justify-between px-1 py-0.5 rounded text-[9px] font-black border ${SHIFT_COLORS[activeShift as ShiftType]}`}>
                        <span>{SHIFT_DEFS.find(s => s.id === activeShift)?.label.slice(0, 3)}</span>
                        <span>{displayCount}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </SectionCard>

      {/* Shift distribution chart */}
      <SectionCard title="Shift Distribution — Total Agent-Days">
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={barData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" vertical={false} />
            <XAxis dataKey="shift" tick={{ fontSize: 11, fill: "#9ca3af" }} />
            <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="agents" name="Agent-Days" radius={[6, 6, 0, 0]}>
              {barData.map((_, i) => (
                <rect key={i} fill={["#f59e0b", "#3b82f6", "#6366f1"][i]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </SectionCard>

      {/* Shift legend */}
      <SectionCard title="Shift Schedule Reference">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SHIFT_DEFS.map(s => (
            <div key={s.id} className={`flex items-center gap-3 p-3 rounded-xl border ${SHIFT_COLORS[s.id]}`}>
              <div className="flex-1">
                <p className="text-xs font-black">{s.label}</p>
                <p className="text-[10px] font-medium opacity-70">{s.start} – {s.end}</p>
              </div>
              <div className="text-right">
                <p className="text-[9px] font-black uppercase tracking-widest opacity-70">Ratio</p>
                <p className="text-sm font-black">{Math.round(s.ratio * 100)}%</p>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════

type ForecastingTab = "forecast-volume" | "planning-schedule" | "view-schedule";

const TABS: { id: ForecastingTab; label: string; icon: React.ElementType }[] = [
  { id: "forecast-volume",   label: "Forecast Volume",   icon: TrendingUp },
  { id: "planning-schedule", label: "Planning Schedule", icon: BarChart2  },
  { id: "view-schedule",     label: "View Schedule",     icon: Calendar   },
];

export default function Forecasting() {
  const [activeTab, setActiveTab] = useState<ForecastingTab>("forecast-volume");

  return (
    <div className="space-y-5">
      {/* Tab switcher */}
      <div className="flex items-center gap-2 p-1 bg-white border border-gray-100 rounded-2xl shadow-sm w-fit">
        {TABS.map(t => (
          <TabButton
            key={t.id}
            active={activeTab === t.id}
            onClick={() => setActiveTab(t.id)}
            icon={t.icon}
            label={t.label}
          />
        ))}
      </div>

      {activeTab === "forecast-volume"   && <ForecastVolume />}
      {activeTab === "planning-schedule" && <PlanningScheduleTab />}
      {activeTab === "view-schedule"     && <ViewScheduleTab />}
    </div>
  );
}
