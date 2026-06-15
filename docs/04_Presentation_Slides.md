# FTE Calculator — Presentation Slide Content

**Purpose:** Client pitch / internal training / product demo presentation
**Format:** Markdown slide script (paste into PowerPoint / Google Slides / Canva)
**Decks included:**
- **Deck A** — Client-facing product presentation (12 slides)
- **Deck B** — Internal WFM team deep dive (18 slides)

---

---

# DECK A — Client Presentation
## "The Right Headcount, Every Time"

**(12 slides | ~20 minutes | Audience: Client Operations & Finance Leaders)**

---

## SLIDE 1 — Title Slide

**Headline:**
> The Right Headcount, Every Time

**Sub-headline:**
> FTE Calculator — Intelligent Staffing for Inbound & Outbound Contact Centres

**Visual suggestion:** Clean hero image — contact centre agents in a modern operations floor. TransForce logo bottom right.

**Speaker note:** Welcome the audience. Frame the presentation around the core business problem: staffing accuracy directly impacts service quality and cost. Today you'll see how we solve that problem with data.

---

## SLIDE 2 — The Staffing Problem

**Headline:**
> Every Staffing Decision Has a Cost

**Body content (3 columns):**

| Too Few Agents | Just Right | Too Many Agents |
|---|---|---|
| SLA missed | SLA met | Unnecessary cost |
| Customer frustration | Customers satisfied | Poor ROI |
| Client penalties | Client confidence | Margin erosion |
| Agent overload | Agent wellbeing | Low utilisation |

**Bottom callout box:**
> The industry standard staffing error margin is ±15–20%.
> Our FTE Calculator targets ±5%.

**Speaker note:** Open with the business impact framing. The audience knows this pain. Don't dwell — move quickly to the solution.

---

## SLIDE 3 — Introducing the FTE Calculator

**Headline:**
> Two Calculators. Complete Coverage.

**Body (two cards side by side):**

**Card 1 — Voice & Digital FTE**
- For: Inbound contact centres
- Channels: Phone · Email · Live Chat · WhatsApp · Social Media
- Model: Erlang C (industry-standard queuing theory)
- Output: Monthly headcount with SLA projection

**Card 2 — Outbound FTE**
- For: Outbound campaigns
- Types: Collections · Telesales · Telemarketing · Survey · Reminder
- Model: Workload-based with contact rate optimisation
- Output: FTE across 3 staffing scenarios

**Visual suggestion:** Two clean product cards with channel icons.

**Speaker note:** Position this as a complete workforce planning solution — not a spreadsheet tool, a professional platform built for this specific domain.

---

## SLIDE 4 — Voice & Digital FTE: How It Works

**Headline:**
> Science-Backed Staffing for Every Inbound Channel

**Body:**

**Step 1** → Input operating hours, SLA target, and AHT
**Step 2** → Upload or enter monthly volume forecast
**Step 3** → Select traffic distribution profile for your industry
**Step 4** → Calculator applies Erlang C queuing model
**Step 5** → Receive monthly FTE with gap analysis

**Right panel (stat callout):**
> Erlang C has been the telecoms industry standard for
> inbound staffing since the 1930s.
> Our calculator applies it at scale, across 5 channels simultaneously.

**Speaker note:** Clients often ask "how did you get this number?" This slide is your answer — transparent, systematic, industry-standard methodology.

---

## SLIDE 5 — Voice & Digital FTE: Key Inputs

**Headline:**
> Every Parameter. Fully Configurable.

**Body (input categories in a grid):**

| Category | Parameters |
|---|---|
| Operating Schedule | Days · Hours · 24/7 toggle |
| Service Level | SLA % · Target wait time |
| Handling Time | AHT (per channel) · Concurrent sessions |
| Workforce | Work pattern · Weekly hours |
| Capacity | Shrinkage % · Occupancy range |
| Volume | Monthly forecast · CSV upload |
| Traffic Pattern | 9 industry presets · Custom hourly split |

**Bottom highlight:**
> Campaign spike multipliers for double-date events (e.g., 11/11 = ×5.0) automatically applied.

**Speaker note:** This slide shows clients the depth of the tool. Every assumption is explicit, documented, and adjustable — no black boxes.

---

## SLIDE 6 — Voice & Digital FTE: Sample Output

**Headline:**
> Clear Results. Actionable Intelligence.

**Body (mock output table):**

| Month | Required FTE | Existing HC | Gap | SLA Achieved | Occupancy |
|---|---|---|---|---|---|
| January | 42 | 38 | **+4** | 81% | 83% |
| February | 39 | 38 | **+1** | 82% | 81% |
| March | 47 | 38 | **+9** | 79% | 87% |
| April | 44 | 38 | **+6** | 81% | 84% |

**Callout:** March volume spike drives hiring need of 9 agents.

**Visual suggestion:** Table with conditional formatting — green for met SLA, amber for borderline, red for missed.

**Speaker note:** Walk through the table. Highlight that March is a critical month — hiring gap of 9 needs to be in the recruitment pipeline now. This is how the tool drives forward planning, not reactive headcount decisions.

---

## SLIDE 7 — Outbound FTE: How It Works

**Headline:**
> Precision Staffing for Outbound Campaigns

**Body:**

**The outbound challenge:**
> Most outbound dials don't reach the target person.
> You're staffing for total dials — not just conversations.

**Our approach:**

```
Total Dials = Volume × Attempts
     ↓
Workload = Connected Calls × AHT + Failed Dials × 0.5 min
     ↓
Daily FTE = Workload ÷ Completion Days ÷ Productive Min per Agent
     ↓
Final FTE = Raw FTE adjusted for Shrinkage
```

**Speaker note:** This formula is transparent. A client who asks "how do you get that number?" gets a step-by-step answer. That builds trust.

---

## SLIDE 8 — Outbound FTE: Three Scenario Planning

**Headline:**
> See the Full Range of Outcomes

**Body (3 scenario cards):**

**Scenario 1 — Base Case**
Current contact rate, current dial attempts
→ What happens if nothing changes

**Scenario 2 — Target Case**
At target contact rate, same attempts
→ What the campaign achieves with improved CR

**Scenario 3 — Optimised Attempts**
System-recommended dial attempts to hit target CR
→ Actionable dialler configuration guidance

**Bottom stat box:**
> Example: Improving contact rate from 22% to 30%
> reduces required FTE from 30 to 24 agents — a 20% cost reduction.

**Speaker note:** This is a powerful selling point. Most clients don't see contact rate as a staffing lever. You're showing them that improving dialler strategy has a direct, quantified impact on headcount cost.

---

## SLIDE 9 — Disposition Mode: Advanced Accuracy

**Headline:**
> When Every Outcome Has a Different Story

**Body:**

**Why disposition-level data matters:**

| Outcome | Typical AHT |
|---|---|
| Success Call (connected) | 5–8 minutes |
| Callback (connected) | 2–4 minutes |
| No Answer (not connected) | ~20 seconds |
| Busy (not connected) | ~15 seconds |

> A blended AHT of 3 minutes ignores this variance entirely.
> Disposition Mode calculates a **weighted AHT** from actual outcome distribution.

**Result:** FTE figure that reflects how your agents actually spend their time — not a simplified approximation.

**Speaker note:** This is the differentiator vs. spreadsheet tools. Spreadsheets use one AHT. We use the actual outcome distribution. For a high-volume campaign, this can mean a difference of 5–10 FTE.

---

## SLIDE 10 — Export & Documentation

**Headline:**
> Every Calculation Fully Documented

**Body (two columns):**

**What gets exported:**
- Summary: Monthly FTE per channel
- Inputs: All parameters logged with values
- Calculations: Erlang C working per hour
- Gap analysis: Required vs. existing HC
- Scenarios: All saved configurations

**Why it matters:**
- Client-ready in one click
- Audit trail for every staffing decision
- Historical record for future forecasting
- Contractual baseline documentation

**Visual suggestion:** Excel icon with a preview of the workbook tabs.

**Speaker note:** Clients want deliverables they can take back to their finance and operations teams. One click, professional output, no reformatting required.

---

## SLIDE 11 — Why TransForce FTE Calculator

**Headline:**
> The Difference a Purpose-Built Tool Makes

**Body (comparison table):**

| Feature | Spreadsheet | Generic Tool | TransForce FTE Calc |
|---|---|---|---|
| Erlang C engine | Manual formula | Basic | Full recursive implementation |
| Multi-channel | One sheet per channel | Limited | 5 channels, simultaneous |
| Disposition mode | Not available | Not available | Full outcome-level model |
| Scenario comparison | Manual copy-paste | Limited | Native 3-scenario panel |
| Campaign spikes | Manual adjustment | None | Auto-applied multipliers |
| Industry presets | None | None | 9 traffic distribution profiles |
| Excel export | N/A | Basic | Fully formatted, multi-sheet |

**Speaker note:** Use this to handle the "we already use a spreadsheet" objection. Validate it — yes, a spreadsheet can do basic FTE — then show the gaps clearly.

---

## SLIDE 12 — Closing & Next Steps

**Headline:**
> Let's Get Your Staffing Right

**Body:**

**What we've seen today:**
- Complete inbound staffing (Erlang C, 5 channels, SLA-based)
- Complete outbound staffing (3 scenarios, disposition mode)
- Transparent methodology, full documentation

**Immediate next steps:**
1. Schedule a working session with your data
2. Run your first live calculation together
3. Deliver a client-ready FTE proposal within 24 hours

**Contact:**
> [Add account manager name and contact details]

**Visual suggestion:** Clean closing slide, TransForce branding, single CTA button.

**Speaker note:** End with an action. Don't let the meeting close without a concrete next step. The calculation session is the ask — it's low-risk for the client and gets the tool in front of their data immediately.

---

---

# DECK B — Internal WFM Team Deep Dive
## FTE Calculator: Complete Operational Reference

**(18 slides | ~45 minutes | Audience: WFM Analysts, Operations Supervisors)**

---

## SLIDE 1 — Title

**Headline:** FTE Calculator: Operational Deep Dive
**Sub-headline:** Voice & Digital FTE · Outbound FTE — Full Feature Walkthrough
**Visual:** Platform screenshot as background.

---

## SLIDE 2 — Agenda

**Headline:** What We'll Cover

1. Core concepts: FTE, Erlang C, Shrinkage
2. Voice & Digital FTE — complete walkthrough
3. Outbound FTE — Simple and Disposition modes
4. Reading and interpreting results
5. Export and client delivery
6. Common errors and how to fix them
7. Practical exercises

---

## SLIDE 3 — Core Concept: What is FTE?

**Headline:** FTE = Capacity to Handle the Work

**Visual: Formula breakdown**

```
FTE =  (Volume × AHT)
      ─────────────────────────
       Productive Minutes/Agent
            × (1 − Shrinkage)
```

**Three levers:**
- Volume ↑ → FTE ↑ (proportional)
- AHT ↑ → FTE ↑ (proportional — most sensitive lever)
- Shrinkage ↑ → FTE ↑ (multiplier effect)

**Key insight:**
> A 10% increase in AHT requires ~10% more agents.
> A 10% increase in shrinkage requires ~12% more agents (due to compounding).

---

## SLIDE 4 — Core Concept: Erlang C

**Headline:** Why We Use Erlang C for Inbound

**What it solves:**
> "How many agents do I need so that X% of contacts wait less than Y seconds?"

**The three inputs:**
- A = Traffic Intensity = Volume/hour × AHT_seconds ÷ 3600
- N = Number of agents (what we're solving for)
- t = SLA wait-time threshold in seconds

**Why not a simple division?**
> Contact arrivals are random. At any moment, more calls can arrive than expected.
> Erlang C accounts for this randomness — simple division does not.

**Visual:** Bell curve showing random arrival distribution vs. flat division assumption.

---

## SLIDE 5 — Core Concept: Shrinkage

**Headline:** Shrinkage — The Hidden Multiplier

**Shrinkage components (typical split):**

| Type | Component | Typical % |
|---|---|---|
| **Planned** | Annual / sick leave | 8–12% |
| **Planned** | Training | 3–5% |
| **Planned** | Team meetings / coaching | 2–4% |
| **Unplanned** | Breaks / lunch | 5–8% |
| **Unplanned** | Late arrival / early departure | 1–3% |
| **Total** | | **20–35%** |

**The multiplier:**
> 25% shrinkage → divide raw FTE by 0.75 → multiply by 1.33
> 30% shrinkage → divide by 0.70 → multiply by 1.43

---

## SLIDE 6 — Navigation: Finding the Calculators

**Headline:** Getting There in 3 Clicks

**Path:**
```
Main Sidebar
  └── Workforce Module
        └── FTE Calculator
              ├── Voice & Digital FTE  ← [click]
              └── Outbound FTE         ← [click]
```

**Mode switches:**
- Voice & Digital: **SLA Based** ↔ **PPH** (top toggle)
- Outbound: **Simple** ↔ **Disposition** (top toggle)

---

## SLIDE 7 — Voice & Digital: Channel Decision Tree

**Headline:** Which Mode for Which Channel?

**Decision tree visual:**

```
Is the channel real-time with a queue?
├── YES → SLA Based (Erlang C)
│         → Phone, Live Chat, WhatsApp
│         → Enter SLA % and wait time threshold
└── NO  → PPH (Workload)
          → Email, Social Media
          → No SLA wait time needed
```

**Concurrent sessions (Chat/WhatsApp):**
> Set concurrent = 2 or 3 for agents handling multiple chats.
> This effectively multiplies the throughput per agent.

---

## SLIDE 8 — Voice & Digital: Operating Hours Setup

**Headline:** Define When the Operation Runs

**Field-by-field reference:**

| Field | What to Enter | Pitfall to Avoid |
|---|---|---|
| Day enable/disable | Match client contractual operating days | Don't enable days the client doesn't operate |
| Start / End time | Client operating hours (local time) | Confirm timezone with client |
| Is 24h toggle | For round-the-clock operations | Enabling this overrides start/end times |
| Work Pattern | Match agent roster type | 5×2 is most common; confirm with HR |
| Weekly Hours | Standard = 40 | Adjust for non-standard rosters |

---

## SLIDE 9 — Voice & Digital: Volume & Traffic Distribution

**Headline:** Volume In, Accuracy Out

**Volume entry options:**
- Manual: type monthly totals into grid
- CSV upload: auto-parsed from file

**Traffic distribution — why it matters:**
> Erlang C calculates staffing for the PEAK HOUR.
> The distribution profile determines what that peak hour looks like.

**Industry presets summary:**

| Industry | Peak Pattern | Peak Factor |
|---|---|---|
| Banking | 10–12, 14–16 | ×1.30 |
| Healthcare | 08–10 | ×1.40 |
| Retail | 11–15 + weekend | ×1.45 |
| Government | 08–10 | ×1.50 |
| Telco | 16–18 | ×1.20 |

> **Rule:** If unsure, use Custom and get the client's actual intraday profile.

---

## SLIDE 10 — Voice & Digital: Output Interpretation

**Headline:** Reading Results Correctly

**Output table explained:**

| Column | Meaning | Decision trigger |
|---|---|---|
| Required FTE Net | Final agents needed | Use for hiring |
| Gap (positive) | Agents to recruit | Raise requisition |
| Gap (negative) | Surplus agents | Consider redeployment |
| SL Achieved | Projected SLA% | Must meet contract |
| Occupancy | Agent utilisation | Check < 88% for sustainability |
| Peak Hour | Busiest hour HC | Use for intraday scheduling |

**Alert thresholds:**
- SL Achieved < SLA target → review inputs or renegotiate SLA
- Occupancy > 90% → agents will burn out; review target
- Gap > 20% of HC → urgent recruitment flag

---

## SLIDE 11 — Outbound: The Workload Formula

**Headline:** How the Outbound FTE is Built

**Step-by-step formula (visual calculation ladder):**

```
STEP 1:  Total Dials     = Forecast Volume × Dial Attempts
STEP 2:  Connected Calls = Total Dials × Contact Rate
STEP 3:  Failed Dials    = Total Dials − Connected Calls
STEP 4:  Workload (min)  = (Connected × AHT) + (Failed × 0.5)
STEP 5:  Daily Workload  = Total Workload ÷ Completion Days
STEP 6:  Prod. Min/Agent = (Wk Hours ÷ Work Days) × 60 × Occupancy
STEP 7:  Raw FTE         = Daily Workload ÷ Prod. Min/Agent
STEP 8:  Final FTE       = ⌈ Raw FTE ÷ (1 − Shrinkage) ⌉
```

**Visual:** Each step as a block in a flowchart or waterfall.

---

## SLIDE 12 — Outbound: Campaign Type Defaults

**Headline:** Smart Starting Points

**Defaults table:**

| Type | AHT | Attempts | CR | Occupancy | Shrinkage |
|---|---|---|---|---|---|
| Collection | 4 min | 3 | 20–30% | 85% | 20% |
| Telemarketing | 6 min | 4 | 25–35% | 80% | 25% |
| Telesales | 8 min | 3 | 30–40% | 82% | 22% |
| Survey | 12 min | 5 | 35–50% | 75% | 20% |
| Reminder | 3 min | 2 | 40–60% | 88% | 18% |

**Golden rule:**
> Replace benchmarks with client-specific historical data as soon as it's available.
> The tool is only as accurate as the data you put into it.

---

## SLIDE 13 — Outbound: The Three Scenarios

**Headline:** One Calculation. Three Answers.

**Scenario logic:**

| Scenario | CR Used | Attempts Used | Tells You |
|---|---|---|---|
| Base Case | Actual (historical) | Current | Where you are now |
| Target Case | Target (goal) | Current | What improvement is worth |
| Optimised | Actual | Calculated | How many attempts to hit target |

**The "Suggest Attempts" algorithm:**
> If target CR = 30% and actual CR = 22% with 3 attempts,
> system calculates: ~4 attempts needed to naturally reach 30% CR.

**Use for:** Dialler configuration, client conversation on strategy, headcount negotiation.

---

## SLIDE 14 — Outbound: Disposition Mode Setup

**Headline:** Building a Disposition Configuration

**4-step setup process:**

**Step 1:** Pull dialler report for last 4 weeks
**Step 2:** Calculate each disposition as % of total dials
**Step 3:** Calculate average AHT per disposition type
**Step 4:** Enter rates and AHTs into the grid — verify total = 100%

**Quality checks:**
- Connected rates sum = Derived Contact Rate (verify vs. historical)
- Weighted AHT is lower than connected AHT (failed dials pull it down)
- No single disposition < 1% (very small rates distort the weighted average)

---

## SLIDE 15 — Common Errors & Fixes

**Headline:** The 7 Most Common Mistakes

| # | Error | Symptom | Fix |
|---|---|---|---|
| 1 | AHT in seconds, not minutes | FTE result ~60× too small | Check AHT unit dropdown |
| 2 | Shrinkage > 40% | Abnormally high FTE | Audit components; check for double-counting |
| 3 | Wrong traffic distribution | Peak FTE misaligns with reality | Use client intraday data |
| 4 | Disposition rates don't sum to 100% | System validation error | Reconcile with dialler report |
| 5 | Existing HC field empty | No gap calculated | Always populate from current roster |
| 6 | SLA target too tight | Enormous FTE requirement | Validate SLA against contract |
| 7 | Occupancy too low (< 60%) | Inflated FTE | Check — may be client requirement or error |

---

## SLIDE 16 — Export & Filing Standards

**Headline:** From Calculator to Client Deliverable

**Export contents:**
- Sheet 1: Summary — monthly FTE per channel
- Sheet 2: Inputs — all parameters with values
- Sheet 3: Calculations — Erlang C working
- Sheet 4: Gap analysis — hire/surplus by month

**Filing convention (recommended):**
```
[ClientName]_FTE_[YYYYMM]_[Channel/Campaign]_v[n].xlsx
Example: BankABC_FTE_202603_Voice_v1.xlsx
```

**Version control:**
- Always increment version number for revised calculations
- Keep all versions — clients often reference historical proposals

---

## SLIDE 17 — Practical Exercises

**Headline:** Hands-On Practice

**Exercise 1 — Inbound (20 min)**
> Insurance client. 18,000 voice calls/month. AHT 6 min. SLA 80/20s.
> Shrinkage 27%. Ops hours Mon–Sat 08:00–20:00. Work pattern 5×2.
> → Calculate FTE. Document gap vs. 35 existing agents.

**Exercise 2 — Multi-Channel (25 min)**
> Add Email (5,000/month, AHT 15 min) and Live Chat (3,000/month, AHT 8 min, concurrent 2).
> → Complete all three channels. Generate combined FTE.

**Exercise 3 — Outbound Simple (20 min)**
> Collection campaign. 50,000 accounts, 20 days. AHT 4 min, attempts 3, CR 22%/30%.
> → Run all three scenarios. What is the FTE saving if target CR is achieved?

**Exercise 4 — Outbound Disposition (25 min)**
> Use dialler data provided by facilitator.
> → Build disposition configuration. Compare result to Simple Mode.

---

## SLIDE 18 — Summary & Key Takeaways

**Headline:** What You Now Have

**For Voice & Digital FTE:**
- Erlang C with full SLA projection
- 5-channel simultaneous calculation
- Industry traffic presets + custom
- Monthly FTE with gap analysis

**For Outbound FTE:**
- Three-scenario comparison
- Disposition-level precision when available
- Contact rate optimisation (Suggest Attempts)
- Campaign type benchmarks

**The bottom line:**
> Every staffing proposal you deliver now has a
> documented, transparent, defensible methodology behind it.

**Next steps:**
- Complete sign-off checklist with your supervisor
- Run your first live client calculation
- Review results with senior WFM analyst

---

## Design Notes for Slide Production

| Element | Recommendation |
|---|---|
| Colour palette | TransForce brand colours; use for highlights and callout boxes |
| Font | Clean sans-serif (e.g., Inter, DM Sans); 28–32pt headlines, 18–22pt body |
| Icons | Consistent icon set for channels (phone, email, chat, WhatsApp, social) |
| Tables | Alternating row shading; highlight "Required FTE Net" and "Gap" columns |
| Formula slides | Use monospace font for formulas; coloured boxes for each step |
| Deck A | Maximum 5 bullet points per slide; image-led, minimal text |
| Deck B | Can be more text-dense; this is reference material, not a pitch |
| Animations | Use entrance animations sparingly; keep transitions clean and fast |
