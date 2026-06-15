# FTE Calculator — Annotated User Guide
## With Exact Screen References

**Application:** TransForce Workforce Management Platform
**Module:** FTE Calculator — Voice & Digital FTE · Outbound FTE
**Audience:** Workforce Management Team · Operations Team · Clients
**Last Updated:** June 2026

> **How to read this guide:** Every field label below is copied exactly as it appears on screen.
> Section headers include `[SCREEN REGION]` tags to help you locate the element visually.

---

## Table of Contents

1. [Application Layout Overview](#1-application-layout-overview)
2. [Voice & Digital FTE — Full Screen Reference](#2-voice--digital-fte--full-screen-reference)
   - 2.1 [Page Header & Mode Switcher](#21-page-header--mode-switcher)
   - 2.2 [Utility Panels Above the Calculator](#22-utility-panels-above-the-calculator)
   - 2.3 [Channel Tabs](#23-channel-tabs)
   - 2.4 [Parameter Rows — Exact Field Labels](#24-parameter-rows--exact-field-labels)
   - 2.5 [Output — Single Month View](#25-output--single-month-view)
   - 2.6 [Output — Multi-Month Table](#26-output--multi-month-table)
   - 2.7 [Visualisations](#27-visualisations)
3. [Outbound FTE — Full Screen Reference](#3-outbound-fte--full-screen-reference)
   - 3.1 [Page Header & Mode Switcher](#31-page-header--mode-switcher)
   - 3.2 [Left Panel — Accordion Sections](#32-left-panel--accordion-sections)
   - 3.3 [Campaign Accordion](#33-campaign-accordion-icon-)
   - 3.4 [Productivity Accordion](#34-productivity-accordion-icon-)
   - 3.5 [Workforce Accordion](#35-workforce-accordion-icon-)
   - 3.6 [Disposition Accordion](#36-disposition-accordion-icon--disposition-mode-only)
   - 3.7 [Calculate Button](#37-calculate-button)
   - 3.8 [Right Panel — Simple Mode Results](#38-right-panel--simple-mode-results)
   - 3.9 [Right Panel — Disposition Mode Results](#39-right-panel--disposition-mode-results)
   - 3.10 [Scenario Comparison Panel](#310-scenario-comparison-panel)
4. [Formulas Reference](#4-formulas-reference)
5. [Glossary of Screen Terms](#5-glossary-of-screen-terms)

---

## 1. Application Layout Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│  WORKFORCE MODULE  ›  FTE Calculator  ›  Voice & Digital FTE        │
│  [Main Sidebar Navigation]                                           │
├─────────────────────────────────────────────────────────────────────┤
│  [PAGE HEADER]                                                       │
│  🔴 icon  Voice & Digital FTE  [SLA Based badge]                    │
│           "Interval-based staffing using Erlang C queuing model…"   │
├─────────────────────────────────────────────────────────────────────┤
│  [MODE SWITCHER]  Mode:  [SLA Based ●] [PPH]                        │
├─────────────────────────────────────────────────────────────────────┤
│  [UTILITY PANELS — collapsible]                                      │
│  ▼ Export XLSM — Erlang C Formula              [.xlsm + VBA badge]  │
│  ▼ SL vs Occupancy Benchmark                                         │
├─────────────────────────────────────────────────────────────────────┤
│  [CALCULATOR BODY]                                                   │
│  Mode Algoritma:  [Erlang C ● aktif]  [Workload Model]             │
│                                                                      │
│  [STRUCTURED PARAMETER TABLE]                                        │
│  Rows = parameters · Columns = active channels                       │
└─────────────────────────────────────────────────────────────────────┘
```

```
┌────────────────────────────────────────────────────────────────────┐
│  OUTBOUND FTE CALCULATOR                    [Mode: Simple|Disp.]   │
├──────────────────────────┬─────────────────────────────────────────┤
│  [LEFT PANEL ~300px]     │  [RIGHT PANEL — Results]                │
│                          │                                          │
│  Accordion sections:     │  Hero FTE Card(s)                        │
│  🎯 Campaign             │  Formula Breakdown Steps                 │
│  ⚡ Productivity         │  Disposition × AHT Table (Disp. Mode)   │
│  👥 Workforce            │  Metrics Grid                            │
│  📋 Disposition (*)      │  Scenario Comparison Table               │
│                          │                                          │
│  [⚡ Hitung FTE Required]│                                          │
└──────────────────────────┴─────────────────────────────────────────┘
```

---

## 2. Voice & Digital FTE — Full Screen Reference

### 2.1 Page Header & Mode Switcher

`[SCREEN REGION: Top of page, above the calculator body]`

#### Page Header

| Element | Exact label on screen |
|---|---|
| Page icon | Phone icon (red / `text-active-red`) |
| Page title | **Voice & Digital FTE** |
| Mode badge | **SLA Based** (red pill) — when SLA Based is active |
| Mode badge | **PPH** (red pill) — when PPH is active |
| Description (SLA Based) | *"Interval-based staffing using Erlang C queuing model to meet SLA targets across all inbound channels."* |
| Description (PPH) | *"Calculate monthly agent requirements per channel based on working hours and KPI parameters (Price Per Hour model)."* |

#### Mode Switcher

`[SCREEN REGION: Pill-shaped bar with black active state]`

```
Mode:  │  [📞 SLA Based]  [💲 PPH]
```

| Button | Icon | Behaviour |
|---|---|---|
| **SLA Based** | Phone icon | Loads VoiceAndDigitalFTE component (Erlang C engine) |
| **PPH** | Dollar icon | Loads PPHCalc component (workload model) |

> Active mode button: black background, white text, shadow.
> Inactive: gray text, transparent background.

---

### 2.2 Utility Panels Above the Calculator

Two collapsible panels appear between the mode switcher and the calculator body.

#### Panel 1 — Export XLSM — Erlang C Formula

`[SCREEN REGION: White card, green accent, collapsible ▼/▲ toggle]`

| Label | Type | Notes |
|---|---|---|
| **Export XLSM — Erlang C Formula** | Panel title | Click to expand/collapse |
| `.xlsm + VBA` | Green badge | Confirms output format |
| **Channel** | Dropdown | Phone (Voice), Live Chat, WhatsApp, Email, Social Media |
| **Interval** | Chip buttons | `15m` · `30m` · `60m` |
| **Jam Ops** | Two number inputs | Start hour — End hour (e.g. `8` – `22`) |
| **AHT** | Number input | Unit: detik (seconds) |
| **Target SL** | Number input | Unit: `%` |
| **SLA Threshold** | Number input | Unit: detik |
| **Shrinkage** | Number input | Unit: `%` |
| **Concurrent** | Number input | Integer |
| Download button | Green full-width button | `Download HC_ErlangC_{Channel}.xlsm` |

> The preview block shows the Excel formula: `=HC_ErlangC(B12, $B$3, $B$4, $B$5, $B$6, $B$7)`

#### Panel 2 — SL vs Occupancy Benchmark

`[SCREEN REGION: White card, collapsible, spectrum colour bar at top]`

| Condition | Service Level | Occupancy | Colour |
|---|---|---|---|
| Highly Inefficient (Overstaffed) | 99%–100% | < 60% | Blue |
| Premium Service | 90%–95% | 70%–75% | Indigo |
| **The Sweet Spot — Global Standard** | **80%** | **80%–85%** | **Emerald (highlighted)** |
| Understaffed | 50%–70% | 86%–92% | Amber |
| Burnout Zone | < 30% | > 95% | Rose/Red |

> Use this panel to validate SLA and Occupancy targets before finalising the calculation.

---

### 2.3 Channel Tabs

`[SCREEN REGION: Column headers of the structured parameter table]`

Five channels are available, each rendered as a column header with a coloured top border:

| Channel | Emoji | Colour | Type Label |
|---|---|---|---|
| **Phone** | 📞 | Red `#b91c1c` | Real-time |
| **Email** | 📧 | Amber `#d97706` | Asynchronous |
| **Live Chat** | 💬 | Purple `#7c3aed` | Semi real-time |
| **WhatsApp** | 📱 | Green `#15803d` | Semi real-time |
| **Social Media** | 🌐 | Blue `#0369a1` | Asynchronous · sub-label: *"FB, IG, X"* |

> Each channel column has a type badge showing `Erlang C` or `Workload Model` depending on the active Mode Algoritma setting.

---

### 2.4 Parameter Rows — Exact Field Labels

`[SCREEN REGION: Rows of the structured parameter table, left column = row labels]`

The table rows appear in this exact order. Cells that do not apply to a channel show `N/A`.

---

#### Row 1 — Operational Hours

**Label on screen:** `Operational Hours`
**Description shown:** *"Jam layanan operasional per hari (kapan service tersedia untuk pelanggan)"*

| Sub-field | Type | Values |
|---|---|---|
| Day chips | Toggle buttons | `Sen` `Sel` `Rab` `Kam` `Jum` `Sab` `Min` (Indonesian abbreviations for Mon–Sun) |
| **Enable toggle** | Checkbox/toggle | Enabled = day is active |
| **is24h** | Toggle | When on, overrides start/end; treated as 24-hour operation |
| **Start time** | Dropdown | 30-minute intervals: `00:00`, `00:30`, … `23:30` |
| **End time** | Dropdown | 30-minute intervals. `00:00` = midnight = 24:00 |

> **Default:** Mon–Fri enabled, Sat–Sun disabled. Start: `08:00`, End: `22:00`.

---

#### Row 2 — Work Pattern (Pola Kerja)

**Label on screen:** `Work Pattern (Pola Kerja)`
**Description shown:** *"Pola kerja agent sesuai regulasi ketenagakerjaan Indonesia (UU No. 13/2003)"*

| Chip label | Work days | Working hours/day | Total hrs/week |
|---|---|---|---|
| **5x2** | 5 (Mon–Fri) | 8 hours | 40 |
| **6x1** | 6 (Mon–Sat) | 7 hours | 40 |
| **custom** | User-defined | Calculated | 40 (max) |

> When `custom` is selected, an additional field `customWorkDays` (integer, 1–7) appears.
> Compliance note displayed: `✓ Ps.77 UU 13/2003 · Max 40j/minggu`

---

#### Row 3 — Target SLA / FRT

**Label on screen:** `Target SLA / FRT`
**Description shown:** *"Persentase interaksi dijawab dalam waktu target"*

| Sub-field | Type | Default by channel type |
|---|---|---|
| **SLA %** | Number input | `80` (all channels) |
| **Value** | Number input | Phone: `20` · Live Chat/WA: `60` · Email/Social: `24` |
| **Unit** | Dropdown | Phone: `detik` · Chat/WA: `detik (FRT)` · Email/Social: `jam (TAT)` |

> For Email and Social Media, SLA is a Turnaround Time (TAT) in hours, not seconds.
> FRT = First Response Time (used for chat/WhatsApp label).

---

#### Row 4 — Target AHT

**Label on screen:** `Target AHT`
**Description shown:** *"Average Handle Time per interaksi"*

| Sub-field | Type | Default by channel type |
|---|---|---|
| **Value** | Number input | Phone: `5` · Chat/WA: `15` · Email/Social: `10` |
| **Unit** | Fixed label | `menit` (minutes) |

> Always enter AHT in **minutes**. AHT covers talk time + hold time + after-call work (ACW).

---

#### Row 5 — Concurrent

**Label on screen:** `Concurrent`
**Description shown:** *"Interaksi ditangani agent secara bersamaan (khusus chat/WA/socmed)"*

| Channel | Default value | Meaning |
|---|---|---|
| Phone | `1` | One call at a time (non-editable) |
| Live Chat | `3` | Agent handles 3 chats simultaneously |
| WhatsApp | `4` | Agent handles 4 WhatsApp conversations simultaneously |
| Social Media | `5` | Agent handles 5 social tickets simultaneously |
| Email | `5` | Not real-time; used for workload division |

> Increasing concurrent reduces required FTE proportionally for chat/async channels.

---

#### Row 6 — Target Shrinkage

**Label on screen:** `Target Shrinkage`
**Description shown:** *"% waktu agent tidak produktif (cuti, izin, training, sakit)"*

| Sub-field | Type | Range |
|---|---|---|
| **Shrinkage %** | Slider + number input | `0` – `60` |

> Default: `25`. Typical range: 20–35%. Values above 40% trigger a warning badge.

---

#### Row 7 — Target Occupancy

**Label on screen:** `Target Occupancy`
**Description shown:** *"% utilisasi waktu kerja agent (ideal 75–85%)"*

| Sub-field | Type | Default |
|---|---|---|
| **Min %** | Number input | `75` |
| **Max %** | Number input | `85` |

> The calculator uses Max Occupancy as the constraint. Min is used for display/alert purposes.

---

#### Row 8 — Target Attrition

**Label on screen:** `Target Attrition`
**Description shown:** *"% turnover agent dalam periode tertentu"*

| Sub-field | Type | Range |
|---|---|---|
| **Attrition %** | Number input | `0` – `100` |

> Default: `10`. Used for longer-term workforce planning (not directly in FTE calculation).

---

#### Row 9 — Total HC Existing

**Label on screen:** `Total HC Existing`
**Description shown:** *"Jumlah agent yang saat ini tersedia"*

| Sub-field | Type | Unit |
|---|---|---|
| **HC count** | Integer input | `orang` (people) |

> Default: `0`. Must be populated to generate the **Gap** column in results.
> Gap = Recommended HC − Total HC Existing.

---

#### Row 10 — Total Volume

**Label on screen:** `Total Volume`
**Description shown:** *"Volume historis / forecast interaksi (klik untuk input atau upload)"*

Clicking the volume cell opens a **Volume Modal** with two tabs:

**Tab: Upload CSV**
- File picker for CSV upload
- Template download buttons: **Pivot format** or **Long format**
- Interval options: `15m` · `30m` · `60m`
- Summary tabs after upload: **Monthly** | **Daily** | **Per Interval**

**Tab: Manual Monthly Entry**
- Month-year grid: add months with volume values
- Add Month: year-month picker + volume input

**CSV Pivot Format columns:**
```
Dates;  DD/MM/YYYY  DD/MM/YYYY  …
Days;   Mon         Tue         …
Total Volume;  N   N   …
HH:MM - HH:MM; N   N   …
```

**CSV Long Format columns:**
```
Date;Time;Volume
YYYY-MM-DD;HH:MM;N
```

---

#### Row 11 — Distribusi Traffic Harian

**Label on screen:** `Distribusi Traffic Harian`
**Description shown:** *"Profil % contact per jam — meningkatkan akurasi Erlang C saat menggunakan data volume bulanan"*

Industry presets (select one per channel):

| Preset key | Label on screen | Icon | Peak hours | Peak factor |
|---|---|---|---|---|
| `banking` | **Perbankan & Keuangan** | 🏦 | 10–12 & 14–16 | ×1.30 |
| `telco` | **Telekomunikasi & ISP** | 📡 | 16–18 | ×1.20 |
| `retail` | **Retail & E-commerce** | 🛍️ | 11–15 | ×1.45 |
| `healthcare` | **Kesehatan & Klinik** | 🏥 | 08–10 | ×1.40 |
| `insurance` | **Asuransi** | 🛡️ | 10–12 & 14–17 | ×1.25 |
| `government` | **Pemerintah & Publik** | 🏛️ | 08–10 | ×1.50 |
| `collection` | **Collection & Debt** | 💳 | 14–17 | ×1.15 |
| `logistics` | **Logistik & Kurir** | 📦 | 10–15 | ×1.25 |
| `custom` | **Custom** | ✎ | User-defined | — |

> When a distribution is active, the result badge shows: `⚡ day ×N · @HH:00 (N%)`
> This indicates the peak day factor, peak hour, and % of traffic in that peak hour.

---

#### Row 12 — Campaign Tanggal Kembar

**Label on screen:** `Campaign Tanggal Kembar`
**Description shown:** *"Spike volume pada tanggal kembar marketplace (1/1, 2/2, …, 12/12) — untuk perencanaan staffing kampanye"*

| Month | Date label | Multiplier | Note |
|---|---|---|---|
| January | 1/01 | ×2.0 | Campaign awal tahun |
| February | 2/02 | ×2.2 | Valentine campaign |
| March | 3/03 | ×2.5 | Spring sale |
| April | 4/04 | ×2.5 | Fashion day |
| May | 5/05 | ×3.0 | Midyear sale |
| June | 6/06 | ×3.5 | Mid-year mega sale |
| July | 7/07 | ×2.8 | Summer sale |
| August | 8/08 | ×3.0 | Merdeka sale |
| September | 9/09 | ×3.2 | Super shopping day |
| October | 10/10 | ×4.0 | Harbolnas warm-up |
| November | 11/11 | ×5.0 | **Harbolnas — peak of year** |
| December | 12/12 | ×4.5 | Year-end sale |

---

### 2.5 Output — Single Month View

`[SCREEN REGION: Right side of each channel card, shown when only one month has volume]`

#### Projected Service Level Bar

```
PROJECTED SL                          82.3% / target 80%
[████████████████████████████░░░] 
```
- Green fill = SL achieved ≥ target
- Red fill = SL missed

#### Metrics Grid (7 tiles, 2 columns)

| Tile label | Unit | Colour indicator |
|---|---|---|
| **Traffic A (peak)** | `E` (Erlangs) + `@HH:00` | Channel colour |
| **Concurrent HC** | `agt` (agents) | Channel colour |
| **FTE / Hari** | `orang` (people) | Purple `#7c3aed` |
| **Occupancy** | `%` | Green < 90%, Red ≥ 90% |
| **Hari Ops/Bulan** | `hari` (days) | Gray |
| **Hari Efektif/Agen** | `hari` | Green |
| **Roster Factor** | `×N.NN` | Red `#D1102B` |

#### Recommended HC & Gap

```
RECOMMENDED HC            GAP vs EXISTING
      42                       +7
   [channel color]          [red=hire / green=surplus]
```

---

### 2.6 Output — Multi-Month Table

`[SCREEN REGION: Scrollable table below channel card header, when multiple months have volume]`

**Top right of channel card:** Min/Avg/Max HC summary — e.g. `38/42/51`

**Export button (per channel):** `↓ Export XLS` (green, top-right of table area)

**Table structure — group headers (row 1):**

| Group | Columns it covers | Colour |
|---|---|---|
| **Kalender** | Bulan, Hari Kal., Hari Ops | Gray |
| **Volume Forecast** | Volume, Avg/Jam | Red |
| **KPI Parameter** | Ops j/hari, AHT, Target SLA, Shrinkage, Concurrent | Amber |
| **Hari Kerja & Absensi** | Hari Kerja, Libnas ✎, Cuti ✎ | Blue |
| **Erlang C** (or **Workload Model**) | Traffic A, Slots, Raw Agt, Incl Shrink | Gray |
| **Coverage** | FTE/Hari, Proj SL, Occupancy | Purple |
| **Kebutuhan HC** | Rec HC, Gap | Red |

**Column headers (row 2) — exact labels:**

| Column label | Description |
|---|---|
| **Bulan** | Month-Year (e.g. `Jan 2026`) |
| **Hari Kal.** | Calendar days in month |
| **Hari Ops** | Operating days based on ops hours config |
| **Volume** | Monthly contact volume (from input) |
| **Avg/Jam** | Average contacts per operating hour |
| **Ops j/hari** | Operating hours per day |
| **AHT** | AHT value + unit (e.g. `5 mnt`) |
| **Target SLA** | SLA target (e.g. `80% / 20 detik`) |
| **Shrinkage** | Shrinkage % |
| **Concurrent** | Concurrent sessions (e.g. `3×`) |
| **Hari Kerja** | Agent work days this month (calendar-based) |
| **Libnas ✎** | Public holidays — **editable inline** |
| **Cuti ✎** | Annual leave — **editable inline** |
| **Traffic A** | Erlang traffic intensity |
| **Slots** | Erlang C raw slots (before concurrent division) |
| **Raw Agt** | Raw agents (Slots ÷ Concurrent) |
| **Incl Shrink** | Final agents including shrinkage |
| **FTE/Hari** | FTE per operating day |
| **Proj SL** | Projected service level % |
| **Occupancy** | Agent utilisation % |
| **Rec HC** | **Recommended Headcount** (primary output) |
| **Gap** | Rec HC − Existing HC |

**Row highlight colours:**
- Highest HC month: light red background `#fff5f5`
- Lowest HC month: light green background `#f0fdf4`
- Alternating rows: white / `#fafafa`

**Table footer:**
```
Min / Avg / Max                          [38/42/51]
```

---

### 2.7 Visualisations

Two visualisation components appear below each channel's result section:

#### Volume Distribution Preview
- A mini bar chart showing daily/hourly volume distribution
- Tabs: **Monthly** | **Daily** | **Per Interval**
- Peak hour marked with `▲`

#### HC Requirement Heatmap
- Grid by hour-of-day (rows) × day-of-week (columns)
- Colour intensity = agent requirement
- Identifies chronically understaffed time slots

---

## 3. Outbound FTE — Full Screen Reference

### 3.1 Page Header & Mode Switcher

`[SCREEN REGION: Top of page]`

#### Page Header

| Element | Label on screen |
|---|---|
| Icon | PhoneOutgoing icon (red) |
| Title | **Outbound FTE** |
| Description | *"Calculate FTE needs for outbound campaigns — collection, telemarketing, survey, and telesales."* |

#### Mode Switcher

`[SCREEN REGION: Pill-shaped bar, black active state]`

```
Mode:  │  [⚡ Simple]  [≡ Disposition]
```

| Button | Icon | Tooltip shown |
|---|---|---|
| **Simple** | Zap (⚡) icon | `"CR + single AHT"` |
| **Disposition** | List (≡) icon | `"Weighted AHT per outcome"` |

> Additionally, inside the Outbound FTE component itself, a top bar shows:
> Black pill: **"Outbound FTE Calculator"** + same Mode buttons on the right

---

### 3.2 Left Panel — Accordion Sections

`[SCREEN REGION: Left sidebar, ~300px wide, white background, scrollable]`

The left panel contains four accordion sections. Each has:
- **Icon** (emoji in red rounded square)
- **Title** (uppercase, bold)
- **Badge** (status indicator)
- **Chevron** (▼/▲ for expand/collapse)
- **Body** (form rows when expanded)

---

### 3.3 Campaign Accordion (icon: 🎯)

`[SCREEN REGION: First accordion in left panel]`

**Title on screen:** `CAMPAIGN`
**Badge:** Shows `N/4` count (green if all filled, red-tinted if incomplete)

| Field label | Type | Placeholder / Options |
|---|---|---|
| **Nama** | Text input | `mis. Collection Q1 2026` |
| **Tipe** | Dropdown select | `💳 Collection` · `📈 Telemarketing` · `🛒 Telesales` · `📊 Survey` · `⏰ Reminder` · `✅ Verification` · `🤝 Retention` |
| **Volume** | Number input | Unit label: `kontak` |
| **Selesai** | Number input | Unit label: `hari` |

> Selecting a **Tipe** auto-fills all Productivity and Workforce defaults via `applyDefaults()`.

**Campaign Type Defaults applied on selection:**

| Tipe | AHT | Attempts | CR Aktual | CR Target | Occupancy | Shrinkage |
|---|---|---|---|---|---|---|
| Collection | 4 min | 3 | 20% | 30% | 85% | 20% |
| Telemarketing | 6 min | 4 | 25% | 35% | 80% | 25% |
| Telesales | 8 min | 3 | 30% | 40% | 82% | 22% |
| Survey | 12 min | 5 | 35% | 50% | 75% | 20% |
| Reminder | 2 min | 2 | 45% | 60% | 85% | 20% |
| Verification | 3 min | 2 | 55% | 70% | 85% | 18% |
| Retention | 10 min | 3 | 40% | 55% | 80% | 22% |

---

### 3.4 Productivity Accordion (icon: ⚡)

`[SCREEN REGION: Second accordion in left panel]`

**Title on screen:** `PRODUCTIVITY`
**Badge (Simple Mode):** `Simple` (amber-tinted)
**Badge (Disposition Mode):** `Auto CR+AHT` (green)

#### Disposition Mode — Derived value tiles (top of expanded body)

When in Disposition Mode, two info tiles appear before the sliders:

```
┌─────────────────┐  ┌─────────────────┐
│ CR (dari Disp.) │  │  AHT (weighted) │
│     30.0%       │  │     1.54        │
└─────────────────┘  └─────────────────┘
```
(Green tile · Blue tile — values computed from disposition inputs)

#### All fields in Productivity accordion:

| Field label | Type | Unit | Notes |
|---|---|---|---|
| **Attempt** | Number input (step 0.5) | `× / account` | Shown in both modes |
| **AHT** | Number input (step 0.1) | `mnt/kontak` | **Simple Mode only**. Shows `🔄` icon if synced from Disposition |
| **CR Aktual** | Range slider + % display | `%` | **Simple Mode only**. Shows `🔄` if synced |
| **CR Target** | Range slider + % display (green) | `%` | **Simple Mode only** |
| **Occupancy** | Range slider + % display | `%` | Both modes |
| **Shrinkage** | Range slider + % display | `%` | Both modes |

**Gap indicator (below CR sliders, when Target > Actual):**
```
Gap: +8% · Saran: 4× attempts
```
(Green text, italic — shows the gap and the suggested attempts count)

---

### 3.5 Workforce Accordion (icon: 👥)

`[SCREEN REGION: Third accordion in left panel]`

**Title on screen:** `WORKFORCE`
**Badge:** `5x2 · 40j/mg` (shows current pattern and hours)

| Field label | Type | Options / Unit |
|---|---|---|
| **Pola** | Chip button grid (4 chips) | `5x2` · `6x1` · `4x2` · `custom` |
| **Hari kerja** | Number input (1–7) | `h/minggu` — only shown when `custom` selected |
| **Jam/minggu** | Number input (1–60) | `jam` |
| **Jam/hari** | Read-only display (red) | `auto` — calculated as Jam/minggu ÷ work days |

**Compliance notice (green text below):**
```
✓ Ps.77 UU 13/2003 · Max 40j/minggu
```
> Warning suffix if exceeded: `⚠ Melebihi!`

---

### 3.6 Disposition Accordion (icon: 📋) — Disposition Mode only

`[SCREEN REGION: Fourth accordion, only visible when Disposition mode is active]`

**Title on screen:** `DISPOSITION`
**Badge:** `N% ✓` (green, when total = 100%) or `N% ≠100%` (red, when total ≠ 100%)

#### Summary row (top of expanded body):

```
[ CR: 30.0% ]  [ wAHT: 1.54m ]  [ Reset ]
```

#### ✓ Connected section (green header, green rate inputs):

| Disposition label | Default Rate % | Default AHT (min) | Tooltip |
|---|---|---|---|
| **Success Call** | 5% | 8 min | `"Longer discussion, data confirmation"` |
| **Callback** | 8% | 3 min | `"Brief conversation + note scheduling"` |
| **Not Success** | 5% | 2 min | `"Short refusal after short intro"` |
| **Reject** | 5% | 1.5 min | `"Customer answers but declines quickly"` |
| **Reschedule** | 5% | 4 min | `"Customer negotiation for next call"` |
| **Wrong Number** | 2% | 1 min | `"Verification ends fast"` |

#### ✗ Not Connected section (red header, red rate inputs):

| Disposition label | Default Rate % | Default AHT (min) | Tooltip |
|---|---|---|---|
| **Busy** | 10% | 0.3 min | `"Quick detection of busy tone"` |
| **Can't be Located** | 3% | 0.8 min | `"Short call, basic verification"` |
| **Invalid Number** | 5% | 0.1 min | `"System rejects immediately"` |
| **Mailbox** | 8% | 0.8 min | `"Leave message or quick note"` |
| **Moved** | 3% | 0.5 min | `"Customer no longer reachable"` |
| **No Answer** | 25% | 0.5 min | `"Ring tone only + disposition"` |
| **Not Active** | 5% | 0.2 min | `"Quick disconnection tone"` |
| **Reject (NC)** | 3% | 0.3 min | `"Customer rejects call"` |

> Default total = 100% (30% connected + 62% not-connected + 8% other).
> Warning shown if total ≠ 100%: `⚠ Total N% — harus = 100%`

#### Row structure for each disposition:
```
[Disposition name]  [rate% input]  %  [AHT input]  m
```

---

### 3.7 Calculate Button

`[SCREEN REGION: Fixed at bottom of left panel, above the body boundary]`

```
┌─────────────────────────────────────────┐
│       ⚡ Hitung FTE Required            │
└─────────────────────────────────────────┘
```
- Full-width red gradient button (`linear-gradient(135deg, #7f1d1d, #b91c1c)`)
- Hover: lifts with increased shadow
- Triggers calculation and shows results in right panel

---

### 3.8 Right Panel — Simple Mode Results

`[SCREEN REGION: Right panel, scroll area]`

#### Hero Cards — Single or Dual Layout

**When Target CR = Actual CR (single hero card):**
```
┌─────────────────────────────────────────────────┐
│  💳 Collection Q1 2026                          │
│  [ CR AKTUAL 25% ]                              │
│  FTE Dibutuhkan (Kondisi Saat Ini)              │
│                                                  │
│                   30                            │
│              agent · Raw: 23.45                 │
│  Utilization  ────────────────────────  78.3%   │
└─────────────────────────────────────────────────┘
```

**When Target CR ≠ Actual CR (dual hero cards):**

```
┌────────────────────┐  ┌──────────────────────────┐
│  💳 Campaign Name  │  │  🎯 Proyeksi jika Target  │
│  [CR AKTUAL 25%]   │  │     CR Tercapai           │
│                    │  │  [CR 35%]  [4× attempts   │
│  FTE Dibutuhkan    │  │           (disarankan)]   │
│  (Kondisi Saat Ini)│  │                           │
│                    │  │  CR lebih tinggi → lebih  │
│        30          │  │  banyak kontak berhasil   │
│  agent · Raw: 23.4 │  │  → lebih banyak agen      │
│  [Utilization bar] │  │                           │
│                    │  │          37               │
│                    │  │  agent · Raw: 29.1        │
│  [Red gradient]    │  │  ┌──────────────────────┐ │
│                    │  │  │ Tambahan vs Aktual   │ │
│                    │  │  │    +7 agent          │ │
│                    │  │  └──────────────────────┘ │
│                    │  │  [Blue gradient]           │
└────────────────────┘  └──────────────────────────┘
```

#### Suggested Attempts Banner (amber, shown when Target > Actual)

```
┌──────────────────────────────────────────────────────────────┐
│  💡 Saran: Naikan Attempts untuk Capai Target CR             │
│  Untuk meningkatkan CR dari 25% ke 35%, agent perlu          │
│  mencoba lebih banyak kali per account…                       │
└──────────────────────────────────────────────────────────────┘
```

#### Formula Breakdown Steps

Seven numbered step cards appear below the hero cards:

| Step | Label on screen | Formula shown |
|---|---|---|
| **1a** | Connected Calls (Kontak Berhasil) | `Volume × attempts × CR%` |
| **1b** | Failed Dials (Dial Tidak Tersambung) | `Total Dials × (1−CR%) × 0.5 mnt` |
| **1** | Total Workload | `(Connected × AHT) + (Failed × 0.5)` |
| **2** | Daily Workload | `Total Workload ÷ Completion Days` |
| **3** | Productive Minutes per Agent | `Daily Hours × 60 × Occupancy%` |
| **4** | Raw FTE | `Daily Workload ÷ Productive Minutes` |
| **5** | FTE Required (incl. Shrinkage) | `Raw FTE ÷ (1 − Shrinkage%)` |

> Step 5 is highlighted: red border + red number circle filled solid.
> Each card shows: step number circle | label | formula (monospace, gray) | result (monospace, bold red) | note (small gray text)

---

### 3.9 Right Panel — Disposition Mode Results

`[SCREEN REGION: Right panel shown when Disposition mode is active and calculated]`

#### Sync Banner (blue gradient)

```
┌──────────────────────────────────────────────────────────────────┐
│  🔄 Hasil Disposition siap di-sync ke Simple Mode                │
│                                                                  │
│  AHT Connected  1.85 mnt  ·  Contact Rate  30.0%               │
│  *AHT yang di-sync = connected-only (bukan weighted all-outcome  │
│   1.54 mnt) agar Simple Mode tidak double-count waktu            │
│   not-connected                                                  │
│                                           [ → Sync ke Simple Mode ] │
└──────────────────────────────────────────────────────────────────┘
```

> Button disabled with `⚠ Total rate ≠ 100%` label if disposition rates don't sum to 100%.

#### Disposition Hero Card (red gradient)

```
💳 Collection Q1 2026 — Disposition Mode
[ CR Derived: 30.0% ]  [ Weighted AHT: 1.54 mnt/dial ]

FTE Required
        24
agent · Raw: 18.73

┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│ Total Dial  │ │ Utilization │ │ Daily Wkld  │ │ Productive  │
│  150,000    │ │   78.3%     │ │  9,200 mnt  │ │  408 mnt    │
└─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘

Agent Utilization  ─────────────────────────────  78.3%
```

#### Disposition × AHT Breakdown Table

**Table title:** `Disposition × AHT Breakdown`
**Subtitle:** `Weighted AHT = N.NNN mnt/dial`

| Column header | Description |
|---|---|
| **Disposition** | Outcome name |
| **Grup** | `Connected` (green pill) or `Not Connected` (red pill) |
| **Rate%** | Percentage of dials |
| **AHT (mnt)** | Handling time in minutes |
| **Weight (R×A)** | Rate × AHT (contribution to weighted AHT) |
| **% of Total Work** | Visual bar + percentage |

**Table footer row:** `TOTAL` | sum of rates (green if 100%, red if not) | — | sum of weights | `100%`

#### Formula Breakdown (Disposition Mode) — 5 steps

| Step | Label | Formula |
|---|---|---|
| **1** | Weighted AHT per Dial Attempt | `Σ(Rate_i × AHT_i) / 100` |
| **2** | Total Workload | `Volume × Attempts × Weighted AHT` |
| **3** | Daily Workload | `Total Workload ÷ Completion Days` |
| **4** | Productive Minutes/Agent | `Daily Hours × 60 × Occupancy%` |
| **5** | Raw FTE → FTE Required | `Daily Workload ÷ Prod Min → ÷(1−Shrinkage%)` |

---

### 3.10 Scenario Comparison Panel

`[SCREEN REGION: Below formula steps, always visible when scenarios are saved]`

#### Scenario action bar

```
[ ⚡ Save Scenario ]   [ × Clear All ]
```

#### Comparison table

| Column | Description |
|---|---|
| Row label (left-aligned) | Metric name |
| One column per saved scenario | Scenario values |

Row metrics shown:
- Campaign Name / Type
- Volume, AHT, Attempts
- CR Aktual, CR Target
- Occupancy, Shrinkage, Work Pattern
- FTE (Actual CR), FTE (Target CR)
- FTE Delta (`+N` or `-N`)
- Utilization %

> Columns are sortable. Hover highlights row in `#fafafa`.

---

## 4. Formulas Reference

### Voice & Digital FTE — Erlang C Engine

```
Traffic Intensity (A)  =  Volume/hour × AHT_sec  ÷  3600

Peak A                 =  A_avg × Peak Day Factor × (Peak Hour % ÷ 100)

Erlang B(N,A)          =  (A × B(N−1, A)) ÷ (N + A × B(N−1, A))
                          B(0, A) = 1

Erlang C(N,A)          =  B(N,A) ÷ (1 − ρ × (1 − B(N,A)))
                          where ρ = A / N

Service Level          =  1 − C(N,A) × e^(−(N−A) × t / AHT)

Slots (chat/async)     =  Erlang C slots before concurrent division

Raw Agents             =  ceil(Slots ÷ Concurrent)

Final Agents           =  ceil(Raw Agents ÷ (1 − Shrinkage%))

FTE / Hari             =  Final Agents × Ops Hours ÷ Working Hours/Day

Rec. HC (monthly)      =  ceil(FTE/Hari × Ops Days ÷ Effective Days × Jamkerja)

Gap                    =  Rec. HC − Total HC Existing
```

### Outbound FTE — Simple Mode

```
Total Dials            =  Forecast Volume × Dial Attempts

Connected Calls        =  Total Dials × (Contact Rate ÷ 100)

Failed Dials           =  Total Dials − Connected Calls

Total Workload (min)   =  (Connected × AHT) + (Failed × 0.5 min)

Daily Workload         =  Total Workload ÷ Completion Days

Daily Hours/Agent      =  Weekly Hours ÷ Work Days

Productive Min/Agent   =  Daily Hours × 60 × (Occupancy ÷ 100)

Raw FTE                =  Daily Workload ÷ Productive Min/Agent

FTE Required           =  ⌈ Raw FTE ÷ (1 − Shrinkage ÷ 100) ⌉

Suggested Attempts     =  ⌈ Actual Attempts × (Target CR ÷ Actual CR) ⌉
```

### Outbound FTE — Disposition Mode

```
Weighted AHT           =  Σ(Disposition Rate_i × AHT_i) ÷ 100

Derived Contact Rate   =  Σ(All Connected Disposition Rates)

Total Workload (min)   =  Total Dials × Weighted AHT

FTE Required           =  (same as Simple Mode using Weighted AHT)
```

---

## 5. Glossary of Screen Terms

| Term on screen | Meaning |
|---|---|
| **CR Aktual** | Actual (historical) contact rate — % of dials that reach the target person |
| **CR Target** | Target contact rate — desired improvement over actual |
| **CR (dari Disp.)** | Contact rate derived from connected disposition rates sum |
| **AHT (weighted)** | Weighted average handling time across all disposition outcomes |
| **wAHT** | Short for Weighted AHT — same as above |
| **Attempt / × per account** | Number of dial attempts per account in the campaign list |
| **Selesai** | Completion — the number of working days to finish the campaign |
| **Kontak** | Contact — one account or person in the campaign list |
| **Hitung FTE Required** | "Calculate FTE Required" — the compute trigger button |
| **Rec HC** | Recommended Headcount — the primary staffing output |
| **Incl Shrink** | "Including Shrinkage" — agents after shrinkage adjustment |
| **Raw Agt** | Raw Agents — agents before shrinkage |
| **Proj SL** | Projected Service Level — modelled SLA at the recommended HC |
| **Traffic A** | Erlang A — traffic intensity in Erlangs |
| **Slots** | Erlang C output before dividing by concurrent sessions |
| **FTE/Hari** | FTE per day — agents needed per operating day |
| **Roster Factor** | Multiplier for off-days/leave: Ops Days ÷ Effective Days |
| **Hari Kerja** | Agent work days in the month (from calendar + pattern) |
| **Libnas ✎** | Hari Libur Nasional — public holidays (editable inline) |
| **Cuti ✎** | Annual leave per agent (editable inline) |
| **Hari Efektif/Agen** | Effective work days = Hari Kerja − Libnas − Cuti |
| **Pola Kerja** | Work pattern — roster schedule type |
| **Tanggal Kembar** | "Twin date" — double-date campaign spike dates (11/11, 12/12, etc.) |
| **Harbolnas** | Hari Belanja Online Nasional — Indonesia's National Online Shopping Day (11/11) |
| **Ps.77 UU 13/2003** | Indonesian Labour Law Article 77 — 40-hour maximum weekly working hours |
| **Mnt** | Menit — minutes |
| **Detik** | Seconds |
| **Orang** | People / persons |
| **Hari** | Days |
| **J / Jam** | Hours (short form / full form) |
| **Sen/Sel/Rab/Kam/Jum/Sab/Min** | Mon/Tue/Wed/Thu/Fri/Sat/Sun (Indonesian abbreviations) |
