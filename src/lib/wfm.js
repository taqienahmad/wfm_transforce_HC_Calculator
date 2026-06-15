/**
 * WFM Calculation Engine
 * Erlang C + per-channel staffing formulas for contact center workforce planning.
 */

// ── Erlang B (iterative, numerically stable) ──────────────────
function erlangB(N, A) {
  let B = 1
  for (let i = 1; i <= Math.round(N); i++) {
    B = (A * B) / (i + A * B)
  }
  return B
}

// ── Erlang C: P(wait > 0) ─────────────────────────────────────
export function calcErlangC(N, A) {
  if (A <= 0) return 0
  if (N <= 0) return 1
  if (N <= A) return 1          // unstable system
  const B   = erlangB(N, A)
  const rho = A / N
  return B / (1 - rho * (1 - B))
}

// ── Service Level = P(wait ≤ threshold) ──────────────────────
export function calcSL(N, A, AHT_sec, threshold_sec) {
  if (A <= 0) return 1
  if (N <= 0 || N <= A) return 0
  const Pw = calcErlangC(N, A)
  return 1 - Pw * Math.exp(-(N - A) * (threshold_sec / AHT_sec))
}

// ── Average Speed of Answer (seconds) ────────────────────────
export function calcASA(N, A, AHT_sec) {
  if (A <= 0 || N <= A) return 0
  const Pw = calcErlangC(N, A)
  return (Pw * AHT_sec) / (N - A)
}

// ── Agent Occupancy (%) ───────────────────────────────────────
export function calcOccupancy(N, A) {
  if (N <= 0) return 0
  return Math.min(100, (A / N) * 100)
}

// ── Find minimum agents for target SL ────────────────────────
function findMinAgents(A, AHT_sec, threshold_sec, targetSL) {
  if (A <= 0) return 0
  let N = Math.max(1, Math.ceil(A) + 1)
  for (let i = 0; i < 2000; i++) {
    if (calcSL(N, A, AHT_sec, threshold_sec) >= targetSL) return N
    N++
  }
  return N
}

// ── Apply shrinkage to raw agent count ───────────────────────
function withShrinkage(raw, shrinkagePct) {
  const s = Math.max(0, Math.min(99, shrinkagePct))
  return Math.ceil(raw / (1 - s / 100))
}

// ══════════════════════════════════════════════════════════════
// CHANNEL STAFFING FUNCTIONS
// ══════════════════════════════════════════════════════════════

/**
 * Voice / Inbound (Erlang C)
 * @param {number} volume         contacts in this interval
 * @param {number} AHT_sec        average handle time (seconds)
 * @param {number} interval_sec   interval length (seconds)
 * @param {number} targetSL       0–1, e.g. 0.80
 * @param {number} threshold_sec  e.g. 20 (answer within 20s)
 * @param {number} shrinkagePct   e.g. 25
 */
export function staffVoice({ volume, AHT_sec, interval_sec, targetSL, threshold_sec, shrinkagePct }) {
  if (volume <= 0) return empty()
  const A    = (volume * AHT_sec) / interval_sec
  const raw  = findMinAgents(A, AHT_sec, threshold_sec, targetSL)
  const final = withShrinkage(raw, shrinkagePct)
  return {
    A,
    rawAgents:   raw,
    finalAgents: final,
    sl:          calcSL(raw, A, AHT_sec, threshold_sec),
    asa_sec:     calcASA(raw, A, AHT_sec),
    occupancy:   calcOccupancy(raw, A),
  }
}

/**
 * Livechat / WhatsApp — Erlang C dengan AHT dibagi concurrency
 * Model: AHT adalah total waktu agent untuk semua concurrent chats.
 * AHT_eff = AHT / concurrent (waktu efektif per "slot kapasitas agent").
 * Erlang C dijalankan dengan AHT_eff, hasilnya langsung = agents (tidak dibagi conc lagi).
 * Contoh: AHT=15min, conc=3 → AHT_eff=5min per slot; 1 agent menangani traffic 3×lebih banyak.
 * @param {number} concurrency  jumlah chat simultan per agent
 * @param {number} FRT_sec      First Response Time target (detik)
 */
export function staffChat({ volume, AHT_sec, interval_sec, targetSL, FRT_sec, shrinkagePct, concurrency }) {
  if (volume <= 0) return empty()
  const conc    = Math.max(1, concurrency)
  // AHT efektif per slot kapasitas agent = AHT total / concurrent
  const AHT_eff = AHT_sec / conc
  // Traffic intensity menggunakan AHT efektif
  const A       = (volume * AHT_eff) / interval_sec
  // Cari jumlah agents (bukan slots) langsung dengan AHT efektif
  const rawAgents   = findMinAgents(A, AHT_eff, FRT_sec, targetSL)
  const finalAgents = withShrinkage(rawAgents, shrinkagePct)
  return {
    A,
    rawAgents,
    finalAgents,
    sl:         calcSL(rawAgents, A, AHT_eff, FRT_sec),
    asa_sec:    calcASA(rawAgents, A, AHT_eff),
    occupancy:  calcOccupancy(rawAgents, A),
    slots:      rawAgents,  // slots = agents dalam model baru (tidak ada pembagian conc)
  }
}

/**
 * Email — Erlang C dengan TAT sebagai threshold (sesuai spec)
 *
 * Struktur identik dengan Chat, perbedaannya:
 *   Chat  → threshold = FRT (First Response Time, detik)
 *   Email → threshold = TAT (Turnaround Time, dikonversi ke detik)
 *
 * Formula:
 *   A     = Volume × AHT_sec / interval_sec
 *   slots = min N sehingga SL(N, A, AHT_sec, TAT_sec) ≥ targetSL
 *   agents = ⌈slots / concurrency⌉  → withShrinkage
 *
 * Catatan: untuk TAT panjang (mis. 24 jam) vs AHT pendek (mis. 10 menit),
 * exp(-(N-A) × TAT/AHT) → 0 sangat cepat, sehingga N ≈ ⌈A⌉+1.
 * Ini benar secara model: dengan waktu TAT yang sangat longgar, hampir
 * tidak perlu antrian tambahan untuk memenuhi target.
 *
 * @param {number} TAT_hours    turnaround time target (jam)
 * @param {number} concurrency  email serentak per agen
 * @param {number} targetSL     0–1, e.g. 0.80
 */
export function staffEmail({ volume, AHT_sec, interval_sec, targetSL, TAT_hours, shrinkagePct, concurrency }) {
  if (volume <= 0) return empty()
  const conc    = Math.max(1, concurrency || 1)
  const TAT_sec = Math.max(60, TAT_hours * 3600)
  // AHT efektif per slot = AHT / concurrent (konsisten dengan model chat)
  const AHT_eff = AHT_sec / conc
  const A       = (volume * AHT_eff) / interval_sec
  const rawAgents   = findMinAgents(A, AHT_eff, TAT_sec, targetSL)
  const finalAgents = withShrinkage(rawAgents, shrinkagePct)
  return {
    A,
    rawAgents,
    finalAgents,
    sl:        calcSL(rawAgents, A, AHT_eff, TAT_sec),
    asa_sec:   calcASA(rawAgents, A, AHT_eff),
    occupancy: calcOccupancy(rawAgents, A),
    slots:     rawAgents,
  }
}

function empty() {
  return { A: 0, rawAgents: 0, finalAgents: 0, sl: 1, asa_sec: 0, occupancy: 0 }
}

// ══════════════════════════════════════════════════════════════
// SIMPLE WORKLOAD (non-Erlang, no queuing theory)
// agents = ceil(A / concurrency)
// ══════════════════════════════════════════════════════════════
export function staffSimple({ volume, AHT_sec, interval_sec, shrinkagePct, concurrency }) {
  if (volume <= 0) return empty()
  const conc = Math.max(1, concurrency || 1)
  const A    = (volume * AHT_sec) / interval_sec
  const raw  = Math.max(1, Math.ceil(A / conc))
  return { A, rawAgents: raw, finalAgents: withShrinkage(raw, shrinkagePct), sl: null, asa_sec: null, occupancy: calcOccupancy(raw * conc, A) }
}

// ══════════════════════════════════════════════════════════════
// DISPATCH
// ══════════════════════════════════════════════════════════════
export function calcStaff(channel, algorithm, params) {
  if (algorithm === 'simple') return staffSimple(params)
  if (channel === 'email' || channel === 'socmed') return staffEmail(params)
  if (channel === 'voice')    return staffVoice(params)
  return staffChat(params)    // livechat, whatsapp
}

// ══════════════════════════════════════════════════════════════
// CSV PARSER
// ══════════════════════════════════════════════════════════════

/**
 * Detect if CSV is in pivot/wide format:
 *   Row 0: Dates ; DD/MM/YYYY ; DD/MM/YYYY ; ...
 *   Row 1: Days  ; Fri ; Sat ; ...
 *   Row 2: Total Volume ; n ; n ; ...
 *   Row 3+: HH:MM - HH:MM ; vol ; vol ; ...
 */
function isPivotFormat(firstCell) {
  return firstCell.toLowerCase().trim() === 'dates'
}

function parsePivotCSV(lines, delimiter) {
  // Row 0 → dates
  const dateCols = lines[0].split(delimiter).slice(1).map(s => s.trim())
  const dates = dateCols.map(d => {
    // DD/MM/YYYY
    const m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    if (m) return new Date(parseInt(m[3]), parseInt(m[2]) - 1, parseInt(m[1]))
    return new Date(d)
  }).filter(d => !isNaN(d.getTime()))

  if (!dates.length) return { rows: [], interval_min: 60, error: 'Tidak ada kolom tanggal valid di baris pertama' }

  const rows = []
  // Row 1 = Days, Row 2 = Total Volume → skip both, start from row 3
  let startRow = 3
  // Safety: if row 2 doesn't look like a time range, maybe Total Volume row is absent
  if (lines[2] && !lines[2].match(/^\d{1,2}:\d{2}/)) startRow = 3
  // If row 1 starts with digits it might be an interval row
  if (lines[1] && lines[1].match(/^\d{1,2}:\d{2}/)) startRow = 1

  const intervalMinutes = []
  let prevHour = -1

  for (let i = startRow; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map(s => s.trim())
    const timeLabel = cols[0]
    // Match "HH:MM - HH:MM" or "H:MM - H:MM" or "HH:MM"
    const m = timeLabel.match(/^(\d{1,2}):(\d{2})/)
    if (!m) continue

    const startHour = parseInt(m[1])
    const startMin  = parseInt(m[2])

    // Detect interval from consecutive time labels
    if (prevHour >= 0) {
      const diffMin = (startHour * 60 + startMin) - prevHour
      if (diffMin > 0 && diffMin <= 60) intervalMinutes.push(diffMin)
    }
    prevHour = startHour * 60 + startMin

    for (let j = 1; j < cols.length && j - 1 < dates.length; j++) {
      const raw = cols[j].replace(/[^\d.-]/g, '')
      const vol = parseFloat(raw)
      if (isNaN(vol)) continue
      const dt = new Date(dates[j - 1])
      dt.setHours(startHour, startMin, 0, 0)
      rows.push({ datetime: dt, volume: vol })
    }
  }

  const interval_min = intervalMinutes.length
    ? Math.round(intervalMinutes.reduce((a, b) => a + b, 0) / intervalMinutes.length)
    : 60

  return { rows, interval_min, error: rows.length ? null : 'Tidak ada baris interval valid' }
}

/**
 * Parse uploaded CSV text into [{datetime: Date, volume: number}].
 * Supports two formats:
 *
 * A) PIVOT (wide) format — tanggal sebagai kolom, jam sebagai baris:
 *      Dates;01/05/2026;02/05/2026;...
 *      Days;Fri;Sat;...
 *      Total Volume;2461;2257;...
 *      00:00 - 1:00;714;714;...
 *
 * B) LONG format — satu baris per interval:
 *      Date,Time,Volume
 *      2025-01-06,08:00,45
 *
 * Returns { rows, interval_min, error }
 */
export function parseVolumeCSV(text) {
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim())
  if (lines.length < 2) return { rows: [], interval_min: 60, error: 'File terlalu sedikit baris' }

  // Detect delimiter
  const delimiters = [';', ',', '\t']
  const delimiter  = delimiters.find(d => lines[0].split(d).length >= 2) ?? ','

  const firstCell = lines[0].split(delimiter)[0]

  // ── PIVOT format ──────────────────────────────────────────────
  if (isPivotFormat(firstCell)) return parsePivotCSV(lines, delimiter)

  // ── LONG format ───────────────────────────────────────────────
  const header = lines[0].split(delimiter).map(h => h.trim().toLowerCase().replace(/['"]/g, ''))
  const rows   = []

  const dateIdx = header.findIndex(h => h.includes('date') || h === 'tanggal')
  const timeIdx = header.findIndex(h => h.includes('time') || h === 'jam' || h === 'waktu')
  const dtIdx   = header.findIndex(h => h.includes('datetime') || h.includes('date_time'))
  const volIdx  = header.findIndex(h =>
    h.includes('volume') || h.includes('vol') || h.includes('contact') ||
    h.includes('call') || h === 'count' || h === 'jumlah'
  )

  if (volIdx === -1) return { rows: [], interval_min: 30, error: `Kolom volume tidak ditemukan. Header: ${header.join(', ')}` }

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map(c => c.trim().replace(/['"]/g, ''))
    if (!cols.length) continue

    let dt
    if (dtIdx !== -1)                    dt = new Date(cols[dtIdx].replace(' ', 'T'))
    else if (dateIdx !== -1 && timeIdx !== -1) dt = new Date(`${cols[dateIdx]}T${cols[timeIdx]}`)
    else if (dateIdx !== -1)             dt = new Date(cols[dateIdx])
    else                                 dt = new Date(cols[0].replace(' ', 'T'))

    const vol = parseFloat(cols[volIdx])
    if (isNaN(dt.getTime()) || isNaN(vol)) continue
    rows.push({ datetime: dt, volume: vol })
  }

  if (!rows.length) return { rows: [], interval_min: 30, error: 'Tidak ada baris valid yang bisa di-parse' }

  // Detect interval
  let interval_min = 30
  if (rows.length >= 2) {
    const diff = (rows[1].datetime - rows[0].datetime) / 60000
    if (diff > 0 && diff <= 90) interval_min = diff
    else if (rows.length >= 3) {
      const diff2 = (rows[2].datetime - rows[1].datetime) / 60000
      if (diff2 > 0 && diff2 <= 90) interval_min = diff2
    }
  }
  // Round to nearest standard interval
  interval_min = [15, 30, 60].reduce((a, b) =>
    Math.abs(b - interval_min) < Math.abs(a - interval_min) ? b : a
  )

  return { rows, interval_min, error: null }
}

// ── Aggregate per interval (day-of-week × time, averaging weeks) ──
export function buildHeatmap(rows, interval_min) {
  // group by [dayOfWeek][intervalIndex] → avg volume
  const DAY = 7
  const SLOTS = (24 * 60) / interval_min
  const sum   = Array.from({ length: DAY }, () => Array(SLOTS).fill(0))
  const cnt   = Array.from({ length: DAY }, () => Array(SLOTS).fill(0))

  for (const { datetime, volume } of rows) {
    const dow  = datetime.getDay()   // 0=Sun
    const mins = datetime.getHours() * 60 + datetime.getMinutes()
    const slot = Math.floor(mins / interval_min)
    if (slot < SLOTS) {
      sum[dow][slot] += volume
      cnt[dow][slot] += 1
    }
  }

  return sum.map((daySums, d) =>
    daySums.map((s, sl) => cnt[d][sl] > 0 ? s / cnt[d][sl] : 0)
  )
}
