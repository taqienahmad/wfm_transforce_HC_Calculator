// @ts-nocheck
// ─────────────────────────────────────────────────────────────
// Shift Optimization Engine — card UI
//
// Alat desain bauran-shift (shift-mix design) berbasis Mixed Integer
// Programming: untuk satu kurva kebutuhan agent per interval (mis. hari
// puncak dari "HC Requirement per Interval"), tentukan berapa banyak
// agent yang sebaiknya dialokasikan ke tiap kandidat shift agar
// understaffing & overstaffing minimal dengan total HC seefisien
// mungkin — lihat src/lib/shiftOptimizer.js untuk formulasi MIP-nya.
//
// Catatan: ini BUKAN pembuat roster bulanan (itu tugas "Simulasi Jadwal
// Shift" / ScheduleSimulator) — ini alat untuk merancang KOMPOSISI shift
// (berapa S1, berapa S2, dst) berdasar satu pola kebutuhan harian.
// ─────────────────────────────────────────────────────────────
import { useState, useMemo } from 'react';
import { buildIntervals, buildCoverageMatrix, solveShiftMip } from '../../lib/shiftOptimizer';

const PALETTE = [
  { color: '#D1102B', bg: 'rgba(209,16,43,.09)' },
  { color: '#b45309', bg: 'rgba(180,83,9,.09)' },
  { color: '#1e40af', bg: 'rgba(30,64,175,.09)' },
  { color: '#0d9488', bg: 'rgba(13,148,136,.09)' },
  { color: '#7c3aed', bg: 'rgba(124,58,237,.09)' },
  { color: '#be185d', bg: 'rgba(190,24,93,.09)' },
  { color: '#15803d', bg: 'rgba(21,128,61,.09)' },
  { color: '#0369a1', bg: 'rgba(3,105,161,.09)' },
];

const inpStyle = {
  width: '100%', border: '1.5px solid #e5e7eb', borderRadius: 9,
  padding: '7px 9px', fontSize: 12, fontFamily: "'Inter',sans-serif", fontWeight: 500,
  background: '#f9fafb', outline: 'none', color: '#1a1a1a', boxSizing: 'border-box',
};
const lbl = { fontSize: 10, fontWeight: 700, color: '#6b7280', display: 'block', marginBottom: 4,
  fontFamily: "'Inter',sans-serif", textTransform: 'uppercase', letterSpacing: .3 };
const sectionTitle = { fontSize: 12, fontWeight: 800, color: '#374151', marginBottom: 8,
  fontFamily: "'Inter',sans-serif" };

let uidCounter = 0;
const nextId = () => `row_${++uidCounter}`;

const MIX_GROUP_DEFS = [
  { name: 'Morning', minPct: 20, maxPct: 60 },
  { name: 'Mid',     minPct: 10, maxPct: 50 },
  { name: 'Late',    minPct: 0,  maxPct: 40 },
];
const groupForStart = (startHHMM) => {
  const h = +String(startHHMM).split(':')[0];
  if (h < 12) return 'Morning';
  if (h < 17) return 'Mid';
  return 'Late';
};

const variancePill = (v) => {
  if (v === 0) return { bg: 'rgba(134,239,172,0.5)', fg: '#166534', label: '0' };
  if (v > 0)   return { bg: 'rgba(191,219,254,0.7)', fg: '#1d4ed8', label: `+${v}` };
  if (v >= -3) return { bg: 'rgba(254,202,202,0.9)', fg: '#b91c1c', label: String(v) };
  return { bg: 'rgba(185,28,28,0.85)', fg: '#fff', label: String(v) };
};

export default function ShiftOptimizationEngine({ activeList = [], hcIntervalByChannel = {} }) {
  const [open, setOpen] = useState(false);
  const [chId, setChId] = useState(() => activeList[0]?.id ?? '');
  const ch = activeList.find((c) => c.id === chId) ?? activeList[0];
  const hcData = hcIntervalByChannel[ch?.id ?? chId];

  const [intervalMinutes, setIntervalMinutes] = useState(30);
  const [opsStart, setOpsStart] = useState('08:00');
  const [opsEnd, setOpsEnd] = useState('20:00');
  const [dayIdx, setDayIdx] = useState(''); // '' = auto (peak day)

  const [requirement, setRequirement] = useState(null);
  const [shiftLibrary, setShiftLibrary] = useState(() => ([
    { id: nextId(), code: 'S1', start: '08:00', end: '17:00', group: 'Morning' },
    { id: nextId(), code: 'S2', start: '09:00', end: '18:00', group: 'Morning' },
    { id: nextId(), code: 'S3', start: '10:00', end: '19:00', group: 'Mid' },
    { id: nextId(), code: 'S4', start: '11:00', end: '20:00', group: 'Late' },
  ]));
  const [newShift, setNewShift] = useState({ code: '', start: '08:00', end: '17:00' });

  const [breakRules, setBreakRules] = useState({ lunchMin: 60, shortMin: 15, shortCount: 2 });
  const [weights, setWeights] = useState({ understaffWeight: 100, overstaffWeight: 10, balanceWeight: 5 });
  const [mixGroups, setMixGroups] = useState(() => MIX_GROUP_DEFS.map((g) => ({ ...g })));
  const [useMixRules, setUseMixRules] = useState(true);
  const [maxPctPerShift, setMaxPctPerShift] = useState(40);

  const [result, setResult] = useState(null);
  const [notice, setNotice] = useState(null);

  const intervals = useMemo(() => buildIntervals(opsStart, opsEnd, intervalMinutes),
    [opsStart, opsEnd, intervalMinutes]);

  const opsDays = hcData?.dailySummary?.filter((d) => d.isOps) ?? [];
  const peakDay = useMemo(() => {
    if (!opsDays.length) return null;
    return opsDays.reduce((best, d) => (d.peakAgents ?? 0) > (best.peakAgents ?? 0) ? d : best, opsDays[0]);
  }, [opsDays]);
  const selectedDay = dayIdx === '' ? peakDay : (opsDays.find((d) => d.day === +dayIdx) ?? peakDay);

  function pullFromHcRequirement() {
    if (!hcData?.hcMatrix || !hcData?.dailySummary || !selectedDay) {
      setNotice({ type: 'warn', text: 'Data "HC Requirement per Interval" belum tersedia untuk channel ini — isi volume forecast & aktifkan distribusi traffic terlebih dahulu, atau isi staffing requirement secara manual di bawah.' });
      return;
    }
    const dIdx = hcData.dailySummary.findIndex((d) => d.day === selectedDay.day);
    const rows = intervals.map((iv) => {
      const h = Math.floor(iv.absMin / 60) % 24;
      const v = hcData.hcMatrix[h]?.[dIdx] ?? 0;
      return { time: iv.time, requiredHC: Math.max(0, Math.round(v)) };
    });
    setRequirement(rows);
    setResult(null);
    setNotice({ type: 'info', text: `Kurva kebutuhan ditarik dari hari ${selectedDay.day} (${['Min','Sen','Sel','Rab','Kam','Jum','Sab'][selectedDay.dow]}) — nilai per jam digandakan ke sub-interval ${intervalMinutes} menit. Setiap sel masih bisa diedit manual.` });
  }

  function ensureRequirement() {
    if (requirement && requirement.length === intervals.length) return requirement;
    const rows = intervals.map((iv) => ({ time: iv.time, requiredHC: 0 }));
    setRequirement(rows);
    return rows;
  }

  function updateReqCell(idx, val) {
    setRequirement((prev) => {
      const base = prev && prev.length === intervals.length ? prev : intervals.map((iv) => ({ time: iv.time, requiredHC: 0 }));
      const next = base.slice();
      next[idx] = { ...next[idx], requiredHC: Math.max(0, +val || 0) };
      return next;
    });
    setResult(null);
  }

  function addShift() {
    const code = newShift.code.trim();
    if (!code) { setNotice({ type: 'warn', text: 'Isi kode shift terlebih dahulu (mis. S5).' }); return; }
    if (shiftLibrary.some((s) => s.code === code)) { setNotice({ type: 'warn', text: `Kode shift "${code}" sudah ada.` }); return; }
    setShiftLibrary((prev) => [...prev, {
      id: nextId(), code, start: newShift.start, end: newShift.end, group: groupForStart(newShift.start),
    }]);
    setNewShift({ code: '', start: '08:00', end: '17:00' });
    setResult(null);
    setNotice(null);
  }
  function removeShift(id) {
    setShiftLibrary((prev) => prev.filter((s) => s.id !== id));
    setResult(null);
  }
  function updateShift(id, patch) {
    setShiftLibrary((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    setResult(null);
  }

  function optimize() {
    const req = requirement && requirement.length === intervals.length ? requirement : ensureRequirement();
    if (!shiftLibrary.length) {
      setNotice({ type: 'warn', text: 'Tambahkan minimal satu kandidat shift di Shift Library.' });
      return;
    }
    if (!req.some((r) => r.requiredHC > 0)) {
      setNotice({ type: 'warn', text: 'Staffing requirement masih kosong/nol semua — tarik dari "HC Requirement per Interval" atau isi manual dahulu.' });
      return;
    }
    const coverageMatrix = buildCoverageMatrix(shiftLibrary, intervals, breakRules);
    const groupsForModel = useMixRules
      ? mixGroups.map((g) => ({
          name: g.name,
          shiftCodes: shiftLibrary.filter((s) => s.group === g.name).map((s) => s.code),
          minPct: g.minPct != null ? g.minPct / 100 : null,
          maxPct: g.maxPct != null ? g.maxPct / 100 : null,
        })).filter((g) => g.shiftCodes.length > 0)
      : [];
    const out = solveShiftMip({
      requirement: req,
      shiftLibrary,
      coverageMatrix,
      weights,
      mixGroups: groupsForModel,
      maxPctPerShift: maxPctPerShift > 0 ? maxPctPerShift / 100 : null,
    });
    setResult(out);
    setNotice(out.feasible ? null : { type: 'error', text: out.reason });
  }

  const reqRows = requirement && requirement.length === intervals.length ? requirement : intervals.map((iv) => ({ time: iv.time, requiredHC: 0 }));
  const totalRequired = reqRows.reduce((s, r) => s + r.requiredHC, 0);

  return (
    <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, overflow: 'hidden', marginBottom: 20 }}>
      <button onClick={() => setOpen((o) => !o)}
        style={{ width: '100%', padding: '14px 18px', background: '#f9fafb', border: 'none',
          borderBottom: open ? '1px solid #e5e7eb' : 'none', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', cursor: 'pointer', fontFamily: "'Inter',sans-serif" }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 18 }}>⚙️</span>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontFamily: "'Inter',sans-serif", fontWeight: 800, fontSize: 14, color: '#1a1a1a' }}>
              Shift Optimization Engine
            </div>
            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
              Rancang bauran shift optimal (MIP) dari kurva kebutuhan per interval
            </div>
          </div>
        </div>
        <span style={{ fontSize: 12, color: '#9ca3af', display: 'inline-block',
          transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>▼</span>
      </button>

      {open && (
        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* ── Channel & granularitas ── */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ minWidth: 180 }}>
              <label style={lbl}>Channel</label>
              <select value={ch?.id ?? ''} onChange={(e) => { setChId(e.target.value); setRequirement(null); setResult(null); }} style={inpStyle}>
                {activeList.map((c) => <option key={c.id} value={c.id}>{c.label ?? c.id}</option>)}
              </select>
            </div>
            <div style={{ width: 130 }}>
              <label style={lbl}>Granularitas</label>
              <select value={intervalMinutes} onChange={(e) => { setIntervalMinutes(+e.target.value); setRequirement(null); setResult(null); }} style={inpStyle}>
                <option value={15}>15 menit</option>
                <option value={30}>30 menit</option>
                <option value={60}>60 menit</option>
              </select>
            </div>
            <div style={{ width: 110 }}>
              <label style={lbl}>Jam Mulai Ops</label>
              <input type="time" value={opsStart} onChange={(e) => { setOpsStart(e.target.value); setRequirement(null); setResult(null); }} style={inpStyle} />
            </div>
            <div style={{ width: 110 }}>
              <label style={lbl}>Jam Selesai Ops</label>
              <input type="time" value={opsEnd} onChange={(e) => { setOpsEnd(e.target.value); setRequirement(null); setResult(null); }} style={inpStyle} />
            </div>
            <div style={{ minWidth: 200 }}>
              <label style={lbl}>Hari Representatif</label>
              <select value={dayIdx} onChange={(e) => { setDayIdx(e.target.value); setRequirement(null); setResult(null); }} style={inpStyle}>
                <option value="">
                  {peakDay ? `Auto — Hari Puncak (${peakDay.day}, ${['Min','Sen','Sel','Rab','Kam','Jum','Sab'][peakDay.dow]})` : 'Auto — Hari Puncak'}
                </option>
                {opsDays.map((d) => (
                  <option key={d.day} value={d.day}>Hari {d.day} — {['Min','Sen','Sel','Rab','Kam','Jum','Sab'][d.dow]} (peak {Math.round(d.peakAgents ?? 0)})</option>
                ))}
              </select>
            </div>
            <button onClick={pullFromHcRequirement}
              style={{ padding: '8px 16px', background: ch?.color ?? '#1a1a1a', border: 'none', borderRadius: 8,
                color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              ↓ Ambil dari HC Requirement per Interval
            </button>
          </div>

          {notice && (
            <div style={{ padding: '8px 12px', borderRadius: 9, fontSize: 11, lineHeight: 1.5,
              background: notice.type === 'error' ? '#fef2f2' : notice.type === 'warn' ? '#fffbeb' : '#eff6ff',
              color: notice.type === 'error' ? '#b91c1c' : notice.type === 'warn' ? '#92400e' : '#1d4ed8',
              border: `1px solid ${notice.type === 'error' ? '#fecaca' : notice.type === 'warn' ? '#fde68a' : '#bfdbfe'}` }}>
              {notice.type === 'error' ? '⚠ ' : notice.type === 'warn' ? '⚠ ' : 'ℹ '}{notice.text}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: 16 }}>
            {/* ── Staffing Requirement ── */}
            <div>
              <div style={sectionTitle}>1. Staffing Requirement {totalRequired > 0 && <span style={{ color: '#9ca3af', fontWeight: 500 }}>· total {totalRequired} agent-interval</span>}</div>
              <div style={{ maxHeight: 260, overflowY: 'auto', border: '1px solid #e5e7eb', borderRadius: 9 }}>
                <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                  <thead style={{ background: '#f9fafb', position: 'sticky', top: 0 }}>
                    <tr>
                      <th style={{ padding: '6px 10px', textAlign: 'left', fontWeight: 700, color: '#9ca3af', borderBottom: '1px solid #e5e7eb' }}>Interval</th>
                      <th style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 700, color: '#9ca3af', borderBottom: '1px solid #e5e7eb' }}>Required HC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {intervals.map((iv, i) => (
                      <tr key={iv.idx} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '4px 10px', fontFamily: "'JetBrains Mono',monospace", color: '#374151' }}>{iv.time}</td>
                        <td style={{ padding: '3px 8px', textAlign: 'right' }}>
                          <input type="number" min={0} value={reqRows[i]?.requiredHC ?? 0}
                            onChange={(e) => updateReqCell(i, e.target.value)}
                            style={{ ...inpStyle, padding: '4px 8px', textAlign: 'right', width: 70, marginLeft: 'auto' }} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ── Shift Library ── */}
            <div>
              <div style={sectionTitle}>2. Shift Library</div>
              <div style={{ border: '1px solid #e5e7eb', borderRadius: 9, overflow: 'hidden' }}>
                <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                  <thead style={{ background: '#f9fafb' }}>
                    <tr>
                      {['Kode', 'Mulai', 'Selesai', 'Grup', ''].map((h) => (
                        <th key={h} style={{ padding: '6px 8px', textAlign: 'left', fontWeight: 700, color: '#9ca3af', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shiftLibrary.map((s, i) => {
                      const pal = PALETTE[i % PALETTE.length];
                      return (
                        <tr key={s.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                          <td style={{ padding: '4px 8px' }}>
                            <span style={{ padding: '2px 8px', borderRadius: 6, background: pal.bg, color: pal.color, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace" }}>{s.code}</span>
                          </td>
                          <td style={{ padding: '4px 6px' }}>
                            <input type="time" value={s.start} onChange={(e) => updateShift(s.id, { start: e.target.value, group: groupForStart(e.target.value) })}
                              style={{ ...inpStyle, padding: '4px 6px', fontSize: 11, width: 84 }} />
                          </td>
                          <td style={{ padding: '4px 6px' }}>
                            <input type="time" value={s.end} onChange={(e) => updateShift(s.id, { end: e.target.value })}
                              style={{ ...inpStyle, padding: '4px 6px', fontSize: 11, width: 84 }} />
                          </td>
                          <td style={{ padding: '4px 6px' }}>
                            <select value={s.group} onChange={(e) => updateShift(s.id, { group: e.target.value })}
                              style={{ ...inpStyle, padding: '4px 6px', fontSize: 11, width: 90 }}>
                              {mixGroups.map((g) => <option key={g.name} value={g.name}>{g.name}</option>)}
                            </select>
                          </td>
                          <td style={{ padding: '4px 8px', textAlign: 'right' }}>
                            <button onClick={() => removeShift(s.id)} style={{ background: 'none', border: 'none', color: '#d1d5db', cursor: 'pointer', fontSize: 15 }}>×</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div style={{ display: 'flex', gap: 6, padding: '8px', background: '#f9fafb', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input placeholder="Kode (mis. S5)" value={newShift.code} onChange={(e) => setNewShift((p) => ({ ...p, code: e.target.value }))}
                    style={{ ...inpStyle, width: 100 }} />
                  <input type="time" value={newShift.start} onChange={(e) => setNewShift((p) => ({ ...p, start: e.target.value }))} style={{ ...inpStyle, width: 92 }} />
                  <span style={{ color: '#9ca3af', fontSize: 11 }}>–</span>
                  <input type="time" value={newShift.end} onChange={(e) => setNewShift((p) => ({ ...p, end: e.target.value }))} style={{ ...inpStyle, width: 92 }} />
                  <button onClick={addShift} style={{ padding: '7px 14px', background: ch?.color ?? '#1a1a1a', border: 'none', borderRadius: 8, color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>+ Tambah</button>
                </div>
              </div>

              {/* ── Break Rules ── */}
              <div style={{ marginTop: 12 }}>
                <div style={sectionTitle}>3. Break Rules <span style={{ color: '#9ca3af', fontWeight: 500, textTransform: 'none' }}>(berlaku global, tidak dihitung sbg coverage)</span></div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <label style={lbl}>Lunch (menit)</label>
                    <input type="number" min={0} value={breakRules.lunchMin} onChange={(e) => { setBreakRules((p) => ({ ...p, lunchMin: Math.max(0, +e.target.value || 0) })); setResult(null); }} style={inpStyle} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={lbl}>Short Break (menit)</label>
                    <input type="number" min={0} value={breakRules.shortMin} onChange={(e) => { setBreakRules((p) => ({ ...p, shortMin: Math.max(0, +e.target.value || 0) })); setResult(null); }} style={inpStyle} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={lbl}>Jumlah Short Break</label>
                    <input type="number" min={0} max={4} value={breakRules.shortCount} onChange={(e) => { setBreakRules((p) => ({ ...p, shortCount: Math.max(0, +e.target.value || 0) })); setResult(null); }} style={inpStyle} />
                  </div>
                </div>
                <div style={{ marginTop: 6, fontSize: 10, color: '#9ca3af', lineHeight: 1.5 }}>
                  Asumsi: seluruh agent dalam satu shift mengambil lunch break (di pertengahan shift) dan short break
                  (terdistribusi simetris sebelum/sesudah lunch) pada waktu yang sama — interval tsb tidak dihitung
                  sebagai coverage shift itu. Penjadwalan break individual per-agent berada di luar cakupan engine ini.
                </div>
              </div>
            </div>
          </div>

          {/* ── Bobot & Scheduling Rules ── */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 16 }}>
            <div>
              <div style={sectionTitle}>4. Bobot Penalti Objective</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <label style={lbl}>Understaffing</label>
                  <input type="number" min={0} value={weights.understaffWeight} onChange={(e) => { setWeights((p) => ({ ...p, understaffWeight: Math.max(0, +e.target.value || 0) })); setResult(null); }} style={inpStyle} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={lbl}>Overstaffing</label>
                  <input type="number" min={0} value={weights.overstaffWeight} onChange={(e) => { setWeights((p) => ({ ...p, overstaffWeight: Math.max(0, +e.target.value || 0) })); setResult(null); }} style={inpStyle} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={lbl}>Balancing</label>
                  <input type="number" min={0} value={weights.balanceWeight} onChange={(e) => { setWeights((p) => ({ ...p, balanceWeight: Math.max(0, +e.target.value || 0) })); setResult(null); }} style={inpStyle} />
                </div>
              </div>
              <div style={{ marginTop: 6, fontSize: 10, color: '#9ca3af', lineHeight: 1.5 }}>
                Minimize: Σ HC + Overstaffing·Σ over + Understaffing·Σ under + Balancing·(maks−min HC per shift).
                Understaffing diberi bobot lebih besar agar prioritas utama adalah menutup kekurangan staf.
              </div>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={sectionTitle}>5. Scheduling Rules</div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#6b7280', cursor: 'pointer' }}>
                  <input type="checkbox" checked={useMixRules} onChange={(e) => { setUseMixRules(e.target.checked); setResult(null); }} />
                  Aktifkan Shift Mix %
                </label>
              </div>
              <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse', opacity: useMixRules ? 1 : .4 }}>
                <thead style={{ background: '#f9fafb' }}>
                  <tr>
                    {['Shift Group', 'Min %', 'Max %'].map((h) => (
                      <th key={h} style={{ padding: '5px 8px', textAlign: h === 'Shift Group' ? 'left' : 'right', fontWeight: 700, color: '#9ca3af', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {mixGroups.map((g, gi) => (
                    <tr key={g.name} style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '4px 8px', fontWeight: 700, color: '#374151' }}>{g.name}</td>
                      <td style={{ padding: '3px 6px', textAlign: 'right' }}>
                        <input disabled={!useMixRules} type="number" min={0} max={100} value={g.minPct}
                          onChange={(e) => { setMixGroups((p) => p.map((x, i) => i === gi ? { ...x, minPct: Math.max(0, Math.min(100, +e.target.value || 0)) } : x)); setResult(null); }}
                          style={{ ...inpStyle, padding: '4px 6px', textAlign: 'right', width: 60, marginLeft: 'auto' }} />
                      </td>
                      <td style={{ padding: '3px 6px', textAlign: 'right' }}>
                        <input disabled={!useMixRules} type="number" min={0} max={100} value={g.maxPct}
                          onChange={(e) => { setMixGroups((p) => p.map((x, i) => i === gi ? { ...x, maxPct: Math.max(0, Math.min(100, +e.target.value || 0)) } : x)); setResult(null); }}
                          style={{ ...inpStyle, padding: '4px 6px', textAlign: 'right', width: 60, marginLeft: 'auto' }} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                <label style={{ ...lbl, marginBottom: 0, whiteSpace: 'nowrap' }}>Max Agent / Shift (%)</label>
                <input type="number" min={0} max={100} value={maxPctPerShift}
                  onChange={(e) => { setMaxPctPerShift(Math.max(0, Math.min(100, +e.target.value || 0))); setResult(null); }}
                  style={{ ...inpStyle, width: 80 }} />
                <span style={{ fontSize: 10, color: '#9ca3af' }}>Tidak ada satu shift yang melebihi persentase ini dari total HC.</span>
              </div>
            </div>
          </div>

          <div>
            <button onClick={optimize}
              style={{ padding: '10px 22px', background: ch?.color ?? '#1a1a1a', border: 'none', borderRadius: 9,
                color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>
              ⚙ Optimalkan →
            </button>
          </div>

          {/* ── Output ── */}
          {result?.feasible && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, animation: 'fadeUp .3s ease' }}>
              {/* KPI */}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {[
                  { k: 'Total HC', v: result.kpi.totalHC, suffix: '' },
                  { k: 'Service Coverage', v: result.kpi.servicePct, suffix: '%' },
                  { k: 'Total Overstaffing', v: result.kpi.totalOver, suffix: '' },
                  { k: 'Total Understaffing', v: result.kpi.totalUnder, suffix: '' },
                  { k: 'Optimization Score', v: result.kpi.optimizationScore, suffix: '/100' },
                ].map((c) => (
                  <div key={c.k} style={{ flex: '1 1 140px', padding: '10px 14px', background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 10 }}>
                    <div style={{ fontSize: 9, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: .4 }}>{c.k}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#1a1a1a', fontFamily: "'JetBrains Mono',monospace", marginTop: 2 }}>{c.v}{c.suffix}</div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '0.8fr 1.2fr', gap: 16 }}>
                {/* Shift Plan */}
                <div>
                  <div style={sectionTitle}>Shift Plan</div>
                  <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse', border: '1px solid #e5e7eb', borderRadius: 9, overflow: 'hidden' }}>
                    <thead style={{ background: '#f9fafb' }}>
                      <tr>
                        {['Shift', 'Jam', 'HC'].map((h, i) => (
                          <th key={h} style={{ padding: '6px 10px', textAlign: i === 2 ? 'right' : 'left', fontWeight: 700, color: '#9ca3af', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.shiftPlan.map((p, i) => {
                        const pal = PALETTE[i % PALETTE.length];
                        return (
                          <tr key={p.code} style={{ borderBottom: '1px solid #f3f4f6' }}>
                            <td style={{ padding: '6px 10px' }}>
                              <span style={{ padding: '2px 8px', borderRadius: 6, background: pal.bg, color: pal.color, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace" }}>{p.code}</span>
                            </td>
                            <td style={{ padding: '6px 10px', fontFamily: "'JetBrains Mono',monospace", color: '#6b7280' }}>{p.range}</td>
                            <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 800, fontFamily: "'JetBrains Mono',monospace", color: '#1a1a1a' }}>{p.hc}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Coverage Result */}
                <div>
                  <div style={sectionTitle}>Coverage Result</div>
                  <div style={{ maxHeight: 320, overflowY: 'auto', border: '1px solid #e5e7eb', borderRadius: 9 }}>
                    <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                      <thead style={{ background: '#f9fafb', position: 'sticky', top: 0 }}>
                        <tr>
                          {['Interval', 'Required', 'Coverage', 'Variance'].map((h, i) => (
                            <th key={h} style={{ padding: '6px 10px', textAlign: i === 0 ? 'left' : 'right', fontWeight: 700, color: '#9ca3af', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {result.coverage.map((c) => {
                          const pill = variancePill(c.variance);
                          return (
                            <tr key={c.time} style={{ borderBottom: '1px solid #f3f4f6' }}>
                              <td style={{ padding: '4px 10px', fontFamily: "'JetBrains Mono',monospace", color: '#374151' }}>{c.time}</td>
                              <td style={{ padding: '4px 10px', textAlign: 'right', fontFamily: "'JetBrains Mono',monospace" }}>{c.required}</td>
                              <td style={{ padding: '4px 10px', textAlign: 'right', fontFamily: "'JetBrains Mono',monospace" }}>{c.coverage}</td>
                              <td style={{ padding: '4px 10px', textAlign: 'right' }}>
                                <span style={{ display: 'inline-block', minWidth: 30, padding: '1px 7px', borderRadius: 5, background: pill.bg, color: pill.fg, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace", fontSize: 10 }}>{pill.label}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
