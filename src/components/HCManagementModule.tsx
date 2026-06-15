import React, { useState, useMemo, useDeferredValue } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker, MonthPicker } from "@/components/ui/date-picker";
import { format as formatDate } from "date-fns";
import { useHCStore, type EmployeeFormData } from "@/store/hcStore";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { ToastContainer, useToast } from "@/components/ui/toast";
import { 
  ArrowLeft, 
  Users, 
  UserMinus, 
  TrendingUp, 
  Filter, 
  Search,
  Download,
  Mail,
  MoreHorizontal,
  Briefcase,
  Calendar,
  AlertCircle,
  Plus,
  Edit2,
  Trash2,
  Save,
  X,
  History,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  LineChart, 
  Line,
  AreaChart,
  Area,
  Legend
} from "recharts";

interface HCManagementModuleProps {
  onBack: () => void;
}

const LANGUAGES = ["English", "Indonesian", "Japanese"];

const STATUS_COLORS: Record<string, string> = {
  ACTIVE:        'bg-green-50 text-green-600 hover:bg-green-50',
  STANDBY:       'bg-amber-50 text-amber-600 hover:bg-amber-50',
  TRAINING:      'bg-blue-50 text-blue-600 hover:bg-blue-50',
  LEAVE:         'bg-orange-50 text-orange-500 hover:bg-orange-50',
  RESIGN:        'bg-red-50 text-active-red hover:bg-red-50',
  TERMINATE:     'bg-gray-100 text-neutral-gray hover:bg-gray-100',
  FAIL_TRAINING: 'bg-purple-50 text-purple-600 hover:bg-purple-50',
}
const STATUS_DOT: Record<string, string> = {
  ACTIVE: 'bg-green-500', STANDBY: 'bg-amber-400', TRAINING: 'bg-blue-400',
  LEAVE: 'bg-orange-400', RESIGN: 'bg-red-500', TERMINATE: 'bg-gray-300',
  FAIL_TRAINING: 'bg-purple-400',
}

function StatusBadge({ code, name, dot }: { code: string; name: string; dot?: boolean }) {
  if (dot) {
    return (
      <div className="flex items-center gap-1.5">
        <div className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[code] ?? 'bg-gray-300'}`} />
        <span className="text-[10px] font-bold text-black uppercase">{name}</span>
      </div>
    )
  }
  return (
    <Badge variant="secondary" className={`text-[9px] font-black uppercase tracking-widest ${STATUS_COLORS[code] ?? 'bg-gray-100 text-neutral-gray'}`}>
      {name}
    </Badge>
  )
}

const BLANK_FORM: EmployeeFormData = {
  employee_name: "", nik: "", email: "", position: "",
  employment_type: "permanent", current_status_id: 1,
  current_project_id: null, join_date: formatDate(new Date(), 'yyyy-MM-dd'),
}

const MV_COLORS: Record<string, string> = {
  JOIN:       'bg-green-50 text-green-600',
  RESIGN:     'bg-red-50 text-active-red',
  TRANSFER:   'bg-blue-50 text-blue-600',
  STATUS_CHG: 'bg-amber-50 text-amber-600',
  TERMINATE:  'bg-gray-100 text-neutral-gray',
  PROMOTE:    'bg-purple-50 text-purple-600',
}

function HistoryPanel() {
  // Individual selectors → each gives a stable reference, only re-renders when that slice changes
  const movements       = useHCStore(s => s.movements)
  const employees       = useHCStore(s => s.employees)
  const deletedEmployees = useHCStore(s => s.deletedEmployees)
  const statuses        = useHCStore(s => s.statuses)
  const projects        = useHCStore(s => s.projects)
  const movementTypes   = useHCStore(s => s.movementTypes)

  const [rawSearch, setRawSearch] = useState("")
  const [filterMvType, setFilterMvType] = useState("all")
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 10

  // Deferred value — React 18 scheduler commits filter + counter in the same pass,
  // eliminating the concurrent-mode interleave that caused stale rows.
  const historySearch = useDeferredValue(rawSearch)
  const isStale = rawSearch !== historySearch

  // Inline — no memo chain that can go stale between renders
  const allKnownEmployees = [...employees, ...deletedEmployees]
  const q = historySearch.trim().toLowerCase()
  const filteredHistory = [...movements]
    .sort((a, b) => b.effective_date.localeCompare(a.effective_date))
    .filter(m => {
      if (filterMvType !== "all" && String(m.movement_type_id) !== filterMvType) return false
      if (q) {
        const emp = allKnownEmployees.find(e => e.employee_id === m.employee_id)
        const name = emp?.employee_name?.toLowerCase() ?? ''
        const nik  = emp?.nik?.toLowerCase() ?? ''
        if (!name.includes(q) && !nik.includes(q)) return false
      }
      return true
    })

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / PAGE_SIZE))
  const safePage   = Math.min(page, totalPages)
  const pagedHistory = filteredHistory.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  // Reset to page 1 whenever filters change
  const handleSearchChange = (v: string) => { setRawSearch(v); setPage(1) }
  const handleTypeChange   = (v: string) => { setFilterMvType(v); setPage(1) }

  const resolveStatus = (id: number | null) =>
    id ? (statuses.find(s => s.status_id === id)?.status_name ?? '—') : '—'
  const resolveProject = (id: number | null) =>
    id ? (projects.find(p => p.project_id === id)?.project_name ?? '—') : '—'

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-gray-50 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-gray pointer-events-none" />
          <Input
            placeholder="Search employee name or NIK..."
            value={rawSearch}
            onChange={e => handleSearchChange(e.target.value)}
            className="pl-10 bg-gray-50 border-none text-[11px] font-bold uppercase tracking-tight focus-visible:ring-1 focus-visible:ring-black"
          />
        </div>
        <Select value={filterMvType} onValueChange={handleTypeChange}>
          <SelectTrigger className="bg-gray-50 border-gray-100 text-[10px] font-black uppercase tracking-widest min-w-[160px] rounded-xl">
            <span>
              {filterMvType === "all"
                ? "All events"
                : (movementTypes.find(t => String(t.movement_type_id) === filterMvType)?.movement_name ?? "All events")}
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-[10px] font-black uppercase tracking-widest">All events</SelectItem>
            {movementTypes.map(t => (
              <SelectItem key={t.movement_type_id} value={String(t.movement_type_id)} className="text-[10px] font-black uppercase tracking-widest">
                {t.movement_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="ml-auto text-[9px] font-black text-neutral-gray uppercase tracking-widest whitespace-nowrap">
          {filteredHistory.length} record{filteredHistory.length !== 1 ? 's' : ''}
        </p>
      </div>

      <div className={`transition-opacity duration-150 ${isStale ? 'opacity-50' : 'opacity-100'}`}>
      {/* Desktop table */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest">Employee</th>
              <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest">Event</th>
              <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest">Change</th>
              <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest whitespace-nowrap">Effective Date</th>
              <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest">Remarks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 text-xs">
            {pagedHistory.map(m => {
              const emp = allKnownEmployees.find(e => e.employee_id === m.employee_id)
              const isDeleted = !!emp && !employees.find(e => e.employee_id === m.employee_id)
              const mvType = movementTypes.find(t => t.movement_type_id === m.movement_type_id)
              const mvCode = mvType?.movement_code ?? ''
              let changeFrom = '—', changeTo = '—'
              if (m.movement_type_id === 3) {
                changeFrom = resolveProject(m.old_project_id)
                changeTo   = resolveProject(m.new_project_id)
              } else {
                changeFrom = resolveStatus(m.old_status_id)
                changeTo   = resolveStatus(m.new_status_id)
              }
              return (
                <tr key={m.movement_id} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-6 py-4">
                    {emp ? (
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-[10px] shrink-0 ${isDeleted ? 'bg-red-50 border-red-100 text-active-red' : 'bg-gray-100 border-gray-200 text-neutral-gray'}`}>
                          {emp.employee_name.split(' ').map(n => n[0]).join('')}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className={`font-bold whitespace-nowrap ${isDeleted ? 'text-neutral-gray line-through' : 'text-black'}`}>{emp.employee_name}</p>
                            {isDeleted && <span className="text-[8px] font-black uppercase tracking-widest bg-red-50 text-active-red px-1.5 py-0.5 rounded">Removed</span>}
                          </div>
                          <p className="text-[10px] text-neutral-gray uppercase tracking-tighter mt-0.5">{emp.nik}</p>
                        </div>
                      </div>
                    ) : (
                      <span className="text-neutral-gray text-[10px] font-bold uppercase">Unknown</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant="secondary" className={`text-[9px] font-black uppercase tracking-widest ${MV_COLORS[mvCode] ?? 'bg-gray-100 text-neutral-gray'}`}>
                      {mvType?.movement_name ?? '—'}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold">
                      <span className="text-neutral-gray">{changeFrom}</span>
                      {changeFrom !== '—' && changeTo !== '—' && <ArrowRight className="w-3 h-3 text-neutral-gray shrink-0" />}
                      <span className="text-black">{changeTo}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-bold text-neutral-gray whitespace-nowrap">{m.effective_date}</td>
                  <td className="px-6 py-4 text-[11px] text-neutral-gray max-w-[200px] truncate">{m.remarks ?? '—'}</td>
                </tr>
              )
            })}
            {pagedHistory.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-16 text-center text-[10px] font-black text-neutral-gray uppercase tracking-widest">
                  No records found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="block lg:hidden divide-y divide-gray-50">
        {pagedHistory.map(m => {
          const emp = allKnownEmployees.find(e => e.employee_id === m.employee_id)
          const isDeleted = !!emp && !employees.find(e => e.employee_id === m.employee_id)
          const mvType = movementTypes.find(t => t.movement_type_id === m.movement_type_id)
          const mvCode = mvType?.movement_code ?? ''
          let changeFrom = '—', changeTo = '—'
          if (m.movement_type_id === 3) {
            changeFrom = resolveProject(m.old_project_id)
            changeTo   = resolveProject(m.new_project_id)
          } else {
            changeFrom = resolveStatus(m.old_status_id)
            changeTo   = resolveStatus(m.new_status_id)
          }
          return (
            <div key={m.movement_id} className="p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-full border flex items-center justify-center font-bold text-[10px] shrink-0 ${isDeleted ? 'bg-red-50 border-red-100 text-active-red' : 'bg-gray-100 border-gray-200 text-neutral-gray'}`}>
                    {emp ? emp.employee_name.split(' ').map(n => n[0]).join('') : '?'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className={`font-bold text-sm ${isDeleted ? 'text-neutral-gray line-through' : 'text-black'}`}>{emp?.employee_name ?? 'Unknown'}</p>
                      {isDeleted && <span className="text-[8px] font-black uppercase tracking-widest bg-red-50 text-active-red px-1.5 py-0.5 rounded">Removed</span>}
                    </div>
                    <p className="text-[10px] text-neutral-gray uppercase tracking-tighter mt-0.5">{emp?.nik ?? '—'}</p>
                  </div>
                </div>
                <Badge variant="secondary" className={`text-[9px] font-black uppercase tracking-widest ${MV_COLORS[mvCode] ?? 'bg-gray-100 text-neutral-gray'}`}>
                  {mvType?.movement_name ?? '—'}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 bg-gray-50/50 p-3 rounded-xl border border-gray-100 text-[10px]">
                <div className="col-span-2">
                  <p className="font-bold text-neutral-gray uppercase tracking-widest mb-0.5">Change</p>
                  <div className="flex items-center gap-1.5 font-bold">
                    <span className="text-neutral-gray">{changeFrom}</span>
                    {changeFrom !== '—' && changeTo !== '—' && <ArrowRight className="w-3 h-3 text-neutral-gray shrink-0" />}
                    <span className="text-black">{changeTo}</span>
                  </div>
                </div>
                <div>
                  <p className="font-bold text-neutral-gray uppercase tracking-widest mb-0.5">Date</p>
                  <p className="font-bold text-black">{m.effective_date}</p>
                </div>
                <div>
                  <p className="font-bold text-neutral-gray uppercase tracking-widest mb-0.5">Remarks</p>
                  <p className="font-bold text-black truncate">{m.remarks ?? '—'}</p>
                </div>
              </div>
            </div>
          )
        })}
        {pagedHistory.length === 0 && (
          <div className="py-16 text-center text-[10px] font-black text-neutral-gray uppercase tracking-widest">
            No records found
          </div>
        )}
      </div>
      </div>{/* end stale wrapper */}

      {/* Pagination bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-4 px-5 py-3 border-t border-gray-50">
          <p className="text-[9px] font-black text-neutral-gray uppercase tracking-widest whitespace-nowrap">
            {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredHistory.length)} of {filteredHistory.length}
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(1)}
              disabled={safePage === 1}
              className="h-7 w-7 flex items-center justify-center rounded-lg text-neutral-gray hover:bg-gray-100 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              aria-label="First page"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="h-7 w-7 flex items-center justify-center rounded-lg text-neutral-gray hover:bg-gray-100 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(n => n === 1 || n === totalPages || Math.abs(n - safePage) <= 1)
              .reduce<(number | '…')[]>((acc, n, i, arr) => {
                if (i > 0 && n - (arr[i - 1] as number) > 1) acc.push('…')
                acc.push(n)
                return acc
              }, [])
              .map((n, i) =>
                n === '…'
                  ? <span key={`ellipsis-${i}`} className="h-7 w-7 flex items-center justify-center text-[10px] font-bold text-neutral-gray">…</span>
                  : <button
                      key={n}
                      onClick={() => setPage(n as number)}
                      className={`h-7 w-7 flex items-center justify-center rounded-lg text-[10px] font-black transition-colors
                        ${safePage === n ? 'bg-black text-white' : 'text-neutral-gray hover:bg-gray-100'}`}
                    >
                      {n}
                    </button>
              )
            }
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="h-7 w-7 flex items-center justify-center rounded-lg text-neutral-gray hover:bg-gray-100 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              aria-label="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setPage(totalPages)}
              disabled={safePage === totalPages}
              className="h-7 w-7 flex items-center justify-center rounded-lg text-neutral-gray hover:bg-gray-100 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              aria-label="Last page"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function HCManagementModule({ onBack }: HCManagementModuleProps) {
  const [activeView, setActiveView] = useState("overview");

  const { toasts, toast, dismiss } = useToast();
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
  const [currentRole, setCurrentRole] = useState<"admin" | "agent">("admin");
  const [searchQuery, setSearchQuery] = useState("");

  const [filterMode, setFilterMode] = useState<"month" | "range" | "single">("month");
  const [filterMonth, setFilterMonth] = useState<string | undefined>(undefined);
  const [filterDateFrom, setFilterDateFrom] = useState<Date | undefined>(undefined);
  const [filterDateTo, setFilterDateTo] = useState<Date | undefined>(undefined);
  const [filterSingleDate, setFilterSingleDate] = useState<Date | undefined>(undefined);
  const [selectedSite, setSelectedSite] = useState<number | "all">("all");
  const [selectedUnit, setSelectedUnit] = useState<number | "all">("all");
  const [selectedProject, setSelectedProject] = useState<number | "all">("all");
  const [selectedLanguage, setSelectedLanguage] = useState("all");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<EmployeeFormData>(BLANK_FORM);

  // Employee tab filters
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterEmpType, setFilterEmpType] = useState<string>("all");
  const [empPage, setEmpPage] = useState(1);
  const EMP_PAGE_SIZE = 10;

  const store = useHCStore();
  const activeFilters = { site_id: selectedSite, unit_id: selectedUnit, project_id: selectedProject, search: searchQuery };
  const allEmployeeViews = store.getEmployeeViews(activeFilters);

  // Apply date filter on top of the store-level filters
  const employeeViews = allEmployeeViews.filter(e => {
    const d = e.join_date // "YYYY-MM-DD"
    if (filterMode === "month" && filterMonth)       return d.startsWith(filterMonth)
    if (filterMode === "single" && filterSingleDate) return d === formatDate(filterSingleDate, 'yyyy-MM-dd')
    if (filterMode === "range") {
      if (filterDateFrom && d < formatDate(filterDateFrom, 'yyyy-MM-dd')) return false
      if (filterDateTo   && d > formatDate(filterDateTo,   'yyyy-MM-dd')) return false
    }
    return true
  });

  const summary = store.getSummary(activeFilters);
  const trend = store.getMonthlyTrend();

  const isDateFiltered =
    (filterMode === "month"  && !!filterMonth) ||
    (filterMode === "single" && !!filterSingleDate) ||
    (filterMode === "range"  && (!!filterDateFrom || !!filterDateTo));

  const isGlobalFiltered = selectedSite !== "all" || selectedUnit !== "all" || selectedProject !== "all" || isDateFiltered;

  const resetGlobalFilters = () => {
    setSelectedSite("all"); setSelectedUnit("all"); setSelectedProject("all");
    setFilterMonth(undefined); setFilterDateFrom(undefined); setFilterDateTo(undefined); setFilterSingleDate(undefined);
    setEmpPage(1);
  };

  // Derived filter options from store
  const siteOptions = store.sites;
  const unitOptions = store.units.filter(u => selectedSite === "all" || u.site_id === selectedSite);
  const projectOptions = store.projects.filter(p => {
    if (selectedUnit === "all" && selectedSite === "all") return true;
    const op = store.ops.find(o => o.ops_id === p.ops_id);
    if (!op) return false;
    if (selectedUnit !== "all") return op.unit_id === selectedUnit;
    const unit = store.units.find(u => u.unit_id === op.unit_id);
    return unit?.site_id === selectedSite;
  });

  const handleEdit = (employee_id: number) => {
    const v = store.getEmployeeViews().find(e => e.employee_id === employee_id);
    if (!v) return;
    setEditingId(employee_id);
    setFormData({
      employee_name:      v.employee_name,
      nik:                v.nik,
      email:              v.email,
      position:           v.position,
      employment_type:    v.employment_type,
      current_status_id:  v.status_id,
      current_project_id: v.project_id,
      join_date:          v.join_date,
    });
    setIsFormOpen(true);
  };

  const handleDelete = (employee_id: number) => setDeleteTarget(employee_id);

  const confirmDelete = () => {
    if (!deleteTarget) return;
    store.deleteEmployee(deleteTarget);
    toast("Identity removed successfully", "success");
    setDeleteTarget(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId !== null) {
      store.updateEmployee(editingId, formData);
      toast("Identity updated successfully", "success");
    } else {
      store.createEmployee(formData);
      toast("New identity initialized", "success");
    }
    setIsFormOpen(false);
    setEditingId(null);
    setFormData(BLANK_FORM);
  };

  const renderOverview = () => (
    <div className="space-y-6 sm:space-y-8">
      {/* Top Stats — live from store */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm relative overflow-hidden group">
          <div className="absolute right-0 top-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity hidden sm:block">
            <Users className="w-16 h-16 text-black" />
          </div>
          <p className="text-[9px] sm:text-[10px] font-bold text-neutral-gray uppercase tracking-widest mb-1">Total Active HC</p>
          <div className="flex items-end gap-3">
            <p className="text-2xl sm:text-3xl font-black text-black">{String(summary.totalHC).padStart(3, '0')}</p>
            <span className="text-active-red font-bold text-[10px] sm:text-xs mb-1">
              {summary.joinsThisMonth > 0 ? `+${summary.joinsThisMonth} this month` : 'No joins this month'}
            </span>
          </div>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-[9px] sm:text-[10px] font-bold text-neutral-gray uppercase tracking-widest mb-3">HC Breakdown</p>
          <div className="space-y-1.5">
            {[
              { label: 'Active',   val: summary.active,   color: 'bg-green-500'  },
              { label: 'Standby',  val: summary.standby,  color: 'bg-amber-400'  },
              { label: 'On Leave', val: summary.onLeave,  color: 'bg-orange-400' },
            ].map(r => (
              <div key={r.label} className="flex items-center justify-between text-[10px]">
                <div className="flex items-center gap-1.5">
                  <div className={`w-1.5 h-1.5 rounded-full ${r.color}`} />
                  <span className="font-bold text-neutral-gray uppercase tracking-widest">{r.label}</span>
                </div>
                <span className="font-black text-black">{r.val}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-[9px] sm:text-[10px] font-bold text-neutral-gray uppercase tracking-widest mb-3">Non-HC</p>
          <div className="space-y-1.5">
            {[
              { label: 'In Training',      val: summary.training,     color: 'bg-blue-400'   },
              { label: 'Not Pass Training', val: summary.failTraining, color: 'bg-purple-400' },
              { label: 'Resigned',          val: summary.resigned,     color: 'bg-red-400'    },
              { label: 'Terminated',        val: summary.terminated,   color: 'bg-gray-400'   },
            ].map(r => (
              <div key={r.label} className="flex items-center justify-between text-[10px]">
                <div className="flex items-center gap-1.5">
                  <div className={`w-1.5 h-1.5 rounded-full ${r.color}`} />
                  <span className="font-bold text-neutral-gray uppercase tracking-widest">{r.label}</span>
                </div>
                <span className="font-black text-black">{r.val}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm relative overflow-hidden group sm:col-span-2 lg:col-span-1">
          <p className="text-[9px] sm:text-[10px] font-bold text-neutral-gray uppercase tracking-widest mb-1">Total Headcount</p>
          <div className="flex items-end gap-3">
            <p className="text-2xl sm:text-3xl font-black text-black">{String(employeeViews.length).padStart(3, '0')}</p>
            <span className="text-neutral-gray font-bold text-[10px] sm:text-xs mb-1">All statuses</span>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-black uppercase tracking-tight">Growth vs Attrition Trends</h3>
              <p className="text-[9px] text-neutral-gray font-bold uppercase tracking-widest mt-1">Last 6 months — from movement log</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5 text-[8px] sm:text-[9px] font-bold uppercase text-neutral-gray">
                <div className="w-2 h-2 rounded-full bg-active-red" /> Hiring
              </div>
              <div className="flex items-center gap-1.5 text-[8px] sm:text-[9px] font-bold uppercase text-neutral-gray">
                <div className="w-2 h-2 rounded-full bg-black" /> Attrition %
              </div>
            </div>
          </div>
          <div className="h-[250px] sm:h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="colorHiring" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D1102B" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#D1102B" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 700 }} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)' }} />
                <Area type="monotone" dataKey="hiring" stroke="#D1102B" fillOpacity={1} fill="url(#colorHiring)" strokeWidth={2} />
                <Line type="monotone" dataKey="attrition" stroke="#000" strokeWidth={2} dot={{ r: 4, fill: '#000' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm">
          <h3 className="text-xs sm:text-sm font-bold text-black uppercase tracking-tight mb-6">Live Summary Metrics</h3>
          <div className="space-y-4 sm:space-y-6">
            {[
              {
                label: "Headcount",  title: "Active HC",
                val: String(summary.totalHC), status: "Count as HC",
                icon: Users, color: "text-neutral-gray", sColor: "text-green-600"
              },
              {
                label: "Non-Active", title: "Non-HC Total",
                val: String(summary.training + summary.failTraining + summary.resigned + summary.terminated),
                status: "Not counted as HC",
                icon: AlertCircle, color: "text-active-red", sColor: "text-active-red"
              },
              {
                label: "This Month", title: "New Joins",
                val: summary.joinsThisMonth > 0 ? `+${summary.joinsThisMonth}` : '—',
                status: summary.attritionThisMonth > 0 ? `${summary.attritionThisMonth} exits` : 'No exits',
                icon: TrendingUp, color: "text-neutral-gray", sColor: "text-neutral-gray"
              },
            ].map((metric, i) => (
              <div key={i} className="flex items-center justify-between p-3 sm:p-4 bg-gray-50 rounded-xl sm:rounded-2xl">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white rounded-lg border border-gray-100 hidden xs:block">
                    <metric.icon className={`w-3.5 h-3.5 ${metric.color}`} />
                  </div>
                  <div>
                    <p className="text-[8px] sm:text-[9px] font-bold text-neutral-gray uppercase tracking-widest">{metric.label}</p>
                    <p className="text-xs sm:text-sm font-bold text-black">{metric.title}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-base sm:text-lg font-black ${i === 1 ? 'text-active-red' : 'text-black'}`}>{metric.val}</p>
                  <p className={`text-[8px] sm:text-[9px] font-bold uppercase tracking-widest ${metric.sColor}`}>{metric.status}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const renderEmployees = () => {
    const filtered = employeeViews
      .filter(e => filterStatus === "all" || e.status_code === filterStatus)
      .filter(e => filterEmpType === "all" || e.employment_type === filterEmpType);

    const empTotalPages  = Math.max(1, Math.ceil(filtered.length / EMP_PAGE_SIZE))
    const empSafePage    = Math.min(empPage, empTotalPages)
    const pagedEmployees = filtered.slice((empSafePage - 1) * EMP_PAGE_SIZE, empSafePage * EMP_PAGE_SIZE)

    const handleEmpStatusChange = (v: string) => { setFilterStatus(v); setEmpPage(1) }
    const handleEmpTypeChange   = (v: string) => { setFilterEmpType(v); setEmpPage(1) }
    const handleEmpSearch       = (v: string) => { setSearchQuery(v); setEmpPage(1) }

    const isEmpFiltered = filterStatus !== "all" || filterEmpType !== "all" || searchQuery !== ""
    const resetEmpFilters = () => { setFilterStatus("all"); setFilterEmpType("all"); setSearchQuery(""); setEmpPage(1) }

    return (
      <div className="space-y-4">
        <AnimatePresence mode="wait">
          {isFormOpen && (
            <motion.div
              key="emp-form"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-100 shadow-xl"
            >
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-sm font-black text-black uppercase tracking-widest">
                  {editingId !== null ? 'Update Identity' : 'New Employee'}
                </h3>
                <button onClick={() => { setIsFormOpen(false); setEditingId(null); setFormData(BLANK_FORM); }} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                  <X className="w-5 h-5 text-neutral-gray" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-gray uppercase tracking-widest ml-1">Full Name</label>
                    <input required value={formData.employee_name}
                      onChange={e => setFormData({ ...formData, employee_name: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-[11px] font-bold focus:ring-1 focus:ring-black outline-none transition-all"
                      placeholder="e.g. Ahmad Fauzi" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-gray uppercase tracking-widest ml-1">NIK</label>
                    <input required value={formData.nik}
                      onChange={e => setFormData({ ...formData, nik: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-[11px] font-bold focus:ring-1 focus:ring-black outline-none transition-all"
                      placeholder="e.g. TF-2025-026" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-gray uppercase tracking-widest ml-1">Corporate Email</label>
                    <input required type="email" value={formData.email}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-[11px] font-bold focus:ring-1 focus:ring-black outline-none transition-all"
                      placeholder="name@transforce.com" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-gray uppercase tracking-widest ml-1">Position / Title</label>
                    <input required value={formData.position}
                      onChange={e => setFormData({ ...formData, position: e.target.value })}
                      className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-[11px] font-bold focus:ring-1 focus:ring-black outline-none transition-all"
                      placeholder="e.g. Ops Lead" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-gray uppercase tracking-widest ml-1">Employment Type</label>
                    <Select value={formData.employment_type} onValueChange={v => setFormData({ ...formData, employment_type: v })}>
                      <SelectTrigger className="w-full bg-gray-50 border-gray-100 rounded-xl text-[11px] font-bold uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["permanent", "contract", "outsource"].map(t => (
                          <SelectItem key={t} value={t} className="text-[11px] font-bold uppercase">{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-gray uppercase tracking-widest ml-1">Status</label>
                    <Select value={String(formData.current_status_id)} onValueChange={v => setFormData({ ...formData, current_status_id: Number(v) })}>
                      <SelectTrigger className="w-full bg-gray-50 border-gray-100 rounded-xl text-[11px] font-bold uppercase">
                        <span>{store.statuses.find(s => s.status_id === formData.current_status_id)?.status_name ?? "Select status"}</span>
                      </SelectTrigger>
                      <SelectContent>
                        {store.statuses.map(s => (
                          <SelectItem key={s.status_id} value={String(s.status_id)} className="text-[11px] font-bold uppercase">
                            {s.status_name} {s.count_as_hc ? '· HC' : '· Non-HC'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-gray uppercase tracking-widest ml-1">Assigned Project</label>
                    <Select
                      value={formData.current_project_id ? String(formData.current_project_id) : "none"}
                      onValueChange={v => setFormData({ ...formData, current_project_id: v === "none" ? null : Number(v) })}
                    >
                      <SelectTrigger className="w-full bg-gray-50 border-gray-100 rounded-xl text-[11px] font-bold uppercase">
                        <span>{formData.current_project_id ? (store.projects.find(p => p.project_id === formData.current_project_id)?.project_name ?? "No project") : "No project"}</span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none" className="text-[11px] font-bold uppercase">No project</SelectItem>
                        {store.projects.map(p => (
                          <SelectItem key={p.project_id} value={String(p.project_id)} className="text-[11px] font-bold uppercase">{p.project_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-gray uppercase tracking-widest ml-1">Enrollment Date</label>
                    <DatePicker
                      value={formData.join_date ? new Date(formData.join_date) : undefined}
                      onChange={d => setFormData({ ...formData, join_date: d ? formatDate(d, 'yyyy-MM-dd') : "" })}
                      formatStr="dd MMM yyyy"
                      className="h-11 px-4 text-[11px]"
                    />
                  </div>
                </div>
                <div className="pt-6 border-t border-gray-50 flex gap-3">
                  <Button type="button" variant="outline" className="text-[11px] font-black uppercase tracking-widest" onClick={() => { setIsFormOpen(false); setEditingId(null); setFormData(BLANK_FORM); }}>
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1 bg-black hover:bg-active-red text-white text-[11px] font-black uppercase tracking-[0.2em] gap-2">
                    <Save className="w-4 h-4" /> {editingId !== null ? 'Commit Changes' : 'Initialize Identity'}
                  </Button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {/* Header: search + filters + add button */}
          <div className="p-4 sm:p-5 border-b border-gray-50 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-gray pointer-events-none" />
              <Input
                placeholder="Search name or NIK..."
                value={searchQuery}
                onChange={e => handleEmpSearch(e.target.value)}
                className="pl-10 bg-gray-50 border-none text-[11px] font-bold uppercase tracking-tight focus-visible:ring-1 focus-visible:ring-black"
              />
            </div>
            <Select value={filterStatus} onValueChange={handleEmpStatusChange}>
              <SelectTrigger className="bg-gray-50 border-gray-100 text-[10px] font-black uppercase tracking-widest min-w-[140px] rounded-xl">
                <span>{filterStatus === "all" ? "All statuses" : (store.statuses.find(s => s.status_code === filterStatus)?.status_name ?? "All statuses")}</span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[10px] font-black uppercase tracking-widest">All statuses</SelectItem>
                {store.statuses.map(s => (
                  <SelectItem key={s.status_code} value={s.status_code} className="text-[10px] font-black uppercase tracking-widest">{s.status_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterEmpType} onValueChange={handleEmpTypeChange}>
              <SelectTrigger className="bg-gray-50 border-gray-100 text-[10px] font-black uppercase tracking-widest min-w-[140px] rounded-xl">
                <span>{filterEmpType === "all" ? "All types" : filterEmpType}</span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-[10px] font-black uppercase tracking-widest">All types</SelectItem>
                {["permanent", "contract", "outsource"].map(t => (
                  <SelectItem key={t} value={t} className="text-[10px] font-black uppercase tracking-widest">{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isEmpFiltered && (
              <button
                onClick={resetEmpFilters}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 text-active-red text-[9px] font-black uppercase tracking-widest hover:bg-red-100 transition-colors"
              >
                <X className="w-3 h-3" /> Clear
              </button>
            )}
            <Button size="sm" className="gap-2 text-[10px] font-bold uppercase tracking-widest bg-black hover:bg-active-red text-white ml-auto">
              <Download className="w-3.5 h-3.5" /> Export
            </Button>
            <Button
              size="sm"
              onClick={() => { setEditingId(null); setFormData(BLANK_FORM); setIsFormOpen(v => !v); }}
              className={`gap-2 text-[10px] font-black uppercase tracking-widest shadow-lg ${isFormOpen ? 'bg-gray-200 text-black hover:bg-gray-300' : 'bg-black hover:bg-active-red text-white shadow-black/10'}`}
            >
              {isFormOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {isFormOpen ? 'Close' : 'New Employee'}
            </Button>
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest whitespace-nowrap">Employee</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest whitespace-nowrap">Position / Type</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest whitespace-nowrap">Project / Site</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest text-center">Status</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest whitespace-nowrap">Join Date</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-neutral-gray uppercase tracking-widest text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-xs">
                {pagedEmployees.map((emp) => (
                  <tr key={emp.employee_id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center font-bold text-[10px] text-neutral-gray group-hover:border-active-red transition-colors">
                          {emp.employee_name.split(' ').map(n => n[0]).join('')}
                        </div>
                        <div>
                          <p className="font-bold text-black">{emp.employee_name}</p>
                          <p className="text-[10px] text-neutral-gray uppercase tracking-tighter mt-0.5">{emp.nik}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-black whitespace-nowrap">{emp.position}</span>
                        <span className="text-[9px] text-neutral-gray uppercase tracking-widest font-bold">{emp.employment_type}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-black whitespace-nowrap">{emp.project_name}</span>
                        <span className="text-[9px] text-neutral-gray uppercase tracking-widest font-bold">{emp.site_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-center">
                        <StatusBadge code={emp.status_code} name={emp.status_name} />
                      </div>
                    </td>
                    <td className="px-6 py-4 font-bold text-neutral-gray whitespace-nowrap">{emp.join_date}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => { handleEdit(emp.employee_id); setIsFormOpen(true); }} className="p-2 text-neutral-gray hover:text-black hover:bg-gray-100 rounded-lg transition-all">
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleDelete(emp.employee_id)} className="p-2 text-neutral-gray hover:text-active-red hover:bg-red-50 rounded-lg transition-all">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="block lg:hidden divide-y divide-gray-50">
            {pagedEmployees.map((emp) => (
              <div key={emp.employee_id} className="p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center font-bold text-[10px] text-neutral-gray">
                      {emp.employee_name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <p className="font-bold text-sm text-black">{emp.employee_name}</p>
                      <p className="text-[10px] text-neutral-gray uppercase tracking-tighter mt-0.5">{emp.nik}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => { handleEdit(emp.employee_id); setIsFormOpen(true); }} className="p-2 text-neutral-gray hover:text-black hover:bg-gray-100 rounded-lg transition-all">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(emp.employee_id)} className="p-2 text-neutral-gray hover:text-active-red hover:bg-red-50 rounded-lg transition-all">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 bg-gray-50/50 p-3 rounded-xl border border-gray-100 text-[10px]">
                  <div>
                    <p className="font-bold text-neutral-gray uppercase tracking-widest mb-0.5">Position</p>
                    <p className="font-bold text-black">{emp.position}</p>
                  </div>
                  <div>
                    <p className="font-bold text-neutral-gray uppercase tracking-widest mb-0.5">Status</p>
                    <StatusBadge code={emp.status_code} name={emp.status_name} />
                  </div>
                  <div>
                    <p className="font-bold text-neutral-gray uppercase tracking-widest mb-0.5">Project</p>
                    <p className="font-bold text-black">{emp.project_name}</p>
                  </div>
                  <div>
                    <p className="font-bold text-neutral-gray uppercase tracking-widest mb-0.5">Join Date</p>
                    <p className="font-bold text-black">{emp.join_date}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-3 border-t border-gray-50">
            <p className="text-[9px] font-black text-neutral-gray uppercase tracking-widest whitespace-nowrap">
              {filtered.length === employeeViews.length
                ? `${filtered.length} record${filtered.length !== 1 ? 's' : ''}`
                : `${filtered.length} of ${employeeViews.length} records`}
            </p>
            {empTotalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setEmpPage(1)}
                  disabled={empSafePage === 1}
                  className="h-7 w-7 flex items-center justify-center rounded-lg text-neutral-gray hover:bg-gray-100 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setEmpPage(p => Math.max(1, p - 1))}
                  disabled={empSafePage === 1}
                  className="h-7 w-7 flex items-center justify-center rounded-lg text-neutral-gray hover:bg-gray-100 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                {Array.from({ length: empTotalPages }, (_, i) => i + 1)
                  .filter(n => n === 1 || n === empTotalPages || Math.abs(n - empSafePage) <= 1)
                  .reduce<(number | '…')[]>((acc, n, i, arr) => {
                    if (i > 0 && n - (arr[i - 1] as number) > 1) acc.push('…')
                    acc.push(n)
                    return acc
                  }, [])
                  .map((n, i) =>
                    n === '…'
                      ? <span key={`ellipsis-${i}`} className="h-7 w-7 flex items-center justify-center text-[10px] font-bold text-neutral-gray">…</span>
                      : <button
                          key={n}
                          onClick={() => setEmpPage(n as number)}
                          className={`h-7 w-7 flex items-center justify-center rounded-lg text-[10px] font-black transition-colors
                            ${empSafePage === n ? 'bg-black text-white' : 'text-neutral-gray hover:bg-gray-100'}`}
                        >
                          {n}
                        </button>
                  )
                }
                <button
                  onClick={() => setEmpPage(p => Math.min(empTotalPages, p + 1))}
                  disabled={empSafePage === empTotalPages}
                  className="h-7 w-7 flex items-center justify-center rounded-lg text-neutral-gray hover:bg-gray-100 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setEmpPage(empTotalPages)}
                  disabled={empSafePage === empTotalPages}
                  className="h-7 w-7 flex items-center justify-center rounded-lg text-neutral-gray hover:bg-gray-100 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
    <AlertDialog open={deleteTarget !== null} onOpenChange={(open: boolean) => { if (!open) setDeleteTarget(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove Identity</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. The employee record will be permanently removed from the system.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => setDeleteTarget(null)}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={confirmDelete}>Remove</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <ToastContainer toasts={toasts} onDismiss={dismiss} />

    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="space-y-6 sm:space-y-10 -mt-2 sm:-mt-4"
    >
      <div className="px-1">
        <div className="flex flex-col gap-3 p-3 bg-white border border-gray-100 rounded-2xl shadow-sm">
          {/* Row 1: Side-by-Side Filters */}
          <div className="flex flex-wrap items-center gap-6 px-2 pb-2 border-b border-gray-50">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black text-neutral-gray uppercase tracking-widest whitespace-nowrap">Time:</span>
              <div className="flex bg-gray-100 p-0.5 rounded-lg">
                {(["month", "range", "single"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setFilterMode(mode)}
                    className={`px-2 py-1 rounded-md text-[8px] font-bold uppercase transition-all ${
                      filterMode === mode ? "bg-white text-black shadow-sm" : "text-neutral-gray hover:text-black"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                {filterMode === "month" && (
                  <MonthPicker
                    value={filterMonth}
                    onChange={setFilterMonth}
                    placeholder="Pick a month"
                    className="min-w-[160px]"
                  />
                )}
                {filterMode === "range" && (
                  <div className="flex items-center gap-1">
                    <DatePicker
                      value={filterDateFrom}
                      onChange={setFilterDateFrom}
                      placeholder="From"
                      className="w-[130px]"
                    />
                    <span className="text-[10px] text-neutral-gray">–</span>
                    <DatePicker
                      value={filterDateTo}
                      onChange={setFilterDateTo}
                      placeholder="To"
                      className="w-[130px]"
                    />
                  </div>
                )}
                {filterMode === "single" && (
                  <DatePicker
                    value={filterSingleDate}
                    onChange={setFilterSingleDate}
                    placeholder="Pick a date"
                    className="min-w-[160px]"
                  />
                )}
              </div>
            </div>

            <div className="h-4 w-px bg-gray-100 hidden lg:block" />

            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black text-neutral-gray uppercase tracking-widest">Site:</span>
              <Select value={String(selectedSite)} onValueChange={v => { setSelectedSite(v === "all" ? "all" : Number(v)); setSelectedUnit("all"); setSelectedProject("all"); }}>
                <SelectTrigger className="bg-gray-50 border-gray-100 text-[10px] font-black uppercase tracking-widest min-w-[140px] rounded-xl focus:ring-1 focus:ring-black/10">
                  <span>{selectedSite === "all" ? "All sites" : siteOptions.find(s => s.site_id === selectedSite)?.site_name ?? "All sites"}</span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-[10px] font-black uppercase tracking-widest">All sites</SelectItem>
                  {siteOptions.map(s => <SelectItem key={s.site_id} value={String(s.site_id)} className="text-[10px] font-black uppercase tracking-widest">{s.site_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black text-neutral-gray uppercase tracking-widest">Unit:</span>
              <Select value={String(selectedUnit)} onValueChange={v => { setSelectedUnit(v === "all" ? "all" : Number(v)); setSelectedProject("all"); }}>
                <SelectTrigger className="bg-gray-50 border-gray-100 text-[10px] font-black uppercase tracking-widest min-w-[160px] rounded-xl focus:ring-1 focus:ring-black/10">
                  <span>{selectedUnit === "all" ? "All units" : unitOptions.find(u => u.unit_id === selectedUnit)?.unit_name ?? "All units"}</span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-[10px] font-black uppercase tracking-widest">All units</SelectItem>
                  {unitOptions.map(u => <SelectItem key={u.unit_id} value={String(u.unit_id)} className="text-[10px] font-black uppercase tracking-widest">{u.unit_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black text-neutral-gray uppercase tracking-widest">Project:</span>
              <Select value={String(selectedProject)} onValueChange={v => setSelectedProject(v === "all" ? "all" : Number(v))}>
                <SelectTrigger className="bg-gray-50 border-gray-100 text-[10px] font-black uppercase tracking-widest min-w-[180px] rounded-xl focus:ring-1 focus:ring-black/10">
                  <span>{selectedProject === "all" ? "All projects" : store.projects.find(p => p.project_id === selectedProject)?.project_name ?? "All projects"}</span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-[10px] font-black uppercase tracking-widest">All projects</SelectItem>
                  {projectOptions.map(p => <SelectItem key={p.project_id} value={String(p.project_id)} className="text-[10px] font-black uppercase tracking-widest">{p.project_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="ml-auto flex items-center gap-3">
              <p className="text-[9px] font-black text-neutral-gray uppercase tracking-[0.2em] opacity-30 hidden md:block">Global HC Filters</p>
              {isGlobalFiltered && (
                <button
                  onClick={resetGlobalFilters}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 text-active-red text-[9px] font-black uppercase tracking-widest hover:bg-red-100 transition-colors"
                >
                  <X className="w-3 h-3" /> Reset filters
                </button>
              )}
            </div>
          </div>

          <nav className="flex items-center justify-between p-1 overflow-x-auto no-scrollbar scrollbar-hide">
            <div className="flex items-center min-w-max gap-2">
              {(
                [
                  { id: 'overview', label: 'Summary', icon: TrendingUp, roles: ['admin', 'agent'] },
                  { id: 'employees', label: 'Employees', icon: Users, roles: ['admin'] },
                  { id: 'history', label: 'Employee History', icon: History, roles: ['admin'] },
                  { id: 'attrition', label: 'Analytics', icon: UserMinus, roles: ['admin'] },
                ] as const
              )
                .filter(tab => (tab.roles as readonly string[]).includes(currentRole))
                .map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveView(tab.id)}
                    className={`flex items-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all ${
                      activeView === tab.id
                        ? 'bg-black text-white shadow-xl shadow-black/20'
                        : 'text-neutral-gray hover:bg-gray-50'
                    }`}
                  >
                    <tab.icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                ))}
            </div>

            {/* DEV: role switcher — remove before production */}
            <div className="flex items-center gap-1.5 ml-4 shrink-0 rounded-xl border border-dashed border-gray-200 px-2 py-1">
              <span className="text-[8px] font-black text-neutral-gray uppercase tracking-widest">Role:</span>
              {(["admin", "agent"] as const).map(r => (
                <button
                  key={r}
                  onClick={() => {
                    setCurrentRole(r);
                    if (r === "agent") setActiveView("overview");
                  }}
                  className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest transition-all ${
                    currentRole === r
                      ? r === "admin" ? "bg-black text-white" : "bg-active-red text-white"
                      : "text-neutral-gray hover:text-black"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </nav>
        </div>
      </div>

      <motion.div
        key={activeView}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {activeView === 'overview' && renderOverview()}
        {activeView === 'employees' && currentRole === 'admin' && renderEmployees()}
        {activeView === 'history' && currentRole === 'admin' && <HistoryPanel />}
        {activeView === 'attrition' && (
          <div className="py-20 sm:py-32 bg-white rounded-2xl sm:rounded-[32px] border border-gray-100 shadow-sm text-center px-6">
            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <UserMinus className="w-8 h-8 text-gray-200" />
            </div>
            <h3 className="text-[10px] sm:text-xs font-black text-gray-300 uppercase tracking-[0.3em] leading-relaxed">Attrition Predictor Data Synthesis In Progress</h3>
          </div>
        )}
      </motion.div>
    </motion.div>
    </>
  );
}
