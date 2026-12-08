# Standards and practice behind PLA screens

Marks: **[sure]** well established, safe to name; **[check]** read the source text before quoting symbols or clause numbers; **[repo]** what this app does or what its SME ruled (`plans/EXPERT_REVIEW.md`, `plans/DECISIONS.md`). Where the SME corrected a "standard" one-liner, the SME answer wins (EXPERT_REVIEW §1.4).

## 1. ISO 22400-2 — manufacturing operations KPIs

- ISO 22400-2:2014, *Automation systems and integration — Key performance indicators (KPIs) for manufacturing operations management — Part 2: Definitions and descriptions*. **[sure]**
- Time model and KPIs as commonly cited **[check]**: planned busy time PBT = planned operation time − planned downtime; actual production time APT; Availability = APT / PBT; Effectiveness = planned run time per item × produced quantity / APT; Quality ratio = good quantity / produced quantity; OEE index = Availability × Effectiveness × Quality ratio.
- **How this app differs [repo]:** Operational OEE (`server/.../domain/kpi/operational-oee.ts`) uses S = scheduled time after calendar exclusions and D = availability-stop time inside S. Planned and external stops inside the schedule count against availability (SME Q6, Q12; D04 default kept). Only time outside the approved schedule is excluded. So the app's availability is lower than ISO availability whenever planned stops fall inside the schedule. The old "ISO 22400" label on that option was wrong and was removed (LA-11, DT-03).
- Screen rule **[repo]**: name it "OEE" with its policy label and denominator, and "Reconciled PLA OEE" for the GE-style figure (`TREND_POLICY_LABELS`, owner 24 Oct 2026: no "Operational", no "(ISO 22400)"). Never write "ISO 22400 availability" on a Forge screen.
- Reconciled PLA OEE **[repo]** (`reconciled-oee.ts`): T = good + LA + LP + LQ; A = (G + LP + LQ) / T, P = (G + LQ) / (G + LP + LQ), Q = G / (G + LQ), OEE = G / T. Needs a fully classified loss basis, else every factor is unavailable. It is a loss-accounting ratio, not the ISO KPI.

## 2. TPM — Nakajima's six big losses

- Nakajima, *Introduction to TPM* (1988): OEE = Availability × Performance × Quality over six big losses **[sure]**: equipment failure, setup and adjustment (availability); idling and minor stops, reduced speed (performance); process defects and rework, reduced yield at start-up (quality).

| Big loss | How this app books it **[repo]** |
|---|---|
| Equipment failure | `full_stop` downtime ≥ micro-stop threshold → availability ("Equipment downtime loss") |
| Setup and adjustment | Grade transition events against an approved transition matrix; allowance and overrun lines, own statement row "Transition loss" (TPM puts setup under availability; the app keeps it apart) |
| Idling and minor stops | `full_stop` shorter than the micro-stop threshold (60 s default, per asset class) → performance |
| Reduced speed | `fractional` stops and measured slowdowns → performance, only with rate evidence (SME Q4); otherwise Unaccounted |
| Defects and rework | Quality loss events and lot dispositions → quality; accepted rework is not good output (E3) |
| Start-up / reduced yield | Recorded by physical effect and linked to the triggering trip, never all turned into stopped time (SME Q10) |

## 3. Production loss accounting in continuous process plants

Practice the SME confirmed for this app:
- **Top-down balance.** Measure the shortfall once against a baseline, then attribute it to causes; never build the loss from event estimates (`docs/PLA_END_TO_END_ANALYSIS.md` §1). **[sure as practice, repo]**
- **Two baselines.** Plan attainment and capacity (approved sustainable capability by grade, not nameplate, not a momentary peak); two views of one event, never added (SME Q1, Q16). **[repo]**
- **Loss tree.** Shortfall → loss kind → reason → event; default Pareto = gross lost good tonnes in scheduled production, duration / count / value as alternatives, recovery separate (SME D14). **[repo]**
- **Gross losses, separate recovery.** Losses stay gross; recovery above the planned rate is its own gain line; Σ losses − Σ recovery = net; a recovery counts once against the same baseline; the original downtime stays for reliability (SME Q2). **[repo]**
- **Unaccounted is a control figure.** It is reported, categorised when explained in part (measurement adjustment, timing / inventory, source-data gap, unexplained cause), and tracked against plan and shortfall with an improvement target (SME R7: < 2 % of gross loss, a **pilot** setting; the app uses the shortfall as denominator, PA to confirm). No unsupported negative balancing line (R9). Bridges only by production accounting with category, evidence, independent approval and limits (R8). **[repo]**
- **Tolerance from measurement uncertainty.** No universal 0.5–2 %; any tolerance needs a denominator, threshold, approval and residual category (SME Q15). Default zero. Uncertainty budgets per boundary give u_c and U = k·u_c with k = 2 (`/measurement-uncertainty`), in the manner of the GUM, JCGM 100:2008 **[sure on GUM]**; a budget becomes a unit's tolerance only by explicit adoption. **[repo]**
- **One source per boundary; missing stays missing.** Approved source hierarchy, every substitution flagged, never interpolate silently, never zero; no defensible source → provisional or open (SME Q18). **[repo]**
- **Maker–checker and close.** Record and review per shift, reconcile the production day, close the financial month with plant management and finance; late data → restated new version with delta, original kept; operational date ≠ posting date (SME R1–R5, Q7). **[repo]**
- **Declared (OT top-down) basis.** The reason split has no measurement behind it, so supervisor verification of coding stays mandatory; A / P / Q are labels; no OEE or capacity view (`docs/PLA_DECLARED_MODE_PLAN.md` §4.8). DECISIONS 27 Oct calls this "ISO 22400 / Meridium PLA practice"; the SME cites "GE PLA" (Q15). **[check vendor product names before citing]**
- Data reconciliation of plant balances with measurement uncertainty is also described in VDI 2048 **[check]**; the app does not implement it — do not present it as an app rule.

## 4. Management accounting of losses — valuation views

| View | Question it answers | Notes |
|---|---|---|
| Contribution margin | Cash forgone on output not sold | Price − variable cost per unit × lost units; the right measure for a lost sale **[sure]** |
| Standard cost | What the lost units would have cost at standard | An absorption figure, not cash lost **[sure]** |
| Operational cost | Cost that runs while the unit is stopped | Cost per hour from impact codes, per hour of downtime **[repo]** |
| Economic impact | Non-overlapping economic parts | Lost contribution (only when demand is constrained), scrap, downgrade price difference, rework cost + yield loss + displaced contribution (SME V2, V3; valuation 2.8.0) **[repo]** |

Rules **[repo]**: one view at a time, never summed or stacked (DECISIONS 2026-10-10 "Loss tree and values", guide §5.5); the default view comes from the approved valuation policy; an approved revision keeps the view frozen at approval; every valued loss is stored and shown in USD only (owner decision 9, valuation 2.9.0, `domain/valuation/reporting-currency.ts`); a cost in another currency has no value, reason `currency_not_usd`, never a guessed rate (`domain/valuation/fx.ts`); exchange rates and the IRR switch are removed, and a provisional-FX flag survives only on stored history from before 2.9.0; nothing is valued before finance approves the policy; nothing is converted in the browser.

"Demand constrained" in this app means demand was not met, so lost output is a lost sale (`domain/valuation/economic-parts.ts`: lost contribution "only when demand was constrained"). Some literature uses "demand-constrained" for a plant limited by demand — say it in plain words on screen.

## 5. What not to claim on a screen

- An ISO 22400 label on the app's availability or OEE.
- "OEE" for the reconciled PLA OEE without its own name.
- A tolerance percentage as an industry standard.
- SME pilot values (95 % shift and 99 % day coding coverage, 2 % unaccounted target, RCA trigger ≥ 2 h or ≥ 1 % of daily plan) as standards: they are policy settings to calibrate on plant data (EXPERT_REVIEW §2.1).

## 6. Added from web research (22 Nov 2026)

Full write-up with worked examples: `docs/foundation/01_PLA_DA_PHILOSOPHY.md` Part C. App faults named here: `docs/foundation/02_CURRENT_STATE.md`.

| Practice | What it says | Certainty | In the app |
|---|---|---|---|
| **ISO 20815** (production assurance, ed. 2026) + **ISO/TS 3250:2021** (loss accounting) | Harmonised production-loss categorisation and production efficiency for upstream, midstream, downstream and petrochemical; categories include planned / unplanned events, turnaround, modification, pre-production, flaring / venting, injection, accounting period; supplements ISO 14224 | **[sure]** of scope; **[check]** category definitions and formula (paywalled) | No mapping; loss classes are the app's own |
| **TEEP and loading** | Loading = scheduled ÷ calendar time; TEEP = OEE × loading; OEE for daily improvement, TEEP for capacity strategy. Sources differ on whether planned downtime is inside OEE | **[sure]** | No TEEP figure; capacity ledger and capacity gap carry planning losses |
| **JIPM process-plant losses** | Shutdown, production adjustment, equipment failure, process failure, normal production loss, abnormal production loss, quality defect, reprocessing | **[practice]**; secondary sources quoting the JIPM TPM Encyclopedia | Not used as a list; closest are loss kinds + schedule classes |
| **Demonstrated capacity** | No universally accepted definition of plant capacity; demonstrated = measured from operating performance (e.g. best sustained multi-day run); product-specific | **[practice]** (AIChE CEP) | Sustained rate per unit × product × mode, versioned |
| **Accounting points and consolidation** | Loss booked once at accounting points; series lines account at the constraint, upstream stops count only while it is starved; site = Σ boundary points | **[practice]** | Unit only; plant totals add every unit (02 F01); the boundary rule exists only in `GET /v2/reports/site-loss` |
| **Data cadence vs grain** | Finer data → aggregate; coarser → raise the grain or prorate and flag "estimated"; never present an estimate as measured | **[practice]** | Output events prorated; declared figures need an exact window (02 §5.2, I10; external reports are removed in P8 <!-- pending P8 -->) |
| **Running product from evidence** | Product slices follow the product actually made (grade tag, MES order, transition event), not only the plan | **[practice]** | Slices from plan or default profile only (02 P03) |
| **Lost production ≠ lost sale** | Make-up capacity or inventory may cover orders; forensic loss accounting checks this | **[practice]** | Demand status per product; see the "demand constrained" wording note in §4 |
| **Prior-period amendments** | Late corrections are amendments to the production period, kept with their date; regulators allow years (e.g. 72 months in British Columbia) | **[practice]** | Restatement as a new revision with delta |

Sources: [ISO 20815](https://www.iso.org/standard/89174.html) · [ISO/TS 3250](https://www.iso.org/standard/79553.html?browse=tc) · [IBM: OEE vs TEEP](https://www.ibm.com/think/topics/oee-vs-teep) · [JIPM losses (PDF)](https://leanmanufacturing.online/wp-content/uploads/2017/09/Production-equipment-loss.pdf) · [AIChE CEP (PDF)](https://aiche.org/sites/default/files/cep/20140859.pdf) · [CLM: lost sales](https://www.theclm.org/Magazine/articles/large-loss-forensic-investigation-techniques/473) · [BC amendments](https://www2.gov.bc.ca/gov/content/taxes/natural-resource-taxes/oil-gas-royalty/report/amendments)
