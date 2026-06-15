# FTE Calculator — User Guide

**Application:** TransForce Workforce Management Platform
**Module:** FTE Calculator
**Version:** 1.0
**Audience:** Workforce Management Team · Operations Team · Clients
**Last Updated:** June 2026

---

## Table of Contents

1. [Overview](#1-overview)
2. [Navigation](#2-navigation)
3. [Voice & Digital FTE Calculator](#3-voice--digital-fte-calculator)
   - 3.1 [Purpose](#31-purpose)
   - 3.2 [Calculation Modes](#32-calculation-modes)
   - 3.3 [Channel Configuration](#33-channel-configuration)
   - 3.4 [Volume Input](#34-volume-input)
   - 3.5 [Traffic Distribution](#35-traffic-distribution)
   - 3.6 [Input Field Reference](#36-input-field-reference)
   - 3.7 [Outputs](#37-outputs)
   - 3.8 [Step-by-Step Usage](#38-step-by-step-usage)
   - 3.9 [Export to Excel](#39-export-to-excel)
4. [Outbound FTE Calculator](#4-outbound-fte-calculator)
   - 4.1 [Purpose](#41-purpose)
   - 4.2 [Calculation Modes](#42-calculation-modes)
   - 4.3 [Input Field Reference](#43-input-field-reference)
   - 4.4 [Outputs](#44-outputs)
   - 4.5 [Step-by-Step Usage — Simple Mode](#45-step-by-step-usage--simple-mode)
   - 4.6 [Step-by-Step Usage — Disposition Mode](#46-step-by-step-usage--disposition-mode)
   - 4.7 [Scenario Comparison](#47-scenario-comparison)
5. [Formulas Reference](#5-formulas-reference)
6. [Glossary](#6-glossary)
7. [Frequently Asked Questions](#7-frequently-asked-questions)

---

## 1. Overview

The **FTE Calculator** module helps Workforce Management (WFM) analysts and Operations Managers determine the exact number of full-time equivalent (FTE) agents required to handle a forecasted contact volume while meeting defined service levels and productivity targets.

The module contains two distinct calculators:

| Calculator | Best For |
|---|---|
| **Voice & Digital FTE** | Inbound contact centres handling calls, email, live chat, WhatsApp, and social media |
| **Outbound FTE** | Outbound campaigns such as collections, telemarketing, telesales, surveys, and reminders |

Both calculators produce staffing recommendations that account for:
- Agent productivity (AHT, occupancy)
- Workforce absenteeism (shrinkage)
- Service level targets (SLA)
- Work schedule patterns

---

## 2. Navigation

From the main sidebar, follow this path:

```
Workforce Module
  └── FTE Calculator
        ├── Voice & Digital FTE
        └── Outbound FTE
```

**Voice & Digital FTE** offers two sub-modes accessible via a toggle at the top of the page:
- **SLA Based** — Erlang C model (recommended for phone and chat channels)
- **PPH** — Workload / Price-Per-Hour model (simpler, used for email and async channels)

**Outbound FTE** offers two sub-modes accessible via a toggle:
- **Simple** — Direct workload calculation using contact rate and AHT
- **Disposition** — Advanced mode using per-outcome AHT and distribution rates

---

## 3. Voice & Digital FTE Calculator

### 3.1 Purpose

Calculates the number of agents (headcount) required per channel per month to handle forecasted inbound contact volumes while achieving a defined Service Level Agreement (SLA), given operating hours, handling time, occupancy constraints, and shrinkage.

Use this calculator when:
- Onboarding a new inbound client
- Re-forecasting headcount for an existing campaign
- Presenting staffing proposals to clients
- Preparing shift design inputs

### 3.2 Calculation Modes

#### SLA-Based (Erlang C)

The industry-standard queuing theory model. It calculates the minimum number of agents needed so that a defined percentage of contacts are answered within a target wait time.

**When to use:** Phone (voice), Live Chat, WhatsApp — any channel where contacts queue and wait for an available agent.

#### PPH (Workload / Price-Per-Hour)

A simpler workload-division model. It divides total contact handling workload by available productive hours per agent.

**When to use:** Email, Social Media, or any asynchronous channel where contacts do not queue in real time.

### 3.3 Channel Configuration

The calculator supports **five inbound channels**, each configured independently:

| Icon | Channel | Notes |
|---|---|---|
| Phone | Voice calls | Supports Erlang C SLA model |
| Email | Email tickets | Best with PPH / workload model |
| Live Chat | Real-time chat | Supports concurrent sessions per agent |
| WhatsApp | WhatsApp messages | Supports concurrent sessions per agent |
| Social Media | Social posts/DMs | Best with PPH / workload model |

Each active channel has its own tab in the interface. Only enable the channels relevant to the campaign.

### 3.4 Volume Input

Volume (number of contacts per month) can be entered in two ways:

#### Option A — Manual Entry
Enter the expected volume for each month directly into the monthly grid. Suitable when volume data is already summarised.

#### Option B — CSV Upload
Upload a CSV file containing historical or forecasted contact volumes. The system parses the file and maps data to the monthly grid automatically.

**CSV Format Requirements:**
- One row per day or per month
- Date column + volume column as minimum
- System auto-detects column headers

### 3.5 Traffic Distribution

Traffic distribution defines how contact volume is spread across operating hours within a day. This is critical for Erlang C calculations because peak hours determine staffing.

**Available Presets:**

| Industry | Peak Pattern | Peak Multiplier |
|---|---|---|
| Banking | Double hump (10–12, 14–16) | 1.30× |
| Telco | Afternoon (16–18) | 1.20× |
| Retail | Midday (11–15), weekend heavy | 1.45× |
| Healthcare | Morning sharp (08–10) | 1.40× |
| Insurance | Bimodal (10–12, 14–17) | 1.25× |
| Government | Morning only (08–10) | 1.50× |
| Collection | Afternoon–Evening (14–17) | 1.15× |
| Logistics | Distributed (10–15) | 1.25× |
| Custom | User-defined | — |

Select **Custom** to manually define hourly percentage distribution (must sum to 100%).

#### Campaign Date Spikes (Tanggal Kembar)

For campaigns with known spike dates (e.g., double-date promotions), the system applies volume multipliers automatically:

| Date | Multiplier |
|---|---|
| 1/1, 2/2, 3/3 | ×2.0 – ×2.5 |
| 5/5, 6/6, 7/7 | ×3.0 – ×3.5 |
| 10/10 | ×4.0× |
| 11/11 | ×5.0 (highest) |
| 12/12 | ×4.5× |

### 3.6 Input Field Reference

#### Operating Hours

| Field | Description | Example |
|---|---|---|
| Day of Week | Enable/disable each day of operation | Mon–Fri enabled |
| Is 24h | Mark as 24-hour operation | Toggle on/off |
| Start Time | Operating start time | 08:00 |
| End Time | Operating end time | 17:00 |

#### Work Pattern

| Field | Description | Options |
|---|---|---|
| Work Pattern | Agent roster schedule | 5×2, 6×1, 4×2, Custom |
| Weekly Hours | Total paid hours per week | Default: 40 hrs |
| Custom Work Days | Days per week for custom pattern | 1–7 |

#### Service Level (SLA)

| Field | Description | Example |
|---|---|---|
| SLA % | Percentage of contacts answered within target | 80% |
| SLA Target Value | The threshold time value | 20 |
| SLA Unit | Unit of the threshold | Seconds / Minutes |

> **Example:** SLA = 80% / 20 sec means 80% of calls must be answered within 20 seconds.

#### Handling Time (AHT)

| Field | Description | Example |
|---|---|---|
| AHT Value | Average Handling Time per contact | 5 |
| AHT Unit | Unit of AHT | Minutes / Seconds |

> AHT includes talk time + hold time + after-call work (ACW).

#### Concurrent Sessions (Chat/WhatsApp only)

| Field | Description | Example |
|---|---|---|
| Concurrent | Number of simultaneous sessions one agent can handle | 2 |

#### Capacity & Absenteeism

| Field | Description | Typical Range |
|---|---|---|
| Shrinkage % | % of time agents are unavailable (leave, break, training) | 20–35% |
| Min Occupancy % | Minimum acceptable agent utilisation | 70–75% |
| Max Occupancy % | Maximum acceptable agent utilisation | 85–90% |
| Attrition % | Annual agent turnover rate | 15–30% |

#### Headcount Reference

| Field | Description |
|---|---|
| Existing HC | Current number of agents already deployed on this campaign |

This field is used to calculate the **headcount gap** (required FTE minus existing HC = hiring need).

### 3.7 Outputs

After calculation, the system produces results per channel per month:

| Output | Description |
|---|---|
| **Required FTE (Gross)** | Raw agents needed before shrinkage |
| **Required FTE (Net)** | Final agents needed after applying shrinkage |
| **Existing HC** | Current deployed headcount |
| **Gap / Surplus** | Difference: positive = need to hire, negative = surplus |
| **Peak Hour Agents** | Agents required during the busiest hour of the day |
| **Service Level Achieved** | Projected SLA % at calculated headcount |
| **Occupancy** | Agent utilisation at calculated headcount |
| **Monthly Summary Table** | Month-by-month FTE requirements for the full planning period |

### 3.8 Step-by-Step Usage

**Step 1 — Select Calculation Mode**
At the top of the page, choose **SLA Based** or **PPH** based on the channel type.

**Step 2 — Select Active Channels**
Click on each channel tab (Phone, Email, Live Chat, WhatsApp, Social Media) and enable only those relevant to the campaign.

**Step 3 — Configure Operating Hours**
For each active channel, set the days of operation and the start/end times. Toggle Is 24h for round-the-clock operations.

**Step 4 — Set Work Pattern**
Choose the agent roster type (5×2 is standard for most operations). Set weekly hours if non-standard.

**Step 5 — Enter SLA Target**
Set the SLA percentage and time threshold. Use client contractual SLA values.

**Step 6 — Enter AHT**
Input the Average Handling Time. Use historical data or client-agreed benchmarks.

**Step 7 — Set Shrinkage and Occupancy**
Enter shrinkage percentage (include planned leave, training, breaks). Set max occupancy to avoid agent burnout.

**Step 8 — Enter Volume Forecast**
Either type monthly volumes into the grid manually, or upload a CSV file with historical data.

**Step 9 — Select Traffic Distribution**
Choose the industry preset that matches the client's business type, or configure a custom hourly split.

**Step 10 — Calculate**
Click the **Calculate** button. Results appear in the output panel below.

**Step 11 — Review and Adjust**
Review the monthly FTE table and peak-hour agents. If the gap is unexpectedly high, revisit shrinkage or occupancy settings.

**Step 12 — Export**
Click **Export to Excel** to download a formatted spreadsheet with all inputs, calculations, and results for client delivery or internal records.

### 3.9 Export to Excel

The export generates a multi-sheet Excel workbook containing:
- **Summary Sheet** — Monthly FTE requirements per channel
- **Input Sheet** — All parameters used in the calculation
- **Calculation Sheet** — Intermediate Erlang C results per hour per month
- **Gap Analysis** — Required vs existing HC with hiring recommendations

---

## 4. Outbound FTE Calculator

### 4.1 Purpose

Calculates the number of agents required to complete a defined outbound contact volume within a set timeframe, accounting for dial attempts, contact rates, handling time, occupancy, and shrinkage.

Use this calculator when:
- Scoping a new outbound campaign (collections, telesales, surveys, etc.)
- Determining the ramp-up schedule for a campaign
- Presenting staffing proposals for outbound services
- Comparing different dialling strategies (attempts vs. contact rate)

### 4.2 Calculation Modes

#### Simple Mode

Calculates FTE based on aggregate campaign parameters: total volume, average AHT, contact rate, and number of dial attempts.

**Best for:** Initial estimates, quick proposals, campaigns where per-outcome AHT is not yet available.

#### Disposition Mode

Calculates FTE using detailed outcome-level data. Each call disposition (e.g., Success, Callback, No Answer, Busy) is assigned its own handling time and distribution rate.

**Best for:** Running campaigns with historical data, where different outcomes have significantly different handling times.

### 4.3 Input Field Reference

#### Campaign Information

| Field | Description | Options / Example |
|---|---|---|
| Campaign Name | Identifier for the campaign | "Q3 Collections Drive" |
| Campaign Type | Business type — applies recommended defaults | Collection, Telemarketing, Telesales, Survey, Reminder, Verification, Retention |

Selecting a Campaign Type auto-populates recommended defaults for AHT, attempts, contact rate, occupancy, and shrinkage.

#### Volume & Timeline

| Field | Description | Example |
|---|---|---|
| Forecast Volume | Total number of accounts/contacts to reach | 50,000 |
| Completion Days | Number of working days to complete the campaign | 20 |

#### Productivity Parameters

| Field | Description | Typical Range |
|---|---|---|
| AHT (minutes) | Average Handling Time per connected call | 3–12 minutes |
| Dial Attempts | Number of dial attempts per account | 2–5 |
| Actual Contact Rate % | Historical contact rate achieved | 15–50% |
| Target Contact Rate % | Desired contact rate for this campaign | 20–60% |
| Occupancy % | Agent utilisation target | 75–90% |
| Shrinkage % | Agent unavailability (breaks, training, leave) | 18–30% |

#### Work Pattern

| Field | Description | Options |
|---|---|---|
| Work Pattern | Agent roster schedule | 5×2, 6×1, 4×2, Custom |
| Weekly Hours | Total paid hours per week | Default: 40 hrs |
| Custom Work Days | Days per week (for custom pattern) | 1–7 |

#### Disposition Mode — Additional Fields

In Disposition Mode, each call outcome is listed in two groups:

**Connected Dispositions:**

| Disposition | Meaning |
|---|---|
| Success Call | Account reached and objective achieved |
| Callback | Account agreed to call back at a later time |
| Not Success | Account reached but objective not achieved |
| Reject | Account reached but declined |
| Reschedule | Agent rescheduled the contact |
| Wrong Number | Connected but incorrect person |

**Not Connected Dispositions:**

| Disposition | Meaning |
|---|---|
| Busy | Line busy |
| Can't Be Located | Number not found |
| Invalid | Number is invalid |
| Mailbox | Reached voicemail |
| Moved | Account has relocated |
| No Answer | No response |
| Not Active | Number not active |
| Reject (NC) | Network-level reject |

For each disposition, enter:
- **Rate %** — Percentage of all dials resulting in this outcome (all rates must sum to 100%)
- **AHT (min)** — Average handling time when this outcome occurs

### 4.4 Outputs

#### Simple Mode Outputs

| Output | Description |
|---|---|
| **Total Dials** | Forecast Volume × Dial Attempts |
| **Connected Calls** | Total Dials × Contact Rate % |
| **Failed Dials** | Total Dials × (1 − Contact Rate %) |
| **Total Workload (min)** | (Connected × AHT) + (Failed × 0.5 min) |
| **Daily Workload (min)** | Total Workload ÷ Completion Days |
| **Productive Minutes/Agent/Day** | Daily Hours × 60 × Occupancy % |
| **Raw FTE** | Daily Workload ÷ Productive Minutes |
| **Final FTE (with shrinkage)** | ⌈ Raw FTE ÷ (1 − Shrinkage %) ⌉ |

#### Disposition Mode Outputs

| Output | Description |
|---|---|
| **Weighted AHT** | Σ(Disposition Rate × AHT) ÷ 100 |
| **Derived Contact Rate** | Sum of all Connected disposition rates |
| **Final FTE** | Calculated using weighted AHT and derived contact rate |

#### Scenario Outputs

The calculator automatically generates three scenarios for comparison:

| Scenario | Description |
|---|---|
| **Base Case** | FTE at actual contact rate and current attempts |
| **Target Case** | FTE if target contact rate is achieved |
| **Optimised Attempts** | Recommended dial attempts to achieve target CR |

### 4.5 Step-by-Step Usage — Simple Mode

**Step 1 — Enter Campaign Name**
Type a name to identify this calculation (used in exports and saved scenarios).

**Step 2 — Select Campaign Type**
Choose the type from the dropdown. Defaults are applied automatically; review and adjust as needed.

**Step 3 — Enter Forecast Volume**
Input the total number of accounts to be dialled during the campaign.

**Step 4 — Set Completion Days**
Enter the number of working days available to complete the campaign.

**Step 5 — Enter AHT**
Input the average handling time per connected call in minutes.

**Step 6 — Set Dial Attempts**
Enter the planned number of dial attempts per account.

**Step 7 — Enter Contact Rates**
Enter both the historical (actual) contact rate and the target contact rate as percentages.

**Step 8 — Set Work Pattern, Occupancy, and Shrinkage**
Configure agent schedule and productivity parameters.

**Step 9 — Calculate**
Click **Calculate**. The result panel displays the three FTE scenarios side by side.

**Step 10 — Compare Scenarios**
Review the Base, Target, and Optimised scenarios. Use the recommended attempts value to inform dialler configuration.

**Step 11 — Save Scenario**
Click **Save Scenario** to store this configuration for future comparison.

**Step 12 — Export**
Export to Excel for client presentation or internal documentation.

### 4.6 Step-by-Step Usage — Disposition Mode

**Step 1–4** — Same as Simple Mode (Campaign info, volume, timeline).

**Step 5 — Switch to Disposition Mode**
Toggle the mode switch to **Disposition**.

**Step 6 — Enter Disposition Rates**
For each disposition category, enter the percentage of dials resulting in that outcome. Rates must sum to 100% across all dispositions.

**Step 7 — Enter AHT per Disposition**
Enter the average handling time for each disposition outcome. Connected calls typically have longer AHT than non-connected.

**Step 8 — Review Derived Metrics**
The system calculates the weighted AHT and derived contact rate from your disposition inputs. Verify these match historical data.

**Step 9 — Calculate**
Click **Calculate** to generate the FTE recommendation.

**Step 10 — Export**
Export the detailed disposition breakdown for records.

### 4.7 Scenario Comparison

The calculator maintains a **Scenarios Panel** that allows side-by-side comparison of multiple saved configurations. Use this to:
- Present best-case vs. worst-case staffing scenarios to clients
- Compare impact of changing contact rates or AHT
- Analyse cost implications of different dialling strategies

---

## 5. Formulas Reference

### Voice & Digital FTE — Erlang C

| Step | Formula |
|---|---|
| Traffic Intensity (A) | `Volume/hour × AHT_seconds ÷ 3600` |
| Erlang B Probability | `B(N,A) = (A × B(N−1, A)) ÷ (N + A × B(N−1, A))` |
| Erlang C Probability | `C(N,A) = B(N,A) ÷ (1 − ρ × (1 − B(N,A)))` |
| Service Level | `SL = 1 − C(N,A) × e^(−(N−A) × t ÷ AHT)` |
| Final HC (with shrinkage) | `⌈ Raw Agents ÷ (1 − Shrinkage%) ⌉` |

### Outbound FTE — Simple Mode

| Step | Formula |
|---|---|
| Total Dials | `Forecast Volume × Dial Attempts` |
| Connected Calls | `Total Dials × (Contact Rate ÷ 100)` |
| Failed Dials | `Total Dials × (1 − Contact Rate ÷ 100)` |
| Total Workload (min) | `(Connected × AHT) + (Failed × 0.5)` |
| Daily Workload (min) | `Total Workload ÷ Completion Days` |
| Productive Min/Agent | `(Weekly Hours ÷ Work Days) × 60 × (Occupancy ÷ 100)` |
| Raw FTE | `Daily Workload ÷ Productive Min/Agent` |
| Final FTE | `⌈ Raw FTE ÷ (1 − Shrinkage ÷ 100) ⌉` |

### Outbound FTE — Disposition Mode

| Step | Formula |
|---|---|
| Weighted AHT | `Σ(Disposition Rate_i × AHT_i) ÷ 100` |
| Derived Contact Rate | `Σ(Connected Disposition Rates)` |
| FTE | Same as Simple Mode using Weighted AHT and Derived CR |

---

## 6. Glossary

| Term | Definition |
|---|---|
| **AHT** | Average Handling Time — total agent time per contact including talk, hold, and after-call work |
| **Contact Rate (CR)** | Percentage of dial attempts that result in a live connection with the target person |
| **Erlang C** | A queuing theory formula calculating the probability of waiting and the agents needed to meet an SLA |
| **FTE** | Full-Time Equivalent — one agent working a full standard schedule |
| **Headcount (HC)** | The actual number of individual agents; FTE × schedule factor |
| **Occupancy** | Percentage of logged-in time an agent spends actively handling contacts |
| **Shrinkage** | Percentage of scheduled time when agents are not available for contacts (leave, breaks, training, meetings) |
| **SLA** | Service Level Agreement — the contractual target, e.g., 80% of calls answered within 20 seconds |
| **Traffic Intensity (A)** | Erlang value representing the volume of work offered to the system (in Erlangs) |
| **Disposition** | The outcome recorded at the end of each outbound dial attempt |
| **Weighted AHT** | The blended AHT calculated by weighting each disposition's AHT by its frequency rate |
| **Tanggal Kembar** | Indonesian term for "twin date" — calendar dates where the day and month match (11/11, 12/12) creating traffic spikes |
| **Work Pattern** | The agent roster schedule format, e.g., 5×2 = 5 days on, 2 days off |

---

## 7. Frequently Asked Questions

**Q: Which mode should I use for Live Chat — SLA Based or PPH?**
A: Use SLA Based (Erlang C) for Live Chat because agents handle chats in real time and contacts experience a queue. Set Concurrent to the number of simultaneous chats each agent handles (typically 2–3).

**Q: My calculated FTE seems very high. What should I check?**
A: Review in order: (1) AHT — ensure it is in minutes, not seconds; (2) Shrinkage — values above 40% are unusually high; (3) Occupancy — values below 60% will inflate FTE significantly; (4) Volume — verify the monthly figures are correct.

**Q: Why does the Outbound calculator have a 0.5-minute factor for failed dials?**
A: Failed dials (no answer, busy, etc.) still consume a small amount of agent and dialler time — typically 20–30 seconds for the dial attempt and disposition wrap. The 0.5-minute constant is an industry standard approximation.

**Q: Can I calculate FTE for multiple channels at the same time?**
A: Yes. In the Voice & Digital FTE calculator, enable all relevant channel tabs. Each channel calculates independently. The summary view shows total required FTE across all channels.

**Q: What does the "Gap" column mean in the output?**
A: Gap = Required FTE − Existing HC. A positive gap means you need to hire additional agents. A negative gap means you have a staffing surplus.

**Q: How do I handle public holidays in my calculation?**
A: Reduce the Completion Days input to exclude public holidays, or use the Kalender Kerja module (under Forecasting & Planning) to define the working calendar first, then import it here.

**Q: Is the Disposition Mode more accurate than Simple Mode?**
A: Yes, when historical disposition data is available. Disposition Mode accounts for the fact that different call outcomes have different handling times, producing a more precise FTE figure than using a single blended AHT.

**Q: Can I save my work and come back later?**
A: Yes. Use the **Save Scenario** function to store the current configuration. Saved scenarios appear in the Scenarios Panel and persist across sessions.
