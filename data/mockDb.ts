// ─── Types (mirror the PostgreSQL schema) ───────────────────────────────────

export interface EmployeeStatus {
  status_id: number
  status_code: string
  status_name: string
  category: string
  count_as_hc: boolean
}

export interface MovementType {
  movement_type_id: number
  movement_code: string
  movement_name: string
}

export interface Site {
  site_id: number
  site_name: string
  status: string
}

export interface Unit {
  unit_id: number
  site_id: number
  unit_name: string
  status: string
}

export interface Ops {
  ops_id: number
  unit_id: number
  ops_name: string
  status: string
}

export interface Project {
  project_id: number
  ops_id: number
  project_name: string
  client_name: string
  status: string
}

export interface MasterEmployee {
  employee_id: number
  nik: string
  employee_name: string
  position: string            // job title (UI only, not in final schema)
  email: string
  current_project_id: number | null
  current_status_id: number
  join_date: string
  end_date: string | null
  employment_type: string     // permanent | contract | outsource
}

export interface EmployeeMovement {
  movement_id: number
  employee_id: number
  movement_type_id: number
  old_status_id: number | null
  new_status_id: number | null
  old_project_id: number | null
  new_project_id: number | null
  effective_date: string
  remarks: string | null
  created_at: string
}

// Denormalized join — what the UI renders
export interface EmployeeView {
  employee_id: number
  nik: string
  employee_name: string
  position: string
  email: string
  employment_type: string
  join_date: string
  end_date: string | null
  status_id: number
  status_code: string
  status_name: string
  count_as_hc: boolean
  project_id: number | null
  project_name: string
  ops_id: number
  ops_name: string
  unit_id: number
  unit_name: string
  site_id: number
  site_name: string
}

// ─── Seed: Lookup tables ─────────────────────────────────────────────────────

export const seedStatuses: EmployeeStatus[] = [
  { status_id: 1, status_code: 'ACTIVE',    status_name: 'Active',      category: 'active',   count_as_hc: true  },
  { status_id: 2, status_code: 'STANDBY',   status_name: 'Standby',     category: 'active',   count_as_hc: true  },
  { status_id: 3, status_code: 'LEAVE',         status_name: 'On Leave',          category: 'active',   count_as_hc: true  },
  { status_id: 4, status_code: 'RESIGN',        status_name: 'Resigned',          category: 'inactive', count_as_hc: false },
  { status_id: 5, status_code: 'TERMINATE',     status_name: 'Terminated',        category: 'inactive', count_as_hc: false },
  { status_id: 6, status_code: 'TRAINING',      status_name: 'In Training',       category: 'inactive', count_as_hc: false },
  { status_id: 7, status_code: 'FAIL_TRAINING', status_name: 'Not Pass Training', category: 'inactive', count_as_hc: false },
]

export const seedMovementTypes: MovementType[] = [
  { movement_type_id: 1, movement_code: 'JOIN',       movement_name: 'New Join'         },
  { movement_type_id: 2, movement_code: 'RESIGN',     movement_name: 'Resignation'      },
  { movement_type_id: 3, movement_code: 'TRANSFER',   movement_name: 'Project Transfer' },
  { movement_type_id: 4, movement_code: 'STATUS_CHG', movement_name: 'Status Change'    },
  { movement_type_id: 5, movement_code: 'TERMINATE',  movement_name: 'Termination'      },
  { movement_type_id: 6, movement_code: 'PROMOTE',    movement_name: 'Promotion'        },
]

// ─── Seed: Org hierarchy ─────────────────────────────────────────────────────

export const seedSites: Site[] = [
  { site_id: 1, site_name: 'Jakarta',  status: 'active' },
  { site_id: 2, site_name: 'Surabaya', status: 'active' },
  { site_id: 3, site_name: 'Bandung',  status: 'active' },
  { site_id: 4, site_name: 'Medan',    status: 'active' },
]

export const seedUnits: Unit[] = [
  { unit_id: 1, site_id: 1, unit_name: 'Jakarta Operations', status: 'active' },
  { unit_id: 2, site_id: 1, unit_name: 'Jakarta Support',    status: 'active' },
  { unit_id: 3, site_id: 2, unit_name: 'Surabaya Operations',status: 'active' },
  { unit_id: 4, site_id: 2, unit_name: 'Surabaya Technology',status: 'active' },
  { unit_id: 5, site_id: 3, unit_name: 'Bandung Support',    status: 'active' },
  { unit_id: 6, site_id: 3, unit_name: 'Bandung Technology', status: 'active' },
  { unit_id: 7, site_id: 4, unit_name: 'Medan Operations',   status: 'active' },
  { unit_id: 8, site_id: 4, unit_name: 'Medan Support',      status: 'active' },
]

export const seedOps: Ops[] = [
  { ops_id: 1,  unit_id: 1, ops_name: 'Field Operations',       status: 'active' },
  { ops_id: 2,  unit_id: 1, ops_name: 'Dispatch Control',       status: 'active' },
  { ops_id: 3,  unit_id: 2, ops_name: 'Customer Experience',    status: 'active' },
  { ops_id: 4,  unit_id: 3, ops_name: 'Logistics Coordination', status: 'active' },
  { ops_id: 5,  unit_id: 3, ops_name: 'Fleet Management',       status: 'active' },
  { ops_id: 6,  unit_id: 4, ops_name: 'IT Infrastructure',      status: 'active' },
  { ops_id: 7,  unit_id: 5, ops_name: 'Back Office Admin',      status: 'active' },
  { ops_id: 8,  unit_id: 6, ops_name: 'Data & Analytics',       status: 'active' },
  { ops_id: 9,  unit_id: 7, ops_name: 'Regional Operations',    status: 'active' },
  { ops_id: 10, unit_id: 8, ops_name: 'Contact Center',         status: 'active' },
]

export const seedProjects: Project[] = [
  { project_id: 1,  ops_id: 1,  project_name: 'Project Alpha',     client_name: 'PT Garuda Logistics', status: 'active' },
  { project_id: 2,  ops_id: 1,  project_name: 'Project Beta',      client_name: 'PT Lion Parcel',      status: 'active' },
  { project_id: 3,  ops_id: 3,  project_name: 'Project CS-One',    client_name: 'PT Telkom',           status: 'active' },
  { project_id: 4,  ops_id: 4,  project_name: 'Project Gamma',     client_name: 'PT Pelindo',          status: 'active' },
  { project_id: 5,  ops_id: 5,  project_name: 'Project Delta',     client_name: 'PT Pertamina',        status: 'active' },
  { project_id: 6,  ops_id: 6,  project_name: 'Project Infra-Core',client_name: 'Internal',            status: 'active' },
  { project_id: 7,  ops_id: 7,  project_name: 'Project BO-Admin',  client_name: 'Internal',            status: 'active' },
  { project_id: 8,  ops_id: 8,  project_name: 'Project DA-Insight',client_name: 'PT Unilever',         status: 'active' },
  { project_id: 9,  ops_id: 9,  project_name: 'Project Epsilon',   client_name: 'PT Pos Indonesia',    status: 'active' },
  { project_id: 10, ops_id: 10, project_name: 'Project CC-Prime',  client_name: 'PT Tokopedia',        status: 'active' },
  { project_id: 11, ops_id: 2,  project_name: 'Project Zeta',      client_name: 'PT JNE',              status: 'active' },
  { project_id: 12, ops_id: 5,  project_name: 'Project Eta',       client_name: 'PT Chevron',          status: 'active' },
]

// ─── Seed: Employees ─────────────────────────────────────────────────────────
// HC distribution: ACTIVE=18  STANDBY=2  LEAVE=2  → total HC = 22 (TRAINING now Non-HC)

export const seedEmployees: MasterEmployee[] = [
  { employee_id: 1,  nik: 'TF-2021-001', employee_name: 'Ahmad Fauzi',       position: 'Ops Lead',       email: 'a.fauzi@transforce.com',      current_project_id: 1,  current_status_id: 1, join_date: '2021-03-01', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 2,  nik: 'TF-2021-002', employee_name: 'Siti Rahayu',       position: 'Sr. Analyst',    email: 's.rahayu@transforce.com',     current_project_id: 3,  current_status_id: 1, join_date: '2021-05-15', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 3,  nik: 'TF-2022-003', employee_name: 'Budi Santoso',      position: 'Logistics Coord',email: 'b.santoso@transforce.com',    current_project_id: 4,  current_status_id: 1, join_date: '2022-01-10', end_date: null,       employment_type: 'contract'   },
  { employee_id: 4,  nik: 'TF-2022-004', employee_name: 'Dewi Anggraini',    position: 'Support Spec',   email: 'd.anggraini@transforce.com',  current_project_id: 1,  current_status_id: 3, join_date: '2022-03-20', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 5,  nik: 'TF-2022-005', employee_name: 'Reza Pratama',      position: 'Dispatch Officer',email: 'r.pratama@transforce.com',   current_project_id: 2,  current_status_id: 1, join_date: '2022-07-01', end_date: null,       employment_type: 'outsource'  },
  { employee_id: 6,  nik: 'TF-2022-006', employee_name: 'Anisa Widyastuti',  position: 'Fleet Manager',  email: 'a.widyastuti@transforce.com', current_project_id: 5,  current_status_id: 1, join_date: '2022-09-15', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 7,  nik: 'TF-2023-007', employee_name: 'Hendra Gunawan',    position: 'IT Engineer',    email: 'h.gunawan@transforce.com',    current_project_id: 6,  current_status_id: 6, join_date: '2023-01-20', end_date: null,       employment_type: 'contract'   },
  { employee_id: 8,  nik: 'TF-2023-008', employee_name: 'Putri Maharani',    position: 'Admin Officer',  email: 'p.maharani@transforce.com',   current_project_id: 7,  current_status_id: 1, join_date: '2023-02-28', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 9,  nik: 'TF-2023-009', employee_name: 'Doni Kurniawan',    position: 'Dispatch Officer',email: 'd.kurniawan@transforce.com', current_project_id: 11, current_status_id: 2, join_date: '2023-04-01', end_date: null,       employment_type: 'outsource'  },
  { employee_id: 10, nik: 'TF-2023-010', employee_name: 'Fitri Handayani',   position: 'Data Analyst',   email: 'f.handayani@transforce.com',  current_project_id: 8,  current_status_id: 1, join_date: '2023-05-12', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 11, nik: 'TF-2023-011', employee_name: 'Alexander Mitchell',position: 'Ops Lead',       email: 'a.mitchell@transforce.com',   current_project_id: 1,  current_status_id: 1, join_date: '2023-05-12', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 12, nik: 'TF-2023-012', employee_name: 'Sarah Jenkins',     position: 'Sr. Analyst',    email: 's.jenkins@transforce.com',    current_project_id: 3,  current_status_id: 1, join_date: '2023-06-15', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 13, nik: 'TF-2024-013', employee_name: 'David Chen',        position: 'IT Specialist',  email: 'd.chen@transforce.com',       current_project_id: 6,  current_status_id: 3, join_date: '2024-01-10', end_date: null,       employment_type: 'contract'   },
  { employee_id: 14, nik: 'TF-2022-014', employee_name: 'Elena Rodriguez',   position: 'QC Engineer',    email: 'e.rodriguez@transforce.com',  current_project_id: 2,  current_status_id: 1, join_date: '2022-11-20', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 15, nik: 'TF-2023-015', employee_name: 'Marcus Thorne',     position: 'WFM Manager',    email: 'm.thorne@transforce.com',     current_project_id: 4,  current_status_id: 1, join_date: '2023-02-28', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 16, nik: 'TF-2023-016', employee_name: 'Rina Susanto',      position: 'CX Agent',       email: 'r.susanto@transforce.com',    current_project_id: 10, current_status_id: 1, join_date: '2023-07-01', end_date: null,       employment_type: 'outsource'  },
  { employee_id: 17, nik: 'TF-2023-017', employee_name: 'Bagas Nugroho',     position: 'Field Agent',    email: 'b.nugroho@transforce.com',    current_project_id: 9,  current_status_id: 1, join_date: '2023-08-15', end_date: null,       employment_type: 'contract'   },
  { employee_id: 18, nik: 'TF-2023-018', employee_name: 'Citra Lestari',     position: 'Ops Analyst',    email: 'c.lestari@transforce.com',    current_project_id: 1,  current_status_id: 1, join_date: '2023-09-01', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 19, nik: 'TF-2024-019', employee_name: 'Fajar Setiawan',    position: 'Fleet Officer',  email: 'f.setiawan@transforce.com',   current_project_id: 5,  current_status_id: 2, join_date: '2024-01-15', end_date: null,       employment_type: 'outsource'  },
  { employee_id: 20, nik: 'TF-2024-020', employee_name: 'Gita Permata',      position: 'Admin Coord',    email: 'g.permata@transforce.com',    current_project_id: 7,  current_status_id: 1, join_date: '2024-02-01', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 21, nik: 'TF-2024-021', employee_name: 'Irwan Hartono',     position: 'CX Trainer',     email: 'i.hartono@transforce.com',    current_project_id: 10, current_status_id: 6, join_date: '2024-03-10', end_date: null,       employment_type: 'contract'   },
  { employee_id: 22, nik: 'TF-2024-022', employee_name: 'Joko Susanto',      position: 'Logistics Spec', email: 'j.susanto@transforce.com',    current_project_id: 2,  current_status_id: 1, join_date: '2024-04-01', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 23, nik: 'TF-2024-023', employee_name: 'Kartika Sari',      position: 'Fleet Analyst',  email: 'k.sari@transforce.com',       current_project_id: 12, current_status_id: 1, join_date: '2024-05-15', end_date: null,       employment_type: 'outsource'  },
  { employee_id: 24, nik: 'TF-2024-024', employee_name: 'Lukman Hakim',      position: 'Ops Coordinator',email: 'l.hakim@transforce.com',      current_project_id: 1,  current_status_id: 1, join_date: '2024-06-01', end_date: null,       employment_type: 'permanent'  },
  { employee_id: 25, nik: 'TF-2021-025', employee_name: 'Maya Indah',        position: 'Data Scientist', email: 'm.indah@transforce.com',      current_project_id: 8,  current_status_id: 4, join_date: '2021-11-01', end_date: '2025-01-15', employment_type: 'permanent' },
]

// ─── Seed: Movements ─────────────────────────────────────────────────────────
// Each employee has a JOIN movement. Key status changes also recorded.

let _mvId = 1
function mv(
  employee_id: number,
  movement_type_id: number,
  effective_date: string,
  old_status_id: number | null,
  new_status_id: number | null,
  old_project_id: number | null,
  new_project_id: number | null,
  remarks: string | null
): EmployeeMovement {
  return {
    movement_id: _mvId++,
    employee_id,
    movement_type_id,
    old_status_id,
    new_status_id,
    old_project_id,
    new_project_id,
    effective_date,
    remarks,
    created_at: effective_date + 'T08:00:00Z',
  }
}

export const seedMovements: EmployeeMovement[] = [
  // JOIN movements (movement_type 1 = JOIN)
  mv(1,  1, '2021-03-01', null, 1, null, 1,  'New hire onboarding'),
  mv(2,  1, '2021-05-15', null, 1, null, 3,  'New hire onboarding'),
  mv(3,  1, '2022-01-10', null, 1, null, 4,  'New hire onboarding'),
  mv(4,  1, '2022-03-20', null, 1, null, 1,  'New hire onboarding'),
  mv(5,  1, '2022-07-01', null, 1, null, 2,  'New hire onboarding'),
  mv(6,  1, '2022-09-15', null, 1, null, 5,  'New hire onboarding'),
  mv(7,  1, '2023-01-20', null, 1, null, 6,  'New hire onboarding'),
  mv(8,  1, '2023-02-28', null, 1, null, 7,  'New hire onboarding'),
  mv(9,  1, '2023-04-01', null, 1, null, 11, 'New hire onboarding'),
  mv(10, 1, '2023-05-12', null, 1, null, 8,  'New hire onboarding'),
  mv(11, 1, '2023-05-12', null, 1, null, 1,  'New hire onboarding'),
  mv(12, 1, '2023-06-15', null, 1, null, 3,  'New hire onboarding'),
  mv(13, 1, '2024-01-10', null, 1, null, 6,  'New hire onboarding'),
  mv(14, 1, '2022-11-20', null, 1, null, 2,  'New hire onboarding'),
  mv(15, 1, '2023-02-28', null, 1, null, 4,  'New hire onboarding'),
  mv(16, 1, '2023-07-01', null, 1, null, 10, 'New hire onboarding'),
  mv(17, 1, '2023-08-15', null, 1, null, 9,  'New hire onboarding'),
  mv(18, 1, '2023-09-01', null, 1, null, 1,  'New hire onboarding'),
  mv(19, 1, '2024-01-15', null, 1, null, 5,  'New hire onboarding'),
  mv(20, 1, '2024-02-01', null, 1, null, 7,  'New hire onboarding'),
  mv(21, 1, '2024-03-10', null, 1, null, 10, 'New hire onboarding'),
  mv(22, 1, '2024-04-01', null, 1, null, 2,  'New hire onboarding'),
  mv(23, 1, '2024-05-15', null, 1, null, 12, 'New hire onboarding'),
  mv(24, 1, '2024-06-01', null, 1, null, 1,  'New hire onboarding'),
  mv(25, 1, '2021-11-01', null, 1, null, 8,  'New hire onboarding'),

  // Status changes
  mv(4,  4, '2025-02-10', 1, 3, null, null, 'Medical leave — approved by HR'),
  mv(7,  4, '2025-04-01', 1, 6, null, null, 'Enrolled in IT upskill programme'),
  mv(9,  4, '2024-11-15', 1, 2, null, null, 'Project handover — awaiting reassignment'),
  mv(13, 4, '2025-03-15', 1, 3, null, null, 'Personal leave approved'),
  mv(19, 4, '2025-01-20', 1, 2, null, null, 'Project wrap-up — awaiting next deployment'),
  mv(21, 4, '2025-04-15', 1, 6, null, null, 'CX certification training'),
  mv(25, 2, '2025-01-15', 1, 4, null, null, 'Voluntary resignation — personal reasons'),

  // Project transfers
  mv(3,  3, '2023-06-01', null, null, 8, 4, 'Transferred to Project Gamma upon request'),
  mv(15, 3, '2024-01-01', null, null, 11, 4, 'Reassigned to Logistics Coordination'),
]
