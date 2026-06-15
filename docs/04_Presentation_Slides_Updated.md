# FTE Calculator — Presentation Slide Content (UI-Accurate)
## Visual Descriptions Verified Against Source Code

**Application:** TransForce Workforce Management Platform
**Last Updated:** June 2026
**Note:** All `[VISUAL]` descriptions in this file reflect the exact UI components,
labels, colours, and layout as implemented in the source code.

---

# DECK A — Client Presentation (12 Slides)
## "The Right Headcount, Every Time"

---

## SLIDE 1 — Title

**Headline:**
> The Right Headcount, Every Time

**Sub-headline:**
> FTE Calculator — Intelligent Staffing for Inbound & Outbound Contact Centres

**[VISUAL]**
- Background: clean hero image of a modern operations floor
- TransForce platform logo bottom-right
- Two product pill badges overlaid: `SLA Based` (red) and `Simple` (black) — matching the exact badge style from the app (`text-[9px] font-black uppercase tracking-widest bg-active-red text-white`)
- Subtle red gradient strip along the left edge (`active-red = #D1102B`)

**Speaker note:** Open with the central tension — headcount is the biggest cost lever in any contact centre operation. Too few or too many both destroy value.

---

## SLIDE 2 — The Staffing Problem

**Headline:**
> Every Staffing Decision Has a Cost

**[VISUAL]**
Replicate the app's SL vs Occupancy Benchmark card spectrum — showing three zones:

```
[ Blue ][ Indigo ][ ████ Emerald SWEET SPOT ████ ][ Amber ][ Rose ]
  Overstaffed  →  Premium  →  80% SL · 80–85% Occ  →  Under  →  Burnout
```

Three column cards below the spectrum:

| Too Few Agents | ✓ Just Right | Too Many Agents |
|---|---|---|
| SLA missed | SLA met — **80% / 20s global standard** | Unnecessary cost |
| Customer frustration | Customers satisfied | Poor ROI |
| Client penalties | Client confidence | Margin erosion |
| Agent overload | Agent wellbeing protected | Low utilisation |

**Bottom callout** (amber-tinted box):
> Typical industry staffing error: ±15–20% · TransForce FTE Calculator target: ±5%

**[VISUAL detail]** The Emerald row should have a ring: `ring-1 ring-emerald-300` — a subtle highlight border, badge: `Global Std` in `bg-emerald-600 text-white`

**Speaker note:** Don't dwell — audience knows this pain. Move to the solution.

---

## SLIDE 3 — Two Calculators, Complete Coverage

**Headline:**
> Two Calculators. Complete Coverage.

**[VISUAL]** Two cards side by side — match the platform's white card style:
- `bg-white border border-gray-100 rounded-2xl shadow-sm`

**Card 1 — Voice & Digital FTE** (red left border, Phone icon in red)
```
📞 Voice & Digital FTE                    [SLA Based]
─────────────────────────────────────────────────────
For: Inbound contact centres

Channels:
  📞 Phone          📧 Email
  💬 Live Chat      📱 WhatsApp
  🌐 Social Media

Model: Erlang C (industry-standard queuing theory)

Mode toggle:  [● SLA Based]  [PPH]
```

**Card 2 — Outbound FTE** (black left border, PhoneOutgoing icon)
```
📤 Outbound FTE
─────────────────────────────────────────────────────
For: Outbound campaigns

Types:
  💳 Collection    📈 Telemarketing
  🛒 Telesales     📊 Survey
  ⏰ Reminder      ✅ Verification

Mode toggle:  [⚡ Simple]  [≡ Disposition]
```

**Speaker note:** Both mode toggles match exact UI — black pill = active, gray = inactive.

---

## SLIDE 4 — Voice & Digital FTE: How It Works

**Headline:**
> Science-Backed Staffing for Every Inbound Channel

**[VISUAL]** Step flow (horizontal arrow chain):

```
[Configure]  →  [Volume]  →  [Distribution]  →  [Calculate]  →  [Results]

Ops Hours       Monthly         Industry           Erlang C        Rec HC
SLA target      forecast        profile preset      engine          Gap
AHT             or CSV upload   (9 presets)                        Export
Shrinkage
```

**[VISUAL detail]** Step boxes: `bg-white border border-gray-100 rounded-2xl shadow-sm` with small red numbered circles matching the formula step cards in the UI

**Right panel callout** (replicate info panel style — `bg-blue-50 border border-blue-100 rounded-xl`):
> Erlang C has been the contact centre industry standard since 1917.
> TransForce applies it at scale — across 5 channels simultaneously,
> 12 months of volume, with intraday traffic distribution.

**Speaker note:** This slide answers "how do you get that number?" Transparent, repeatable methodology.

---

## SLIDE 5 — Voice & Digital FTE: The Parameter Table

**Headline:**
> Every Parameter. Fully Configurable.

**[VISUAL]** Replicate the structured parameter table layout from the UI — rows = parameters, columns = channels:

```
                    📞 Phone    📧 Email    💬 Live Chat    📱 WhatsApp    🌐 Social
                   [red]       [amber]     [purple]        [green]        [blue]
────────────────────────────────────────────────────────────────────────────────────
Operational Hours  Mon–Fri     Mon–Fri     Mon–Fri         Mon–Fri        Mon–Fri
                   08:00–22:00 08:00–22:00 08:00–22:00     08:00–22:00    08:00–22:00

Work Pattern       5x2         5x2         5x2             5x2            5x2

Target SLA / FRT   80%/20s     80%/24h     80%/60s FRT     80%/60s FRT    80%/24h TAT

Target AHT         5 mnt       10 mnt      15 mnt          15 mnt         10 mnt

Concurrent         1×          5×          3×              4×             5×

Target Shrinkage   25%         25%         25%             25%            25%

Target Occupancy   75–85%      75–85%      75–85%          75–85%         75–85%

Total HC Existing  38          12          8               5              3

Total Volume       [modal]     [modal]     [modal]         [modal]        [modal]
```

**Bottom note:** Each cell is independently configurable. Values shown are defaults.

**Speaker note:** Clients often ask "can you handle our specific setup?" — show this table to answer yes.

---

## SLIDE 6 — Voice & Digital FTE: Reading the Results

**Headline:**
> Clear Results. Actionable Intelligence.

**[VISUAL — top half]** Replicate the multi-month output table header (exact column labels from code):

```
┌──────────────┬────────────────────┬───────────────────────┬──────────────┐
│   KALENDER   │  VOLUME FORECAST   │    KPI PARAMETER      │  KEBUTUHAN   │
│              │                    │                       │     HC       │
├──────┬───────┼────────┬───────────┼───────┬───────┬───────┼───────┬──────┤
│ Bulan│Hari Op│ Volume │  Avg/Jam  │  AHT  │Target │Shrink.│Rec HC │ Gap  │
│      │       │        │           │       │ SLA   │       │       │      │
├──────┼───────┼────────┼───────────┼───────┼───────┼───────┼───────┼──────┤
│Jan 26│  22   │ 15,000 │   56.8    │ 5 mnt │80%/20s│  25%  │  42   │ +4   │
│Feb 26│  20   │ 13,500 │   50.0    │ 5 mnt │80%/20s│  25%  │  38   │  0   │
│Mar 26│  21   │ 17,200 │   64.4    │ 5 mnt │80%/20s│  25%  │  51   │ +13  │◄ peak
│Apr 26│  22   │ 15,800 │   59.8    │ 5 mnt │80%/20s│  25%  │  44   │ +6   │
└──────┴───────┴────────┴───────────┴───────┴───────┴───────┴───────┴──────┘
                                                     Min/Avg/Max: 38/44/51
```

**Row colour coding:**
- March (peak) → light red background `#fff5f5`
- February (min) → light green background `#f0fdf4`

**[VISUAL — bottom half]** Single-month metric tiles (2-col grid):

```
┌──────────────────┐  ┌──────────────────┐
│ Traffic A (peak) │  │  Concurrent HC   │
│    12.4 E @10:00 │  │     42 agt       │
└──────────────────┘  └──────────────────┘
┌──────────────────┐  ┌──────────────────┐
│   FTE / Hari     │  │   Occupancy      │
│    6 orang       │  │     83.2%        │
└──────────────────┘  └──────────────────┘

RECOMMENDED HC    42        GAP vs EXISTING    +4
[red #D1102B, large]        [red = need to hire]
```

**Speaker note:** Walk the Gap column — March is the critical hiring month. The pipeline must start now.

---

## SLIDE 7 — Outbound FTE: How It Works

**Headline:**
> Precision Staffing for Outbound Campaigns

**[VISUAL — Left side]** Replicate the left panel accordion layout:

```
┌──────────────────────────────────────┐
│  🎯 CAMPAIGN                  3/4 ▼  │
│     Nama: Collection Q1 2026         │
│     Tipe: 💳 Collection              │
│     Volume: 50,000 kontak            │
│     Selesai: 20 hari                 │
├──────────────────────────────────────┤
│  ⚡ PRODUCTIVITY           Simple ▼  │
│     Attempt: 3 × / account           │
│     AHT:     4 mnt/kontak            │
│     CR Aktual: ████████░░░  25%      │
│     CR Target: ████████████ 35%      │
│     Gap: +10% · Saran: 4× attempts   │
│     Occupancy: ████████████  85%     │
│     Shrinkage: ██████░░░░░░  20%     │
├──────────────────────────────────────┤
│  👥 WORKFORCE         5x2 · 40j/mg ▼ │
└──────────────────────────────────────┘
│         ⚡ Hitung FTE Required        │
└──────────────────────────────────────┘
```

**[VISUAL — Right side]** Formula ladder (replicate formula step cards):

```
┌─┐
│1a│ Connected Calls = 50,000 × 3 × 25%  →  37,500
└─┘
┌─┐
│1b│ Failed Dials = 112,500 × 0.5 mnt   →  56,250 mnt
└─┘
┌─┐
│1 │ Total Workload = 150,000+56,250     →  206,250 mnt
└─┘
┌─┐
│2 │ Daily Workload = 206,250 ÷ 20       →  10,312 mnt
└─┘
┌─┐
│3 │ Productive Min = 8h × 60 × 85%     →  408 mnt
└─┘
┌─┐
│4 │ Raw FTE = 10,312 ÷ 408             →  25.27
└─┘
┌─┐ ← highlighted red border
│5 │ FTE Required = 25.27 ÷ 0.80        →  31.6 → 32
└─┘
```

**Speaker note:** Show clients the full working — no black box, every number traceable.

---

## SLIDE 8 — Outbound FTE: Dual Hero Cards

**Headline:**
> See the Full Range — Current State vs. Target State

**[VISUAL]** Replicate the exact dual hero card layout from Simple Mode results:

```
┌───────────────────────────────┐  ┌──────────────────────────────────┐
│  💳 Collection Q1 2026        │  │  🎯 Proyeksi jika Target CR       │
│  [ CR AKTUAL 25% ]            │  │     Tercapai                      │
│                               │  │  [ CR 35% ]  [ 4× attempts ]      │
│  FTE Dibutuhkan               │  │                                    │
│  (Kondisi Saat Ini)           │  │  CR lebih tinggi → lebih banyak   │
│                               │  │  kontak berhasil → lebih banyak   │
│             32                │  │  agen                             │
│        [Syne font, 64px]      │  │                                    │
│  agent · Raw: 25.27           │  │             40                    │
│                               │  │        [Syne font, 64px]           │
│  Utilization  ────────  78%   │  │  agent · Raw: 31.4                │
│               [green bar]     │  │                                    │
│ [Red gradient background]     │  │  ┌──────────────────────────────┐ │
│                               │  │  │ Tambahan vs Aktual: +8 agent │ │
│                               │  │  └──────────────────────────────┘ │
│                               │  │  [Blue gradient background]        │
└───────────────────────────────┘  └──────────────────────────────────┘
```

**Below cards — amber banner (replicate exactly):**
```
┌──────────────────────────────────────────────────────────────────────┐
│  💡 Saran: Naikan Attempts untuk Capai Target CR                     │
│  Untuk meningkatkan CR dari 25% ke 35%, agent perlu mencoba lebih    │
│  banyak kali per account…  [Saran: 4× attempts]                     │
└──────────────────────────────────────────────────────────────────────┘
```

**Key insight callout box:**
> Higher contact rate = more conversations = more agents needed.
> The target scenario shows the TRUE cost of a better contact rate.
> Use this to align client expectations on headcount vs. performance targets.

**Speaker note:** The two-card layout is the most powerful feature for client conversations. It quantifies the trade-off between contact rate improvement and headcount cost.

---

## SLIDE 9 — Disposition Mode: Precision FTE

**Headline:**
> When Every Outcome Has Its Own Story

**[VISUAL — Left side]** Replicate Disposition accordion expanded:

```
┌──────────────────────────────────────────────────┐
│  📋 DISPOSITION              100% ✓  ▼           │
│  [ CR: 30.0% ]  [ wAHT: 1.54m ]  [ Reset ]      │
│                                                  │
│  ✓ CONNECTED                                     │
│  Success Call     [  5]%  [8.0]m                 │
│  Callback         [  8]%  [3.0]m                 │
│  Not Success      [  5]%  [2.0]m                 │
│  Reject           [  5]%  [1.5]m                 │
│  Reschedule       [  5]%  [4.0]m                 │
│  Wrong Number     [  2]%  [1.0]m                 │
│                                                  │
│  ✗ NOT CONNECTED                                 │
│  No Answer        [ 25]%  [0.5]m                 │
│  Busy             [ 10]%  [0.3]m                 │
│  Mailbox          [  8]%  [0.8]m                 │
│  Invalid Number   [  5]%  [0.1]m                 │
│  Not Active       [  5]%  [0.2]m                 │
│  Can't be Located [  3]%  [0.8]m                 │
│  Moved            [  3]%  [0.5]m                 │
│  Reject (NC)      [  3]%  [0.3]m                 │
└──────────────────────────────────────────────────┘
```

**[VISUAL — Right side]** Replicate Disposition × AHT Breakdown table:

```
Disposition × AHT Breakdown          Weighted AHT = 1.536 mnt/dial
──────────────────────────────────────────────────────────────────────
Disposition    Grup            Rate%  AHT(mnt)  Weight  % of Work
──────────────────────────────────────────────────────────────────────
Success Call   [Connected ●]   5%     8.0       40.00   [████] 26%
Callback       [Connected ●]   8%     3.0       24.00   [███]  16%
No Answer      [Not Conn ●]    25%    0.5       12.50   [██]    8%
Busy           [Not Conn ●]    10%    0.3        3.00   [░]     2%
Mailbox        [Not Conn ●]    8%     0.8        6.40   [░]     4%
…
──────────────────────────────────────────────────────────────────────
TOTAL                          100%             153.6   100%
```

**Bottom comparison stat:**
> Blended AHT (Simple Mode): 4.0 min  
> Disposition Weighted AHT: 1.54 mnt/dial  
> FTE difference: 32 (Simple) vs 24 (Disposition) — **8 agents**

**Speaker note:** Disposition Mode is the differentiator. Show clients this table is built from their own dialler data.

---

## SLIDE 10 — Sync: Disposition → Simple

**Headline:**
> One Click Bridges Both Calculation Methods

**[VISUAL]** Replicate the sync banner from the Disposition Mode results panel:

```
┌─────────────────────────────────────────────────────────────────────┐
│  🔄 Hasil Disposition siap di-sync ke Simple Mode                  │
│                                                                     │
│  AHT Connected  1.85 mnt  ·  Contact Rate  30.0%                  │
│                                                                     │
│  *AHT yang di-sync = connected-only (bukan weighted all-outcome    │
│   1.54 mnt) agar Simple Mode tidak double-count…                   │
│                                     [ → Sync ke Simple Mode ]      │
└─────────────────────────────────────────────────────────────────────┘
```

**Then below:** Arrow flow diagram:

```
Disposition Mode                Simple Mode
─────────────────               ────────────────────────────────
Historical data    ──→ Sync ──→ AHT (connected only): 1.85 mnt
from dialler                    CR Aktual: 30.0%
                                CR Target: 33.0% (+10% auto)
                                
                                [⚡ Hitung FTE Required]
                                ↓
                                Three-scenario comparison ready
```

**Speaker note:** This workflow lets analysts start with detail (Disposition) then move to a simplified model (Simple) for client communications without losing accuracy.

---

## SLIDE 11 — Export & Documentation

**Headline:**
> From Calculator to Deliverable in One Click

**[VISUAL]** Show the two export paths side by side:

**Path 1 — Export XLSM (Erlang C, Voice & Digital)**
```
┌────────────────────────────────────────────────────────────┐
│  ▼ Export XLSM — Erlang C Formula        [.xlsm + VBA]    │
│                                                            │
│  Channel: [Phone (Voice) ▼]  Interval: [15m][30m●][60m]  │
│  Jam Ops: [8] – [22]  AHT: [240] detik  Target SL: [80] %│
│                                                            │
│  Preview: =HC_ErlangC(B12, $B$3, $B$4, $B$5, $B$6, $B$7)│
│                                                            │
│  [ ↓ Download HC_ErlangC_Phone_(Voice).xlsm ]             │
└────────────────────────────────────────────────────────────┘
Excel contains: N intervals · Sheets: HC Intervals, VBA Code, Panduan
Open Excel → Enable Macros → fill Volume column → HC auto-calculates
```

**Path 2 — Export XLS (per channel, Voice & Digital multi-month)**
```
Per-channel button: [ ↓ Export XLS ]  (green, top-right of table)
Contents: Summary · Inputs · Calculations · Gap Analysis
```

**Path 3 — Scenario Comparison (Outbound)**
```
[ ⚡ Save Scenario ]   →  Scenario comparison table  →  [ Export ]
Multiple scenarios side by side with FTE, delta, utilisation
```

**Speaker note:** Every output is client-ready. The `.xlsm` file is especially powerful — clients can update their own volume forecasts and the Erlang C formula recalculates automatically.

---

## SLIDE 12 — Why TransForce vs. Alternatives

**Headline:**
> Purpose-Built vs. General Purpose

**[VISUAL]** Comparison table with platform-accurate feature list:

| Feature | Spreadsheet | Generic Tool | **TransForce FTE Calculator** |
|---|---|---|---|
| Erlang C engine | Manual formula | Basic | Full recursive M/M/N implementation |
| Multi-channel | One tab per channel | Limited | 5 channels, independent configs |
| Intraday distribution | Manual | None | 9 industry presets + custom 24-hour profile |
| Disposition mode | Not available | Not available | 14 outcome types, weighted AHT |
| Campaign date spikes | Manual | None | 12 auto-applied multipliers (×2.0–×5.0) |
| Mode switching | N/A | N/A | SLA Based ↔ PPH · Simple ↔ Disposition |
| Disposition → Simple sync | Not available | Not available | One-click sync with correct AHT separation |
| Labour law compliance | None | None | UU 13/2003 Ps.77 work pattern validation |
| Excel export | N/A | Basic | `.xlsm` with live Erlang C formula in every cell |
| SLA benchmark reference | None | None | Built-in SL vs Occupancy benchmark card |

**Bottom banner (emerald highlight):**
> Every feature above is visible in the tool — not a roadmap promise.

**Speaker note:** Close the pitch with a next step — offer a working session using their own data.

---

---

# DECK B — Internal WFM Team Deep Dive (18 Slides)
## Complete Operational Reference

---

## SLIDE 1 — Title

**Headline:** FTE Calculator: Complete Operational Reference
**Sub-headline:** Voice & Digital FTE · Outbound FTE

**[VISUAL]** Platform screenshot as full background:
- Top navigation showing: `Workforce Module › FTE Calculator › Voice & Digital FTE`
- PageHeader visible: Phone icon + "Voice & Digital FTE" title + `SLA Based` red badge
- Mode switcher bar: `Mode: [● SLA Based] [PPH]`
- ErlangCExportPanel collapsed card below (green accent)
- SLABenchmarkCard collapsed below that

---

## SLIDE 2 — Platform Navigation Map

**Headline:** Where to Find Each Calculator

**[VISUAL]** Sidebar navigation tree + page header mockup:

```
Sidebar (left nav):
└── Workforce Module
      └── FTE Calculator
            ├── Voice & Digital FTE  ← click
            └── Outbound FTE         ← click

After clicking "Voice & Digital FTE":
┌────────────────────────────────────────────────────────────────┐
│  [📞 icon]  Voice & Digital FTE  [SLA Based badge]            │
│  "Interval-based staffing using Erlang C queuing model…"       │
│                                                                │
│  Mode:  [📞 SLA Based ●]  [💲 PPH]                            │
│                                                                │
│  [▼ Export XLSM — Erlang C Formula]      [.xlsm + VBA]       │
│  [▼ SL vs Occupancy Benchmark]                                 │
└────────────────────────────────────────────────────────────────┘

After clicking "Outbound FTE":
┌────────────────────────────────────────────────────────────────┐
│  [📤 icon]  Outbound FTE                                       │
│  "Calculate FTE needs for outbound campaigns…"                 │
│                                                                │
│  Mode:  [⚡ Simple ●]  [≡ Disposition]                        │
└────────────────────────────────────────────────────────────────┘
```

---

## SLIDE 3 — SLA vs Occupancy Reference Card

**Headline:** Built-In Benchmark — Use It Before Every Calculation

**[VISUAL]** Replicate the full SLABenchmarkCard table (from WorkforceModule.tsx):

Spectrum bar at top:
```
[Blue]──[Indigo]──[████████ Emerald SWEET SPOT ████████]──[Amber]──[Rose]
SL 100%                    SL 80%                                  SL <30%
Occ 60%                  Occ 80–85%                               Occ >95%
```

| Service Level | Occupancy | Condition | Detail |
|---|---|---|---|
| 99%–100% | < 60% | Highly Inefficient (Overstaffed) | Almost no queue but agents too idle. Excessive cost. |
| 90%–95% | 70%–75% | Premium Service | Very fast response. For priority banking / emergency. |
| **80%** | **80%–85%** | **The Sweet Spot — Global Standard ●** | **Optimal cost/quality balance.** |
| 50%–70% | 86%–92% | Understaffed | Queues build. Agent fatigue begins. AHT rises. |
| < 30% | > 95% | Burnout Zone | System overload. Status avoidance. High attrition. |

Footer: *Source: ICMI, Koole "CC Mathematics" (2013), ContactBabel Inner Circle (2022–2024), Gartner CX Report*

---

## SLIDE 4 — Voice & Digital: Algorithm Mode Toggle

**Headline:** Choose the Right Engine for the Channel

**[VISUAL]** Replicate the "Mode Algoritma" toggle (internal to VoiceAndDigitalFTE):

```
┌──────────────────────────────────────────────────────────────────────┐
│  Mode Algoritma   [Erlang C ● aktif]  [Workload Model]               │
│                                                                      │
│  Erlang C memperhitungkan teori antrian — cocok saat ada SL/ASA      │
│  target ketat.                                                       │
└──────────────────────────────────────────────────────────────────────┘
```

**Decision tree:**

```
Is this channel real-time with a queue?
├── YES → [Erlang C ● aktif]
│         Phone · Live Chat · WhatsApp
│         Enter Target SLA / FRT + threshold (seconds)
│
└── NO  → [Workload Model]
          Email · Social Media
          SLA expressed as TAT (jam / hours)
          No queuing modelled
```

**Active button style (exact):** `background: #D1102B, color: white, text: "aktif" suffix`
**Inactive button style:** `border: 1.5px solid #d1d5db, background: #fff, color: #374151`

---

## SLIDE 5 — Channel Configuration: Field-by-Field

**Headline:** What Every Parameter Means

**[VISUAL]** Two-column reference table — left: field as seen on screen, right: explanation

**Operational Hours row:**
```
Operational Hours
  Day chips:   [Sen●][Sel●][Rab●][Kam●][Jum●][Sab ][Min ]
               Mon  Tue   Wed   Thu   Fri   Sat   Sun
  is24h toggle: [OFF] — when ON, overrides start/end
  Start: [08:00 ▼]   End: [22:00 ▼]   (30-min intervals)
```

**SLA / FRT row:**
```
Target SLA / FRT
  Phone:    [80]%  /  [20] [detik ▼]
  Chat/WA:  [80]%  /  [60] [detik (FRT) ▼]
  Email:    [80]%  /  [24] [jam (TAT) ▼]
```

**AHT row:**
```
Target AHT
  [5] menit        ← always minutes, never seconds
```

**Concurrent row:**
```
Concurrent   (chat/WA/socmed only)
  Live Chat: [3]    WhatsApp: [4]    Social: [5]
  Phone: 1× (fixed — one call at a time)
```

---

## SLIDE 6 — Traffic Distribution: The 9 Presets

**Headline:** Match Your Client's Industry to the Right Traffic Profile

**[VISUAL]** Grid of preset cards (replicate DIST_PRESETS):

```
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ 🏦 Perbankan    │ │ 📡 Telekomunikasi│ │ 🛍️ Retail       │
│ & Keuangan      │ │ & ISP           │ │ & E-commerce    │
│ Peak: 10–12 &   │ │ Peak: 16–18     │ │ Peak: 11–15     │
│ 14–16           │ │ ×1.20           │ │ ×1.45           │
│ ×1.30           │ │ Peak day: Senin │ │ Peak: Sab/Min   │
│ Peak day: Senin │ └─────────────────┘ └─────────────────┘
└─────────────────┘

┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ 🏥 Kesehatan    │ │ 🛡️ Asuransi     │ │ 🏛️ Pemerintah   │
│ & Klinik        │ │                 │ │ & Publik        │
│ Peak: 08–10     │ │ Peak: 10–12 &   │ │ Peak: 08–10     │
│ ×1.40           │ │ 14–17           │ │ ×1.50           │
│ "Monday Effect" │ │ ×1.25           │ │ Weekday only    │
└─────────────────┘ └─────────────────┘ └─────────────────┘

┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ 💳 Collection   │ │ 📦 Logistik     │ │ ✎ Custom        │
│ & Debt          │ │ & Kurir         │ │                 │
│ Peak: 14–17     │ │ Peak: 10–15     │ │ Define your own │
│ ×1.15           │ │ ×1.25           │ │ 24-hour % split │
│ OJK regulated   │ │ Senin & Jumat   │ │ must total 100% │
└─────────────────┘ └─────────────────┘ └─────────────────┘
```

**When distribution is active, result badge shows:**
`⚡ day ×1.30 · @10:00 (15%)`

---

## SLIDE 7 — Campaign Tanggal Kembar

**Headline:** Indonesian Double-Date Spikes — Built In

**[VISUAL]** Replicate Tanggal Kembar parameter row with spike table:

```
Campaign Tanggal Kembar
"Spike volume pada tanggal kembar marketplace (1/1, 2/2, …, 12/12)"
```

| Month | Date | Multiplier | Campaign context |
|---|---|---|---|
| January | 1/01 | ×2.0 | Campaign awal tahun, traffic moderat |
| February | 2/02 | ×2.2 | Valentine campaign, fashion & gift spike |
| May | 5/05 | ×3.0 | Midyear sale, volume naik signifikan |
| June | 6/06 | ×3.5 | Mid-year mega sale |
| September | 9/09 | ×3.2 | Super shopping day, pra-Q4 |
| October | 10/10 | ×4.0 | Harbolnas warm-up, volume sangat tinggi |
| **November** | **11/11** | **×5.0** | **HARBOLNAS — peak tertinggi setahun** |
| December | 12/12 | ×4.5 | Year-end sale, volume mendekati 11/11 |

**Practical use:** Enable this for any e-commerce or retail campaign. The calculator applies the multiplier to that specific day's volume, which increases the peak hour traffic intensity — directly lifting the Erlang C result for that month.

---

## SLIDE 8 — Reading Multi-Month Output

**Headline:** Every Column Has a Decision Behind It

**[VISUAL]** Annotated output table with callout arrows:

```
Group: KALENDER        Group: VOLUME       Group: KEBUTUHAN HC
       ↓                     ↓                     ↓
  Bulan  Hari Op │  Volume  Avg/Jam │  …  Rec HC  Gap
  ───────────────┼──────────────────┼─────────────────────
  Jan 26    22   │  15,000    56.8  │  …    42    +4  ← hire 4
  Feb 26    20   │  13,500    50.0  │  …    38     0  ← steady
  Mar 26    21   │  17,200    64.4  │  …    51   +13  ← ALERT
                                                   ↑
                             ← peak row, red bg   needs 13 new agents
  Min / Avg / Max                            38/44/51
```

**Inline-editable columns (click the ✎ cells):**
```
Libnas ✎ = public holidays this month (edit per channel)
Cuti ✎   = annual leave per agent (edit per channel)
```
**These directly affect Hari Efektif/Agen → Roster Factor → Rec HC**

---

## SLIDE 9 — Outbound Left Panel: All Four Accordions

**Headline:** The Four Sections You Configure Before Every Calculation

**[VISUAL]** Full left panel mockup — all four accordions collapsed with badges:

```
Outbound FTE Calculator                Mode: [⚡ Simple ●] [≡ Disposition]
────────────────────────────────────────────────────────────────────────
│ 🎯 CAMPAIGN                                                     3/4 ▼ │
├──────────────────────────────────────────────────────────────────────┤
│ ⚡ PRODUCTIVITY                                               Simple ▼ │
├──────────────────────────────────────────────────────────────────────┤
│ 👥 WORKFORCE                                            5x2 · 40j/mg ▼│
├──────────────────────────────────────────────────────────────────────┤
│ 📋 DISPOSITION  [only in Disposition mode]               100% ✓    ▼ │
├──────────────────────────────────────────────────────────────────────┤
│                   ⚡ Hitung FTE Required                              │
└──────────────────────────────────────────────────────────────────────┘
```

**Badge meanings:**
- `3/4` — 3 of 4 campaign fields filled (turns green at 4/4)
- `Simple` / `Auto CR+AHT` — current productivity mode
- `5x2 · 40j/mg` — active work pattern and weekly hours
- `100% ✓` — disposition rates sum correctly (green) vs `93% ≠100%` (red)

---

## SLIDE 10 — Outbound: Campaign Type Auto-Fill

**Headline:** Select Type → Defaults Applied Instantly

**[VISUAL]** Show the Tipe dropdown open with all options, then an arrow to the auto-filled fields:

```
Tipe: [💳 Collection ▼]
       💳 Collection
       📈 Telemarketing
       🛒 Telesales
       📊 Survey
       ⏰ Reminder
       ✅ Verification
       🤝 Retention

                    ↓ applyDefaults()

    Attempt: [3] × / account
    AHT:     [4] mnt/kontak
    CR Aktual: ████░░░░░  20%
    CR Target: ██████░░░  30%
    Occupancy: ████████░  85%
    Shrinkage: ████░░░░░  20%
```

**Reminder:** These are benchmarks. Replace with client-specific historical data as soon as available.

---

## SLIDE 11 — Outbound Results: Formula Steps Detail

**Headline:** Every Step of the Calculation, Visible on Screen

**[VISUAL]** Replicate all 7 formula step cards exactly:

```
┌──┐
│1a│ Connected Calls (Kontak Berhasil)
└──┘ 50,000 vol × 3 att × 25% CR
     37,500 panggilan tersambung
     note: "Dari 150,000 total dial, 25% berhasil connect"

┌──┐
│1b│ Failed Dials (Dial Tidak Tersambung)
└──┘ 112,500 total dial × 75% gagal
     112,500 × 0.5 mnt = 56,250 menit
     note: "Dial gagal tetap butuh ~30 dtk agen — bukan nol!"

┌──┐
│ 1│ Total Workload
└──┘ (37,500 × 4 mnt AHT) + (112,500 × 0.5 mnt)
     206,250 menit

┌──┐
│ 2│ Daily Workload
└──┘ 206,250 ÷ 20 hari
     10,312.50 menit/hari

┌──┐
│ 3│ Productive Minutes per Agent
└──┘ 8.00 jam × 60 mnt × 85% occ
     408 mnt/agent/hari

┌──┐
│ 4│ Raw FTE
└──┘ 10,312.50 ÷ 408
     25.27 agent
     note: "CR lebih tinggi = kontak lebih banyak = Raw FTE naik"

┌──┐ ← RED BORDER + RED FILLED CIRCLE
│ 5│ FTE Required (incl. Shrinkage)   ← HIGHLIGHTED
└──┘ 25.27 ÷ (1 − 20%)
     31.59 → 32 agent   ← large red result
```

---

## SLIDE 12 — Disposition Mode: The Sync Workflow

**Headline:** Disposition → Simple: One-Click Bridge

**[VISUAL]** Three-panel flow:

**Panel 1: Fill Disposition data**
```
📋 DISPOSITION    100% ✓
CR: 30.0%   wAHT: 1.54m

✓ Connected
  Success Call  5%   8.0m
  Callback      8%   3.0m
  …

✗ Not Connected
  No Answer    25%   0.5m
  Busy         10%   0.3m
  …
```

**Panel 2: Sync banner appears**
```
🔄 Hasil Disposition siap di-sync ke Simple Mode
AHT Connected 1.85 mnt · Contact Rate 30.0%
[ → Sync ke Simple Mode ]
```

**Panel 3: Simple Mode with synced values (🔄 icons)**
```
⚡ PRODUCTIVITY      Auto CR+AHT → Simple ▼
AHT:     [1.85] mnt/kontak  🔄
CR Aktual: ██████░░  30.0%  🔄
CR Target: ███████░  33.0%  (auto +10%)
```

> `🔄` indicator shows which fields were auto-populated from Disposition Mode

**Why AHT differs:** Sync uses `connectedOnlyAht` (1.85 mnt), NOT `weightedAhtPerAttempt` (1.54 mnt).
Simple Mode adds 0.5 min for failed dials separately — using weighted AHT would double-count not-connected time.

---

## SLIDE 13 — Common Errors: Exact Field Reference

**Headline:** The 7 Most Common Mistakes — With Screen Locations

| # | What you see | Where to look | The fix |
|---|---|---|---|
| 1 | FTE result is tiny (e.g. 0.5) | `Target AHT` row | Unit is always `menit` — check you didn't enter seconds |
| 2 | FTE is extremely large | `Target SLA / FRT` value | For Email, unit is `jam (TAT)` — not detik |
| 3 | Disposition badge shows `93% ≠100%` | `📋 DISPOSITION` accordion header | Recalculate rates until badge shows `100% ✓` |
| 4 | Gap column shows `—` | `Total HC Existing` row | Enter current headcount; default is `0` |
| 5 | Peak HC seems wrong for industry | `Distribusi Traffic Harian` row | Switch from default to the correct industry preset |
| 6 | Shrinkage > 40% | `Target Shrinkage` slider | Audit components — training vs leave vs breaks |
| 7 | Workforce badge shows `⚠ Melebihi!` | `👥 WORKFORCE` accordion badge | Weekly hours × workdays exceeds Ps.77 UU 13/2003 limit |

---

## SLIDE 14 — Export Paths: Full Reference

**Headline:** Three Ways to Export — Know Which to Use

**[VISUAL]** Three export flow diagrams:

**Export 1 — `.xlsm` with live Erlang C formula:**
```
ErlangCExportPanel (collapsible, green accent)
  ↓ Configure: Channel · Interval · Jam Ops · AHT · SL · Threshold · Shrinkage
  ↓ Preview: =HC_ErlangC(B12, $B$3, $B$4, $B$5, $B$6, $B$7)
  ↓ Click: "Download HC_ErlangC_Phone_(Voice).xlsm"
  
Result: Excel with N interval rows · All HC auto-calculated · 3 sheets
Use for: Client self-service · Ongoing volume tracking
```

**Export 2 — Per-channel XLS (multi-month):**
```
Multi-month result table (per channel card)
  ↓ Click: "↓ Export XLS" (green button, top-right of table)
  
Result: Channel-specific workbook
Use for: Monthly HC planning · Finance approval
```

**Export 3 — Scenario comparison:**
```
Outbound right panel
  ↓ Click: "⚡ Save Scenario" (saves current config)
  ↓ Compare in .ofc-cmp table
  ↓ Export all scenarios
  
Use for: Client proposal · What-if analysis
```

---

## SLIDE 15 — Practical Exercise Sheet

**Headline:** Lab — Work Through These Scenarios

**Exercise A — Inbound Multi-Channel (30 min)**
```
Client: Banking. Configure Voice & Digital FTE (SLA Based mode)

Channel     Volume/Month  AHT    SLA Target    Concurrent
Phone       18,000        6 mnt  80%/20 detik   1×
Live Chat    5,000        12 mnt 80%/60 detik   3×
Email        3,000        15 mnt 80%/24 jam      5×

Ops: Mon–Sat 08:00–20:00 · Distribution: 🏦 Perbankan & Keuangan
Work Pattern: 5x2 · Shrinkage: 28% · Occupancy: 75–85%
Existing HC: Phone=32, Chat=8, Email=5

Deliverable: Screenshot of multi-month table · Rec HC + Gap all channels
```

**Exercise B — Outbound Collection (20 min)**
```
Campaign: Collection Q2
Volume: 60,000 accounts · 22 completion days · Tipe: 💳 Collection

In Simple Mode: Use defaults → Calculate → Note FTE for Base + Target
In Disposition Mode: Use data below →

Connected:  Success 12%, Callback 8%, Not Success 6%, Reject 4%
Not Conn:   No Answer 30%, Busy 15%, Mailbox 12%, Invalid 6%,
            Not Active 5%, Can't Locate 4%, Moved 3%

Deliverable: Compare Simple vs Disposition FTE · Use Sync → Simple
```

---

## SLIDE 16 — Summary: Complete Field Map

**Headline:** Every Input → Every Output — At a Glance

**[VISUAL]** Two-column table: Input → Output relationship

| Input Field (exact label) | Directly drives |
|---|---|
| `Total Volume` | Traffic A, Avg/Jam, all HC outputs |
| `Distribusi Traffic Harian` preset | Peak A, Slots, Rec HC (peak month) |
| `Target AHT` | Traffic A, Workload, all FTE |
| `Target SLA / FRT` value+unit | Erlang C minimum agents |
| `Concurrent` | Slots ÷ Concurrent = Raw Agt |
| `Target Shrinkage` % | Incl Shrink, Final Agents, Rec HC |
| `Target Occupancy` min/max | Workload model FTE constraint |
| `Target Attrition` % | Long-term HC planning (display only) |
| `Total HC Existing` | Gap column |
| `Libnas ✎` (inline edit) | Hari Efektif/Agen → Roster Factor → Rec HC |
| `Cuti ✎` (inline edit) | Same as above |
| `Work Pattern (Pola Kerja)` | Working hours/day → FTE/Hari |
| `Operational Hours` per day | Ops Days/Month, Avg/Jam, Opsj/hari |
| `Campaign Tanggal Kembar` | Peak day Traffic A multiplier |

---

## SLIDE 17 — Exercises: Answers & Debrief

*[Facilitator slide — reveal after exercises complete]*

**Exercise A Expected Output:**
- Voice: Rec HC ≈ 42–48 depending on distribution peak
- Live Chat: Rec HC ≈ 9–12 (concurrent reduces requirement)
- Email: Rec HC ≈ 4–6 (workload model, no queuing)
- Gap: compare each vs Existing HC

**Exercise B Expected Output:**
- Simple Mode FTE ≈ 38–42
- Disposition Mode FTE ≈ 30–35 (lower because weighted AHT correctly captures low not-connected AHT)
- Key learning: Disposition Mode prevents over-staffing when most dials are quick non-contacts

**Common errors found in exercises:**
- AHT entered as seconds → FTE is 1/60th of correct value
- Forgetting to expand accordion → Tipe defaults not reviewed
- Disposition rates not summing to 100% → badge shows red

---

## SLIDE 18 — Competency Sign-Off

**Headline:** Before You Sign Off — Check Each Item

**[VISUAL]** Checklist — each item references the exact UI element:

```
Voice & Digital FTE
[ ] Can navigate: Workforce Module › FTE Calculator › Voice & Digital FTE
[ ] Mode switcher: switches between SLA Based and PPH correctly
[ ] Channel tabs: enables Phone, Email, Live Chat, WhatsApp, Social independently
[ ] Operational Hours: configures per-day with correct start/end and is24h toggle
[ ] Target SLA / FRT: enters correct unit (detik vs jam) per channel type
[ ] Concurrent: sets correct value per channel (Phone=1, Chat≥2)
[ ] Distribusi Traffic Harian: selects industry preset; reads ⚡ badge
[ ] Total Volume: uploads CSV or enters manual monthly values
[ ] Output table: reads Rec HC, Gap, Proj SL, Occupancy correctly
[ ] Libnas/Cuti: edits inline in multi-month table
[ ] Export XLS: generates per-channel workbook
[ ] Export XLSM: generates live Erlang C formula workbook

Outbound FTE
[ ] Campaign accordion: fills Nama, Tipe (with auto-defaults), Volume, Selesai
[ ] Productivity: sets AHT, Attempt, CR sliders; reads Gap + Saran hints
[ ] Workforce: selects pola kerja; reads Jam/hari auto value
[ ] Simple Mode: reads dual hero cards; reads formula steps 1a–5
[ ] Disposition accordion: fills all 14 disposition rates + AHTs; badge shows 100% ✓
[ ] Disposition Mode: reads wAHT, CR Derived, Hero card, Breakdown table
[ ] Sync: uses "→ Sync ke Simple Mode" button; confirms 🔄 indicators
[ ] Save Scenario: saves and compares multiple configurations
[ ] Can explain: why Disposition AHT ≠ Weighted AHT for sync
[ ] Can explain: formula step 1b (why 0.5 mnt for failed dials is not zero)
```

---

## Design Notes — Both Decks

### Colour Palette (exact from source code)
| Usage | Hex | Where used |
|---|---|---|
| Primary red (active-red) | `#D1102B` | Rec HC, active buttons, highlights |
| Dark red | `#991b1b` | Outbound hero gradient end |
| Deeper red | `#7f1d1d` | Outbound hero gradient start |
| Blue accent | `#1d4ed8` | Disposition mode, sync banner |
| Green accent | `#15803d` | Connected dispositions, positive gap |
| Amber accent | `#b45309` | Warnings, shrinkage |
| Purple | `#7c3aed` | FTE/Hari metric tile |
| Blue (channel) | `#0369a1` | Social Media channel |
| Gray border | `#e5e7eb` | Card borders |
| Light background | `#f4f4f5` | Page background |

### Typography (exact from source code)
| Font | Usage |
|---|---|
| **Syne** (700/800) | Large FTE numbers in hero cards (64px) |
| **JetBrains Mono** | Formulas, numbers, badges, metric values |
| **Manrope** | All body text, labels, buttons |
| **Inter** | Internal panel text, descriptions |

### Layout Patterns
- All cards: `border-radius: 14–18px` · `box-shadow: 0 1px 4px rgba(0,0,0,.05)`
- Hero cards: `border-radius: 18px` · `padding: 24px 28px`
- Left panel: `width: 300px` · `border-right: 1px solid #e5e7eb`
- Accordion headers: `padding: 10px 14px` · hover: `background: #fef2f2`
- Red gradient button: `linear-gradient(135deg, #7f1d1d, #b91c1c)`

### Icon Reference (from code)
- Phone (voice): custom `SvgPhone` component (Lucide style)
- Email: custom `SvgEmail`
- Live Chat: custom `SvgLiveChat` (speech bubble + 3 dots)
- WhatsApp: custom `SvgWhatsApp`
- Social Media: custom `SvgSocMed` (three nodes connected)
- Page icons: Lucide React (`Phone`, `PhoneOutgoing`, `Clock`, `TrendingUp`, `Shield`, `BookOpen`, `DollarSign`)
