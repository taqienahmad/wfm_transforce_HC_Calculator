// @ts-nocheck
import { useState, useMemo } from "react";

// ── Disposition definitions ───────────────────────────────────
const DISPOSITION_GROUPS = {
  connected: {
    label: "Connected",
    color: "#15803d",
    bg: "#f0fdf4",
    items: [
      { id:"success",     label:"Success Call",      defaultAht:8,   defaultRate:5,  remark:"Longer discussion, data confirmation" },
      { id:"callback",    label:"Callback",          defaultAht:3,   defaultRate:8,  remark:"Brief conversation + note scheduling" },
      { id:"not_success", label:"Not Success",       defaultAht:2,   defaultRate:5,  remark:"Short refusal after short intro" },
      { id:"reject_c",    label:"Reject",            defaultAht:1.5, defaultRate:5,  remark:"Customer answers but declines quickly" },
      { id:"reschedule",  label:"Reschedule",        defaultAht:4,   defaultRate:5,  remark:"Customer negotiation for next call" },
      { id:"wrong_num",   label:"Wrong Number",      defaultAht:1,   defaultRate:2,  remark:"Verification ends fast" },
    ],
  },
  not_connected: {
    label: "Not Connected",
    color: "#b91c1c",
    bg: "#fef2f2",
    items: [
      { id:"busy",        label:"Busy",              defaultAht:0.3, defaultRate:10, remark:"Quick detection of busy tone" },
      { id:"cant_locate", label:"Can't be Located",  defaultAht:0.8, defaultRate:3,  remark:"Short call, basic verification" },
      { id:"invalid",     label:"Invalid Number",    defaultAht:0.1, defaultRate:5,  remark:"System rejects immediately" },
      { id:"mailbox",     label:"Mailbox",           defaultAht:0.8, defaultRate:8,  remark:"Leave message or quick note" },
      { id:"moved",       label:"Moved",             defaultAht:0.5, defaultRate:3,  remark:"Customer no longer reachable" },
      { id:"no_answer",   label:"No Answer",         defaultAht:0.5, defaultRate:25, remark:"Ring tone only + disposition" },
      { id:"not_active",  label:"Not Active",        defaultAht:0.2, defaultRate:5,  remark:"Quick disconnection tone" },
      { id:"reject_nc",   label:"Reject (NC)",       defaultAht:0.3, defaultRate:3,  remark:"Customer rejects call" },
    ],
  },
};

// Flatten all dispositions for easy access
const ALL_DISPOSITIONS = [
  ...DISPOSITION_GROUPS.connected.items.map(d => ({ ...d, group:"connected" })),
  ...DISPOSITION_GROUPS.not_connected.items.map(d => ({ ...d, group:"not_connected" })),
];

function defaultDispositions() {
  return Object.fromEntries(
    ALL_DISPOSITIONS.map(d => [d.id, { rate: d.defaultRate, aht: d.defaultAht }])
  );
}

// ── Disposition-weighted calculation ──────────────────────────
function calcDispositionMetrics(dispositions) {
  let totalRate = 0, weightedAhtAll = 0;
  let connectedRate = 0, connectedWeightedAht = 0;
  let notConnectedRate = 0, notConnectedWeightedAht = 0;

  ALL_DISPOSITIONS.forEach(d => {
    const v    = dispositions[d.id] ?? { rate: d.defaultRate, aht: d.defaultAht };
    const rate = +v.rate || 0;
    const aht  = +v.aht  || 0;
    totalRate       += rate;
    weightedAhtAll  += rate * aht;
    if (d.group === "connected") {
      connectedRate           += rate;
      connectedWeightedAht    += rate * aht;
    } else {
      notConnectedRate        += rate;
      notConnectedWeightedAht += rate * aht;
    }
  });

  // weightedAhtPerAttempt: avg time per dial attempt (ALL outcomes) — used in Disposition Mode
  const weightedAhtPerAttempt = totalRate > 0 ? weightedAhtAll / totalRate : 0;

  // connectedOnlyAht: avg AHT per SUCCESSFUL contact only — used when syncing to Simple Mode
  // Simple Mode adds 0.5 min for failed dials separately, so AHT must NOT include not-connected time
  const connectedOnlyAht = connectedRate > 0 ? connectedWeightedAht / connectedRate : 0;

  // avg not-connected time per failed dial (for display/comparison)
  const avgNotConnectedAht = notConnectedRate > 0 ? notConnectedWeightedAht / notConnectedRate : FAILED_DIAL_MIN;

  return {
    totalRate,
    weightedAhtPerAttempt,   // Disposition Mode uses this
    connectedOnlyAht,        // Simple Mode sync uses this (AHT for connected calls only)
    avgNotConnectedAht,      // avg not-connected AHT (vs Simple Mode's flat 0.5 min)
    connectedRate,
    notConnectedRate,
    totalRateOk: Math.abs(totalRate - 100) < 1,
    // Legacy alias
    weightedAht: weightedAhtPerAttempt,
  };
}

// ── Constants ─────────────────────────────────────────────────
const CAMPAIGN_TYPES = [
  "Collection", "Telemarketing", "Telesales",
  "Survey", "Reminder", "Verification", "Retention",
];

const WORK_PATTERNS = {
  "5x2":    { label: "5×2 (Senin–Jumat)", workDays: 5, maxWeekH: 40 },
  "6x1":    { label: "6×1 (Senin–Sabtu)", workDays: 6, maxWeekH: 40 },
  "4x2":    { label: "4×2 (4 hari kerja)", workDays: 4, maxWeekH: 40 },
  "custom": { label: "Custom",             workDays: null, maxWeekH: 40 },
};

// actualContactRate = CR historis yang biasanya dicapai
// targetContactRate = CR yang ingin dicapai (lebih optimistis)
const CAMPAIGN_DEFAULTS = {
  "Collection":   { aht: 4,  attempts: 3,  actualContactRate: 20, targetContactRate: 30, occupancy: 85, shrinkage: 20 },
  "Telemarketing":{ aht: 6,  attempts: 4,  actualContactRate: 25, targetContactRate: 35, occupancy: 80, shrinkage: 25 },
  "Telesales":    { aht: 8,  attempts: 3,  actualContactRate: 30, targetContactRate: 40, occupancy: 82, shrinkage: 22 },
  "Survey":       { aht: 12, attempts: 5,  actualContactRate: 35, targetContactRate: 50, occupancy: 75, shrinkage: 20 },
  "Reminder":     { aht: 2,  attempts: 2,  actualContactRate: 45, targetContactRate: 60, occupancy: 85, shrinkage: 20 },
  "Verification": { aht: 3,  attempts: 2,  actualContactRate: 55, targetContactRate: 70, occupancy: 85, shrinkage: 18 },
  "Retention":    { aht: 10, attempts: 3,  actualContactRate: 40, targetContactRate: 55, occupancy: 80, shrinkage: 22 },
};

const CAMPAIGN_ICONS = {
  "Collection": "💳", "Telemarketing": "📈", "Telesales": "🛒",
  "Survey": "📊", "Reminder": "⏰", "Verification": "✅", "Retention": "🤝",
};

// ── Calculation engine ────────────────────────────────────────
//
// BUSINESS LOGIC YANG BENAR:
//   Volume = jumlah RECORDS/ACCOUNTS dalam list yang harus dikerjakan
//   Attempts = jumlah percobaan dial per account
//   CR = % dial yang berhasil tersambung (contact)
//
//   Connected Calls = Volume × Attempts × CR          → menghasilkan TALK TIME (AHT)
//   Failed Dials    = Volume × Attempts × (1 − CR)    → tetap butuh waktu (ring + disposisi)
//
//   CR LEBIH TINGGI → lebih banyak connected calls → lebih banyak AHT → LEBIH BANYAK AGEN
//   CR LEBIH RENDAH → lebih banyak failed dials → wasted time tapi tetap butuh agen
//
//   UNTUK MENCAPAI TARGET CR LEBIH TINGGI:
//   → Perlu lebih banyak Attempts per account (hubungi di jam berbeda, dll)
//   → Suggested Attempts ≈ actualAttempts × (targetCR / actualCR)
//
const FAILED_DIAL_MIN = 0.5; // menit per dial gagal (ring ~30dtk + disposisi) — industry standard

function calcScenario(p, cr, attemptsOverride) {
  const {
    forecastVolume, completionDays, aht,
    occupancy, shrinkage, weeklyHours, workDays,
  } = p;

  const attempts = attemptsOverride || p.attempts || 3;
  if (!forecastVolume || !completionDays || !aht || !workDays) return null;

  const crDec          = (cr || 30) / 100;
  const totalDials     = forecastVolume * attempts;
  const connectedCalls = totalDials * crDec;                                // panggilan tersambung
  const failedDials    = totalDials * (1 - crDec);                         // panggilan tidak tersambung

  // Total workload = AHT dari kontak berhasil + waktu dial gagal (ring+disposisi)
  const workloadMins   = (connectedCalls * aht) + (failedDials * FAILED_DIAL_MIN);  // Step 1
  const dailyWorkload  = workloadMins / completionDays;                              // Step 2
  const dailyHours     = (weeklyHours || 40) / (workDays || 5);
  const productiveMins = dailyHours * 60 * ((occupancy || 80) / 100);               // Step 3
  const rawFTE         = dailyWorkload / productiveMins;                             // Step 4
  const fteRequired    = rawFTE / (1 - (shrinkage || 0) / 100);                     // Step 5

  const utilization = (dailyWorkload / (fteRequired * dailyHours * 60)) * 100;

  return {
    cr, attempts, totalDials, connectedCalls, failedDials, workloadMins,
    dailyWorkload, dailyHours, productiveMins, rawFTE,
    fteRequired: Math.ceil(fteRequired * 100) / 100,
    fteRequiredCeil: Math.ceil(fteRequired),
    utilization: Math.min(100, utilization),
  };
}

// Hitung saran Attempts untuk mencapai target CR
// Logika: untuk CR lebih tinggi perlu lebih banyak percobaan (hubungi di waktu berbeda)
function suggestAttempts(actualAttempts, actualCR, targetCR) {
  if (!targetCR || targetCR <= actualCR) return actualAttempts;
  return Math.ceil(actualAttempts * (targetCR / actualCR));
}

function calculate(p) {
  const recAttempts = suggestAttempts(p.attempts, p.actualContactRate, p.targetContactRate);
  const actual = calcScenario(p, p.actualContactRate, p.attempts);
  const target = (p.targetContactRate && p.targetContactRate !== p.actualContactRate)
    ? calcScenario(p, p.targetContactRate, recAttempts)
    : null;
  return actual ? { actual, target, suggestedAttempts: recAttempts } : null;
}

// ── Disposition-based calculation ─────────────────────────────
// More accurate: each disposition has its own AHT
// Weighted AHT per attempt = Σ(rate_i × AHT_i) / 100
// Contact Rate is DERIVED from connected dispositions (not manually entered)
function calcDispositionFTE(p, dm) {
  const { forecastVolume, completionDays, attempts, occupancy, shrinkage, weeklyHours, workDays } = p;
  if (!forecastVolume || !completionDays || !attempts || !workDays) return null;

  // Weighted AHT per dial attempt (accounts for ALL possible outcomes)
  const wAht = dm.weightedAht;
  if (!wAht) return null;

  const totalDials     = forecastVolume * attempts;
  // Workload = every attempt takes weighted_AHT on average
  // (no need to separate connected/not-connected; weighting already accounts for it)
  const workloadMins   = totalDials * wAht;
  const dailyWorkload  = workloadMins / completionDays;
  const dailyHours     = (weeklyHours || 40) / (workDays || 5);
  const productiveMins = dailyHours * 60 * ((occupancy || 80) / 100);
  const rawFTE         = dailyWorkload / productiveMins;
  const fteRequired    = rawFTE / (1 - (shrinkage || 0) / 100);
  const utilization    = (dailyWorkload / (fteRequired * dailyHours * 60)) * 100;

  return {
    totalDials, workloadMins, dailyWorkload,
    dailyHours, productiveMins, rawFTE, wAht,
    fteRequired: Math.ceil(fteRequired * 100) / 100,
    fteRequiredCeil: Math.ceil(fteRequired),
    utilization: Math.min(100, utilization),
    contactRate: dm.connectedRate,
  };
}

// ── Helpers ───────────────────────────────────────────────────
const fmtN  = n => n == null ? "—" : (+n).toLocaleString("id-ID", { maximumFractionDigits: 2 });
const fmtI  = n => n == null ? "—" : Math.ceil(n).toLocaleString("id-ID");
const fmtP  = n => n == null ? "—" : (+n).toFixed(1) + "%";

// ── CSS ───────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=JetBrains+Mono:wght@400;500;700&family=Manrope:wght@400;500;600;700;800&display=swap');
.ofc-app *{box-sizing:border-box;margin:0;padding:0}
::-webkit-scrollbar{width:5px;height:5px}
::-webkit-scrollbar-track{background:#f1f1f1}
::-webkit-scrollbar-thumb{background:#d1d5db;border-radius:99px}
.ofc-app{font-family:'Manrope',sans-serif;background:#f4f4f5;flex:1;height:100%;display:flex;flex-direction:column;color:#1a1a1a;overflow:hidden}

/* Layout */
.ofc-body{display:flex;flex:1;overflow:hidden;min-height:0}
.ofc-left{width:300px;flex-shrink:0;overflow-y:auto;background:#fafafa;border-right:1px solid #e5e7eb;display:flex;flex-direction:column}
.ofc-right{flex:1;overflow-y:auto;padding:20px;background:#f4f4f5}

/* Accordion sections */
.ofc-acc-hdr{display:flex;align-items:center;gap:8px;padding:10px 14px;cursor:pointer;user-select:none;border-bottom:1px solid #e5e7eb;background:#fff;transition:background .15s}
.ofc-acc-hdr:hover{background:#fef2f2}
.ofc-acc-icon{font-size:13px;width:24px;height:24px;border-radius:6px;background:rgba(153,27,27,.1);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ofc-acc-title{font-family:'Manrope',sans-serif;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;color:#374151;flex:1}
.ofc-acc-badge{font-family:'JetBrains Mono',monospace;font-size:9px;padding:2px 7px;border-radius:99px;font-weight:700}
.ofc-acc-badge.ok{background:rgba(21,128,61,.1);color:#15803d}
.ofc-acc-badge.partial{background:rgba(153,27,27,.08);color:#991b1b}
.ofc-acc-chevron{font-size:10px;color:#9ca3af;transition:transform .2s;flex-shrink:0}
.ofc-acc-body{padding:10px 14px;background:#fff;border-bottom:1px solid #f3f4f6}

/* Compact form rows */
.ofc-row{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.ofc-row:last-child{margin-bottom:0}
.ofc-lbl{font-family:'Manrope',sans-serif;font-size:11px;font-weight:700;color:#6b7280;flex-shrink:0;width:72px}
.ofc-lbl-wide{width:90px}
.ofc-inp{flex:1;border:1.5px solid #e5e7eb;border-radius:7px;padding:6px 8px;font-family:'Manrope',sans-serif;font-size:12px;font-weight:500;background:#f9fafb;color:#1a1a1a;outline:none;transition:border-color .2s;min-width:0}
.ofc-inp:focus{border-color:#991b1b;background:#fff}
.ofc-inp::placeholder{color:#d1d5db;font-weight:400}
.ofc-inp-full{width:100%;border:1.5px solid #e5e7eb;border-radius:7px;padding:6px 8px;font-family:'Manrope',sans-serif;font-size:12px;font-weight:500;background:#f9fafb;color:#1a1a1a;outline:none;transition:border-color .2s;box-sizing:border-box}
.ofc-inp-full:focus{border-color:#991b1b;background:#fff}
.ofc-unit{font-family:'Manrope',sans-serif;font-size:10px;color:#9ca3af;white-space:nowrap;flex-shrink:0}

/* Compact slider */
.ofc-sl-wrap{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.ofc-sl{width:100%;-webkit-appearance:none;height:3px;border-radius:99px;background:#e5e7eb;outline:none;cursor:pointer}
.ofc-sl::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:#991b1b;cursor:pointer;box-shadow:0 1px 3px rgba(153,27,27,.4)}
.ofc-sl-val{font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;color:#991b1b;flex-shrink:0;min-width:32px;text-align:right}

/* Pattern chips compact */
.ofc-pat-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;flex:1}
.ofc-pat{padding:5px 3px;border-radius:6px;border:1.5px solid #e5e7eb;background:#f9fafb;cursor:pointer;text-align:center;transition:all .15s;font-family:'Manrope',sans-serif;font-size:10px;font-weight:700;color:#6b7280}
.ofc-pat.active{border-color:#991b1b;background:rgba(153,27,27,.07);color:#991b1b}

/* Calc button */
.ofc-calc-btn{width:100%;padding:11px;background:linear-gradient(135deg,#7f1d1d,#b91c1c);border:none;border-radius:9px;color:#fff;font-family:'Manrope',sans-serif;font-size:13px;font-weight:800;cursor:pointer;transition:all .2s;box-shadow:0 3px 10px rgba(153,27,27,.35)}
.ofc-calc-btn:hover{transform:translateY(-1px);box-shadow:0 5px 16px rgba(153,27,27,.45)}

/* Disposition compact */
.ofc-disp-row{display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid #fafafa}
.ofc-disp-name{font-family:'Manrope',sans-serif;font-size:11px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ofc-disp-inp{width:52px;border:1px solid #e5e7eb;border-radius:5px;padding:3px 6px;text-align:right;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:600;background:#fafafa;outline:none;color:#374151}
.ofc-disp-inp:focus{border-color:#991b1b;background:#fff}

/* Right panel */
.ofc-hero{background:linear-gradient(135deg,#7f1d1d,#991b1b,#b91c1c);border-radius:18px;padding:24px 28px;color:#fff;margin-bottom:18px;position:relative;overflow:hidden;box-shadow:0 8px 32px rgba(153,27,27,.3)}
.ofc-hero::before{content:'';position:absolute;top:-60px;right:-60px;width:220px;height:220px;background:rgba(255,255,255,.07);border-radius:50%}
.ofc-hero::after{content:'';position:absolute;bottom:-40px;left:40px;width:160px;height:160px;background:rgba(255,255,255,.05);border-radius:50%}
.ofc-hero-fte{font-family:'Syne',sans-serif;font-weight:800;font-size:64px;line-height:1;color:#fff;position:relative}
.ofc-hero-label{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;opacity:.7;margin-bottom:8px}

/* Formula steps */
.ofc-steps{display:flex;flex-direction:column;gap:10px;margin-bottom:18px}
.ofc-step{background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:14px 16px;display:flex;gap:14px;align-items:flex-start;box-shadow:0 1px 4px rgba(0,0,0,.04)}
.ofc-step-num{width:32px;height:32px;border-radius:10px;background:rgba(153,27,27,.08);border:1px solid rgba(153,27,27,.2);display:flex;align-items:center;justify-content:center;font-family:'Syne',sans-serif;font-weight:800;font-size:14px;color:#991b1b;flex-shrink:0}
.ofc-step-formula{font-family:'JetBrains Mono',monospace;font-size:11px;color:#6b7280;margin-top:3px;line-height:1.6}
.ofc-step-result{font-family:'JetBrains Mono',monospace;font-weight:700;font-size:16px;color:#991b1b;margin-top:4px}
.ofc-step-label{font-family:'Manrope',sans-serif;font-size:12px;font-weight:700;color:#1a1a1a}

/* Metrics grid */
.ofc-metrics{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-bottom:18px}
.ofc-metric{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:12px 14px;box-shadow:0 1px 3px rgba(0,0,0,.04)}
.ofc-metric-val{font-family:'JetBrains Mono',monospace;font-size:20px;font-weight:700;line-height:1;margin-bottom:4px}
.ofc-metric-lbl{font-family:'Manrope',sans-serif;font-size:10px;font-weight:700;text-transform:uppercase;color:#9ca3af;letter-spacing:.3px}
.ofc-metric-note{font-family:'Manrope',sans-serif;font-size:10px;color:#d1d5db;margin-top:2px}

/* Scenario */
.ofc-scenario-bar{display:flex;gap:8px;margin-bottom:14px;align-items:center}
.ofc-save-btn{padding:7px 16px;border-radius:8px;border:1px solid rgba(153,27,27,.3);background:rgba(153,27,27,.08);color:#991b1b;font-family:'Manrope',sans-serif;font-size:12px;font-weight:700;cursor:pointer;transition:all .15s;white-space:nowrap}
.ofc-save-btn:hover{background:rgba(153,27,27,.15)}
.ofc-clear-btn{padding:7px 12px;border-radius:8px;border:1px solid #e5e7eb;background:#fff;color:#9ca3af;font-family:'Manrope',sans-serif;font-size:12px;cursor:pointer}

/* Comparison table */
.ofc-cmp{background:#fff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.05)}
.ofc-cmp-hdr{background:#f9fafb;border-bottom:2px solid #e5e7eb}
.ofc-cmp th{padding:10px 14px;font-family:'Manrope',sans-serif;font-size:11px;font-weight:700;text-transform:uppercase;color:#9ca3af;text-align:right;white-space:nowrap}
.ofc-cmp th:first-child{text-align:left}
.ofc-cmp td{padding:9px 14px;font-size:12px;border-bottom:1px solid #f3f4f6;font-family:'Manrope',sans-serif;text-align:right;color:#374151}
.ofc-cmp td:first-child{text-align:left;color:#1a1a1a;font-weight:600}
.ofc-cmp tbody tr:last-child td{border-bottom:none}
.ofc-cmp tbody tr:hover td{background:#fafafa}

/* Util bar */
.ofc-util-bar{height:8px;border-radius:99px;overflow:hidden;background:#f3f4f6;margin-top:6px}
.ofc-util-fill{height:100%;border-radius:99px;transition:width .6s ease}

@keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
`;

// ── Default input state ───────────────────────────────────────
const DEFAULT_INPUT = {
  campaignName:       "",
  campaignType:       "Collection",
  forecastVolume:     10000,
  completionDays:     20,
  aht:                4,
  attempts:           3,
  actualContactRate:  25,   // CR aktual/historis (baseline)
  targetContactRate:  35,   // CR target/ideal (yang ingin dicapai)
  occupancy:          85,
  shrinkage:          20,
  workPattern:        "5x2",
  weeklyHours:        40,
  customWorkDays:     5,
};

// ── Main Component ────────────────────────────────────────────
export default function OutboundFTE({ activeMode: externalMode, onModeChange } = {}) {
  const [inp,           setInp]         = useState({ ...DEFAULT_INPUT });
  const [scenarios,     setScenarios]   = useState([]);
  const [hasCalc,       setHasCalc]     = useState(true);
  const [internalMode,  setInternalMode] = useState("simple");
  const calcMode = externalMode ?? internalMode;
  const hideNav  = !!externalMode;
  const [dispositions, setDispositions] = useState(defaultDispositions());
  const [syncBanner,  setSyncBanner]  = useState(null);
  const [syncedFrom,  setSyncedFrom]  = useState(null);
  const [openSec,     setOpenSec]     = useState({ campaign:false, productivity:false, workforce:false, disposition:false });
  const toggleSec = k => setOpenSec(p => ({ ...p, [k]: !p[k] }));

  const pat = WORK_PATTERNS[inp.workPattern] ?? WORK_PATTERNS["5x2"];
  const workDays = inp.workPattern === "custom"
    ? (inp.customWorkDays || 5)
    : (pat.workDays || 5);
  const dailyHours = (inp.weeklyHours || 40) / workDays;

  const result = useMemo(() => {
    if (!hasCalc) return null;
    return calculate({ ...inp, workDays, weeklyHours: inp.weeklyHours });
  }, [inp, workDays, hasCalc]);

  const actual            = result?.actual;
  const target            = result?.target;
  const suggestedAttempts = result?.suggestedAttempts;
  const fteDelta = (actual && target) ? target.fteRequiredCeil - actual.fteRequiredCeil : null;

  // Disposition mode
  const dispMetrics = useMemo(() => calcDispositionMetrics(dispositions), [dispositions]);
  const dispResult  = useMemo(() => {
    if (calcMode !== "disposition" || !hasCalc) return null;
    return calcDispositionFTE({ ...inp, workDays }, dispMetrics);
  }, [calcMode, inp, workDays, dispositions, dispMetrics, hasCalc]);

  function setDisp(id, field, val) {
    setDispositions(p => ({ ...p, [id]: { ...(p[id] ?? {}), [field]: val } }));
    setHasCalc(false);
  }
  function resetDispositions() {
    setDispositions(defaultDispositions());
    setHasCalc(false);
  }

  // ── Sync: Disposition → Simple Mode ──────────────────────────
  function syncDispositionToSimple() {
    if (!dispMetrics.totalRateOk) return;

    // KUNCI: Gunakan connectedOnlyAht (bukan weightedAhtPerAttempt)
    // Alasan: Simple Mode formula = (Connected × AHT) + (Failed × 0.5 mnt)
    //         AHT di sini hanya untuk connected calls saja.
    //         weightedAhtPerAttempt sudah termasuk not-connected time → akan double count.
    const syncedAht = +dispMetrics.connectedOnlyAht.toFixed(2);
    const syncedCr  = +dispMetrics.connectedRate.toFixed(1);

    setInp(p => ({
      ...p,
      aht:               syncedAht,
      actualContactRate: syncedCr,
      targetContactRate: Math.min(99, +(syncedCr * 1.1).toFixed(1)),
    }));
    setSyncedFrom({
      aht: syncedAht, cr: syncedCr,
      weightedAhtAll: +dispMetrics.weightedAhtPerAttempt.toFixed(2),
      avgNotConn: +dispMetrics.avgNotConnectedAht.toFixed(2),
      ts: Date.now(),
    });
    setSyncBanner({ aht: syncedAht, cr: syncedCr });
    setCalcMode("simple");
    setHasCalc(true);
    setTimeout(() => setSyncBanner(null), 6000);
  }

  // ── Switch mode with optional sync notification ───────────────
  function switchMode(newMode) {
    if (onModeChange) onModeChange(newMode); else setInternalMode(newMode);
    setHasCalc(true);
    if (newMode !== "disposition") setSyncBanner(null);
  }

  function set(key, val) {
    setHasCalc(false);
    setInp(p => ({ ...p, [key]: val }));
  }

  function applyDefaults(type) {
    const d = CAMPAIGN_DEFAULTS[type] ?? {};
    setInp(p => ({ ...p, campaignType: type, ...d }));
    setHasCalc(true);
  }

  function calc() { setHasCalc(true); }

  function saveScenario() {
    if (!actual) return;
    setScenarios(prev => [
      ...prev,
      {
        id: Date.now(),
        name: inp.campaignName || inp.campaignType,
        type: inp.campaignType,
        volume: inp.forecastVolume,
        aht: inp.aht, attempts: inp.attempts,
        actualCR: inp.actualContactRate,
        targetCR: inp.targetContactRate,
        occupancy: inp.occupancy, shrinkage: inp.shrinkage,
        pattern: inp.workPattern,
        fteActual:  actual.fteRequiredCeil,
        fteTarget:  target?.fteRequiredCeil ?? "—",
        // +N = butuh lebih banyak agent di target CR (CR tinggi → lebih banyak kontak)
        fteDelta:   fteDelta != null ? (fteDelta > 0 ? `+${fteDelta}` : String(fteDelta)) : "—",
        utilization: actual.utilization.toFixed(1),
      }
    ]);
  }

  // Formula steps — sesuai logika BENAR: CR tinggi = lebih banyak kontak = lebih banyak agen
  const steps = actual ? [
    {
      n: "1a", label: "Connected Calls (Kontak Berhasil)",
      formula: `${fmtN(inp.forecastVolume)} vol × ${inp.attempts} att × ${inp.actualContactRate}% CR`,
      result: `${fmtN(actual.connectedCalls)} panggilan tersambung`,
      note: `Dari ${fmtN(actual.totalDials)} total dial, ${inp.actualContactRate}% berhasil connect`,
    },
    {
      n: "1b", label: "Failed Dials (Dial Tidak Tersambung)",
      formula: `${fmtN(actual.totalDials)} total dial × ${100 - inp.actualContactRate}% gagal`,
      result: `${fmtN(actual.failedDials)} × 0.5 mnt = ${fmtN(actual.failedDials * 0.5)} menit`,
      note: "Dial gagal tetap butuh ~30 dtk agen (ring + disposisi) — bukan nol!",
    },
    {
      n: "1", label: "Total Workload",
      formula: `(${fmtN(actual.connectedCalls)} × ${inp.aht} mnt AHT) + (${fmtN(actual.failedDials)} × 0.5 mnt)`,
      result: `${fmtN(actual.workloadMins)} menit`,
      note: "Workload = talk time kontak sukses + waktu dial gagal",
    },
    {
      n: "2", label: "Daily Workload",
      formula: `${fmtN(actual.workloadMins)} ÷ ${inp.completionDays} hari`,
      result: `${fmtN(actual.dailyWorkload)} menit/hari`,
      note: "Beban kerja per hari agar selesai sesuai target completion days",
    },
    {
      n: "3", label: "Productive Minutes per Agent",
      formula: `${dailyHours.toFixed(2)} jam × 60 mnt × ${inp.occupancy}% occ`,
      result: `${fmtN(actual.productiveMins)} mnt/agent/hari`,
      note: "Menit produktif agent per hari setelah occupancy adjustment",
    },
    {
      n: "4", label: "Raw FTE",
      formula: `${fmtN(actual.dailyWorkload)} ÷ ${fmtN(actual.productiveMins)}`,
      result: `${actual.rawFTE.toFixed(2)} agent`,
      note: "Kebutuhan agent sebelum shrinkage — CR lebih tinggi = kontak lebih banyak = Raw FTE naik",
    },
    {
      n: "5", label: "FTE Required (incl. Shrinkage)",
      formula: `${actual.rawFTE.toFixed(2)} ÷ (1 − ${inp.shrinkage}%)`,
      result: `${actual.fteRequired.toFixed(2)} → ${actual.fteRequiredCeil} agent`,
      note: "Kebutuhan final setelah shrinkage (cuti, izin, training) — dibulatkan ke atas",
      highlight: true,
    },
  ] : [];

  const inputStyle = {
    width: "100%", border: "1.5px solid #e5e7eb", borderRadius: 9,
    padding: "8px 10px", fontFamily: "'Manrope',sans-serif", fontSize: 13,
    fontWeight: 500, background: "#f9fafb", color: "#1a1a1a", outline: "none",
    boxSizing: "border-box",
  };

  return (
    <>
      <style>{CSS}</style>
      <div className="ofc-app">

        {/* Tab bar */}
        {!hideNav && <div style={{ background: "#fff", borderBottom: "1px solid #f3f4f6", padding: "8px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, gap: 12, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ padding: "8px 14px", borderRadius: 10, background: "#000", color: "#fff", fontSize: 10, fontWeight: 900, fontFamily: "'Manrope',sans-serif", letterSpacing: ".08em", textTransform: "uppercase", boxShadow: "0 4px 14px rgba(0,0,0,.2)" }}>
              Outbound FTE Calculator
            </div>
          </div>
          {/* Mode switcher */}
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span style={{ fontSize: 10, color: "#9ca3af", fontFamily: "'Manrope',sans-serif", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".08em", marginRight: 4 }}>Mode:</span>
            {[
              { id:"simple",      label:"Simple",      desc:"CR + single AHT" },
              { id:"disposition", label:"Disposition", desc:"Weighted AHT per outcome" },
            ].map(m => (
              <button key={m.id} onClick={() => switchMode(m.id)} title={m.desc}
                style={{ padding: "8px 14px", borderRadius: 10, border: "none", background: calcMode === m.id ? "#000" : "transparent", color: calcMode === m.id ? "#fff" : "#9ca3af", fontSize: 10, fontWeight: 900, cursor: "pointer", fontFamily: "'Manrope',sans-serif", letterSpacing: ".08em", textTransform: "uppercase", boxShadow: calcMode === m.id ? "0 4px 14px rgba(0,0,0,.2)" : "none", transition: "all .2s" }}>
                {m.label}
              </button>
            ))}
          </div>
        </div>}

        {/* ── Sync success banner ── */}
        {syncBanner && calcMode === "simple" && (
          <div style={{ padding: "10px 24px", background: "linear-gradient(90deg,rgba(29,78,216,.08),rgba(29,78,216,.04))", borderBottom: "1px solid rgba(29,78,216,.2)", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, gap: 12, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <span style={{ fontSize: 16, flexShrink: 0 }}>✅</span>
              <div>
                <div style={{ fontSize: 12, color: "#374151", marginBottom: 2 }}>
                  <strong style={{ color: "#1d4ed8" }}>Sync berhasil dari Disposition Mode!</strong>
                  <span style={{ marginLeft: 8, fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, color: "#991b1b" }}>AHT (connected) = {syncBanner.aht} mnt</span>
                  <span style={{ marginLeft: 8, fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, color: "#15803d" }}>CR = {syncBanner.cr}%</span>
                </div>
                <div style={{ fontSize: 10, color: "#6b7280" }}>
                  ⚠ Sisa perbedaan kecil tetap ada: Simple Mode menggunakan flat 0.5 mnt untuk semua failed dials,
                  sedangkan Disposition Mode menggunakan AHT spesifik per disposition not-connected
                  (avg {syncedFrom?.avgNotConn ?? "—"} mnt). Ini perbedaan inheren antara kedua mode dan dapat diterima.
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button onClick={() => { setCalcMode("disposition"); setSyncBanner(null); }}
                style={{ fontSize: 11, padding: "5px 12px", borderRadius: 7, border: "1px solid rgba(29,78,216,.3)", background: "rgba(29,78,216,.08)", color: "#1d4ed8", cursor: "pointer", fontWeight: 700 }}>
                ← Kembali ke Disposition
              </button>
              <button onClick={() => setSyncBanner(null)}
                style={{ fontSize: 14, color: "#9ca3af", background: "none", border: "none", cursor: "pointer" }}>×</button>
            </div>
          </div>
        )}

        <div className="ofc-body">

          {/* ══ LEFT PANEL ══ */}
          <aside className="ofc-left">

            {/* ─── CAMPAIGN INFORMATION ─── */}
            <div>
              <div className="ofc-acc-hdr" onClick={() => toggleSec('campaign')}>
                <div className="ofc-acc-icon">🎯</div>
                <span className="ofc-acc-title">Campaign</span>
                <span className={`ofc-acc-badge ${inp.campaignName && inp.forecastVolume ? 'ok' : 'partial'}`}>
                  {[inp.campaignName, inp.campaignType, inp.forecastVolume, inp.completionDays].filter(Boolean).length}/4
                </span>
                <span className="ofc-acc-chevron" style={{transform: openSec.campaign ? 'rotate(180deg)' : 'none'}}>▼</span>
              </div>
              {openSec.campaign && (
                <div className="ofc-acc-body">
                  {/* Campaign Name */}
                  <div className="ofc-row">
                    <span className="ofc-lbl">Nama</span>
                    <input className="ofc-inp" placeholder="mis. Collection Q1 2026"
                      value={inp.campaignName} onChange={e => set('campaignName', e.target.value)} />
                  </div>
                  {/* Campaign Type */}
                  <div className="ofc-row">
                    <span className="ofc-lbl">Tipe</span>
                    <select className="ofc-inp" value={inp.campaignType} onChange={e => applyDefaults(e.target.value)}>
                      {CAMPAIGN_TYPES.map(t => <option key={t} value={t}>{CAMPAIGN_ICONS[t]} {t}</option>)}
                    </select>
                  </div>
                  {/* Volume + Days */}
                  <div className="ofc-row">
                    <span className="ofc-lbl">Volume</span>
                    <input className="ofc-inp" type="number" min={1} value={inp.forecastVolume}
                      onChange={e => set('forecastVolume', +e.target.value)} />
                    <span className="ofc-unit">kontak</span>
                  </div>
                  <div className="ofc-row">
                    <span className="ofc-lbl">Selesai</span>
                    <input className="ofc-inp" type="number" min={1} value={inp.completionDays}
                      onChange={e => set('completionDays', +e.target.value)} />
                    <span className="ofc-unit">hari</span>
                  </div>
                </div>
              )}
            </div>

            {/* ─── PRODUCTIVITY PARAMETERS ─── */}
            <div>
              <div className="ofc-acc-hdr" onClick={() => toggleSec('productivity')}>
                <div className="ofc-acc-icon">⚡</div>
                <span className="ofc-acc-title">Productivity</span>
                <span className={`ofc-acc-badge ${calcMode === 'disposition' ? 'ok' : 'partial'}`}>
                  {calcMode === 'disposition' ? 'Auto CR+AHT' : 'Simple'}
                </span>
                <span className="ofc-acc-chevron" style={{transform: openSec.productivity ? 'rotate(180deg)' : 'none'}}>▼</span>
              </div>
              {openSec.productivity && (
                <div className="ofc-acc-body">
                  {/* Disposition mode: derived values */}
                  {calcMode === 'disposition' && (
                    <div style={{display:'flex',gap:6,marginBottom:10}}>
                      <div style={{flex:1,background:'rgba(21,128,61,.07)',border:'1px solid rgba(21,128,61,.2)',borderRadius:8,padding:'7px 10px',textAlign:'center'}}>
                        <div style={{fontSize:9,fontWeight:700,color:'#9ca3af',textTransform:'uppercase',marginBottom:2}}>CR (dari Disp.)</div>
                        <div style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:900,fontSize:16,color:'#15803d'}}>{dispMetrics.connectedRate.toFixed(1)}%</div>
                      </div>
                      <div style={{flex:1,background:'rgba(29,78,216,.07)',border:'1px solid rgba(29,78,216,.2)',borderRadius:8,padding:'7px 10px',textAlign:'center'}}>
                        <div style={{fontSize:9,fontWeight:700,color:'#9ca3af',textTransform:'uppercase',marginBottom:2}}>AHT (weighted)</div>
                        <div style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:900,fontSize:16,color:'#1d4ed8'}}>{dispMetrics.weightedAhtPerAttempt.toFixed(2)}</div>
                      </div>
                    </div>
                  )}

                  {/* Attempts */}
                  <div className="ofc-row">
                    <span className="ofc-lbl">Attempt</span>
                    <input className="ofc-inp" type="number" min={1} step={0.5} value={inp.attempts}
                      onChange={e => set('attempts', +e.target.value)} />
                    <span className="ofc-unit">× / account</span>
                  </div>

                  {/* AHT — simple mode only */}
                  {calcMode === 'simple' && (
                    <div className="ofc-row">
                      <span className="ofc-lbl">
                        AHT
                        {syncedFrom && Math.abs(inp.aht - syncedFrom.aht) < 0.01 &&
                          <span style={{marginLeft:3,fontSize:8,color:'#1d4ed8'}}>🔄</span>}
                      </span>
                      <input className="ofc-inp" type="number" min={0.1} step={0.1} value={inp.aht}
                        onChange={e => { set('aht', +e.target.value); setSyncedFrom(null); }}
                        style={{borderColor: syncedFrom && Math.abs(inp.aht-syncedFrom.aht)<0.01 ? 'rgba(29,78,216,.4)' : undefined}} />
                      <span className="ofc-unit">mnt/kontak</span>
                    </div>
                  )}

                  {/* CR sliders — simple mode only */}
                  {calcMode === 'simple' && (<>
                    <div className="ofc-row">
                      <span className="ofc-lbl ofc-lbl-wide">CR Aktual
                        {syncedFrom && Math.abs(inp.actualContactRate-syncedFrom.cr)<0.1 &&
                          <span style={{marginLeft:3,fontSize:8,color:'#1d4ed8'}}>🔄</span>}
                      </span>
                      <div className="ofc-sl-wrap">
                        <input type="range" className="ofc-sl" min={1} max={100}
                          value={inp.actualContactRate}
                          onChange={e => { set('actualContactRate', +e.target.value); setSyncedFrom(null); }} />
                      </div>
                      <span className="ofc-sl-val">{inp.actualContactRate}%</span>
                    </div>
                    <div className="ofc-row">
                      <span className="ofc-lbl ofc-lbl-wide" style={{color:'#15803d'}}>CR Target</span>
                      <div className="ofc-sl-wrap">
                        <input type="range" className="ofc-sl" min={1} max={100}
                          value={inp.targetContactRate}
                          onChange={e => set('targetContactRate', +e.target.value)}
                          style={{accentColor:'#15803d'}} />
                      </div>
                      <span className="ofc-sl-val" style={{color:'#15803d'}}>{inp.targetContactRate}%</span>
                    </div>
                    {inp.targetContactRate > inp.actualContactRate && (
                      <div style={{fontSize:10,color:'#15803d',marginBottom:6,paddingLeft:82}}>
                        Gap: +{inp.targetContactRate - inp.actualContactRate}% · Saran: {suggestedAttempts ?? inp.attempts}× attempts
                      </div>
                    )}
                  </>)}

                  {/* Occupancy */}
                  <div className="ofc-row">
                    <span className="ofc-lbl ofc-lbl-wide">Occupancy</span>
                    <div className="ofc-sl-wrap">
                      <input type="range" className="ofc-sl" min={50} max={100}
                        value={inp.occupancy} onChange={e => set('occupancy', +e.target.value)} />
                    </div>
                    <span className="ofc-sl-val">{inp.occupancy}%</span>
                  </div>

                  {/* Shrinkage */}
                  <div className="ofc-row">
                    <span className="ofc-lbl ofc-lbl-wide">Shrinkage</span>
                    <div className="ofc-sl-wrap">
                      <input type="range" className="ofc-sl" min={0} max={50}
                        value={inp.shrinkage} onChange={e => set('shrinkage', +e.target.value)} />
                    </div>
                    <span className="ofc-sl-val">{inp.shrinkage}%</span>
                  </div>
                </div>
              )}
            </div>

            {/* ─── WORKFORCE PARAMETERS ─── */}
            <div>
              <div className="ofc-acc-hdr" onClick={() => toggleSec('workforce')}>
                <div className="ofc-acc-icon">👥</div>
                <span className="ofc-acc-title">Workforce</span>
                <span className="ofc-acc-badge ok">{inp.workPattern} · {inp.weeklyHours}j/mg</span>
                <span className="ofc-acc-chevron" style={{transform: openSec.workforce ? 'rotate(180deg)' : 'none'}}>▼</span>
              </div>
              {openSec.workforce && (
                <div className="ofc-acc-body">
                  {/* Work pattern */}
                  <div className="ofc-row" style={{alignItems:'flex-start'}}>
                    <span className="ofc-lbl" style={{paddingTop:2}}>Pola</span>
                    <div className="ofc-pat-grid">
                      {Object.entries(WORK_PATTERNS).map(([key, p]) => (
                        <button key={key} className={`ofc-pat ${inp.workPattern === key ? 'active' : ''}`}
                          onClick={() => set('workPattern', key)}>
                          {key}
                        </button>
                      ))}
                    </div>
                  </div>
                  {inp.workPattern === 'custom' && (
                    <div className="ofc-row">
                      <span className="ofc-lbl">Hari kerja</span>
                      <input className="ofc-inp" type="number" min={1} max={7}
                        value={inp.customWorkDays}
                        onChange={e => set('customWorkDays', Math.min(7, Math.max(1, +e.target.value)))} />
                      <span className="ofc-unit">h/minggu</span>
                    </div>
                  )}
                  <div className="ofc-row">
                    <span className="ofc-lbl">Jam/minggu</span>
                    <input className="ofc-inp" type="number" min={1} max={60} value={inp.weeklyHours}
                      onChange={e => set('weeklyHours', +e.target.value)} />
                    <span className="ofc-unit">jam</span>
                  </div>
                  <div className="ofc-row">
                    <span className="ofc-lbl">Jam/hari</span>
                    <div style={{flex:1,fontFamily:"'JetBrains Mono',monospace",fontWeight:700,fontSize:13,color:'#991b1b',background:'#f9fafb',border:'1px solid #e5e7eb',borderRadius:7,padding:'6px 8px'}}>
                      {dailyHours.toFixed(2)} j
                    </div>
                    <span className="ofc-unit">auto</span>
                  </div>
                  <div style={{fontSize:10,color:'#15803d',marginTop:4}}>
                    ✓ Ps.77 UU 13/2003 · Max 40j/minggu{inp.weeklyHours > 40 ? ' ⚠ Melebihi!' : ''}
                  </div>
                </div>
              )}
            </div>

            {/* ─── DISPOSITION BREAKDOWN (Disposition mode only) ─── */}
            {calcMode === 'disposition' && (
              <div>
                <div className="ofc-acc-hdr" onClick={() => toggleSec('disposition')}>
                  <div className="ofc-acc-icon">📋</div>
                  <span className="ofc-acc-title">Disposition</span>
                  <span className={`ofc-acc-badge ${dispMetrics.totalRateOk ? 'ok' : 'partial'}`}>
                    {dispMetrics.totalRate.toFixed(0)}% {dispMetrics.totalRateOk ? '✓' : '≠100%'}
                  </span>
                  <span className="ofc-acc-chevron" style={{transform: openSec.disposition ? 'rotate(180deg)' : 'none'}}>▼</span>
                </div>
                {openSec.disposition && (
                  <div className="ofc-acc-body" style={{padding:'8px 14px'}}>
                    {/* Summary row */}
                    <div style={{display:'flex',gap:6,marginBottom:8}}>
                      <div style={{flex:1,fontSize:10,padding:'5px 8px',borderRadius:7,background:'rgba(21,128,61,.07)',color:'#15803d',fontWeight:700,textAlign:'center'}}>
                        CR: {dispMetrics.connectedRate.toFixed(1)}%
                      </div>
                      <div style={{flex:1,fontSize:10,padding:'5px 8px',borderRadius:7,background:'rgba(29,78,216,.07)',color:'#1d4ed8',fontWeight:700,textAlign:'center'}}>
                        wAHT: {dispMetrics.weightedAhtPerAttempt.toFixed(2)}m
                      </div>
                      <button onClick={resetDispositions} style={{fontSize:9,padding:'5px 8px',borderRadius:7,border:'1px solid #e5e7eb',background:'#fff',color:'#9ca3af',cursor:'pointer'}}>Reset</button>
                    </div>

                    {/* Connected */}
                    <div style={{fontSize:9,fontWeight:800,color:'#15803d',textTransform:'uppercase',letterSpacing:.5,marginBottom:4,padding:'3px 0'}}>
                      ✓ Connected
                    </div>
                    {DISPOSITION_GROUPS.connected.items.map(d => {
                      const v = dispositions[d.id] ?? { rate:d.defaultRate, aht:d.defaultAht };
                      return (
                        <div key={d.id} className="ofc-disp-row">
                          <span className="ofc-disp-name" style={{color:'#374151'}} title={d.remark}>{d.label}</span>
                          <input type="number" min={0} max={100} step={1} value={v.rate}
                            onChange={e => setDisp(d.id,'rate',+e.target.value)}
                            className="ofc-disp-inp" style={{color:'#15803d'}} />
                          <span style={{fontSize:9,color:'#9ca3af',flexShrink:0}}>%</span>
                          <input type="number" min={0} step={0.1} value={v.aht}
                            onChange={e => setDisp(d.id,'aht',+e.target.value)}
                            className="ofc-disp-inp" style={{color:'#6b7280'}} />
                          <span style={{fontSize:9,color:'#9ca3af',flexShrink:0}}>m</span>
                        </div>
                      );
                    })}

                    {/* Not Connected */}
                    <div style={{fontSize:9,fontWeight:800,color:'#b91c1c',textTransform:'uppercase',letterSpacing:.5,margin:'8px 0 4px',padding:'3px 0',borderTop:'1px solid #f3f4f6'}}>
                      ✗ Not Connected
                    </div>
                    {DISPOSITION_GROUPS.not_connected.items.map(d => {
                      const v = dispositions[d.id] ?? { rate:d.defaultRate, aht:d.defaultAht };
                      return (
                        <div key={d.id} className="ofc-disp-row">
                          <span className="ofc-disp-name" style={{color:'#6b7280'}} title={d.remark}>{d.label}</span>
                          <input type="number" min={0} max={100} step={1} value={v.rate}
                            onChange={e => setDisp(d.id,'rate',+e.target.value)}
                            className="ofc-disp-inp" style={{color:'#b91c1c'}} />
                          <span style={{fontSize:9,color:'#9ca3af',flexShrink:0}}>%</span>
                          <input type="number" min={0} step={0.1} value={v.aht}
                            onChange={e => setDisp(d.id,'aht',+e.target.value)}
                            className="ofc-disp-inp" style={{color:'#6b7280'}} />
                          <span style={{fontSize:9,color:'#9ca3af',flexShrink:0}}>m</span>
                        </div>
                      );
                    })}

                    {!dispMetrics.totalRateOk && (
                      <div style={{marginTop:6,fontSize:10,color:'#b91c1c',fontWeight:600}}>
                        ⚠ Total {dispMetrics.totalRate.toFixed(0)}% — harus = 100%
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ─── Calc button ─── */}
            <div style={{padding:'12px 14px',background:'#fff',borderTop:'1px solid #e5e7eb'}}>
              <button className="ofc-calc-btn" onClick={calc}>
                ⚡ Hitung FTE Required
              </button>
            </div>
          </aside>

          {/* ══ RIGHT PANEL ══ */}
          <main className="ofc-right">

            {/* ══ DISPOSITION MODE RESULTS ══ */}
            {calcMode === "disposition" && dispResult && (
              <div style={{ animation: "fadeUp .35s ease" }}>

                {/* ── Sync to Simple Mode CTA ── */}
                <div style={{ background: "linear-gradient(135deg,#1e3a5c,#1d4ed8)", borderRadius: 14, padding: "16px 20px", marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, boxShadow: "0 4px 16px rgba(29,78,216,.25)" }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14, color: "#fff", marginBottom: 4 }}>
                      🔄 Hasil Disposition siap di-sync ke Simple Mode
                    </div>
                    <div style={{ fontSize: 12, color: "rgba(255,255,255,.7)" }}>
                      AHT Connected <strong style={{ color: "#93c5fd" }}>{dispMetrics.connectedOnlyAht.toFixed(2)} mnt</strong>
                    <span style={{ opacity:.6, margin:"0 4px" }}>·</span>
                    Contact Rate <strong style={{ color: "#93c5fd" }}>{dispMetrics.connectedRate.toFixed(1)}%</strong>
                    <br/>
                    <span style={{ fontSize:10, opacity:.6 }}>
                      *AHT yang di-sync = connected-only (bukan weighted all-outcome {dispMetrics.weightedAhtPerAttempt.toFixed(2)} mnt) agar Simple Mode tidak double-count waktu not-connected
                    </span>
                    </div>
                  </div>
                  <button
                    disabled={!dispMetrics.totalRateOk}
                    onClick={syncDispositionToSimple}
                    style={{ padding: "10px 20px", borderRadius: 10, border: "none", background: dispMetrics.totalRateOk ? "#fff" : "rgba(255,255,255,.3)", color: dispMetrics.totalRateOk ? "#1d4ed8" : "rgba(255,255,255,.5)", fontFamily: "'Manrope',sans-serif", fontWeight: 800, fontSize: 13, cursor: dispMetrics.totalRateOk ? "pointer" : "not-allowed", whiteSpace: "nowrap", boxShadow: dispMetrics.totalRateOk ? "0 2px 8px rgba(0,0,0,.15)" : "none", transition: "all .2s" }}>
                    {dispMetrics.totalRateOk ? "→ Sync ke Simple Mode" : "⚠ Total rate ≠ 100%"}
                  </button>
                </div>

                {/* Hero */}
                <div className="ofc-hero" style={{ marginBottom: 18 }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, opacity: .7, marginBottom: 4 }}>
                      {CAMPAIGN_ICONS[inp.campaignType]} {inp.campaignName || inp.campaignType} — Disposition Mode
                    </div>
                    <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 10, padding: "3px 10px", borderRadius: 99, background: "rgba(255,255,255,.18)", fontWeight: 700 }}>
                        CR Derived: {dispMetrics.connectedRate.toFixed(1)}%
                      </span>
                      <span style={{ fontSize: 10, padding: "3px 10px", borderRadius: 99, background: "rgba(255,255,255,.18)", fontWeight: 700 }}>
                        Weighted AHT: {dispMetrics.weightedAhtPerAttempt.toFixed(2)} mnt/dial
                      </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 20, flexWrap: "wrap" }}>
                      <div>
                        <div style={{ fontSize: 11, opacity: .6, marginBottom: 6 }}>FTE Required</div>
                        <div className="ofc-hero-fte">{dispResult.fteRequiredCeil}</div>
                        <div style={{ fontSize: 12, opacity: .75, marginTop: 6 }}>agent · Raw: {dispResult.rawFTE.toFixed(2)}</div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                        {[
                          { l:"Total Dial",    v:`${fmtN(dispResult.totalDials)}`       },
                          { l:"Utilization",   v:fmtP(dispResult.utilization)            },
                          { l:"Daily Wkld",    v:`${fmtN(dispResult.dailyWorkload)} mnt` },
                          { l:"Productive",    v:`${fmtN(dispResult.productiveMins)} mnt`},
                        ].map(k => (
                          <div key={k.l} style={{ background:"rgba(255,255,255,.12)", borderRadius:10, padding:"9px 12px" }}>
                            <div style={{ fontSize:9, opacity:.7, fontWeight:700, textTransform:"uppercase", letterSpacing:.5, marginBottom:2 }}>{k.l}</div>
                            <div style={{ fontFamily:"'JetBrains Mono',monospace", fontWeight:700, fontSize:14 }}>{k.v}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={{ marginTop: 14 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, opacity:.7, marginBottom:3 }}>
                        <span>Agent Utilization</span><span>{fmtP(dispResult.utilization)}</span>
                      </div>
                      <div className="ofc-util-bar">
                        <div className="ofc-util-fill" style={{ width:`${Math.min(100,dispResult.utilization)}%`, background: dispResult.utilization>95?"#ef4444":dispResult.utilization>85?"#fbbf24":"#4ade80" }} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Disposition breakdown table */}
                <div style={{ background:"#fff", border:"1px solid #e5e7eb", borderRadius:14, overflow:"hidden", marginBottom:18, boxShadow:"0 1px 4px rgba(0,0,0,.05)" }}>
                  <div style={{ padding:"12px 16px", background:"#f9fafb", borderBottom:"2px solid #e5e7eb", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <div style={{ fontWeight:800, fontSize:14, color:"#1a1a1a" }}>Disposition × AHT Breakdown</div>
                    <div style={{ fontSize:11, color:"#9ca3af" }}>Weighted AHT = {dispMetrics.weightedAhtPerAttempt.toFixed(3)} mnt/dial</div>
                  </div>
                  <div style={{ overflowX:"auto" }}>
                    <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
                      <thead>
                        <tr style={{ background:"#f9fafb" }}>
                          {["Disposition","Grup","Rate%","AHT (mnt)","Weight (R×A)","% of Total Work"].map(h => (
                            <th key={h} style={{ padding:"8px 12px", textAlign:h==="Disposition"||h==="Grup"?"left":"right", fontFamily:"'Manrope',sans-serif", fontSize:10, fontWeight:700, color:"#9ca3af", textTransform:"uppercase", borderBottom:"2px solid #e5e7eb" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(DISPOSITION_GROUPS).map(([gk, group]) =>
                          group.items.map((d, i) => {
                            const v   = dispositions[d.id] ?? { rate:d.defaultRate, aht:d.defaultAht };
                            const w   = (+v.rate || 0) * (+v.aht || 0);
                            const pct = dispMetrics.weightedAhtPerAttempt > 0 ? (w / (dispMetrics.weightedAhtPerAttempt * 100) * 100) : 0;
                            return (
                              <tr key={d.id} style={{ borderBottom:"1px solid #f3f4f6", background: i%2===0?"#fff":"#fafafa" }}>
                                <td style={{ padding:"7px 12px", fontWeight:600, color:"#1a1a1a" }}>{d.label}</td>
                                <td style={{ padding:"7px 12px" }}>
                                  <span style={{ padding:"2px 8px", borderRadius:99, background:group.bg, border:`1px solid ${group.color}30`, fontSize:10, fontWeight:700, color:group.color }}>{group.label}</span>
                                </td>
                                <td style={{ padding:"7px 12px", textAlign:"right", fontFamily:"'JetBrains Mono',monospace", color:group.color, fontWeight:700 }}>{v.rate}%</td>
                                <td style={{ padding:"7px 12px", textAlign:"right", fontFamily:"'JetBrains Mono',monospace" }}>{v.aht}</td>
                                <td style={{ padding:"7px 12px", textAlign:"right", fontFamily:"'JetBrains Mono',monospace", fontWeight:600 }}>{w.toFixed(2)}</td>
                                <td style={{ padding:"7px 12px", textAlign:"right" }}>
                                  <div style={{ display:"flex", alignItems:"center", gap:6, justifyContent:"flex-end" }}>
                                    <div style={{ width:60, height:5, background:"#f3f4f6", borderRadius:99, overflow:"hidden" }}>
                                      <div style={{ width:`${Math.min(100,pct)}%`, height:"100%", background:group.color, borderRadius:99 }} />
                                    </div>
                                    <span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:10 }}>{pct.toFixed(1)}%</span>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                        <tr style={{ background:"#f9fafb", borderTop:"2px solid #e5e7eb", fontWeight:800 }}>
                          <td colSpan={2} style={{ padding:"8px 12px", color:"#374151" }}>TOTAL</td>
                          <td style={{ padding:"8px 12px", textAlign:"right", fontFamily:"'JetBrains Mono',monospace", color: dispMetrics.totalRateOk?"#15803d":"#b91c1c" }}>{dispMetrics.totalRate.toFixed(0)}%</td>
                          <td />
                          <td style={{ padding:"8px 12px", textAlign:"right", fontFamily:"'JetBrains Mono',monospace", color:"#1d4ed8", fontWeight:900 }}>{(dispMetrics.weightedAhtPerAttempt * dispMetrics.totalRate / 100 * 100).toFixed(2)}</td>
                          <td style={{ padding:"8px 12px", textAlign:"right", fontFamily:"'JetBrains Mono',monospace" }}>100%</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Formula steps for disposition mode */}
                <div style={{ marginBottom: 18 }}>
                  <div style={{ fontWeight:800, fontSize:14, color:"#1a1a1a", marginBottom:12 }}>Formula Breakdown (Disposition Mode)</div>
                  {[
                    { n:"1", label:"Weighted AHT per Dial Attempt", formula:`Σ(Rate_i × AHT_i) / 100`, result:`${dispMetrics.weightedAhtPerAttempt.toFixed(3)} mnt/attempt`, note:"Setiap dial menghasilkan rata-rata X menit waktu kerja (semua outcome digabungkan)" },
                    { n:"2", label:"Total Workload", formula:`${fmtN(inp.forecastVolume)} vol × ${inp.attempts} att × ${dispMetrics.weightedAhtPerAttempt.toFixed(3)} mnt`, result:`${fmtN(dispResult.workloadMins)} menit`, note:"Tidak perlu pisahkan connected/not-connected — weighted AHT sudah mencakup semua" },
                    { n:"3", label:"Daily Workload", formula:`${fmtN(dispResult.workloadMins)} ÷ ${inp.completionDays} hari`, result:`${fmtN(dispResult.dailyWorkload)} mnt/hari`, note:"" },
                    { n:"4", label:"Productive Minutes/Agent", formula:`${dispResult.dailyHours.toFixed(2)}j × 60 × ${inp.occupancy}%`, result:`${fmtN(dispResult.productiveMins)} mnt/agent`, note:"" },
                    { n:"5", label:"Raw FTE → FTE Required", formula:`${fmtN(dispResult.dailyWorkload)} ÷ ${fmtN(dispResult.productiveMins)} → ÷(1−${inp.shrinkage}%)`, result:`${dispResult.rawFTE.toFixed(2)} → ${dispResult.fteRequiredCeil} agent`, note:"", highlight:true },
                  ].map(s => (
                    <div key={s.n} className="ofc-step" style={{ marginBottom:8, ...(s.highlight?{borderColor:"#991b1b",background:"rgba(153,27,27,.03)"}:{}) }}>
                      <div className="ofc-step-num" style={s.highlight?{background:"#991b1b",color:"#fff",border:"none"}:{}}>{s.n}</div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div className="ofc-step-label">{s.label}</div>
                        <div className="ofc-step-formula">{s.formula}</div>
                        <div className="ofc-step-result" style={s.highlight?{fontSize:18,color:"#991b1b"}:{}}>{s.result}</div>
                        {s.note && <div style={{ fontSize:10, color:"#9ca3af", marginTop:2 }}>{s.note}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ══ SIMPLE MODE RESULTS ══ */}
            {/* ── Hero FTE Card ── */}
            {calcMode === "simple" && actual ? (
              <>
                {/* ── CR Comparison Hero ── */}
                <div style={{ display: "grid", gridTemplateColumns: target ? "1fr 1fr" : "1fr", gap: 14, marginBottom: 18, animation: "fadeUp .35s ease" }}>

                  {/* Actual CR Card */}
                  <div className="ofc-hero">
                    <div style={{ position: "relative" }}>
                      <div className="ofc-hero-label">
                        {CAMPAIGN_ICONS[inp.campaignType]} {inp.campaignName || inp.campaignType}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                        <span style={{ fontSize: 10, padding: "2px 9px", borderRadius: 99, background: "rgba(255,255,255,.18)", fontWeight: 700, letterSpacing: .5 }}>
                          CR AKTUAL {inp.actualContactRate}%
                        </span>
                      </div>
                      <div style={{ fontSize: 11, opacity: .6, marginBottom: 6 }}>FTE Dibutuhkan (Kondisi Saat Ini)</div>
                      <div className="ofc-hero-fte">{actual.fteRequiredCeil}</div>
                      <div style={{ fontSize: 12, opacity: .75, marginTop: 6 }}>agent · Raw: {actual.rawFTE.toFixed(2)}</div>
                      <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,.15)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, opacity: .7, marginBottom: 4 }}>
                          <span>Utilization</span>
                          <span style={{ fontFamily: "'JetBrains Mono',monospace" }}>{fmtP(actual.utilization)}</span>
                        </div>
                        <div className="ofc-util-bar">
                          <div className="ofc-util-fill" style={{ width: `${Math.min(100, actual.utilization)}%`, background: actual.utilization > 95 ? "#ef4444" : actual.utilization > 85 ? "#fbbf24" : "#4ade80" }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Target CR Card */}
                  {target && (
                    <div style={{ background: "linear-gradient(135deg,#1e3a5c,#1d4ed8,#2563eb)", borderRadius: 18, padding: "24px 28px", color: "#fff", position: "relative", overflow: "hidden", boxShadow: "0 8px 32px rgba(29,78,216,.3)" }}>
                      <div style={{ position: "absolute", top: -60, right: -60, width: 220, height: 220, background: "rgba(255,255,255,.07)", borderRadius: "50%" }} />
                      <div style={{ position: "relative" }}>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, opacity: .7, marginBottom: 4 }}>
                          🎯 Proyeksi jika Target CR Tercapai
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 10, padding: "2px 9px", borderRadius: 99, background: "rgba(255,255,255,.18)", fontWeight: 700 }}>
                            CR {inp.targetContactRate}%
                          </span>
                          <span style={{ fontSize: 10, padding: "2px 9px", borderRadius: 99, background: "rgba(255,255,255,.18)", fontWeight: 700 }}>
                            {target.attempts} attempts (disarankan)
                          </span>
                        </div>
                        <div style={{ fontSize: 11, opacity: .6, marginBottom: 6 }}>
                          CR lebih tinggi → lebih banyak kontak berhasil → lebih banyak agen
                        </div>
                        <div style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 64, lineHeight: 1 }}>{target.fteRequiredCeil}</div>
                        <div style={{ fontSize: 12, opacity: .75, marginTop: 6 }}>agent · Raw: {target.rawFTE.toFixed(2)}</div>

                        {/* Delta */}
                        {fteDelta != null && fteDelta !== 0 && (
                          <div style={{ marginTop: 14, padding: "10px 14px", background: "rgba(255,255,255,.15)", borderRadius: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: 11, opacity: .8 }}>Tambahan vs Aktual</span>
                            <span style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 22 }}>
                              +{Math.abs(fteDelta)} agent
                            </span>
                          </div>
                        )}
                        {fteDelta === 0 && (
                          <div style={{ marginTop: 14, padding: "8px 12px", background: "rgba(255,255,255,.12)", borderRadius: 10, fontSize: 11, opacity: .8 }}>
                            ≈ FTE sama dengan aktual
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Suggested Attempts only */}
                {target && fteDelta != null && (
                  <div style={{ marginBottom: 18 }}>
                    {/* Suggested Attempts */}
                    {suggestedAttempts > inp.attempts && (
                      <div style={{ padding: "14px 16px", background: "#fffbeb", border: "1px solid #fde68a", borderLeft: "4px solid #f59e0b", borderRadius: 12, fontSize: 13, color: "#374151" }}>
                        <div style={{ fontWeight: 700, color: "#b45309", marginBottom: 8 }}>💡 Saran: Naikan Attempts untuk Capai Target CR</div>
                        <div style={{ lineHeight: 1.7, marginBottom: 10 }}>
                          Untuk meningkatkan CR dari <strong>{inp.actualContactRate}%</strong> ke <strong>{inp.targetContactRate}%</strong>, agent perlu
                          mencoba lebih banyak kali per account — menghubungi di waktu berbeda, channel berbeda, atau follow-up lebih intensif.
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: "10px 16px", textAlign: "center" }}>
                            <div style={{ fontSize: 10, fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", marginBottom: 3 }}>Attempts Saat Ini</div>
                            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 900, fontSize: 28, color: "#991b1b" }}>{inp.attempts}×</div>
                          </div>
                          <div style={{ fontSize: 20, color: "#9ca3af" }}>→</div>
                          <div style={{ background: "#fff", border: "2px solid #f59e0b", borderRadius: 10, padding: "10px 16px", textAlign: "center", boxShadow: "0 2px 8px rgba(245,158,11,.2)" }}>
                            <div style={{ fontSize: 10, fontWeight: 700, color: "#b45309", textTransform: "uppercase", marginBottom: 3 }}>Disarankan</div>
                            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 900, fontSize: 28, color: "#b45309" }}>{suggestedAttempts}×</div>
                          </div>
                          <div style={{ fontSize: 12, color: "#6b7280", maxWidth: 240 }}>
                            Proyeksi {inp.targetContactRate}% CR dengan {suggestedAttempts} attempts → <strong style={{ color: "#1d4ed8" }}>{target.fteRequiredCeil} agent</strong>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ── Metrics Grid (Actual) ── */}
                <div style={{ fontFamily: "'Manrope',sans-serif", fontWeight: 700, fontSize: 12, color: "#6b7280", marginBottom: 8, textTransform: "uppercase", letterSpacing: .3 }}>
                  Detail Metrik (CR Aktual {inp.actualContactRate}%)
                </div>
                <div className="ofc-metrics" style={{ animation: "fadeUp .4s ease" }}>
                  {[
                    { l: "Total Dial",           v: fmtN(actual.totalDials),       unit: "panggilan total",   c: "#374151" },
                    { l: "Connected Calls",       v: fmtN(actual.connectedCalls),   unit: `${inp.actualContactRate}% tersambung`, c: "#991b1b" },
                    { l: "Failed Dials",          v: fmtN(actual.failedDials),      unit: "tidak tersambung",  c: "#6b7280" },
                    { l: "Total Workload",        v: fmtN(actual.workloadMins),     unit: "menit",             c: "#991b1b" },
                    { l: "Daily Workload",        v: fmtN(actual.dailyWorkload),    unit: "mnt/hari",          c: "#991b1b" },
                    { l: "Productive Mnt/Agent",  v: fmtN(actual.productiveMins),   unit: "mnt/agent",         c: "#374151" },
                    { l: "Daily Hours/Agent",     v: dailyHours.toFixed(2),         unit: "jam",               c: "#6b7280" },
                    { l: "Utilization",           v: fmtP(actual.utilization),      unit: "agent utilization", c: actual.utilization > 90 ? "#b91c1c" : "#15803d" },
                  ].map(m => (
                    <div key={m.l} className="ofc-metric">
                      <div className="ofc-metric-lbl">{m.l}</div>
                      <div className="ofc-metric-val" style={{ color: m.c }}>{m.v}</div>
                      <div className="ofc-metric-note">{m.unit}</div>
                    </div>
                  ))}
                </div>

                {/* ── Formula Breakdown ── */}
                <div style={{ marginBottom: 18 }}>
                  <div style={{ fontFamily: "'Manrope',sans-serif", fontWeight: 800, fontSize: 14, color: "#1a1a1a", marginBottom: 12 }}>
                    Formula Breakdown
                  </div>
                  <div className="ofc-steps">
                    {steps.map(s => (
                      <div key={s.n} className="ofc-step" style={s.highlight ? { borderColor: "#991b1b", background: "rgba(153,27,27,.03)", boxShadow: "0 2px 10px rgba(153,27,27,.1)" } : {}}>
                        <div className="ofc-step-num" style={s.highlight ? { background: "#991b1b", color: "#fff", border: "none" } : {}}>
                          {s.n}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="ofc-step-label">{s.label}</div>
                          <div className="ofc-step-formula">{s.formula}</div>
                          <div className="ofc-step-result" style={s.highlight ? { fontSize: 20, color: "#991b1b" } : {}}>{s.result}</div>
                          <div style={{ fontFamily: "'Manrope',sans-serif", fontSize: 10, color: "#9ca3af", marginTop: 2 }}>{s.note}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* ── Scenario Comparison ── */}
                <div>
                  <div className="ofc-scenario-bar">
                    <div style={{ fontFamily: "'Manrope',sans-serif", fontWeight: 800, fontSize: 14, color: "#1a1a1a", flex: 1 }}>
                      Scenario Comparison
                    </div>
                    <button className="ofc-save-btn" onClick={saveScenario}>
                      + Simpan Skenario Ini
                    </button>
                    {scenarios.length > 0 && (
                      <button className="ofc-clear-btn" onClick={() => setScenarios([])}>Clear</button>
                    )}
                  </div>

                  {scenarios.length === 0 ? (
                    <div style={{ background: "#fff", border: "1px dashed #e5e7eb", borderRadius: 14, padding: "28px", textAlign: "center", color: "#9ca3af" }}>
                      <div style={{ fontSize: 24, marginBottom: 8 }}>📊</div>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Belum ada skenario tersimpan</div>
                      <div style={{ fontSize: 12 }}>Ubah parameter, hitung, lalu klik "Simpan Skenario Ini" untuk membandingkan</div>
                    </div>
                  ) : (
                    <div className="ofc-cmp">
                      <table style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead className="ofc-cmp-hdr">
                          <tr>
                            {["Skenario","Vol","AHT","Att","CR Aktual","CR Target","Occ%","Shr%","Pattern","FTE Aktual","FTE Target","Hemat"].map(h => (
                              <th key={h} style={{ padding:"9px 10px", textAlign:h==="Skenario"?"left":"right", fontFamily:"'Manrope',sans-serif", fontSize:10, fontWeight:700, textTransform:"uppercase", color:"#9ca3af", borderBottom:"2px solid #e5e7eb", whiteSpace:"nowrap" }}>{h}</th>
                            ))}
                            <th style={{ padding:"9px 8px", borderBottom:"2px solid #e5e7eb" }} />
                          </tr>
                        </thead>
                        <tbody>
                          {scenarios.map((s, i) => (
                            <tr key={s.id} style={{ borderBottom: "1px solid #f3f4f6", background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                              <td style={{ padding: "9px 10px", fontWeight: 700, color: "#1a1a1a", fontSize: 12 }}>
                                <div>{CAMPAIGN_ICONS[s.type]} {s.name}</div>
                                <div style={{ fontSize: 10, color: "#9ca3af", fontWeight: 400 }}>{s.type}</div>
                              </td>
                              {[
                                s.volume?.toLocaleString("id-ID"),
                                s.aht + "m",
                                s.attempts + "×",
                                s.actualCR + "%",
                                s.targetCR + "%",
                                s.occupancy + "%",
                                s.shrinkage + "%",
                                s.pattern,
                              ].map((v, j) => (
                                <td key={j} style={{ padding: "9px 10px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", fontSize: 11, color: "#374151" }}>{v}</td>
                              ))}
                              <td style={{ padding: "9px 10px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", fontWeight: 900, fontSize: 15, color: "#991b1b" }}>
                                {s.fteActual}
                              </td>
                              <td style={{ padding: "9px 10px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", fontWeight: 900, fontSize: 15, color: "#15803d" }}>
                                {s.fteTarget}
                              </td>
                              <td style={{ padding: "9px 10px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", fontWeight: 700,
                                color: s.fteDelta?.startsWith("+") ? "#1d4ed8" : s.fteDelta === "—" ? "#9ca3af" : "#9ca3af" }}>
                                {s.fteDelta}
                              </td>
                              <td style={{ padding: "9px 8px", textAlign: "center" }}>
                                <button onClick={() => setScenarios(prev => prev.filter(x => x.id !== s.id))}
                                  style={{ background: "none", border: "none", cursor: "pointer", color: "#d1d5db", fontSize: 16 }}>×</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            ) : calcMode === "simple" ? (
              /* Empty / not yet calculated — simple mode */
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", textAlign: "center", padding: 40 }}>
                <div style={{ width: 80, height: 80, borderRadius: "50%", background: "rgba(153,27,27,.08)", border: "2px solid rgba(153,27,27,.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, marginBottom: 20 }}>📤</div>
                <div style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 20, color: "#1a1a1a", marginBottom: 8 }}>
                  Outbound FTE Calculator
                </div>
                <div style={{ fontSize: 13, color: "#6b7280", maxWidth: 360, lineHeight: 1.7, marginBottom: 24 }}>
                  Isi parameter di panel kiri lalu klik <strong style={{ color: "#991b1b" }}>Hitung FTE Required</strong> untuk melihat kalkulasi lengkap.
                </div>
                <div style={{ fontSize: 11, color: "#9ca3af", marginBottom: 10 }}>Mulai cepat — pilih tipe campaign:</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, maxWidth: 560, width: "100%" }}>
                  {CAMPAIGN_TYPES.map(t => (
                    <button key={t} onClick={() => applyDefaults(t)}
                      style={{ padding: "10px 8px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff", cursor: "pointer", textAlign: "center", fontFamily: "'Manrope',sans-serif", transition: "all .18s" }}
                      onMouseOver={e => { e.currentTarget.style.borderColor = "#991b1b"; e.currentTarget.style.background = "rgba(153,27,27,.04)"; }}
                      onMouseOut={e => { e.currentTarget.style.borderColor = "#e5e7eb"; e.currentTarget.style.background = "#fff"; }}>
                      <div style={{ fontSize: 20, marginBottom: 5 }}>{CAMPAIGN_ICONS[t]}</div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#374151", lineHeight: 1.3 }}>{t}</div>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </main>
        </div>
      </div>
    </>
  );
}
