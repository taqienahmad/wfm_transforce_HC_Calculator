import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  seedStatuses, seedMovementTypes, seedSites, seedUnits, seedOps,
  seedProjects, seedEmployees, seedMovements,
  type EmployeeStatus, type MovementType, type Site, type Unit,
  type Ops, type Project, type MasterEmployee, type EmployeeMovement,
  type EmployeeView,
} from '@/data/mockDb'

// ─── Filter shape ─────────────────────────────────────────────────────────────

export interface ViewFilters {
  site_id?: number | 'all'
  unit_id?: number | 'all'
  project_id?: number | 'all'
  search?: string
}

// ─── Summary shape ────────────────────────────────────────────────────────────

export interface HCSummary {
  totalHC: number
  active: number
  standby: number
  training: number
  failTraining: number
  onLeave: number
  resigned: number
  terminated: number
  joinsThisMonth: number
  attritionThisMonth: number
}

export interface MonthlyTrend {
  name: string
  hiring: number
  attrition: number
}

// ─── Form shape ───────────────────────────────────────────────────────────────

export interface EmployeeFormData {
  employee_name: string
  nik: string
  email: string
  position: string
  employment_type: string
  current_status_id: number
  current_project_id: number | null
  join_date: string
}

// ─── Store ────────────────────────────────────────────────────────────────────

interface HCStore {
  // Tables
  statuses: EmployeeStatus[]
  movementTypes: MovementType[]
  sites: Site[]
  units: Unit[]
  ops: Ops[]
  projects: Project[]
  employees: MasterEmployee[]
  deletedEmployees: MasterEmployee[]
  movements: EmployeeMovement[]

  // Derived queries
  getEmployeeViews: (filters?: ViewFilters) => EmployeeView[]
  getSummary: (filters?: ViewFilters) => HCSummary
  getMonthlyTrend: () => MonthlyTrend[]

  // Actions (simulate triggers)
  createEmployee: (data: EmployeeFormData) => void
  updateEmployee: (employee_id: number, data: EmployeeFormData) => void
  deleteEmployee: (employee_id: number) => void
  changeStatus: (employee_id: number, new_status_id: number, remarks?: string) => void
  transferProject: (employee_id: number, new_project_id: number, remarks?: string) => void
}

let _nextEmployeeId = seedEmployees.length + 1
let _nextMovementId = seedMovements.length + 1

export const useHCStore = create<HCStore>()(
  persist(
    (set, get) => ({
  statuses: seedStatuses,
  movementTypes: seedMovementTypes,
  sites: seedSites,
  units: seedUnits,
  ops: seedOps,
  projects: seedProjects,
  employees: seedEmployees,
  deletedEmployees: [],
  movements: seedMovements,

  // ── Join: employee → project → ops → unit → site + status ──────────────────
  getEmployeeViews(filters = {}) {
    const { statuses, projects, ops, units, sites, employees } = get()

    const views: EmployeeView[] = employees.map(emp => {
      const status = statuses.find(s => s.status_id === emp.current_status_id)!
      const project = emp.current_project_id
        ? projects.find(p => p.project_id === emp.current_project_id)
        : undefined
      const op = project ? ops.find(o => o.ops_id === project.ops_id) : undefined
      const unit = op ? units.find(u => u.unit_id === op.unit_id) : undefined
      const site = unit ? sites.find(s => s.site_id === unit.site_id) : undefined

      return {
        employee_id:     emp.employee_id,
        nik:             emp.nik,
        employee_name:   emp.employee_name,
        position:        emp.position,
        email:           emp.email,
        employment_type: emp.employment_type,
        join_date:       emp.join_date,
        end_date:        emp.end_date,
        status_id:       status.status_id,
        status_code:     status.status_code,
        status_name:     status.status_name,
        count_as_hc:     status.count_as_hc,
        project_id:      project?.project_id ?? null,
        project_name:    project?.project_name ?? '—',
        ops_id:          op?.ops_id ?? 0,
        ops_name:        op?.ops_name ?? '—',
        unit_id:         unit?.unit_id ?? 0,
        unit_name:       unit?.unit_name ?? '—',
        site_id:         site?.site_id ?? 0,
        site_name:       site?.site_name ?? '—',
      }
    })

    return views.filter(v => {
      if (filters.site_id    && filters.site_id    !== 'all' && v.site_id    !== filters.site_id)    return false
      if (filters.unit_id    && filters.unit_id    !== 'all' && v.unit_id    !== filters.unit_id)    return false
      if (filters.project_id && filters.project_id !== 'all' && v.project_id !== filters.project_id) return false
      if (filters.search) {
        const q = filters.search.toLowerCase()
        if (!v.employee_name.toLowerCase().includes(q) && !v.nik.toLowerCase().includes(q)) return false
      }
      return true
    })
  },

  // ── Summary: live HC computation using count_as_hc ─────────────────────────
  getSummary(filters = {}) {
    const views = get().getEmployeeViews(filters)
    const { movements } = get()

    const now = new Date()
    const thisMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

    const joinsThisMonth = movements.filter(m =>
      m.movement_type_id === 1 && m.effective_date.startsWith(thisMonthStr)
    ).length

    const attritionThisMonth = movements.filter(m =>
      (m.movement_type_id === 2 || m.movement_type_id === 5) &&
      m.effective_date.startsWith(thisMonthStr)
    ).length

    return {
      totalHC:           views.filter(v => v.count_as_hc).length,
      active:            views.filter(v => v.status_code === 'ACTIVE').length,
      standby:           views.filter(v => v.status_code === 'STANDBY').length,
      training:          views.filter(v => v.status_code === 'TRAINING').length,
      failTraining:      views.filter(v => v.status_code === 'FAIL_TRAINING').length,
      onLeave:           views.filter(v => v.status_code === 'LEAVE').length,
      resigned:          views.filter(v => v.status_code === 'RESIGN').length,
      terminated:        views.filter(v => v.status_code === 'TERMINATE').length,
      joinsThisMonth,
      attritionThisMonth,
    }
  },

  // ── Monthly trend: last 6 months computed from movements ───────────────────
  getMonthlyTrend() {
    const { movements, employees } = get()
    const months: MonthlyTrend[] = []
    const now = new Date()

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleString('en', { month: 'short' })

      const hiring = movements.filter(m => m.movement_type_id === 1 && m.effective_date.startsWith(key)).length
      const exits  = movements.filter(m =>
        (m.movement_type_id === 2 || m.movement_type_id === 5) && m.effective_date.startsWith(key)
      ).length

      // Attrition rate = exits / total employees that month (approximated as current total)
      const totalAtTime = employees.filter(e => e.join_date <= key + '-31').length || 1
      const attritionRate = parseFloat(((exits / totalAtTime) * 100).toFixed(2))

      months.push({ name: label, hiring, attrition: attritionRate })
    }
    return months
  },

  // ── CREATE: inserts employee + records JOIN movement (trigger) ──────────────
  createEmployee(data) {
    const newEmp: MasterEmployee = {
      employee_id:        _nextEmployeeId++,
      nik:                data.nik,
      employee_name:      data.employee_name,
      position:           data.position,
      email:              data.email,
      employment_type:    data.employment_type,
      current_status_id:  data.current_status_id,
      current_project_id: data.current_project_id,
      join_date:          data.join_date,
      end_date:           null,
    }

    const joinMovement: EmployeeMovement = {
      movement_id:      _nextMovementId++,
      employee_id:      newEmp.employee_id,
      movement_type_id: 1,
      old_status_id:    null,
      new_status_id:    data.current_status_id,
      old_project_id:   null,
      new_project_id:   data.current_project_id,
      effective_date:   data.join_date,
      remarks:          'New hire onboarding',
      created_at:       new Date().toISOString(),
    }

    set(s => ({
      employees: [...s.employees, newEmp],
      movements: [...s.movements, joinMovement],
    }))
  },

  // ── UPDATE: updates employee data fields ────────────────────────────────────
  updateEmployee(employee_id, data) {
    set(s => {
      const old = s.employees.find(e => e.employee_id === employee_id)
      if (!old) return s

      const movements = [...s.movements]

      // Status changed → record STATUS_CHG movement (trigger simulation)
      if (old.current_status_id !== data.current_status_id) {
        movements.push({
          movement_id:      _nextMovementId++,
          employee_id,
          movement_type_id: 4,
          old_status_id:    old.current_status_id,
          new_status_id:    data.current_status_id,
          old_project_id:   null,
          new_project_id:   null,
          effective_date:   new Date().toISOString().split('T')[0],
          remarks:          'Status updated via Identity CRUD',
          created_at:       new Date().toISOString(),
        })
      }

      // Project changed → record TRANSFER movement (trigger simulation)
      if (old.current_project_id !== data.current_project_id) {
        movements.push({
          movement_id:      _nextMovementId++,
          employee_id,
          movement_type_id: 3,
          old_status_id:    null,
          new_status_id:    null,
          old_project_id:   old.current_project_id,
          new_project_id:   data.current_project_id,
          effective_date:   new Date().toISOString().split('T')[0],
          remarks:          'Project transfer via Identity CRUD',
          created_at:       new Date().toISOString(),
        })
      }

      const updated: MasterEmployee = {
        ...old,
        employee_name:      data.employee_name,
        nik:                data.nik,
        email:              data.email,
        position:           data.position,
        employment_type:    data.employment_type,
        current_status_id:  data.current_status_id,
        current_project_id: data.current_project_id,
        join_date:          data.join_date,
        end_date:           data.current_status_id === 4 || data.current_status_id === 5
          ? (old.end_date ?? new Date().toISOString().split('T')[0])
          : null,
      }

      return {
        employees: s.employees.map(e => e.employee_id === employee_id ? updated : e),
        movements,
      }
    })
  },

  // ── DELETE: archives employee + records TERMINATE movement; movements kept for history ──
  deleteEmployee(employee_id) {
    set(s => {
      const emp = s.employees.find(e => e.employee_id === employee_id)
      if (!emp) return s
      return {
        employees:        s.employees.filter(e => e.employee_id !== employee_id),
        deletedEmployees: [...s.deletedEmployees, emp],
        movements:        [...s.movements, {
          movement_id:      _nextMovementId++,
          employee_id,
          movement_type_id: 5,
          old_status_id:    emp.current_status_id,
          new_status_id:    null,
          old_project_id:   emp.current_project_id,
          new_project_id:   null,
          effective_date:   new Date().toISOString().split('T')[0],
          remarks:          'Record deleted',
          created_at:       new Date().toISOString(),
        }],
      }
    })
  },

  // ── STATUS CHANGE (direct, e.g. quick-action) ───────────────────────────────
  changeStatus(employee_id, new_status_id, remarks) {
    set(s => {
      const emp = s.employees.find(e => e.employee_id === employee_id)
      if (!emp) return s
      return {
        employees: s.employees.map(e =>
          e.employee_id === employee_id ? { ...e, current_status_id: new_status_id } : e
        ),
        movements: [...s.movements, {
          movement_id:      _nextMovementId++,
          employee_id,
          movement_type_id: 4,
          old_status_id:    emp.current_status_id,
          new_status_id,
          old_project_id:   null,
          new_project_id:   null,
          effective_date:   new Date().toISOString().split('T')[0],
          remarks:          remarks ?? null,
          created_at:       new Date().toISOString(),
        }],
      }
    })
  },

  // ── PROJECT TRANSFER (direct) ────────────────────────────────────────────────
  transferProject(employee_id, new_project_id, remarks) {
    set(s => {
      const emp = s.employees.find(e => e.employee_id === employee_id)
      if (!emp) return s
      return {
        employees: s.employees.map(e =>
          e.employee_id === employee_id ? { ...e, current_project_id: new_project_id } : e
        ),
        movements: [...s.movements, {
          movement_id:      _nextMovementId++,
          employee_id,
          movement_type_id: 3,
          old_status_id:    null,
          new_status_id:    null,
          old_project_id:   emp.current_project_id,
          new_project_id,
          effective_date:   new Date().toISOString().split('T')[0],
          remarks:          remarks ?? null,
          created_at:       new Date().toISOString(),
        }],
      }
    })
  },
    }),
    {
      name: 'hc-store',
      partialize: (s) => ({
        employees:        s.employees,
        deletedEmployees: s.deletedEmployees,
        movements:        s.movements,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return

        // Deduplicate movements — multiple page reloads cause _nextMovementId to
        // reset to seedMovements.length+1 each session, producing duplicate IDs
        // in localStorage. Keep last occurrence (newest session wins).
        const seen = new Map<number, EmployeeMovement>()
        for (const m of state.movements) seen.set(m.movement_id, m)
        state.movements = [...seen.values()]

        // Recalibrate counters so new IDs never collide with any persisted data
        _nextMovementId = Math.max(0, ...state.movements.map(m => m.movement_id)) + 1
        _nextEmployeeId = Math.max(
          0,
          ...state.employees.map(e => e.employee_id),
          ...state.deletedEmployees.map(e => e.employee_id),
        ) + 1
      },
    }
  )
)
