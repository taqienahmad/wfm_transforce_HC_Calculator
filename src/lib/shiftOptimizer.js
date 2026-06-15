// @ts-nocheck
// ─────────────────────────────────────────────────────────────
// Shift Optimization Engine — inti perhitungan (murni JS, tanpa React)
//
// Mengubah kurva kebutuhan agent per interval + daftar kandidat shift
// menjadi alokasi HC optimal per shift, lewat Mixed Integer Programming
// (MIP) yang diselesaikan dengan `javascript-lp-solver` (simplex +
// branch-and-cut, murni JS, jalan di browser tanpa solver native).
//
// Formulasi (lihat juga catatan di komponen UI):
//   minimize   Σ x_i  +  wOver·Σ over_t  +  wUnder·Σ under_t
//                      +  wBalance·(maxHC − minHC)
//   s.t.       Σ_i x_i·coverage[i][t] + under_t − over_t = required_t   ∀t
//              (shift-mix %, max-per-shift, balancing — lihat builder)
//              x_i ∈ ℤ, x_i ≥ 0 ;  under_t, over_t ≥ 0
//
// Catatan penting: spec menyebut "Coverage ≥ Required" sebagai hard
// constraint SEKALIGUS punya variabel under_t sbg soft-penalty — dua hal
// itu kontradiktif (kalau coverage dipaksa ≥ required, under_t selalu 0
// dan tidak berguna). Di sini coverage diperlakukan sebagai SOFT
// constraint lewat slack variable under_t/over_t (pendekatan goal-
// programming standar di WFM) — karena dengan shift library yang
// terbatas, memenuhi `coverage ≥ required` di *setiap* interval sering
// kali infeasible. under_t diberi bobot penalti lebih besar dari over_t,
// sesuai prioritas di spec (hindari understaffing > kurangi overstaffing
// > minimalkan total HC).
// ─────────────────────────────────────────────────────────────

import solver from 'javascript-lp-solver';

const toMinutes = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const fmtHM = (totalMin) => {
  const m = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

// ── Bangun daftar interval dari jendela operasional & granularitas ──
// Mengembalikan timeline absolut (menit sejak `opsStart`, bisa > 1440
// bila jendela melewati tengah malam) supaya pencocokan dgn shift mudah.
export function buildIntervals(opsStart, opsEnd, intervalMinutes) {
  const startMin = toMinutes(opsStart);
  let endMin = toMinutes(opsEnd);
  if (endMin <= startMin) endMin += 1440;
  const span = endMin - startMin;
  const n = Math.max(1, Math.round(span / intervalMinutes));
  return Array.from({ length: n }, (_, k) => {
    const abs = startMin + k * intervalMinutes;
    return { idx: k, time: fmtHM(abs), absMin: abs };
  });
}

// ── Posisikan satu shift pada timeline absolut yang sama dgn interval ──
// (anchor = menit-mulai jendela operasional; shift yang jam mulainya
// "lebih pagi" dari anchor dianggap mulai di hari berikutnya — wajar utk
// shift malam pada jendela operasional yang dimulai pagi/siang).
function placeShiftOnTimeline(shift, anchorMin) {
  const rawStart = toMinutes(shift.start);
  const rawEnd = toMinutes(shift.end);
  const span = ((rawEnd - rawStart) % 1440 + 1440) % 1440 || 1440;
  const absStart = rawStart >= anchorMin ? rawStart : rawStart + 1440;
  return { absStart, absEnd: absStart + span, span };
}

// ── Jendela break (asumsi deterministik — lihat catatan modul) ──
// Lunch berpusat di tengah shift; short break terdistribusi simetris
// di antara awal-shift↔lunch dan lunch↔akhir-shift.
function breakWindows(absStart, span, rules) {
  const lunchMin = Math.max(0, +rules.lunchMin || 0);
  const shortMin = Math.max(0, +rules.shortMin || 0);
  const shortCount = Math.max(0, +rules.shortCount || 0);
  const windows = [];
  const center = absStart + span / 2;
  if (lunchMin > 0) windows.push([center - lunchMin / 2, center + lunchMin / 2]);
  if (shortMin > 0 && shortCount > 0) {
    // separuh short break sebelum lunch, separuh sesudah — tersebar merata
    for (let i = 0; i < shortCount; i++) {
      const half = i < shortCount / 2 ? [absStart, center] : [center, absStart + span];
      const slot = i < shortCount / 2 ? i + 1 : i - Math.ceil(shortCount / 2) + 1;
      const denom = Math.ceil(shortCount / 2) + 1;
      const c = half[0] + (half[1] - half[0]) * (slot / denom);
      windows.push([c - shortMin / 2, c + shortMin / 2]);
    }
  }
  return windows;
}

// ── Coverage matrix: coverage[i][t] ∈ {0,1} ──────────────────────
export function buildCoverageMatrix(shiftLibrary, intervals, breakRules) {
  if (!intervals.length) return [];
  const anchorMin = intervals[0].absMin;
  return shiftLibrary.map((sh) => {
    const { absStart, absEnd, span } = placeShiftOnTimeline(sh, anchorMin);
    const rules = {
      lunchMin: sh.lunchMin ?? breakRules.lunchMin,
      shortMin: sh.shortMin ?? breakRules.shortMin,
      shortCount: sh.shortCount ?? breakRules.shortCount,
    };
    const breaks = breakWindows(absStart, span, rules);
    return intervals.map((iv) => {
      // Posisikan interval pada "siklus" yang sama dengan shift (tambah 1440
      // bila perlu) supaya shift yg menyeberangi tengah malam tetap match.
      let pos = iv.absMin;
      while (pos < absStart - 1440) pos += 1440;
      while (pos >= absEnd + 1440) pos -= 1440;
      if (pos < absStart) pos += 1440;
      if (pos < absStart || pos >= absEnd) return 0;
      if (breaks.some(([a, b]) => pos >= a && pos < b)) return 0;
      return 1;
    });
  });
}

// ── Bangun model MIP untuk javascript-lp-solver ──────────────────
// requirement: [{ time, requiredHC }] sepanjang `intervals`
// shiftLibrary: [{ code, start, end, ... }]
// weights: { understaffWeight, overstaffWeight, balanceWeight }
// mixGroups: [{ name, shiftCodes:[...], minPct, maxPct }]   (persen 0..1)
// maxPctPerShift: 0..1 atau null
export function buildShiftMipModel({
  requirement, shiftLibrary, coverageMatrix, weights, mixGroups = [], maxPctPerShift = null,
}) {
  const xVar = (code) => `x_${code}`;
  const variables = {};
  const constraints = {};
  const ints = {};

  const addVarTerm = (varName, key, coef) => {
    if (!variables[varName]) variables[varName] = {};
    variables[varName][key] = (variables[varName][key] ?? 0) + coef;
  };

  // Σ x_i — kontribusi tiap shift ke "total HC" (objective)
  shiftLibrary.forEach((sh) => {
    addVarTerm(xVar(sh.code), 'cost', 1);
    ints[xVar(sh.code)] = 1;
  });

  // Constraint per interval: Σ x_i·cov[i][t] + under_t − over_t = required_t
  requirement.forEach((req, t) => {
    const cName = `cov_${t}`;
    constraints[cName] = { equal: req.requiredHC };
    shiftLibrary.forEach((sh, i) => {
      const c = coverageMatrix[i]?.[t] ?? 0;
      if (c) addVarTerm(xVar(sh.code), cName, c);
    });
    addVarTerm(`under_${t}`, cName, 1);
    addVarTerm(`under_${t}`, 'cost', weights.understaffWeight);
    addVarTerm(`over_${t}`, cName, -1);
    addVarTerm(`over_${t}`, 'cost', weights.overstaffWeight);
  });

  // Shift-mix % per grup: minPct·ΣAll ≤ Σgrup ≤ maxPct·ΣAll
  //   Σgrup − minPct·ΣAll ≥ 0   ⇔   Σ_{i∈grup}(1−minPct)x_i − Σ_{i∉grup} minPct·x_i ≥ 0
  //   Σgrup − maxPct·ΣAll ≤ 0   ⇔   analog dgn tanda ≤
  mixGroups.forEach((grp, gi) => {
    const inGroup = new Set(grp.shiftCodes);
    if (inGroup.size === 0) return;
    if (grp.minPct != null) {
      const cName = `mixmin_${gi}`;
      constraints[cName] = { min: 0 };
      shiftLibrary.forEach((sh) => {
        const coef = inGroup.has(sh.code) ? (1 - grp.minPct) : -grp.minPct;
        if (coef) addVarTerm(xVar(sh.code), cName, coef);
      });
    }
    if (grp.maxPct != null) {
      const cName = `mixmax_${gi}`;
      constraints[cName] = { max: 0 };
      shiftLibrary.forEach((sh) => {
        const coef = inGroup.has(sh.code) ? (1 - grp.maxPct) : -grp.maxPct;
        if (coef) addVarTerm(xVar(sh.code), cName, coef);
      });
    }
  });

  // Max agent per shift (% dari total HC): x_i ≤ maxPct·Σ_all x_j
  //   ⇔ (1−maxPct)x_i − maxPct·Σ_{j≠i} x_j ≤ 0
  if (maxPctPerShift != null && maxPctPerShift > 0) {
    shiftLibrary.forEach((sh) => {
      const cName = `maxpct_${sh.code}`;
      constraints[cName] = { max: 0 };
      shiftLibrary.forEach((other) => {
        const coef = other.code === sh.code ? (1 - maxPctPerShift) : -maxPctPerShift;
        if (coef) addVarTerm(xVar(other.code), cName, coef);
      });
    });
  }

  // Balancing: maxHC ≥ x_i  &  minHC ≤ x_i  ∀i ; penalti = wBalance·(maxHC−minHC)
  if (weights.balanceWeight > 0 && shiftLibrary.length > 1) {
    addVarTerm('maxHC', 'cost', weights.balanceWeight);
    addVarTerm('minHC', 'cost', -weights.balanceWeight);
    shiftLibrary.forEach((sh) => {
      const cMax = `balmax_${sh.code}`;
      constraints[cMax] = { min: 0 };
      addVarTerm('maxHC', cMax, 1);
      addVarTerm(xVar(sh.code), cMax, -1);

      const cMin = `balmin_${sh.code}`;
      constraints[cMin] = { max: 0 };
      addVarTerm('minHC', cMin, 1);
      addVarTerm(xVar(sh.code), cMin, -1);
    });
  }

  return {
    optimize: 'cost',
    opType: 'min',
    constraints,
    variables,
    ints,
  };
}

// ── Jalankan solver & rapikan hasil ──────────────────────────────
export function solveShiftMip({ requirement, shiftLibrary, coverageMatrix, weights, mixGroups, maxPctPerShift }) {
  if (!shiftLibrary.length || !requirement.length) {
    return { feasible: false, reason: 'Shift library atau staffing requirement masih kosong.' };
  }
  const model = buildShiftMipModel({ requirement, shiftLibrary, coverageMatrix, weights, mixGroups, maxPctPerShift });
  const raw = solver.Solve(model);

  if (!raw || !raw.feasible) {
    return {
      feasible: false,
      reason: 'Tidak ditemukan solusi yang memenuhi semua batasan (shift-mix %, max per shift, dsb). '
        + 'Coba longgarkan batasan scheduling rules atau tambah kandidat shift pada Shift Library.',
    };
  }

  const shiftPlan = shiftLibrary.map((sh, i) => ({
    code: sh.code,
    start: sh.start,
    end: sh.end,
    range: `${sh.start}–${sh.end}`,
    hc: Math.max(0, Math.round(raw[`x_${sh.code}`] ?? 0)),
  }));
  const totalHC = shiftPlan.reduce((s, p) => s + p.hc, 0);

  const coverage = requirement.map((req, t) => {
    const sched = shiftPlan.reduce((s, p, i) => s + p.hc * (coverageMatrix[i]?.[t] ?? 0), 0);
    return { time: req.time, required: req.requiredHC, coverage: sched, variance: sched - req.requiredHC };
  });

  const totalRequired = coverage.reduce((s, c) => s + c.required, 0);
  const totalOver = coverage.reduce((s, c) => s + Math.max(0, c.variance), 0);
  const totalUnder = coverage.reduce((s, c) => s + Math.max(0, -c.variance), 0);
  const okCells = coverage.filter((c) => c.variance >= 0).length;
  const servicePct = coverage.length ? Math.round((okCells / coverage.length) * 1000) / 10 : 0;

  // Skor 0–100: turun proporsional thd rata-rata penyimpangan relatif
  // terhadap kebutuhan, dgn bobot understaff > overstaff (selaras objective).
  const denom = totalRequired || 1;
  const penalty = (weights.understaffWeight * totalUnder + weights.overstaffWeight * totalOver)
    / (denom * (weights.understaffWeight + weights.overstaffWeight));
  const optimizationScore = Math.max(0, Math.round((1 - penalty) * 1000) / 10);

  return {
    feasible: true,
    objective: raw.result,
    shiftPlan,
    coverage,
    kpi: { totalHC, servicePct, totalOver, totalUnder, optimizationScore },
  };
}
