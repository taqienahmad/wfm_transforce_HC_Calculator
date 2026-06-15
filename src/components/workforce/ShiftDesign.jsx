// @ts-nocheck
import { useState, useMemo } from "react";

// ─────────────────────────────────────────────────────────────
// Ps.77 UU 13/2003: JAM KERJA = 8 jam (tidak termasuk istirahat)
// Ps.79 UU 13/2003: Istirahat min. 30 menit setelah 4 jam kerja
// Praktik: shift duration = 9 jam (8j kerja + 1j istirahat)
// Istirahat TIDAK dibayar & TIDAK dihitung sebagai jam kerja
// ─────────────────────────────────────────────────────────────

const SHIFT_PATTERNS = {
  "5x8": {
    label: "5 Hari × 8 Jam Kerja",
    label_praktik: "Shift 9 jam (8j kerja + 1j istirahat)",
    hari_kerja: 5, libur_mingguan: 2,
    jam_kerja_per_hari: 8, istirahat_per_hari: 1, durasi_shift: 9,
    total_jam_kerja_minggu: 40,
    maks_lembur_hari: 4, maks_lembur_minggu: 18,
    catatan_ps: "Ps.77 UU 13/2003",
    shifts: [
      { id:"pagi",  nama:"Shift Pagi",  masuk:8,  ist_s:12, ist_e:13, pulang:17, jam_kerja:8, durasi_total:9,  color:"#991b1b", light:"rgba(153,27,27,.1)", malam:false },
      { id:"siang", nama:"Shift Siang", masuk:14, ist_s:18, ist_e:19, pulang:23, jam_kerja:8, durasi_total:9,  color:"#b45309", light:"rgba(180,83,9,.1)",   malam:false },
      { id:"malam", nama:"Shift Malam", masuk:22, ist_s:2,  ist_e:3,  pulang:7,  jam_kerja:8, durasi_total:9,  color:"#4c1d1d", light:"rgba(76,29,29,.15)",  malam:true,
        catatan_malam:"Ps.76 – wanita: wajib transport, makan, keamanan" },
    ],
  },
  "6x7": {
    label: "6 Hari × 7 Jam Kerja",
    label_praktik: "Shift 7.5 jam (7j kerja + 30 mnt istirahat)",
    hari_kerja: 6, libur_mingguan: 1,
    jam_kerja_per_hari: 7, istirahat_per_hari: 0.5, durasi_shift: 7.5,
    total_jam_kerja_minggu: 42,
    maks_lembur_hari: 4, maks_lembur_minggu: 18,
    catatan_ps: "Ps.77 UU 13/2003",
    shifts: [
      { id:"pagi",  nama:"Shift Pagi",  masuk:7,  ist_s:11, ist_e:11.5, pulang:14.5, jam_kerja:7, durasi_total:7.5, color:"#991b1b", light:"rgba(153,27,27,.1)", malam:false },
      { id:"siang", nama:"Shift Siang", masuk:13, ist_s:17, ist_e:17.5, pulang:20.5, jam_kerja:7, durasi_total:7.5, color:"#b45309", light:"rgba(180,83,9,.1)",   malam:false },
      { id:"malam", nama:"Shift Malam", masuk:20, ist_s:0,  ist_e:0.5,  pulang:27.5, jam_kerja:7, durasi_total:7.5, color:"#4c1d1d", light:"rgba(76,29,29,.15)",  malam:true,
        catatan_malam:"Ps.76 – wanita: wajib transport, makan, keamanan" },
    ],
  },
  "split": {
    label: "Split Shift",
    label_praktik: "Sesi A (4.5j) + Jeda + Sesi B (4.5j) = 8j kerja",
    hari_kerja: 5, libur_mingguan: 2,
    jam_kerja_per_hari: 8, istirahat_per_hari: 1, durasi_shift: 9,
    total_jam_kerja_minggu: 40,
    maks_lembur_hari: 4, maks_lembur_minggu: 18,
    catatan_ps: "Ps.77 & Ps.79 UU 13/2003",
    shifts: [
      { id:"split_a", nama:"Sesi A", masuk:8,    ist_s:12,  ist_e:12.5, pulang:12.5, jam_kerja:4.5, durasi_total:4.5, color:"#991b1b", light:"rgba(153,27,27,.1)", malam:false },
      { id:"jeda",    nama:"Jeda",   masuk:12.5, ist_s:null, ist_e:null, pulang:15,  jam_kerja:0,   durasi_total:2.5, color:"#9ca3af", light:"rgba(156,163,175,.2)", malam:false, isJeda:true },
      { id:"split_b", nama:"Sesi B", masuk:15,   ist_s:17.5, ist_e:18, pulang:19.5, jam_kerja:4,   durasi_total:4.5, color:"#b45309", light:"rgba(180,83,9,.1)",   malam:false },
    ],
    catatan_split: "Total kerja: 4.5j + 4j = 8.5j aktual, 8j yang dihitung. Jeda min. 1 jam tidak dibayar.",
  },
};

const HARI   = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
const HARI_S = ["Sen","Sel","Rab","Kam","Jum","Sab","Min"];

const AGENTS = [
  { nama:"Andi S.",    role:"Senior Agent", gender:"L", status:"fulltime" },
  { nama:"Bela R.",    role:"Agent",        gender:"P", status:"fulltime" },
  { nama:"Citra M.",   role:"Agent",        gender:"P", status:"fulltime" },
  { nama:"Doni P.",    role:"Part-timer",   gender:"L", status:"part"     },
  { nama:"Eva L.",     role:"Agent",        gender:"P", status:"fulltime" },
  { nama:"Fajar K.",   role:"Part-timer",   gender:"L", status:"part"     },
  { nama:"Gita W.",    role:"Team Lead",    gender:"P", status:"fulltime" },
  { nama:"Hendra B.",  role:"Agent",        gender:"L", status:"fulltime" },
];

const ROSTER = {
  "5x8":  {
    0:["pagi","pagi","siang","siang","malam","OFF","OFF"],
    1:["pagi","pagi","pagi","siang","siang","OFF","OFF"],
    2:["siang","siang","siang","malam","malam","OFF","OFF"],
    3:["pagi","OFF","pagi","pagi","siang","siang","OFF"],
    4:["malam","malam","pagi","pagi","pagi","OFF","OFF"],
    5:["siang","OFF","siang","siang","malam","OFF","OFF"],
    6:["pagi","pagi","pagi","pagi","siang","OFF","OFF"],
    7:["malam","pagi","pagi","siang","siang","OFF","OFF"],
  },
  "6x7":  {
    0:["pagi","pagi","siang","siang","malam","malam","OFF"],
    1:["pagi","pagi","pagi","siang","siang","siang","OFF"],
    2:["siang","siang","malam","malam","pagi","pagi","OFF"],
    3:["pagi","siang","siang","siang","malam","OFF","OFF"],
    4:["malam","malam","pagi","pagi","pagi","siang","OFF"],
    5:["siang","siang","siang","malam","malam","pagi","OFF"],
    6:["pagi","pagi","pagi","pagi","siang","siang","OFF"],
    7:["malam","pagi","siang","siang","siang","malam","OFF"],
  },
  "split": {
    0:["split_a","split_a","split_b","jeda","split_a","OFF","OFF"],
    1:["split_a","split_b","split_a","split_a","split_b","OFF","OFF"],
    2:["split_b","split_a","split_a","split_b","split_a","OFF","OFF"],
    3:["split_a","OFF","split_b","split_a","split_b","OFF","OFF"],
    4:["split_b","split_b","split_a","split_b","split_a","OFF","OFF"],
    5:["split_a","OFF","split_a","split_b","split_b","OFF","OFF"],
    6:["split_a","split_b","split_b","split_a","split_a","OFF","OFF"],
    7:["split_b","split_a","split_b","split_a","split_b","OFF","OFF"],
  },
};

// ── Helpers ───────────────────────────────────────────────────
function fmtH(h) {
  const n = ((h % 24) + 24) % 24;
  return `${String(Math.floor(n)).padStart(2,"0")}:${(h%1)===0.5?"30":"00"}`;
}

// ── CSS ───────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=JetBrains+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&display=swap');
.sd-app *{box-sizing:border-box;margin:0;padding:0}
::-webkit-scrollbar{width:5px;height:5px}
::-webkit-scrollbar-track{background:#f1f1f1}
::-webkit-scrollbar-thumb{background:#d1d5db;border-radius:99px}
::-webkit-scrollbar-thumb:hover{background:#991b1b}
.sd-app{font-family:'Manrope',sans-serif;background:#f4f4f5;min-height:100%;color:#1a1a1a}

/* ── Tabs ── */
.sd-tabbar{display:flex;gap:6px;background:transparent;overflow-x:auto;flex-shrink:0;padding:8px 0}
.sd-tab{padding:8px 14px;border:none;background:transparent;color:#9ca3af;font-family:'Manrope',sans-serif;
  font-size:10px;font-weight:900;cursor:pointer;border-radius:10px;transition:all .2s;white-space:nowrap;letter-spacing:.08em;text-transform:uppercase}
.sd-tab:hover{color:#374151;background:#f3f4f6}
.sd-tab.active{background:#000;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.2)}

/* ── Page layout ── */
.sd-page{max-width:1100px;margin:0 auto;padding:28px 24px 48px}
.sd-title{margin-bottom:22px}
.sd-title h1{font-family:'Syne',sans-serif;font-weight:800;font-size:24px;letter-spacing:-.5px;color:#1a1a1a;margin-bottom:5px}
.sd-title p{color:#6b7280;font-size:13px;line-height:1.7;max-width:640px}
.sd-sec-lbl{font-family:'Manrope',sans-serif;font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#9ca3af;margin-bottom:8px}

/* ── Pattern selector ── */
.sd-pola-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:20px}
.sd-pola-card{border-radius:14px;border:2px solid #e5e7eb;background:#fff;padding:16px;cursor:pointer;
  transition:all .22s cubic-bezier(.34,1.56,.64,1);box-shadow:0 1px 4px rgba(0,0,0,.05)}
.sd-pola-card:hover{transform:translateY(-2px);box-shadow:0 4px 12px rgba(0,0,0,.1);border-color:#d1d5db}
.sd-pola-card.sel{border-color:#991b1b;background:linear-gradient(145deg,#fff7f5,rgba(153,27,27,.03));
  transform:translateY(-3px);box-shadow:0 6px 24px rgba(153,27,27,.14)}
.sd-pola-name{font-family:'Syne',sans-serif;font-weight:700;font-size:14px;color:#1a1a1a;margin-bottom:2px}
.sd-pola-card.sel .sd-pola-name{color:#991b1b}
.sd-pola-sub{font-family:'Manrope',sans-serif;font-size:11px;color:#9ca3af;margin-bottom:10px;font-weight:500}
.sd-pola-card.sel .sd-pola-sub{color:#b45309}

/* ── Cards ── */
.sd-card{background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:20px;margin-bottom:12px;
  box-shadow:0 1px 3px rgba(0,0,0,.04),0 4px 12px rgba(0,0,0,.03)}
.sd-card-red{border-left:4px solid #b91c1c;background:rgba(185,28,28,.02)}
.sd-card-warn{border-left:4px solid #b45309;background:rgba(180,83,9,.02)}
.sd-card-ok{border-left:4px solid #15803d;background:rgba(21,128,61,.02)}
.sd-card-info{border-left:4px solid #991b1b;background:rgba(153,27,27,.02)}

/* ── Timeline ── */
.sd-tl{position:relative;height:96px;background:#f9fafb;border-radius:10px;overflow:hidden;border:1px solid #e5e7eb}
.sd-tl-hr{position:absolute;top:0;bottom:0;border-left:1px solid #f3f4f6}
.sd-tl-lbl{font-family:'JetBrains Mono',monospace;font-size:8px;color:#9ca3af;padding:3px 0 0 3px;position:absolute;top:0;white-space:nowrap}
.sd-tl-blk{position:absolute;border-radius:5px;display:flex;align-items:center;justify-content:center;overflow:hidden}
.sd-tl-blk-lbl{font-family:'Manrope',sans-serif;font-size:10px;font-weight:600;white-space:nowrap;padding:0 5px;text-align:center;line-height:1.3}

/* ── Roster ── */
.sd-roster-wrap{overflow-x:auto;border-radius:12px;border:1px solid #e5e7eb;background:#fff}
.sd-roster-row{display:grid;border-bottom:1px solid #f3f4f6;transition:background .15s}
.sd-roster-row:hover{background:rgba(153,27,27,.01)}
.sd-agent-cell{padding:11px 14px;border-right:2px solid #e5e7eb;background:#f9fafb;display:flex;flex-direction:column;justify-content:center}
.sd-shift-cell{padding:5px 3px;border-right:1px solid #f3f4f6;display:flex;align-items:center;justify-content:center}
.sd-shift-tag{padding:4px 3px;border-radius:7px;width:100%;display:flex;flex-direction:column;align-items:center;gap:2px;cursor:default;transition:opacity .15s}
.sd-shift-tag:hover{opacity:.8}

/* ── Badges ── */
.sd-badge{display:inline-flex;align-items:center;padding:3px 9px;border-radius:99px;font-family:'Manrope',sans-serif;font-size:11px;font-weight:600}
.sd-badge-ok{background:rgba(21,128,61,.1);color:#15803d;border:1px solid rgba(21,128,61,.22)}
.sd-badge-warn{background:rgba(180,83,9,.1);color:#b45309;border:1px solid rgba(180,83,9,.22)}
.sd-badge-red{background:rgba(185,28,28,.1);color:#b91c1c;border:1px solid rgba(185,28,28,.22)}
.sd-badge-m{background:rgba(153,27,27,.1);color:#991b1b;border:1px solid rgba(153,27,27,.2)}
.sd-badge-gray{background:#f3f4f6;color:#6b7280;border:1px solid #e5e7eb}

/* ── Info box ── */
.sd-info-box{padding:12px 16px;border-radius:10px;background:rgba(153,27,27,.05);border:1px solid rgba(153,27,27,.15);
  border-left:3px solid #991b1b;font-size:13px;color:#6b7280;line-height:1.7;font-family:'Manrope',sans-serif}

/* ── Table ── */
.sd-table{width:100%;border-collapse:collapse}
.sd-table th{padding:10px 14px;background:#f9fafb;font-family:'Manrope',sans-serif;font-size:11px;
  font-weight:700;text-transform:uppercase;letter-spacing:.3px;color:#9ca3af;text-align:left;border-bottom:2px solid #e5e7eb}
.sd-table td{padding:11px 14px;font-size:12.5px;border-bottom:1px solid #f3f4f6;color:#374151;vertical-align:top;line-height:1.6}
.sd-table tr:hover td{background:#fafafa}

/* ── Regulasi item ── */
.sd-reg-item{display:flex;gap:12px;padding:14px 16px;border-radius:12px;border:1px solid #e5e7eb;margin-bottom:8px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.03)}
.sd-reg-item.highlight{border-color:rgba(153,27,27,.2);background:rgba(153,27,27,.025)}

/* ── Violation row ── */
.sd-vio-row{display:flex;align-items:flex-start;gap:10px;padding:10px 13px;border-radius:9px;margin-bottom:6px}
.sd-vio-icon{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;flex-shrink:0;margin-top:1px}

@keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
@keyframes pop{0%{transform:scale(.96);opacity:0}100%{transform:scale(1);opacity:1}}
@keyframes blink{0%,100%{opacity:.4}50%{opacity:1}}
`;

// ── Main Component ────────────────────────────────────────────
export default function ShiftDesign({ activeTab: externalTab, onTabChange } = {}) {
  const [internalTab, setInternalTab] = useState("breakdown");
  const tab    = externalTab  ?? internalTab;
  const setTab = onTabChange  ?? setInternalTab;
  const hideNav = !!externalTab;

  const [pola, setPola] = useState("5x8");
  const polaDef = SHIFT_PATTERNS[pola];
  const roster  = ROSTER[pola];

  // ── Agent stats + legal validation ───────────────────────────
  const agentStats = useMemo(() => {
    return AGENTS.map((ag, ai) => {
      const days = roster[ai] || [];
      let totalJamKerja = 0, violations = [], hariKerja = 0;
      days.forEach((sid, di) => {
        if (sid === "OFF") return;
        hariKerja++;
        const sh = polaDef.shifts.find(s => s.id === sid);
        if (!sh || sh.isJeda) return;
        totalJamKerja += sh.jam_kerja;
        if (sh.malam && ag.gender === "P")
          violations.push({ type:"warn", msg:`${HARI[di]}: Shift malam – Ps.76 wajib transport, makan, keamanan` });
      });
      const lembur = Math.max(0, totalJamKerja - polaDef.total_jam_kerja_minggu);
      if (lembur > polaDef.maks_lembur_minggu)
        violations.push({ type:"error", msg:`Lembur ${lembur}j melebihi batas 18j/minggu (PP 35/2021)` });
      else if (lembur > 0)
        violations.push({ type:"info", msg:`Lembur ${lembur}j/minggu – masih dalam batas legal` });
      const liburCnt = days.filter(d => d === "OFF").length;
      if (liburCnt < polaDef.libur_mingguan)
        violations.push({ type:"error", msg:`Hanya ${liburCnt} hari libur, min. ${polaDef.libur_mingguan} hari (Ps.79)` });
      return { ...ag, totalJamKerja, lembur, violations, hariKerja };
    });
  }, [pola, polaDef, roster]);

  // ── ShiftTag component ────────────────────────────────────────
  function ShiftTag({ shiftId }) {
    if (shiftId === "OFF") return (
      <div className="sd-shift-tag" style={{ background: "#f3f4f6", border: "1px solid #e5e7eb" }}>
        <span style={{ fontFamily: "'Manrope',sans-serif", fontSize: 10, fontWeight: 700, color: "#9ca3af" }}>OFF</span>
      </div>
    );
    const sh = polaDef.shifts.find(s => s.id === shiftId);
    if (!sh) return null;
    if (sh.isJeda) return (
      <div className="sd-shift-tag" style={{ background: "rgba(156,163,175,.15)", border: "1px dashed #d1d5db" }}>
        <span style={{ fontFamily: "'Manrope',sans-serif", fontSize: 10, fontWeight: 600, color: "#9ca3af" }}>JEDA</span>
      </div>
    );
    return (
      <div className="sd-shift-tag" style={{ background: sh.light, border: `1px solid ${sh.color}30` }}>
        <span style={{ fontFamily: "'Manrope',sans-serif", fontSize: 10, fontWeight: 700, color: sh.color }}>
          {sh.id === "split_a" ? "SP-A" : sh.id === "split_b" ? "SP-B" : sh.id.substring(0,3).toUpperCase()}
        </span>
        <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 9, color: "#9ca3af" }}>
          {fmtH(sh.masuk)}
        </span>
      </div>
    );
  }

  const TABS = [
    { id:"breakdown", label:"⏱ Breakdown Jam" },
    { id:"roster",    label:"📋 Roster Mingguan" },
    { id:"validasi",  label:"✅ Validasi Legal" },
    { id:"regulasi",  label:"📖 Regulasi" },
  ];

  return (
    <>
      <style>{CSS}</style>
      <div className="sd-app">

        {/* ── Tabs ── */}
        {!hideNav && <div style={{ background: "#fff", borderBottom: "1px solid #f3f4f6", padding: "4px 24px 0", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", padding: "8px 0" }}>
            {TABS.map(t => (
              <button key={t.id} className={`sd-tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 12px", background: "rgba(153,27,27,.06)", border: "1px solid rgba(153,27,27,.2)", borderRadius: 99 }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#991b1b", animation: "blink 2s ease-in-out infinite", boxShadow: "0 0 5px rgba(153,27,27,.5)" }} />
            <span style={{ fontFamily: "'Manrope',sans-serif", fontSize: 11, fontWeight: 700, color: "#991b1b" }}>UU 13/2003 Compliant</span>
          </div>
        </div>}

        <div className="sd-page">

          {/* ── Pattern selector (always visible) ── */}
          <div className="sd-pola-grid">
            {Object.entries(SHIFT_PATTERNS).map(([key, p]) => (
              <div key={key} className={`sd-pola-card ${pola === key ? "sel" : ""}`} onClick={() => setPola(key)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="sd-pola-name">{p.label}</div>
                    <div className="sd-pola-sub">{p.label_praktik}</div>
                  </div>
                  <div style={{ width: 22, height: 22, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: pola === key ? "#991b1b" : "#f3f4f6", border: `1px solid ${pola === key ? "transparent" : "#e5e7eb"}`, color: pola === key ? "#fff" : "#9ca3af", fontSize: 12, flexShrink: 0 }}>
                    {pola === key ? "✓" : "○"}
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                  <span className="sd-badge sd-badge-ok">{p.hari_kerja}h kerja</span>
                  <span className="sd-badge sd-badge-ok">{p.libur_mingguan}h libur</span>
                  <span className="sd-badge sd-badge-m">{p.jam_kerja_per_hari}j + {p.istirahat_per_hari === 0.5 ? "30m" : `${p.istirahat_per_hari}j`} istirahat</span>
                </div>
              </div>
            ))}
          </div>

          {/* ── Info banner ── */}
          <div style={{ display: "flex", gap: 12, padding: "14px 18px", borderRadius: 12, background: "rgba(21,128,61,.05)", border: "1px solid rgba(21,128,61,.2)", borderLeft: "4px solid #15803d", marginBottom: 20 }}>
            <div style={{ width: 24, height: 24, borderRadius: "50%", background: "rgba(21,128,61,.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>✅</div>
            <div>
              <div style={{ fontFamily: "'Manrope',sans-serif", fontWeight: 700, fontSize: 13, color: "#15803d", marginBottom: 4 }}>
                Ps.77 + Ps.79 UU 13/2003 — Koreksi Penting
              </div>
              <div style={{ fontSize: 13, color: "#374151", lineHeight: 1.75 }}>
                <strong>Jam kerja = {polaDef.jam_kerja_per_hari} jam</strong> (yang dihitung regulasi & dibayar)&nbsp;+&nbsp;
                <strong>Istirahat = {polaDef.istirahat_per_hari === 0.5 ? "30 menit" : `${polaDef.istirahat_per_hari} jam`}</strong> (wajib, tidak dibayar)&nbsp;=&nbsp;
                <strong style={{ color: "#991b1b" }}>Durasi shift aktual = {polaDef.durasi_shift} jam di tempat kerja</strong>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════ */}
          {/* TAB: BREAKDOWN JAM                                 */}
          {/* ═══════════════════════════════════════════════════ */}
          {tab === "breakdown" && (
            <div style={{ animation: "fadeUp .35s ease" }}>
              <div className="sd-title">
                <h1>Breakdown Jam Kerja per Shift</h1>
                <p>Rincian lengkap: jam masuk, istirahat, pulang, dan apa yang dibayar vs tidak dibayar.</p>
              </div>

              {polaDef.shifts.filter(sh => !sh.isJeda).map((sh, si) => {
                const totalSpan = 24;
                const toX = h => (((h % 24) + 24) % 24) / totalSpan * 100;
                const blocks = [];
                if (sh.ist_s !== null) {
                  const x1 = toX(sh.masuk), x2 = toX(sh.ist_s);
                  const w = x2 > x1 ? x2 - x1 : (100 - x1) + x2;
                  blocks.push({ x:x1, w, color:sh.color, lbl:"Kerja", isBreak:false });
                  const xb1 = toX(sh.ist_s), xb2 = toX(sh.ist_e);
                  const wb = Math.max(xb2 > xb1 ? xb2 - xb1 : (100-xb1)+xb2, 1.5);
                  blocks.push({ x:xb1, w:wb, color:"#d1d5db", lbl:"Istirahat", isBreak:true });
                  const xw2a = toX(sh.ist_e), xw2b = toX(sh.pulang);
                  const ww2 = xw2b > xw2a ? xw2b - xw2a : (100-xw2a)+xw2b;
                  blocks.push({ x:xw2a, w:ww2, color:sh.color, lbl:"Kerja", isBreak:false });
                } else {
                  const x1=toX(sh.masuk), x2=toX(sh.pulang), w=x2>x1?x2-x1:(100-x1)+x2;
                  blocks.push({ x:x1, w, color:sh.color, lbl:"Kerja", isBreak:false });
                }

                return (
                  <div key={sh.id} className="sd-card" style={{ animationDelay:`${si*.08}s`, animation:"fadeUp .4s ease" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18, flexWrap: "wrap" }}>
                      <div style={{ width: 44, height: 44, borderRadius: 12, background: sh.light, border: `1px solid ${sh.color}35`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, flexShrink: 0 }}>
                        {sh.malam ? "🌙" : "☀️"}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 17, color: "#991b1b", marginBottom: 6 }}>{sh.nama}</div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <span className="sd-badge sd-badge-m">Masuk {fmtH(sh.masuk)}</span>
                          <span className="sd-badge sd-badge-gray">Istirahat {fmtH(sh.ist_s)}–{fmtH(sh.ist_e)}</span>
                          <span className="sd-badge sd-badge-m">Pulang {fmtH(sh.pulang)}{sh.pulang > 24 ? " (+1 hari)" : ""}</span>
                          {sh.malam && <span className="sd-badge sd-badge-warn">🌙 Shift Malam</span>}
                        </div>
                      </div>
                      {/* Summary 3-box */}
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, minWidth: 280 }}>
                        {[
                          { l:"Durasi di Tempat",  v:`${sh.durasi_total} jam`, note:"total hadir",    c:"#1a1a1a" },
                          { l:"Jam Kerja Dibayar", v:`${sh.jam_kerja} jam`,    note:"Ps.77 UU 13",    c:"#15803d" },
                          { l:"Istirahat",          v:polaDef.istirahat_per_hari===0.5?"30 mnt":`${polaDef.istirahat_per_hari} jam`, note:"tidak dibayar", c:"#b45309" },
                        ].map(b => (
                          <div key={b.l} style={{ background: "#f9fafb", borderRadius: 10, padding: "10px 12px", border: "1px solid #e5e7eb", textAlign: "center" }}>
                            <div style={{ fontFamily: "'Manrope',sans-serif", fontSize: 10, fontWeight: 600, color: "#9ca3af", textTransform: "uppercase", letterSpacing: .3, marginBottom: 4 }}>{b.l}</div>
                            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 15, fontWeight: 700, color: b.c, lineHeight: 1 }}>{b.v}</div>
                            <div style={{ fontFamily: "'Manrope',sans-serif", fontSize: 10, color: "#9ca3af", marginTop: 3 }}>{b.note}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Timeline */}
                    <div style={{ marginBottom: sh.malam ? 12 : 0 }}>
                      <div className="sd-sec-lbl">Timeline 24 Jam</div>
                      <div className="sd-tl">
                        {Array.from({ length: 25 }, (_, h) => (
                          <div key={h} className="sd-tl-hr" style={{ left:`${h/24*100}%` }}>
                            {h % 3 === 0 && <span className="sd-tl-lbl">{String(h).padStart(2,"0")}</span>}
                          </div>
                        ))}
                        {/* Night zones */}
                        {[{l:0,r:7/24*100},{l:23/24*100,r:100}].map((z,i) => (
                          <div key={i} style={{ position:"absolute", left:`${z.l}%`, width:`${z.r-z.l}%`, top:0, bottom:0, background:"rgba(76,29,29,.08)" }} />
                        ))}
                        <div style={{ position:"absolute", top:4, left:4, fontFamily:"'Manrope',sans-serif", fontSize:9, color:"rgba(153,27,27,.5)", fontWeight:600 }}>Zona malam (Ps.76)</div>
                        {blocks.map((b, bi) => (
                          <div key={bi} className="sd-tl-blk" style={{
                            left:`${b.x}%`, width:`${b.w}%`, top:34, height:44,
                            background: b.isBreak
                              ? "repeating-linear-gradient(45deg,#d1d5db 0,#d1d5db 3px,#f3f4f6 3px,#f3f4f6 7px)"
                              : b.color,
                            border: b.isBreak ? "1px dashed #d1d5db" : `1px solid ${b.color}`,
                            opacity: .9,
                          }}>
                            <div className="sd-tl-blk-lbl" style={{ color: b.isBreak ? "#6b7280" : "rgba(255,255,255,.95)" }}>
                              {b.lbl}
                              {b.isBreak && <><br/><span style={{ fontSize: 8, fontFamily:"'Manrope',sans-serif" }}>tdk dibayar</span></>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {sh.malam && sh.catatan_malam && (
                      <div className="sd-info-box" style={{ marginTop: 10 }}>
                        <span style={{ color: "#4c1d1d", fontWeight: 700 }}>⚠️ Ps.76 – Shift Malam: </span>{sh.catatan_malam}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Perbandingan tabel */}
              <div className="sd-card sd-card-info">
                <div className="sd-sec-lbl">Perbandingan: Awam vs Hukum</div>
                <table className="sd-table">
                  <thead>
                    <tr>{["Anggapan Umum","Yang Benar (UU 13/2003)","Implikasi Praktis"].map(h=><th key={h}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {[
                      ["Shift 8 jam = masuk jam 8, pulang jam 16","Shift 8j kerja + 1j istirahat = 9 jam di tempat (masuk 08:00, pulang 17:00)","FTE & roster harus dihitung 9 jam hadir, bukan 8 jam"],
                      ["Istirahat bagian dari jam kerja","Istirahat min. 30 mnt TIDAK dihitung jam kerja & TIDAK dibayar (Ps.79)","Agent tidak 'rugi' istirahat – itu haknya, bukan potongan"],
                      ["Lembur dimulai setelah 8 jam di tempat kerja","Lembur dimulai setelah 8 jam KERJA (tidak termasuk istirahat)","Pulang jam 18:00 dari shift 08:00–17:00 = 1 jam lembur"],
                      ["Part-timer 4 jam = masuk dan pulang tepat","Part-timer 4 jam kerja + 30 mnt istirahat = 4.5 jam hadir","Hitung budget jam hadir, bukan jam kerja saja"],
                    ].map((r, i) => (
                      <tr key={i}>
                        <td style={{ color:"#b91c1c" }}>✗ {r[0]}</td>
                        <td style={{ color:"#15803d" }}>✓ {r[1]}</td>
                        <td style={{ color:"#6b7280", fontStyle:"italic", fontSize:12 }}>{r[2]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════ */}
          {/* TAB: ROSTER                                        */}
          {/* ═══════════════════════════════════════════════════ */}
          {tab === "roster" && (
            <div style={{ animation: "fadeUp .35s ease" }}>
              <div className="sd-title">
                <h1>Roster Mingguan</h1>
                <p>Jadwal 1 minggu dengan shift <strong style={{ color:"#991b1b" }}>durasi {polaDef.durasi_shift} jam</strong> (termasuk istirahat {polaDef.istirahat_per_hari === 0.5 ? "30 menit" : `${polaDef.istirahat_per_hari} jam`}).</p>
              </div>

              <div className="sd-card">
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16, flexWrap:"wrap", gap:8 }}>
                  <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:15, color:"#991b1b" }}>
                    {polaDef.label} · Shift {polaDef.durasi_shift} Jam
                  </div>
                  <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                    {polaDef.shifts.filter(s => !s.isJeda).map(sh => (
                      <div key={sh.id} style={{ display:"flex", alignItems:"center", gap:5 }}>
                        <div style={{ width:10, height:10, borderRadius:3, background:sh.color }} />
                        <span style={{ fontSize:11, color:"#6b7280", fontFamily:"'Manrope',sans-serif", fontWeight:500 }}>
                          {sh.nama} {fmtH(sh.masuk)}–{fmtH(sh.pulang)}{sh.pulang>24?" (+1)":""}
                        </span>
                      </div>
                    ))}
                    <div style={{ display:"flex", alignItems:"center", gap:5 }}>
                      <div style={{ width:10, height:10, borderRadius:3, background:"#e5e7eb", border:"1px solid #d1d5db" }} />
                      <span style={{ fontSize:11, color:"#9ca3af", fontFamily:"'Manrope',sans-serif" }}>Libur</span>
                    </div>
                  </div>
                </div>

                <div className="sd-roster-wrap">
                  {/* Header row */}
                  <div className="sd-roster-row" style={{ gridTemplateColumns:"160px repeat(7,1fr)" }}>
                    <div style={{ padding:"10px 14px", background:"#f9fafb", borderRight:"2px solid #e5e7eb", fontFamily:"'Manrope',sans-serif", fontSize:11, fontWeight:700, textTransform:"uppercase", color:"#9ca3af", borderBottom:"2px solid #e5e7eb" }}>Agent</div>
                    {HARI_S.map((h, i) => (
                      <div key={i} style={{ padding:"10px 6px", background:i>=5?"rgba(153,27,27,.04)":"#f9fafb", borderRight:"1px solid #f3f4f6", fontFamily:"'Manrope',sans-serif", fontSize:11, fontWeight:700, color:i>=5?"#991b1b":"#6b7280", textAlign:"center", borderBottom:"2px solid #e5e7eb" }}>
                        <div>{h}</div>
                        {i>=5 && <div style={{ fontSize:9, marginTop:1, opacity:.7 }}>Libur</div>}
                      </div>
                    ))}
                  </div>

                  {AGENTS.map((ag, ai) => (
                    <div key={ai} className="sd-roster-row" style={{ gridTemplateColumns:"160px repeat(7,1fr)" }}>
                      <div className="sd-agent-cell">
                        <div style={{ fontFamily:"'Manrope',sans-serif", fontWeight:700, fontSize:12, color:"#1a1a1a" }}>{ag.nama}</div>
                        <div style={{ fontFamily:"'Manrope',sans-serif", fontSize:11, color:"#9ca3af", marginTop:1 }}>{ag.role}</div>
                        <div style={{ marginTop:4, display:"flex", gap:4 }}>
                          <span className={`sd-badge ${ag.gender==="P"?"sd-badge-warn":"sd-badge-m"}`} style={{ fontSize:10 }}>
                            {ag.gender==="P" ? "Wanita" : "Pria"}
                          </span>
                        </div>
                      </div>
                      {roster[ai]?.map((sid, di) => (
                        <div key={di} className="sd-shift-cell" style={{ background:di>=5?"rgba(153,27,27,.02)":"transparent" }}>
                          <ShiftTag shiftId={sid} />
                        </div>
                      ))}
                    </div>
                  ))}

                  {/* Staff count footer */}
                  <div className="sd-roster-row" style={{ gridTemplateColumns:"160px repeat(7,1fr)", background:"#f9fafb", borderTop:"2px solid #e5e7eb" }}>
                    <div style={{ padding:"9px 14px", fontFamily:"'Manrope',sans-serif", fontSize:11, fontWeight:700, color:"#9ca3af", textTransform:"uppercase", display:"flex", alignItems:"center" }}>Staff/Hari</div>
                    {HARI_S.map((_, di) => {
                      const n = AGENTS.filter((_, ai) => roster[ai]?.[di] !== "OFF").length;
                      return (
                        <div key={di} style={{ padding:"9px 4px", textAlign:"center", borderRight:"1px solid #f3f4f6", background:di>=5?"rgba(153,27,27,.02)":"transparent" }}>
                          <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:14, fontWeight:700, color:n>=5?"#15803d":n>=3?"#b45309":"#b91c1c" }}>{n}</div>
                          <div style={{ fontFamily:"'Manrope',sans-serif", fontSize:10, color:"#9ca3af" }}>agent</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════ */}
          {/* TAB: VALIDASI LEGAL                                */}
          {/* ═══════════════════════════════════════════════════ */}
          {tab === "validasi" && (
            <div style={{ animation: "fadeUp .35s ease" }}>
              <div className="sd-title">
                <h1>Validasi Kepatuhan Legal</h1>
                <p>Pemeriksaan otomatis berdasarkan <strong>jam kerja aktual</strong> (bukan jam hadir) – sesuai UU 13/2003.</p>
              </div>

              {/* Summary KPIs */}
              <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10, marginBottom:20 }}>
                {[
                  { l:"Total Agent",      v:AGENTS.length,                                                                    suf:"orang", c:"#991b1b"  },
                  { l:"Pelanggaran",      v:agentStats.filter(a=>a.violations.some(v=>v.type==="error")).length,              suf:"agent", c:"#b91c1c"  },
                  { l:"Perlu Perhatian",  v:agentStats.filter(a=>a.violations.some(v=>v.type==="warn")).length,               suf:"agent", c:"#b45309"  },
                  { l:"Jam Kerja/Minggu", v:`${polaDef.total_jam_kerja_minggu}j`,                                             suf:"normal", c:"#15803d" },
                ].map(({ l, v, suf, c }) => (
                  <div key={l} style={{ background:"#fff", border:"1px solid #e5e7eb", borderRadius:12, padding:"14px 16px", boxShadow:"0 1px 4px rgba(0,0,0,.04)" }}>
                    <div style={{ fontFamily:"'Manrope',sans-serif", fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:.3, color:"#9ca3af", marginBottom:6 }}>{l}</div>
                    <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:22, fontWeight:700, color:c, lineHeight:1 }}>
                      {v}<span style={{ fontSize:11, color:"#9ca3af", marginLeft:3, fontFamily:"'Manrope',sans-serif" }}>{suf}</span>
                    </div>
                  </div>
                ))}
              </div>

              {agentStats.map((ag, i) => {
                const hasErr = ag.violations.some(v => v.type === "error");
                const hasWrn = ag.violations.some(v => v.type === "warn");
                const cls    = hasErr ? "sd-card-red" : hasWrn ? "sd-card-warn" : "sd-card-ok";
                return (
                  <div key={i} className={`sd-card ${cls}`} style={{ animation:"fadeUp .35s ease", animationDelay:`${i*.04}s` }}>
                    <div style={{ display:"flex", alignItems:"flex-start", gap:14, marginBottom:ag.violations.length?14:0 }}>
                      <div style={{ width:42, height:42, borderRadius:11, background:"#f9fafb", border:"1px solid #e5e7eb", display:"flex", alignItems:"center", justifyContent:"center", fontSize:20, flexShrink:0 }}>
                        {hasErr ? "⚠️" : hasWrn ? "⚡" : ag.gender==="P" ? "👩" : "👨"}
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:5, flexWrap:"wrap" }}>
                          <strong style={{ fontSize:14, color:"#1a1a1a", fontFamily:"'Manrope',sans-serif" }}>{ag.nama}</strong>
                          <span style={{ fontSize:12, color:"#6b7280" }}>{ag.role}</span>
                          <span className={`sd-badge ${ag.gender==="P"?"sd-badge-warn":"sd-badge-m"}`}>{ag.gender==="P"?"Wanita":"Pria"}</span>
                          {!hasErr && !hasWrn && <span className="sd-badge sd-badge-ok">✓ Legal</span>}
                        </div>
                        <div style={{ display:"flex", gap:14, flexWrap:"wrap", fontSize:12.5, color:"#6b7280" }}>
                          <span>Jam kerja/minggu: <strong style={{ color:"#991b1b", fontFamily:"'JetBrains Mono',monospace" }}>{ag.totalJamKerja}j</strong> <span style={{ color:"#9ca3af" }}>({polaDef.total_jam_kerja_minggu}j normal)</span></span>
                          {ag.lembur > 0 && <span>Lembur: <strong style={{ color: ag.lembur>18 ? "#b91c1c" : "#b45309", fontFamily:"'JetBrains Mono',monospace" }}>{ag.lembur}j</strong></span>}
                          <span>Hari kerja: <strong style={{ fontFamily:"'JetBrains Mono',monospace" }}>{ag.hariKerja}h</strong></span>
                        </div>
                      </div>
                      {/* Jam bar */}
                      <div style={{ width:120, flexShrink:0 }}>
                        <div style={{ fontFamily:"'Manrope',sans-serif", fontSize:10, fontWeight:600, color:"#9ca3af", marginBottom:4 }}>JAM KERJA/MINGGU</div>
                        <div style={{ height:7, background:"#f3f4f6", borderRadius:99, overflow:"hidden", marginBottom:3 }}>
                          <div style={{ width:`${Math.min(ag.totalJamKerja/(polaDef.total_jam_kerja_minggu+polaDef.maks_lembur_minggu)*100,100)}%`, height:"100%", borderRadius:99,
                            background: ag.lembur>18 ? "#b91c1c" : ag.lembur>0 ? "linear-gradient(90deg,#b45309,#b91c1c)" : "linear-gradient(90deg,#15803d,#4ade80)",
                            transition:"width .7s ease" }} />
                        </div>
                        <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:10, color:"#9ca3af" }}>{ag.totalJamKerja}j / {polaDef.total_jam_kerja_minggu}j</div>
                      </div>
                    </div>

                    {ag.violations.map((v, vi) => (
                      <div key={vi} className="sd-vio-row" style={{
                        background: v.type==="error"?"rgba(185,28,28,.06)":v.type==="warn"?"rgba(180,83,9,.06)":"rgba(21,128,61,.06)",
                        border:`1px solid ${v.type==="error"?"rgba(185,28,28,.18)":v.type==="warn"?"rgba(180,83,9,.18)":"rgba(21,128,61,.18)"}`,
                      }}>
                        <div className="sd-vio-icon" style={{ background: v.type==="error"?"rgba(185,28,28,.15)":v.type==="warn"?"rgba(180,83,9,.15)":"rgba(21,128,61,.15)" }}>
                          {v.type==="error"?"✗":v.type==="warn"?"⚠":"ℹ"}
                        </div>
                        <div style={{ fontSize:12.5, fontFamily:"'Manrope',sans-serif", color:v.type==="error"?"#b91c1c":v.type==="warn"?"#b45309":"#15803d", lineHeight:1.6, fontWeight:500 }}>{v.msg}</div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* ═══════════════════════════════════════════════════ */}
          {/* TAB: REGULASI                                      */}
          {/* ═══════════════════════════════════════════════════ */}
          {tab === "regulasi" && (
            <div style={{ animation: "fadeUp .35s ease" }}>
              <div className="sd-title">
                <h1>Dasar Regulasi</h1>
                <p>Referensi hukum yang menjadi landasan shift design & workforce planning di Indonesia.</p>
              </div>

              {[
                { kode:"Ps.77", ref:"UU 13/2003", topik:"Jam Kerja Normal",              highlight:true,  aturan:"7 jam/hari untuk 6 hari kerja, atau 8 jam/hari untuk 5 hari kerja. Total 40 jam/minggu. TIDAK termasuk waktu istirahat." },
                { kode:"Ps.79", ref:"UU 13/2003", topik:"Istirahat Wajib",               highlight:true,  aturan:"Min. 30 menit setelah 4 jam kerja berturut-turut. Waktu istirahat TIDAK dihitung sebagai jam kerja dan TIDAK dibayar. Shift 8j kerja = 9j hadir." },
                { kode:"Ps.79", ref:"UU 13/2003", topik:"Istirahat Mingguan",            highlight:false, aturan:"Wajib 1 hari libur untuk 6 hari kerja, atau 2 hari libur untuk 5 hari kerja." },
                { kode:"Ps.78", ref:"PP 35/2021", topik:"Batas Lembur",                  highlight:false, aturan:"Maksimal 4 jam/hari dan 18 jam/minggu. Dihitung dari jam kerja ke-9 dst, BUKAN dari jam hadir ke-9. Wajib persetujuan & perintah tertulis." },
                { kode:"Upah",  ref:"Kepmen 102", topik:"Tarif Lembur",                  highlight:false, aturan:"Jam ke-1: 1.5× upah/jam. Jam ke-2 dst: 2× upah/jam. Hari libur: mulai 2× hingga 4× upah/jam." },
                { kode:"Ps.76", ref:"UU 13/2003", topik:"Shift Malam – Perempuan",       highlight:false, aturan:"Perempuan DILARANG bekerja pukul 23.00–07.00, KECUALI: ada izin, tersedia transport antar-jemput, tersedia makanan/minuman, terjamin keamanannya." },
                { kode:"Ps.85", ref:"UU 13/2003", topik:"Kerja di Hari Libur Nasional",  highlight:false, aturan:"Upah lembur minimal 2× tarif normal. Tidak bisa diganti hari lain tanpa kompensasi tambahan." },
                { kode:"Ps.90", ref:"UU 13/2003", topik:"Upah Minimum",                  highlight:false, aturan:"Tidak boleh membayar di bawah UMR/UMP/UMK wilayah operasional, termasuk part-timer (dihitung proporsional)." },
              ].map((r, i) => (
                <div key={i} className={`sd-reg-item ${r.highlight ? "highlight" : ""}`} style={{ animationDelay:`${i*.04}s`, animation:"fadeUp .4s ease" }}>
                  <div style={{ display:"flex", flexDirection:"column", gap:4, flexShrink:0, width:58 }}>
                    <span className="sd-badge sd-badge-m" style={{ fontSize:11, justifyContent:"center" }}>{r.kode}</span>
                    <span style={{ fontFamily:"'Manrope',sans-serif", fontSize:10, fontWeight:600, color:"#9ca3af", textAlign:"center" }}>{r.ref}</span>
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontFamily:"'Manrope',sans-serif", fontWeight:700, fontSize:13.5, color:r.highlight?"#991b1b":"#1a1a1a", marginBottom:5 }}>
                      {r.topik}
                      {r.highlight && <span style={{ marginLeft:8, fontSize:10, color:"#b91c1c", fontWeight:700 }}>★ Kunci</span>}
                    </div>
                    <div style={{ fontSize:13, color:"#374151", lineHeight:1.75 }}>{r.aturan}</div>
                  </div>
                </div>
              ))}

              <div className="sd-card sd-card-warn" style={{ marginTop:8 }}>
                <div className="sd-sec-lbl">⚠ Catatan Khusus Call Center 24 Jam</div>
                {[
                  "Operasional 24 jam wajib minimal 3 regu shift bergilir – tidak ada individu melebihi batas jam kerja.",
                  "Durasi shift selalu = jam kerja + istirahat. Shift 8j kerja → jadwal 9j. Shift 7j kerja → jadwal 7.5j.",
                  "Pekerja perempuan shift malam (23–07) WAJIB mendapat: transport PP, makan/minuman, jaminan keamanan.",
                  "Perubahan jadwal shift wajib diinformasikan min. 1 hari sebelum berlaku.",
                  "Pekerja PKWT (kontrak) memiliki hak yang sama atas lembur dan batas jam kerja.",
                ].map((t, i) => (
                  <div key={i} style={{ display:"flex", gap:10, padding:"11px 0", borderBottom:i<4?"1px solid #f3f4f6":"none" }}>
                    <div style={{ width:20, height:20, borderRadius:"50%", background:"rgba(153,27,27,.1)", border:"1px solid rgba(153,27,27,.2)", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"'JetBrains Mono',monospace", fontSize:10, fontWeight:700, color:"#991b1b", flexShrink:0, marginTop:2 }}>{i+1}</div>
                    <div style={{ fontSize:13, color:"#374151", lineHeight:1.7, fontFamily:"'Manrope',sans-serif" }}>{t}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>
    </>
  );
}
