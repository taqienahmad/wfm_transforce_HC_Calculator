# FTE Calculator — Voice-over Script

**Purpose:** Narration for explainer video / e-learning / product demo
**Total Runtime:** ~18–22 minutes
**Sections:** Intro (2 min) | Voice & Digital FTE (9 min) | Outbound FTE (9 min) | Closing (2 min)

**Script conventions:**
- `[VISUAL]` — on-screen action or graphic cue for the editor
- `[PAUSE]` — deliberate beat (1–2 seconds)
- `(narrator note)` — pacing/tone guidance for the voice artist

---

## SECTION 1 — Introduction (Runtime: ~2 min)

---

`[VISUAL: TransForce platform logo animates in. Background: modern contact centre operations floor.]`

---

**(Tone: warm, confident, professional)**

In every contact centre, one question is always on the table:

*"How many agents do we actually need?"*

`[PAUSE]`

Too few, and customers wait too long. Service levels fall. Clients are unhappy.

Too many, and costs spiral. Margins are squeezed. The business is unsustainable.

`[VISUAL: Split screen — left side shows a queue building up, right side shows idle agents.]`

Getting this number right is the foundation of workforce management.

`[PAUSE]`

Welcome to the **FTE Calculator** — part of the TransForce Workforce Management Platform.

`[VISUAL: Platform UI appears. Cursor navigates to the FTE Calculator module in the sidebar.]`

This module gives you a precise, data-driven answer to the staffing question — whether you are running an inbound contact centre, an outbound campaign, or both.

`[PAUSE]`

In this video, we'll walk through two calculators:

The **Voice and Digital FTE Calculator** — for inbound teams handling calls, chats, emails, and social media.

And the **Outbound FTE Calculator** — for campaigns driving collections, sales, surveys, and reminders.

`[VISUAL: Two cards appear on screen, one for each calculator, with icons.]`

By the end, you'll know exactly how to use each tool to generate staffing plans you can trust — and present to clients with confidence.

`[PAUSE]`

Let's begin.

---

## SECTION 2 — Voice & Digital FTE Calculator (Runtime: ~9 min)

---

### 2.1 — Overview (1 min)

`[VISUAL: Cursor navigates to FTE Calculator → Voice & Digital FTE. Page loads.]`

**(Tone: clear, instructional)**

The Voice and Digital FTE Calculator determines how many inbound agents are needed to meet a defined service level — based on forecasted contact volume, handling time, operating hours, and workforce constraints.

`[PAUSE]`

This calculator supports five contact channels: phone, email, live chat, WhatsApp, and social media. Each channel can be configured independently, because each may have a different volume, a different handling time, and a different service target.

`[VISUAL: Five channel tab icons highlight one by one as each is named.]`

`[PAUSE]`

At the top of the page, you'll notice a toggle between two calculation modes.

`[VISUAL: Mode toggle highlighted. Switches between "SLA Based" and "PPH".]`

**SLA Based** uses the Erlang C queuing model — the industry standard for channels where customers queue and wait for an available agent. Use this for phone calls, live chat, and WhatsApp.

**PPH** — or workload model — divides the total handling workload by available productive hours. Use this for email and social media, where contacts don't wait in a real-time queue.

`[PAUSE]`

Let's configure a calculation step by step.

---

### 2.2 — Channel Setup (2 min)

`[VISUAL: Phone channel tab is active. Operating Hours panel is visible.]`

First, we define when the operation runs.

For each day of the week, we can enable or disable service. We set the start and end times for operating hours. For 24-hour operations, simply toggle the "Is 24h" option.

`[VISUAL: Monday through Friday are enabled. Start time: 08:00. End time: 17:00.]`

Next, the work pattern. This defines the agent roster schedule.

`[VISUAL: Work Pattern dropdown. "5×2" is selected.]`

Five-by-two means agents work five days and have two days off — a standard Monday-to-Friday schedule. Other options include six-by-one for six-day rosters, and a custom setting for non-standard arrangements.

`[PAUSE]`

---

### 2.3 — SLA and AHT (1.5 min)

`[VISUAL: SLA configuration fields highlighted.]`

Now we set the Service Level target.

Here we enter the SLA percentage — the proportion of contacts we must answer within a given time. The industry standard is eighty percent within twenty seconds, but this should always reflect the client's contractual terms.

`[VISUAL: "80%" typed into SLA % field. "20" typed into Target Value. "Seconds" selected from unit dropdown.]`

`[PAUSE]`

Below that, we enter the Average Handling Time — AHT. This is the average time an agent spends on each contact, including talk time, any hold, and after-call work.

`[VISUAL: AHT field. "4" typed in. Unit set to "Minutes".]`

Be careful here: AHT should be entered in minutes, not seconds. This is one of the most common errors. Double-check the unit dropdown.

`[PAUSE]`

For chat and WhatsApp channels, you'll also see a **Concurrent** field — this is how many simultaneous sessions one agent can handle. If an agent handles two chats at once, set this to two.

---

### 2.4 — Shrinkage and Occupancy (1 min)

`[VISUAL: Capacity section. Shrinkage and Occupancy fields highlighted.]`

Shrinkage accounts for all the time scheduled agents are not available for contacts — planned leave, breaks, training, team meetings.

`[VISUAL: "25%" entered into Shrinkage field.]`

A typical shrinkage range is twenty to thirty-five percent. Values above forty percent should be investigated — it may indicate a data quality issue.

`[PAUSE]`

Occupancy is the maximum proportion of time we want agents actively handling contacts. Setting this too high — above ninety percent — leads to agent fatigue and rising AHT. The sweet spot for most operations is seventy-five to eighty-five percent.

`[VISUAL: "85%" entered into Max Occupancy field.]`

---

### 2.5 — Volume and Traffic Distribution (2 min)

`[VISUAL: Volume input grid appears. Months listed as columns.]`

Now we enter the forecasted contact volume for each month.

You can type monthly figures directly into the grid, or upload a CSV file with historical data — the system will parse and populate the table automatically.

`[VISUAL: Values being typed into the monthly grid, Jan through Dec.]`

`[PAUSE]`

Traffic distribution is one of the most important inputs for accurate Erlang C calculations.

`[VISUAL: Traffic Distribution section. Industry presets listed as cards.]`

Contact volume is never evenly spread across the day. The distribution preset tells the system how to allocate hourly volume.

Select the industry that matches your client's business. For banking clients, volume peaks in the mid-morning and again in the early afternoon. For retail, the peak is around midday, with heavier weekend traffic.

`[VISUAL: "Banking" preset selected. An hourly bar chart animates to show the double-hump pattern.]`

If none of the presets match, select Custom and define your own hourly percentages. The total must equal one hundred percent.

`[PAUSE]`

For e-commerce campaigns with known spike dates — like double-date promotions — enable the campaign spike feature. The system automatically applies volume multipliers for dates like eleven-eleven and twelve-twelve, where traffic can reach four to five times the normal daily volume.

---

### 2.6 — Results (1.5 min)

`[VISUAL: Calculate button is clicked. Results panel animates into view.]`

After clicking Calculate, the results panel displays your staffing requirements.

`[VISUAL: Monthly FTE table. Columns for Required FTE Gross, Required FTE Net, Existing HC, Gap, Peak Hour, SL Achieved, Occupancy.]`

The key figure is **Required FTE Net** — this is the number of agents you need after accounting for shrinkage. It's the number to use for hiring decisions and client proposals.

`[PAUSE]`

The Gap column shows the difference between required FTE and your existing headcount. A positive number means you need to hire. A negative number means you have a surplus.

`[VISUAL: Gap column highlighted. Positive values shown in one colour, surplus in another.]`

Review the SL Achieved column to confirm the projected service level meets the contractual target. If it falls short, the most common fix is reviewing the shrinkage percentage or adjusting occupancy targets.

`[PAUSE]`

When you're satisfied with the results, click **Export to Excel** to generate a fully formatted workbook — ready for client delivery or internal filing.

---

## SECTION 3 — Outbound FTE Calculator (Runtime: ~9 min)

---

### 3.1 — Overview (1 min)

`[VISUAL: Navigation. Cursor moves to FTE Calculator → Outbound FTE. Page loads.]`

**(Tone: slightly more dynamic — outbound is a different energy)**

Outbound campaigns are fundamentally different from inbound operations. Agents don't wait for customers to call in — they initiate the contact. And most of those attempts don't result in a live conversation.

`[PAUSE]`

The Outbound FTE Calculator accounts for this reality. It factors in dial attempts per account, contact rates, and the time spent on both successful and unsuccessful calls — to give you an accurate picture of the workload your agents must carry.

`[VISUAL: Outbound FTE page with mode toggle visible — "Simple" and "Disposition".]`

The calculator offers two modes.

**Simple Mode** is best for new campaigns or initial estimates — when you have a single blended AHT and an overall contact rate.

**Disposition Mode** is for running campaigns — when you have historical data showing how calls end, and different outcomes have different handling times.

---

### 3.2 — Campaign Configuration (1.5 min)

`[VISUAL: Campaign Information section. Campaign Name field, Campaign Type dropdown.]`

We start by naming the campaign and selecting the campaign type.

`[VISUAL: Campaign Type dropdown opens. Options: Collection, Telemarketing, Telesales, Survey, Reminder, Verification, Retention.]`

Selecting a campaign type is not just a label — it automatically populates recommended default values for AHT, dial attempts, contact rate, occupancy, and shrinkage, based on industry benchmarks for that campaign category.

`[VISUAL: "Collection" is selected. Fields below auto-populate with values.]`

These defaults are starting points. Always review and replace them with client-specific historical data when available.

`[PAUSE]`

Next, enter the **Forecast Volume** — the total number of accounts to be dialled during the campaign. And the **Completion Days** — the number of working days available to finish the campaign.

`[VISUAL: "50000" typed into Forecast Volume. "20" typed into Completion Days.]`

These two numbers together define the daily workload target.

---

### 3.3 — Productivity Parameters (1.5 min)

`[VISUAL: Productivity section. AHT, Attempts, Contact Rate fields visible.]`

In the Productivity section, we configure how agents work.

**AHT** is the average handling time per connected call, in minutes. For collections, this is typically three to five minutes.

**Dial Attempts** is how many times the dialler will attempt to reach each account before moving on. More attempts increases the chance of contact but also increases workload.

`[PAUSE]`

The contact rate section has two fields: **Actual Contact Rate** — what you're currently achieving based on history — and **Target Contact Rate** — what the campaign aims to achieve.

`[VISUAL: "22%" in Actual CR. "30%" in Target CR.]`

Why both? Because the calculator generates three scenarios using these two figures, and the gap between them tells you exactly what improvement in contact rate is worth — in FTE terms.

`[PAUSE]`

Set your Occupancy and Shrinkage as before. Then select the Work Pattern for your outbound agents.

---

### 3.4 — Understanding the Three Scenarios (2 min)

`[VISUAL: Calculate button clicked. Three scenario cards appear side by side.]`

After clicking Calculate, three staffing scenarios are displayed simultaneously.

`[VISUAL: Three cards labelled "Base Case", "Target Case", "Optimised Attempts". Each shows an FTE number prominently.]`

**Scenario 1 — Base Case** shows FTE at your current, historical contact rate. This represents what happens if nothing changes.

`[PAUSE]`

**Scenario 2 — Target Case** shows FTE if the campaign achieves the target contact rate. If the target is higher than the actual rate, fewer dials are wasted — which typically means less total workload and lower FTE.

`[PAUSE]`

**Scenario 3 — Optimised Attempts** is where it gets interesting. The system works backwards to answer: *"How many dial attempts per account would we need to naturally achieve the target contact rate?"*

`[VISUAL: Arrow pointing to the Suggested Attempts number in Scenario 3.]`

This is powerful for dialler configuration. Instead of guessing at the attempt setting, you have a calculated recommendation backed by the contact rate data.

`[PAUSE]`

Use these three scenarios together when presenting to a client. They tell the story: here is where we are, here is where we want to be, and here is what it will take to get there.

---

### 3.5 — Disposition Mode (2 min)

`[VISUAL: Disposition mode toggle activated. Disposition grid appears.]`

Disposition Mode gives you a more precise FTE calculation by using per-outcome data.

`[VISUAL: Disposition grid with two sections — "Connected" and "Not Connected".]`

Every outbound call ends with one of a set of dispositions — outcomes recorded by the agent or the dialler system. Connected outcomes include: Success Call, Callback, Not Success, Reject, Reschedule, and Wrong Number. Not connected outcomes include: No Answer, Busy, Mailbox, Invalid, and others.

`[PAUSE]`

For each disposition, you enter two values:

**Rate %** — the percentage of total dials that result in this outcome. All rates across all dispositions must sum to one hundred percent.

**AHT** — the average handling time when this outcome occurs.

`[VISUAL: Rows being filled in. Success Call: Rate 15%, AHT 5.5 min. No Answer: Rate 35%, AHT 0.3 min.]`

Notice the AHT difference. A successful collection call takes five minutes. A no-answer takes under thirty seconds. A single blended AHT misses this distinction entirely.

`[PAUSE]`

Once all dispositions are filled in, the system calculates two derived metrics:

**Weighted AHT** — the blended handling time accounting for how often each outcome occurs.

**Derived Contact Rate** — the sum of all connected disposition rates.

`[VISUAL: Derived metrics box. Weighted AHT: 1.54 min. Derived CR: 30%.]`

These derived values feed into the FTE calculation — giving you a result that reflects the true nature of how your agents spend their time.

---

### 3.6 — Saving and Comparing Scenarios (1 min)

`[VISUAL: Save Scenario button. Scenarios Panel on the right side of screen.]`

As you refine your assumptions, save each configuration as a named scenario.

Saved scenarios appear in the Scenarios Panel, where you can compare FTE figures side by side across different parameter sets.

`[VISUAL: Three saved scenarios with different names visible in the panel. FTE numbers highlighted for comparison.]`

This is especially useful when presenting to a client — showing the range of possible outcomes based on different operational assumptions builds credibility and helps manage expectations.

`[PAUSE]`

When ready, export to Excel for a fully documented calculation workbook.

---

## SECTION 4 — Closing (Runtime: ~2 min)

---

`[VISUAL: Split view showing both calculators side by side.]`

**(Tone: warm, reassuring, confident)**

The FTE Calculator takes what has traditionally been a manual, error-prone process — and turns it into a reliable, repeatable calculation with full transparency.

`[PAUSE]`

Whether you are sizing a new inbound operation, scoping an outbound campaign, or responding to a client's request for a staffing plan, you now have the tools to generate an accurate, defensible answer — quickly.

`[PAUSE]`

`[VISUAL: Summary graphic. Left side: Voice & Digital FTE key inputs and outputs. Right side: Outbound FTE key inputs and outputs.]`

To recap what we've covered:

For **Voice and Digital FTE**: configure your channels, set your SLA and AHT, define operating hours and shrinkage, enter your volume forecast, and let Erlang C calculate the agents needed to meet your service target.

For **Outbound FTE**: enter your campaign volume and timeline, set your productivity parameters, choose Simple or Disposition mode based on available data, and review the three scenarios to understand your staffing range.

`[PAUSE]`

`[VISUAL: Export button highlighted. Excel workbook icon animated.]`

Every calculation can be exported to a formatted Excel workbook — ready for client presentations, internal approvals, or audit records.

`[PAUSE]`

`[VISUAL: TransForce logo. Contact information or support link.]`

Thank you for watching. If you have questions about any feature, refer to the User Guide or reach out to your workforce management team.

`[PAUSE]`

Good luck — and let's get the staffing right.

`[VISUAL: Fade to logo.]`

---

## Script Notes for Production

| Segment | Suggested Tone | Pacing | Emphasis Words |
|---|---|---|---|
| Introduction | Warm, engaging | Moderate | "foundation", "precise", "trust" |
| Voice & Digital — Setup | Clear, instructional | Slightly slower | "always", "double-check", "contractual" |
| Voice & Digital — Results | Confident | Moderate | "Net FTE", "Gap", "export" |
| Outbound — Overview | Dynamic, energetic | Slightly faster | "reality", "accounts" |
| Three Scenarios | Deliberate, explanatory | Slow at key points | "base", "target", "backwards" |
| Disposition Mode | Technical but accessible | Moderate | "distinction", "derived", "precision" |
| Closing | Warm, reassuring | Moderate, winding down | "reliable", "defensible", "right" |

**Total word count (approximate):** 1,950 words
**Reading pace recommendation:** 130–140 words per minute
**Estimated runtime:** 14–15 minutes narration + visual pauses = 18–22 minutes total
