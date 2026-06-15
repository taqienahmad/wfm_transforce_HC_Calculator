import { useState, useMemo } from "react";
import {
  CalendarDays, Plus, Trash2, Download, Upload, RefreshCw,
  AlertCircle, CheckCircle2, Info, ChevronLeft, ChevronRight,
  Edit3, X, Save,
} from "lucide-react";
import {
  useCalendarStore,
  DEFAULT_HOLIDAYS_ID,
  VARIABLE_HOLIDAY_LABELS,
  generateFixedHolidaysForYear,
  type CalendarHoliday,
} from "../lib/calendarStore";

// ── Helpers ───────────────────────────────────────────────────────────────────

const MONTH_NAMES_ID = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const MONTH_NAMES    = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DOW_NAMES      = ["Min","Sen","Sel","Rab","Kam","Jum","Sab"];
const DOW_FULL       = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];

function parseDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDateID(s: string): string {
  const d = parseDate(s);
  return `${d.getDate()} ${MONTH_NAMES_ID[d.getMonth()]} ${d.getFullYear()}`;
}

function getMonthWorkdays(year: number, month: number): number {
  const days = new Date(year, month + 1, 0).getDate();
  let n = 0;
  for (let d = 1; d <= days; d++) {
    const dow = new Date(year, month, d).getDay();
    if (dow >= 1 && dow <= 5) n++;
  }
  return n;
}

// ── Small UI ──────────────────────────────────────────────────────────────────

function SCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white border border-gray-100 rounded-2xl shadow-sm ${className}`}>
      {children}
    </div>
  );
}

function SLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray mb-3">{children}</p>;
}

function TypeBadge({ isNational, approx }: { isNational: boolean; approx?: boolean }) {
  if (isNational) return (
    <span className="text-[8px] font-black text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md">
      Nasional{approx ? " *" : ""}
    </span>
  );
  return (
    <span className="text-[8px] font-black text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md">
      Cuti Bersama
    </span>
  );
}

// ── Annual Summary Grid ───────────────────────────────────────────────────────

function AnnualSummary({ year, onSelectMonth }: {
  year: number;
  onSelectMonth: (month: number) => void;
}) {
  const store = useCalendarStore();

  const months = useMemo(() => Array.from({ length: 12 }, (_, m) => {
    const calDays     = getMonthWorkdays(year, m);
    const holidays    = store.getWeekdayHolidays(year, m);
    const effectiveDays = Math.max(0, calDays - holidays.length);
    return { m, calDays, holidays, effectiveDays };
  }), [year, store.holidays]);

  return (
    <SCard>
      <div className="px-5 py-4 border-b border-gray-100">
        <SLabel>Ringkasan Tahunan — {year}</SLabel>
        <p className="text-[10px] text-neutral-gray -mt-1.5">
          Hari kerja efektif = hari kerja kalender − libur nasional yang jatuh pada hari kerja
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/40">
              {["Bulan","Hari Kerja (Kalender)","Libur pada Hari Kerja","Efektif","Detail"].map(h => (
                <th key={h} className={`py-2.5 px-4 text-[9px] font-black uppercase tracking-widest text-neutral-gray ${h === "Bulan" ? "text-left" : "text-center"}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {months.map(({ m, calDays, holidays, effectiveDays }) => (
              <tr key={m} className="border-b border-gray-50 hover:bg-gray-50/40 transition-colors cursor-pointer"
                onClick={() => onSelectMonth(m)}>
                <td className="py-2.5 px-4 font-black text-black">{MONTH_NAMES_ID[m]}</td>
                <td className="py-2.5 px-4 text-center font-medium text-neutral-gray">{calDays}</td>
                <td className="py-2.5 px-4 text-center">
                  {holidays.length > 0 ? (
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="font-black text-rose-600">{holidays.length}</span>
                      <div className="space-y-0.5">
                        {holidays.map(h => (
                          <div key={h.id} className="text-[7px] text-rose-500 leading-tight">
                            {h.date.slice(8)} — {h.name.length > 28 ? h.name.slice(0, 28) + "…" : h.name}
                            {h.approx && <span className="text-rose-300"> *</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <span className="text-neutral-gray/30">—</span>
                  )}
                </td>
                <td className="py-2.5 px-4 text-center">
                  <span className={`font-black text-sm ${holidays.length > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                    {effectiveDays}
                  </span>
                  {holidays.length > 0 && (
                    <span className="text-[8px] text-rose-400 ml-1">(−{holidays.length})</span>
                  )}
                </td>
                <td className="py-2.5 px-4 text-center">
                  <button className="text-[9px] font-black text-indigo-600 hover:text-indigo-800 transition-colors">
                    Lihat →
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          {/* Year total */}
          <tfoot>
            <tr className="border-t-2 border-gray-200 bg-gray-50/50">
              <td className="py-2.5 px-4 font-black text-black text-[10px] uppercase tracking-widest">Total</td>
              <td className="py-2.5 px-4 text-center font-black text-black">
                {months.reduce((s, r) => s + r.calDays, 0)}
              </td>
              <td className="py-2.5 px-4 text-center font-black text-rose-600">
                {months.reduce((s, r) => s + r.holidays.length, 0)}
              </td>
              <td className="py-2.5 px-4 text-center font-black text-emerald-600">
                {months.reduce((s, r) => s + r.effectiveDays, 0)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="px-5 py-2 bg-gray-50/30 border-t border-gray-100 text-[8px] text-neutral-gray">
        * Tanggal perkiraan (kalender Hijriah/Hindu) — dapat berubah sesuai penetapan pemerintah
      </div>
    </SCard>
  );
}

// ── Holiday Form (Add / Edit) ─────────────────────────────────────────────────

interface HolidayFormData {
  date: string;
  name: string;
  isNational: boolean;
  approx: boolean;
}

function HolidayFormModal({ initial, onSave, onClose }: {
  initial?: Partial<HolidayFormData>;
  onSave:  (data: HolidayFormData) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<HolidayFormData>({
    date:       initial?.date       ?? "",
    name:       initial?.name       ?? "",
    isNational: initial?.isNational ?? true,
    approx:     initial?.approx     ?? false,
  });

  const isValid = form.date.match(/^\d{4}-\d{2}-\d{2}$/) && form.name.trim().length > 0;

  const dow = form.date.match(/^\d{4}-\d{2}-\d{2}$/)
    ? DOW_FULL[parseDate(form.date).getDay()]
    : null;

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <p className="font-black text-black">{initial?.date ? "Edit Hari Libur" : "Tambah Hari Libur"}</p>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-4 h-4 text-neutral-gray" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          {/* Date */}
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray mb-1.5">Tanggal</p>
            <div className="flex items-center gap-2">
              <input
                type="date" value={form.date}
                onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-active-red/30"
              />
              {dow && (
                <span className="text-[10px] font-black text-neutral-gray bg-gray-100 px-2.5 py-1 rounded-lg">
                  {dow}
                </span>
              )}
            </div>
          </div>
          {/* Name */}
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray mb-1.5">Nama</p>
            <input
              type="text" value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="cth: Idul Fitri 1446H"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-active-red/30"
            />
          </div>
          {/* Type */}
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray mb-2">Jenis</p>
            <div className="flex gap-2">
              {[
                { label: "Libur Nasional", value: true  },
                { label: "Cuti Bersama",   value: false },
              ].map(opt => (
                <button key={String(opt.value)} onClick={() => setForm(f => ({ ...f, isNational: opt.value }))}
                  className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                    form.isNational === opt.value ? "bg-black text-white" : "border border-gray-200 text-neutral-gray hover:bg-gray-50"
                  }`}
                >{opt.label}</button>
              ))}
            </div>
          </div>
          {/* Approx */}
          <label className="flex items-center gap-2.5 cursor-pointer">
            <div onClick={() => setForm(f => ({ ...f, approx: !f.approx }))}
              className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${
                form.approx ? "bg-black border-black" : "border-gray-300"
              }`}
            >
              {form.approx && <span className="text-white text-[8px] font-black">✓</span>}
            </div>
            <span className="text-xs text-neutral-gray">Tanggal perkiraan (Hijriah/Hindu)</span>
          </label>
        </div>
        <div className="flex gap-2 px-5 pb-5">
          <button onClick={onClose}
            className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-black text-neutral-gray hover:bg-gray-50 transition-all">
            Batal
          </button>
          <button onClick={() => isValid && onSave(form)} disabled={!isValid}
            className="flex-1 py-2.5 bg-black text-white rounded-xl text-sm font-black disabled:opacity-40 disabled:cursor-not-allowed hover:bg-neutral-800 transition-all">
            Simpan
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Holiday Table ─────────────────────────────────────────────────────────────

function HolidayTable({ year, filterMonth }: { year: number; filterMonth: number | null }) {
  const store = useCalendarStore();
  const [editing, setEditing] = useState<CalendarHoliday | null>(null);
  const [adding,  setAdding]  = useState(false);
  const [search,  setSearch]  = useState("");

  const prefix = filterMonth !== null
    ? `${year}-${String(filterMonth + 1).padStart(2, "0")}`
    : String(year);

  const filtered = store.holidays
    .filter(h => h.date.startsWith(prefix))
    .filter(h => !search || h.name.toLowerCase().includes(search.toLowerCase()) || h.date.includes(search))
    .sort((a, b) => a.date.localeCompare(b.date));

  function handleSave(data: { date: string; name: string; isNational: boolean; approx: boolean }) {
    if (editing) {
      store.updateHoliday(editing.id, data);
      setEditing(null);
    } else {
      store.addHoliday(data);
      setAdding(false);
    }
  }

  return (
    <>
      {(editing || adding) && (
        <HolidayFormModal
          initial={editing ?? { date: `${year}-${filterMonth !== null ? String(filterMonth + 1).padStart(2,"0") : "01"}-01` }}
          onSave={handleSave}
          onClose={() => { setEditing(null); setAdding(false); }}
        />
      )}

      <SCard>
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <SLabel>
              Daftar Hari Libur — {filterMonth !== null ? MONTH_NAMES_ID[filterMonth] : "Semua"} {year}
            </SLabel>
            <p className="text-[10px] text-neutral-gray -mt-1.5">{filtered.length} entri</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Cari…"
              className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-active-red/30 w-32"
            />
            <button onClick={() => setAdding(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-black text-white rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-neutral-800 transition-all">
              <Plus className="w-3 h-3" /> Tambah
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-[10px] font-black uppercase tracking-widest text-neutral-gray/30">
              Tidak ada data untuk periode ini
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/40">
                  {["Tanggal","Hari","Nama","Jenis","Jatuh pd Hari Kerja",""].map(h => (
                    <th key={h} className="py-2.5 px-4 text-left text-[9px] font-black uppercase tracking-widest text-neutral-gray">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(h => {
                  const d   = parseDate(h.date);
                  const dow = d.getDay();
                  const isWeekday = dow >= 1 && dow <= 5;
                  return (
                    <tr key={h.id} className="border-b border-gray-50 hover:bg-gray-50/40 transition-colors">
                      <td className="py-2.5 px-4 font-black text-black tabular-nums">{formatDateID(h.date)}</td>
                      <td className="py-2.5 px-4 font-medium text-neutral-gray">{DOW_NAMES[dow]}</td>
                      <td className="py-2.5 px-4">
                        <span className="font-medium text-black">{h.name}</span>
                        {h.approx && <span className="ml-1.5 text-[8px] text-neutral-gray/50 italic">perkiraan</span>}
                      </td>
                      <td className="py-2.5 px-4"><TypeBadge isNational={h.isNational} /></td>
                      <td className="py-2.5 px-4">
                        {isWeekday ? (
                          <span className="flex items-center gap-1 text-[9px] font-black text-rose-600">
                            <AlertCircle className="w-3 h-3" /> Ya — mengurangi hari kerja
                          </span>
                        ) : (
                          <span className="text-[9px] text-neutral-gray/50">
                            Tidak ({DOW_FULL[dow]})
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-1">
                          <button onClick={() => setEditing(h)}
                            className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors text-neutral-gray">
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => store.removeHoliday(h.id)}
                            className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-rose-50 transition-colors text-rose-400 hover:text-rose-600">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SCard>
    </>
  );
}

// ── Month Calendar ────────────────────────────────────────────────────────────

const DOW_HEADERS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function MonthCalendar({
  year, month, compact = false,
}: {
  year: number; month: number; compact?: boolean;
}) {
  const store          = useCalendarStore();
  const holidays       = store.getHolidaysInMonth(year, month);
  const weekdayHols    = store.getWeekdayHolidays(year, month);
  const holidayMap     = new Map(holidays.map(h => [h.date, h]));
  const calDays        = getMonthWorkdays(year, month);
  const effectiveDays  = Math.max(0, calDays - weekdayHols.length);
  const daysInMonth    = new Date(year, month + 1, 0).getDate();
  const firstDow       = new Date(year, month, 1).getDay();
  const today          = new Date();
  const isCurMonth     = year === today.getFullYear() && month === today.getMonth();

  // Build 6×7 grid
  const cells: Array<{ day: number | null; ds: string }> = [
    ...Array.from({ length: firstDow }, () => ({ day: null, ds: "" })),
    ...Array.from({ length: daysInMonth }, (_, i) => ({
      day: i + 1,
      ds: `${year}-${String(month + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`,
    })),
  ];
  while (cells.length % 7 !== 0) cells.push({ day: null, ds: "" });

  const cellH = compact ? "h-8" : "h-14";
  const numSz = compact ? "text-[10px]" : "text-[12px]";

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm select-none">
      {/* ── Header ── */}
      <div className={`px-3 py-2.5 flex items-center justify-between ${
        isCurMonth ? "bg-active-red" : "bg-gray-800"
      }`}>
        <div>
          <p className={`font-black uppercase tracking-wide leading-none ${compact ? "text-[11px]" : "text-sm"} text-white`}>
            {MONTH_NAMES_ID[month]}
          </p>
          {!compact && <p className="text-white/60 text-[10px] mt-0.5">{year}</p>}
        </div>
        <div className="flex flex-col items-end gap-0.5">
          {weekdayHols.length > 0 && (
            <span className="text-[8px] font-black text-white/80 bg-white/20 px-1.5 py-0.5 rounded-md">
              {weekdayHols.length} libur
            </span>
          )}
          <span className="text-[8px] font-black text-white/60">
            {effectiveDays}h efektif
          </span>
        </div>
      </div>

      {/* ── Day-of-week header ── */}
      <div className="grid grid-cols-7 border-b border-gray-100 bg-gray-50">
        {DOW_HEADERS.map((d, i) => (
          <div key={d} className={`text-center py-1 text-[8px] font-black uppercase tracking-widest ${
            i === 0 ? "text-rose-300" : i === 6 ? "text-blue-300" : "text-neutral-gray/60"
          }`}>{d}</div>
        ))}
      </div>

      {/* ── Day grid ── */}
      <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
        {cells.map((cell, idx) => {
          if (!cell.day) {
            return <div key={idx} className={`${cellH} bg-gray-50/30`} />;
          }
          const dow       = new Date(year, month, cell.day).getDay();
          const isSun     = dow === 0;
          const isSat     = dow === 6;
          const isWe      = isSun || isSat;
          const isToday   = isCurMonth && cell.day === today.getDate();
          const h         = holidayMap.get(cell.ds);
          const isNat     = h?.isNational === true;
          const isCuti    = h && !h.isNational;

          const cellBg = isNat   ? "bg-rose-50 hover:bg-rose-100"
            : isCuti             ? "bg-amber-50 hover:bg-amber-100"
            : isWe               ? "bg-gray-50/60"
            : "bg-white hover:bg-gray-50/40";

          return (
            <div key={idx} title={h?.name}
              className={`${cellH} ${cellBg} flex flex-col items-center pt-1 transition-colors cursor-default overflow-hidden`}
            >
              {/* Day number */}
              <span className={`leading-none font-black ${numSz} ${
                isToday
                  ? "w-5 h-5 rounded-full bg-active-red text-white flex items-center justify-center text-[9px]"
                  : isNat   ? "text-rose-600"
                  : isCuti  ? "text-amber-600"
                  : isSun   ? "text-rose-300"
                  : isSat   ? "text-blue-300"
                  : "text-gray-800"
              }`}>
                {cell.day}
              </span>
              {/* Holiday name */}
              {h && !compact && (
                <span className={`text-[6px] font-bold leading-tight text-center px-0.5 mt-0.5 w-full truncate ${
                  isNat ? "text-rose-500" : "text-amber-500"
                }`}>
                  {h.name}
                </span>
              )}
              {h && compact && (
                <span className={`block w-1.5 h-1.5 rounded-full mt-0.5 ${isNat ? "bg-rose-400" : "bg-amber-400"}`} />
              )}
            </div>
          );
        })}
      </div>

      {/* ── Legend (non-compact only) ── */}
      {!compact && holidays.length > 0 && (
        <div className="px-3 py-2 bg-gray-50/50 border-t border-gray-100 space-y-1">
          {holidays.map(h => {
            const dow = parseDate(h.date).getDay();
            const isWd = dow >= 1 && dow <= 5;
            return (
              <div key={h.id} className="flex items-center gap-2">
                <span className={`text-[8px] font-black tabular-nums w-4 flex-shrink-0 ${isWd ? "text-rose-500" : "text-gray-300"}`}>
                  {h.date.slice(8)}
                </span>
                <span className={`text-[8px] leading-tight flex-1 truncate ${isWd ? "text-rose-700 font-medium" : "text-gray-400"}`}>
                  {h.name}
                  {h.approx && <span className="text-[7px] italic opacity-60"> *</span>}
                </span>
                {isWd && (
                  <span className="text-[7px] font-black text-rose-400 bg-rose-50 border border-rose-100 px-1 py-0.5 rounded flex-shrink-0">
                    Hari kerja
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Main CalendarModule ───────────────────────────────────────────────────────

interface CalendarModuleProps {
  onBack?: () => void;
}

export default function CalendarModule({ onBack }: CalendarModuleProps) {
  const now   = new Date();
  const store = useCalendarStore();

  const [year,         setYear]         = useState(now.getFullYear());
  const [activeMonth,  setActiveMonth]  = useState<number | null>(null);
  const [view,         setView]         = useState<"summary" | "detail">("summary");
  const [showImport,   setShowImport]   = useState(false);
  const [importYear,   setImportYear]   = useState(now.getFullYear());

  // Year data status
  const hasDataCurrentYear  = store.hasDataForYear(year);
  const yearsWithData        = store.getYearsWithData();
  // Check if only fixed holidays exist (no variable holidays) for this year
  const allHolsThisYear      = store.holidays.filter(h => h.date.startsWith(String(year)));
  const hasVariableThisYear  = allHolsThisYear.some(h =>
    VARIABLE_HOLIDAY_LABELS.some(label => h.name.toLowerCase().includes(label.toLowerCase()))
  );
  const hasDefaultData       = DEFAULT_HOLIDAYS_ID.some(h => h.date.startsWith(String(year)));

  function handleImport() {
    const toImport = DEFAULT_HOLIDAYS_ID.filter(h => h.date.startsWith(String(importYear)));
    // Remove existing for that year then re-import
    store.clearYear(importYear);
    store.bulkImport(toImport, false);
    setShowImport(false);
  }

  function exportCSV() {
    const rows = store.holidays
      .filter(h => h.date.startsWith(String(year)))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(h => {
        const d   = parseDate(h.date);
        const dow = DOW_NAMES[d.getDay()];
        const isWd = d.getDay() >= 1 && d.getDay() <= 5;
        return [h.date, formatDateID(h.date), dow, h.name, h.isNational ? "Nasional" : "Cuti Bersama", isWd ? "Ya" : "Tidak", h.approx ? "Perkiraan" : "Pasti"];
      });
    const csv = [["Tanggal","Tanggal (ID)","Hari","Nama","Jenis","Hari Kerja?","Status"], ...rows].map(r => r.join(",")).join("\n");
    const a   = document.createElement("a");
    a.href    = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = `kalender_kerja_${year}.csv`;
    a.click();
  }

  const totalHolidaysYear   = store.getWeekdayHolidays  ? 0 : 0;
  const holidaysOnWeekdays  = Array.from({ length: 12 }, (_, m) => store.getWeekdayHolidays(year, m)).flat().length;

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      {/* Page header */}
      <div className="mb-6 flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-active-red/5 border border-active-red/10 flex items-center justify-center flex-shrink-0">
          <CalendarDays className="w-5 h-5 text-active-red stroke-[1.5]" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray">Workforce Planning</span>
            <span className="text-[9px] text-neutral-gray/40">›</span>
            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-active-red">Kalender Kerja</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-black tracking-tight mt-0.5">Kalender Kerja</h1>
          <p className="text-[11px] text-neutral-gray font-medium mt-0.5">
            Referensi hari libur nasional &amp; hari kerja efektif — digunakan oleh PPH Calculator dan Monthly Projection.
          </p>
        </div>
      </div>

      {/* Import Modal */}
      {showImport && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-black text-black">Import Default Holidays</p>
              <button onClick={() => setShowImport(false)}>
                <X className="w-4 h-4 text-neutral-gray" />
              </button>
            </div>
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest text-neutral-gray mb-2">Tahun</p>
              <div className="flex gap-2">
                {[2025, 2026, 2027].map(y => (
                  <button key={y} onClick={() => setImportYear(y)}
                    className={`flex-1 py-2 rounded-xl text-[11px] font-black transition-all ${
                      importYear === y ? "bg-black text-white" : "border border-gray-200 text-neutral-gray hover:bg-gray-50"
                    }`}
                  >{y}</button>
                ))}
              </div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
              <p className="text-[10px] text-amber-700">
                <strong>Perhatian:</strong> Data hari libur {importYear} yang sudah ada akan <strong>diganti</strong> dengan data default.
                Data tahun lain tidak terpengaruh.
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setShowImport(false)}
                className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-black text-neutral-gray">Batal</button>
              <button onClick={handleImport}
                className="flex-1 py-2.5 bg-black text-white rounded-xl text-sm font-black hover:bg-neutral-800 transition-all">
                Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Controls */}
      <SCard className="p-4">
        <div className="flex flex-wrap items-center gap-4">
          {/* Year nav */}
          <div className="flex items-center gap-2">
            <button onClick={() => { setYear(y => y - 1); setActiveMonth(null); }}
              className="w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 hover:bg-gray-50 transition-all">
              <ChevronLeft className="w-4 h-4 text-neutral-gray" />
            </button>
            <span className="text-xl font-black text-black w-16 text-center">{year}</span>
            <button onClick={() => { setYear(y => y + 1); setActiveMonth(null); }}
              className="w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 hover:bg-gray-50 transition-all">
              <ChevronRight className="w-4 h-4 text-neutral-gray" />
            </button>
          </div>

          {/* View toggle */}
          <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-xl">
            <button onClick={() => setView("summary")}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                view === "summary" ? "bg-black text-white" : "text-neutral-gray hover:bg-white"
              }`}>Ringkasan</button>
            <button onClick={() => setView("detail")}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                view === "detail" ? "bg-black text-white" : "text-neutral-gray hover:bg-white"
              }`}>Detail</button>
          </div>

          {/* Month filter (detail view) */}
          {view === "detail" && (
            <div className="flex items-center gap-1 flex-wrap">
              <button onClick={() => setActiveMonth(null)}
                className={`px-2.5 py-1 rounded-lg text-[9px] font-black transition-all ${
                  activeMonth === null ? "bg-black text-white" : "border border-gray-200 text-neutral-gray hover:bg-gray-50"
                }`}>Semua</button>
              {MONTH_NAMES.map((m, i) => (
                <button key={i} onClick={() => setActiveMonth(i)}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-black transition-all ${
                    activeMonth === i ? "bg-black text-white" : "border border-gray-200 text-neutral-gray hover:bg-gray-50"
                  }`}>{m}</button>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 text-[9px] text-neutral-gray">
              <span className="font-black text-rose-600">{holidaysOnWeekdays}</span>
              <span>hari libur pada hari kerja {year}</span>
            </div>
            <button onClick={() => setShowImport(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-[9px] font-black uppercase tracking-widest text-neutral-gray hover:bg-gray-50 transition-all">
              <Upload className="w-3 h-3" /> Import Default
            </button>
            <button onClick={exportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-[9px] font-black uppercase tracking-widest text-neutral-gray hover:bg-gray-50 transition-all">
              <Download className="w-3 h-3" /> Export CSV
            </button>
          </div>
        </div>
      </SCard>

      {/* Year status banner */}
      {!hasDataCurrentYear ? (
        /* Year has NO data at all */
        <div className="flex items-start gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-2xl">
          <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-[10px] font-black text-amber-800">
              Tahun {year} belum memiliki data kalender
            </p>
            <p className="text-[10px] text-amber-700 mt-0.5">
              Klik <strong>Inisialisasi</strong> untuk menambahkan 5 libur tetap otomatis,
              lalu tambah libur variabel (Idul Fitri, Nyepi, dll) secara manual.
            </p>
          </div>
          <button
            onClick={() => { store.initializeYear(year); }}
            className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-700 transition-colors"
          >
            <Plus className="w-3 h-3" /> Inisialisasi {year}
          </button>
        </div>
      ) : !hasVariableThisYear && hasDataCurrentYear ? (
        /* Year has only fixed holidays, no variable */
        <div className="flex items-start gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-2xl">
          <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-[10px] font-black text-blue-800">
              {year} — Hanya libur tetap ({allHolsThisYear.length} entri)
            </p>
            <p className="text-[10px] text-blue-700 mt-0.5">
              Libur variabel (Idul Fitri, Nyepi, Maulid, dll) belum diinput.
              {hasDefaultData
                ? <> Klik <strong>Import Default</strong> untuk mengisi data perkiraan 2025–2027.</>
                : <> Tambahkan secara manual setelah pemerintah menerbitkan Kepres/Perpres resmi.</>
              }
            </p>
          </div>
          {hasDefaultData && (
            <button
              onClick={() => { setImportYear(year); setShowImport(true); }}
              className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-colors"
            >
              <Upload className="w-3 h-3" /> Import Default
            </button>
          )}
        </div>
      ) : (
        /* Year has full data */
        <div className="flex items-center gap-3 px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-2xl">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-[10px] text-emerald-700">
              <strong>Tahun {year}</strong> — {allHolsThisYear.length} libur tersimpan
              ({allHolsThisYear.filter(h => h.isNational).length} nasional,{" "}
              {allHolsThisYear.filter(h => !h.isNational).length} cuti bersama).
              Tersinkron ke PPH Calculator &amp; Monthly Projection.
              {allHolsThisYear.some(h => h.approx) && (
                <span className="text-amber-600 ml-1">
                  · Beberapa tanggal bersifat perkiraan — perbarui setelah Kepres terbit.
                </span>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Years with data chips */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[9px] font-black uppercase tracking-widest text-neutral-gray">Data tersedia:</span>
        {yearsWithData.length === 0 ? (
          <span className="text-[9px] text-neutral-gray/50">—</span>
        ) : (
          yearsWithData.map(y => (
            <button key={y} onClick={() => { setYear(y); setActiveMonth(null); }}
              className={`text-[9px] font-black px-2.5 py-1 rounded-lg transition-all ${
                y === year
                  ? "bg-black text-white"
                  : "border border-gray-200 text-neutral-gray hover:bg-gray-50"
              }`}
            >{y}</button>
          ))
        )}
        <span className="text-neutral-gray/30 text-[9px]">·</span>
        <span className="text-[9px] text-neutral-gray/50">Libur tetap (Jan 1, May 1, Jun 1, Aug 17, Dec 25) tersedia untuk semua tahun via Inisialisasi</span>
      </div>

      {/* Content */}
      {view === "summary" ? (
        <div className="space-y-5">
          <AnnualSummary year={year} onSelectMonth={m => { setActiveMonth(m); setView("detail"); }} />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Monthly calendar grid */}
          {activeMonth !== null ? (
            <div className="max-w-sm">
              <MonthCalendar year={year} month={activeMonth} compact={false} />
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {Array.from({ length: 12 }, (_, m) => (
                <div key={m} onClick={() => setActiveMonth(m)} className="cursor-pointer hover:scale-[1.01] transition-transform">
                  <MonthCalendar year={year} month={m} compact={true} />
                </div>
              ))}
            </div>
          )}
          {/* Holiday table */}
          <HolidayTable year={year} filterMonth={activeMonth} />
        </div>
      )}
    </div>
  );
}
