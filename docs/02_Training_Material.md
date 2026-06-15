# FTE Calculator — Training Material

**Module:** FTE Calculator (Voice & Digital FTE · Outbound FTE)
**Delivery Format:** Instructor-Led / Self-Paced eLearning
**Duration:** ~3 hours total (1.5 hrs per calculator)
**Target Audience:** WFM Analysts, Operations Supervisors, Client Reporting Staff

---

## Training Programme Overview

| Unit | Title | Duration | Audience |
|---|---|---|---|
| Unit 1 | Foundations of FTE Calculation | 30 min | All |
| Unit 2 | Voice & Digital FTE — Core Skills | 60 min | WFM / Ops |
| Unit 3 | Outbound FTE — Core Skills | 60 min | WFM / Ops |
| Unit 4 | Advanced Topics & Client Scenarios | 30 min | Senior WFM |
| Assessment | Knowledge Check & Practical Exercise | 30 min | All |

---

## Unit 1 — Foundations of FTE Calculation

### Learning Objectives

By the end of this unit, trainees will be able to:
- Define FTE and explain why accurate FTE calculation matters
- Identify the key inputs that drive FTE calculations
- Distinguish between inbound and outbound FTE methodologies
- Explain the impact of shrinkage and occupancy on staffing

---

### 1.1 What is FTE?

**Full-Time Equivalent (FTE)** represents one agent working a complete standard work schedule for a defined period.

> **Example:** If a standard schedule is 8 hours/day, 5 days/week, then:
> - 1 FTE = 1 agent working 40 hours per week
> - 0.5 FTE = 1 agent working 20 hours per week
> - 10 FTE = 10 agents each working full-time

FTE is not the same as headcount. Headcount is the raw number of people. FTE accounts for productivity and availability.

---

### 1.2 Why FTE Accuracy Matters

| If FTE is... | The business impact is... |
|---|---|
| **Too low** | Agents overloaded → SLA missed → client penalties → customer dissatisfaction |
| **Too high** | Excess capacity → unnecessary cost → poor financial performance |
| **Accurate** | SLA met → costs controlled → client and customer satisfaction |

---

### 1.3 Core FTE Drivers

Every FTE calculation — inbound or outbound — is driven by four core variables:

```
           VOLUME
         ÷ CAPACITY
         × SHRINKAGE FACTOR
         = FTE REQUIRED
```

**Volume** = How much work must be done (contacts, dials, emails)
**Capacity** = How much work one agent can do per day
**Shrinkage** = How much of scheduled time is lost to non-contact activities

---

### 1.4 Key Concepts — Definitions

#### Average Handling Time (AHT)

The average time an agent spends on each contact, including:
- **Talk Time** — active conversation
- **Hold Time** — customer placed on hold
- **After-Call Work (ACW)** — wrap-up, notes, system updates

> AHT is the single biggest lever on FTE. A 1-minute increase in AHT can require 10–15% more agents.

#### Occupancy

The percentage of logged-in time that an agent spends actively handling contacts.

```
Occupancy = (Contact Handling Time ÷ Total Logged-in Time) × 100
```

| Occupancy | Interpretation |
|---|---|
| < 70% | Agents have significant idle time — overstaffed or low volume |
| 75–85% | Balanced — agents productive but not overloaded |
| > 90% | Agents barely have a break — burnout risk, AHT rises |

#### Shrinkage

The percentage of scheduled working time when agents are NOT available for contacts.

**Shrinkage sources:**
- Planned leave (annual, sick, training)
- Breaks and lunch
- Team meetings
- Coaching sessions
- System downtime

```
Shrinkage Multiplier = 1 ÷ (1 − Shrinkage%)

Example: 25% shrinkage → multiply raw FTE by 1 ÷ 0.75 = 1.33×
```

#### Service Level Agreement (SLA)

The contractual performance target between service provider and client.

Standard expression: **X% of contacts handled within Y seconds**

> Industry standard: **80% / 20 seconds** (80% of calls answered within 20 seconds)

---

### 1.5 Inbound vs. Outbound FTE — Key Differences

| Factor | Inbound | Outbound |
|---|---|---|
| Volume driver | Customer initiates | Company initiates |
| Calculation model | Erlang C (queuing theory) | Workload division |
| Key variable | Traffic intensity per hour | Contact rate per dial |
| SLA measure | Answer speed / abandon rate | Contact rate / right-party contact |
| Variability | High (random arrivals) | More predictable |

---

### Unit 1 — Knowledge Check

1. What does FTE stand for, and how does it differ from headcount?
2. A campaign has a 30% shrinkage rate. If the raw FTE is 20, what is the final FTE required?
3. Why is Erlang C not appropriate for outbound campaigns?
4. An agent logs in for 8 hours and spends 6.4 hours handling contacts. What is their occupancy?

**Answers:**
1. Full-Time Equivalent; FTE measures productive capacity, headcount counts individuals regardless of hours or productivity.
2. 20 ÷ (1 − 0.30) = 20 ÷ 0.70 = **28.6 → 29 FTE**
3. Erlang C models queuing behaviour where customers arrive randomly and wait. Outbound calls are agent-initiated and do not form a queue.
4. (6.4 ÷ 8) × 100 = **80% occupancy**

---

## Unit 2 — Voice & Digital FTE Calculator

### Learning Objectives

By the end of this unit, trainees will be able to:
- Select the correct calculation mode (SLA Based vs PPH)
- Configure all input parameters for each inbound channel
- Interpret Erlang C results and service level projections
- Identify and resolve common input errors
- Export results for client delivery

---

### 2.1 When to Use the Voice & Digital FTE Calculator

Use this calculator for any **inbound** contact centre service, regardless of channel.

**Decision tree for mode selection:**

```
Does the channel have real-time queuing?
    ├── YES → Use SLA Based (Erlang C)
    │         Examples: Phone, Live Chat, WhatsApp
    └── NO  → Use PPH (Workload)
              Examples: Email, Social Media, back-office
```

---

### 2.2 The Erlang C Model — Explained Simply

Erlang C answers the question: **"How many agents do I need so that X% of customers wait less than Y seconds?"**

It works by modelling contact arrivals as a random (Poisson) process and calculating the probability of a customer finding all agents busy (having to wait).

**The three key inputs to Erlang C:**
1. **Traffic Intensity (A)** — how much work is arriving per hour (in Erlangs)
2. **Number of Agents (N)** — what we are solving for
3. **Target Wait Time (t)** — the SLA threshold in seconds

The model finds the minimum N where the service level condition is satisfied.

---

### 2.3 Hands-On Exercise — Inbound Voice Channel

**Scenario:**
> A banking client wants to staff their customer service line.
> - Volume: 15,000 calls/month
> - Operating hours: Mon–Fri, 08:00–17:00
> - AHT: 4 minutes
> - SLA: 80% answered within 20 seconds
> - Shrinkage: 25%
> - Max occupancy: 85%
> - Work pattern: 5×2

**Step-by-step walkthrough:**

1. Navigate to **FTE Calculator → Voice & Digital FTE**
2. Select **SLA Based** mode
3. Enable the **Phone** channel tab
4. Set Operating Hours: Mon–Fri, 08:00–17:00
5. Set Work Pattern: **5×2**
6. Set SLA: **80% / 20 seconds**
7. Set AHT: **4 minutes**
8. Set Shrinkage: **25%**, Max Occupancy: **85%**
9. Enter Volume: 15,000 for the relevant month
10. Select Traffic Distribution: **Banking**
11. Click **Calculate**

**Expected output discussion:**
- The system calculates peak-hour volume using the banking profile (double hump at 10–12 and 14–16)
- Erlang C determines agents needed to handle peak traffic at 80/20 SLA
- Final HC adds shrinkage buffer on top of the raw requirement

---

### 2.4 Reading the Output Table

| Column | Meaning | Action |
|---|---|---|
| Month | Planning period | Ensure full campaign duration is covered |
| Required FTE (Gross) | Agents needed without shrinkage | Technical minimum |
| Required FTE (Net) | Agents needed with shrinkage | **Use this for hiring decisions** |
| Existing HC | Currently deployed agents | From current roster |
| Gap | Net FTE − Existing HC | Positive = hire, negative = surplus |
| Peak Hour | Busiest hour agent requirement | Use for intraday scheduling |
| SL Achieved | Projected SLA at net FTE | Must meet client contract |
| Occupancy | Utilisation at net FTE | Should be within target range |

---

### 2.5 Common Mistakes and How to Avoid Them

| Mistake | Symptom | Correction |
|---|---|---|
| AHT entered in seconds instead of minutes | FTE result is 60× too small | Check the AHT unit dropdown — ensure it matches your data |
| SLA target too tight | FTE result is extremely high | Verify SLA with client contract; 80/20s is standard |
| Shrinkage above 40% | Inflated FTE | Audit shrinkage components; split planned vs. unplanned |
| Wrong traffic distribution | Peak staff level misaligns with reality | Ask client for intraday call pattern data |
| Existing HC field empty | No gap/surplus shown | Always populate with current roster count |

---

### 2.6 Multi-Channel Configuration

When a client uses multiple channels:
1. Enable all relevant channel tabs
2. Configure each channel independently — they may have different SLAs, AHTs, and volumes
3. Review the **Total FTE Summary** which aggregates all channels
4. Note: For chat/WhatsApp, set the Concurrent value. An agent handling 3 simultaneous chats is equivalent to 3× the throughput.

---

### Unit 2 — Practical Exercise

**Task:** A telecom client runs the following inbound services:

| Channel | Volume/Month | AHT | SLA |
|---|---|---|---|
| Voice | 22,000 | 5.5 min | 80% / 20 sec |
| Live Chat | 8,000 | 7 min | 90% / 30 sec |
| Email | 4,000 | 12 min | 95% / 4 hours |

- Shrinkage: 28% (all channels)
- Max Occupancy: 85% (voice/chat), 80% (email)
- Work Pattern: 5×2, operating Mon–Sat 07:00–22:00
- Concurrent chats per agent: 2

Configure the calculator for all three channels and document:
1. Required FTE per channel per month
2. Peak-hour agents for Voice
3. Total blended FTE across all channels

---

## Unit 3 — Outbound FTE Calculator

### Learning Objectives

By the end of this unit, trainees will be able to:
- Apply the correct outbound FTE formula for a given campaign type
- Configure Simple Mode inputs accurately
- Build a Disposition Mode setup from historical data
- Interpret and present the three-scenario comparison output
- Use the Suggest Attempts feature to optimise contact rate

---

### 3.1 The Outbound FTE Formula

```
FTE = ⌈ Daily Workload ÷ Productive Minutes per Agent ⌉ × Shrinkage Factor

Where:
  Daily Workload     = Total campaign workload ÷ Completion Days
  Total Workload     = (Connected Calls × AHT) + (Failed Dials × 0.5 min)
  Connected Calls    = Total Dials × Contact Rate
  Total Dials        = Forecast Volume × Dial Attempts
  Productive Min     = (Weekly Hours ÷ Work Days) × 60 × Occupancy
```

---

### 3.2 Campaign Type Defaults

When you select a Campaign Type, the following benchmarks are applied:

| Campaign Type | AHT (min) | Attempts | Contact Rate | Occupancy | Shrinkage |
|---|---|---|---|---|---|
| Collection | 4 | 3 | 20–30% | 85% | 20% |
| Telemarketing | 6 | 4 | 25–35% | 80% | 25% |
| Telesales | 8 | 3 | 30–40% | 82% | 22% |
| Survey | 12 | 5 | 35–50% | 75% | 20% |
| Reminder | 3 | 2 | 40–60% | 88% | 18% |
| Verification | 5 | 2 | 45–65% | 85% | 20% |
| Retention | 9 | 3 | 30–45% | 80% | 22% |

> **Note:** These are starting benchmarks. Always replace with client-specific historical data when available.

---

### 3.3 Understanding the Three Scenarios

The calculator always produces three staffing scenarios:

#### Scenario 1 — Base Case

Uses actual (historical) contact rate and current dial attempts. This represents the current state of the campaign.

#### Scenario 2 — Target Case

Uses the target contact rate with the same dial attempts. Shows FTE if the campaign achieves the desired contact rate improvement.

#### Scenario 3 — Optimised Attempts

Uses the Suggest Attempts algorithm to calculate how many dial attempts are needed to achieve the target contact rate. FTE is then recalculated at the optimised attempt count.

**Reading the scenarios:**

| Scenario | Higher/Lower FTE | Interpretation |
|---|---|---|
| Base | Baseline | Current state; use for present headcount |
| Target | Usually lower | Fewer calls needed per account if contact rate improves |
| Optimised | Varies | May need more attempts but each account takes fewer tries |

---

### 3.4 Hands-On Exercise — Collection Campaign

**Scenario:**
> A financial services client needs to work through 50,000 overdue accounts in 20 working days.
> - AHT: 4 minutes
> - Dial attempts: 3
> - Historical contact rate: 22%
> - Target contact rate: 30%
> - Occupancy: 85%
> - Shrinkage: 20%
> - Work pattern: 5×2

**Work through the calculation manually first:**

1. Total Dials = 50,000 × 3 = **150,000 dials**
2. Connected Calls = 150,000 × 22% = **33,000**
3. Failed Dials = 150,000 − 33,000 = **117,000**
4. Total Workload = (33,000 × 4) + (117,000 × 0.5) = 132,000 + 58,500 = **190,500 min**
5. Daily Workload = 190,500 ÷ 20 = **9,525 min/day**
6. Productive Min/Agent = (40 ÷ 5) × 60 × 85% = 8 × 60 × 0.85 = **408 min**
7. Raw FTE = 9,525 ÷ 408 = **23.3**
8. Final FTE = ⌈23.3 ÷ (1 − 0.20)⌉ = ⌈23.3 ÷ 0.80⌉ = ⌈29.2⌉ = **30 FTE**

Now enter these values into the calculator and verify the result matches.

---

### 3.5 Disposition Mode — Setup Guide

**When to use Disposition Mode:**
- The campaign has been running for at least 2–4 weeks
- Historical dialler reports are available showing disposition breakdown
- Different outcomes have noticeably different AHTs (e.g., success calls take 6 min, no-answers take 0.3 min)

**Setup steps:**

1. Switch to Disposition Mode
2. Pull the dialler report for the last 4 weeks
3. Calculate each disposition as a % of total dials
4. Calculate average handle time for each connected disposition
5. Enter rates and AHTs into the disposition grid
6. Verify: total rates sum to 100%
7. Verify: derived contact rate matches historical data

**Sample disposition data for a collection campaign:**

| Disposition | Category | Rate % | AHT (min) |
|---|---|---|---|
| Success Call | Connected | 15% | 5.5 |
| Callback | Connected | 5% | 3.0 |
| Not Success | Connected | 8% | 4.0 |
| Wrong Number | Connected | 2% | 1.5 |
| No Answer | Not Connected | 35% | 0.3 |
| Busy | Not Connected | 15% | 0.2 |
| Mailbox | Not Connected | 12% | 0.5 |
| Invalid | Not Connected | 8% | 0.2 |
| **Total** | | **100%** | |

Weighted AHT = (15×5.5 + 5×3.0 + 8×4.0 + 2×1.5 + 35×0.3 + 15×0.2 + 12×0.5 + 8×0.2) ÷ 100
= (82.5 + 15 + 32 + 3 + 10.5 + 3 + 6 + 1.6) ÷ 100
= **153.6 ÷ 100 = 1.536 minutes weighted AHT**

---

### Unit 3 — Practical Exercise

**Task:** A telemarketing client has provided the following data:

- Campaign volume: 30,000 accounts
- Completion target: 15 working days
- Campaign Type: Telemarketing
- Historical dialler report for last 3 weeks:
  - Success: 18%, AHT 7 min
  - Callback: 8%, AHT 4 min
  - Reject: 12%, AHT 2 min
  - No Answer: 32%, AHT 0.3 min
  - Busy: 16%, AHT 0.2 min
  - Mailbox: 14%, AHT 0.4 min

Using **Disposition Mode**, calculate the required FTE.

Then: What FTE would Simple Mode give using a blended AHT? Compare and explain the difference.

---

## Unit 4 — Advanced Topics & Client Scenarios

### Learning Objectives

- Present FTE proposals professionally to clients
- Handle client objections about headcount estimates
- Adjust calculations for non-standard scenarios
- Understand and explain the impact of changing assumptions

---

### 4.1 Sensitivity Analysis — Changing Assumptions

Clients often challenge FTE figures. Use this framework to demonstrate the impact of assumption changes:

**"What if AHT drops by 30 seconds?"**
→ Reduce AHT, recalculate, show the new FTE — the difference represents the benefit of AHT improvement programmes.

**"What if we increase occupancy to 90%?"**
→ Change max occupancy, recalculate — show the FTE reduction but also flag the SLA risk and agent wellbeing concern.

**"What if shrinkage is only 15%?"**
→ Change shrinkage, recalculate — remind the client that 15% may be unrealistic for a long-running operation (typical range is 20–35%).

---

### 4.2 Handling Non-Standard Schedules

For operations with unusual patterns:
- **Rotating shifts** → Use the Custom work pattern, enter the average working days per week
- **Part-time workforce** → Adjust weekly hours accordingly; a 20-hour-per-week agent = 0.5 FTE
- **24×7 operations** → Enable Is 24h toggle; the system treats the full 24 hours as operating window

---

### 4.3 Building a Client Proposal

A complete FTE proposal document should include:

1. **Assumptions Summary** — list every input parameter and its source
2. **Base Case Calculation** — the primary FTE recommendation
3. **Sensitivity Scenarios** — show FTE under high/low volume and AHT assumptions
4. **Monthly Ramp Plan** — if volume grows over time, show month-by-month staffing
5. **Gap Analysis** — existing HC vs. required HC, month by month
6. **Risk Flags** — highlight any assumptions that carry uncertainty

---

### Assessment — Final Practical

**Case Study: New Client Onboarding**

You are onboarding a new insurance client with the following requirements:

**Inbound Operations:**
- Voice: 18,000 calls/month, AHT 6 min, SLA 80%/20s
- Email: 5,000 emails/month, AHT 15 min, no real-time SLA
- Operating: Mon–Sat, 08:00–20:00
- Shrinkage: 27%, Max Occupancy: 83%

**Outbound Campaign (running alongside inbound):**
- Renewal reminders: 25,000 accounts, 10 working days
- AHT: 3 min, attempts: 2, contact rate: 45%
- Occupancy: 85%, Shrinkage: 20%

**Deliverables:**
1. Calculate inbound FTE for Voice and Email channels
2. Calculate outbound FTE for the renewal campaign
3. Document all assumptions
4. Identify the total headcount requirement
5. Export to Excel and present to the training facilitator

---

## Competency Sign-Off Checklist

Before sign-off, the trainee must demonstrate:

- [ ] Can navigate to both FTE Calculator modules
- [ ] Can correctly set up a Voice & Digital FTE calculation (SLA Based)
- [ ] Can correctly set up a Voice & Digital FTE calculation (PPH)
- [ ] Can configure a multi-channel calculation
- [ ] Can set up Outbound FTE in Simple Mode
- [ ] Can set up Outbound FTE in Disposition Mode
- [ ] Can interpret and explain the three-scenario output
- [ ] Can export results to Excel
- [ ] Can explain key formulas (Erlang C, shrinkage factor) to a client in plain language
- [ ] Can identify and correct common input errors

---

## Quick Reference Card

### Voice & Digital FTE

```
MODE:      SLA Based (queuing) → Phone, Chat, WhatsApp
           PPH (workload)      → Email, Social

KEY INPUTS: Volume, AHT, SLA%, Wait Time, Shrinkage, Occupancy, Ops Hours

OUTPUT:    Required FTE (Net) = ⌈ ErlangC_Agents ÷ (1−Shrinkage) ⌉
```

### Outbound FTE

```
KEY INPUTS: Volume, Completion Days, AHT, Attempts, Contact Rate,
            Occupancy, Shrinkage, Work Pattern

FORMULA:   FTE = ⌈ (Dials×CR×AHT + Dials×(1−CR)×0.5) ÷ Days ÷ ProdMin ÷ (1−Shrinkage) ⌉

MODES:     Simple     → single AHT + blended CR
           Disposition → weighted AHT from per-outcome data
```
