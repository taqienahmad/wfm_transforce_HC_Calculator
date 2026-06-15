/**
 * PPH (Price Per Hour) — Capacity Validator
 * Simple & compact: Mode → Input → Output A/B/C
 */

import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useCalendarStore } from "../../lib/calendarStore";
import { useHCStore } from "../../../store/hcStore";
import type { Project } from "../../../data/mockDb";
import {
  Phone, Mail, MessageSquare, Smartphone, Globe,
  CheckCircle2, AlertTriangle, XCircle, ChevronDown, ChevronUp,
  Download, Info, Zap, Calendar, Search, X, Users,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

type WorkPattern = "5x8" | "6x7" | "4x10" | "custom";
type PPHMethod   = "dynamic" | "fixed";

interface WorkCalendar {
  year:               number;
  month:              number;
  pattern:            WorkPattern;
  customDaysPerWeek:  number;
  shiftHoursPerDay:   number;
  workingDays:        number;
  manualOverride:     boolean;
  publicHolidays:     number;
  pphMethod:          PPHMethod;
  fixedHoursPerMonth: number;
}

interface ChannelRow {
  id:          string;
  label:       string;
  color:       string;
  enabled:     boolean;
  committedHC: number;   // HC billable ke client
  bufferHC:    number;   // buffer internal vendor
  ahtMinutes:  number;
  concurrent:  number;
  shrinkage:   number;
  occupancy:   number;
  forecastVol: number;   // target/forecast volume
}

interface CalcRow {
  id:               string;
  label:            string;
  color:            string;
  committedHC:      number;
  bufferHC:         number;
  totalHC:          number;
  grossHrsPerAgent: number;  // = gh
  billableHours:    number;  // committedHC × gh (tagihan client)
  netProductiveHrs: number;  // totalHC × gh × (1−shrinkage)
  productiveCoverage: number; // netProductiveHrs / billableHours × 100
  volumeCapacity:   number;
  forecastVol:      number;
  volGap:           number;
  volStatus:        "ok" | "warning" | "shortfall" | "unchecked";
  hrsStatus:        "ok" | "warning" | "low";
}

// ── Scheduling param types ─────────────────────────────────────────────────────
type IntradayTemplate = "flat" | "morning-peak" | "bimodal" | "evening-peak" | "custom";
type OffDayPattern    = "rolling" | "fixed-weekend" | "custom";

interface ShiftCode {
  id:           string;   // uuid-like key
  code:         string;   // e.g. "PAGI", "SORE", "S1"
  name:         string;   // e.g. "Shift Pagi"
  startTime:    string;   // "07:00"
  endTime:      string;   // "15:00"
  breakMinutes: number;
  keterangan:   string;
}

interface ShiftConfig {
  channelId:          string;
  opsStart:           string;   // "08:00"
  opsEnd:             string;   // "22:00"
  shiftCount:         1 | 2 | 3;
  breakMinutes:       number;   // fallback when no shift library
  minStaff:           number;
  assignedShiftCodes: string[]; // IDs from shiftLibrary; empty = use shiftCount
}

interface ShrinkBreakdown {
  channelId:      string;
  plannedFloor:   number; // % – briefing, coaching, training on-floor
  plannedAbsence: number; // % – cuti, izin terencana
  unplanned:      number; // % – sakit, alpha tidak terencana
}

interface RampWeek {
  week:         number;
  productivity: number; // 0–100%
}

interface SLAChannelConfig {
  target:  number;                     // % e.g. 80
  seconds: number;                     // SLA threshold e.g. 20
  method:  "erlang-c" | "workload";
}

interface SchedulingParams {
  shiftLibrary:     ShiftCode[];
  shiftConfigs:     ShiftConfig[];
  intradayTemplate: IntradayTemplate;
  intradayHourly:   number[];   // 24 nilai, sum ≈ 100
  dowWeights:       number[];   // [Sen,Sel,Rab,Kam,Jum,Sab,Min], sum ≈ 100
  shrinkBreakdowns: ShrinkBreakdown[];
  slaConfig:        Record<string, SLAChannelConfig>;  // channelId → SLA config
  // New project
  goLiveDate:       string;
  trainingWeeks:    number;
  rampWeeks:        RampWeek[];
  // Existing project
  adherencePct:     number;
  offDayPattern:    OffDayPattern;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const MONTH_NAMES    = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MONTH_NAMES_ID = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

// HolidayEntry shape used within PPHCalc (re-exported from calendarStore)
interface HolidayEntry { date: string; name: string; approx?: boolean }

const WORK_PATTERNS: { id: WorkPattern; label: string; hours: number; desc: string }[] = [
  { id: "5x8",    label: "5×8",    hours: 8,  desc: "40 jam/minggu" },
  { id: "6x7",    label: "6×7",    hours: 7,  desc: "42 jam/minggu" },
  { id: "4x10",   label: "4×10",   hours: 10, desc: "40 jam/minggu" },
  { id: "custom", label: "Custom", hours: 8,  desc: "Manual"         },
];

const CHANNEL_ICONS: Record<string, React.ElementType> = {
  phone: Phone, email: Mail, livechat: MessageSquare, whatsapp: Smartphone, socmed: Globe,
};

const DEFAULT_CHANNELS: ChannelRow[] = [
  { id:"phone",    label:"Phone",        color:"#b91c1c", enabled:true,  committedHC:50, bufferHC:0, ahtMinutes:5,  concurrent:1, shrinkage:25, occupancy:80, forecastVol:0 },
  { id:"email",    label:"Email",        color:"#d97706", enabled:false, committedHC:10, bufferHC:0, ahtMinutes:8,  concurrent:5, shrinkage:25, occupancy:75, forecastVol:0 },
  { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:20, bufferHC:0, ahtMinutes:12, concurrent:3, shrinkage:25, occupancy:75, forecastVol:0 },
  { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:false, committedHC:15, bufferHC:0, ahtMinutes:10, concurrent:4, shrinkage:25, occupancy:75, forecastVol:0 },
  { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:false, committedHC:5,  bufferHC:0, ahtMinutes:6,  concurrent:5, shrinkage:25, occupancy:75, forecastVol:0 },
];

// ── Project integration ────────────────────────────────────────────────────────

function getProjectCode(p: Pick<Project, "project_id" | "project_name">): string {
  const name  = p.project_name.replace(/^Project\s+/i, "");
  const words = name.split(/[\s\-]+/);
  const abbr  = words.slice(0, 3).map(w => (w[0] ?? "")).join("").toUpperCase().padEnd(2, "X");
  return `${abbr}-${String(p.project_id).padStart(3, "0")}`;
}

// Per-project channel presets.  key = project_id
const PROJECT_CHANNEL_CONFIGS: Record<number, ChannelRow[]> = {
  // 1 — Project Alpha · PT Garuda Logistics (field ops + dispatch)
  1: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:35, bufferHC:0, ahtMinutes:5,  concurrent:1, shrinkage:22, occupancy:82, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:true,  committedHC:8,  bufferHC:0, ahtMinutes:7,  concurrent:4, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:5,  concurrent:3, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:3, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:22, occupancy:75, forecastVol:0 },
  ],
  // 2 — Project Beta · PT Lion Parcel (courier)
  2: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:25, bufferHC:0, ahtMinutes:4,  concurrent:1, shrinkage:23, occupancy:80, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:true,  committedHC:12, bufferHC:0, ahtMinutes:5,  concurrent:3, shrinkage:23, occupancy:75, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:4, shrinkage:23, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:7,  concurrent:3, shrinkage:23, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:23, occupancy:75, forecastVol:0 },
  ],
  // 3 — Project CS-One · PT Telkom (customer experience, multi-channel)
  3: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:60, bufferHC:0, ahtMinutes:6,  concurrent:1, shrinkage:25, occupancy:80, forecastVol:0 },
    { id:"whatsapp", label:"SMS",          color:"#d97706", enabled:true,  committedHC:15, bufferHC:0, ahtMinutes:3,  concurrent:2, shrinkage:25, occupancy:75, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#ea580c", enabled:true,  committedHC:10, bufferHC:0, ahtMinutes:8,  concurrent:5, shrinkage:25, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:true,  committedHC:10, bufferHC:0, ahtMinutes:7,  concurrent:3, shrinkage:25, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:true,  committedHC:5,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:25, occupancy:75, forecastVol:0 },
  ],
  // 4 — Project Gamma · PT Pelindo (logistics coordination)
  4: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:20, bufferHC:0, ahtMinutes:5,  concurrent:1, shrinkage:22, occupancy:80, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:true,  committedHC:6,  bufferHC:0, ahtMinutes:9,  concurrent:4, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:5,  concurrent:3, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:3, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:22, occupancy:75, forecastVol:0 },
  ],
  // 5 — Project Delta · PT Pertamina (energy sector)
  5: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:30, bufferHC:0, ahtMinutes:7,  concurrent:1, shrinkage:24, occupancy:78, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:true,  committedHC:8,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:24, occupancy:75, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:true,  committedHC:10, bufferHC:0, ahtMinutes:6,  concurrent:3, shrinkage:24, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:3, shrinkage:24, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:24, occupancy:75, forecastVol:0 },
  ],
  // 6 — Project Infra-Core · Internal (IT support)
  6: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:8,  bufferHC:0, ahtMinutes:12, concurrent:1, shrinkage:20, occupancy:75, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:true,  committedHC:5,  bufferHC:0, ahtMinutes:15, concurrent:5, shrinkage:20, occupancy:75, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:3, shrinkage:20, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:10, concurrent:3, shrinkage:20, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:20, occupancy:75, forecastVol:0 },
  ],
  // 7 — Project BO-Admin · Internal (back office)
  7: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:10, bufferHC:0, ahtMinutes:6,  concurrent:1, shrinkage:22, occupancy:78, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:true,  committedHC:8,  bufferHC:0, ahtMinutes:10, concurrent:4, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:5,  concurrent:3, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:3, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:22, occupancy:75, forecastVol:0 },
  ],
  // 8 — Project DA-Insight · PT Unilever (data analytics support)
  8: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:12, bufferHC:0, ahtMinutes:8,  concurrent:1, shrinkage:22, occupancy:78, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:true,  committedHC:6,  bufferHC:0, ahtMinutes:12, concurrent:5, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:6,  concurrent:3, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:3, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:22, occupancy:75, forecastVol:0 },
  ],
  // 9 — Project Epsilon · PT Pos Indonesia (postal / courier)
  9: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:20, bufferHC:0, ahtMinutes:5,  concurrent:1, shrinkage:23, occupancy:80, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:true,  committedHC:10, bufferHC:0, ahtMinutes:4,  concurrent:3, shrinkage:23, occupancy:75, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:4, shrinkage:23, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:3, shrinkage:23, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:23, occupancy:75, forecastVol:0 },
  ],
  // 10 — Project CC-Prime · PT Tokopedia (e-commerce contact center, all channels)
  10: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:80, bufferHC:0, ahtMinutes:5,  concurrent:1, shrinkage:27, occupancy:82, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:true,  committedHC:20, bufferHC:0, ahtMinutes:8,  concurrent:5, shrinkage:27, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:true,  committedHC:30, bufferHC:0, ahtMinutes:7,  concurrent:3, shrinkage:27, occupancy:75, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:true,  committedHC:25, bufferHC:0, ahtMinutes:6,  concurrent:3, shrinkage:27, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:true,  committedHC:10, bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:27, occupancy:75, forecastVol:0 },
  ],
  // 11 — Project Zeta · PT JNE (courier, chat-heavy)
  11: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:18, bufferHC:0, ahtMinutes:4,  concurrent:1, shrinkage:23, occupancy:80, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:true,  committedHC:15, bufferHC:0, ahtMinutes:5,  concurrent:3, shrinkage:23, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:true,  committedHC:5,  bufferHC:0, ahtMinutes:8,  concurrent:4, shrinkage:23, occupancy:75, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:4, shrinkage:23, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:7,  concurrent:3, shrinkage:23, occupancy:75, forecastVol:0 },
  ],
  // 12 — Project Eta · PT Chevron (energy, voice-heavy)
  12: [
    { id:"phone",    label:"Voice Call",   color:"#b91c1c", enabled:true,  committedHC:22, bufferHC:0, ahtMinutes:8,  concurrent:1, shrinkage:22, occupancy:78, forecastVol:0 },
    { id:"email",    label:"Email",        color:"#d97706", enabled:true,  committedHC:7,  bufferHC:0, ahtMinutes:12, concurrent:4, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"whatsapp", label:"WhatsApp",     color:"#15803d", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:6,  concurrent:3, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"livechat", label:"Live Chat",    color:"#7c3aed", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:8,  concurrent:3, shrinkage:22, occupancy:75, forecastVol:0 },
    { id:"socmed",   label:"Social Media", color:"#0369a1", enabled:false, committedHC:0,  bufferHC:0, ahtMinutes:10, concurrent:5, shrinkage:22, occupancy:75, forecastVol:0 },
  ],
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function calcWorkingDays(year: number, month: number, p: WorkPattern, customDays: number, holidays: number): number {
  const days = new Date(year, month + 1, 0).getDate();
  let n = 0;
  for (let d = 1; d <= days; d++) {
    const dow = new Date(year, month, d).getDay();
    if      (p === "5x8"    && dow >= 1 && dow <= 5) n++;
    else if (p === "6x7"    && dow >= 1 && dow <= 6) n++;
    else if (p === "4x10"   && dow >= 1 && dow <= 4) n++;
    else if (p === "custom" && dow !== 0 && dow <= customDays) n++;
  }
  return Math.max(0, n - holidays);
}

function getGrossHours(cal: WorkCalendar): number {
  return cal.pphMethod === "fixed"
    ? cal.fixedHoursPerMonth
    : cal.workingDays * cal.shiftHoursPerDay;
}

// Buffer to make Net Productive Hours ≥ Billable Hours
function suggestBufferHrs(committedHC: number, shrinkage: number): number {
  if (shrinkage <= 0 || committedHC <= 0) return 0;
  return Math.ceil(committedHC * (shrinkage / 100) / (1 - shrinkage / 100));
}

// Buffer to make Vol Capacity ≥ Forecast Volume
function suggestBufferVol(ch: ChannelRow, gh: number): number {
  if (ch.forecastVol <= 0 || ch.committedHC <= 0) return 0;
  const prodMin           = gh * (1 - ch.shrinkage / 100) * 60;
  const capacityPerAgent  = prodMin * (ch.occupancy / 100) * ch.concurrent;
  if (capacityPerAgent <= 0) return 0;
  const neededTotalHC = Math.ceil((ch.forecastVol * ch.ahtMinutes) / capacityPerAgent);
  return Math.max(0, neededTotalHC - ch.committedHC);
}

// Alias for backward compatibility
function suggestBuffer(committedHC: number, shrinkage: number): number {
  return suggestBufferHrs(committedHC, shrinkage);
}

// ── Scheduling helpers ────────────────────────────────────────────────────────
const DOW_LABELS = ["Sen","Sel","Rab","Kam","Jum","Sab","Min"];

function normTo100(arr: number[]): number[] {
  const sum = arr.reduce((a, b) => a + b, 0);
  if (sum === 0) return Array(arr.length).fill(+(100 / arr.length).toFixed(1));
  return arr.map(v => +((v / sum) * 100).toFixed(1));
}

const INTRADAY_PRESETS: Record<Exclude<IntradayTemplate,"custom">, number[]> = {
  flat:           normTo100(Array(24).fill(1)),
  "morning-peak": normTo100([0.2,0.1,0.1,0.1,0.3,0.8,3,6.5,9.5,9,8,6,5.5,5,5,5,4,3.5,3,2.5,2,1.5,1,0.4]),
  bimodal:        normTo100([0.2,0.1,0.1,0.1,0.3,0.8,2,5,8.5,8.5,6.5,5,5.5,7,8.5,7.5,6,5,3.5,2.5,2,1.5,1,0.5]),
  "evening-peak": normTo100([0.3,0.2,0.1,0.1,0.3,0.8,1.5,3,5,5.5,5,5,5.5,6,7,7.5,7.5,7,6.5,6,5.5,4.5,3,2]),
};

const INTRADAY_TEMPLATE_LABELS: Record<IntradayTemplate, string> = {
  flat:           "Flat (merata sepanjang hari)",
  "morning-peak": "Morning Peak (puncak pagi 09–11)",
  bimodal:        "Bimodal (puncak pagi & sore)",
  "evening-peak": "Evening Peak (membangun ke sore)",
  custom:         "Custom (input manual)",
};

function defaultSLAConfig(ch: ChannelRow): SLAChannelConfig {
  if (ch.concurrent === 1)        return { target: 80, seconds: 20,  method: "erlang-c" };
  if (ch.id === "livechat")       return { target: 80, seconds: 30,  method: "workload"  };
  if (ch.id === "whatsapp")       return { target: 85, seconds: 60,  method: "workload"  };
  return                                 { target: 90, seconds: 300, method: "workload"  };
}

function defaultSchedParams(channels: ChannelRow[]): SchedulingParams {
  const active = channels.filter(c => c.enabled);
  return {
    shiftLibrary: [],
    shiftConfigs: active.map(ch => ({
      channelId: ch.id,
      opsStart:           ch.id === "phone" ? "07:00" : "08:00",
      opsEnd:             ch.id === "phone" ? "22:00" : "20:00",
      shiftCount:         (ch.id === "phone" ? 2 : 1) as 1|2|3,
      breakMinutes:       60,
      minStaff:           1,
      assignedShiftCodes: [],
    })),
    intradayTemplate: "bimodal",
    intradayHourly:   INTRADAY_PRESETS["bimodal"],
    dowWeights:       normTo100([18,16,16,15,14,12,9]),
    shrinkBreakdowns: active.map(ch => {
      const pf = Math.round(ch.shrinkage * 0.30);
      const pa = Math.round(ch.shrinkage * 0.40);
      return { channelId: ch.id, plannedFloor: pf, plannedAbsence: pa, unplanned: Math.max(0, ch.shrinkage - pf - pa) };
    }),
    slaConfig: Object.fromEntries(active.map(ch => [ch.id, defaultSLAConfig(ch)])),
    goLiveDate:    "",
    trainingWeeks: 4,
    rampWeeks: [
      { week:1, productivity:60 }, { week:2, productivity:75 },
      { week:3, productivity:85 }, { week:4, productivity:95 },
    ],
    adherencePct:  90,
    offDayPattern: "rolling",
  };
}

function calcRow(ch: ChannelRow, gh: number): CalcRow {
  const totalHC          = ch.committedHC + ch.bufferHC;
  const billableHours    = ch.committedHC * gh;                                      // client pays committed only
  const prodPerAgent     = gh * (1 - ch.shrinkage / 100);
  const netProductiveHrs = totalHC * prodPerAgent;
  const productiveCoverage = billableHours > 0 ? (netProductiveHrs / billableHours) * 100 : 0;

  // Volume capacity
  const prodMinPerAgent  = prodPerAgent * 60;
  const capacityMin      = totalHC * prodMinPerAgent * (ch.occupancy / 100) * ch.concurrent;
  const volumeCapacity   = ch.ahtMinutes > 0 ? Math.floor(capacityMin / ch.ahtMinutes) : 0;

  const fv       = ch.forecastVol;
  const volGap   = fv > 0 ? volumeCapacity - fv : 0;
  const volRatio = fv > 0 && volumeCapacity > 0 ? fv / volumeCapacity : 0;
  const volStatus: CalcRow["volStatus"] = fv === 0 ? "unchecked"
    : volRatio > 1 ? "shortfall" : volRatio > 0.85 ? "warning" : "ok";

  const hrsStatus: CalcRow["hrsStatus"] = productiveCoverage >= 100 ? "ok"
    : productiveCoverage >= 85 ? "warning" : "low";

  return {
    id: ch.id, label: ch.label, color: ch.color,
    committedHC: ch.committedHC, bufferHC: ch.bufferHC, totalHC,
    grossHrsPerAgent: gh, billableHours, netProductiveHrs, productiveCoverage,
    volumeCapacity, forecastVol: fv, volGap, volStatus, hrsStatus,
  };
}

// ── Tooltip helper (portal-based — escapes overflow:hidden/auto clipping) ─────
function Tip({ text, children }: { text: string; children: React.ReactNode }) {
  const ref  = useRef<HTMLSpanElement>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  function show() {
    if (ref.current) setRect(ref.current.getBoundingClientRect());
  }
  function hide() { setRect(null); }

  const tooltip = rect ? createPortal(
    <div style={{
      position: "fixed",
      left:  rect.left + rect.width / 2,
      top:   rect.top - 8,
      transform: "translate(-50%, -100%)",
      zIndex: 99999,
      pointerEvents: "none",
    }}
      className="w-60 bg-gray-900 text-white text-[9px] leading-relaxed px-2.5 py-2 rounded-xl shadow-2xl whitespace-normal text-left font-normal normal-case tracking-normal">
      {text}
      <div className="absolute top-full left-1/2 -translate-x-1/2 border-[5px] border-transparent border-t-gray-900" />
    </div>,
    document.body,
  ) : null;

  return (
    <>
      <span ref={ref} className="inline-flex items-center gap-0.5 cursor-help"
        onMouseEnter={show} onMouseLeave={hide}>
        {children}
      </span>
      {tooltip}
    </>
  );
}

// ── Small components ──────────────────────────────────────────────────────────

function SCard({ title, children, className = "" }: { title?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white border border-gray-100 rounded-2xl shadow-sm ${className}`}>
      {title && (
        <div className="px-4 py-3 border-b border-gray-100">
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray">{title}</p>
        </div>
      )}
      {children}
    </div>
  );
}

function NI({ value, onChange, min = 0, max, step = 1, w = "w-14", unit, disabled }: {
  value: number; onChange: (v: number) => void;
  min?: number; max?: number; step?: number; w?: string; unit?: string; disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-0.5 justify-end">
      <input
        type="number" value={value || ""} min={min} max={max} step={step} disabled={disabled}
        onChange={e => onChange(parseFloat(e.target.value) || 0)}
        className={`${w} border border-gray-200 rounded-md px-1.5 py-[3px] text-[11px] font-medium
          text-right bg-white focus:outline-none focus:ring-1 focus:ring-active-red/40
          focus:border-active-red/50 hover:border-gray-300 transition-colors
          disabled:opacity-40 disabled:cursor-not-allowed`}
      />
      {unit && <span className="text-[9px] text-gray-400 w-4 flex-shrink-0">{unit}</span>}
    </div>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)}
      className={`relative w-8 h-[18px] rounded-full transition-all flex-shrink-0 ${on ? "bg-black" : "bg-gray-200"}`}
    >
      <span className="absolute top-[2px] w-[14px] h-[14px] bg-white rounded-full shadow transition-all"
        style={{ left: on ? "calc(100% - 16px)" : "2px" }} />
    </button>
  );
}

function StatusPill({ status }: { status: "ok" | "warning" | "shortfall" | "low" | "unchecked" }) {
  if (status === "ok")        return <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md"><CheckCircle2 className="w-2.5 h-2.5"/>OK</span>;
  if (status === "warning")   return <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md"><AlertTriangle className="w-2.5 h-2.5"/>Warning</span>;
  if (status === "shortfall") return <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md"><XCircle className="w-2.5 h-2.5"/>Shortfall</span>;
  if (status === "low")       return <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md"><XCircle className="w-2.5 h-2.5"/>Low</span>;
  return <span className="text-[9px] text-gray-300">—</span>;
}

function CovBar({ pct }: { pct: number }) {
  const color = pct >= 100 ? "#22c55e" : pct >= 85 ? "#f59e0b" : "#ef4444";
  const bg    = pct >= 100 ? "#dcfce7" : pct >= 85 ? "#fef3c7" : "#fee2e2";
  return (
    <div className="flex items-center gap-1.5 min-w-[72px]">
      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: bg }}>
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, backgroundColor: color }} />
      </div>
      <span className="text-[10px] font-black w-8 text-right tabular-nums" style={{ color }}>{Math.round(pct)}%</span>
    </div>
  );
}

const TH = ({ children, right }: { children: React.ReactNode; right?: boolean }) => (
  <th className={`py-2 px-3 text-[8px] font-black uppercase tracking-widest text-neutral-gray border-b border-gray-100 ${right ? "text-right" : "text-left"}`}>
    {children}
  </th>
);

// ── Section 1: Mode + Calendar ────────────────────────────────────────────────

interface ModeCalProps {
  cal: WorkCalendar;
  onChange: (u: Partial<WorkCalendar>) => void;
  projectMode: "new" | "existing";
  projects: Project[];
  selectedProjectId: number | null;
  onProjectSelect: (id: number | null) => void;
}

function ModeCalSection({ cal, onChange, projectMode, projects, selectedProjectId, onProjectSelect }: ModeCalProps) {
  const now      = new Date();
  const calStore = useCalendarStore();
  const isDyn    = cal.pphMethod === "dynamic";

  const patternKey  = cal.pattern === "5x8" ? "mon-fri" : cal.pattern === "6x7" ? "mon-sat" : cal.pattern === "4x10" ? "mon-thu" : "mon-fri";
  const storeHols   = calStore.getWeekdayHolidays(cal.year, cal.month, patternKey);

  const rawDays     = calcWorkingDays(cal.year, cal.month, cal.pattern, cal.customDaysPerWeek, 0);
  const autoDays    = calcWorkingDays(cal.year, cal.month, cal.pattern, cal.customDaysPerWeek, storeHols.length);
  const days        = cal.manualOverride ? cal.workingDays : autoDays;
  const gh          = isDyn ? days * cal.shiftHoursPerDay : cal.fixedHoursPerMonth;
  const pattern     = WORK_PATTERNS.find(p => p.id === cal.pattern)!;

  // Project dropdown state
  const [dropOpen, setDropOpen]     = useState(false);
  const [search, setSearch]         = useState("");
  const dropRef                     = useRef<HTMLDivElement>(null);
  const selectedProject             = projects.find(p => p.project_id === selectedProjectId) ?? null;

  useEffect(() => {
    function onOut(e: MouseEvent) {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setDropOpen(false);
    }
    document.addEventListener("mousedown", onOut);
    return () => document.removeEventListener("mousedown", onOut);
  }, []);

  const filteredProjects = projects.filter(p =>
    p.project_name.toLowerCase().includes(search.toLowerCase()) ||
    p.client_name.toLowerCase().includes(search.toLowerCase()) ||
    getProjectCode(p).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SCard className="p-4">
      <div className="flex flex-wrap items-start gap-4">

        {/* ── PILIH PROJECT (only in existing mode) ── */}
        {projectMode === "existing" && (
          <>
            <div className="flex-shrink-0 relative" ref={dropRef}>
              <p className="text-[8px] font-black uppercase tracking-widest text-neutral-gray mb-2">Pilih Project</p>
              {/* Trigger button */}
              <button
                onClick={() => { setDropOpen(o => !o); setSearch(""); }}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border transition-all min-w-[220px] text-left ${
                  selectedProject
                    ? "border-gray-800 bg-gray-900 text-white"
                    : "border-gray-200 bg-white text-neutral-gray hover:border-gray-300"
                }`}
              >
                {selectedProject ? (
                  <>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-black leading-tight truncate">{selectedProject.project_name}</p>
                      <p className="text-[8px] text-gray-400 leading-tight">{getProjectCode(selectedProject)}</p>
                    </div>
                  </>
                ) : (
                  <span className="text-[10px] flex-1">Pilih project...</span>
                )}
                <ChevronDown className={`w-3 h-3 flex-shrink-0 transition-transform ${dropOpen ? "rotate-180" : ""} ${selectedProject ? "text-gray-400" : "text-gray-400"}`} />
              </button>

              {/* Dropdown panel */}
              {dropOpen && (
                <div className="absolute top-full left-0 mt-1.5 w-[280px] bg-white border border-gray-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                  {/* Search */}
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100">
                    <Search className="w-3 h-3 text-gray-400 flex-shrink-0" />
                    <input
                      autoFocus
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      placeholder="Cari project..."
                      className="flex-1 text-[11px] outline-none placeholder:text-gray-300"
                    />
                    {search && (
                      <button onClick={() => setSearch("")} className="text-gray-300 hover:text-gray-500">
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {/* Project list */}
                  <div className="max-h-48 overflow-y-auto">
                    {filteredProjects.length === 0 ? (
                      <p className="px-3 py-4 text-[10px] text-gray-300 text-center">Tidak ada project ditemukan</p>
                    ) : filteredProjects.map(p => (
                      <button
                        key={p.project_id}
                        onClick={() => { onProjectSelect(p.project_id); setDropOpen(false); }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-gray-50 ${
                          selectedProjectId === p.project_id ? "bg-gray-50" : ""
                        }`}
                      >
                        <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                          <Users className="w-3.5 h-3.5 text-gray-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-black text-gray-800 leading-tight truncate">{p.project_name}</p>
                          <p className="text-[8px] text-gray-400 leading-tight">{getProjectCode(p)}</p>
                        </div>
                        {selectedProjectId === p.project_id && (
                          <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                  {/* Footer */}
                  <div className="border-t border-gray-100 px-3 py-2">
                    <button className="flex items-center gap-1.5 text-[9px] font-black text-active-red hover:opacity-80 transition-opacity">
                      <Users className="w-3 h-3" />
                      Kelola Project
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        <div className="w-px h-10 bg-gray-200 self-center hidden sm:block" />

        {/* ── METODE PPH ── */}
        <div className="flex-shrink-0">
          <p className="text-[8px] font-black uppercase tracking-widest text-neutral-gray mb-2">Metode PPH</p>
          <div className="flex gap-1.5 p-1 bg-gray-100 rounded-xl w-fit">
            {(["dynamic","fixed"] as PPHMethod[]).map(m => (
              <button key={m} onClick={() => onChange({ pphMethod: m })}
                className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  cal.pphMethod === m ? "bg-black text-white shadow" : "text-neutral-gray hover:bg-white"
                }`}
              >
                {m === "dynamic" ? "Dinamis" : "Fixed"}
              </button>
            ))}
          </div>
        </div>

        <div className="w-px h-10 bg-gray-200 self-center hidden sm:block" />

        {/* Month & Year */}
        <div className="flex-shrink-0">
          <p className="text-[8px] font-black uppercase tracking-widest text-neutral-gray mb-2">Periode</p>
          <div className="flex gap-1.5">
            <select value={cal.month} onChange={e => onChange({ month: +e.target.value, manualOverride: false })}
              className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-black focus:outline-none focus:ring-1 focus:ring-active-red/30"
            >
              {MONTH_NAMES.map((m, i) => <option key={i} value={i}>{m}</option>)}
            </select>
            <select value={cal.year} onChange={e => onChange({ year: +e.target.value, manualOverride: false })}
              className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-black w-20 focus:outline-none focus:ring-1 focus:ring-active-red/30"
            >
              {[now.getFullYear()-1, now.getFullYear(), now.getFullYear()+1].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>

        {isDyn ? (
          <>
            <div className="w-px h-10 bg-gray-200 self-center hidden sm:block" />
            {/* Work pattern */}
            <div className="flex-shrink-0">
              <p className="text-[8px] font-black uppercase tracking-widest text-neutral-gray mb-2">Pola Kerja</p>
              <div className="flex gap-1">
                {WORK_PATTERNS.map(p => (
                  <button key={p.id} onClick={() => onChange({ pattern: p.id, shiftHoursPerDay: p.hours, manualOverride: false })}
                    title={p.desc}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${
                      cal.pattern === p.id ? "bg-black text-white" : "border border-gray-200 text-neutral-gray hover:bg-gray-50"
                    }`}
                  >{p.label}</button>
                ))}
              </div>
            </div>

            <div className="w-px h-10 bg-gray-200 self-center hidden sm:block" />
            {/* Days / Hours inputs — shows equation: Kalender − Libur = Efektif */}
            <div className="flex-shrink-0">
              <p className="text-[8px] font-black uppercase tracking-widest text-neutral-gray mb-2">Hari &amp; Jam Kerja</p>
              <div className="flex items-center gap-2 flex-wrap">

                {/* Step 1: Raw calendar days from pattern */}
                <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-2 py-[3px]">
                  <span className="text-[9px] text-neutral-gray">Kal:</span>
                  <span className="text-[11px] font-black text-neutral-gray tabular-nums">{rawDays}</span>
                  <span className="text-[9px] text-neutral-gray/60">h</span>
                </div>

                {/* Step 2: Holiday deduction (visible only when there are holidays) */}
                {storeHols.length > 0 && (
                  <>
                    <span className="text-[11px] font-black text-rose-400">−</span>
                    <div className="relative group">
                      <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-[3px] cursor-help">
                        <span className="text-[9px] font-black text-rose-500">Libur:</span>
                        <span className="text-[11px] font-black text-rose-600 tabular-nums">{storeHols.length}</span>
                        <span className="text-[9px] text-rose-400">h</span>
                      </div>
                      {/* Tooltip listing holiday names */}
                      <div className="absolute left-0 top-full mt-1 z-50 hidden group-hover:block
                        bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2 min-w-[200px]">
                        <p className="text-[8px] font-black uppercase tracking-widest text-neutral-gray mb-1.5">
                          Libur pada hari kerja — {storeHols.length} hari
                        </p>
                        {storeHols.map(h => (
                          <div key={h.id} className="flex items-center gap-2 text-[9px] py-0.5">
                            <span className="font-black text-rose-500 w-10 flex-shrink-0">
                              {h.date.slice(8)}/{h.date.slice(5,7)}
                            </span>
                            <span className="text-neutral-gray leading-tight">
                              {h.name}
                              {h.approx && <span className="text-[7px] italic opacity-50"> *</span>}
                            </span>
                          </div>
                        ))}
                        <p className="text-[7px] text-neutral-gray/40 mt-1.5 italic">
                          Dari Kalender Kerja · hover untuk lihat detail
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-black text-neutral-gray/40">=</span>
                  </>
                )}

                {/* Step 3: Effective working days (editable for manual override) */}
                <div className="flex items-center gap-1.5">
                  {storeHols.length > 0 && (
                    <span className="text-[9px] font-black text-emerald-700">Efektif:</span>
                  )}
                  {storeHols.length === 0 && (
                    <span className="text-[10px] text-neutral-gray">Hari:</span>
                  )}
                  <NI value={days} onChange={v => onChange({ workingDays: Math.max(1, v), manualOverride: true })} min={1} max={31} w="w-12" />
                  {cal.manualOverride && (
                    <button onClick={() => onChange({ workingDays: autoDays, manualOverride: false })}
                      className="text-[9px] text-neutral-gray hover:text-active-red transition-colors" title="Reset ke otomatis">↺</button>
                  )}
                </div>

                {/* Hours per day */}
                <div className="w-px h-4 bg-gray-200 mx-0.5" />
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-neutral-gray">Jam:</span>
                  <NI value={cal.shiftHoursPerDay} onChange={v => onChange({ shiftHoursPerDay: Math.min(24, Math.max(1, v)) })} min={1} max={24} w="w-12" unit="j" />
                </div>

              </div>
            </div>
          </>
        ) : (
          <>
            <div className="w-px h-10 bg-gray-200 self-center hidden sm:block" />
            {/* Fixed hours */}
            <div className="flex-shrink-0">
              <p className="text-[8px] font-black uppercase tracking-widest text-neutral-gray mb-2">Fixed Hours / Agent / Bulan</p>
              <div className="flex items-center gap-2">
                <NI value={cal.fixedHoursPerMonth} onChange={v => onChange({ fixedHoursPerMonth: Math.max(1, v) })} min={1} max={744} w="w-20" unit="jam" />
                <div className="flex gap-1">
                  {[160, 168, 173, 176].map(h => (
                    <button key={h} onClick={() => onChange({ fixedHoursPerMonth: h })}
                      className={`px-2 py-1 rounded-md text-[9px] font-black transition-all ${
                        cal.fixedHoursPerMonth === h ? "bg-black text-white" : "border border-gray-200 text-neutral-gray hover:bg-gray-50"
                      }`}
                    >{h}</button>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Gross hours badge — dark card */}
        <div className="ml-auto flex-shrink-0 self-center">
          <div className="rounded-xl px-5 py-3 text-center bg-gray-900 min-w-[140px]">
            <p className="text-[8px] font-black uppercase tracking-widest text-gray-400 mb-0.5">Gross H / Agent</p>
            <div className="flex items-center justify-center gap-1.5">
              <span className="text-2xl font-black text-white leading-none">{gh}</span>
              <span className="text-sm font-medium text-gray-300">jam</span>
            </div>
            <p className="text-[8px] text-gray-500 mt-1">
              {isDyn
                ? storeHols.length > 0
                  ? <span>({rawDays}<span className="text-rose-400">−{storeHols.length}</span>)×{cal.shiftHoursPerDay}j · {MONTH_NAMES_ID[cal.month]} {cal.year}</span>
                  : `(${days}−0)×${cal.shiftHoursPerDay}j · ${MONTH_NAMES_ID[cal.month]} ${cal.year}`
                : "Fixed"}
            </p>
          </div>
        </div>
      </div>
    </SCard>
  );
}

// ── Unified Table: Input + Output in one card ─────────────────────────────────

function UnifiedTable({ channels, onUpdate, gh, projectName }: {
  channels: ChannelRow[];
  onUpdate: (id: string, u: Partial<ChannelRow>) => void;
  gh: number;
  projectName?: string;
}) {
  const isCc = (id: string) => ["livechat","whatsapp","email","socmed"].includes(id);
  function clearAllBuffer() {
    channels.filter(c => c.enabled).forEach(c => onUpdate(c.id, { bufferHC: 0 }));
  }

  // Compute output per row from actual (current) channel values
  const active = channels.filter(c => c.enabled && c.committedHC > 0);
  const rows = useMemo(() => active.map(ch => {
    const totalHC = ch.committedHC + ch.bufferHC;
    const billHrs = ch.committedHC * gh;
    const prodMin = gh * (1 - ch.shrinkage / 100) * 60;
    const capMin  = totalHC * prodMin * (ch.occupancy / 100) * ch.concurrent;
    const volCap  = ch.ahtMinutes > 0 ? Math.floor(capMin / ch.ahtMinutes) : 0;
    const netProd = totalHC * gh * (1 - ch.shrinkage / 100);
    const cov     = billHrs > 0 ? (netProd / billHrs) * 100 : 0;
    const fv      = ch.forecastVol;
    const volGap  = fv > 0 ? volCap - fv : 0;
    const volRatio = fv > 0 && volCap > 0 ? fv / volCap : 0;
    const volStatus: CalcRow["volStatus"] = fv === 0 ? "unchecked"
      : volRatio > 1 ? "shortfall" : volRatio > 0.85 ? "warning" : "ok";
    return { ch, totalHC, billHrs, netProd, cov, volCap, fv, volGap, volStatus };
  }), [active, gh]);

  const totHCBill  = active.reduce((s, c) => s + c.committedHC, 0);
  const totBuf     = active.reduce((s, c) => s + c.bufferHC, 0);
  const totTotalHC = rows.reduce((s, r) => s + r.totalHC, 0);
  const totVolCap  = rows.reduce((s, r) => s + r.volCap, 0);
  const totFcst    = rows.reduce((s, r) => s + r.fv, 0);
  const totVolGap  = totVolCap - totFcst;
  const totBillHrs = rows.reduce((s, r) => s + r.billHrs, 0);
  const totNetProd = rows.reduce((s, r) => s + r.netProd, 0);
  const totCov     = totBillHrs > 0 ? (totNetProd / totBillHrs) * 100 : 0;
  const hasFcst    = rows.some(r => r.fv > 0);
  const isBalanced = totCov >= 99.5;
  const overallVol: CalcRow["volStatus"] = !hasFcst ? "unchecked"
    : totFcst > totVolCap ? "shortfall" : totFcst / totVolCap > 0.85 ? "warning" : "ok";
  const overallHrs = isBalanced ? "ok" : totCov >= 85 ? "warning" : "low";

  function exportCSV() {
    const header = ["Channel","HC Billable","Buffer HC","AHT (min)","Concurrent","Shrinkage%","Occupancy%","Forecast Vol",
                    "Total HC","Vol Capacity","Vol Gap","Vol Status","Billable Hrs","Net Productive Hrs","Coverage%"];
    const dataRows = rows.map(r => [
      r.ch.label, r.ch.committedHC, r.ch.bufferHC, r.ch.ahtMinutes, r.ch.concurrent, r.ch.shrinkage, r.ch.occupancy, r.fv,
      r.totalHC, r.volCap, r.volGap, r.volStatus,
      Math.round(r.billHrs), Math.round(r.netProd), Math.round(r.cov),
    ]);
    const foot = ["TOTAL",totHCBill,totBuf,"","","","",totFcst,totTotalHC,totVolCap,totVolGap,overallVol,
                  Math.round(totBillHrs),Math.round(totNetProd),Math.round(totCov)];
    const csv = [header, ...dataRows, foot].map(r => r.join(",")).join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = "pph_output.csv"; a.click();
  }

  return (
    <SCard>
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-3 flex-wrap">
        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray">
          HC Billable &amp; KPI Parameter · Volume Coverage (A) · Hours Balance (B)
        </p>
        <div className="flex items-center gap-2">
          <span className="text-[8px] text-neutral-gray">Vol:</span><StatusPill status={overallVol} />
          <span className="text-[8px] text-neutral-gray">Hrs:</span><StatusPill status={overallHrs as any} />
          <div className="w-px h-4 bg-gray-200" />
          <button onClick={clearAllBuffer}
            className="text-[8px] font-black text-neutral-gray bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-lg hover:bg-gray-100 transition-colors">
            Clear Buffer
          </button>
          <button onClick={exportCSV} className="text-gray-400 hover:text-neutral-gray transition-colors" title="Export CSV">
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse" style={{ fontSize: 11 }}>
          <thead>
            {/* Group header */}
            <tr>
              <td colSpan={8} className="py-1.5 px-3 text-[8px] font-black uppercase tracking-widest text-gray-400 bg-gray-50 text-center border-b border-gray-200">
                Input
              </td>
              <td colSpan={4} className="py-1.5 px-3 text-[8px] font-black uppercase tracking-widest text-white bg-gray-800 text-center border-l border-gray-700 border-b border-gray-700">
                A — Volume Coverage
              </td>
              <td colSpan={3} className="py-1.5 px-3 text-[8px] font-black uppercase tracking-widest text-white bg-gray-900 text-center border-l border-gray-700 border-b border-gray-800">
                B — Hours Balance
              </td>
            </tr>
            {/* Column headers */}
            <tr className="border-b border-gray-200 bg-gray-50">
              {/* Input group */}
              <th className="py-2 px-3 text-left   text-[8px] font-black uppercase tracking-widest text-neutral-gray">
                Channel
                {projectName && <span className="block text-[7px] font-medium normal-case tracking-normal text-active-red mt-0.5">(Dari: {projectName})</span>}
              </th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-neutral-gray">HC Billable</th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-neutral-gray bg-gray-100">
                Buffer HC <span className="font-normal normal-case text-[7px] text-neutral-gray/50">(i)</span>
              </th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-neutral-gray">AHT (mnt)</th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-neutral-gray">Conc.</th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-neutral-gray">Shrinkage (%)</th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-neutral-gray">Occupancy (%)</th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-neutral-gray">Forecast Vol</th>
              {/* A — Vol Coverage group */}
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-white bg-gray-700 border-l border-gray-600">Total HC</th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-white bg-gray-700">Vol Capacity<span className="block font-normal normal-case text-[7px] text-gray-400">(Jam)</span></th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-white bg-gray-700">Gap<span className="block font-normal normal-case text-[7px] text-gray-400">(Jam)</span></th>
              <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-white bg-gray-700">Vol Status</th>
              {/* B — Hours group */}
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-white bg-gray-800 border-l border-gray-700">
                Billable Hrs<span className="block font-normal normal-case text-[7px] text-gray-400">(Committed)</span>
              </th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-white bg-gray-800">Net Productive<span className="block font-normal normal-case text-[7px] text-gray-400">(Jam)</span></th>
              <th className="py-2 px-3 text-right  text-[8px] font-black uppercase tracking-widest text-white bg-gray-800">Coverage</th>
            </tr>
          </thead>

          <tbody>
            {channels.map((ch, i) => {
              const Icon   = CHANNEL_ICONS[ch.id] ?? Phone;
              const row    = rows.find(r => r.ch.id === ch.id);
              const isLast = i === channels.length - 1;
              return (
                <tr key={ch.id} className={`transition-colors ${!isLast ? "border-b border-gray-50" : ""}
                  ${!ch.enabled ? "opacity-40" : row && row.cov >= 99.5 && row.volStatus === "ok" ? "bg-emerald-50/10" : "hover:bg-gray-50/20"}`}
                >
                  {/* ── INPUT columns ── */}
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <Toggle on={ch.enabled} onChange={v => onUpdate(ch.id, { enabled: v })} />
                      <div className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0" style={{ backgroundColor: ch.color + "18" }}>
                        <Icon className="w-2.5 h-2.5" style={{ color: ch.enabled ? ch.color : "#9ca3af" }} />
                      </div>
                      <span className={`font-black ${ch.enabled ? "text-black" : "text-gray-300"}`}>{ch.label}</span>
                    </div>
                  </td>
                  <td className="py-2 px-3 text-right">
                    <NI value={ch.committedHC} onChange={v => onUpdate(ch.id, { committedHC: Math.max(0, v) })} min={0} unit="agt" disabled={!ch.enabled} />
                  </td>
                  <td className="py-1.5 px-3 bg-emerald-50/30">
                    <div className="flex flex-col items-end gap-0.5">
                      <NI value={ch.bufferHC} onChange={v => onUpdate(ch.id, { bufferHC: Math.max(0, v) })} min={0} unit="agt" w="w-12" disabled={!ch.enabled} />
                      {ch.enabled && ch.committedHC > 0 && (() => {
                        const bHrs = suggestBufferHrs(ch.committedHC, ch.shrinkage);
                        const bVol = ch.forecastVol > 0 ? suggestBufferVol(ch, gh) : 0;
                        if (bHrs === 0 && bVol === 0) return null;
                        return (
                          <div className="text-[7px] text-neutral-gray/50 leading-tight text-right">
                            {bHrs > 0 && <span title="Suggest: Net Productive ≥ Billable Hours">H:{bHrs}</span>}
                            {bHrs > 0 && bVol > 0 && <span className="mx-0.5">·</span>}
                            {bVol > 0 && <span title="Suggest: Vol Capacity ≥ Forecast">V:{bVol}</span>}
                          </div>
                        );
                      })()}
                    </div>
                  </td>
                  <td className="py-2 px-3 text-right">
                    <NI value={ch.ahtMinutes} onChange={v => onUpdate(ch.id, { ahtMinutes: Math.max(0.1, v) })} step={0.5} unit="m" w="w-12" disabled={!ch.enabled} />
                  </td>
                  <td className="py-2 px-3 text-right">
                    {isCc(ch.id)
                      ? <NI value={ch.concurrent} onChange={v => onUpdate(ch.id, { concurrent: Math.max(1, v) })} min={1} max={20} w="w-10" disabled={!ch.enabled} />
                      : <span className="text-gray-300 pr-4">—</span>}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <NI value={ch.shrinkage} onChange={v => onUpdate(ch.id, { shrinkage: Math.min(60, Math.max(0, v)) })} unit="%" w="w-12" disabled={!ch.enabled} />
                  </td>
                  <td className="py-2 px-3 text-right">
                    <NI value={ch.occupancy} onChange={v => onUpdate(ch.id, { occupancy: Math.min(95, Math.max(10, v)) })} unit="%" w="w-12" disabled={!ch.enabled} />
                  </td>
                  <td className="py-2 px-3 text-right">
                    <NI value={ch.forecastVol} onChange={v => onUpdate(ch.id, { forecastVol: Math.max(0, v) })} w="w-24" disabled={!ch.enabled} />
                  </td>

                  {/* ── OUTPUT A: Volume Coverage ── */}
                  {row && ch.enabled ? (
                    <>
                      <td className="py-2 px-3 text-right font-medium text-black border-l border-gray-200 bg-gray-50">
                        {row.totalHC}
                        {ch.bufferHC > 0 && <span className="text-emerald-600 text-[8px] ml-0.5">(+{ch.bufferHC})</span>}
                      </td>
                      <td className="py-2 px-3 text-right font-black text-gray-800 bg-gray-50">{row.volCap.toLocaleString()}</td>
                      <td className="py-2 px-3 text-right bg-gray-50">
                        {row.fv > 0
                          ? <span className={`font-black ${row.volGap >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                              {row.volGap >= 0 ? "+" : ""}{row.volGap.toLocaleString()}
                            </span>
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="py-2 px-3 text-center bg-gray-50">
                        <StatusPill status={row.volStatus} />
                      </td>
                      {/* ── OUTPUT B: Hours Balance ── */}
                      <td className="py-2 px-3 text-right border-l border-gray-300 bg-gray-100">
                        <span className="font-black text-black">{Math.round(row.billHrs).toLocaleString()}</span>
                        <span className="text-[8px] text-gray-400 ml-0.5">h</span>
                      </td>
                      <td className="py-2 px-3 text-right bg-gray-100">
                        <span className={`font-black ${row.netProd >= row.billHrs ? "text-emerald-600" : "text-rose-600"}`}>
                          {Math.round(row.netProd).toLocaleString()}
                        </span>
                        <span className="text-[8px] text-gray-400 ml-0.5">h</span>
                        {row.netProd !== row.billHrs && (
                          <div className={`text-[7px] font-black ${row.netProd > row.billHrs ? "text-emerald-500" : "text-rose-500"}`}>
                            {row.netProd > row.billHrs ? "+" : ""}{Math.round(row.netProd - row.billHrs)}h
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right bg-gray-100">
                        <CovBar pct={row.cov} />
                      </td>
                    </>
                  ) : (
                    <td colSpan={7} className="py-2 px-4 bg-gray-50/10 text-center">
                      <span className="text-[8px] text-gray-300 font-black uppercase tracking-widest">
                        {!ch.enabled ? "channel off" : "set HC billable"}
                      </span>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>

          {/* Total footer */}
          {active.length > 1 && (
            <tfoot>
              <tr className={`border-t-2 border-gray-200 ${isBalanced ? "bg-emerald-50/30" : "bg-gray-50/50"}`}>
                <td className="py-2 px-3 font-black text-[10px] uppercase tracking-widest text-black" colSpan={2}>Total</td>
                <td className="py-2 px-3 text-right font-black text-emerald-600 bg-emerald-50/30">{totBuf}</td>
                <td colSpan={4} />
                <td className="py-2 px-3 text-right font-medium text-neutral-gray">{hasFcst ? totFcst.toLocaleString() : "—"}</td>
                <td className="py-2 px-3 text-right font-black text-black border-l border-gray-200 bg-gray-50">{totTotalHC}</td>
                <td className="py-2 px-3 text-right font-black text-gray-800 bg-gray-50">{totVolCap.toLocaleString()}</td>
                <td className="py-2 px-3 text-right bg-gray-50">
                  {hasFcst && <span className={`font-black ${totVolGap >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {totVolGap >= 0 ? "+" : ""}{totVolGap.toLocaleString()}
                  </span>}
                </td>
                <td className="py-2 px-3 text-center bg-gray-50"><StatusPill status={overallVol} /></td>
                <td className="py-2 px-3 text-right border-l border-gray-300 bg-gray-100">
                  <span className="font-black text-black">{Math.round(totBillHrs).toLocaleString()}</span>
                  <span className="text-[8px] text-gray-400 ml-0.5">h</span>
                </td>
                <td className="py-2 px-3 text-right bg-gray-100">
                  <span className={`font-black ${totNetProd >= totBillHrs ? "text-emerald-600" : "text-rose-600"}`}>
                    {Math.round(totNetProd).toLocaleString()}
                  </span>
                  <span className="text-[8px] text-gray-400 ml-0.5">h</span>
                </td>
                <td className="py-2 px-3 text-right bg-gray-100">
                  <CovBar pct={totCov} />
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Legend */}
      <div className="px-4 py-2 border-t border-gray-100 bg-gray-50/30">
        <div className="flex flex-wrap gap-x-4 gap-y-0.5">
          <span className="text-[8px] text-neutral-gray"><strong>Billable Hrs</strong> = Committed HC × {gh}j <span className="text-neutral-gray/60">(Gross H sudah dikurangi hari libur)</span></span>
          <span className="text-[8px] text-neutral-gray"><strong>Net Productive</strong> = Total HC × {gh}j × (1−Shrinkage)</span>
          <span className="text-[8px] text-emerald-600 font-medium">Buffer = internal, tidak ditagih client</span>
          <span className="text-[8px] font-black text-emerald-600">Coverage ≥ 100% = Balanced ✓</span>
        </div>
      </div>

      {/* KPI Lever Simulation (collapsible) */}
      <KPILeverPanel rows={rows} gh={gh} onApply={onUpdate} />
    </SCard>
  );
}


// ── KPI Lever Simulation Panel ────────────────────────────────────────────────
// Shows per-channel: suggest AHT reduction, Occupancy increase, Concurrent increase
// to cover forecast volume — alternative to adding buffer HC

interface LeverSim {
  chId:         string;
  simAHT:       number;
  simOcc:       number;
  simConc:      number;
}

function KPILeverPanel({ rows, gh, onApply }: {
  rows:     ReturnType<typeof dummyRowShape>[];
  gh:       number;
  onApply:  (id: string, u: Partial<ChannelRow>) => void;
}) {
  const relevant = rows.filter(r => r.fv > 0);
  const [open, setOpen] = useState(relevant.some(r => r.volStatus === "shortfall" || r.volStatus === "warning"));
  const [sims, setSims] = useState<Record<string, Partial<LeverSim>>>({});

  if (relevant.length === 0) return null;

  function getSim(chId: string, field: keyof LeverSim, fallback: number): number {
    return (sims[chId]?.[field] as number | undefined) ?? fallback;
  }
  function setSim(chId: string, field: keyof LeverSim, val: number) {
    setSims(p => ({ ...p, [chId]: { ...p[chId], [field]: val } }));
  }
  function resetSim(chId: string) {
    setSims(p => { const n = { ...p }; delete n[chId]; return n; });
  }

  // Compute simulated vol capacity for a row
  function simCap(r: typeof rows[0], simA: number, simO: number, simC: number): number {
    const prodMin = gh * (1 - r.ch.shrinkage / 100) * 60;
    const capMin  = r.totalHC * prodMin * (simO / 100) * simC;
    return simA > 0 ? Math.floor(capMin / simA) : 0;
  }

  // Suggest each lever independently to exactly cover forecast
  function sugAHT(r: typeof rows[0]): number {
    if (r.fv <= 0 || r.totalHC <= 0) return r.ch.ahtMinutes;
    const prodMin = gh * (1 - r.ch.shrinkage / 100) * 60;
    const capMin  = r.totalHC * prodMin * (r.ch.occupancy / 100) * r.ch.concurrent;
    const needed  = capMin / r.fv;
    return Math.max(0.1, Math.floor(needed * 10) / 10); // round down to 0.1
  }
  function sugOcc(r: typeof rows[0]): number {
    if (r.fv <= 0 || r.totalHC <= 0 || r.ch.ahtMinutes <= 0) return r.ch.occupancy;
    const prodMin = gh * (1 - r.ch.shrinkage / 100) * 60;
    const needed  = (r.fv * r.ch.ahtMinutes) / (r.totalHC * prodMin * r.ch.concurrent);
    return Math.min(95, Math.ceil(needed * 100));
  }
  function sugConc(r: typeof rows[0]): number {
    if (r.fv <= 0 || r.totalHC <= 0 || r.ch.ahtMinutes <= 0) return r.ch.concurrent;
    const prodMin = gh * (1 - r.ch.shrinkage / 100) * 60;
    const needed  = Math.ceil((r.fv * r.ch.ahtMinutes) / (r.totalHC * prodMin * (r.ch.occupancy / 100)));
    return Math.max(r.ch.concurrent, needed);
  }

  const isCc = (id: string) => ["livechat","whatsapp","email","socmed"].includes(id);

  return (
    <div className="border-t border-amber-100">
      {/* Toggle header */}
      <button onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-amber-50/40 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
            <Zap className="w-3 h-3 text-amber-600" />
          </div>
          <div className="text-left">
            <span className="text-[9px] font-black text-amber-700 uppercase tracking-widest">
              Vol Coverage — KPI Lever Simulation
            </span>
            <span className="text-[9px] text-amber-600/70 ml-2">
              Simulasi ↓AHT · ↑Occupancy · ↑Concurrent untuk meningkatkan Vol Capacity
            </span>
          </div>
        </div>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-amber-500" /> : <ChevronDown className="w-3.5 h-3.5 text-amber-500" />}
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3 bg-amber-50/20">
          {relevant.map(r => {
            const sA = getSim(r.ch.id, "simAHT", r.ch.ahtMinutes);
            const sO = getSim(r.ch.id, "simOcc", r.ch.occupancy);
            const sC = getSim(r.ch.id, "simConc", r.ch.concurrent);
            const simCapVal   = simCap(r, sA, sO, sC);
            const simCovers   = r.fv > 0 && simCapVal >= r.fv;
            const simVolGap   = simCapVal - r.fv;
            const ahtSug      = sugAHT(r);
            const occSug      = sugOcc(r);
            const concSug     = sugConc(r);
            const hasSim      = sA !== r.ch.ahtMinutes || sO !== r.ch.occupancy || sC !== r.ch.concurrent;
            const isAlreadyOk = r.volStatus === "ok";

            return (
              <div key={r.ch.id} className={`bg-white border rounded-2xl overflow-hidden ${
                isAlreadyOk ? "border-emerald-100" : "border-amber-200"
              }`}>
                {/* Channel header */}
                <div className={`px-4 py-2.5 flex items-center justify-between ${isAlreadyOk ? "bg-emerald-50/50" : "bg-amber-50/60"}`}>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: r.ch.color }} />
                    <span className="text-[11px] font-black text-black">{r.ch.label}</span>
                    <span className="text-[9px] text-neutral-gray">
                      Cap: <strong>{r.volCap.toLocaleString()}</strong> · Forecast: <strong>{r.fv.toLocaleString()}</strong>
                    </span>
                    {hasSim && (
                      <span className={`text-[9px] font-black px-2 py-0.5 rounded-md border ${
                        simCovers ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-rose-700 bg-rose-50 border-rose-200"
                      }`}>
                        Sim Cap: {simCapVal.toLocaleString()} ({simVolGap >= 0 ? "+" : ""}{simVolGap.toLocaleString()})
                      </span>
                    )}
                    {!hasSim && <StatusPill status={r.volStatus} />}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {hasSim && (
                      <>
                        {simCovers && (
                          <button onClick={() => {
                            if (sA !== r.ch.ahtMinutes) onApply(r.ch.id, { ahtMinutes: sA });
                            if (sO !== r.ch.occupancy) onApply(r.ch.id, { occupancy: sO });
                            if (sC !== r.ch.concurrent) onApply(r.ch.id, { concurrent: sC });
                            resetSim(r.ch.id);
                          }}
                            className="text-[8px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg hover:bg-emerald-100 transition-colors">
                            Apply to Input
                          </button>
                        )}
                        <button onClick={() => resetSim(r.ch.id)}
                          className="text-[8px] font-black text-neutral-gray bg-gray-50 border border-gray-200 px-2 py-1 rounded-lg hover:bg-gray-100 transition-colors">
                          Reset
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Lever rows */}
                <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">

                  {/* Lever 1: AHT reduction */}
                  <div className="px-4 py-3 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[8px] font-black uppercase tracking-widest text-neutral-gray">↓ Kurangi AHT</span>
                      <span className="text-[7px] text-neutral-gray/60">→ lebih banyak kontak per jam</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex flex-col flex-1 gap-0.5">
                        <div className="flex items-center justify-between text-[9px]">
                          <span className="text-neutral-gray">Current</span>
                          <span className="font-black text-black">{r.ch.ahtMinutes} min</span>
                        </div>
                        <div className="flex items-center justify-between text-[9px]">
                          <span className="text-neutral-gray">Target (exact)</span>
                          <button onClick={() => setSim(r.ch.id, "simAHT", ahtSug)}
                            className={`font-black px-1.5 py-0.5 rounded text-[8px] transition-colors ${
                              isAlreadyOk ? "text-neutral-gray" : "text-amber-700 bg-amber-50 hover:bg-amber-100"
                            }`}
                            disabled={isAlreadyOk}>
                            {ahtSug} min {!isAlreadyOk && "↓ apply"}
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] text-neutral-gray">Sim:</span>
                      <NI value={sA} onChange={v => setSim(r.ch.id, "simAHT", Math.max(0.1, v))} min={0.1} step={0.1} unit="m" w="w-16" />
                      {sA !== r.ch.ahtMinutes && (
                        <button onClick={() => setSim(r.ch.id, "simAHT", r.ch.ahtMinutes)}
                          className="text-[8px] text-neutral-gray hover:text-black transition-colors">↺</button>
                      )}
                    </div>
                  </div>

                  {/* Lever 2: Occupancy increase */}
                  <div className="px-4 py-3 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[8px] font-black uppercase tracking-widest text-neutral-gray">↑ Naikkan Occupancy</span>
                      <span className="text-[7px] text-neutral-gray/60">→ agent lebih produktif</span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center justify-between text-[9px]">
                        <span className="text-neutral-gray">Current</span>
                        <span className="font-black text-black">{r.ch.occupancy}%</span>
                      </div>
                      <div className="flex items-center justify-between text-[9px]">
                        <span className="text-neutral-gray">Target (exact)</span>
                        <button onClick={() => setSim(r.ch.id, "simOcc", occSug)}
                          className={`font-black px-1.5 py-0.5 rounded text-[8px] transition-colors ${
                            isAlreadyOk || occSug > 95 ? "text-neutral-gray" : "text-amber-700 bg-amber-50 hover:bg-amber-100"
                          }`}
                          disabled={isAlreadyOk || occSug > 95}>
                          {occSug}% {!isAlreadyOk && occSug <= 95 && "↑ apply"}
                          {occSug > 95 && <span className="text-[7px] text-rose-500 ml-1">(≥95% tidak realistis)</span>}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] text-neutral-gray">Sim:</span>
                      <NI value={sO} onChange={v => setSim(r.ch.id, "simOcc", Math.min(95, Math.max(10, v)))} min={10} max={95} unit="%" w="w-14" />
                      {sO !== r.ch.occupancy && (
                        <button onClick={() => setSim(r.ch.id, "simOcc", r.ch.occupancy)}
                          className="text-[8px] text-neutral-gray hover:text-black transition-colors">↺</button>
                      )}
                    </div>
                  </div>

                  {/* Lever 3: Concurrent increase (concurrent channels only) */}
                  <div className="px-4 py-3 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[8px] font-black uppercase tracking-widest text-neutral-gray">↑ Naikkan Concurrent</span>
                      <span className="text-[7px] text-neutral-gray/60">→ agent handle lebih banyak sekaligus</span>
                    </div>
                    {isCc(r.ch.id) ? (
                      <>
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center justify-between text-[9px]">
                            <span className="text-neutral-gray">Current</span>
                            <span className="font-black text-black">{r.ch.concurrent}×</span>
                          </div>
                          <div className="flex items-center justify-between text-[9px]">
                            <span className="text-neutral-gray">Target (exact)</span>
                            <button onClick={() => setSim(r.ch.id, "simConc", concSug)}
                              className={`font-black px-1.5 py-0.5 rounded text-[8px] transition-colors ${
                                isAlreadyOk ? "text-neutral-gray" : "text-amber-700 bg-amber-50 hover:bg-amber-100"
                              }`}
                              disabled={isAlreadyOk}>
                              {concSug}× {!isAlreadyOk && concSug > r.ch.concurrent && "↑ apply"}
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] text-neutral-gray">Sim:</span>
                          <NI value={sC} onChange={v => setSim(r.ch.id, "simConc", Math.max(1, Math.round(v)))} min={1} max={20} w="w-12" />
                          {sC !== r.ch.concurrent && (
                            <button onClick={() => setSim(r.ch.id, "simConc", r.ch.concurrent)}
                              className="text-[8px] text-neutral-gray hover:text-black transition-colors">↺</button>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[9px] text-neutral-gray/50 italic pt-1">
                        <span>N/A — Voice adalah single-handle</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Info note */}
          <p className="text-[8px] text-amber-700/70 px-1">
            Simulasi tidak mengubah input utama. Klik <strong>Apply to Input</strong> untuk menerapkan nilai simulasi ke parameter channel.
            Kombinasi beberapa lever sekaligus memberikan coverage terbaik dengan perubahan minimal.
          </p>
        </div>
      )}
    </div>
  );
}

// Type helper for KPILeverPanel generic typing
function dummyRowShape() {
  return {} as {
    ch: ChannelRow; totalHC: number;
    billHrs: number; netProd: number; cov: number; volCap: number;
    fv: number; volGap: number; volStatus: CalcRow["volStatus"];
  };
}

// ── OLD PANEL PLACEHOLDER (to be removed) ─────────────────────────────────────
function _deletedPanelA_start({ rows }: { rows: CalcRow[] }) {
  const active = rows.filter(r => r.committedHC > 0);
  const totalCap = active.reduce((s, r) => s + r.volumeCapacity, 0);
  const totalFcst = active.reduce((s, r) => s + r.forecastVol, 0);
  const totalGap = totalCap - totalFcst;
  const hasForecasts = active.some(r => r.forecastVol > 0);

  const overallStatus: CalcRow["volStatus"] = !hasForecasts ? "unchecked"
    : totalFcst > totalCap ? "shortfall"
    : totalFcst / totalCap > 0.85 ? "warning" : "ok";

  function exportCSV() {
    const rows2 = [
      ["Channel","Total HC","Capacity","Forecast","Gap","Status"],
      ...active.map(r => [r.label, r.totalHC, r.volumeCapacity, r.forecastVol, r.volGap, r.volStatus]),
      ["TOTAL","",totalCap,totalFcst,totalGap,overallStatus],
    ];
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(rows2.map(r => r.join(",")).join("\n"));
    a.download = "pph_volume_coverage.csv";
    a.click();
  }

  return (
    <SCard>
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray">A · Volume Coverage</p>
          <p className="text-[9px] text-neutral-gray/70 mt-0.5">Kapasitas volume vs Forecast</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusPill status={overallStatus} />
          <button onClick={exportCSV} className="text-gray-400 hover:text-neutral-gray transition-colors">
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <table className="w-full" style={{ fontSize: 11 }}>
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50/30">
            <TH>Channel</TH>
            <TH right>HC Total</TH>
            <TH right>Capacity</TH>
            <TH right>Forecast</TH>
            <TH right>Gap</TH>
            <TH right>Status</TH>
          </tr>
        </thead>
        <tbody>
          {active.map((r, i) => (
            <tr key={r.id} className={`transition-colors ${i < active.length - 1 ? "border-b border-gray-50" : ""} hover:bg-gray-50/30`}>
              <td className="py-2 px-3">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: r.color }} />
                  <span className="font-medium text-black">{r.label}</span>
                </div>
              </td>
              <td className="py-2 px-3 text-right font-medium text-neutral-gray">
                {r.totalHC}
                {r.bufferHC > 0 && <span className="text-emerald-600 text-[9px] ml-0.5">(+{r.bufferHC})</span>}
              </td>
              <td className="py-2 px-3 text-right font-black text-indigo-700">{r.volumeCapacity.toLocaleString()}</td>
              <td className="py-2 px-3 text-right font-medium text-neutral-gray">
                {r.forecastVol > 0 ? r.forecastVol.toLocaleString() : <span className="text-gray-300">—</span>}
              </td>
              <td className="py-2 px-3 text-right">
                {r.forecastVol > 0
                  ? <span className={`font-black ${r.volGap >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {r.volGap >= 0 ? "+" : ""}{r.volGap.toLocaleString()}
                    </span>
                  : <span className="text-gray-300">—</span>
                }
              </td>
              <td className="py-2 px-3 text-right"><StatusPill status={r.volStatus} /></td>
            </tr>
          ))}
        </tbody>
        {active.length > 1 && (
          <tfoot>
            <tr className="border-t-2 border-gray-200 bg-gray-50/50">
              <td className="py-2 px-3 font-black text-black text-[10px] uppercase tracking-widest">Total</td>
              <td className="py-2 px-3 text-right font-black text-black">{active.reduce((s,r)=>s+r.totalHC,0)}</td>
              <td className="py-2 px-3 text-right font-black text-indigo-700">{totalCap.toLocaleString()}</td>
              <td className="py-2 px-3 text-right font-black text-neutral-gray">{hasForecasts ? totalFcst.toLocaleString() : "—"}</td>
              <td className="py-2 px-3 text-right">
                {hasForecasts && (
                  <span className={`font-black ${totalGap >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {totalGap >= 0 ? "+" : ""}{totalGap.toLocaleString()}
                  </span>
                )}
              </td>
              <td className="py-2 px-3 text-right"><StatusPill status={overallStatus} /></td>
            </tr>
          </tfoot>
        )}
      </table>
    </SCard>
  );
}

// ── Output Panel B: Hours Balance ────────────────────────────────────────────

function PanelB({ rows, gh }: { rows: CalcRow[]; gh: number }) {
  const active = rows.filter(r => r.committedHC > 0);
  const totalBill = active.reduce((s, r) => s + r.billableHours, 0);
  const totalProd = active.reduce((s, r) => s + r.netProductiveHrs, 0);
  const totalCov  = totalBill > 0 ? (totalProd / totalBill) * 100 : 0;
  const totalHrsStatus: CalcRow["hrsStatus"] = totalCov >= 100 ? "ok" : totalCov >= 85 ? "warning" : "low";

  function exportCSV() {
    const rows2 = [
      ["Channel","Committed HC","Buffer HC","Billable Hrs","Net Productive Hrs","Coverage%","Status"],
      ...active.map(r => [r.label, r.committedHC, r.bufferHC, Math.round(r.billableHours), Math.round(r.netProductiveHrs), Math.round(r.productiveCoverage), r.hrsStatus]),
      ["TOTAL","","",Math.round(totalBill),Math.round(totalProd),Math.round(totalCov),totalHrsStatus],
    ];
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(rows2.map(r => r.join(",")).join("\n"));
    a.download = "pph_hours_balance.csv";
    a.click();
  }

  return (
    <SCard>
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray">B · Hours Balance</p>
          <p className="text-[9px] text-neutral-gray/70 mt-0.5">Net Productive vs Billable Hours</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusPill status={totalHrsStatus} />
          <button onClick={exportCSV} className="text-gray-400 hover:text-neutral-gray transition-colors">
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <table className="w-full" style={{ fontSize: 11 }}>
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50/30">
            <TH>Channel</TH>
            <TH right>Billable Hrs <span className="normal-case font-normal text-[8px] text-neutral-gray/60">(client)</span></TH>
            <TH right>Net Productive</TH>
            <TH right>Coverage</TH>
          </tr>
        </thead>
        <tbody>
          {active.map((r, i) => (
            <tr key={r.id} className={`transition-colors ${i < active.length - 1 ? "border-b border-gray-50" : ""} hover:bg-gray-50/30`}>
              <td className="py-2 px-3">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: r.color }} />
                  <span className="font-medium text-black">{r.label}</span>
                </div>
              </td>
              <td className="py-2 px-3 text-right">
                <span className="font-black text-black">{Math.round(r.billableHours).toLocaleString()}</span>
                <span className="text-[9px] text-gray-400 ml-0.5">h</span>
              </td>
              <td className="py-2 px-3 text-right">
                <span className={`font-black ${r.netProductiveHrs >= r.billableHours ? "text-emerald-600" : "text-rose-600"}`}>
                  {Math.round(r.netProductiveHrs).toLocaleString()}
                </span>
                <span className="text-[9px] text-gray-400 ml-0.5">h</span>
                {r.bufferHC > 0 && (
                  <div className="text-[8px] text-emerald-600 text-right">incl. {r.bufferHC} buffer</div>
                )}
              </td>
              <td className="py-2 px-3 text-right">
                <CovBar pct={r.productiveCoverage} />
              </td>
            </tr>
          ))}
        </tbody>
        {active.length > 1 && (
          <tfoot>
            <tr className="border-t-2 border-gray-200 bg-gray-50/50">
              <td className="py-2 px-3 font-black text-black text-[10px] uppercase tracking-widest">Total</td>
              <td className="py-2 px-3 text-right font-black text-black">
                {Math.round(totalBill).toLocaleString()}<span className="text-[9px] text-gray-400 ml-0.5">h</span>
              </td>
              <td className="py-2 px-3 text-right">
                <span className={`font-black ${totalProd >= totalBill ? "text-emerald-600" : "text-rose-600"}`}>
                  {Math.round(totalProd).toLocaleString()}
                </span>
                <span className="text-[9px] text-gray-400 ml-0.5">h</span>
              </td>
              <td className="py-2 px-3 text-right">
                <CovBar pct={totalCov} />
              </td>
            </tr>
          </tfoot>
        )}
      </table>

      {/* Hours legend */}
      <div className="px-4 py-2 border-t border-gray-100 bg-gray-50/30">
        <p className="text-[8px] text-neutral-gray">
          <strong>Billable</strong> = Committed HC × {gh}j ·
          <strong className="text-indigo-600"> Net Productive</strong> = Total HC × {gh}j × (1−Shrinkage) ·
          Target: Coverage ≥ 100%
        </p>
      </div>
    </SCard>
  );
}

// ── Output Panel C: Simulation ────────────────────────────────────────────────

function PanelC({ channels, onUpdate, gh }: {
  channels: ChannelRow[];
  onUpdate: (id: string, u: Partial<ChannelRow>) => void;
  gh: number;
}) {
  const [simShrinkage, setSimShrinkage] = useState<Record<string,number>>({});
  const [expanded, setExpanded] = useState(false);

  const active = channels.filter(c => c.enabled && c.committedHC > 0);

  const simRows = active.map(ch => {
    const shr     = simShrinkage[ch.id] ?? ch.shrinkage;
    const buf     = ch.bufferHC;
    const totalHC = ch.committedHC + buf;
    const bill    = ch.committedHC * gh;
    const prod    = totalHC * gh * (1 - shr / 100);
    const cov     = bill > 0 ? (prod / bill) * 100 : 0;
    const sugBuf  = suggestBuffer(ch.committedHC, shr);
    const idealHC = Math.ceil(ch.committedHC / (1 - shr / 100));
    return { ch, shr, buf, totalHC, bill, prod, cov, sugBuf, idealHC };
  });

  const totalBill = simRows.reduce((s, r) => s + r.bill, 0);
  const totalProd = simRows.reduce((s, r) => s + r.prod, 0);
  const totalCov  = totalBill > 0 ? (totalProd / totalBill) * 100 : 0;
  const isBalanced = totalCov >= 99.5;

  function applyAllSuggest() {
    simRows.forEach(r => {
      onUpdate(r.ch.id, { bufferHC: r.sugBuf });
      setSimShrinkage(prev => ({ ...prev, [r.ch.id]: r.ch.shrinkage }));
    });
  }

  function resetSim() {
    setSimShrinkage({});
    active.forEach(ch => onUpdate(ch.id, { bufferHC: 0 }));
  }

  return (
    <SCard>
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neutral-gray">C · Simulation</p>
          <p className="text-[9px] text-neutral-gray/70 mt-0.5">Adjustment HC Buffer &amp; Shrinkage → Net Productive ≈ Billable</p>
        </div>
        <div className="flex items-center gap-2">
          {isBalanced
            ? <span className="text-[9px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md flex items-center gap-0.5"><CheckCircle2 className="w-2.5 h-2.5"/>Balanced</span>
            : <span className="text-[9px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md flex items-center gap-0.5"><AlertTriangle className="w-2.5 h-2.5"/>Not Balanced</span>
          }
          <button onClick={applyAllSuggest}
            className="flex items-center gap-1 text-[9px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg hover:bg-emerald-100 transition-colors">
            <Zap className="w-2.5 h-2.5" />Suggest All
          </button>
          <button onClick={resetSim}
            className="text-[9px] font-black text-neutral-gray bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-lg hover:bg-gray-100 transition-colors">
            Reset
          </button>
        </div>
      </div>

      <table className="w-full" style={{ fontSize: 11 }}>
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50/30">
            <TH>Channel</TH>
            <TH right>HC Billable</TH>
            <TH right><span className="text-emerald-600">+ Buffer</span></TH>
            <TH right>= Total HC</TH>
            <TH right><span className="text-neutral-gray/60 font-normal text-[8px] block normal-case">sim</span>Shrinkage</TH>
            <TH right>Billable</TH>
            <TH right>Net Prod.</TH>
            <TH right>Coverage</TH>
          </tr>
        </thead>
        <tbody>
          {simRows.map(({ ch, shr, buf, totalHC, bill, prod, cov, sugBuf, idealHC }, i) => {
            const gap     = prod - bill;
            const isLast  = i === simRows.length - 1;
            const rowBal  = cov >= 99.5;
            return (
              <tr key={ch.id} className={`transition-colors ${!isLast ? "border-b border-gray-50" : ""} ${
                rowBal ? "bg-emerald-50/20" : "hover:bg-gray-50/30"
              }`}>
                <td className="py-2 px-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: ch.color }} />
                    <span className="font-medium text-black">{ch.label}</span>
                  </div>
                </td>
                {/* HC Billable — read only */}
                <td className="py-2 px-3 text-right font-black text-black">{ch.committedHC}</td>
                {/* Buffer — editable */}
                <td className="py-2 px-3 bg-emerald-50/40">
                  <div className="flex flex-col items-end gap-0.5">
                    <NI value={buf} onChange={v => onUpdate(ch.id, { bufferHC: Math.max(0, v) })} min={0} w="w-12" unit="agt" />
                    {buf !== sugBuf && sugBuf > 0 && (
                      <button onClick={() => onUpdate(ch.id, { bufferHC: sugBuf })}
                        className="text-[8px] font-black text-emerald-600 hover:text-emerald-800 transition-colors">
                        {sugBuf} ↑
                      </button>
                    )}
                  </div>
                </td>
                {/* Total HC */}
                <td className="py-2 px-3 text-right font-black text-black">{totalHC}</td>
                {/* Sim shrinkage */}
                <td className="py-2 px-3 text-right">
                  <div className="flex flex-col items-end gap-0.5">
                    <NI value={shr} onChange={v => setSimShrinkage(prev => ({ ...prev, [ch.id]: Math.min(60, Math.max(0, v)) }))}
                      min={0} max={60} unit="%" w="w-12" />
                    {shr !== ch.shrinkage && (
                      <button onClick={() => setSimShrinkage(prev => { const n = {...prev}; delete n[ch.id]; return n; })}
                        className="text-[8px] text-neutral-gray hover:text-black transition-colors">↺ {ch.shrinkage}%</button>
                    )}
                  </div>
                </td>
                {/* Billable */}
                <td className="py-2 px-3 text-right font-medium text-black">
                  {Math.round(bill).toLocaleString()}<span className="text-[9px] text-gray-400 ml-0.5">h</span>
                </td>
                {/* Net Productive */}
                <td className="py-2 px-3 text-right">
                  <span className={`font-black ${prod >= bill ? "text-emerald-600" : "text-rose-600"}`}>
                    {Math.round(prod).toLocaleString()}
                  </span>
                  <span className="text-[9px] text-gray-400 ml-0.5">h</span>
                  {gap !== 0 && (
                    <div className={`text-[8px] font-black ${gap > 0 ? "text-emerald-500" : "text-rose-500"}`}>
                      {gap > 0 ? "+" : ""}{Math.round(gap)}h
                    </div>
                  )}
                </td>
                {/* Coverage */}
                <td className="py-2 px-3 text-right">
                  <CovBar pct={cov} />
                </td>
              </tr>
            );
          })}
        </tbody>
        {simRows.length > 1 && (
          <tfoot>
            <tr className={`border-t-2 border-gray-200 ${isBalanced ? "bg-emerald-50/40" : "bg-gray-50/50"}`}>
              <td className="py-2 px-3 font-black text-black text-[10px] uppercase tracking-widest">Total</td>
              <td className="py-2 px-3 text-right font-black text-black">{active.reduce((s,c)=>s+c.committedHC,0)}</td>
              <td className="py-2 px-3 text-right font-black text-emerald-600 bg-emerald-50/40">{active.reduce((s,c)=>s+(c.bufferHC||0),0)}</td>
              <td className="py-2 px-3 text-right font-black text-black">{active.reduce((s,c)=>s+c.committedHC+(c.bufferHC||0),0)}</td>
              <td className="py-2 px-3 text-right text-neutral-gray text-[10px]">avg {Math.round(simRows.reduce((s,r)=>s+r.shr,0)/simRows.length)}%</td>
              <td className="py-2 px-3 text-right font-black text-black">
                {Math.round(totalBill).toLocaleString()}<span className="text-[9px] text-gray-400 ml-0.5">h</span>
              </td>
              <td className="py-2 px-3 text-right">
                <span className={`font-black ${totalProd >= totalBill ? "text-emerald-600" : "text-rose-600"}`}>
                  {Math.round(totalProd).toLocaleString()}
                </span>
                <span className="text-[9px] text-gray-400 ml-0.5">h</span>
              </td>
              <td className="py-2 px-3 text-right">
                <CovBar pct={totalCov} />
              </td>
            </tr>
          </tfoot>
        )}
      </table>

      {/* Sim notes DELETED */}
      <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50/30">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <p className="text-[8px] text-neutral-gray">
            <strong className="text-emerald-600">Buffer</strong> = agen tambahan internal (tidak ditagih client)
          </p>
          <p className="text-[8px] text-neutral-gray">
            <strong>Shrinkage</strong> di kolom ini hanya untuk simulasi — tidak mengubah input utama
          </p>
          <p className="text-[8px] text-neutral-gray">
            <strong>Target</strong>: Coverage ≥ 100% artinya Net Productive Hours ≥ Billable Hours
          </p>
        </div>
      </div>
    </SCard>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN
// ── Monthly Projection ────────────────────────────────────────────────────────

interface ProjMonth {
  label:          string;
  year:           number;
  month:          number;
  calendarDays:   number;   // raw working days from pattern
  holidays:       HolidayEntry[];  // national holidays falling on weekdays
  workingDays:    number;   // effective = calendarDays - holidays.length
  grossH:         number;
  totalHC:        number;
  billableHrs:    number;
  netProdHrs:     number;
  volCapacity:    number;
  forecastVol:    number;
  volGap:         number;
  volStatus:      CalcRow["volStatus"];
  covPct:         number;
}

function MonthlyProjection({ channels, cal }: {
  channels: ChannelRow[];
  cal:      WorkCalendar;
}) {
  const calStore = useCalendarStore();
  const [open,        setOpen]        = useState(false);
  const [horizon,     setHorizon]     = useState<3 | 6 | 12>(6);
  const [growthPct,   setGrowthPct]   = useState(0);

  const active = channels.filter(c => c.enabled && c.committedHC > 0);

  // Compute derived values unconditionally (hooks rules: no hook after early return)
  const avgShrinkage = active.length > 0 ? active.reduce((s, c) => s + c.shrinkage, 0) / active.length : 25;
  const committedHC  = active.reduce((s, c) => s + c.committedHC, 0);
  const bufferHC     = active.reduce((s, c) => s + c.bufferHC, 0);
  const totalHC      = committedHC + bufferHC;

  const months: ProjMonth[] = useMemo(() => {
    if (active.length === 0) return [];
    return Array.from({ length: horizon }, (_, i) => {
      const d      = new Date(cal.year, cal.month + i, 1);
      const y      = d.getFullYear();
      const m      = d.getMonth();
      const label  = `${MONTH_NAMES[m]} ${y}`;

      // National holidays on weekdays this month — read from shared calendarStore
      const pattern      = cal.pattern === "5x8" ? "mon-fri" : cal.pattern === "6x7" ? "mon-sat" : cal.pattern === "4x10" ? "mon-thu" : "mon-fri";
      const storeHols    = calStore.getWeekdayHolidays(y, m, pattern);
      const holidays: HolidayEntry[] = storeHols.map(h => ({ date: h.date, name: h.name, approx: h.approx }));
      // Raw weekday count from the work pattern (no holiday deduction yet)
      const calendarDays = calcWorkingDays(y, m, cal.pattern, cal.customDaysPerWeek, 0);
      // Effective working days = raw days − national holidays on weekdays (deducted once)
      const workingDays = cal.manualOverride && i === 0
        ? cal.workingDays
        : Math.max(0, calendarDays - holidays.length);

      const grossH = cal.pphMethod === "fixed"
        ? cal.fixedHoursPerMonth
        : workingDays * cal.shiftHoursPerDay;

      const billableHrs = committedHC * grossH;
      const netProdHrs  = totalHC * grossH * (1 - avgShrinkage / 100);

      const growthFactor = Math.pow(1 + growthPct / 100, i);

      // Aggregate vol capacity & forecast across channels
      let volCapacity = 0;
      let forecastVol = 0;
      for (const ch of active) {
        const prodMin  = grossH * (1 - ch.shrinkage / 100) * 60;
        const capMin   = totalHC > 0
          ? (ch.committedHC + ch.bufferHC) * prodMin * (ch.occupancy / 100) * ch.concurrent
          : 0;
        volCapacity += ch.ahtMinutes > 0 ? Math.floor(capMin / ch.ahtMinutes) : 0;
        forecastVol += ch.forecastVol > 0 ? Math.round(ch.forecastVol * growthFactor) : 0;
      }

      const volGap    = forecastVol > 0 ? volCapacity - forecastVol : 0;
      const volRatio  = forecastVol > 0 && volCapacity > 0 ? forecastVol / volCapacity : 0;
      const volStatus: CalcRow["volStatus"] = forecastVol === 0 ? "unchecked"
        : volRatio > 1 ? "shortfall" : volRatio > 0.85 ? "warning" : "ok";
      const covPct = billableHrs > 0 ? (netProdHrs / billableHrs) * 100 : 0;

      return { label, year: y, month: m, calendarDays, holidays, workingDays, grossH, totalHC, billableHrs, netProdHrs, volCapacity, forecastVol, volGap, volStatus, covPct };
    });
  }, [active, cal, horizon, growthPct, avgShrinkage, committedHC, bufferHC, totalHC, calStore.holidays]);

  // Safe early return AFTER all hooks
  if (active.length === 0) return null;

  const hasForecast = active.some(c => c.forecastVol > 0);

  function exportCSV() {
    const header = ["Month","Working Days","Gross H/Agent","Total HC","Billable Hrs","Net Productive Hrs","Coverage%","Vol Capacity","Forecast Vol","Vol Gap","Vol Status"];
    const rows   = months.map(m => [m.label, m.workingDays, m.grossH, m.totalHC,
      Math.round(m.billableHrs), Math.round(m.netProdHrs), Math.round(m.covPct),
      m.volCapacity, m.forecastVol, m.volGap, m.volStatus]);
    const csv    = [header, ...rows].map(r => r.join(",")).join("\n");
    const a      = document.createElement("a");
    a.href       = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download   = `pph_projection_${horizon}m.csv`;
    a.click();
  }

  return (
    <SCard>
      {/* Toggle header */}
      <button onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-gray-50/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center flex-shrink-0">
            <Calendar className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="text-left">
            <p className="text-[10px] font-black text-black">Monthly Projection</p>
            <p className="text-[9px] text-neutral-gray/70">
              Proyeksi kapasitas &amp; hours balance per bulan ke depan
              {cal.pphMethod === "dynamic" && " — Gross Hrs bervariasi tiap bulan sesuai hari kerja"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!open && (
            <span className="text-[8px] font-black text-neutral-gray bg-gray-100 px-2 py-0.5 rounded-lg">
              {horizon} bulan
            </span>
          )}
          {open ? <ChevronUp className="w-4 h-4 text-neutral-gray" /> : <ChevronDown className="w-4 h-4 text-neutral-gray" />}
        </div>
      </button>

      {open && (
        <div className="border-t border-gray-100">
          {/* Controls */}
          <div className="px-4 py-3 flex items-center gap-4 flex-wrap border-b border-gray-100 bg-gray-50/30">
            {/* Horizon */}
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-black uppercase tracking-widest text-neutral-gray">Horizon:</span>
              <div className="flex gap-1 p-0.5 bg-gray-100 rounded-xl">
                {([3, 6, 12] as const).map(n => (
                  <button key={n} onClick={() => setHorizon(n)}
                    className={`px-3 py-1 rounded-lg text-[9px] font-black transition-all ${
                      horizon === n ? "bg-black text-white" : "text-neutral-gray hover:bg-white"
                    }`}
                  >{n}M</button>
                ))}
              </div>
            </div>
            {/* Volume growth */}
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-black uppercase tracking-widest text-neutral-gray">Vol Growth:</span>
              <NI value={growthPct} onChange={setGrowthPct} min={-50} max={100} step={0.5} w="w-16" unit="%" />
              <span className="text-[8px] text-neutral-gray/60">per bulan</span>
            </div>
            {/* HC info */}
            <div className="ml-auto flex items-center gap-3 text-[9px] text-neutral-gray">
              <span>Committed: <strong className="text-black">{committedHC}</strong></span>
              {bufferHC > 0 && <span>Buffer: <strong className="text-emerald-600">+{bufferHC}</strong></span>}
              <span>Total Ops HC: <strong className="text-black">{totalHC}</strong></span>
            </div>
            <button onClick={exportCSV}
              className="flex items-center gap-1 text-[8px] font-black text-neutral-gray bg-white border border-gray-200 px-2.5 py-1 rounded-lg hover:bg-gray-50 transition-colors">
              <Download className="w-3 h-3" />Export
            </button>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" style={{ fontSize: 11 }}>
              <thead>
                {/* Section group — colSpan=6 for Calendar (always: Bulan+HariKerja+Libur+Efektif+GrossH+TotalHC) */}
                <tr className="border-b border-gray-200">
                  <td colSpan={6}
                    className="py-1 px-3 text-[8px] font-black uppercase tracking-widest text-neutral-gray bg-gray-50/50 text-center">
                    Calendar
                    {cal.pphMethod === "fixed" && (
                      <span className="ml-2 text-[7px] font-medium text-indigo-400 normal-case">· Gross H/Agent = {cal.fixedHoursPerMonth}j (fixed, tidak berubah mengikuti hari kerja)</span>
                    )}
                  </td>
                  <td colSpan={hasForecast ? 4 : 2}
                    className="py-1 px-3 text-[8px] font-black uppercase tracking-widest text-indigo-500 bg-indigo-50/50 text-center border-l border-indigo-100">
                    A — Volume Coverage
                    {!hasForecast && <span className="ml-1 text-[7px] text-indigo-300 normal-case font-normal">· set Forecast Vol untuk validasi</span>}
                  </td>
                  <td colSpan={3}
                    className="py-1 px-3 text-[8px] font-black uppercase tracking-widest text-blue-500 bg-blue-50/50 text-center border-l border-blue-100">
                    B — Hours Balance
                  </td>
                </tr>
                {/* Column headers — semua kolom kalender tampil untuk kedua mode */}
                <tr className="border-b border-gray-200 bg-gray-50/30">
                  <th className="py-2 px-3 text-left text-[8px] font-black uppercase tracking-widest text-neutral-gray">Bulan</th>
                  <th className="py-2 px-3 text-right text-[8px] font-black uppercase tracking-widest text-neutral-gray">
                    Hari Kerja<span className="block font-normal normal-case text-[7px] text-neutral-gray/50">(kalender)</span>
                  </th>
                  <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-rose-500 bg-rose-50/30">
                    Libur Nasional<span className="block font-normal normal-case text-[7px] text-rose-300">(hari kerja)</span>
                  </th>
                  <th className="py-2 px-3 text-right text-[8px] font-black uppercase tracking-widest text-neutral-gray">
                    Efektif<span className="block font-normal normal-case text-[7px] text-neutral-gray/50">(kalender−libur)</span>
                  </th>
                  <th className="py-2 px-3 text-right text-[8px] font-black uppercase tracking-widest text-neutral-gray">
                    Gross H/Agent
                    {cal.pphMethod === "fixed" && (
                      <span className="block font-normal normal-case text-[7px] text-indigo-400">Fixed</span>
                    )}
                  </th>
                  <th className="py-2 px-3 text-right text-[8px] font-black uppercase tracking-widest text-neutral-gray">Total HC</th>
                  {/* A — Volume Coverage group */}
                  <th className="py-2 px-3 text-right text-[8px] font-black uppercase tracking-widest text-indigo-500 bg-indigo-50/30 border-l border-indigo-100">Vol Capacity</th>
                  {hasForecast && (
                    <>
                      <th className="py-2 px-3 text-right text-[8px] font-black uppercase tracking-widest text-indigo-500 bg-indigo-50/30">Forecast Vol</th>
                      <th className="py-2 px-3 text-right text-[8px] font-black uppercase tracking-widest text-indigo-500 bg-indigo-50/30">Gap</th>
                      <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-indigo-500 bg-indigo-50/30">Vol Status</th>
                    </>
                  )}
                  {/* B — Hours Balance group */}
                  <th className="py-2 px-3 text-right text-[8px] font-black uppercase tracking-widest text-blue-500 bg-blue-50/20 border-l border-blue-100">
                    Billable Hrs<span className="block font-normal normal-case text-[7px] text-blue-300">(committed)</span>
                  </th>
                  <th className="py-2 px-3 text-right text-[8px] font-black uppercase tracking-widest text-blue-500 bg-blue-50/20">Net Productive</th>
                  <th className="py-2 px-3 text-right text-[8px] font-black uppercase tracking-widest text-blue-500 bg-blue-50/20">Coverage</th>
                </tr>
              </thead>
              <tbody>
                {months.map((m, i) => {
                  const isFirst   = i === 0;
                  const isLast    = i === months.length - 1;
                  const balanced  = m.covPct >= 99.5;
                  const shortfall = m.volStatus === "shortfall";
                  return (
                    <tr key={i} className={`border-b border-gray-50 transition-colors ${
                      shortfall ? "bg-rose-50/30" : balanced && m.volStatus === "ok" ? "bg-emerald-50/10" : "hover:bg-gray-50/20"
                    }`}>
                      {/* Month label */}
                      <td className="py-2 px-3 font-black text-black">
                        {m.label}
                        {isFirst && <span className="ml-1.5 text-[7px] font-black text-active-red bg-active-red/10 px-1.5 py-0.5 rounded">Now</span>}
                      </td>
                      {/* Calendar working days — always shown */}
                      <td className="py-2 px-3 text-right font-medium text-neutral-gray">{m.calendarDays}</td>
                      {/* Libur Nasional column */}
                      <td className="py-2 px-3 text-center bg-rose-50/20">
                        {m.holidays.length > 0 ? (
                          <div className="flex flex-col items-center gap-0.5">
                            <span className={`font-black text-[12px] ${m.holidays.length > 0 ? "text-rose-600" : "text-neutral-gray/30"}`}>
                              {m.holidays.length}
                            </span>
                            <div className="space-y-0.5">
                              {m.holidays.map((h, hi) => (
                                <div key={hi} className="flex items-center gap-1 text-left">
                                  <span className="text-[7px] text-rose-400 font-black flex-shrink-0">
                                    {h.date.slice(8)}/{h.date.slice(5,7)}
                                  </span>
                                  <span className={`text-[7px] leading-tight ${h.approx ? "text-rose-400/70 italic" : "text-rose-600"}`}
                                    title={h.approx ? "(tanggal perkiraan)" : ""}
                                  >
                                    {h.name}
                                    {h.approx && " *"}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <span className="text-neutral-gray/25 text-[10px]">—</span>
                        )}
                      </td>
                      {/* Effective working days — always shown */}
                      <td className={`py-2 px-3 text-right font-black ${m.holidays.length > 0 ? "text-rose-600" : "text-neutral-gray"}`}>
                        {m.workingDays}
                        {m.holidays.length > 0 && (
                          <span className="text-[8px] font-medium text-rose-400 ml-0.5">(−{m.holidays.length})</span>
                        )}
                      </td>
                      {/* Gross H/Agent — Dynamic: varies per effective working days; Fixed: constant */}
                      <td className="py-2 px-3 text-right font-medium text-neutral-gray">
                        {m.grossH}
                        {cal.pphMethod === "fixed" ? (
                          <span className="block text-[7px] font-black text-indigo-400">fixed</span>
                        ) : m.holidays.length > 0 ? (
                          <span className="block text-[7px] font-black text-rose-400">↓ libur</span>
                        ) : null}
                      </td>
                      <td className="py-2 px-3 text-right font-medium text-black">{m.totalHC}</td>
                      {/* A — Volume Coverage */}
                      <td className="py-2 px-3 text-right font-black text-indigo-700 border-l border-indigo-100 bg-indigo-50/10">
                        {m.volCapacity.toLocaleString()}
                      </td>
                      {hasForecast && (
                        <>
                          <td className="py-2 px-3 text-right bg-indigo-50/10">
                            {m.forecastVol > 0
                              ? <span className="font-medium text-neutral-gray">{m.forecastVol.toLocaleString()}</span>
                              : <span className="text-gray-300">—</span>}
                          </td>
                          <td className="py-2 px-3 text-right bg-indigo-50/10">
                            {m.forecastVol > 0
                              ? <span className={`font-black ${m.volGap >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                  {m.volGap >= 0 ? "+" : ""}{m.volGap.toLocaleString()}
                                </span>
                              : <span className="text-gray-300">—</span>}
                          </td>
                          <td className="py-2 px-3 text-center bg-indigo-50/10">
                            <StatusPill status={m.volStatus} />
                          </td>
                        </>
                      )}
                      {/* B — Hours Balance */}
                      <td className="py-2 px-3 text-right border-l border-blue-100 bg-blue-50/10">
                        <span className="font-black text-black">{Math.round(m.billableHrs).toLocaleString()}</span>
                        <span className="text-[8px] text-gray-400 ml-0.5">h</span>
                      </td>
                      <td className="py-2 px-3 text-right bg-blue-50/10">
                        <span className={`font-black ${m.netProdHrs >= m.billableHrs ? "text-emerald-600" : "text-rose-600"}`}>
                          {Math.round(m.netProdHrs).toLocaleString()}
                        </span>
                        <span className="text-[8px] text-gray-400 ml-0.5">h</span>
                      </td>
                      <td className="py-2 px-3 bg-blue-50/10 text-right">
                        <CovBar pct={m.covPct} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer notes */}
          <div className="px-4 py-2 bg-gray-50/30 border-t border-gray-100">
            <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[8px] text-neutral-gray">
              <span><strong>Billable Hrs</strong> = Committed HC × Gross H/Agent (tagihan ke client)</span>
              <span><strong>Net Productive</strong> = Total HC × Gross H × (1−Avg Shrinkage {Math.round(avgShrinkage)}%)</span>
              {cal.pphMethod === "dynamic"
                ? <span className="text-amber-600">Gross H bervariasi: Hari Kerja Efektif × {cal.shiftHoursPerDay}j (berkurang tiap ada libur nasional)</span>
                : <span className="text-indigo-500">Gross H = {cal.fixedHoursPerMonth}j fixed — tidak berubah mengikuti kalender (hari kerja efektif hanya informasi)</span>
              }
              <span className="text-rose-500"><strong>Libur Nasional</strong> = hari libur yang jatuh pada hari kerja (mengurangi hari kerja efektif)</span>
              <span className="text-neutral-gray/50">* tanggal perkiraan (kalender Hijriah/Hindu)</span>
              {growthPct !== 0 && <span className="text-indigo-600">Forecast tumbuh {growthPct > 0 ? "+" : ""}{growthPct}%/bln</span>}
            </div>
          </div>
        </div>
      )}
    </SCard>
  );
}

// ── Scheduling Parameters Panel ───────────────────────────────────────────────

function IntradayChart({ values }: { values: number[] }) {
  const [hovered, setHovered] = useState<number | null>(null);

  const W = 520, H = 100, PAD = { t: 8, r: 6, b: 4, l: 4 };
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;

  const max = Math.max(...values, 0.1);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const n   = values.length; // 24

  // Map value → SVG y (inverted: higher value = lower y)
  const vy = (v: number) => PAD.t + plotH - (v / max) * plotH;
  // Map hour index → SVG x (points placed at center of each hour slot)
  const vx = (i: number) => PAD.l + (i / (n - 1)) * plotW;

  // Build smooth polyline using cubic bezier control points
  const pts = values.map((v, i) => ({ x: vx(i), y: vy(v), v }));

  // Catmull-Rom → cubic bezier conversion for smooth curve
  function catmullToBezier(p: { x: number; y: number }[]): string {
    if (p.length < 2) return "";
    let d = `M ${p[0].x},${p[0].y}`;
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[Math.max(0, i - 1)];
      const p1 = p[i];
      const p2 = p[i + 1];
      const p3 = p[Math.min(p.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
    }
    return d;
  }

  const linePath = catmullToBezier(pts);
  // Filled area path: line + close to bottom
  const areaPath = `${linePath} L ${pts[n-1].x},${PAD.t + plotH} L ${pts[0].x},${PAD.t + plotH} Z`;

  const avgY  = vy(avg);
  const yGrid = [0.25, 0.5, 0.75, 1].map(f => ({ y: vy(max * f), label: `${(max * f).toFixed(1)}%` }));

  const HOV_W = 72, HOV_H = 28;

  return (
    <div className="w-full select-none">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full overflow-visible"
        style={{ height: 110 }}
        onMouseLeave={() => setHovered(null)}
      >
        <defs>
          {/* Gradient fill under line */}
          <linearGradient id="intradayFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#ef4444" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0.02" />
          </linearGradient>
          <clipPath id="chartClip">
            <rect x={PAD.l} y={PAD.t} width={plotW} height={plotH} />
          </clipPath>
        </defs>

        {/* Grid lines */}
        {yGrid.map(({ y, label }) => (
          <g key={label}>
            <line x1={PAD.l} y1={y} x2={PAD.l + plotW} y2={y}
              stroke="#f3f4f6" strokeWidth="0.5" />
            <text x={PAD.l - 2} y={y + 1.5} textAnchor="end"
              fontSize="4.5" fill="#9ca3af">{label}</text>
          </g>
        ))}

        {/* Axes */}
        <line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={PAD.t + plotH} stroke="#e5e7eb" strokeWidth="0.8" />
        <line x1={PAD.l} y1={PAD.t + plotH} x2={PAD.l + plotW} y2={PAD.t + plotH} stroke="#e5e7eb" strokeWidth="0.8" />

        {/* Average dashed line */}
        <line x1={PAD.l} y1={avgY} x2={PAD.l + plotW} y2={avgY}
          stroke="#f59e0b" strokeWidth="0.8" strokeDasharray="3 2" opacity="0.8" />
        <text x={PAD.l + plotW + 2} y={avgY + 1.5} fontSize="4.5" fill="#f59e0b" fontWeight="700">
          avg {avg.toFixed(1)}%
        </text>

        {/* Fill area */}
        <path d={areaPath} fill="url(#intradayFill)" clipPath="url(#chartClip)" />

        {/* Line */}
        <path d={linePath} fill="none" stroke="#ef4444" strokeWidth="1.5"
          strokeLinejoin="round" strokeLinecap="round" clipPath="url(#chartClip)" />

        {/* Invisible hover hit zones + data dots */}
        {pts.map(({ x, y, v }, i) => {
          const isPeak = v >= max * 0.75;
          const isHov  = hovered === i;
          const slotW  = plotW / (n - 1);
          return (
            <g key={i}
              onMouseEnter={() => setHovered(i)}
              style={{ cursor: "crosshair" }}>
              {/* Wide invisible hit zone */}
              <rect x={x - slotW / 2} y={PAD.t} width={slotW} height={plotH} fill="transparent" />
              {/* Dot — always show peak dots, show all on hover */}
              {(isPeak || isHov) && (
                <circle cx={x} cy={y} r={isHov ? 3 : 2}
                  fill={isPeak ? "#ef4444" : "#fca5a5"}
                  stroke="white" strokeWidth="1" />
              )}
              {/* Vertical cursor line on hover */}
              {isHov && (
                <line x1={x} y1={PAD.t} x2={x} y2={PAD.t + plotH}
                  stroke="#ef4444" strokeWidth="0.8" strokeDasharray="2 1.5" opacity="0.5" />
              )}
              {/* Tooltip box on hover */}
              {isHov && (() => {
                const bx = Math.min(x - HOV_W / 2, PAD.l + plotW - HOV_W);
                const by = y - HOV_H - 5 < PAD.t ? y + 5 : y - HOV_H - 5;
                return (
                  <g>
                    <rect x={bx} y={by} width={HOV_W} height={HOV_H}
                      rx="3" fill="#111827" opacity="0.92" />
                    <text x={bx + HOV_W / 2} y={by + 10} textAnchor="middle"
                      fontSize="5" fill="#f9fafb" fontWeight="700">
                      {String(i).padStart(2,"0")}:00 – {String(i+1).padStart(2,"0")}:00
                    </text>
                    <text x={bx + HOV_W / 2} y={by + 20} textAnchor="middle"
                      fontSize="7" fill="#ef4444" fontWeight="900">
                      {v.toFixed(2)}%
                    </text>
                  </g>
                );
              })()}
            </g>
          );
        })}

        {/* X-axis hour labels every 3h */}
        {Array.from({ length: 24 }, (_, i) => i % 3 === 0 && (
          <text key={i} x={vx(i)} y={PAD.t + plotH + 7} textAnchor="middle"
            fontSize="4.5" fill="#9ca3af">
            {String(i).padStart(2,"0")}
          </text>
        ))}
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
        <div className="flex items-center gap-1">
          <svg width="18" height="6"><line x1="0" y1="3" x2="18" y2="3" stroke="#ef4444" strokeWidth="1.5"/><circle cx="9" cy="3" r="2" fill="#ef4444"/></svg>
          <span className="text-[7px] text-gray-500">Distribusi volume</span>
        </div>
        <div className="flex items-center gap-1">
          <svg width="18" height="6"><line x1="0" y1="3" x2="18" y2="3" stroke="#f59e0b" strokeWidth="1" strokeDasharray="3 2"/></svg>
          <span className="text-[7px] text-amber-600">Rata-rata/jam</span>
        </div>
        <div className="flex items-center gap-1">
          <svg width="8" height="8"><circle cx="4" cy="4" r="3" fill="#ef4444" stroke="white" strokeWidth="1"/></svg>
          <span className="text-[7px] text-gray-500">Titik peak</span>
        </div>
        {hovered !== null && (
          <span className="ml-auto text-[7.5px] font-black text-gray-600">
            {String(hovered).padStart(2,"0")}:00 → <span className="text-red-500">{(values[hovered] ?? 0).toFixed(2)}%</span>
          </span>
        )}
      </div>
    </div>
  );
}

// ── HC Requirement Heatmap ────────────────────────────────────────────────────
function HCRequirementHeatmap({
  channels, schedParams, onChange, cal,
}: {
  channels:    ChannelRow[];
  schedParams: SchedulingParams;
  onChange:    (u: Partial<SchedulingParams>) => void;
  cal:         WorkCalendar;
}) {
  const active = channels.filter(c => c.enabled && c.forecastVol > 0);
  const [selId, setSelId] = useState<string>("__all__");

  const daysInMonth = new Date(cal.year, cal.month + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const d   = i + 1;
    const dow = new Date(cal.year, cal.month, d).getDay();
    return { d, dow };
  });
  function toMyDow(jsDow: number) { return jsDow === 0 ? 6 : jsDow - 1; }

  const rawProps = days.map(({ dow }) => (schedParams.dowWeights[toMyDow(dow)] ?? 0) / 100);
  const propSum  = rawProps.reduce((a, b) => a + b, 0);

  // Build forecast distribution per channel: fcstPerCh[chIdx][h][d]
  const chData = active.map(ch => {
    const sla     = schedParams.slaConfig?.[ch.id] ?? defaultSLAConfig(ch);
    const dailyFcst = rawProps.map(p => propSum > 0 ? ch.forecastVol * p / propSum : 0);
    const matrix: number[][] = Array.from({ length: 24 }, (_, h) =>
      dailyFcst.map(df => df * (schedParams.intradayHourly[h] ?? 0) / 100)
    );
    const hcMatrix: number[][] = matrix.map(row =>
      row.map(lambda => computeHCReq(lambda, ch, sla))
    );
    return { ch, sla, matrix, hcMatrix, availHC: ch.committedHC + ch.bufferHC };
  });

  // Aggregate "all channels"
  const aggHC: number[][] = Array.from({ length: 24 }, (_, h) =>
    Array.from({ length: daysInMonth }, (_, d) =>
      chData.reduce((s, cd) => s + (cd.hcMatrix[h]?.[d] ?? 0), 0)
    )
  );
  const aggAvail = chData.reduce((s, cd) => s + cd.availHC, 0);

  const selData = selId === "__all__"
    ? { hcMatrix: aggHC, availHC: aggAvail, color: "#374151", label: "Semua Channel", sla: null as SLAChannelConfig | null, ch: null as ChannelRow | null }
    : (() => {
        const cd = chData.find(x => x.ch.id === selId);
        return cd ? { hcMatrix: cd.hcMatrix, availHC: cd.availHC, color: cd.ch.color, label: cd.ch.label, sla: cd.sla, ch: cd.ch } : null;
      })() ?? { hcMatrix: aggHC, availHC: aggAvail, color: "#374151", label: "Semua Channel", sla: null as SLAChannelConfig | null, ch: null as ChannelRow | null };

  const flat        = selData.hcMatrix.flat();
  const maxHC       = Math.max(...flat, 1);
  const peakHCDay   = days.map((_, di) => selData.hcMatrix.reduce((m, row) => Math.max(m, row[di] ?? 0), 0));
  const peakHCHour  = selData.hcMatrix.map(row => row.reduce((a, b) => a + b, 0));
  const overallPeak = Math.max(...peakHCDay);

  function hcColor(val: number, max: number, color: string): { bg: string; fg: string } {
    if (max === 0 || val === 0) return { bg: "#f9fafb", fg: "#d1d5db" };
    const hex = color.replace("#","");
    const ri = parseInt(hex.slice(0,2),16), gi = parseInt(hex.slice(2,4),16), bi2 = parseInt(hex.slice(4,6),16);
    const r = val / max;
    const op = r < 0.2 ? 0.12 : r < 0.4 ? 0.28 : r < 0.6 ? 0.50 : r < 0.8 ? 0.70 : 0.90;
    const fg = op >= 0.5 ? "#fff" : "#374151";
    return { bg: `rgba(${ri},${gi},${bi2},${op})`, fg };
  }

  function weekGroup(d: number) {
    const firstDow = new Date(cal.year, cal.month, 1).getDay();
    return Math.floor((d - 1 + (firstDow === 0 ? 6 : firstDow - 1)) / 7) + 1;
  }
  const weeks = [...new Set(days.map(({ d }) => weekGroup(d)))];

  const CW = 28, LW = 60, RW = 44, RH = 18;
  const CELL: React.CSSProperties = {
    width: CW, minWidth: CW, maxWidth: CW, height: RH, lineHeight: `${RH}px`,
    textAlign: "center", fontSize: 7.5, fontWeight: 700, padding: 0,
    fontFamily: "'JetBrains Mono',monospace",
  };

  function updSLA(chId: string, patch: Partial<SLAChannelConfig>) {
    const cur = schedParams.slaConfig?.[chId] ?? defaultSLAConfig(channels.find(c => c.id === chId)!);
    onChange({ slaConfig: { ...(schedParams.slaConfig ?? {}), [chId]: { ...cur, ...patch } } });
  }

  if (active.length === 0) {
    return (
      <div className="flex items-center gap-2 py-4 px-4 text-[8px] text-gray-300">
        <Info className="w-3.5 h-3.5 flex-shrink-0" />
        Isi Forecast Volume pada channel yang aktif untuk melihat HC Requirement.
      </div>
    );
  }

  const methodLabel = (m: "erlang-c" | "workload") => m === "erlang-c" ? "Erlang C" : "Workload";
  const methodBadgeColor = (m: "erlang-c" | "workload") => m === "erlang-c" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700";

  return (
    <div>
      {/* Channel tabs */}
      <div className="px-4 pt-2.5 pb-2 flex items-center gap-1.5 flex-wrap border-b border-gray-100">
        {/* All channels tab */}
        <button onClick={() => setSelId("__all__")}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[8px] font-black transition-all ${
            selId === "__all__" ? "text-white shadow-sm bg-gray-700" : "border border-gray-200 text-gray-500 hover:bg-gray-50"
          }`}>
          Semua Channel
          <span className={`text-[7px] font-medium ${selId === "__all__" ? "opacity-70" : "text-gray-400"}`}>
            HC={aggAvail}
          </span>
        </button>
        {chData.map(({ ch, sla, availHC }) => (
          <button key={ch.id} onClick={() => setSelId(ch.id)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[8px] font-black transition-all ${
              selId === ch.id ? "text-white shadow-sm" : "border border-gray-200 text-gray-500 hover:bg-gray-50"
            }`}
            style={selId === ch.id ? { backgroundColor: ch.color } : {}}>
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: ch.color }} />
            {ch.label}
            <span className={`text-[7px] px-1 rounded font-black ${selId === ch.id ? "bg-white/20 text-white" : methodBadgeColor(sla.method)}`}>
              {methodLabel(sla.method)}
            </span>
            <span className={`text-[7px] font-medium ${selId === ch.id ? "opacity-70" : "text-gray-400"}`}>
              HC={availHC}
            </span>
          </button>
        ))}
      </div>

      {/* SLA config strip for selected channel */}
      {selData.ch && selData.sla && (
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-[7.5px] font-black text-gray-500">Metode Hitung:</span>
          <div className="flex items-center gap-1">
            {(["erlang-c","workload"] as const).map(m => (
              <button key={m} onClick={() => updSLA(selData.ch!.id, { method: m })}
                className={`text-[7.5px] font-black px-2 py-0.5 rounded-md transition-all ${
                  selData.sla!.method === m ? (m === "erlang-c" ? "bg-blue-600 text-white" : "bg-amber-500 text-white") : "border border-gray-200 text-gray-400 hover:bg-gray-100"
                }`}>
                {methodLabel(m)}
              </button>
            ))}
          </div>
          <span className="text-[7.5px] font-black text-gray-500 ml-2">Target SLA:</span>
          <div className="flex items-center gap-1">
            <input type="number" min={50} max={99} value={selData.sla.target}
              onChange={e => updSLA(selData.ch!.id, { target: +e.target.value })}
              className="w-10 text-[8px] font-black text-center border border-gray-200 rounded-md px-1 py-0.5 bg-white" />
            <span className="text-[7.5px] text-gray-400">%</span>
          </div>
          {selData.sla.method === "erlang-c" && (
            <>
              <span className="text-[7.5px] font-black text-gray-500">Threshold:</span>
              <div className="flex items-center gap-1">
                <input type="number" min={5} max={3600} value={selData.sla.seconds}
                  onChange={e => updSLA(selData.ch!.id, { seconds: +e.target.value })}
                  className="w-14 text-[8px] font-black text-center border border-gray-200 rounded-md px-1 py-0.5 bg-white" />
                <span className="text-[7.5px] text-gray-400">detik</span>
              </div>
            </>
          )}
          <span className="ml-auto text-[7.5px] text-gray-400 italic">
            {selData.sla.method === "erlang-c"
              ? `Erlang C: min agen agar ≥${selData.sla.target}% dijawab dalam ${selData.sla.seconds}d`
              : `Workload: ceil(volume × AHT / (60 × occ% × concurrent))`}
          </span>
        </div>
      )}

      {/* Summary strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 px-4 py-1.5 bg-gray-50 text-[8px] text-gray-500 border-b border-gray-100">
        <span>Peak HC Req: <strong style={{ color: selData.color }}>{overallPeak}</strong> agen</span>
        <span>HC Tersedia: <strong className="text-gray-700">{selData.availHC}</strong></span>
        {overallPeak > 0 && (
          <span className={`font-black ${selData.availHC >= overallPeak ? "text-emerald-600" : "text-rose-600"}`}>
            Gap Peak: {selData.availHC >= overallPeak ? "+" : ""}{selData.availHC - overallPeak}
          </span>
        )}
        <span className="ml-auto text-[7px] text-gray-400">{MONTH_ID[cal.month]} {cal.year}</span>
      </div>

      {/* Table */}
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", tableLayout: "fixed",
          width: LW + RW + CW * daysInMonth, minWidth: LW + RW + CW * daysInMonth }}>
          <colgroup>
            <col style={{ width: LW, minWidth: LW }} />
            {days.map((_, i) => <col key={i} style={{ width: CW, minWidth: CW }} />)}
            <col style={{ width: RW, minWidth: RW }} />
          </colgroup>
          <thead>
            {/* Week group row */}
            <tr style={{ background: "#f9fafb", borderBottom: "1px solid #e5e7eb" }}>
              <th style={{ width: LW, padding: "2px 6px", fontSize: 8, fontWeight: 800, textAlign: "left",
                color: "#6b7280", borderRight: "2px solid #e5e7eb" }}>Jam</th>
              {weeks.map(w => {
                const wDays = days.filter(({ d }) => weekGroup(d) === w);
                return (
                  <th key={w} colSpan={wDays.length} style={{ textAlign: "center", fontSize: 7.5,
                    fontWeight: 800, color: "#6b7280", padding: "2px 0", borderRight: "1px solid #d1d5db" }}>
                    W{w}
                  </th>
                );
              })}
              <th style={{ width: RW, textAlign: "center", fontSize: 7.5, fontWeight: 800,
                color: "#6b7280", borderLeft: "2px solid #e5e7eb" }}>∑/Jam</th>
            </tr>
            {/* DOW row */}
            <tr style={{ background: "#f3f4f6", borderBottom: "1px solid #e5e7eb" }}>
              <th style={{ padding: "1px 6px", fontSize: 7, fontWeight: 700, color: "#9ca3af",
                borderRight: "2px solid #e5e7eb" }}>{MONTH_ID[cal.month]} {cal.year}</th>
              {days.map(({ d, dow }) => (
                <th key={d} style={{ textAlign: "center", fontSize: 6.5, fontWeight: 700,
                  color: dow === 0 || dow === 6 ? "#ef4444" : "#6b7280", padding: "1px 0",
                  borderRight: weekGroup(d) !== weekGroup(days[days.findIndex(x=>x.d===d)+1]?.d ?? 99)
                    ? "1px solid #d1d5db" : "1px solid #e5e7eb" }}>
                  {DOW_SHORT[dow]}
                </th>
              ))}
              <th style={{ borderLeft: "2px solid #e5e7eb" }} />
            </tr>
            {/* Date row */}
            <tr style={{ background: "#f9fafb", borderBottom: "2px solid #e5e7eb" }}>
              <th style={{ padding: "1px 6px", fontSize: 7, fontWeight: 700, color: "#9ca3af",
                borderRight: "2px solid #e5e7eb" }}>HC Req</th>
              {days.map(({ d, dow }) => (
                <th key={d} style={{ textAlign: "center", fontSize: 7, fontWeight: 800,
                  color: dow === 0 || dow === 6 ? "#ef4444" : "#374151", padding: "1px 0",
                  borderRight: weekGroup(d) !== weekGroup(days[days.findIndex(x=>x.d===d)+1]?.d ?? 99)
                    ? "1px solid #d1d5db" : "1px solid #e5e7eb" }}>
                  {d}
                </th>
              ))}
              <th style={{ borderLeft: "2px solid #e5e7eb" }} />
            </tr>
          </thead>
          <tbody>
            {selData.hcMatrix.map((row, h) => {
              const hTot = row.reduce((a, b) => a + b, 0);
              if (hTot === 0) return null;
              return (
                <tr key={h} style={{ borderBottom: "1px solid #f3f4f6" }}>
                  <td style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 700,
                    padding: "0 6px", color: "#6b7280", borderRight: "2px solid #e5e7eb",
                    height: RH, lineHeight: `${RH}px`, whiteSpace: "nowrap" }}>
                    {String(h).padStart(2,"0")}:00–{String(h+1).padStart(2,"0")}:00
                  </td>
                  {row.map((val, di) => {
                    const { bg, fg } = hcColor(val, maxHC, selData.color);
                    const isOver = val > selData.availHC && selData.availHC > 0;
                    const isDayPeak = peakHCDay[di] === val && val > 0;
                    return (
                      <td key={di} style={{
                        ...CELL, background: bg, color: val === 0 ? "#d1d5db" : fg,
                        outline: isOver ? "1.5px solid #ef444499" : isDayPeak ? `1.5px solid ${selData.color}88` : "none",
                        outlineOffset: "-1px",
                        borderRight: weekGroup(days[di]?.d ?? 1) !== weekGroup(days[di+1]?.d ?? 99)
                          ? "1px solid #d1d5db" : "1px solid #f3f4f6",
                      }}>
                        {val === 0 ? "" : val}
                      </td>
                    );
                  })}
                  <td style={{ ...CELL, width: RW, minWidth: RW, borderLeft: "2px solid #e5e7eb",
                    borderRight: "none", fontWeight: 800,
                    color: Math.round(hTot) === 0 ? "#d1d5db" : selData.color }}>
                    {Math.round(hTot) || ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            {/* Peak HC per day */}
            <tr style={{ borderTop: "2px solid #e5e7eb", background: "#f3f4f6" }}>
              <td style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 800,
                padding: "2px 6px", color: "#374151", borderRight: "2px solid #e5e7eb",
                height: RH, lineHeight: `${RH}px` }}>
                Peak HC/Hari
              </td>
              {peakHCDay.map((v, di) => {
                const isOverall = v === overallPeak && v > 0;
                const isOver    = v > selData.availHC && selData.availHC > 0;
                return (
                  <td key={di} style={{ ...CELL, fontWeight: 800,
                    color: isOver ? "#ef4444" : isOverall ? selData.color : "#374151",
                    background: isOverall ? `${selData.color}12` : "#f3f4f6",
                    outline: isOver ? "1.5px solid #ef444466" : "none", outlineOffset: "-1px",
                    borderRight: weekGroup(days[di]?.d ?? 1) !== weekGroup(days[di+1]?.d ?? 99)
                      ? "1px solid #d1d5db" : "1px solid #e5e7eb" }}>
                    {v || ""}
                  </td>
                );
              })}
              <td style={{ ...CELL, width: RW, minWidth: RW, borderLeft: "2px solid #e5e7eb",
                borderRight: "none", fontWeight: 800, color: selData.color }}>
                {overallPeak || ""}
              </td>
            </tr>
            {/* Available HC row */}
            <tr style={{ background: "#f9fafb", borderTop: "1px solid #e5e7eb" }}>
              <td style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 800,
                padding: "2px 6px", color: "#6b7280", borderRight: "2px solid #e5e7eb",
                height: RH, lineHeight: `${RH}px` }}>
                HC Tersedia
              </td>
              {days.map((_, di) => {
                const peak = peakHCDay[di] ?? 0;
                const ok = peak <= selData.availHC;
                return (
                  <td key={di} style={{ ...CELL, fontWeight: 700,
                    color: peak === 0 ? "#d1d5db" : ok ? "#10b981" : "#ef4444",
                    background: "transparent",
                    borderRight: weekGroup(days[di]?.d ?? 1) !== weekGroup(days[di+1]?.d ?? 99)
                      ? "1px solid #d1d5db" : "1px solid #f3f4f6" }}>
                    {peak === 0 ? "" : selData.availHC}
                  </td>
                );
              })}
              <td style={{ ...CELL, width: RW, minWidth: RW, borderLeft: "2px solid #e5e7eb",
                borderRight: "none", fontWeight: 800,
                color: selData.availHC >= overallPeak ? "#10b981" : "#ef4444" }}>
                {selData.availHC}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-2 px-4 pb-2.5 pt-1.5 flex-wrap">
        <span className="text-[7px] text-gray-400">Rendah</span>
        {[0.12, 0.28, 0.50, 0.70, 0.90].map((op, i) => {
          const hex = selData.color.replace("#","");
          const r = parseInt(hex.slice(0,2),16), g = parseInt(hex.slice(2,4),16), b = parseInt(hex.slice(4,6),16);
          return <div key={i} style={{ width: 14, height: 10, background: `rgba(${r},${g},${b},${op})`, borderRadius: 2 }} />;
        })}
        <span className="text-[7px] text-gray-400">Peak HC</span>
        <span className="ml-2 text-[7px] text-gray-400">
          <span style={{ outline: "1.5px solid #ef444488", outlineOffset: "-1px", padding: "0 3px", borderRadius: 2 }}>merah</span>
          {" "}= kurang dari HC tersedia
        </span>
        <span className="ml-auto text-[7px] text-gray-300 italic">Outline channel-color = peak harian</span>
      </div>
    </div>
  );
}

// ── Shift Library Panel ───────────────────────────────────────────────────────
function ShiftLibraryPanel({
  library, onAdd, onRemove, onDownloadTemplate, onUpload,
}: {
  library:              ShiftCode[];
  onAdd:                (sc: Omit<ShiftCode, "id">) => void;
  onRemove:             (id: string) => void;
  onDownloadTemplate:   () => void;
  onUpload:             (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", startTime: "08:00", endTime: "16:00", breakMinutes: 60, keterangan: "" });
  const [formError, setFormError] = useState("");

  function submit() {
    if (!form.code.trim() || !form.name.trim()) { setFormError("Kode dan Nama wajib diisi."); return; }
    if (library.some(s => s.code.toUpperCase() === form.code.toUpperCase())) { setFormError(`Kode "${form.code}" sudah ada.`); return; }
    onAdd({ ...form, code: form.code.toUpperCase().trim(), name: form.name.trim() });
    setForm({ code: "", name: "", startTime: "08:00", endTime: "16:00", breakMinutes: 60, keterangan: "" });
    setShowForm(false);
    setFormError("");
  }

  function calcDuration(start: string, end: string): string {
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    let mins = (eh * 60 + em) - (sh * 60 + sm);
    if (mins <= 0) mins += 24 * 60;
    return `${Math.floor(mins / 60)}j${mins % 60 > 0 ? ` ${mins % 60}m` : ""}`;
  }

  return (
    <div className="px-4 py-3 bg-gray-50/50">
      {/* Header bar */}
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <span className="text-[8px] font-black uppercase tracking-widest text-gray-500">Shift Library</span>
        {library.length > 0 && (
          <span className="text-[7px] font-black bg-gray-200 text-gray-600 px-1.5 py-0.5 rounded-full">{library.length} shift</span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <button onClick={() => { setShowForm(v => !v); setFormError(""); }}
            className={`flex items-center gap-1 text-[8px] font-black px-2.5 py-1 rounded-lg border transition-colors ${
              showForm ? "bg-gray-900 text-white border-gray-900" : "border-gray-200 text-gray-600 hover:bg-gray-100"
            }`}>
            <span>{showForm ? "✕" : "+"}</span> Tambah Manual
          </button>
          <button onClick={onDownloadTemplate}
            className="flex items-center gap-1 text-[8px] font-black text-active-red border border-red-200 bg-red-50 px-2.5 py-1 rounded-lg hover:bg-red-100 transition-colors">
            <Download className="w-2.5 h-2.5" /> Template CSV
          </button>
          <label className="flex items-center gap-1 cursor-pointer text-[8px] font-black text-gray-600 border border-gray-200 bg-white px-2.5 py-1 rounded-lg hover:bg-gray-50 transition-colors">
            <Zap className="w-2.5 h-2.5" /> Upload CSV
            <input type="file" accept=".csv,.txt" className="hidden" onChange={onUpload} />
          </label>
        </div>
      </div>

      {/* Manual add form */}
      {showForm && (
        <div className="mb-3 p-3 bg-white border border-gray-200 rounded-xl space-y-2">
          <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest">Tambah Shift Code</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div>
              <label className="text-[7px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Kode *</label>
              <input value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} placeholder="PAGI"
                className="w-full border border-gray-200 rounded-lg px-2 py-1 text-[10px] font-black uppercase focus:outline-none focus:ring-1 focus:ring-active-red/30" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[7px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Nama Shift *</label>
              <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Shift Pagi"
                className="w-full border border-gray-200 rounded-lg px-2 py-1 text-[10px] font-black focus:outline-none focus:ring-1 focus:ring-active-red/30" />
            </div>
            <div>
              <label className="text-[7px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Jam Mulai</label>
              <input type="time" value={form.startTime} onChange={e => setForm(p => ({ ...p, startTime: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-2 py-1 text-[10px] font-black focus:outline-none focus:ring-1 focus:ring-active-red/30" />
            </div>
            <div>
              <label className="text-[7px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Jam Selesai</label>
              <input type="time" value={form.endTime} onChange={e => setForm(p => ({ ...p, endTime: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-2 py-1 text-[10px] font-black focus:outline-none focus:ring-1 focus:ring-active-red/30" />
            </div>
            <div>
              <label className="text-[7px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Break (mnt)</label>
              <input type="number" min={0} max={120} value={form.breakMinutes}
                onChange={e => setForm(p => ({ ...p, breakMinutes: parseInt(e.target.value) || 0 }))}
                className="w-full border border-gray-200 rounded-lg px-2 py-1 text-[10px] font-black focus:outline-none focus:ring-1 focus:ring-active-red/30" />
            </div>
            <div className="sm:col-span-3">
              <label className="text-[7px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Keterangan</label>
              <input value={form.keterangan} onChange={e => setForm(p => ({ ...p, keterangan: e.target.value }))} placeholder="Opsional"
                className="w-full border border-gray-200 rounded-lg px-2 py-1 text-[10px] focus:outline-none focus:ring-1 focus:ring-active-red/30" />
            </div>
          </div>
          {formError && <p className="text-[8px] text-rose-500">{formError}</p>}
          <div className="flex items-center gap-2 pt-1">
            {form.startTime && form.endTime && (
              <span className="text-[8px] text-gray-400">Durasi: <strong>{calcDuration(form.startTime, form.endTime)}</strong> − {form.breakMinutes}m break</span>
            )}
            <button onClick={submit}
              className="ml-auto text-[8px] font-black bg-gray-900 text-white px-4 py-1.5 rounded-lg hover:bg-black transition-colors">
              Simpan
            </button>
            <button onClick={() => { setShowForm(false); setFormError(""); }}
              className="text-[8px] font-black text-gray-400 border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors">
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Library table */}
      {library.length > 0 ? (
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="bg-gray-100 border-b border-gray-200">
                <th className="py-1.5 px-3 text-left text-[7px] font-black uppercase tracking-widest text-gray-500">Kode</th>
                <th className="py-1.5 px-3 text-left text-[7px] font-black uppercase tracking-widest text-gray-500">Nama Shift</th>
                <th className="py-1.5 px-3 text-center text-[7px] font-black uppercase tracking-widest text-gray-500">Mulai</th>
                <th className="py-1.5 px-3 text-center text-[7px] font-black uppercase tracking-widest text-gray-500">Selesai</th>
                <th className="py-1.5 px-3 text-center text-[7px] font-black uppercase tracking-widest text-gray-500">Durasi</th>
                <th className="py-1.5 px-3 text-center text-[7px] font-black uppercase tracking-widest text-gray-500">Break</th>
                <th className="py-1.5 px-3 text-left text-[7px] font-black uppercase tracking-widest text-gray-500">Keterangan</th>
                <th className="py-1.5 px-3 w-6"></th>
              </tr>
            </thead>
            <tbody>
              {library.map((sc, i) => (
                <tr key={sc.id} className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${i === library.length - 1 ? "border-b-0" : ""}`}>
                  <td className="py-1.5 px-3">
                    <span className="inline-block bg-gray-900 text-white text-[8px] font-black px-1.5 py-0.5 rounded">{sc.code}</span>
                  </td>
                  <td className="py-1.5 px-3 font-black text-gray-800 text-[10px]">{sc.name}</td>
                  <td className="py-1.5 px-3 text-center text-[9px] font-medium text-gray-600 tabular-nums">{sc.startTime}</td>
                  <td className="py-1.5 px-3 text-center text-[9px] font-medium text-gray-600 tabular-nums">{sc.endTime}</td>
                  <td className="py-1.5 px-3 text-center text-[8px] font-black text-gray-500">{calcDuration(sc.startTime, sc.endTime)}</td>
                  <td className="py-1.5 px-3 text-center text-[8px] text-gray-500">{sc.breakMinutes}m</td>
                  <td className="py-1.5 px-3 text-[8px] text-gray-400">{sc.keterangan || "—"}</td>
                  <td className="py-1.5 px-2 text-center">
                    <button onClick={() => onRemove(sc.id)} className="text-gray-300 hover:text-rose-500 transition-colors">
                      <X className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex items-center gap-2 py-3 px-3 border border-dashed border-gray-200 rounded-xl text-[8px] text-gray-300">
          <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
          <span>Shift library kosong — upload CSV atau tambah manual. Jika kosong, gunakan tombol jumlah shift (1/2/3) di bawah.</span>
        </div>
      )}

      {/* Format info */}
      <div className="mt-2 text-[7.5px] text-gray-400 leading-relaxed">
        <strong>Format CSV:</strong> Kode_Shift, Nama_Shift, Jam_Mulai (HH:MM), Jam_Selesai (HH:MM), Break_Menit, Keterangan — 1 baris per shift.
        Download template → isi di Excel → Save As CSV → Upload.
      </div>
    </div>
  );
}

// ── Volume Distribution Heatmap ───────────────────────────────────────────────

const DOW_SHORT = ["Min","Sen","Sel","Rab","Kam","Jum","Sab"]; // JS 0=Sun
const MONTH_ID  = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agt","Sep","Okt","Nov","Des"];

function volHeatColor(val: number, max: number, color = "#ef4444"): { bg: string; fg: string } {
  if (max === 0 || val === 0) return { bg: "#f9fafb", fg: "#d1d5db" };
  const r = val / max;
  // Parse hex color to rgb for tinting
  const hex = color.replace("#","");
  const ri = parseInt(hex.slice(0,2),16), gi = parseInt(hex.slice(2,4),16), bi2 = parseInt(hex.slice(4,6),16);
  if (r < 0.2)  return { bg: `rgba(${ri},${gi},${bi2},0.12)`, fg: "#374151" };
  if (r < 0.4)  return { bg: `rgba(${ri},${gi},${bi2},0.28)`, fg: "#374151" };
  if (r < 0.6)  return { bg: `rgba(${ri},${gi},${bi2},0.50)`, fg: "#1f2937" };
  if (r < 0.8)  return { bg: `rgba(${ri},${gi},${bi2},0.70)`, fg: "#fff"    };
  return          { bg: `rgba(${ri},${gi},${bi2},0.90)`,       fg: "#fff"    };
}

function computeVolCap(ch: ChannelRow, gh: number): number {
  const totalHC = ch.committedHC + ch.bufferHC;
  const prodMin = gh * (1 - ch.shrinkage / 100) * 60;
  const capMin  = totalHC * prodMin * (ch.occupancy / 100) * ch.concurrent;
  return ch.ahtMinutes > 0 ? Math.floor(capMin / ch.ahtMinutes) : 0;
}

// ── Erlang C & Workload HC Requirement ────────────────────────────────────────

function _erlangB(A: number, N: number): number {
  let b = 1.0;
  for (let i = 1; i <= N; i++) b = (A * b) / (i + A * b);
  return b;
}

function _erlangCWait(A: number, N: number): number {
  if (N <= A) return 1.0;
  const b = _erlangB(A, N);
  const denom = N - A * (1 - b);
  return denom <= 0 ? 1.0 : (N * b) / denom;
}

function _erlangCSLA(lambdaPerHour: number, ahtMin: number, N: number, slaThreshSec: number): number {
  if (N <= 0 || lambdaPerHour <= 0) return N > 0 ? 1 : 0;
  const S = ahtMin * 60;
  const A = (lambdaPerHour * S) / 3600;
  if (N <= A) return 0;
  const Pw = _erlangCWait(A, N);
  return 1 - Pw * Math.exp(-(N - A) * slaThreshSec / S);
}

function minHCErlangC(lambdaPerHour: number, ahtMin: number, slaTarget: number, slaThreshSec: number): number {
  if (lambdaPerHour <= 0 || ahtMin <= 0) return 0;
  const S = ahtMin * 60;
  const A = (lambdaPerHour * S) / 3600;
  const start = Math.max(1, Math.ceil(A) + 1);
  for (let N = start; N <= 500; N++) {
    if (_erlangCSLA(lambdaPerHour, ahtMin, N, slaThreshSec) * 100 >= slaTarget) return N;
  }
  return 500;
}

function minHCWorkload(lambdaPerHour: number, ahtMin: number, occupancy: number, concurrent: number): number {
  if (lambdaPerHour <= 0 || ahtMin <= 0) return 0;
  const workload  = lambdaPerHour * ahtMin;
  const capacity  = 60 * (occupancy / 100) * Math.max(1, concurrent);
  return Math.ceil(workload / capacity);
}

function computeHCReq(lambda: number, ch: ChannelRow, sla: SLAChannelConfig): number {
  if (lambda <= 0) return 0;
  return sla.method === "erlang-c"
    ? minHCErlangC(lambda, ch.ahtMinutes, sla.target, sla.seconds)
    : minHCWorkload(lambda, ch.ahtMinutes, ch.occupancy, ch.concurrent);
}

function VolumeHeatmap({
  channels, schedParams, cal, gh,
}: {
  channels:    ChannelRow[];
  schedParams: SchedulingParams;
  cal:         WorkCalendar;
  gh:          number;
}) {
  const active = channels.filter(c => c.enabled && c.committedHC > 0);
  const [selId, setSelId] = useState<string>("__all__");

  // Channel options: ALL + per active channel
  const chOptions = [
    { id: "__all__", label: "Semua Channel", color: "#374151",
      volCap:    active.reduce((s, c) => s + computeVolCap(c, gh), 0),
      forecastVol: active.reduce((s, c) => s + c.forecastVol, 0) },
    ...active.map(c => ({ id: c.id, label: c.label, color: c.color,
      volCap: computeVolCap(c, gh), forecastVol: c.forecastVol })),
  ];
  const sel = chOptions.find(o => o.id === selId) ?? chOptions[0]!;

  const daysInMonth = new Date(cal.year, cal.month + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const d   = i + 1;
    const dow = new Date(cal.year, cal.month, d).getDay();
    return { d, dow, isWeekend: dow === 0 || dow === 6 };
  });

  function toMyDow(jsDow: number) { return jsDow === 0 ? 6 : jsDow - 1; }

  // Normalize daily capacity from DOW weights
  const rawProps  = days.map(({ dow }) => (schedParams.dowWeights[toMyDow(dow)] ?? 0) / 100);
  const propSum   = rawProps.reduce((a, b) => a + b, 0);
  const dailyCap  = rawProps.map(p => propSum > 0 ? sel.volCap * p / propSum : 0);
  const dailyFcst = sel.forecastVol > 0
    ? rawProps.map(p => propSum > 0 ? sel.forecastVol * p / propSum : 0)
    : null;

  // Cap matrix [h][d]
  const matrix: number[][] = Array.from({ length: 24 }, (_, h) =>
    dailyCap.map(dc => dc * (schedParams.intradayHourly[h] ?? 0) / 100)
  );
  // Forecast matrix
  const fcstMatrix: number[][] | null = dailyFcst
    ? Array.from({ length: 24 }, (_, h) =>
        dailyFcst.map(df => df * (schedParams.intradayHourly[h] ?? 0) / 100))
    : null;

  const maxVal     = Math.max(...matrix.flat(), 1);
  const hourTotCap = matrix.map(row => row.reduce((a, b) => a + b, 0));
  const dayTotCap  = days.map((_, di) => matrix.reduce((s, row) => s + (row[di] ?? 0), 0));
  const dayPeakH   = days.map((_, di) => {
    let best = -1, bestV = 0;
    matrix.forEach((row, h) => { if ((row[di] ?? 0) > bestV) { bestV = row[di] ?? 0; best = h; } });
    return best;
  });
  const peakHourIdx = hourTotCap.indexOf(Math.max(...hourTotCap));

  function weekGroup(d: number) {
    const firstDow = new Date(cal.year, cal.month, 1).getDay();
    return Math.floor((d - 1 + (firstDow === 0 ? 6 : firstDow - 1)) / 7) + 1;
  }
  const weeks = [...new Set(days.map(({ d }) => weekGroup(d)))];

  const fmtV = (v: number) => v < 1 ? "" : v >= 10000 ? `${(v/1000).toFixed(0)}k` : v >= 1000 ? `${(v/1000).toFixed(1)}k` : Math.round(v).toString();

  const CW = 28, LW = 60, RW = 44, RH = 18;
  const CELL: React.CSSProperties = {
    width: CW, minWidth: CW, maxWidth: CW, height: RH, lineHeight: `${RH}px`,
    textAlign: "center", fontSize: 7.5, fontWeight: 700, padding: 0,
    fontFamily: "'JetBrains Mono',monospace",
  };
  const HDR: React.CSSProperties = {
    textAlign: "center", fontSize: 8, fontWeight: 800,
    padding: "2px 0", borderRight: "1px solid #e5e7eb", whiteSpace: "nowrap",
  };

  if (active.length === 0) {
    return (
      <div className="flex items-center gap-2 py-4 px-4 text-[8px] text-gray-300">
        <Info className="w-3.5 h-3.5 flex-shrink-0" />
        Aktifkan channel dan isi HC Billable untuk melihat distribusi volume capacity.
      </div>
    );
  }

  return (
    <div>
      {/* Channel selector */}
      <div className="px-4 pt-2.5 pb-2 flex items-center gap-1.5 flex-wrap border-b border-gray-100">
        {chOptions.map(o => (
          <button key={o.id} onClick={() => setSelId(o.id)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[8px] font-black transition-all ${
              selId === o.id ? "text-white shadow-sm" : "border border-gray-200 text-gray-500 hover:bg-gray-50"
            }`}
            style={selId === o.id ? { backgroundColor: o.color } : {}}>
            {o.id !== "__all__" && <span className="w-2 h-2 rounded-full inline-block flex-shrink-0" style={{ backgroundColor: o.color }} />}
            {o.label}
            <span className={`text-[7px] font-medium ${selId === o.id ? "opacity-70" : "text-gray-400"}`}>
              {o.volCap.toLocaleString()}
            </span>
          </button>
        ))}
      </div>

      {/* Summary strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 px-4 py-1.5 bg-gray-50 text-[8px] text-gray-500">
        <span>Vol Capacity: <strong style={{ color: sel.color }}>{sel.volCap.toLocaleString()}</strong> kontak/bln</span>
        {sel.forecastVol > 0 && (
          <>
            <span>Forecast: <strong className="text-gray-700">{sel.forecastVol.toLocaleString()}</strong></span>
            <span className={`font-black ${sel.volCap >= sel.forecastVol ? "text-emerald-600" : "text-rose-600"}`}>
              Gap: {sel.volCap >= sel.forecastVol ? "+" : ""}{(sel.volCap - sel.forecastVol).toLocaleString()}
            </span>
          </>
        )}
        <span>Peak jam: <strong className="text-gray-700">{String(peakHourIdx).padStart(2,"0")}:00</strong></span>
        <span className="ml-auto text-[7px] text-gray-400">{MONTH_ID[cal.month]} {cal.year} · Gross H={gh}j</span>
      </div>

      {/* Heatmap table */}
      <div style={{ overflowX: "auto" }} className="px-2 pt-1 pb-2">
        <table style={{ borderCollapse: "collapse", minWidth: "max-content", tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: LW }} />
            {days.map(({ d }) => <col key={d} style={{ width: CW }} />)}
            <col style={{ width: RW }} />
          </colgroup>
          <thead>
            {/* Week groups */}
            <tr style={{ background: "#f3f4f6", borderBottom: "1px solid #e5e7eb" }}>
              <th style={{ ...HDR, textAlign: "left", padding: "2px 6px", color: "#6b7280", borderRight: "2px solid #e5e7eb", fontSize: 7 }}>
                Interval / Hari
              </th>
              {weeks.map(w => {
                const wDays = days.filter(({ d }) => weekGroup(d) === w);
                return (
                  <th key={w} colSpan={wDays.length}
                    style={{ ...HDR, background: w % 2 === 0 ? "#eef2f7" : "#f3f4f6", color: "#374151", borderRight: "1px solid #d1d5db" }}>
                    W{w}
                  </th>
                );
              })}
              <th style={{ ...HDR, fontSize: 7, color: "#6b7280", borderLeft: "2px solid #e5e7eb", borderRight: "none" }}>∑/Jam</th>
            </tr>
            {/* DOW */}
            <tr style={{ background: "#f9fafb", borderBottom: "1px solid #e5e7eb" }}>
              <th style={{ ...HDR, textAlign: "left", padding: "1px 6px", color: "#9ca3af", borderRight: "2px solid #e5e7eb", fontSize: 7 }}>DOW</th>
              {days.map(({ d, dow, isWeekend }) => (
                <th key={d} style={{ ...HDR, color: isWeekend ? "#f43f5e" : "#6b7280", fontSize: 7.5,
                  borderRight: weekGroup(d) !== weekGroup(d+1) ? "1px solid #d1d5db" : "1px solid #f3f4f6" }}>
                  {DOW_SHORT[dow]}
                </th>
              ))}
              <th style={{ ...HDR, borderLeft: "2px solid #e5e7eb", borderRight: "none" }} />
            </tr>
            {/* Date */}
            <tr style={{ background: "#f9fafb", borderBottom: "2px solid #e5e7eb" }}>
              <th style={{ ...HDR, textAlign: "left", padding: "1px 6px", color: "#9ca3af", borderRight: "2px solid #e5e7eb", fontSize: 7 }}>
                {MONTH_ID[cal.month]}-{cal.year}
              </th>
              {days.map(({ d, isWeekend }) => (
                <th key={d} style={{ ...HDR, color: isWeekend ? "#f43f5e" : "#374151", fontWeight: 800, fontSize: 8,
                  borderRight: weekGroup(d) !== weekGroup(d+1) ? "1px solid #d1d5db" : "1px solid #f3f4f6" }}>
                  {String(d).padStart(2,"0")}
                </th>
              ))}
              <th style={{ ...HDR, borderLeft: "2px solid #e5e7eb", borderRight: "none" }} />
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, h) => {
              const hTot = hourTotCap[h] ?? 0;
              const isPeakH = h === peakHourIdx;
              return (
                <tr key={h} style={{ borderBottom: "1px solid rgba(0,0,0,0.03)", background: isPeakH ? `${sel.color}08` : undefined }}>
                  <td style={{
                    fontFamily: "'JetBrains Mono',monospace", fontSize: 8,
                    padding: "0 6px", height: RH, lineHeight: `${RH}px`,
                    color: isPeakH ? sel.color : "#374151",
                    fontWeight: isPeakH ? 800 : 400, whiteSpace: "nowrap",
                    borderRight: "2px solid #e5e7eb",
                    background: isPeakH ? `${sel.color}12` : "#fff",
                  }}>
                    {String(h).padStart(2,"0")}:00–{String(h+1).padStart(2,"00")}:00
                  </td>
                  {row.map((val, di) => {
                    const { bg, fg } = volHeatColor(val, maxVal, sel.color);
                    const isPeakCell  = dayPeakH[di] === h;
                    const fcstVal     = fcstMatrix?.[h]?.[di] ?? 0;
                    const isShortfall = fcstVal > 0 && fcstVal > val * 1.05;
                    return (
                      <td key={di}
                        title={`${days[di]?.d} ${MONTH_ID[cal.month]} ${String(h).padStart(2,"0")}:00\nCapacity: ${Math.round(val).toLocaleString()}${fcstVal > 0 ? `\nForecast: ${Math.round(fcstVal).toLocaleString()}` : ""}`}
                        style={{
                          ...CELL,
                          background:    val > 0 ? bg : "#f9fafb",
                          color:         val > 0 ? fg : "#e5e7eb",
                          outline:       isPeakCell ? `1px solid ${sel.color}60` : isShortfall ? "1px solid #ef444488" : undefined,
                          outlineOffset: "-1px",
                          borderRight:   weekGroup(days[di]?.d ?? 1) !== weekGroup(days[di+1]?.d ?? 99)
                            ? "1px solid #d1d5db" : "1px solid rgba(0,0,0,0.04)",
                        }}>
                        {fmtV(val)}
                      </td>
                    );
                  })}
                  <td style={{ ...CELL, width: RW, minWidth: RW, borderLeft: "2px solid #e5e7eb", borderRight: "none",
                    color: isPeakH ? sel.color : "#6b7280", fontWeight: isPeakH ? 800 : 600 }}>
                    {fmtV(hTot)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            {/* Daily capacity total */}
            <tr style={{ borderTop: "2px solid #e5e7eb", background: "#f3f4f6" }}>
              <td style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 800,
                padding: "2px 6px", color: "#374151", borderRight: "2px solid #e5e7eb", height: RH, lineHeight: `${RH}px` }}>
                Cap/Hari
              </td>
              {dayTotCap.map((v, di) => {
                const isPeak = v === Math.max(...dayTotCap);
                return (
                  <td key={di} style={{ ...CELL, fontWeight: 800,
                    color:  isPeak ? sel.color : "#374151",
                    background: isPeak ? `${sel.color}12` : "#f3f4f6",
                    borderRight: weekGroup(days[di]?.d ?? 1) !== weekGroup(days[di+1]?.d ?? 99)
                      ? "1px solid #d1d5db" : "1px solid #e5e7eb" }}>
                    {fmtV(v)}
                  </td>
                );
              })}
              <td style={{ ...CELL, width: RW, minWidth: RW, borderLeft: "2px solid #e5e7eb", borderRight: "none",
                fontWeight: 800, color: sel.color }}>
                {fmtV(sel.volCap)}
              </td>
            </tr>
            {/* Forecast row (only if set) */}
            {fcstMatrix && (
              <tr style={{ background: "#f9fafb", borderTop: "1px solid #e5e7eb" }}>
                <td style={{ fontFamily: "'Inter',sans-serif", fontSize: 8, fontWeight: 800,
                  padding: "2px 6px", color: "#6b7280", borderRight: "2px solid #e5e7eb", height: RH, lineHeight: `${RH}px` }}>
                  Forecast/Hari
                </td>
                {days.map((_, di) => {
                  const fv = (dailyFcst?.[di] ?? 0);
                  const cv = dayTotCap[di] ?? 0;
                  return (
                    <td key={di} style={{ ...CELL, fontWeight: 700,
                      color: fv > cv * 1.05 ? "#ef4444" : fv > 0 ? "#10b981" : "#d1d5db",
                      background: "transparent",
                      borderRight: weekGroup(days[di]?.d ?? 1) !== weekGroup(days[di+1]?.d ?? 99)
                        ? "1px solid #d1d5db" : "1px solid #f3f4f6" }}>
                      {fmtV(fv)}
                    </td>
                  );
                })}
                <td style={{ ...CELL, width: RW, minWidth: RW, borderLeft: "2px solid #e5e7eb", borderRight: "none",
                  fontWeight: 700, color: sel.forecastVol > sel.volCap ? "#ef4444" : "#10b981" }}>
                  {fmtV(sel.forecastVol)}
                </td>
              </tr>
            )}
          </tfoot>
        </table>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-2 px-4 pb-2.5 flex-wrap">
        <span className="text-[7px] text-gray-400">Rendah</span>
        {[0.12, 0.28, 0.50, 0.70, 0.90].map((op, i) => {
          const hex = sel.color.replace("#","");
          const r = parseInt(hex.slice(0,2),16), g = parseInt(hex.slice(2,4),16), b = parseInt(hex.slice(4,6),16);
          return <div key={i} style={{ width: 14, height: 10, background: `rgba(${r},${g},${b},${op})`, borderRadius: 2 }} />;
        })}
        <span className="text-[7px] text-gray-400">Tinggi (peak)</span>
        {fcstMatrix && (
          <span className="ml-3 text-[7px] text-gray-400">
            <span style={{ outline: "1px solid #ef444488", outlineOffset: "-1px", padding: "0 3px", borderRadius: 2 }}>merah</span> = shortfall vs forecast
          </span>
        )}
        <span className="ml-auto text-[7px] text-gray-300 italic">Hover cell untuk detail · outline = peak cell</span>
      </div>
    </div>
  );
}

function SchedulingParamsPanel({
  channels, schedParams, onChange, projectMode, cal, gh,
}: {
  channels:    ChannelRow[];
  schedParams: SchedulingParams;
  onChange:    (u: Partial<SchedulingParams>) => void;
  projectMode: "new" | "existing";
  cal:         WorkCalendar;
  gh:          number;
}) {
  const active = channels.filter(c => c.enabled);
  const [openSections, setOpenSections] = useState({ shift: true, volume: true, shrink: true, project: true });
  function toggleSection(k: keyof typeof openSections) {
    setOpenSections(p => ({ ...p, [k]: !p[k] }));
  }

  // ── helpers ──
  function updShift(channelId: string, u: Partial<ShiftConfig>) {
    onChange({
      shiftConfigs: schedParams.shiftConfigs.map(s =>
        s.channelId === channelId ? { ...s, ...u } : s
      ),
    });
  }
  function getShift(channelId: string): ShiftConfig {
    return schedParams.shiftConfigs.find(s => s.channelId === channelId) ?? {
      channelId, opsStart: "08:00", opsEnd: "20:00", shiftCount: 1, breakMinutes: 60, minStaff: 1, assignedShiftCodes: [],
    };
  }
  function updShrink(channelId: string, u: Partial<ShrinkBreakdown>) {
    onChange({
      shrinkBreakdowns: schedParams.shrinkBreakdowns.map(s =>
        s.channelId === channelId ? { ...s, ...u } : s
      ),
    });
  }
  function getShrink(channelId: string): ShrinkBreakdown {
    return schedParams.shrinkBreakdowns.find(s => s.channelId === channelId) ?? {
      channelId, plannedFloor: 0, plannedAbsence: 0, unplanned: 0,
    };
  }
  function updDow(idx: number, val: number) {
    const next = [...schedParams.dowWeights];
    next[idx] = Math.max(0, val);
    onChange({ dowWeights: next });
  }
  function normalizeDow() {
    onChange({ dowWeights: normTo100(schedParams.dowWeights) });
  }
  function handleIntradayTemplate(t: IntradayTemplate) {
    if (t === "custom") {
      onChange({ intradayTemplate: "custom" });
    } else {
      onChange({ intradayTemplate: t, intradayHourly: INTRADAY_PRESETS[t] });
    }
  }
  function updIntradayHour(idx: number, val: number) {
    const next = [...schedParams.intradayHourly];
    next[idx] = Math.max(0, val);
    onChange({ intradayHourly: next, intradayTemplate: "custom" });
  }
  function normalizeIntraday() {
    onChange({ intradayHourly: normTo100(schedParams.intradayHourly) });
  }
  function downloadCSVTemplate() {
    const PERIOD_LABELS = ["Dini Hari","Dini Hari","Dini Hari","Dini Hari","Dini Hari","Subuh","Pagi","Pagi","Pagi Peak","Pagi Peak","Pagi","Siang","Siang","Siang Peak","Siang Peak","Siang","Sore Peak","Sore Peak","Sore","Malam","Malam","Malam","Malam","Malam"];
    // Use semicolon separator + UTF-8 BOM so Excel (regional Indonesia) opens as multi-column
    const SEP = ";";
    const BOM = "﻿";
    const cols = ["Jam","Rentang","Periode","Persen_Bimodal","Persen_MorningPeak","Persen_Flat","Persen_Custom","Keterangan"];
    const header = cols.join(SEP);
    const rows = Array.from({ length: 24 }, (_, i) => {
      const h  = String(i).padStart(2, "0");
      const h2 = String(i + 1).padStart(2, "0");
      const bimodal = (INTRADAY_PRESETS["bimodal"][i] ?? 0).toFixed(2);
      const morning = (INTRADAY_PRESETS["morning-peak"][i] ?? 0).toFixed(2);
      const flat    = (INTRADAY_PRESETS["flat"][i] ?? 0).toFixed(2);
      const note    = i === 0 ? "Isi kolom Persen_Custom dengan data Anda" : "";
      return [
        `${h}:00`,
        `${h}:00-${h2}:00`,
        PERIOD_LABELS[i],
        bimodal,
        morning,
        flat,
        "0.00",
        note,
      ].join(SEP);
    });
    const csv = BOM + [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "template_intraday_distribusi.csv";
    a.click();
  }
  function handleCSVUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const text  = ev.target?.result as string;
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      // Detect header row
      const dataLines = lines.filter(l => !/^(jam|hour|waktu|time|rentang|periode|persen|%)/i.test(l));
      const vals: number[] = Array(24).fill(0);
      dataLines.forEach(line => {
        const cols = line.split(/[,;\t]/);
        // Parse hour: split "08:00" by ":" to get "08" → 8 (avoids "1000" from replace-digits)
        const hrStr = cols[0]?.trim().split(":")?.[0] ?? "";
        const hr    = parseInt(hrStr, 10);
        // Prefer col 6 (Persen_Custom); only fall back if custom is truly absent/empty
        const rawCustom = cols[6]?.trim() ?? "";
        const pct = rawCustom !== "" ? parseFloat(rawCustom) : parseFloat(cols[3]?.trim() ?? "0");
        if (!isNaN(hr) && hr >= 0 && hr < 24 && !isNaN(pct) && pct > 0) vals[hr] = pct;
      });
      onChange({ intradayHourly: normTo100(vals), intradayTemplate: "custom" });
    };
    reader.readAsText(file);
    e.target.value = "";
  }
  // ── Shift Library helpers ──────────────────────────────────────────────────
  function addShiftToLibrary(sc: Omit<ShiftCode, "id">) {
    const id = `sc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    onChange({ shiftLibrary: [...schedParams.shiftLibrary, { ...sc, id }] });
  }
  function removeShiftFromLibrary(id: string) {
    onChange({
      shiftLibrary: schedParams.shiftLibrary.filter(s => s.id !== id),
      shiftConfigs: schedParams.shiftConfigs.map(s => ({
        ...s,
        assignedShiftCodes: s.assignedShiftCodes.filter(c => c !== id),
      })),
    });
  }
  function toggleChannelShiftCode(channelId: string, shiftId: string) {
    onChange({
      shiftConfigs: schedParams.shiftConfigs.map(s => {
        if (s.channelId !== channelId) return s;
        const has = s.assignedShiftCodes.includes(shiftId);
        return { ...s, assignedShiftCodes: has ? s.assignedShiftCodes.filter(x => x !== shiftId) : [...s.assignedShiftCodes, shiftId] };
      }),
    });
  }
  function downloadShiftTemplate() {
    const bom  = "﻿";
    const header = "Kode_Shift,Nama_Shift,Jam_Mulai,Jam_Selesai,Break_Menit,Keterangan";
    const rows = [
      "PAGI,Shift Pagi,07:00,15:00,60,Shift reguler pagi",
      "SORE,Shift Sore,15:00,23:00,60,Shift reguler sore",
      "MALAM,Shift Malam,23:00,07:00,60,Shift malam (overnight)",
      "MID,Shift Mid,11:00,19:00,60,Shift tengah hari",
    ];
    const csv = bom + [header, ...rows].join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    a.download = "template_shift_codes.csv";
    a.click();
  }
  function handleShiftCSVUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const text  = (ev.target?.result as string).replace(/^﻿/, "");
      const lines = text.split(/\r?\n/).filter(l => l.trim());
      const dataLines = lines.filter(l => !/^(kode|code|shift|nama)/i.test(l));
      const newCodes: ShiftCode[] = [];
      dataLines.forEach(line => {
        const cols = line.split(/[,;\t]/);
        const code  = cols[0]?.trim();
        const name  = cols[1]?.trim();
        const start = cols[2]?.trim();
        const end   = cols[3]?.trim();
        const brk   = parseInt(cols[4] ?? "60") || 60;
        const ket   = cols[5]?.trim() ?? "";
        if (code && name && start && end) {
          const existingId = schedParams.shiftLibrary.find(s => s.code === code)?.id;
          newCodes.push({
            id:           existingId ?? `sc-${Date.now()}-${Math.random().toString(36).slice(2,6)}-${newCodes.length}`,
            code, name, startTime: start, endTime: end, breakMinutes: brk, keterangan: ket,
          });
        }
      });
      if (newCodes.length > 0) {
        const merged = [...schedParams.shiftLibrary.filter(s => !newCodes.find(n => n.code === s.code)), ...newCodes];
        onChange({ shiftLibrary: merged });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function updRampWeek(idx: number, u: Partial<RampWeek>) {
    const next = schedParams.rampWeeks.map((r, i) => i === idx ? { ...r, ...u } : r);
    onChange({ rampWeeks: next });
  }
  function addRampWeek() {
    const last = schedParams.rampWeeks[schedParams.rampWeeks.length - 1];
    onChange({ rampWeeks: [...schedParams.rampWeeks, { week: (last?.week ?? 0) + 1, productivity: Math.min(100, (last?.productivity ?? 90) + 5) }] });
  }
  function removeRampWeek(idx: number) {
    onChange({ rampWeeks: schedParams.rampWeeks.filter((_, i) => i !== idx) });
  }

  const dowSum = schedParams.dowWeights.reduce((a, b) => a + b, 0);
  const intradaySum = schedParams.intradayHourly.reduce((a, b) => a + b, 0);

  const SectionHeader = ({ label, sectionKey, badge }: { label: string; sectionKey: keyof typeof openSections; badge?: React.ReactNode }) => (
    <button
      onClick={() => toggleSection(sectionKey)}
      className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50/50 transition-colors"
    >
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-black uppercase tracking-widest text-gray-700">{label}</span>
        {badge}
      </div>
      {openSections[sectionKey] ? <ChevronUp className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
    </button>
  );

  return (
    <div className="space-y-3">

      {/* Guide banner */}
      <div className="flex items-start gap-2.5 px-4 py-3 bg-amber-50 border border-amber-100 rounded-xl">
        <Info className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
        <div className="text-[9px] text-amber-800 leading-relaxed space-y-0.5">
          <p><strong>Parameter Scheduling</strong> — Data di halaman ini digunakan sebagai input pembuatan jadwal shift yang akurat.</p>
          <p>Isi semua bagian sebelum membuat schedule. Hover pada label <span className="bg-amber-200/60 px-1 rounded">ⓘ</span> untuk panduan tiap parameter.</p>
        </div>
      </div>

      {/* ── SECTION 1: Jam Operasional & Struktur Shift ── */}
      <SCard>
        <SectionHeader label="A — Jam Operasional & Struktur Shift" sectionKey="shift" />
        {openSections.shift && (
          <div className="border-t border-gray-100 divide-y divide-gray-100">

            {/* ── Shift Library ── */}
            <ShiftLibraryPanel
              library={schedParams.shiftLibrary}
              onAdd={addShiftToLibrary}
              onRemove={removeShiftFromLibrary}
              onDownloadTemplate={downloadShiftTemplate}
              onUpload={handleShiftCSVUpload}
            />

            {/* ── Per-channel assignment table ── */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="py-2 px-3 text-left text-[8px] font-black uppercase tracking-widest text-gray-500">Channel</th>
                    <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-gray-500">
                      <Tip text="Jam mulai dan jam selesai operasional channel ini. Menentukan rentang waktu yang perlu di-cover oleh jadwal shift.">
                        Jam Operasional <span className="text-[7px] font-normal text-gray-400">ⓘ</span>
                      </Tip>
                    </th>
                    <th className="py-2 px-3 text-left text-[8px] font-black uppercase tracking-widest text-gray-500">
                      <Tip text="Pilih shift code dari Shift Library yang berlaku untuk channel ini. Jika library kosong, gunakan jumlah shift 1/2/3. Satu channel bisa memiliki beberapa shift code.">
                        Shift Aktif <span className="text-[7px] font-normal text-gray-400">ⓘ</span>
                      </Tip>
                    </th>
                    <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-gray-500">
                      <Tip text="Total menit istirahat per agen dalam satu shift (makan siang + break pendek). Waktu ini mengurangi productive time agen dalam shift tersebut.">
                        Break / Shift <span className="text-[7px] font-normal text-gray-400">ⓘ</span>
                      </Tip>
                    </th>
                    <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-gray-500">
                      <Tip text="Jumlah minimum agen yang harus hadir di setiap shift, terlepas dari volume. Berguna untuk SLA garansi dan kebutuhan operasional minimum.">
                        Min. Staff / Shift <span className="text-[7px] font-normal text-gray-400">ⓘ</span>
                      </Tip>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {active.length === 0 ? (
                    <tr><td colSpan={5} className="py-6 text-center text-[9px] text-gray-300">Aktifkan channel di tab Channel & Parameter terlebih dahulu</td></tr>
                  ) : active.map(ch => {
                    const Icon = CHANNEL_ICONS[ch.id] ?? Phone;
                    const s = getShift(ch.id);
                    const hasLibrary = schedParams.shiftLibrary.length > 0;
                    return (
                      <tr key={ch.id} className="border-b border-gray-50 hover:bg-gray-50/30 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0" style={{ backgroundColor: ch.color + "18" }}>
                              <Icon className="w-2.5 h-2.5" style={{ color: ch.color }} />
                            </div>
                            <span className="font-black text-gray-800">{ch.label}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1.5 justify-center">
                            <input type="time" value={s.opsStart}
                              onChange={e => updShift(ch.id, { opsStart: e.target.value })}
                              className="border border-gray-200 rounded-lg px-2 py-1 text-[10px] font-black focus:outline-none focus:ring-1 focus:ring-active-red/30 w-24" />
                            <span className="text-[9px] text-gray-400">–</span>
                            <input type="time" value={s.opsEnd}
                              onChange={e => updShift(ch.id, { opsEnd: e.target.value })}
                              className="border border-gray-200 rounded-lg px-2 py-1 text-[10px] font-black focus:outline-none focus:ring-1 focus:ring-active-red/30 w-24" />
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          {hasLibrary ? (
                            <div className="flex flex-col gap-1 min-w-[200px]">
                              {schedParams.shiftLibrary.map(sc => {
                                const checked = s.assignedShiftCodes.includes(sc.id);
                                return (
                                  <label key={sc.id} className={`flex items-center gap-2 px-2 py-1 rounded-lg cursor-pointer transition-colors ${
                                    checked ? "bg-gray-900 text-white" : "bg-gray-50 hover:bg-gray-100 text-gray-700"
                                  }`}>
                                    <input type="checkbox" checked={checked}
                                      onChange={() => toggleChannelShiftCode(ch.id, sc.id)}
                                      className="w-3 h-3 accent-white cursor-pointer flex-shrink-0" />
                                    <span className={`text-[9px] font-black flex-shrink-0 px-1.5 py-0.5 rounded ${
                                      checked ? "bg-white/20 text-white" : "bg-gray-200 text-gray-600"
                                    }`}>{sc.code}</span>
                                    <span className="text-[9px] truncate">{sc.name}</span>
                                    <span className={`text-[8px] ml-auto flex-shrink-0 ${checked ? "text-gray-300" : "text-gray-400"}`}>
                                      {sc.startTime}–{sc.endTime}
                                    </span>
                                  </label>
                                );
                              })}
                              {s.assignedShiftCodes.length === 0 && (
                                <p className="text-[8px] text-amber-500 italic px-1">Pilih minimal 1 shift</p>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-col items-center gap-1">
                              <div className="flex gap-1 justify-center">
                                {([1,2,3] as const).map(n => (
                                  <button key={n} onClick={() => updShift(ch.id, { shiftCount: n })}
                                    className={`w-7 h-7 rounded-lg text-[10px] font-black transition-all ${
                                      s.shiftCount === n ? "bg-gray-900 text-white" : "border border-gray-200 text-gray-500 hover:bg-gray-50"
                                    }`}
                                  >{n}</button>
                                ))}
                              </div>
                              <span className="text-[7px] text-gray-300 italic">shift/hari</span>
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1 justify-center">
                            <NI value={s.breakMinutes} onChange={v => updShift(ch.id, { breakMinutes: Math.max(0, Math.min(120, v)) })}
                              min={0} max={120} unit="mnt" w="w-14" />
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1 justify-center">
                            <NI value={s.minStaff} onChange={v => updShift(ch.id, { minStaff: Math.max(0, v) })}
                              min={0} unit="agt" w="w-12" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2 bg-gray-50/40 text-[8px] text-gray-400">
              Break dikurangkan dari jam produktif agen saat pembuatan jadwal. Jam operasional menentukan coverage window yang wajib dipenuhi.
            </div>
          </div>
        )}
      </SCard>

      {/* ── SECTION 2: Distribusi Volume ── */}
      <SCard>
        <SectionHeader label="B — Distribusi Volume" sectionKey="volume"
          badge={<span className="text-[7px] font-normal text-gray-400 normal-case">hari-dalam-minggu & pola intraday</span>} />
        {openSections.volume && (
          <div className="border-t border-gray-100 divide-y divide-gray-50">

            {/* Day-of-Week weights */}
            <div className="px-4 py-3">
              <div className="flex items-center gap-2 mb-2.5">
                <span className="text-[9px] font-black uppercase tracking-widest text-gray-600">Bobot Hari dalam Seminggu</span>
                <Tip text="Persentase volume yang masuk tiap hari. Contoh: Senin 20% berarti 20% volume mingguan datang di hari Senin. Total harus 100%. Klik 'Normalkan' jika total belum 100%.">
                  <span className="text-[8px] text-gray-400 cursor-help">ⓘ</span>
                </Tip>
                <span className={`ml-auto text-[8px] font-black px-2 py-0.5 rounded-md ${Math.abs(dowSum - 100) < 1 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}`}>
                  Total: {dowSum.toFixed(1)}%
                </span>
                <button onClick={normalizeDow}
                  className="text-[8px] font-black text-gray-400 border border-gray-200 px-2 py-0.5 rounded-lg hover:bg-gray-50 transition-colors">
                  Normalkan
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {DOW_LABELS.map((day, i) => (
                  <div key={i} className="flex flex-col items-center gap-1">
                    <span className={`text-[8px] font-black ${i >= 5 ? "text-rose-500" : "text-gray-500"}`}>{day}</span>
                    <input
                      type="number" min={0} max={100} step={0.5}
                      value={schedParams.dowWeights[i] ?? 0}
                      onChange={e => updDow(i, parseFloat(e.target.value) || 0)}
                      className="w-full border border-gray-200 rounded-lg px-1.5 py-1 text-[10px] font-black text-center focus:outline-none focus:ring-1 focus:ring-active-red/30"
                    />
                    <div className="w-full h-1 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-active-red/60 transition-all"
                        style={{ width: `${Math.min(100, (schedParams.dowWeights[i] ?? 0) / Math.max(...schedParams.dowWeights) * 100)}%` }} />
                    </div>
                    <span className="text-[7px] text-gray-400">{(schedParams.dowWeights[i] ?? 0).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Intraday pattern */}
            <div className="px-4 py-3">
              <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                <span className="text-[9px] font-black uppercase tracking-widest text-gray-600">Pola Intraday (per Jam)</span>
                <Tip text="Distribusi volume per jam dalam satu hari (24 jam). Digunakan untuk menghitung berapa agen yang dibutuhkan di setiap jam saat membuat jadwal. Total harus 100%.">
                  <span className="text-[8px] text-gray-400 cursor-help">ⓘ</span>
                </Tip>
                <span className={`ml-auto text-[8px] font-black px-2 py-0.5 rounded-md ${Math.abs(intradaySum - 100) < 1 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}`}>
                  Total: {intradaySum.toFixed(1)}%
                </span>
                <button onClick={normalizeIntraday}
                  className="text-[8px] font-black text-gray-400 border border-gray-200 px-2 py-0.5 rounded-lg hover:bg-gray-50 transition-colors">
                  Normalkan
                </button>
              </div>

              {/* Template selector */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                {(Object.keys(INTRADAY_TEMPLATE_LABELS) as IntradayTemplate[]).map(t => (
                  <button key={t} onClick={() => handleIntradayTemplate(t)}
                    className={`px-3 py-1.5 rounded-lg text-[9px] font-black transition-all ${
                      schedParams.intradayTemplate === t
                        ? "bg-gray-900 text-white"
                        : "border border-gray-200 text-gray-500 hover:bg-gray-50"
                    }`}
                  >{INTRADAY_TEMPLATE_LABELS[t]}</button>
                ))}
              </div>

              {/* Bar chart preview */}
              <div className="mb-2">
                <IntradayChart values={schedParams.intradayHourly} />
                <div className="flex justify-between mt-0.5">
                  {[0,3,6,9,12,15,18,21].map(h => (
                    <span key={h} className="text-[7px] text-gray-400">{String(h).padStart(2,"0")}</span>
                  ))}
                </div>
              </div>

              {/* Custom hour inputs (shown only in custom mode or always collapsed) */}
              {schedParams.intradayTemplate === "custom" && (
                <div className="grid grid-cols-12 gap-1 mt-2">
                  {schedParams.intradayHourly.map((v, i) => (
                    <div key={i} className="flex flex-col items-center gap-0.5">
                      <span className="text-[6px] text-gray-400">{String(i).padStart(2,"0")}</span>
                      <input type="number" min={0} max={100} step={0.1}
                        value={v.toFixed(1)}
                        onChange={e => updIntradayHour(i, parseFloat(e.target.value) || 0)}
                        className="w-full border border-gray-200 rounded text-[8px] font-black text-center px-0.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-active-red/30"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* CSV upload section */}
              <div className="mt-2.5 pt-2.5 border-t border-gray-100 space-y-2">
                {/* Format info */}
                <div className="bg-gray-50 rounded-xl px-3 py-2 border border-gray-100">
                  <p className="text-[8px] font-black text-gray-600 mb-1">
                    Format CSV (separator <code className="bg-gray-200 px-1 rounded text-[7px]">;</code> — langsung terbuka multi-kolom di Excel):
                  </p>
                  <code className="text-[7.5px] text-gray-500 leading-loose whitespace-pre">
{`Jam  ; Rentang       ; Periode   ; Persen_Bimodal ; Persen_MorningPeak ; Persen_Flat ; Persen_Custom ; Keterangan
00:00; 00:00-01:00   ; Dini Hari ; 0.42           ; 0.20               ; 4.17        ; 0.00          ;
08:00; 08:00-09:00   ; Pagi Peak ; 8.50           ; 6.50               ; 4.17        ; 0.00          ;
09:00; 09:00-10:00   ; Pagi Peak ; 8.50           ; 9.50               ; 4.17        ; 12.50         ; ← isi kolom ini`}
                  </code>
                  <p className="text-[7.5px] text-gray-400 mt-1">
                    Download template → buka di Excel (otomatis multi-kolom) → isi kolom <strong>Persen_Custom</strong> → Save → Upload. Total 24 baris, jumlah % harus 100.
                  </p>
                </div>
                {/* Buttons */}
                <div className="flex items-center gap-2">
                  <button onClick={downloadCSVTemplate}
                    className="flex items-center gap-1.5 text-[8px] font-black text-active-red border border-red-200 bg-red-50 rounded-lg px-3 py-1.5 hover:bg-red-100 transition-colors">
                    <Download className="w-3 h-3" />
                    Download Template CSV
                  </button>
                  <label className="flex items-center gap-1.5 cursor-pointer text-[8px] font-black text-gray-600 border border-gray-200 rounded-lg px-3 py-1.5 hover:bg-gray-50 transition-colors">
                    <Zap className="w-3 h-3" />
                    Upload CSV Data
                    <input type="file" accept=".csv,.txt" className="hidden" onChange={handleCSVUpload} />
                  </label>
                  <span className="text-[7.5px] text-gray-400 italic">Kolom Persen_Custom akan dibaca otomatis</span>
                </div>
              </div>
            </div>

            {/* ── Volume Distribution Heatmap ── */}
            <div>
              <div className="px-4 py-2.5 flex items-center gap-2 border-b border-gray-100 bg-gray-50/60">
                <span className="text-[9px] font-black uppercase tracking-widest text-gray-600">Heatmap Distribusi Volume per Jam × Hari</span>
                <Tip text="Estimasi volume kontak per jam untuk setiap hari dalam bulan yang dipilih. Dihitung dari: Forecast Volume × Bobot DOW × Pola Intraday. Warna merah = volume tinggi (peak), hijau = rendah.">
                  <span className="text-[8px] text-gray-400 cursor-help">ⓘ</span>
                </Tip>
              </div>
              <VolumeHeatmap channels={channels} schedParams={schedParams} cal={cal} gh={gh} />
            </div>

            {/* ── HC Requirement Heatmap ── */}
            <div>
              <div className="px-4 py-2.5 flex items-center gap-2 border-b border-gray-100 bg-gray-50/60">
                <span className="text-[9px] font-black uppercase tracking-widest text-gray-600">Heatmap HC Requirement per Jam × Hari</span>
                <Tip text="Kebutuhan minimum agen per jam per hari berdasarkan forecast volume. Phone → Erlang C (mempertimbangkan SLA & antrian). Digital multi-session → Workload Model (volume × AHT / kapasitas agen). Merah = kurang dari HC tersedia.">
                  <span className="text-[8px] text-gray-400 cursor-help">ⓘ</span>
                </Tip>
              </div>
              <HCRequirementHeatmap channels={channels} schedParams={schedParams} onChange={onChange} cal={cal} />
            </div>
          </div>
        )}
      </SCard>

      {/* ── SECTION 3: Breakdown Shrinkage ── */}
      <SCard>
        <SectionHeader label="C — Breakdown Shrinkage per Channel" sectionKey="shrink" />
        {openSections.shrink && (
          <div className="border-t border-gray-100">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="py-2 px-3 text-left text-[8px] font-black uppercase tracking-widest text-gray-500">Channel</th>
                    <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-gray-500">
                      <Tip text="Total shrinkage channel dari tab Channel & Parameter. Jumlah ketiga komponen di bawah harus sama dengan angka ini.">
                        Total (%) <span className="text-[7px] font-normal text-gray-400">ⓘ</span>
                      </Tip>
                    </th>
                    <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-gray-500">
                      <Tip text="Shrinkage terencana on-floor: briefing, coaching, training sambil tetap hadir di floor. Bisa dijadwalkan tetap dalam jadwal shift (slot briefing).">
                        Planned Floor (%) <span className="text-[7px] font-normal text-gray-400">ⓘ</span>
                      </Tip>
                    </th>
                    <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-gray-500">
                      <Tip text="Absensi terencana off-floor: cuti tahunan, izin resmi, training off-site. Dapat dialokasikan per bulan dan diperhitungkan dalam roster.">
                        Planned Absence (%) <span className="text-[7px] font-normal text-gray-400">ⓘ</span>
                      </Tip>
                    </th>
                    <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-gray-500">
                      <Tip text="Absensi tidak terencana: sakit mendadak, alpha. Digunakan sebagai safety buffer dalam kalkulasi jumlah agen yang perlu dijadwalkan (overstaffing buffer).">
                        Unplanned (%) <span className="text-[7px] font-normal text-gray-400">ⓘ</span>
                      </Tip>
                    </th>
                    <th className="py-2 px-3 text-center text-[8px] font-black uppercase tracking-widest text-gray-500">Selisih</th>
                  </tr>
                </thead>
                <tbody>
                  {active.length === 0 ? (
                    <tr><td colSpan={6} className="py-6 text-center text-[9px] text-gray-300">Aktifkan channel terlebih dahulu</td></tr>
                  ) : active.map(ch => {
                    const Icon = CHANNEL_ICONS[ch.id] ?? Phone;
                    const s = getShrink(ch.id);
                    const sum = s.plannedFloor + s.plannedAbsence + s.unplanned;
                    const diff = sum - ch.shrinkage;
                    const isOk = Math.abs(diff) < 0.5;
                    return (
                      <tr key={ch.id} className="border-b border-gray-50 hover:bg-gray-50/30 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0" style={{ backgroundColor: ch.color + "18" }}>
                              <Icon className="w-2.5 h-2.5" style={{ color: ch.color }} />
                            </div>
                            <span className="font-black text-gray-800">{ch.label}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className="font-black text-gray-700">{ch.shrinkage}%</span>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <NI value={s.plannedFloor}
                            onChange={v => updShrink(ch.id, { plannedFloor: Math.max(0, Math.min(100, v)) })}
                            min={0} max={100} unit="%" w="w-12" />
                        </td>
                        <td className="py-2 px-3 text-center">
                          <NI value={s.plannedAbsence}
                            onChange={v => updShrink(ch.id, { plannedAbsence: Math.max(0, Math.min(100, v)) })}
                            min={0} max={100} unit="%" w="w-12" />
                        </td>
                        <td className="py-2 px-3 text-center">
                          <NI value={s.unplanned}
                            onChange={v => updShrink(ch.id, { unplanned: Math.max(0, Math.min(100, v)) })}
                            min={0} max={100} unit="%" w="w-12" />
                        </td>
                        <td className="py-2 px-3 text-center">
                          {isOk
                            ? <span className="inline-flex items-center gap-1 text-[8px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md"><CheckCircle2 className="w-2.5 h-2.5"/>OK</span>
                            : <span className="inline-flex items-center gap-1 text-[8px] font-black text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md">
                                <AlertTriangle className="w-2.5 h-2.5"/>{diff > 0 ? "+" : ""}{diff.toFixed(1)}%
                              </span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2 bg-gray-50/40 border-t border-gray-100 text-[8px] text-gray-400">
              Jumlah Planned Floor + Planned Absence + Unplanned harus sama dengan Total Shrinkage channel. Selisih harus 0%.
            </div>
          </div>
        )}
      </SCard>

      {/* ── SECTION 4: Konteks Project ── */}
      <SCard>
        <SectionHeader label={`D — Konteks Project (${projectMode === "new" ? "New Project" : "Existing Project"})`} sectionKey="project" />
        {openSections.project && (
          <div className="border-t border-gray-100 px-4 py-4">
            {projectMode === "new" ? (
              <div className="space-y-4">
                {/* Go-live + Training */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <p className="text-[8px] font-black uppercase tracking-widest text-gray-500">Tanggal Go-Live</p>
                      <Tip text="Tanggal operasional pertama project. Agen yang baru selesai training mulai aktif handle contact. Digunakan untuk menentukan kapan schedule pertama berlaku.">
                        <span className="text-[8px] text-gray-400 cursor-help">ⓘ</span>
                      </Tip>
                    </div>
                    <input type="date" value={schedParams.goLiveDate}
                      onChange={e => onChange({ goLiveDate: e.target.value })}
                      className="border border-gray-200 rounded-xl px-3 py-2 text-[11px] font-black w-full focus:outline-none focus:ring-1 focus:ring-active-red/30" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <p className="text-[8px] font-black uppercase tracking-widest text-gray-500">Durasi Training</p>
                      <Tip text="Berapa minggu agen baru menjalani masa training sebelum go-live. Selama periode ini agen tidak menangani contact (non-productive). Mempengaruhi timeline hiring.">
                        <span className="text-[8px] text-gray-400 cursor-help">ⓘ</span>
                      </Tip>
                    </div>
                    <div className="flex items-center gap-2">
                      <NI value={schedParams.trainingWeeks}
                        onChange={v => onChange({ trainingWeeks: Math.max(1, Math.min(52, v)) })}
                        min={1} max={52} unit="minggu" w="w-14" />
                      {schedParams.goLiveDate && (
                        <span className="text-[8px] text-gray-400">
                          → hiring mulai {(() => {
                            const d = new Date(schedParams.goLiveDate);
                            d.setDate(d.getDate() - schedParams.trainingWeeks * 7);
                            return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
                          })()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Ramp-up table */}
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <p className="text-[8px] font-black uppercase tracking-widest text-gray-500">Ramp-Up Produktivitas</p>
                    <Tip text="Agen baru tidak langsung 100% produktif. Tentukan % produktivitas per minggu setelah go-live. Ini mempengaruhi kapasitas aktual vs target HC di awal operasional.">
                      <span className="text-[8px] text-gray-400 cursor-help">ⓘ</span>
                    </Tip>
                  </div>
                  <div className="border border-gray-100 rounded-xl overflow-hidden">
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-100">
                          <th className="py-1.5 px-3 text-left text-[8px] font-black uppercase tracking-widest text-gray-500">Minggu ke-</th>
                          <th className="py-1.5 px-3 text-center text-[8px] font-black uppercase tracking-widest text-gray-500">Produktivitas (%)</th>
                          <th className="py-1.5 px-3 text-center text-[8px] font-black uppercase tracking-widest text-gray-500">Visual</th>
                          <th className="py-1.5 px-3 w-8"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {schedParams.rampWeeks.map((r, idx) => (
                          <tr key={idx} className="border-b border-gray-50">
                            <td className="py-2 px-3 font-black text-gray-700">Minggu {r.week}</td>
                            <td className="py-2 px-3 text-center">
                              <NI value={r.productivity}
                                onChange={v => updRampWeek(idx, { productivity: Math.max(0, Math.min(100, v)) })}
                                min={0} max={100} unit="%" w="w-12" />
                            </td>
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-1.5">
                                <div className="flex-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                                  <div className="h-full rounded-full bg-active-red transition-all" style={{ width: `${r.productivity}%` }} />
                                </div>
                                <span className="text-[8px] font-black text-gray-500 w-8">{r.productivity}%</span>
                              </div>
                            </td>
                            <td className="py-2 px-2 text-center">
                              {schedParams.rampWeeks.length > 1 && (
                                <button onClick={() => removeRampWeek(idx)} className="text-gray-300 hover:text-rose-500 transition-colors">
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="px-3 py-2 border-t border-gray-50">
                      <button onClick={addRampWeek}
                        className="text-[8px] font-black text-active-red hover:opacity-80 transition-opacity">
                        + Tambah minggu
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Adherence + Off-day pattern */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <p className="text-[8px] font-black uppercase tracking-widest text-gray-500">Schedule Adherence (%)</p>
                      <Tip text="Persentase agen yang benar-benar mengikuti jadwal yang sudah dibuat (hadir tepat waktu, tidak early log-off). Berbeda dari shrinkage — adherence mengukur kepatuhan pada jadwal, bukan kehadiran. Data dari historical schedule vs actuals.">
                        <span className="text-[8px] text-gray-400 cursor-help">ⓘ</span>
                      </Tip>
                    </div>
                    <div className="flex items-center gap-2">
                      <NI value={schedParams.adherencePct}
                        onChange={v => onChange({ adherencePct: Math.max(0, Math.min(100, v)) })}
                        min={0} max={100} unit="%" w="w-14" />
                      <div className={`text-[8px] font-black px-2 py-0.5 rounded-md ${
                        schedParams.adherencePct >= 90 ? "bg-emerald-50 text-emerald-600" :
                        schedParams.adherencePct >= 80 ? "bg-amber-50 text-amber-600" : "bg-rose-50 text-rose-600"
                      }`}>
                        {schedParams.adherencePct >= 90 ? "Good" : schedParams.adherencePct >= 80 ? "Fair" : "Poor"}
                      </div>
                    </div>
                    <p className="text-[7px] text-gray-400 mt-1">Tiap 1% penurunan adherence ≈ kehilangan {(schedParams.adherencePct > 0 ? (1/schedParams.adherencePct*100).toFixed(1) : 0)}% kapasitas efektif</p>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <p className="text-[8px] font-black uppercase tracking-widest text-gray-500">Pola Hari Off</p>
                      <Tip text="Bagaimana hari libur agen dirotasi. Rolling: libur berputar setiap siklus (lebih fleksibel). Fixed Weekend: semua agen libur Sabtu-Minggu. Custom: libur per agen diatur manual di roster.">
                        <span className="text-[8px] text-gray-400 cursor-help">ⓘ</span>
                      </Tip>
                    </div>
                    <div className="flex gap-1">
                      {([
                        { k: "rolling",       l: "Rolling" },
                        { k: "fixed-weekend", l: "Fixed Weekend" },
                        { k: "custom",        l: "Custom" },
                      ] as { k: OffDayPattern; l: string }[]).map(({ k, l }) => (
                        <button key={k} onClick={() => onChange({ offDayPattern: k })}
                          className={`px-3 py-1.5 rounded-lg text-[9px] font-black transition-all ${
                            schedParams.offDayPattern === k ? "bg-gray-900 text-white" : "border border-gray-200 text-gray-500 hover:bg-gray-50"
                          }`}
                        >{l}</button>
                      ))}
                    </div>
                    <p className="text-[7px] text-gray-400 mt-1">
                      {schedParams.offDayPattern === "rolling" ? "Libur berputar — semua hari terjaga coverage-nya" :
                       schedParams.offDayPattern === "fixed-weekend" ? "Sabtu-Minggu libur tetap — coverage weekend bergantung buffer" :
                       "Atur libur per agen di halaman roster"}
                    </p>
                  </div>
                </div>

                {/* Roster note */}
                <div className="flex items-start gap-2 px-3 py-2.5 bg-blue-50 border border-blue-100 rounded-xl">
                  <Info className="w-3 h-3 text-blue-400 flex-shrink-0 mt-0.5" />
                  <p className="text-[9px] text-blue-700">
                    Roster agen aktual tersedia di modul <strong>HC Management</strong>. Saat membuat schedule, sistem akan menggunakan daftar agen dari project yang dipilih sebagai basis penugasan shift.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </SCard>

      {/* Completeness checklist */}
      {(() => {
        const checks = [
          { label: "Jam Operasional",     ok: active.length > 0 && active.every(ch => getShift(ch.id).opsStart && getShift(ch.id).opsEnd) },
          { label: "Distribusi Intraday", ok: Math.abs(intradaySum - 100) < 1 },
          { label: "Bobot DOW",           ok: Math.abs(dowSum - 100) < 1 },
          { label: "Breakdown Shrinkage", ok: active.length > 0 && active.every(ch => { const s = getShrink(ch.id); return Math.abs(s.plannedFloor + s.plannedAbsence + s.unplanned - ch.shrinkage) < 0.5; }) },
          { label: projectMode === "new" ? "Go-Live Date" : "Adherence %", ok: projectMode === "new" ? !!schedParams.goLiveDate : schedParams.adherencePct > 0 },
        ];
        const doneCount = checks.filter(c => c.ok).length;
        const allDone   = doneCount === checks.length;
        return (
          <SCard className={`${allDone ? "border-emerald-200 bg-emerald-50/30" : "border-amber-100 bg-amber-50/20"}`}>
            <div className="px-4 py-3">
              <div className="flex items-center gap-2 mb-2.5">
                <span className={`text-[9px] font-black uppercase tracking-widest ${allDone ? "text-emerald-700" : "text-amber-700"}`}>
                  Kelengkapan Parameter
                </span>
                <span className={`ml-auto text-[8px] font-black px-2 py-0.5 rounded-md ${allDone ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                  {doneCount}/{checks.length} lengkap
                </span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {checks.map(({ label, ok }) => (
                  <span key={label} className={`text-[8px] flex items-center gap-1.5 ${ok ? "text-emerald-600" : "text-amber-600"}`}>
                    {ok
                      ? <CheckCircle2 className="w-3 h-3 flex-shrink-0" />
                      : <div className="w-3 h-3 rounded-full border-2 border-amber-400 flex-shrink-0" />}
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </SCard>
        );
      })()}

      {/* ── LANGKAH SELANJUTNYA ── */}
      <SCard className="border-gray-800 bg-gray-900">
        <div className="px-4 pt-3.5 pb-1">
          <p className="text-[8px] font-black uppercase tracking-widest text-gray-400">Langkah Selanjutnya</p>
        </div>
        <div className="px-4 pb-4 space-y-3">
          {[
            {
              step: "01", title: "Export Capacity Plan",
              desc: "Simpan semua parameter PPH + Scheduling sebagai file konfigurasi (JSON/Excel). Digunakan sebagai input resmi untuk pembuatan jadwal.",
              action: "Export Config", color: "text-gray-300", bg: "bg-gray-800", border: "border-gray-700",
            },
            {
              step: "02", title: "Hitung Kebutuhan Agen per Interval",
              desc: "Sistem menghitung berapa agen yang dibutuhkan per jam berdasarkan distribusi volume intraday + AHT + SL target. Output: staffing requirement table (24×7).",
              action: "Hitung Staffing", color: "text-blue-300", bg: "bg-blue-900/40", border: "border-blue-800",
            },
            {
              step: "03", title: "Generate Draft Schedule",
              desc: "Buat draft jadwal shift berdasarkan: staffing requirement, jam operasional, jumlah shift, min staff, pola hari off, dan roster agen dari HC Management.",
              action: "Buat Schedule →", color: "text-emerald-300", bg: "bg-emerald-900/40", border: "border-emerald-800",
            },
            {
              step: "04", title: "Review & Optimasi",
              desc: "Periksa coverage gap per hari, swap shift agen, atur cuti, dan pastikan tidak ada hari dengan staff di bawah minimum. Publish ke agen setelah disetujui.",
              action: "Review Roster", color: "text-amber-300", bg: "bg-amber-900/40", border: "border-amber-800",
            },
          ].map(({ step, title, desc, action, color, bg, border }) => (
            <div key={step} className={`flex items-start gap-3 px-3 py-2.5 rounded-xl border ${bg} ${border}`}>
              <span className={`text-[11px] font-black ${color} flex-shrink-0 w-5 mt-0.5`}>{step}</span>
              <div className="flex-1 min-w-0">
                <p className={`text-[9px] font-black ${color} mb-0.5`}>{title}</p>
                <p className="text-[8px] text-gray-400 leading-relaxed">{desc}</p>
              </div>
              <button className={`flex-shrink-0 text-[8px] font-black ${color} border ${border} px-2.5 py-1 rounded-lg hover:opacity-80 transition-opacity whitespace-nowrap`}>
                {action}
              </button>
            </div>
          ))}
        </div>
      </SCard>
    </div>
  );
}

// ── Ring Chart ────────────────────────────────────────────────────────────────
function RingChart({ pct, size = 52, stroke = 6, color = "#10b981" }: {
  pct: number; size?: number; stroke?: number; color?: string;
}) {
  const r    = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const fill = Math.min(Math.max(pct / 100, 0), 1) * circ;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#374151" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${fill} ${circ}`} strokeLinecap="round" />
    </svg>
  );
}

interface PPHCalcProps {
  projectMode: "new" | "existing";
  onProjectModeChange: (m: "new" | "existing") => void;
  selectedProjectId: number | null;
  onProjectSelect: (id: number | null) => void;
}

export default function PPHCalc({ projectMode, onProjectModeChange, selectedProjectId, onProjectSelect }: PPHCalcProps) {
  const now      = new Date();
  const calStore = useCalendarStore();
  const { projects } = useHCStore();

  const [cal, setCal] = useState<WorkCalendar>({
    year: now.getFullYear(), month: now.getMonth(),
    pattern: "5x8", customDaysPerWeek: 5, shiftHoursPerDay: 8,
    workingDays: 22, manualOverride: false, publicHolidays: 0,
    pphMethod: "dynamic", fixedHoursPerMonth: 176,
  });

  const [channels, setChannels] = useState<ChannelRow[]>(DEFAULT_CHANNELS);
  const [activeTab, setActiveTab] = useState(0);
  const [schedParams, setSchedParams] = useState<SchedulingParams>(() => defaultSchedParams(DEFAULT_CHANNELS));

  function updCal(u: Partial<WorkCalendar>) { setCal(p => ({ ...p, ...u })); }
  function updCh(id: string, u: Partial<ChannelRow>) {
    setChannels(p => p.map(c => c.id === id ? { ...c, ...u } : c));
  }
  function updSched(u: Partial<SchedulingParams>) { setSchedParams(p => ({ ...p, ...u })); }

  // Re-sync shift configs & shrink breakdowns when active channels change
  useEffect(() => {
    const active = channels.filter(c => c.enabled);
    setSchedParams(p => {
      const existingShifts = p.shiftConfigs.map(s => s.channelId);
      const newShifts = active.filter(ch => !existingShifts.includes(ch.id)).map(ch => ({
        channelId: ch.id,
        opsStart: ch.id === "phone" ? "07:00" : "08:00",
        opsEnd:   ch.id === "phone" ? "22:00" : "20:00",
        shiftCount: (ch.id === "phone" ? 2 : 1) as 1|2|3,
        breakMinutes: 60, minStaff: 1, assignedShiftCodes: [],
      }));
      const existingShrink = p.shrinkBreakdowns.map(s => s.channelId);
      const newShrink = active.filter(ch => !existingShrink.includes(ch.id)).map(ch => {
        const pf = Math.round(ch.shrinkage * 0.30);
        const pa = Math.round(ch.shrinkage * 0.40);
        return { channelId: ch.id, plannedFloor: pf, plannedAbsence: pa, unplanned: Math.max(0, ch.shrinkage - pf - pa) };
      });
      const existingSLA = Object.keys(p.slaConfig ?? {});
      const newSLA = Object.fromEntries(
        active.filter(ch => !existingSLA.includes(ch.id)).map(ch => [ch.id, defaultSLAConfig(ch)])
      );
      return {
        ...p,
        shiftConfigs:     [...p.shiftConfigs, ...newShifts],
        shrinkBreakdowns: [...p.shrinkBreakdowns, ...newShrink],
        slaConfig:        { ...(p.slaConfig ?? {}), ...newSLA },
      };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channels.filter(c => c.enabled).map(c => c.id).join(",")]);

  useEffect(() => {
    const patternKey = cal.pattern === "5x8"    ? "mon-fri"
                     : cal.pattern === "6x7"    ? "mon-sat"
                     : cal.pattern === "4x10"   ? "mon-thu"
                     : "mon-fri";
    const count = calStore.getWeekdayHolidays(cal.year, cal.month, patternKey).length;
    setCal(p => ({ ...p, publicHolidays: count, manualOverride: false }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cal.year, cal.month, cal.pattern, calStore.holidays]);

  const effectiveCal = useMemo<WorkCalendar>(() => {
    if (cal.manualOverride) return cal;
    return { ...cal, workingDays: calcWorkingDays(cal.year, cal.month, cal.pattern, cal.customDaysPerWeek, cal.publicHolidays) };
  }, [cal]);

  const gh = useMemo(() => getGrossHours(effectiveCal), [effectiveCal]);

  // Reset to default channels when switching back to "new project"
  useEffect(() => {
    if (projectMode === "new") setChannels(DEFAULT_CHANNELS);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectMode]);

  // ── Load project channels when selection changes ───────────────────────────
  function handleProjectSelect(id: number | null) {
    onProjectSelect(id);
    if (id !== null && PROJECT_CHANNEL_CONFIGS[id]) {
      setChannels(PROJECT_CHANNEL_CONFIGS[id]);
    } else if (id === null) {
      setChannels(DEFAULT_CHANNELS);
    }
  }

  const calcRows = useMemo<CalcRow[]>(
    () => channels.filter(c => c.enabled && c.committedHC > 0).map(ch => calcRow(ch, gh)),
    [channels, gh],
  );

  // ── Summary aggregates ────────────────────────────────────────────────────
  const totHC      = calcRows.reduce((s, r) => s + r.totalHC, 0);
  const totVolCap  = calcRows.reduce((s, r) => s + r.volumeCapacity, 0);
  const totBillHrs = calcRows.reduce((s, r) => s + r.billableHours, 0);
  const totNetProd = calcRows.reduce((s, r) => s + r.netProductiveHrs, 0);
  const totCov     = totBillHrs > 0 ? (totNetProd / totBillHrs) * 100 : 0;
  const highCount  = calcRows.filter(r => r.productiveCoverage > 110).length;
  const medCount   = calcRows.filter(r => r.productiveCoverage >= 90 && r.productiveCoverage <= 110).length;
  const lowCount   = calcRows.filter(r => r.productiveCoverage < 90).length;
  const covColor   = totCov >= 100 ? "#10b981" : totCov >= 85 ? "#f59e0b" : "#ef4444";

  const selectedProject = projects.find(p => p.project_id === selectedProjectId) ?? null;
  const lastUpdate = now.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });

  const TABS = [
    { label: "CHANNEL & PARAMETER", sub: null },
    { label: "VOLUME COVERAGE", sub: "(A)" },
    { label: "HOURS BALANCE", sub: "(B)" },
    { label: "SIMULASI", sub: "(C)" },
    { label: "SCHEDULING", sub: "(D)" },
  ];

  return (
    <div className="space-y-4">
      {/* Info strip */}
      <div className="flex items-start gap-2 px-4 py-2.5 bg-red-50 border border-red-100 rounded-xl">
        <Info className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
        <p className="text-[10px] text-red-700">
          <strong>PPH Mode:</strong> Input HC Billable + KPI → lihat kapasitas volume (A), hours balance (B), dan simulasi penyesuaian (C).
          Billable Hours = <strong>Committed HC × Gross Hours</strong> · Gross Hours = <strong>Hari Efektif × Jam/hari</strong> · Buffer HC tidak ditagihkan ke client.
          {projectMode === "existing" && selectedProject && (
            <> · <strong className="text-red-900">Project: {selectedProject.project_name}</strong> — channel diisi dari konfigurasi project, bisa diedit manual.</>
          )}
        </p>
      </div>

      {/* 1. Mode + Calendar (with project type selector) */}
      <ModeCalSection
        cal={effectiveCal}
        onChange={updCal}
        projectMode={projectMode}
        projects={projects}
        selectedProjectId={selectedProjectId}
        onProjectSelect={handleProjectSelect}
      />

      {/* 2. Summary Row */}
      {calcRows.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {/* RINGKASAN KEBUTUHAN FTE */}
          <SCard>
            <div className="px-4 pt-3 pb-2">
              <p className="text-[8px] font-black uppercase tracking-widest text-gray-400">Ringkasan Kebutuhan FTE</p>
            </div>
            <div className="grid grid-cols-4 divide-x divide-gray-100 px-4 pb-3">
              <div className="pr-3">
                <p className="text-[8px] text-gray-400 mb-0.5">Total HC (A)</p>
                <p className="text-xl font-black text-black">{totHC}</p>
                <p className="text-[7px] text-gray-400">agent</p>
              </div>
              <div className="px-3">
                <p className="text-[8px] text-gray-400 mb-0.5">Vol Capacity</p>
                <p className="text-xl font-black text-gray-800">{totVolCap.toLocaleString()}</p>
                <p className="text-[7px] text-gray-400">kontak</p>
              </div>
              <div className="px-3">
                <p className="text-[8px] text-gray-400 mb-0.5">Billable Hrs</p>
                <p className="text-xl font-black text-black">{Math.round(totBillHrs).toLocaleString()}</p>
                <p className="text-[7px] text-gray-400">jam</p>
              </div>
              <div className="pl-3 flex items-center gap-2">
                <div className="relative flex items-center justify-center flex-shrink-0">
                  <RingChart pct={totCov} size={48} stroke={6} color={covColor} />
                  <span className="absolute text-[7px] font-black text-white">{Math.round(totCov)}%</span>
                </div>
                <div>
                  <p className="text-[7px] font-black text-gray-300">Coverage</p>
                  <p className="text-[7px] text-gray-500">Target 100%</p>
                </div>
              </div>
            </div>
          </SCard>

          {/* DISTRIBUSI COVERAGE */}
          <SCard>
            <div className="px-4 pt-3 pb-2">
              <p className="text-[8px] font-black uppercase tracking-widest text-gray-400">Distribusi Coverage</p>
            </div>
            <div className="flex items-center gap-4 px-4 pb-3">
              <div className="relative flex items-center justify-center flex-shrink-0">
                <RingChart pct={calcRows.length > 0 ? ((highCount + medCount) / calcRows.length) * 100 : 0} size={48} stroke={6} color="#10b981" />
                <span className="absolute text-[7px] font-black text-white">{calcRows.length}</span>
              </div>
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                  <span className="text-[8px] text-gray-500">High &gt;110%</span>
                  <span className="text-[8px] font-black text-gray-800 ml-auto">{highCount} ch</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />
                  <span className="text-[8px] text-gray-500">Medium 90–110%</span>
                  <span className="text-[8px] font-black text-gray-800 ml-auto">{medCount} ch</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-500 flex-shrink-0" />
                  <span className="text-[8px] text-gray-500">Low &lt;90%</span>
                  <span className="text-[8px] font-black text-gray-800 ml-auto">{lowCount} ch</span>
                </div>
              </div>
            </div>
          </SCard>
        </div>
      )}

      {/* 3. Tab navigation */}
      <div className="flex items-end gap-0 border-b border-gray-200">
        {TABS.map((tab, i) => (
          <button
            key={i}
            onClick={() => setActiveTab(i)}
            className={`px-4 py-2.5 text-[9px] font-black uppercase tracking-widest border-b-2 transition-colors whitespace-nowrap ${
              activeTab === i
                ? "border-red-500 text-red-600"
                : "border-transparent text-gray-400 hover:text-gray-600"
            }`}
          >
            {tab.label}
            {tab.sub && <span className="ml-1 text-[8px] font-medium opacity-70">{tab.sub}</span>}
          </button>
        ))}
      </div>

      {/* 4. Tab content */}
      {activeTab === 0 && <UnifiedTable channels={channels} onUpdate={updCh} gh={gh} projectName={selectedProject?.project_name} />}
      {activeTab === 1 && <UnifiedTable channels={channels} onUpdate={updCh} gh={gh} projectName={selectedProject?.project_name} />}
      {activeTab === 2 && <PanelB rows={calcRows} gh={gh} />}
      {activeTab === 3 && <PanelC channels={channels} onUpdate={updCh} gh={gh} />}
      {activeTab === 4 && (
        <SchedulingParamsPanel
          channels={channels}
          schedParams={schedParams}
          onChange={updSched}
          projectMode={projectMode}
          cal={effectiveCal}
          gh={gh}
        />
      )}

      {/* 5. Monthly Projection */}
      <MonthlyProjection channels={channels} cal={effectiveCal} />

      {/* Legend + timestamp */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 pb-2">
        <span className="text-[8px] text-gray-500">
          <span className="text-emerald-500 font-black">●</span> High Coverage &gt;110%
        </span>
        <span className="text-[8px] text-gray-500">
          <span className="text-amber-400 font-black">●</span> Medium 90% ≤ Coverage ≤ 110%
        </span>
        <span className="text-[8px] text-gray-500">
          <span className="text-rose-500 font-black">●</span> Low Coverage &lt;90%
        </span>
        <span className="text-[8px] text-gray-400 ml-auto">Update terakhir: {lastUpdate} WIB</span>
      </div>
    </div>
  );
}
