import { useState } from "react";
import { TrendingUp, Phone, PhoneOutgoing, Clock, Shield, BookOpen, Zap, List, DollarSign, ChevronDown, ChevronUp, Info, X, Sparkles, FolderOpen } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// @ts-ignore
import VoiceAndDigitalFTE from "./workforce/VoiceAndDigitalFTE.jsx";
// @ts-ignore
import ShiftDesign from "./workforce/ShiftDesign.jsx";
// @ts-ignore
import OutboundFTE from "./workforce/OutboundFTE.jsx";
import Forecasting from "./workforce/Forecasting.tsx";
import PPHCalc from "./workforce/PPHCalc.tsx";

interface WorkforceModuleProps {
  onBack:         () => void;
  initialMain?:   string;
  initialSub?:    string;
  initialSubSub?: string;
}

// ── Shared components ────────────────────────────────────────────────────────

function ComingSoon() {
  return (
    <div className="flex items-center justify-center py-32 sm:py-48">
      <div className="text-center space-y-3">
        <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto border border-gray-100">
          <Clock className="w-7 h-7 text-gray-200" />
        </div>
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-200">
          Content Coming Soon
        </p>
      </div>
    </div>
  );
}

// ── Page metadata ────────────────────────────────────────────────────────────

interface PageMeta {
  title:       string;        // full title (used as h1)
  badge?:      string;        // optional mode badge (e.g. "SLA Based", "PPH")
  description: string;
  icon:        React.ElementType;
}

const PAGE_META: Record<string, PageMeta> = {
  "voice-digital-fte": {
    title:       "Voice & Digital FTE",
    badge:       "SLA Based",
    description: "Interval-based staffing using Erlang C queuing model to meet SLA targets across all inbound channels.",
    icon:        Phone,
  },
  "voice-digital-fte-pph": {
    title:       "Voice & Digital FTE",
    badge:       "PPH",
    description: "Calculate monthly agent requirements per channel based on working hours and KPI parameters (Price Per Hour model).",
    icon:        DollarSign,
  },
  "outbound-fte": {
    title:       "Outbound FTE",
    description: "Calculate FTE needs for outbound campaigns — collection, telemarketing, survey, and telesales.",
    icon:        PhoneOutgoing,
  },
  "shift-design": {
    title:       "Shift Design",
    description: "Design compliant work shift patterns based on UU 13/2003 and validate legal working hour requirements.",
    icon:        Clock,
  },
  "forecasting": {
    title:       "Forecasting",
    description: "Predict future workforce demand based on historical volume, trends, and business projections.",
    icon:        TrendingUp,
  },
  "validasi": {
    title:       "Validasi Legal",
    description: "Pemeriksaan kepatuhan jadwal kerja terhadap regulasi ketenagakerjaan Indonesia (UU 13/2003).",
    icon:        Shield,
  },
  "regulasi": {
    title:       "Regulasi",
    description: "Referensi regulasi ketenagakerjaan Indonesia yang menjadi dasar shift design dan workforce planning.",
    icon:        BookOpen,
  },
};

function PageHeader({ sub, main, subSub, mode }: { sub: string; main: string; subSub: string; mode?: string }) {
  const key  = main === "forecasting"
    ? "forecasting"
    : sub === "voice-digital-fte" && mode === "pph"
      ? "voice-digital-fte-pph"
      : sub === "shift-design" && PAGE_META[subSub]
        ? subSub
        : sub;
  const meta = PAGE_META[key];
  if (!meta) return null;

  return (
    <div className="mb-5 flex items-center gap-3">
      {/* Icon */}
      <div className="w-9 h-9 rounded-xl bg-active-red/5 border border-active-red/10 flex items-center justify-center flex-shrink-0">
        <meta.icon className="w-4 h-4 text-active-red stroke-[1.5]" />
      </div>

      {/* Title + badge + description */}
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-lg sm:text-xl font-black text-black tracking-tight leading-tight">
            {meta.title}
          </h1>
          {meta.badge && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest bg-active-red text-white flex-shrink-0">
              {meta.badge}
            </span>
          )}
        </div>
        <p className="text-[11px] text-neutral-gray font-medium mt-0.5 max-w-2xl leading-relaxed">
          {meta.description}
        </p>
      </div>
    </div>
  );
}


// ── SLA vs Occupancy Benchmark Card ──────────────────────────────────────────

const SL_BENCHMARK = [
  {
    sl: "99% – 100%", occ: "< 60%",
    condition: "Highly Inefficient",
    sub: "Overstaffed",
    detail: "Almost no queue, but agents spend too much time idle. Operational costs are excessive.",
    bg: "bg-blue-50", border: "border-blue-200",
    badge: "bg-blue-100 text-blue-700 border-blue-200",
    slColor: "text-blue-700", occColor: "text-blue-600",
    dot: "bg-blue-400",
  },
  {
    sl: "90% – 95%", occ: "70% – 75%",
    condition: "Premium Service",
    sub: "",
    detail: "Very fast response times, manageable agent workload. Typically reserved for priority banking or emergency services.",
    bg: "bg-indigo-50", border: "border-indigo-200",
    badge: "bg-indigo-100 text-indigo-700 border-indigo-200",
    slColor: "text-indigo-700", occColor: "text-indigo-600",
    dot: "bg-indigo-400",
  },
  {
    sl: "80%", occ: "80% – 85%",
    condition: "The Sweet Spot",
    sub: "Global Standard",
    detail: "The optimal balance between operational cost-efficiency and high-quality customer experience.",
    bg: "bg-emerald-50", border: "border-emerald-300",
    badge: "bg-emerald-600 text-white border-emerald-600",
    slColor: "text-emerald-700", occColor: "text-emerald-600",
    dot: "bg-emerald-500",
    highlight: true,
  },
  {
    sl: "50% – 70%", occ: "86% – 92%",
    condition: "Understaffed",
    sub: "",
    detail: "Queues start to pile up. Agents begin to experience fatigue as the interval between calls becomes too short.",
    bg: "bg-amber-50", border: "border-amber-200",
    badge: "bg-amber-100 text-amber-700 border-amber-200",
    slColor: "text-amber-700", occColor: "text-amber-600",
    dot: "bg-amber-400",
  },
  {
    sl: "< 30%", occ: "> 95%",
    condition: "Burnout Zone",
    sub: "",
    detail: "SL collapses due to system overload. Agents are likely to experience high stress, often leading to unplanned shrinkage or 'status avoidance.'",
    bg: "bg-rose-50", border: "border-rose-200",
    badge: "bg-rose-100 text-rose-700 border-rose-200",
    slColor: "text-rose-700", occColor: "text-rose-600",
    dot: "bg-rose-500",
  },
];

function SLABenchmarkCard() {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-white border border-gray-100 rounded-2xl shadow-sm mb-4 overflow-hidden">
      {/* Toggle header */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50/50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center flex-shrink-0">
            <Info className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-left">
            <p className="text-[10px] font-black text-black uppercase tracking-widest">SL vs Occupancy Benchmark</p>
            <p className="text-[9px] text-neutral-gray/70 mt-0.5">Panduan target KPI — Service Level, Occupancy &amp; kondisi operasional</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Quick legend pills */}
          {!open && (
            <div className="hidden sm:flex items-center gap-1">
              {SL_BENCHMARK.map((b, i) => (
                <div key={i} className={`w-2 h-2 rounded-full ${b.dot}`} title={b.condition} />
              ))}
            </div>
          )}
          {open ? <ChevronUp className="w-4 h-4 text-neutral-gray" /> : <ChevronDown className="w-4 h-4 text-neutral-gray" />}
        </div>
      </button>

      {open && (
        <div className="border-t border-gray-100">
          {/* Visual spectrum bar */}
          <div className="px-4 pt-3 pb-2">
            <div className="flex h-2 rounded-full overflow-hidden gap-px">
              <div className="flex-1 bg-blue-400" title="Overstaffed" />
              <div className="flex-1 bg-indigo-400" title="Premium" />
              <div className="flex-[2] bg-emerald-500" title="Sweet Spot" />
              <div className="flex-1 bg-amber-400" title="Understaffed" />
              <div className="flex-1 bg-rose-500" title="Burnout" />
            </div>
            <div className="flex justify-between mt-0.5">
              <span className="text-[7px] text-neutral-gray/50">SL 100% / Occ 60%</span>
              <span className="text-[7px] text-emerald-600 font-black">Sweet Spot (80% SL)</span>
              <span className="text-[7px] text-neutral-gray/50">SL &lt;30% / Occ &gt;95%</span>
            </div>
          </div>

          {/* Desktop table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50/60">
                  <th className="text-center py-2 px-3 text-[9px] font-black uppercase tracking-widest text-neutral-gray w-28">
                    Service Level
                  </th>
                  <th className="text-center py-2 px-3 text-[9px] font-black uppercase tracking-widest text-neutral-gray w-28">
                    Occupancy
                  </th>
                  <th className="text-left py-2 px-3 text-[9px] font-black uppercase tracking-widest text-neutral-gray">
                    Kondisi Operasional
                  </th>
                </tr>
              </thead>
              <tbody>
                {SL_BENCHMARK.map((b, i) => (
                  <tr key={i} className={`border-b border-gray-50 ${b.bg} ${b.highlight ? "ring-1 ring-emerald-300 ring-inset" : ""}`}>
                    <td className="py-2.5 px-3 text-center">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className={`text-sm font-black tabular-nums ${b.slColor}`}>{b.sl}</span>
                        {b.highlight && (
                          <span className="text-[7px] font-black text-emerald-600 bg-emerald-100 px-1.5 py-0.5 rounded-md uppercase tracking-widest">
                            Global Std
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`text-sm font-black tabular-nums ${b.occColor}`}>{b.occ}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-start gap-2.5">
                        <div className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${b.dot}`} />
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-[11px] font-black ${b.highlight ? "text-emerald-700" : "text-black"}`}>
                              {b.condition}
                            </span>
                            {b.sub && (
                              <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-md border ${b.badge}`}>
                                {b.sub}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-neutral-gray leading-relaxed mt-0.5">{b.detail}</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="sm:hidden divide-y divide-gray-100">
            {SL_BENCHMARK.map((b, i) => (
              <div key={i} className={`p-3 ${b.bg}`}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <div className={`w-2 h-2 rounded-full ${b.dot}`} />
                    <span className={`text-[10px] font-black ${b.highlight ? "text-emerald-700" : "text-black"}`}>
                      {b.condition}
                    </span>
                    {b.sub && <span className={`text-[7px] font-black px-1.5 py-0.5 rounded border ${b.badge}`}>{b.sub}</span>}
                  </div>
                </div>
                <div className="flex gap-3 text-[10px] mb-1">
                  <span className={`font-black ${b.slColor}`}>SL: {b.sl}</span>
                  <span className={`font-black ${b.occColor}`}>Occ: {b.occ}</span>
                </div>
                <p className="text-[9px] text-neutral-gray leading-relaxed">{b.detail}</p>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 bg-gray-50/50 border-t border-gray-100">
            <p className="text-[8px] text-neutral-gray/60">
              Sumber: ICMI Contact Center Management, Koole "CC Mathematics" (2013), ContactBabel Inner Circle Guide (2022–2024),
              Gartner CX Report · Gunakan sebagai panduan saat menetapkan target SLA dan Occupancy pada parameter KPI.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Generic mode switcher ─────────────────────────────────────────────────────

function ModeSwitcher({
  label, mode, modes, onChange,
}: {
  label: string;
  mode: string;
  modes: { id: string; label: string; icon: React.ElementType; desc: string }[];
  onChange: (m: string) => void;
}) {
  return (
    <div className="flex items-center gap-2 mb-4 p-1 bg-white border border-gray-100 rounded-2xl shadow-sm w-fit">
      <span className="text-[9px] font-black uppercase tracking-widest text-neutral-gray px-3">{label}:</span>
      <div className="w-px h-4 bg-gray-100" />
      {modes.map(m => (
        <button
          key={m.id}
          onClick={() => onChange(m.id)}
          title={m.desc}
          className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all ${
            mode === m.id
              ? "bg-black text-white shadow-xl shadow-black/20"
              : "text-neutral-gray hover:bg-gray-50"
          }`}
        >
          <m.icon className="w-3.5 h-3.5" />
          {m.label}
        </button>
      ))}
    </div>
  );
}

const OUTBOUND_MODES = [
  { id: "simple",      label: "Simple",      icon: Zap,         desc: "CR + single AHT"           },
  { id: "disposition", label: "Disposition", icon: List,        desc: "Weighted AHT per outcome"   },
];

const INBOUND_MODES = [
  { id: "erlang", label: "SLA Based",     icon: Phone,        desc: "Interval-based staffing to meet SLA target" },
  { id: "pph",    label: "PPH",           icon: DollarSign,   desc: "Monthly workload / Price Per Hour"           },
];

const PROJECT_TYPE_MODES = [
  { id: "new",      label: "New Project",      icon: Sparkles,  desc: "Headcount planning for a brand-new project"        },
  { id: "existing", label: "Existing Project",  icon: FolderOpen, desc: "Headcount planning based on an existing project"  },
];

// ── Main component ───────────────────────────────────────────────────────────

export default function WorkforceModule({ initialMain, initialSub, initialSubSub }: WorkforceModuleProps) {
  const activeMain   = initialMain   ?? "fte-calculator";
  const activeSub    = initialSub    ?? "shift-design";
  const activeSubSub = initialSubSub ?? "breakdown";

  const [outboundMode, setOutboundMode] = useState(
    activeSub === "outbound-fte" ? (activeSubSub ?? "simple") : "simple"
  );
  const [inboundMode, setInboundMode] = useState<"erlang" | "pph">("erlang");
  const [projectMode, setProjectMode] = useState<"new" | "existing">("new");
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);

  const isOutbound = activeMain === "fte-calculator" && activeSub === "outbound-fte";
  const isInbound  = activeMain === "fte-calculator" && activeSub === "voice-digital-fte";

  return (
    <div className="animate-in fade-in duration-500 max-w-full overflow-x-hidden">
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeMain}-${activeSub}-${activeSubSub}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        >
          <PageHeader sub={activeSub} main={activeMain} subSub={activeSubSub} mode={isInbound ? inboundMode : undefined} />

          {/* Project type switcher — primary choice before SLA Based / PPH */}
          {isInbound && (
            <ModeSwitcher
              label="Tipe Project"
              mode={projectMode}
              modes={PROJECT_TYPE_MODES}
              onChange={m => {
                setProjectMode(m as "new" | "existing");
                if (m === "new") setSelectedProjectId(null);
              }}
            />
          )}

          {/* Mode switcher — Voice & Digital FTE */}
          {isInbound && (
            <ModeSwitcher
              label="Mode"
              mode={inboundMode}
              modes={INBOUND_MODES}
              onChange={m => setInboundMode(m as "erlang" | "pph")}
            />
          )}

          {/* Mode switcher — Outbound FTE */}
          {isOutbound && (
            <ModeSwitcher
              label="Mode"
              mode={outboundMode}
              modes={OUTBOUND_MODES}
              onChange={setOutboundMode}
            />
          )}

          {/* ── Content ── */}
          {activeMain === "fte-calculator" && activeSub === "shift-design" && activeSubSub === "regulasi" && (
            // @ts-ignore
            <ShiftDesign activeTab="regulasi" onTabChange={() => {}} />
          )}
          {activeMain === "fte-calculator" && activeSub === "shift-design" && activeSubSub === "validasi" && (
            <ComingSoon />
          )}
          {activeMain === "fte-calculator" && activeSub === "shift-design" && activeSubSub === "breakdown" && (
            <ComingSoon />
          )}
          {/* Keep both inbound components mounted — only toggle visibility.
              This preserves all input state when switching SLA Based ↔ PPH. */}
          {isInbound && (
            <>
              <div style={{ display: inboundMode === "erlang" ? undefined : "none" }}>
                {/* SLA benchmark reference card */}
                <SLABenchmarkCard />
                {/* @ts-ignore */}
                <VoiceAndDigitalFTE />
              </div>
              <div style={{ display: inboundMode === "pph" ? undefined : "none" }}>
                <PPHCalc
                  projectMode={projectMode}
                  onProjectModeChange={(m: "new" | "existing") => {
                    setProjectMode(m);
                    if (m === "new") setSelectedProjectId(null);
                  }}
                  selectedProjectId={selectedProjectId}
                  onProjectSelect={setSelectedProjectId}
                />
              </div>
            </>
          )}
          {isOutbound && (
            // @ts-ignore
            <OutboundFTE activeMode={outboundMode} onModeChange={setOutboundMode} />
          )}
          {activeMain === "forecasting" && <Forecasting />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
