/**
 * Calendar Store — manages national holidays and working-day references
 * Persisted to localStorage so data survives page refresh.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface CalendarHoliday {
  id:         string;
  date:       string;   // "YYYY-MM-DD"
  name:       string;
  isNational: boolean;
  approx?:    boolean;  // true = Islamic/Hindu calendar estimate
}

export interface CalendarState {
  holidays: CalendarHoliday[];
  // CRUD
  addHoliday:    (h: Omit<CalendarHoliday, "id">) => void;
  updateHoliday: (id: string, updates: Partial<Omit<CalendarHoliday, "id">>) => void;
  removeHoliday: (id: string) => void;
  bulkImport:    (items: Omit<CalendarHoliday, "id">[], replace?: boolean) => void;
  clearYear:     (year: number) => void;
  // Year management
  hasDataForYear:   (year: number) => boolean;
  getYearsWithData: () => number[];
  initializeYear:   (year: number) => void;  // adds fixed holidays only
  // Derived helpers
  getHolidaysInMonth:    (year: number, month: number) => CalendarHoliday[];
  getWeekdayHolidays:    (year: number, month: number, pattern?: "mon-fri" | "mon-sat" | "mon-thu") => CalendarHoliday[];
  getEffectiveWorkDays:  (year: number, month: number, calendarDays: number, pattern?: "mon-fri" | "mon-sat" | "mon-thu") => number;
}

// ── Fixed-date holidays (same date every year) ────────────────────────────────
// These repeat annually and are auto-generated for any year.

export const FIXED_ANNUAL_HOLIDAYS: Array<{ mmdd: string; name: string }> = [
  { mmdd: "01-01", name: "Tahun Baru Masehi" },
  { mmdd: "05-01", name: "Hari Buruh Internasional" },
  { mmdd: "06-01", name: "Hari Lahir Pancasila" },
  { mmdd: "08-17", name: "Hari Kemerdekaan RI" },
  { mmdd: "12-25", name: "Hari Natal" },
];

// Variable holidays that change date each year (Islamic/Hindu calendar).
// Need manual entry per year once government announces official dates.
export const VARIABLE_HOLIDAY_LABELS = [
  "Isra Miraj", "Tahun Baru Imlek", "Hari Raya Nyepi",
  "Idul Fitri", "Wafat Isa Almasih", "Kenaikan Isa Almasih",
  "Hari Raya Waisak", "Idul Adha", "Tahun Baru Islam", "Maulid Nabi",
  "Cuti Bersama",
];

/** Generate the 5 fixed-date holidays for any year. */
export function generateFixedHolidaysForYear(year: number): Omit<CalendarHoliday, "id">[] {
  return FIXED_ANNUAL_HOLIDAYS.map(h => ({
    date:       `${year}-${h.mmdd}`,
    name:       `${h.name} ${year}`,
    isNational: true,
    approx:     false,
  }));
}

// ── Default Indonesian National Holidays ─────────────────────────────────────
// Fixed dates are exact. Islamic/Hindu dates are approximate (±1–2 days).
// Updated when government issues Kepres/Perpres/SKB 3 Menteri.

export const DEFAULT_HOLIDAYS_ID: Omit<CalendarHoliday, "id">[] = [
  // ── 2025 ──────────────────────────────────────────────────────────────────
  { date: "2025-01-01", name: "Tahun Baru Masehi 2025",              isNational: true  },
  { date: "2025-01-27", name: "Isra Miraj Nabi Muhammad SAW",         isNational: true  },
  { date: "2025-01-28", name: "Cuti Bersama Isra Miraj",              isNational: false },
  { date: "2025-01-29", name: "Tahun Baru Imlek 2576",                isNational: true  },
  { date: "2025-03-29", name: "Hari Raya Nyepi 1947 Saka",            isNational: true  },
  { date: "2025-03-31", name: "Idul Fitri 1446H H−1",                 isNational: true  },
  { date: "2025-04-01", name: "Idul Fitri 1446H",                     isNational: true  },
  { date: "2025-04-02", name: "Idul Fitri 1446H H+1",                 isNational: true  },
  { date: "2025-04-03", name: "Cuti Bersama Idul Fitri",              isNational: false },
  { date: "2025-04-04", name: "Cuti Bersama Idul Fitri",              isNational: false },
  { date: "2025-04-07", name: "Cuti Bersama Idul Fitri",              isNational: false },
  { date: "2025-04-18", name: "Wafat Isa Almasih (Good Friday)",      isNational: true  },
  { date: "2025-05-01", name: "Hari Buruh Internasional",             isNational: true  },
  { date: "2025-05-12", name: "Hari Raya Waisak 2569 BE",             isNational: true  },
  { date: "2025-05-29", name: "Kenaikan Isa Almasih",                 isNational: true  },
  { date: "2025-06-01", name: "Hari Lahir Pancasila",                 isNational: true  },
  { date: "2025-06-06", name: "Idul Adha 1446H",                      isNational: true  },
  { date: "2025-06-27", name: "Tahun Baru Islam 1447H",               isNational: true  },
  { date: "2025-08-17", name: "Hari Kemerdekaan RI ke-80",            isNational: true  },
  { date: "2025-09-05", name: "Maulid Nabi Muhammad SAW 1447H",       isNational: true  },
  { date: "2025-12-25", name: "Hari Natal",                           isNational: true  },
  { date: "2025-12-26", name: "Cuti Bersama Natal",                   isNational: false },
  // ── 2026 (Approximate for Islamic/Hindu) ──────────────────────────────────
  { date: "2026-01-01", name: "Tahun Baru Masehi 2026",              isNational: true  },
  { date: "2026-01-17", name: "Tahun Baru Imlek 2577",                isNational: true, approx: true  },
  { date: "2026-03-08", name: "Isra Miraj Nabi Muhammad SAW",         isNational: true, approx: true  },
  { date: "2026-03-19", name: "Hari Raya Nyepi 1948 Saka",            isNational: true, approx: true  },
  { date: "2026-03-20", name: "Idul Fitri 1447H",                     isNational: true, approx: true  },
  { date: "2026-03-21", name: "Idul Fitri 1447H H+1",                 isNational: true, approx: true  },
  { date: "2026-04-03", name: "Wafat Isa Almasih (Good Friday)",      isNational: true, approx: true  },
  { date: "2026-05-01", name: "Hari Buruh Internasional",             isNational: true  },
  { date: "2026-05-14", name: "Kenaikan Isa Almasih",                 isNational: true, approx: true  },
  { date: "2026-05-16", name: "Hari Raya Waisak 2570 BE",             isNational: true, approx: true  },
  { date: "2026-05-27", name: "Idul Adha 1447H",                      isNational: true, approx: true  },
  { date: "2026-06-01", name: "Hari Lahir Pancasila",                 isNational: true  },
  { date: "2026-06-17", name: "Tahun Baru Islam 1448H",               isNational: true, approx: true  },
  { date: "2026-08-17", name: "Hari Kemerdekaan RI ke-81",            isNational: true  },
  { date: "2026-08-27", name: "Maulid Nabi Muhammad SAW 1448H",       isNational: true, approx: true  },
  { date: "2026-12-25", name: "Hari Natal",                           isNational: true  },
  // ── 2027 (Approximate) ────────────────────────────────────────────────────
  { date: "2027-01-01", name: "Tahun Baru Masehi 2027",              isNational: true  },
  { date: "2027-01-26", name: "Tahun Baru Imlek 2578",                isNational: true, approx: true  },
  { date: "2027-02-25", name: "Isra Miraj Nabi Muhammad SAW",         isNational: true, approx: true  },
  { date: "2027-03-08", name: "Hari Raya Nyepi 1949 Saka",            isNational: true, approx: true  },
  { date: "2027-03-09", name: "Idul Fitri 1448H",                     isNational: true, approx: true  },
  { date: "2027-03-10", name: "Idul Fitri 1448H H+1",                 isNational: true, approx: true  },
  { date: "2027-03-26", name: "Wafat Isa Almasih (Good Friday)",      isNational: true, approx: true  },
  { date: "2027-05-01", name: "Hari Buruh Internasional",             isNational: true  },
  { date: "2027-05-06", name: "Kenaikan Isa Almasih",                 isNational: true, approx: true  },
  { date: "2027-05-17", name: "Idul Adha 1448H",                      isNational: true, approx: true  },
  { date: "2027-05-24", name: "Hari Raya Waisak 2571 BE",             isNational: true, approx: true  },
  { date: "2027-06-01", name: "Hari Lahir Pancasila",                 isNational: true  },
  { date: "2027-06-07", name: "Tahun Baru Islam 1449H",               isNational: true, approx: true  },
  { date: "2027-08-16", name: "Maulid Nabi Muhammad SAW 1449H",       isNational: true, approx: true  },
  { date: "2027-08-17", name: "Hari Kemerdekaan RI ke-82",            isNational: true  },
  { date: "2027-12-25", name: "Hari Natal",                           isNational: true  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function isWeekday(date: Date, pattern: "mon-fri" | "mon-sat" | "mon-thu" = "mon-fri"): boolean {
  const dow = date.getDay();
  if (pattern === "mon-fri") return dow >= 1 && dow <= 5;
  if (pattern === "mon-sat") return dow >= 1 && dow <= 6;
  if (pattern === "mon-thu") return dow >= 1 && dow <= 4;
  return false;
}

let _idCounter = Date.now();
function newId() { return String(++_idCounter); }

// ── Store ─────────────────────────────────────────────────────────────────────

export const useCalendarStore = create<CalendarState>()(
  persist(
    (set, get) => ({
      holidays: DEFAULT_HOLIDAYS_ID.map(h => ({ ...h, id: newId() })),

      addHoliday: (h) => set(s => ({
        holidays: [...s.holidays, { ...h, id: newId() }],
      })),

      updateHoliday: (id, updates) => set(s => ({
        holidays: s.holidays.map(h => h.id === id ? { ...h, ...updates } : h),
      })),

      removeHoliday: (id) => set(s => ({
        holidays: s.holidays.filter(h => h.id !== id),
      })),

      bulkImport: (items, replace = false) => set(s => {
        const newItems = items.map(h => ({ ...h, id: newId() }));
        return { holidays: replace ? newItems : [...s.holidays, ...newItems] };
      }),

      clearYear: (year) => set(s => ({
        holidays: s.holidays.filter(h => !h.date.startsWith(String(year))),
      })),

      hasDataForYear: (year) => {
        return get().holidays.some(h => h.date.startsWith(String(year)));
      },

      getYearsWithData: () => {
        const years = new Set(get().holidays.map(h => Number(h.date.slice(0, 4))));
        return [...years].sort((a, b) => a - b);
      },

      initializeYear: (year) => {
        // Only add fixed holidays that don't already exist for that year
        const existing = new Set(
          get().holidays.filter(h => h.date.startsWith(String(year))).map(h => h.date)
        );
        const toAdd = generateFixedHolidaysForYear(year)
          .filter(h => !existing.has(h.date))
          .map(h => ({ ...h, id: newId() }));
        if (toAdd.length > 0) {
          set(s => ({ holidays: [...s.holidays, ...toAdd] }));
        }
      },

      getHolidaysInMonth: (year, month) => {
        const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
        return get().holidays.filter(h => h.date.startsWith(prefix));
      },

      getWeekdayHolidays: (year, month, pattern = "mon-fri") => {
        const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
        return get().holidays.filter(h => {
          if (!h.date.startsWith(prefix)) return false;
          return isWeekday(parseDate(h.date), pattern);
        });
      },

      getEffectiveWorkDays: (year, month, calendarDays, pattern = "mon-fri") => {
        const weekdayHolidays = get().getWeekdayHolidays(year, month, pattern);
        return Math.max(0, calendarDays - weekdayHolidays.length);
      },
    }),
    { name: "wfm-calendar-store" }
  )
);
