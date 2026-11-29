# 01 · PLA, DA & RCA: philosophy and life cycles

General industry knowledge for developers of Traverse Forge: what the three disciplines are, the concepts behind them, how each runs end to end, and one worked example carried through all three. App-specific behaviour is only in §36.
Companion docs: [02_CURRENT_STATE.md](02_CURRENT_STATE.md) (what the code does) · [03_TARGET.md](03_TARGET.md) (where it must go).

Marks: **[std]** published standard · **[practice]** widely taught industry practice, no single normative text · **[policy]** a site setting, never a universal constant. Sources are listed in §37.

| Part | Sections |
|---|---|
| A. Foundations | 1 three disciplines · 2 vocabulary · 3 standards map · 4 the example plant |
| B. Plant, time, data | 5 plant hierarchy & accounting points · 6 time · 7 OT data |
| C. PLA | 8 baselines · 9 time model & OEE · 10 loss classes · 11 balance · 12 measurement & reconciliation · 13 products & grades · 14 valuation · 15 governance · **16 PLA life cycle** |
| D. DA | 17 stop concepts · 18 coding · 19 KPIs · 20 analyses · **21 DA life cycle** |
| E. RCA | 22 why & when · 23 triggers · 24 process models · 25 evidence & hypotheses · 26 techniques · 27 cause levels · 28 actions · 29 effectiveness · 30 closure & learning · **31 RCA life cycle** |
| F. Together | **32 one incident through all three** · 33 RACI · 34 pitfalls · 35 golden rules · 36 map to Traverse Forge · 37 sources |

---

# Part A — Foundations

## 1. The three disciplines

| | PLA: Production Loss Accounting | DA: Downtime Analysis | RCA: Root Cause Analysis |
|---|---|---|---|
| Question | Why did we make less than we should have? | When, where, how long and why did we stop? | Why did it really happen, and how do we stop it recurring? |
| Unit of work | A **period** (shift / day / month) of an **accounting point** | A **stop event** | An **investigation** |
| Output | Balanced statement: shortfall = causes + unaccounted | Stop log, Pareto, availability, MTBF, MTTR, bad actors | Verified causes, actions, effectiveness verdict, lesson |
| Measures | Quantity (t, m³, pcs) and money | Time and count | Recurrence, avoided loss |
| Nature | **Accounting**: must balance, be approved, be locked | **Operational**: must be complete and correctly coded | **Improvement**: must close with evidence |
| Time horizon | Shift → day → month → year | Real time → shift → months of history | Days to months per case |
| Owner | Production accountant, plant manager | Operator, supervisor, reliability engineer | Reliability / process engineer, independent approver |

```mermaid
flowchart LR
  OT["OT data<br/>DCS · PI · MQTT · LIMS · MES"] --> EV["Events<br/>stops · slowdowns · quality · transitions"]
  OT --> ACT["Actuals<br/>produced · good quantity"]
  PLAN["Plan · rates · calendar"] --> PLA
  EV --> DA["DA<br/>stop analysis · reliability KPIs"]
  EV --> PLA["PLA<br/>period balance · value"]
  ACT --> PLA
  DA -->|"bad actors, repeats"| RCA[RCA]
  PLA -->|"biggest losses, unaccounted"| RCA
  RCA -->|"actions remove causes"| EV
  PLA -->|"capacity & plan review"| PLAN
```

**How they relate:**
- DA explains **time** lost.
- PLA explains **quantity** lost: time losses **plus** rate and quality losses that DA never sees. A plant can have zero stops and still miss plan by 15 %.
- RCA turns the biggest or most repeated losses into permanent fixes.
- Without PLA, RCA chases the loudest stop rather than the biggest loss. Without DA, PLA cannot say *why*. Without RCA, PLA and DA only describe the same losses every month.

## 2. Core vocabulary

| Term | Meaning | Discipline |
|---|---|---|
| Accounting point | Place where output is measured and loss is booked (plant end, line, constraint) | PLA |
| Period | One accounting point × one shift (or day); the unit of balance and approval | PLA |
| Baseline | Quantity the period is judged against: plan target or demonstrated capacity | PLA |
| Shortfall (gap) | Baseline − actual good. Signed: negative means overproduction | PLA |
| Attributed loss | Part of the shortfall assigned to a cause | PLA |
| Recovery (gain) | Output above the baseline rate. An offset, never a negative loss | PLA |
| Unaccounted loss | Shortfall no cause explains. The **control figure** | PLA |
| Over-accounted | Causes claim more than the shortfall: an error | PLA |
| Tolerance | Allowed closing difference, justified by meter uncertainty | PLA |
| Bridge | Supported inventory, timing or measurement adjustment | PLA |
| Revision / restatement | A version of a period's accounting; a late change creates a new one, never an overwrite | PLA |
| Stop (downtime event) | Interval when the unit does not produce | DA |
| Slowdown (derate) | Running below reference rate. A rate loss, not a stop | DA |
| Micro-stop | Stop shorter than a threshold, booked as performance loss, not coded one by one | DA |
| Schedule class | Planned / unplanned / external | DA |
| Impact | Full stop / partial (fraction of rate) / none (a standby took over) | DA |
| Reason code | Leaf of the operational cause tree (what stopped us) | DA |
| Failure mode / mechanism / cause | How it failed / the physical process / the underlying cause (ISO 14224) | DA, RCA |
| Failure | Loss of ability to perform as required (an event); a fault is the resulting state | DA |
| MTBF / MTTR | Mean operating time between failures / mean time to repair | DA |
| Bad actor | Asset contributing disproportionately to loss | DA, RCA |
| Trigger | Rule that recommends an investigation | RCA |
| Problem statement | What, where, when, how much: no causes, no blame | RCA |
| Hypothesis | Possible cause, not yet proven | RCA |
| Verified cause | Hypothesis confirmed by evidence, others ruled out | RCA |
| Physical / human / latent root | Component or condition / decision or act / system or management condition | RCA |
| Containment | Immediate fix of this occurrence | RCA |
| Corrective / preventive action | Removes the cause / stops it happening elsewhere | RCA |
| Effectiveness | Did the actions reduce recurrence over a set window, against a baseline | RCA |

## 3. Standards and references map

| Reference | What it gives us | Used in |
|---|---|---|
| **ISO 22400-2** [std] | KPI time model: POT, PBT, APT; availability, effectiveness, quality ratio, OEE | §9, §19 |
| **ISO 20815** + **ISO/TS 3250** [std] | Production assurance (oil & gas, petrochemical); harmonised production-loss categories and production efficiency | §10 |
| **ISO 14224** [std] | Equipment taxonomy (9 levels); failure mode / mechanism / cause; maintenance and downtime data | §5, §18 |
| **IEC 60050-192** [std] | Dependability terms: failure, fault, up time, down time, MTBF, MTTR | §19 |
| **ISA-95 / IEC 62264** [std] | Enterprise → site → area → unit hierarchy; operations vs accounting records | §5 |
| **TPM (Nakajima)**, **JIPM** process-industry losses [practice] | Six big losses; 8 process-plant losses | §10 |
| **SMRP metrics**, **EN 15341** [practice/std] | Maintenance KPIs (MTBF, MTTR; repair vs restore) | §19 |
| **GUM (JCGM 100)** [std] | Measurement uncertainty → tolerance | §12 |
| **IEC 62740** [std] | RCA principles and process; technique selection; not for blame | §24 |
| **PROACT**, **Apollo**, **5 Whys**, **Ishikawa** [practice] | RCA methods | §24–26 |
| **IEC 61025** (FTA), **IEC 60812** (FMEA) [std] | Fault tree, FMEA | §26 |
| **RCA² action hierarchy**, **CAPA** practice [practice] | Strong vs weak actions; implementation vs effectiveness checks | §28–29 |
| **ISO 9001 §10.2** [std] | Corrective action, review of effectiveness | §29 |

## 4. The example plant (used everywhere below)

| Item | Value |
|---|---|
| Plant | Polymer finishing, one line: **Line 1** = feed → extruder (constraint) → pelletiser → silo |
| Accounting point | Line 1 output meter (silo weigh scale) |
| Calendar | 3 × 8 h shifts: A 06–14, B 14–22, C 22–06; production day starts 06:00 |
| Products | Grade G1 (sustained 10 t/h) and G2 (8 t/h) |
| Plan | Month 7,200 t → day 240 t → shift 80 t (G1 all day on the example day) |
| Price | Contribution margin 300 USD/t; demand is sold out (lost output = lost sale) |
| Example day | **D0**: one gearbox trip, one feed shortage, micro-stops, off-spec, one strong shift |

---

# Part B — Plant, time and data foundations

## 5. Plant hierarchy and accounting points

| ISA-95 (role-based) [std] | ISO 14224 taxonomy (9 levels) [std] |
|---|---|
| Enterprise → Site → Area → Work centre (production unit / line) → Work unit / equipment | 1 Industry · 2 Business category · 3 Installation · 4 Plant / unit · 5 Section / system · 6 Equipment unit · 7 Subunit · 8 Component / maintainable item · 9 Part |
| Used for: where production is measured and planned | Used for: where failures are recorded and compared (level 6 is the common reporting level) |

**Rule [practice]: quantity loss is booked once, at an accounting point. Equipment is a cause *dimension* ("where it came from"), not a second ledger.**

| Level | Meter location | Fits | Pitfall |
|---|---|---|---|
| Plant / site end | One meter at the end (silo, weighbridge, export) | Single-train plants; plants metering only final product | Cannot separate parallel trains |
| Unit / line / train | Meter per line | Parallel trains | A shared upstream stop must not be counted on every line without allocation |
| Constraint (bottleneck) | Meter or state at the bottleneck | Series lines with buffers | An upstream stop counts only if it starves the constraint |
| Equipment / asset | Usually no meter | — | Used to **attribute** cause (origin), not to measure quantity |
| Product / grade | Not a level, a **dimension** | Every multi-product plant | Slice the period at product change |

```mermaid
flowchart LR
  subgraph Series["Series line with buffer"]
    R[Reactor] --> B[(Silo buffer)] --> X["Extruder = constraint<br/>accounting point"] --> P[Product]
  end
  subgraph Parallel["Parallel trains"]
    F[Feed] --> L1["Line 1 ★"] --> S["Site total = Σ lines"]
    F --> L2["Line 2 ★"] --> S
  end
```

| Topology | Accounting rule [practice] |
|---|---|
| Single line | Account at the end; stops anywhere are causes with an origin asset |
| Series, no buffer | One accounting point; upstream stop = loss with upstream origin |
| Series with buffer | Account at the constraint; upstream stop is a loss only while the buffer is empty (starved); a full downstream tank blocks the constraint |
| Parallel trains | One ledger per train; site = Σ trains; shared-cause stop allocated per train |
| Whole site | Consolidate along flow routes; never sum every unit's loss blindly (double count) |

## 6. Time: calendar, shift, day, month

```mermaid
gantt
  title Production day D0 (day starts 06:00, 3 × 8 h)
  dateFormat HH:mm
  axisFormat %H:%M
  section Shifts
  Shift A (crew 1) :a, 06:00, 8h
  Shift B (crew 2) :b, after a, 8h
  Shift C (crew 3) :c, after b, 8h
```

| Concept | Definition | Must be configurable |
|---|---|---|
| Calendar | Rules that generate shift instances | Per site, versioned, effective-dated |
| Shift pattern | N shifts per day, each with start, end, name | 1–5 shifts, 6–12 h, overnight, by weekday |
| Crew rotation | Which crew works which shift | DuPont, 2-2-3 (Panama), Continental, 4-on-4-off |
| Production (operational) day | 24 h from the day-start time, dated by its start | 06:00, 07:00, 22:00… |
| Week / month / fiscal year | Reporting buckets | Week start; fiscal start; 4-4-5; Gregorian / Persian / Hijri |
| Time zone | Plant legal zone | DST: 23 h / 25 h days, 7 h / 9 h shifts |
| Scheduled vs not scheduled | Time the plant intends to run vs idle (no demand, holiday, turnaround) | Calendar exclusions |

| Grain | Use | Note |
|---|---|---|
| Shift | Crew and supervisor accountability | Needs data at shift resolution |
| Day | Plant reporting; OT that only gives daily totals | Common for declared, LIMS-based plants |
| Month | Financial close | Always an aggregation of shifts/days, never recalculated differently |

Rules [practice]:
- Store UTC with half-open intervals `[start, end)`.
- A stop that crosses a shift boundary is **one event** for DA (counted once) but **split** across periods for PLA.
- Shift → day → month always roll up exactly.

## 7. OT data and cadence

| Data | Typical source | Cadence | How PLA/DA use it |
|---|---|---|---|
| Production counter / totalizer | DCS, historian (PI) | 1 s – 1 min | Delta over period |
| Flow / rate tag | DCS, historian | 1 s – 1 min | Integrate over period; slowdown detection |
| Run / stop state | DCS, PLC | Event | Automatic stop detection |
| Hourly totals | Historian summaries, MES | 1 h | Sum into period |
| Shift / day totals | MES, weighbridge, tank gauging | Shift / day | Period actual directly |
| Declared loss by reason | MES / OT reporting | Day (sometimes shift) | Top-down attribution |
| Quality results | LIMS | Per lot, hours late | Quality loss, late restatement |
| Inventory | Tank dips, silo levels | Day | Bridge / timing adjustments |
| Work orders | CMMS | Event | Repair time, failure detail |

| Situation | Rule [practice] |
|---|---|
| Data finer than grain | Aggregate |
| Data coarser than grain | Raise grain to the data cadence, or prorate and mark **estimated**; never present it as measured |
| Late data | Recompute the open revision; approved period → restatement with delta |
| Two sources for one value | One approved source per boundary; substitutions flagged |
| Feed silent | Show "no data" and coverage %; never assume running |
| Corrections | Each message carries id + revision; a higher revision wins; same revision with different content is a conflict, not a duplicate |

---

# Part C — Production Loss Accounting

## 8. Capacity levels: the baselines

| Level | Meaning | Who sets it | Used for |
|---|---|---|---|
| Nameplate / design | Engineering design rate | Licensor / EPC | Reference only; never a loss baseline |
| Maximum / peak demonstrated rate (MDR) | Best rate proven, e.g. best sustained multi-day run [practice] | Process engineering | Upper reference; no universal definition of the averaging window |
| Sustained (demonstrated) capacity | Rate the unit can hold, **per product/grade**, approved and versioned | Process engineering | **Capacity ledger**: what could we have made? |
| Budget / plan target | What the plan asks, per product, per period | Planning | **Plan ledger**: why did we miss plan? |
| Actual produced | Total output at the meter | OT | |
| Actual good | First-pass conforming output | OT + quality | The figure losses are measured against |

```
 Nameplate ─────────────┐ design gap (never a loss)
 Demonstrated capacity ─┤
                        ├─ capacity gap: planning losses (no demand, planned shutdown, plan below capacity)
 Plan target ───────────┤
                        ├─ SHORTFALL = plan − actual good   ← what PLA must explain
 Actual good ───────────┘
```

Rules [practice]:
- Plan ledger and capacity ledger are two views of the same events. They are **never added**.
- The capacity reference is per grade and versioned. A rate change starts a new version; it never rewrites history.
- If performance regularly exceeds 100 %, the reference rate is too low: review it, don't hide it.

## 9. Time model, OEE, TEEP

```mermaid
flowchart TB
  CAL["Calendar time 24 × 365"] --> NS["Not scheduled<br/>no demand · holidays · turnaround outside plan"]
  CAL --> POT["Planned operation time (POT)"]
  POT --> PDT["Planned downtime<br/>PM · cleaning · planned changeover"]
  POT --> PBT["Planned busy time (PBT)"]
  PBT --> UNP["Unplanned & external stops<br/>breakdown · trip · no feed · blocked"]
  PBT --> APT["Run time / actual production time (APT)"]
  APT --> PERF["Performance loss<br/>slow running · micro-stops"]
  APT --> NET[Net run time]
  NET --> QL["Quality loss<br/>off-spec · scrap · rework · start-up"]
  NET --> VAL["Valuable time = good output × ideal rate"]
```

| KPI | Formula | Note |
|---|---|---|
| Availability (ISO 22400-2) [std] | APT ÷ PBT | Planned downtime is outside the base |
| Scheduled availability [practice] | Run time ÷ scheduled time | Planned stops inside schedule count as loss. Name the denominator. |
| Performance / effectiveness | (ideal rate × produced) ÷ run time | Needs a reference rate per product |
| Quality ratio | good ÷ produced | |
| OEE | A × P × Q = good × ideal cycle ÷ base time | |
| Loading (utilisation) | scheduled ÷ calendar | |
| TEEP | OEE × loading | Includes planning losses; OEE for daily improvement, TEEP for capacity strategy |
| Onstream factor [practice, process] | run time ÷ calendar time | |

Rule: sources disagree on whether planned downtime belongs inside OEE. A product must **let the site choose** and must **print the denominator**.

## 10. Loss classification

| TPM six big losses (discrete) [practice] | JIPM 8 process-plant losses [practice] | ISO/TS 3250 style categories (oil & gas) [std] |
|---|---|---|
| Breakdown · setup/adjustment → availability | Shutdown (planned annual / periodic maintenance) | Planned events |
| Minor stops · reduced speed → performance | Production adjustment (plan changed to match supply/demand) | Unplanned events |
| Defects/rework · start-up yield → quality | Equipment failure · Process failure | Turnaround · Modification |
| | Normal production loss (start-up, shutdown, changeover rate) · Abnormal production loss | Pre-production · Flaring/venting · Injection |
| | Quality defect · Reprocessing | Accounting-period losses |

**Working classification for a PLA product:**

| Class | Examples | Measured as | Controllable |
|---|---|---|---|
| Planning (outside schedule) | No demand, turnaround, holidays | Calendar time × capacity (capacity ledger only) | No (commercial) |
| Planned stop (inside schedule) | PM, cleaning, catalyst change | Time × rate | Partly |
| Unplanned stop | Breakdown, trip | Time × rate | Yes |
| External stop | Feed shortage, utilities, blocked downstream | Time × rate | No for the unit, yes for the site |
| Performance | Reduced rate, micro-stops | ∫ (reference rate − actual rate) dt | Yes |
| Quality | Off-spec, scrap, rework, downgrade | Quantity (+ price difference) | Yes |
| Transition | Grade change time / off-spec **beyond** the standard | Actual − standard allowance | Partly |
| Unaccounted | Nothing explains it | Residual | — |

```mermaid
flowchart LR
  SF[Shortfall] --> AV[Availability]
  SF --> PF[Performance]
  SF --> QA[Quality]
  SF --> TR[Transition excess]
  SF --> UA[Unaccounted]
  AV --> AV1["Unplanned › Mechanical › Extruder › Gearbox"]
  AV --> AV2["External › Feed shortage"]
  PF --> PF1["Slowdown after restart"]
  PF --> PF2[Micro-stops]
  QA --> QA1["Off-spec › downgrade"]
```
Loss tree: shortfall → loss class → reason → event. Default Pareto ranks by **lost good quantity**; duration, count and value are alternative views.

## 11. The balance

```
Shortfall           = Baseline − Actual good
Gross attributed    = Availability + Performance + Quality + Transition
Net accounted       = Gross attributed − Recovery
Shortfall           = Net accounted + Tolerance adjustment + Unaccounted
```

| Principle | Rule |
|---|---|
| Measure once, then distribute | Shortfall comes from meters (top-down). Causes **share** it; they never build it bottom-up |
| Losses stay gross | Running above rate is recovery, a separate offset; the original stop stays for reliability |
| Unaccounted is a control figure | Always shown, signed. Large = poor coding or bad meters. Target is a **[policy]** |
| Over-accounted is an error | Block approval |
| Missing ≠ zero | No meter value → "unknown", never 0 |
| Rate loss needs evidence | Attribute performance only with a measured rate; otherwise it stays unaccounted |
| Each second once | Overlapping causes share a second by a documented rule (first-out default) |

### Worked example: day D0 (plan ledger, 10 t/h, 80 t per shift)

| Shift | Events | Plan | Good | Shortfall | Avail. | Perf. | Qual. | Recovery | Unacc. |
|---|---|---|---|---|---|---|---|---|---|
| A 06–14 | Gearbox trip 06:40–07:40 (1 h); 2 h at 8 t/h after restart; 3 t off-spec | 80 | 61 | 19 | 10 | 4 | 3 | — | **2** |
| B 14–22 | Ran 8 h at 10.5 t/h | 80 | 84 | −4 | — | — | — | 4 | 0 |
| C 22–06 | Feed shortage (external) 2 h; 10 micro-stops × 45 s | 80 | 58.5 | 21.5 | 20 | 1.25 | — | — | 0.25 |
| **Day** | | **240** | **203.5** | **36.5** | **30** | **5.25** | **3** | **4** | **2.25** |

Day statement: gross attributed 38.25 − recovery 4 = net 34.25; 34.25 + unaccounted 2.25 = 36.5 ✓. Unaccounted = 6.2 % of shortfall → the accountant investigates (continued in §16).

## 12. Measurement, reconciliation, tolerance

| Concept | Meaning | Rule [practice] |
|---|---|---|
| Measurement boundary | Where the quantity is metered | One approved primary source per boundary, ranked fallbacks |
| Data reconciliation | Adjust measurements within their uncertainty so mass balances close; gross-error detection flags bad meters | Common in refinery yield accounting; requires meter uncertainty |
| Measurement uncertainty | ±U of a meter (GUM: U = k·u, k = 2) | Basis for any tolerance |
| Tolerance adjustment | Part of the residual accepted as meter noise | Default 0; needs denominator, approval, evidence |
| Bridge | Inventory, timing or measurement adjustment with evidence | Restricted to the accountant, approved by a second person, never negative balancing |
| Coverage | Share of the period with valid data | Below policy → period incomplete, not "zero loss" |
| Substitution | Using a backup source | Always flagged on the figure |

## 13. Products, grades, transitions, quality

| A grade drives | Why |
|---|---|
| Rate (t/h per grade per unit) | Price the loss at **that grade's** rate |
| Plan | Targets per product |
| Transition standard (from → to matrix) | Allowed time and off-spec per change; only the **excess** is a loss |
| Quality spec | Off-spec, downgrade, wide-spec decisions |
| Price, margin | Valuation |

```
Shift 06:00 ───────────── 10:00 ── 11:30 ───────────── 14:00
      Grade G1 @ 10 t/h   │ trans. │  Grade G2 @ 8 t/h
      slice 1             │ slice 2│  slice 3
```

| Concept | Rule [practice] |
|---|---|
| Product slice | The period is cut at each product change; each slice has its own rate and target |
| Running product | From evidence (grade tag, MES order, transition event), not only from the plan |
| Transition allowance | Either already deducted in the plan (then not a plan loss) **or** booked as loss; the plan and the ledger must agree |
| Quality dispositions | Prime, wide-spec, downgrade, transition off-grade, scrap, rework. Accepted rework is not first-pass good |
| Start-up after a trip | Record the physical effect (stopped, slow, off-spec) linked to the trip; never turn the whole ramp-up into stopped time |

## 14. Valuation

| View | Question | Formula |
|---|---|---|
| Contribution margin | Cash lost on output not sold | lost qty × (price − variable cost) |
| Standard cost | What lost units would have cost at standard | lost qty × standard cost (absorption, not cash) |
| Operational cost | Cost running while stopped | stopped hours × cost per hour |
| Economic impact | Non-overlapping parts | lost contribution (only if the market would have bought the output, i.e. the plant is sold out) + scrap + downgrade difference + rework cost |

Rules [practice]:
- One view at a time; views are **never summed**.
- Lost production is not always a lost sale: make-up capacity or inventory may cover orders. Say it in plain words: "sold out — lost output is a lost sale" or "demand-limited — no sale lost". Avoid the bare phrase "demand constrained": the literature uses it for a plant limited by demand (no sale lost), while Traverse Forge's code uses it for unmet demand (sale lost).
- Store money in base and reporting currency with a dated, approved FX rate; never convert in the browser.
- No rate, price or FX → "not valued (reason)", never 0.

Example D0 (draft): net accounted 34.25 t × 300 USD/t = **10,275 USD** (contribution margin, sold-out demand). Final after investigation and restatement: 36.15 t → 10,845 USD (§16).

## 15. Governance

| Rule | Why |
|---|---|
| Revision states: draft → in review → approved; approved is immutable | Audit trail |
| Separation of duties: author ≠ submitter-approver; certifier ≠ submitter | Control |
| Late data after approval → new revision with delta (restatement) | Overwriting destroys the audit |
| Coding-coverage gate before submit / certify | Garbage in, garbage out |
| Operational date ≠ posting date | A correction posted in December can belong to November |
| Month close: quantities closed → finance signs off → locked | Financial reporting |
| Amendment window for prior periods is a **[policy]** | Regulators allow years in some industries |

## 16. PLA life cycle, end to end

```mermaid
flowchart LR
  subgraph Setup["Configure (once, versioned)"]
    C1["Plant model<br/>accounting points"] --> C2["Calendar"] --> C3["Products · rates<br/>transition matrix"] --> C4["Reason codes"] --> C5["Data sources"] --> C6["Policies · valuation"]
  end
  subgraph Plan["Plan (monthly)"]
    P1["Month plan"] --> P2["Distribute to days / shifts<br/>by scheduled capacity"]
  end
  subgraph Run["Run (every shift / day)"]
    R1["Actuals + events arrive"] --> R2["Engine: shortfall → causes → unaccounted"] --> R3["Code · verify"] --> R4["Submit shift"] --> R5["Reconcile & certify day"]
  end
  subgraph Close["Close (monthly)"]
    M1["Quantities closed"] --> M2["Valuation · finance sign-off"] --> M3["Locked · reported"]
  end
  Setup --> Plan --> Run --> Close
  Close -->|"capacity & plan review"| Plan
  R5 -->|"late data"| R2
```

```mermaid
stateDiagram-v2
  [*] --> Open : period generated from calendar
  Open --> Draft : first calculation
  Draft --> Draft : new data, recalculate
  Draft --> InReview : submit (coding gate passed)
  InReview --> Stale : inputs changed
  Stale --> Draft : revise
  InReview --> Draft : rejected
  InReview --> Approved : approved by second person
  Approved --> Restated : late correction
  Restated --> InReview : new revision submitted
  Approved --> Locked : month locked
  Locked --> [*]
```

### Example: D0 through its life

| When | Who | What happens | Figures |
|---|---|---|---|
| M−1, day 25 | Planner | Month plan approved: 7,200 t of G1; distributed 240 t/day, 80 t/shift | Baseline set |
| D0 06:00–14:00 | System | Shift A period opens; state tag, meter and rate data stream in | Draft revision 1 |
| D0 06:40 | System / operator | Gearbox trip detected, stop ongoing (see §21) | Availability loss grows live |
| D0 13:50 | Operator | All stops coded; off-spec lot recorded | Coding 100 % |
| D0 14:00 | Supervisor | Verifies coding, submits shift A | A: shortfall 19, unaccounted 2 |
| D1 07:30 | System | Shift C closed; day totals final; lab confirms 3 t off-spec | Day draft: unaccounted 2.25 (6.2 %) |
| D1 08:30 | Production accountant | Investigates unaccounted. Rate trend shows an **uncoded 30-min slowdown at 7 t/h** in shift A (11:00–11:30). Records it as a performance claim of 1.5 t | Unaccounted → **0.75 (2.1 %)** |
| D1 09:00 | Accountant | Submits the day | Gross 39.75, recovery 4, net 35.75, unaccounted 0.75 |
| D1 11:00 | Plant manager | Certifies the day (not the submitter) | Approved revision |
| D1 | System | Third gearbox trip in 30 days → RCA recommended (see §31) | — |
| D10 | Lab | Re-test: off-spec was 3.4 t, not 3 t | Restatement: revision 2, quality +0.4, good −0.4, delta shown |
| M+3 working days | Accountant, finance | Month quantities closed; valued (contribution margin); finance signs off | D0 net 36.15 t × 300 = 10,845 USD |
| M+5 | Finance | Month locked; later changes only as prior-period adjustments | Locked |

Day D0 final statement (after restatement):

| Line | t |
|---|---|
| Planned production | 240 |
| Actual good | 203.1 |
| **Shortfall** | **36.9** |
| Availability (trip 10 + feed shortage 20) | 30 |
| Performance (4 + 1.5 + 1.25) | 6.75 |
| Quality | 3.4 |
| **Gross attributed** | **40.15** |
| Recovery (shift B) | −4 |
| **Net accounted** | **36.15** |
| **Unaccounted** | **0.75** |

---

# Part D — Downtime Analysis

## 17. Stop concepts

| Concept | Meaning | Rule [practice] |
|---|---|---|
| Unit states | Running · internal stop · planned stop/changeover · starved · blocked · standby · not scheduled; **unknown** = no data | Unknown is a data-quality condition, never "running" |
| Stop vs slowdown | No output vs reduced output | Slowdown is a rate loss (equivalent downtime), never in stop count or MTBF |
| Micro-stop | Stop shorter than a threshold | Threshold is a **[policy]** (conventions range from 1 to 5 min); auto-aggregated as performance, not coded by hand; process trips are never micro-stops |
| Schedule class | Planned / unplanned / external | Planned overrun beyond the approved window = unplanned extension, not a breakdown |
| Impact | Full / partial (fraction of rate) / none | Standby taking over within the takeover window → no production impact |
| Origin vs location | Unit/asset that caused it vs unit that lost production | Starved/blocked stops stay external on the affected unit with origin linked |
| Overlap | Two causes active at once | Each second charged once (first-out default); contributing causes kept |
| Cascade | Upstream stop starves downstream; full tank blocks upstream | Count at the accounting point only (§5) |
| Duplicate | Same stop recorded twice (two sources) | Merge |
| Repeat incident | Same unit, asset, reason within minutes (restart attempts) | Separate stops, one failure for MTBF |
| Ongoing stop | No end time yet | Shown as "ongoing, elapsed", never 0 |
| Carry-in | Started before the window | Counted apart |

## 18. Coding: reason codes and failure data

| Practice | Rule |
|---|---|
| Two different trees | **Reason codes** (operational: why the line stopped) ≠ **failure taxonomy** (ISO 14224: mode, mechanism, cause per equipment class) |
| Depth | 2–3 levels for shop-floor speed; 4 causes selection fatigue |
| Definitions | Every leaf has a one-sentence operational definition so different shifts pick the same code |
| Size | The smallest set that is actionable; review unused and "Other" codes regularly |
| Leaf attributes | Default schedule class, loss component (A/P/Q), impact, controllable, counts as failure |
| Ownership | Named owner who adds, retires and reviews codes; versioned; retired codes kept on history |
| Coverage | Share of stop **time** coded; pilot targets e.g. 95 % at shift submit, 99 % at day certification [policy] |
| Verification | A second person (supervisor) checks coding; coder ≠ verifier |
| Failure detail | Mode = how it failed; mechanism = physical process that led to it (wear, fatigue, corrosion…); cause = underlying reason. Don't confuse mechanism with root cause |
| Severity | Critical / degraded / incipient; incipient is not a failure for MTBF |

Example tree (D0):

```
Unplanned
 └─ Mechanical
     └─ Extruder
         └─ Gearbox high bearing temperature        ← D0 06:40 trip
External
 └─ Feed
     └─ Upstream feed shortage                       ← D0 23:10 stop
```

## 19. DA KPIs

| KPI | Definition | Trap |
|---|---|---|
| Total downtime | Σ stopped time in window | Say whether micro-stops are inside |
| Stop count / frequency | Stops **starting** in window | A split stop counts once |
| Mean stop duration | Σ duration ÷ completed stops | Open stops censored |
| Scheduled availability | Run ÷ scheduled time | Name the denominator |
| Controllable availability | Run ÷ (scheduled − external) | Own name, supplemental |
| ISO 22400 availability | APT ÷ PBT | Planned downtime outside base |
| MTBF | Operating time ÷ number of **failures** | Failure ≠ every stop; zero failures → report exposure, not ∞ |
| MTTF | For non-repaired items / time to first failure | |
| MTTR (repair) | Σ active repair time ÷ repairs (SMRP: repair or replace) | IEC/EN 15341 read the R as **restore**: always print the full name |
| Mean time to restore production | Failure → production restored | Includes waiting, permits, restart |
| Inherent availability | MTBF ÷ (MTBF + MTTR) | Equipment view, not plant view |
| Onstream factor | Run ÷ calendar | Process plants |
| Unknown time share | Time without state data | Shown as coverage, never as running |

D0 values: scheduled 24 h; stops: trip 1 h (unplanned failure) + feed 2 h (external); micro-stops 7.5 min (performance).
Scheduled availability 21 / 24 = **87.5 %** · controllable 21 / 22 = **95.5 %** · stop count **2** · failures **1** · active repair 40 min · restore 60 min.
OEE (capacity basis, 10 t/h): A 87.5 % × P 98.3 % × Q 98.5 % = **84.8 %**. P is lifted by shift B running above the reference rate, so P > 100 % in one shift is a signal to review the rate.

## 20. DA analyses

| Analysis | Answers | Note |
|---|---|---|
| Pareto by lost quantity / duration / count / value | Which reasons cost most | Keep "Not coded" visible; recovery separate |
| Bad actors | Which assets contribute disproportionately | Pareto of failure frequency, downtime hours or repair cost × criticality |
| Frequency × duration (jack-knife style log scatter) [practice] | Chronic (many short) vs acute (few long) | Chronic → reliability/RCA; acute → maintainability, spares |
| Chronic vs sporadic | Sporadic = big visible deviation; chronic = small frequent losses accepted as normal | Chronic losses usually cost more in total and fall below RCA triggers |
| Trend (MTBF, availability, downtime) | Getting better or worse | Missing buckets are gaps, not zeros |
| Shift / crew / product comparison | Where behaviour differs | Same denominators |
| Coding quality | Coverage, "Other" share, verification lag | Leading indicator for PLA quality |

## 21. DA life cycle, end to end

```mermaid
stateDiagram-v2
  [*] --> Ongoing : state tag running → stopped (or manual / feed)
  Ongoing --> Ended : restart confirmed (debounce)
  Ongoing --> Ongoing : reminder if long
  Ended --> Uncoded
  Uncoded --> Coded : operator picks reason leaf
  Uncoded --> Uncoded : reminder after N h
  Coded --> Verified : supervisor (≠ coder)
  Coded --> Coded : edit or split clears verification
  Verified --> FailureDetailed : reliability adds mode / mechanism / work order
  Verified --> Accounted : period approved
  FailureDetailed --> Accounted
  Accounted --> Analysed : Pareto · MTBF · bad actors
  Analysed --> Investigated : RCA trigger
  Ended --> Merged : duplicate
  Ended --> Retracted : source withdrew it
```

### Example: the D0 gearbox trip

| Time | Who / what | Step | Record |
|---|---|---|---|
| 06:40:12 | DCS | Extruder state RUN → STOP; debounce 5 s passed | Stop created, source = state tag, **ongoing** |
| 06:41 | Operator (shift A) | Sees alarm "gearbox bearing high temperature" | Ongoing 1 min, visible on current-stops board |
| 06:50 | Maintenance | Work order opened; permit 06:55; active repair 06:55–07:35 (filter replaced, line flushed) | CMMS: active repair **40 min**; the other 20 min are waiting, permit and restart |
| 07:40:30 | DCS | Restart, running confirmed 10 s | Stop ended, duration 1 h 00 min |
| 07:55 | Operator | Codes `Unplanned › Mechanical › Extruder › Gearbox high bearing temperature`; impact full stop | Coded |
| 07:40–09:40 | Rate tag | Unit ramps at 8 t/h | Slowdown event, performance (not stop time) |
| 13:30 | Supervisor | Verifies coding | Verified |
| D1 | Reliability engineer | Failure detail: equipment class gearbox; mode overheating; mechanism lubrication failure; severity critical | Counts as a **failure** for MTBF |
| D1 | PLA | Day certified; stop priced 1 h × 10 t/h = 10 t | Accounted |
| D1 | Analysis | Third gearbox trip in 30 days (3.5 h total) → bad actor, RCA trigger "same failure repeating" | Investigation recommended |

---

# Part E — Root Cause Analysis

## 22. Why and when

| Point | Practice |
|---|---|
| Goal | Prevent recurrence by removing causes, not repairing symptoms |
| Scope | After the event (a posteriori); proactive methods (FMEA, RCM) are related but separate |
| Not blame | RCA is not designed to assign responsibility or liability (IEC 62740); human error is a symptom of system conditions |
| Sporadic losses | Visible, trigger RCA naturally |
| Chronic losses | Accepted as normal, under trigger thresholds; need deliberate selection from Pareto / bad actors |
| Depth by consequence | Investigation rigour scales with actual **and potential** consequence (minor → quick 5-Why; critical → full team, formal methods) |

| Tier | Example | Method depth |
|---|---|---|
| Minor | One short stop, low cost | 5-Why by the shift team |
| Significant | Repeat failure, > 1 day of margin | Team, charter, 5-Why + fishbone, evidence |
| Major | Large loss, quality claim | Logic tree, timeline, FMEA, independent review |
| Critical | Safety / environment / near miss | Formal investigation, fault tree, barrier analysis |

## 23. Triggers

There is **no universal threshold** [practice]. Set triggers so the team gets a manageable number of cases (e.g. 1–2 a month), then lower them as performance improves.

| Trigger type | Example values seen in industry |
|---|---|
| Long unplanned stop | ≥ 2–4 h (lower for critical assets) |
| Lost quantity / value | ≥ 1 % of daily plan; ≥ a cost limit |
| Same failure repeating | ≥ 3 same asset + mode in 30–180 days |
| Cumulative loss on one asset | ≥ 8 h in 90 days |
| Consequence | Any safety, environment or quality event, near misses included |
| Unaccounted loss | Persistently above target (data or process problem) |

Rules: any-of logic; potential consequence overrides a small loss; a repeat links to the open case; **automation recommends, a person decides** to open, link or dismiss (with a reason).

## 24. Process models

| IEC 62740 shape [std] | PROACT (5 steps) [practice] | Apollo (4 steps) [practice] |
|---|---|---|
| Initiate (scope, team) | **P**reserve evidence (5 P's) | Define the problem |
| Gather evidence | **O**rder the analysis team, assign resources | Create the cause-and-effect chart |
| Analyse causes | **A**nalyse (logic tree, hypotheses verified) | Identify & challenge effective solutions |
| Develop actions | **C**ommunicate findings and recommendations | Implement & track |
| Report, implement, verify | **T**rack bottom-line results | |

```mermaid
flowchart LR
  T[Trigger] --> D["Define<br/>problem statement · tier · team · charter"]
  D --> E["Evidence<br/>preserve 5P"]
  E --> A["Analyse<br/>hypotheses → verified causes"]
  A --> R["Root causes<br/>physical · human · latent"]
  R --> X["Actions<br/>containment · corrective · preventive"]
  X --> V["Verify<br/>implemented? effective?"]
  V --> C["Close<br/>independent review · lesson"]
  V -->|not effective| A
  C --> W["Recurrence watch"]
```

## 25. Evidence and hypotheses

| 5 P's (PROACT) | Examples (D0 gearbox) |
|---|---|
| **Parts** | Clogged lube-oil filter, bearing, oil sample |
| **Position** | Where and when: bearing location, ambient 45 °C, time of trip, state at trip |
| **People** | Operator, maintenance technician, lube-oil supplier |
| **Paper** | DCS alarm log, oil-flow and temperature trends, PM plan, purchase records, MOC file |
| **Paradigms** | "We always change filters every 6 months", "oil is oil" |

| Rule [practice] | Why |
|---|---|
| Preserve fragile evidence first (parts, positions, data that will be overwritten) | It disappears |
| Each item names source, collector, time | Traceability |
| A cause with no evidence is still a hypothesis | Avoids opinion-driven RCA |
| Keep hypothesis, verified and ruled-out states distinct | Avoids presenting guesses as conclusions |
| Apollo: every effect has at least two causes, an **action** (momentary) and a **condition** (persisting); there is rarely a single root cause | Avoids the "root cause myth" |

## 26. Analysis techniques

| Technique | What it is | Use when | Limit |
|---|---|---|---|
| 5 Whys | Ask why until a system cause appears; 5 is a prompt | Minor/significant cases; quick | Single linear chain; stops at the analyst's knowledge |
| Fishbone (Ishikawa, 6M) | Brainstorm causes under Man, Machine, Material, Method, Measurement, Mother nature | Team brainstorm, broad search | Lists candidates; proves nothing |
| Logic tree (PROACT) | Event → modes → hypotheses, each verified or ruled out → physical, human, latent roots | Significant and above | Needs facilitator discipline |
| Cause-and-effect chart (Apollo) | Actions + conditions in time and space, each with evidence or "?" | Complex multi-cause events | Can grow large |
| Timeline / sequence of events | Ordered facts before, during, after | Every case; feeds all others | Facts only |
| Change analysis | Compare with a time it worked: what changed? | Something that used to work | Needs a good reference period |
| Is / Is-not (Kepner-Tregoe) | Where/when/what it happens vs does not | Intermittent problems | — |
| Barrier analysis | Which barriers failed or were missing | Safety and quality escapes | — |
| Fault tree (IEC 61025) | Top event through AND/OR gates to basic events; cut sets, probability | Critical, complex systems | Effort; needs failure data |
| FMEA (IEC 60812) | Modes, effects, causes rated S/O/D | Proactive, or to check fixes cover all modes | Not an incident analysis by itself |
| Pareto / statistics, Weibull | Which modes dominate; failure pattern (infant, random, wear-out) | Chronic losses, bad actors | Needs data |

### Example 5-Why (D0 gearbox, evidence per level)

| Why | Answer | Evidence |
|---|---|---|
| 1 Why did Line 1 stop? | Extruder tripped on gearbox bearing high temperature | DCS alarm log 06:40:12 |
| 2 Why was the bearing hot? | Lube-oil flow to the bearing was low | Flow trend fell 30 % over 2 h |
| 3 Why was flow low? | Lube-oil filter clogged | Filter ΔP high; filter inspected (part kept) |
| 4 Why did the filter clog? | New oil grade sheds additive deposits at our temperature; filter interval unchanged at 6 months | Oil analysis; supplier changed 4 months ago (purchase record) |
| 5 Why was the interval unchanged? | Management-of-change for the oil switch had no maintenance-impact review | MOC file |

Hypotheses ruled out: pump wear (vibration normal), cooling water (flow normal), bearing defect (bore inspection OK).

### Example fishbone (same event)

```mermaid
flowchart LR
  MAN["Man<br/>no briefing on new oil"] --> E((Gearbox<br/>high temp trip))
  MACH["Machine<br/>filter clogged ✔ · pump wear ✘"] --> E
  MAT["Material<br/>new oil grade ✔"] --> E
  METH["Method<br/>fixed 6-month interval ✔ · MOC gap ✔"] --> E
  MEAS["Measurement<br/>no filter ΔP alarm ✔"] --> E
  ENV["Mother nature<br/>ambient 45 °C (contributing)"] --> E
```
✔ verified · ✘ ruled out.

## 27. Cause levels

| PROACT level | Meaning | D0 example | Typical action |
|---|---|---|---|
| Physical root | Component / condition | Clogged filter from additive deposits | Repair, redesign |
| Human root | Decision or act (not blame) that triggered it | Oil substitution approved without reliability review | Not "retrain the person": fix the system that allowed the decision |
| Latent root | System, procedure, management condition | MOC procedure lacks maintenance-impact checklist | Change the system |

| Cause type | Meaning |
|---|---|
| Direct cause | Immediate physical cause |
| Contributing cause | Made it likelier or worse (ambient 45 °C) |
| Root cause | Deepest cause the organisation controls; fixing it prevents recurrence |

"Operator error" is never a root cause [practice]: ask what made the error possible.

## 28. Actions

| Type | Purpose | D0 example |
|---|---|---|
| Containment (repair) | Restore this occurrence now | Replace filter, flush, restart |
| Corrective | Remove the cause | Filter change by ΔP (condition-based); add ΔP alarm |
| Preventive | Stop it elsewhere / in future | MOC checklist adds maintenance-strategy review; check other gearboxes on the same oil |

**Action strength** (RCA² hierarchy, from strongest) [practice]:

| Strength | Kind | Example |
|---|---|---|
| Stronger | Eliminate / engineer out / physical change | ΔP alarm with interlock; oil grade validated or reverted |
| Intermediate | Standardise, simplify, checklists, software forcing functions | MOC checklist; condition-based PM in CMMS |
| Weaker | Training, warnings, new policy, "be careful" | Briefing operators on new oil |

Rules: pair each root cause with at least one stronger or intermediate action; weak actions only as stopgaps. Each action has an owner, a due date, a status, completion evidence and a verifier ≠ owner.

## 29. Effectiveness

| Check | Question | Measure |
|---|---|---|
| Implementation (process measure) | Was it done? | Evidence: work order closed, procedure issued, alarm tested |
| Effectiveness (outcome measure) | Did it work? | Recurrence vs baseline over a frozen window |

| Rule [practice] | Why |
|---|---|
| Set baseline, target, minimum exposure and window **before** implementing; freeze them | Prevents moving the goalposts |
| Zero failures over little exposure proves little | Statistics |
| Verdict: effective / not effective / not enough evidence yet | Never just "verified" |
| Not effective → back to analysis | The RCA missed the real cause |
| A repeat in a high-consequence mode → review even if the average improved | Risk |

D0 example:
- Baseline: 3 gearbox lube trips in 700 run h → MTBF 233 h.
- Criteria (frozen): ≥ 50 % reduction, ≥ 720 run h, zero repeats.
- Result: 0 trips in 720 run h. Zero-failure 95 % lower bound on MTBF = T ÷ 2.996 = 720 ÷ 2.996 ≈ 240 h > baseline 233 h → **effective**.

## 30. Closure and learning

| Step | Rule |
|---|---|
| Closure request | Root causes recorded, actions done or cancelled with reason, effectiveness verdict, residual risk stated |
| Closure approval | Someone independent of the investigation (not lead, member or requester) |
| Knowledge base | Lesson published only after effectiveness is approved; failed actions shared early as cautions |
| Recurrence watch | Same mode after closure (e.g. within 180 days) → re-evaluate, possibly reopen |
| Portfolio view | Causes by code across cases, actions overdue, avoided loss (claimed vs realised kept separate) |

## 31. RCA life cycle, end to end

```mermaid
stateDiagram-v2
  [*] --> Recommended : trigger fired
  Recommended --> Dismissed : person decides (reason)
  Recommended --> Draft : person opens
  Draft --> InProgress : team, charter, problem statement
  InProgress --> Analysis : evidence collected
  Analysis --> Monitoring : root causes accepted, actions planned
  Monitoring --> Analysis : not effective
  Monitoring --> ClosureReview : actions done, verdict effective
  ClosureReview --> Monitoring : rejected
  ClosureReview --> Closed : independent approval
  Closed --> Analysis : reopened (recurrence)
  Closed --> [*]
```

### Example: gearbox lube trips

| Day | Who | Step | Output |
|---|---|---|---|
| D1 | System | Trigger "same failure repeating" (3 in 30 days, 3.5 h, 35 t, 10,500 USD) | Recommended |
| D2 | Reliability engineer | Opens; tier Significant; team: reliability (lead), maintenance, production engineer, operator | Problem statement: *"Line 1 extruder tripped 3 times in 30 days on gearbox bearing high temperature: 3.5 h, 35 t, 10,500 USD."* |
| D2–D5 | Team | Preserve evidence (5P): filter, oil samples, trends, PM plan, MOC file | Evidence register |
| D5–D8 | Team | Timeline, fishbone, 5-Why; hypotheses verified or ruled out | Verified causes (§26) |
| D9 | Lead + manager | Root causes accepted: physical (deposits), human (unreviewed substitution), latent (MOC gap) | Actions planned |
| D10–D30 | Owners | ΔP alarm installed (stronger); PM to condition-based (intermediate); MOC checklist (intermediate); briefing (weaker) | Done with evidence, verified by ≠ owner |
| D30 | System | Effectiveness window opens (720 run h, frozen criteria) | Monitoring |
| D62 | System | 0 repeats in 720 run h; lower bound 240 h > 233 h | Verdict: effective |
| D63 | Independent manager | Approves closure; residual risk "other units on same oil: checked, low" | Closed |
| D63 | System | Lesson published; recurrence watch 180 days | Knowledge entry |

---

# Part F — Putting it together

## 32. One incident through all three

```mermaid
gantt
  title Gearbox trip: DA → PLA → RCA
  dateFormat YYYY-MM-DD
  axisFormat %d %b
  section DA
  Stop detected, coded, verified        :done, da1, 2026-11-03, 1d
  Failure detail, bad actor flagged     :done, da2, 2026-11-04, 1d
  section PLA
  Shift submitted, day reconciled       :done, p1, 2026-11-03, 2d
  Lab restatement                       :p2, 2026-11-13, 1d
  Month close and valuation             :p3, 2026-12-03, 3d
  section RCA
  Recommended, opened                   :r1, 2026-11-04, 2d
  Evidence and analysis                 :r2, after r1, 7d
  Actions implemented                   :r3, after r2, 20d
  Effectiveness window (720 run h)      :r4, after r3, 32d
  Closure and lesson                    :r5, after r4, 1d
```

| Question | Answered by | D0 answer |
|---|---|---|
| How much did we lose? | PLA | 36.9 t shortfall; 10 t from the trip; 10,845 USD for the day |
| Why did the line stop? | DA | Gearbox bearing high temperature, 1 h, verified |
| Is it a pattern? | DA | Third in 30 days: bad actor |
| What do we do about it? | RCA | MOC gap and fixed PM interval; ΔP alarm, condition-based PM |
| Did it work? | RCA + DA | 0 repeats in 720 run h; gearbox MTBF rising |
| Did it pay? | PLA | Approved historical loss vs avoided loss, reported separately |

## 33. RACI

R = responsible · A = accountable · C = consulted · I = informed

| Activity | Operator | Supervisor | Prod. engineer / planner | Prod. accountant | Plant manager | Reliability eng. | Maintenance | Finance | OT / data team |
|---|---|---|---|---|---|---|---|---|---|
| Configure plant model, calendar, rates | I | C | R | C | A | C | I | I | C |
| Monthly plan | I | I | R | C | A | I | I | C | — |
| Data feeds and mappings | — | I | C | C | I | I | — | — | R/A |
| Detect / record stops | R | A | I | I | I | I | I | — | C |
| Code stops | R | A | C | I | — | C | C | — | — |
| Verify coding, submit shift | — | R/A | C | I | I | — | — | — | — |
| Reconcile day | I | C | C | R | A | I | — | — | C |
| Certify day | — | I | — | C | R/A | — | — | — | — |
| Month close and valuation | — | — | C | R | A | — | — | R | — |
| Open / dismiss RCA | I | C | C | I | A | R | C | — | — |
| Lead RCA and analysis | C | C | C | I | A | R | C | I | C |
| Implement actions | R | C | R | — | A | C | R | — | C |
| Verify effectiveness | — | I | C | I | A | R | C | — | — |
| Approve RCA closure | — | — | — | — | R/A (independent) | C | I | I | — |

## 34. Common pitfalls (what makes a PLA/DA/RCA product unreliable)

| Pitfall | Effect | Defence |
|---|---|---|
| Building shortfall bottom-up from events | Losses never match meters | Top-down shortfall, causes distribute it |
| Summing every unit's loss on a site | Double counting | Accounting points + flow rules |
| Missing data shown as 0 | Plant looks healthy | Null with reason, coverage % |
| Using nameplate as baseline | Huge permanent "loss" nobody owns | Demonstrated capacity per grade |
| Mixing plan and capacity figures | Contradictory totals | Two ledgers, never added |
| One availability without a denominator | Arguments, not decisions | Name the denominator |
| Micro-stops coded by operators | Coding fatigue, bad data | Auto-aggregate under threshold |
| Bare "MTTR" | Repair vs restore confusion | Print full name |
| Rule changes without versioning | History silently changes | Effective-dated, approved policies |
| Overwriting approved periods | No audit | Restatement as new revision |
| RCA ends at "operator error" | Recurrence | System-level root cause required |
| Training-only actions | Recurrence | Action strength hierarchy |
| Closing on "actions done" | No proof it worked | Effectiveness verdict over a frozen window |
| Triggers set too low | RCA backlog, superficial cases | Calibrate to 1–2 cases a month |
| Only sporadic losses analysed | Chronic losses persist | Pareto / bad-actor selection |

## 35. Golden rules

1. Shortfall is measured once, then distributed; unaccounted is always shown, signed.
2. Each lost second and each lost tonne is charged once, at the accounting point.
3. Every figure states its basis: window, ledger, denominator, revision, unit, currency.
4. Missing is stated, never zero.
5. Every setting is versioned, effective-dated and approved; history is never rewritten.
6. Stops are complete, coded, verified; coding never changes quantity, only cause.
7. Reliability KPIs use failures, not stops; zero failures is not infinite MTBF.
8. Automation recommends; a person decides and a different person approves.
9. Hypotheses are not causes until evidence verifies them; human error is a symptom.
10. A fix is done when it is proven effective, not when the task is closed.

## 36. Map to Traverse Forge

| Concept | Traverse Forge name | Code (`server/pro-act-backend/src/`) |
|---|---|---|
| Accounting point | Unit (no explicit role yet) | [02 §2](02_CURRENT_STATE.md#2-accounting-level) |
| Period | Production period (unit × shift or day) | `periods/`, `domain/plans/period-generator.ts` |
| Product slice | Period product slice | `periods/slice-resolver.service.ts` |
| Plan / capacity ledger | Plan ledger / Capacity ledger | `domain/accounting/plan-ledger.ts`, `capacity-ledger.ts` |
| Top-down with event attribution | Loss basis **computed** | `domain/accounting/period-accounting.ts` |
| OT-declared loss by reason | Loss basis **declared** | `domain/accounting/declared-ledger.ts` |
| Balance statement | Loss accounting statement | `v2/loss-statement/loss-statement.ts` |
| Stop | Production event `downtime` | `production-event/production-event.entity.ts` |
| Reason tree / failure dictionary | Code library / failure dictionary | `code-library/`, `v2/reliability/` |
| Calendar, shifts, crews | Calendar versions, crews | `calendar/`, `domain/calendar/` |
| Sustained rate per grade | Rate profile | `profiles/`, `domain/profiles/` |
| Transition standard | Transition standard | `profiles/transition-standards.service.ts` |
| Policies | Accounting policies (loss accounting, OEE, RCA, valuation…) | `periods/policy-bodies.ts` |
| Investigation, triggers, effectiveness | RCA case, `rca_policy`, effectiveness verdict | `domain/rca/`, `rca-case/` |
| OT intake | MQTT adapter, PI sync | `intake/`, `pi-sync-job/` |

Where the app differs from this document, see [02_CURRENT_STATE.md](02_CURRENT_STATE.md); where it must go, [03_TARGET.md](03_TARGET.md).

## 37. Sources

Standards are paywalled; items below are the public pages used to confirm scope and definitions. Vendor pages are marked and used only for practice, not as authority.

- ISO 22400-2 — [ISO catalogue](https://www.iso.org/standard/54497.html) · POT / PBT / APT as used in MES: [Infor MES docs](https://docs.infor.com/mes/2026.x/en-us/mesuaal/production_overview/beg1725387088865.html) · KPI calculation: [OPC UA Machinery Annex C](https://reference.opcfoundation.org/specs/OPC-40001-1/c-2)
- ISO 20815 production assurance — [ISO catalogue](https://www.iso.org/standard/89174.html) · [JPT: ISO 20815:2026 scope](https://jpt.spe.org/iso-20815-2026-expands-production-assurance-and-reliability-management-standard-to-ccs-hydrogen-ammonia-and-wind-energy)
- ISO/TS 3250 production loss categories — [ISO catalogue](https://www.iso.org/standard/79553.html?browse=tc) · [BSI summary](https://knowledge.bsigroup.com/products/petroleum-petrochemical-and-natural-gas-industries-calculation-and-reporting-production-efficiency-in-the-operating-phase-1)
- ISO 14224 — [ISO catalogue](https://www.iso.org/standard/64076.html) · mechanism vs cause: [Tetra Pak maintenance help](https://maintenance.tetrapak.com/service/tpms/help/b-features/ampc/maintenance-plan-development/failure-analysis-configuration/failure-mechanisms/failure-mechanisms.html) · 9-level taxonomy: [ReliaMag asset hierarchy guide](https://reliamag.com/guides/how-to-build-asset-hierarchy-cmms/)
- JIPM process-industry losses — [Production equipment loss (PDF)](https://leanmanufacturing.online/wp-content/uploads/2017/09/Production-equipment-loss.pdf) · [EPA: Lean & TPM](https://www.epa.gov/lean/lean-thinking-and-methods-tpm)
- OEE / TEEP — [IBM: OEE vs TEEP](https://www.ibm.com/think/topics/oee-vs-teep) · [Wikipedia: OEE](https://en.wikipedia.com/wiki/Overall_equipment_effectiveness)
- Demonstrated capacity — [AIChE CEP article (PDF)](https://aiche.org/sites/default/files/cep/20140859.pdf) · [Making Common Sense Common Practice: peak demonstrated rate](https://www.globalspec.com/reference/30578/203279/a-special-case-beta-s-dwale-plant) · [ENLYZE: maximum demonstrated speed](https://docs.enlyze.com/en/concepts/oee-management/performance/maximum-demonstrated-speed) (vendor)
- Loss categorisation in practice — [Seeq loss monitoring](https://www.seeq.com/?p=5468) (vendor) · lost production ≠ lost sales: [CLM forensic techniques](https://www.theclm.org/Magazine/articles/large-loss-forensic-investigation-techniques/473)
- MTBF / MTTR — [SMRP MTTR metric (copy)](https://www.scribd.com/document/694169486/MTTR-Fuente-SMRP) · [IBM: MTTR vs MTBF](https://www.ibm.com/think/topics/mttr-vs-mtbf)
- Reason codes, micro-stops — [Symestic downtime reason catalog](https://www.symestic.com/en-us/what-is/downtime-reason-catalog) · [Vorne: optimizing downtime reasons](https://www.vorne.com/solutions/use-cases/reduce-down-time/optimizing-downtime-reasons/) · [Guidewheel](https://www.guidewheel.com/blog/automated-downtime-tracking) (vendors)
- Bad actors, chronic vs sporadic — [Reliability Center: chronic failures](https://reliability.com/resources/articles/hidden-treasure-eliminating-chronic-failures-can-cut-maintenance-costs-up-to-60/) · [iFactory bad actors](https://ifactoryapp.com/industries/oil-and-gas/maintenance-data-analytics-mttr-mtbf-bad-actor) (vendors)
- Data reconciliation — [Yield accounting with density](https://pt.slideshare.net/alkis1256/improve-yield-accounting-by-including-density-measurements-explicitly) · [KBC Visual MESA datasheet](https://www.kbc.global/resources/downloads/visual-mesa-production-accounting-data-sheet.pdf) (vendor)
- Shift handover — [UK HSE: shift handover](https://www.hse.gov.uk/humanfactors/topics/shift-handover.htm) · [ASM Consortium: effective shift handover](https://process.honeywell.com/content/dam/process/en/documents/document-lists/doc_asm-consortium/white-papers/July%2031%202011%20-%20Effective%20Shift%20Handover.pdf)
- Prior-period amendments — [BC: amending prior production periods](https://www2.gov.bc.ca/gov/content/taxes/natural-resource-taxes/oil-gas-royalty/report/amendments) · [Opportune: prior period adjustments](https://opportune.com/insights/news/prior-period-adjustments-an-unfortunate-necessity-2)
- IEC 62740 RCA — [IEC webstore](https://webstore.iec.ch/en/publication/21810) · [iTeh catalogue](https://standards.iteh.ai/catalog/standards/iec/9d65ddc9-6663-470d-aae3-60d2518e3928/iec-62740-2015)
- PROACT — [Reliability Center: PROACT approach](https://reliability.com/the-proact-approach-to-rca) · [How to use PROACT](https://reliability.com/resources/how-to-use-proact-for-root-cause-analysis/)
- Apollo — [Realitycharting: Apollo RCA](https://realitycharting.com/apollo-root-cause-analysis-problem-solving-methodology) (vendor) · [Fishbone vs Apollo](https://www.brighthubpm.com/methods-strategies/65317-fishbone-vs-apollo-root-cause-analysis/)
- RCA triggers — [GE APM: RCA criteria](https://www.gevernova.com/software/documentation/cloud-apm/euc/race-general-reference.html) · [Plant Engineering: failure analysis cadence](https://www.plantengineering.com/setting-a-cadence-for-your-failure-analysis-efforts)
- Action strength and effectiveness — [RCA² action hierarchy](https://casrai.org/guides/rca2-action-hierarchy) · [Joint Commission: strong corrective actions (PDF)](https://jointcommission.org/-/media/jcconnect/ao/sentinel-event/guidelines-for-development-of-strong-corrective-actions.pdf) · [NSF: CAPA hierarchy and effectiveness](https://www.nsf.org/knowledge-library/capa-hierarchy-effectiveness)
- Zero-failure MTBF bound (χ², 95 %: T ÷ 2.996) — NIST/SEMATECH e-Handbook of Statistical Methods §8.4.5.1
