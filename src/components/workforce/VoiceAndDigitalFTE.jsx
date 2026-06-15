// @ts-nocheck
import React, { useState, useRef, useCallback, useMemo } from "react";
import { calcStaff } from "../../lib/wfm";
import ShiftOptimizationEngine from "./ShiftOptimizationEngine";
import * as XLSX from "xlsx";

// ── Channel definitions ───────────────────────────────────────
// ── Outbound sub-type benchmarks (industry standard) ─────────
const OUTBOUND_TYPES = {
  collection: {
    label: "Collection",
    icon: "💳",
    desc: "Penagihan piutang / debt collection",
    color: "#b91c1c",
    aht: { value: 4, unit: "menit" },
    shrinkage: 30,
    occupancy: { min: 80, max: 85 },
    metrics: [
      { label: "Contact Rate",      val: "15 – 30%",      note: "% dial yang berhasil terhubung" },
      { label: "RPC Rate",          val: "60 – 80%",      note: "% kontak yang adalah orang yang tepat" },
      { label: "Promise to Pay",    val: "10 – 25%",      note: "% RPC yang berjanji bayar" },
      { label: "Calls/Agent/Jam",   val: "30 – 50",       note: "Dengan predictive dialer" },
    ],
    note: "Gunakan Simple Workload — predictive dialer, bukan inbound queue.",
  },
  survey: {
    label: "Survey",
    icon: "📊",
    desc: "Customer survey / market research",
    color: "#0369a1",
    aht: { value: 12, unit: "menit" },
    shrinkage: 25,
    occupancy: { min: 70, max: 80 },
    metrics: [
      { label: "Contact Rate",      val: "30 – 50%",      note: "% dial yang berhasil terhubung" },
      { label: "Completion Rate",   val: "20 – 35%",      note: "% kontak yang menyelesaikan survey" },
      { label: "Refusal Rate",      val: "65 – 80%",      note: "% kontak yang menolak" },
      { label: "Surveys/Agent/Jam", val: "5 – 8",         note: "Target produktivitas" },
    ],
    note: "AHT tinggi (12 menit) karena durasi survey. Focus: completion rate & data quality.",
  },
  telemarketing: {
    label: "Telemarketing",
    icon: "📈",
    desc: "Sales / product promotion",
    color: "#15803d",
    aht: { value: 6, unit: "menit" },
    shrinkage: 30,
    occupancy: { min: 78, max: 85 },
    metrics: [
      { label: "Contact Rate",      val: "20 – 40%",      note: "% dial yang berhasil terhubung" },
      { label: "Conversion Rate",   val: "5 – 15%",       note: "% kontak yang closing / beli" },
      { label: "Revenue/Call",      val: "KPI utama",     note: "Target ditetapkan per campaign" },
      { label: "Calls/Agent/Jam",   val: "15 – 25",       note: "Tanpa predictive dialer" },
    ],
    note: "KPI utama: conversion rate & revenue per call. AHT mencakup pitch + handling keberatan.",
  },
};

// ── Modern SVG icons per channel ─────────────────────────────
function SvgPhone({ color = "currentColor", size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 3.07 11.5 19.79 19.79 0 0 1 .37 2.82 2 2 0 0 1 2.34 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L6.91 8.91a16 16 0 0 0 6.16 6.16l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
    </svg>
  );
}
function SvgEmail({ color = "currentColor", size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="16" x="2" y="4" rx="2"/>
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
    </svg>
  );
}
function SvgLiveChat({ color = "currentColor", size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      <circle cx="9"  cy="10" r=".8" fill={color} stroke="none"/>
      <circle cx="12" cy="10" r=".8" fill={color} stroke="none"/>
      <circle cx="15" cy="10" r=".8" fill={color} stroke="none"/>
    </svg>
  );
}
function SvgWhatsApp({ color = "currentColor", size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21 4.65 17.2A9 9 0 1 1 8.05 20.1L3 21z"/>
      <path d="M9.5 9.5c.4.8.9 1.6 1.6 2.3.7.7 1.5 1.2 2.3 1.6"/>
      <path d="M8.5 8.5s.5-.5 1.2-.3c.4.1.7.5.9.8l.4.8c.1.3.1.5-.1.7l-.4.4"/>
      <path d="M15.5 15.5s.5.5.3 1.2c-.1.4-.5.7-.8.9l-.8.4c-.3.1-.5.1-.7-.1l-.4-.4"/>
    </svg>
  );
}
function SvgSocMed({ color = "currentColor", size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5"  r="3"/>
      <circle cx="6"  cy="12" r="3"/>
      <circle cx="18" cy="19" r="3"/>
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
      <line x1="15.41" y1="6.51"  x2="8.59"  y2="10.49"/>
    </svg>
  );
}

const ALL_CHANNELS = [
  { id: "phone",    label: "Phone",        Icon: SvgPhone,    emoji: "📞", color: "#b91c1c", type: "realtime" },
  { id: "email",    label: "Email",        Icon: SvgEmail,    emoji: "📧", color: "#d97706", type: "async"    },
  { id: "livechat", label: "Live Chat",    Icon: SvgLiveChat, emoji: "💬", color: "#7c3aed", type: "semi"     },
  { id: "whatsapp", label: "WhatsApp",     Icon: SvgWhatsApp, emoji: "📱", color: "#15803d", type: "semi"     },
  { id: "socmed",   label: "Social Media", Icon: SvgSocMed,   emoji: "🌐", color: "#0369a1", type: "async", sub: "FB, IG, X" },
  // Outbound Call & Telesales dipindah ke halaman Outbound FTE
];

const TYPE_LABEL = { realtime: "Real-time", semi: "Semi real-time", async: "Asynchronous" };

// ── Distribusi Traffic Harian — Benchmark Industri Call Center ─
// Sumber: ICMI (2023), Gartner CX Report, Koole "CC Mathematics" (2013),
//         ContactBabel "The Inner Circle Guide" (2022-2024),
//         Frost & Sullivan APAC Contact Center Study (2023)
// Format: bobot relatif per jam (jam 0–23). Dinormalisasi otomatis ke 100%
// dalam rentang jam operasional yang dikonfigurasi.
// ── Distribusi 24 jam realistis untuk Contact Center ─────────────
// Semua industri memiliki traffic di seluruh 24 jam karena call center
// beroperasi 24/7. Nilai malam lebih rendah tapi TIDAK nol.
// Normalisasi otomatis ke 100% sesuai jam operasional yang dikonfigurasi:
//   - Jika ops 08:00–22:00 → hanya jam 8–21 yang dihitung (dinormalisasi)
//   - Jika ops 24/7 → semua 24 jam dihitung
// Ref: ICMI CC Management on Fast Forward (2012), ContactBabel Inner Circle
//      (2022–2024), Koole "CC Mathematics" (2013), COPC CX Standard (2023),
//      Frost & Sullivan APAC CC Study (2023), data industri CC Indonesia.
const DIST_RAW = {
  // PERBANKAN & KEUANGAN ——————————————————————————————————————
  // Double hump siang (10–12 & 14–16). Malam tetap ada: laporan kartu
  // hilang/dicuri, transfer darurat, balance inquiry via IVR/agen.
  // Contoh: Halo BCA 1500888, Mandiri 14000, BRI 14017 — ketiganya 24/7.
  // jam: 00  01  02  03  04  05  06  07  08  09  10  11  12  13  14  15  16  17  18  19  20  21  22  23
  banking:  [ 2,  1,  1,  1,  1,  2,  4,  6,  9, 11, 15, 13,  8,  8, 14, 13,  9,  6,  5,  4,  3,  3,  3,  2],

  // TELEKOMUNIKASI & ISP ——————————————————————————————————————
  // Puncak sore–malam (17–19) saat pelanggan pulang kerja. Malam signifikan
  // karena gangguan jaringan dilaporkan kapan saja, termasuk dini hari.
  // Contoh: Telkomsel 188, Indosat 185, XL 817 — semua 24/7.
  telco:    [ 4,  3,  2,  2,  2,  3,  5,  7,  8,  9,  9,  9,  8,  8,  9, 10, 12, 14, 12,  8,  6,  5,  4,  4],

  // RETAIL & E-COMMERCE ——————————————————————————————————————
  // Puncak 11–15. Malam aktif: flash sale, midnight shopping, komplain
  // pengiriman. E-commerce Indonesia (Tokopedia, Shopee) CS aktif 24 jam.
  retail:   [ 5,  3,  2,  1,  1,  2,  3,  5,  7,  8, 10, 12, 13, 11, 11, 10,  9,  8,  8,  7,  6,  5,  4,  4],

  // KESEHATAN & KLINIK ————————————————————————————————————————
  // Puncak pagi 08–10 (booking & konsultasi). Malam signifikan: UGD,
  // konsultasi darurat, RS & klinik 24 jam, BPJS hotline.
  // Contoh: BPJS 165, RS Siloam CS, Halodoc — ada layanan 24/7.
  healthcare:[ 5,  4,  4,  3,  3,  4,  6,  8, 18, 17, 13, 10,  7,  6,  9,  9,  7,  5,  4,  4,  4,  3,  3,  4],

  // ASURANSI —————————————————————————————————————————————————
  // Mirip perbankan. Malam ada: klaim kecelakaan darurat, emergency
  // assistance (roadside, medis), pertanyaan polis mendesak.
  // Contoh: Allianz 24/7, AXA Mandiri, Prudential CC Indonesia.
  insurance: [ 2,  1,  1,  1,  1,  2,  3,  5,  8, 13, 14, 12,  7,  7, 14, 12,  9,  6,  4,  3,  3,  2,  2,  2],

  // PEMERINTAH & LAYANAN PUBLIK ———————————————————————————————
  // Dominan jam kerja 08–16. Malam minimal tapi ada: layanan darurat
  // (112), hotline bencana, pengaduan online, on-call petugas.
  government:[ 1,  1,  1,  1,  1,  1,  2,  4, 17, 19, 14, 11,  7,  6, 11, 10,  7,  4,  2,  1,  1,  1,  1,  1],

  // COLLECTION & DEBT RECOVERY ————————————————————————————————
  // Regulasi OJK/AFPI: outbound dilarang hubungi 21:00–08:00 WIB.
  // Traffic efektif 08–21. Malam sangat minimal (inbound dari debitur
  // yang ingin bernegosiasi secara sukarela).
  // Ref: POJK No.22/2023, AFPI Code of Conduct Indonesia.
  collection:[ 1,  0,  0,  0,  0,  1,  1,  2,  4,  7,  9,  9,  8,  9, 12, 14, 13, 10,  8,  5,  3,  2,  1,  1],

  // LOGISTIK & KURIR ——————————————————————————————————————————
  // Operasional gudang & pengiriman 24/7. Malam ada: tracking paket,
  // laporan keterlambatan, driver on-duty report, customs issue.
  // Contoh: J&T CC, SiCepat CS, JNE CS, Anteraja.
  logistics: [ 3,  2,  2,  2,  3,  4,  6,  8, 10, 12, 12, 11,  9,  9, 10, 11,  9,  7,  6,  5,  4,  4,  3,  3],

  // CUSTOM PHILIPS ———————————————————————————————————————————
  // Distribusi historis aktif 06:00–18:00 dengan puncak 09:00–13:00.
  // jam: 00 01 02 03 04 05  06    07    08    09    10    11    12    13   14   15   16   17  18..23
  philips:  [ 0,  0,  0,  0,  0,  0, 7.3,  7.3, 10.2, 12.2, 12.2, 12.2, 12.2, 12.2,  5,   5, 2.1, 2.1,  0,  0,  0,  0,  0,  0],

  // Custom: nilai di-set manual per jam oleh user
  custom:    [ 0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0],
};

const DIST_PRESETS = {
  // peakFactor = rasio volume hari tersibuk vs rata-rata harian
  // Sumber: ICMI "CC Management on Fast Forward" Ch.4, Koole (2013) WFM Mathematics,
  //         ContactBabel "The Inner Circle Guide" (2022-2024)
  // weeklyDowFactors: [Sen, Sel, Rab, Kam, Jum, Sab, Min]
  // Faktor relatif terhadap rata-rata harian (1.0 = rata-rata)
  // Max value = Peak Day Factor yang konsisten dengan peakFactor
  // Ref: ICMI CC Benchmarks, ContactBabel Inner Circle 2022-2024
  banking:    {
    label: 'Perbankan & Keuangan', icon: '🏦',
    desc:  'Puncak ganda: 10–12 & 14–16. Dip makan siang jam 12–13.',
    peak:  '10–12 & 14–16', color: '#0369a1',
    ref:   'ICMI Banking CC Benchmark 2023 · ContactBabel Inner Circle 2022',
    chars: 'Tipikal untuk bank, multifinance, fintech, sekuritas.',
    peakFactor: 1.30, peakDay: 'Senin',
    peakFactorNote: 'Senin biasanya 25–35% di atas rata-rata (backlog akhir pekan + awal bulan)',
    weeklyDowFactors: [1.30, 1.02, 0.97, 0.97, 1.05, 0.82, 0.42], // Sen>Jum>Sel>Rab=Kam>Sab>Min
  },
  telco:      {
    label: 'Telekomunikasi & ISP', icon: '📡',
    desc:  'Merata siang, puncak sore–malam 16–18 saat pelanggan pulang kerja.',
    peak:  '16–18', color: '#7c3aed',
    ref:   'Gartner Telco CX Benchmark 2023 · APJII CC Study',
    chars: 'Tipikal untuk operator selular, ISP, kabel TV, OTT.',
    peakFactor: 1.20, peakDay: 'Senin',
    peakFactorNote: 'Senin 15–25% di atas rata-rata. Lonjakan juga terjadi saat ada gangguan jaringan.',
    weeklyDowFactors: [1.20, 1.00, 0.97, 0.97, 1.00, 0.95, 0.77], // relatif merata, Senin sedikit tinggi
  },
  retail:     {
    label: 'Retail & E-commerce',  icon: '🛍️',
    desc:  'Puncak tengah hari 11–15, aktif hingga malam. Rendah pagi hari.',
    peak:  '11–15', color: '#15803d',
    ref:   'ContactBabel Retail CC Guide 2023 · Forrester APAC Retail CX',
    chars: 'Tipikal untuk e-commerce, ritel fashion, FMCG, marketplace.',
    peakFactor: 1.45, peakDay: 'Sabtu/Minggu',
    peakFactorNote: 'Weekend 35–55% di atas weekday. Payday (tgl 25–5) juga mendorong lonjakan.',
    weeklyDowFactors: [0.92, 0.82, 0.80, 0.83, 0.98, 1.45, 1.42], // weekend dominan
  },
  healthcare: {
    label: 'Kesehatan & Klinik',   icon: '🏥',
    desc:  'Puncak pagi 08–10 sangat tajam (booking & konsultasi). Turun drastis sore.',
    peak:  '08–10', color: '#dc2626',
    ref:   'KPMG Healthcare CX 2023 · Frost & Sullivan Healthcare APAC',
    chars: 'Tipikal untuk RS, klinik, laboratorium, asuransi kesehatan.',
    peakFactor: 1.40, peakDay: 'Senin',
    peakFactorNote: 'Senin 35–45% di atas rata-rata ("Monday Effect" — pasien yang sakit akhir pekan menghubungi Senin pagi).',
    weeklyDowFactors: [1.40, 1.05, 0.97, 0.95, 1.00, 0.87, 0.57], // Monday effect kuat
  },
  insurance:  {
    label: 'Asuransi',             icon: '🛡️',
    desc:  'Mirip perbankan dengan sore lebih panjang. Klaim & renewal mendorong traffic 14–17.',
    peak:  '10–12 & 14–17', color: '#d97706',
    ref:   'LIMRA Insurance CC Benchmark 2022 · ICMI Insurance Vertical',
    chars: 'Tipikal untuk asuransi jiwa, umum, BPJS, broker asuransi.',
    peakFactor: 1.25, peakDay: 'Senin',
    peakFactorNote: 'Senin 20–30% di atas rata-rata. Lonjakan juga saat jatuh tempo premi.',
    weeklyDowFactors: [1.25, 1.02, 0.97, 0.97, 1.08, 0.90, 0.50], // mirip banking
  },
  government: {
    label: 'Pemerintah & Publik',  icon: '🏛️',
    desc:  'Puncak pagi sangat tajam 08–10, turun drastis setelah jam 15.',
    peak:  '08–10', color: '#374151',
    ref:   'COPC Government CX Study · Kemenpan Studi Layanan Publik 2022',
    chars: 'Tipikal untuk call center pemerintah, BUMN, layanan publik.',
    peakFactor: 1.50, peakDay: 'Senin',
    peakFactorNote: 'Senin 40–60% di atas rata-rata. Backlog dari tidak beroperasinya layanan di akhir pekan.',
    weeklyDowFactors: [1.50, 1.05, 0.95, 0.95, 1.10, 0.80, 0.25], // sangat Monday-heavy
  },
  collection: {
    label: 'Collection & Debt',    icon: '💳',
    desc:  'Traffic meningkat dari siang ke sore–malam saat debitur lebih mudah dihubungi.',
    peak:  '14–17', color: '#b91c1c',
    ref:   'ACA International Debt CC Study 2023 · AFPI Indonesia 2023',
    chars: 'Tipikal untuk debt collector, multifinance, leasing, kartu kredit.',
    peakFactor: 1.15, peakDay: 'Senin/Kamis',
    peakFactorNote: 'Relatif merata. Sedikit puncak Senin & Kamis (menjelang akhir pekan). Faktor hari gajian juga berpengaruh.',
    weeklyDowFactors: [1.15, 1.00, 0.97, 1.10, 1.05, 0.90, 0.55], // Senin & Kamis sedikit tinggi
  },
  logistics:  {
    label: 'Logistik & Kurir',     icon: '📦',
    desc:  'Distribusi relatif merata dengan puncak 10–16. Aktif jam ops penuh.',
    peak:  '10–15', color: '#0891b2',
    ref:   'Supply Chain Institute APAC · J&T/SiCepat Benchmark Internal 2023',
    chars: 'Tipikal untuk ekspedisi, kurir, 3PL, freight forwarding.',
    peakFactor: 1.25, peakDay: 'Senin/Jumat',
    peakFactorNote: 'Senin (pengiriman setelah order weekend) & Jumat (deadline pengiriman) 20–30% lebih tinggi.',
    weeklyDowFactors: [1.25, 1.00, 0.95, 1.00, 1.20, 0.90, 0.50], // Senin & Jumat tinggi
  },
  philips:    {
    label: 'Custom Philips',       icon: '📋',
    desc:  'Distribusi historis 06:00–18:00, puncak 09:00–13:00 (12,2% per jam).',
    peak:  '09–13', color: '#0d9488',
    ref:   'Data historis internal · benchmark Peak Day Factor: Kesehatan & Klinik (KPMG Healthcare CX 2023)',
    chars: 'Distribusi traffic harian berdasarkan data historis Philips.',
    peakFactor: 1.40, peakDay: 'Senin',
    peakFactorNote: 'Senin 35–45% di atas rata-rata ("Monday Effect" — pasien yang sakit akhir pekan menghubungi Senin pagi).',
    weeklyDowFactors: [1.40, 1.05, 0.97, 0.95, 1.00, 0.87, 0.57], // Monday effect kuat, sama dengan Kesehatan & Klinik
  },
  custom:     {
    label: 'Custom',               icon: '✎',
    desc:  'Input manual % per jam berdasarkan data historis call center Anda sendiri.',
    peak:  '—', color: '#6b7280',
    ref:   '—',
    chars: 'Gunakan data WFM historis atau laporan ACD Anda.',
    peakFactor: 1.0, peakDay: '—',
    peakFactorNote: 'Set manual sesuai data historis Anda.',
    weeklyDowFactors: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0], // default merata
  },
};

// Hari puncak per preset (0=Min,1=Sen,2=Sel,3=Rab,4=Kam,5=Jum,6=Sab)
const PEAK_DOW_MAP = {
  banking:    [1],       // Senin
  telco:      [1],       // Senin
  retail:     [0, 6],   // Sabtu & Minggu
  healthcare: [1],       // Senin
  insurance:  [1],       // Senin
  government: [1],       // Senin
  collection: [1, 4],   // Senin & Kamis
  logistics:  [1, 5],   // Senin & Jumat
  philips:    [1],      // Senin
  custom:     [],
};

// ── Tanggal Kembar Campaign helpers ──────────────────────────
// Tanggal kembar = hari campaign marketplace Indonesia: 1/1, 2/2, 3/3, ..., 12/12
// Setiap bulan tanggalnya = nomor bulan itu sendiri
function getTglKembarDay(month) { return month; } // 1=1, 2=2, ..., 12=12
function getTglKembarLabel(month) {
  const d = getTglKembarDay(month);
  return `${d}/${d < 10 ? '0' + d : d}` ;  // "1/01", "11/11", "12/12"
}
// Apakah bulan ini ada tanggal kembar? (semua bulan ada — bulan 1-12)
// multiplier benchmark berdasarkan data industri marketplace Indonesia
const TGL_KEMBAR_BENCHMARK = {
  1:  { mult: 2.0, note: '1.1 — campaign awal tahun, traffic moderat' },
  2:  { mult: 2.2, note: '2.2 — valentine campaign, fashion & gift spike' },
  3:  { mult: 2.5, note: '3.3 — spring sale, e-commerce regional' },
  4:  { mult: 2.5, note: '4.4 — fashion day, mid-year warm-up' },
  5:  { mult: 3.0, note: '5.5 — midyear sale, volume naik signifikan' },
  6:  { mult: 3.5, note: '6.6 — mid-year mega sale, salah satu terbesar' },
  7:  { mult: 2.8, note: '7.7 — summer sale, fashion & electronics' },
  8:  { mult: 3.0, note: '8.8 — merdeka sale / anniversary campaign' },
  9:  { mult: 3.2, note: '9.9 — super shopping day, pra-Q4 warm-up' },
  10: { mult: 4.0, note: '10.10 — harbolnas warm-up, volume sangat tinggi' },
  11: { mult: 5.0, note: '11.11 — harbolnas terbesar, peak tertinggi setahun' },
  12: { mult: 4.5, note: '12.12 — year-end sale, volume mendekati 11.11' },
};

// ── Ops hours helpers — synchronized dengan konfigurasi opsHours ─
const DOW_KEYS_ARR = ['sun','mon','tue','wed','thu','fri','sat'];

// Ambil ops hours untuk satu hari-dalam-minggu spesifik
function getOpsHoursForDow(opsHours, dow) {
  const key = DOW_KEYS_ARR[dow];
  if (!opsHours || !('mon' in opsHours)) {
    // Format lama atau tidak ada config → pakai weekday default
    return { enabled: [1,2,3,4,5].includes(dow), startH: 8, endH: 22 };
  }
  const cfg = opsHours[key];
  if (!cfg?.enabled) return { enabled: false, startH: 0, endH: 0 };
  if (cfg.is24h)     return { enabled: true,  startH: 0, endH: 24 };
  const startH = parseInt((cfg.start ?? '08:00').split(':')[0]);
  const rawEnd = parseInt((cfg.end   ?? '22:00').split(':')[0]);
  const endH   = rawEnd === 0 ? 24 : rawEnd; // '00:00' = tengah malam = 24
  return { enabled: true, startH, endH };
}

// Ambil jam ops "standar" (weekday pertama yang aktif) — untuk normalisasi distribusi
function getStdOpsHours(opsHours) {
  for (const dow of [1, 2, 3, 4, 5, 6, 0]) {
    const h = getOpsHoursForDow(opsHours, dow);
    if (h.enabled) return h;
  }
  return { startH: 8, endH: 22 };
}

// Nomor minggu ISO 8601 (week dimulai Senin; W1 = minggu yang memuat
// Kamis pertama tahun tsb). Dipakai sebagai pengelompokan "W#" pada heatmap
// distribusi volume & HC per interval, sehingga batas minggu selalu jatuh
// di pergantian Minggu→Senin (bukan mengikuti tanggal 1 jatuh di hari apa,
// yang bisa membuat "minggu" tampak mulai dari hari acak seperti Jumat).
function getISOWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = (d.getUTCDay() + 6) % 7; // Senin=0 ... Minggu=6
  d.setUTCDate(d.getUTCDate() - dayNum + 3); // geser ke Kamis minggu ybs
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  return 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
}

// Normalisasi bobot menjadi % dalam batas jam ops aktif
function normalizeDist(raw, opsStartH = 0, opsEndH = 24) {
  const trimmed = raw.map((v, h) => (h >= opsStartH && h < opsEndH ? v : 0));
  const total   = trimmed.reduce((s, v) => s + v, 0);
  if (total === 0) {
    // fallback: merata dalam ops hours
    const activeHours = opsEndH - opsStartH;
    return trimmed.map((v, h) => (h >= opsStartH && h < opsEndH ? +(100 / activeHours).toFixed(2) : 0));
  }
  return trimmed.map(v => +(v / total * 100).toFixed(2));
}

// Jam aktif "line" channel (mis. nomor WA, alamat email, akun socmed) — BISA
// berbeda dari jam operasional agent. Line bisa menangkap volume 24 jam
// non-stop walau agent hanya bertugas pada jam shift tertentu; volume yang
// masuk di luar jam shift menumpuk sebagai backlog (lihat simulateBacklogCarryover).
//   mode 'sameAsOps' → ikut Jam Operasional (perilaku lama / default)
//   mode '24h'       → line aktif 24 jam penuh
//   mode 'custom'    → rentang jam custom (start–end)
function getLineHoursRange(lineHours, opsStartH, opsEndH) {
  const lh = lineHours;
  if (!lh || lh.mode === 'sameAsOps') return { startH: opsStartH, endH: opsEndH };
  if (lh.mode === '24h') return { startH: 0, endH: 24 };
  if (lh.mode === 'custom') {
    const startH = parseInt((lh.start ?? '00:00').split(':')[0]);
    const rawEnd = parseInt((lh.end ?? '24:00').split(':')[0]);
    const endH   = rawEnd === 0 ? 24 : rawEnd;
    return { startH, endH };
  }
  return { startH: opsStartH, endH: opsEndH };
}

// Bangun distribusi 24 jam dari preset + rentang jam ops
function buildDistHourly(preset, customHourly, opsStartH, opsEndH) {
  if (preset === 'custom') {
    const src = customHourly?.length === 24 ? customHourly : Array(24).fill(0).map((_,h) => h >= opsStartH && h < opsEndH ? 1 : 0);
    return normalizeDist(src, opsStartH, opsEndH);
  }
  const raw = DIST_RAW[preset] ?? DIST_RAW.banking;
  return normalizeDist(raw, opsStartH, opsEndH);
}
const TYPE_BG    = { realtime: "#fef2f2", semi: "#f0fdf4", async: "#fffbeb" };
const TYPE_COLOR = { realtime: "#b91c1c", semi: "#15803d", async: "#b45309" };

// ── Parameter rows (structured) ───────────────────────────────
const PARAM_ROWS = [
  {
    id: "outboundType", label: "Outbound Type",
    desc: "Jenis layanan outbound — menentukan benchmark KPI yang sesuai industri",
    type: "outbound_type",
    onlyFor: ["outbound"],   // hanya tampil di kolom outbound
  },
  {
    id: "opsHours",    label: "Operational Hours",
    desc: "Jam layanan operasional per hari (kapan service tersedia untuk pelanggan)",
    type: "ops_hours",
  },
  {
    id: "workPattern", label: "Work Pattern (Pola Kerja)",
    desc: "Pola kerja agent sesuai regulasi ketenagakerjaan Indonesia (UU No. 13/2003)",
    type: "work_pattern",
  },
  {
    id: "sla",        label: "Target SLA / FRT",
    desc: "Persentase interaksi dijawab dalam waktu target",
    type: "sla",
  },
  {
    id: "aht",        label: "Target AHT",
    desc: "Average Handle Time per interaksi",
    type: "aht",
  },
  {
    id: "concurrent", label: "Concurrent",
    desc: "Interaksi ditangani agent secara bersamaan (khusus chat/WA/socmed)",
    type: "concurrent",
  },
  {
    id: "shrinkage",  label: "Target Shrinkage",
    desc: "% waktu agent tidak produktif (cuti, izin, training, sakit)",
    type: "percent", min: 0, max: 60,
  },
  {
    id: "occupancy",  label: "Target Occupancy",
    desc: "% utilisasi waktu kerja agent (ideal 75–85%)",
    type: "percent_range",
  },
  {
    id: "attrition",  label: "Target Attrition",
    desc: "% turnover agent dalam periode tertentu",
    type: "percent", min: 0, max: 100,
  },
  {
    id: "existingHC", label: "Total HC Existing",
    desc: "Jumlah agent yang saat ini tersedia",
    type: "integer", unit: "orang",
  },
  {
    id: "volume",     label: "Total Volume",
    desc: "Volume historis / forecast interaksi (klik untuk input atau upload)",
    type: "volume",
  },
  {
    id: "distribution", label: "Distribusi Traffic Harian",
    desc: "Profil % contact per jam — meningkatkan akurasi Erlang C saat menggunakan data volume bulanan",
    type: "distribution",
    // Tampil di semua channel; StructuredCell menampilkan "N/A" untuk async
  },
  {
    id: "tglKembar", label: "Campaign Tanggal Kembar",
    desc: "Spike volume pada tanggal kembar marketplace (1/1, 2/2, ..., 12/12) — untuk perencanaan staffing kampanye",
    type: "tgl_kembar",
    // Tampil di semua channel; StructuredCell menampilkan "N/A" untuk async
  },
];

// ── Default param values ──────────────────────────────────────
function defaultParams(chType) {
  const isChat = chType === "semi";
  const isAsync = chType === "async";
  return {
    opsHours:    defaultOpsHours(),
    workPattern: defaultWorkPattern("5x2"),
    sla:        isAsync
      ? { pct: 80, value: 24, unit: "jam (TAT)" }
      : isChat
        ? { pct: 80, value: 60, unit: "detik (FRT)" }
        : { pct: 80, value: 20, unit: "detik" },
    aht:        { value: isAsync ? 10 : isChat ? 15 : 5, unit: "menit" },
    concurrent: isChat ? 3 : isAsync ? 5 : 1,
    shrinkage:  25,
    occupancy:  { min: 75, max: 85 },
    attrition:  10,
    existingHC: 0,
    volume:     null,
    distribution: null,  // null = tidak aktif (gunakan average)
    tglKembar:    null,  // { active, multiplier, customDay } — campaign tanggal kembar
  };
}

const DEFAULT_ACTIVE = { phone: false, email: false, livechat: false, whatsapp: false, socmed: false };

const HOURS = [];
for (let h = 0; h < 24; h++) {
  HOURS.push(`${String(h).padStart(2,"0")}:00`);
  HOURS.push(`${String(h).padStart(2,"0")}:30`);
}

// ── Per-day config ────────────────────────────────────────────
const DAYS_CFG = [
  { id:"mon", label:"Sen", full:"Senin"  },
  { id:"tue", label:"Sel", full:"Selasa" },
  { id:"wed", label:"Rab", full:"Rabu"   },
  { id:"thu", label:"Kam", full:"Kamis"  },
  { id:"fri", label:"Jum", full:"Jumat"  },
  { id:"sat", label:"Sab", full:"Sabtu"  },
  { id:"sun", label:"Min", full:"Minggu" },
];

function defaultOpsHours() {
  const d = {};
  DAYS_CFG.forEach(({ id }) => {
    d[id] = { enabled: id !== "sat" && id !== "sun", is24h: false, start: "08:00", end: "22:00" };
  });
  return d;
}

// ── Ops hours helpers ─────────────────────────────────────────
function dayHours(cfg) {
  if (!cfg || !cfg.enabled) return 0;
  if (cfg.is24h) return 24;
  const [sh, sm] = (cfg.start || "08:00").split(":").map(Number);
  const [eh, em] = (cfg.end   || "22:00").split(":").map(Number);
  return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
}
function weeklyOpsHours(ops) {
  if (!ops) return 24 * 7;
  if (ops.mon !== undefined) {
    return DAYS_CFG.reduce((s, { id }) => s + dayHours(ops[id]), 0);
  }
  // legacy flat format
  const p = ops.pattern || "5+2";
  const wd = p === "7+0" ? 7 : p === "6+1" ? 6 : 5;
  return wd * dayHours(ops.weekday) + (7 - wd) * dayHours(ops.weekend);
}
// DEPRECATED (÷7 salah untuk non-7-day ops) — dipertahankan untuk referensi
function avgDailyOpsHours(ops) { return opsHoursPerDay(ops); }

// BENAR: jam ops per HARI AKTIF (bukan rata-rata 7 hari seminggu)
// Contoh: Normal Sen-Jum 08:00-17:00 → 45j ÷ 5 hari = 9 jam/hari (bukan 45÷7=6.4)
function opsHoursPerDay(ops) {
  if (!ops) return 24;
  if (ops.mon !== undefined) {
    const activeDays = DAYS_CFG.filter(({ id }) => ops[id]?.enabled);
    if (!activeDays.length) return 24;
    const totalH = activeDays.reduce((s, { id }) => s + dayHours(ops[id]), 0);
    return totalH / activeDays.length;
  }
  // legacy flat format
  const p  = ops.pattern || "5+2";
  const wd = p === "7+0" ? 7 : p === "6+1" ? 6 : 5;
  const wdH  = dayHours(ops.weekday ?? { start: '08:00', end: '22:00' });
  const weH  = dayHours(ops.weekend ?? { start: '08:00', end: '22:00' });
  const totalH = wd * wdH + (7 - wd) * weH;
  const totalD = wd + (weH > 0 ? 7 - wd : 0);
  return totalD > 0 ? totalH / totalD : wdH;
}

// Quick preset helpers
function applyPreset(preset, current) {
  const d = {};
  DAYS_CFG.forEach(({ id }) => {
    const isWD = id !== "sat" && id !== "sun";
    const isSat = id === "sat";
    const enabled = preset === "7+0" ? true : preset === "6+1" ? (isWD || isSat) : isWD;
    d[id] = { ...(current?.[id] ?? { is24h: false, start: "08:00", end: "22:00" }), enabled };
  });
  return d;
}

// Apply same hours to all enabled days
function syncAllDays(ops, fromDay) {
  const ref = ops[fromDay];
  const d = { ...ops };
  DAYS_CFG.forEach(({ id }) => {
    if (d[id]?.enabled) d[id] = { ...ref, enabled: true };
  });
  return d;
}
// ── Work Pattern — synced with ShiftDesign.jsx ───────────────
//
// PENTING (Ps.77 + Ps.79 UU 13/2003):
//   Jam Kerja  = jam KERJA yang dibayar (8j atau 7j)
//   Istirahat  = wajib, TIDAK dibayar, TIDAK dihitung jam kerja
//   Durasi Shift = Jam Kerja + Istirahat (waktu aktual di tempat kerja)
//
//   5×2: 8j kerja + 1j istirahat  = 9j durasi shift
//   6×1: 7j kerja + 30m istirahat = 7.5j durasi shift
//
//   Untuk perhitungan HC: gunakan JamKerja (bukan DurasiShift)
//   Extensible: tambah pattern baru → Working Hours per Day = 40 ÷ WorkDays
//
const WEEKLY_WORK_HOURS = 40; // Ps.77 UU 13/2003 — max jam kerja/minggu

const WORK_PATTERNS = {
  "5x2": {
    label: "5×2",
    desc: "5 Hari × 8 Jam Kerja",
    praktik: "Shift 9 jam (8j kerja + 1j istirahat)",
    workDays: 5, offDays: 2,
    jamKerja: 8,          // jam kerja harian (dibayar, dihitung regulasi)
    istirahat: 1,         // istirahat (tidak dibayar, tidak dihitung)
    durasiShift: 9,       // waktu aktual di tempat kerja
    totalJamKerjaMinggu: 40,
    catatan: "Ps.77 UU 13/2003",
  },
  "6x1": {
    label: "6×1",
    desc: "6 Hari × 7 Jam Kerja",
    praktik: "Shift 7.5 jam (7j kerja + 30m istirahat)",
    workDays: 6, offDays: 1,
    jamKerja: 7,
    istirahat: 0.5,
    durasiShift: 7.5,
    totalJamKerjaMinggu: 40,  // 40h max — 40÷6 ≈ 6j40m/hari sebagai acuan
    catatan: "Ps.77 UU 13/2003",
  },
  // Future extensible patterns:
  // "4x3": { ..., workDays:4, jamKerja:10, istirahat:1, durasiShift:11, totalJamKerjaMinggu:40 },
  // "7x0": { ..., workDays:7, jamKerja: WEEKLY_WORK_HOURS/7, istirahat:1, ... },
  "custom": {
    label: "Custom",
    desc: "Pola Kerja Kustom",
    praktik: "Tentukan jumlah hari kerja, sistem hitung otomatis",
    workDays: null, offDays: null,
    jamKerja: null, istirahat: 1, durasiShift: null,
    totalJamKerjaMinggu: 40,
    catatan: "Ps.77 UU 13/2003",
  },
};

function fmtHours(h) {
  if (!h && h !== 0) return "—";
  const hInt = Math.floor(h);
  const mins = Math.round((h - hInt) * 60);
  return mins > 0 ? `${hInt}j ${mins}m` : `${hInt} jam`;
}

function defaultWorkPattern(type = "5x2") {
  return { type, customWorkDays: 5 };
}

function getWorkDays(wp) {
  if (!wp) return 5;
  if (wp.type === "custom") return Math.min(7, Math.max(1, wp.customWorkDays || 5));
  return WORK_PATTERNS[wp.type]?.workDays ?? 5;
}

function getJamKerja(wp) {
  if (!wp) return 8;
  if (wp.type === "custom") return WEEKLY_WORK_HOURS / Math.max(1, getWorkDays(wp));
  return WORK_PATTERNS[wp.type]?.jamKerja ?? (WEEKLY_WORK_HOURS / getWorkDays(wp));
}

function getIstirahat(wp) {
  if (!wp) return 1;
  return WORK_PATTERNS[wp.type]?.istirahat ?? 1;
}

function validateWorkPattern(wp) {
  if (!wp) return null;
  const pat      = WORK_PATTERNS[wp.type];
  const workDays = getWorkDays(wp);
  const offDays  = 7 - workDays;
  const jamKerja = getJamKerja(wp);
  const istirahat = getIstirahat(wp);
  const durasiShift = jamKerja + istirahat;
  const totalJamKerja = jamKerja * workDays;
  const warnings = [];
  if (workDays > 7)  warnings.push({ msg: "Hari kerja tidak boleh melebihi 7 hari/minggu" });
  if (workDays < 1)  warnings.push({ msg: "Minimal 1 hari kerja per minggu" });
  if (totalJamKerja > WEEKLY_WORK_HOURS)
    warnings.push({ msg: `Total jam kerja ${fmtHours(totalJamKerja)}/minggu melebihi batas ${WEEKLY_WORK_HOURS}j (Ps.77)` });
  return {
    workDays, offDays, jamKerja, istirahat, durasiShift, totalJamKerja,
    isValid: warnings.length === 0 && totalJamKerja <= WEEKLY_WORK_HOURS,
    warnings,
    catatan: pat?.catatan ?? "Ps.77 UU 13/2003",
  };
}

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];

function ymLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}
function addMonths(ym, n) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// ── Volume Modal ──────────────────────────────────────────────
// ── Template CSV generators for Volume Modal ─────────────────
function genTemplatePivot(intervalMin = 60) {
  const sph = 60 / intervalMin;
  const today = new Date();
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today); d.setDate(today.getDate() - 6 + i);
    return d;
  });
  const fmt = d => `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()}`;
  const DAY = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const lines = [
    "Dates;" + dates.map(fmt).join(";"),
    "Days;"  + dates.map(d => DAY[d.getDay()]).join(";"),
    "Total Volume;" + dates.map(() => 0).join(";"),
  ];
  for (let h = 0; h < 24; h++) {
    for (let s = 0; s < sph; s++) {
      const sm = s * intervalMin;
      const eh = sm + intervalMin >= 60 ? h + 1 : h;
      const em = (sm + intervalMin) % 60;
      const lbl = `${String(h).padStart(2,"0")}:${String(sm).padStart(2,"0")} - ${eh}:${String(em).padStart(2,"0")}`;
      lines.push(lbl + ";" + dates.map(() => 0).join(";"));
    }
  }
  return lines.join("\n");
}

function genTemplateLong() {
  const today = new Date();
  const lines = ["Date;Time;Volume"];
  for (let d = 0; d < 3; d++) {
    const dt = new Date(today); dt.setDate(today.getDate() - 2 + d);
    const ds = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,"0")}-${String(dt.getDate()).padStart(2,"0")}`;
    for (let h = 0; h < 24; h++) {
      lines.push(`${ds};${String(h).padStart(2,"0")}:00;0`);
    }
  }
  return lines.join("\n");
}

// ── CSV helpers ───────────────────────────────────────────────
// Gunakan ; sebagai delimiter (standar Indonesia/European locale Excel)
// + BOM UTF-8 agar karakter Indonesia terbaca benar di Excel
const CSV_SEP = ';';
const CSV_BOM = '﻿';

function rowToCSV(row) {
  return row.map(v => {
    const s = String(v ?? '');
    // Wrap dengan tanda kutip jika ada separator, newline, atau tanda kutip
    return s.includes(CSV_SEP) || s.includes('\n') || s.includes('"')
      ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(CSV_SEP);
}

function makeCSV(rows) {
  return CSV_BOM + rows.map(rowToCSV).join('\n');
}

function dlCSV(content, filename) {
  // Tambahkan BOM untuk template CSV (genTemplatePivot / genTemplateLong)
  const blob = new Blob([CSV_BOM + content], { type: "text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// makeCSV sudah menyertakan BOM — gunakan untuk data export (bukan template)
// dlCSV digunakan untuk template download saja

// ── XLS Export helpers ────────────────────────────────────────
function setColWidths(ws, widths) {
  ws['!cols'] = widths.map(w => ({ wch: w }));
}

function buildInfoSheet(calcMode, chLabel, params) {
  const modeLabel = calcMode === 'erlang' ? 'Erlang C' : 'Workload Model';
  const now     = new Date();
  const dateStr = now.toLocaleDateString('id-ID', { day:'2-digit', month:'long', year:'numeric' });
  const timeStr = now.toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit' });
  const p = params ?? {};
  const ahtVal  = p.aht?.value ?? '—';
  const ahtUnit = p.aht?.unit  ?? 'menit';
  const slaPct  = p.sla?.pct   ?? '—';
  const slaVal  = p.sla?.value ?? '—';
  const slaUnit = p.sla?.unit  ?? 'detik';
  const shrink  = p.shrinkage  ?? '—';
  const conc    = p.concurrent ?? 1;
  const occMin  = typeof p.occupancy === 'object' ? (p.occupancy?.min ?? '—') : (p.occupancy ?? '—');
  const occMax  = typeof p.occupancy === 'object' ? (p.occupancy?.max ?? '—') : (p.occupancy ?? '—');

  // Helper: section header — 3 kolom
  const SEC = (title) => [`=== ${title} ===`, '', ''];
  const HDR = ['NAMA / VARIABEL', 'FORMULA / NOTASI', 'DESKRIPSI LENGKAP'];
  const BLANK = ['', '', ''];

  const rows = [
    // ── Info Dokumen ─────────────────────────────────────────
    ['HC FORECAST — FORMULA & PARAMETER', '', `Channel: ${chLabel ?? '—'}  |  Diekspor: ${dateStr} pukul ${timeStr}`],
    BLANK,
    ['Mode Algoritma', modeLabel,
      calcMode === 'erlang'
        ? 'Menggunakan teori antrian stokastik (Erlang C). Berlaku untuk semua channel: Voice/Chat menggunakan SLA threshold (detik), Email/Social Media menggunakan TAT sebagai threshold.'
        : 'Menggunakan workload sederhana tanpa teori antrian. Cocok untuk estimasi cepat, validasi silang anggaran, atau channel dengan pola tak tentu.'],
    ['Referensi Ilmiah',
      calcMode === 'erlang' ? 'Erlang C — A.K. Erlang (1917), M/M/N/∞ Queue' : 'Simple Workload Model — ICMI WFM Standard',
      calcMode === 'erlang'
        ? 'Model antrean M/M/N: kedatangan Poisson, servis eksponensial, N server, antrian tak terbatas. Referensi: Cleveland (2012) "Call Center Management on Fast Forward", Koole (2007) "Call Center Mathematics".'
        : 'Pendekatan deterministik: beban kerja dibagi rata ke agen berdasarkan target occupancy. Tidak memodelkan variabilitas kedatangan. Referensi: Klungle & Maluchnik (1997), ICMI WFM Standard.'],
    BLANK,

    // ── Header tabel formula ──────────────────────────────────
    SEC('KETERANGAN VARIABEL INPUT'),
    HDR,
    ['Volume Bulanan (D)', 'Input langsung', 'Total jumlah contact (panggilan/chat/email) yang masuk dalam satu bulan. Sumber: data historis atau forecast.'],
    ['Hari Ops (C)', 'Input: hari kalender × pola ops', 'Jumlah hari operasional contact center dalam bulan tersebut, dihitung dari konfigurasi jam operasional per hari (Senin–Minggu).'],
    ['Ops Jam/Hari (F)', 'Input: jam buka – jam tutup', 'Durasi layanan per hari dalam jam. Contoh: layanan 08.00–22.00 = 14 jam/hari.'],
    ['AHT — Average Handle Time (G)', 'Input dalam menit', 'Rata-rata waktu yang dihabiskan agent per interaksi, mencakup talk time, hold time, dan after-call work (ACW). Satuan: menit.'],
    ['Shrinkage% (I)', 'Input: 0–60%', 'Persentase waktu kerja agent yang tidak tersedia untuk handle contact: cuti, sakit, training, coaching, briefing, istirahat di luar jadwal. Umumnya 20–35%.'],
    ['Concurrent / Concurrency (J)', 'Input: 1–10×', 'Jumlah interaksi yang dapat ditangani satu agent secara bersamaan. Voice = 1×. Chat/WhatsApp umumnya 2–5×. Tidak berlaku untuk Email (gunakan TAT).'],
    ['Target Occupancy (MaxOcc)', `${occMin}% – ${occMax}%`, 'Persentase waktu agent aktif menangani contact vs total jam kerja. Target 75–85%: di atas 85% agent kelelahan dan antrian memanjang, di bawah 70% terlalu banyak idle time.'],
    ['Target SLA/FRT', `${slaPct}% / ${slaVal} ${slaUnit}`, 'Target tingkat layanan: persentase contact yang dijawab/direspons dalam waktu threshold. Contoh: 80%/20 detik = 80% panggilan dijawab dalam 20 detik.'],
    BLANK,

    // ── Formula: Avg/Jam ──────────────────────────────────────
    SEC('FORMULA 1 — AVG VOLUME/JAM  [Kolom E — formula Excel aktif]'),
    HDR,
    ['Avg Volume/Jam', 'E = D ÷ (C × F)', 'Rata-rata jumlah contact yang masuk per jam selama jam operasional. Dihitung dari total volume bulanan dibagi total jam operasional aktual bulan tersebut.'],
    ['Komponen',       'D = Volume Bulanan\nC = Hari Ops\nF = Ops Jam/Hari', 'Volume dibagi hari operasional terlebih dahulu, kemudian dibagi jam per hari — untuk mendapatkan rata-rata per jam yang representatif.'],
    ['Formula Excel',  '=IFERROR(D2/(C2*F2),0)', 'Cell E pada sheet HC Forecast sudah berisi formula ini. Jika Anda mengubah nilai D, C, atau F, nilai E akan otomatis recalculate.'],
    ['Contoh',         'D=50.000, C=22 hari, F=14 jam/hari → E=162,3/jam', '50.000 ÷ (22 × 14) = 162,3 contact masuk rata-rata setiap jam selama jam operasional.'],
    BLANK,

    // ── Formula: Traffic Intensity (A) ────────────────────────
    SEC('FORMULA 2 — TRAFFIC INTENSITY / A  [Kolom N — formula Excel aktif]'),
    HDR,
    ['Traffic Intensity (A)', 'N_col = E × G ÷ 60', 'Ukuran beban sistem dalam satuan Erlang. Merepresentasikan jumlah agent yang harus bekerja penuh (100% occupancy) untuk menangani semua contact tanpa antrian.'],
    ['Derivasi lengkap',      'A = Avg/Jam × AHT_detik ÷ 3600\n   = Avg/Jam × AHT_menit ÷ 60', 'AHT dikonversi dari menit ke detik (×60), lalu dibagi 3.600 (detik per jam). Hasilnya setara dengan agent-hour yang dibutuhkan per jam.'],
    ['Interpretasi nilai A',  'A = 5 Erlang', 'Sistem membutuhkan setara 5 agent bekerja penuh tanpa henti. Jika A=5 dan N=7 agent, utilisasi (ρ) = 5/7 = 71,4%.'],
    ['Syarat stabilitas',     'A < N  (wajib)', 'Jika A ≥ N, antrian tumbuh tak terbatas (sistem tidak stabil). Erlang C hanya valid jika A/N < 1 (utilisasi < 100%).'],
    ['Formula Excel',         '=IFERROR(E2*G2/60,0)', 'Cell N pada sheet HC Forecast. Otomatis recalculate jika E (Avg/Jam) atau G (AHT menit) diubah.'],
    ['Contoh',                'E=162,3/jam, G=5 menit → A=13,5 Erlang', '162,3 × 5 ÷ 60 = 13,5 Erlang. Dibutuhkan minimal 14 agent agar sistem stabil (N > A).'],
    BLANK,

    // ── Formula: Erlang B & C (hanya mode Erlang) ─────────────
    ...(calcMode === 'erlang' ? [
      SEC('FORMULA 3 — ERLANG B & C  [Kolom O — nilai terkomputasi, tidak dapat di-Excel-formula]'),
      HDR,
      ['Erlang B — B(N,A)', 'B(0,A) = 1\nB(n,A) = (A × B(n−1,A)) ÷ (n + A × B(n−1,A))', 'Probabilitas semua N server sedang sibuk sehingga contact baru langsung diblok (loss system). Dihitung rekursif dari n=1 hingga n=N. Nilai B ∈ [0,1].'],
      ['Erlang C — C(N,A)', 'C(N,A) = B(N,A) ÷ (1 − ρ × (1 − B(N,A)))\ndimana ρ = A/N', 'Probabilitas contact masuk ke antrian (harus menunggu). Berbeda dengan Erlang B: contact tidak diblok, tetapi menunggu jika semua agent sibuk. Nilai C ∈ [0,1].'],
      ['Mengapa tidak bisa formula Excel?', 'Memerlukan iterasi rekursif N langkah', 'Formula Erlang C memerlukan perhitungan Erlang B secara rekursif dari 1 hingga N. Excel tidak mendukung iterasi seperti ini tanpa macro/VBA. Nilai di kolom O sudah dihitung oleh sistem.'],
      ['Contoh C(N,A)', 'N=16, A=13,5 → C ≈ 0,42', 'Dengan 16 agent dan beban 13,5 Erlang, probabilitas contact harus menunggu adalah 42%. Sisanya (58%) langsung dijawab.'],
      BLANK,

      SEC('FORMULA 4 — SERVICE LEVEL (SL)  [Kolom S — nilai terkomputasi]'),
      HDR,
      ['Service Level', 'SL = 1 − C(N,A) × e^(−(N−A) × t ÷ AHT)', 'Persentase contact yang terjawab dalam waktu threshold t (detik). Menggabungkan probabilitas antrian (Erlang C) dan distribusi waktu tunggu eksponensial.'],
      ['Komponen formula', 'C(N,A) = prob antrian (Erlang C)\ne^(−(N−A)×t/AHT) = proporsi yang tunggu ≤ t\nt = threshold waktu SLA (detik)\nAHT = dalam detik', 'Exponential decay: semakin banyak "slack" (N−A), semakin cepat antrian berkurang, semakin tinggi SL. Jika N−A besar, SL mendekati 1 (100%).'],
      ['Interpretasi', 'SL = 0,85 berarti 85% terjawab dalam t detik', `Dengan target SLA ${slaPct}%/${slaVal} ${slaUnit}: sistem mencari N minimum agar formula menghasilkan SL ≥ ${slaPct/100}.`],
      ['Contoh', 'N=16, A=13,5, t=20 dtk, AHT=300 dtk → SL ≈ 83%', 'SL = 1 − 0,42 × e^(−(16−13,5)×20/300) = 1 − 0,42 × e^(−0,167) = 1 − 0,42×0,846 = 1 − 0,355 ≈ 0,645... perlu agen lebih.'],
      BLANK,
    ] : [
      SEC('FORMULA 3 — RAW AGENTS (ALGORITMA MATEMATIKA)  [Kolom P — nilai terkomputasi]'),
      HDR,
      ['Raw Agents (N)', 'N = ⌈A ÷ (MaxOccupancy × Concurrent)⌉', 'Jumlah agent minimum agar tingkat utilisasi tidak melebihi target MaxOccupancy. Formula langsung proporsional terhadap beban — tidak memodelkan variabilitas kedatangan.'],
      ['Komponen', 'A = Traffic Intensity (Erlang)\nMaxOcc = target max occupancy (desimal)\nConc = concurrency per agent', 'MaxOccupancy diambil dari parameter "Target Occupancy Max" (mis. 85% → 0,85). Concurrency untuk Voice = 1, Chat = 2–5.'],
      ['Perbedaan vs Erlang C', 'Erlang C: N bergantung SL + antrian stokastik\nMatematika: N bergantung occupancy saja', 'Mode Workload Model biasanya menghasilkan N lebih rendah dari Erlang C karena tidak memperhitungkan variabilitas (burstiness) kedatangan contact. Cocok untuk perencanaan awal atau validasi.'],
      ['Contoh', 'A=13,5, MaxOcc=0,85, Conc=1 → N=⌈13,5/0,85⌉=⌈15,9⌉=16', '16 agent dibutuhkan agar beban per agent tidak melebihi 85%.'],
      BLANK,
    ]),

    // ── Formula: Raw Agents Erlang C (bagian findMinAgents) ───
    ...(calcMode === 'erlang' ? [
      SEC('FORMULA 5 — RAW AGENTS (ERLANG C)  [Kolom P — nilai terkomputasi]'),
      HDR,
      ['Raw Agents (N)', 'N_SL = min{N : SL(N,A) ≥ Target SLA}\nN_Occ = ⌈A ÷ MaxOccupancy⌉\nRaw = max(N_SL, N_Occ)', 'Raw Agents adalah nilai terbesar antara: (1) jumlah agent minimum agar SL terpenuhi, dan (2) jumlah agent minimum agar occupancy tidak melebihi target.'],
      ['N_SL — iterasi SL', 'Mulai dari N=⌈A⌉+1, naikkan 1 hingga SL(N,A) ≥ target', 'Pencarian dilakukan iteratif karena SL adalah fungsi non-linear dari N. Setiap iterasi menghitung Erlang B → C → SL. Berhenti saat target terpenuhi.'],
      ['N_Occ — constraint occupancy', 'N_Occ = ⌈A ÷ MaxOccupancy⌉', 'Menjamin agent tidak bekerja melebihi target occupancy. Jika N_SL sudah memenuhi SL tapi occupancy terlalu tinggi, N_Occ yang dipakai.'],
      ['Mengapa max(N_SL, N_Occ)?', 'Kedua constraint harus terpenuhi sekaligus', 'Possible: N_SL kecil (SL sudah OK) tapi occupancy > 90%. N_Occ menjadi binding constraint. Atau sebaliknya: N_SL besar (karena SL ketat) dan N_Occ sudah terpenuhi otomatis.'],
      BLANK,
    ] : []),

    // ── Formula: Incl Shrinkage ───────────────────────────────
    SEC(`FORMULA ${calcMode === 'erlang' ? '6' : '4'} — INCL SHRINKAGE / FINAL AGENTS  [Kolom Q — formula Excel aktif]`),
    HDR,
    ['Incl Shrinkage', 'Q = ⌈P ÷ (1 − Shrinkage% ÷ 100)⌉', 'Jumlah agent yang harus di-schedule memperhitungkan ketidakhadiran. Jika Raw=16 dan Shrinkage=25%, berarti dari 100% waktu hanya 75% yang produktif — perlu schedule 16/0,75 = 21,3 → 22 agent.'],
    ['Shrinkage mencakup', '• Cuti & izin tahunan\n• Sakit / absensi\n• Training & coaching\n• Briefing & rapat\n• Break di luar jadwal\n• Aktivitas non-produktif lain', 'Total persentase waktu di mana agent terdaftar tapi tidak available untuk handle contact. Benchmark industri: 20–35% untuk contact center on-site.'],
    ['Formula Excel',    '=IFERROR(ROUNDUP(P2/(1-I2/100),0),P2)', 'Cell Q pada sheet HC Forecast. Otomatis recalculate jika P (Raw Agents) atau I (Shrinkage%) diubah. ROUNDUP selalu membulatkan ke atas — tidak boleh kurang dari kebutuhan.'],
    ['Contoh',           'Raw=16, Shrinkage=25% → Final=⌈16/0,75⌉=⌈21,3⌉=22', '22 agent di-schedule agar dalam kondisi normal (25% absent) selalu ada 16 agent yang benar-benar handle contact.'],
    BLANK,

    // ── Formula: FTE/Hari ─────────────────────────────────────
    SEC(`FORMULA ${calcMode === 'erlang' ? '7' : '5'} — FTE / HARI  [Kolom R — nilai terkomputasi]`),
    HDR,
    ['FTE/Hari', 'R = ⌈Raw × Ops Jam/Hari ÷ (Jam Kerja/Agen × (1 − Shrinkage%))⌉', 'Jumlah FTE (Full Time Equivalent) yang dibutuhkan untuk mengisi satu hari operasional penuh. Memperhitungkan bahwa jam operasional layanan bisa lebih panjang dari jam kerja satu agent.'],
    ['Komponen', 'Raw = agent per jam sibuk\nOps Jam/Hari = durasi layanan harian\nJam Kerja/Agen = sesuai pola kerja (5×2=8j, 6×1=7j)', 'Jika layanan 14 jam/hari tapi agent kerja 8 jam, dibutuhkan FTE ≥ 14/8 = 1,75× dari Raw Agents. Ditambah shrinkage untuk agent yang absent.'],
    ['Mengapa tidak formula Excel?', 'Jam Kerja/Agen = parameter pola kerja, tidak ada di sheet', 'Jam kerja per agen bergantung pada pola kerja (5×2, 6×1, 7×0) yang dikonfigurasi terpisah. Nilainya sudah terkomputasi oleh sistem.'],
    ['Contoh', 'Raw=16, Ops=14j/hari, JamKerja=8j, Shrinkage=25%\n→ FTE=⌈16×14/(8×0,75)⌉=⌈29,9⌉=30 FTE/hari', '30 FTE dibutuhkan setiap hari operasional agar coverage terpenuhi dengan mempertimbangkan durasi layanan dan shrinkage.'],
    BLANK,

    // ── Formula: Occupancy ────────────────────────────────────
    SEC(`FORMULA ${calcMode === 'erlang' ? '8' : '6'} — OCCUPANCY%  [Kolom T — formula Excel aktif]`),
    HDR,
    ...(calcMode === 'erlang' ? [
      ['Occupancy% (Erlang C)', 'T = (A ÷ Slots) × 100%', 'Persentase waktu agent aktif menangani contact. Dalam Erlang C, Slots = jumlah antrian-slot yang diperlukan sebelum dibagi concurrency. Occupancy = beban / kapasitas slot.'],
      ['Formula Excel (Erlang C)', '=IFERROR(ROUND(N2/O2*100,2),0)', 'N = Traffic A (Erlang), O = Erlang Slots. Cell T otomatis recalculate jika N atau O berubah.'],
    ] : [
      ['Occupancy% (Matematika)', 'T = A ÷ (Concurrent × Raw) × 100%', 'Persentase waktu agent aktif. Dalam mode Workload Model: beban (A) dibagi kapasitas total (jumlah agent × slot per agent). Secara desain, hasilnya mendekati MaxOccupancy target.'],
      ['Formula Excel (Matematika)', '=IFERROR(ROUND(N2/(J2*P2)*100,2),0)', 'N = Traffic A, J = Concurrent, P = Raw Agents. Cell T otomatis recalculate.'],
    ]),
    ['Benchmark industri', 'Voice: 75–85%\nChat: 60–80% (per agent, bukan per slot)\nEmail/Async: 65–80%', '< 70%: terlalu banyak idle time, biaya tinggi. 70–85%: zona optimal. 85–90%: hati-hati, kelelahan agent meningkat, SL mulai turun. > 90%: berbahaya, burnout, attrition tinggi.'],
    BLANK,

    // ── Formula: Rec HC ───────────────────────────────────────
    SEC(`FORMULA ${calcMode === 'erlang' ? '9' : '7'} — RECOMMENDED HC  [Kolom U — nilai terkomputasi]`),
    HDR,
    ['HC Weekly Rotation', 'HC_W = ⌈FTE/Hari × Hari Ops/Minggu ÷ Work Days/Minggu⌉',
      'Jumlah HC minimum agar setiap hari operasional tercover, memperhitungkan rotasi off-day. Contoh: layanan 7 hari (7h ops/minggu) dengan pola 5×2 (5 hari kerja) → HC_W = FTE × 7/5.'],
    ['HC Monthly Hours', 'HC_M = ⌈Total Agent-Hours Dibutuhkan ÷ Jam Efektif per Agen⌉',
      'Total agent-hours = Raw × Ops Jam/Hari × Hari Ops Bulan / (1−Shrinkage%). Jam efektif/agen = (Hari Kerja Aktual − Cuti − Libnas) × Jam Kerja Pola. Memastikan HC cukup untuk menutup seluruh jam bulan ini.'],
    ['Rec HC Final', 'HC = max(HC_W, HC_M)', 'Dipilih nilai tertinggi karena kedua constraint harus terpenuhi sekaligus: cukup untuk rotasi mingguan DAN cukup untuk total jam bulanan (termasuk cuti dan libur nasional).'],
    ['Binding Constraint', 'Ditampilkan: "weekly" atau "monthly"', '"Weekly" artinya pola ops vs pola kerja yang menentukan HC. "Monthly" artinya cuti/libnas tinggi yang mendorong HC. Berguna untuk diagnosis: apakah perlu ubah shift pattern atau kurangi cuti bersamaan.'],
    BLANK,

    // ── Formula: Gap ──────────────────────────────────────────
    SEC(`FORMULA ${calcMode === 'erlang' ? '10' : '8'} — GAP  [Kolom V — formula Excel aktif]`),
    HDR,
    ['Gap HC', 'V = Rec HC − Existing HC', 'Selisih antara kebutuhan HC yang direkomendasikan dan jumlah agent yang saat ini dimiliki. Menjadi dasar keputusan rekrutmen, redeployment, atau downsizing.'],
    ['Interpretasi nilai positif', 'Gap > 0 → kekurangan HC (under-staffed)', 'Perlu rekrutmen atau pengalihan dari pool lain. Besarnya gap menentukan urgensi: gap ≤ 5% → masih manageable dengan overtime; > 10% → perlu rekrutmen segera.'],
    ['Interpretasi nilai negatif', 'Gap < 0 → kelebihan HC (over-staffed)', 'Terdapat agent idle berlebih. Opsi: alihkan ke channel lain (cross-skill), jadwalkan training, atau pertimbangkan natural attrition.'],
    ['Formula Excel', '=U2-W2', 'Cell V = Rec HC (U) dikurangi Existing HC (W). Otomatis recalculate jika Rec HC berubah.'],
    BLANK,

    // ── Parameter Channel ──────────────────────────────────────
    SEC('PARAMETER CHANNEL YANG DIGUNAKAN'),
    ['Parameter', 'Nilai', 'Keterangan'],
    ['AHT',             `${ahtVal} ${ahtUnit}`,        'Average Handle Time — termasuk talk/chat time, hold, dan after-call work.'],
    ['Target SLA/FRT',  `${slaPct}% / ${slaVal} ${slaUnit}`, 'Target Service Level: persentase contact terjawab dalam waktu threshold.'],
    ['Shrinkage',       `${shrink}%`,                  'Persentase waktu kerja agent yang tidak produktif (absent, training, dll.).'],
    ['Concurrency',     `${conc}×`,                    'Jumlah interaksi simultan per agent. Voice=1×, Chat biasanya 2–5×.'],
    ['Target Occupancy',`${occMin}% – ${occMax}%`,     'Rentang utilisasi ideal agent. Digunakan sebagai batas atas dalam staffing.'],
    BLANK,

    // ── Catatan akhir ─────────────────────────────────────────
    SEC('CATATAN PENGGUNAAN'),
    ['', '', ''],
    ['Formula aktif di sheet HC Forecast',
      'E (Avg/Jam), N (Traffic A), Q (Incl Shrinkage), T (Occupancy%), V (Gap)',
      'Cell-cell ini berisi formula Excel dan akan otomatis recalculate jika Anda mengubah input (Volume, AHT, Shrinkage, dll.). Kolom lain (Slots, Raw Agents, FTE/Hari, Rec HC) berisi nilai terkomputasi karena formulanya memerlukan iterasi yang tidak dapat dilakukan dengan formula Excel standar.'],
    ['Rekomendasi penggunaan',
      calcMode === 'erlang' ? 'Gunakan Erlang C untuk SL/ASA target ketat' : 'Gunakan Workload Model untuk estimasi cepat',
      calcMode === 'erlang'
        ? 'Erlang C memberikan proyeksi SL yang akurat. Jika volume naik signifikan, re-export dari aplikasi untuk mendapatkan Raw Agents dan Slots yang baru.'
        : 'Mode Workload Model ideal untuk draft anggaran atau quick-check. Untuk SLA analysis yang lebih akurat, gunakan mode Erlang C dan re-export.'],
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  setColWidths(ws, [40, 58, 90]);
  return ws;
}

// Kolom layout (A=1, B=2, dst. — dalam surat Excel):
// A=Bulan, B=Hari Kal, C=Hari Ops, D=Volume Forecast, E=Avg/Jam, F=Ops j/hari
// G=AHT(mnt), H=Target SLA, I=Shrinkage%, J=Concurrent
// K=Hari Kerja, L=Libnas, M=Cuti
// N=Traffic A(*), O=Slots, P=Raw Agents, Q=Incl Shrinkage(*)
// R=FTE/Hari, S=Proj SL%, T=Occupancy%(*), U=Rec HC, V=Gap, W=Mode
// (*) = cell berisi formula Excel yang bisa di-recalculate
function exportChannelXLS({ ch, chMonths, params, calcMode }) {
  const p2      = params ?? {};
  const slPct   = p2.sla?.pct   ?? 80;
  const slVal   = p2.sla?.value ?? 20;
  const slUnit  = p2.sla?.unit  ?? 'detik';
  const modeLabel = calcMode === 'erlang' ? 'Erlang C' : 'Workload Model';
  const wpJamKerja = (() => {
    const wp = p2.workPattern;
    if (!wp) return 8;
    if (typeof wp === 'object') return wp.jamKerja ?? wp.hoursPerDay ?? 8;
    return 8;
  })();

  // ── Header baris 1 ─────────────────────────────────────────
  const hdr = [
    'Bulan','Hari Kal','Hari Ops','Volume Forecast',
    'Avg/Jam [=D/(C×F)]','Ops j/hari',
    'AHT (mnt)','Target SLA','Shrinkage%','Concurrent',
    'Hari Kerja','Libnas','Cuti',
    'Traffic A [=E×G/60]','Slots','Raw Agents','Incl Shrinkage [=⌈P/(1-I%)⌉]',
    'FTE/Hari','Proj SL%',
    calcMode === 'erlang' ? 'Occupancy% [=N/O×100]' : 'Occupancy% [=N/(J×P)×100]',
    'Rec HC','Gap [=U-ExistHC]',
    'Existing HC','Mode Algoritma',
  ];

  // ── Data rows (baris 2 dst.) ──────────────────────────────
  const dataRows = chMonths.map(m => {
    const mc  = m.calc;
    const dim = new Date(m.y, m.mo, 0).getDate();
    return [
      m.label,                                         // A
      dim,                                             // B
      mc?.opsDaysMonth ?? 0,                           // C
      m.vol ?? 0,                                      // D  ← input volume
      mc?.avgHourly != null ? +mc.avgHourly.toFixed(4) : 0, // E (akan di-replace formula)
      mc?.opsH      != null ? +mc.opsH.toFixed(2)     : 0,  // F
      p2.aht?.value ?? 0,                              // G
      `${slPct}% / ${slVal} ${slUnit}`,                // H
      mc?.shrink ?? 0,                                 // I  ← angka %, misal 25
      mc?.conc   ?? 1,                                 // J
      mc?.effectiveDays ?? 22,                         // K
      0,                                               // L  libnas
      1,                                               // M  cuti
      mc?.A         != null ? +mc.A.toFixed(4)        : 0,  // N (akan di-replace formula)
      mc?.erlangSlots ?? mc?.rawAgents ?? 0,           // O  Slots (computed)
      mc?.rawAgents   ?? 0,                            // P  Raw Agents (computed)
      mc?.finalAgents ?? 0,                            // Q (akan di-replace formula)
      mc?.ftePerDay   ?? 0,                            // R  FTE/Hari (computed)
      mc?.projSL != null ? +(mc.projSL * 100).toFixed(2) : '', // S  Proj SL% (computed)
      mc?.occupancy != null ? +mc.occupancy.toFixed(2) : 0,  // T (akan di-replace formula)
      mc?.recommendedHC ?? 0,                          // U  Rec HC (computed)
      mc?.gap != null ? mc.gap : 0,                    // V  Gap (akan di-replace formula)
      mc?.existingHC ?? 0,                             // W  Existing HC
      modeLabel,                                       // X
    ];
  });

  // Summary row
  const n = chMonths.length;
  const lastDataRow = 1 + n; // header=row1, data=rows 2..(1+n)
  const summaryRow  = ['Min / Avg / Max HC', ...Array(22).fill(''), modeLabel];

  const ws = XLSX.utils.aoa_to_sheet([hdr, ...dataRows, [], summaryRow]);

  // ── Patch formula cells pada setiap baris data ─────────────
  // Baris data Excel: mulai dari 2, sampai (1+n)
  for (let i = 0; i < n; i++) {
    const r = i + 2; // Excel row number

    // E: Avg/Jam = Volume / (HariOps × OpsJam) — bisa berubah jika D/C/F diubah
    const eVal = chMonths[i].calc?.avgHourly ?? 0;
    ws[`E${r}`] = { t: 'n', f: `IFERROR(D${r}/(C${r}*F${r}),0)`, v: +eVal.toFixed(4) };

    // N: Traffic A (Erlang) = Avg/Jam × AHT_mnt / 60
    const nVal = chMonths[i].calc?.A ?? 0;
    ws[`N${r}`] = { t: 'n', f: `IFERROR(E${r}*G${r}/60,0)`, v: +nVal.toFixed(4) };

    // Q: Incl Shrinkage = ROUNDUP(RawAgents / (1 - Shrinkage%/100), 0)
    const qVal = chMonths[i].calc?.finalAgents ?? 0;
    ws[`Q${r}`] = { t: 'n', f: `IFERROR(ROUNDUP(P${r}/(1-I${r}/100),0),P${r})`, v: qVal };

    // T: Occupancy% — berbeda antara Erlang C dan Matematika
    const tVal = chMonths[i].calc?.occupancy ?? 0;
    if (calcMode === 'erlang') {
      // Erlang: Occ = A / Slots  (O = erlang slots)
      ws[`T${r}`] = { t: 'n', f: `IFERROR(ROUND(N${r}/O${r}*100,2),0)`, v: +tVal.toFixed(2) };
    } else {
      // Matematika: Occ = A / (Conc × RawAgents)
      ws[`T${r}`] = { t: 'n', f: `IFERROR(ROUND(N${r}/(J${r}*P${r})*100,2),0)`, v: +tVal.toFixed(2) };
    }

    // V: Gap = Rec HC - Existing HC
    const vVal = chMonths[i].calc?.gap ?? 0;
    ws[`V${r}`] = { t: 'n', f: `U${r}-W${r}`, v: vVal };
  }

  // Summary formulas (baris setelah data kosong, lalu summary)
  const sRow = lastDataRow + 2; // baris summary (ada 1 baris kosong di antara)
  if (n > 0) {
    ws[`U${sRow}`] = { t: 's', v: `Min:${Math.min(...chMonths.map(m=>m.calc?.recommendedHC??0))} / Avg:${(chMonths.reduce((s,m)=>s+(m.calc?.recommendedHC??0),0)/n).toFixed(1)} / Max:${Math.max(...chMonths.map(m=>m.calc?.recommendedHC??0))}` };
  }

  // Column widths: A..X
  setColWidths(ws, [12,8,8,14,16,9,8,16,9,9, 9,7,5, 18,6,10,22, 8,9,22, 7,12,10,18]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'HC Forecast');
  XLSX.utils.book_append_sheet(wb, buildInfoSheet(calcMode, ch?.label, p2), 'Formula & Parameter');

  const filename = `HC_Forecast_${(ch?.label ?? 'channel').replace(/\s/g,'_')}_${calcMode}_${new Date().toISOString().slice(0,10)}.xlsx`;
  XLSX.writeFile(wb, filename);
}

async function exportChannelXLSM({ ch, chMonths, params, calcMode }) {
  if (!chMonths?.length) return;

  const { embedVBAToWorkbook, buildVBACodeSheet: makeVBASheet } =
    await import('../../lib/erlangVBAExport');

  const p2 = params ?? {};
  const slPct   = +(p2.sla?.pct   ?? 80);
  const slVal   = +(p2.sla?.value ?? 20);
  const slUnit  =   p2.sla?.unit  ?? 'detik';
  const thresh_sec = slUnit.includes('jam') ? slVal * 3600
                   : slUnit.includes('menit') ? slVal * 60 : slVal;
  const ahtRaw  = +(p2.aht?.value ?? 5);
  const ahtUnit =   p2.aht?.unit  ?? 'menit';
  const aht_sec = ahtUnit.includes('detik') ? ahtRaw : ahtRaw * 60;
  const shrinkPct      = +(chMonths[0]?.calc?.shrink          ?? p2.shrinkage ?? 25);
  const concurrent     = +(chMonths[0]?.calc?.conc            ?? p2.concurrent ?? 1);
  const utilPct        = typeof p2?.occupancy === 'object'
    ? +(p2.occupancy.max ?? 85) : +(p2?.occupancy ?? 85);
  const opsPerWeekDays = +(chMonths[0]?.calc?.opsPerWeekDays  ?? 7);
  const wpWorkDays     = p2.workPattern ? getWorkDays(p2.workPattern) : 5;
  const wpJamKerja     = p2.workPattern ? getJamKerja(p2.workPattern) : 8;
  const modeLabel      = calcMode === 'erlang' ? 'Erlang C' : 'Workload Model';

  const ws = {};
  const sc = (r, c, v) => {
    ws[XLSX.utils.encode_cell({ r, c })] =
      typeof v === 'number' ? { t: 'n', v } :
      v == null || v === '' ? { t: 's', v: '' } : { t: 's', v: String(v) };
  };
  const fc = (r, c, f, v) => { ws[XLSX.utils.encode_cell({ r, c })] = { t: 'n', f, v: v ?? 0 }; };

  // ── Parameter block rows 1-10 (0-indexed 0-9) ────────────────────────────
  // $B$2=AHT_sec, $B$3=TargetSL, $B$4=Threshold, $B$5=Shrinkage,
  // $B$6=Concurrent, $B$7=Utilisasi, $B$8=StaffedTime,
  // $B$9=OpsDays/Week, $B$10=WorkDays/Week
  [
    ['Channel',                  ch?.label ?? '',  ''],
    ['AHT (seconds)',            aht_sec,           '← edit untuk recalculate formula'],
    ['Target SL',                slPct / 100,       '← 0.80 = 80%'],
    ['Threshold (sec)',          thresh_sec,        '← detik'],
    ['Shrinkage (%)',            shrinkPct,         '← persen'],
    ['Concurrent',               concurrent,        ch?.type === 'semi' || ch?.type === 'async'
                                                       ? '← Chat/Async: ikut menentukan AHT efektif utk Slots (live formula)'
                                                       : '← 1 untuk Voice'],
    ['Utilisasi (%)',            utilPct,           '← persen utilisasi'],
    ['Staffed Time (jam)',       wpJamKerja,        '← jam kerja per shift'],
    ['Ops Hari/Minggu',          opsPerWeekDays,    '← hari operasional center/minggu'],
    ['Kerja Hari/Minggu (Agen)', wpWorkDays,        '← hari kerja agen/minggu'],
  ].forEach(([k, v, note], i) => { sc(i,0,k); sc(i,1,v); sc(i,2,note); });

  const P_AHT      = '$B$2';
  const P_SL       = '$B$3';
  const P_THRESH   = '$B$4';
  const P_SHRINK   = '$B$5';
  const P_CONC     = '$B$6';
  const P_STAFFED  = '$B$8';
  const P_OPS_WK   = '$B$9';
  const P_WRK_WK   = '$B$10';

  // Untuk Slots/Raw Agents — Chat & Async ("non-voice") menjalankan Erlang C
  // dengan AHT_eff = AHT ÷ Concurrent (lihat findSlotsNonVoice di calcChannel,
  // baris "AHT_eff = AHT_sec / conc"), sedangkan Voice memakai AHT mentah
  // (findSlotsVoice). Traffic A (kolom N) TETAP memakai AHT mentah untuk kedua
  // tipe (A_avg = avgHourly × AHT_raw ÷ 3600 — lihat calcChannel) — jangan
  // disamakan dgn AHT_eff di sini, atau Traffic A live akan menyimpang dari card.
  const isChatOrAsyncCh = ch?.type === 'semi' || ch?.type === 'async';
  const ahtForSlots     = isChatOrAsyncCh ? `(${P_AHT}/${P_CONC})` : P_AHT;

  // ── Header row 12 (0-indexed 11) ─────────────────────────────────────────
  const HDR = 11;
  const DS  = 12;  // data start (0-indexed)
  // Column layout (A–X, index 0–23):
  // A=Bulan B=HariKal C=HariOps D=Volume E=Avg/Jam F=OpsJam G=AHT H=TargetSLA
  // I=Shrink% J=Conc K=HariKerja L=Libnas M=Cuti
  // N=TrafficA O=Slots P=RawAgents Q=InclShrink R=FTE/Hari S=ProjSL% T=Occupancy%
  // U=RecHC V=Gap W=ExistingHC X=Mode
  [
    'Bulan','Hari Kal','Hari Ops','Volume Forecast',
    'Avg/Jam','Ops j/hari','AHT (mnt)','Target SLA','Shrinkage%','Concurrent',
    'Hari Kerja','Libnas','Cuti',
    'Traffic A','Slots','Raw Agents','Incl Shrinkage','FTE/Hari',
    'Proj SL%','Occupancy%',
    'Rec HC','Gap','Existing HC','Mode',
  ].forEach((h, ci) => sc(HDR, ci, h));

  // ── Data rows ─────────────────────────────────────────────────────────────
  const n = chMonths.length;
  chMonths.forEach((m, i) => {
    const mc  = m.calc;
    const row = DS + i;
    const r   = row + 1;  // Excel 1-based
    const dim = new Date(m.y, m.mo, 0).getDate();

    sc(row,  0, m.label);
    sc(row,  1, dim);
    sc(row,  2, mc?.opsDaysMonth ?? 0);
    sc(row,  3, m.vol ?? 0);
    fc(row,  4, `IFERROR(D${r}/(C${r}*F${r}),0)`, +(mc?.avgHourly ?? 0).toFixed(4));
    sc(row,  5, mc?.opsH != null ? +mc.opsH.toFixed(2) : 0);
    fc(row,  6, `${P_AHT}/60`, +(aht_sec / 60).toFixed(1));
    sc(row,  7, `${slPct}% / ${slVal} ${slUnit}`);
    fc(row,  8, P_SHRINK, shrinkPct);
    fc(row,  9, '$B$6', concurrent);
    sc(row, 10, mc?.effectiveDays ?? 22);
    sc(row, 11, 0);
    sc(row, 12, 1);
    // N(13) Traffic A = HC_ErlangA(Avg/Jam, AHT_sec, 3600) — formula Excel AKTIF
    // via VBA UDF (lihat 'VBA Code' sheet), sehingga otomatis recalculate saat
    // user mengubah Volume/AHT di Excel — bukan lagi nilai statis.
    // Catatan: saat Distribusi Traffic aktif, card menampilkan `peakA` (traffic
    // intensity jam puncak — lihat `calcChannel`), sedangkan formula ini memakai
    // rata-rata harian A_avg = Avg/Jam × AHT ÷ 3600 (model distribusi per-jam —
    // peakDayFactor, dst. — tidak direplikasi di sheet ini). Nilai awal (cached)
    // tetap identik dengan card; setelah parameter diedit di Excel, nilai mengikuti
    // model rata-rata ini (boleh sedikit berbeda dari peak yang ditampilkan card).
    fc(row, 13, `ROUND(HC_ErlangA(E${r},${P_AHT},3600),4)`, mc?.A != null ? +mc.A.toFixed(4) : 0);
    // O(14) Slots = HC_ErlangC_Raw(Avg/Jam, AHT_eff, 3600, TargetSL, Threshold) —
    // formula Excel AKTIF via VBA UDF (FindMinAgents — iterasi pencarian N minimum
    // agar SL ≥ target, identik dgn algoritma VBA), sehingga kolom ini & seluruh
    // turunannya (Raw Agents, Incl Shrinkage, FTE/Hari, Rec HC, Gap) otomatis
    // recalculate saat Target SL/AHT/Threshold/Shrinkage/Concurrent diubah di Excel.
    // PENTING: untuk Chat/Async, AHT yang dipakai di sini WAJIB dibagi Concurrent
    // (AHT_eff = AHT ÷ Concurrent — lihat findSlotsNonVoice di calcChannel),
    // berbeda dari Traffic A (kolom N) yang memakai AHT mentah. Memakai AHT mentah
    // di sini akan membuat hasil Slots jauh lebih besar dari card (mis. AHT 3×
    // lipat → traffic intensity 3× lipat → kebutuhan slot melonjak signifikan).
    // Catatan sisa: algoritma pencarian N dashboard (findSlotsNonVoice/findSlotsVoice)
    // menambahkan constraint abandonment-rate (Voice) & occupancy-ceiling yang tidak
    // direplikasi VBA FindMinAgents (SLA-only) — pada skenario low-traffic/occupancy-
    // bound, nilai hasil edit di Excel dapat sedikit divergen dari card. Nilai awal
    // (cached) tetap identik dengan card.
    fc(row, 14, `HC_ErlangC_Raw(E${r},${ahtForSlots},3600,${P_SL},${P_THRESH})`, mc?.erlangSlots ?? mc?.rawAgents ?? 0);
    // P(15) Raw Agents = O — referensi langsung shg ikut recalculate bersama O
    fc(row, 15, `O${r}`, mc?.rawAgents ?? 0);
    // Q(16) Incl Shrinkage = ROUNDUP(P / (1 - shrink/100), 0)
    fc(row, 16, `ROUNDUP(P${r}/(1-${P_SHRINK}/100),0)`, mc?.finalAgents ?? 0);
    // R(17) FTE/Hari = ROUNDUP(P × OpsJam / (StaffedTime × (1 - Shrinkage/100)), 0)
    fc(row, 17, `ROUNDUP(P${r}*F${r}/(${P_STAFFED}*(1-${P_SHRINK}/100)),0)`, mc?.ftePerDay ?? 0);
    // S(18) Proj SL% & T(19) Occupancy% — nilai statis dari mc.projSL/mc.occupancy.
    // Sama seperti Slots: algoritma SL/Occupancy dashboard (calcSL dgn AHT_eff & abandonment
    // utk Voice) berbeda dari HC_ServiceLevel/HC_Occupancy VBA (SLA-only, AHT mentah),
    // jadi live formula tidak bisa dijamin sama persis dgn proyeksi card.
    sc(row, 18, mc?.projSL != null ? +(mc.projSL * 100).toFixed(2) : 0);
    sc(row, 19, mc?.occupancy != null ? +mc.occupancy.toFixed(2) : 0);

    // U(20) Rec HC = MAX(monthly, weekly) — referensikan kolom P dan R langsung
    // • Monthly: ROUNDUP(P × OpsJam × HariOps / ((1-shrink) × HariKerja × StaffedTime), 0)
    // • Weekly:  ROUNDUP(R(FTE/Hari) × OpsDays/Week ÷ WorkDays/Week, 0)
    // Recalculate untuk: AHT/SL (→P), Shrinkage, StaffedTime, Roster, HariOps, HariKerja
    fc(row, 20,
      `MAX(ROUNDUP(P${r}*F${r}*C${r}/((1-${P_SHRINK}/100)*K${r}*${P_STAFFED}),0),` +
      `ROUNDUP(R${r}*${P_OPS_WK}/${P_WRK_WK},0))`,
      mc?.recommendedHC ?? 0);
    fc(row, 21, `U${r}-W${r}`, mc?.gap ?? 0);
    sc(row, 22, mc?.existingHC ?? 0);
    sc(row, 23, modeLabel);
  });

  // ── Summary row ───────────────────────────────────────────────────────────
  const sRow = DS + n + 1;
  sc(sRow, 0, 'Min / Avg / Max HC');
  if (n > 0) {
    const vals = chMonths.map(m => m.calc?.recommendedHC ?? 0);
    sc(sRow, 20, `Min:${Math.min(...vals)} / Avg:${(vals.reduce((a,b)=>a+b,0)/n).toFixed(1)} / Max:${Math.max(...vals)}`);
  }
  sc(sRow, 23, modeLabel);

  ws['!ref'] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: sRow, c: 23 });
  ws['!cols'] = [
    {wch:12},{wch:8},{wch:8},{wch:14},{wch:16},{wch:9},{wch:8},{wch:16},{wch:9},{wch:9},
    {wch:9},{wch:7},{wch:5},
    {wch:10},{wch:7},{wch:10},{wch:14},{wch:8},
    {wch:9},{wch:10},
    {wch:8},{wch:10},{wch:10},{wch:16},
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'HC Forecast');
  XLSX.utils.book_append_sheet(wb, makeVBASheet(), 'VBA Code');
  wb.Props = { Title: `HC Forecast — ${ch?.label ?? ''}`, Author: 'TransForce WFM', CreatedDate: new Date() };
  embedVBAToWorkbook(wb);

  const wbout = XLSX.write(wb, { bookType: 'xlsm', bookVBA: true, type: 'array' });
  const blob  = new Blob([wbout], { type: 'application/vnd.ms-excel.sheet.macroEnabled.12' });
  const url   = URL.createObjectURL(blob);
  const a     = document.createElement('a');
  a.href      = url;
  a.download  = `HC_Forecast_${(ch?.label ?? 'channel').replace(/\s/g,'_')}_${calcMode}_${new Date().toISOString().slice(0,10)}.xlsm`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
}

function exportAllXLS({ results, totalRec, totalExist, totalGap, calcMode }) {
  const modeLabel = calcMode === 'erlang' ? 'Erlang C' : 'Workload Model';
  const hdr = [
    'Channel','Type','Avg Volume/Jam','Traffic A',
    'Raw Agents','Incl Shrinkage','FTE/Hari',
    'Hari Ops/Bln','Hari Efektif/Agen','Roster Factor',
    'Rec HC','Existing HC','Gap',
    'Proj SL','Occupancy','Mode Algoritma',
  ];
  const dataRows = results.map(({ ch, calc: c }) => [
    ch.label, TYPE_LABEL[ch.type],
    c?.avgHourly ?? '—', c?.A ?? '—',
    c?.rawAgents ?? '—', c?.finalAgents ?? '—', c?.ftePerDay ?? '—',
    c?.opsDaysMonth ?? '—', c?.effectiveDays ?? '—',
    c?.rosterFactor != null ? c.rosterFactor : '—',
    c?.recommendedHC ?? '—', c?.existingHC ?? '—', c?.gap ?? '—',
    c?.projSL    != null ? +(c.projSL * 100).toFixed(1)  : '—',
    c?.occupancy != null ? +c.occupancy.toFixed(1) : '—',
    modeLabel,
  ]);
  const summaryRow = [
    'TOTAL','','','', '','',
    results.reduce((s,r)=>s+(r.calc?.ftePerDay??0),0),
    '','','',
    totalRec, totalExist, totalGap, '','', modeLabel,
  ];

  const ws = XLSX.utils.aoa_to_sheet([hdr, ...dataRows, [], summaryRow]);
  setColWidths(ws, [14,14,12,10, 10,12,8, 10,12,10, 8,10,6, 8,9, 18]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'HC Requirement');
  // info sheet tanpa parameter channel spesifik
  const infoRows = [
    ['HC REQUIREMENT EXPORT — SEMUA CHANNEL'],
    [],
    ['Tanggal Export', new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'})],
    ['Mode Algoritma', modeLabel],
    ['Jumlah Channel', results.length],
    [],
    ['FORMULA MODE: ' + modeLabel.toUpperCase()],
    ['Traffic Intensity (A)', 'A = Avg Vol/Jam × AHT_detik ÷ 3600'],
    calcMode === 'erlang'
      ? ['Raw Agents', 'Erlang C: N = min{n : SL(n,A) ≥ SLA%}, lalu max(N, ⌈A÷MaxOcc⌉)']
      : ['Raw Agents', 'Matematika: N = ⌈A ÷ (MaxOccupancy × Concurrency)⌉'],
    ['Final (Shrinkage)', '⌈Raw ÷ (1 − Shrinkage%)⌉'],
    ['Rec HC', 'max(HC_Weekly, HC_Monthly)'],
  ];
  const wsInfo = XLSX.utils.aoa_to_sheet(infoRows);
  setColWidths(wsInfo, [30, 70]);
  XLSX.utils.book_append_sheet(wb, wsInfo, 'Formula & Parameter');

  XLSX.writeFile(wb, `HC_Requirement_${calcMode}_${new Date().toISOString().slice(0,10)}.xlsx`);
}

// ── Volume Summary Card — ditampilkan di Review step ─────────
// Merender ringkasan data CSV upload: bulanan, harian, dan interval
function VolumeSummaryCard({ vs, color, fileName }) {
  const [tab, setTab] = React.useState("monthly");
  if (!vs) return null;
  const MONTH_S2 = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

  return (
    <div style={{ marginTop: 4, border: `1px solid ${color}25`, borderRadius: 10, overflow: "hidden", fontSize: 11 }}>
      {/* Header KPI chips */}
      <div style={{ padding: "8px 10px", background: `${color}06`, borderBottom: "1px solid #f3f4f6", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 700, color, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          📂 {fileName}
        </span>
        {[
          { label: "Total", val: vs.totalVol.toLocaleString("id-ID") },
          { label: "Hari", val: vs.totalDays },
          { label: "Avg/Hari", val: vs.avgDaily.toLocaleString("id-ID") },
          ...(vs.hasIv ? [{ label: "Interval", val: vs.ivArr.length }] : []),
        ].map(k => (
          <div key={k.label} style={{ background: "#fff", border: `1px solid ${color}20`, borderRadius: 6, padding: "2px 8px", textAlign: "center" }}>
            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 12, fontWeight: 700, color, lineHeight: 1 }}>{k.val}</div>
            <div style={{ fontSize: 8, color: "#9ca3af", marginTop: 1, textTransform: "uppercase" }}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* Sub-tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid #f3f4f6", background: "#fafafa" }}>
        {[
          { id: "monthly", label: "Bulanan" },
          { id: "daily",   label: "Harian"  },
          ...(vs.hasIv ? [{ id: "interval", label: "Per Interval" }] : []),
        ].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: "5px 12px", border: "none", borderBottom: `2px solid ${tab === t.id ? color : "transparent"}`,
              background: "transparent", color: tab === t.id ? color : "#9ca3af", fontSize: 10, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif", transition: "all .12s" }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div style={{ maxHeight: 180, overflowY: "auto" }}>
        {/* Bulanan */}
        {tab === "monthly" && (
          <table style={{ width: "100%", fontSize: 10, borderCollapse: "collapse" }}>
            <thead style={{ background: "#f9fafb", position: "sticky", top: 0 }}>
              <tr>
                {["Bulan","Total Volume","Hari Data","Avg/Hari"].map((h,i) => (
                  <th key={h} style={{ padding: "4px 8px", textAlign: i===0?"left":"right", fontWeight: 700, color: "#9ca3af", borderBottom: "1px solid #e5e7eb", fontFamily: "'Inter',sans-serif" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vs.monthArr.map(m => {
                const [y, mo] = m.key.split('-');
                const lbl = `${MONTH_S2[+mo-1]} ${y}`;
                return (
                  <tr key={m.key} style={{ borderBottom: "1px solid #f9fafb" }}>
                    <td style={{ padding: "4px 8px", fontWeight: 600, color: "#374151" }}>{lbl}</td>
                    <td style={{ padding: "4px 8px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", color, fontWeight: 700 }}>{m.vol.toLocaleString("id-ID")}</td>
                    <td style={{ padding: "4px 8px", textAlign: "right", color: "#6b7280" }}>{m.days}</td>
                    <td style={{ padding: "4px 8px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", color: "#374151" }}>{m.avgDay.toLocaleString("id-ID")}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ background: "#f9fafb", borderTop: "1px solid #e5e7eb" }}>
                <td style={{ padding: "4px 8px", fontWeight: 700, color: "#6b7280", fontSize: 10 }}>Total</td>
                <td style={{ padding: "4px 8px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, color }}>{vs.totalVol.toLocaleString("id-ID")}</td>
                <td style={{ padding: "4px 8px", textAlign: "right", color: "#6b7280" }}>{vs.totalDays}</td>
                <td style={{ padding: "4px 8px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, color: "#374151" }}>{vs.avgDaily.toLocaleString("id-ID")}</td>
              </tr>
            </tfoot>
          </table>
        )}

        {/* Harian */}
        {tab === "daily" && (
          <table style={{ width: "100%", fontSize: 10, borderCollapse: "collapse" }}>
            <thead style={{ background: "#f9fafb", position: "sticky", top: 0 }}>
              <tr>
                {["Tanggal","Hari","Volume"].map((h,i) => (
                  <th key={h} style={{ padding: "4px 8px", textAlign: i===2?"right":"left", fontWeight: 700, color: "#9ca3af", borderBottom: "1px solid #e5e7eb", fontFamily: "'Inter',sans-serif" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vs.dayArr.map(d => (
                <tr key={d.key} style={{ borderBottom: "1px solid #f9fafb" }}>
                  <td style={{ padding: "4px 8px", fontFamily: "'JetBrains Mono',monospace", color: "#374151", fontSize: 10 }}>{d.key}</td>
                  <td style={{ padding: "4px 8px", color: "#9ca3af", fontWeight: 600 }}>{d.dow}</td>
                  <td style={{ padding: "4px 8px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", color, fontWeight: 700 }}>{d.vol.toLocaleString("id-ID")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Per Interval */}
        {tab === "interval" && vs.hasIv && (
          <table style={{ width: "100%", fontSize: 10, borderCollapse: "collapse" }}>
            <thead style={{ background: "#f9fafb", position: "sticky", top: 0 }}>
              <tr>
                {["Interval","Avg Volume","Profile"].map((h,i) => (
                  <th key={h} style={{ padding: "4px 8px", textAlign: i===1?"right":"left", fontWeight: 700, color: "#9ca3af", borderBottom: "1px solid #e5e7eb", fontFamily: "'Inter',sans-serif" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vs.ivArr.map(iv => (
                <tr key={iv.time} style={{ borderBottom: "1px solid #f9fafb", background: iv.pct === 100 ? `${color}06` : "transparent" }}>
                  <td style={{ padding: "4px 8px", fontFamily: "'JetBrains Mono',monospace", color: iv.pct === 100 ? color : "#374151", fontWeight: iv.pct === 100 ? 700 : 400, fontSize: 10 }}>{iv.time}{iv.pct === 100 ? " ▲" : ""}</td>
                  <td style={{ padding: "4px 8px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", color, fontWeight: 700 }}>{iv.avg.toLocaleString("id-ID")}</td>
                  <td style={{ padding: "4px 8px", minWidth: 100 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <div style={{ flex: 1, height: 4, background: "#f3f4f6", borderRadius: 99, overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${iv.pct}%`, background: color, borderRadius: 99, opacity: 0.4 + iv.pct * 0.006 }} />
                      </div>
                      <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 9, color: "#9ca3af", width: 28, textAlign: "right" }}>{iv.pct}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function VolumeModal({ channel, value, onSave, onClose }) {
  const [tab,         setTab]         = useState("upload");
  const [intervalMin, setIntervalMin] = useState(value?.intervalMin ?? 60);
  const [histMonths,  setHistMonths]  = useState(value?.histMonths  ?? []);
  const [addYM,       setAddYM]       = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [addVol,      setAddVol]      = useState("");
  const [fileName,    setFileName]    = useState(value?.fileName    ?? "");
  const [parseRows,   setParseRows]   = useState(value?.parseRows   ?? []);
  const [parseErr,    setParseErr]    = useState(null);
  const [tmplInterval, setTmplInterval] = useState(60);
  const [summaryTab, setSummaryTab] = useState("monthly");
  const fileRef = useRef();

  const sorted = [...histMonths].sort((a, b) => a.key.localeCompare(b.key));

  const volSummary = useMemo(() => {
    if (!parseRows.length) return null;
    const MONTHS_ID = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
    const DAYS_ID   = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
    const monthly = {}, daily = {}, iTotal = {}, iDates = {};
    parseRows.forEach(r => {
      // Support both { date, time, volume } AND { datetime, volume } formats
      // Interval CSV upload creates { datetime: Date, volume } — we normalise here.
      let nd, timeStr;
      if (r.date) {
        nd = r.date;
        const m = nd.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (m) nd = `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
        timeStr = r.time ?? null;
      } else if (r.datetime) {
        // Convert datetime (Date object or timestamp/string) to YYYY-MM-DD + HH:mm
        let dt = null;
        try {
          if (typeof r.datetime === 'number')              dt = new Date(r.datetime);
          else if (typeof r.datetime?.getTime === 'function') dt = r.datetime;
          else if (typeof r.datetime === 'string')         dt = new Date(r.datetime);
        } catch { dt = null; }
        if (!dt || isNaN(dt.getTime())) return;
        nd = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
        timeStr = `${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;
      } else return;

      const mk = nd.substring(0, 7);
      monthly[mk] = (monthly[mk] || 0) + r.volume;
      daily[nd]   = (daily[nd]   || 0) + r.volume;
      if (timeStr) {
        const tk = timeStr.substring(0, 5);
        iTotal[tk] = (iTotal[tk] || 0) + r.volume;
        if (!iDates[tk]) iDates[tk] = new Set();
        iDates[tk].add(nd);
      }
    });
    const totalVol  = parseRows.reduce((s, r) => s + r.volume, 0);
    const totalDays = Object.keys(daily).length;
    const avgDaily  = totalDays > 0 ? Math.round(totalVol / totalDays) : 0;
    const monthArr  = Object.entries(monthly).sort(([a],[b]) => a.localeCompare(b)).map(([key, vol]) => {
      const [y, mo] = key.split('-');
      const days = Object.keys(daily).filter(d => d.startsWith(key)).length;
      return { key, label: `${MONTHS_ID[+mo-1]} ${y}`, vol, days, avgDay: days ? Math.round(vol/days) : 0 };
    });
    const dayArr = Object.entries(daily).sort(([a],[b]) => a.localeCompare(b)).map(([key, vol]) => {
      const d = new Date(key + 'T00:00:00');
      return { key, dow: isNaN(d.getTime()) ? '' : DAYS_ID[d.getDay()], vol };
    });
    const hasIv = Object.keys(iTotal).length > 0;
    const ivArr = hasIv
      ? Object.entries(iTotal).sort(([a],[b]) => a.localeCompare(b)).map(([time, tot]) => {
          const n = iDates[time]?.size || 1;
          return { time, avg: Math.round(tot / n), tot };
        })
      : [];
    const peakAvg = ivArr.length ? Math.max(...ivArr.map(r => r.avg)) : 1;
    return {
      totalVol, totalDays, avgDaily, monthArr, dayArr, hasIv,
      ivArr: ivArr.map(r => ({ ...r, pct: +(r.avg / peakAvg * 100).toFixed(0) })),
    };
  }, [parseRows]);

  function handleFile(file) {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const text  = e.target.result;
        const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
        if (lines.length < 2) { setParseErr("File terlalu sedikit baris"); return; }
        const delimiters = [";", ",", "\t"];
        const delim = delimiters.find(d => lines[0].split(d).length >= 2) ?? ",";
        const firstCell = lines[0].split(delim)[0].trim().toLowerCase();

        // ── Parse CSV → { datetime: Date, volume: number } ──────
        // PENTING: key HARUS 'datetime' (bukan 'date'/'time')
        // agar VolumeDistributionPreview bisa membaca data aktual

        // Pivot format: "Dates" sebagai baris pertama
        if (firstCell === "dates") {
          const dateCols = lines[0].split(delim).slice(1).map(s => s.trim());
          // Parse tanggal kolom menjadi Date objects
          const dateObjs = dateCols.map(ds => {
            const mDD = ds.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
            if (mDD) return new Date(parseInt(mDD[3]), parseInt(mDD[2])-1, parseInt(mDD[1]));
            const d = new Date(ds);
            return isNaN(d.getTime()) ? null : d;
          });
          const rows = [];
          for (let i = 3; i < lines.length; i++) {
            const cols = lines[i].split(delim).map(s => s.trim());
            const mT = cols[0].match(/^(\d{1,2}):(\d{2})/);
            if (!mT) continue;
            const h = parseInt(mT[1]), mn = parseInt(mT[2]);
            for (let j = 1; j < cols.length && j - 1 < dateObjs.length; j++) {
              const vol = parseFloat(cols[j].replace(/[^\d.-]/g, ''));
              const baseDate = dateObjs[j - 1];
              if (isNaN(vol) || !baseDate) continue;
              // Buat Date object baru dengan jam yang benar (local time)
              const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), h, mn, 0, 0);
              rows.push({ datetime: dt, volume: vol });
            }
          }
          setParseRows(rows); setParseErr(null);
        } else {
          // Long format: detect datetime/date+time columns
          const header = lines[0].split(delim).map(h => h.trim().toLowerCase());
          const volIdx = header.findIndex(h => h.includes("volume") || h.includes("vol") || h.includes("contact") || h.includes("call"));
          if (volIdx === -1) { setParseErr("Kolom volume tidak ditemukan"); return; }
          const dtIdx  = header.findIndex(h => h.includes("datetime") || h.includes("date_time"));
          const dIdx   = header.findIndex(h => h.includes("date") || h.includes("tanggal"));
          const tIdx   = header.findIndex(h => h.includes("time") || h.includes("jam") || h.includes("waktu"));
          const rows = [];
          for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(delim);
            const vol  = parseFloat((cols[volIdx] ?? '').replace(/[^\d.-]/g, ''));
            if (isNaN(vol)) continue;
            let dt = null;
            try {
              if (dtIdx !== -1) dt = new Date((cols[dtIdx] ?? '').replace(' ', 'T'));
              else if (dIdx !== -1 && tIdx !== -1) dt = new Date(`${cols[dIdx].trim()}T${cols[tIdx].trim()}`);
              else if (dIdx !== -1) dt = new Date(cols[dIdx].trim());
              else dt = new Date((cols[0] ?? '').replace(' ', 'T'));
            } catch { dt = null; }
            if (!dt || isNaN(dt.getTime())) continue;
            rows.push({ datetime: dt, volume: vol });
          }
          setParseRows(rows); setParseErr(null);
        }
      } catch (err) { setParseErr("Gagal membaca file: " + err.message); }
    };
    reader.readAsText(file);
  }

  function save() {
    // Deklarasi savedVolSummary di atas agar bisa dipakai di bawah
    const savedVolSummary = (tab === "upload" && volSummary) ? volSummary : null;
    const uploadedMonths  = savedVolSummary?.monthArr?.length >= 1
      ? savedVolSummary.monthArr.map(m => ({ key: m.key, label: m.label, volume: m.vol }))
      : null;

    let summary = null;
    if (tab === "upload" && parseRows.length) {
      const nMonths = savedVolSummary?.monthArr?.length ?? 0;
      summary = nMonths >= 1
        ? `${parseRows.length} baris · ${nMonths} bulan forecast dari ${fileName}`
        : `${parseRows.length} baris dari ${fileName}`;
    } else if (tab === "monthly" && sorted.length) {
      const total = sorted.reduce((s, r) => s + r.volume, 0);
      summary = `${sorted.length} bulan forecast · total ${total.toLocaleString("id-ID")} kontak`;
    }

    onSave({ tab, intervalMin, histMonths, fileName, parseRows, summary,
      volSummary: savedVolSummary, uploadedMonths });
  }

  function clearUpload() {
    setParseRows([]);
    setFileName("");
    setParseErr(null);
  }

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={onClose}>
      <div style={{ background: "#fff", borderRadius: 18, width: "100%", maxWidth: 640, maxHeight: "90vh", display: "flex", flexDirection: "column", boxShadow: "0 24px 64px rgba(0,0,0,0.25)", overflow: "hidden" }} onClick={e => e.stopPropagation()}>

        {/* Modal header */}
        <div style={{ padding: "16px 20px", background: `${channel.color}08`, borderBottom: `3px solid ${channel.color}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontFamily: "'Inter',sans-serif", fontWeight: 800, fontSize: 16, color: "#1a1a1a" }}>
              {channel.icon} {channel.label} — Total Volume
            </div>
            <div style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>Input forecast volume interaksi per bulan</div>
          </div>
          <button onClick={onClose} style={{ width: 30, height: 30, borderRadius: "50%", border: "1px solid #e5e7eb", background: "#fff", cursor: "pointer", fontSize: 16, color: "#9ca3af", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
        </div>

        {/* Tabs — tanpa Input Manual */}
        <div style={{ display: "flex", borderBottom: "1px solid #e5e7eb", background: "#fafafa" }}>
          {[
            { id: "upload",  icon: "📂", label: "Upload File CSV" },
            { id: "monthly", icon: "📅", label: "Forecast Volume Bulanan" },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ flex: 1, padding: "13px 8px", border: "none", borderBottom: `2.5px solid ${tab === t.id ? channel.color : "transparent"}`, background: "transparent", color: tab === t.id ? channel.color : "#9ca3af", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif", transition: "all .15s" }}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div style={{ flex: 1, overflowY: "auto", padding: 20 }}>

          {/* ── Upload File CSV ── */}
          {tab === "upload" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

              {/* Template download section */}
              <div style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 12, padding: "14px 16px" }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: "#374151", marginBottom: 10 }}>
                  📥 Download Template CSV
                </div>
                {/* Format A: Pivot */}
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>
                    Format A — Pivot / Wide <span style={{ fontSize: 10, color: channel.color, fontWeight: 700 }}>(Recommended)</span>
                  </div>
                  <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: "#6b7280", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "8px 10px", marginBottom: 8, lineHeight: 1.8 }}>
                    Dates;01/05/2026;02/05/2026;...<br/>
                    Days;Fri;Sat;...<br/>
                    Total Volume;2461;2257;...<br/>
                    00:00 - 1:00;714;714;...<br/>
                    01:00 - 2:00;510;408;...
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={{ fontSize: 11, color: "#9ca3af" }}>Interval:</span>
                    {[15, 30, 60].map(iv => (
                      <button key={iv} onClick={() => setTmplInterval(iv)}
                        style={{ padding: "4px 12px", borderRadius: 99, border: `1px solid ${tmplInterval === iv ? channel.color : "#e5e7eb"}`, background: tmplInterval === iv ? `${channel.color}10` : "#fff", color: tmplInterval === iv ? channel.color : "#6b7280", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                        {iv} menit
                      </button>
                    ))}
                    <button onClick={() => dlCSV(genTemplatePivot(tmplInterval), `template_volume_pivot_${tmplInterval}m.csv`)}
                      style={{ marginLeft: "auto", padding: "6px 14px", borderRadius: 8, border: `1px solid ${channel.color}`, background: `${channel.color}10`, color: channel.color, fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif", display: "flex", alignItems: "center", gap: 5 }}>
                      ↓ Download
                    </button>
                  </div>
                </div>

                <div style={{ borderTop: "1px solid #f3f4f6", paddingTop: 10 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>Format B — Long (satu baris per interval)</div>
                  <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: "#6b7280", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "8px 10px", marginBottom: 8, lineHeight: 1.8 }}>
                    Date,Time,Volume<br/>
                    2026-05-01,00:00,714<br/>
                    2026-05-01,01:00,510
                  </div>
                  <button onClick={() => dlCSV(genTemplateLong(), "template_volume_long.csv")}
                    style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid #e5e7eb", background: "#fff", color: "#6b7280", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
                    ↓ Download Template Long
                  </button>
                </div>
              </div>

              {/* Drop zone */}
              <div
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); }}
                onClick={() => fileRef.current?.click()}
                style={{ border: `2px dashed ${parseRows.length ? channel.color : "#d1d5db"}`, borderRadius: 14, padding: "24px 20px", textAlign: "center", cursor: "pointer", background: parseRows.length ? `${channel.color}05` : "#fafafa", transition: "all .2s" }}>
                <input ref={fileRef} type="file" accept=".csv,.txt,.xlsx" style={{ display: "none" }} onChange={e => handleFile(e.target.files[0])} />
                {parseRows.length ? (
                  <>
                    <div style={{ fontSize: 28, marginBottom: 8 }}>✅</div>
                    <div style={{ fontWeight: 700, color: channel.color, marginBottom: 4, fontSize: 14 }}>{fileName}</div>
                    <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 6 }}>{parseRows.length} baris terdeteksi — klik untuk ganti file</div>
                    <button onClick={e => { e.stopPropagation(); clearUpload(); }}
                      style={{ padding: "4px 14px", border: "1px solid #fecaca", borderRadius: 7, background: "#fef2f2", color: "#b91c1c", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
                      ✕ Hapus & Upload Ulang
                    </button>
                  </>
                ) : (
                  <>
                    <div style={{ fontSize: 36, marginBottom: 10 }}>📂</div>
                    <div style={{ fontWeight: 700, color: "#374151", marginBottom: 4, fontSize: 14 }}>Drop file CSV di sini atau klik untuk browse</div>
                    <div style={{ fontSize: 12, color: "#9ca3af" }}>Format pivot atau long · separator ; , atau tab · max pivot 31 hari</div>
                  </>
                )}
              </div>

              {parseErr && (
                <div style={{ padding: "10px 14px", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, fontSize: 12, color: "#b91c1c", fontWeight: 500 }}>
                  ⚠️ {parseErr}
                </div>
              )}

              {/* Preview table */}
              {parseRows.length > 0 && (
                <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden" }}>
                  <div style={{ padding: "8px 14px", background: "#f9fafb", borderBottom: "1px solid #e5e7eb", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#374151" }}>Preview Data</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 11, color: "#9ca3af" }}>{parseRows.length} baris total</span>
                      <button onClick={clearUpload}
                        style={{ padding: "2px 10px", border: "1px solid #fecaca", borderRadius: 6, background: "#fef2f2", color: "#b91c1c", fontSize: 10, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
                        ✕ Hapus Data
                      </button>
                    </div>
                  </div>
                  <div style={{ maxHeight: 180, overflowY: "auto" }}>
                    <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
                      <thead style={{ background: "#f9fafb", position: "sticky", top: 0 }}>
                        <tr>
                          {["Tanggal / Waktu", "Volume"].map(h => (
                            <th key={h} style={{ padding: "7px 14px", textAlign: "left", fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 700, color: "#9ca3af", borderBottom: "1px solid #e5e7eb" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {parseRows.slice(0, 30).map((r, i) => (
                          <tr key={i} style={{ borderBottom: "1px solid #f3f4f6" }}>
                            <td style={{ padding: "6px 14px", fontFamily: "'JetBrains Mono',monospace", color: "#374151", fontSize: 12 }}>{r.date} {r.time ?? ""}</td>
                            <td style={{ padding: "6px 14px", fontFamily: "'JetBrains Mono',monospace", color: channel.color, fontWeight: 700, fontSize: 12 }}>{r.volume.toLocaleString("id-ID")}</td>
                          </tr>
                        ))}
                        {parseRows.length > 30 && (
                          <tr><td colSpan={2} style={{ padding: "6px 14px", fontSize: 11, color: "#9ca3af", fontStyle: "italic" }}>... dan {parseRows.length - 30} baris lainnya</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ── Volume Summary ── */}
              {volSummary && (
                <div style={{ border: `1px solid ${channel.color}30`, borderRadius: 10, overflow: "hidden" }}>

                  {/* Summary header + KPI chips */}
                  <div style={{ padding: "10px 14px", background: `${channel.color}08`, borderBottom: "1px solid #e5e7eb", display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: channel.color, fontFamily: "'Inter',sans-serif" }}>📊 Ringkasan Volume</span>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      {[
                        { label: "Total Volume",   val: volSummary.totalVol.toLocaleString("id-ID") },
                        { label: "Total Hari",     val: volSummary.totalDays },
                        { label: "Avg / Hari",     val: volSummary.avgDaily.toLocaleString("id-ID") },
                        ...(volSummary.hasIv ? [{ label: "Total Interval", val: volSummary.ivArr.length }] : []),
                      ].map(k => (
                        <div key={k.label} style={{ background: "#fff", border: `1px solid ${channel.color}20`, borderRadius: 8, padding: "4px 10px", textAlign: "center" }}>
                          <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 13, fontWeight: 700, color: channel.color, lineHeight: 1 }}>{k.val}</div>
                          <div style={{ fontSize: 9, color: "#9ca3af", marginTop: 2, textTransform: "uppercase", letterSpacing: .3 }}>{k.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Sub-tabs */}
                  <div style={{ display: "flex", borderBottom: "1px solid #f3f4f6", background: "#fafafa" }}>
                    {[
                      { id: "monthly",  label: "Bulanan"       },
                      { id: "daily",    label: "Harian"        },
                      ...(volSummary.hasIv ? [{ id: "interval", label: "Per Interval" }] : []),
                    ].map(t => (
                      <button key={t.id} onClick={() => setSummaryTab(t.id)}
                        style={{ padding: "7px 14px", border: "none", borderBottom: `2px solid ${summaryTab === t.id ? channel.color : "transparent"}`, background: "transparent", color: summaryTab === t.id ? channel.color : "#9ca3af", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif", transition: "all .12s" }}>
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {/* Sub-tab content */}
                  <div style={{ maxHeight: 240, overflowY: "auto" }}>

                    {/* Bulanan */}
                    {summaryTab === "monthly" && (
                      <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
                        <thead style={{ background: "#f9fafb", position: "sticky", top: 0 }}>
                          <tr>
                            {["Bulan","Total Volume","Hari Data","Avg / Hari"].map((h, i) => (
                              <th key={h} style={{ padding: "6px 12px", textAlign: i === 0 ? "left" : "right", fontSize: 10, fontWeight: 700, color: "#9ca3af", borderBottom: "1px solid #e5e7eb", fontFamily: "'Inter',sans-serif", textTransform: "uppercase", letterSpacing: .3 }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {volSummary.monthArr.map(m => (
                            <tr key={m.key} style={{ borderBottom: "1px solid #f3f4f6" }}>
                              <td style={{ padding: "7px 12px", fontWeight: 600, color: "#374151" }}>{m.label}</td>
                              <td style={{ padding: "7px 12px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", color: channel.color, fontWeight: 700 }}>{m.vol.toLocaleString("id-ID")}</td>
                              <td style={{ padding: "7px 12px", textAlign: "right", color: "#6b7280" }}>{m.days}</td>
                              <td style={{ padding: "7px 12px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", color: "#374151", fontWeight: 600 }}>{m.avgDay.toLocaleString("id-ID")}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr style={{ background: "#f9fafb", borderTop: "2px solid #e5e7eb" }}>
                            <td style={{ padding: "6px 12px", fontWeight: 700, fontSize: 11, color: "#6b7280" }}>Total {volSummary.monthArr.length} bulan</td>
                            <td style={{ padding: "6px 12px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, color: channel.color }}>{volSummary.totalVol.toLocaleString("id-ID")}</td>
                            <td style={{ padding: "6px 12px", textAlign: "right", color: "#6b7280" }}>{volSummary.totalDays}</td>
                            <td style={{ padding: "6px 12px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, color: "#374151" }}>{volSummary.avgDaily.toLocaleString("id-ID")}</td>
                          </tr>
                        </tfoot>
                      </table>
                    )}

                    {/* Harian */}
                    {summaryTab === "daily" && (
                      <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
                        <thead style={{ background: "#f9fafb", position: "sticky", top: 0 }}>
                          <tr>
                            {["Tanggal","Hari","Volume"].map((h, i) => (
                              <th key={h} style={{ padding: "6px 12px", textAlign: i === 2 ? "right" : "left", fontSize: 10, fontWeight: 700, color: "#9ca3af", borderBottom: "1px solid #e5e7eb", fontFamily: "'Inter',sans-serif", textTransform: "uppercase", letterSpacing: .3 }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {volSummary.dayArr.map(d => (
                            <tr key={d.key} style={{ borderBottom: "1px solid #f3f4f6" }}>
                              <td style={{ padding: "6px 12px", fontFamily: "'JetBrains Mono',monospace", color: "#374151", fontSize: 11 }}>{d.key}</td>
                              <td style={{ padding: "6px 12px", fontSize: 11, color: "#9ca3af", fontWeight: 600 }}>{d.dow}</td>
                              <td style={{ padding: "6px 12px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", color: channel.color, fontWeight: 700 }}>{d.vol.toLocaleString("id-ID")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {/* Per Interval */}
                    {summaryTab === "interval" && volSummary.hasIv && (
                      <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
                        <thead style={{ background: "#f9fafb", position: "sticky", top: 0 }}>
                          <tr>
                            {["Interval","Avg Volume","Profile Peak"].map((h, i) => (
                              <th key={h} style={{ padding: "6px 12px", textAlign: i === 1 ? "right" : "left", fontSize: 10, fontWeight: 700, color: "#9ca3af", borderBottom: "1px solid #e5e7eb", fontFamily: "'Inter',sans-serif", textTransform: "uppercase", letterSpacing: .3 }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {volSummary.ivArr.map(iv => (
                            <tr key={iv.time} style={{ borderBottom: "1px solid #f3f4f6", background: iv.pct === 100 ? `${channel.color}06` : "transparent" }}>
                              <td style={{ padding: "5px 12px", fontFamily: "'JetBrains Mono',monospace", color: iv.pct === 100 ? channel.color : "#374151", fontSize: 11, fontWeight: iv.pct === 100 ? 700 : 400 }}>{iv.time}{iv.pct === 100 ? " ▲" : ""}</td>
                              <td style={{ padding: "5px 12px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", color: channel.color, fontWeight: 700 }}>{iv.avg.toLocaleString("id-ID")}</td>
                              <td style={{ padding: "5px 12px", minWidth: 120 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                  <div style={{ flex: 1, height: 6, background: "#f3f4f6", borderRadius: 99, overflow: "hidden" }}>
                                    <div style={{ height: "100%", width: `${iv.pct}%`, background: channel.color, borderRadius: 99, opacity: 0.4 + iv.pct * 0.006 }} />
                                  </div>
                                  <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 9, color: "#9ca3af", width: 28, textAlign: "right" }}>{iv.pct}%</span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Forecast Volume Bulanan ── */}
          {tab === "monthly" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
                <div>
                  <label style={lbl}>Bulan</label>
                  <input type="month" value={addYM} onChange={e => setAddYM(e.target.value)} style={{ ...inpStyle, width: 150 }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={lbl}>Volume</label>
                  <input type="number" min={0} value={addVol} onChange={e => setAddVol(e.target.value)}
                    placeholder="jumlah kontak" style={inpStyle}
                    onKeyDown={e => {
                      if (e.key === "Enter" && addVol) {
                        setHistMonths(prev => {
                          const exists = prev.find(m => m.key === addYM);
                          const row = { key: addYM, label: ymLabel(addYM), volume: +addVol };
                          return exists ? prev.map(m => m.key === addYM ? row : m) : [...prev, row];
                        });
                        setAddVol("");
                        setAddYM(prev => addMonths(prev, 1));
                      }
                    }}
                  />
                </div>
                <button
                  disabled={!addVol}
                  onClick={() => {
                    if (!addVol) return;
                    setHistMonths(prev => {
                      const exists = prev.find(m => m.key === addYM);
                      const row = { key: addYM, label: ymLabel(addYM), volume: +addVol };
                      return exists ? prev.map(m => m.key === addYM ? row : m) : [...prev, row];
                    });
                    setAddVol("");
                    setAddYM(prev => addMonths(prev, 1));
                  }}
                  style={{ padding: "8px 16px", background: channel.color, border: "none", borderRadius: 8, color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", opacity: addVol ? 1 : 0.4, height: 36, alignSelf: "flex-end" }}>
                  + Tambah
                </button>
                {sorted.length > 0 && (
                  <button onClick={() => setHistMonths([])} style={{ padding: "8px 12px", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, color: "#9ca3af", fontSize: 11, cursor: "pointer", height: 36, alignSelf: "flex-end" }}>Clear</button>
                )}
              </div>

              {sorted.length === 0 ? (
                <div style={{ padding: "32px", textAlign: "center", color: "#9ca3af", fontSize: 12 }}>
                  Belum ada data. Tambahkan forecast volume per bulan di atas (Enter untuk lanjut).
                </div>
              ) : (
                <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden" }}>
                  <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
                    <thead style={{ background: "#f9fafb" }}>
                      <tr>
                        {["Bulan", "Volume", "MoM", ""].map(h => (
                          <th key={h} style={{ padding: "8px 12px", textAlign: h === "Volume" || h === "MoM" ? "right" : "left", fontFamily: "Manrope,sans-serif", fontSize: 11, fontWeight: 600, color: "#9ca3af", borderBottom: "1px solid #e5e7eb" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sorted.map((m, i) => {
                        const prev = sorted[i - 1];
                        const mom  = prev && prev.volume > 0 ? ((m.volume - prev.volume) / prev.volume * 100) : null;
                        return (
                          <tr key={m.key} style={{ borderBottom: "1px solid #f3f4f6" }}>
                            <td style={{ padding: "8px 12px", fontWeight: 600, color: "#374151" }}>{m.label}</td>
                            <td style={{ padding: "8px 12px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", color: channel.color, fontWeight: 700 }}>{m.volume.toLocaleString("id-ID")}</td>
                            <td style={{ padding: "8px 12px", textAlign: "right", fontSize: 11, color: mom == null ? "#d1d5db" : mom > 0 ? "#15803d" : "#b91c1c" }}>
                              {mom == null ? "—" : (mom > 0 ? "+" : "") + mom.toFixed(1) + "%"}
                            </td>
                            <td style={{ padding: "8px 12px", textAlign: "right" }}>
                              <button onClick={() => setHistMonths(prev => prev.filter(x => x.key !== m.key))} style={{ background: "none", border: "none", color: "#d1d5db", cursor: "pointer", fontSize: 16 }}>×</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: "#f9fafb", borderTop: "2px solid #e5e7eb" }}>
                        <td style={{ padding: "8px 12px", fontWeight: 700, fontSize: 11, color: "#6b7280" }}>Total {sorted.length} bulan</td>
                        <td style={{ padding: "8px 12px", textAlign: "right", fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, color: channel.color }}>
                          {sorted.reduce((s, m) => s + m.volume, 0).toLocaleString("id-ID")}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal footer */}
        <div style={{ padding: "14px 20px", borderTop: "1px solid #e5e7eb", display: "flex", gap: 10, justifyContent: "flex-end", background: "#fafafa" }}>
          <button onClick={onClose} style={{ padding: "9px 18px", borderRadius: 9, border: "1px solid #e5e7eb", background: "#fff", color: "#6b7280", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>Batalkan</button>
          <button onClick={save} style={{ padding: "9px 20px", borderRadius: 9, border: `1px solid ${channel.color}50`, background: `${channel.color}12`, color: channel.color, fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>✓ Simpan Volume</button>
        </div>
      </div>
    </div>
  );
}

// ── Shared input styles ───────────────────────────────────────
// Shared input style — used inside cells and modals
const inpStyle = {
  width: "100%", border: "1.5px solid #e5e7eb", borderRadius: 9,
  padding: "8px 10px", fontSize: 13, fontFamily: "'Inter',sans-serif", fontWeight: 500,
  background: "#f9fafb", outline: "none", color: "#1a1a1a", boxSizing: "border-box",
  transition: "border-color .2s",
};
// Label above input fields (in modals)
const lbl = { fontSize: 12, fontWeight: 700, color: "#374151", display: "block", marginBottom: 6, fontFamily: "'Inter',sans-serif" };

// ── Structured cell renderer ──────────────────────────────────
// ── Helper: deteksi apakah volume berasal dari CSV interval upload ───────
// Jika true → distribusi & tanggal kembar tidak relevan karena data interval sudah ada
function hasIntervalUpload(volumeData) {
  if (!volumeData) return false;
  return (volumeData.tab === 'upload' && (volumeData.parseRows?.length > 0 || volumeData.heatmap != null))
    || (volumeData.uploadedMonths?.length > 0 && volumeData.parseRows?.length > 0);
}

// ── Weekly Factor Input — local state agar decimal bisa diketik ──
function WeeklyInput({ value, disabled, accentColor, onChange }) {
  const [local, setLocal] = React.useState(String(value ?? 1));
  // Sync dari luar jika value berubah signifikan (mis. setelah normalize)
  React.useEffect(() => {
    const ext = +(value ?? 1).toFixed(2);
    const cur = parseFloat(local);
    if (Math.abs(ext - cur) > 0.001) setLocal(String(ext));
  }, [value]);

  return (
    <input
      type="text" inputMode="decimal"
      value={local}
      disabled={disabled}
      onChange={e => {
        const s = e.target.value.replace(',', '.');  // handle comma separator
        setLocal(s);
        const v = parseFloat(s);
        if (!isNaN(v)) onChange(Math.max(0, v));
      }}
      onBlur={e => {
        // Normalize display on blur
        const v = parseFloat(local.replace(',', '.'));
        const safe = isNaN(v) ? 1.0 : Math.max(0, +v.toFixed(2));
        setLocal(String(safe));
        onChange(safe);
      }}
      style={{ width:"100%", padding:"4px", borderRadius:6,
        border: `1.5px solid ${disabled ? '#f3f4f6' : '#e5e7eb'}`,
        background: disabled ? '#f9fafb' : '#fff',
        textAlign:"center", fontSize:10,
        fontFamily:"'JetBrains Mono',monospace",
        color: disabled ? '#d1d5db' : '#374151',
        outline: 'none',
        ':focus': { borderColor: accentColor } }}
    />
  );
}

// ── Weekly Factor Interactive Editor ─────────────────────────
function WeeklyFactorEditor({ value, dowEnabled, onChange, accentColor }) {
  const DOW_LABELS = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
  const [dragging, setDragging] = React.useState(null);
  const [hovering, setHovering] = React.useState(null);

  const vals = React.useMemo(() =>
    value?.length === 7 ? value : Array(7).fill(1.0),
    [value]
  );

  const maxVal = Math.max(...vals.filter((_, i) => dowEnabled?.[i] !== false), 1.1);
  const peakIdx = vals.reduce((best, v, i) => {
    if (dowEnabled?.[i] === false) return best;
    return v > (vals[best] ?? -Infinity) ? i : best;
  }, 0);

  const updateIdx = React.useCallback((idx, newVal) => {
    const next = [...vals];
    next[idx] = Math.max(0, +newVal.toFixed(2));
    onChange(next);
  }, [vals, onChange]);

  // Drag logic
  React.useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const dy  = dragging.startY - clientY;  // up = increase
      const sensitivity = 0.005;              // factor per pixel
      const newVal = Math.max(0, dragging.startVal + dy * sensitivity);
      updateIdx(dragging.idx, newVal);
    };
    const onUp = () => setDragging(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup',   onUp);
    window.addEventListener('touchmove', onMove, {passive:false});
    window.addEventListener('touchend',  onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup',   onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend',  onUp);
    };
  }, [dragging, updateIdx]);

  // Reset all to 1.0
  const resetFlat = () => onChange(Array(7).fill(1.0));

  // Normalize so average of enabled days = 1.0
  const normalizeAvg = () => {
    const enabledVals = vals.filter((_, i) => dowEnabled?.[i] !== false);
    if (!enabledVals.length) return;
    const avg = enabledVals.reduce((s, v) => s + v, 0) / enabledVals.length;
    if (avg === 0) return;
    onChange(vals.map((v, i) => dowEnabled?.[i] === false ? v : +(v / avg).toFixed(2)));
  };

  return (
    <div style={{ userSelect:'none' }}>
      {/* Toolbar */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:5 }}>
        <div style={{ fontFamily:"'Inter',sans-serif", fontSize:8.5, color:'#6b7280' }}>
          ↕ Drag bar · Scroll untuk fine-tune
        </div>
        <div style={{ display:'flex', gap:4 }}>
          <button onClick={resetFlat}
            style={{ padding:'2px 8px', borderRadius:5, border:'1px solid #e5e7eb',
              background:'#fff', fontSize:8, cursor:'pointer',
              fontFamily:"'Inter',sans-serif", color:'#6b7280' }}>
            Reset 1.0×
          </button>
          <button onClick={normalizeAvg}
            style={{ padding:'2px 8px', borderRadius:5,
              border:`1px solid ${accentColor}40`,
              background:`${accentColor}10`, fontSize:8, cursor:'pointer',
              fontFamily:"'Inter',sans-serif", color:accentColor, fontWeight:700 }}>
            Rata-kan avg=1.0
          </button>
        </div>
      </div>

      {/* Interactive bar chart */}
      <div style={{ display:'flex', gap:4, alignItems:'flex-end', height:80,
        background:'#f9fafb', borderRadius:8, padding:'8px 6px 0',
        border:'1px solid #f3f4f6', cursor:'ns-resize', position:'relative' }}>
        {/* Reference line at 1.0 */}
        <div style={{ position:'absolute', left:6, right:6,
          bottom: `${(1.0 / (maxVal * 1.1)) * 68}px`,
          borderTop:'1.5px dashed #d1d5db', pointerEvents:'none', zIndex:1 }} />
        <div style={{ position:'absolute', left:6,
          bottom: `${(1.0 / (maxVal * 1.1)) * 68 + 2}px`,
          fontSize:6, color:'#9ca3af', pointerEvents:'none',
          fontFamily:"'JetBrains Mono',monospace" }}>
          avg 1.0×
        </div>

        {vals.map((val, i) => {
          const enabled = dowEnabled?.[i] !== false;
          const isPeak  = i === peakIdx && enabled;
          const isHov   = hovering === i;
          const isDrag  = dragging?.idx === i;
          const barH    = enabled && maxVal > 0
            ? Math.max(3, Math.round((val / (maxVal * 1.1)) * 68)) : 3;

          return (
            <div key={i} style={{ flex:1, display:'flex', flexDirection:'column',
              alignItems:'center', justifyContent:'flex-end', height:'100%',
              cursor: enabled ? 'ns-resize' : 'default' }}
              onMouseDown={enabled ? (e) => { e.preventDefault(); setDragging({idx:i, startY:e.clientY, startVal:val}); } : undefined}
              onMouseEnter={() => setHovering(i)}
              onMouseLeave={() => setHovering(null)}
              onWheel={enabled ? (e) => { e.preventDefault(); updateIdx(i, val - e.deltaY * 0.001); } : undefined}
              title={enabled ? `${DOW_LABELS[i]}: ×${val.toFixed(2)}\n↕ Drag untuk adjust, scroll untuk fine-tune` : `${DOW_LABELS[i]}: non-ops`}>
              {(isHov || isDrag) && enabled && (
                <div style={{ fontSize:8, fontWeight:900,
                  color: isDrag ? accentColor : '#374151',
                  fontFamily:"'JetBrains Mono',monospace",
                  marginBottom:2, background:'#fff',
                  padding:'1px 4px', borderRadius:4,
                  border:`1px solid ${accentColor}40`,
                  boxShadow:'0 1px 4px rgba(0,0,0,0.1)', zIndex:2 }}>
                  ×{val.toFixed(2)}
                </div>
              )}
              <div style={{ width:'100%', height: barH,
                background: !enabled ? '#e5e7eb'
                  : isDrag ? accentColor
                  : isPeak ? `${accentColor}dd`
                  : isHov  ? `${accentColor}cc`
                  : val > 1.05 ? `${accentColor}99`
                  : val < 0.95 ? '#86efac'
                  : `${accentColor}55`,
                borderRadius:'4px 4px 0 0',
                transition: isDrag ? 'none' : 'height .08s, background .1s',
                boxShadow: isDrag || isPeak ? `0 0 8px ${accentColor}40` : 'none',
                border: isPeak ? `1.5px solid ${accentColor}` : 'none' }} />
            </div>
          );
        })}
      </div>

      {/* X-axis DOW labels */}
      <div style={{ display:'flex', gap:4, paddingLeft:6, paddingRight:6, marginTop:3 }}>
        {DOW_LABELS.map((lbl, i) => {
          const enabled = dowEnabled?.[i] !== false;
          const isPeak  = i === peakIdx && enabled;
          return (
            <div key={i} style={{ flex:1, textAlign:'center' }}>
              <div style={{ fontFamily:"'Inter',sans-serif", fontSize:9,
                color: !enabled ? '#d1d5db' : isPeak ? accentColor : '#6b7280',
                fontWeight: isPeak ? 800 : 500 }}>
                {lbl}
              </div>
              <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:7.5,
                color: !enabled ? '#e5e7eb' : isPeak ? accentColor : '#9ca3af',
                fontWeight: isPeak ? 800 : 400, marginTop:1 }}>
                {enabled ? `×${vals[i].toFixed(2)}` : '—'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Fine-tune inputs */}
      <details style={{ marginTop:6 }}>
        <summary style={{ fontFamily:"'Inter',sans-serif", fontSize:8.5,
          color:'#9ca3af', cursor:'pointer', listStyle:'none',
          display:'flex', alignItems:'center', gap:4 }}>
          <span>▼</span> Fine-tune angka per hari
        </summary>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:4, marginTop:6 }}>
          {DOW_LABELS.map((lbl, i) => (
            <div key={i} style={{ textAlign:'center' }}>
              <div style={{ fontFamily:"'Inter',sans-serif", fontSize:8.5,
                color: dowEnabled?.[i] !== false ? accentColor : '#d1d5db',
                fontWeight:700, marginBottom:3 }}>{lbl}</div>
              <WeeklyInput
                value={vals[i]}
                disabled={dowEnabled?.[i] === false}
                accentColor={accentColor}
                onChange={v => updateIdx(i, v)}
              />
            </div>
          ))}
        </div>
      </details>

      {/* Legend */}
      <div style={{ display:'flex', gap:10, marginTop:6, flexWrap:'wrap',
        fontFamily:"'Inter',sans-serif", fontSize:8, color:'#9ca3af' }}>
        <span><span style={{ display:'inline-block', width:8, height:8,
          background: accentColor, borderRadius:2, marginRight:3 }}/>Hari Puncak</span>
        <span><span style={{ display:'inline-block', width:8, height:8,
          background:`${accentColor}55`, borderRadius:2, marginRight:3 }}/>Di atas avg</span>
        <span><span style={{ display:'inline-block', width:8, height:8,
          background:'#86efac', borderRadius:2, marginRight:3 }}/>Di bawah avg</span>
        <span style={{ marginLeft:'auto' }}>--- = rata-rata (1.0×)</span>
      </div>
    </div>
  );
}

// ── Interactive Hourly Distribution Editor ────────────────────
// Drag bar up/down untuk adjust %, klik juga bisa
function CustomHourlyEditor({ value, opsStartH, opsEndH, onChange, accentColor }) {
  const [dragging, setDragging] = React.useState(null); // {idx, startY, startVal}
  const [hovering, setHovering] = React.useState(null);

  const isOps = (h) => h >= opsStartH && h < opsEndH;
  const opCount = opsEndH - opsStartH;
  const defVal  = opCount > 0 ? +(100 / opCount).toFixed(2) : 0;

  const vals = React.useMemo(() => {
    if (value?.length === 24) return value;
    return Array.from({length:24}, (_, h) => isOps(h) ? defVal : 0);
  }, [value, opsStartH, opsEndH]);

  const total   = vals.reduce((s, v) => s + v, 0);
  const maxVal  = Math.max(...vals.filter((_, h) => isOps(h)), 0.1);
  const nearTarget = Math.abs(total - 100) < 1;

  const updateIdx = React.useCallback((idx, newVal) => {
    const next = [...vals];
    next[idx] = Math.max(0, +newVal.toFixed(2));
    onChange(next);
  }, [vals, onChange]);

  // Drag logic
  React.useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const dy  = dragging.startY - clientY;       // +up = increase
      const sensitivity = 0.08;                    // % per pixel
      const newVal = Math.max(0, dragging.startVal + dy * sensitivity);
      updateIdx(dragging.idx, newVal);
    };
    const onUp = () => setDragging(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup',   onUp);
    window.addEventListener('touchmove', onMove, { passive:false });
    window.addEventListener('touchend',  onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup',   onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend',  onUp);
    };
  }, [dragging, updateIdx]);

  // Normalize to 100%
  const normalize = () => {
    const opsSum = vals.reduce((s, v, h) => s + (isOps(h) ? v : 0), 0);
    if (opsSum === 0) return;
    const factor = 100 / opsSum;
    onChange(vals.map((v, h) => isOps(h) ? +(v * factor).toFixed(2) : 0));
  };

  // Distribute equally across ops hours
  const distribute = () => {
    onChange(vals.map((_, h) => isOps(h) ? defVal : 0));
  };

  return (
    <div style={{ userSelect:'none' }}>
      {/* Toolbar */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center',
        marginBottom:6 }}>
        <div style={{ fontFamily:"'Inter',sans-serif", fontSize:9, color:'#6b7280' }}>
          ↕ Drag bar untuk adjust · Scroll untuk fine-tune
        </div>
        <div style={{ display:'flex', gap:4 }}>
          <button onClick={distribute}
            style={{ padding:'2px 8px', borderRadius:5, border:'1px solid #e5e7eb',
              background:'#fff', fontSize:8, cursor:'pointer', fontFamily:"'Inter',sans-serif",
              color:'#6b7280' }}>
            Rata merata
          </button>
          <button onClick={normalize}
            style={{ padding:'2px 8px', borderRadius:5,
              border:`1px solid ${nearTarget ? '#86efac' : accentColor}`,
              background: nearTarget ? '#f0fdf4' : `${accentColor}10`,
              fontSize:8, cursor:'pointer', fontFamily:"'Inter',sans-serif",
              color: nearTarget ? '#15803d' : accentColor, fontWeight:700 }}>
            Normalize ke 100%
          </button>
        </div>
      </div>

      {/* Interactive bar chart */}
      <div style={{ display:'flex', alignItems:'flex-end', height:72, gap:1.5,
        background:'#f9fafb', borderRadius:6, padding:'6px 4px 0',
        border:'1px solid #f3f4f6', cursor:'ns-resize' }}>
        {vals.map((val, h) => {
          const ops    = isOps(h);
          const isHov  = hovering === h;
          const isDrag = dragging?.idx === h;
          const barH   = ops && maxVal > 0 ? Math.max(2, Math.round((val / (maxVal * 1.15)) * 62)) : 0;
          return (
            <div key={h}
              onMouseDown={ops ? (e) => { e.preventDefault(); setDragging({idx:h, startY:e.clientY, startVal:val}); } : undefined}
              onMouseEnter={() => setHovering(h)}
              onMouseLeave={() => setHovering(null)}
              onWheel={ops ? (e) => { e.preventDefault(); updateIdx(h, val - e.deltaY * 0.01); } : undefined}
              style={{ flex:1, display:'flex', flexDirection:'column',
                alignItems:'center', justifyContent:'flex-end', height:'100%',
                cursor: ops ? 'ns-resize' : 'default' }}
              title={ops
                ? `${String(h).padStart(2,'0')}:00 — ${val.toFixed(1)}%\n↕ Drag untuk adjust`
                : `${String(h).padStart(2,'0')}:00 — di luar jam ops`}>
              {(isHov || isDrag) && ops && (
                <div style={{ fontSize:6.5, fontWeight:800, color: isDrag ? accentColor : '#374151',
                  fontFamily:"'JetBrains Mono',monospace", marginBottom:1, whiteSpace:'nowrap' }}>
                  {val.toFixed(1)}%
                </div>
              )}
              <div style={{ width:'100%', height: barH || (ops ? 1 : 0),
                background: !ops ? '#e5e7eb'
                  : isDrag ? accentColor
                  : isHov ? `${accentColor}cc`
                  : `${accentColor}80`,
                borderRadius:'2px 2px 0 0',
                transition: isDrag ? 'none' : 'height .05s, background .1s',
                boxShadow: isDrag ? `0 0 8px ${accentColor}50` : 'none' }} />
            </div>
          );
        })}
      </div>

      {/* X-axis labels — tampilkan setiap 3 jam */}
      <div style={{ display:'flex', gap:1.5, paddingLeft:4, paddingRight:4, marginTop:3 }}>
        {vals.map((_, h) => {
          const show = h % 3 === 0 || h === opsStartH || h === opsEndH;
          const isBound = h === opsStartH || h === opsEndH;
          return (
            <div key={h} style={{ flex:1, textAlign:'center',
              fontFamily:"'JetBrains Mono',monospace",
              fontSize: isBound ? 8 : 7,
              color: isBound ? accentColor : h % 6 === 0 ? '#6b7280' : '#bbb',
              fontWeight: isBound ? 800 : h % 6 === 0 ? 600 : 400,
              whiteSpace:'nowrap', overflow:'visible' }}>
              {show ? String(h).padStart(2,'0') : ''}
            </div>
          );
        })}
      </div>

      {/* Total indicator */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center',
        marginTop:5, padding:'4px 8px', borderRadius:6,
        background: nearTarget ? '#f0fdf4' : '#fef2f2',
        border: `1px solid ${nearTarget ? '#86efac' : '#fecaca'}` }}>
        <span style={{ fontFamily:"'Inter',sans-serif", fontSize:8, color:'#6b7280' }}>
          Total ops hours:
        </span>
        <span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:10, fontWeight:800,
          color: nearTarget ? '#15803d' : '#b91c1c' }}>
          {total.toFixed(1)}% {nearTarget ? '✓' : `→ klik "Normalize ke 100%"`}
        </span>
      </div>

      {/* Fine-tune inputs (collapsed by default) */}
      <details style={{ marginTop:6 }}>
        <summary style={{ fontFamily:"'Inter',sans-serif", fontSize:8.5,
          color:'#9ca3af', cursor:'pointer', listStyle:'none',
          display:'flex', alignItems:'center', gap:4 }}>
          <span>▼</span> Fine-tune angka per jam
        </summary>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:3, marginTop:5 }}>
          {Array.from({length:24}, (_, h) => {
            const ops = isOps(h);
            return (
              <div key={h} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:2 }}>
                <div style={{ fontSize:7.5, color:'#9ca3af',
                  fontFamily:"'JetBrains Mono',monospace" }}>{String(h).padStart(2,'0')}</div>
                <input type="number" min={0} max={100} step={0.1}
                  value={ops ? vals[h] : 0}
                  disabled={!ops}
                  onChange={e => updateIdx(h, parseFloat(e.target.value) || 0)}
                  style={{ width:'100%', padding:'3px 4px', borderRadius:5,
                    border:'1px solid #e5e7eb', background: ops ? '#fff' : '#f3f4f6',
                    textAlign:'center', fontSize:9,
                    fontFamily:"'JetBrains Mono',monospace",
                    color: ops ? '#374151' : '#d1d5db' }} />
              </div>
            );
          })}
        </div>
      </details>
    </div>
  );
}

// ── Peak Day Factor — info modal ─────────────────────────────
function PeakDayFactorInfo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* Trigger button */}
      <button onClick={() => setOpen(true)}
        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center",
          width: 15, height: 15, borderRadius: "50%", background: "#e5e7eb",
          border: "none", color: "#6b7280", fontSize: 9, fontWeight: 800,
          cursor: "pointer", fontFamily: "'Inter',sans-serif", flexShrink: 0,
          padding: 0, lineHeight: 1 }}>
        ⓘ
      </button>

      {/* Modal overlay */}
      {open && (
        <div onClick={() => setOpen(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)",
            zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center",
            padding: 16 }}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: "#fff", borderRadius: 16, maxWidth: 520, width: "100%",
              boxShadow: "0 20px 60px rgba(0,0,0,.25)", overflow: "hidden",
              animation: "fadeUp .2s ease" }}>

            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "14px 20px", background: "#fff5f5", borderBottom: "1px solid #fecaca" }}>
              <div>
                <div style={{ fontFamily: "'Inter',sans-serif", fontWeight: 800, fontSize: 15,
                  color: "#D1102B" }}>Peak Day Factor</div>
                <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, color: "#9ca3af",
                  marginTop: 2 }}>Rasio volume hari tersibuk vs rata-rata harian</div>
              </div>
              <button onClick={() => setOpen(false)}
                style={{ width: 28, height: 28, borderRadius: "50%", border: "1px solid #fecaca",
                  background: "#fff", cursor: "pointer", fontSize: 14, color: "#D1102B",
                  display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                ×
              </button>
            </div>

            {/* Content */}
            <div style={{ padding: "18px 20px", display: "flex", flexDirection: "column", gap: 16,
              maxHeight: "70vh", overflowY: "auto" }}>

              {/* Pengertian */}
              <section>
                <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 800,
                  color: "#374151", marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}>
                  📌 Pengertian
                </div>
                <p style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, color: "#4b5563",
                  lineHeight: 1.7, margin: 0 }}>
                  <strong>Peak Day Factor</strong> adalah angka pengali yang menunjukkan seberapa jauh
                  volume hari tersibuk dibandingkan rata-rata volume harian dalam sebulan.
                </p>
                <div style={{ marginTop: 8, padding: "8px 12px", background: "#f9fafb",
                  borderRadius: 8, border: "1px solid #e5e7eb",
                  fontFamily: "'Inter',sans-serif", fontSize: 11, color: "#4b5563" }}>
                  Contoh: Factor <strong style={{ color: "#D1102B" }}>1.30×</strong> berarti hari
                  tersibuk (mis. Senin) memiliki <strong>30% lebih banyak</strong> contact dibanding
                  rata-rata harian. Jika rata-rata 1.000 contact/hari, Senin = 1.300 contact.
                </div>
              </section>

              {/* Formula */}
              <section>
                <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 800,
                  color: "#374151", marginBottom: 6 }}>
                  📐 Formula
                </div>
                <div style={{ background: "#1e293b", borderRadius: 10, padding: "12px 14px",
                  fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: "#e2e8f0",
                  lineHeight: 2 }}>
                  <div style={{ color: "#94a3b8" }}>{/* Cara hitung dari data historis */}</div>
                  <div>
                    <span style={{ color: "#7dd3fc" }}>Peak Day Factor</span>
                    <span style={{ color: "#e2e8f0" }}> = </span>
                    <span style={{ color: "#86efac" }}>Volume Hari Tersibuk</span>
                    <span style={{ color: "#e2e8f0" }}> ÷ </span>
                    <span style={{ color: "#fca5a5" }}>Rata-rata Volume Harian</span>
                  </div>
                  <div style={{ marginTop: 6, color: "#94a3b8" }}>
                    <span style={{ color: "#fca5a5" }}>Rata-rata</span>
                    <span> = Total Volume Bulanan ÷ Jumlah Hari Ops</span>
                  </div>
                </div>
              </section>

              {/* Dampak ke kalkulasi */}
              <section>
                <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 800,
                  color: "#374151", marginBottom: 6 }}>
                  📊 Dampak ke Kalkulasi Erlang C
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {[
                    { step: "1", label: "Volume Hari Puncak", formula: "= Avg Harian  ×  Peak Day Factor" },
                    { step: "2", label: "Volume Jam Puncak",  formula: "= Volume Hari Puncak  ×  Distribusi% peak hour" },
                    { step: "3", label: "Traffic A (Erlang)", formula: "= Volume Jam Puncak  ×  AHT_detik  ÷  3600" },
                    { step: "4", label: "Raw Agents",         formula: "= Erlang C ( A_peak, SLA target )" },
                  ].map(r => (
                    <div key={r.step} style={{ display: "flex", alignItems: "center", gap: 8,
                      padding: "6px 10px", background: "#f9fafb", borderRadius: 7,
                      border: "1px solid #f3f4f6" }}>
                      <div style={{ width: 18, height: 18, borderRadius: "50%", background: "#D1102B",
                        color: "#fff", fontSize: 9, fontWeight: 800, display: "flex",
                        alignItems: "center", justifyContent: "center", flexShrink: 0,
                        fontFamily: "'Inter',sans-serif" }}>{r.step}</div>
                      <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10,
                        color: "#374151", fontWeight: 600, minWidth: 130 }}>{r.label}</div>
                      <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10,
                        color: "#D1102B" }}>{r.formula}</div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 8, padding: "7px 10px", background: "#dcfce7",
                  borderRadius: 7, fontFamily: "'Inter',sans-serif", fontSize: 10,
                  color: "#166534", border: "1px solid #86efac" }}>
                  ✓ Menggunakan A jam puncak hari tersibuk → Erlang C lebih akurat karena
                  tidak underestimate kebutuhan agent di hari-hari sibuk.
                </div>
              </section>

              {/* Panduan nilai */}
              <section>
                <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 800,
                  color: "#374151", marginBottom: 6 }}>
                  🎯 Panduan Memilih Nilai
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  {[
                    { range: "1.0×",       color: "#15803d", label: "Traffic merata setiap hari (jarang terjadi)" },
                    { range: "1.1–1.2×",   color: "#15803d", label: "Variasi ringan antar hari, mis. logistik/collection" },
                    { range: "1.2–1.35×",  color: "#d97706", label: "Senin 20–35% lebih sibuk (banking, asuransi, telko)" },
                    { range: "1.35–1.5×",  color: "#d97706", label: "Monday effect kuat (healthcare, government)" },
                    { range: "> 1.5×",     color: "#b91c1c", label: "Weekend vs weekday ekstrem (retail, e-commerce)" },
                  ].map(r => (
                    <div key={r.range} style={{ display: "flex", alignItems: "center", gap: 8,
                      padding: "5px 8px", borderRadius: 6 }}>
                      <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10,
                        fontWeight: 800, color: r.color, width: 80, flexShrink: 0 }}>{r.range}</span>
                      <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 10,
                        color: "#4b5563" }}>{r.label}</span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 8, padding: "7px 10px", background: "#fef9c3",
                  borderRadius: 7, fontFamily: "'Inter',sans-serif", fontSize: 10,
                  color: "#92400e", border: "1px solid #fde68a" }}>
                  💡 Cara terbaik: hitung dari data ACD/WFM Anda:
                  <span style={{ fontFamily: "'JetBrains Mono',monospace", marginLeft: 4,
                    color: "#b45309" }}>
                    Max(volume/hari) ÷ (Total ÷ Hari Ops)
                  </span>
                </div>
              </section>

            </div>

            {/* Footer */}
            <div style={{ padding: "10px 20px", borderTop: "1px solid #f3f4f6",
              display: "flex", justifyContent: "flex-end" }}>
              <button onClick={() => setOpen(false)}
                style={{ padding: "7px 20px", background: "#D1102B", border: "none",
                  borderRadius: 8, color: "#fff", fontFamily: "'Inter',sans-serif",
                  fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Campaign Tanggal Kembar — info modal ─────────────────────
function TglKembarInfo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}
        style={{ display:"inline-flex", alignItems:"center", justifyContent:"center",
          width:15, height:15, borderRadius:"50%", background:"#fde68a",
          border:"none", color:"#92400e", fontSize:9, fontWeight:800,
          cursor:"pointer", fontFamily:"'Inter',sans-serif", flexShrink:0, padding:0 }}>
        ⓘ
      </button>

      {open && (
        <div onClick={() => setOpen(false)}
          style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.45)",
            zIndex:9999, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
          <div onClick={e => e.stopPropagation()}
            style={{ background:"#fff", borderRadius:16, maxWidth:560, width:"100%",
              boxShadow:"0 20px 60px rgba(0,0,0,.25)", overflow:"hidden",
              animation:"fadeUp .2s ease" }}>

            {/* Header */}
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
              padding:"14px 20px", background:"#fffbeb", borderBottom:"1px solid #fde68a" }}>
              <div>
                <div style={{ fontFamily:"'Inter',sans-serif", fontWeight:800, fontSize:15,
                  color:"#b45309" }}>Campaign Tanggal Kembar</div>
                <div style={{ fontFamily:"'Inter',sans-serif", fontSize:10, color:"#9ca3af", marginTop:2 }}>
                  Spike volume pada tanggal kembar marketplace (1/1, 2/2, ..., 12/12)
                </div>
              </div>
              <button onClick={() => setOpen(false)}
                style={{ width:28, height:28, borderRadius:"50%", border:"1px solid #fde68a",
                  background:"#fff", cursor:"pointer", fontSize:14, color:"#b45309",
                  display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>×</button>
            </div>

            {/* Content */}
            <div style={{ padding:"18px 20px", display:"flex", flexDirection:"column", gap:16,
              maxHeight:"70vh", overflowY:"auto" }}>

              {/* 1. Pengertian */}
              <section>
                <div style={{ fontFamily:"'Inter',sans-serif", fontSize:11, fontWeight:800,
                  color:"#374151", marginBottom:6 }}>📌 Pengertian</div>
                <p style={{ fontFamily:"'Inter',sans-serif", fontSize:11, color:"#4b5563",
                  lineHeight:1.7, margin:0 }}>
                  <strong>Tanggal kembar</strong> adalah hari campaign besar di platform marketplace
                  Indonesia (Shopee, Tokopedia, Lazada) di mana tanggal = nomor bulan:
                  <strong style={{ color:"#b45309" }}> 1/1, 2/2, 3/3, ..., 11/11, 12/12</strong>.
                  Pada hari ini, volume contact ke CS melonjak drastis karena banyak transaksi,
                  keluhan pengiriman, pertanyaan promo, dan komplain yang masuk serentak.
                </p>
                <div style={{ marginTop:8, display:"flex", gap:6, flexWrap:"wrap" }}>
                  {[
                    { d:"1/1",  m:"×2.0" },{ d:"2/2",  m:"×2.2" },{ d:"3/3",  m:"×2.5" },
                    { d:"4/4",  m:"×2.5" },{ d:"5/5",  m:"×3.0" },{ d:"6/6",  m:"×3.5" },
                    { d:"7/7",  m:"×2.8" },{ d:"8/8",  m:"×3.0" },{ d:"9/9",  m:"×3.2" },
                    { d:"10/10",m:"×4.0" },{ d:"11/11",m:"×5.0" },{ d:"12/12",m:"×4.5" },
                  ].map(x => (
                    <div key={x.d} style={{ padding:"3px 8px", borderRadius:6,
                      background: x.m === "×5.0" ? "#fef2f2" : x.m >= "×4" ? "#fef9c3" : "#f9fafb",
                      border: `1px solid ${x.m === "×5.0" ? "#fecaca" : "#e5e7eb"}`,
                      fontFamily:"'JetBrains Mono',monospace", fontSize:9,
                      color: x.m === "×5.0" ? "#b91c1c" : x.m >= "×4" ? "#b45309" : "#374151",
                      fontWeight: x.m === "×5.0" ? 800 : 600 }}>
                      {x.d} <span style={{ color:"#9ca3af" }}>/</span> {x.m}
                    </div>
                  ))}
                </div>
              </section>

              {/* 2. Formula */}
              <section>
                <div style={{ fontFamily:"'Inter',sans-serif", fontSize:11, fontWeight:800,
                  color:"#374151", marginBottom:6 }}>📐 Formula</div>
                <div style={{ background:"#1e293b", borderRadius:10, padding:"12px 14px",
                  fontFamily:"'JetBrains Mono',monospace", fontSize:10,
                  color:"#e2e8f0", lineHeight:2.1 }}>
                  <div>
                    <span style={{ color:"#7dd3fc" }}>Vol Campaign</span>
                    <span> = </span>
                    <span style={{ color:"#fca5a5" }}>Avg Harian</span>
                    <span> × </span>
                    <span style={{ color:"#fde047" }}>Multiplier</span>
                  </div>
                  <div>
                    <span style={{ color:"#7dd3fc" }}>A Campaign</span>
                    <span> = </span>
                    <span style={{ color:"#7dd3fc" }}>Vol Campaign</span>
                    <span style={{ color:"#94a3b8" }}> × </span>
                    <span style={{ color:"#86efac" }}>Dist%</span>
                    <span style={{ color:"#94a3b8" }}> × </span>
                    <span style={{ color:"#a78bfa" }}>AHT</span>
                    <span style={{ color:"#94a3b8" }}> ÷ 3600</span>
                  </div>
                  <div style={{ marginTop:4, color:"#94a3b8", fontSize:9 }}>
                    — Erlang C / Workload Model berjalan pada A Campaign untuk mendapatkan
                    kebutuhan agent di hari spesifik tersebut
                  </div>
                </div>
                <div style={{ marginTop:8, padding:"7px 10px", background:"#fffbeb",
                  borderRadius:7, border:"1px solid #fde68a",
                  fontFamily:"'Inter',sans-serif", fontSize:10, color:"#92400e" }}>
                  Contoh (11/11 — Harbolnas, ×5.0×): Avg harian = 1.000 contact →
                  <strong> Vol 11/11 = 5.000 contact</strong> → butuh
                  <strong> ~5× lebih banyak agent</strong> dari hari biasa
                </div>
              </section>

              {/* 3. Dampak ke Staffing */}
              <section>
                <div style={{ fontFamily:"'Inter',sans-serif", fontSize:11, fontWeight:800,
                  color:"#374151", marginBottom:6 }}>📊 Dampak ke Staffing & Perencanaan</div>
                <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
                  {[
                    { icon:"👥", title:"Permanent HC",
                      desc:"Didasarkan pada peak day biasa (Peak Day Factor). Tanggal kembar BUKAN basis permanent staffing." },
                    { icon:"🚀", title:"Flex / Temp Agent",
                      desc:"Untuk tanggal kembar, rencanakan penambahan agent sementara: dari pool internal, lembur, atau vendor outsource." },
                    { icon:"📅", title:"Lead Time Rekrutmen",
                      desc:"Identifikasi kebutuhan temp agent 2–4 minggu sebelum campaign. Mulai briefing & training 1 minggu sebelumnya." },
                    { icon:"⚠️", title:"Tetap pantau AHT",
                      desc:"Pada hari campaign, AHT sering naik karena kompleksitas issue. Pertimbangkan +10–20% AHT untuk buffer." },
                  ].map(r => (
                    <div key={r.title} style={{ display:"flex", gap:10, padding:"8px 10px",
                      background:"#f9fafb", borderRadius:8, border:"1px solid #f3f4f6" }}>
                      <span style={{ fontSize:16, flexShrink:0 }}>{r.icon}</span>
                      <div>
                        <div style={{ fontFamily:"'Inter',sans-serif", fontSize:10,
                          fontWeight:700, color:"#374151" }}>{r.title}</div>
                        <div style={{ fontFamily:"'Inter',sans-serif", fontSize:9,
                          color:"#6b7280", marginTop:2, lineHeight:1.5 }}>{r.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 4. Benchmark Industri */}
              <section>
                <div style={{ fontFamily:"'Inter',sans-serif", fontSize:11, fontWeight:800,
                  color:"#374151", marginBottom:6 }}>🏆 Benchmark Industri — Harbolnas Indonesia</div>
                <div style={{ overflowX:"auto" }}>
                  <table style={{ width:"100%", borderCollapse:"collapse", fontSize:9 }}>
                    <thead>
                      <tr style={{ background:"#f9fafb", borderBottom:"1px solid #e5e7eb" }}>
                        {["Campaign","Multiplier","Deskripsi","Source"].map(h => (
                          <th key={h} style={{ padding:"5px 8px", textAlign:"left",
                            fontFamily:"'Inter',sans-serif", fontWeight:700,
                            color:"#6b7280", borderRight:"1px solid #f3f4f6" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(TGL_KEMBAR_BENCHMARK).map(([m, v]) => (
                        <tr key={m} style={{ borderBottom:"1px solid #f9fafb",
                          background: +m >= 10 ? "#fffbeb" : undefined }}>
                          <td style={{ padding:"4px 8px",
                            fontFamily:"'JetBrains Mono',monospace", fontWeight:800,
                            color: +m === 11 ? "#b91c1c" : +m >= 10 ? "#b45309" : "#374151" }}>
                            {m}/{String(+m).padStart(2,'0')}
                          </td>
                          <td style={{ padding:"4px 8px",
                            fontFamily:"'JetBrains Mono',monospace", fontWeight:700,
                            color: v.mult >= 5 ? "#b91c1c" : v.mult >= 4 ? "#d97706" : "#374151" }}>
                            ×{v.mult}
                          </td>
                          <td style={{ padding:"4px 8px",
                            fontFamily:"'Inter',sans-serif", color:"#6b7280",
                            lineHeight:1.4 }}>
                            {v.note.split('—')[1]?.trim()}
                          </td>
                          <td style={{ padding:"4px 8px",
                            fontFamily:"'Inter',sans-serif", color:"#9ca3af", fontSize:8 }}>
                            Shopee/Tokped Seller Report
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ marginTop:8, padding:"7px 10px", background:"#f0f9ff",
                  borderRadius:7, border:"1px solid #bae6fd",
                  fontFamily:"'Inter',sans-serif", fontSize:9, color:"#0369a1" }}>
                  💡 Nilai multiplier dapat bervariasi tergantung kategori produk, ukuran seller,
                  dan seberapa besar CC terlibat dalam proses fulfillment.
                  Gunakan data historis CC Anda jika tersedia untuk kalibrasi yang lebih akurat.
                </div>
              </section>

            </div>

            {/* Footer */}
            <div style={{ padding:"10px 20px", borderTop:"1px solid #f3f4f6",
              display:"flex", justifyContent:"flex-end" }}>
              <button onClick={() => setOpen(false)}
                style={{ padding:"7px 20px", background:"#b45309", border:"none",
                  borderRadius:8, color:"#fff", fontFamily:"'Inter',sans-serif",
                  fontSize:11, fontWeight:700, cursor:"pointer" }}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function StructuredCell({ row, channel, value, onChange, onOpenVolume, allParams, onChangeField }) {
  const isChat    = channel.type === "semi";
  const isAsync   = channel.type === "async";
  const isOutbound = channel.id === "outbound";

  // ── Outbound Type cell ────────────────────────────────────────
  if (row.type === "outbound_type") {
    if (!isOutbound) {
      return <div style={{ padding: "10px 12px", color: "#d1d5db", fontSize: 12, textAlign: "center" }}>—</div>;
    }
    const selected = value ?? null;
    const def = selected ? OUTBOUND_TYPES[selected] : null;

    return (
      <div style={{ padding: "10px 12px" }}>
        {/* Sub-type cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 10 }}>
          {Object.entries(OUTBOUND_TYPES).map(([key, ot]) => {
            const active = selected === key;
            return (
              <button key={key} onClick={() => {
                onChange(key);
                // Auto-fill benchmark defaults
                if (onChangeField) {
                  onChangeField("aht",      { value: ot.aht.value, unit: ot.aht.unit });
                  onChangeField("shrinkage", ot.shrinkage);
                  onChangeField("occupancy", ot.occupancy);
                }
              }}
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 10, cursor: "pointer", fontFamily: "inherit", textAlign: "left", transition: "all .15s",
                  border: `2px solid ${active ? ot.color : "#e5e7eb"}`,
                  background: active ? `${ot.color}0a` : "#fafafa",
                  boxShadow: active ? `0 2px 8px ${ot.color}20` : "none",
                }}>
                <span style={{ fontSize: 22, flexShrink: 0 }}>{ot.icon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: "'Inter',sans-serif", fontWeight: 800, fontSize: 13, color: active ? ot.color : "#374151" }}>{ot.label}</div>
                  <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, color: "#9ca3af", marginTop: 1 }}>{ot.desc}</div>
                </div>
                {active && <span style={{ fontSize: 14, color: ot.color }}>✓</span>}
              </button>
            );
          })}
        </div>

        {/* Benchmark info for selected type */}
        {def && (
          <div style={{ background: `${def.color}06`, border: `1px solid ${def.color}20`, borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontFamily: "'Inter',sans-serif", fontWeight: 700, fontSize: 11, color: def.color, textTransform: "uppercase", letterSpacing: .3, marginBottom: 8 }}>
              Benchmark Industri — {def.label}
            </div>
            {def.metrics.map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 5, gap: 8 }}>
                <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, color: "#6b7280", flexShrink: 0 }}>{m.label}</span>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: 12, color: def.color }}>{m.val}</div>
                  <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, color: "#9ca3af" }}>{m.note}</div>
                </div>
              </div>
            ))}
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: `1px solid ${def.color}15`, fontSize: 11, color: "#6b7280", fontStyle: "italic" }}>
              💡 {def.note}
            </div>
          </div>
        )}

        {!selected && (
          <div style={{ fontSize: 11, color: "#9ca3af", textAlign: "center", padding: "8px 0" }}>
            Pilih jenis outbound untuk melihat benchmark KPI
          </div>
        )}
      </div>
    );
  }

  if (row.type === "ops_hours") {
    const v = (value && value.mon !== undefined) ? value : defaultOpsHours();

    const activeDays     = DAYS_CFG.filter(d => v[d.id]?.enabled);
    const totalWeekHours = weeklyOpsHours(v);

    // ── Preset builder ────────────────────────────────────────
    // Hanya 2 preset: 24/7 dan Custom (sesuai kebutuhan user SLA Based)
    const OPS_PRESETS = [
      { key: '24/7',   icon: '🕛', label: '24/7',   desc: 'Semua hari, 24 jam non-stop',
        build: () => {
          const d = {};
          DAYS_CFG.forEach(({ id }) => { d[id] = { enabled: true, is24h: true, start: '00:00', end: '00:00' }; });
          return d;
        }
      },
      { key: 'custom', icon: '⚙️', label: 'Custom', desc: 'Atur jam & hari operasional sendiri' },
    ];

    // Deteksi preset: hanya 24/7 atau custom
    const detectPreset = () => {
      const all7  = DAYS_CFG.every(d => v[d.id]?.enabled);
      const is24h = DAYS_CFG.every(d => v[d.id]?.is24h || !v[d.id]?.enabled);
      if (all7 && is24h) return '24/7';
      return 'custom';
    };

    const [opsMode, setOpsMode] = React.useState(detectPreset);

    const applyPreset = (key) => {
      const found = OPS_PRESETS.find(p => p.key === key);
      setOpsMode(key);
      if (key !== 'custom' && found?.build) {
        onChange(found.build());
      }
    };

    // Ambil jam representatif dari hari pertama yang aktif (untuk custom global time)
    const firstActive = DAYS_CFG.find(d => v[d.id]?.enabled);
    const globalStart = firstActive ? (v[firstActive.id]?.start ?? '08:00') : '08:00';
    const globalEnd   = firstActive ? (v[firstActive.id]?.end   ?? '22:00') : '22:00';

    // Set field hari tertentu. Saat hari diaktifkan, sync start/end ke jam global
    // yang sedang tampil agar tidak membawa nilai default/lama yang stale.
    const setDayField = (dayId, field, val) => {
      if (field === 'enabled' && val === true) {
        onChange({ ...v, [dayId]: { ...v[dayId], enabled: true, is24h: false, start: globalStart, end: globalEnd } });
        return;
      }
      onChange({ ...v, [dayId]: { ...v[dayId], [field]: val } });
    };

    // Set jam yang sama ke semua hari aktif
    const setGlobalTime = (field, val) => {
      const next = { ...v };
      DAYS_CFG.forEach(({ id }) => {
        if (next[id]?.enabled) next[id] = { ...next[id], [field]: val, is24h: false };
      });
      onChange(next);
    };

    return (
      <div style={{ padding: "10px 12px" }}>
        {/* ── Toggle: 24/7 | Custom ── */}
        <div style={{ display: "flex", gap: 6, marginBottom: opsMode === 'custom' ? 12 : 6 }}>
          {OPS_PRESETS.map(p => {
            const active = opsMode === p.key;
            return (
              <button key={p.key} onClick={() => applyPreset(p.key)}
                style={{ display: "flex", alignItems: "center", gap: 6,
                  padding: "7px 14px", borderRadius: 8, cursor: "pointer",
                  fontFamily: "'Inter',sans-serif", fontWeight: 700, fontSize: 12,
                  transition: "all .15s", flex: 1, justifyContent: "center",
                  border: `1.5px solid ${active ? channel.color : "#e5e7eb"}`,
                  background: active ? channel.color : "#fafafa",
                  color: active ? "#fff" : "#6b7280" }}>
                <span>{p.icon}</span>
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* ── 24/7 info ── */}
        {opsMode === '24/7' && (
          <div style={{ padding: "8px 12px", background: `${channel.color}08`,
            border: `1px solid ${channel.color}20`, borderRadius: 8,
            display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 16 }}>✓</span>
            <div>
              <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 700, color: channel.color }}>
                24 jam, 7 hari seminggu
              </div>
              <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, color: "#9ca3af", marginTop: 1 }}>
                168 jam/minggu · semua interval aktif
              </div>
            </div>
          </div>
        )}

        {/* ── Custom: compact form ── */}
        {opsMode === 'custom' && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {/* Section 1: Jam Operasional (global) */}
            <div style={{ background: "#f9fafb", borderRadius: 8, padding: "10px 12px", border: "1px solid #f3f4f6" }}>
              <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 700,
                color: "#374151", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Jam Operasional
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flex: 1 }}>
                  <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, color: "#9ca3af", flexShrink: 0 }}>Buka</span>
                  <select value={globalStart} onChange={e => setGlobalTime("start", e.target.value)}
                    style={{ ...inpStyle, flex: 1, fontSize: 12, fontWeight: 600, padding: "6px 8px" }}>
                    {HOURS.map(h => <option key={h}>{h}</option>)}
                  </select>
                </div>
                <span style={{ color: "#d1d5db", fontSize: 14, flexShrink: 0 }}>→</span>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flex: 1 }}>
                  <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, color: "#9ca3af", flexShrink: 0 }}>Tutup</span>
                  <select value={globalEnd} onChange={e => setGlobalTime("end", e.target.value)}
                    style={{ ...inpStyle, flex: 1, fontSize: 12, fontWeight: 600, padding: "6px 8px" }}>
                    {HOURS.map(h => <option key={h}>{h}</option>)}
                  </select>
                </div>
                <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 12, fontWeight: 800,
                  color: channel.color, minWidth: 36, textAlign: "right", flexShrink: 0 }}>
                  {firstActive ? dayHours(v[firstActive.id]).toFixed(0) : 0}j
                </div>
              </div>
            </div>

            {/* Section 2: Hari Aktif */}
            <div style={{ background: "#f9fafb", borderRadius: 8, padding: "10px 12px", border: "1px solid #f3f4f6" }}>
              <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 700,
                color: "#374151", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em",
                display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Hari Aktif</span>
                <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10,
                  fontWeight: 700, color: channel.color }}>{activeDays.length} hari</span>
              </div>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {DAYS_CFG.map(({ id, label }) => {
                  const enabled = v[id]?.enabled ?? false;
                  return (
                    <button key={id}
                      onClick={() => setDayField(id, "enabled", !enabled)}
                      style={{ padding: "5px 10px", borderRadius: 7, cursor: "pointer",
                        fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 700,
                        border: `1.5px solid ${enabled ? channel.color : "#e5e7eb"}`,
                        background: enabled ? channel.color : "#fff",
                        color: enabled ? "#fff" : "#9ca3af",
                        transition: "all .15s" }}>
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Summary */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "6px 10px", background: `${channel.color}06`,
              border: `1px solid ${channel.color}15`, borderRadius: 7 }}>
              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11,
                fontWeight: 800, color: channel.color }}>
                {opsHoursPerDay(v).toFixed(0)} jam/hari
              </span>
              <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, color: "#9ca3af" }}>
                {activeDays.length} hari ops · {totalWeekHours.toFixed(0)} jam/minggu
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (row.type === "work_pattern") {
    const v   = (value && value.type) ? value : defaultWorkPattern("5x2");
    const val = validateWorkPattern(v);

    return (
      <div style={{ padding: "8px 10px" }}>
        {/* Compact pattern selector */}
        <div style={{ display: "flex", gap: 4, marginBottom: 8, flexWrap: "wrap" }}>
          {Object.entries(WORK_PATTERNS).map(([key, p]) => {
            const active = v.type === key;
            return (
              <button key={key} onClick={() => onChange({ ...v, type: key })}
                style={{ padding: "5px 10px", borderRadius: 7, cursor: "pointer", fontFamily: "inherit", textAlign: "center", transition: "all .15s",
                  border: `1.5px solid ${active ? channel.color : "#e5e7eb"}`,
                  background: active ? `${channel.color}0d` : "#fafafa",
                  fontSize: 11, fontWeight: active ? 800 : 600,
                  color: active ? channel.color : "#6b7280",
                }}>
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Custom day input — inline */}
        {v.type === "custom" && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
            <input type="number" min={1} max={7} value={v.customWorkDays || 5}
              onChange={e => onChange({ ...v, customWorkDays: Math.min(7, Math.max(1, +e.target.value)) })}
              style={{ ...inpStyle, width: 44, textAlign: "center", fontWeight: 700, fontSize: 13 }} />
            <span style={{ fontSize: 11, color: "#6b7280" }}>hari kerja/minggu</span>
          </div>
        )}

        {/* Compact summary — 1 baris */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11, color: channel.color, fontWeight: 700 }}>
            {fmtHours(val?.jamKerja)} kerja
          </span>
          <span style={{ fontSize: 10, color: "#d1d5db" }}>·</span>
          <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11, color: "#b45309" }}>
            +{fmtHours(val?.istirahat)} istirahat
          </span>
          <span style={{ fontSize: 10, color: "#d1d5db" }}>·</span>
          <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11, color: "#374151", fontWeight: 700 }}>
            ={fmtHours(val?.durasiShift)} shift
          </span>
          <span style={{ fontSize: 10, color: "#d1d5db" }}>·</span>
          <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11,
            color: val?.isValid ? "#15803d" : "#b91c1c", fontWeight: 700 }}>
            {fmtHours(val?.totalJamKerja)}/minggu {val?.isValid ? "✓" : "⚠"}
          </span>
        </div>

        {/* Warning jika tidak valid */}
        {val?.warnings?.map((w, i) => (
          <div key={i} style={{ fontSize: 10, color: "#b91c1c", marginTop: 4, display: "flex", gap: 4 }}>
            <span>⚠</span><span>{w.msg}</span>
          </div>
        ))}
      </div>
    );
  }

  if (row.type === "sla") {
    const v = value ?? { pct: 80, value: isAsync ? 24 : isChat ? 60 : 20, unit: isAsync ? "jam (TAT)" : isChat ? "detik (FRT)" : "detik" };
    const units = isAsync
      ? ["jam (TAT)", "hari (TAT)"]
      : isChat
        ? ["detik (FRT)", "menit (FRT)"]
        : ["detik", "menit"];
    return (
      <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
        {/* SL percentage */}
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <input type="number" min={0} max={100} value={v.pct}
            onChange={e => onChange({ ...v, pct: +e.target.value })}
            style={{ ...inpStyle, width: 68, textAlign: "right", fontWeight: 700, fontSize: 14 }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: "#374151" }}>%</span>
        </div>
        {/* threshold / TAT */}
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 12, color: "#6b7280", whiteSpace: "nowrap", flexShrink: 0 }}>
            {isAsync ? "dalam" : "within"}
          </span>
          <input type="number" min={0} value={v.value}
            onChange={e => onChange({ ...v, value: +e.target.value })}
            style={{ ...inpStyle, width: 68, textAlign: "right", fontWeight: 600 }} />
          <select value={v.unit} onChange={e => onChange({ ...v, unit: e.target.value })}
            style={{ ...inpStyle, flex: 1, minWidth: 0, padding: "8px 6px", fontSize: 12 }}>
            {units.map(u => <option key={u}>{u}</option>)}
          </select>
        </div>
      </div>
    );
  }

  if (row.type === "aht") {
    const v = value ?? { value: 5, unit: "menit" };
    return (
      <div style={{ padding: "10px 12px", display: "flex", alignItems: "center", gap: 8 }}>
        <input type="number" min={0} value={v.value}
          onChange={e => onChange({ ...v, value: +e.target.value })}
          style={{ ...inpStyle, flex: 1, textAlign: "right", fontWeight: 600 }} />
        <select value={v.unit} onChange={e => onChange({ ...v, unit: e.target.value })}
          style={{ ...inpStyle, width: 72, padding: "8px 6px", fontSize: 12 }}>
          <option>detik</option>
          <option>menit</option>
        </select>
      </div>
    );
  }

  if (row.type === "concurrent") {
    const disabled = channel.type === "realtime";
    const v = value ?? (isChat ? 3 : isAsync ? 5 : 1);
    if (disabled) return <div style={{ padding: "8px 10px", textAlign: "center", color: "#d1d5db", fontSize: 11, fontFamily: "'JetBrains Mono',monospace" }}>— (1x)</div>;
    return (
      <div style={{ padding: "8px 10px", display: "flex", alignItems: "center", gap: 6 }}>
        <button onClick={() => onChange(Math.max(1, v - 1))} style={{ width: 26, height: 26, borderRadius: 6, border: "1px solid #e5e7eb", background: "#fff", cursor: "pointer", fontSize: 14, color: "#374151" }}>−</button>
        <span style={{ flex: 1, textAlign: "center", fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: 16, color: channel.color }}>{v}</span>
        <button onClick={() => onChange(v + 1)} style={{ width: 26, height: 26, borderRadius: 6, border: "1px solid #e5e7eb", background: "#fff", cursor: "pointer", fontSize: 14, color: "#374151" }}>+</button>
        <span style={{ fontSize: 9, color: "#9ca3af" }}>×</span>
      </div>
    );
  }

  if (row.type === "percent") {
    const v = value ?? row.min ?? 25;
    return (
      <div style={{ padding: "8px 10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 5 }}>
          <input type="number" min={row.min ?? 0} max={row.max ?? 100} value={v} onChange={e => onChange(+e.target.value)} style={{ ...inpStyle, flex: 1, textAlign: "right" }} />
          <span style={{ fontSize: 11, color: "#9ca3af" }}>%</span>
        </div>
        <input type="range" min={row.min ?? 0} max={row.max ?? 100} value={v} onChange={e => onChange(+e.target.value)} style={{ width: "100%", accentColor: channel.color }} />
      </div>
    );
  }

  if (row.type === "percent_range") {
    const v = value ?? { min: 75, max: 85 };
    return (
      <div style={{ padding: "10px 12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <input type="number" min={0} max={100} value={v.min}
            onChange={e => onChange({ ...v, min: +e.target.value })}
            style={{ ...inpStyle, width: 68, textAlign: "right", fontWeight: 600 }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: "#9ca3af" }}>%</span>
          <span style={{ fontSize: 12, color: "#d1d5db" }}>–</span>
          <input type="number" min={0} max={100} value={v.max}
            onChange={e => onChange({ ...v, max: +e.target.value })}
            style={{ ...inpStyle, width: 68, textAlign: "right", fontWeight: 600 }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: "#9ca3af" }}>%</span>
        </div>
        <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 5 }}>
          Ideal: 75% – 85%
        </div>
      </div>
    );
  }

  if (row.type === "integer") {
    const v = value ?? 0;
    return (
      <div style={{ padding: "10px 12px", display: "flex", alignItems: "center", gap: 8 }}>
        <input type="number" min={0} value={v} onChange={e => onChange(+e.target.value)}
          style={{ ...inpStyle, flex: 1, textAlign: "right", fontWeight: 600 }} />
        {row.unit && <span style={{ fontSize: 12, color: "#9ca3af", whiteSpace: "nowrap", fontWeight: 500 }}>{row.unit}</span>}
      </div>
    );
  }

  if (row.type === "volume") {
    const v = value;
    return (
      <div style={{ padding: "8px 10px" }}>
        <button
          onClick={onOpenVolume}
          style={{ width: "100%", padding: "8px 10px", borderRadius: 9, border: `1.5px dashed ${v ? channel.color : "#d1d5db"}`, background: v ? `${channel.color}06` : "#fafafa", color: v ? channel.color : "#9ca3af", fontSize: 11, fontWeight: v ? 700 : 400, cursor: "pointer", fontFamily: "'JetBrains Mono',monospace", textAlign: "left", transition: "all .15s" }}>
          {v?.summary ? (
            <div>
              <div>📊 {v.summary}</div>
              <div style={{ fontSize: 9, marginTop: 2, opacity: 0.6 }}>Klik untuk ubah</div>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span>+</span> Input / Upload Volume
            </div>
          )}
        </button>
      </div>
    );
  }

  // ── Distribution cell ─────────────────────────────────────────
  if (row.type === "distribution") {
    // Async tidak perlu distribusi interval
    // ── LOGIKA DISTRIBUSI ──────────────────────────────────────────────
    // CSV interval diupload → distribusi TIDAK diperlukan (data sudah per interval)
    // Input volume bulanan manual → distribusi DIPERLUKAN (bantu distribusi ke daily/interval)
    // Berlaku untuk SEMUA channel (Phone, Chat, WA, Email, Socmed)
    // ─────────────────────────────────────────────────────────────────

    const dist0 = value;

    // Ops hours (dipakai jg utk validasi lebar jendela shrink-break di bawah)
    const opsH_0   = allParams?.opsHours;
    const stdOps0  = getStdOpsHours(opsH_0);
    const opsSpan0 = Math.max(1, stdOps0.endH - stdOps0.startH);

    // ── Jam Non-Produktif (Shrinkage) ──────────────────────────────
    // Default: Target Shrinkage diterapkan rata di semua interval (perilaku lama).
    // Bila diaktifkan, shrinkage dikonsentrasikan pada jendela jam istirahat/
    // briefing/coaching tertentu — interval lain mendapat porsi lebih kecil
    // (bisa 0%) sehingga rata-rata harian tetap = Target Shrinkage, namun
    // sebaran per-jam lebih merefleksikan kondisi riil (HC tidak over-inflate
    // di luar jam istirahat). Berlaku utk semua channel & sumber data (CSV/manual).
    const shrinkPctDisp = +(allParams?.shrinkage ?? 25);
    const shrinkBreak   = dist0?.shrinkBreak ?? { active: false, start: '12:00', end: '13:00' };
    const updateShrinkBreak = (patch) =>
      onChange({ ...(dist0 ?? {}), shrinkBreak: { ...shrinkBreak, ...patch } });
    // Validasi lebar jendela: bila terlalu sempit relatif thd Target Shrinkage,
    // formula akan "meluap" — sebagian shrinkage tetap tumpah ke jam lain
    // (lihat residualPct di calcIntervalHCMatrix), TAPI jam dlm jendela tetap
    // di-cap pada konsentrasi maksimum (40%) — jika ideal-nya jauh melebihi cap,
    // berarti jendela perlu diperlebar agar mendekati pola rotasi istirahat riil.
    const SHRINK_CONC_CAP = 40;
    const [bsH_, bsM_] = String(shrinkBreak.start ?? '12:00').split(':').map(Number);
    const [beH_, beM_] = String(shrinkBreak.end   ?? '13:00').split(':').map(Number);
    const breakSpanH   = Math.max(0.01, ((beH_ || 0) + (beM_ || 0) / 60) - ((bsH_ || 0) + (bsM_ || 0) / 60));
    const idealConc    = shrinkPctDisp * opsSpan0 / breakSpanH;
    const windowTooNarrow = shrinkBreak.active && idealConc > SHRINK_CONC_CAP;
    const shrinkBreakPanel = (
      <div style={{ marginBottom: 10, padding: "8px 10px", background: "#f5f3ff",
        border: "1px solid #ddd6fe", borderRadius: 8 }}>
        <button onClick={() => updateShrinkBreak({ active: !shrinkBreak.active })}
          style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "6px 9px",
            borderRadius: 7, border: `1.5px solid ${shrinkBreak.active ? '#7c3aed' : '#ddd6fe'}`,
            background: shrinkBreak.active ? '#ede9fe' : '#fff', cursor: "pointer",
            fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 700,
            color: shrinkBreak.active ? '#5b21b6' : '#9ca3af', transition: "all .15s" }}>
          <span style={{ fontSize: 13 }}>{shrinkBreak.active ? '▣' : '□'}</span>
          ⏸ Konsentrasikan Shrinkage di Jam Istirahat
          {shrinkBreak.active && (
            <span style={{ marginLeft: "auto", fontFamily: "'JetBrains Mono',monospace", fontWeight: 700,
              fontSize: 9, color: '#6d28d9' }}>
              {shrinkBreak.start ?? '12:00'}–{shrinkBreak.end ?? '13:00'}
            </span>
          )}
        </button>
        <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: '#6d28d9', lineHeight: 1.5, margin: "6px 0 0" }}>
          ℹ️ Default: Target Shrinkage (<strong>{shrinkPctDisp}%</strong>) diterapkan rata di semua interval HC.
          Aktifkan untuk mengonsentrasikan shrinkage pada jendela jam istirahat/non-produktif —
          interval di luar jendela ini otomatis mendapat porsi lebih kecil (mendekati 0%),
          sehingga rata-rata harian tetap <strong>{shrinkPctDisp}%</strong> namun HC per-interval
          tidak over-inflate di jam-jam yang sebenarnya tidak ada agent sedang istirahat.
        </div>
        {shrinkBreak.active && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 7 }}>
            <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: "#5b21b6", fontWeight: 600 }}>Mulai</span>
            <input type="time" value={shrinkBreak.start ?? '12:00'}
              onChange={e => updateShrinkBreak({ start: e.target.value })}
              style={{ ...inpStyle, padding: "3px 6px", fontSize: 10, width: 90 }} />
            <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: "#5b21b6", fontWeight: 600 }}>Selesai</span>
            <input type="time" value={shrinkBreak.end ?? '13:00'}
              onChange={e => updateShrinkBreak({ end: e.target.value })}
              style={{ ...inpStyle, padding: "3px 6px", fontSize: 10, width: 90 }} />
          </div>
        )}
        {windowTooNarrow && (
          <div style={{ marginTop: 7, padding: '6px 9px', background: '#fef3c7',
            border: '1px solid #f59e0b', borderRadius: 7, fontFamily: "'Inter',sans-serif",
            fontSize: 8, color: '#92400e', lineHeight: 1.5 }}>
            ⚠ Jendela ({breakSpanH.toFixed(1)} jam) terlalu sempit utk Target Shrinkage {shrinkPctDisp}%
            pada {opsSpan0} jam ops/hari — idealnya butuh konsentrasi ≈{idealConc.toFixed(0)}%, tapi
            di-cap maks {SHRINK_CONC_CAP}% (operasi riil selalu men-stagger istirahat agar coverage
            tetap landai). Sisa shrinkage otomatis disebar ke jam lain. <strong>Saran:</strong> perlebar
            jendela agar mendekati periode rotasi istirahat tim yang sesungguhnya
            (mis. {String(Math.max(0, (bsH_||0) - 1)).padStart(2,'0')}:00–{String(Math.min(24, (beH_||0) + 2)).padStart(2,'0')}:00),
            sehingga sebaran HC per-jam lebih landai dan realistis.
          </div>
        )}
      </div>
    );

    // CSV interval sudah diupload → distribusi otomatis dari data asli
    if (hasIntervalUpload(allParams?.volume)) return (
      <div style={{ padding: "10px 12px" }}>
        {shrinkBreakPanel}
        <div style={{ padding: "8px 12px", background: "#f0fdf4", border: "1px solid #86efac",
          borderRadius: 8, display: "flex", alignItems: "flex-start", gap: 8 }}>
          <span style={{ fontSize: 14, flexShrink: 0 }}>✅</span>
          <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, color: "#15803d", lineHeight: 1.6 }}>
            <strong>Tidak diperlukan</strong> — Volume forecast diinput melalui upload CSV interval.
            <br/>Distribusi harian/jam sudah terefleksi dalam data CSV yang diupload.
            <br/><span style={{ color: "#9ca3af" }}>Fitur ini aktif saat input volume dengan Forecast Bulanan.</span>
          </div>
        </div>
      </div>
    );

    // Ambil ops hours dari allParams — sync dengan konfigurasi Operational Hours
    const opsH_     = allParams?.opsHours;
    const stdOps    = getStdOpsHours(opsH_);  // jam standar weekday
    const opsStartH = stdOps.startH;
    const opsEndH   = stdOps.endH;

    const dist  = value;  // null | { active, preset, customHourly, lineHours }
    const active = dist?.active ?? false;
    const preset = dist?.preset ?? 'banking';
    // Jam aktif "line" channel — independen dari jam operasional agent.
    // Relevan untuk channel async/semi: line bisa menangkap volume 24 jam
    // non-stop (mis. email masuk tengah malam) walau agent shift terbatas.
    // Saat mode != 'sameAsOps', preview & sebaran distribusi mengikuti
    // rentang Line Hours ini — BUKAN Operational Hours.
    const lineHours = dist?.lineHours ?? { mode: 'sameAsOps', start: '00:00', end: '24:00' };
    const lineRange = getLineHoursRange(lineHours, opsStartH, opsEndH);
    const showLineRange = (isAsync || isChat) && lineHours.mode !== 'sameAsOps';
    const distStartH = showLineRange ? lineRange.startH : opsStartH;
    const distEndH   = showLineRange ? lineRange.endH   : opsEndH;

    const customHourly = dist?.customHourly ?? Array(24).fill(0).map((_, h) =>
      (h >= distStartH && h < distEndH ? +(100 / Math.max(1, distEndH - distStartH)).toFixed(1) : 0)
    );

    const hourly = active ? buildDistHourly(preset, customHourly, distStartH, distEndH) : null;
    const peakH  = hourly ? hourly.indexOf(Math.max(...hourly)) : -1;

    const update = (patch) => onChange({ active, preset, customHourly, lineHours, ...dist, ...patch });

    return (
      <div style={{ padding: "8px 10px" }}>
        {shrinkBreakPanel}
        {/* Info async channels: distribusi membantu distribusi volume bulanan ke interval */}
        {isAsync && (
          <div style={{ marginBottom: 8, padding: "6px 10px", background: "#eff6ff",
            border: "1px solid #bfdbfe", borderRadius: 7, fontFamily: "'Inter',sans-serif",
            fontSize: 9, color: "#1d4ed8", lineHeight: 1.5 }}>
            ℹ️ Distribusi membantu <strong>memvisualisasikan</strong> estimasi volume per jam dari
            forecast bulanan. Mode Erlang C: FTE dihitung dengan Erlang C (TAT sebagai threshold). Mode Workload: menggunakan formula TAT.
          </div>
        )}
        {/* Toggle aktif */}
        <button onClick={() => update({ active: !active })}
          style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "7px 10px", borderRadius: 8,
            border: `1.5px solid ${active ? channel.color : "#d1d5db"}`,
            background: active ? `${channel.color}08` : "#fafafa",
            cursor: "pointer", fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 700,
            color: active ? channel.color : "#9ca3af", marginBottom: active ? 10 : 0, transition: "all .15s" }}>
          <span style={{ fontSize: 14 }}>{active ? '▣' : '□'}</span>
          {active ? 'Distribusi Aktif' : 'Gunakan Distribusi Traffic'}
          {active && peakH >= 0 && (
            <span style={{ marginLeft: "auto", fontWeight: 400, fontSize: 10, color: "#6b7280" }}>
              peak: {String(peakH).padStart(2,'0')}:00
            </span>
          )}
        </button>

        {active && (isAsync || isChat) && (
          <div style={{ marginBottom: 10, padding: "8px 10px", background: "#fffbeb",
            border: "1px solid #fde68a", borderRadius: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
              <span style={{ fontSize: 12 }}>📡</span>
              <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 9, fontWeight: 700, color: "#92400e" }}>
                JAM AKTIF LINE (CHANNEL)
              </span>
              <span style={{ marginLeft: "auto", fontFamily: "'JetBrains Mono',monospace", fontSize: 8,
                fontWeight: 700, color: "#b45309", background: "#fef3c7", padding: "1px 7px", borderRadius: 5 }}>
                {lineRange.endH - lineRange.startH >= 24
                  ? "24 jam non-stop"
                  : `${String(lineRange.startH).padStart(2,'0')}:00–${String(lineRange.endH).padStart(2,'0')}:00`}
              </span>
            </div>
            <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: "#b45309", lineHeight: 1.5, marginBottom: 6 }}>
              ℹ️ Jam saat <strong>line/saluran channel ini menangkap volume</strong> dari pelanggan —
              bisa berbeda dari Jam Operasional agent (mis. nomor WhatsApp / alamat email tetap
              menerima pesan di luar jam kerja). Volume yang masuk saat agent belum bertugas akan
              dihitung sebagai <strong>backlog carry-over</strong> yang harus dituntaskan dalam batas TAT.
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4 }}>
              {[
                { key: 'sameAsOps', label: 'Sama dgn Jam Operasional', desc: `${String(opsStartH).padStart(2,'0')}:00–${String(opsEndH).padStart(2,'0')}:00` },
                { key: '24h',       label: '24 Jam Non-stop',          desc: 'Line aktif terus-menerus' },
                { key: 'custom',    label: 'Custom',                   desc: 'Atur rentang sendiri' },
              ].map(opt => {
                const sel = lineHours.mode === opt.key;
                return (
                  <button key={opt.key}
                    onClick={() => update({ lineHours: { ...lineHours, mode: opt.key } })}
                    style={{ padding: "6px 8px", borderRadius: 7, border: `1.5px solid ${sel ? '#d97706' : '#fde68a'}`,
                      background: sel ? '#fef3c7' : '#fff', cursor: "pointer", textAlign: "left",
                      fontFamily: "'Inter',sans-serif", transition: "all .15s" }}>
                    <div style={{ fontSize: 9, fontWeight: sel ? 800 : 600, color: sel ? '#92400e' : '#6b7280' }}>
                      {opt.label}
                    </div>
                    <div style={{ fontSize: 7.5, color: sel ? '#b45309' : '#9ca3af', marginTop: 1 }}>
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
            {lineHours.mode === 'custom' && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: "#92400e", fontWeight: 600 }}>Buka</span>
                <input type="time" value={lineHours.start ?? '00:00'}
                  onChange={e => update({ lineHours: { ...lineHours, start: e.target.value } })}
                  style={{ ...inpStyle, padding: "3px 6px", fontSize: 10, width: 90 }} />
                <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: "#92400e", fontWeight: 600 }}>Tutup</span>
                <input type="time" value={lineHours.end ?? '24:00'}
                  onChange={e => update({ lineHours: { ...lineHours, end: e.target.value } })}
                  style={{ ...inpStyle, padding: "3px 6px", fontSize: 10, width: 90 }} />
              </div>
            )}
          </div>
        )}

        {active && (
          <>
            {/* Preset selector — benchmark industri */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
              <span style={{ fontSize: 9, color: "#9ca3af", fontFamily: "'Inter',sans-serif", fontWeight: 600 }}>
                BENCHMARK INDUSTRI CALL CENTER
              </span>
              <span style={{ fontSize: 8, color: "#6b7280", fontFamily: "'JetBrains Mono',monospace",
                background: "#f3f4f6", padding: "1px 6px", borderRadius: 4 }}>
                Ops: {String(opsStartH).padStart(2,'0')}:00–{String(opsEndH).padStart(2,'0')}:00
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, marginBottom: 8 }}>
              {Object.entries(DIST_PRESETS).map(([key, opt]) => {
                const sel = preset === key;
                return (
                  <button key={key} onClick={() => update({ preset: key })}
                    title={`${opt.chars}\n\nPeak: ${opt.peak}\nRef: ${opt.ref}`}
                    style={{ padding: "6px 8px", borderRadius: 8, border: `1.5px solid ${sel ? opt.color : "#e5e7eb"}`,
                      background: sel ? `${opt.color}10` : "#fafafa",
                      cursor: "pointer", fontFamily: "'Inter',sans-serif", textAlign: "left",
                      transition: "all .15s", display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 16, flexShrink: 0 }}>{opt.icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 10, fontWeight: sel ? 800 : 600,
                        color: sel ? opt.color : "#374151", lineHeight: 1.2,
                        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {opt.label}
                      </div>
                      <div style={{ fontSize: 8, color: sel ? opt.color : "#9ca3af",
                        fontWeight: sel ? 700 : 400, marginTop: 1 }}>
                        peak: {opt.peak}
                      </div>
                    </div>
                    {sel && <span style={{ marginLeft: "auto", color: opt.color, fontSize: 12, flexShrink: 0 }}>✓</span>}
                  </button>
                );
              })}
            </div>
            {/* Referensi benchmark aktif */}
            {DIST_PRESETS[preset] && preset !== 'custom' && (
              <div style={{ fontSize: 8, color: "#9ca3af", fontFamily: "'Inter',sans-serif",
                padding: "4px 8px", background: "#f9fafb", borderRadius: 6, marginBottom: 6, lineHeight: 1.5 }}>
                <span style={{ fontWeight: 700, color: DIST_PRESETS[preset].color }}>
                  {DIST_PRESETS[preset].chars}
                </span>
                {" "}📚 {DIST_PRESETS[preset].ref}
              </div>
            )}

            {/* Bar chart preview distribusi — sembunyikan di custom mode (CustomHourlyEditor sudah ada) */}
            {preset !== 'custom' && <div style={{ background: "#f9fafb", borderRadius: 8, padding: "8px 6px 6px",
              marginBottom: 0, border: "1px solid #f3f4f6" }}>

              {/* Header: label rentang jam basis distribusi (Line Hours jika diset, else Ops Hours) */}
              <div style={{ display: "flex", justifyContent: "space-between",
                alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8,
                  fontWeight: 600, color: "#6b7280" }}>
                  {showLineRange ? "Distribusi dalam jam aktif line:" : "Distribusi dalam jam operasional:"}
                </span>
                <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 9,
                  fontWeight: 700, color: showLineRange ? '#b45309' : channel.color,
                  background: showLineRange ? '#fef3c7' : `${channel.color}12`, padding: "1px 7px",
                  borderRadius: 5, border: `1px solid ${showLineRange ? '#fde68a' : `${channel.color}30`}` }}>
                  {distEndH - distStartH >= 24
                    ? "00:00–24:00 (24 jam non-stop)"
                    : `${String(distStartH).padStart(2,'0')}:00 – ${String(distEndH).padStart(2,'0')}:00 (${distEndH - distStartH} jam)`}
                </span>
              </div>

              {/* Bar chart */}
              <div style={{ display: "flex", alignItems: "flex-end", gap: 1, height: 40 }}>
                {hourly.map((pct, h) => {
                  const maxPct = Math.max(...hourly.filter(v => v > 0));
                  const barH   = maxPct > 0 ? Math.max(pct > 0 ? 2 : 0, Math.round((pct / maxPct) * 36)) : 0;
                  const isPeak = h === peakH;
                  const isActiveH = h >= distStartH && h < distEndH;
                  const isAgentOps = h >= opsStartH && h < opsEndH;
                  return (
                    <div key={h}
                      title={isActiveH
                        ? `${String(h).padStart(2,'0')}:00 — ${pct.toFixed(1)}% dari total traffic harian${
                            showLineRange && !isAgentOps ? ' (di luar jam operasional agent → backlog)' : ''}`
                        : `${String(h).padStart(2,'0')}:00 — di luar jam ${showLineRange ? 'aktif line' : 'operasional'} (tidak dihitung)`}
                      style={{ flex: 1, height: "100%", display: "flex",
                        flexDirection: "column", justifyContent: "flex-end",
                        background: !isActiveH
                          ? "repeating-linear-gradient(45deg,#ececec,#ececec 1.5px,#f9fafb 1.5px,#f9fafb 5px)"
                          : (showLineRange && !isAgentOps)
                            ? "repeating-linear-gradient(45deg,#fde68a30,#fde68a30 1.5px,#fffbeb 1.5px,#fffbeb 5px)"
                            : undefined,
                        borderRadius: 2, cursor: "default" }}>
                      <div style={{ width: "100%", height: barH,
                        background: isPeak ? channel.color
                          : isActiveH ? (showLineRange && !isAgentOps ? '#d9770660' : `${channel.color}60`)
                          : "transparent",
                        borderRadius: "2px 2px 0 0", transition: "height .2s" }} />
                    </div>
                  );
                })}
              </div>

              {/* X-axis labels: 00, distStartH, distEndH, peakH, 23 (+ ops markers bila beda) */}
              <div style={{ display: "flex", marginTop: 2 }}>
                {hourly.map((_, h) => {
                  const isMarker = h === 0 || h === 23 || h === distStartH || h === distEndH || h === peakH
                    || (showLineRange && (h === opsStartH || h === opsEndH));
                  return (
                    <div key={h} style={{ flex: 1, textAlign: "center",
                      fontFamily: "'JetBrains Mono',monospace", fontSize: 6.5,
                      color: h === peakH ? channel.color
                        : (h === distStartH || h === distEndH) ? `${channel.color}90`
                        : (showLineRange && (h === opsStartH || h === opsEndH)) ? '#b45309'
                        : "#bbb",
                      fontWeight: isMarker ? 700 : 400 }}>
                      {isMarker ? String(h).padStart(2,'0') : ''}
                    </div>
                  );
                })}
              </div>

              {/* Keterangan */}
              <div style={{ marginTop: 5, display: "flex", alignItems: "center",
                gap: 6, flexWrap: "wrap" }}>
                <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8,
                  color: "#6b7280" }}>
                  {DIST_PRESETS[preset]?.desc}
                </span>
                <span style={{ marginLeft: "auto", fontFamily: "'Inter',sans-serif",
                  fontSize: 8, fontWeight: 700, color: channel.color }}>
                  Peak: {String(peakH).padStart(2,'0')}:00 ({hourly[peakH]?.toFixed(1)}%)
                </span>
              </div>

              {/* Info sinkronisasi */}
              <div style={{ marginTop: 4, padding: "3px 8px", background: showLineRange ? '#fffbeb' : `${channel.color}08`,
                borderRadius: 5, fontSize: 7.5, color: "#6b7280",
                fontFamily: "'Inter',sans-serif", lineHeight: 1.5 }}>
                {showLineRange ? (
                  <>
                    📡 Distribusi ini mengikuti <strong style={{ color: '#b45309' }}>Jam Aktif Line</strong> ({String(distStartH).padStart(2,'0')}:00–{String(distEndH).padStart(2,'0')}:00),
                    BUKAN Jam Operasional agent ({String(opsStartH).padStart(2,'0')}:00–{String(opsEndH).padStart(2,'0')}:00).
                    {" "}<span style={{ color: "#b45309" }}>Area arsiran kuning = jam line aktif tapi agent belum bertugas
                    → volume di jam ini dihitung sebagai <strong>backlog carry-over</strong>.</span>
                    {" "}Area arsiran abu-abu = di luar jam aktif line (tidak dihitung).
                  </>
                ) : (
                  <>
                    🔗 Distribusi ini otomatis menyesuaikan dengan <strong>Operational Hours</strong> dari
                    KPI Parameter. Ubah ops hours → distribusi & peak jam akan update otomatis.
                    {opsEndH - opsStartH < 24 && (
                      <span style={{ color: "#b45309" }}>
                        {" "}Area arsiran = jam di luar ops (tidak dihitung).
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>}

            {/* ── Peak Day Factor ── */}
            {(() => {
              const isCustomMode = preset === 'custom';
              // Custom mode: auto-compute dari max customWeekly
              // Preset mode: pakai slider manual dari benchmark
              const customWeeklyNow = dist?.customWeekly ?? [1,1,1,1,1,1,1];
              const DOW_KEYS3  = ['mon','tue','wed','thu','fri','sat','sun'];
              const dowEnabledPdf = DOW_KEYS3.map(id => !opsH_ || !('mon' in opsH_) || opsH_[id]?.enabled);
              const autoMax    = isCustomMode
                ? Math.max(...customWeeklyNow.filter((_, i) => dowEnabledPdf[i]), 1.0)
                : null;
              const DOW_LBL2   = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
              const autoPeakDow = isCustomMode
                ? DOW_LBL2[customWeeklyNow.findIndex((v, i) => v === autoMax && dowEnabledPdf[i])]
                : null;

              const pdfVal    = isCustomMode
                ? +(autoMax?.toFixed(2) ?? 1.0)  // auto dari weekly custom
                : +(dist?.peakDayFactor ?? DIST_PRESETS[preset]?.peakFactor ?? 1.0);
              const benchMark = DIST_PRESETS[preset]?.peakFactor ?? 1.0;
              const peakDay   = isCustomMode ? (autoPeakDow ?? '—') : (DIST_PRESETS[preset]?.peakDay ?? '—');
              const note      = isCustomMode ? '' : (DIST_PRESETS[preset]?.peakFactorNote ?? '');
              const pctAbove  = Math.round((pdfVal - 1) * 100);
              const isDefault = !isCustomMode && Math.abs(pdfVal - benchMark) < 0.01;

              // Auto-sync: jika custom mode, pastikan peakDayFactor ter-update
              if (isCustomMode && autoMax != null && Math.abs((dist?.peakDayFactor ?? 0) - autoMax) > 0.01) {
                setTimeout(() => update({ peakDayFactor: +autoMax.toFixed(2) }), 0);
              }

              return (
                <div style={{ margin: "8px 0", padding: "8px 10px", background: "#f9fafb",
                  borderRadius: 8, border: `1px solid ${isCustomMode ? '#d1fae5' : '#e5e7eb'}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 700, color: "#374151" }}>
                        Peak Day Factor
                      </span>
                      <span style={{ marginLeft: 2, fontFamily: "'Inter',sans-serif", fontSize: 8,
                        color: isCustomMode ? '#15803d' : '#9ca3af',
                        fontWeight: isCustomMode ? 700 : 400 }}>
                        {isCustomMode ? '⚡ otomatis dari distribusi mingguan' : 'hari tersibuk vs rata-rata'}
                      </span>
                      <PeakDayFactorInfo />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      {!isCustomMode && !isDefault && (
                        <button onClick={() => update({ peakDayFactor: benchMark })}
                          title={`Reset ke benchmark ${preset} (${benchMark}×)`}
                          style={{ fontSize: 8, padding: "1px 6px", borderRadius: 4, border: "1px solid #d1d5db",
                            background: "#fff", color: "#6b7280", cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
                          reset
                        </button>
                      )}
                      <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 13, fontWeight: 900,
                        color: pdfVal > 1.3 ? "#b91c1c" : pdfVal > 1.1 ? "#d97706" : "#15803d" }}>
                        {pdfVal.toFixed(2)}×
                      </span>
                      <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 9, color: "#9ca3af" }}>
                        (+{pctAbove}%)
                      </span>
                    </div>
                  </div>

                  {/* Slider: hanya untuk preset mode */}
                  {isCustomMode ? (
                    <div style={{ padding:"6px 8px", background:"#f0fdf4", borderRadius:6,
                      fontFamily:"'Inter',sans-serif", fontSize:9, color:"#15803d", lineHeight:1.5 }}>
                      ✓ Peak Day Factor = <strong>×{pdfVal.toFixed(2)}</strong> (hari <strong>{peakDay}</strong>)
                      — dihitung otomatis dari faktor tertinggi di distribusi mingguan Custom di bawah.
                      <br/>Untuk mengubah, edit nilai hari tersibuk di tabel "Set manual faktor per hari".
                    </div>
                  ) : (
                    <>
                      <input type="range" min={1.0} max={2.0} step={0.05}
                        value={pdfVal}
                        onChange={e => update({ peakDayFactor: +parseFloat(e.target.value).toFixed(2) })}
                        style={{ width: "100%", accentColor: channel.color, cursor: "pointer" }} />
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 8, color: "#9ca3af",
                        fontFamily: "'Inter',sans-serif", marginTop: 2 }}>
                        <span>1.0× (merata)</span>
                        <span style={{ color: channel.color, fontWeight: 700 }}>
                          benchmark {preset !== 'custom' ? `${preset}: ${benchMark}×` : '—'}
                        </span>
                        <span>2.0× (2× lipat)</span>
                      </div>
                    </>
                  )}
                  <div style={{ marginTop: 5, fontSize: 8, color: "#6b7280", fontFamily: "'Inter',sans-serif",
                    lineHeight: 1.5, borderTop: "1px solid #f3f4f6", paddingTop: 4 }}>
                    <span style={{ fontWeight: 700, color: channel.color }}>Peak day: {peakDay}</span>
                    {note && <span> — {note}</span>}
                  </div>
                </div>
              );
            })()}

            {/* ── Weekly DOW Distribution ── */}
            {(() => {
              const DOW_LABELS  = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
              const DOW_KEYS2   = ['mon','tue','wed','thu','fri','sat','sun'];
              const dowEnabled  = DOW_KEYS2.map(id => !opsH_ || !('mon' in opsH_) || opsH_[id]?.enabled);
              const isCustomWeekly = preset === 'custom';

              // ── PENTING: gunakan customWeekly jika custom mode ──
              const presetFactors = DIST_PRESETS[preset]?.weeklyDowFactors ?? [1,1,1,1,1,1,1];
              const customWeekly  = dist?.customWeekly ?? presetFactors;
              // Tampilkan nilai yang AKTUAL digunakan (custom atau preset)
              const activeFactors = isCustomWeekly ? customWeekly : presetFactors;

              const maxFactor  = Math.max(...activeFactors.filter((_, i) => dowEnabled[i]), 1);
              const peakDowIdx = activeFactors.findIndex((f, i) => f === maxFactor && dowEnabled[i]);

              // Auto-sync Peak Day Factor dari distribusi custom
              // Saat custom mode, jalankan saat render untuk sinkronisasi
              const derivedPdf = isCustomWeekly
                ? +maxFactor.toFixed(2)
                : null;  // null = pakai slider manual (preset mode)

              return (
                <div style={{ margin:"8px 0", padding:"8px 10px", background:"#f9fafb",
                  borderRadius:8, border:"1px solid #e5e7eb" }}>
                  <div style={{ display:"flex", justifyContent:"space-between",
                    alignItems:"center", marginBottom:8 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                      <span style={{ fontFamily:"'Inter',sans-serif", fontSize:10,
                        fontWeight:700, color:"#374151" }}>Distribusi per Hari (Weekly)</span>
                      {isCustomWeekly && (
                        <span style={{ fontFamily:"'Inter',sans-serif", fontSize:8,
                          padding:"1px 6px", borderRadius:4,
                          background:`${channel.color}15`, color:channel.color, fontWeight:600 }}>
                          Custom
                        </span>
                      )}
                    </div>
                    <span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:9,
                      fontWeight:700, color: channel.color }}>
                      Peak: {DOW_LABELS[peakDowIdx] ?? '—'} ×{maxFactor.toFixed(2)}
                      {isCustomWeekly && (
                        <span style={{ fontFamily:"'Inter',sans-serif", fontSize:7,
                          color:"#9ca3af", marginLeft:4 }}>
                          (Peak Day Factor = ×{maxFactor.toFixed(2)} auto)
                        </span>
                      )}
                    </span>
                  </div>

                  {/* Info banner untuk custom mode */}
                  {isCustomWeekly && (
                    <div style={{ marginBottom:8, padding:"5px 8px",
                      background:`${channel.color}08`, borderRadius:6,
                      fontFamily:"'Inter',sans-serif", fontSize:9, color:channel.color,
                      lineHeight:1.5 }}>
                      💡 <strong>Custom mode:</strong> Isi faktor per hari di bawah.
                      <strong> Peak Day Factor otomatis</strong> = nilai tertinggi yang Anda input
                      (sekarang: <strong>×{maxFactor.toFixed(2)}</strong> di hari {DOW_LABELS[peakDowIdx] ?? '—'}).
                      Slider Peak Day Factor di atas dikunci ke nilai ini.
                    </div>
                  )}

                  {/* Preset mode: tampilkan bar chart read-only */}
                  {!isCustomWeekly && (
                    <>
                      <div style={{ display:"flex", gap:3, alignItems:"flex-end", height:56,
                        position:"relative" }}>
                        <div style={{ position:"absolute", left:0, right:0,
                          bottom: `${(1.0 / (maxFactor * 1.1)) * 100}%`,
                          borderTop:"1.5px dashed #d1d5db", pointerEvents:"none", zIndex:1 }} />
                        {activeFactors.map((factor, i) => {
                          const enabled   = dowEnabled[i];
                          const isPeakDow = i === peakDowIdx && enabled;
                          const barH = enabled ? Math.max(4, Math.round((factor / (maxFactor * 1.1)) * 52)) : 4;
                          const barColor = !enabled ? '#e5e7eb'
                            : isPeakDow ? channel.color
                            : factor > 1.05 ? `${channel.color}99`
                            : factor < 0.95 ? '#86efac' : `${channel.color}55`;
                          return (
                            <div key={i} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:2 }}>
                              <div title={`${DOW_LABELS[i]}: ×${factor.toFixed(2)}`}
                                style={{ width:"100%", height:barH, background:barColor,
                                  borderRadius:"3px 3px 0 0", transition:"height .2s" }} />
                              <span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:7,
                                color: isPeakDow ? channel.color : !enabled ? '#d1d5db' : '#6b7280',
                                fontWeight: isPeakDow ? 800 : 400 }}>{DOW_LABELS[i]}</span>
                              <span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:6.5,
                                color: isPeakDow ? channel.color : !enabled ? '#d1d5db' : '#9ca3af',
                                fontWeight: isPeakDow ? 800 : 400 }}>
                                {enabled ? `×${factor.toFixed(2)}` : '—'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      <div style={{ marginTop:5, display:"flex", gap:10, flexWrap:"wrap",
                        fontFamily:"'Inter',sans-serif", fontSize:8, color:"#9ca3af" }}>
                        <span><span style={{ display:"inline-block", width:8, height:8, background:channel.color, borderRadius:2, marginRight:3 }}/>Hari Puncak</span>
                        <span><span style={{ display:"inline-block", width:8, height:8, background:`${channel.color}55`, borderRadius:2, marginRight:3 }}/>Di atas avg</span>
                        <span><span style={{ display:"inline-block", width:8, height:8, background:"#86efac", borderRadius:2, marginRight:3 }}/>Di bawah avg</span>
                        <span style={{ marginLeft:"auto" }}>--- = rata-rata (1.0×)</span>
                      </div>
                    </>
                  )}

                  {/* Custom mode: WeeklyFactorEditor (interactive drag) */}
                  {isCustomWeekly && (
                    <WeeklyFactorEditor
                      value={customWeekly}
                      dowEnabled={dowEnabled}
                      accentColor={channel.color}
                      onChange={next => update({ customWeekly: next })}
                    />
                  )}
                </div>
              );
            })()}

            {/* Custom interactive editor */}
            {preset === 'custom' && (
              <CustomHourlyEditor
                value={customHourly}
                opsStartH={distStartH}
                opsEndH={distEndH}
                accentColor={channel.color}
                onChange={next => update({ customHourly: next })}
              />
            )}
          </>
        )}
      </div>
    );
  }

  // ── Tanggal Kembar Campaign cell ─────────────────────────────
  if (row.type === "tgl_kembar") {
    // ── LOGIKA CAMPAIGN TANGGAL KEMBAR ─────────────────────────────────
    // CSV interval diupload → tidak diperlukan (spike sudah ada di data CSV)
    // Input volume bulanan manual → diperlukan (untuk simulasi spike kampanye)
    // Berlaku untuk SEMUA channel (Phone, Chat, WA, Email, Socmed)
    // ───────────────────────────────────────────────────────────────────

    // CSV interval sudah diupload → spike campaign sudah ada di data asli
    if (hasIntervalUpload(allParams?.volume)) return (
      <div style={{ padding: "10px 12px" }}>
        <div style={{ padding: "8px 12px", background: "#f0fdf4", border: "1px solid #86efac",
          borderRadius: 8, display: "flex", alignItems: "flex-start", gap: 8 }}>
          <span style={{ fontSize: 14, flexShrink: 0 }}>✅</span>
          <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, color: "#15803d", lineHeight: 1.6 }}>
            <strong>Tidak diperlukan</strong> — Volume forecast diinput melalui upload CSV interval.
            <br/>Data tanggal kembar sudah terefleksi dalam file CSV yang diupload.
            <br/><span style={{ color: "#9ca3af" }}>Fitur ini aktif saat input volume dengan Forecast Bulanan.</span>
          </div>
        </div>
      </div>
    );

    const cfg    = value ?? {};
    const active = cfg.active ?? false;
    const now    = new Date();

    // Backward compat: migrasi single previewMonth ke array selectedMonths
    const selectedMonths = cfg.selectedMonths
      ?? (cfg.previewMonth ? [cfg.previewMonth] : []);

    // Per-month multiplier: gunakan benchmark sebagai default
    const monthMultipliers = cfg.monthMultipliers ?? {};
    const getMultiplier = (m) => +(monthMultipliers[m] ?? TGL_KEMBAR_BENCHMARK[m]?.mult ?? 3.0);

    // Deteksi bulan dari data volume (untuk auto-suggest)
    const volData  = allParams?.volume;
    // Gunakan length check (bukan ??) — array kosong tidak boleh menghalangi fallback
    const allHistM = (volData?.uploadedMonths?.length > 0 ? volData.uploadedMonths : null)
      ?? (volData?.histMonths?.length > 0 ? volData.histMonths : null)
      ?? [];
    const detectedMonths = allHistM.length > 0
      ? [...new Set(allHistM.map(m => +m.key.split('-')[1]))]
      : [];

    const update = (patch) => onChange({ ...cfg, ...patch });

    // Toggle bulan dalam/dari selectedMonths
    const toggleMonth = (m) => {
      const next = selectedMonths.includes(m)
        ? selectedMonths.filter(x => x !== m)
        : [...selectedMonths, m].sort((a, b) => a - b);
      update({ selectedMonths: next, previewMonth: next[0] ?? null });
    };

    // Update multiplier per bulan
    const setMonthMult = (m, val) => {
      update({ monthMultipliers: { ...monthMultipliers, [m]: +val } });
    };

    return (
      <div style={{ padding:"8px 10px" }}>
        {/* Info untuk channel async: spike untuk visualisasi heatmap forecast bulanan */}
        {isAsync && (
          <div style={{ marginBottom: 8, padding: "6px 10px", background: "#eff6ff",
            border: "1px solid #bfdbfe", borderRadius: 7, fontFamily: "'Inter',sans-serif",
            fontSize: 9, color: "#1d4ed8", lineHeight: 1.5 }}>
            ℹ️ Campaign spike digunakan untuk <strong>memvisualisasikan</strong> estimasi lonjakan
            volume pada tanggal kembar dari forecast bulanan. FTE dihitung ulang dengan mode yang aktif (Erlang C / Workload).
          </div>
        )}
        {/* Toggle */}
        <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom: active ? 10 : 0 }}>
          <button onClick={() => {
            // Saat pertama diaktifkan: auto-select bulan yang terdeteksi dari data volume
            const firstDetected = detectedMonths[0] ?? null;  // fix: pakai detectedMonths array
            if (!active && selectedMonths.length === 0 && firstDetected) {
              update({ active: true, selectedMonths: [firstDetected] });
            } else if (!active && selectedMonths.length === 0) {
              // Jika tidak ada bulan terdeteksi, aktifkan saja (user pilih manual)
              update({ active: true });
            } else {
              update({ active: !active });
            }
          }}
            style={{ display:"flex", alignItems:"center", gap:8, flex:1,
              padding:"7px 10px", borderRadius:8,
              border:`1.5px solid ${active ? channel.color : "#d1d5db"}`,
              background: active ? `${channel.color}08` : "#fafafa",
              cursor:"pointer", fontFamily:"'Inter',sans-serif",
              fontSize:11, fontWeight:700, color: active ? channel.color : "#9ca3af",
              transition:"all .15s" }}>
            <span style={{ fontSize:14 }}>🎯</span>
            {active ? 'Campaign Tanggal Kembar Aktif' : 'Aktifkan Campaign Tanggal Kembar'}
          {active && selectedMonths.length > 0 && (
            <span style={{ marginLeft:"auto", fontFamily:"'Inter',sans-serif",
              fontSize:9, fontWeight:700, color:"#b91c1c",
              background:"#fef2f2", padding:"1px 7px", borderRadius:5 }}>
              {selectedMonths.length} bulan dipilih
            </span>
          )}
          {active && selectedMonths.length === 0 && (
            <span style={{ marginLeft:"auto", fontFamily:"'Inter',sans-serif",
              fontSize:9, fontWeight:600, color:"#9ca3af" }}>
              pilih bulan ↓
            </span>
          )}
          </button>
          <TglKembarInfo />
        </div>

        {active && (
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>

            {/* ── Multi-pilih bulan campaign ── */}
            <div style={{ padding:"8px 10px", background:"#f9fafb",
              border:"1px solid #e5e7eb", borderRadius:8 }}>
              <div style={{ display:"flex", justifyContent:"space-between",
                alignItems:"center", marginBottom:6 }}>
                <span style={{ fontFamily:"'Inter',sans-serif", fontSize:10,
                  fontWeight:700, color:"#374151" }}>
                  Pilih Bulan Campaign
                  <span style={{ fontWeight:400, color:"#9ca3af", marginLeft:6, fontSize:9 }}>
                    (multi-pilih)
                  </span>
                </span>
                {selectedMonths.length > 0 && (
                  <button onClick={() => update({ selectedMonths: [], monthMultipliers: {}, previewMonth: null })}
                    style={{ fontSize:8, padding:"1px 7px", borderRadius:4, border:"1px solid #d1d5db",
                      background:"#fff", color:"#9ca3af", cursor:"pointer",
                      fontFamily:"'Inter',sans-serif" }}>
                    Reset semua
                  </button>
                )}
              </div>

              {/* Grid 12 bulan — multi-select */}
              <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:4 }}>
                {Array.from({length:12}, (_, i) => i+1).map(m => {
                  const bm  = TGL_KEMBAR_BENCHMARK[m];
                  const sel = selectedMonths.includes(m);
                  const isDetected = detectedMonths.includes(m);
                  const thisMult = getMultiplier(m);
                  return (
                    <button key={m} onClick={() => toggleMonth(m)}
                      title={`${m}/${String(m).padStart(2,'0')} — ${bm?.note ?? ''}`}
                      style={{ padding:"5px 6px", borderRadius:7, cursor:"pointer",
                        fontFamily:"'Inter',sans-serif", textAlign:"left",
                        transition:"all .12s",
                        border:`1.5px solid ${sel ? "#b91c1c" : isDetected ? "#fde68a" : "#e5e7eb"}`,
                        background: sel ? "#fef2f2" : isDetected ? "#fffbeb" : "#fff",
                        position:"relative" }}>
                      {sel && (
                        <span style={{ position:"absolute", top:-5, right:-5,
                          width:14, height:14, borderRadius:"50%",
                          background:"#b91c1c", color:"#fff", fontSize:8,
                          display:"flex", alignItems:"center", justifyContent:"center",
                          border:"1.5px solid #fff", fontWeight:900 }}>✓</span>
                      )}
                      <div style={{ fontFamily:"'JetBrains Mono',monospace",
                        fontSize:10, fontWeight:sel ? 800 : 600,
                        color: sel ? "#b91c1c" : "#374151" }}>
                        {m}/{String(m).padStart(2,'0')}
                      </div>
                      <div style={{ display:"flex", justifyContent:"space-between",
                        alignItems:"center", marginTop:2 }}>
                        <span style={{ fontFamily:"'JetBrains Mono',monospace",
                          fontSize:9, fontWeight:700,
                          color: thisMult >= 4 ? "#b91c1c" : thisMult >= 3 ? "#d97706" : "#374151" }}>
                          ×{thisMult.toFixed(1)}
                        </span>
                        {isDetected && !sel && (
                          <span style={{ fontSize:7, color:"#b45309",
                            fontFamily:"'Inter',sans-serif" }}>📅</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {detectedMonths.length > 0 && (
                <div style={{ marginTop:5, fontSize:8, color:"#b45309",
                  fontFamily:"'Inter',sans-serif" }}>
                  📅 = bulan terdeteksi dari data volume yang diisi
                </div>
              )}
              {selectedMonths.length === 0 && (
                <div style={{ marginTop:5, fontSize:9, color:"#9ca3af",
                  fontFamily:"'Inter',sans-serif" }}>
                  Belum ada bulan dipilih. Klik bulan di atas untuk mengaktifkan campaign.
                </div>
              )}
            </div>

            {/* ── Multiplier per bulan yang dipilih ── */}
            {selectedMonths.length > 0 && (
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                <div style={{ fontFamily:"'Inter',sans-serif", fontSize:10,
                  fontWeight:700, color:"#374151" }}>
                  Volume Multiplier per Bulan
                </div>
                {selectedMonths.map(m => {
                  const bm    = TGL_KEMBAR_BENCHMARK[m];
                  const mMult = getMultiplier(m);
                  const isOverridden = !!monthMultipliers[m] && Math.abs(monthMultipliers[m] - bm?.mult) > 0.05;
                  return (
                    <div key={m} style={{ padding:"8px 10px", background:"#fef2f2",
                      border:"1px solid #fecaca", borderRadius:8 }}>
                      <div style={{ display:"flex", justifyContent:"space-between",
                        alignItems:"center", marginBottom:5 }}>
                        <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                          <span style={{ fontFamily:"'JetBrains Mono',monospace",
                            fontSize:11, fontWeight:800, color:"#b91c1c" }}>
                            {m}/{String(m).padStart(2,'0')}
                          </span>
                          <span style={{ fontFamily:"'Inter',sans-serif", fontSize:9,
                            color:"#6b7280", lineHeight:1.4 }}>
                            {bm?.note?.split('—')[1]?.trim() ?? ''}
                          </span>
                        </div>
                        <div style={{ display:"flex", alignItems:"center", gap:5 }}>
                          {isOverridden && (
                            <button onClick={() => {
                              const next = { ...monthMultipliers };
                              delete next[m];
                              update({ monthMultipliers: next });
                            }} style={{ fontSize:7, padding:"1px 5px", borderRadius:4,
                              border:"1px solid #d1d5db", background:"#fff",
                              color:"#9ca3af", cursor:"pointer", fontFamily:"'Inter',sans-serif" }}>
                              reset
                            </button>
                          )}
                          <span style={{ fontFamily:"'JetBrains Mono',monospace",
                            fontSize:14, fontWeight:900,
                            color: mMult >= 4 ? "#b91c1c" : mMult >= 3 ? "#d97706" : "#374151" }}>
                            ×{mMult.toFixed(1)}
                          </span>
                        </div>
                      </div>
                      <input type="range" min={1.5} max={8.0} step={0.5}
                        value={mMult}
                        onChange={e => setMonthMult(m, parseFloat(e.target.value).toFixed(1))}
                        style={{ width:"100%", accentColor:"#b91c1c", cursor:"pointer" }} />
                      <div style={{ display:"flex", justifyContent:"space-between",
                        fontSize:7.5, color:"#9ca3af", fontFamily:"'Inter',sans-serif", marginTop:1 }}>
                        <span>1.5× (ringan)</span>
                        <span style={{ color:"#b91c1c", fontWeight:700 }}>
                          benchmark: ×{bm?.mult}
                        </span>
                        <span>8× (ekstrem)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── Visual comparison untuk semua bulan terpilih ── */}
            {selectedMonths.length > 0 && (
              <div style={{ padding:"8px 10px", background:"#f9fafb",
                borderRadius:8, border:"1px solid #f3f4f6" }}>
                <div style={{ fontFamily:"'Inter',sans-serif", fontSize:9,
                  color:"#6b7280", marginBottom:5 }}>
                  Perbandingan volume (relatif terhadap hari biasa):
                </div>
                <div style={{ display:"flex", gap:4, alignItems:"flex-end", height:32 }}>
                  {/* Hari biasa */}
                  <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:2 }}>
                    <div style={{ width:20, height:10, background:`${channel.color}40`, borderRadius:2 }}/>
                    <span style={{ fontSize:6.5, color:"#9ca3af", fontFamily:"'Inter',sans-serif" }}>
                      Biasa
                    </span>
                  </div>
                  {selectedMonths.map(m => {
                    const mMult = getMultiplier(m);
                    const barH  = Math.min(mMult * 4, 30);
                    return (
                      <div key={m} style={{ display:"flex", flexDirection:"column",
                        alignItems:"center", gap:2 }}>
                        <div style={{ width:20, height:barH,
                          background: mMult >= 4 ? "#b91c1c" : mMult >= 3 ? "#d97706" : channel.color,
                          borderRadius:2 }}/>
                        <span style={{ fontSize:6.5, color:"#6b7280",
                          fontFamily:"'JetBrains Mono',monospace", whiteSpace:"nowrap" }}>
                          {m}/{String(m).padStart(2,'0')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── Ref benchmark (collapsed) ── */}
            <div style={{ padding:"8px 10px", background:"#f0f9ff",
              border:"1px solid #bae6fd", borderRadius:8 }}>
              <div style={{ fontFamily:"'Inter',sans-serif", fontSize:9, fontWeight:700,
                color:"#0369a1", marginBottom:4 }}>
                📊 Benchmark Harbolnas Indonesia (Tokopedia, Shopee, Lazada):
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"2px 12px" }}>
                {Object.entries(TGL_KEMBAR_BENCHMARK).map(([m, v]) => {
                  const isSel = selectedMonths.includes(+m);
                  return (
                    <div key={m} style={{ display:"flex", gap:4, alignItems:"baseline",
                      fontWeight: isSel ? 800 : 400,
                      color: isSel ? "#0369a1" : "#64748b" }}>
                      <span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:8,
                        minWidth:36, fontWeight:700,
                        color: isSel ? "#b91c1c" : "#94a3b8" }}>
                        {m}/{String(+m).padStart(2,'0')} ×{v.mult}
                      </span>
                      <span style={{ fontSize:7.5, overflow:"hidden", whiteSpace:"nowrap",
                        textOverflow:"ellipsis", color: isSel ? "#0369a1" : "#9ca3af" }}>
                        {v.note.split('—')[1]?.trim()}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div style={{ marginTop:4, fontSize:7.5, color:"#9ca3af" }}>
                Ref: laporan Shopee, Tokopedia, Lazada seller reports (2022–2024)
              </div>
            </div>

          </div>
        )}
      </div>
    );
  }

  return null;
}

// ── CSS ───────────────────────────────────────────────────────
// ── Typography guide ──────────────────────────────────────────
// Syne        → page titles & hero numbers only
// Manrope     → ALL interface text: labels, descriptions, badges, buttons
// JetBrains   → actual data values: numbers, times, codes, volume figures
const CSS = `
/* ── TransForce Design System — Voice & Digital FTE ── */
/* Brand: Inter font · Red #D1102B · Slate-50 background */
.fc-app *{box-sizing:border-box;margin:0;padding:0}
::-webkit-scrollbar{width:5px;height:5px}
::-webkit-scrollbar-track{background:#f1f5f9}
::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:99px}

/* ── App shell ── */
.fc-app{font-family:'Inter',ui-sans-serif,system-ui,sans-serif;background:#f8fafc;flex:1;height:100%;display:flex;flex-direction:column;color:#0f172a;overflow:auto}

/* ── Header (step indicator bar) ── */
.fc-hdr{display:flex;align-items:center;padding:0 24px;gap:16px;background:#fff;border-bottom:1px solid #e2e8f0;height:52px;flex-shrink:0}
.fc-logo{font-family:'Inter',sans-serif;font-weight:900;font-size:10px;color:#D1102B;white-space:nowrap;text-transform:uppercase;letter-spacing:.2em}
.fc-logo-sub{font-family:'Inter',sans-serif;font-size:8.5px;color:#94a3b8;letter-spacing:.18em;font-weight:700;text-transform:uppercase}
.fc-divv{width:1px;height:22px;background:#e2e8f0;flex-shrink:0}

/* ── Step nav ── */
.fc-steps{display:flex;align-items:center;gap:0;flex:1;justify-content:center}
.fc-step-item{display:flex;align-items:center}
.fc-step-pill{display:flex;align-items:center;gap:7px;padding:7px 12px;border-radius:8px;border:none;background:transparent;color:#94a3b8;font-size:10px;font-weight:700;cursor:pointer;transition:all .2s;font-family:'Inter',sans-serif;white-space:nowrap;letter-spacing:.06em;text-transform:uppercase}
.fc-step-pill:hover{color:#475569;background:#f1f5f9}
.fc-step-pill.active{background:#D1102B;color:#fff;box-shadow:0 4px 12px rgba(209,16,43,.25)}
.fc-step-pill.done{color:#16a34a}
.fc-step-num{width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:'Inter',sans-serif;font-size:10px;font-weight:700;background:#e2e8f0;transition:all .2s;flex-shrink:0;color:#64748b}
.fc-step-pill.active .fc-step-num{background:rgba(255,255,255,.3);color:#fff}
.fc-step-pill.done .fc-step-num{background:#dcfce7;color:#16a34a}
.fc-step-line{width:24px;height:1px;background:#e2e8f0}
.fc-counter{display:flex;align-items:center;gap:6px;padding:5px 12px;background:rgba(209,16,43,.06);border:1px solid rgba(209,16,43,.15);border-radius:99px;flex-shrink:0}
.fc-counter-dot{width:6px;height:6px;border-radius:50%;background:#D1102B}
.fc-counter-txt{font-family:'Inter',sans-serif;font-size:10px;color:#D1102B;font-weight:700;letter-spacing:.02em}

/* ── Page layout ── */
.fc-page{width:100%;padding:24px 24px 48px}
.fc-pg-head h1{font-family:'Inter',sans-serif;font-weight:800;font-size:20px;letter-spacing:-.4px;color:#0f172a;margin-bottom:4px}
.fc-pg-head p{color:#64748b;font-size:12.5px;line-height:1.7;margin-bottom:20px;font-family:'Inter',sans-serif}
.fc-sec-lbl{font-family:'Inter',sans-serif;font-size:10px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#94a3b8;margin-bottom:10px}

/* ── Channel cards ── */
.fc-ch-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;margin-bottom:20px}
.fc-ch-card{border-radius:12px;border:1.5px solid #e2e8f0;background:#fff;padding:14px 10px;cursor:pointer;transition:all .18s;text-align:center;position:relative;overflow:hidden;box-shadow:0 1px 3px rgba(15,23,42,.05)}
.fc-ch-card:hover{transform:translateY(-2px);box-shadow:0 4px 12px rgba(15,23,42,.1)}
.fc-ch-card.on{transform:translateY(-2px);box-shadow:0 4px 16px rgba(15,23,42,.1)}

/* ── Parameter matrix ── */
.fc-mat-wrap{overflow-x:auto;border-radius:12px;border:1px solid #e2e8f0;box-shadow:0 1px 6px rgba(15,23,42,.06);background:#fff}

/* Corner header */
.fc-mat-th-corner{padding:12px 14px;background:#f8fafc;border-right:2px solid #D1102B;border-bottom:2px solid #e2e8f0;min-width:220px;position:sticky;left:0;z-index:10}
.fc-mat-th-corner-title{font-family:'Inter',sans-serif;font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px}
.fc-mat-th-corner-sub{font-family:'Inter',sans-serif;font-size:11px;color:#94a3b8}

/* Channel column headers */
.fc-mat-th-ch{padding:10px 12px;background:#f8fafc;border-left:1px solid #e2e8f0;border-bottom:2px solid #e2e8f0;text-align:center;min-width:250px}
.fc-mat-ch-name{font-family:'Inter',sans-serif;font-size:12px;font-weight:700;letter-spacing:.2px;margin-bottom:4px}
.fc-mat-ch-type{display:inline-flex;padding:2px 8px;border-radius:99px;font-family:'Inter',sans-serif;font-size:10px;font-weight:600}

/* Param row label column */
.fc-mat-td-param{background:#f8fafc;border-right:2px solid #D1102B;border-bottom:1px solid #e2e8f0;position:sticky;left:0;z-index:5;min-width:240px}
.fc-param-row{padding:14px 16px}
.fc-param-lbl{font-family:'Inter',sans-serif;font-size:12.5px;font-weight:700;color:#0f172a;margin-bottom:3px;line-height:1.3}
.fc-param-desc{font-family:'Inter',sans-serif;font-size:10.5px;color:#94a3b8;line-height:1.5}

/* Value cells */
.fc-mat-td-val{border-left:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;vertical-align:top;background:#fff;min-width:260px;padding:12px 14px}
.fc-mat-inp{width:100%;background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:8px;padding:7px 10px;color:#0f172a;font-family:'Inter',sans-serif;font-size:12px;font-weight:500;outline:none;transition:all .18s;-webkit-appearance:none}
.fc-mat-inp:focus{border-color:#D1102B;box-shadow:0 0 0 3px rgba(209,16,43,.08);background:#fff}
.fc-mat-inp::placeholder{color:#cbd5e1;font-weight:400}
.fc-unit-badge{font-family:'Inter',sans-serif;font-size:10px;color:#94a3b8;margin-top:2px;display:block;font-weight:500}

/* Alternating row backgrounds */
.fc-mat-tr:nth-child(even) .fc-mat-td-val{background:#fafbfc}
.fc-mat-tr:nth-child(even) .fc-mat-td-param{background:#f1f5f9}
.fc-mat-tr:nth-child(odd) .fc-mat-td-param{background:#f8fafc}
.fc-mat-tr:hover .fc-mat-td-val{background:#fef2f2}
.fc-mat-tr:hover .fc-mat-td-param{background:#fef2f2}
.fc-mat-tr:hover .fc-mat-td-param .fc-param-lbl{color:#D1102B}

/* ── Buttons — TransForce style ── */
.fc-btn-p{padding:10px 22px;border-radius:8px;border:1.5px solid rgba(209,16,43,.3);background:rgba(209,16,43,.07);color:#D1102B;font-family:'Inter',sans-serif;font-weight:700;font-size:12.5px;cursor:pointer;transition:all .18s}
.fc-btn-p:hover{background:rgba(209,16,43,.12);border-color:rgba(209,16,43,.5)}
.fc-btn-p:disabled{opacity:.35;cursor:not-allowed}
.fc-btn-s{padding:10px 18px;border-radius:8px;border:1.5px solid #e2e8f0;background:#fff;color:#64748b;font-family:'Inter',sans-serif;font-weight:600;font-size:12.5px;cursor:pointer;transition:all .18s}
.fc-btn-s:hover{border-color:#94a3b8;color:#334155;background:#f8fafc}
.fc-btn-row{display:flex;gap:8px;margin-top:20px;align-items:center}

/* ── Progress bar ── */
.fc-progress-wrap{margin-top:14px;padding:12px 16px;background:#fff;border-radius:10px;border:1px solid #e2e8f0;display:flex;flex-wrap:wrap;gap:16px}

/* ── Summary cards ── */
.fc-sum-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;box-shadow:0 1px 3px rgba(15,23,42,.04)}
.fc-sum-num{font-family:'JetBrains Mono',monospace;font-size:20px;font-weight:700;line-height:1;margin-bottom:3px}
.fc-sum-lbl{font-family:'Inter',sans-serif;font-size:11px;color:#64748b;font-weight:500}

@keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
@keyframes pop{0%{transform:scale(.96);opacity:0}100%{transform:scale(1);opacity:1}}
`;

// ── Main Component ────────────────────────────────────────────

// ── Ringkasan Parameter Sidebar ───────────────────────────────
function RingkasanSidebar({ ch, onHitung }) {
  const color = ch?.color ?? '#D1102B';

  return (
    <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14,
      overflow: 'hidden', position: 'sticky', top: 16 }}>
      {/* Header */}
      <div style={{ padding: '12px 16px', background: `${color}08`,
        borderBottom: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: `${color}15`,
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {ch && <ch.Icon color={color} size={18} />}
        </div>
        <div>
          <div style={{ fontFamily: "'Inter',sans-serif", fontWeight: 800, fontSize: 13, color: '#1a1a1a' }}>
            {ch?.label ?? '—'} Channel
          </div>
          <div style={{ fontSize: 9, fontWeight: 700, padding: '1px 7px', borderRadius: 5,
            display: 'inline-block', marginTop: 2,
            background: TYPE_BG[ch?.type ?? 'realtime'], color: TYPE_COLOR[ch?.type ?? 'realtime'],
            fontFamily: "'Inter',sans-serif" }}>
            {TYPE_LABEL[ch?.type ?? 'realtime']}
          </div>
        </div>
      </div>

      {/* Hitung FTE button */}
      <div style={{ padding: '14px 16px' }}>
        <button onClick={onHitung}
          style={{ width: '100%', padding: '10px', background: `linear-gradient(135deg,#7f1d1d,#b91c1c)`,
            border: 'none', borderRadius: 9, color: '#fff',
            fontFamily: "'Inter',sans-serif", fontSize: 12, fontWeight: 800, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          🧮 Hitung FTE
        </button>
      </div>
    </div>
  );
}

export default function Forecasting() {
  const [step,   setStep]   = useState("params");
  const [active, setActive] = useState(DEFAULT_ACTIVE);
  const [params, setParams] = useState(() => {
    const p = {};
    ALL_CHANNELS.forEach(ch => { p[ch.id] = defaultParams(ch.type); });
    return p;
  });
  const [volumeModal,      setVolumeModal]      = useState(null);
  const [calcMode,         setCalcMode]         = useState('erlang');
  const [selectedParamCh,  setSelectedParamCh]  = useState(() => ALL_CHANNELS[0]?.id ?? 'phone');

  const activeList = ALL_CHANNELS.filter(c => active[c.id]);

  const toggleCh  = id => setActive(p => ({ ...p, [id]: !p[id] }));
  const setField  = (chId, rowId, val) => setParams(p => ({ ...p, [chId]: { ...p[chId], [rowId]: val } }));
  const getField  = (chId, rowId) => params[chId]?.[rowId];

  const activeChannel = volumeModal ? ALL_CHANNELS.find(c => c.id === volumeModal) : null;

  // Count filled fields
  const filledCount = chId => PARAM_ROWS.filter(r => {
    const v = getField(chId, r.id);
    if (v == null || v === "") return false;
    if (typeof v === "object" && "summary" in v) return !!v.summary;
    return true;
  }).length;

  const steps = [
    { id: "params", label: "Isi Parameter" },
    { id: "result", label: "Hasil Kalkulasi" },
  ];
  const stepIdx = steps.findIndex(s => s.id === step);

  return (
    <>
      <style>{CSS}</style>
      {volumeModal && activeChannel && (
        <VolumeModal
          channel={activeChannel}
          value={getField(volumeModal, "volume")}
          onSave={val => { setField(volumeModal, "volume", val); setVolumeModal(null); }}
          onClose={() => setVolumeModal(null)}
        />
      )}

      <div className="fc-app">
        <header className="fc-hdr">
          <div>
            <div className="fc-logo">FTE CALC</div>
            <div className="fc-logo-sub">PARAMETER SETUP</div>
          </div>
          <div className="fc-divv" />
          <nav className="fc-steps">
            {steps.map((s, i) => (
              <div key={s.id} className="fc-step-item">
                <button className={`fc-step-pill ${step === s.id ? "active" : ""} ${stepIdx > i ? "done" : ""}`}
                  onClick={() => stepIdx >= i && setStep(s.id)}>
                  <span className="fc-step-num">{stepIdx > i ? "✓" : i + 1}</span>
                  {s.label}
                </button>
                {i < steps.length - 1 && <div className="fc-step-line" />}
              </div>
            ))}
          </nav>
          <div className="fc-counter">
            <div className="fc-counter-dot" />
            <span className="fc-counter-txt">{activeList.length} CHANNEL</span>
          </div>
        </header>

        <div className="fc-page">

          {/* ══ STEP 1: ISI PARAMETER ══ */}
          {step === "params" && (() => {
            // Ensure selectedParamCh is valid — fallback ke channel pertama aktif
            const curCh = ALL_CHANNELS.find(c => c.id === selectedParamCh) ?? ALL_CHANNELS[0];
            const isActive = (id) => !!active[id];

            return (
              <div style={{ animation: "fadeUp .35s ease" }}>
                <div className="fc-pg-head" style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    flexWrap: 'wrap', gap: 10, marginBottom: 6 }}>
                    <h1 style={{ margin: 0 }}>Parameter per Channel</h1>
                    {/* calcMode toggle — sync dengan Step 2 */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8,
                      padding: '6px 10px', background: '#f9fafb', borderRadius: 9,
                      border: '1px solid #e5e7eb' }}>
                      <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 10,
                        fontWeight: 700, color: '#6b7280' }}>Mode Algoritma</span>
                      {[
                        { id: 'erlang', label: 'Erlang C' },
                        { id: 'mathematical', label: 'Workload Model' },
                      ].map(opt => (
                        <button key={opt.id} onClick={() => setCalcMode(opt.id)}
                          style={{ padding: '4px 10px', borderRadius: 7, border: '1.5px solid',
                            borderColor: calcMode === opt.id ? '#D1102B' : '#d1d5db',
                            background: calcMode === opt.id ? '#D1102B' : '#fff',
                            color: calcMode === opt.id ? '#fff' : '#374151',
                            fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 700,
                            cursor: 'pointer', transition: 'all .15s' }}>
                          {opt.label}
                          {calcMode === opt.id && <span style={{ marginLeft:4, fontSize:8, opacity:.8 }}>aktif</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p style={{ margin: 0 }}>Isi parameter operasional untuk setiap channel aktif. Semua field akan digunakan sebagai input{calcMode === 'erlang' ? ' Erlang C' : ' Workload Model'}.</p>
                </div>

                {/* ── PPH-Style compact table + sidebar ── */}
                <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>

                  {/* LEFT: PPH-style compact params table */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <CompactParamsTable
                      channels={ALL_CHANNELS}
                      activeMap={active}
                      params={params}
                      onToggle={id => {
                        toggleCh(id);
                        if (!active[id]) setSelectedParamCh(id);
                        else {
                          const next = ALL_CHANNELS.find(c => c.id !== id && active[c.id]);
                          if (next) setSelectedParamCh(next.id);
                        }
                      }}
                      onSetField={setField}
                      onOpenVolume={id => setVolumeModal(id)}
                      calcMode={calcMode}
                    />


                  </div>

                  {/* RIGHT: sidebar */}
                  <div style={{ width: 280, flexShrink: 0 }}>
                    <RingkasanSidebar
                      ch={curCh}
                      onHitung={() => setStep("result")}
                    />
                  </div>
                </div>
              </div>
            );
          })()}

          {/* STEP 3 removed — review now embedded in sidebar */}
          {step === "review_disabled" && (
            <div>

              {/* Summary strip */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 10, marginBottom: 20 }}>
                <div style={{ background: "#fff5f5", border: "1px solid rgba(209,16,43,.2)", borderRadius: 14, padding: "14px 16px" }}>
                  <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 22, fontWeight: 700, color: "#D1102B" }}>{activeList.length}</div>
                  <div style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>Channel Aktif</div>
                </div>
                {activeList.map(c => {
                  const filled = filledCount(c.id);
                  const ok = filled === PARAM_ROWS.length;
                  return (
                    <div key={c.id} style={{ background: "#fff", border: `1px solid ${c.color}20`, borderLeft: `3px solid ${c.color}`, borderRadius: 14, padding: "14px 16px", cursor: "pointer" }} onClick={() => setStep("params")}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                        <c.Icon color={c.color} size={20} />
                        <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 99, background: ok ? "#dcfce7" : "#fef9c3", color: ok ? "#15803d" : "#b45309", fontFamily: "'JetBrains Mono',monospace" }}>{filled}/{PARAM_ROWS.length}</span>
                      </div>
                      <div style={{ fontFamily: "'Inter',sans-serif", fontWeight: 700, fontSize: 13, color: c.color, marginBottom: 2 }}>{c.label}</div>
                      <div style={{ fontSize: 10, color: "#6b7280" }}>{ok ? "✅ Lengkap" : "⚠ Ada yang kosong"}</div>
                    </div>
                  );
                })}
              </div>

              {/* Detail per channel */}
              {activeList.map(c => (
                <div key={c.id} style={{ background: "#fff", border: `1px solid ${c.color}20`, borderLeft: `4px solid ${c.color}`, borderRadius: 14, marginBottom: 14, overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,.05)" }}>
                  <div style={{ padding: "12px 18px", background: "#f9fafb", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: `${c.color}12`, border: `1px solid ${c.color}25`, display: "flex", alignItems: "center", justifyContent: "center" }}><c.Icon color={c.color} size={18} /></div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontFamily: "'Inter',sans-serif", fontWeight: 700, fontSize: 14, color: "#1a1a1a" }}>{c.label}</div>
                      <div style={{ fontFamily: "Manrope,sans-serif", fontSize: 11, fontWeight: 600, color: TYPE_COLOR[c.type], marginTop: 2 }}>{TYPE_LABEL[c.type]}</div>
                    </div>
                    <button onClick={() => setStep("params")} style={{ padding: "5px 12px", borderRadius: 8, border: `1px solid ${c.color}30`, background: `${c.color}08`, color: c.color, fontSize: 11, cursor: "pointer", fontFamily: "'Inter',sans-serif", fontWeight: 700 }}>Edit →</button>
                  </div>
                  {/* Parameter grid — KECUALI volume (dirender terpisah di bawah) */}
                  <div style={{ padding: "14px 18px", display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: "10px 20px" }}>
                    {PARAM_ROWS.filter(row => row.type !== "volume").map(row => {
                      const v = getField(c.id, row.id);
                      let display = "—";
                      if (v != null) {
                        if (row.type === "ops_hours") {
                          if (v.mon !== undefined) {
                            const active = DAYS_CFG.filter(d => v[d.id]?.enabled);
                            const summary = active.map(d => {
                              const cfg = v[d.id];
                              return `${d.label}${cfg.is24h ? "(24H)" : `(${cfg.start}–${cfg.end})`}`;
                            }).join(" · ");
                            display = `${active.length} hari · avg ${avgDailyOpsHours(v).toFixed(1)}j/hr — ${summary}`;
                          } else {
                            display = v.is24h ? "24 JAM" : `${v.start} – ${v.end}`;
                          }
                        }
                        else if (row.type === "work_pattern") {
                          if (v.type) {
                            const val2 = validateWorkPattern(v);
                            display = `${WORK_PATTERNS[v.type]?.label ?? v.type} · ${val2?.workDays}h kerja · ${fmtHours(val2?.jamKerja)}/hari kerja · +${fmtHours(val2?.istirahat)} istirahat = ${fmtHours(val2?.durasiShift)} shift · ${val2?.isValid?"✓":"⚠"}`;
                          }
                        }
                        else if (row.type === "sla")      display = `${v.pct}% / ${v.value} ${v.unit}`;
                        else if (row.type === "aht")      display = `${v.value} ${v.unit}`;
                        else if (row.type === "concurrent") display = typeof v === "number" ? `${v}×` : "1×";
                        else if (row.type === "percent")  display = `${v}%`;
                        else if (row.type === "percent_range") display = `${v.min}% – ${v.max}%`;
                        else if (row.type === "integer")  display = `${v}${row.unit ? " " + row.unit : ""}`;
                        else if (row.type === "outbound_type") {
                          const ot = OUTBOUND_TYPES[v];
                          display = ot ? `${ot.icon} ${ot.label} — ${ot.desc}` : v;
                        }
                      }
                      return (
                        <div key={row.id}>
                          <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 3 }}>{row.label}</div>
                          <div style={{ fontSize: 13, color: display === "—" ? "#d1d5db" : "#1a1a1a", fontWeight: display === "—" ? 400 : 600, fontFamily: "'Inter',sans-serif", lineHeight: 1.4 }}>
                            {display !== "—" && <span style={{ color: c.color, fontWeight: 700 }}>{display}</span>}
                            {display === "—" && "—"}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Volume — card terpisah di bawah parameter agar punya lebih banyak ruang */}
                  {(() => {
                    const volRow = PARAM_ROWS.find(r => r.type === "volume");
                    if (!volRow) return null;
                    const v = getField(c.id, volRow.id);
                    if (!v) return (
                      <div style={{ margin: "0 18px 14px", padding: "10px 14px", background: "#fef9c3", border: "1px solid #fde68a", borderRadius: 10, fontSize: 11, color: "#b45309", fontWeight: 600 }}>
                        ⚠ Volume belum diisi — klik Edit untuk mengisi volume forecast
                      </div>
                    );
                    return (
                      <div style={{ margin: "0 18px 14px", border: `1px solid ${c.color}20`, borderRadius: 10, overflow: "hidden" }}>
                        {/* Header volume card */}
                        <div style={{ padding: "8px 14px", background: `${c.color}06`, borderBottom: `1px solid ${c.color}15`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                          <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 800, color: c.color, textTransform: "uppercase", letterSpacing: .4 }}>
                            Total Volume Forecast
                          </div>
                          <button onClick={() => setVolumeModal(c.id)}
                            style={{ padding: "3px 10px", border: `1px solid ${c.color}30`, borderRadius: 6, background: `${c.color}08`, color: c.color, fontSize: 10, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
                            Edit Volume
                          </button>
                        </div>
                        {/* Content */}
                        {v.volSummary
                          ? <VolumeSummaryCard vs={v.volSummary} color={c.color} fileName={v.fileName} />
                          : (
                            <div style={{ padding: "10px 14px" }}>
                              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 13, fontWeight: 700, color: c.color }}>{v.summary ?? "—"}</span>
                              {v.tab === "monthly" && v.histMonths?.length >= 1 && (
                                <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 6 }}>
                                  {[...v.histMonths].sort((a,b) => a.key.localeCompare(b.key)).map(m => (
                                    <div key={m.key} style={{ padding: "3px 10px", borderRadius: 6, background: `${c.color}08`, border: `1px solid ${c.color}20`, fontSize: 10 }}>
                                      <span style={{ fontWeight: 600, color: "#374151" }}>{m.label}: </span>
                                      <span style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, color: c.color }}>{m.volume.toLocaleString("id-ID")}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )
                        }
                      </div>
                    );
                  })()}
                </div>
              ))}

              {/* CTA */}
              <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderLeft: "4px solid #D1102B", borderRadius: 14, padding: "18px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, boxShadow: "0 2px 8px rgba(0,0,0,.06)" }}>
                <div>
                  <div style={{ fontFamily: "'Inter',sans-serif", fontWeight: 800, fontSize: 15, color: "#1a1a1a", marginBottom: 4 }}>Parameter siap! Lanjut ke Kalkulator HC</div>
                  <div style={{ fontSize: 12, color: "#6b7280" }}>{activeList.length} channel · Erlang C · Workload Model</div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="fc-btn-s" onClick={() => setStep("params")}>← Edit</button>
                  <button className="fc-btn-p" onClick={() => setStep("result")} style={{ background: "linear-gradient(135deg,rgba(209,16,43,.12),rgba(220,38,38,.08))", borderColor: "rgba(209,16,43,.5)", padding: "10px 28px", fontSize: 13 }}>
                    Hitung Kebutuhan HC →
                  </button>
                </div>
              </div>

              <div style={{ marginTop: 12, padding: "10px 14px", background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 10, fontFamily: "Manrope,sans-serif", fontSize: 12, color: "#9ca3af", lineHeight: 2 }}>
                ✦ Erlang C: Voice, Live Chat, WhatsApp, Email, Social Media<br />
                ✦ Workload Model (mode Workload): semua channel<br />
                ✦ Shrinkage, Occupancy & Volume dari parameter ini otomatis menjadi input kalkulasi
              </div>

              <div className="fc-btn-row">
                <button className="fc-btn-s" onClick={() => setStep("params")}>← Kembali</button>
              </div>
            </div>
          )}

          {/* ══ STEP 2: HASIL KALKULASI ══ */}
          {step === "result" && (
            <ResultStep
              activeList={activeList}
              params={params}
              onBack={() => setStep("params")}
              calcMode={calcMode}
              setCalcMode={setCalcMode}
              focusChannelId={selectedParamCh}
            />
          )}

        </div>
      </div>
    </>
  );
}

// ── Erlang C helpers (refined) ────────────────────────────────
// Formula dasar: metode rekursif erlangB → erlangC → SL
// Refined: input validation, numerical stability, precision guard

const ERLANG_ACCURACY = 0.00001; // batas akurasi: SL > 99.999% dianggap terpenuhi

// erlangB: probabilitas semua N server sibuk (Erlang B / loss formula)
// Rekursif stabil: B(n) = (A·B(n-1)) / (n + A·B(n-1)), B(0)=1
function erlangB(N, A) {
  if (N <= 0 || A <= 0) return 0;
  const maxN = Math.floor(N);
  let B = 1;
  for (let i = 1; i <= maxN; i++) {
    const denom = i + A * B;
    if (denom === 0) return 0; // guard terhadap pembagian nol
    B = (A * B) / denom;
  }
  return Math.min(Math.max(B, 0), 1);
}

// erlangC: probabilitas caller masuk antrian (Erlang C / delay formula)
// C = B / (1 - ρ·(1-B))  dimana ρ = A/N (utilisasi)
// Catatan: 1 - ρ·(1-B) = ρ·B + (1-ρ) — dua ekspresi matematika identik,
// bentuk 1 - ρ·(1-B) lebih stabil untuk ρ mendekati 1
function erlangC(N, A) {
  if (N <= 0 || A <= 0) return 0;
  const rho = A / N;
  if (rho >= 1) return 1; // utilisasi ≥ 100%: semua caller antri
  const B     = erlangB(N, A);
  const denom = 1 - rho * (1 - B);
  if (denom <= 0) return 1; // guard numerik
  return Math.min(Math.max(B / denom, 0), 1);
}

// calcSL: % caller terjawab dalam threshold waktu (Service Level)
// SL = 1 − C(N,A) × e^(−(N−A)×t/AHT)
// Positif exponent: (N-A) selalu > 0 karena N > A (dijaga di bawah)
function calcSL(N, A, AHT_sec, thresh_sec) {
  if (A <= 0) return 1;  // tidak ada traffic → SL sempurna
  if (N <= 0) return 0;
  if (A / N >= 1) return 0; // utilisasi ≥ 100%
  const C        = erlangC(N, A);
  const exponent = -(N - A) * thresh_sec / AHT_sec; // selalu negatif → exp ∈ (0,1]
  const sl       = 1 - C * Math.exp(exponent);
  return Math.min(Math.max(sl, 0), 1);
}

// findN: cari N minimum agar SL ≥ targetSL
// Mulai dari ceil(A)+1 (utilisasi < 100%), increment hingga target tercapai
// Guard: maxIter = max(500, N×100) untuk convergence guarantee
function findN(A, AHT_sec, thresh_sec, targetSL) {
  if (A <= 0) return 0;
  if (targetSL <= 0) return 1;
  const target = Math.min(targetSL, 1 - ERLANG_ACCURACY);

  // Titik awal: utilisasi harus < 100% agar Erlang C valid
  let N = Math.max(1, Math.ceil(A));
  while (A / N >= 1) N++;

  const maxIter = Math.max(500, N * 100);
  for (let i = 0; i < maxIter; i++) {
    if (A / N < 1) {
      const sl = calcSL(N, A, AHT_sec, thresh_sec);
      // Terpenuhi jika SL ≥ target ATAU SL sudah sangat mendekati 100%
      if (sl >= target || sl > (1 - ERLANG_ACCURACY)) return N;
    }
    N++;
  }
  return N;
}

// ── VBA-equivalent WFM agent calculators ──────────────────────
// Implements: Agents(), AgentsNonVoice(), SLA() dari WFM VBA module
// Perbedaan utama dari findN lama:
//   - Voice: effective calls dikurangi abandonment rate sesuai SLA target
//   - Non-voice: tidak ada abandonment, dibagi concurrency oleh caller
//   - Occupancy constraint hanya pada voice (sesuai VBA)

// Tabel abandonment rate berdasarkan SLA% target (index 0–100)
const ABD_RATE_TABLE = [
  0.67,  0.665, 0.658, 0.65,  0.642, 0.638, 0.63,  0.622, 0.619, 0.611, // 0-9
  0.605, 0.599, 0.59,  0.581, 0.576, 0.57,  0.565, 0.559, 0.54,  0.541, // 10-19
  0.536, 0.53,  0.522, 0.515, 0.509, 0.5,   0.491, 0.488, 0.48,  0.471, // 20-29
  0.468, 0.459, 0.452, 0.448, 0.44,  0.431, 0.426, 0.42,  0.411, 0.405, // 30-39
  0.4,   0.391, 0.386, 0.38,  0.371, 0.369, 0.36,  0.351, 0.345, 0.34,  // 40-49
  0.332, 0.326, 0.319, 0.311, 0.305, 0.299, 0.291, 0.286, 0.279, 0.271, // 50-59
  0.266, 0.259, 0.251, 0.245, 0.239, 0.231, 0.225, 0.219, 0.21,  0.205, // 60-69
  0.199, 0.191, 0.182, 0.179, 0.17,  0.165, 0.159, 0.15,  0.145, 0.139, // 70-79
  0.131, 0.125, 0.119, 0.111, 0.105, 0.1,   0.091, 0.085, 0.079, 0.071, // 80-89
  0.065, 0.059, 0.053, 0.046, 0.038, 0.03,  0.025, 0.02,  0.013, 0.008, // 90-99
  0,                                                                        // 100
];

// findSlotsVoice: SLA-only iterative Erlang C (tanpa abandonment), selaras dengan
// VBA HC_ErlangC_Raw/FindMinAgents yang dipakai formula live di export XLSM —
// Mengembalikan N (agen minimum untuk SLA, setelah occupancy constraint, SEBELUM shrinkage)
function findSlotsVoice({ slaPct, slaThr_sec, callsPerHour, aht_sec, maxOcc, duration = 3600 }) {
  if (callsPerHour <= 0) return 0;
  if (callsPerHour < 1) return 1; // standby: ada ops tapi traffic sangat kecil
  const maxOccD  = Math.min(1, Math.max(0.1, maxOcc > 1 ? maxOcc / 100 : maxOcc));
  const slaD     = Math.min(1, Math.max(0, slaPct > 1 ? slaPct / 100 : slaPct));
  const A = callsPerHour * aht_sec / duration;
  let N   = Math.max(1, Math.floor(A) + 1);
  let B   = erlangB(N, A);
  for (let i = 0; i <= 5000; i++) {
    const util   = Math.min(0.9999, A / N);
    const C      = B / (util * B + (1 - util));
    const expPow = Math.min(700, (A - N) * slaThr_sec / aht_sec); // (A-N) < 0
    const sl     = Math.max(0, 1 - C * Math.exp(expPow));
    if (sl >= slaD || sl > 1 - ERLANG_ACCURACY) break;
    N++;
    B = (A * B) / (N + A * B);
  }
  while (A / N > maxOccD) N++;
  return Math.max(1, N);
}

// findSlotsNonVoice: VBA AgentsNonVoice() — iterative Erlang C tanpa abandonment
// Mengembalikan virtual slots N. Caller membagi dengan concurrency dan menerapkan shrinkage.
// `maxOcc` (opsional): ceiling occupancy target (mis. 0.85) — sama seperti pada
// findSlotsVoice, N dinaikkan lagi bila A/N masih melebihi ceiling setelah SLA terpenuhi,
// agar Async/Chat (Erlang C) konsisten menghormati "Target Occupancy" seperti Voice.
function findSlotsNonVoice({ slaPct, slaThr_sec, volume, aht_sec, maxOcc, duration = 3600 }) {
  if (volume <= 0) return 0;
  if (volume < 1) return 1; // standby
  const slaD = Math.min(1, Math.max(0, slaPct > 1 ? slaPct / 100 : slaPct));
  const A    = volume * aht_sec / duration;
  let N      = Math.max(1, Math.floor(A) + 1);
  let B      = erlangB(N, A);
  for (let i = 0; i <= 5000; i++) {
    const util   = Math.min(0.9999, A / N);
    const C      = B / (util * B + (1 - util));
    const expPow = Math.min(700, (A - N) * slaThr_sec / aht_sec);
    const sl     = Math.max(0, 1 - C * Math.exp(expPow));
    if (sl >= slaD || sl > 1 - ERLANG_ACCURACY) break;
    N++;
    B = (A * B) / (N + A * B);
  }
  if (maxOcc != null) {
    const maxOccD = Math.min(1, Math.max(0.1, maxOcc > 1 ? maxOcc / 100 : maxOcc));
    while (A / N > maxOccD) N++;
  }
  return Math.max(1, N);
}

// calcActualSLA: hitung SLA% aktual dari jumlah agen untuk voice (dengan abandonment feedback)
function calcActualSLA({ agents, slaThr_sec, callsPerHour, aht_sec, duration = 3600 }) {
  if (callsPerHour <= 0) return 1;
  if (agents <= 0 || aht_sec <= 0) return 0;
  // Pass 1: estimasi SL tanpa abandonment untuk mendapat index abandonment
  const A0   = callsPerHour * aht_sec / duration;
  const util0 = Math.min(0.9999, A0 / agents);
  if (util0 >= 1) return 0;
  const B0   = erlangB(agents, A0);
  const C0   = B0 / (util0 * B0 + (1 - util0));
  const sl0  = Math.max(0, 1 - C0 * Math.exp(Math.min(700, (A0 - agents) * slaThr_sec / aht_sec)));
  // Pass 2: terapkan abandonment sesuai SL estimasi
  const abdIdx = Math.round(Math.min(1, Math.max(0, sl0)) * 100);
  const abd    = ABD_RATE_TABLE[abdIdx] ?? 0;
  const A      = callsPerHour * (1 - abd) * aht_sec / duration;
  const util   = Math.min(0.9999, A / agents);
  if (util >= 1) return 0;
  const B = erlangB(agents, A);
  const C = B / (util * B + (1 - util));
  return Math.min(1, Math.max(0, 1 - C * Math.exp(Math.min(700, (A - agents) * slaThr_sec / aht_sec))));
}

// ── Volume → avg hourly contacts ──────────────────────────────
function resolveAvgHourly(volData, opsHours, opsDaysMonth = 26) {
  if (!volData) return null;
  // Override langsung dari multi-month forecast
  if (volData?._avgHourlyOverride != null) return volData._avgHourlyOverride;
  const days = Math.max(1, opsDaysMonth);
  if (volData.tab === "manual" && volData.manualVal) {
    const v = +volData.manualVal;
    if (volData.manualType === "interval") return v;
    if (volData.manualType === "daily")    return v / Math.max(1, opsHours);
    if (volData.manualType === "monthly")  return v / (days * Math.max(1, opsHours));
  }
  if (volData.tab === "upload" && volData.parseRows?.length) {
    const total = volData.parseRows.reduce((s, r) => s + r.volume, 0);
    return total / volData.parseRows.length; // avg per row (interval)
  }
  if (volData.tab === "monthly" && volData.histMonths?.length) {
    const sorted = [...volData.histMonths].sort((a, b) => a.key.localeCompare(b.key));
    const avg = sorted.reduce((s, m) => s + m.volume, 0) / sorted.length;
    return avg / (days * Math.max(1, opsHours));  // pakai opsDaysMonth aktual
  }
  return null;
}

// ── Per-channel Erlang C calculation ─────────────────────────
function calcChannel(ch, p, roster = {}, targetYear = null, targetMonth = null, mode = 'erlang') {
  const { type } = ch;
  const isAsync   = type === "async";
  const isChat    = type === "semi";
  const isVoice   = type === "realtime";

  // Support both old flat structure and new dynamic structure
  const opsH = p.opsHours?.mon !== undefined  // format per-hari baru {mon:{...}, tue:{...}, ...}
    ? avgDailyOpsHours(p.opsHours)
    : p.opsHours?.pattern                      // format lama dengan .pattern
    ? avgDailyOpsHours(p.opsHours)
    : p.opsHours?.is24h ? 24
    : (p.opsHours?.start && p.opsHours?.end
        ? (+p.opsHours.end.split(":")[0] - +p.opsHours.start.split(":")[0]) : 24);
  const AHT_sec = p.aht?.unit === "menit" ? (p.aht.value ?? 5) * 60 : (p.aht?.value ?? 300);
  const shrink  = +(p.shrinkage ?? 25);
  const conc    = +(p.concurrent ?? 1);
  const slPct   = +(p.sla?.pct ?? 80) / 100;
  const slVal   = +(p.sla?.value ?? 20);
  const slUnit  = p.sla?.unit ?? "detik";

  const thresh_sec = slUnit.includes("jam")
    ? slVal * 3600
    : slUnit.includes("menit")
      ? slVal * 60
      : slVal;

  // opsDaysMonth harus dihitung SEBELUM resolveAvgHourly
  const opsPerWeekDays_early = p.opsHours && p.opsHours.mon !== undefined
    ? DAYS_CFG.filter(d => p.opsHours[d.id]?.enabled).length
    : 5;
  // opsDaysMonth_early: gunakan kalender aktual jika bulan/tahun tersedia
  const opsDaysMonth_early = (targetYear && targetMonth)
    ? calcOpsDaysInMonth(targetYear, targetMonth, p.opsHours)
    : Math.round((opsPerWeekDays_early / 7) * 30.44);

  const avgHourly = resolveAvgHourly(p.volume, opsH, opsDaysMonth_early);
  if (!avgHourly && avgHourly !== 0) return null;

  const A_avg = (avgHourly * AHT_sec) / 3600;

  // ── Distribusi Traffic Harian → hitung A_peak ─────────────
  // Ketika distribusi aktif: konversi avg/jam ke volume per jam menggunakan %
  // distribusi, lalu cari jam dengan A tertinggi (A_peak) → input ke Erlang C
  // Ini jauh lebih akurat dari menggunakan A_avg karena Erlang C bersifat konveks
  // Distribusi digunakan oleh semua channel (termasuk async) untuk visualisasi heatmap
  // FTE kalkulasi async tetap pakai workload model, tapi distActive flag dikirim ke visualisasi
  const distCfg = p.distribution?.active ? p.distribution : null;
  let A = A_avg;
  let distPeakHour = null;
  let distPeakPct  = null;
  let distHourly   = null;   // array 24 nilai A per jam (untuk display)

  if (distCfg) {
    const opsHours_ = p.opsHours;
    const stdOpsC   = getStdOpsHours(opsHours_);  // sync dengan Operational Hours
    const opsStartH = stdOpsC.startH;
    const opsEndH   = stdOpsC.endH;
    // Peak Day Factor: untuk custom mode, ambil dari max(customWeekly)
    const presetKey    = distCfg.preset ?? 'banking';
    const customWkly   = distCfg.customWeekly;  // user's custom per-DOW factors
    const peakDayFactor = (() => {
      if (presetKey === 'custom' && customWkly?.length === 7) {
        // Auto-derive dari max customWeekly (sync dengan UI)
        return Math.max(1.0, Math.max(...customWkly));
      }
      return Math.max(1.0, Math.min(2.0, +(distCfg.peakDayFactor ?? DIST_PRESETS[presetKey]?.peakFactor ?? 1.0)));
    })();
    const dailyVol     = avgHourly * opsH * peakDayFactor;  // volume hari puncak
    const normalized   = buildDistHourly(presetKey, distCfg.customHourly, opsStartH, opsEndH);
    distHourly = normalized.map(pct => {
      const volH = dailyVol * pct / 100;
      return (volH * AHT_sec) / 3600;  // A per jam
    });
    const peakA = Math.max(...distHourly);
    if (peakA > 0) {
      distPeakHour = distHourly.indexOf(peakA);
      distPeakPct  = normalized[distPeakHour];
      // Erlang C uses peak A (queue theory is non-linear — peak hour drives staffing)
      // Workload model uses A_avg (linear workload — total hours matter, not peak)
      if (mode !== 'mathematical') {
        A = peakA;
      }
    }
  }

  // ── Occupancy target dari parameter (digunakan sebagai constraint staffing) ──
  // p.occupancy bisa berupa number (%) atau {min, max} (range %)
  // Untuk staffing: pakai MAX occupancy sebagai upper bound — agen tidak boleh terlalu busy
  const maxOccTarget = (() => {
    if (!p.occupancy) return 0.85;
    if (typeof p.occupancy === 'object') {
      const mx = p.occupancy.max ?? p.occupancy.min ?? 85;
      return Math.min(0.99, +mx / 100);
    }
    return Math.min(0.99, +p.occupancy / 100);
  })();

  let rawAgents, finalAgents, projSL, occupancy, erlangSlots = 0;

  if (mode === 'mathematical') {
    // ── Workload Model (Simple Workload) ─────────────────────────────────────
    // Formula dasar: rawAgents = ceil(A_avg / (maxOccupancy × concurrency))
    // A_avg = Erlangs rata-rata per jam (bukan peak) — workload model adalah linear
    // Menggunakan A_avg karena workload model tidak memodelkan antrian (non-queuing)
    // ─────────────────────────────────────────────────────────────────────────
    const effectiveConc = (isChat || isAsync) ? Math.max(1, conc) : 1;

    // Untuk async (email/socmed): formula sama dengan voice/chat — A / (maxOcc × conc)
    // TAT tidak mengubah jumlah agent yang dibutuhkan; TAT adalah SLA output,
    // bukan input ke staffing formula. Staffing ditentukan oleh throughput (workload).
    // rawAgents = ceil(A_avg / (maxOcc × concurrent))
    rawAgents   = Math.max(1, Math.ceil(A_avg / (maxOccTarget * effectiveConc)));
    finalAgents = Math.ceil(rawAgents / (1 - shrink / 100));
    projSL      = null; // workload model tidak menghasilkan SL prediction
    occupancy   = rawAgents > 0
      ? Math.min(100, (A_avg / (rawAgents * effectiveConc)) * 100)
      : null;
    erlangSlots = rawAgents;

  } else if (isAsync) {
    if (mode === 'erlang') {
      // ── Erlang C (Email / Social Media) — TAT sebagai threshold ──────────────
      // Menggunakan Erlang C dengan TAT dikonversi ke detik sebagai SLA threshold.
      // Konsisten dengan staffEmail() di wfm.js: findMinAgents(A, AHT_eff, TAT_sec, targetSL)
      // Untuk TAT panjang (mis. 24 jam), hasilnya mendekati ⌈A⌉+1 (minimum stable agents).
      const AHT_eff   = AHT_sec / Math.max(1, conc);
      const A_eff     = (avgHourly * AHT_eff) / 3600;
      const slots     = findSlotsNonVoice({ slaPct: slPct, slaThr_sec: thresh_sec, volume: avgHourly, aht_sec: AHT_eff, maxOcc: maxOccTarget });
      rawAgents   = Math.max(1, slots);
      finalAgents = Math.ceil(rawAgents / (1 - shrink / 100));
      projSL      = calcSL(slots, A_eff, AHT_eff, thresh_sec);
      occupancy   = slots > 0 ? Math.min(100, (A_eff / slots) * 100) : null;
      erlangSlots = slots;
    } else {
      // ── Workload Model (Email / Social Media) — mode mathematical ──────────
      // Formula: rawAgents = ceil(workload_per_hour / (TAT × concurrency × maxOccupancy))
      const workHours = (avgHourly * AHT_sec) / 3600; // agent-hours dibutuhkan per jam
      // Konversi TAT ke jam
      const tatHours = slUnit.includes("hari")   ? slVal * 24
                     : slUnit.includes("menit")  ? slVal / 60
                     : slUnit.includes("detik")  ? slVal / 3600
                     : slVal;
      const agentsForTAT  = Math.ceil(workHours / (Math.max(0.01, tatHours) * Math.max(1, conc)));
      const agentsForOcc  = tatHours > 0 && maxOccTarget > 0
        ? Math.ceil(workHours / (tatHours * maxOccTarget * Math.max(1, conc)))
        : agentsForTAT;
      rawAgents   = Math.max(agentsForTAT, agentsForOcc);
      finalAgents = Math.ceil(rawAgents / (1 - shrink / 100));
      projSL      = null;
      occupancy   = rawAgents > 0 && tatHours > 0
        ? Math.min(100, (workHours / (rawAgents * tatHours * Math.max(1, conc))) * 100)
        : null;
      erlangSlots = rawAgents;
    }

  } else if (isChat) {
    // ── Non-Voice Erlang C (Live Chat / WhatsApp) ──────────────────────────
    // Model baru: AHT dibagi concurrent → AHT_eff = AHT / conc
    // Erlang C dijalankan dengan AHT_eff, hasil = agents langsung (tidak /conc lagi)
    // Contoh: AHT=15min, conc=3 → AHT_eff=5min; A_eff = volume × 5min / interval
    const AHT_eff   = AHT_sec / Math.max(1, conc);
    const A_eff     = (avgHourly * AHT_eff) / 3600;  // traffic intensity efektif
    const slots     = findSlotsNonVoice({ slaPct: slPct, slaThr_sec: thresh_sec, volume: avgHourly, aht_sec: AHT_eff, maxOcc: maxOccTarget });
    rawAgents   = Math.max(1, slots);              // tidak dibagi conc lagi
    finalAgents = Math.ceil(rawAgents / (1 - shrink / 100));
    projSL      = calcSL(slots, A_eff, AHT_eff, thresh_sec);
    occupancy   = slots > 0 ? Math.min(100, (A_eff / slots) * 100) : null;
    erlangSlots = slots;

  } else {
    // ── Voice Erlang C dengan Abandonment Rate — VBA Agents() ──
    // Effective calls = calls × (1 - abdRate) berdasarkan SLA target
    // Lebih akurat: abandonment mengurangi traffic yang masuk antrian
    rawAgents   = findSlotsVoice({ slaPct: slPct, slaThr_sec: thresh_sec, callsPerHour: avgHourly, aht_sec: AHT_sec, maxOcc: maxOccTarget });
    finalAgents = Math.ceil(rawAgents / (1 - shrink / 100));
    projSL      = calcActualSLA({ agents: rawAgents, slaThr_sec: thresh_sec, callsPerHour: avgHourly, aht_sec: AHT_sec });
    // Occupancy menggunakan A_avg (bukan A/peakA) karena rawAgents dihitung dari avgHourly.
    // Ketika distribusi aktif, A = peakA tapi rawAgents = findSlotsVoice(avgHourly) →
    // menggunakan peakA / rawAgents_avg menghasilkan >100% yang menyesatkan.
    occupancy   = rawAgents > 0 ? Math.min(100, (A_avg / rawAgents) * 100) : null;
    erlangSlots = rawAgents;
  }

  // ── Sinkronisasi dengan Backlog Carry-over (lihat calcIntervalHCMatrix /
  // evalBacklogCarryover) — staffing throughput-based di atas bisa underestimate
  // utk channel async/chat ketika line menangkap volume di luar jam operasional
  // agent (mis. line 24/7): volume tsb menumpuk sebagai backlog dan butuh extra
  // kapasitas ("loading factor") di jam buka utk dikuras dlm batas TAT. Di sini
  // kita jalankan simulasi yang SAMA (representative day) dan pakai HASIL PUNCAK
  // (agent on-duty maksimum, sudah termasuk shrinkage) sbg lower-bound — sehingga
  // Rec HC pada card ringkasan tidak lebih rendah dari kebutuhan riil di
  // card "HC Requirement Interval".
  let backlogPeakAgents = null;
  if ((isAsync || isChat) && distCfg) {
    const tatHoursB  = thresh_sec / 3600;
    const stdOpsB    = getStdOpsHours(p.opsHours);
    const opsStartHB = stdOpsB.startH;
    const opsEndHB   = stdOpsB.endH;
    const lineRangeB = getLineHoursRange(p?.distribution?.lineHours, opsStartHB, opsEndHB);
    const lineSpanB  = lineRangeB.endH - lineRangeB.startH;
    if (tatHoursB >= 1 && lineSpanB > (opsEndHB - opsStartHB)) {
      const presetB    = distCfg.preset ?? 'banking';
      const rawDist24B = (presetB === 'custom' && distCfg.customHourly?.length === 24)
        ? distCfg.customHourly : (DIST_RAW[presetB] ?? DIST_RAW.banking);
      const hourlyDistLineB  = normalizeDist(rawDist24B, lineRangeB.startH, lineRangeB.endH);
      const repDayVolB       = avgHourly * opsH; // representative daily volume (basis sama dgn dailyAvg)
      const arrivals24B      = hourlyDistLineB.map(pct => repDayVolB * pct / 100);
      const baselineAgents24B = Array.from({ length: 24 }, (_, h) =>
        (h >= opsStartHB && h < opsEndHB) ? finalAgents : 0);
      const AHT_eff_secB = (isChat || isAsync) ? AHT_sec / Math.max(1, conc) : AHT_sec;
      const evalB = evalBacklogCarryover({
        arrivals24: arrivals24B, baselineAgents24: baselineAgents24B,
        AHT_eff_sec: AHT_eff_secB, occupancy: maxOccTarget,
        tatHours: tatHoursB, opsStartH: opsStartHB,
      });
      backlogPeakAgents = Math.max(...evalB.agentsByHour24);
    }
  }
  // Lower-bound: gunakan puncak backlog-adjusted bila lebih tinggi dari
  // baseline throughput-based — final HC tidak boleh lebih rendah dari yang
  // dibutuhkan utk menguras backlog dlm TAT pada jam buka.
  if (backlogPeakAgents != null && backlogPeakAgents > finalAgents) {
    finalAgents = backlogPeakAgents;
    rawAgents   = Math.max(rawAgents, Math.ceil(finalAgents * (1 - shrink / 100)));
  }

  // FTE & Roster — using jamKerja (paid hours), NOT durasiShift
  const wp            = p.workPattern;
  const wpWorkDays    = wp ? getWorkDays(wp) : 5;
  const wpJamKerja    = wp ? getJamKerja(wp) : 8;
  const wpIstirahat   = wp ? getIstirahat(wp) : 1;
  const wpDurasiShift = wpJamKerja + wpIstirahat;
  // FTE per hari: rawAgents × opsH / jamKerja / (1-shrinkage)
  // Konsisten dengan formula Excel R = ROUNDUP(P×F/(staffed×(1-shrink)))
  // sehingga card dan XLSM export menghasilkan Rec HC yang sama
  const ftePerDay = (() => {
    if (mode === 'mathematical') {
      const ec = (isChat || isAsync) ? Math.max(1, conc) : 1;
      const totalStaffedHrsPerDay = (A_avg * opsH) / (maxOccTarget * ec);
      return Math.max(1, Math.ceil(totalStaffedHrsPerDay / (wpJamKerja * (1 - shrink / 100))));
    }
    return Math.ceil((rawAgents * opsH) / (wpJamKerja * (1 - shrink / 100)));
  })();
  // Gunakan nilai yang sudah dihitung di atas (opsPerWeekDays_early / opsDaysMonth_early)
  const opsPerWeekDays = opsPerWeekDays_early;
  // Hari operasional center per bulan — aktual jika bulan/tahun tersedia, rata-rata jika tidak
  const opsDaysMonth = (targetYear && targetMonth)
    ? calcOpsDaysInMonth(targetYear, targetMonth, p.opsHours)
    : opsDaysMonth_early;
  // Hari efektif per agen per bulan = hari kerja pattern - cuti - libnas
  const cutiPerMonth   = Math.max(0, +(roster?.cutiDays ?? 0));
  const libnasDays     = Math.max(0, +(roster?.holidays  ?? 0));
  // Hari kerja agen aktual — hitung dari kalender bulan target, bukan rata-rata 30.44
  const agentWorkDaysMonth = (targetYear && targetMonth)
    ? calcAgentWorkDaysInMonth(targetYear, targetMonth, wpWorkDays)
    : Math.round((wpWorkDays / 7) * 30.44);
  const effectiveDays  = Math.max(1, agentWorkDaysMonth - cutiPerMonth - libnasDays);
  // ── Constraint 1: WEEKLY ROTATION ──────────────────────────
  // Tiap hari ops harus tercover ≥ ftePerDay meski ada off mingguan.
  // Dengan pola wpWorkDays/7, setiap hari butuh:
  //   HC_weekly = ceil(ftePerDay × opsPerWeek / wpWorkDays)
  // Contoh: center buka 7h, pola 5×2 → HC ≥ ftePerDay × 7/5 = 1.4×
  const recommendedHC_weekly  = Math.ceil(ftePerDay * opsPerWeekDays / wpWorkDays);
  // ── Constraint 2: MONTHLY HOURS (cuti + libnas) ────────────
  const effectiveHours = effectiveDays * wpJamKerja;
  // Total agent-hours yang dibutuhkan per bulan (termasuk shrinkage)
  // Workload model: gunakan A_avg × opsH (total workload murni, tidak dipengaruhi ceiling rawAgents)
  // Erlang C     : gunakan rawAgents × opsH (rawAgents dari Erlang C sudah mencerminkan peak demand)
  const ec_ = (isChat || isAsync) ? Math.max(1, conc) : 1;
  const totalAgentHrs = mode === 'mathematical'
    ? (A_avg / (maxOccTarget * ec_)) * opsH * opsDaysMonth / (1 - shrink / 100)
    : rawAgents * opsH * opsDaysMonth / (1 - shrink / 100);
  const recommendedHC_monthly = Math.ceil(totalAgentHrs / effectiveHours);
  // ── Final HC = max kedua constraint ────────────────────────
  const recommendedHC  = Math.max(recommendedHC_weekly, recommendedHC_monthly);
  const bindingConstraint = recommendedHC_weekly >= recommendedHC_monthly ? 'weekly' : 'monthly';
  const rosterFactor   = +(opsDaysMonth / effectiveDays).toFixed(3);
  const existingHC     = +(p.existingHC ?? 0);
  const gap            = recommendedHC - existingHC;

  // Untuk chat: A dan AHT_eff sudah dihitung dalam blok isChat di atas.
  // Expose A_eff dan AHT_eff agar blending calculation bisa menggunakan nilai yang benar.
  const AHT_eff_ret = isChat ? AHT_sec / Math.max(1, conc) : AHT_sec;
  const A_eff_ret   = isChat ? +(A_avg * AHT_eff_ret / AHT_sec).toFixed(2) : +A.toFixed(2);

  return {
    A: +A.toFixed(2), A_avg: +A_avg.toFixed(2), A_eff: A_eff_ret,
    AHT_sec, AHT_eff: AHT_eff_ret,
    avgHourly: +avgHourly.toFixed(1), opsH,
    shrink, conc, rawAgents, finalAgents,
    projSL, occupancy: occupancy != null ? +occupancy.toFixed(1) : null,
    erlangSlots,  // slot erlang aktual
    ftePerDay, recommendedHC, existingHC, gap,
    opsDaysMonth, opsPerWeekDays, effectiveDays, rosterFactor,
    recommendedHC_weekly, recommendedHC_monthly, bindingConstraint,
    // Distribusi traffic info
    distActive: !!distCfg,
    distPeakHour,
    distPeakPct:    distPeakPct != null ? +distPeakPct.toFixed(1) : null,
    distPeakDayFactor: distCfg ? +(Math.max(1.0, Math.min(2.0, +(distCfg.peakDayFactor ?? DIST_PRESETS[distCfg.preset ?? 'banking']?.peakFactor ?? 1.0))).toFixed(2)) : null,
  };
}

// ══ Schedule Simulation ═══════════════════════════════════════

const SCHED_CFG_DAYS = [
  {id:'mon',dow:1},{id:'tue',dow:2},{id:'wed',dow:3},
  {id:'thu',dow:4},{id:'fri',dow:5},{id:'sat',dow:6},{id:'sun',dow:0},
];
const SCHED_DOW_LBL = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
const SCHED_MON_LBL = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

function schedActiveDows(opsH) {
  const s = new Set();
  SCHED_CFG_DAYS.forEach(({id, dow}) => { if (opsH?.[id]?.enabled) s.add(dow); });
  if (!s.size) [1,2,3,4,5].forEach(d => s.add(d));
  return s;
}

function schedOpsWindow(opsH) {
  for (const {id} of SCHED_CFG_DAYS) {
    const v = opsH?.[id];
    if (!v?.enabled) continue;
    if (v.is24h) return [0, 24];
    return [+(v.start?.split(':')[0] ?? 8), +(v.end?.split(':')[0] ?? 22)];
  }
  return [8, 22];
}

function schedShiftDefs(start, end, wp) {
  const span     = end > start ? end - start : 24 - start + end;
  // Format jam: handle desimal (misal 15.5 → "15:30", 7.5 → "07:30")
  const f = h => {
    const norm = ((h % 24) + 24) % 24;
    const hh   = Math.floor(norm);
    const mm   = Math.round((norm - hh) * 60);
    return `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
  };
  // Gunakan durasiShift dari work pattern (jam kerja + istirahat)
  // Contoh 5×2: 8j kerja + 1j istirahat = 9j durasi shift
  const jamKerja  = wp ? getJamKerja(wp)   : 8;
  const istirahat = wp ? getIstirahat(wp)  : 1;
  const durasi    = jamKerja + istirahat;   // 9j untuk 5×2
  // Jumlah shift = pembagian rentang ops dengan durasi shift
  const nShifts   = Math.max(1, Math.round(span / durasi));

  // Helper: normalize startH/endH (integer) — durasi dalam jam
  const sh = (h) => ((h % 24) + 24) % 24;   // normalize ke 0–23
  // Cek apakah jam `h` berada dalam shift [startH, startH+durasi)
  const inShift = (startH, h) => {
    const endH = startH + durasi;
    if (endH <= 24) return h >= startH && h < endH;
    return h >= startH || h < (endH - 24); // overnight shift
  };

  if (nShifts <= 1) return [
    {code:'P',label:'Pagi',  range:`${f(start)}–${f(end)}`,            color:'#D1102B',bg:'rgba(209,16,43,.09)', startH:sh(start),  durasi, inShift:(h)=>inShift(sh(start),h)},
  ];
  if (nShifts === 2) {
    const s2 = end - durasi;
    return [
      {code:'P',label:'Pagi',  range:`${f(start)}–${f(start+durasi)}`, color:'#D1102B',bg:'rgba(209,16,43,.09)', startH:sh(start),  durasi, inShift:(h)=>inShift(sh(start),h)},
      {code:'S',label:'Siang', range:`${f(s2)}–${f(end)}`,             color:'#b45309',bg:'rgba(180,83,9,.09)',  startH:sh(s2),     durasi, inShift:(h)=>inShift(sh(s2),h)},
    ];
  }
  // 3 shift (ops ≥ 2×durasi)
  return [
    {code:'P',label:'Pagi',  range:`${f(start)}–${f(start+durasi)}`,         color:'#D1102B',bg:'rgba(209,16,43,.09)', startH:sh(start),           durasi, inShift:(h)=>inShift(sh(start),h)},
    {code:'S',label:'Siang', range:`${f(start+durasi)}–${f(start+2*durasi)}`,color:'#b45309',bg:'rgba(180,83,9,.09)',  startH:sh(start+durasi),    durasi, inShift:(h)=>inShift(sh(start+durasi),h)},
    {code:'M',label:'Malam', range:`${f(start+2*durasi)}–${f(start)}`,       color:'#1e40af',bg:'rgba(30,64,175,.09)', startH:sh(start+2*durasi), durasi, inShift:(h)=>inShift(sh(start+2*durasi),h)},
  ];
}

// ── Durasi shift (jam kerja + istirahat) dari work pattern ───
function schedShiftDuration(wp) {
  const jamKerja  = wp ? getJamKerja(wp)  : 8;
  const istirahat = wp ? getIstirahat(wp) : 1;
  return jamKerja + istirahat;
}

// ── Demand-driven shift generation: jam mulai shift mengikuti kurva HC ──
// Algoritma "stacking" / first-hour principle (teknik WFM standar): telusuri
// kurva kebutuhan per jam secara kronologis — setiap kali kebutuhan melebihi
// kapasitas yang sudah ter-cover, tambahkan satu shift yang MULAI pada jam itu
// juga. Hasilnya: jam mulai shift mengikuti bentuk kurva kebutuhan riil
// (mis. mulai 06:00 / 11:00 / 19:00) — bukan blok Pagi/Siang/Malam yang
// dibagi rata, sehingga gap per interval terhadap HC Requirement lebih kecil.
const SHIFT_COLOR_PALETTE = [
  {color:'#D1102B', bg:'rgba(209,16,43,.09)'},
  {color:'#b45309', bg:'rgba(180,83,9,.09)'},
  {color:'#1e40af', bg:'rgba(30,64,175,.09)'},
  {color:'#0d9488', bg:'rgba(13,148,136,.09)'},
  {color:'#7c3aed', bg:'rgba(124,58,237,.09)'},
  {color:'#be185d', bg:'rgba(190,24,93,.09)'},
  {color:'#15803d', bg:'rgba(21,128,61,.09)'},
  {color:'#0369a1', bg:'rgba(3,105,161,.09)'},
];
const fmtClockH = (h) => {
  const hh   = ((h % 24) + 24) % 24;
  const hour = Math.floor(hh);
  const min  = Math.round((hh - hour) * 60);
  return `${String(hour).padStart(2,'0')}:${String(min).padStart(2,'0')}`;
};

// Tentukan jam-mulai shift untuk satu hari berdasarkan kurva kebutuhan `reqCurve`
// (24 nilai), jendela jam ops `opsHoursSeq` (array jam kronologis), durasi shift,
// dan jumlah agen yang aktif kerja hari itu (`nOnDuty`). Mengembalikan array
// start-hour sepanjang `nOnDuty`, terurut kronologis.
function allocateShiftsForDay(reqCurve, opsHoursSeq, durasi, nOnDuty) {
  if (nOnDuty <= 0 || !opsHoursSeq.length) return [];
  const covered    = Array(24).fill(0);
  const span       = opsHoursSeq.length;

  // Jam mulai TERAKHIR agar shift (durasi = jam kerja + istirahat) berakhir
  // tepat pada/sebelum jam tutup operasional — mencegah shift "nyebrang"
  // melewati jam operasional (mis. ops 08:00–18:00 (10j) & durasi 9j →
  // hanya start 08:00 atau 09:00 yang valid, masing-masing berakhir
  // 17:00 & 18:00). Untuk ops 24 jam (span ≥ 24) tidak perlu dibatasi.
  const startIdxOf = new Map(opsHoursSeq.map((h, i) => [h, i]));
  const maxStartIdx = span < 24 ? Math.max(0, Math.floor(span - durasi)) : span - 1;
  const maxStartH   = opsHoursSeq[Math.min(maxStartIdx, span - 1)];
  const clampStart  = (h) => {
    const idx = startIdxOf.get(h) ?? 0;
    return idx > maxStartIdx ? maxStartH : h;
  };

  const candidates = []; // startH per shift kandidat (sudah di-clamp)

  for (const h of opsHoursSeq) {
    const need = Math.max(0, Math.round(reqCurve[h] ?? 0) - covered[h]);
    for (let k = 0; k < need; k++) {
      const startH = clampStart(h);
      candidates.push(startH);
      for (let s = 0; s < durasi; s++) covered[(startH + s) % 24] += 1;
    }
  }

  // Skor sebaran shortfall (kebutuhan - tercover) di seluruh jam ops:
  // [jumlah jam bolong, shortfall TERBESAR, total shortfall] — makin kecil
  // makin baik. Diutamakan minimalkan bolong, lalu shortfall terburuk (agar
  // gap under-staff tidak menumpuk semua di satu interval), lalu total.
  const scoreCoverage = () => {
    let maxShort = 0, sumShort = 0, holes = 0;
    for (const h of opsHoursSeq) {
      const req   = reqCurve[h] ?? 0;
      const short = Math.max(0, req - covered[h]);
      if (covered[h] <= 0 && req > 0) holes++;
      if (short > maxShort) maxShort = short;
      sumShort += short;
    }
    return holes * 1_000_000 + maxShort * 1000 + sumShort;
  };

  // Kelebihan shift ideal vs agen tersedia → buang satu per satu shift yang
  // menghasilkan sebaran shortfall paling seimbang (minimax), bukan sekadar
  // total penalty terkecil — agar under-staff tidak menumpuk di satu interval.
  while (candidates.length > nOnDuty) {
    let bestIdx = 0, bestScore = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const startH = candidates[i];
      for (let s = 0; s < durasi; s++) covered[(startH + s) % 24] -= 1;
      const score = scoreCoverage();
      for (let s = 0; s < durasi; s++) covered[(startH + s) % 24] += 1;
      if (score < bestScore) { bestScore = score; bestIdx = i; }
    }
    const removed = candidates[bestIdx];
    for (let s = 0; s < durasi; s++) covered[(removed + s) % 24] -= 1;
    candidates.splice(bestIdx, 1);
  }

  // Kekurangan → tambahkan shift ekstra dengan start yang paling memperbaiki
  // sebaran shortfall (skor sama: minimalkan bolong → shortfall terburuk → total).
  while (candidates.length < nOnDuty) {
    let bestH = clampStart(opsHoursSeq[0]), bestScore = Infinity;
    const tried = new Set();
    for (const h0 of opsHoursSeq) {
      const h = clampStart(h0);
      if (tried.has(h)) continue;
      tried.add(h);
      for (let s = 0; s < durasi; s++) covered[(h + s) % 24] += 1;
      const score = scoreCoverage();
      for (let s = 0; s < durasi; s++) covered[(h + s) % 24] -= 1;
      if (score < bestScore) { bestScore = score; bestH = h; }
    }
    candidates.push(bestH);
    for (let s = 0; s < durasi; s++) covered[(bestH + s) % 24] += 1;
  }

  const order = new Map(opsHoursSeq.map((h, i) => [h, i]));
  return candidates.slice().sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
}

// Bangun penugasan shift per agen per hari + daftar shift-def (kode/label dari
// jam aktual) berdasarkan `hcMatrix`/`dailySummary` — single source of truth
// yang sama dengan card "HC Requirement per Interval".
function buildDemandDrivenShifts({ cal, hcMatrix, dailySummary, agentCount, durasi, opsH, weekOffMap, cutiMap }) {
  const dayIdxMap   = new Map(dailySummary.map((d, i) => [d.day, i]));
  const DAY_KEYS_DD = ['sun','mon','tue','wed','thu','fri','sat'];
  const cellsByAgent = Array.from({ length: agentCount }, () => ({}));
  const startHoursSeen = new Set();

  for (const d of cal) {
    if (!d.isOps) continue;
    const dayIdx = dayIdxMap.get(d.day);
    if (dayIdx == null) continue;

    const onDuty = [];
    for (let a = 0; a < agentCount; a++) {
      if (!weekOffMap[a]?.has(d.day) && !cutiMap[a]?.has(d.day)) onDuty.push(a);
    }
    if (!onDuty.length) continue;

    const dayOps = opsH?.[DAY_KEYS_DD[d.dow]];
    const os = dayOps?.is24h ? 0 : +(dayOps?.start?.split(':')[0] ?? 0);
    const oe = dayOps?.is24h ? 24 : +(dayOps?.end?.split(':')[0] ?? 24);
    const span = oe > os ? oe - os : 24 - os + oe;
    const opsHoursSeq = Array.from({ length: span }, (_, i) => (os + i) % 24);
    if (!opsHoursSeq.length) continue;

    // Minimum 2 agen untuk setiap jam operasional — interval dalam jendela ops
    // yang tidak punya kebutuhan dari forecast (HC=0) tetap harus tercover ≥2 staff.
    const opsHourSet = new Set(opsHoursSeq);
    const reqCurve = Array.from({ length: 24 }, (_, h) => {
      const raw = hcMatrix[h]?.[dayIdx] ?? 0;
      return opsHourSet.has(h) ? Math.max(raw, 2) : raw;
    });
    const starts   = allocateShiftsForDay(reqCurve, opsHoursSeq, durasi, onDuty.length);
    if (!starts.length) continue;

    onDuty.forEach((agentIdx, i) => {
      const startH = starts[(i + d.day) % starts.length];
      cellsByAgent[agentIdx][d.day] = `S${String(startH).padStart(2,'0')}`;
      startHoursSeen.add(startH);
    });
  }

  const sortedStarts = [...startHoursSeen].sort((a, b) => a - b);
  const shifts = sortedStarts.map((startH, i) => {
    const pal = SHIFT_COLOR_PALETTE[i % SHIFT_COLOR_PALETTE.length];
    const endH = startH + durasi;
    return {
      code:  `S${String(startH).padStart(2,'0')}`,
      label: `Mulai ${fmtClockH(startH)}`,
      range: `${fmtClockH(startH)}–${fmtClockH(endH)}`,
      color: pal.color, bg: pal.bg,
      startH: ((startH % 24) + 24) % 24, durasi,
      inShift: (h) => (endH <= 24 ? (h >= startH && h < endH) : (h >= startH || h < endH - 24)),
    };
  });

  return { cellsByAgent, shifts };
}

// Cari style sel jadwal: shift dinamis dulu, lalu kode tetap (OFF/C/L), lalu default
function schedCellStyle(code, shifts) {
  const sd = shifts?.find(s => s.code === code);
  if (sd) return { bg: sd.bg, color: sd.color, fw: 700 };
  return SCHED_CELL[code] || {bg:'#fff', color:'#374151', fw:400};
}

const SCHED_CELL = {
  P:   {bg:'rgba(209,16,43,.09)', color:'#D1102B', fw:700},
  S:   {bg:'rgba(180,83,9,.09)',  color:'#b45309', fw:700},
  M:   {bg:'rgba(30,64,175,.09)', color:'#1e40af', fw:700},
  OFF: {bg:'#f3f4f6',             color:'#9ca3af', fw:500},
  C:   {bg:'rgba(13,148,136,.09)',color:'#0d9488', fw:700},
  L:   {bg:'rgba(124,58,237,.09)',color:'#7c3aed', fw:700},
};

const TH = {padding:'6px 4px',fontFamily:"'Inter',sans-serif",fontSize:10,fontWeight:700,color:'#6b7280',textAlign:'center',borderRight:'1px solid #f3f4f6'};

function genSchedule({agentCount,ftePerDay,month,year,opsH,wp,cutiPerMonth,libNums,maxConsecOverride,hcData}) {
  const dim       = new Date(year, month, 0).getDate();
  const activeDow = schedActiveDows(opsH);
  const [os,oe]   = schedOpsWindow(opsH);
  const durasi    = schedShiftDuration(wp);
  // Demand-driven path aktif hanya bila hcMatrix tersedia DAN untuk bulan/tahun
  // yang sama dengan simulasi (mencegah salah-pasang data interval lintas bulan)
  const useDemandDriven = !!(hcData?.hcMatrix && hcData?.dailySummary
    && hcData.effMonth === month && hcData.effYear === year);
  const libSet    = new Set(libNums.filter(n => n >= 1 && n <= dim));
  const wpWD      = getWorkDays(wp);
  const firstDow  = new Date(year, month - 1, 1).getDay();
  // Max non-working agents per day to keep ≥ ftePerDay on-floor
  const slack     = Math.max(0, agentCount - ftePerDay);

  const cal = Array.from({length: dim}, (_, i) => {
    const dt = new Date(year, month - 1, i + 1);
    return {day: i+1, dow: dt.getDay(), isOps: activeDow.has(dt.getDay())};
  });

  // ── Model OFF standar HR — Sab+Min + Libnas = hak off bersamaan ─
  // Sab+Min DAN Libnas sama-sama dirotasi: agen berbeda yang ambil off,
  // coverage terjaga setiap hari (termasuk hari libnas & weekend).
  // Hak off per agen = (jumlah Sab+Min) + (jumlah Libnas weekday) di bulan ini
  // WD per agen      = Total − (Sab+Min) − (Libnas weekday) − (Cuti)
  const wkndSet     = new Set(cal.filter(d => d.dow === 0 || d.dow === 6).map(d => d.day));
  const libnasWkday = [...libSet].filter(day => {
    const d = cal.find(x => x.day === day);
    return d && d.dow >= 1 && d.dow <= 5;   // Libnas jatuh weekday (Mon-Fri)
  }).length;

  // dayCap: semua ops days (Sab+Min jika 7-day center, Libnas, weekday)
  const dayCap = {};
  for (const d of cal)
    if (d.isOps) dayCap[d.day] = slack;

  // Pool hari untuk distribusi offs = SEMUA ops days (termasuk Sab+Min dan Libnas)
  const opsDaysArr   = cal.filter(d => d.isOps);
  const totalOpsDays = opsDaysArr.length;

  // ── WD target = "Hari Kerja Efektif" kalender (sama dengan referensi KPI
  // Parameter / calcAgentWorkDaysInMonth) — Mon..wpWD dikurangi Libnas weekday.
  // Off-rotation per agen pada hari ops dihitung agar WD hasil = targetWD
  // untuk SEMUA agen (Cuti tetap dihitung terpisah sbg kode 'C', tidak
  // mengurangi targetWD lagi).
  const agentWorkDaysMonth = calcAgentWorkDaysInMonth(year, month, wpWD);
  const targetWD      = Math.max(0, agentWorkDaysMonth - libnasWkday);
  const offsPerAgent  = Math.max(0, totalOpsDays - cutiPerMonth - targetWD);

  // ── Off distribution: Sorted Ideal Positions + Capacity-constrained ──
  // Algoritma:
  //  1. Hitung posisi "ideal" setiap off untuk setiap agen: posisi yang merata
  //     di seluruh bulan, staggered antar agen sebesar nOps/agentCount
  //  2. Urutkan semua (agen, posisi-ideal) berdasarkan posisi
  //  3. Proses berurutan: tempatkan setiap off pada hari TERDEKAT yang masih
  //     punya kapasitas (dayCap > 0) — ini menjamin coverage ≥ ftePerDay
  // Hasil: WD sama semua agen, offs tersebar merata, coverage terjaga setiap hari.
  //
  // Libnas DIIKUTKAN dalam pool agar offs bisa jatuh di hari libnas (→ kode 'L')
  const opsForOffs = cal.filter(d => d.isOps);   // semua ops termasuk libnas
  const nOps       = opsForOffs.length;

  // Daftar semua target (agent, idealPos) dalam satu array, lalu sort
  const offTargets = [];
  for (let a = 0; a < agentCount; a++) {
    for (let k = 0; k < offsPerAgent; k++) {
      // Ideal position: evenly spaced, staggered by a/agentCount
      const idealFrac = (k + a / agentCount) / offsPerAgent;
      offTargets.push({ agent: a, idealPos: idealFrac * nOps });
    }
  }
  offTargets.sort((x, y) => x.idealPos - y.idealPos);

  const weekOffMap = Array.from({length: agentCount}, () => new Set());
  if (offsPerAgent > 0 && nOps > 0) {
    for (const { agent: a, idealPos } of offTargets) {
      if (weekOffMap[a].size >= offsPerAgent) continue;
      // Temukan hari terdekat dari idealPos yang belum dipakai agen ini + masih ada kapasitas
      let bestIdx = -1, bestDist = Infinity;
      for (let i = 0; i < nOps; i++) {
        const d = opsForOffs[i];
        if (!weekOffMap[a].has(d.day) && (dayCap[d.day] ?? 0) > 0) {
          const dist = Math.abs(i - idealPos);
          if (dist < bestDist) { bestDist = dist; bestIdx = i; }
        }
      }
      if (bestIdx >= 0) {
        const d = opsForOffs[bestIdx];
        weekOffMap[a].add(d.day);
        dayCap[d.day] = (dayCap[d.day] ?? 0) - 1;
      }
    }
  }

  // ── Cuti: sama untuk semua agen, staggered ───────────────────
  const cutiMap = Array.from({length: agentCount}, () => new Set());
  if (cutiPerMonth > 0) {
    // Pool: weekday ops non-libnas non-wknd (cuti hanya di hari kerja reguler)
    const cutiPool = cal.filter(d =>
      d.isOps && !libSet.has(d.day) && !wkndSet.has(d.day) && d.dow >= 1 && d.dow <= 5);
    if (cutiPool.length > 0) {
      const step = Math.max(1, Math.floor(cutiPool.length / cutiPerMonth));
      for (let a = 0; a < agentCount; a++) {
        let assigned = 0;
        for (let i = 0; i < cutiPerMonth; i++) {
          const base = (i * step + (a * Math.ceil(step / agentCount))) % cutiPool.length;
          // Cari slot yang belum jadi off untuk agen ini
          for (let delta = 0; delta < cutiPool.length && assigned < cutiPerMonth; delta++) {
            const d = cutiPool[(base + delta) % cutiPool.length];
            if (!weekOffMap[a].has(d.day) && !cutiMap[a].has(d.day)) {
              cutiMap[a].add(d.day);
              dayCap[d.day] = (dayCap[d.day] ?? 0) - 1;
              assigned++;
              break;
            }
          }
        }
      }
    }
  }

  // Beberapa hari mungkin punya jam ops berbeda (mis. Sunday lebih pendek).
  const DAY_KEYS_SC = ['sun','mon','tue','wed','thu','fri','sat'];

  let shifts, shiftSet, effectiveShiftSet, demandCells = null;

  if (useDemandDriven) {
    // ── Jalur sinkron: jam mulai shift diturunkan dari hcMatrix per hari ──
    const dd = buildDemandDrivenShifts({
      cal, hcMatrix: hcData.hcMatrix, dailySummary: hcData.dailySummary,
      agentCount, durasi, opsH, weekOffMap, cutiMap,
    });
    demandCells       = dd.cellsByAgent;
    shifts            = dd.shifts.length ? dd.shifts : schedShiftDefs(os, oe, wp);
    shiftSet          = new Set(shifts.map(s => s.code));
    effectiveShiftSet = shiftSet;
  } else {
    // ── Jalur fallback: blok shift terbagi rata (saat data interval tak sinkron/tersedia) ──
    shifts   = schedShiftDefs(os, oe, wp);
    shiftSet = new Set(shifts.map(s => s.code));

    // shiftSet: semua kode shift yang mungkin muncul (dari semua hari ops)
    const allShiftCodes = new Set(
      cal.filter(d => d.isOps && !libSet.has(d.day)).flatMap(d => {
        const key  = DAY_KEYS_SC[d.dow];
        const dOps = opsH?.[key];
        if (!dOps?.enabled) return shifts.map(s => s.code);
        const s = dOps.is24h ? 0 : +(dOps.start?.split(':')[0] ?? 8);
        const e = dOps.is24h ? 24 : +(dOps.end?.split(':')[0] ?? 22);
        return schedShiftDefs(s, e, wp).map(sh => sh.code);
      })
    );
    if (allShiftCodes.size > 0) shifts.forEach(sh => allShiftCodes.add(sh.code));
    effectiveShiftSet = allShiftCodes.size > 0 ? allShiftCodes : shiftSet;
  }

  // ── Helper: shift code untuk hari tertentu (hanya dipakai jalur fallback) ──
  function getDayShiftCode(dow, agentIdx) {
    const key     = DAY_KEYS_SC[dow];
    const dayOps  = opsH?.[key];
    if (!dayOps?.enabled) return shifts[agentIdx % shifts.length].code; // fallback
    const s = dayOps.is24h ? 0 : +(dayOps.start?.split(':')[0] ?? 8);
    const e = dayOps.is24h ? 24 : +(dayOps.end?.split(':')[0] ?? 22);
    const dayShifts = schedShiftDefs(s, e, wp);
    if (!dayShifts.length) return shifts[agentIdx % shifts.length].code;
    return dayShifts[agentIdx % dayShifts.length].code;
  }

  // ── Build final rows ─────────────────────────────────────────
  const rows = Array.from({length: agentCount}, (_, a) => {
    const cells    = {};
    const codeFreq = {};
    for (const d of cal) {
      let code;
      if (!d.isOps) {
        code = 'OFF';
      } else if (weekOffMap[a].has(d.day)) {
        code = libSet.has(d.day) ? 'L' : 'OFF';
      } else if (cutiMap[a].has(d.day)) {
        code = 'C';
      } else if (demandCells) {
        // Kode shift = jam mulai aktual hasil alokasi demand-driven hari itu
        code = demandCells[a][d.day] ?? (shifts[a % shifts.length]?.code ?? 'OFF');
      } else {
        // Shift code berdasarkan jam ops HARI ITU (berbeda per hari jika jam ops berbeda)
        code = getDayShiftCode(d.dow, a);
      }
      cells[d.day] = code;
      if (effectiveShiftSet.has(code)) codeFreq[code] = (codeFreq[code] ?? 0) + 1;
    }
    // Kode "Shift" pada kolom ringkasan = kode termodus (paling sering) sepanjang bulan
    let sc = shifts[a % shifts.length]?.code ?? '—';
    let modalCount = 0;
    for (const [code, cnt] of Object.entries(codeFreq)) {
      if (cnt > modalCount) { modalCount = cnt; sc = code; }
    }
    return {
      id: a+1, code: sc, cells,
      wd:   Object.values(cells).filter(c => effectiveShiftSet.has(c)).length,
      off:  Object.values(cells).filter(c => c === 'OFF').length,
      cuti: Object.values(cells).filter(c => c === 'C').length,
      lb:   Object.values(cells).filter(c => c === 'L').length,
    };
  });

  // Target FTE/hari per tanggal: bila demand-driven (hcMatrix tersedia & sinkron),
  // gunakan FTE/Hari aktual per tanggal dari "HC Requirement per Interval" —
  // hari dengan kebutuhan lebih tinggi (mis. Senin) dievaluasi terhadap
  // targetnya sendiri, bukan target rata-rata/flat satu nilai untuk semua hari.
  const fteDayMap = new Map();
  if (useDemandDriven) {
    for (const d of hcData.dailySummary) fteDayMap.set(d.day, d.fteDay || ftePerDay);
  }

  const cov = {};
  for (const d of cal) {
    if (!d.isOps) continue;
    const n = rows.filter(r => effectiveShiftSet.has(r.cells[d.day])).length;
    const target = fteDayMap.get(d.day) ?? ftePerDay;
    cov[d.day] = {
      n, target, ok: n >= target,
      isLibnas: libSet.has(d.day),
      isWknd:   wkndSet.has(d.day) && !libSet.has(d.day),
    };
  }
  return {rows, cal, shifts, shiftSet: effectiveShiftSet, libSet, activeDow, cov, dim, ftePerDay, useDemandDriven};
}

// ── Per-interval agent demand dari distribusi traffic ─────────
function calcIntervalDemand({ ch, p, calcRes, calcMode }) {
  if (!calcRes || !p?.distribution?.active) return null;

  const dist          = p.distribution;
  const preset        = dist.preset ?? 'banking';
  const stdOps        = getStdOpsHours(p.opsHours);
  const distPcts      = buildDistHourly(preset, dist.customHourly, stdOps.startH, stdOps.endH);

  const avgHourly     = calcRes.avgHourly ?? 0;
  const opsH          = calcRes.opsH ?? 14;
  const dailyAvg      = avgHourly * opsH;
  const peakDayFactor = calcRes.distPeakDayFactor ?? 1.0;
  const peakDayVol    = dailyAvg * peakDayFactor;
  const avgDayVol     = dailyAvg;

  const AHT_sec    = calcRes.AHT_sec ?? 300;
  const slPct      = +(p.sla?.pct ?? 80) / 100;
  const slVal      = +(p.sla?.value ?? 20);
  const slUnit     = p.sla?.unit ?? 'detik';
  const thresh_sec = slUnit.includes('jam') ? slVal * 3600
    : slUnit.includes('menit') ? slVal * 60 : slVal;
  const conc       = +(p.concurrent ?? 1);
  const shrink     = +(p.shrinkage ?? 25);
  const maxOcc     = typeof p.occupancy === 'object'
    ? Math.min(0.99, +(p.occupancy.max ?? 85) / 100) : 0.85;
  const isChat     = ch?.type === 'semi';
  const isAsync    = ch?.type === 'async';

  // Hitung agents per interval untuk PEAK DAY dan AVG DAY
  const buildRow = (dayVol, h) => {
    const distPct = distPcts[h];
    if (distPct === 0) return { h, distPct: 0, vol: 0, A: 0, rawAgents: 0, finalAgents: 0, sl: null, occupancy: 0 };

    const vol_h   = dayVol * distPct / 100;
    // Async & chat: gunakan AHT_eff = AHT / conc agar concurrency diperhitungkan
    const AHT_eff = (isChat || isAsync) ? AHT_sec / Math.max(1, conc) : AHT_sec;
    const A_h     = (vol_h * AHT_eff) / 3600;
    let rawAgents, projSL, occ;

    if (calcMode === 'mathematical') {
      const ec = (isChat || isAsync) ? Math.max(1, conc) : 1;
      rawAgents = Math.max(1, Math.ceil(A_h / (maxOcc * ec)));
      projSL    = null;
      occ       = rawAgents > 0 ? Math.min(100, (A_h / (rawAgents * ec)) * 100) : 0;
    } else {
      rawAgents   = findN(A_h, AHT_eff, thresh_sec, slPct);
      const aOcc  = A_h > 0 ? Math.ceil(A_h / maxOcc) : 0;
      rawAgents   = Math.max(rawAgents, aOcc);
      projSL      = calcSL(rawAgents, A_h, AHT_eff, thresh_sec);
      occ         = rawAgents > 0 ? Math.min(100, (A_h / rawAgents) * 100) : 0;
    }

    const finalAgents = Math.ceil(rawAgents / (1 - shrink / 100));
    return {
      h, distPct: +distPct.toFixed(2),
      vol: Math.round(vol_h), A: +A_h.toFixed(3),
      rawAgents, finalAgents,
      sl: projSL != null ? +(projSL * 100).toFixed(1) : null,
      occupancy: +occ.toFixed(1),
    };
  };

  const peakIntervals = distPcts.map((_, h) => buildRow(peakDayVol, h));
  const avgIntervals  = distPcts.map((_, h) => buildRow(avgDayVol,  h));

  const activeRows   = peakIntervals.filter(r => r.rawAgents > 0);
  const peakInterval = activeRows.reduce((max, r) => r.rawAgents > (max?.rawAgents ?? 0) ? r : max, null);
  const minInterval  = activeRows.reduce((min, r) => r.rawAgents < (min?.rawAgents ?? 999) ? r : min, null);
  const avgAgents    = activeRows.length ? +(activeRows.reduce((s, r) => s + r.rawAgents, 0) / activeRows.length).toFixed(1) : 0;

  return { peakIntervals, avgIntervals, peakInterval, minInterval, avgAgents, peakDayFactor, preset };
}

function ScheduleSimulator({activeList, params, rosterCfg, results, monthOverrides = {}, blendingData = null, calcMode = 'erlang', hcIntervalByChannel = {}}) {
  const now = new Date();
  // ── All useState at top (rules of hooks) ──────────────────
  const [open,       setOpen]       = useState(false);
  const [chId,       setChId]       = useState(() => activeList[0]?.id ?? '');
  const [simMonth,   setSimMonth]   = useState(now.getMonth() + 1);
  const [simYear,    setSimYear]    = useState(now.getFullYear());
  const [libDays,    setLibDays]    = useState(new Set());
  const [sched,      setSched]      = useState(null);
  const [showAll,    setShowAll]    = useState(false);
  const [blendScen,  setBlendScen]  = useState('0'); // multi-skill scenario: '0'=individual, '1','2','3'
  // showTable harus di sini (top-level) — tidak boleh di dalam IIFE/conditional (Rules of Hooks)
  const [showIntervalTable, setShowIntervalTable] = useState(false);

  // ── Editable schedule constraints ──
  const wpDefault   = params[activeList[0]?.id ?? '']?.workPattern;
  const wpWDDefault = wpDefault ? getWorkDays(wpDefault) : 5;
  const [sc, setSc] = useState({
    maxConsec:    wpWDDefault,
    cutiPerMonth: Math.max(0, +(rosterCfg?.cutiDays ?? 1)),
    minOnFloor:   null,
  });

  // effectiveChId: untuk blended pool ('blend_conc'), pakai dominant channel ID
  // agar ops hours, work pattern, volume dll diambil dari channel yang benar
  const effectiveChId = chId === 'blend_conc'
    ? (blendingData?.domCh?.ch?.id ?? activeList.find(c => c.type === 'semi')?.id ?? activeList[0]?.id ?? '')
    : chId;

  const p           = params[effectiveChId] ?? {};
  const [os, oe]    = schedOpsWindow(p.opsHours);
  const shiftDefs   = schedShiftDefs(os, oe, p.workPattern);
  const wpWDCurrent = p.workPattern ? getWorkDays(p.workPattern) : 5;

  // ── Forecast months untuk channel ini (jika ada) ──
  const forecastMonths = useMemo(() => {
    // Gunakan histMonths (manual) ATAU uploadedMonths (dari CSV) — whichever available
    const hm = p.volume?.histMonths?.length >= 1
      ? p.volume.histMonths
      : p.volume?.uploadedMonths?.length >= 1
        ? p.volume.uploadedMonths
        : null;
    if (!hm || hm.length < 1) return null;
    return [...hm]
      .sort((a,b) => a.key.localeCompare(b.key))
      .map(m => {
        const [y, mo] = m.key.split('-').map(Number);
        return { key: m.key, y, mo, label: `${SCHED_MON_LBL[mo-1]} ${y}`, volume: m.volume };
      });
  }, [p.volume?.histMonths, p.volume?.uploadedMonths]);

  // Sinkronkan simMonth/simYear ke bulan pertama forecast saat channel berubah
  const hasForecast = (forecastMonths?.length ?? 0) > 0;
  const hasBlending = blendingData && (blendingData.concurrGroup?.length ?? 0) >= 2;

  // Auto-sync simMonth/simYear saat forecastMonths berubah (mis. user baru menambah
  // bulan Juli) dan bulan yang sedang dipilih tidak ada dalam daftar forecast.
  // Dijalankan hanya ketika referensi forecastMonths berubah agar tidak loop.
  React.useEffect(() => {
    if (!forecastMonths?.length) return;
    const isAvailable = forecastMonths.some(m => m.y === simYear && m.mo === simMonth);
    if (!isAvailable) {
      const first = forecastMonths[0];
      setSimMonth(first.mo);
      setSimYear(first.y);
      setLibDays(new Set());
      setSched(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forecastMonths]);

  // ── Build schedule pools berdasarkan skenario ──────────────
  // Pool = unit yang dijadwal: bisa 1 channel atau gabungan beberapa channel
  const schedulePools = useMemo(() => {
    if (!hasBlending || blendScen === '0') {
      // Individual: satu pool per channel
      return activeList.map(ch => ({
        id: ch.id, label: `${ch.emoji ?? ''} ${ch.label}`, color: ch.color,
        hc: results.find(r=>r.ch.id===ch.id)?.calc?.recommendedHC ?? 0,
        chId: ch.id, isBlended: false,
      }));
    }
    const { voiceGroup, concurrGroup, asyncGroup, hcBlendFinal,
            sc1AsyncHC, sc2AsyncHC, sc3AsyncHC, domCh } = blendingData;
    const asyncHCMap = (arr) => Object.fromEntries((arr??[]).map(x=>[x.ch.id, x.hc]));

    if (blendScen === '1') {
      // Skenario 1: voice dedicated, digital individual, async reduced by phone idle
      const aHC = asyncHCMap(sc1AsyncHC);
      return [
        ...voiceGroup.map(r => ({ id:r.ch.id, label:`${r.ch.emoji} ${r.ch.label}`, color:r.ch.color, hc:r.calc.recommendedHC??0, chId:r.ch.id, isBlended:false })),
        ...concurrGroup.map(r => ({ id:r.ch.id, label:`${r.ch.emoji} ${r.ch.label}`, color:r.ch.color, hc:r.calc.recommendedHC??0, chId:r.ch.id, isBlended:false })),
        ...asyncGroup.map(r => ({ id:r.ch.id, label:`${r.ch.emoji} ${r.ch.label} (diserap phone idle)`, color:r.ch.color, hc:aHC[r.ch.id]??0, chId:r.ch.id, isBlended:false })),
      ];
    }
    if (blendScen === '2') {
      // Skenario 2: voice dedicated, concurrent blended, async reduced by digital idle
      const aHC = asyncHCMap(sc2AsyncHC);
      const blendColor = concurrGroup[0]?.ch.color ?? '#7c3aed';
      const blendLabel = concurrGroup.map(r=>`${r.ch.emoji}${r.ch.label}`).join('+');
      return [
        ...voiceGroup.map(r => ({ id:r.ch.id, label:`${r.ch.emoji} ${r.ch.label}`, color:r.ch.color, hc:r.calc.recommendedHC??0, chId:r.ch.id, isBlended:false })),
        { id:'blend_conc', label:`${blendLabel} (Blended Pool)`, color:blendColor,
          hc:hcBlendFinal, chId:domCh?.ch?.id??concurrGroup[0]?.ch.id, isBlended:true,
          blendedChannels: concurrGroup.map(r=>r.ch.id) },
        ...asyncGroup.map(r => ({ id:r.ch.id, label:`${r.ch.emoji} ${r.ch.label} (diserap digital idle)`, color:r.ch.color, hc:aHC[r.ch.id]??0, chId:r.ch.id, isBlended:false })),
      ];
    }
    if (blendScen === '3') {
      // Skenario 3: voice + digital idle → max async absorption
      const aHC = asyncHCMap(sc3AsyncHC);
      const blendColor = concurrGroup[0]?.ch.color ?? '#7c3aed';
      const blendLabel = concurrGroup.map(r=>`${r.ch.emoji}${r.ch.label}`).join('+');
      return [
        ...voiceGroup.map(r => ({ id:r.ch.id, label:`${r.ch.emoji} ${r.ch.label} + idle→Async`, color:r.ch.color, hc:r.calc.recommendedHC??0, chId:r.ch.id, isBlended:false })),
        { id:'blend_conc', label:`${blendLabel} (Blended + idle→Async)`, color:blendColor,
          hc:hcBlendFinal, chId:domCh?.ch?.id??concurrGroup[0]?.ch.id, isBlended:true,
          blendedChannels: concurrGroup.map(r=>r.ch.id) },
        ...asyncGroup.map(r => ({ id:r.ch.id, label:`${r.ch.emoji} ${r.ch.label} (max absorption)`, color:r.ch.color, hc:aHC[r.ch.id]??0, chId:r.ch.id, isBlended:false })),
      ];
    }
    return activeList.map(ch => ({ id:ch.id, label:`${ch.emoji ?? ''} ${ch.label}`, color:ch.color, hc:results.find(r=>r.ch.id===ch.id)?.calc?.recommendedHC??0, chId:ch.id, isBlended:false }));
  }, [blendScen, hasBlending, blendingData, activeList, results]);

  // selectedPool dan ch: diletakkan SETELAH schedulePools (menghindari TDZ)
  const selectedPool = schedulePools.find(pool => pool.id === chId) ?? schedulePools[0];
  const ch = activeList.find(c => c.id === (selectedPool?.chId ?? chId));

  // ── Ambil nilai cuti & libnas dari monthOverrides untuk bulan yang dipilih ──
  const selectedMonthKey = `${simYear}-${String(simMonth).padStart(2,'0')}`;
  const overrideKey      = `${chId}_${selectedMonthKey}`;
  const monthOv          = monthOverrides[overrideKey] ?? {};
  const forecastCuti     = monthOv.cutiDays  ?? rosterCfg.cutiDays  ?? 1;
  const forecastLibnas   = monthOv.holidays  ?? rosterCfg.holidays  ?? 0;

  // Sync sc.cutiPerMonth otomatis ketika bulan/channel berubah (jika ada forecast)
  const prevSelKey = React.useRef('');
  React.useEffect(() => {
    const key = `${chId}_${selectedMonthKey}`;
    if (hasForecast && key !== prevSelKey.current) {
      prevSelKey.current = key;
      setSc(prev => ({ ...prev, cutiPerMonth: forecastCuti }));
    }
  }, [chId, selectedMonthKey, hasForecast, forecastCuti]);

  // calcRes: pakai HC dari bulan forecast yang dipilih (jika ada), fallback ke single-month
  const calcRes = useMemo(() => {
    // Gunakan HC dari pool yang dipilih (bukan dari channel individual jika blended)
    const poolHC = selectedPool?.hc ?? null;
    let baseCalc = null;
    if (hasForecast) {
      const selectedForecast = forecastMonths?.find(m => m.y === simYear && m.mo === simMonth);
      if (selectedForecast) {
        baseCalc = calcChannelForMonth(ch, p, rosterCfg, simYear, simMonth, selectedForecast.volume, calcMode);
      }
    }
    if (!baseCalc) {
      baseCalc = results.find(r => r.ch.id === (selectedPool?.chId ?? chId))?.calc ?? null;
    }
    // Override recommendedHC dengan HC dari pool (untuk blending skenario)
    if (baseCalc && poolHC != null && poolHC !== baseCalc.recommendedHC) {
      return { ...baseCalc, recommendedHC: poolHC, gap: poolHC - (baseCalc.existingHC ?? 0) };
    }
    return baseCalc;
  }, [chId, selectedPool, simYear, simMonth, hasForecast, forecastMonths, ch, p, rosterCfg, results]);

  // HC-per-interval data spesifik bulan simulasi.
  // Untuk channel sendiri (non-blending): pakai calcRes yang sudah month-specific,
  // dihitung ulang untuk simMonth/simYear agar cocok dengan hcData.effMonth.
  // Untuk blending (selectedPool.chId ≠ chId): pakai data parent (latestHM).
  const simHcData = useMemo(() => {
    const effectiveChId = selectedPool?.chId ?? chId;
    if (effectiveChId !== chId) {
      return hcIntervalByChannel[effectiveChId] ?? null;
    }
    if (!calcRes) return hcIntervalByChannel[chId] ?? null;
    return calcIntervalHCMatrix({ ch, p, c: calcRes, calcMode, targetMonth: simMonth, targetYear: simYear });
  }, [selectedPool, chId, hcIntervalByChannel, calcRes, ch, p, calcMode, simMonth, simYear]);

  // Per-interval demand dari distribusi traffic (peak day)
  const intervalDemand = useMemo(() =>
    calcIntervalDemand({ ch, p, calcRes, calcMode }),
    [ch?.id, p?.distribution?.active, p?.distribution?.preset, p?.distribution?.peakDayFactor,
     calcRes?.avgHourly, calcRes?.opsH, calcRes?.AHT_sec, calcMode]
  );

  // Rekomendasi jumlah agent per shift type berdasarkan demand per interval
  const shiftStaffing = useMemo(() => {
    if (!intervalDemand || !shiftDefs?.length) return null;
    return shiftDefs.map(sd => {
      // Agent yang dibutuhkan = max demand di jam-jam yang dicakup shift ini
      const coveredRows = intervalDemand.peakIntervals.filter(r => sd.inShift(r.h) && r.rawAgents > 0);
      const peakRow = coveredRows.reduce((max, r) => r.rawAgents > (max?.rawAgents ?? 0) ? r : max, null);
      const avgRow  = coveredRows.length
        ? +(coveredRows.reduce((s, r) => s + r.rawAgents, 0) / coveredRows.length).toFixed(1) : 0;
      return { ...sd, peakRow, avgRow, neededAgents: peakRow?.finalAgents ?? 0 };
    });
  }, [intervalDemand, shiftDefs]);

  const monthCal = useMemo(() => {
    const dim = new Date(simYear, simMonth, 0).getDate();
    return Array.from({length: dim}, (_, i) => {
      const dt = new Date(simYear, simMonth - 1, i + 1);
      return {day: i+1, dow: dt.getDay()};
    });
  }, [simYear, simMonth]);

  const satDays    = monthCal.filter(d => d.dow === 6).map(d => d.day);
  const sunDays    = monthCal.filter(d => d.dow === 0).map(d => d.day);
  const weekendSet = useMemo(() => new Set([...satDays, ...sunDays]), [satDays, sunDays]);

  const resetMonth = (m, y) => { setSimMonth(m); setSimYear(y); setLibDays(new Set()); setSched(null); };

  function toggleLib(day) {
    setLibDays(prev => { const n = new Set(prev); n.has(day) ? n.delete(day) : n.add(day); return n; });
    setSched(null);
  }

  function generate() {
    if (!calcRes) return;
    // Bila hcMatrix tersedia & sinkron dengan bulan simulasi, pastikan jumlah
    // agen ≥ FTE/Hari TERTINGGI di "HC Requirement per Interval" (mis. Senin
    // butuh 5 sementara hari lain 4) — agar hari peak tidak selalu under-staff
    // hanya karena total HC dipatok dari rata-rata/representative day.
    const hcInSync = !!(simHcData?.dailySummary
      && simHcData.effMonth === simMonth && simHcData.effYear === simYear);
    const peakFteFromHc = hcInSync
      ? Math.max(0, ...simHcData.dailySummary.map(d => d.fteDay || 0))
      : 0;
    setSched(genSchedule({
      agentCount:   Math.max(calcRes.recommendedHC, peakFteFromHc),
      ftePerDay:    sc.minOnFloor ?? calcRes.ftePerDay,
      month: simMonth, year: simYear,
      opsH:  p.opsHours, wp: p.workPattern,
      cutiPerMonth: sc.cutiPerMonth,
      libNums: [...libDays],
      maxConsecOverride: sc.maxConsec,
      // Sinkronkan sebaran shift dengan HC Requirement per Interval — jam mulai
      // shift mengikuti kurva kebutuhan per jam, bukan blok Pagi/Siang/Malam
      hcData: simHcData,
    }));
    setShowAll(false);
  }

  function exportCSV() {
    if (!sched) return;
    const hdr  = ['Agen','Shift',...sched.cal.map(d=>d.day),'WD','OFF','C','L'];
    const body = sched.rows.map(r => [`Agent ${String(r.id).padStart(2,'0')}`,r.code,...sched.cal.map(d=>r.cells[d.day]),r.wd,r.off,r.cuti,r.lb]);
    const covR = ['COVERAGE','',...sched.cal.map(d=>sched.cov[d.day]?.n??''),'','','',''];
    const tgtR = ['TARGET FTE','',...sched.cal.map(d=>sched.cov[d.day]?(sched.cov[d.day].ok?'OK':'WARNING'):''),'','','',''];
    const csv  = makeCSV([hdr,...body,[],covR,tgtR]);
    const url  = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));
    const a    = document.createElement('a');
    a.href=url; a.download=`Jadwal_${ch?.label??chId}_${SCHED_MON_LBL[simMonth-1]}_${simYear}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  function exportAll() {
    if (!sched || !simHcData || !coverageChart) return;
    const slPct      = +(p?.sla?.pct ?? 80) / 100;
    const slVal      = +(p?.sla?.value ?? 20);
    const slUnit     = p?.sla?.unit ?? 'detik';
    const thresh_sec = slUnit.includes('jam') ? slVal * 3600 : slUnit.includes('menit') ? slVal * 60 : slVal;
    const fteVals    = simHcData?.dailySummary?.map(d => d.fteDay || 0).filter(v => v > 0) ?? [];
    const hcMinAvgMax = fteVals.length
      ? [Math.min(...fteVals), +(fteVals.reduce((s,v)=>s+v,0)/fteVals.length).toFixed(1), Math.max(...fteVals)]
      : undefined;
    import('../../lib/erlangVBAExport').then(({ exportAllHeatmapsXLSM }) => {
      exportAllHeatmapsXLSM({
        sched,
        simHcData,
        coverageChart,
        channelLabel: ch?.label ?? chId,
        simMonth,
        simYear,
        AHT_sec:       calcRes?.AHT_sec ?? 300,
        targetSL:      slPct,
        threshold_sec: thresh_sec,
        shrinkagePct:  +(p?.shrinkage ?? 25),
        kpi: {
          modeLabel:     calcMode === 'erlang' ? 'Erlang C' : 'Workload Model',
          isChatOrAsync: ch?.type === 'semi' || ch?.type === 'async',
          concurrent:    calcRes?.conc ?? 1,
          opsDaysMonth:  calcRes?.opsDaysMonth ?? 0,
          libnas:        Math.max(0, +(rosterCfg?.holidays ?? 0)),
          cuti:          Math.max(0, +(rosterCfg?.cutiDays ?? 0)),
          avgHourly:     calcRes?.avgHourly ?? 0,
          opsH:          calcRes?.opsH ?? 0,
          effectiveDays: calcRes?.effectiveDays ?? 22,
          opsPerWeekDays: calcRes?.opsPerWeekDays ?? 7,
          jamKerja:      p?.workPattern ? getJamKerja(p.workPattern) : 8,
          workDaysWeek:  p?.workPattern ? getWorkDays(p.workPattern) : 5,
          trafficA:      calcRes?.A ?? 0,
          slots:         calcRes?.erlangSlots ?? 0,
          rawAgents:     calcRes?.rawAgents ?? 0,
          finalAgents:   calcRes?.finalAgents ?? 0,
          ftePerDay:     calcRes?.ftePerDay ?? 0,
          projSL:        calcRes?.projSL ?? null,
          occupancy:     calcRes?.occupancy ?? null,
          recommendedHC: calcRes?.recommendedHC ?? 0,
          existingHC:    calcRes?.existingHC ?? 0,
          gap:           calcRes?.gap ?? 0,
          hcMinAvgMax,
        },
      });
    });
  }

  const displayRows  = sched ? (showAll ? sched.rows : sched.rows.slice(0, 25)) : [];
  const undercovered = sched ? Object.values(sched.cov).filter(v => !v.ok).length : 0;

  // ── Coverage Chart: HC Required vs HC Scheduled — heatmap per interval × hari ──
  const coverageChart = useMemo(() => {
    const hcData = simHcData;
    if (!hcData?.hcMatrix || !hcData?.dailySummary) return null;
    // Hindari membandingkan roster bulan simulasi dengan kurva kebutuhan dari
    // bulan forecast lain — sama seperti guard `useDemandDriven` di genSchedule
    if (hcData.effMonth !== simMonth || hcData.effYear !== simYear) return null;

    const { hcMatrix, dailySummary } = hcData;
    const dim = dailySummary.length;
    if (dim === 0) return null;

    // schedMatrix[h][d] = agen on-floor dari roster pada jam h hari ke-d
    const schedMatrix = Array.from({ length: 24 }, () => Array(dim).fill(0));
    if (sched) {
      for (let d = 0; d < dim; d++) {
        const day = dailySummary[d].day;
        for (let h = 0; h < 24; h++) {
          let cnt = 0;
          for (const row of sched.rows) {
            const code = row.cells[day];
            const sd   = sched.shifts?.find(s => s.code === code);
            if (sd && sd.inShift(h)) cnt++;
          }
          schedMatrix[h][d] = cnt;
        }
      }
    }

    // gapMatrix[h][d] = scheduled − required (negatif = under-staffed/kekurangan, positif = over-staffed/kelebihan)
    const gapMatrix = Array.from({ length: 24 }, (_, h) =>
      dailySummary.map((day, d) => {
        if (!day.isOps) return null;
        const req = hcMatrix[h][d] ?? 0;
        const sch = schedMatrix[h][d] ?? 0;
        if (req === 0 && sch === 0) return null;
        return sch - req;
      })
    );

    // Statistik
    const allGaps = gapMatrix.flat().filter(g => g !== null);
    const underCells = allGaps.filter(g => g < 0).length;
    const okCells    = allGaps.filter(g => g >= 0).length;
    const maxUnder   = Math.max(...allGaps.filter(g => g < 0).map(g => -g), 0);
    const maxOver    = Math.max(...allGaps.filter(g => g > 0), 0);

    return { gapMatrix, schedMatrix, dailySummary, underCells, okCells, maxUnder, maxOver, dim };
  }, [simHcData, sched, simMonth, simYear]);

  return (
    <div style={{background:'#fff',border:'1px solid #e5e7eb',borderRadius:14,overflow:'hidden',marginBottom:20}}>
      <button onClick={() => setOpen(o => !o)}
        style={{width:'100%',padding:'14px 18px',background:'#f9fafb',border:'none',borderBottom:open?'1px solid #e5e7eb':'none',display:'flex',alignItems:'center',justifyContent:'space-between',cursor:'pointer',fontFamily:"'Inter',sans-serif"}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <span style={{fontSize:18}}>🗓</span>
          <div style={{textAlign:'left'}}>
            <div style={{fontFamily:"'Inter',sans-serif",fontWeight:800,fontSize:14,color:'#1a1a1a'}}>Simulasi Jadwal Shift</div>
            <div style={{fontSize:11,color:'#9ca3af',marginTop:2}}>
              Generate roster bulanan · {hasBlending && blendScen!=='0' ? `Skenario ${blendScen} multi-skill` : 'Individual per channel'}
            </div>
          </div>
        </div>
        <span style={{fontSize:12,color:'#9ca3af',display:'inline-block',transform:open?'rotate(180deg)':'none',transition:'transform .2s'}}>▼</span>
      </button>

      {open && (
        <div style={{padding:'18px'}}>

          {/* Scenario selector (hanya jika ada blending data) */}
          {hasBlending && (
            <div style={{marginBottom:12, padding:'10px 14px', background:'rgba(209,16,43,.04)', border:'1px solid rgba(209,16,43,.15)', borderRadius:10}}>
              <div style={{fontSize:11,fontWeight:800,color:'#D1102B',marginBottom:8,textTransform:'uppercase',letterSpacing:.4}}>
                Model Multi-Skill
                <span style={{fontWeight:400,color:'#9ca3af',marginLeft:8,textTransform:'none'}}>pilih skenario blending</span>
              </div>
              <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                {[
                  {id:'0', label:'Individual', desc:'Jadwal terpisah per channel'},
                  {id:'1', label:'Skenario 1', desc:'Voice dedicated + Async diserap phone idle'},
                  {id:'2', label:'Skenario 2', desc:'Digital blended + Async diserap digital idle'},
                  {id:'3', label:'Skenario 3', desc:'Digital blended + Async diserap kedua pool'},
                ].map(s => (
                  <button key={s.id} onClick={() => { setBlendScen(s.id); setChId(schedulePools[0]?.id ?? chId); setSched(null); }}
                    style={{padding:'6px 12px', borderRadius:8, border:`1.5px solid ${blendScen===s.id?'#D1102B':'#e5e7eb'}`,
                      background:blendScen===s.id?'rgba(209,16,43,.1)':'#fff',
                      color:blendScen===s.id?'#D1102B':'#6b7280',
                      fontSize:11, fontWeight:blendScen===s.id?800:600, cursor:'pointer', fontFamily:"'Inter',sans-serif",
                      textAlign:'left'}}>
                    <div>{s.label}</div>
                    <div style={{fontSize:9, color:blendScen===s.id?'#D1102B':'#9ca3af', fontWeight:400, marginTop:1}}>{s.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Channel/Pool + Bulan + Tahun + Info */}
          <div style={{display:'flex',flexWrap:'wrap',gap:14,marginBottom:16,alignItems:'flex-end'}}>
            <div>
              <div style={{fontSize:11,fontWeight:700,color:'#374151',marginBottom:4}}>
                {hasBlending && blendScen !== '0' ? 'Pool / Channel' : 'Channel'}
              </div>
              <select value={chId} onChange={e=>{setChId(e.target.value);setSched(null)}} style={{...inpStyle,width:220}}>
                {schedulePools.map(pool=>(
                  <option key={pool.id} value={pool.id}>
                    {pool.label} {pool.hc>0?`— ${pool.hc} HC`:''}
                  </option>
                ))}
              </select>
              {/* Info: untuk blended pool, ops hours dari channel dominan */}
              {selectedPool?.isBlended && (
                <div style={{fontSize:9,color:'#7c3aed',marginTop:3,fontFamily:"'Inter',sans-serif"}}>
                  ⚡ Ops Hours & Work Pattern dari: {ch?.label ?? effectiveChId}
                </div>
              )}
            </div>

            {/* Bulan — dropdown forecast jika tersedia, bebas jika tidak */}
            {hasForecast ? (
              <div>
                <div style={{fontSize:11,fontWeight:700,color:'#374151',marginBottom:4}}>
                  Bulan Forecast
                  <span style={{fontWeight:400,color:'#9ca3af',marginLeft:6}}>sesuai volume forecast</span>
                </div>
                <select
                  value={`${simYear}-${String(simMonth).padStart(2,'0')}`}
                  onChange={e => {
                    const [y, mo] = e.target.value.split('-').map(Number);
                    resetMonth(mo, y);
                  }}
                  style={{...inpStyle, width:190}}>
                  {forecastMonths.map(m => (
                    <option key={m.key} value={m.key}>
                      {m.label} — {m.volume.toLocaleString('id-ID')} kontak
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div>
                  <div style={{fontSize:11,fontWeight:700,color:'#374151',marginBottom:4}}>Bulan</div>
                  <select value={simMonth} onChange={e=>resetMonth(+e.target.value,simYear)} style={{...inpStyle,width:150}}>
                    {SCHED_MON_LBL.map((m,i)=><option key={i+1} value={i+1}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <div style={{fontSize:11,fontWeight:700,color:'#374151',marginBottom:4}}>Tahun</div>
                  <input type="number" min={2024} max={2035} value={simYear}
                    onChange={e=>resetMonth(simMonth,+e.target.value)} style={{...inpStyle,width:88}} />
                </div>
              </>
            )}
            <div style={{display:'flex',gap:6,alignSelf:'flex-end',paddingBottom:2}}>
              {[
                {label:`${satDays.length} Sabtu`,  days:satDays, color:'#b45309', bg:'rgba(180,83,9,.08)'},
                {label:`${sunDays.length} Minggu`, days:sunDays, color:'#7c3aed', bg:'rgba(124,58,237,.08)'},
                {label:`${monthCal.length} Hari`,  days:[],      color:'#374151', bg:'#f3f4f6'},
              ].map(k=>(
                <div key={k.label} title={k.days.join(', ')}
                  style={{padding:'5px 10px',borderRadius:8,background:k.bg,fontSize:11,fontWeight:700,color:k.color}}>
                  {k.label}
                </div>
              ))}
            </div>
            <button onClick={generate} disabled={!calcRes}
              style={{padding:'9px 24px',background:'linear-gradient(135deg,#7f1d1d,#b91c1c)',border:'none',borderRadius:9,color:'#fff',fontSize:13,fontWeight:800,cursor:'pointer',fontFamily:"'Inter',sans-serif",height:38,alignSelf:'flex-end',opacity:calcRes?1:.4,whiteSpace:'nowrap',marginLeft:'auto'}}>
              Generate →
            </button>
          </div>

          {/* ── Interval Demand Panel ── */}
          {intervalDemand && (() => {
            const { peakIntervals, avgIntervals, peakInterval, minInterval, avgAgents, peakDayFactor, preset } = intervalDemand;
            const maxAgents = Math.max(...peakIntervals.map(r => r.rawAgents), 1);
            // showTable state diangkat ke ScheduleSimulator level (Rules of Hooks)
            const showTable    = showIntervalTable;
            const setShowTable = setShowIntervalTable;

            return (
              <div style={{ marginBottom: 14, background: '#fff', border: `1px solid ${ch?.color ?? '#e5e7eb'}20`,
                borderLeft: `3px solid ${ch?.color ?? '#D1102B'}`, borderRadius: 10, overflow: 'hidden' }}>

                {/* Header */}
                <div style={{ padding: '10px 14px', background: `${ch?.color ?? '#D1102B'}06`,
                  borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 800,
                    color: '#374151' }}>Kebutuhan Agent per Interval — Hari Puncak</span>
                  <span style={{ fontSize: 9, padding: '1px 7px', borderRadius: 5,
                    background: `${ch?.color ?? '#D1102B'}15`, color: ch?.color ?? '#D1102B',
                    fontFamily: "'Inter',sans-serif", fontWeight: 700 }}>
                    {DIST_PRESETS[preset]?.label ?? preset} · ×{peakDayFactor}
                  </span>
                  <button onClick={() => setShowTable(v => !v)}
                    style={{ marginLeft: 'auto', fontSize: 9, padding: '2px 8px', borderRadius: 5,
                      border: '1px solid #e5e7eb', background: '#f9fafb', cursor: 'pointer',
                      fontFamily: "'Inter',sans-serif", color: '#6b7280' }}>
                    {showTable ? '▲ Sembunyikan tabel' : '▼ Tampilkan tabel detail'}
                  </button>
                </div>

                <div style={{ padding: '12px 14px' }}>
                  {/* Summary chips */}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                    {[
                      { label: 'Peak Interval',  val: `${String(peakInterval?.h ?? 0).padStart(2,'0')}:00 (${peakInterval?.rawAgents ?? 0} agt)`, color: '#b91c1c' },
                      { label: 'Min Interval',   val: `${String(minInterval?.h ?? 0).padStart(2,'0')}:00 (${minInterval?.rawAgents ?? 0} agt)`,  color: '#15803d' },
                      { label: 'Avg On-Floor',   val: `${avgAgents} agt`,   color: '#374151' },
                      { label: 'Incl. Shrinkage',val: `${peakInterval?.finalAgents ?? 0} agt @ peak`, color: ch?.color ?? '#D1102B' },
                    ].map(k => (
                      <div key={k.label} style={{ background: '#f9fafb', border: '1px solid #e5e7eb',
                        borderRadius: 8, padding: '4px 10px', textAlign: 'center' }}>
                        <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 12,
                          fontWeight: 800, color: k.color }}>{k.val}</div>
                        <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: '#9ca3af', marginTop: 1 }}>{k.label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Bar chart: agents per interval */}
                  <div style={{ background: '#f9fafb', borderRadius: 8, padding: '10px 8px 6px',
                    border: '1px solid #f3f4f6', marginBottom: 10 }}>
                    {/* Bars */}
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 60 }}>
                      {peakIntervals.map((row, h) => {
                        const barH    = row.rawAgents > 0 ? Math.max(2, Math.round((row.rawAgents / maxAgents) * 56)) : 0;
                        const isPeak  = h === peakInterval?.h;
                        const isOps   = row.rawAgents > 0 || row.distPct > 0;
                        const shiftColor = shiftDefs?.find(sd => sd.inShift(h))?.color ?? null;
                        return (
                          <div key={h} style={{ flex: 1, display: 'flex', flexDirection: 'column',
                            alignItems: 'center', justifyContent: 'flex-end', height: '100%',
                            cursor: 'default' }}
                            title={`${String(h).padStart(2,'0')}:00  Vol: ${row.vol}  A: ${row.A} E  Raw: ${row.rawAgents} agt  Incl.Shrink: ${row.finalAgents} agt${row.sl != null ? `  SL: ${row.sl}%` : ''}`}>
                            {isPeak && <div style={{ fontSize: 5, color: ch?.color ?? '#D1102B',
                              fontWeight: 800, marginBottom: 1 }}>▲</div>}
                            <div style={{ width: '100%', height: barH,
                              background: isPeak ? (ch?.color ?? '#D1102B')
                                : isOps ? (shiftColor ? `${shiftColor}bb` : `${ch?.color ?? '#D1102B'}60`)
                                : '#ececec',
                              borderRadius: '2px 2px 0 0', transition: 'height .2s' }} />
                          </div>
                        );
                      })}
                    </div>
                    {/* X axis: hour labels */}
                    <div style={{ display: 'flex', gap: 2, marginTop: 3 }}>
                      {peakIntervals.map((_, h) => (
                        <div key={h} style={{ flex: 1, textAlign: 'center',
                          fontFamily: "'JetBrains Mono',monospace", fontSize: 6,
                          color: h === peakInterval?.h ? (ch?.color ?? '#D1102B') : '#bbb',
                          fontWeight: h === peakInterval?.h ? 800 : 400 }}>
                          {h % 3 === 0 || h === peakInterval?.h ? String(h).padStart(2,'0') : ''}
                        </div>
                      ))}
                    </div>
                    {/* Shift coverage bars */}
                    {shiftDefs?.length > 0 && (
                      <div style={{ marginTop: 6, display: 'flex', gap: 2 }}>
                        {peakIntervals.map((_, h) => {
                          const sd = shiftDefs.find(s => s.inShift(h));
                          return (
                            <div key={h} style={{ flex: 1, height: 5, borderRadius: 1,
                              background: sd ? sd.bg.replace(',.09)', ',.6)') : '#f3f4f6',
                              border: sd ? `1px solid ${sd.color}40` : undefined }} />
                          );
                        })}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 4,
                      flexWrap: 'wrap', fontFamily: "'Inter',sans-serif", fontSize: 8, color: '#6b7280' }}>
                      {shiftDefs?.map(sd => (
                        <span key={sd.code}><span style={{ display: 'inline-block', width: 8, height: 5,
                          background: sd.bg.replace(',.09)', ',.6)'), borderRadius: 1, marginRight: 3, verticalAlign: 'middle' }}/>
                          {sd.label} ({sd.range})
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Shift Staffing Recommendation */}
                  {shiftStaffing && (
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 700,
                        color: '#374151', marginBottom: 6 }}>
                        Rekomendasi Staffing per Shift (berdasarkan peak demand)
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {shiftStaffing.map(sd => (
                          <div key={sd.code} style={{ flex: 1, minWidth: 120, padding: '8px 10px',
                            borderRadius: 8, border: `1.5px solid ${sd.color}30`,
                            background: sd.bg }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                              <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 10,
                                fontWeight: 800, color: sd.color }}>{sd.label}</span>
                              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 8,
                                color: '#6b7280' }}>{sd.range}</span>
                            </div>
                            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 18,
                              fontWeight: 900, color: sd.color }}>{sd.neededAgents}</div>
                            <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 8,
                              color: '#9ca3af', marginTop: 2 }}>
                              agent (incl. shrinkage)
                            </div>
                            <div style={{ marginTop: 4, fontSize: 8, color: '#6b7280',
                              fontFamily: "'Inter',sans-serif" }}>
                              Peak interval: {String(sd.peakRow?.h ?? 0).padStart(2,'0')}:00
                              ({sd.peakRow?.rawAgents ?? 0} raw)
                              · Avg: {sd.avgRow} agt
                            </div>
                          </div>
                        ))}
                      </div>
                      <div style={{ marginTop: 6, fontSize: 8, color: '#9ca3af',
                        fontFamily: "'Inter',sans-serif", lineHeight: 1.5 }}>
                        * Jumlah ini adalah kebutuhan per jam tersibuk dalam rentang shift.
                        Gunakan sebagai referensi distribusi HC saat membuat jadwal manual.
                      </div>
                    </div>
                  )}

                  {/* Detail table (collapsible) */}
                  {showTable && (
                    <div style={{ overflowX: 'auto', borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 9 }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 'max-content' }}>
                        <thead>
                          <tr style={{ background: '#f3f4f6', borderBottom: '1px solid #e5e7eb' }}>
                            {['Interval','Dist%','Vol (peak)','Traffic A','Raw Agt','Incl.Shrink','Proj SL%','Occ%','Shift'].map(h => (
                              <th key={h} style={{ padding: '4px 8px', fontFamily: "'Inter',sans-serif",
                                fontSize: 9, fontWeight: 700, color: '#6b7280',
                                textAlign: h === 'Interval' ? 'left' : 'right',
                                borderRight: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {peakIntervals.map((row, h) => {
                            const isOps  = row.distPct > 0;
                            const isPeak = h === peakInterval?.h;
                            const sd     = shiftDefs?.find(s => s.inShift(h));
                            return (
                              <tr key={h} style={{
                                background: isPeak ? `${ch?.color ?? '#D1102B'}08`
                                  : !isOps ? '#fafafa' : undefined,
                                borderBottom: '1px solid #f3f4f6' }}>
                                <td style={{ padding: '3px 8px', fontFamily: "'JetBrains Mono',monospace",
                                  fontSize: 9, color: !isOps ? '#d1d5db' : isPeak ? (ch?.color ?? '#D1102B') : '#374151',
                                  fontWeight: isPeak ? 700 : 400, whiteSpace: 'nowrap' }}>
                                  {String(h).padStart(2,'0')}:00–{String(h+1).padStart(2,'0')}:00
                                  {isPeak && ' ★'}
                                </td>
                                {[
                                  { v: isOps ? row.distPct.toFixed(1)+'%' : '—', right: true },
                                  { v: isOps ? row.vol.toLocaleString('id-ID') : '—', right: true, color: ch?.color },
                                  { v: isOps ? row.A : '—', right: true },
                                  { v: isOps ? row.rawAgents : '—', right: true, color: '#374151' },
                                  { v: isOps ? row.finalAgents : '—', right: true, color: ch?.color, fw: 700 },
                                  { v: isOps && row.sl != null ? row.sl+'%' : '—', right: true,
                                    color: isOps && row.sl != null ? (row.sl >= 80 ? '#15803d' : '#b91c1c') : undefined },
                                  { v: isOps ? row.occupancy+'%' : '—', right: true,
                                    color: isOps ? (row.occupancy > 90 ? '#b91c1c' : row.occupancy > 80 ? '#b45309' : '#15803d') : undefined },
                                  { v: sd ? `${sd.code} (${sd.label})` : '—', right: false, color: sd?.color },
                                ].map((c, i) => (
                                  <td key={i} style={{ padding: '3px 8px',
                                    fontFamily: c.right ? "'JetBrains Mono',monospace" : "'Inter',sans-serif",
                                    fontSize: 9, textAlign: c.right ? 'right' : 'left',
                                    color: !isOps ? '#d1d5db' : c.color ?? '#374151',
                                    fontWeight: c.fw ?? 400,
                                    borderRight: '1px solid #f3f4f6' }}>
                                    {c.v}
                                  </td>
                                ))}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ── Schedule Constraints (editable) ── */}
          <div style={{background:'#f9fafb',border:'1px solid #e5e7eb',borderRadius:10,padding:'12px 14px',marginBottom:14}}>
            <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10,flexWrap:'wrap'}}>
              <span style={{fontSize:11,fontWeight:800,color:'#374151',textTransform:'uppercase',letterSpacing:.4}}>Schedule Constraints</span>
              {hasForecast && (
                <span style={{fontSize:10,padding:'2px 8px',borderRadius:99,background:'rgba(21,128,61,.1)',color:'#15803d',fontWeight:700,border:'1px solid rgba(21,128,61,.3)'}}>
                  ✓ Sinkron dari forecast {`${SCHED_MON_LBL[simMonth-1]} ${simYear}`}
                </span>
              )}
            </div>
            <div style={{display:'flex',flexWrap:'wrap',gap:16,alignItems:'flex-end'}}>
              {[
                {
                  key:'maxConsec', label:'Maks. Hari Kerja Berturut-turut',
                  note:`Default: ${getWorkDays(p.workPattern) ?? 5} (dari work pattern)`,
                  min:1, max:7,
                },
                {
                  key:'cutiPerMonth', label:'Cuti per Agen/Bulan',
                  note: hasForecast
                    ? `Forecast: ${forecastCuti} hari (dari detail tabel bulan ini)`
                    : `Default: ${+(rosterCfg?.cutiDays ?? 1)} (dari Roster Config)`,
                  min:0, max:10,
                  synced: hasForecast,
                },
                {
                  key:'minOnFloor', label:'Min. On-Floor per Hari',
                  note:`Default: ${calcRes?.ftePerDay ?? '—'} (dari kalkulasi Erlang)`,
                  min:1, max:50,
                  nullable: true,
                },
              ].map(f => (
                <div key={f.key}>
                  <div style={{fontSize:11,fontWeight:600,color:'#374151',marginBottom:2}}>{f.label}</div>
                  <div style={{fontSize:9,color:'#9ca3af',marginBottom:4}}>{f.note}</div>
                  <div style={{display:'flex',alignItems:'center',gap:6}}>
                    <input type="number" min={f.min} max={f.max}
                      value={sc[f.key] ?? ''}
                      placeholder={f.nullable ? 'auto' : ''}
                      onChange={e => {
                        const v = e.target.value === '' ? null : Math.max(f.min, Math.min(f.max, +e.target.value));
                        setSc(prev => ({...prev, [f.key]: v}));
                        setSched(null);
                      }}
                      style={{...inpStyle, width:64, textAlign:'right'}} />
                    {f.nullable && sc[f.key] != null && (
                      <button onClick={() => { setSc(prev => ({...prev, [f.key]: null})); setSched(null); }}
                        style={{fontSize:10,color:'#9ca3af',background:'none',border:'none',cursor:'pointer',padding:'0 4px'}}>✕ auto</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Kalender klik libnas */}
          <div style={{background:'#f9fafb',border:'1px solid #e5e7eb',borderRadius:10,padding:'12px 14px',marginBottom:14}}>
            <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10}}>
              <span style={{fontSize:11,fontWeight:800,color:'#374151',textTransform:'uppercase',letterSpacing:.4}}>Tandai Libur Nasional</span>
              <span style={{fontSize:10,color:'#9ca3af'}}>klik tanggal untuk toggle · Sab/Min otomatis disorot</span>
              {libDays.size > 0 && (
                <button onClick={()=>{setLibDays(new Set());setSched(null);}}
                  style={{marginLeft:'auto',padding:'2px 10px',border:'1px solid #e5e7eb',borderRadius:6,background:'#fff',color:'#9ca3af',fontSize:10,cursor:'pointer'}}>
                  Reset
                </button>
              )}
            </div>
            <div style={{display:'flex',flexWrap:'wrap',gap:4}}>
              {monthCal.map(d => {
                const isSat=d.dow===6, isSun=d.dow===0, isLib=libDays.has(d.day);
                let bg='#fff', color='#374151', bord='1px solid #e5e7eb';
                if (isLib)      { bg='rgba(124,58,237,.12)'; color='#7c3aed'; bord='2px solid #7c3aed'; }
                else if (isSat) { bg='rgba(180,83,9,.08)';   color='#b45309'; bord='1px solid rgba(180,83,9,.3)'; }
                else if (isSun) { bg='rgba(124,58,237,.07)'; color='#7c3aed'; bord='1px solid rgba(124,58,237,.25)'; }
                return (
                  <button key={d.day} onClick={()=>toggleLib(d.day)}
                    title={`${d.day} ${SCHED_DOW_LBL[d.dow]}${isLib?' — Libnas':''}`}
                    style={{width:34,height:38,borderRadius:7,border:bord,background:bg,color,fontFamily:"'JetBrains Mono',monospace",fontSize:10,fontWeight:isLib||isSat||isSun?700:500,cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:1,transition:'all .12s'}}>
                    <span>{d.day}</span>
                    <span style={{fontSize:7,opacity:.8}}>{SCHED_DOW_LBL[d.dow]}</span>
                  </button>
                );
              })}
            </div>
            <div style={{display:'flex',flexWrap:'wrap',gap:10,marginTop:8,fontSize:11,alignItems:'center'}}>
              <span style={{color:'#b45309',fontWeight:600}}>Sab ({satDays.length}): {satDays.join(', ')}</span>
              <span style={{color:'#7c3aed',fontWeight:600}}>Min ({sunDays.length}): {sunDays.join(', ')}</span>
              {libDays.size > 0 && <span style={{color:'#7c3aed',fontWeight:700,background:'rgba(124,58,237,.08)',padding:'1px 8px',borderRadius:6}}>Libnas: {[...libDays].sort((a,b)=>a-b).join(', ')}</span>}
              {/* Indicator sinkronisasi libnas dari forecast */}
              {hasForecast && forecastLibnas > 0 && (
                <span style={{
                  marginLeft:'auto', fontSize:10, padding:'3px 10px', borderRadius:99,
                  background: libDays.size === forecastLibnas
                    ? 'rgba(21,128,61,.1)' : 'rgba(234,179,8,.15)',
                  color: libDays.size === forecastLibnas ? '#15803d' : '#b45309',
                  border: `1px solid ${libDays.size === forecastLibnas ? 'rgba(21,128,61,.3)' : 'rgba(234,179,8,.4)'}`,
                  fontWeight: 700,
                }}>
                  {libDays.size === forecastLibnas
                    ? `✓ Libnas sesuai forecast (${forecastLibnas} hari)`
                    : `⚠ Forecast: ${forecastLibnas} hari libnas — tandai ${forecastLibnas - libDays.size > 0 ? forecastLibnas - libDays.size + ' hari lagi' : 'kelebihan ' + (libDays.size - forecastLibnas) + ' hari'}`
                  }
                </span>
              )}
              {/* Live WD formula — sesuai work pattern */}
              {(() => {
                const wpWD_     = p.workPattern ? getWorkDays(p.workPattern) : 5;
                const offPerWk  = 7 - wpWD_;
                // OFF base sesuai work pattern:
                //   5×2 (2 off/minggu): Sab+Min = satDays+sunDays
                //   6×1 (1 off/minggu): Min saja = sunDays
                //   lainnya: proporsional
                const wkndN = offPerWk >= 2
                  ? satDays.length + sunDays.length
                  : offPerWk === 1
                    ? sunDays.length
                    : 0;
                const wkndLabel = offPerWk >= 2 ? 'Sab+Min' : offPerWk === 1 ? 'Min' : 'Off';
                // Libnas hanya yang jatuh di weekday
                const libWdN = [...libDays].filter(day => {
                  const d = monthCal.find(x => x.day === day);
                  return d && d.dow >= 1 && d.dow <= 5;
                }).length;
                const cutiN  = Math.max(0, +(rosterCfg?.cutiDays ?? 0));
                const wd     = monthCal.length - wkndN - libWdN - cutiN;
                return (
                  <span style={{marginLeft:'auto',padding:'4px 12px',borderRadius:8,background:'#f0fdf4',border:'1px solid #bbf7d0',fontSize:11,fontWeight:700,whiteSpace:'nowrap',lineHeight:1.8}}>
                    <span style={{color:'#374151'}}>WD/agen = {monthCal.length}</span>
                    <span style={{color:'#6b7280',fontWeight:500}}> − {wkndN} ({wkndLabel})</span>
                    {libWdN > 0 && <span style={{color:'#7c3aed',fontWeight:500}}> − {libWdN} (libnas)</span>}
                    {cutiN  > 0 && <span style={{color:'#0d9488',fontWeight:500}}> − {cutiN} (cuti)</span>}
                    <span> = </span>
                    <strong style={{fontSize:13,color:'#15803d'}}>{wd} hari</strong>
                  </span>
                );
              })()}
            </div>
          </div>

          {/* Shift legend — pakai shift hasil generate (sinkron dgn HC Requirement per Interval) bila tersedia */}
          <div style={{display:'flex',flexWrap:'wrap',gap:6,marginBottom:14,padding:'10px 14px',background:'#f9fafb',borderRadius:10,border:'1px solid #e5e7eb',alignItems:'center'}}>
            <span style={{fontSize:10,fontWeight:800,color:'#6b7280',textTransform:'uppercase',letterSpacing:.5,marginRight:2}}>Kode:</span>
            {(sched?.shifts ?? shiftDefs).map(s=>(
              <span key={s.code} style={{padding:'3px 10px',borderRadius:6,background:s.bg,color:s.color,fontSize:11,fontWeight:700,border:`1px solid ${s.color}25`}}>
                {s.code} — {s.label} &nbsp;{s.range}
              </span>
            ))}
            {[{code:'OFF',label:'Libur / Off Rotasi'},{code:'C',label:'Cuti'},{code:'L',label:'Off di hari Libnas (rotasi)'}].map(s=>(
              <span key={s.code} style={{padding:'3px 10px',borderRadius:6,background:SCHED_CELL[s.code].bg,color:SCHED_CELL[s.code].color,fontSize:11,fontWeight:700,border:`1px solid ${SCHED_CELL[s.code].color}25`}}>
                {s.code} — {s.label}
              </span>
            ))}
          </div>

          {!calcRes && (
            <div style={{padding:'14px',textAlign:'center',color:'#9ca3af',fontSize:12,background:'#fef9c3',border:'1px solid #fde68a',borderRadius:10}}>
              ⚠ Volume belum diinput untuk channel ini — kembali ke parameter dan isi volume.
            </div>
          )}

          {/* Hint: kenapa kode shift masih Pagi/Siang/Malam & cara mendapatkan kode berbasis jam (S06, S14, dst) */}
          {sched && !sched.useDemandDriven && (() => {
            const hcD = simHcData;
            const mismatch = !!(hcD?.hcMatrix && hcD?.dailySummary
              && (hcD.effMonth !== simMonth || hcD.effYear !== simYear));
            return (
              <div style={{padding:'10px 14px', marginBottom:14, fontSize:11, color:'#92400e',
                background:'#fffbeb', border:'1px solid #fde68a', borderRadius:10, lineHeight:1.6}}>
                {mismatch ? (
                  <>⚠ Kode shift masih memakai blok <strong>Pagi/Siang/Malam</strong> karena data <strong>HC Requirement per Interval</strong> yang
                  tersedia untuk channel ini adalah bulan <strong>{SCHED_MON_LBL[hcD.effMonth-1]} {hcD.effYear}</strong>, sedangkan
                  simulasi ini untuk <strong>{SCHED_MON_LBL[simMonth-1]} {simYear}</strong> — keduanya tidak disandingkan agar gap tidak
                  salah-hitung. Samakan bulan simulasi dengan bulan forecast/distribusi traffic channel ini (atau perbarui forecast ke bulan
                  yang sedang disimulasikan); sistem akan otomatis menurunkan kode shift dari jam-jam puncak kebutuhan
                  (mis. <code>S06</code>, <code>S14</code>) — tidak perlu membuat kode shift secara manual.</>
                ) : (
                  <>⚠ Kode shift masih memakai blok <strong>Pagi/Siang/Malam</strong> karena belum ada data <strong>HC Requirement per
                  Interval</strong> untuk channel ini (isi volume forecast &amp; aktifkan distribusi traffic per jam terlebih dahulu).
                  Begitu data tersedia untuk bulan yang sama dengan simulasi ini, sistem otomatis menurunkan jam-mulai shift dari kurva
                  kebutuhan per jam (kode seperti <code>S06</code>, <code>S14</code>) — tidak ada kode shift yang perlu dibuat manual.</>
                )}
              </div>
            );
          })()}

          {sched && (
            <div style={{animation:'fadeUp .3s ease'}}>
              {/* Stats row */}
              <div style={{display:'flex',flexWrap:'wrap',gap:10,marginBottom:14,alignItems:'center'}}>
                {[
                  {label:'Total Agen',       val:sched.rows.length,                              color:'#D1102B'},
                  {label:'FTE/Hari Target',  val:sched.ftePerDay,                                color:'#374151'},
                  {label:'Hari Operasional', val:Object.keys(sched.cov).length,                  color:'#374151'},
                  {label:'Coverage ✓',       val:Object.values(sched.cov).filter(v=>v.ok).length,color:'#15803d'},
                  {label:'Coverage ⚠',       val:undercovered, color:undercovered>0?'#b91c1c':'#15803d'},
                ].map(k=>(
                  <div key={k.label} style={{background:'#f9fafb',border:'1px solid #e5e7eb',borderRadius:8,padding:'5px 12px',textAlign:'center',minWidth:84}}>
                    <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:16,fontWeight:700,color:k.color,lineHeight:1}}>{k.val}</div>
                    <div style={{fontSize:9,color:'#9ca3af',marginTop:2,textTransform:'uppercase',letterSpacing:.3}}>{k.label}</div>
                  </div>
                ))}
                {undercovered > 0 && (
                  <div style={{padding:'6px 12px',background:'#fef2f2',border:'1px solid #fecaca',borderRadius:8,fontSize:11,color:'#b91c1c',fontWeight:600}}>
                    ⚠ {undercovered} hari undercovered — kurangi cuti bersamaan atau tambah HC
                  </div>
                )}
                <div style={{marginLeft:'auto',display:'flex',gap:6}}>
                  <button onClick={exportCSV} style={{padding:'6px 14px',background:'rgba(209,16,43,.08)',border:'1px solid rgba(209,16,43,.3)',borderRadius:8,color:'#D1102B',fontSize:11,fontWeight:700,cursor:'pointer',fontFamily:"'Inter',sans-serif"}}>↓ Export CSV</button>
                  {coverageChart && (
                    <button onClick={exportAll} style={{padding:'6px 14px',background:'rgba(21,128,61,.08)',border:'1px solid rgba(21,128,61,.3)',borderRadius:8,color:'#15803d',fontSize:11,fontWeight:700,cursor:'pointer',fontFamily:"'Inter',sans-serif"}}
                      title="Export semua tabel heatmap (Volume, HC Requirement, Roster, Distribusi Agent, Coverage Gap) ke satu file .xlsm dengan formula Erlang C">
                      ↓ Export All (.xlsm)
                    </button>
                  )}
                </div>
              </div>

              {/* Grid */}
              {(() => {
                // Dimensi & ISO week disamakan dengan tabel "HC Requirement per Interval"
                // (CW=32, LW=80, RH=17) agar kolom, baris & label minggu antar-card sejajar.
                const CW = 32, LW = 80, RH = 17;
                // Header cell style disamakan dgn HDR pada heatmap "HC Requirement per Interval"
                // (padding 2px, fontSize 8) agar tinggi baris header (~RH) identik antar-tabel.
                const HDR_SC = { padding: '2px 2px', fontFamily: "'Inter',sans-serif", fontSize: 8,
                  fontWeight: 700, textAlign: 'center', borderRight: '1px solid #e5e7eb', whiteSpace: 'nowrap' };
                const weekOf = (day) => getISOWeek(new Date(simYear, simMonth - 1, day));
                const weeks  = [...new Set(sched.cal.map(d => weekOf(d.day)))];
                const wBorderAt = (di, soft) => {
                  const nextDay = sched.cal[di+1]?.day;
                  return (nextDay == null || weekOf(sched.cal[di].day) !== weekOf(nextDay))
                    ? '1px solid #d1d5db' : soft;
                };
                const shiftCodes = [...sched.shiftSet].sort();

                return (
              <div style={{overflowX:'auto',border:'1px solid #e5e7eb',borderRadius:10}}>
                <table style={{borderCollapse:'collapse',fontSize:10,minWidth:'max-content',tableLayout:'fixed'}}>
                  <colgroup>
                    <col style={{width:LW}} />
                    <col style={{width:40}} />
                    {sched.cal.map(d => <col key={d.day} style={{width:CW}} />)}
                    {['WD','OFF','C','L'].map(h => <col key={h} style={{width:34}} />)}
                  </colgroup>
                  <thead>
                    {/* Week groups (ISO 8601) */}
                    <tr style={{background:'#f3f4f6',borderBottom:'1px solid #e5e7eb'}}>
                      <th rowSpan={3} style={{...TH,textAlign:'left',borderRight:'2px solid #e5e7eb',position:'sticky',left:0,background:'#f9fafb',zIndex:2,padding:'7px 10px',verticalAlign:'middle'}}>Agen</th>
                      <th rowSpan={3} style={{...TH,borderRight:'1px solid #e5e7eb',verticalAlign:'middle'}}>Shift</th>
                      {weeks.map(w=>{
                        const wDays = sched.cal.filter(d=>weekOf(d.day)===w);
                        return (
                          <th key={w} colSpan={wDays.length}
                            style={{...HDR_SC,borderRight:'1px solid #d1d5db',background:w%2===0?'#eef2f7':'#f3f4f6',color:'#374151'}}>
                            W{w}
                          </th>
                        );
                      })}
                      {['WD','OFF','C','L'].map((h,i)=>(
                        <th key={h} rowSpan={3} style={{...TH,borderLeft:i===0?'2px solid #e5e7eb':'none',color:i===0?'#D1102B':i===1?'#6b7280':i===2?'#0d9488':'#7c3aed',verticalAlign:'middle'}}>{h}</th>
                      ))}
                    </tr>
                    {/* DOW */}
                    <tr style={{background:'#f9fafb',borderBottom:'1px solid #e5e7eb'}}>
                      {sched.cal.map((d,di)=>(
                        <th key={d.day} style={{...HDR_SC,fontWeight:500,color:'#9ca3af',borderRight:wBorderAt(di,'1px solid #e5e7eb')}}>
                          {SCHED_DOW_LBL[d.dow]}
                        </th>
                      ))}
                    </tr>
                    {/* Dates */}
                    <tr style={{background:'#f9fafb',borderBottom:'2px solid #e5e7eb'}}>
                      {sched.cal.map((d,di)=>(
                        <th key={d.day} style={{...HDR_SC,fontWeight:700,color:sched.cov[d.day]?(sched.cov[d.day].ok?'#374151':'#b91c1c'):'#9ca3af',borderRight:wBorderAt(di,'1px solid #e5e7eb')}}>
                          {d.day}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {displayRows.map(r=>(
                      <tr key={r.id} style={{borderBottom:'1px solid #f3f4f6'}}>
                        <td style={{padding:'4px 10px',fontFamily:"'Inter',sans-serif",fontSize:10,fontWeight:600,color:'#374151',borderRight:'2px solid #e5e7eb',position:'sticky',left:0,background:'#fff',zIndex:1,whiteSpace:'nowrap',height:RH,lineHeight:`${RH}px`}}>
                          Agent {String(r.id).padStart(2,'0')}
                        </td>
                        <td style={{padding:'4px 6px',textAlign:'center',fontFamily:"'JetBrains Mono',monospace",fontSize:10,fontWeight:700,color:schedCellStyle(r.code, sched.shifts).color,borderRight:'1px solid #e5e7eb',height:RH,lineHeight:`${RH}px`}}>{r.code}</td>
                        {sched.cal.map((d,di)=>{
                          const c  = r.cells[d.day];
                          const cs = schedCellStyle(c, sched.shifts);
                          return <td key={d.day} style={{padding:'1px',textAlign:'center',background:cs.bg,fontFamily:"'JetBrains Mono',monospace",fontSize:10,fontWeight:cs.fw,color:cs.color,height:RH,lineHeight:`${RH}px`,borderRight:wBorderAt(di,'1px solid #f3f4f6')}}>{c}</td>;
                        })}
                        {[{v:r.wd,c:'#D1102B'},{v:r.off,c:'#6b7280'},{v:r.cuti,c:'#0d9488'},{v:r.lb,c:'#7c3aed'}].map(({v,c},i)=>(
                          <td key={i} style={{padding:'4px 6px',textAlign:'center',fontFamily:"'JetBrains Mono',monospace",fontSize:10,fontWeight:700,color:c,borderLeft:i===0?'2px solid #e5e7eb':'none',height:RH,lineHeight:`${RH}px`}}>{v}</td>
                        ))}
                      </tr>
                    ))}
                    {!showAll && sched.rows.length > 25 && (
                      <tr><td colSpan={sched.dim + 6} style={{padding:'8px',textAlign:'center'}}>
                        <button onClick={()=>setShowAll(true)} style={{padding:'5px 16px',border:'1px solid #e5e7eb',borderRadius:7,background:'#f9fafb',color:'#6b7280',fontSize:11,cursor:'pointer',fontFamily:"'Inter',sans-serif"}}>
                          + Tampilkan {sched.rows.length - 25} agen lainnya
                        </button>
                      </td></tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr style={{background:'#f0fdf4',borderTop:'2px solid #e5e7eb'}}>
                      <td style={{padding:'5px 10px',fontFamily:"'Inter',sans-serif",fontSize:10,fontWeight:700,color:'#374151',borderRight:'2px solid #e5e7eb',position:'sticky',left:0,background:'#f0fdf4',zIndex:1,height:RH,lineHeight:`${RH}px`}}>On-Floor</td>
                      <td style={{borderRight:'1px solid #e5e7eb'}}/>
                      {sched.cal.map((d,di)=>{
                        const cv = sched.cov[d.day];
                        const wBorder = wBorderAt(di,'1px solid #f3f4f6');
                        if (!cv) return <td key={d.day} style={{textAlign:'center',color:'#d1d5db',fontSize:10,height:RH,lineHeight:`${RH}px`,borderRight:wBorder}}>—</td>;
                        return (
                          <td key={d.day}
                            title={cv.isLibnas ? `Libnas — ${cv.n} on-duty` : cv.isWknd ? `Weekend — ${cv.n} on-duty` : undefined}
                            style={{padding:'1px',textAlign:'center',fontFamily:"'JetBrains Mono',monospace",fontSize:10,fontWeight:700,height:RH,lineHeight:`${RH}px`,
                              color: !cv.ok ? '#b91c1c'
                                   : cv.isLibnas ? '#7c3aed'
                                   : cv.isWknd   ? '#b45309'
                                   : '#15803d',
                              background: !cv.ok ? 'rgba(185,28,28,.07)'
                                        : cv.isLibnas ? 'rgba(124,58,237,.07)'
                                        : cv.isWknd   ? 'rgba(180,83,9,.07)'
                                        : 'rgba(21,128,61,.07)',
                              borderRight:wBorder}}>
                            {cv.n}
                          </td>
                        );
                      })}
                      <td colSpan={4} style={{borderLeft:'2px solid #e5e7eb'}}/>
                    </tr>
                    <tr style={{background:'#fafafa'}}>
                      <td style={{padding:'3px 10px',fontSize:9,color:'#9ca3af',fontFamily:"'Inter',sans-serif",borderRight:'2px solid #e5e7eb',position:'sticky',left:0,background:'#fafafa',zIndex:1,height:RH,lineHeight:`${RH}px`}}>
                        Target {sched.useDemandDriven ? '(per hari)' : `≥${sched.ftePerDay}`}
                      </td>
                      <td style={{borderRight:'1px solid #e5e7eb'}}/>
                      {sched.cal.map((d,di)=>{
                        const cv = sched.cov[d.day];
                        const wBorder = wBorderAt(di,'1px solid #f3f4f6');
                        if (!cv) return <td key={d.day} style={{height:RH,lineHeight:`${RH}px`,borderRight:wBorder}}/>;
                        if (cv.isLibnas) return (
                          <td key={d.day} title={`Target ${cv.target} agt`} style={{padding:'1px',textAlign:'center',fontSize:9,color:'#7c3aed',height:RH,lineHeight:`${RH}px`,borderRight:wBorder}}>L</td>
                        );
                        return (
                          <td key={d.day} title={`On-floor ${cv.n} / Target ${cv.target} agt`} style={{padding:'1px',textAlign:'center',fontSize:10,color:cv.ok?'#15803d':'#b91c1c',height:RH,lineHeight:`${RH}px`,borderRight:wBorder}}>
                            {cv.ok?'✓':'⚠'}
                          </td>
                        );
                      })}
                      <td colSpan={4} style={{borderLeft:'2px solid #e5e7eb'}}/>
                    </tr>
                    {/* Ringkasan: jumlah agent per shift per hari */}
                    <tr style={{background:'#f3f4f6'}}>
                      <td colSpan={sched.dim + 6} style={{padding:'4px 10px',fontSize:9,fontWeight:800,color:'#6b7280',letterSpacing:.4,textTransform:'uppercase',borderTop:'2px solid #e5e7eb'}}>
                        Σ Agent per Shift / Hari
                      </td>
                    </tr>
                    {shiftCodes.map((code, si) => {
                      const sd  = sched.shifts?.find(s => s.code === code);
                      const clr = sd?.color ?? '#374151';
                      const bg  = si % 2 === 0 ? '#fafafa' : '#fff';
                      return (
                        <tr key={code} style={{background:bg,borderTop:'1px solid #f3f4f6'}}>
                          <td style={{padding:'2px 10px',fontSize:9,fontWeight:700,color:clr,fontFamily:"'JetBrains Mono',monospace",borderRight:'2px solid #e5e7eb',position:'sticky',left:0,background:bg,zIndex:1,whiteSpace:'nowrap',height:RH,lineHeight:`${RH}px`}}>
                            Σ {code}
                          </td>
                          <td style={{borderRight:'1px solid #e5e7eb'}}/>
                          {sched.cal.map((d,di)=>{
                            const n = sched.rows.filter(r => r.cells[d.day] === code).length;
                            return (
                              <td key={d.day} style={{padding:'1px',textAlign:'center',fontFamily:"'JetBrains Mono',monospace",fontSize:9,fontWeight:n>0?700:400,color:n>0?clr:'#d1d5db',height:RH,lineHeight:`${RH}px`,borderRight:wBorderAt(di,'1px solid rgba(0,0,0,0.04)')}}>
                                {n || ''}
                              </td>
                            );
                          })}
                          <td colSpan={4} style={{borderLeft:'2px solid #e5e7eb'}}/>
                        </tr>
                      );
                    })}
                  </tfoot>
                </table>
              </div>
                );
              })()}

              {/* ── Distribusi Agent per Interval Hasil Simulasi ── */}
              {coverageChart && sched && (() => {
                const { schedMatrix, dailySummary } = coverageChart;
                const hcMx = simHcData?.hcMatrix;
                const CW = 32, RH = 17, LW = 80;
                const HDR = { padding: '2px 2px', fontFamily: "'Inter',sans-serif", fontSize: 8,
                  fontWeight: 700, textAlign: 'center', borderRight: '1px solid #e5e7eb', whiteSpace: 'nowrap' };
                const DOW_LBL = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
                const weekOf  = (day) => getISOWeek(new Date(simYear, simMonth - 1, day));
                const weeks   = [...new Set(dailySummary.map(d => weekOf(d.day)))];

                // Maks agent on-floor di seluruh tabel — untuk normalisasi warna
                const maxSched = Math.max(1, ...schedMatrix.map(row => Math.max(...row)));

                // Hanya tampilkan jam yang ada aktivitas (ada kebutuhan ATAU ada agen dijadwal)
                const opsHours = Array.from({ length: 24 }, (_, h) => h).filter(h =>
                  dailySummary.some((d, di) =>
                    schedMatrix[h][di] > 0 || (hcMx && (hcMx[h]?.[di] ?? 0) > 0)
                  )
                );

                // Warna sel: hijau-gradien berdasarkan proporsi agen terhadap maks
                const schedColor = (n, isOpsDay) => {
                  if (!isOpsDay) return { bg: '#f5f5f5', fg: '#d1d5db' };
                  if (n === 0)   return { bg: '#fff',    fg: '#d1d5db' };
                  const r = Math.min(1, n / maxSched);
                  // Gradien: hijau sangat muda → hijau gelap
                  const alpha = 0.18 + r * 0.70;
                  const fg = r > 0.55 ? '#fff' : '#14532d';
                  return { bg: `rgba(21,128,61,${alpha.toFixed(2)})`, fg };
                };

                // Jumlah agen unik yang dijadwal per hari (ON-floor = bukan OFF/C/L)
                const dailyOnFloor = dailySummary.map((d, di) =>
                  opsHours.reduce((s, h) => s + (schedMatrix[h][di] ?? 0), 0) > 0
                    ? Math.max(...opsHours.map(h => schedMatrix[h][di] ?? 0))
                    : 0
                );

                const wBorderAt = (di) => {
                  const nextDay = dailySummary[di+1]?.day;
                  return (nextDay == null || weekOf(dailySummary[di]?.day) !== weekOf(nextDay))
                    ? '1px solid #d1d5db' : '1px solid rgba(0,0,0,0.04)';
                };

                return (
                  <div style={{ marginTop: 16, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, overflow: 'hidden' }}>
                    {/* Header */}
                    <div style={{ padding: '10px 14px', borderBottom: '1px solid #f3f4f6',
                      display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', background: '#f9fafb' }}>
                      <span style={{ fontFamily: "'Inter',sans-serif", fontWeight: 800, fontSize: 11, color: '#374151' }}>
                        Distribusi Agent per Interval — Hasil Simulasi Jadwal
                      </span>
                      <span style={{ fontSize: 9, padding: '2px 7px', borderRadius: 5,
                        background: 'rgba(21,128,61,.08)', color: '#15803d', fontWeight: 700,
                        border: '1px solid rgba(21,128,61,.2)' }}>
                        {sched.rows.length} agen · maks {maxSched} on-floor
                      </span>
                      {/* Legend */}
                      <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
                        {[
                          { bg: 'rgba(21,128,61,0.18)', label: 'Rendah' },
                          { bg: 'rgba(21,128,61,0.54)', label: 'Sedang' },
                          { bg: 'rgba(21,128,61,0.88)', label: 'Puncak' },
                          { bg: '#f5f5f5', label: 'Non-ops' },
                        ].map(l => (
                          <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                            <div style={{ width: 10, height: 10, background: l.bg, borderRadius: 2, border: '1px solid rgba(0,0,0,.08)' }}/>
                            <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: '#6b7280' }}>{l.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Table */}
                    <div style={{ overflowX: 'auto', fontSize: 9 }}>
                      <table style={{ borderCollapse: 'collapse', minWidth: 'max-content', tableLayout: 'fixed' }}>
                        <colgroup>
                          <col style={{ width: LW }} />
                          <col style={{ width: 40 }} />{/* spacer — sejajar kolom Shift di roster */}
                          {dailySummary.map(d => <col key={d.day} style={{ width: CW }} />)}
                        </colgroup>
                        <thead>
                          {/* ISO week grouping */}
                          <tr style={{ background: '#f3f4f6', borderBottom: '1px solid #e5e7eb' }}>
                            <th style={{ ...HDR, textAlign: 'left', padding: '3px 6px', color: '#6b7280',
                              borderRight: '1px solid #e5e7eb' }}>Interval</th>
                            <th rowSpan={3} style={{ width: 40, borderRight: '2px solid #e5e7eb',
                              background: '#f3f4f6' }} />
                            {weeks.map(w => {
                              const wDays = dailySummary.filter(d => weekOf(d.day) === w);
                              return (
                                <th key={w} colSpan={wDays.length}
                                  style={{ ...HDR, color: '#374151',
                                    background: w % 2 === 0 ? '#eef2f7' : '#f3f4f6',
                                    borderRight: '1px solid #d1d5db' }}>W{w}</th>
                              );
                            })}
                          </tr>
                          {/* DOW row */}
                          <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                            <th style={{ ...HDR, textAlign: 'left', padding: '2px 6px', color: '#9ca3af',
                              borderRight: '1px solid #e5e7eb' }}>Agen On-Floor</th>
                            {dailySummary.map(({ day, dow, isOps }) => (
                              <th key={day} style={{ ...HDR, color: !isOps ? '#d1d5db' : '#6b7280',
                                borderRight: '1px solid #e5e7eb' }}>
                                {DOW_LBL[dow]}
                              </th>
                            ))}
                          </tr>
                          {/* Date row */}
                          <tr style={{ background: '#f9fafb', borderBottom: '2px solid #e5e7eb' }}>
                            <th style={{ ...HDR, textAlign: 'left', padding: '2px 6px', fontSize: 7,
                              color: '#9ca3af', borderRight: '1px solid #e5e7eb' }}>
                              {SCHED_MON_LBL[simMonth-1]} {simYear}
                            </th>
                            {dailySummary.map(({ day, isOps }, di) => (
                              <th key={day} style={{ ...HDR,
                                color: !isOps ? '#d1d5db' : '#374151', fontWeight: 600,
                                borderRight: wBorderAt(di) }}>
                                {String(day).padStart(2,'0')}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {opsHours.map(h => {
                            const row = schedMatrix[h];
                            const label = `${String(h).padStart(2,'0')}:00–${String(h+1).padStart(2,'0')}:00`;
                            const peakInRow = Math.max(...row);
                            const isPeak = peakInRow === maxSched && maxSched > 0;
                            return (
                              <tr key={h} style={{ borderBottom: '1px solid rgba(0,0,0,0.04)' }}>
                                <td style={{ fontFamily: "'JetBrains Mono',monospace",
                                  fontSize: 8, padding: '0 6px', height: RH, lineHeight: `${RH}px`,
                                  color: isPeak ? '#15803d' : '#374151',
                                  fontWeight: isPeak ? 700 : 400, whiteSpace: 'nowrap',
                                  borderRight: '1px solid #e5e7eb', background: '#fff' }}>
                                  {label}
                                </td>
                                <td style={{ borderRight: '2px solid #e5e7eb', height: RH }} />
                                {row.map((n, di) => {
                                  const { bg, fg } = schedColor(n, dailySummary[di].isOps);
                                  const req = hcMx ? (hcMx[h]?.[di] ?? 0) : 0;
                                  return (
                                    <td key={di}
                                      title={dailySummary[di].isOps
                                        ? `${label} | ${SCHED_MON_LBL[simMonth-1]} ${dailySummary[di].day} | On-floor: ${n}${req > 0 ? ` | Req: ${req}` : ''}`
                                        : undefined}
                                      style={{ background: bg, width: CW, height: RH,
                                        textAlign: 'center', fontFamily: "'JetBrains Mono',monospace",
                                        fontSize: 8, fontWeight: n > 0 ? 700 : 400,
                                        color: fg, borderRight: wBorderAt(di), padding: 0 }}>
                                      {n > 0 ? n : ''}
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr style={{ background: '#f9fafb', borderTop: '2px solid #e5e7eb' }}>
                            <td style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 8,
                              padding: '0 6px', height: RH, lineHeight: `${RH}px`,
                              color: '#15803d', fontWeight: 700, whiteSpace: 'nowrap',
                              borderRight: '1px solid #e5e7eb' }}>
                              Puncak / Hari
                            </td>
                            <td style={{ borderRight: '2px solid #e5e7eb' }} />
                            {dailySummary.map(({ day, isOps }, di) => {
                              const pk = isOps ? Math.max(...opsHours.map(h => schedMatrix[h][di] ?? 0)) : 0;
                              return (
                                <td key={day} style={{ textAlign: 'center', height: RH, lineHeight: `${RH}px`,
                                  fontFamily: "'JetBrains Mono',monospace", fontSize: 8,
                                  fontWeight: pk > 0 ? 700 : 400,
                                  color: pk > 0 ? '#15803d' : '#d1d5db',
                                  borderRight: wBorderAt(di), padding: 0 }}>
                                  {pk > 0 ? pk : ''}
                                </td>
                              );
                            })}
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                    <div style={{ padding: '6px 14px', fontSize: 8, color: '#9ca3af',
                      fontFamily: "'Inter',sans-serif", borderTop: '1px solid #f3f4f6' }}>
                      Jumlah agen yang sedang on-floor (dalam shift aktif) pada tiap jam hasil simulasi jadwal.
                      Warna hijau lebih gelap = lebih banyak agen. Hover sel untuk detail.
                    </div>
                  </div>
                );
              })()}

              {/* ── Coverage Heatmap: gap (Required − Scheduled) per interval × hari ── */}
              {coverageChart && (() => {
                const { gapMatrix, schedMatrix, dailySummary, underCells, okCells, maxUnder } = coverageChart;
                const hcMx = simHcData?.hcMatrix;
                // Dimensi disamakan dengan tabel "HC Requirement per Interval"
                // (CW=32, LW=80, RH=17) agar kolom & baris antar-card sejajar persis.
                const CW = 32, RH = 17, LW = 80;
                const HDR = { padding: '2px 2px', fontFamily: "'Inter',sans-serif", fontSize: 8,
                  fontWeight: 700, textAlign: 'center', borderRight: '1px solid #e5e7eb',
                  whiteSpace: 'nowrap' };

                // warna sel berdasarkan gap (negatif = kekurangan/merah, positif = kelebihan/biru)
                const gapBg = (gap) => {
                  if (gap === null) return { bg: '#e5e7eb', fg: '#aaa', label: '' }; // non-ops
                  if (gap < -3)  return { bg: 'rgba(185,28,28,0.85)',  fg: '#fff',    label: String(gap) };
                  if (gap < -1)  return { bg: 'rgba(239,68,68,0.75)',  fg: '#fff',    label: String(gap) };
                  if (gap < 0)   return { bg: 'rgba(254,202,202,0.9)', fg: '#b91c1c', label: String(gap) };
                  if (gap === 0) return { bg: 'rgba(134,239,172,0.5)', fg: '#166534', label: '✓' };
                  if (gap <= 2)  return { bg: 'rgba(191,219,254,0.7)', fg: '#1d4ed8', label: '+'+String(gap) };
                  return { bg: 'rgba(147,197,253,0.5)', fg: '#1e40af', label: '+'+String(gap) };
                };

                const DOW_LBL = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
                // ISO 8601 week (Senin–Minggu) — disamakan dengan heatmap "HC Requirement
                // per Interval" agar label W# & garis pemisah minggu identik antar-card
                // utk rentang tanggal yang sama (bukan ceil(day/7)).
                const weekOf  = (day) => getISOWeek(new Date(simYear, simMonth - 1, day));
                const weeks   = [...new Set(dailySummary.map(d => weekOf(d.day)))];

                return (
                  <div style={{ marginTop: 16, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, overflow: 'hidden' }}>
                    {/* Header */}
                    <div style={{ padding: '10px 14px', borderBottom: '1px solid #f3f4f6',
                      display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
                      background: '#f9fafb' }}>
                      <span style={{ fontFamily: "'Inter',sans-serif", fontWeight: 800, fontSize: 11, color: '#374151' }}>
                        Coverage Gap Heatmap — Required vs Scheduled per Interval
                      </span>
                      {underCells > 0 ? (
                        <span style={{ fontSize: 9, padding: '2px 7px', borderRadius: 5,
                          background: '#fef2f2', color: '#b91c1c', fontWeight: 700, border: '1px solid #fecaca' }}>
                          ⚠ {underCells} interval under-staffed · max gap −{maxUnder}
                        </span>
                      ) : (
                        <span style={{ fontSize: 9, padding: '2px 7px', borderRadius: 5,
                          background: 'rgba(21,128,61,.1)', color: '#15803d', fontWeight: 700,
                          border: '1px solid rgba(21,128,61,.2)' }}>
                          ✓ Semua interval terpenuhi
                        </span>
                      )}
                      {/* Legend */}
                      <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        {[
                          { bg: 'rgba(185,28,28,0.85)', label: 'Under >3' },
                          { bg: 'rgba(254,202,202,0.9)', label: 'Under 1-3' },
                          { bg: 'rgba(134,239,172,0.5)', label: 'Tepat (0)' },
                          { bg: 'rgba(191,219,254,0.7)', label: 'Over' },
                          { bg: '#e5e7eb', label: 'Non-ops' },
                        ].map(l => (
                          /* Under = kekurangan (gap negatif, merah) · Over = kelebihan (gap positif, biru) */
                          <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                            <div style={{ width: 10, height: 10, background: l.bg, borderRadius: 2, border: '1px solid rgba(0,0,0,.08)' }}/>
                            <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: '#6b7280' }}>{l.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Table */}
                    <div style={{ overflowX: 'auto', fontSize: 9 }}>
                      <table style={{ borderCollapse: 'collapse', minWidth: 'max-content', tableLayout: 'fixed' }}>
                        <colgroup>
                          <col style={{ width: LW }} />
                          <col style={{ width: 40 }} />{/* spacer — sejajar kolom Shift di roster */}
                          {dailySummary.map(d => <col key={d.day} style={{ width: CW }} />)}
                        </colgroup>
                        <thead>
                          {/* Week grouping */}
                          <tr style={{ background: '#f3f4f6', borderBottom: '1px solid #e5e7eb' }}>
                            <th style={{ ...HDR, textAlign: 'left', padding: '3px 6px', color: '#6b7280',
                              borderRight: '1px solid #e5e7eb' }}>Interval</th>
                            <th rowSpan={3} style={{ width: 40, borderRight: '2px solid #e5e7eb',
                              background: '#f3f4f6' }} />
                            {weeks.map(w => {
                              const wDays = dailySummary.filter(d => weekOf(d.day) === w);
                              return (
                                <th key={w} colSpan={wDays.length}
                                  style={{ ...HDR, color: '#374151',
                                    background: w % 2 === 0 ? '#eef2f7' : '#f3f4f6',
                                    borderRight: '1px solid #d1d5db' }}>W{w}</th>
                              );
                            })}
                          </tr>
                          {/* DOW row */}
                          <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                            <th style={{ ...HDR, textAlign: 'left', padding: '2px 6px', color: '#9ca3af',
                              borderRight: '1px solid #e5e7eb' }}>Gap (Sch−Req)</th>
                            {dailySummary.map(({ day, dow, isOps }) => (
                              <th key={day} style={{ ...HDR, color: !isOps ? '#d1d5db' : '#6b7280',
                                borderRight: '1px solid #e5e7eb' }}>
                                {DOW_LBL[dow]}
                              </th>
                            ))}
                          </tr>
                          {/* Date row */}
                          <tr style={{ background: '#f9fafb', borderBottom: '2px solid #e5e7eb' }}>
                            <th style={{ ...HDR, textAlign: 'left', padding: '2px 6px', fontSize: 7,
                              color: '#9ca3af', borderRight: '1px solid #e5e7eb' }}>
                              {SCHED_MON_LBL[simMonth-1]} {simYear}
                            </th>
                            {dailySummary.map(({ day, isOps, dow }, di) => (
                              <th key={day} style={{ ...HDR,
                                color: !isOps ? '#d1d5db' : '#374151', fontWeight: 600,
                                borderRight: weekOf(day) !== weekOf(day+1) ? '1px solid #d1d5db' : '1px solid #e5e7eb' }}>
                                {String(day).padStart(2,'0')}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from({ length: 24 }, (_, h) => {
                            const rowGaps = gapMatrix[h];
                            const anyOps  = rowGaps.some(g => g !== null);
                            const label   = `${String(h).padStart(2,'0')}:00–${String(h+1).padStart(2,'0')}:00`;
                            const hasUnder = rowGaps.some(g => g !== null && g < 0);
                            return (
                              <tr key={h} style={{ borderBottom: '1px solid rgba(0,0,0,0.04)',
                                background: hasUnder ? 'rgba(254,242,242,0.4)' : undefined }}>
                                <td style={{ fontFamily: "'JetBrains Mono',monospace",
                                  fontSize: 8, padding: '0 6px', height: RH, lineHeight: `${RH}px`,
                                  color: !anyOps ? '#d1d5db' : hasUnder ? '#b91c1c' : '#374151',
                                  fontWeight: hasUnder ? 700 : 400, whiteSpace: 'nowrap',
                                  borderRight: '1px solid #e5e7eb',
                                  background: !anyOps ? '#f9fafb' : hasUnder ? 'rgba(254,242,242,0.8)' : '#fff' }}>
                                  {label}
                                </td>
                                <td style={{ borderRight: '2px solid #e5e7eb', height: RH,
                                  background: !anyOps ? '#f9fafb' : hasUnder ? 'rgba(254,242,242,0.8)' : '#fff' }} />
                                {rowGaps.map((gap, di) => {
                                  const { bg, fg, label: lbl } = gapBg(gap);
                                  const req = hcMx ? (hcMx[h][di] ?? 0) : 0;
                                  const sch = schedMatrix[h][di] ?? 0;
                                  const nextDay = dailySummary[di+1]?.day;
                                  const wBorder = (nextDay == null || weekOf(dailySummary[di]?.day) !== weekOf(nextDay))
                                    ? '1px solid #d1d5db' : '1px solid rgba(0,0,0,0.04)';
                                  return (
                                    <td key={di}
                                      title={gap !== null ? `${label} | Req: ${req} | Sch: ${sch} | Gap: ${gap > 0 ? '+'+gap : gap}` : undefined}
                                      style={{ background: bg, width: CW, height: RH, textAlign: 'center',
                                        fontFamily: "'JetBrains Mono',monospace", fontSize: 8,
                                        fontWeight: gap !== null && gap < 0 ? 700 : 500,
                                        color: fg, borderRight: wBorder, padding: 0,
                                        cursor: gap !== null ? 'default' : undefined }}>
                                      {lbl}
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div style={{ padding: '6px 14px', fontSize: 8, color: '#9ca3af',
                      fontFamily: "'Inter',sans-serif", borderTop: '1px solid #f3f4f6' }}>
                      Nilai = Scheduled HC − Required HC per interval. Negatif = kekurangan agen (merah). Positif = kelebihan (biru). ✓ = tepat terpenuhi.
                    </div>
                  </div>
                );
              })()}

            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Result Step ───────────────────────────────────────────────
// ── Multi-month forecast helper ──────────────────────────────
// Hitung kebutuhan HC untuk satu bulan tertentu dengan volume spesifik
function calcChannelForMonth(ch, p, roster, year, month, volumeThisMonth, mode = 'erlang') {
  // Hitung avgHourly dari volume bulan ini dan hari ops aktual bulan ini.
  // Pakai calcOpsDaysInMonth — fungsi otoritatif yang sama dipakai calcChannel
  // untuk `opsDaysMonth` — agar avgHourly (dan seluruh turunannya) konsisten
  // dengan hari-ops yang dilaporkan, dan tidak diverge dari card dashboard.
  const opsDays = calcOpsDaysInMonth(year, month, p.opsHours);
  // avg daily ops hours — HARUS sama persis dengan calcChannel agar avgHourly
  // (dan seluruh turunan: Traffic A, Raw Agents, FTE/Hari, Rec HC) tidak diverge
  // antara card dashboard dan export "HC Forecast" (.xlsm)
  const opsH = p.opsHours?.mon !== undefined
    ? avgDailyOpsHours(p.opsHours)
    : p.opsHours?.pattern ? avgDailyOpsHours(p.opsHours)
    : p.opsHours?.is24h ? 24
    : p.opsHours?.start && p.opsHours?.end
      ? (+p.opsHours.end.split(':')[0] - +p.opsHours.start.split(':')[0]) : 24;
  const avgHourly = volumeThisMonth / Math.max(1, opsDays * opsH);
  // Inject override volume dan hitung channel
  const pOverride = { ...p, volume: { _avgHourlyOverride: avgHourly } };
  return calcChannel(ch, pOverride, roster, year, month, mode);
}

// ── Helpers: actual calendar day counts ──────────────────────
// Hitung hari kerja agen dalam bulan aktual berdasarkan pola kerja
// 5×2 (wpWD=5): Sen-Jum; 6×1 (wpWD=6): Sen-Sab; 7×0 (wpWD=7): semua hari
function calcAgentWorkDaysInMonth(year, month, wpWorkDays) {
  const dim = new Date(year, month, 0).getDate();
  if (wpWorkDays >= 7) return dim;
  let count = 0;
  for (let d = 1; d <= dim; d++) {
    const dow = new Date(year, month - 1, d).getDay(); // 0=Min,1=Sen,...,6=Sab
    // Hari kerja = Sen(1) sampai hari ke-wpWorkDays dalam urutan Sen-Sab
    if (dow >= 1 && dow <= wpWorkDays) count++;
  }
  return count;
}

// Hitung hari operasional center dalam bulan aktual berdasarkan ops_hours
function calcOpsDaysInMonth(year, month, opsHours) {
  const DOW_KEYS = ['sun','mon','tue','wed','thu','fri','sat'];
  const dim = new Date(year, month, 0).getDate();
  if (!opsHours || !('mon' in opsHours)) return Math.round((5/7) * dim);
  let count = 0;
  for (let d = 1; d <= dim; d++) {
    const dow = new Date(year, month - 1, d).getDay();
    if (opsHours[DOW_KEYS[dow]]?.enabled) count++;
  }
  return count;
}

// ── Multi-Month HC Forecast ───────────────────────────────────
const MONTH_SHORT = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

function MultiMonthForecast({ activeList, params, rosterCfg }) {
  const [open,    setOpen]    = useState(false);
  const [selCh,   setSelCh]   = useState(() => activeList[0]?.id ?? '');

  // Ambil channel yang punya histMonths ≥ 2
  const channelsWithHistory = activeList.filter(ch => {
    const v = params[ch.id]?.volume;
    return (v?.histMonths?.length ?? 0) >= 1 || (v?.uploadedMonths?.length ?? 0) >= 1;
  });
  if (channelsWithHistory.length === 0) return null;

  const ch = activeList.find(c => c.id === selCh) ?? channelsWithHistory[0];
  const p  = params[ch?.id ?? ''] ?? {};
  // histMonths dari input manual ATAU uploadedMonths dari CSV upload
  const rawMonths = p.volume?.histMonths?.length >= 1 ? p.volume.histMonths
                  : p.volume?.uploadedMonths?.length >= 1 ? p.volume.uploadedMonths : [];
  const histMonths = [...rawMonths].sort((a,b) => a.key.localeCompare(b.key));

  // Hitung HC per bulan
  const monthlyResults = histMonths.map(m => {
    const [yearStr, monthStr] = m.key.split('-');
    const y = +yearStr, mo = +monthStr;
    const calc = calcChannelForMonth(ch, p, rosterCfg, y, mo, m.volume);
    return { key: m.key, label: m.label ?? `${MONTH_SHORT[mo-1]} ${y}`, y, mo, volume: m.volume, calc };
  });

  const recs = monthlyResults.map(r => r.calc?.recommendedHC ?? 0).filter(v => v > 0);
  const ftes = monthlyResults.map(r => r.calc?.ftePerDay ?? 0).filter(v => v > 0);
  const minRec = recs.length ? Math.min(...recs) : 0;
  const maxRec = recs.length ? Math.max(...recs) : 0;
  const avgRec = recs.length ? +(recs.reduce((s,v)=>s+v,0)/recs.length).toFixed(1) : 0;

  function exportCSV() {
    const hdr = ['Bulan','Volume','Hari Kalender','Hari Ops','Avg/Jam','Traffic A','Raw','Incl Shrinkage','FTE/Hari','Rec HC','Hari Efektif'];
    const rows = monthlyResults.map(({label, volume, y, mo, calc:c}) => [
      label, volume,
      new Date(y,mo,0).getDate(),
      c?.opsDaysMonth ?? '—', c?.avgHourly ?? '—', c?.A ?? '—',
      c?.rawAgents ?? '—', c?.finalAgents ?? '—',
      c?.ftePerDay ?? '—', c?.recommendedHC ?? '—', c?.effectiveDays ?? '—',
    ]);
    const csv = makeCSV([hdr,...rows]);
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));
    const a   = document.createElement('a'); a.href=url;
    a.download=`HC_Forecast_${ch.label}_${new Date().toISOString().slice(0,10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{background:'#fff',border:'1px solid #e5e7eb',borderRadius:14,overflow:'hidden',marginBottom:20}}>
      {/* Toggle header */}
      <button onClick={() => setOpen(o=>!o)}
        style={{width:'100%',padding:'14px 18px',background:'#f9fafb',border:'none',borderBottom:open?'1px solid #e5e7eb':'none',display:'flex',alignItems:'center',justifyContent:'space-between',cursor:'pointer',fontFamily:"'Inter',sans-serif"}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <span style={{fontSize:18}}>📈</span>
          <div style={{textAlign:'left'}}>
            <div style={{fontFamily:"'Inter',sans-serif",fontWeight:800,fontSize:14,color:'#1a1a1a'}}>Forecast Kebutuhan HC Multi-Bulan</div>
            <div style={{fontSize:11,color:'#9ca3af',marginTop:2}}>
              Proyeksi kebutuhan HC per bulan berdasarkan forecast volume — hari kalender aktual tiap bulan
            </div>
          </div>
        </div>
        <span style={{fontSize:12,color:'#9ca3af',display:'inline-block',transform:open?'rotate(180deg)':'none',transition:'transform .2s'}}>▼</span>
      </button>

      {open && (
        <div style={{padding:'18px'}}>
          {/* Channel selector */}
          {channelsWithHistory.length > 1 && (
            <div style={{marginBottom:14}}>
              <div style={{fontSize:11,fontWeight:700,color:'#374151',marginBottom:4}}>Channel</div>
              <select value={selCh} onChange={e=>setSelCh(e.target.value)} style={{...inpStyle,width:200}}>
                {channelsWithHistory.map(c=><option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
              </select>
            </div>
          )}

          {/* Summary KPI chips */}
          <div style={{display:'flex',flexWrap:'wrap',gap:10,marginBottom:14}}>
            {[
              {label:`${histMonths.length} Bulan Data`,  val:'', color:'#374151', bg:'#f9fafb'},
              {label:'Min Rec HC',   val:minRec, color:'#15803d', bg:'#f0fdf4'},
              {label:'Max Rec HC',   val:maxRec, color:'#b91c1c', bg:'#fff5f5'},
              {label:'Avg Rec HC',   val:avgRec, color:'#D1102B', bg:'rgba(209,16,43,.05)'},
              {label:'Min FTE/Hari', val:ftes.length?Math.min(...ftes):'—', color:'#374151', bg:'#f9fafb'},
              {label:'Max FTE/Hari', val:ftes.length?Math.max(...ftes):'—', color:'#374151', bg:'#f9fafb'},
            ].map(k=>(
              <div key={k.label} style={{background:k.bg,border:`1px solid ${k.color}20`,borderRadius:10,padding:'8px 14px',textAlign:'center',minWidth:90}}>
                <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:20,fontWeight:700,color:k.color,lineHeight:1}}>{k.val || histMonths.length}</div>
                <div style={{fontSize:9,color:'#9ca3af',marginTop:3,textTransform:'uppercase',letterSpacing:.3}}>{k.label}</div>
              </div>
            ))}
            <button onClick={exportCSV} style={{marginLeft:'auto',padding:'6px 14px',background:'rgba(209,16,43,.08)',border:'1px solid rgba(209,16,43,.3)',borderRadius:8,color:'#D1102B',fontSize:11,fontWeight:700,cursor:'pointer',fontFamily:"'Inter',sans-serif",alignSelf:'center'}}>↓ Export CSV</button>
          </div>

          {/* Trend bar chart (visual) */}
          {monthlyResults.length > 1 && (() => {
            const maxHC = Math.max(...monthlyResults.map(r => r.calc?.recommendedHC ?? 0), 1);
            return (
              <div style={{marginBottom:16,padding:'12px 14px',background:'#f9fafb',borderRadius:10,border:'1px solid #e5e7eb'}}>
                <div style={{fontSize:10,fontWeight:700,color:'#9ca3af',textTransform:'uppercase',letterSpacing:.5,marginBottom:8}}>Trend Rec HC per Bulan</div>
                <div style={{display:'flex',alignItems:'flex-end',gap:4,height:60}}>
                  {monthlyResults.map(r => {
                    const hc = r.calc?.recommendedHC ?? 0;
                    const pct = hc/maxHC*100;
                    return (
                      <div key={r.key} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:2}} title={`${r.label}: HC=${hc}`}>
                        <div style={{fontSize:8,fontFamily:"'JetBrains Mono',monospace",color:'#D1102B',fontWeight:700}}>{hc}</div>
                        <div style={{width:'100%',height:`${pct}%`,minHeight:4,background:'rgba(209,16,43,.7)',borderRadius:'3px 3px 0 0',transition:'height .3s'}}/>
                        <div style={{fontSize:7,color:'#9ca3af',textAlign:'center',whiteSpace:'nowrap',overflow:'hidden',maxWidth:'100%'}}>{MONTH_SHORT[r.mo-1]}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Detail table */}
          <div style={{overflowX:'auto',border:'1px solid #e5e7eb',borderRadius:10}}>
            <table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}>
              <thead>
                <tr style={{background:'#f9fafb',borderBottom:'2px solid #e5e7eb'}}>
                  {['Bulan','Hari Kal.','Hari Ops','Volume','Avg/Jam','Traffic A','Raw','Incl Shrink','FTE/Hari','Hari Efektif','Rec HC'].map((h,i) => (
                    <th key={h} style={{padding:'9px 10px',textAlign:i===0?'left':'right',fontFamily:"Manrope,sans-serif",fontSize:10,fontWeight:700,color:'#9ca3af',borderBottom:'2px solid #e5e7eb',whiteSpace:'nowrap'}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {monthlyResults.map(({key, label, y, mo, volume, calc: c}, i) => {
                  const dim  = new Date(y, mo, 0).getDate();
                  const isMax = c?.recommendedHC === maxRec;
                  const isMin = c?.recommendedHC === minRec && minRec !== maxRec;
                  return (
                    <tr key={key} style={{borderBottom:'1px solid #f3f4f6',background:isMax?'#fff5f5':isMin?'#f0fdf4':i%2===0?'#fff':'#fafafa'}}>
                      <td style={{padding:'8px 10px',fontWeight:700,color:'#374151'}}>{label}</td>
                      <td style={{padding:'8px 10px',textAlign:'right',color:'#6b7280'}}>{dim}</td>
                      <td style={{padding:'8px 10px',textAlign:'right',color:'#6b7280'}}>{c?.opsDaysMonth ?? '—'}</td>
                      <td style={{padding:'8px 10px',textAlign:'right',fontFamily:"'JetBrains Mono',monospace",color:ch.color,fontWeight:700}}>{volume.toLocaleString('id-ID')}</td>
                      <td style={{padding:'8px 10px',textAlign:'right',fontFamily:"'JetBrains Mono',monospace",color:'#6b7280'}}>{c?.avgHourly?.toFixed(1) ?? '—'}</td>
                      <td style={{padding:'8px 10px',textAlign:'right',fontFamily:"'JetBrains Mono',monospace",color:'#374151'}}>{c?.A ?? '—'}</td>
                      <td style={{padding:'8px 10px',textAlign:'right',fontFamily:"'JetBrains Mono',monospace",color:'#374151'}}>{c?.rawAgents ?? '—'}</td>
                      <td style={{padding:'8px 10px',textAlign:'right',fontFamily:"'JetBrains Mono',monospace",fontWeight:700,color:ch.color}}>{c?.finalAgents ?? '—'}</td>
                      <td style={{padding:'8px 10px',textAlign:'right',fontFamily:"'JetBrains Mono',monospace",color:'#7c3aed'}}>{c?.ftePerDay ?? '—'}</td>
                      <td style={{padding:'8px 10px',textAlign:'right',fontFamily:"'JetBrains Mono',monospace",color:'#15803d'}}>{c?.effectiveDays ?? '—'}</td>
                      <td style={{padding:'8px 10px',textAlign:'right',fontFamily:"'JetBrains Mono',monospace",fontWeight:900,fontSize:14,color:isMax?'#b91c1c':isMin?'#15803d':'#D1102B'}}>{c?.recommendedHC ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{background:'#f9fafb',borderTop:'2px solid #e5e7eb'}}>
                  <td style={{padding:'8px 10px',fontWeight:700,fontSize:11,color:'#374151'}}>Min / Avg / Max</td>
                  <td colSpan={9}/>
                  <td style={{padding:'8px 10px',textAlign:'right',fontFamily:"'JetBrains Mono',monospace",fontWeight:700,color:'#D1102B'}}>
                    {minRec} / {avgRec} / {maxRec}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Helper: deteksi bulan/tahun perencanaan dari data volume ──
// Digunakan di RingkasanSidebar (Step 1) dan ResultStep (Step 2)
// agar kalkulasi menggunakan bulan data, bukan bulan sekarang.
function getPlanningMonthYear(p) {
  const vol = p?.volume;
  if (!vol) return null;

  // PENTING: gunakan length check, BUKAN ?? operator
  // Karena [] (empty array) bukan null/undefined — ?? tidak akan fallback ke nilai berikutnya
  // Priority: uploadedMonths (dari CSV) > histMonths (manual) > parseRows (tanggal pertama)
  const uploadedM = vol.uploadedMonths?.length > 0 ? vol.uploadedMonths : null;
  const histM     = vol.histMonths?.length > 0     ? vol.histMonths     : null;
  const monthArr  = uploadedM ?? histM ?? [];

  if (monthArr.length > 0) {
    const latest = monthArr.slice().sort((a, b) => (b.key ?? '').localeCompare(a.key ?? ''))[0];
    if (latest?.key) return { month: +latest.key.split('-')[1], year: +latest.key.split('-')[0] };
  }

  // Fallback: ambil tanggal pertama dari parseRows (CSV interval)
  if (vol.parseRows?.length > 0) {
    for (const r of vol.parseRows) {
      const raw = r.datetime;
      let dt = null;
      try {
        let ts = NaN;
        if (raw == null)                             ts = NaN;
        else if (typeof raw === 'number')            ts = raw;
        else if (typeof raw === 'string')            ts = Date.parse(raw);
        else if (typeof raw?.getTime === 'function') ts = raw.getTime();
        else if (typeof raw?.valueOf === 'function') ts = +raw.valueOf();
        else                                         ts = Date.parse(String(raw));
        if (!isNaN(ts)) dt = new Date(ts);
      } catch { dt = null; }
      if (dt) return { month: dt.getMonth() + 1, year: dt.getFullYear() };
    }
  }
  return null;
}

// ── Compact number input — stepper layout [−][value][+] ──────────────────
// Tombol − dan + selalu tampil (tidak hide saat blur) → tidak ada race condition
function CompactNumInput({ value, min, max, step, unit, disabled, onChange }) {
  const [local, setLocal] = React.useState(value != null ? String(value) : '');
  const inputRef = React.useRef(null);

  // Sync dari parent hanya saat field tidak sedang difocus
  React.useEffect(() => {
    if (document.activeElement === inputRef.current) return;
    const next = value != null ? String(value) : '';
    if (Math.abs((parseFloat(next) || 0) - (parseFloat(local) || 0)) > 0.001) {
      setLocal(next);
    }
  }, [value]);

  const stepVal = step ?? 1;
  const minVal  = min  ?? 0;
  const maxVal  = max  ?? 99999;

  const applyDelta = (delta) => {
    const cur  = parseFloat(local);
    const base = !isNaN(cur) ? cur : (value ?? 0);
    const next = Math.max(minVal, Math.min(maxVal, +(base + delta).toFixed(10)));
    const disp = Number.isInteger(next) ? String(next) : String(parseFloat(next.toFixed(4)));
    setLocal(disp);
    if (onChange) onChange(next);
  };

  const baseBtn = {
    width: 22, height: 28, border: '1.5px solid #E4E7EC',
    background: disabled ? '#F8FAFC' : '#F1F5F9',
    color: disabled ? '#CBD5E1' : '#475569',
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontSize: 13, fontWeight: 900, lineHeight: 1,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    flexShrink: 0, userSelect: 'none', transition: 'background .1s, color .1s',
  };

  const hoverIn  = e => { if (!disabled) Object.assign(e.currentTarget.style, { background: '#D1102B', color: '#fff', borderColor: '#D1102B' }); };
  const hoverOut = e => { Object.assign(e.currentTarget.style, { background: disabled ? '#F8FAFC' : '#F1F5F9', color: disabled ? '#CBD5E1' : '#475569', borderColor: '#E4E7EC' }); };

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 0 }}>
      {/* − */}
      <button tabIndex={-1} disabled={disabled}
        onMouseDown={e => { e.preventDefault(); applyDelta(-stepVal); }}
        onMouseEnter={hoverIn} onMouseLeave={hoverOut}
        style={{ ...baseBtn, borderRadius: '6px 0 0 6px', borderRight: 'none' }}>−</button>

      {/* Input */}
      <input
        ref={inputRef}
        type="text" inputMode="decimal"
        value={local} disabled={disabled}
        onChange={e => {
          const raw = e.target.value.replace(',', '.');
          setLocal(raw);
          const v = parseFloat(raw);
          if (onChange && !isNaN(v)) onChange(v);
        }}
        onFocus={e => {
          e.target.style.borderColor = '#D1102B';
          e.target.style.boxShadow   = '0 0 0 2px rgba(209,16,43,0.12)';
          e.target.style.zIndex      = '1';
          setTimeout(() => e.target.select(), 0);
        }}
        onBlur={e => {
          e.target.style.borderColor = '#E4E7EC';
          e.target.style.boxShadow   = 'none';
          e.target.style.zIndex      = '0';
          const v = parseFloat(local);
          if (!isNaN(v)) {
            const c = Math.max(minVal, Math.min(maxVal, v));
            const d = Number.isInteger(c) ? String(c) : String(parseFloat(c.toFixed(4)));
            setLocal(d);
            if (onChange) onChange(c);
          } else {
            setLocal(value != null ? String(value) : '0');
          }
        }}
        onKeyDown={e => {
          if (e.key === 'ArrowUp')   { e.preventDefault(); applyDelta(+stepVal); }
          if (e.key === 'ArrowDown') { e.preventDefault(); applyDelta(-stepVal); }
        }}
        style={{
          width: 42, height: 28, padding: '0 4px',
          border: '1.5px solid #E4E7EC',
          borderLeft: 'none', borderRight: 'none',
          background: disabled ? '#F8FAFC' : '#fff',
          fontFamily: "'JetBrains Mono',monospace", fontSize: 11, fontWeight: 700,
          color: disabled ? '#CBD5E1' : '#0f172a',
          outline: 'none', textAlign: 'center',
          position: 'relative', zIndex: 0,
          cursor: disabled ? 'not-allowed' : 'text',
          transition: 'border-color .15s, box-shadow .15s',
        }}
      />

      {/* + */}
      <button tabIndex={-1} disabled={disabled}
        onMouseDown={e => { e.preventDefault(); applyDelta(+stepVal); }}
        onMouseEnter={hoverIn} onMouseLeave={hoverOut}
        style={{ ...baseBtn, borderRadius: '0 6px 6px 0', borderLeft: 'none' }}>+</button>

      {unit && <span style={{ fontSize: 10, color: '#94A3B8', fontFamily: "'Inter',sans-serif", marginLeft: 4, flexShrink: 0 }}>{unit}</span>}
    </div>
  );
}

// ── Compact Params Table — PPH Style ─────────────────────────
// Menampilkan semua channel sebagai baris, KPI params sebagai kolom
function CompactParamsTable({ channels, activeMap, params, onToggle, onSetField, onOpenVolume, calcMode }) {
  const [expandedRows, setExpandedRows] = React.useState(new Set());
  const [editCell, setEditCell] = React.useState(null); // {chId, field}

  const toggleExpand = (id) => {
    const n = new Set(expandedRows);
    n.has(id) ? n.delete(id) : n.add(id);
    setExpandedRows(n);
  };

  const p = (chId) => params[chId] ?? {};
  const g = (chId, field) => params[chId]?.[field];
  const s = (chId, field, val) => onSetField(chId, field, val);
  const isActive = (id) => !!activeMap[id];

  // Format helpers
  const fmtOps = (chId) => {
    const oh = p(chId).opsHours;
    if (!oh) return '—';
    const all7 = DAYS_CFG.every(d => oh[d.id]?.enabled);
    const is24 = DAYS_CFG.every(d => oh[d.id]?.is24h || !oh[d.id]?.enabled);
    if (all7 && is24) return '24/7';
    const actv = DAYS_CFG.filter(d => oh[d.id]?.enabled);
    const h = opsHoursPerDay(oh).toFixed(0);
    return `${h}j/${actv.length}d`;
  };
  const fmtWp = (chId) => {
    const wp = p(chId).workPattern;
    return wp?.type ?? wp?.label ?? '5×2';
  };
  const fmtVol = (chId) => {
    const v = g(chId, 'volume');
    if (!v) return null;
    if (v.summary) return v.summary.split(' ')[0]; // first word/number
    if (v.manualVal) return (+v.manualVal).toLocaleString('id-ID');
    return '—';
  };

  const TH = ({ children, w, center }) => (
    <th style={{ padding: '8px 10px', fontFamily: "'Inter',sans-serif", fontSize: 9,
      fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em',
      textAlign: center ? 'center' : 'left', borderBottom: '2px solid #E4E7EC',
      borderRight: '1px solid #F1F5F9', background: '#F8FAFC',
      whiteSpace: 'nowrap', minWidth: w ?? 'auto' }}>
      {children}
    </th>
  );

  const TD = ({ children, center, muted, highlight, w }) => (
    <td style={{ padding: '8px 10px', borderBottom: '1px solid #F1F5F9',
      borderRight: '1px solid #F1F5F9', textAlign: center ? 'center' : 'left',
      color: muted ? '#CBD5E1' : '#0f172a', background: highlight ? '#FFF1F2' : 'transparent',
      minWidth: w ?? 'auto', verticalAlign: 'middle' }}>
      {children}
    </td>
  );

  // NumInput sudah dipindah ke luar sebagai CompactNumInput — jangan definisi ulang di sini

  return (
    <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #E4E7EC',
      boxShadow: '0 1px 4px rgba(15,23,42,0.05)', overflow: 'hidden' }}>
      {/* Table header */}
      <div style={{ padding: '10px 16px', background: '#F8FAFC', borderBottom: '2px solid #E4E7EC',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 800, color: '#374151' }}>
          KPI Parameter — Semua Channel
        </div>
        <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, color: '#94A3B8', fontWeight: 500 }}>
          {channels.filter(c => isActive(c.id)).length} channel aktif · Klik baris untuk parameter lanjutan
        </div>
      </div>

      {/* Scrollable table */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 900 }}>
          <thead>
            <tr>
              <TH w={140}>Channel</TH>
              <TH w={80} center>Ops Hours</TH>
              <TH w={70} center>Work Pat.</TH>
              <TH w={80} center>AHT</TH>
              <TH w={65} center>Conc.</TH>
              <TH w={75} center>Shrinkage</TH>
              <TH w={90} center>Occupancy</TH>
              <TH w={90} center>SLA / FRT</TH>
              <TH w={110}>Volume</TH>
              <TH w={60} center>Advanced</TH>
            </tr>
          </thead>
          <tbody>
            {channels.map(ch => {
              const actv = isActive(ch.id);
              const cp   = p(ch.id);
              const isExp = expandedRows.has(ch.id);
              const isRT  = ch.type === 'realtime';
              const isAS  = ch.type === 'async';
              const sla   = cp.sla ?? { pct: 80, value: isAS ? 24 : 20, unit: isAS ? 'jam (TAT)' : 'detik' };
              const aht   = cp.aht ?? { value: 5, unit: 'menit' };
              const occ   = cp.occupancy ?? { min: 75, max: 85 };
              const volSummary = fmtVol(ch.id);

              return (
                <React.Fragment key={ch.id}>
                  {/* Main parameter row */}
                  <tr style={{ opacity: actv ? 1 : 0.45, cursor: 'default',
                    background: isExp ? '#FFF8F8' : 'transparent',
                    transition: 'background .15s' }}>

                    {/* Channel toggle + name */}
                    <td style={{ padding: '10px 12px', borderBottom: '1px solid #F1F5F9',
                      borderRight: '1px solid #F1F5F9' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button onClick={() => onToggle(ch.id)}
                          style={{ width: 28, height: 16, borderRadius: 99, border: 'none', cursor: 'pointer',
                            background: actv ? ch.color : '#E4E7EC', transition: 'background .2s',
                            position: 'relative', flexShrink: 0 }}>
                          <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#fff',
                            position: 'absolute', top: 2, transition: 'left .2s',
                            left: actv ? 14 : 2, boxShadow: '0 1px 3px rgba(0,0,0,0.15)' }} />
                        </button>
                        <div style={{ width: 28, height: 28, borderRadius: 7,
                          background: actv ? `${ch.color}15` : '#F1F5F9',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <ch.Icon color={actv ? ch.color : '#CBD5E1'} size={14} />
                        </div>
                        <div>
                          <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 12, fontWeight: 700,
                            color: actv ? '#0f172a' : '#CBD5E1', lineHeight: 1.2 }}>{ch.label}</div>
                          <div style={{ fontSize: 9, color: actv ? TYPE_COLOR[ch.type] : '#E4E7EC',
                            fontFamily: "'Inter',sans-serif", fontWeight: 600 }}>
                            {TYPE_LABEL[ch.type]}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Ops Hours */}
                    <TD center muted={!actv}>
                      {actv ? (
                        <button onClick={() => toggleExpand(ch.id)}
                          style={{ padding: '4px 8px', borderRadius: 6, border: `1.5px solid ${ch.color}30`,
                            background: `${ch.color}08`, color: ch.color,
                            fontFamily: "'JetBrains Mono',monospace", fontSize: 10, fontWeight: 700,
                            cursor: 'pointer', whiteSpace: 'nowrap' }}>
                          {fmtOps(ch.id)}
                        </button>
                      ) : '—'}
                    </TD>

                    {/* Work Pattern */}
                    <TD center muted={!actv}>
                      {actv ? (
                        <select value={cp.workPattern?.type ?? '5x2'}
                          onChange={e => s(ch.id, 'workPattern', { ...(cp.workPattern ?? {}), type: e.target.value })}
                          style={{ padding: '4px 6px', borderRadius: 6, border: '1.5px solid #E4E7EC',
                            fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 700,
                            color: '#374151', background: '#fff', cursor: 'pointer', outline: 'none' }}>
                          {Object.keys(WORK_PATTERNS).map(k => (
                            <option key={k} value={k}>{WORK_PATTERNS[k].label}</option>
                          ))}
                        </select>
                      ) : '—'}
                    </TD>

                    {/* AHT — number input + unit toggle (menit ↔ detik) */}
                    <TD center muted={!actv}>
                      {actv ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                          <CompactNumInput
                            value={aht.value}
                            min={aht.unit === 'menit' ? 0.1 : 1}
                            step={aht.unit === 'menit' ? 0.5 : 5}
                            onChange={v => s(ch.id, 'aht', { ...aht, value: v })} />
                          {/* Unit toggle: menit ↔ detik */}
                          <button
                            title={`Ganti ke ${aht.unit === 'menit' ? 'detik' : 'menit'}`}
                            onClick={() => {
                              // Konversi nilai saat ganti unit
                              const newUnit  = aht.unit === 'menit' ? 'detik' : 'menit';
                              const newValue = aht.unit === 'menit'
                                ? Math.round(aht.value * 60)      // menit → detik
                                : +((aht.value / 60).toFixed(1)); // detik → menit
                              s(ch.id, 'aht', { value: newValue, unit: newUnit });
                            }}
                            style={{ padding: '3px 6px', borderRadius: 5, cursor: 'pointer',
                              border: '1.5px solid #E4E7EC', background: '#F8FAFC',
                              fontFamily: "'Inter',sans-serif", fontSize: 9, fontWeight: 700,
                              color: aht.unit === 'menit' ? '#7c3aed' : '#0891b2',
                              whiteSpace: 'nowrap', transition: 'all .15s',
                              minWidth: 28, textAlign: 'center' }}>
                            {aht.unit === 'menit' ? 'm' : 's'}
                          </button>
                        </div>
                      ) : '—'}
                    </TD>

                    {/* Concurrent */}
                    <TD center muted={!actv || isRT}>
                      {actv && !isRT ? (
                        <CompactNumInput
                          value={cp.concurrent ?? (isAS ? 5 : 3)} min={1} step={1} unit="×"
                          onChange={v => s(ch.id, 'concurrent', Math.max(1, Math.round(v)))} />
                      ) : <span style={{ color: '#CBD5E1', fontSize: 10 }}>—</span>}
                    </TD>

                    {/* Shrinkage */}
                    <TD center muted={!actv}>
                      {actv ? (
                        <CompactNumInput
                          value={cp.shrinkage ?? 25} min={0} max={60} step={1} unit="%"
                          onChange={v => s(ch.id, 'shrinkage', Math.min(60, Math.max(0, v)))} />
                      ) : '—'}
                    </TD>

                    {/* Occupancy — single value (max target) */}
                    <TD center muted={!actv}>
                      {actv ? (
                        <CompactNumInput
                          value={typeof occ === 'object' ? occ.max : (occ ?? 85)}
                          min={50} max={99} step={1} unit="%"
                          onChange={v => {
                            const clamped = Math.min(99, Math.max(50, v));
                            // Simpan sebagai object untuk kompatibilitas dengan kalkulasi lama
                            s(ch.id, 'occupancy', { min: Math.max(50, clamped - 10), max: clamped });
                          }} />
                      ) : '—'}
                    </TD>

                    {/* SLA / FRT */}
                    {/* SLA / FRT — %pct / value unit */}
                    <TD center muted={!actv}>
                      {actv ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <CompactNumInput
                            value={sla.pct} min={0} max={100} step={1}
                            onChange={v => s(ch.id, 'sla', { ...sla, pct: Math.min(100, Math.max(0, v)) })} />
                          <span style={{ fontSize: 9, color: '#CBD5E1', flexShrink: 0 }}>%/</span>
                          <CompactNumInput
                            value={sla.value} min={0} step={1}
                            onChange={v => s(ch.id, 'sla', { ...sla, value: Math.max(0, v) })} />
                          <span style={{ fontSize: 8, color: '#94A3B8', flexShrink: 0,
                            maxWidth: 26, lineHeight: 1.2, textAlign: 'center' }}>
                            {(sla.unit ?? 'detik').replace('detik','s').replace('menit','m').replace('jam','h').replace(' (TAT)','').replace(' (FRT)','').replace('(','').replace(')','').trim()}
                          </span>
                        </div>
                      ) : '—'}
                    </TD>

                    {/* Volume */}
                    <td style={{ padding: '8px 10px', borderBottom: '1px solid #F1F5F9', borderRight: '1px solid #F1F5F9' }}>
                      {actv ? (
                        <button onClick={() => onOpenVolume(ch.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: 6,
                            padding: '5px 8px', borderRadius: 7,
                            border: `1.5px dashed ${volSummary ? ch.color + '50' : '#E4E7EC'}`,
                            background: volSummary ? `${ch.color}06` : '#fafafa',
                            cursor: 'pointer', fontFamily: "'Inter',sans-serif",
                            fontSize: 10, color: volSummary ? ch.color : '#94A3B8',
                            fontWeight: volSummary ? 700 : 400, whiteSpace: 'nowrap',
                            maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {volSummary ? (
                            <>📊 <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{volSummary}</span></>
                          ) : (
                            <><span>+</span> Set Volume</>
                          )}
                        </button>
                      ) : '—'}
                    </td>

                    {/* Advanced expand */}
                    <td style={{ padding: '8px 10px', borderBottom: '1px solid #F1F5F9', textAlign: 'center' }}>
                      {actv ? (
                        <button onClick={() => toggleExpand(ch.id)}
                          title="Distribution & Campaign settings"
                          style={{ width: 26, height: 26, borderRadius: 7,
                            border: `1.5px solid ${isExp ? ch.color : '#E4E7EC'}`,
                            background: isExp ? `${ch.color}10` : '#fff',
                            color: isExp ? ch.color : '#94A3B8', cursor: 'pointer',
                            fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center',
                            transition: 'all .15s' }}>
                          {isExp ? '▲' : '▼'}
                        </button>
                      ) : null}
                    </td>
                  </tr>

                  {/* Expanded advanced row */}
                  {isExp && actv && (
                    <tr>
                      <td colSpan={10} style={{ padding: '0', background: '#FFF8F8',
                        borderBottom: `2px solid ${ch.color}30` }}>
                        <div style={{ padding: '16px 20px', display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 16 }}>
                          {/* Ops Hours detail */}
                          <div>
                            <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 800,
                              color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                              1 · Operational Hours
                            </div>
                            <StructuredCell
                              row={PARAM_ROWS.find(r => r.id === 'opsHours')}
                              channel={ch}
                              value={g(ch.id, 'opsHours')}
                              onChange={val => s(ch.id, 'opsHours', val)}
                              onOpenVolume={() => {}}
                              onChangeField={(f, v) => s(ch.id, f, v)}
                              allParams={params[ch.id]}
                            />
                          </div>
                          {/* Distribution Traffic */}
                          {!hasIntervalUpload(params[ch.id]?.volume) && (
                            <div>
                              <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 800,
                                color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                Distribusi Traffic Harian
                              </div>
                              <StructuredCell
                                row={PARAM_ROWS.find(r => r.id === 'distribution')}
                                channel={ch}
                                value={g(ch.id, 'distribution')}
                                onChange={val => s(ch.id, 'distribution', val)}
                                onOpenVolume={() => {}}
                                onChangeField={(f, v) => s(ch.id, f, v)}
                                allParams={params[ch.id]}
                              />
                            </div>
                          )}
                          {/* Campaign Tanggal Kembar */}
                          {!hasIntervalUpload(params[ch.id]?.volume) && (
                            <div>
                              <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 800,
                                color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                Campaign Tanggal Kembar
                              </div>
                              <StructuredCell
                                row={PARAM_ROWS.find(r => r.id === 'tglKembar')}
                                channel={ch}
                                value={g(ch.id, 'tglKembar')}
                                onChange={val => s(ch.id, 'tglKembar', val)}
                                onOpenVolume={() => {}}
                                onChangeField={(f, v) => s(ch.id, f, v)}
                                allParams={params[ch.id]}
                              />
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer: legend */}
      <div style={{ padding: '8px 16px', background: '#F8FAFC', borderTop: '1px solid #E4E7EC',
        display: 'flex', gap: 16, flexWrap: 'wrap', fontFamily: "'Inter',sans-serif",
        fontSize: 9, color: '#94A3B8' }}>
        <span>▼ = buka setting Distribusi Traffic & Tanggal Kembar</span>
        <span>Ops Hours = jam/hari operasional</span>
        <span>Conc. = interaksi simultan per agen (khusus Chat/WA/Email)</span>
      </div>
    </div>
  );
}

// ── Volume Distribution Preview ───────────────────────────────
const MONTH_LBL_ID = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const DOW_LBL_ID   = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];

// ── Build heatmap matrix dari CSV parseRows ───────────────────
function buildCsvMatrix(parseRows, intervalMin, targetMonth, targetYear) {
  if (!parseRows?.length) return null;
  const ivMin  = intervalMin || 60;
  const slots  = Math.round((24 * 60) / ivMin);

  // Kumpulkan semua tanggal unik (filter ke targetMonth jika ada)
  const dateMap = {};
  for (const { datetime: rawDt, volume } of parseRows) {
    // Selalu buat fresh Date dari timestamp
    let dt = null;
    try {
      let ts = NaN;
      if (rawDt == null)                               ts = NaN;
      else if (typeof rawDt === 'number')              ts = rawDt;
      else if (typeof rawDt === 'string')              ts = Date.parse(rawDt);
      else if (typeof rawDt?.getTime === 'function')   ts = rawDt.getTime();
      else if (typeof rawDt?.valueOf === 'function')   ts = +rawDt.valueOf();
      else                                             ts = Date.parse(String(rawDt));
      if (!isNaN(ts)) dt = new Date(ts);
    } catch { dt = null; }
    if (!dt) continue;
    if (targetMonth && targetYear) {
      if (dt.getFullYear() !== targetYear || dt.getMonth() + 1 !== targetMonth) continue;
    }
    const ds  = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
    const min = dt.getHours() * 60 + dt.getMinutes();
    const iv  = Math.floor(min / ivMin);
    if (!dateMap[ds]) dateMap[ds] = {};
    dateMap[ds][iv] = (dateMap[ds][iv] ?? 0) + volume;
  }

  const sortedDates = Object.keys(dateMap).sort();
  if (!sortedDates.length) return null;

  // matrix[slotIdx][dateIdx] = volume
  const matrix = Array.from({ length: slots }, (_, iv) =>
    sortedDates.map(ds => dateMap[ds]?.[iv] ?? 0)
  );

  // Interval labels
  const intervalLabels = Array.from({ length: slots }, (_, i) => {
    const sm = i * ivMin;
    const em = sm + ivMin;
    const fmt = (m) => {
      const n = m >= 1440 ? m - 1440 : m;
      return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
    };
    return `${fmt(sm)}–${fmt(em)}`;
  });

  const maxVal = Math.max(...matrix.flat(), 1);

  return { sortedDates, matrix, intervalLabels, slots, maxVal, ivMin };
}

// ── Backlog Carry-over Simulation ────────────────────────────────────────
// Untuk channel async/semi (Email, WhatsApp, Livechat, Social Media): "line"
// menangkap volume 24 jam non-stop, sementara agent hanya bertugas pada jam
// shift tertentu (mis. 08:00–17:00). Volume yang masuk di luar jam shift
// terakumulasi sebagai backlog dan harus dituntaskan saat shift dibuka,
// dengan batas waktu = TAT (SLA threshold). Berbeda dari Erlang C yang
// menghitung tiap interval secara independen (snapshot), model ini bersifat
// stateful — backlog jam ini menjadi beban tambahan jam berikutnya:
//
//   Backlog(h) = max(0, Backlog(h-1) + Arrivals(h) − Capacity(h))
//   Capacity(h) = Agents(h) × (3600 / AHT_eff) × occupancy_target
//
// Antrian disimulasikan FIFO (item tertua diselesaikan lebih dulu) sehingga
// usia item backlog tertua ("oldest age") bisa dibandingkan terhadap TAT.
function simulateBacklogCarryover({ arrivals24, agentsByHour24, AHT_eff_sec, occupancy, startHour = 0, cycles = 2 }) {
  const capPerAgent = (3600 / Math.max(1, AHT_eff_sec)) * occupancy;
  let queue = []; // FIFO: { vol, age } — age dalam jam sejak item masuk antrian
  let lastCycle = null;

  for (let cyc = 0; cyc < cycles; cyc++) {
    const backlogEnd     = new Array(24).fill(0);
    const oldestAge      = new Array(24).fill(0);
    const capacityByHour = new Array(24).fill(0);
    const handledByHour  = new Array(24).fill(0); // volume FIFO yg benar2 diproses jam ini (carry-over + arrival baru, dibatasi kapasitas)

    for (let i = 0; i < 24; i++) {
      const h = (startHour + i) % 24;
      queue.forEach(item => { item.age += 1; });
      if (arrivals24[h] > 0) queue.push({ vol: arrivals24[h], age: 0 });

      const agents   = agentsByHour24[h] ?? 0;
      const capacity = agents * capPerAgent;
      capacityByHour[h] = capacity;

      let remaining = capacity;
      while (remaining > 1e-9 && queue.length > 0) {
        const head = queue[0];
        if (head.vol <= remaining) { remaining -= head.vol; queue.shift(); }
        else { head.vol -= remaining; remaining = 0; }
      }
      handledByHour[h] = capacity - remaining;
      backlogEnd[h] = queue.reduce((s, q) => s + q.vol, 0);
      oldestAge[h]  = queue.length > 0 ? queue[0].age : 0;
    }
    lastCycle = { backlogEnd, oldestAge, capacityByHour, handledByHour };
  }

  const { backlogEnd, oldestAge, capacityByHour, handledByHour } = lastCycle;
  return {
    backlogEnd, oldestAge, capacityByHour, handledByHour,
    maxBacklog: Math.max(...backlogEnd),
    maxAge: Math.max(...oldestAge),
    totalCapacity: capacityByHour.reduce((s, v) => s + v, 0),
    totalHandled: handledByHour.reduce((s, v) => s + v, 0),
  };
}

// Evaluasi kecukupan staffing terhadap dua constraint:
//   1) Throughput  : Σ Capacity(jam kerja) ≥ Σ Arrivals(24 jam)
//   2) Aging / TAT : usia item backlog tertua ≤ TAT
// Jika TAT terlampaui, staffing pada jam-jam pembuka shift dinaikkan dengan
// "loading factor" (mis. 1.25×, 1.5× ... agent normal) secara bertahap untuk
// menuntaskan backlog overnight, lalu disimulasikan ulang sampai memenuhi
// batas TAT atau mencapai batas iterasi.
function evalBacklogCarryover({ arrivals24, baselineAgents24, AHT_eff_sec, occupancy, tatHours, opsStartH, openingWindow = 2, maxLoadingFactor = 3 }) {
  const totalArrivals = arrivals24.reduce((s, v) => s + v, 0);
  let loadingFactor = 1;
  let agentsByHour24 = baselineAgents24;
  let sim = simulateBacklogCarryover({ arrivals24, agentsByHour24, AHT_eff_sec, occupancy, startHour: opsStartH });

  while (sim.maxAge > tatHours && loadingFactor < maxLoadingFactor) {
    loadingFactor = +(loadingFactor + 0.25).toFixed(2);
    agentsByHour24 = baselineAgents24.map((a, h) => {
      const rel = (h - opsStartH + 24) % 24;
      return (rel < openingWindow && a > 0) ? Math.ceil(a * loadingFactor) : a;
    });
    sim = simulateBacklogCarryover({ arrivals24, agentsByHour24, AHT_eff_sec, occupancy, startHour: opsStartH });
  }

  return {
    ...sim,
    arrivals24, agentsByHour24, baselineAgents24, totalArrivals,
    throughputOk: sim.totalCapacity >= totalArrivals,
    tatOk: sim.maxAge <= tatHours,
    loadingFactor: +loadingFactor.toFixed(2),
    openingWindow, tatHours, opsStartH,
  };
}

// Replikasi getShrinkPctForHour (lihat calcIntervalHCMatrix) untuk dipakai di
// luar matrix calc — mis. saat menyusun export .xlsm agar formula Excel
// merefleksikan sebaran shrinkage per-jam yang sama dengan dashboard.
function buildShrinkPctByHourArray(p, c) {
  const dist           = p?.distribution ?? {};
  const shrink         = +(p?.shrinkage ?? 25);
  const shrinkBreakCfg = dist?.shrinkBreak;
  const opsHForShrink  = Math.max(1, c?.opsH ?? 14);
  const getShrinkPctForHour = (hour) => {
    if (!shrinkBreakCfg?.active) return shrink;
    const [bsH, bsM] = String(shrinkBreakCfg.start ?? '12:00').split(':').map(Number);
    const [beH, beM] = String(shrinkBreakCfg.end   ?? '13:00').split(':').map(Number);
    const breakStartH = (bsH || 0) + (bsM || 0) / 60;
    const breakEndH   = (beH || 0) + (beM || 0) / 60;
    const T = opsHForShrink;
    const B = Math.max(0.01, Math.min(T, breakEndH - breakStartH));
    const CAP = 40;
    const inWindow = hour >= breakStartH && hour < breakEndH;
    const idealConcentrated = shrink * T / B;
    if (idealConcentrated <= CAP) return inWindow ? idealConcentrated : 0;
    const residualHours = Math.max(0.01, T - B);
    const residualPct   = (shrink * T - CAP * B) / residualHours;
    return inWindow ? CAP : residualPct;
  };
  return {
    active: !!shrinkBreakCfg?.active,
    byHour: Array.from({ length: 24 }, (_, h) => getShrinkPctForHour(h)),
  };
}

// ── HC Requirement per Interval Matrix ───────────────────────────────────
// Hitung kebutuhan agent per interval per hari menggunakan distribusi volume.
// Ini menghasilkan HC heatmap yang lebih akurat:
//   Monthly Volume → Weekly Distribution → Hourly Distribution
//                 → Erlang C / Workload per interval → HC per interval
//                 → Σ per hari → FTE/Hari → Monthly HC
function calcIntervalHCMatrix({ ch, p, c, calcMode, targetMonth, targetYear, fteUtilPct }) {
  if (!c || c.avgHourly == null) return null;

  const vol_early  = p?.volume;
  const dist       = p?.distribution ?? {};
  const ivMin      = vol_early?.intervalMin ?? 60;

  // ── Deteksi sumber data ────────────────────────────────────────
  // CSV path: parseRows ada → normalisasi dan build matrix aktual
  const normDtLocal = (v) => {
    if (v == null) return null;
    try {
      if (typeof v === 'number')             return new Date(v);
      if (typeof v?.getTime === 'function')  return new Date(v.getTime());
      if (typeof v === 'string')             { const d = new Date(v); if (!isNaN(d.getTime())) return d; }
      const s = String(v); const d2 = new Date(s.replace(' ','T')); if (!isNaN(d2.getTime())) return d2;
    } catch { /* ignore */ }
    return null;
  };
  const csvRows = vol_early?.parseRows?.length > 0
    ? vol_early.parseRows.reduce((acc, r) => {
        const dt = normDtLocal(r.datetime);
        if (dt) acc.push({ datetime: dt, volume: +(r.volume ?? 0) });
        return acc;
      }, [])
    : [];
  const csvMatrix = csvRows.length > 0
    ? (() => { try { return buildCsvMatrix(csvRows, ivMin, null, null); } catch { return null; } })()
    : null;
  const isFromCsv = !!csvMatrix;

  const distActive = !isFromCsv && (dist.active ?? false);
  // Perlu setidaknya satu sumber data: CSV atau distribusi aktif
  if (!isFromCsv && !distActive) return null;

  // Parameter kalkulasi (sama untuk kedua path)
  const AHT_sec    = c.AHT_sec ?? 300;
  const slPct      = +(p?.sla?.pct ?? 80) / 100;
  const slVal      = +(p?.sla?.value ?? 20);
  const slUnit     = p?.sla?.unit ?? 'detik';
  const thresh_sec = slUnit.includes('jam') ? slVal * 3600 : slUnit.includes('menit') ? slVal * 60 : slVal;
  const conc       = +(p?.concurrent ?? 1);
  const shrink     = +(p?.shrinkage ?? 25);
  const maxOcc     = typeof p?.occupancy === 'object'
    ? Math.min(0.99, +(p.occupancy.max ?? 85) / 100) : 0.85;
  // utilFrac_ used for FTE/hari formula — same source as maxOcc, shared by both paths
  const utilFrac_  = Math.min(0.99, maxOcc);
  const isChat     = ch.type === 'semi';
  const isAsync    = ch.type === 'async';

  const opsHours_  = p?.opsHours;
  const getDowOps_ = (dow) => getOpsHoursForDow(opsHours_, dow);

  // ── Sebaran shrinkage per-jam ───────────────────────────────────
  // Default: Target Shrinkage (cuti/sakit/training/dll.) diasumsikan rata di
  // semua interval — penyederhanaan umum WFM, tapi bisa over-inflate HC pada
  // jam-jam yang sebenarnya tidak ada agent sedang istirahat/non-produktif.
  // Bila "shrinkBreak" diaktifkan (config Distribusi Traffic), shrinkage
  // dikonsentrasikan pada jendela jam istirahat tsb — interval lain mendapat
  // porsi kecil/0% — namun rata-rata harian (time-weighted) tetap = shrink%,
  // sehingga total agent-hours yang di-schedule tidak berubah, hanya sebarannya.
  const shrinkBreakCfg = dist?.shrinkBreak;
  const opsHForShrink  = Math.max(1, c?.opsH ?? 14);
  const getShrinkPctForHour = (hour) => {
    if (!shrinkBreakCfg?.active) return shrink;
    const [bsH, bsM] = String(shrinkBreakCfg.start ?? '12:00').split(':').map(Number);
    const [beH, beM] = String(shrinkBreakCfg.end   ?? '13:00').split(':').map(Number);
    const breakStartH = (bsH || 0) + (bsM || 0) / 60;
    const breakEndH   = (beH || 0) + (beM || 0) / 60;
    const T = opsHForShrink;
    const B = Math.max(0.01, Math.min(T, breakEndH - breakStartH));
    // Batas konsentrasi maksimum per-jam. Di operasi riil, shrinkage (istirahat,
    // briefing, dll.) selalu di-stagger/diacak gilirannya agar coverage tetap
    // landai — jarang lebih dari ~40% tim absen bersamaan pada satu jam yang
    // sama. Cap ini mencegah lonjakan HC yang tidak realistis (mis. 3 → 21
    // agent) saat jendela terlalu sempit dibanding besarnya Target Shrinkage;
    // sisanya otomatis "tumpah" merata ke jam lain (lihat residualPct di bawah).
    const CAP = 40;
    const inWindow = hour >= breakStartH && hour < breakEndH;
    const idealConcentrated = shrink * T / B;
    if (idealConcentrated <= CAP) return inWindow ? idealConcentrated : 0;
    // Jendela terlalu sempit utk menampung semua shrinkage pada batas CAP —
    // sisanya disebar merata ke jam lain agar rata-rata harian tetap = shrink%
    const residualHours = Math.max(0.01, T - B);
    const residualPct   = (shrink * T - CAP * B) / residualHours;
    return inWindow ? CAP : residualPct;
  };

  // Helper: hitung HC dari volume per interval (TERMASUK shrinkage).
  // Voice: pure Erlang C tanpa abandonment — sama persis dengan VBA =HC_ErlangC() di Excel.
  // `hour`: jam interval (0-23) — dipakai utk menentukan shrinkage efektif saat
  // "shrinkBreak" aktif; bila tidak diberikan, gunakan Target Shrinkage rata (shrink).
  const agentsForVol = (intVol, hour = null) => {
    if (intVol <= 0) return 0;
    const effShrink    = hour != null ? getShrinkPctForHour(hour) : shrink;
    const shrinkFactor = 1 - Math.min(95, Math.max(0, effShrink)) / 100;
    if (calcMode === 'mathematical') {
      const AHT_eff_wl = (isChat || isAsync) ? AHT_sec / Math.max(1, conc) : AHT_sec;
      const A_h = intVol * AHT_eff_wl / 3600;
      const rawN = Math.max(1, Math.ceil(A_h / maxOcc));
      return Math.ceil(rawN / shrinkFactor);
    } else if (isChat || isAsync) {
      const AHT_eff_c = AHT_sec / Math.max(1, conc);
      const N = findSlotsNonVoice({ slaPct: slPct, slaThr_sec: thresh_sec, volume: intVol, aht_sec: AHT_eff_c });
      return Math.ceil(Math.max(1, N) / shrinkFactor);
    } else {
      // Pure Erlang C (no abandonment) — matches VBA HC_ErlangC exactly
      const N = findSlotsNonVoice({ slaPct: slPct, slaThr_sec: thresh_sec, volume: intVol, aht_sec: AHT_sec });
      return Math.ceil(Math.max(1, N) / shrinkFactor);
    }
  };

  // ══════════════════════════════════════════════════════════════
  // CSV PATH — volume aktual per interval dari upload
  // Tidak memerlukan Distribusi Traffic atau Campaign Tanggal Kembar
  // ══════════════════════════════════════════════════════════════
  if (isFromCsv && csvMatrix) {
    const { sortedDates, matrix, ivMin: csvIvMin } = csvMatrix;
    // Tentukan effMonth/effYear dari tanggal CSV pertama
    const firstDate   = new Date(sortedDates[0]);
    const effMonth    = firstDate.getMonth() + 1;
    const effYear     = firstDate.getFullYear();
    const dim         = new Date(effYear, effMonth, 0).getDate();
    const slotsPerHour = Math.round(60 / (csvIvMin || 60));

    // Buat dateIdx lookup: 'YYYY-MM-DD' → index di sortedDates
    const dateIdxMap = {};
    sortedDates.forEach((ds, i) => { dateIdxMap[ds] = i; });

    const dayRaw = Array.from({ length: dim }, (_, i) => {
      const day    = i + 1;
      const dt     = new Date(effYear, effMonth - 1, day);
      const dow    = dt.getDay();
      const dowOps = getDowOps_(dow);
      const ds     = `${effYear}-${String(effMonth).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      const inCsv  = dateIdxMap[ds] != null;
      return { day, dow, isOps: dowOps.enabled, inCsv, dateIdx: dateIdxMap[ds] ?? -1 };
    });

    // volMatrix[h][d] — volume aggregasi slot → jam (untuk export)
    const volMatrix = Array.from({ length: 24 }, (_, h) =>
      dayRaw.map(({ isOps, dow, inCsv, dateIdx }) => {
        if (!isOps || !inCsv) return 0;
        const dowOps = getDowOps_(dow);
        if (h < dowOps.startH || h >= dowOps.endH) return 0;
        let totalVol = 0;
        for (let s = 0; s < slotsPerHour; s++) {
          const slotIdx = h * slotsPerHour + s;
          if (slotIdx < matrix.length) totalVol += matrix[slotIdx][dateIdx] ?? 0;
        }
        return totalVol;
      })
    );
    // hcMatrix[h][d] — HC agents required per interval
    const hcMatrix = Array.from({ length: 24 }, (_, h) =>
      dayRaw.map(({ isOps, dow, inCsv, dateIdx }, di) => {
        if (!isOps || !inCsv) return 0;
        const dowOps = getDowOps_(dow);
        if (h < dowOps.startH || h >= dowOps.endH) return 0;
        return agentsForVol(volMatrix[h][di], h);
      })
    );

    // ── Backlog Carry-over (otomatis aktif untuk channel async/semi bila
    // data CSV aktual menunjukkan ada volume yang masuk DI LUAR jam shift
    // agent — artinya line benar-benar menangkap volume saat agent belum
    // bertugas, sehingga relevan untuk simulasi backlog) ─────────────────
    const tatHours_csv = thresh_sec / 3600;
    const stdOps_csv   = getStdOpsHours(opsHours_);
    let backlogEval = null;
    if ((isAsync || isChat) && tatHours_csv >= 1) {
      const opsDaysIdx = dayRaw.filter(d => d.isOps && d.inCsv).map(d => d.dateIdx);
      if (opsDaysIdx.length > 0) {
        // Profil kedatangan 24 jam representatif — rata2 volume aktual per
        // jam lintas hari operasional, TANPA dipangkas oleh jam shift agent
        // (volume di luar jam shift tetap tertangkap line apa adanya di data).
        const arrivals24 = Array.from({ length: 24 }, (_, h) => {
          let sum = 0;
          for (const dateIdx of opsDaysIdx) {
            for (let s = 0; s < slotsPerHour; s++) {
              const slotIdx = h * slotsPerHour + s;
              if (slotIdx < matrix.length) sum += matrix[slotIdx][dateIdx] ?? 0;
            }
          }
          return sum / opsDaysIdx.length;
        });
        // Aktif hanya jika data aktual menunjukkan ada volume nyata yang
        // masuk di luar jam shift agent (bukan asumsi/perkiraan).
        const hasOffHourVol = arrivals24.some((v, h) =>
          v > 0 && (h < stdOps_csv.startH || h >= stdOps_csv.endH));
        if (hasOffHourVol) {
          // Kurva staffing dasar — rata2 HC per jam (hasil sizing per-interval
          // yang sudah ada) lintas hari operasional; 0 di luar jam shift.
          const baselineAgents24 = Array.from({ length: 24 }, (_, h) => {
            const vals = dayRaw
              .map((d, di) => (d.isOps && d.inCsv && hcMatrix[h]?.[di] > 0) ? hcMatrix[h][di] : null)
              .filter(v => v != null);
            return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
          });
          const AHT_eff_sec = (isChat || isAsync) ? AHT_sec / Math.max(1, conc) : AHT_sec;
          backlogEval = evalBacklogCarryover({
            arrivals24, baselineAgents24, AHT_eff_sec, occupancy: maxOcc,
            tatHours: tatHours_csv, opsStartH: stdOps_csv.startH,
          });
        }
      }
    }

    // Volume & HC "ter-handle" per interval selaras FIFO backlog carry-over
    // (lihat penjelasan di synthetic path di bawah) — dipakai khusus export.
    let backlogHandledVolMatrix_csv = null;
    let backlogHandledHcMatrix_csv  = null;
    if (backlogEval?.handledByHour) {
      const handled = backlogEval.handledByHour;
      backlogHandledVolMatrix_csv = Array.from({ length: 24 }, (_, h) =>
        dayRaw.map(d => (d.isOps && d.inCsv && handled[h] > 0) ? handled[h] : 0)
      );
      backlogHandledHcMatrix_csv = Array.from({ length: 24 }, (_, h) =>
        dayRaw.map((d, di) => {
          const v = backlogHandledVolMatrix_csv[h][di];
          return v > 0 ? agentsForVol(v, h) : 0;
        })
      );
    }

    // Saat backlog carry-over aktif, gunakan volume/HC yang BENAR2 ter-handle
    // (FIFO, dibatasi kapasitas on-duty agent) sebagai basis tampilan utama —
    // bukan cuma untuk export — agar heatmap, FTE/Hari & summary konsisten
    // dengan kondisi riil dan dengan file export (lihat synthetic path).
    const effHcMatrix_csv  = backlogHandledHcMatrix_csv  ?? hcMatrix;
    const effVolMatrix_csv = backlogHandledVolMatrix_csv ?? volMatrix;

    // Utilisasi lokal pada card "HC Requirement per Interval" (default 100% — tidak hardcode)
    const fteUtilFrac_ = Math.min(1, Math.max(0.01, +(fteUtilPct ?? 100) / 100));
    const ftePerDayArr = dayRaw.map((d, di) => {
      if (!d.isOps) return 0;
      const sumHC = effHcMatrix_csv.reduce((s, row) => s + (row[di] ?? 0), 0);
      return Math.ceil(sumHC / (fteUtilFrac_ * 9));
    });

    const dailySummary = dayRaw.map((d, di) => {
      const colVals = effHcMatrix_csv.map(row => row[di] ?? 0).filter(v => v > 0);
      return {
        day: d.day, dow: d.dow, isOps: d.isOps && d.inCsv,
        peakAgents: colVals.length ? Math.max(...colVals) : 0,
        avgAgents:  colVals.length ? +(colVals.reduce((s, v) => s + v, 0) / colVals.length).toFixed(1) : 0,
        fteDay: ftePerDayArr[di] ?? 0,
      };
    });

    const maxAgents   = Math.max(...effHcMatrix_csv.flat().filter(v => v > 0), 1);
    const overallPeakH = effHcMatrix_csv.reduce((bestH, row, h) =>
      Math.max(...row) > Math.max(...effHcMatrix_csv[bestH]) ? h : bestH, 0);

    return {
      hcMatrix: effHcMatrix_csv, volMatrix: effVolMatrix_csv, dailySummary, maxAgents, overallPeakH,
      rawHcMatrix: hcMatrix, rawVolMatrix: volMatrix,
      effMonth, effYear, dim, opsDayCount: dayRaw.filter(d => d.isOps && d.inCsv).length,
      intervalLabels: Array.from({ length: 24 }, (_, i) =>
        `${String(i).padStart(2,'0')}:00–${String(i+1).padStart(2,'0')}:00`),
      ftePerDayArr, isFromCsv: true,
      opsStartH: stdOps_csv.startH, opsEndH: stdOps_csv.endH,
      backlogActive: !!backlogEval, backlogEval,
      backlogHandledVolMatrix: backlogHandledVolMatrix_csv,
      backlogHandledHcMatrix:  backlogHandledHcMatrix_csv,
    };
  }

  // ══════════════════════════════════════════════════════════════
  // SYNTHETIC PATH — distribusi aktif, input manual bulanan
  // ══════════════════════════════════════════════════════════════
  const stdOps     = getStdOpsHours(opsHours_);
  const opsStartH  = stdOps.startH;
  const opsEndH    = stdOps.endH;
  const preset     = dist.preset ?? 'banking';
  const hourlyDist = buildDistHourly(preset, dist.customHourly, opsStartH, opsEndH);

  const avgHourly  = c.avgHourly ?? 0;
  const opsH       = c.opsH ?? 14;
  const dailyAvg   = avgHourly * opsH;

  const histMAll = (vol_early?.uploadedMonths?.length > 0 ? vol_early.uploadedMonths : null)
    ?? (vol_early?.histMonths?.length > 0 ? vol_early.histMonths : null) ?? [];
  const latestHM = histMAll.length > 0 ? histMAll.slice().sort((a, b) => b.key.localeCompare(a.key))[0] : null;
  // Pilih histMonth yang cocok dengan targetMonth/targetYear agar kalender dan volume
  // yang dipakai sesuai bulan simulasi — bukan selalu bulan terbaru (latestHM).
  const targetMKey = `${targetYear}-${String(targetMonth).padStart(2,'0')}`;
  const matchedHM  = histMAll.find(m => m.key === targetMKey);
  const pickedHM   = matchedHM ?? latestHM;
  const effMonth = pickedHM ? +pickedHM.key.split('-')[1] : targetMonth;
  const effYear  = pickedHM ? +pickedHM.key.split('-')[0] : targetYear;

  const weeklyFactors = (preset === 'custom' && dist.customWeekly?.length === 7)
    ? dist.customWeekly : (DIST_PRESETS[preset]?.weeklyDowFactors ?? null);
  const DOW_IDX_ = [6, 0, 1, 2, 3, 4, 5];
  const dim    = new Date(effYear, effMonth, 0).getDate();
  const dayRaw = Array.from({ length: dim }, (_, i) => {
    const day = i + 1;
    const dt  = new Date(effYear, effMonth - 1, day);
    const dow = dt.getDay();
    const dowOps = getDowOps_(dow);
    const dowF   = weeklyFactors ? (weeklyFactors[DOW_IDX_[dow]] ?? 1.0) : 1.0;
    return { day, dow, isOps: dowOps.enabled, dowF };
  });

  const sumDowF     = dayRaw.reduce((s, d) => s + (d.isOps ? d.dowF : 0), 0);
  const opsDayCount = dayRaw.filter(d => d.isOps).length;
  const monthlyEst  = dailyAvg * opsDayCount;

  const volMatrix = Array.from({ length: 24 }, (_, h) =>
    dayRaw.map(({ isOps, dow, dowF }) => {
      if (!isOps) return 0;
      const dowOps = getDowOps_(dow);
      if (!dowOps.enabled || h < dowOps.startH || h >= dowOps.endH) return 0;
      if (hourlyDist[h] === 0) return 0;
      const dayVol = sumDowF > 0 ? monthlyEst * dowF / sumDowF : dailyAvg;
      return dayVol * hourlyDist[h] / 100;
    })
  );
  const hcMatrix = Array.from({ length: 24 }, (_, h) =>
    dayRaw.map((d, di) => {
      if (!d.isOps) return 0;
      const dowOps = getDowOps_(d.dow);
      if (!dowOps.enabled || h < dowOps.startH || h >= dowOps.endH) return 0;
      if (hourlyDist[h] === 0) return 0;
      return agentsForVol(volMatrix[h][di], h);
    })
  );

  // ── Backlog Carry-over (otomatis aktif untuk channel async/semi yang
  // TAT-nya berbasis jam/hari & jam shift agent < 24 jam — line dianggap
  // menangkap volume 24 jam non-stop) ───────────────────────────────────
  const tatHours_syn = thresh_sec / 3600;
  let backlogEval = null;
  // Jam aktif "line" channel — independen dari jam operasional agent (lihat
  // selektor "Jam Aktif Line" di konfigurasi Distribusi Traffic). Default
  // (mode 'sameAsOps') menyamai jam operasional, persis perilaku lama.
  const lineRange_  = getLineHoursRange(dist?.lineHours, opsStartH, opsEndH);
  const lineSpanH   = lineRange_.endH - lineRange_.startH;
  if ((isAsync || isChat) && tatHours_syn >= 1 && lineSpanH > (opsEndH - opsStartH) && opsDayCount > 0) {
    // Profil kedatangan representatif: total volume harian (basis sama dengan
    // input volume bulanan) disebar ke jam aktif LINE (bukan jam operasional
    // agent) menggunakan bentuk distribusi preset/custom yang sama — sehingga
    // volume yang masuk saat agent belum bertugas tetap tertangkap line dan
    // dihitung sebagai backlog carry-over.
    const rawDist24 = (preset === 'custom' && dist.customHourly?.length === 24)
      ? dist.customHourly : (DIST_RAW[preset] ?? DIST_RAW.banking);
    const hourlyDistLine = normalizeDist(rawDist24, lineRange_.startH, lineRange_.endH);
    const repDayVol = sumDowF > 0 ? (monthlyEst / Math.max(1, opsDayCount)) : dailyAvg;
    const arrivals24 = hourlyDistLine.map(pct => repDayVol * pct / 100);

    // Kurva staffing dasar — HC per jam hasil sizing per-interval di atas
    // (rata2 lintas hari operasional yang punya volume pada jam tsb; 0 di
    // luar jam shift karena memang belum ada agent on-duty).
    const baselineAgents24 = Array.from({ length: 24 }, (_, h) => {
      const vals = dayRaw
        .map((d, di) => (d.isOps && hcMatrix[h]?.[di] > 0) ? hcMatrix[h][di] : null)
        .filter(v => v != null);
      return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
    });
    const AHT_eff_sec = (isChat || isAsync) ? AHT_sec / Math.max(1, conc) : AHT_sec;
    backlogEval = evalBacklogCarryover({
      arrivals24, baselineAgents24, AHT_eff_sec, occupancy: maxOcc,
      tatHours: tatHours_syn, opsStartH,
    });
  }

  // ── Volume & HC "ter-handle" per interval — selaras dengan FIFO backlog
  // carry-over (dipakai khusus untuk export xlsm "HC Requirement per
  // Interval" agar Vol/HC yang ditulis = volume yang BENAR2 diproses jam
  // tsb — termasuk antrian carry-over dari jam2 di luar shift — bukan
  // sekadar volume baru yang masuk pada jam tsb). Profil per-jam diambil
  // dari simulasi representative-day (`backlogEval.handledByHour`, sudah
  // dibatasi kapasitas on-duty agent FIFO) dan diterapkan rata pada tiap
  // hari operasional (jam di luar shift tetap 0 — sesuai kondisi nyata:
  // belum ada agent yg memproses).
  let backlogHandledVolMatrix = null;
  let backlogHandledHcMatrix  = null;
  if (backlogEval?.handledByHour) {
    const handled = backlogEval.handledByHour;
    backlogHandledVolMatrix = Array.from({ length: 24 }, (_, h) =>
      dayRaw.map(d => (d.isOps && handled[h] > 0) ? handled[h] : 0)
    );
    backlogHandledHcMatrix = Array.from({ length: 24 }, (_, h) =>
      dayRaw.map((d, di) => {
        const v = backlogHandledVolMatrix[h][di];
        return v > 0 ? agentsForVol(v, h) : 0;
      })
    );
  }

  // Saat backlog carry-over aktif, volume/HC yang BENAR2 diproses tiap jam
  // (termasuk antrian carry-over dari jam2 di luar shift, dibatasi kapasitas
  // on-duty agent FIFO) berbeda dari estimasi naif "volume baru yang masuk
  // pada jam tsb". Gunakan matrix ter-handle ini sebagai basis tampilan utama
  // (heatmap, FTE/Hari, summary) — bukan cuma untuk export — agar visualisasi
  // & FTE/Hari merefleksikan kondisi riil dan konsisten dengan file export.
  const effHcMatrix  = backlogHandledHcMatrix  ?? hcMatrix;
  const effVolMatrix = backlogHandledVolMatrix ?? volMatrix;

  // FTE/hari = SUM(HC per interval) / (utilisasi × staffed jam)
  // Utilisasi di sini adalah parameter lokal pada card "HC Requirement per Interval"
  // (default 100% — tidak hardcode), terpisah dari Target Occupancy global.
  const fteUtilFrac_ = Math.min(1, Math.max(0.01, +(fteUtilPct ?? 100) / 100));
  const ftePerDayArr = dayRaw.map((d, di) => {
    if (!d.isOps) return 0;
    const sumHC = effHcMatrix.reduce((s, row) => s + (row[di] ?? 0), 0);
    return Math.ceil(sumHC / (fteUtilFrac_ * 9));
  });

  // Per-day summary
  const dailySummary = dayRaw.map((d, di) => {
    const colVals = effHcMatrix.map(row => row[di] ?? 0).filter(v => v > 0);
    return {
      day: d.day, dow: d.dow, isOps: d.isOps,
      peakAgents: colVals.length ? Math.max(...colVals) : 0,
      avgAgents:  colVals.length ? +(colVals.reduce((s, v) => s + v, 0) / colVals.length).toFixed(1) : 0,
      fteDay: ftePerDayArr[di] ?? 0,
    };
  });

  const maxAgents = Math.max(...effHcMatrix.flat().filter(v => v > 0), 1);
  const overallPeakH = effHcMatrix.reduce((bestH, row, h) => {
    const rowMax = Math.max(...row);
    return rowMax > Math.max(...effHcMatrix[bestH]) ? h : bestH;
  }, 0);

  return {
    hcMatrix: effHcMatrix, volMatrix: effVolMatrix, dailySummary, maxAgents, overallPeakH,
    rawHcMatrix: hcMatrix, rawVolMatrix: volMatrix,
    effMonth, effYear, dim, opsDayCount,
    intervalLabels: Array.from({ length: 24 }, (_, i) =>
      `${String(i).padStart(2,'0')}:00–${String(i+1).padStart(2,'0')}:00`),
    ftePerDayArr, isFromCsv: false,
    opsStartH, opsEndH,
    backlogHandledVolMatrix, backlogHandledHcMatrix,
    backlogActive: !!backlogEval, backlogEval,
  };
}

function VolumeDistributionPreview({ ch, p, c, calcMode, targetMonth, targetYear }) {
  const [open, setOpen] = useState(false);
  if (!c || c.avgHourly == null || !targetMonth || !targetYear) return null;

  // ══════════════════════════════════════════════════════════════
  // DETEKSI SUMBER DATA — CSV INTERVAL vs INPUT MANUAL BULANAN
  // ══════════════════════════════════════════════════════════════
  // Jika user mengupload CSV interval → tampilkan data AKTUAL dari CSV.
  // Constraint #11 (Distribusi Traffic) dan #12 (Tanggal Kembar) TIDAK berlaku
  // karena data interval sudah mencerminkan distribusi sesungguhnya.
  //
  // Jika input manual bulanan → gunakan constraint #11/#12 untuk synthetic heatmap.

  const vol = p?.volume;

  // Normalisasi datetime — coba SEMUA cara yang mungkin
  const normDt = (v) => {
    if (v == null) return null;
    // Attempt 1: number (Unix timestamp ms)
    if (typeof v === 'number' && !isNaN(v)) return new Date(v);
    // Attempt 2: string parse
    if (typeof v === 'string' && v.length > 0) {
      const d = new Date(v); if (!isNaN(d.getTime())) return d;
      const d2 = new Date(v.replace(' ', 'T')); if (!isNaN(d2.getTime())) return d2;
    }
    // Attempt 3: duck-typing getTime
    try {
      if (typeof v?.getTime === 'function') {
        const ts = v.getTime(); if (!isNaN(ts)) return new Date(ts);
      }
    } catch { /* ignore */ }
    // Attempt 4: valueOf
    try {
      if (typeof v?.valueOf === 'function') {
        const ts = +v.valueOf(); if (!isNaN(ts)) return new Date(ts);
      }
    } catch { /* ignore */ }
    // Attempt 5: JSON.stringify extraction (handles serialized Date)
    try {
      const json = JSON.stringify(v);
      if (json && json !== 'null') {
        const stripped = json.replace(/^"|"$/g, '');
        const d = new Date(stripped); if (!isNaN(d.getTime())) return d;
      }
    } catch { /* ignore */ }
    // Attempt 6: toString fallback
    try {
      const s = String(v);
      if (s !== '[object Object]' && s !== 'undefined') {
        const d = new Date(s); if (!isNaN(d.getTime())) return d;
      }
    } catch { /* ignore */ }
    return null;
  };

  // Kumpulkan parseRows yang valid (terlepas dari nilai tab)
  const csvParseRows = vol?.parseRows?.length > 0
    ? vol.parseRows.reduce((acc, r) => {
        const dt = normDt(r.datetime);
        if (dt) acc.push({ datetime: dt, volume: +(r.volume ?? 0) });
        return acc;
      }, [])
    : [];

  // Build matrix dari CSV data
  const csvMatrix = csvParseRows.length > 0
    ? (() => { try { return buildCsvMatrix(csvParseRows, vol?.intervalMin ?? 60, null, null); } catch { return null; } })()
    : null;

  const isFromCsv = !!csvMatrix;

  // Debug info (digunakan di debug panels bawah)
  const csvDebug = {
    tab: vol?.tab,
    parseRowsLen: vol?.parseRows?.length ?? 0,
    validRows: csvParseRows.length,
    hasMatrix: !!csvMatrix,
    dates: csvMatrix?.sortedDates?.length ?? 0,
  };

  // ── Effective month/year: selalu dari data, bukan dari targetMonth ──
  // Priority: CSV data > histMonths > uploadedMonths > targetMonth
  const csvFirstDateStr  = csvMatrix?.sortedDates?.[0] ?? null;
  const csvFirstDate     = csvFirstDateStr ? new Date(csvFirstDateStr) : null;
  // Gunakan length check (bukan ??) — empty array tidak boleh menghalangi fallback ke uploadedMonths
  const histMAll = (vol?.uploadedMonths?.length > 0 ? vol.uploadedMonths : null)
    ?? (vol?.histMonths?.length > 0    ? vol.histMonths    : null)
    ?? [];
  const latestHM         = histMAll.length > 0
    ? histMAll.slice().sort((a, b) => b.key.localeCompare(a.key))[0]
    : null;

  const effectiveMonth = csvFirstDate ? csvFirstDate.getMonth() + 1
    : latestHM          ? +latestHM.key.split('-')[1]
    : targetMonth;
  const effectiveYear  = csvFirstDate ? csvFirstDate.getFullYear()
    : latestHM          ? +latestHM.key.split('-')[0]
    : targetYear;

  // ══════════════════════════════════════════════════════════════
  // SYNTHETIC PATH — hanya dijalankan jika TIDAK ada CSV upload
  // ══════════════════════════════════════════════════════════════

  // distActive: baca langsung dari params (bukan dari calcChannel result)
  // karena calcChannel tidak mengaktifkan distribusi untuk channel async,
  // tapi visualisasi heatmap HARUS tetap bisa menampilkan distribusi untuk semua channel
  const distActive    = !isFromCsv && (p?.distribution?.active ?? c.distActive ?? false);
  const dist          = p?.distribution ?? {};
  const preset        = distActive ? (dist.preset ?? 'banking') : 'flat';
  // Custom mode: peakDayFactor = max(customWeekly) agar konsisten dengan visualisasi
  const peakDayFactor = distActive ? (() => {
    if (preset === 'custom' && dist.customWeekly?.length === 7) {
      return Math.max(1.0, ...dist.customWeekly);
    }
    return c.distPeakDayFactor ?? 1.0;
  })() : 1.0;
  const avgHourly     = c.avgHourly ?? 0;
  const opsH          = c.opsH ?? 14;
  const dailyAvg      = avgHourly * opsH;

  const opsHours_ = p?.opsHours;
  const stdOps_   = getStdOpsHours(opsHours_);
  const opsStartH = stdOps_.startH;
  const opsEndH   = stdOps_.endH;
  const getDowOps = (dow) => getOpsHoursForDow(opsHours_, dow);
  const isOpsDay  = (dow) => getDowOps(dow).enabled;
  const peakDows  = distActive ? (PEAK_DOW_MAP[preset] ?? []) : [];

  // Jam Aktif Line: sinkronisasi dengan config "Jam Aktif Line" di Distribution
  // (lihat StructuredCell row.type === "distribution") agar heatmap Forecast Call
  // ikut menampilkan volume yang masuk di luar jam operasional agent (→ backlog)
  const isAsync       = ch?.type === 'async';
  const isChat        = ch?.type === 'semi';
  const lineHours     = dist?.lineHours ?? { mode: 'sameAsOps', start: '00:00', end: '24:00' };
  const lineRange     = getLineHoursRange(lineHours, opsStartH, opsEndH);
  const showLineRange = distActive && (isAsync || isChat) && lineHours.mode !== 'sameAsOps';
  const distStartH    = showLineRange ? lineRange.startH : opsStartH;
  const distEndH      = showLineRange ? lineRange.endH   : opsEndH;

  const hourlyDist = buildDistHourly(preset, dist.customHourly, distStartH, distEndH);

  // ══ 3-LEVEL SYNTHESIS: Monthly × Weekly × Hourly ══════════════
  // Formula: Vol[d,h] = MonthlyTotal × WeeklyFactor[DOW(d)] / ΣWeeklyFactor × HourlyPct[h]%
  // Ini memastikan: Σ Vol[d,h] ≈ MonthlyTotal (total terjaga)
  //
  // Step 1: DOW factors (custom atau preset)
  const DOW_IDX    = [6, 0, 1, 2, 3, 4, 5]; // getDay() 0=Sun→idx6, 1=Mon→idx0
  const weeklyFactors = (preset === 'custom' && dist?.customWeekly?.length === 7)
    ? dist.customWeekly
    : (DIST_PRESETS[preset]?.weeklyDowFactors ?? null);

  // Step 2: Buat dayData dengan DOW factor per hari
  const dim      = new Date(effectiveYear, effectiveMonth, 0).getDate();
  const dayRaw   = Array.from({ length: dim }, (_, i) => {
    const day   = i + 1;
    const dt    = new Date(effectiveYear, effectiveMonth - 1, day);
    const dow   = dt.getDay();
    const isOps = isOpsDay(dow);
    // Line 24/7 → line menangkap volume SETIAP hari (termasuk weekend/off-day
    // agent), bukan cuma hari operasional — volume di hari "non-ops" tsb
    // menumpuk sebagai backlog carry-over sampai agent kembali bertugas.
    const isLineDay = isOps || (showLineRange && lineHours.mode === '24h');
    const isPeak = peakDows.includes(dow);
    const dowF  = weeklyFactors
      ? (weeklyFactors[DOW_IDX[dow]] ?? 1.0)
      : (isPeak ? peakDayFactor : 1.0);
    return { day, dow, isOps, isLineDay, isPeak, dowF };
  });

  // Step 3: Normalisasi — hitung ΣWeeklyFactor untuk semua hari aktif LINE di bulan ini
  // (mengikuti isLineDay agar volume yang masuk di hari non-ops tetap terhitung
  // proporsional dan total bulanan tetap terjaga — bukan ditambahkan di luar total)
  const sumDowF = dayRaw.reduce((s, d) => s + (d.isLineDay ? d.dowF : 0), 0);
  const opsDayCount_ = dayRaw.filter(d => d.isOps).length;
  // Monthly total estimate (dari avgHourly yang sudah termasuk semua bulan)
  const monthlyEst = dailyAvg * opsDayCount_;

  // Step 4: Per-hari volume = monthlyTotal × (dowF / sumDowF)
  // Sehingga Σ vol[d] = monthlyEst (total terjaga, hanya redistribusi antar hari)
  const dayData = dayRaw.map(({ day, dow, isOps, isLineDay, isPeak, dowF }) => ({
    day, dow, isOps, isLineDay, isPeak,
    vol: isLineDay && sumDowF > 0 ? monthlyEst * dowF / sumDowF : 0,
  }));

  // Peak day volume (untuk hourly calc — diambil dari hari dengan dowF tertinggi)
  const maxDowF    = Math.max(...dayRaw.filter(d => d.isLineDay).map(d => d.dowF), 1);
  const peakDayVol = sumDowF > 0 ? monthlyEst * maxDowF / sumDowF : dailyAvg;

  const hourlyVols = hourlyDist.map(pct => peakDayVol * pct / 100);
  const maxHourly  = Math.max(...hourlyVols);
  const peakHour   = c.distPeakHour ?? hourlyVols.indexOf(maxHourly);

  // Tanggal kembar hanya berlaku untuk input manual bulanan (bukan CSV)
  const tglKembarCfg  = !isFromCsv && p?.tglKembar?.active ? p.tglKembar : null;
  // Tanggal kembar: support multi-month (selectedMonths) dan single-month (backward compat)
  const tkSelMonthsRaw = tglKembarCfg
    ? (tglKembarCfg.selectedMonths ?? (tglKembarCfg.previewMonth ? [tglKembarCfg.previewMonth] : []))
    : [];
  // Fallback: jika aktif tapi belum ada bulan dipilih, gunakan effectiveMonth secara otomatis
  const tkSelMonths = tglKembarCfg && tkSelMonthsRaw.length === 0 && effectiveMonth
    ? [effectiveMonth]
    : tkSelMonthsRaw;
  const tkMonthMults = tglKembarCfg?.monthMultipliers ?? {};
  const getTkMult = (m) => +(tkMonthMults[m] ?? TGL_KEMBAR_BENCHMARK[m]?.mult ?? tglKembarCfg?.multiplier ?? 3.0);

  // Build campaignDayMap: tandai tanggal kembar sesuai bulan yang dipilih
  const campaignDayMap = {}; // { day: { month, mult } }
  tkSelMonths.forEach(m => {
    const cDay = tglKembarCfg?.customDay ?? getTglKembarDay(m);
    // Berlaku jika bulan kampanye cocok dengan bulan visualisasi
    if (m === effectiveMonth) {
      campaignDayMap[cDay] = { month: m, mult: getTkMult(m) };
    }
  });

  const tglKembarDay  = Object.keys(campaignDayMap).length > 0
    ? +Object.keys(campaignDayMap)[0] : null;
  const tglKembarMult = tglKembarDay ? campaignDayMap[tglKembarDay]?.mult : null;

  const dayDataFinal  = dayData.map(d => {
    const cm = campaignDayMap[d.day];
    if (cm && d.isOps) {
      // Gunakan d.vol (dari 3-level synthesis) × multiplier agar proporsional
      // dailyAvg adalah baseline rata-rata; d.vol sudah memperhitungkan weekly pattern
      const campaignVol = dailyAvg * cm.mult; // campaign = X× rata-rata harian
      return { ...d, vol: campaignVol, isCampaign: true, campaignMult: cm.mult };
    }
    return d;
  });

  const maxDaily    = Math.max(...dayDataFinal.map(d => d.vol), 1);
  const totalMonthly = dayDataFinal.reduce((s, d) => s + d.vol, 0);
  const opsDayCount  = dayDataFinal.filter(d => d.isOps).length;
  const peakDayCount = dayDataFinal.filter(d => d.isPeak).length;
  const campaignDay  = tglKembarDay ? dayDataFinal.find(d => d.isCampaign) : null;
  // Override dayData dengan versi final (sudah termasuk tanggal kembar)
  // eslint-disable-next-line no-unused-vars
  dayData.splice(0, dayData.length, ...dayDataFinal);

  const fmtVol = v => v >= 1000 ? (v/1000).toFixed(1)+'k' : Math.round(v).toLocaleString('id-ID');
  return (
    <div style={{ marginTop: 10 }}>
      <button onClick={() => setOpen(o => !o)}
        style={{ width: '100%', padding: '8px 12px', background: open ? `${ch.color}12` : `${ch.color}06`,
          border: `1px solid ${ch.color}25`, borderRadius: 9, cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 8,
          fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 700, color: ch.color,
          transition: 'all .15s' }}>
        <span style={{ fontSize: 14 }}>📊</span>
        <span>
          Visualisasi Distribusi Volume —{' '}
          {isFromCsv && csvMatrix
            ? (() => {
                const first = csvMatrix.sortedDates[0];
                const last  = csvMatrix.sortedDates[csvMatrix.sortedDates.length - 1];
                // Jika semua dalam 1 bulan: "Mei 2026", jika multi-bulan: "01/05 – 31/05"
                const d0 = new Date(first); const d1 = new Date(last);
                if (d0.getMonth() === d1.getMonth() && d0.getFullYear() === d1.getFullYear()) {
                  return `${MONTH_LBL_ID[d0.getMonth()]} ${d0.getFullYear()}`;
                }
                return `${first.slice(8)}/${first.slice(5,7)} – ${last.slice(8)}/${last.slice(5,7)} ${d1.getFullYear()}`;
              })()
            : `${MONTH_LBL_ID[effectiveMonth - 1]} ${effectiveYear}`}
        </span>
        {isFromCsv ? (
          <span style={{ fontSize: 9, fontWeight: 600, color: '#15803d',
            background: '#dcfce7', borderRadius: 5, padding: '1px 7px',
            border: '1px solid #86efac' }}>
            📂 Data CSV aktual
          </span>
        ) : !distActive ? (
          <span style={{ fontSize: 9, fontWeight: 500, color: '#9ca3af',
            background: '#f3f4f6', borderRadius: 5, padding: '1px 6px' }}>
            distribusi belum aktif
          </span>
        ) : null}
        <span style={{ marginLeft: 'auto', fontSize: 12 }}>{open ? '▲' : '▼'}</span>
      </button>

      {/* Debug panel — DETAIL diagnosis datetime */}
      {open && !isFromCsv && csvDebug.parseRowsLen > 0 && (() => {
        const r0 = vol?.parseRows?.[0];
        const dt = r0?.datetime;
        const dtType = typeof dt;
        const dtStr = dt == null ? 'null/undefined'
          : dtType === 'string' ? `string:"${dt}"`
          : dtType === 'number' ? `number:${dt}`
          : dtType === 'object' ? `object(${Object.prototype.toString.call(dt)})`
          : dtType;
        const hasGetTime = typeof dt?.getTime;
        const tsResult = dt == null ? 'n/a' : (() => {
          try {
            if (typeof dt === 'number') return `ts(num)=${dt}`;
            if (typeof dt === 'string') return `ts(str)=${Date.parse(dt)}`;
            if (typeof dt?.getTime === 'function') return `ts(getTime)=${dt.getTime()}`;
            if (typeof dt?.valueOf === 'function') return `ts(valueOf)=${+dt.valueOf()}`;
            return `ts(str2)=${Date.parse(String(dt))}`;
          } catch(e) { return `err:${e.message}`; }
        })();
        return (
          <div style={{ margin:'6px 0', padding:'8px 12px', background:'#fef2f2',
            border:'1px solid #fecaca', borderRadius:8, fontSize:9,
            fontFamily:"'JetBrains Mono',monospace", color:'#b91c1c', lineHeight:2 }}>
            🔍 DEBUG CSV DATETIME:
            <br/>parseRows={csvDebug.parseRowsLen} | validRows={csvDebug.validRows} | tab={csvDebug.tab}
            <br/>datetime[0] type = <strong>{dtType}</strong> | value = {dtStr}
            <br/>typeof getTime = <strong>{hasGetTime}</strong>
            <br/>timestamp = {tsResult}
            <br/>volume[0] = {r0?.volume}
          </div>
        );
      })()}
      {open && !isFromCsv && csvDebug.validRows > 0 && !csvDebug.hasMatrix && (
        <div style={{ margin:'6px 0', padding:'8px 12px', background:'#fef3c7',
          border:'1px solid #fde68a', borderRadius:8, fontSize:9,
          fontFamily:"'JetBrains Mono',monospace", color:'#92400e', lineHeight:1.8 }}>
          ⚠ validRows={csvDebug.validRows} tapi matrix gagal. tab={csvDebug.tab}, dates={csvDebug.dates}.
        </div>
      )}

      {open && isFromCsv && (() => {
        // ── Render heatmap dari data CSV aktual ──
        const { sortedDates, matrix, intervalLabels, slots, maxVal } = csvMatrix;
        const ivMin = vol?.intervalMin ?? 60;
        const totalVol = matrix.flat().reduce((s, v) => s + v, 0);
        const peakCell = matrix.flat().reduce((max, v) => v > max ? v : max, 0);

        const heatBg2 = (val) => {
          if (!val) return { bg: '#f9fafb', fg: '#d1d5db' };
          const r = val / maxVal;
          if (r < 0.20) return { bg: `rgba(134,239,172,${0.3+r*3})`,   fg: '#166534' };
          if (r < 0.40) return { bg: `rgba(253,224,71,${0.45+r*1.5})`, fg: '#713f12' };
          if (r < 0.65) return { bg: `rgba(251,146,60,${0.5+r})`,      fg: '#7c2d12' };
          if (r < 0.85) return { bg: `rgba(239,68,68,${0.55+r*0.5})`,  fg: '#fff' };
          return { bg: `rgba(185,28,28,${0.7+r*0.3})`, fg: '#fff' };
        };

        // Nomor minggu ISO 8601 (Senin–Minggu) — disamakan dengan heatmap "HC
        // Requirement per Interval" & visualisasi distribusi lainnya, supaya label
        // W#/garis pemisah minggu identik antar-card untuk rentang tanggal yang sama
        // (bukan ceil(tanggal/7) yang bisa membuat "minggu" tampak mulai dari hari
        // acak seperti Jumat, tergantung tanggal 1 jatuh di hari apa).
        const weekOf  = (ds) => getISOWeek(new Date(ds));
        const weeks = [...new Set(sortedDates.map(weekOf))];
        const CW = 32; const LW = 80; const RH = 17;
        const HDR = { fontFamily:"'Inter',sans-serif", fontSize:8, fontWeight:700,
          textAlign:'center', padding:'2px 1px', whiteSpace:'nowrap' };
        const CELL = { fontFamily:"'JetBrains Mono',monospace", fontSize:8.5,
          textAlign:'center', padding:'1px', height:RH, lineHeight:`${RH}px`,
          borderRight:'1px solid rgba(0,0,0,0.04)', cursor:'default' };

        return (
          <div style={{ marginTop:6, padding:'12px 14px', background:'#fff',
            border:`1px solid ${ch.color}20`, borderRadius:10, animation:'fadeUp .2s ease' }}>

            {/* Info banner CSV */}
            <div style={{ marginBottom:10, padding:'7px 12px', background:'#f0fdf4',
              border:'1px solid #86efac', borderRadius:8, display:'flex',
              alignItems:'center', gap:8, fontSize:10, color:'#15803d',
              fontFamily:"'Inter',sans-serif" }}>
              <span style={{ fontSize:14 }}>📂</span>
              <span>
                Menampilkan <strong>data aktual</strong> dari file{' '}
                <strong>{vol?.fileName ?? 'CSV upload'}</strong> —
                interval {ivMin} menit, {sortedDates.length} hari, {slots} slot/hari
              </span>
            </div>

            {/* Summary chips */}
            <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:10 }}>
              {[
                { label:'Total Volume',    val: fmtVol(totalVol),      color: ch.color },
                { label:'Avg/Hari',        val: fmtVol(totalVol / Math.max(1, sortedDates.length)), color:'#6b7280' },
                { label:'Jumlah Hari',     val: `${sortedDates.length} hari`, color:'#374151' },
                { label:'Interval',        val: `${ivMin} menit`,      color:'#7c3aed' },
                { label:'Peak Interval',   val: fmtVol(peakCell)+'/slot', color:'#b91c1c' },
              ].map(k => (
                <div key={k.label} style={{ background:'#f9fafb', border:'1px solid #e5e7eb',
                  borderRadius:8, padding:'4px 10px', textAlign:'center' }}>
                  <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:12,
                    fontWeight:800, color:k.color }}>{k.val}</div>
                  <div style={{ fontFamily:"'Inter',sans-serif", fontSize:8,
                    color:'#9ca3af', marginTop:1 }}>{k.label}</div>
                </div>
              ))}
            </div>

            {/* Legend + Export button */}
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center',
              marginBottom:6, gap:8 }}>
              {/* Export button */}
              <button
                onClick={() => {
                  const hdr = ['Interval', ...sortedDates];
                  const rows = intervalLabels.map((lbl, iv) => [lbl, ...matrix[iv]]);
                  const dailyTotals = ['TOTAL', ...sortedDates.map((_, di) =>
                    matrix.reduce((s, row) => s + (row[di] ?? 0), 0))];
                  const ws = XLSX.utils.aoa_to_sheet([hdr, ...rows, [], dailyTotals]);
                  const wb = XLSX.utils.book_new();
                  XLSX.utils.book_append_sheet(wb, ws, 'Forecast Call');
                  const fname = `ForecastCall_${ch?.label?.replace(/\s/g,'_') ?? 'channel'}_${new Date().toISOString().slice(0,10)}.xlsx`;
                  XLSX.writeFile(wb, fname);
                }}
                style={{ padding:'4px 12px', background:'rgba(209,16,43,.08)',
                  border:'1px solid rgba(209,16,43,.3)', borderRadius:7, color:'#D1102B',
                  fontSize:10, fontWeight:700, cursor:'pointer', fontFamily:"'Inter',sans-serif",
                  whiteSpace:'nowrap' }}>
                ↓ Export Excel
              </button>
              {/* Legend */}
              <div style={{ display:'flex', alignItems:'center',
                gap:4, fontFamily:"'Inter',sans-serif", fontSize:8, color:'#6b7280' }}>
                <span>Rendah</span>
                {['rgba(134,239,172,0.6)','rgba(253,224,71,0.7)','rgba(251,146,60,0.8)',
                  'rgba(239,68,68,0.9)','rgba(185,28,28,1)'].map((bg,i) => (
                  <div key={i} style={{ width:14, height:12, background:bg, borderRadius:2 }}/>
                ))}
                <span>Tinggi</span>
              </div>
            </div>

            {/* Heatmap table */}
            <div style={{ overflowX:'auto', borderRadius:8, border:'1px solid #e5e7eb' }}>
              <table style={{ borderCollapse:'collapse', minWidth:'max-content', tableLayout:'fixed' }}>
                <colgroup>
                  <col style={{ width:LW }} />
                  {sortedDates.map(ds => <col key={ds} style={{ width:CW }} />)}
                </colgroup>
                <thead>
                  {/* Row 1: Week groups */}
                  <tr style={{ background:'#f3f4f6', borderBottom:'1px solid #e5e7eb' }}>
                    <th style={{ ...HDR, textAlign:'left', padding:'3px 6px',
                      color:'#6b7280', borderRight:'2px solid #e5e7eb', width:LW }}>
                      Forecast Call
                    </th>
                    {weeks.map(w => {
                      const wDates = sortedDates.filter(ds => weekOf(ds) === w);
                      return (
                        <th key={w} colSpan={wDates.length}
                          style={{ ...HDR, borderRight:'1px solid #d1d5db',
                            background: w%2===0 ? '#eef2f7' : '#f3f4f6' }}>
                          W{w}
                        </th>
                      );
                    })}
                  </tr>
                  {/* Row 2: DOW */}
                  <tr style={{ background:'#f9fafb', borderBottom:'1px solid #e5e7eb' }}>
                    <th style={{ ...HDR, textAlign:'left', padding:'2px 6px',
                      color:'#9ca3af', borderRight:'2px solid #e5e7eb' }}>Interval</th>
                    {sortedDates.map(ds => {
                      const dow = new Date(ds).getDay();
                      return (
                        <th key={ds} style={{ ...HDR, color:'#6b7280',
                          borderRight:'1px solid #e5e7eb' }}>
                          {DOW_LBL_ID[dow]}
                        </th>
                      );
                    })}
                  </tr>
                  {/* Row 3: Date */}
                  <tr style={{ background:'#f9fafb', borderBottom:'2px solid #e5e7eb' }}>
                    <th style={{ ...HDR, textAlign:'left', padding:'2px 6px', fontSize:7,
                      color:'#9ca3af', borderRight:'2px solid #e5e7eb' }}>
                      {MONTH_LBL_ID[effectiveMonth-1].slice(0,3)}-{effectiveYear}
                    </th>
                    {sortedDates.map(ds => (
                      <th key={ds} style={{ ...HDR, color:'#374151', fontWeight:700,
                        borderRight: weekOf(ds) !== weekOf(sortedDates[sortedDates.indexOf(ds)+1])
                          ? '1px solid #d1d5db' : '1px solid #e5e7eb' }}>
                        {ds.slice(8)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.map((row, iv) => {
                    const label     = intervalLabels[iv];
                    const rowMax    = Math.max(...row, 1);
                    const anyVal    = row.some(v => v > 0);
                    return (
                      <tr key={iv} style={{ borderBottom:'1px solid rgba(0,0,0,0.03)' }}>
                        <td style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:8,
                          padding:'0 6px', height:RH, lineHeight:`${RH}px`,
                          color: anyVal ? '#374151' : '#d1d5db',
                          fontWeight: anyVal ? 500 : 400,
                          whiteSpace:'nowrap', borderRight:'2px solid #e5e7eb',
                          background:'#fff' }}>
                          {label}
                        </td>
                        {row.map((val, di) => {
                          const { bg, fg } = heatBg2(val);
                          const ds = sortedDates[di];
                          const wBorder = weekOf(ds) !== weekOf(sortedDates[di+1])
                            ? '1px solid #d1d5db' : '1px solid rgba(0,0,0,0.04)';
                          return (
                            <td key={di}
                              title={`${ds} ${label} — ${val?.toLocaleString('id-ID') ?? 0} contact`}
                              style={{ ...CELL, background: val > 0 ? bg : '#f9fafb',
                                color: val > 0 ? fg : '#e5e7eb', borderRight: wBorder }}>
                              {val > 0 ? val : ''}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div style={{ marginTop:6, fontSize:8, color:'#9ca3af',
              fontFamily:"'Inter',sans-serif" }}>
              * Data aktual dari file <strong>{vol?.fileName ?? 'upload CSV'}</strong>
              {' '}— {sortedDates[0]} s.d. {sortedDates[sortedDates.length-1]}
              {' '}({sortedDates.length} hari, interval {csvMatrix.ivMin} menit)
            </div>
          </div>
        );
      })()}

      {open && !isFromCsv && (
        <div style={{ marginTop: 6, padding: '12px 14px', background: '#fff',
          border: `1px solid ${ch.color}20`, borderRadius: 10, animation: 'fadeUp .2s ease' }}>

          {/* Banner jika distribusi belum aktif */}
          {!distActive && (
            <div style={{ marginBottom: 12, padding: '8px 12px', background: '#fef9c3',
              border: '1px solid #fde68a', borderRadius: 8, fontSize: 10,
              color: '#92400e', fontFamily: "'Inter',sans-serif", lineHeight: 1.6 }}>
              ⚡ Visualisasi ini menggunakan distribusi <strong>flat (merata)</strong> karena Distribusi Traffic belum diaktifkan.
              Untuk visualisasi sesuai pola industri: aktifkan <strong>Distribusi Traffic Harian</strong> di Step "Isi Parameter"
              (scroll ke bawah pada baris parameter channel ini).
            </div>
          )}

          {/* ── 3-Level Synthesis info banner ── */}
          {distActive && weeklyFactors && (
            <div style={{ marginBottom:10, padding:'7px 12px', background:'#f0fdf4',
              border:'1px solid #86efac', borderRadius:8,
              fontFamily:"'Inter',sans-serif", fontSize:9, color:'#15803d', lineHeight:1.7 }}>
              ✅ <strong>3-Level Synthesis aktif:</strong>
              {' '}Monthly Total ({fmtVol(monthlyEst)})
              {' '}× Weekly DOW ({weeklyFactors ? 'custom/preset' : 'peak factor'})
              {' '}× Hourly Distribution ({preset !== 'flat' ? DIST_PRESETS[preset]?.label ?? preset : 'merata'})
              {' '}→ Total terjaga, distribusi proporsional per hari & jam.
            </div>
          )}

          {/* ── Summary chips ── */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            {[
              { label: 'Total Bulanan',        val: fmtVol(totalMonthly),   color: ch.color,
                sub: 'Σ vol semua hari' },
              { label: 'Avg/Hari (ops)',        val: fmtVol(monthlyEst / Math.max(1, opsDayCount)), color: '#6b7280',
                sub: 'sebelum weekly factor' },
              { label: `Vol Hari Puncak`,       val: fmtVol(peakDayVol),    color: '#b91c1c',
                sub: `×${(sumDowF > 0 ? maxDowF * opsDayCount_ / sumDowF : peakDayFactor).toFixed(2)} dari avg` },
              { label: 'Hari Ops',              val: `${opsDayCount} hari`,  color: '#374151', sub: '' },
              ...(showLineRange && lineHours.mode === '24h' ? [{
                label: '📡 Hari Aktif Line',
                val: `${dayDataFinal.filter(d => d.isLineDay).length} hari`,
                color: '#b45309',
                sub: `+${Math.max(0, dayDataFinal.filter(d => d.isLineDay).length - opsDayCount)} hari libur agent (→ backlog)`
              }] : []),
              { label: `Peak @${String(peakHour).padStart(2,'0')}:00`,
                val: fmtVol(hourlyVols[peakHour] ?? 0)+'/jam', color: '#7c3aed',
                sub: `${(hourlyDist[peakHour] ?? 0).toFixed(1)}% daily` },
              ...(campaignDay ? [{
                label: `🎯 Campaign ${tglKembarDay}/${String(effectiveMonth).padStart(2,'0')} (×${tglKembarMult})`,
                val: fmtVol(campaignDay.vol), color: '#b45309', sub: ''
              }] : []),
            ].map(k => (
              <div key={k.label} style={{ background: '#f9fafb', border: '1px solid #e5e7eb',
                borderRadius: 8, padding: '4px 10px', textAlign: 'center' }}>
                <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 12,
                  fontWeight: 800, color: k.color }}>{k.val}</div>
                <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 8,
                  color: '#9ca3af', marginTop: 1 }}>{k.label}</div>
                {k.sub && <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 7,
                  color: '#d1d5db', marginTop: 1 }}>{k.sub}</div>}
              </div>
            ))}
          </div>

          {/* ── HEATMAP GRID ── */}
          {(() => {
            // Hitung volume per cell menggunakan ops hours PER HARI
            // Matrix: cell[h][di] = { vol, isOpsDay, isLineDay, isOpsHour, isLineHour }
            // isLineHour: jam dimana "line" channel menangkap volume (mengikuti
            // Jam Aktif Line bila dikonfigurasi) — bisa lebih lebar dari isOpsHour,
            // dan kini juga bisa terjadi di hari non-ops (line 24/7 → isLineDay true
            // walau agent libur) — sehingga volume yang masuk saat agent off-duty
            // (baik beda jam maupun beda hari) tetap terlihat sebagai backlog
            const cellMatrix = Array.from({ length: 24 }, (_, h) =>
              dayData.map(({ isOps, isLineDay, dow, vol }) => {
                const dowOps     = getDowOps(dow);
                const isAgentDay = isOps && dowOps.enabled;
                const isOpsHour  = isAgentDay && h >= dowOps.startH && h < dowOps.endH;
                const isLineHour = isLineDay
                  && (showLineRange
                      ? (h >= distStartH && h < distEndH)
                      : (isAgentDay && h >= dowOps.startH && h < dowOps.endH));
                const cellVol    = isLineHour ? Math.round(vol * hourlyDist[h] / 100) : 0;
                return { vol: cellVol, isOpsHour, isLineHour, isOpsDay: isAgentDay, isLineDay };
              })
            );
            const maxCell = Math.max(...cellMatrix.flat().map(c => c.vol), 1);

            // Deteksi mismatch: ada jam aktif (line/ops) yang distribusinya 0%
            const uncoveredOpsHours = Array.from({ length: 24 }, (_, h) => h).filter(h => {
              const isOpsH = hourlyDist[h] === 0;
              // Cek apakah jam ini harusnya aktif (line bila showLineRange, atau ops) tapi tidak dicakup distribusi
              return isOpsH && dayData.some(({ dow, isLineDay }) => {
                const d = getDowOps(dow);
                if (!isLineDay) return false;
                return showLineRange
                  ? (h >= distStartH && h < distEndH)
                  : (d.enabled && h >= d.startH && h < d.endH);
              });
            });
            const hasMismatch = uncoveredOpsHours.length > 0;

            // Fungsi warna: putih → hijau muda → kuning → oranye → merah
            const heatBg = (val) => {
              if (!val || val === 0) return { bg: '#f9fafb', fg: '#d1d5db' };
              const r = val / maxCell;
              if (r < 0.20) return { bg: `rgba(134,239,172,${0.3+r*3})`,   fg: '#166534' };
              if (r < 0.40) return { bg: `rgba(253,224,71,${0.45+r*1.5})`, fg: '#713f12' };
              if (r < 0.65) return { bg: `rgba(251,146,60,${0.5+r})`,      fg: '#7c2d12' };
              if (r < 0.85) return { bg: `rgba(239,68,68,${0.55+r*0.5})`,  fg: '#fff' };
              return { bg: `rgba(185,28,28,${0.7+r*0.3})`, fg: '#fff' };
            };

            // Weekly grouping: nomor minggu ISO 8601 (Senin–Minggu) — bukan
            // ceil(day/7) yang membuat batas "minggu" mengikuti tanggal 1 jatuh
            // di hari apa (bisa tampak mulai dari Jumat dsb). Disamakan dengan
            // heatmap "HC Requirement per Interval" agar W#/garis pemisah identik.
            const weekOf = (day) => getISOWeek(new Date(effectiveYear, effectiveMonth - 1, day));
            const weeks  = [...new Set(dayData.map(d => weekOf(d.day)))];

            // Cell & header style constants — disamakan dengan tabel "HC Requirement
            // per Interval" (CW=32, LW=80) supaya kolom tanggal antar-card presisi sejajar
            const CW = 32;  // cell width px
            const LW = 80;  // label column width
            const RH = 19;  // row height px
            const HDR = { fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 700,
              textAlign: 'center', padding: '2px 1px', whiteSpace: 'nowrap' };
            const CELL = { fontFamily: "'JetBrains Mono',monospace", fontSize: 9,
              textAlign: 'center', padding: '2px 1px', height: RH, lineHeight: `${RH}px`,
              borderRight: '1px solid rgba(0,0,0,0.05)', cursor: 'default' };

            return (
              <div>
                {/* ── Warning mismatch distribusi vs ops hours ── */}
                {hasMismatch && (
                  <div style={{ marginBottom: 8, padding: '8px 12px',
                    background: '#fef3c7', border: '1px solid #f59e0b',
                    borderRadius: 8, fontSize: 10, color: '#92400e',
                    fontFamily: "'Inter',sans-serif", lineHeight: 1.6 }}>
                    ⚠ <strong>Mismatch distribusi ↔ jam {showLineRange ? 'aktif line' : 'operasional'}:</strong> Preset
                    "{DIST_PRESETS[preset]?.label}" tidak mencakup{' '}
                    <strong>
                      {uncoveredOpsHours.length} jam {showLineRange ? 'aktif line' : 'operasional'}
                      ({uncoveredOpsHours.slice(0,3).map(h => `${String(h).padStart(2,'0')}:00`).join(', ')}
                      {uncoveredOpsHours.length > 3 ? ` +${uncoveredOpsHours.length-3} lainnya` : ''})
                    </strong>
                    {' '}— jam tersebut ditampilkan abu-abu bergaris.
                    Saran: gunakan preset <strong>Custom</strong> dan isi % untuk semua jam {showLineRange ? 'aktif line' : 'ops'} Anda,
                    atau ubah preset yang sesuai pola 24 jam.
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between',
                  alignItems: 'center', marginBottom: 6, gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10,
                      fontWeight: 700, color: '#374151' }}>
                      Forecast Call — {MONTH_LBL_ID[effectiveMonth-1]} {effectiveYear}
                    </div>
                    {showLineRange && (
                      <span title="Volume per jam mengikuti konfigurasi 'Jam Aktif Line', bukan jam operasional agent — termasuk jam dimana volume masuk namun agent belum/tidak bertugas (berkontribusi ke backlog)."
                        style={{ fontFamily: "'Inter',sans-serif", fontSize: 8.5, fontWeight: 700,
                          color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a',
                          borderRadius: 6, padding: '2px 7px', whiteSpace: 'nowrap' }}>
                        📡 mengikuti Jam Aktif Line {String(distStartH).padStart(2,'0')}:00–{String(distEndH).padStart(2,'0')}:00
                      </span>
                    )}
                    {/* Export button */}
                    <button
                      onClick={() => {
                        const dateLbls = dayData.map(d =>
                          `${String(d.day).padStart(2,'0')}/${String(effectiveMonth).padStart(2,'0')}`);
                        const hdr = ['Interval', ...dateLbls];
                        const rows = Array.from({ length: 24 }, (_, h) => [
                          `${String(h).padStart(2,'0')}:00`,
                          ...cellMatrix[h].map(c => c.vol),
                        ]);
                        const dailyTotals = ['TOTAL', ...dayData.map((_, di) =>
                          cellMatrix.reduce((s, row) => s + (row[di]?.vol ?? 0), 0))];
                        const ws = XLSX.utils.aoa_to_sheet([hdr, ...rows, [], dailyTotals]);
                        const wb = XLSX.utils.book_new();
                        XLSX.utils.book_append_sheet(wb, ws, 'Forecast Call');
                        const fname = `ForecastCall_${ch?.label?.replace(/\s/g,'_') ?? 'channel'}_${effectiveYear}-${String(effectiveMonth).padStart(2,'0')}.xlsx`;
                        XLSX.writeFile(wb, fname);
                      }}
                      style={{ padding:'3px 10px', background:'rgba(209,16,43,.08)',
                        border:'1px solid rgba(209,16,43,.3)', borderRadius:7, color:'#D1102B',
                        fontSize:10, fontWeight:700, cursor:'pointer',
                        fontFamily:"'Inter',sans-serif", whiteSpace:'nowrap' }}>
                      ↓ Export Excel
                    </button>
                  </div>
                  {/* Color legend */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4,
                    fontFamily: "'Inter',sans-serif", fontSize: 8, color: '#6b7280', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 3, marginRight: 6 }}>
                      <div style={{ width: 14, height: 12, borderRadius: 2,
                        background: 'repeating-linear-gradient(45deg,#d1d5db,#d1d5db 2px,#f5f5f5 2px,#f5f5f5 6px)' }}/>
                      <span>Ops/no-traffic</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 3, marginRight: 6 }}>
                      <div style={{ width: 14, height: 12, background: '#e5e7eb', borderRadius: 2 }}/>
                      <span>Non-ops</span>
                    </div>
                    {showLineRange && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 3, marginRight: 6 }}>
                        <div style={{ width: 14, height: 12, borderRadius: 2,
                          background: 'repeating-linear-gradient(45deg,#fde68a80,#fde68a80 2px,#fffbeb 2px,#fffbeb 6px)' }}/>
                        <span style={{ color: '#b45309' }}>Line aktif, agent off-duty / libur ⏳ (→ backlog)</span>
                      </div>
                    )}
                    {campaignDay && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 3, marginRight: 6 }}>
                        <div style={{ width: 14, height: 12, background: '#fef9c3',
                          borderRadius: 2, border: '1.5px solid #f59e0b' }}/>
                        <span style={{ color: '#b45309', fontWeight: 700 }}>
                          Tgl Kembar {tglKembarDay}/{String(targetMonth).padStart(2,'0')}
                        </span>
                      </div>
                    )}
                    <span>Rendah</span>
                    {['rgba(134,239,172,0.6)','rgba(253,224,71,0.7)','rgba(251,146,60,0.8)',
                      'rgba(239,68,68,0.9)','rgba(185,28,28,1)'].map((bg,i) => (
                      <div key={i} style={{ width: 14, height: 12, background: bg, borderRadius: 2 }}/>
                    ))}
                    <span>Tinggi</span>
                  </div>
                </div>

                <div style={{ overflowX: 'auto', borderRadius: 8,
                  border: '1px solid #e5e7eb', fontSize: 9 }}>
                  <table style={{ borderCollapse: 'collapse', minWidth: 'max-content',
                    tableLayout: 'fixed' }}>
                    <colgroup>
                      <col style={{ width: LW }} />
                      {dayData.map(d => <col key={d.day} style={{ width: CW }} />)}
                    </colgroup>
                    <thead>
                      {/* Row 1: Week labels */}
                      <tr style={{ background: '#f3f4f6', borderBottom: '1px solid #e5e7eb' }}>
                        <th style={{ ...HDR, width: LW, textAlign: 'left',
                          padding: '3px 6px', color: '#6b7280', borderRight: '2px solid #e5e7eb' }}>
                          Date
                        </th>
                        {weeks.map(w => {
                          const wDays = dayData.filter(d => weekOf(d.day) === w);
                          return (
                            <th key={w} colSpan={wDays.length}
                              style={{ ...HDR, color: '#374151',
                                borderRight: '1px solid #d1d5db',
                                background: w % 2 === 0 ? '#eef2f7' : '#f3f4f6' }}>
                              W{w}
                            </th>
                          );
                        })}
                      </tr>
                      {/* Row 2: Day-of-week */}
                      <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                        <th style={{ ...HDR, textAlign: 'left', padding: '2px 6px',
                          color: '#9ca3af', borderRight: '2px solid #e5e7eb' }}>
                          Interval
                        </th>
                        {dayData.map(({ day, dow, isPeak, isOps, isLineDay: isLineDay_ }) => {
                          const isBacklogDay = showLineRange && isLineDay_ && !isOps;
                          return (
                            <th key={day} style={{ ...HDR,
                              color: !isLineDay_ ? '#d1d5db' : isBacklogDay ? '#b45309' : isPeak ? ch.color : '#6b7280',
                              fontWeight: isPeak ? 800 : 600,
                              background: isPeak && isOps ? `${ch.color}10`
                                : isBacklogDay ? '#fffbeb' : undefined,
                              borderRight: '1px solid #e5e7eb' }}>
                              {DOW_LBL_ID[dow]}
                            </th>
                          );
                        })}
                      </tr>
                      {/* Row 3: Date numbers */}
                      <tr style={{ background: '#f9fafb', borderBottom: '2px solid #e5e7eb' }}>
                        <th style={{ ...HDR, textAlign: 'left', padding: '2px 6px',
                          color: '#9ca3af', borderRight: '2px solid #e5e7eb',
                          fontSize: 7 }}>
                          {MONTH_LBL_ID[effectiveMonth-1].slice(0,3)}-{effectiveYear}
                        </th>
                        {dayData.map(({ day, isPeak, isOps, dow, isCampaign, isLineDay: isLineDay_ }) => {
                          const isBacklogDay = showLineRange && isLineDay_ && !isOps;
                          return (
                            <th key={day} title={isBacklogDay
                                ? `${DOW_LBL_ID[dow]} ${day} — hari libur agent, line tetap aktif (24/7) → volume menumpuk sebagai backlog`
                                : undefined}
                              style={{ ...HDR,
                              color: !isLineDay_ ? '#d1d5db'
                                : isCampaign ? '#b45309'
                                : isBacklogDay ? '#b45309'
                                : isPeak ? ch.color : '#374151',
                              fontWeight: (isPeak || isCampaign) ? 800 : 600,
                              background: isCampaign && isOps ? '#fef9c3'
                                : isBacklogDay ? '#fffbeb'
                                : isPeak && isOps ? `${ch.color}10` : undefined,
                              borderRight: weekOf(day) !== weekOf(day+1)
                                ? '1px solid #d1d5db' : '1px solid #e5e7eb',
                              outline: isCampaign ? '2px solid #f59e0b'
                                : isBacklogDay ? '1px dashed #f59e0b80' : undefined,
                              position: 'relative' }}>
                              {String(day).padStart(2,'0')}
                              {isCampaign && <span style={{ position:'absolute', top:-4, right:-2,
                                fontSize:7, color:'#f59e0b' }}>★</span>}
                              {!isCampaign && isBacklogDay && <span style={{ position:'absolute', top:-4, right:-2,
                                fontSize:7, color:'#f59e0b' }}>⏳</span>}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: 24 }, (_, h) => {
                        const isPeakH   = h === peakHour;
                        const rowCells  = cellMatrix[h];
                        // Label baris: aktif jika ada minimal 1 hari dengan jam ini tertangkap line
                        // (mengikuti Jam Aktif Line bila dikonfigurasi, bukan cuma jam ops agent)
                        const anyLineThisHour = rowCells.some(c => c.isLineHour);
                        const label = `${String(h).padStart(2,'0')}:00–${String(h+1).padStart(2,'0')}:00`;

                        return (
                          <tr key={h} style={{
                            background: isPeakH ? `${ch.color}06` : undefined,
                            borderBottom: '1px solid rgba(0,0,0,0.04)'
                          }}>
                            {/* Interval label */}
                            <td style={{ fontFamily: "'JetBrains Mono',monospace",
                              fontSize: 8.5, padding: '0 6px', height: RH,
                              lineHeight: `${RH}px`,
                              color: !anyLineThisHour ? '#d1d5db' : isPeakH ? ch.color : '#374151',
                              fontWeight: isPeakH ? 700 : 400, whiteSpace: 'nowrap',
                              borderRight: '2px solid #e5e7eb',
                              background: isPeakH ? `${ch.color}10`
                                : !anyLineThisHour ? '#f9fafb' : '#fff' }}>
                              {label}
                            </td>
                            {/* Data cells */}
                            {rowCells.map(({ vol, isOpsHour, isLineHour, isOpsDay: isOpsDay_, isLineDay: isLineDay_ }, di) => {
                              const { isPeak: isPeakDay, dow, isCampaign } = dayData[di];
                              const { bg, fg } = heatBg(vol);
                              const wBorder = weekOf(dayData[di].day) !== weekOf((dayData[di+1]||{}).day)
                                ? '1px solid #d1d5db' : '1px solid rgba(0,0,0,0.05)';

                              // 5 state visual:
                              // 1. Line tidak aktif sama sekali hari ini → abu solid
                              // 2. Di luar jam aktif line/ops → abu muda
                              // 3. Line aktif tapi agent off-duty (beda jam ATAU beda hari, mis.
                              //    weekend dgn line 24/7) → tint kuning/amber (→ backlog)
                              // 4. Line/ops aktif tapi distribusi = 0% → arsiran diagonal (mismatch)
                              // 5. Aktif + ada traffic → warna heatmap
                              const isBacklogHour = showLineRange && isLineHour && !isOpsHour;
                              const isMismatch    = isLineHour && vol === 0 && hourlyDist[h] === 0;
                              const cellBg = !isLineDay_
                                ? '#e5e7eb'                   // line tidak aktif hari ini
                                : !isLineHour
                                  ? '#efefef'                 // jam di luar line/ops hari ini
                                  : isMismatch
                                    ? (isBacklogHour
                                        ? 'repeating-linear-gradient(45deg,#fde68a80,#fde68a80 2px,#fffbeb 2px,#fffbeb 6px)'
                                        : 'repeating-linear-gradient(45deg,#d1d5db,#d1d5db 2px,#f5f5f5 2px,#f5f5f5 6px)')
                                    : bg;                     // traffic normal
                              const cellFg = !isLineHour || !isLineDay_ ? '#c9cacb'
                                : isMismatch ? (isBacklogHour ? '#b45309' : '#9ca3af')
                                : fg;

                              return (
                                <td key={di}
                                  title={
                                    !isLineDay_
                                      ? `${dayData[di].day} ${MONTH_LBL_ID[effectiveMonth-1]} (${DOW_LBL_ID[dow]}) — hari non-ops${showLineRange ? ' & di luar jam aktif line' : ''}`
                                      : !isLineHour
                                        ? `${dayData[di].day} ${MONTH_LBL_ID[effectiveMonth-1]} (${DOW_LBL_ID[dow]}) ${String(h).padStart(2,'0')}:00 — di luar jam ${showLineRange ? 'aktif line' : 'ops'}`
                                        : isMismatch
                                          ? `${dayData[di].day} ${MONTH_LBL_ID[effectiveMonth-1]} (${DOW_LBL_ID[dow]}) ${String(h).padStart(2,'0')}:00 — aktif tapi distribusi "${DIST_PRESETS[preset]?.label}" = 0%`
                                          : `${dayData[di].day} ${MONTH_LBL_ID[effectiveMonth-1]} (${DOW_LBL_ID[dow]}) ${String(h).padStart(2,'0')}:00 — ${vol} contact${isBacklogHour ? (isOpsDay_ ? ' ⚠ di luar jam operasional agent → menumpuk sebagai backlog' : ' ⚠ hari libur agent (line tetap aktif) → menumpuk sebagai backlog') : ''}${isCampaign ? ` 🎯 CAMPAIGN ${tglKembarDay}/${String(targetMonth).padStart(2,'0')} (×${tglKembarMult})` : isPeakDay ? ' ★ HARI PUNCAK' : ''}`
                                  }
                                  style={{ ...CELL,
                                    background: isCampaign && isLineHour ? (cellBg === '#f9fafb' ? '#fef9c3' : cellBg) : cellBg,
                                    color: cellFg,
                                    fontWeight: (isCampaign && isLineHour) ? 800 : (isPeakDay && isPeakH && isLineHour) ? 800 : 400,
                                    borderRight: wBorder,
                                    outline: isCampaign && isLineHour ? '1.5px solid #f59e0b'
                                      : isBacklogHour && vol > 0 ? '1px solid #f59e0b80'
                                      : isPeakDay && isPeakH && isLineHour && !isMismatch
                                        ? `1.5px solid ${ch.color}` : undefined }}>
                                  {isLineHour && vol > 0 ? vol : ''}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Footer note */}
                <div style={{ marginTop: 6, fontSize: 8, color: '#9ca3af',
                  fontFamily: "'Inter',sans-serif', lineHeight: 1.5" }}>
                  * Estimasi volume per interval berdasarkan volume bulanan ×
                  distribusi {DIST_PRESETS[preset]?.label ?? preset} ×
                  Peak Day Factor {peakDayFactor}×.
                  {campaignDay && ` | ★ Tanggal kembar ${tglKembarDay}/${String(targetMonth).padStart(2,'0')} diestimasi ×${tglKembarMult} volume normal.`}
                  {showLineRange && lineHours.mode === '24h' && ` | 📡 Jam Aktif Line "24 Jam Non-stop" aktif: line dianggap menangkap volume setiap hari (termasuk hari libur agent ⏳) — total bulanan tetap sama, hanya didistribusi ulang ke seluruh hari & jam aktif line; volume di luar jadwal agent dihitung sebagai backlog carry-over.`}
                  {!distActive && ' Aktifkan Distribusi Traffic untuk pola yang lebih akurat.'}
                </div>
              </div>
            );
          })()}

          {/* ── VISUALISASI TAMBAHAN: Volume setelah redistribusi ke jam
              operasional agent via backlog carry-over ──────────────────────
              Heatmap di atas menampilkan volume yang MASUK mengikuti Jam Aktif
              Line (24/7) — termasuk volume yang masuk saat agent off-duty/libur
              (→ menumpuk sebagai backlog). Heatmap ini melengkapinya dengan
              menampilkan volume yang BENAR-BENAR DIPROSES agent tiap jam pada
              hari operasional setelah redistribusi FIFO tsb — basis yang sama
              dipakai tabel "HC Requirement Per Interval" di bawah, sehingga
              kedua visualisasi & kalkulasi tetap selaras. */}
          {showLineRange && (() => {
            const backlogResult = calcIntervalHCMatrix({ ch, p, c, calcMode, targetMonth, targetYear });
            if (!backlogResult?.backlogActive || !backlogResult.backlogHandledVolMatrix) return null;
            if (backlogResult.effMonth !== effectiveMonth || backlogResult.effYear !== effectiveYear) return null;

            const handled      = backlogResult.backlogHandledVolMatrix;
            const maxHandled   = Math.max(...handled.flat(), 1);
            const totalHandled = handled.flat().reduce((s, v) => s + v, 0);

            const heatBgH = (val) => {
              if (!val || val === 0) return { bg: '#f9fafb', fg: '#d1d5db' };
              const r = val / maxHandled;
              if (r < 0.20) return { bg: `rgba(134,239,172,${0.3+r*3})`,   fg: '#166534' };
              if (r < 0.40) return { bg: `rgba(253,224,71,${0.45+r*1.5})`, fg: '#713f12' };
              if (r < 0.65) return { bg: `rgba(251,146,60,${0.5+r})`,      fg: '#7c2d12' };
              if (r < 0.85) return { bg: `rgba(239,68,68,${0.55+r*0.5})`,  fg: '#fff' };
              return { bg: `rgba(185,28,28,${0.7+r*0.3})`, fg: '#fff' };
            };

            // ISO 8601 week (Senin–Minggu) — disamakan dengan heatmap "Jam Aktif
            // Line" di atas & "HC Requirement per Interval" agar W#/garis pemisah identik
            const weekOf2 = (day) => getISOWeek(new Date(effectiveYear, effectiveMonth - 1, day));
            const weeks2  = [...new Set(dayData.map(d => weekOf2(d.day)))];
            // CW2/LW2 disamakan dengan heatmap "Jam Aktif Line" di atas & "HC Requirement
            // per Interval" di bawah (CW=32, LW=80) agar kolom tanggal presisi sejajar antar-card
            const CW2 = 32, LW2 = 80, RH2 = 19;
            const HDR2 = { fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 700,
              textAlign: 'center', padding: '2px 1px', whiteSpace: 'nowrap' };
            const CELL2 = { fontFamily: "'JetBrains Mono',monospace", fontSize: 9,
              textAlign: 'center', padding: '2px 1px', height: RH2, lineHeight: `${RH2}px`,
              borderRight: '1px solid rgba(0,0,0,0.05)', cursor: 'default' };

            return (
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px dashed ${ch.color}30` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13 }}>🔄</span>
                  <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 700, color: '#374151' }}>
                    Volume Setelah Redistribusi — Sesuai Jam Operasional Agent (Backlog Carry-over)
                  </div>
                  <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8.5, fontWeight: 700,
                    color: '#15803d', background: '#f0fdf4', border: '1px solid #86efac',
                    borderRadius: 6, padding: '2px 7px', whiteSpace: 'nowrap' }}>
                    ✓ jam {String(opsStartH).padStart(2,'0')}:00–{String(opsEndH).padStart(2,'0')}:00
                  </span>
                </div>

                <div style={{ marginBottom: 8, padding: '7px 12px', background: '#eff6ff',
                  border: '1px solid #bfdbfe', borderRadius: 8, fontFamily: "'Inter',sans-serif",
                  fontSize: 9, color: '#1d4ed8', lineHeight: 1.6 }}>
                  ℹ Volume yang masuk 24/7 mengikuti Jam Aktif Line (heatmap di atas) tidak langsung
                  diproses saat tiba — volume yang masuk di luar jam operasional agent ⏳ tertahan
                  sebagai backlog dan baru diproses FIFO ketika agent bertugas. Heatmap berikut
                  menampilkan volume yang <strong>benar-benar diproses</strong> tiap jam pada hari
                  operasional setelah redistribusi tsb — total volume terjaga
                  ({fmtVol(totalHandled)} ≈ {fmtVol(totalMonthly)}), hanya bergeser waktu prosesnya.
                </div>

                <div style={{ overflowX: 'auto', borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 9 }}>
                  <table style={{ borderCollapse: 'collapse', minWidth: 'max-content', tableLayout: 'fixed' }}>
                    <colgroup>
                      <col style={{ width: LW2 }} />
                      {dayData.map(d => <col key={d.day} style={{ width: CW2 }} />)}
                    </colgroup>
                    <thead>
                      <tr style={{ background: '#f3f4f6', borderBottom: '1px solid #e5e7eb' }}>
                        <th style={{ ...HDR2, width: LW2, textAlign: 'left', padding: '3px 6px',
                          color: '#6b7280', borderRight: '2px solid #e5e7eb' }}>
                          Date
                        </th>
                        {weeks2.map(w => {
                          const wDays = dayData.filter(d => weekOf2(d.day) === w);
                          return (
                            <th key={w} colSpan={wDays.length}
                              style={{ ...HDR2, color: '#374151', borderRight: '1px solid #d1d5db',
                                background: w % 2 === 0 ? '#eef2f7' : '#f3f4f6' }}>
                              W{w}
                            </th>
                          );
                        })}
                      </tr>
                      <tr style={{ background: '#f9fafb', borderBottom: '2px solid #e5e7eb' }}>
                        <th style={{ ...HDR2, textAlign: 'left', padding: '2px 6px', color: '#9ca3af',
                          borderRight: '2px solid #e5e7eb', fontSize: 7 }}>
                          {MONTH_LBL_ID[effectiveMonth-1].slice(0,3)}-{effectiveYear}
                        </th>
                        {dayData.map(({ day, dow, isOps }) => (
                          <th key={day} style={{ ...HDR2,
                            color: isOps ? '#374151' : '#d1d5db', fontWeight: isOps ? 700 : 500,
                            borderRight: weekOf2(day) !== weekOf2(day+1) ? '1px solid #d1d5db' : '1px solid #e5e7eb' }}>
                            {String(day).padStart(2,'0')}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: 24 }, (_, h) => {
                        const isInShift = h >= opsStartH && h < opsEndH;
                        const label = `${String(h).padStart(2,'0')}:00–${String(h+1).padStart(2,'0')}:00`;
                        return (
                          <tr key={h} style={{ borderBottom: '1px solid rgba(0,0,0,0.04)' }}>
                            <td style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 8.5,
                              padding: '0 6px', height: RH2, lineHeight: `${RH2}px`,
                              color: isInShift ? '#374151' : '#d1d5db', fontWeight: isInShift ? 500 : 400,
                              whiteSpace: 'nowrap', borderRight: '2px solid #e5e7eb',
                              background: isInShift ? '#fff' : '#f9fafb' }}>
                              {label}
                            </td>
                            {dayData.map(({ day, dow, isOps }, di) => {
                              const val = (isOps && isInShift) ? (handled[h]?.[di] ?? 0) : 0;
                              const { bg, fg } = heatBgH(val);
                              const nextDay2 = dayData[di+1]?.day;
                              const wBorder = (nextDay2 == null || weekOf2(day) !== weekOf2(nextDay2))
                                ? '1px solid #d1d5db' : '1px solid rgba(0,0,0,0.05)';
                              const cellBg = !isOps ? '#e5e7eb' : !isInShift ? '#efefef' : (val > 0 ? bg : '#f9fafb');
                              const cellFg = !isOps || !isInShift ? '#c9cacb' : (val > 0 ? fg : '#e5e7eb');
                              return (
                                <td key={di}
                                  title={!isOps
                                    ? `${day} ${MONTH_LBL_ID[effectiveMonth-1]} (${DOW_LBL_ID[dow]}) — hari libur agent`
                                    : !isInShift
                                      ? `${day} ${MONTH_LBL_ID[effectiveMonth-1]} (${DOW_LBL_ID[dow]}) ${String(h).padStart(2,'0')}:00 — di luar jam operasional agent`
                                      : `${day} ${MONTH_LBL_ID[effectiveMonth-1]} (${DOW_LBL_ID[dow]}) ${String(h).padStart(2,'0')}:00 — ${val} contact diproses (termasuk carry-over backlog)`}
                                  style={{ ...CELL2, background: cellBg, color: cellFg, borderRight: wBorder }}>
                                  {val > 0 ? val : ''}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div style={{ marginTop: 6, fontSize: 8, color: '#9ca3af',
                  fontFamily: "'Inter',sans-serif", lineHeight: 1.5 }}>
                  * Hasil simulasi <strong>backlog carry-over FIFO</strong> (representative-day profile,
                  diterapkan pada tiap hari operasional): Backlog(jam) = max(0, Backlog(jam-1) + Volume
                  Masuk(jam) − Kapasitas Agent(jam)). Profil ini juga menjadi basis perhitungan kebutuhan
                  agent pada tabel "HC Requirement Per Interval" di bawah, sehingga visualisasi & kalkulasi
                  tetap selaras dengan file export.
                </div>
              </div>
            );
          })()}

        </div>
      )}
    </div>
  );
}

// ── HC Requirement Heatmap ────────────────────────────────────────────────────
// Menampilkan kebutuhan HC per interval per hari sebagai tabel heatmap
// Baris = interval jam, Kolom = tanggal, Sel = agents needed
function HCRequirementHeatmap({ ch, p, c, calcMode, targetMonth, targetYear }) {
  const [open, setOpen] = React.useState(false);
  // Utilisasi lokal untuk kalkulasi FTE/Hari pada card ini — default 100% (bukan hardcode 85%)
  const [fteUtilPct, setFteUtilPct] = React.useState(100);
  if (!c || c.avgHourly == null) return null;

  const result = open ? calcIntervalHCMatrix({ ch, p, c, calcMode, targetMonth, targetYear, fteUtilPct }) : null;

  // hasData: CSV upload (data aktual interval) ATAU distribusi aktif
  const hasCsvUpload = !!(p?.volume?.parseRows?.length > 0);
  const hasDistrib   = !!(p?.distribution?.active);
  const shrinkBreak_ = p?.distribution?.shrinkBreak;
  const hasData      = hasCsvUpload || hasDistrib;

  // ── Export XLSM with Erlang C formulas ────────────────────────────────────
  function handleExportXLSM() {
    // Always compute the full result for export (regardless of open state)
    const expResult = calcIntervalHCMatrix({ ch, p, c, calcMode, targetMonth, targetYear, fteUtilPct });
    if (!expResult) {
      alert('Tidak ada data interval untuk diekspor. Upload CSV atau aktifkan Distribusi Traffic.');
      return;
    }

    const { hcMatrix, volMatrix, dailySummary, intervalLabels } = expResult;
    if (!hcMatrix || !volMatrix) return;

    // Build average-day volumes and HC per interval (24 hours)
    // Average across all ops days for a representative picture
    const opsDays = dailySummary.map((d, di) => ({ ...d, di })).filter(d => d.isOps);
    const nDays = Math.max(1, opsDays.length);

    const avgVolPerHour  = Array.from({ length: 24 }, (_, h) =>
      Math.round(opsDays.reduce((s, d) => s + (volMatrix[h]?.[d.di] ?? 0), 0) / nDays)
    );
    const avgHCPerHour   = Array.from({ length: 24 }, (_, h) =>
      Math.round(opsDays.reduce((s, d) => s + (hcMatrix[h]?.[d.di] ?? 0), 0) / nDays)
    );

    // Filter to ops hours only
    const AHT_sec_raw = c.AHT_sec ?? 300;
    const slPct       = +(p?.sla?.pct ?? 80) / 100;
    const slVal       = +(p?.sla?.value ?? 20);
    const slUnit      = p?.sla?.unit ?? 'detik';
    const thresh_sec  = slUnit.includes('jam') ? slVal * 3600 : slUnit.includes('menit') ? slVal * 60 : slVal;
    const shrinkPct   = +(p?.shrinkage ?? 25);
    const shrinkBreakInfo = buildShrinkPctByHourArray(p, c);
    const concur      = +(p?.concurrent ?? 1);
    // Chat/Async (Email, WA, Live Chat, Sosmed): dashboard membagi AHT dgn concurrency
    // sebelum dilempar ke Erlang C (lihat agentsForVol → AHT_eff_c). VBA HC_ErlangC
    // tidak punya parameter concurrency, jadi AHT efektif ini yg harus dikirim agar
    // hasil formula Excel = hasil yang ditampilkan di card/heatmap dashboard.
    const isChatCh    = ch.type === 'semi';
    const isAsyncCh   = ch.type === 'async';
    const AHT_sec     = (isChatCh || isAsyncCh) ? AHT_sec_raw / Math.max(1, concur) : AHT_sec_raw;
    // Pakai parameter Utilisasi lokal card ini agar FTE/Hari di file export
    // sama persis dengan yang ditampilkan pada heatmap (lihat calcIntervalHCMatrix).
    const utilPct     = fteUtilPct;

    // Collect ops hours that have data
    const opsHoursWithData = avgVolPerHour
      .map((vol, h) => ({ h, vol, hc: avgHCPerHour[h] }))
      .filter(x => x.vol > 0 || x.hc > 0);

    if (!opsHoursWithData.length) {
      alert('Volume interval tidak tersedia. Periksa data CSV atau distribusi traffic.');
      return;
    }

    const dateStr = expResult.effYear && expResult.effMonth
      ? `${expResult.effYear}-${String(expResult.effMonth).padStart(2,'0')}`
      : new Date().toISOString().slice(0, 7);

    // Determine ops start/end from actual data hours
    const opsStart = opsHoursWithData[0].h;
    const opsEnd   = opsHoursWithData[opsHoursWithData.length - 1].h + 1;

    // Use the export utility with pre-filled data
    // Import the function (we call via window or dynamic import to avoid circular deps)
    import('../../lib/erlangVBAExport').then(({ exportErlangCTemplate }) => {
      exportErlangCTemplate({
        channelName:      ch.label ?? 'Channel',
        intervalMin:      60, // hourly (matches hcMatrix resolution)
        opsStartHour:     opsStart,
        opsEndHour:       opsEnd,
        AHT_sec,
        targetSL:         slPct,
        threshold_sec:    thresh_sec,
        shrinkagePct:     shrinkPct,
        shrinkagePctByHour: shrinkBreakInfo.active ? shrinkBreakInfo.byHour : undefined,
        concurrent:       concur,
        utilization:      utilPct,
        staffedTimeHours: 9,
        date:             dateStr,
        prefilledVolumes: opsHoursWithData.map(x => x.vol),
        prefilledHC:      opsHoursWithData.map(x => x.hc),
      });
    });
  }

  // ── Export full HC interval result table (all days × ops hours) ─────────
  function handleExportHCResult() {
    const expResult = calcIntervalHCMatrix({ ch, p, c, calcMode, targetMonth, targetYear, fteUtilPct });
    if (!expResult) {
      alert('Tidak ada data interval untuk diekspor.');
      return;
    }
    const { hcMatrix, volMatrix, dailySummary, intervalLabels, opsStartH, opsEndH } = expResult;
    if (!hcMatrix || !volMatrix) return;

    // hcMatrix/volMatrix dari calcIntervalHCMatrix sudah merupakan matrix
    // ter-handle (termasuk antrian carry-over FIFO) saat backlog carry-over
    // aktif — sama persis dengan yang ditampilkan di heatmap card, sehingga
    // file export selaras dengan visualisasi.
    const exportVolMatrix = volMatrix;
    const exportHcMatrix  = hcMatrix;

    const AHT_sec_raw = c.AHT_sec ?? 300;
    const slPct      = +(p?.sla?.pct ?? 80) / 100;
    const slVal      = +(p?.sla?.value ?? 20);
    const slUnit     = p?.sla?.unit ?? 'detik';
    const thresh_sec = slUnit.includes('jam') ? slVal * 3600 : slUnit.includes('menit') ? slVal * 60 : slVal;
    const shrinkPct  = +(p?.shrinkage ?? 25);
    const shrinkBreakInfo = buildShrinkPctByHourArray(p, c);
    const concur     = +(p?.concurrent ?? 1);
    // Samakan dengan agentsForVol di dashboard: untuk Chat/Async, AHT efektif yang
    // dilempar ke Erlang C sudah dibagi concurrency — VBA HC_ErlangC tidak punya
    // parameter concurrency tersendiri, jadi nilai inilah yg harus dikirim ke Excel.
    const isChatCh   = ch.type === 'semi';
    const isAsyncCh  = ch.type === 'async';
    const AHT_sec    = (isChatCh || isAsyncCh) ? AHT_sec_raw / Math.max(1, concur) : AHT_sec_raw;
    // Pakai parameter Utilisasi lokal card ini agar FTE/Hari di file export
    // sama persis dengan yang ditampilkan pada heatmap (lihat calcIntervalHCMatrix).
    const utilPct    = fteUtilPct;

    const dateStr = expResult.effYear && expResult.effMonth
      ? `${expResult.effYear}-${String(expResult.effMonth).padStart(2, '0')}`
      : new Date().toISOString().slice(0, 7);

    import('../../lib/erlangVBAExport').then(({ exportHCIntervalResultXLSM }) => {
      exportHCIntervalResultXLSM({
        channelName:       ch.label ?? 'Channel',
        date:              dateStr,
        hcMatrix:          exportHcMatrix,
        volMatrix:         exportVolMatrix,
        dailySummary,
        opsStartHour:      opsStartH,
        opsEndHour:        opsEndH,
        intervalLabels:    intervalLabels ?? Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2,'0')}:00`),
        intervalMin:       60,
        AHT_sec,
        targetSL:          slPct,
        threshold_sec:     thresh_sec,
        shrinkagePct:      shrinkPct,
        shrinkagePctByHour: shrinkBreakInfo.active ? shrinkBreakInfo.byHour : undefined,
        utilization:       utilPct,
        staffedTimeHours:  9,
      });
    });
  }

  const fmtHC = v => v > 0 ? v : '';
  const DOW_ = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
  const MONTH_ = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

  // HC color scale (agents)
  const hcBg = (val, max) => {
    if (!val || val === 0) return { bg: '#f9fafb', fg: '#e5e7eb' };
    const r = val / Math.max(max, 1);
    if (r < 0.25) return { bg: `rgba(134,239,172,${0.3+r*3})`,   fg: '#166534' };
    if (r < 0.5)  return { bg: `rgba(253,224,71,${0.45+r*1.5})`, fg: '#713f12' };
    if (r < 0.75) return { bg: `rgba(251,146,60,${0.5+r})`,      fg: '#7c2d12' };
    return { bg: `rgba(239,68,68,${0.55+r*0.5})`, fg: '#fff' };
  };

  return (
    <div style={{ marginTop: 10 }}>
      <button onClick={() => setOpen(o => !o)}
        style={{ width: '100%', padding: '8px 12px',
          background: open ? `${ch.color}12` : `${ch.color}06`,
          border: `1px solid ${ch.color}25`, borderRadius: 9, cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 8,
          fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 700, color: ch.color,
          transition: 'all .15s' }}>
        <span style={{ fontSize: 14 }}>👥</span>
        <span>HC Requirement per Interval</span>
        {!hasData && (
          <span style={{ fontSize: 9, fontWeight: 500, color: '#9ca3af',
            background: '#f3f4f6', borderRadius: 5, padding: '1px 6px' }}>
            upload CSV atau aktifkan distribusi
          </span>
        )}
        {hasData && hasCsvUpload && (
          <span style={{ fontSize: 9, fontWeight: 600, color: '#0369a1',
            background: '#e0f2fe', borderRadius: 5, padding: '1px 7px',
            border: '1px solid #7dd3fc' }}>
            dari data CSV aktual
          </span>
        )}
        {hasData && !hasCsvUpload && hasDistrib && (
          <span style={{ fontSize: 9, fontWeight: 600, color: '#15803d',
            background: '#dcfce7', borderRadius: 5, padding: '1px 7px',
            border: '1px solid #86efac' }}>
            synthetic distribution
          </span>
        )}
        {hasData && shrinkBreak_?.active && (
          <span title={`Shrinkage dikonsentrasikan pada jam istirahat ${shrinkBreak_.start ?? '12:00'}–${shrinkBreak_.end ?? '13:00'} (rata-rata harian tetap = Target Shrinkage). Interval di luar jendela ini mendapat porsi shrinkage yang lebih kecil — HC per-interval lebih merefleksikan kondisi riil.`}
            style={{ fontSize: 9, fontWeight: 600, color: '#5b21b6',
              background: '#ede9fe', borderRadius: 5, padding: '1px 7px',
              border: '1px solid #ddd6fe' }}>
            ⏸ shrinkage @ {shrinkBreak_.start ?? '12:00'}–{shrinkBreak_.end ?? '13:00'}
          </span>
        )}
        <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          {hasData && calcMode === 'erlang' && (
            <span
              onClick={e => { e.stopPropagation(); handleExportHCResult(); }}
              title="Download tabel HC interval semua hari (heatmap) dengan formula =HC_ErlangC(...) di setiap cell"
              style={{
                fontSize: 9, fontWeight: 700, padding: '3px 9px', borderRadius: 6,
                background: '#0369a1', color: '#fff', border: '1px solid #075985',
                cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: "'Inter',sans-serif",
              }}>
              ↓ HC Overall (.xlsm)
            </span>
          )}
          {hasData && calcMode === 'erlang' && (
            <span
              onClick={e => { e.stopPropagation(); handleExportXLSM(); }}
              title="Export volume interval + HC requirement dengan formula =HC_ErlangC(...) aktif di setiap cell"
              style={{
                fontSize: 9, fontWeight: 700, padding: '3px 9px', borderRadius: 6,
                background: '#059669', color: '#fff', border: '1px solid #047857',
                cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: "'Inter',sans-serif",
              }}>
              ↓ Export .xlsm Erlang C
            </span>
          )}
          <span style={{ fontSize: 12 }}>{open ? '▲' : '▼'}</span>
        </span>
      </button>

      {open && !hasData && (
        <div style={{ marginTop: 6, padding: '12px 14px', background: '#fffbeb',
          border: '1px solid #fde68a', borderRadius: 10,
          fontFamily: "'Inter',sans-serif", fontSize: 10, color: '#92400e', lineHeight: 1.6 }}>
          ⚡ Upload <strong>CSV interval aktual</strong> (direkomendasikan) atau aktifkan
          <strong> Distribusi Traffic Harian</strong> di Step "Isi Parameter" untuk melihat
          HC requirement per interval. Tanpa salah satu sumber data ini, sistem menggunakan
          pendekatan rata-rata (kurang akurat untuk perencanaan staffing).
        </div>
      )}

      {open && hasData && !result && (
        <div style={{ marginTop: 6, padding: '12px 14px', background: '#f9fafb',
          border: '1px solid #e5e7eb', borderRadius: 10, textAlign: 'center',
          fontFamily: "'Inter',sans-serif", fontSize: 11, color: '#9ca3af' }}>
          Menghitung HC matrix...
        </div>
      )}

      {open && result && (() => {
        const { hcMatrix, dailySummary, maxAgents, overallPeakH,
                effMonth, effYear, intervalLabels, ftePerDayArr,
                backlogActive, backlogEval } = result;

        // CW disamakan dengan heatmap "Forecast Call" / Volume Distribution Preview
        // (CW=32) agar kolom tanggal antar-card presisi sejajar untuk rentang yang sama
        const CW = 32; const LW = 80; const RH = 17;
        const HDR = { fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 700,
          textAlign: 'center', padding: '2px 1px', whiteSpace: 'nowrap' };
        const CELL = { fontFamily: "'JetBrains Mono',monospace", fontSize: 9,
          textAlign: 'center', padding: '1px', height: RH, lineHeight: `${RH}px`,
          borderRight: '1px solid rgba(0,0,0,0.04)', cursor: 'default' };

        // ISO 8601 week (Senin–Minggu) — disamakan dengan heatmap "Forecast Call"
        // / Volume Distribution Preview agar label W# & garis pemisah minggu identik
        // antar-card untuk rentang tanggal yang sama (bukan ceil(day/7) yang bisa
        // membuat minggu tampak mulai dari hari acak seperti Jumat).
        const weekOfDay = (day) => getISOWeek(new Date(effYear, effMonth - 1, day));
        const weeks = [...new Set(dailySummary.map(d => weekOfDay(d.day)))];
        const maxFte = Math.max(...ftePerDayArr.filter(v => v > 0), 1);

        return (
          <div style={{ marginTop: 6, padding: '12px 14px', background: '#fff',
            border: `1px solid ${ch.color}20`, borderRadius: 10, animation: 'fadeUp .2s ease' }}>

            {/* Utilisasi — parameter lokal untuk kalkulasi FTE/Hari pada heatmap ini */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10,
              padding: '6px 10px', background: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: 8 }}>
              <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 9, fontWeight: 700,
                color: '#7c3aed', textTransform: 'uppercase', letterSpacing: '.04em' }}>
                Utilisasi (untuk FTE/Hari)
              </span>
              <CompactNumInput
                value={fteUtilPct} min={1} max={100} step={1} unit="%"
                onChange={v => setFteUtilPct(Math.min(100, Math.max(1, Math.round(v))))} />
              <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: '#9ca3af' }}>
                default 100% — turunkan jika ingin FTE/Hari memperhitungkan buffer utilisasi tambahan
              </span>
            </div>

            {/* Summary chips */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              {[
                { label: 'Peak Concurrent',  val: `${Math.max(...hcMatrix.flat())} agt`,  color: '#b91c1c' },
                { label: `Peak Interval`,    val: intervalLabels[overallPeakH]?.split('–')[0], color: ch.color },
                { label: 'Avg HC/Interval',  val: `${(hcMatrix.flat().filter(v=>v>0).reduce((s,v)=>s+v,0)/Math.max(1,hcMatrix.flat().filter(v=>v>0).length)).toFixed(1)} agt`, color: '#6b7280' },
                { label: 'Max FTE/Hari',     val: `${maxFte} FTE`, color: '#7c3aed' },
              ].map(k => (
                <div key={k.label} style={{ background: '#f9fafb', border: '1px solid #e5e7eb',
                  borderRadius: 8, padding: '4px 10px', textAlign: 'center' }}>
                  <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 12,
                    fontWeight: 800, color: k.color }}>{k.val}</div>
                  <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 8,
                    color: '#9ca3af', marginTop: 1 }}>{k.label}</div>
                </div>
              ))}
            </div>

            {/* Backlog Carry-over panel — async/semi channel dengan line 24 jam
                non-stop tetapi jam shift agent terbatas (lihat penjelasan di
                catatan kaki). Otomatis aktif saat TAT berbasis jam/hari. */}
            {backlogActive && backlogEval && (() => {
              const be = backlogEval;
              const maxBacklogVal = Math.max(...be.backlogEnd, 1);
              const tatLabel = be.tatHours >= 24
                ? `${(be.tatHours/24).toFixed(1)} hari` : `${be.tatHours.toFixed(1)} jam`;
              const labelCell = { fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 700,
                padding: '1px 6px', whiteSpace: 'nowrap', borderRight: '2px solid #fde68a',
                background: '#fffbeb', position: 'sticky', left: 0 };
              const miniCell = { fontFamily: "'JetBrains Mono',monospace", fontSize: 8,
                textAlign: 'center', padding: '1px 3px', minWidth: 22,
                borderRight: '1px solid rgba(0,0,0,0.04)' };
              return (
                <div style={{ marginBottom: 10, padding: '10px 12px', background: '#fffbeb',
                  border: '1px solid #fde68a', borderRadius: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13 }}>🔄</span>
                    <strong style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, color: '#92400e' }}>
                      Simulasi Backlog Carry-over Aktif
                    </strong>
                    <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, color: '#b45309' }}>
                      — line menangkap volume 24 jam non-stop sementara agent hanya bertugas
                      pukul {String(be.opsStartH).padStart(2,'0')}:00–{String((be.opsStartH + (be.agentsByHour24.filter(a=>a>0).length || 0)) % 24).padStart(2,'0')}:00 (TAT {tatLabel})
                    </span>
                  </div>

                  {/* Status chips */}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                    {[
                      { label: 'Throughput Harian', val: be.throughputOk ? 'Tercukupi ✓' : 'Kurang ✗', color: be.throughputOk ? '#15803d' : '#b91c1c' },
                      { label: 'Backlog Tertua vs TAT', val: `${be.maxAge.toFixed(1)} jam / ${tatLabel}`, color: be.tatOk ? '#15803d' : '#b91c1c' },
                      { label: 'Status TAT', val: be.tatOk ? 'Terpenuhi ✓' : 'Berisiko ✗', color: be.tatOk ? '#15803d' : '#b91c1c' },
                      { label: 'Loading Factor Jam Buka', val: `${be.loadingFactor}× (${be.openingWindow} jam pertama)`, color: '#7c3aed' },
                    ].map(k => (
                      <div key={k.label} style={{ background: '#fff', border: '1px solid #fde68a',
                        borderRadius: 6, padding: '3px 9px', textAlign: 'center' }}>
                        <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11, fontWeight: 800, color: k.color }}>{k.val}</div>
                        <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 7, color: '#9ca3af', marginTop: 1 }}>{k.label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Kurva 24 jam: arrivals, agent on-duty, backlog level, usia backlog tertua */}
                  <div style={{ overflowX: 'auto', borderRadius: 6, border: '1px solid #fde68a' }}>
                    <table style={{ borderCollapse: 'collapse', minWidth: 'max-content' }}>
                      <tbody>
                        <tr style={{ background: '#fef3c7' }}>
                          <td style={{ ...labelCell, color: '#92400e' }}>Jam</td>
                          {Array.from({ length: 24 }, (_, h) => (
                            <td key={h} style={{ ...miniCell, fontWeight: 700, color: '#92400e' }}>{String(h).padStart(2,'0')}</td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ ...labelCell, color: '#b45309' }}>Arrivals</td>
                          {be.arrivals24.map((v, h) => (
                            <td key={h} style={{ ...miniCell, color: '#b45309' }}>{Math.round(v) || ''}</td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ ...labelCell, color: '#15803d' }}>Agent On-duty</td>
                          {be.agentsByHour24.map((v, h) => (
                            <td key={h} style={{ ...miniCell, color: '#15803d', fontWeight: v > 0 ? 700 : 400 }}>{v || ''}</td>
                          ))}
                        </tr>
                        <tr>
                          <td style={{ ...labelCell, color: '#b91c1c' }}>Backlog</td>
                          {be.backlogEnd.map((v, h) => {
                            const r  = v / maxBacklogVal;
                            const bg = v <= 0 ? 'transparent' : `rgba(239,68,68,${(0.12 + 0.6 * r).toFixed(2)})`;
                            return (
                              <td key={h} title={`Backlog tersisa pukul ${String(h).padStart(2,'0')}:00 — ${Math.round(v)} kontak`}
                                style={{ ...miniCell, background: bg, fontWeight: v > 0 ? 700 : 400,
                                  color: v > 0 ? '#7f1d1d' : '#d1d5db' }}>
                                {Math.round(v) || ''}
                              </td>
                            );
                          })}
                        </tr>
                        <tr style={{ borderTop: '1px solid #fde68a' }}>
                          <td style={{ ...labelCell, color: '#374151' }}>Usia Tertua (jam)</td>
                          {be.oldestAge.map((v, h) => {
                            const risk = v > be.tatHours;
                            return (
                              <td key={h} style={{ ...miniCell, color: risk ? '#b91c1c' : '#6b7280',
                                fontWeight: risk ? 800 : 400, background: risk ? 'rgba(239,68,68,0.1)' : 'transparent' }}>
                                {v > 0 ? v : ''}
                              </td>
                            );
                          })}
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div style={{ fontSize: 8, color: '#92400e', fontFamily: "'Inter',sans-serif", marginTop: 6, lineHeight: 1.5 }}>
                    * Model carry-over (berbeda dari Erlang C yang menghitung tiap interval independen):
                    {' '}<strong>Backlog(jam) = max(0, Backlog(jam-1) + Arrivals(jam) − Kapasitas(jam))</strong>,
                    {' '}Kapasitas = Agent on-duty × (3600 ÷ AHT efektif) × Okupansi target. Volume yang masuk
                    di luar jam shift tetap tertangkap line dan menumpuk sebagai backlog yang harus
                    dituntaskan agent saat shift dibuka, dalam batas waktu TAT ({tatLabel}).
                    {!be.tatOk && (
                      <><br/>⚠ <strong>Backlog overnight berisiko melewati TAT.</strong> Rekomendasi: terapkan
                      loading factor ≈ <strong>{be.loadingFactor}×</strong> staffing normal pada {be.openingWindow} jam
                      pertama shift (pukul {String(be.opsStartH).padStart(2,'0')}:00–{String((be.opsStartH + be.openingWindow) % 24).padStart(2,'0')}:00)
                      untuk menuntaskan backlog yang menumpuk semalaman.</>
                    )}
                    {!be.throughputOk && (
                      <><br/>⚠ <strong>Total kapasitas harian saat ini lebih kecil dari total volume harian</strong> —
                      backlog akan terus bertambah dari hari ke hari (tidak stabil). Tambah jumlah agent atau jam shift.</>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Heatmap table */}
            <div style={{ overflowX: 'auto', borderRadius: 8, border: '1px solid #e5e7eb',
              marginBottom: 10 }}>
              <table style={{ borderCollapse: 'collapse', minWidth: 'max-content', tableLayout: 'fixed' }}>
                <colgroup>
                  <col style={{ width: LW }} />
                  {dailySummary.map(d => <col key={d.day} style={{ width: CW }} />)}
                </colgroup>
                <thead>
                  {/* Week groups */}
                  <tr style={{ background: '#f3f4f6', borderBottom: '1px solid #e5e7eb' }}>
                    <th style={{ ...HDR, textAlign: 'left', padding: '3px 6px',
                      color: '#374151', borderRight: '2px solid #e5e7eb', width: LW, fontSize: 9 }}>
                      👥 HC / Interval
                    </th>
                    {weeks.map(w => {
                      const wDays = dailySummary.filter(d => weekOfDay(d.day) === w);
                      return (
                        <th key={w} colSpan={wDays.length}
                          style={{ ...HDR, borderRight: '1px solid #d1d5db',
                            background: w%2===0 ? '#eef2f7' : '#f3f4f6', color: '#374151' }}>
                          W{w}
                        </th>
                      );
                    })}
                  </tr>
                  {/* DOW */}
                  <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                    <th style={{ ...HDR, textAlign: 'left', padding: '2px 6px',
                      color: '#9ca3af', borderRight: '2px solid #e5e7eb', fontSize: 8 }}>Interval</th>
                    {dailySummary.map(({ day, dow, isOps }) => (
                      <th key={day} style={{ ...HDR,
                        color: !isOps ? '#e5e7eb' : '#6b7280',
                        borderRight: '1px solid #e5e7eb', fontSize: 8 }}>
                        {DOW_[dow]}
                      </th>
                    ))}
                  </tr>
                  {/* Dates */}
                  <tr style={{ background: '#f9fafb', borderBottom: '2px solid #e5e7eb' }}>
                    <th style={{ ...HDR, textAlign: 'left', padding: '2px 6px',
                      color: '#9ca3af', borderRight: '2px solid #e5e7eb', fontSize: 7 }}>
                      {MONTH_[effMonth-1]}-{effYear}
                    </th>
                    {dailySummary.map(({ day, isOps }) => (
                      <th key={day} style={{ ...HDR, color: isOps ? '#374151' : '#d1d5db',
                        fontWeight: 700, borderRight: weekOfDay(day) !== weekOfDay(day+1)
                          ? '1px solid #d1d5db' : '1px solid #e5e7eb' }}>
                        {String(day).padStart(2,'0')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {hcMatrix.map((row, h) => {
                    const anyVal = row.some(v => v > 0);
                    const isPeakRow = h === overallPeakH;
                    return (
                      <tr key={h} style={{
                        background: isPeakRow ? `${ch.color}06` : undefined,
                        borderBottom: '1px solid rgba(0,0,0,0.03)' }}>
                        {/* Interval label */}
                        <td style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 8,
                          padding: '0 6px', height: RH, lineHeight: `${RH}px`,
                          color: anyVal ? (isPeakRow ? ch.color : '#374151') : '#d1d5db',
                          fontWeight: isPeakRow ? 700 : 400, whiteSpace: 'nowrap',
                          borderRight: '2px solid #e5e7eb',
                          background: isPeakRow ? `${ch.color}10` : '#fff' }}>
                          {intervalLabels[h]}
                        </td>
                        {row.map((val, di) => {
                          const { bg, fg } = hcBg(val, maxAgents);
                          const nextDay = dailySummary[di+1]?.day;
                          const wBorder = (nextDay == null || weekOfDay(dailySummary[di]?.day) !== weekOfDay(nextDay))
                            ? '1px solid #d1d5db' : '1px solid rgba(0,0,0,0.04)';
                          return (
                            <td key={di}
                              title={`${dailySummary[di]?.day} ${MONTH_[effMonth-1]} ${intervalLabels[h]} — ${val || 0} agents`}
                              style={{ ...CELL, background: val > 0 ? bg : '#f9fafb',
                                color: val > 0 ? fg : '#e5e7eb', borderRight: wBorder }}>
                              {fmtHC(val)}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  {/* Peak per day */}
                  <tr style={{ background: '#f3f4f6', borderTop: '2px solid #e5e7eb' }}>
                    <td style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 800,
                      padding: '3px 6px', color: '#374151', borderRight: '2px solid #e5e7eb',
                      height: RH, lineHeight: `${RH}px` }}>
                      Peak/Hari
                    </td>
                    {dailySummary.map((d, di) => (
                      <td key={di} style={{ ...CELL, fontWeight: 800,
                        color: d.isOps ? ch.color : '#e5e7eb',
                        background: d.isOps ? `${ch.color}08` : '#f9fafb' }}>
                        {d.peakAgents || ''}
                      </td>
                    ))}
                  </tr>
                  {/* FTE per day */}
                  <tr style={{ background: '#f9fafb', borderTop: '1px solid #e5e7eb' }}>
                    <td style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 800,
                      padding: '3px 6px', color: '#7c3aed', borderRight: '2px solid #e5e7eb',
                      height: RH, lineHeight: `${RH}px` }}>
                      FTE/Hari
                    </td>
                    {dailySummary.map((d, di) => {
                      const fte = ftePerDayArr[di] ?? 0;
                      return (
                        <td key={di} style={{ ...CELL, fontWeight: 700,
                          color: d.isOps && fte > 0 ? '#7c3aed' : '#e5e7eb',
                          background: 'transparent' }}>
                          {d.isOps && fte > 0 ? fte : ''}
                        </td>
                      );
                    })}
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Legend */}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 8,
              fontFamily: "'Inter',sans-serif", fontSize: 8, color: '#6b7280', flexWrap: 'wrap' }}>
              <span>Rendah</span>
              {['rgba(134,239,172,0.6)','rgba(253,224,71,0.7)','rgba(251,146,60,0.8)','rgba(239,68,68,0.9)'].map((bg,i) => (
                <div key={i} style={{ width: 14, height: 12, background: bg, borderRadius: 2 }} />
              ))}
              <span>Tinggi (peak concurrent agents)</span>
            </div>
            <div style={{ fontSize: 8, color: '#9ca3af', fontFamily: "'Inter',sans-serif" }}>
              * HC dihitung menggunakan {calcMode === 'erlang' ? 'Erlang C' : 'Workload Model'} per interval jam.
              FTE/Hari = Σ(agents per jam) ÷ jam kerja per agen ÷ Utilisasi% (lihat parameter di atas, default 100%).
              Angka ini adalah basis yang lebih akurat untuk Monthly HC Requirement.
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function ResultStep({ activeList, params, onBack, calcMode = 'erlang', setCalcMode, focusChannelId }) {
  const now = new Date();
  const [rosterCfg, setRosterCfg] = useState({ cutiDays: 1, holidays: 0 });
  const [formulaOpen, setFormulaOpen] = useState(false); // expand/collapse Metode Perhitungan

  // Auto-scroll ke channel yang sedang diedit di Step 1
  React.useEffect(() => {
    if (!focusChannelId) return;
    const timer = setTimeout(() => {
      const el = document.getElementById(`result-ch-${focusChannelId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 200);
    return () => clearTimeout(timer);
  }, [focusChannelId]);

  // Auto-init targetYear/Month dari data volume channel pertama yang aktif
  // agar Step 2 langsung menampilkan bulan yang sesuai dengan input user di Step 1
  const [targetYear,  setTargetYear]  = useState(() => {
    for (const ch of activeList) {
      const pmy = getPlanningMonthYear(params[ch.id]);
      if (pmy) return pmy.year;
    }
    return now.getFullYear();
  });
  const [targetMonth, setTargetMonth] = useState(() => {
    for (const ch of activeList) {
      const pmy = getPlanningMonthYear(params[ch.id]);
      if (pmy) return pmy.month;
    }
    return now.getMonth() + 1;
  });
  // Per-month overrides: { "[chId]_[monthKey]": { holidays, cutiDays } }
  const [monthOverrides, setMonthOverrides] = useState({});

  function getMonthRoster(chId, monthKey) {
    const ov = monthOverrides[`${chId}_${monthKey}`] ?? {};
    return {
      cutiDays: ov.cutiDays  ?? rosterCfg.cutiDays,
      holidays: ov.holidays  ?? rosterCfg.holidays,
    };
  }
  function setMonthParam(chId, monthKey, field, value) {
    setMonthOverrides(prev => ({
      ...prev,
      [`${chId}_${monthKey}`]: { ...(prev[`${chId}_${monthKey}`] ?? {}), [field]: Math.max(0, +value) }
    }));
  }

  const results = useMemo(() => {
    return activeList.map(ch => {
      const calc = calcChannel(ch, params[ch.id] ?? {}, rosterCfg, targetYear, targetMonth, calcMode);
      const hcIntervalResult = calc
        ? calcIntervalHCMatrix({ ch, p: params[ch.id] ?? {}, c: calc, calcMode, targetMonth, targetYear })
        : null;
      return { ch, calc, hcIntervalResult };
    });
  }, [activeList, params, rosterCfg, targetYear, targetMonth, calcMode]);

  const totalRec   = results.reduce((s, r) => s + (r.calc?.recommendedHC ?? 0), 0);
  const totalExist = results.reduce((s, r) => s + (r.calc?.existingHC ?? 0), 0);
  const totalGap   = totalRec - totalExist;

  // ── Multi-month forecast: hitung HC per bulan dari volume forecast ──
  // Helper: ambil forecast months dari channel (histMonths atau uploadedMonths dari CSV)
  const getForecastMonths = (chId) => {
    const v = params[chId]?.volume;
    if (v?.histMonths?.length    >= 1) return v.histMonths;
    if (v?.uploadedMonths?.length >= 1) return v.uploadedMonths;
    return [];
  };

  const allMonthsResults = useMemo(() => {
    const allKeys = new Set();
    activeList.forEach(ch => {
      getForecastMonths(ch.id).forEach(m => allKeys.add(m.key));
    });
    if (allKeys.size < 1) return null;
    const sortedKeys = [...allKeys].sort();
    return sortedKeys.map(key => {
      const [y, mo] = key.split('-').map(Number);
      const label = `${MONTH_SHORT[mo-1]} ${y}`;
      const dim   = new Date(y, mo, 0).getDate();
      const chs   = activeList.map(ch => {
        const vol        = getForecastMonths(ch.id).find(m => m.key === key)?.volume ?? null;
        const monthRoster = { ...rosterCfg, ...getMonthRoster(ch.id, key) };
        const calc = vol != null ? calcChannelForMonth(ch, params[ch.id] ?? {}, monthRoster, y, mo, vol, calcMode) : null;
        return { ch, vol, calc };
      });
      const totalRecMo = chs.reduce((s, r) => s + (r.calc?.recommendedHC ?? 0), 0);
      const totalFteMo = chs.reduce((s, r) => s + (r.calc?.ftePerDay      ?? 0), 0);
      return { key, y, mo, label, dim, chs, totalRec: totalRecMo, totalFte: totalFteMo };
    });
  }, [activeList, params, rosterCfg, monthOverrides, calcMode]);

  // hasMultiMonth: true jika ada data per-bulan (≥1 bulan dari CSV atau ≥2 bulan dari input manual)
  const hasMultiMonth = (allMonthsResults?.length ?? 0) >= 1;

  // ── Blending data untuk Schedule Simulator ─────────────────
  const blendingData = useMemo(() => {
    const vr = results.filter(r => r.calc);
    if (vr.length < 2) return null;

    // Gunakan allMonthsResults (bulan aktual dari CSV) bila tersedia — sinkron dgn channel card.
    // Tiap channel dicari dari bulan TERBARU yang punya data valid (tiap channel bisa beda bulan).
    const getCalc = (chId) => {
      if (allMonthsResults?.length >= 1) {
        for (let i = allMonthsResults.length - 1; i >= 0; i--) {
          const mc = allMonthsResults[i].chs?.find(c => c.ch.id === chId)?.calc;
          if (mc) return mc;
        }
      }
      return vr.find(r => r.ch.id === chId)?.calc ?? null;
    };

    const voiceGroup   = vr.filter(r => r.ch.type === 'realtime' && r.ch.id !== 'outbound');
    const concurrGroup = vr.filter(r => r.ch.type === 'semi');
    const asyncGroup   = vr.filter(r => r.ch.type === 'async');
    const asyncHCInd   = asyncGroup.reduce((s,r)=>s+(getCalc(r.ch.id)?.recommendedHC??0),0);
    const asyncWorkPerH= asyncGroup.reduce((s,r)=>s+(getCalc(r.ch.id)?.A??r.calc.A??0),0);
    const voiceHC      = voiceGroup.reduce((s,r)=>s+(getCalc(r.ch.id)?.recommendedHC??0),0);
    const hcConcInd    = concurrGroup.reduce((s,r)=>s+(getCalc(r.ch.id)?.recommendedHC??0),0);
    const rawConcInd   = concurrGroup.reduce((s,r)=>s+(getCalc(r.ch.id)?.rawAgents??r.calc.rawAgents??0),0);
    const A_conc       = concurrGroup.reduce((s,r)=>s+(getCalc(r.ch.id)?.A??r.calc.A??0),0);
    // Slots blending
    const totalSlotsBlend = concurrGroup.reduce((s,r) => {
      const A=r.calc.A??0, aht=r.calc.AHT_sec??240;
      const sl=+(params[r.ch.id]?.sla?.pct??80)/100;
      const p=params[r.ch.id]?.sla??{}, v=+(p.value??60), u=p.unit??'detik';
      const thr=u.includes('jam')?v*3600:u.includes('menit')?v*60:v;
      return s+(A>0?findN(A,aht,thr,sl):0);
    },0);
    const maxConc    = concurrGroup.length>0?Math.max(...concurrGroup.map(r=>+(params[r.ch.id]?.concurrent??1))):1;
    const rawBlend   = concurrGroup.length>0?Math.ceil(totalSlotsBlend/Math.max(1,maxConc)):0;
    const savingsRatio=rawConcInd>0?Math.max(0,1-rawBlend/rawConcInd):0;
    const hcBlendFinal=Math.ceil(hcConcInd*(1-savingsRatio));
    // Dominant concurrent channel
    const domCh = concurrGroup.length>0?concurrGroup.reduce((a,b)=>(a.calc.A??0)>=(b.calc.A??0)?a:b):null;
    // Async HC per skenario
    const calcAsyncAbsorp = (fte, A, rawN, asyncWork) => {
      const occ=rawN>0?Math.min(0.9,A/rawN):0;
      const idle=Math.max(0,0.85-occ);
      return Math.min(asyncWork, fte*idle);
    };
    const sampleRF   = vr[0]?.calc?.rosterFactor??1.4;
    const voiceFTE   = voiceGroup.reduce((s,r)=>s+(r.calc.ftePerDay??0),0);
    const voiceA     = voiceGroup.reduce((s,r)=>s+(r.calc.A??0),0);
    const voiceRaw   = voiceGroup.reduce((s,r)=>s+(r.calc.rawAgents??0),0);
    const absVoice   = calcAsyncAbsorp(voiceFTE, voiceA, voiceRaw, asyncWorkPerH);
    const absConc    = calcAsyncAbsorp(hcBlendFinal>0?Math.round(hcBlendFinal/(domCh?.calc?.rosterFactor??sampleRF)):0, A_conc, rawBlend, asyncWorkPerH);
    const asyncRatioVoice = asyncWorkPerH>0?Math.max(0,asyncWorkPerH-absVoice)/asyncWorkPerH:1;
    const asyncRatioConc  = asyncWorkPerH>0?Math.max(0,asyncWorkPerH-absConc)/asyncWorkPerH:1;
    const asyncRatioFull  = asyncWorkPerH>0?Math.max(0,asyncWorkPerH-absVoice-absConc)/asyncWorkPerH:1;
    // HC per async channel per skenario
    const asyncHCPerCh = (ratio) => asyncGroup.map(r => ({
      ch: r.ch, hc: Math.max(0, Math.ceil((r.calc.recommendedHC??0)*ratio)),
    }));
    return {
      voiceGroup, concurrGroup, asyncGroup,
      hcBlendFinal, rawBlend, rawConcInd, savingsRatio, domCh,
      sc1AsyncHC: asyncHCPerCh(asyncRatioVoice),   // phone idle absorbs
      sc2AsyncHC: asyncHCPerCh(asyncRatioConc),    // digital idle absorbs
      sc3AsyncHC: asyncHCPerCh(asyncRatioFull),    // both absorb
    };
  }, [results, params, allMonthsResults]);

  // Min / avg / max across months (for summary KPI chips)
  const mmRecVals = hasMultiMonth ? allMonthsResults.map(r => r.totalRec).filter(v=>v>0) : [];
  const mmFteVals = hasMultiMonth ? allMonthsResults.map(r => r.totalFte).filter(v=>v>0) : [];
  const mmMinRec  = mmRecVals.length ? Math.min(...mmRecVals) : 0;
  const mmMaxRec  = mmRecVals.length ? Math.max(...mmRecVals) : 0;
  const mmAvgRec  = mmRecVals.length ? +(mmRecVals.reduce((s,v)=>s+v,0)/mmRecVals.length).toFixed(1) : 0;

  const fmtN  = n => n?.toLocaleString("id-ID") ?? "—";
  const fmtP  = n => n != null ? n.toFixed(1) + "%" : "—";

  function exportCSV() {
    exportAllXLS({ results, totalRec, totalExist, totalGap, calcMode });
  }

  return (
    <div style={{ animation: "fadeUp .35s ease" }}>
      <div className="fc-pg-head">
        <h1>Hasil Kalkulasi Kebutuhan HC</h1>
        <p>
          {calcMode === 'erlang'
            ? "Kebutuhan headcount per channel dihitung menggunakan Erlang C (real-time) dan Workload Model (async)."
            : "Kebutuhan headcount per channel dihitung menggunakan Workload Model (Simple Workload) — FTE = ⌈A ÷ (MaxOccupancy × Concurrency)⌉."}
        </p>
      </div>

      {/* ── Mode Algoritma Toggle ── */}
      {setCalcMode && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18, padding: "10px 14px", background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 700, color: "#374151", whiteSpace: "nowrap" }}>
            Mode Algoritma
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {[
              { id: 'erlang',       label: 'Erlang C',            desc: 'Antrian stokastik — akurat untuk real-time (Voice, Chat)' },
              { id: 'mathematical', label: 'Workload Model', desc: 'Simple Workload — FTE = A ÷ (Occ × Conc), cepat & transparan' },
            ].map(opt => (
              <button
                key={opt.id}
                onClick={() => setCalcMode(opt.id)}
                title={opt.desc}
                style={{
                  padding: "5px 14px",
                  borderRadius: 8,
                  border: "1.5px solid",
                  borderColor: calcMode === opt.id ? "#D1102B" : "#d1d5db",
                  background: calcMode === opt.id ? "#D1102B" : "#fff",
                  color: calcMode === opt.id ? "#fff" : "#374151",
                  fontFamily: "'Inter',sans-serif",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all .15s",
                }}
              >
                {opt.label}
                {calcMode === opt.id && <span style={{ marginLeft: 6, fontSize: 9, fontWeight: 400, opacity: 0.85 }}>aktif</span>}
              </button>
            ))}
          </div>
          <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, color: "#6b7280", lineHeight: 1.5 }}>
            {calcMode === 'erlang'
              ? "Erlang C memperhitungkan teori antrian — cocok saat ada SL/ASA target ketat."
              : "Matematika sederhana: FTE proporsional terhadap beban kerja dan occupancy target. SL tidak dihitung."}
          </div>
        </div>
      )}

      {/* Roster Config — hidden, state tetap tersedia untuk kalkulasi */}
      <div style={{ display: "none" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-end" }}>
          <div style={{ fontFamily: "Manrope,sans-serif", fontSize: 11, fontWeight: 700, color: "#D1102B", alignSelf: "flex-start", paddingTop: 4, minWidth: 110 }}>
            ROSTER CONFIG
            <div style={{ fontSize: 10, color: "#9ca3af", fontWeight: 500, marginTop: 2 }}>per agen per bulan</div>
          </div>

          {/* Bulan & Tahun Target — untuk hari efektif aktual */}
          <div>
            <div style={{ fontFamily: "Manrope,sans-serif", fontSize: 11, fontWeight: 600, color: "#374151", marginBottom: 4 }}>
              Bulan Kalkulasi
              <span style={{ fontSize: 9, color: "#9ca3af", marginLeft: 6 }}>untuk hari kalender aktual</span>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <select value={targetMonth} onChange={e => setTargetMonth(+e.target.value)}
                style={{ ...inpStyle, width: 120 }}>
                {['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'].map((m,i) => (
                  <option key={i+1} value={i+1}>{m}</option>
                ))}
              </select>
              <input type="number" min={2020} max={2035} value={targetYear}
                onChange={e => setTargetYear(+e.target.value)}
                style={{ ...inpStyle, width: 76 }} />
            </div>
          </div>

          {[
            { label: "Cuti Tahunan ÷ 12",   key: "cutiDays", max: 20, note: "hari/bulan" },
            { label: "Libur Nasional",        key: "holidays", max: 20, note: "hari/bulan" },
          ].map(f => (
            <div key={f.key}>
              <div style={{ fontFamily: "Manrope,sans-serif", fontSize: 11, fontWeight: 600, color: "#374151", marginBottom: 4 }}>{f.label}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <input type="number" min={0} max={f.max} value={rosterCfg[f.key]}
                  onChange={e => setRosterCfg(p => ({ ...p, [f.key]: +e.target.value }))}
                  style={{ ...inpStyle, width: 56, textAlign: "right" }} />
                <span style={{ fontSize: 10, color: "#9ca3af" }}>{f.note}</span>
              </div>
            </div>
          ))}

          {/* Live computed summary */}
          {(() => {
            const sampleCalc = results[0]?.calc;
            const dimActual = new Date(targetYear, targetMonth, 0).getDate();
            const ops  = sampleCalc?.opsDaysMonth ?? Math.round((5/7)*dimActual);
            const eff  = sampleCalc?.effectiveDays ?? Math.max(1, ops - (rosterCfg.cutiDays||0) - (rosterCfg.holidays||0));
            const rf   = sampleCalc?.rosterFactor  ?? +(ops/eff).toFixed(3);
            return (
              <div style={{ display: "flex", gap: 10, marginLeft: "auto", flexWrap: "wrap" }}>
                {[
                  { label: "Hari Kalender",      val: dimActual,         color: "#374151" },
                  { label: "Hari Ops/Bulan",     val: ops,               color: "#374151" },
                  { label: "Cuti + Libnas",       val: (rosterCfg.cutiDays||0) + (rosterCfg.holidays||0), color: "#b45309" },
                  { label: "Hari Efektif/Agen",   val: eff,               color: "#15803d" },
                  { label: "Roster Factor",        val: `×${rf.toFixed(2)}`, color: "#D1102B" },
                  { label: "HC Weekly",  val: sampleCalc?.recommendedHC_weekly  ?? '—', color: sampleCalc?.bindingConstraint==='weekly'?'#D1102B':'#9ca3af' },
                  { label: "HC Monthly", val: sampleCalc?.recommendedHC_monthly ?? '—', color: sampleCalc?.bindingConstraint==='monthly'?'#D1102B':'#9ca3af' },
                ].map(k => (
                  <div key={k.label} style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 8, padding: "6px 12px", textAlign: "center", minWidth: 80 }}>
                    <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 15, fontWeight: 700, color: k.color, lineHeight: 1 }}>{k.val}</div>
                    <div style={{ fontSize: 9, color: "#9ca3af", marginTop: 2, textTransform: "uppercase", letterSpacing: .3 }}>{k.label}</div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>

        {/* Formula explanation */}
        <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid #f3f4f6", fontSize: 11, color: "#9ca3af", fontFamily: "Manrope,sans-serif", lineHeight: 1.8 }}>
          <span style={{ color: "#D1102B", fontWeight: 700 }}>Rec. HC</span> = ⌈(FTE/Hari × Jam Ops × <span style={{ color: "#374151", fontWeight: 600 }}>Hari Ops</span>) ÷ (<span style={{ color: "#15803d", fontWeight: 600 }}>Hari Efektif</span> × Jam Kerja)⌉
          &nbsp;·&nbsp; <span style={{ color: "#b45309", fontWeight: 600 }}>Hari Efektif = Hari Kerja Agen − Cuti − Libnas</span>
          &nbsp;·&nbsp; Hari Kerja Agen = hari aktual kalender sesuai pola kerja (bukan rata-rata 30.44)
          &nbsp;·&nbsp; Roster Factor = Hari Ops ÷ Hari Efektif
        </div>
      </div>

      {/* ── Detail HC — single bulan atau multi-bulan forecast ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 14, marginBottom: 20 }}>
        {results.map(({ ch }) => {
          // Ambil data multi-month untuk channel ini (jika ada)
          const chMonths = hasMultiMonth
            ? allMonthsResults.map(m => {
                const chs = m.chs.find(x => x.ch.id === ch.id);
                return { ...m, vol: chs?.vol ?? null, calc: chs?.calc ?? null };
              }).filter(m => m.vol != null)
            : null;
          const c = results.find(r => r.ch.id === ch.id)?.calc ?? null;
          const existingHC = +(params[ch.id]?.existingHC ?? 0);

          // Nilai min/avg/max dari multi-month
          const mmRecs = chMonths ? chMonths.map(m => m.calc?.recommendedHC ?? 0).filter(v=>v>0) : [];
          const mmMin  = mmRecs.length ? Math.min(...mmRecs) : 0;
          const mmMax  = mmRecs.length ? Math.max(...mmRecs) : 0;
          const mmAvg  = mmRecs.length ? +(mmRecs.reduce((s,v)=>s+v,0)/mmRecs.length).toFixed(1) : 0;

          return (
            <div key={ch.id} id={`result-ch-${ch.id}`}
              style={{ background: "#fff",
                border: ch.id === focusChannelId ? `2px solid ${ch.color}` : `1px solid ${ch.color}20`,
                borderTop: `4px solid ${ch.color}`, borderRadius: 14, padding: "16px",
                boxShadow: ch.id === focusChannelId ? `0 4px 16px ${ch.color}30` : "0 1px 6px rgba(0,0,0,.06)",
                transition: 'box-shadow .3s, border .3s' }}>
              {/* Channel header */}
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: `${ch.color}12`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>{ch.emoji}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: "'Inter',sans-serif", fontWeight: 800, fontSize: 14, color: "#1a1a1a" }}>{ch.label}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 9, color: TYPE_COLOR[ch.type], fontFamily: "'JetBrains Mono',monospace" }}>
                      {calcMode === 'erlang' ? "Erlang C" : "Workload Model"}
                    </span>
                    {/* Badge distribusi aktif */}
                    {c?.distActive && (
                      <span style={{ fontSize: 8, fontWeight: 700, padding: "2px 7px", borderRadius: 5,
                        background: `${ch.color}15`, color: ch.color, fontFamily: "'Inter',sans-serif",
                        border: `1px solid ${ch.color}30`, lineHeight: 1.6 }}
                        title={`Peak Day Factor: ${c.distPeakDayFactor}× · Peak Jam: ${String(c.distPeakHour).padStart(2,'0')}:00 (${c.distPeakPct}% traffic)\nTraffic A rata-rata: ${c.A_avg} E → A peak: ${c.A} E`}>
                        ⚡ day ×{c.distPeakDayFactor} · @{String(c.distPeakHour).padStart(2,'0')}:00 ({c.distPeakPct}%)
                      </span>
                    )}
                  </div>
                </div>
                {hasMultiMonth && (
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11, fontWeight: 700, color: "#9ca3af" }}>Min/Avg/Max HC</div>
                    <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 14, fontWeight: 900, color: ch.color }}>{mmMin}/{mmAvg}/{mmMax}</div>
                  </div>
                )}
              </div>

              {/* ── MULTI-MONTH VIEW ── */}
              {hasMultiMonth && chMonths ? (
                <div>
                  {/* Export per-channel */}
                  <div style={{ display:"flex", justifyContent:"flex-end", marginBottom:6 }}>
                    <button onClick={() => exportChannelXLSM({ ch, chMonths, params: params[ch.id] ?? {}, calcMode })}
                      style={{ padding:"4px 12px", background:"rgba(21,128,61,.08)", border:"1px solid rgba(21,128,61,.3)", borderRadius:7, color:"#15803d", fontSize:10, fontWeight:700, cursor:"pointer", fontFamily:"'Inter',sans-serif" }}>
                      ↓ Export XLSM
                    </button>
                  </div>

                  {/* Detailed table */}
                  <div style={{ overflowX:"auto", borderRadius:8, border:"1px solid #e5e7eb" }}>
                    <table style={{ width:"100%", borderCollapse:"collapse", fontSize:10, minWidth:"max-content" }}>
                      <thead>
                        {/* Group header */}
                        <tr style={{ background:"#f3f4f6", borderBottom:"1px solid #e5e7eb" }}>
                          <th colSpan={3} style={{ padding:"4px 8px", textAlign:"left",  fontFamily:"Manrope,sans-serif", fontSize:8, fontWeight:800, color:"#6b7280", textTransform:"uppercase", letterSpacing:.5 }}>Kalender</th>
                          <th colSpan={2} style={{ padding:"4px 8px", textAlign:"center", fontFamily:"Manrope,sans-serif", fontSize:8, fontWeight:800, color:"#D1102B", textTransform:"uppercase", letterSpacing:.5, borderLeft:"1px solid #e5e7eb" }}>Volume Forecast</th>
                          <th colSpan={5} style={{ padding:"4px 8px", textAlign:"center", fontFamily:"Manrope,sans-serif", fontSize:8, fontWeight:800, color:"#b45309", textTransform:"uppercase", letterSpacing:.5, borderLeft:"1px solid #e5e7eb" }}>KPI Parameter</th>
                          <th colSpan={3} style={{ padding:"4px 8px", textAlign:"center", fontFamily:"Manrope,sans-serif", fontSize:8, fontWeight:800, color:"#15803d", textTransform:"uppercase", letterSpacing:.5, borderLeft:"2px solid #3b82f6" }}>Hari Kerja &amp; Absensi</th>
                          <th colSpan={4} style={{ padding:"4px 8px", textAlign:"center", fontFamily:"Manrope,sans-serif", fontSize:8, fontWeight:800, color:"#374151", textTransform:"uppercase", letterSpacing:.5, borderLeft:"1px solid #e5e7eb" }}>{calcMode === 'erlang' ? 'Erlang C' : 'Workload Model'}</th>
                          <th colSpan={3} style={{ padding:"4px 8px", textAlign:"center", fontFamily:"Manrope,sans-serif", fontSize:8, fontWeight:800, color:"#7c3aed", textTransform:"uppercase", letterSpacing:.5, borderLeft:"1px solid #e5e7eb" }}>Coverage</th>
                          <th colSpan={2} style={{ padding:"4px 8px", textAlign:"center", fontFamily:"Manrope,sans-serif", fontSize:8, fontWeight:800, color:"#D1102B", textTransform:"uppercase", letterSpacing:.5, borderLeft:"2px solid #e5e7eb" }}>Kebutuhan HC</th>
                        </tr>
                        {/* Column header */}
                        <tr style={{ background:"#f9fafb", borderBottom:"2px solid #e5e7eb" }}>
                          {[
                            {h:"Bulan",        left:true},
                            {h:"Hari Kal."},
                            {h:"Hari Ops"},
                            {h:"Volume",       bl:"1px solid #e5e7eb"},
                            {h:"Avg/Jam"},
                            {h:"Ops j/hari",   bl:"1px solid #e5e7eb"},
                            {h:"AHT"},
                            {h:"Target SLA"},
                            {h:"Shrinkage"},
                            {h:"Concurrent"},
                            {h:"Hari Kerja",   bl:"2px solid #3b82f6", title:"Hari kerja agen aktual bulan ini (dari kalender + pola kerja)"},
                            {h:"Libnas ✎",     title:"Hari libur nasional bulan ini — klik untuk edit"},
                            {h:"Cuti ✎",       title:"Cuti per agen bulan ini — klik untuk edit"},
                            {h:"Traffic A",    bl:"1px solid #e5e7eb"},
                            {h:"Slots",        title:"Erlang slots aktual sebelum dibagi concurrency. Untuk chat: ceil(Slots/Concurrent) = Raw Agt"},
                            {h:"Raw Agt"},
                            {h:"Incl Shrink"},
                            {h:"FTE/Hari",     bl:"1px solid #e5e7eb"},
                            {h:"Proj SL"},
                            {h:"Occupancy"},
                            {h:"Rec HC",       bl:"2px solid #e5e7eb"},
                            {h:"Gap"},
                          ].map(({h, left, bl, title}) => (
                            <th key={h} title={title} style={{ padding:"5px 7px", textAlign:left?"left":"right", fontFamily:"Manrope,sans-serif", fontSize:9, fontWeight:700, color:"#9ca3af", whiteSpace:"nowrap", borderLeft:bl||"none", cursor:title?"help":"default" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {chMonths.map((m, i) => {
                          const mc    = m.calc;
                          const p2    = params[ch.id] ?? {};
                          const dim   = new Date(m.y, m.mo, 0).getDate();
                          const isMax = mc?.recommendedHC === mmMax;
                          const isMin = mc?.recommendedHC === mmMin && mmMin !== mmMax;
                          const slPct = p2.sla?.pct ?? 80;
                          const slVal = p2.sla?.value ?? 20;
                          const slUnit = p2.sla?.unit ?? 'detik';
                          const ahtVal = p2.aht?.value ?? '—';
                          const ahtUnit = p2.aht?.unit ?? 'mnt';
                          const rowBg = isMax?"#fff5f5":isMin?"#f0fdf4":i%2===0?"#fff":"#fafafa";
                          // Hari kerja & absensi per bulan ini
                          const wpWD2   = p2.workPattern ? getWorkDays(p2.workPattern) : 5;
                          const hariKerja = calcAgentWorkDaysInMonth(m.y, m.mo, wpWD2);
                          const mRoster = getMonthRoster(ch.id, m.key);
                          const td = (val, color, fw, bl, fs) => (
                            <td style={{ padding:"6px 7px", textAlign:"right", fontFamily:"'JetBrains Mono',monospace", color:color||"#374151", fontWeight:fw||400, borderLeft:bl||"none", fontSize:fs||10, whiteSpace:"nowrap" }}>{val}</td>
                          );
                          const inpSt = { width:36, border:"1.5px solid #e5e7eb", borderRadius:5, padding:"3px 4px", textAlign:"right", fontFamily:"'JetBrains Mono',monospace", fontSize:10, fontWeight:600, background:"#fff", outline:"none", color:"#374151" };
                          return (
                            <tr key={m.key} style={{ borderBottom:"1px solid #f3f4f6", background:rowBg }}>
                              <td style={{ padding:"6px 7px", fontWeight:600, color:"#374151", whiteSpace:"nowrap" }}>{m.label}</td>
                              {td(dim, "#9ca3af")}
                              {td(mc?.opsDaysMonth??'—', "#6b7280")}
                              {td(m.vol?.toLocaleString("id-ID")??"—", ch.color, 700, "1px solid #e5e7eb")}
                              {td(mc?.avgHourly?.toFixed(1)??"—", "#6b7280")}
                              {td(mc?.opsH?.toFixed(1)??"—", "#6b7280", 400, "1px solid #e5e7eb")}
                              {td(`${ahtVal} ${ahtUnit}`, "#374151")}
                              {td(`${slPct}% / ${slVal} ${slUnit}`, "#374151")}
                              {td(`${mc?.shrink??'—'}%`, "#b45309")}
                              {td(`${mc?.conc??'—'}×`, "#374151")}
                              {/* Hari Kerja & Absensi — editable */}
                              <td style={{ padding:"4px 7px", textAlign:"right", borderLeft:"2px solid #3b82f6" }}>
                                <span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:10, fontWeight:700, color:"#15803d" }}>{hariKerja}</span>
                              </td>
                              <td style={{ padding:"4px 5px", textAlign:"right" }} title="Edit libnas bulan ini">
                                <input type="number" min={0} max={20} style={inpSt}
                                  value={mRoster.holidays}
                                  onChange={e => setMonthParam(ch.id, m.key, 'holidays', e.target.value)} />
                              </td>
                              <td style={{ padding:"4px 5px", textAlign:"right" }} title="Edit cuti bulan ini">
                                <input type="number" min={0} max={10} style={inpSt}
                                  value={mRoster.cutiDays}
                                  onChange={e => setMonthParam(ch.id, m.key, 'cutiDays', e.target.value)} />
                              </td>
                              {td(mc?.A??'—', "#374151", 400, "1px solid #e5e7eb")}
                              {/* Slots — nilai penting untuk chat: menunjukkan actual slots sebelum dibagi concurrency */}
                              <td style={{ padding:"6px 7px", textAlign:"right", fontFamily:"'JetBrains Mono',monospace", fontSize:10, borderLeft:"none" }}
                                title={mc?.erlangSlots && mc?.conc > 1 ? `${mc.erlangSlots} slots ÷ ${mc.conc}× concurrent = ${mc.rawAgents} raw agents` : undefined}>
                                <span style={{ color: mc?.erlangSlots !== mc?.rawAgents ? "#b45309" : "#374151", fontWeight: mc?.erlangSlots !== mc?.rawAgents ? 700 : 400 }}>
                                  {mc?.erlangSlots ?? '—'}
                                </span>
                              </td>
                              {td(mc?.rawAgents??'—', "#374151")}
                              {td(mc?.finalAgents??'—', ch.color, 700)}
                              {td(mc?.ftePerDay??'—', "#7c3aed", 700, "1px solid #e5e7eb")}
                              {td(mc?.projSL!=null?fmtP(mc.projSL*100):"—", mc?.projSL!=null&&mc.projSL>=(+(p2.sla?.pct??80)/100)?"#15803d":"#9ca3af")}
                              {td(mc?.occupancy!=null?fmtP(mc.occupancy):"—", mc?.occupancy>90?"#b91c1c":mc?.occupancy>30?"#15803d":"#b45309")}
                              {td(mc?.recommendedHC??'—', isMax?"#b91c1c":isMin?"#15803d":"#D1102B", 900, "2px solid #e5e7eb", 12)}
                              {td(mc?.gap!=null?((mc.gap>0?'+':'')+mc.gap):"—", (mc?.gap??0)>0?"#b91c1c":"#15803d", 700)}
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr style={{ background:"#f9fafb", borderTop:"2px solid #e5e7eb" }}>
                          <td style={{ padding:"6px 7px", fontWeight:700, fontSize:10, color:"#374151" }}>Min / Avg / Max</td>
                          <td colSpan={19}/>
                          <td style={{ padding:"6px 7px", textAlign:"right", fontFamily:"'JetBrains Mono',monospace", fontWeight:700, color:"#D1102B", fontSize:11, borderLeft:"2px solid #e5e7eb" }}>{mmMin}/{mmAvg}/{mmMax}</td>
                          <td/>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Volume Distribution Preview — multi-month view */}
                  <VolumeDistributionPreview
                    ch={ch}
                    p={params[ch.id]}
                    c={c}
                    calcMode={calcMode}
                    targetMonth={targetMonth}
                    targetYear={targetYear}
                  />
                  {/* HC Requirement Heatmap — multi-month view */}
                  <HCRequirementHeatmap
                    ch={ch}
                    p={params[ch.id]}
                    c={c}
                    calcMode={calcMode}
                    targetMonth={targetMonth}
                    targetYear={targetYear}
                  />
                </div>
              ) : c == null ? (
                /* No volume */
                <div style={{ padding:"12px", background:"#fef9c3", border:"1px solid #fde68a", borderRadius:8, fontSize:11, color:"#b45309", textAlign:"center" }}>
                  ⚠ Volume belum diinput
                </div>
              ) : (
                /* ── SINGLE-MONTH VIEW (unchanged) ── */
                <>
                  {c.projSL != null && (
                    <div style={{ marginBottom:12 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                        <span style={{ fontSize:9, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace" }}>PROJECTED SL</span>
                        <span style={{ fontSize:11, fontWeight:700, color:c.projSL>=(+(params[ch.id]?.sla?.pct??80)/100)?"#15803d":"#b91c1c" }}>
                          {fmtP(c.projSL*100)} / target {params[ch.id]?.sla?.pct??80}%
                        </span>
                      </div>
                      <div style={{ height:6, background:"#f3f4f6", borderRadius:99, overflow:"hidden" }}>
                        <div style={{ width:Math.min(100,c.projSL*100)+"%", height:"100%", background:c.projSL>=(+(params[ch.id]?.sla?.pct??80)/100)?"#15803d":"#b91c1c", borderRadius:99 }}/>
                      </div>
                    </div>
                  )}
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
                    {[
                      { label: c.distActive ? "Traffic A (peak)" : "Traffic A",
                        val: c.A+" E" + (c.distActive && c.distPeakHour != null ? ` @${String(c.distPeakHour).padStart(2,'0')}:00` : ""),
                        color:"#374151",
                        desc: c.distActive
                          ? `A peak = A_avg (${c.A_avg}E) × Peak Day (${c.distPeakDayFactor}×) × % jam puncak (${c.distPeakPct}%). Erlang C dijalankan pada beban jam puncak hari tersibuk.`
                          : "Erlang A = volume × AHT / 3600. Ukuran beban kerja per jam dalam satuan Erlang." },
                      { label:"Concurrent HC",    val:c.finalAgents+" agt",            color:ch.color,   desc:"Jumlah agent yang harus aktif ON-FLOOR secara bersamaan per jam untuk memenuhi target SL. Sudah termasuk shrinkage." },
                      { label:"FTE / Hari",       val:c.ftePerDay+" orang",            color:"#7c3aed",  desc:"Agent yang dibutuhkan untuk menutup 1 hari operasional penuh. = Concurrent HC × Jam Ops ÷ Jam Kerja/hari." },
                      { label:"Occupancy",        val:c.occupancy!=null?fmtP(c.occupancy):"—", color:c.occupancy>90?"#b91c1c":"#15803d", desc:"% waktu agent aktif menangani kontak. >85% = risiko kelelahan; <65% = agent terlalu idle." },
                      { label:"Hari Ops/Bulan",   val:c.opsDaysMonth+" hari",          color:"#374151",  desc:"Jumlah hari operasional dalam sebulan berdasarkan hari aktif pada parameter jam operasional." },
                      { label:"Hari Efektif/Agen",val:c.effectiveDays+" hari",         color:"#15803d",  desc:"Hari kerja efektif per agen per bulan setelah dikurangi cuti dan libur nasional. Dasar perhitungan HC bulanan." },
                      { label:"Roster Factor",    val:"×"+(c.rosterFactor?.toFixed(2)),color:"#D1102B",  desc:"= Hari Ops ÷ Hari Efektif. Menunjukkan berapa kali lipat HC yang dibutuhkan di atas FTE/Hari karena off, cuti, dan libnas." },
                    ].map(k => (
                      <div key={k.label} style={{ background:"#f9fafb", borderRadius:8, padding:"8px 10px" }}>
                        <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:8, color:"#9ca3af", marginBottom:2 }}>{k.label}</div>
                        <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:13, fontWeight:700, color:k.color, marginBottom:4 }}>{k.val}</div>
                        <div style={{ fontFamily:"'Inter',sans-serif", fontSize:9, color:"#9ca3af", lineHeight:1.4 }}>{k.desc}</div>
                      </div>
                    ))}
                  </div>
                  {/* Volume Distribution Preview */}
                  <VolumeDistributionPreview
                    ch={ch}
                    p={params[ch.id]}
                    c={c}
                    calcMode={calcMode}
                    targetMonth={targetMonth}
                    targetYear={targetYear}
                  />

                  {/* HC Requirement Heatmap — interval-based staffing analysis */}
                  <HCRequirementHeatmap
                    ch={ch}
                    p={params[ch.id]}
                    c={c}
                    calcMode={calcMode}
                    targetMonth={targetMonth}
                    targetYear={targetYear}
                  />

                  <div style={{ marginTop:10, background:`${ch.color}08`, border:`1px solid ${ch.color}25`, borderRadius:10, padding:"10px 12px" }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:6 }}>
                      <div>
                        <div style={{ fontFamily:"Manrope,sans-serif", fontSize:12, color:"#9ca3af", marginBottom:2 }}>RECOMMENDED HC</div>
                        <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:22, fontWeight:900, color:ch.color }}>{c.recommendedHC}</div>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontFamily:"Manrope,sans-serif", fontSize:12, color:"#9ca3af", marginBottom:2 }}>GAP vs EXISTING</div>
                        <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:18, fontWeight:700, color:c.gap>0?"#b91c1c":"#15803d" }}>
                          {c.gap>0?"+":""}{c.gap}
                        </div>
                      </div>
                    </div>
                    <div style={{ fontFamily:"'Inter',sans-serif", fontSize:9, color:"#9ca3af", lineHeight:1.5, borderTop:`1px solid ${ch.color}15`, paddingTop:6 }}>
                      Total headcount yang dibutuhkan agar setiap hari operasional tercover ≥ FTE/Hari, memperhitungkan off mingguan, cuti, dan libur nasional.
                      {c.bindingConstraint==='weekly'
                        ? ` Constraint aktif: Weekly rotation (center buka ${c.opsPerWeekDays} hari × pola kerja ${7-(c.opsPerWeekDays-(getWorkDays(params[ch.id]?.workPattern)??5))} off/minggu).`
                        : ' Constraint aktif: Monthly hours (cuti + libnas mengurangi hari efektif per agen).'}
                    </div>
                    {(() => {
                      const slTarget = +(params[ch.id]?.sla?.pct??80)/100;
                      const lowOcc = c.occupancy!=null && c.occupancy<20;
                      const highSL = c.projSL!=null && c.projSL>slTarget+0.15;
                      if (!lowOcc && !highSL) return null;
                      return (
                        <div style={{ marginTop:8, padding:"8px 10px", background:"#fffbeb", border:"1px solid #fde68a", borderRadius:8, fontSize:10, color:"#92400e", lineHeight:1.6 }}>
                          ⚡ <strong>Efisiensi rendah terdeteksi:</strong>
                          {lowOcc && ` Occupancy ${c.occupancy?.toFixed(1)}% sangat rendah — agen idle ${(100-c.occupancy).toFixed(0)}% waktu.`}
                          {highSL && ` SL ${fmtP(c.projSL*100)} jauh di atas target ${fmtP(slTarget*100)} — staffing melebihi kebutuhan SL.`}
                          <br/>
                          <span style={{ color:"#b45309" }}>
                            Pertimbangkan: (a) kurangi shrinkage, (b) 1 agent sudah cukup dari SL perspective, atau (c) gabungkan channel multi-channel.
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>



      {/* Multi-Skill Blending Summary */}
      {results.length >= 2 && (() => {
        const vr = results.filter(r => r.calc);
        if (vr.length < 2) return null;

        // Gunakan allMonthsResults (bulan aktual) untuk HC bila tersedia — sinkron dgn channel card.
        // Setiap channel dicari dari bulan TERBARU yang memiliki data valid (calc != null)
        // untuk channel tersebut, karena tiap channel bisa punya data bulan berbeda.
        const getCalcR = (chId) => {
          if (hasMultiMonth && allMonthsResults?.length >= 1) {
            for (let i = allMonthsResults.length - 1; i >= 0; i--) {
              const mc = allMonthsResults[i].chs?.find(c => c.ch.id === chId)?.calc;
              if (mc) return mc;
            }
          }
          return vr.find(r => r.ch.id === chId)?.calc ?? null;
        };

        // ── Kelompok berdasarkan ATURAN BLENDING yang benar ────────────
        const voiceGroup   = vr.filter(r => r.ch.type === 'realtime' && r.ch.id !== 'outbound');
        const concurrGroup = vr.filter(r => r.ch.type === 'semi');
        const asyncGroup   = vr.filter(r => r.ch.type === 'async');
        // totalIndHC menggunakan HC bulan aktual (konsisten dengan channel card)
        const totalIndHC   = vr.reduce((s,r) => s + (getCalcR(r.ch.id)?.recommendedHC ?? 0), 0);
        const sampleRF     = getCalcR(vr[0]?.ch.id)?.rosterFactor ?? vr[0]?.calc?.rosterFactor ?? 1.4;

        // Helper: hitung async absorption dari idle time suatu kelompok
        const calcAsyncAbsorption = (groupFTE, groupA, groupRaw, asyncWorkPerH) => {
          const occ          = groupRaw > 0 ? Math.min(0.9, groupA / groupRaw) : 0;
          const idleFrac     = Math.max(0, 0.85 - occ); // idle capacity di bawah max occ 85%
          const absorbed     = Math.min(asyncWorkPerH, groupFTE * idleFrac);
          return absorbed;
        };

        const asyncWorkPerH = asyncGroup.reduce((s,r) => s + (r.calc.A ?? 0), 0);
        // asyncHCInd: HC individual async (gunakan getCalcR untuk nilai bulan aktual)
        const asyncHCInd = asyncGroup.reduce((s,r) => s+(getCalcR(r.ch.id)?.recommendedHC??r.calc.recommendedHC??0), 0);

        // ──────────────────────────────────────────────────────────────
        // SKENARIO 1: Phone + Email (Voice-first + Async Absorption)
        // Phone agen menangani telepon. Saat idle, mereka handle email.
        // ──────────────────────────────────────────────────────────────
        const voiceHC     = voiceGroup.reduce((s,r) => s+(getCalcR(r.ch.id)?.recommendedHC??0), 0);
        const voiceA      = voiceGroup.reduce((s,r) => s+(getCalcR(r.ch.id)?.A??r.calc.A??0), 0);
        const voiceRaw    = voiceGroup.reduce((s,r) => s+(getCalcR(r.ch.id)?.rawAgents??r.calc.rawAgents??0), 0);
        const voiceFTE    = voiceGroup.reduce((s,r) => s+(getCalcR(r.ch.id)?.ftePerDay??r.calc.ftePerDay??0), 0);
        const absorbedByVoice  = calcAsyncAbsorption(voiceFTE, voiceA, voiceRaw, asyncWorkPerH);
        const asyncAfterVoice  = Math.max(0, asyncWorkPerH - absorbedByVoice);
        // Proporsional: sisa workload async setelah diserap phone idle → skala ke HC individual
        // (konsisten dengan pendekatan Skenario 2 & 3 — tidak menggunakan A/tatH yang tidak akurat)
        const asyncRatioVoice  = asyncWorkPerH > 0 ? asyncAfterVoice / asyncWorkPerH : 0;
        const asyncHCAfterVoice = Math.ceil(asyncHCInd * asyncRatioVoice);
        const sc1HC = voiceHC + asyncHCAfterVoice + concurrGroup.reduce((s,r)=>s+(getCalcR(r.ch.id)?.recommendedHC??r.calc.recommendedHC??0),0);

        // ──────────────────────────────────────────────────────────────
        // SKENARIO 2: Chat + WA blended (Concurrent Digital)
        //
        // PRINSIP BLENDING YANG BENAR:
        // Hitung slots tiap channel SECARA TERPISAH (sesuai SLA masing-masing),
        // lalu GABUNGKAN total slots dan bagi dengan concurrent capacity bersama.
        //
        // Bukti matematis: ceil((s1+s2)/c) ≤ ceil(s1/c) + ceil(s2/c)
        // → Selalu menghasilkan rawAgents ≤ sum individual
        //
        // Contoh: Chat 4 slots + WA 4 slots, conc=3
        //   Individual: ceil(4/3)+ceil(4/3) = 2+2 = 4 agents
        //   Blended   : ceil((4+4)/3) = ceil(2.67) = 3 agents ← HEMAT 1
        // ──────────────────────────────────────────────────────────────
        const A_conc = concurrGroup.reduce((s,r) => s+(r.calc.A??0), 0);

        // Hitung total agents blended: tiap channel dihitung mandiri sesuai SLA-nya
        // Model baru: AHT_eff = AHT/conc → Erlang C langsung menghasilkan agents
        const totalSlotsBlend = concurrGroup.reduce((s, r) => {
          // Gunakan A_eff dan AHT_eff (sudah memperhitungkan concurrency dari calcChannel)
          const A_use   = r.calc.A_eff ?? (r.calc.A ?? 0);
          const aht_use = r.calc.AHT_eff ?? (r.calc.AHT_sec ?? 240);
          const sl      = +(params[r.ch.id]?.sla?.pct ?? 80) / 100;
          const p_      = params[r.ch.id]?.sla ?? {};
          const v       = +(p_.value ?? 60), u = p_.unit ?? 'detik';
          const thr     = u.includes('jam') ? v*3600 : u.includes('menit') ? v*60 : v;
          return s + (A_use > 0 ? findN(A_use, aht_use, thr, sl) : 0);
        }, 0);
        const slotsBlend = totalSlotsBlend;

        // Model baru: slotsBlend sudah dalam satuan "agents" (karena AHT_eff sudah /conc)
        // Tidak perlu membagi dengan maxConc lagi — rawBlend = agents langsung
        const maxConc  = Math.max(...concurrGroup.map(r => +(params[r.ch.id]?.concurrent??1)));
        const rawBlend = slotsBlend; // no /maxConc dalam model baru

        // FTE dan HC menggunakan parameter dari channel dengan traffic terbesar
        // ── Proportional Savings Approach ─────────────────────────────
        // Masalah dengan recalculate FTE→HC dari rawBlend:
        //   - sampleRF (dari channel lain) bisa sangat berbeda
        //   - Menyebabkan hcBlend > hcConcIndividual (tidak ada saving)
        //
        // Fix: hitung SAVINGS sebagai rasio pengurangan raw agents,
        //      lalu aplikasikan proporsi tersebut ke HC individual.
        //
        // Ini lebih akurat karena mempertahankan roster factor masing-masing channel.
        const hcConcIndividual = concurrGroup.reduce((s,r)=>s+(r.calc.recommendedHC??0),0);
        const rawConcIndividual = concurrGroup.reduce((s,r)=>s+(r.calc.rawAgents??0),0);

        // Rasio saving: berapa % raw agents yang berkurang dari blending
        const savingsRatio = rawConcIndividual > 0
          ? Math.max(0, 1 - rawBlend / rawConcIndividual)
          : 0;

        // HC blended = HC individual × (1 - savingsRatio)
        // Selalu ≤ hcConcIndividual, tidak perlu cap
        const hcBlendFinal = Math.ceil(hcConcIndividual * (1 - savingsRatio));

        // Async absorbed by concurrent group
        // fteBlend dihitung dari hcBlendFinal ÷ rosterFactor (estimasi FTE/hari dari blended pool)
        const dominantCh = concurrGroup.length > 0
          ? concurrGroup.reduce((a,b) => (a.calc.A??0) >= (b.calc.A??0) ? a : b)
          : null;
        const fteBlend = dominantCh?.calc?.rosterFactor > 0
          ? Math.round(hcBlendFinal / dominantCh.calc.rosterFactor)
          : Math.round(hcBlendFinal / (sampleRF || 1.4));
        const absorbedByConc    = calcAsyncAbsorption(fteBlend, A_conc, rawBlend, asyncWorkPerH);
        const asyncAfterConc    = Math.max(0, asyncWorkPerH - absorbedByConc);
        const asyncRatioConcRem = asyncWorkPerH > 0 ? asyncAfterConc / asyncWorkPerH : 0;
        const asyncHCAfterConc  = Math.ceil(asyncHCInd * asyncRatioConcRem);
        const sc2HC = voiceHC + hcBlendFinal + asyncHCAfterConc;

        // ──────────────────────────────────────────────────────────────
        // SKENARIO 3: Phone + Chat+WA blended + async fully absorbed
        // Phone idle + Chat+WA idle keduanya menyerap Email + Sosmed
        // ──────────────────────────────────────────────────────────────
        const asyncFull     = Math.max(0, asyncWorkPerH - absorbedByConc - absorbedByVoice);
        const asyncRatioFull= asyncWorkPerH > 0 ? asyncFull / asyncWorkPerH : 0;
        const asyncHCFull   = Math.ceil(asyncHCInd * asyncRatioFull);
        const sc3HC = voiceHC + hcBlendFinal + asyncHCFull;

        const bestHC    = Math.min(sc1HC, sc2HC, sc3HC);
        const maxSaving = totalIndHC - bestHC;
        const maxSavPct = totalIndHC > 0 ? +((maxSaving/totalIndHC)*100).toFixed(1) : 0;

        const scenBg = (hc, best) => hc === best ? 'rgba(21,128,61,.08)' : '#f9fafb';
        const scenBd = (hc, best) => hc === best ? '2px solid rgba(21,128,61,.4)' : '1px solid #e5e7eb';

        // ── Breakdown HC per channel/group untuk setiap skenario ──────
        // Proporsi async per channel (untuk split Email vs Socmed)
        const asyncPropFn = (r) => {
          const chHC = getCalcR(r.ch.id)?.recommendedHC ?? r.calc?.recommendedHC ?? 0;
          return asyncHCInd > 0 ? chHC / asyncHCInd : 0;
        };

        // Skenario 1 breakdown — gunakan HC bulan aktual (getCalcR)
        const sc1Rows = [
          ...voiceGroup.map(r => ({ label: `${r.ch.emoji} ${r.ch.label}`, hc: getCalcR(r.ch.id)?.recommendedHC ?? 0, color: r.ch.color, note: 'Dedicated' })),
          ...concurrGroup.map(r => ({ label: `${r.ch.emoji} ${r.ch.label}`, hc: getCalcR(r.ch.id)?.recommendedHC ?? 0, color: r.ch.color, note: 'Dedicated' })),
          ...asyncGroup.map(r => ({
            label: `${r.ch.emoji} ${r.ch.label}`,
            hc: Math.ceil(asyncHCAfterVoice * asyncPropFn(r)),
            color: r.ch.color,
            note: `Diserap phone idle, sisa ${Math.round(asyncPropFn(r)*100)}%`,
          })),
        ];

        // Skenario 2 breakdown
        const concurrLabel = concurrGroup.map(r => r.ch.emoji).join('+') + ' ' + concurrGroup.map(r => r.ch.label).join('+');
        const sc2Rows = [
          ...voiceGroup.map(r => ({ label: `${r.ch.emoji} ${r.ch.label}`, hc: getCalcR(r.ch.id)?.recommendedHC ?? 0, color: r.ch.color, note: 'Dedicated' })),
          ...(concurrGroup.length > 0 ? [{
            label: concurrLabel, hc: hcBlendFinal, color: '#7c3aed',
            note: `Blended — ${slotsBlend} slots ÷ ${maxConc}× = ${rawBlend} raw agents (vs ${rawConcIndividual} individual) · saving ${(savingsRatio*100).toFixed(1)}%`
          }] : []),
          ...asyncGroup.map(r => ({
            label: `${r.ch.emoji} ${r.ch.label}`,
            hc: Math.ceil(asyncHCAfterConc * asyncPropFn(r)),
            color: r.ch.color,
            note: `Diserap digital idle, sisa ${Math.round(asyncPropFn(r)*100)}%`,
          })),
        ];

        // Skenario 3 breakdown
        const sc3Rows = [
          ...voiceGroup.map(r => ({ label: `${r.ch.emoji} ${r.ch.label}`, hc: getCalcR(r.ch.id)?.recommendedHC ?? 0, color: r.ch.color, note: 'Dedicated + idle→Async' })),
          ...(concurrGroup.length > 0 ? [{ label: concurrLabel, hc: hcBlendFinal, color: '#7c3aed', note: `Blended + idle→Async · ${(savingsRatio*100).toFixed(1)}% saving dari pooling` }] : []),
          ...asyncGroup.map(r => ({
            label: `${r.ch.emoji} ${r.ch.label}`,
            hc: Math.ceil(asyncHCFull * asyncPropFn(r)),
            color: r.ch.color,
            note: `Max absorption kedua pool`,
          })),
        ];

        // Helper render breakdown rows
        const renderBreakdown = (rows, totalHC) => (
          <div style={{ borderTop:"1px solid #e5e7eb", marginTop:8, paddingTop:8 }}>
            {rows.map((row, i) => (
              <div key={i} style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", padding:"3px 0", borderBottom:"1px solid #f9fafb" }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <span style={{ fontSize:10, fontWeight:700, color:row.color }}>{row.label}</span>
                  <div style={{ fontSize:8, color:"#9ca3af", lineHeight:1.3 }}>{row.note}</div>
                </div>
                <span style={{ fontFamily:"'JetBrains Mono',monospace", fontWeight:900, fontSize:13, color:row.color, marginLeft:8 }}>{row.hc}</span>
              </div>
            ))}
            <div style={{ display:"flex", justifyContent:"space-between", paddingTop:5, marginTop:3, borderTop:"2px solid #e5e7eb" }}>
              <span style={{ fontFamily:"Manrope,sans-serif", fontSize:10, fontWeight:800, color:"#374151" }}>TOTAL</span>
              <span style={{ fontFamily:"'JetBrains Mono',monospace", fontWeight:900, fontSize:15, color:"#D1102B" }}>{totalHC}</span>
            </div>
          </div>
        );

        return (
          <div style={{ background:"#fff", border:"1px solid #e5e7eb", borderRadius:14, overflow:"hidden", boxShadow:"0 2px 10px rgba(0,0,0,.06)", marginBottom:20 }}>
            {/* Header */}
            <div style={{ padding:"12px 18px", background:"linear-gradient(135deg,rgba(209,16,43,.06),rgba(21,128,61,.04))", borderBottom:"2px solid #e5e7eb", display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:8 }}>
              <div>
                <div style={{ fontFamily:"'Inter',sans-serif", fontWeight:800, fontSize:14, color:"#1a1a1a" }}>Multi-Skill Blending — Estimasi HC Gabungan</div>
                <div style={{ fontSize:11, color:"#9ca3af", marginTop:2 }}>
                  3 skenario berdasarkan aturan blending yang benar per channel type
                </div>
              </div>
              <div style={{ textAlign:"right" }}>
                <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:10, color:"#9ca3af" }}>Maks. potensi efisiensi</div>
                <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:20, fontWeight:900, color:"#15803d" }}>−{maxSaving} HC ({maxSavPct}%)</div>
              </div>
            </div>

            {/* Aturan blending */}
            <div style={{ padding:"10px 18px", background:"#fffbeb", borderBottom:"1px solid #fde68a", display:"flex", flexWrap:"wrap", gap:8 }}>
              {[
                { icon:"📞", label:"Phone", rule:"EKSKLUSIF — 1 call = 100% perhatian", color:"#D1102B" },
                { icon:"💬", label:"Chat + WA", rule:"CONCURRENT — bisa blend satu sama lain", color:"#7c3aed" },
                { icon:"📧", label:"Email / Socmed", rule:"ASYNC — serap idle time channel manapun", color:"#b45309" },
              ].map(r => (
                <div key={r.label} style={{ display:"flex", alignItems:"center", gap:6, padding:"4px 10px", borderRadius:8, background:"#fff", border:`1px solid ${r.color}20` }}>
                  <span style={{ fontSize:14 }}>{r.icon}</span>
                  <div>
                    <div style={{ fontFamily:"Manrope,sans-serif", fontSize:10, fontWeight:700, color:r.color }}>{r.label}</div>
                    <div style={{ fontFamily:"Manrope,sans-serif", fontSize:9, color:"#6b7280" }}>{r.rule}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ padding:"14px 18px", display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:12 }}>
              {/* Kolom 0: Individual */}
              <div style={{ borderRight:"1px dashed #e5e7eb", paddingRight:12 }}>
                <div style={{ fontFamily:"Manrope,sans-serif", fontSize:9, fontWeight:800, color:"#9ca3af", textTransform:"uppercase", letterSpacing:.5, marginBottom:8 }}>Individual (No Blend)</div>
                {vr.map(r => (
                  <div key={r.ch.id} style={{ display:"flex", justifyContent:"space-between", padding:"3px 0", borderBottom:"1px solid #f9fafb" }}>
                    <span style={{ fontSize:10, color:"#374151" }}>{r.ch.emoji} {r.ch.label}</span>
                    <span style={{ fontFamily:"'JetBrains Mono',monospace", fontWeight:700, color:r.ch.color, fontSize:11 }}>
                      {getCalcR(r.ch.id)?.recommendedHC ?? r.calc.recommendedHC}
                    </span>
                  </div>
                ))}
                <div style={{ display:"flex", justifyContent:"space-between", marginTop:4, paddingTop:4, borderTop:"2px solid #e5e7eb" }}>
                  <span style={{ fontSize:10, fontWeight:700 }}>TOTAL</span>
                  <span style={{ fontFamily:"'JetBrains Mono',monospace", fontWeight:900, color:"#b91c1c", fontSize:13 }}>{totalIndHC}</span>
                </div>
              </div>

              {/* Skenario 1 */}
              <div style={{ padding:"8px 10px", borderRadius:10, background:scenBg(sc1HC,bestHC), border:scenBd(sc1HC,bestHC) }}>
                <div style={{ fontFamily:"Manrope,sans-serif", fontSize:9, fontWeight:800, color:"#D1102B", textTransform:"uppercase", marginBottom:4 }}>
                  Skenario 1{sc1HC===bestHC?" ★":""}
                </div>
                <div style={{ fontSize:9, color:"#6b7280", marginBottom:6, lineHeight:1.5 }}>
                  Voice dedicated · Digital individual · Async diserap phone idle
                </div>
                {renderBreakdown(sc1Rows, sc1HC)}
                <div style={{ fontSize:8, color:"#9ca3af", marginTop:4 }}>hemat {totalIndHC-sc1HC} vs individual</div>
              </div>

              {/* Skenario 2 */}
              <div style={{ padding:"8px 10px", borderRadius:10, background:scenBg(sc2HC,bestHC), border:scenBd(sc2HC,bestHC) }}>
                <div style={{ fontFamily:"Manrope,sans-serif", fontSize:9, fontWeight:800, color:"#7c3aed", textTransform:"uppercase", marginBottom:4 }}>
                  Skenario 2{sc2HC===bestHC?" ★":""}
                </div>
                <div style={{ fontSize:9, color:"#6b7280", marginBottom:6, lineHeight:1.5 }}>
                  Voice dedicated · Concurrent digital blended · Async diserap digital idle
                </div>
                {renderBreakdown(sc2Rows, sc2HC)}
                <div style={{ fontSize:8, color:"#9ca3af", marginTop:4 }}>hemat {totalIndHC-sc2HC} vs individual</div>
              </div>

              {/* Skenario 3 */}
              <div style={{ padding:"8px 10px", borderRadius:10, background:scenBg(sc3HC,bestHC), border:scenBd(sc3HC,bestHC) }}>
                <div style={{ fontFamily:"Manrope,sans-serif", fontSize:9, fontWeight:800, color:"#0369a1", textTransform:"uppercase", marginBottom:4 }}>
                  Skenario 3{sc3HC===bestHC?" ★":""}
                </div>
                <div style={{ fontSize:9, color:"#6b7280", marginBottom:6, lineHeight:1.5 }}>
                  Voice dedicated · Digital blended · Async diserap kedua pool idle
                </div>
                {renderBreakdown(sc3Rows, sc3HC)}
                <div style={{ fontSize:8, color:"#9ca3af", marginTop:4 }}>hemat {totalIndHC-sc3HC} vs individual · <span style={{ color:"#0369a1" }}>butuh routing kompleks</span></div>
              </div>
            </div>

            <div style={{ padding:"8px 18px", borderTop:"1px solid #f3f4f6", background:"#f9fafb", fontSize:9, color:"#9ca3af", fontFamily:"Manrope,sans-serif", lineHeight:1.6 }}>
              📚 Ref: Cleveland (2012) "Call Center Management on Fast Forward" Ch.12 — Multi-skill blending · Koole & Pot (2006) "Routing and Staffing in Multi-Skill Contact Centers" ·
              ⚠ Estimasi — implementasi aktual bergantung pada routing policy, skill matrix, dan ACD configuration.
            </div>
          </div>
        );
      })()}

      {/* Schedule Simulator */}
      <ScheduleSimulator
        activeList={activeList}
        params={params}
        rosterCfg={rosterCfg}
        results={results}
        monthOverrides={monthOverrides}
        blendingData={blendingData}
        calcMode={calcMode}
        hcIntervalByChannel={Object.fromEntries(results.map(r => [r.ch.id, r.hcIntervalResult]))}
      />

      {/* Shift Optimization Engine (MIP) */}
      <ShiftOptimizationEngine
        activeList={activeList}
        hcIntervalByChannel={Object.fromEntries(results.map(r => [r.ch.id, r.hcIntervalResult]))}
      />

      {/* Formula reference card — per channel (expand/collapse) */}
      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, overflow: "hidden", marginBottom: 16 }}>
        {/* Header — klik untuk expand/collapse */}
        <button
          onClick={() => setFormulaOpen(o => !o)}
          style={{ width: "100%", padding: "12px 16px", background: formulaOpen ? "#f3f4f6" : "#f9fafb",
            borderBottom: formulaOpen ? "1px solid #e5e7eb" : "none",
            fontFamily: "'Inter',sans-serif", fontWeight: 800, fontSize: 12, color: "#374151",
            display: "flex", alignItems: "center", gap: 10, cursor: "pointer",
            border: "none", textAlign: "left", transition: "background .15s" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8, flex: 1 }}>
            <span>Metode Perhitungan per Channel</span>
            <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 6, background: calcMode === 'erlang' ? "#D1102B" : "#0369a1", color: "#fff" }}>
              {calcMode === 'erlang' ? 'Mode: Erlang C' : 'Mode: Workload Model'}
            </span>
          </span>
          {/* Chevron icon */}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
            style={{ transition: "transform .2s", transform: formulaOpen ? "rotate(180deg)" : "rotate(0deg)", flexShrink: 0 }}>
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </button>
        {/* Content — hanya tampil saat open */}
        {formulaOpen && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: 0 }}>
          {[
            {
              group: "📞 Voice / Phone",
              color: "#D1102B", bg: "rgba(209,16,43,.04)",
              ref: calcMode === 'erlang' ? "Erlang (1917) · Erlang C (M/M/N/∞ Queue)" : "Simple Workload Model · ICMI WFM Standard",
              items: calcMode === 'erlang' ? [
                { name: "Model", formula: "Erlang C — M/M/N/∞ Queue",
                  desc: "Antrian infinite: caller diasumsikan selalu menunggu. Model ini paling konservatif dan menjadi standar industri WFM untuk voice/phone." },
                { name: "Traffic Intensity", formula: "A = CallsPerHour × AHT_sec ÷ 3600  (Erlang)",
                  desc: "Intensitas traffic dalam satuan Erlang. Merepresentasikan beban rata-rata per jam." },
                { name: "Agents (Raw)", formula: "N = min{n : 1 − C(n,A)·e^(−(n−A)·t/AHT) ≥ SLA%}\nlalu N = max(N, ⌈A ÷ MaxOccupancy⌉)",
                  desc: "N minimum agar SL ≥ target. Kemudian dicek terhadap max occupancy target (agen tidak boleh terlalu busy)." },
                { name: "SLA Metric", formula: "SL = % panggilan dijawab dalam T detik",
                  desc: "Contoh: 80% panggilan dijawab dalam 20 detik. Threshold T dalam detik." },
              ] : [
                { name: "Model", formula: "Simple Workload — Workload Model",
                  desc: "Tidak menggunakan teori antrian. FTE dihitung langsung dari beban kerja dan target occupancy. Lebih transparan dan mudah dijelaskan ke stakeholder." },
                { name: "Traffic Intensity", formula: "A = CallsPerHour × AHT_sec ÷ 3600  (Erlang)",
                  desc: "Intensitas traffic dalam satuan Erlang. Sama seperti Erlang C." },
                { name: "Agents (Raw)", formula: "N = ⌈A ÷ MaxOccupancy⌉",
                  desc: "Agen minimum agar occupancy tidak melebihi target. Tidak memperhitungkan SL/ASA — cocok untuk perencanaan kapasitas awal." },
                { name: "Catatan", formula: "SL tidak dihitung (—) pada mode ini",
                  desc: "Gunakan mode Erlang C jika SL/ASA adalah KPI utama. Mode Workload Model ideal untuk estimasi cepat atau validasi silang." },
              ]
            },
            {
              group: "💬 Live Chat / WhatsApp",
              color: "#7c3aed", bg: "rgba(124,58,237,.04)",
              ref: calcMode === 'erlang'
                ? "Erlang C + Concurrent Handling · Cleveland (2012) · Koole & Pot (2006)"
                : "Simple Workload Model · ICMI WFM Standard",
              items: calcMode === 'erlang' ? [
                { name: "Model", formula: "Erlang C with Concurrent Handling (Modified M/M/N)",
                  desc: "Ekstensi Erlang C untuk agen yang menangani beberapa chat sekaligus. Erlang dihitung di level 'slots' (kursi chat), bukan langsung di level agen." },
                { name: "Erlang Slots → Agents", formula: "Slots = findN(A, AHT, FRT, SLA%)\nRawAgents = ⌈Slots ÷ Concurrent⌉\nlalu RawAgents = max(RawAgents, ⌈A ÷ (MaxOcc × Conc)⌉)",
                  desc: "findN mencari minimum slots agar SL (FRT) terpenuhi. Dibagi concurrency untuk mendapat jumlah agen. Occupancy dihitung per slot: Occ = A/Slots." },
                { name: "SLA Metric", formula: "FRT = First Response Time (% chat dijawab dalam T detik/menit)",
                  desc: "Contoh: 80% chat mendapat balasan pertama dalam 60 detik." },
                { name: "Penting — Concurrency Band Effect", formula: "Slots 4,5,6 dengan Conc=3  →  semua ⌈/3⌉ = 2 agents\nSlots 7,8,9 dengan Conc=3  →  semua ⌈/3⌉ = 3 agents",
                  desc: "Kenaikan volume dalam satu band tidak menambah agen. Tapi saat Slots melewati kelipatan Concurrent (mis: 6→7), agen naik 1 sekaligus dan HC bisa lompat signifikan. Lihat penjelasan lengkap di bawah." },
              ] : [
                { name: "Model", formula: "Simple Workload — Workload Model",
                  desc: "Tidak menggunakan teori antrian. FTE dihitung langsung dari beban kerja dibagi occupancy dan concurrency." },
                { name: "Agents (Raw)", formula: "N = ⌈A ÷ (MaxOccupancy × Concurrent)⌉",
                  desc: "Agen minimum agar beban per agen tidak melebihi target occupancy. Concurrency langsung diperhitungkan dalam pembagi." },
                { name: "Occupancy", formula: "Occ = A ÷ (N × Concurrent) × 100%",
                  desc: "Occupancy dihitung dari beban aktual vs kapasitas agen × concurrency." },
                { name: "Catatan", formula: "SL tidak dihitung (—) pada mode ini",
                  desc: "Gunakan mode Erlang C jika FRT/SL adalah KPI utama. Mode Workload Model memberikan estimasi FTE yang lebih konservatif dan linear." },
              ]
            },
            {
              group: "📧 Email / Social Media",
              color: "#b45309", bg: "rgba(180,83,9,.04)",
              ref: calcMode === 'erlang'
                ? "Erlang C (TAT sebagai threshold) · A.K. Erlang (1917), M/M/N/∞ Queue"
                : "Workload Model · ICMI WFM Standard · Klungle & Maluchnik (1997)",
              items: calcMode === 'erlang' ? [
                { name: "Model", formula: "Erlang C — TAT sebagai SLA Threshold",
                  desc: "Erlang C dijalankan dengan TAT (Turnaround Time) sebagai threshold, bukan detik real-time. AHT efektif = AHT ÷ Concurrency (konsisten dengan Live Chat/WhatsApp)." },
                { name: "Agents (Raw)", formula: "AHT_eff = AHT ÷ Conc\nA_eff = AvgVol/jam × AHT_eff ÷ 3600\nSlots = min{N : SL(N, A_eff, AHT_eff, TAT_sec) ≥ targetSL}\nRawAgents = max(Slots, ⌈A_eff ÷ MaxOcc⌉)",
                  desc: "TAT dikonversi ke detik (mis. 24 jam → 86.400 detik) sebagai threshold Erlang C. Untuk TAT panjang, exp term mendekati 0 sehingga N ≈ ⌈A_eff⌉+1 (minimum agar sistem stabil)." },
                { name: "SLA Metric", formula: "SL = 1 − C(N,A) × e^(−(N−A)×TAT_sec/AHT_eff)",
                  desc: "TAT = % email/pesan direspons dalam X jam/hari/menit. Unit TAT dikonversi ke detik secara otomatis." },
                { name: "Catatan TAT panjang", formula: "TAT 24 jam → threshold 86.400 detik\nexp(−(N−A)×144) ≈ 0 untuk N > A → SL ≈ 1\nHasil: N ≈ ⌈A_eff⌉+1 (minimum stable agents)",
                  desc: "Dengan TAT sangat panjang, hampir tidak ada antrian tambahan yang diperlukan. Erlang C memberikan batas bawah kebutuhan agen agar sistem tidak kolaps." },
              ] : [
                { name: "Model", formula: "Deterministic Workload Model (M/G/N — simplified)",
                  desc: "Tidak menggunakan queuing stochastic. Menghitung total beban kerja dan membagi ke agen berdasarkan TAT (turnaround time) yang ditargetkan." },
                { name: "Agents (Raw)", formula: "Work/jam = AvgVol/jam × AHT ÷ 3600  (agent-hours)\nAgents_TAT = ⌈Work/jam ÷ (TAT_jam × Conc)⌉\nAgents_Occ = ⌈Work/jam ÷ (TAT_jam × MaxOcc × Conc)⌉\nRawAgents = max(Agents_TAT, Agents_Occ)",
                  desc: "TAT = turnaround time target (berapa jam email/pesan harus diselesaikan). Agen cukup agar setiap jam email bisa diselesaikan dalam TAT dengan occupancy yang acceptable." },
                { name: "SLA Metric", formula: "TAT = % email/pesan direspons dalam X jam (atau hari/menit)",
                  desc: "Contoh: 90% email direspons dalam 4 jam. Unit TAT dikonversi ke jam secara otomatis (menit÷60, hari×24)." },
              ]
            },
            ...(calcMode === 'erlang' ? [{
              group: "⚡ Concurrency Band Effect",
              color: "#0369a1", bg: "rgba(3,105,161,.03)",
              ref: "Emergent property dari Erlang C + integer arithmetic (ceil). Tidak ada nama formal dalam literatur — konsep diakui dalam praktik WFM: Cleveland (2012) Ch.8, Koole (2007) 'Call Center Mathematics'",
              items: [
                { name: "Definisi Band",
                  formula: "Band ke-k mencakup Slots ∈ [(k-1)×Conc+1 … k×Conc]\nContoh Conc=3: Band 1 = Slots 1-3, Band 2 = Slots 4-6, Band 3 = Slots 7-9",
                  desc: "Karena integer ceiling, semua nilai Slots dalam satu band menghasilkan RawAgents yang identik. Seluruh volume dalam satu band → HC yang sama." },
                { name: "Kenapa volume 13.000 dan 28.000 butuh HC yang sama?",
                  formula: "Jun: A=1.50 → Slots=4 → ⌈4/3⌉=2 → FTE=8 → HC=12\nJul: A=1.79 → Slots=4 → ⌈4/3⌉=2 → FTE=8 → HC=12\nAgu: A=2.35 → Slots=5 → ⌈5/3⌉=2 → FTE=8 → HC=12\nNov: A=3.24 → Slots=6 → ⌈6/3⌉=2 → FTE=8 → HC=12",
                  desc: "Slots 4, 5, dan 6 semuanya menghasilkan RawAgents=2 (Band 2, Conc=3). Volume bisa naik dari 13.000 ke 28.000 (+115%) tanpa tambahan HC — masih dalam satu band." },
                { name: "Kenapa 28.000 → 31.000 lompat 12 → 16 HC?",
                  formula: "Nov: A=3.24 → Slots=6 → ⌈6/3⌉=2 → FTE=8  → HC=12  (Band 2)\nDes: A=3.47 → Slots=7 → ⌈7/3⌉=3 → FTE=11 → HC=16  (Band 3)\nKenaikan: +3% traffic A → +50% raw agents → +37% FTE → +33% HC",
                  desc: "Melintasi batas band (Slots 6→7): RawAgents naik 1 (2→3). Ini memicu chain reaction: FinalAgents naik, FTE/Hari naik, Rec HC naik. Rekomendasi: monitor bulan sebelum batas band tercapai dan siapkan rekrutmen lebih awal." },
                { name: "Cara mengurangi dampak band",
                  formula: "Opsi 1: Turunkan Concurrent (mis: 3× → 2×) → band lebih kecil, lompatan lebih kecil\nOpsi 2: Naikkan MaxOccupancy → batas band bergeser\nOpsi 3: Recruitment buffer 1-2 bulan sebelum batas",
                  desc: "Trade-off: concurrency rendah = band lebih kecil (HC lebih responsif terhadap volume) tapi agen lebih terbebani. Concurrent tinggi = band besar (efisiensi lebih baik) tapi lompatan HC lebih drastis." },
              ]
            }] : []),
          ].map(({ group, color, bg, ref, items }) => (
            <div key={group} style={{ borderRight: "1px solid #e5e7eb", background: bg }}>
              <div style={{ padding: "8px 14px", borderBottom: "1px solid #e5e7eb" }}>
                <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 800, color, marginBottom: ref ? 4 : 0 }}>{group}</div>
                {ref && (
                  <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 9, color: "#9ca3af", lineHeight: 1.5 }}>
                    📚 {ref}
                  </div>
                )}
              </div>
              {items.map((item, i) => (
                <div key={item.name} style={{ padding: "10px 14px", borderBottom: i < items.length-1 ? "1px solid #f3f4f6" : "none" }}>
                  <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 11, fontWeight: 700, color: "#1a1a1a", marginBottom: 3 }}>{item.name}</div>
                  <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color, background: `${color}08`, padding: "3px 8px", borderRadius: 5, marginBottom: 5, lineHeight: 1.8, whiteSpace: "pre-line" }}>{item.formula}</div>
                  <div style={{ fontFamily: "'Inter',sans-serif", fontSize: 10, color: "#6b7280", lineHeight: 1.6 }}>{item.desc}</div>
                </div>
              ))}
            </div>
          ))}
        </div>
        )}
      </div>

      <div className="fc-btn-row">
        <button className="fc-btn-s" onClick={onBack}>← Kembali ke Parameter</button>
      </div>
    </div>
  );
}
