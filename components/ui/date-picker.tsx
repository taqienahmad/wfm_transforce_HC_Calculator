"use client"

import * as React from "react"
import { format, parseISO } from "date-fns"
import { CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const DAYS   = ["Su","Mo","Tu","We","Th","Fr","Sa"]

const triggerBase =
  "flex h-9 w-full items-center justify-start gap-2 rounded-xl border border-gray-100 bg-gray-50 px-3 text-left text-[10px] font-black uppercase tracking-widest transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-1 focus-visible:ring-black/10"

// ── YearNav — shared header row ───────────────────────────────────────────────

function YearNav({ year, onPrev, onNext, label }: {
  year: number; onPrev: () => void; onNext: () => void; label?: string
}) {
  return (
    <div className="flex items-center justify-between mb-3">
      <button onClick={onPrev} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">
        <ChevronLeft className="w-4 h-4 text-neutral-gray" />
      </button>
      <span className="text-[11px] font-black uppercase tracking-widest">{label ?? year}</span>
      <button onClick={onNext} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">
        <ChevronRight className="w-4 h-4 text-neutral-gray" />
      </button>
    </div>
  )
}

// ── MonthGrid — shared 3×4 month button grid ──────────────────────────────────

function MonthGrid({ viewYear, selectedYear, selectedMonth, onSelect }: {
  viewYear: number
  selectedYear?: number
  selectedMonth?: number   // 0-indexed
  onSelect: (month: number) => void
}) {
  return (
    <div className="grid grid-cols-3 gap-1">
      {MONTHS.map((m, i) => {
        const isSelected = selectedYear === viewYear && selectedMonth === i
        return (
          <button
            key={m}
            onClick={() => onSelect(i)}
            className={cn(
              "py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors",
              isSelected
                ? "bg-black text-white"
                : "text-neutral-gray hover:bg-gray-100 hover:text-black"
            )}
          >
            {m}
          </button>
        )
      })}
    </div>
  )
}

// ── DatePicker ─────────────────────────────────────────────────────────────────

interface DatePickerProps {
  value?: Date
  onChange?: (date: Date | undefined) => void
  placeholder?: string
  className?: string
  formatStr?: string
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Pick a date",
  className,
  formatStr = "dd MMM yyyy",
}: DatePickerProps) {
  const today = new Date()
  const [open, setOpen]         = React.useState(false)
  const [view, setView]         = React.useState<"months" | "days">("months")
  const [viewYear, setViewYear] = React.useState(today.getFullYear())
  const [viewMonth, setViewMonth] = React.useState(today.getMonth())

  const handleOpenChange = (o: boolean) => {
    if (o) {
      const base = value ?? today
      setViewYear(base.getFullYear())
      setViewMonth(base.getMonth())
      setView("months")
    }
    setOpen(o)
  }

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1) }
    else setViewMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1) }
    else setViewMonth(m => m + 1)
  }

  // Build day grid cells (null = empty padding)
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const firstDow    = new Date(viewYear, viewMonth, 1).getDay()
  const cells: (number | null)[] = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const isSelected = (d: number) =>
    !!value &&
    value.getFullYear() === viewYear &&
    value.getMonth()    === viewMonth &&
    value.getDate()     === d

  const isToday = (d: number) =>
    today.getFullYear() === viewYear &&
    today.getMonth()    === viewMonth &&
    today.getDate()     === d

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger className={cn(triggerBase, !value && "text-muted-foreground", className)}>
        <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-neutral-gray" />
        {value
          ? format(value, formatStr)
          : <span className="text-neutral-gray">{placeholder}</span>}
      </PopoverTrigger>

      <PopoverContent align="start" className="w-68 p-3">
        {view === "months" ? (
          <>
            <YearNav
              year={viewYear}
              onPrev={() => setViewYear(y => y - 1)}
              onNext={() => setViewYear(y => y + 1)}
            />
            <MonthGrid
              viewYear={viewYear}
              selectedYear={value?.getFullYear()}
              selectedMonth={value?.getMonth()}
              onSelect={m => { setViewMonth(m); setView("days") }}
            />
          </>
        ) : (
          <>
            {/* Day-view header: back arrow + "Mon YYYY" + prev/next month */}
            <div className="flex items-center justify-between mb-3">
              <button
                onClick={() => setView("months")}
                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
                title="Back to month picker"
              >
                <ChevronLeft className="w-4 h-4 text-neutral-gray" />
              </button>
              <button
                onClick={() => setView("months")}
                className="text-[11px] font-black uppercase tracking-widest hover:text-black transition-colors"
              >
                {MONTHS[viewMonth]} {viewYear}
              </button>
              <div className="flex gap-0.5">
                <button onClick={prevMonth} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">
                  <ChevronLeft className="w-3.5 h-3.5 text-neutral-gray" />
                </button>
                <button onClick={nextMonth} className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">
                  <ChevronRight className="w-3.5 h-3.5 text-neutral-gray" />
                </button>
              </div>
            </div>

            {/* Day-of-week headers */}
            <div className="grid grid-cols-7 mb-1">
              {DAYS.map(d => (
                <div key={d} className="h-7 flex items-center justify-center text-[9px] font-bold text-neutral-gray uppercase">
                  {d}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7">
              {cells.map((d, i) => (
                <div key={i} className="h-8 flex items-center justify-center">
                  {d !== null && (
                    <button
                      onClick={() => { onChange?.(new Date(viewYear, viewMonth, d)); setOpen(false) }}
                      className={cn(
                        "h-7 w-7 rounded-full text-[11px] font-bold transition-colors",
                        isSelected(d)
                          ? "bg-black text-white"
                          : isToday(d)
                          ? "border border-black text-black hover:bg-gray-100"
                          : "text-black hover:bg-gray-100"
                      )}
                    >
                      {d}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

// ── MonthPicker ────────────────────────────────────────────────────────────────

interface MonthPickerProps {
  value?: string   // "YYYY-MM"
  onChange?: (val: string) => void
  placeholder?: string
  className?: string
}

export function MonthPicker({ value, onChange, placeholder = "Pick a month", className }: MonthPickerProps) {
  const today = new Date()
  const [open, setOpen]         = React.useState(false)
  const [viewYear, setViewYear] = React.useState(today.getFullYear())

  const handleOpenChange = (o: boolean) => {
    if (o) setViewYear(value ? parseInt(value.slice(0, 4)) : today.getFullYear())
    setOpen(o)
  }

  const displayDate = value ? parseISO(`${value}-01`) : undefined
  const selYear  = value ? parseInt(value.slice(0, 4)) : undefined
  const selMonth = value ? parseInt(value.slice(5, 7)) - 1 : undefined

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger className={cn(triggerBase, "min-w-40", !value && "text-muted-foreground", className)}>
        <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-neutral-gray" />
        {displayDate
          ? format(displayDate, "MMM yyyy")
          : <span className="text-neutral-gray">{placeholder}</span>}
      </PopoverTrigger>

      <PopoverContent align="start" className="w-60 p-3">
        <YearNav
          year={viewYear}
          onPrev={() => setViewYear(y => y - 1)}
          onNext={() => setViewYear(y => y + 1)}
        />
        <MonthGrid
          viewYear={viewYear}
          selectedYear={selYear}
          selectedMonth={selMonth}
          onSelect={m => {
            onChange?.(`${viewYear}-${String(m + 1).padStart(2, '0')}`)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
