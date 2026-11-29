# Standards and recognised practice for downtime screens

How recognised practice maps onto Traverse Forge. Use it to word labels, ⓘ texts and answers.
Certainty markers: **[sure]** well established; **[check]** recalled from memory, verify against the
standard's text before quoting a clause, abbreviation or number in a product label or document.
The repo's own SME answers (`plans/EXPERT_REVIEW.md`, `plans/SME_ANSWERS_ALL_PHASES_2026-10-14.md`) win over
any "standard" line here; EXPERT_REVIEW §1.4 lists where the SME corrected a one-line standard.

## 1. ISO 22400-2 (KPIs for manufacturing operations management)

- **[sure]** ISO 22400-2 defines the time model and KPIs used for OEE-style availability. The repo states its base rule: planned busy time **PBT = POT − planned downtime** (EXPERT_REVIEW LA-11, Q6).
- **[check]** Availability = APT ÷ PBT (actual production time ÷ planned busy time). Abbreviations APT, POT, PBT, PDT (planned downtime) from memory.
- **[check]** ISO 22400-2 also lists MTBF, MTTF, MTTR and a corrective maintenance ratio among its KPIs; the exact names (e.g. whether MTTR is "repair" or "restoration") need checking.
- **How Forge differs [sure, from the repo]:**
  - Forge's **Scheduled availability** = run time ÷ scheduled time, where planned and external stops **inside** the schedule count as downtime. Only time outside the approved schedule is excluded (SME Q6 / Q12 / D15; guide §5.3).
  - ISO 22400 takes planned downtime out of the base. So Forge's figure is **not** ISO 22400 availability whenever planned stops sit inside the schedule. The old "ISO 22400 default" label was wrong and was corrected (DT-03, LA-11).
  - Rule for screens: never label Forge availability "ISO 22400". Name it by its denominator. The calendar-basis tile already says "not ISO 22400 availability" (`kpi-display.ts`).
  - Operational OEE is described as "ISO 22400-style" in guide §7.1; keep that "-style".
- **Micro-stops and speed loss** are performance in the OEE time model (DECISIONS 2026-10-09 "2.7 OEE time model": D = union of availability stops ≥ micro-stop threshold inside S).

## 2. ISO 14224 (reliability and maintenance data, petroleum / petrochemical)

Applies to an HDPE plant (petrochemical). **[sure]** unless marked.

- **Equipment taxonomy:** a hierarchy from industry down to part. **[check]** nine levels: industry, business category, installation, plant / unit, section / system, equipment unit (class), subunit, component / maintainable item, part. Forge's hierarchy is shorter: Organization → Plant → Unit → Asset (guide §2.1); the failure dictionary adds equipment class and maintainable item.
- **Failure data fields:** failure mode, failure mechanism, failure cause, detection method, as related but separate fields. Forge's failure dictionary follows this (SME D11; guide §2.4). Failure modes belong to the equipment class (ISO 14224 Annex B; DECISIONS 2026-10-14 "Reliability plant-data items").
- **Severity classes:** critical, degraded, incipient. Forge uses exactly these; incipient is not a failure for MTBF (`failure_events_v`).
- **Down time vs active maintenance time:** ISO 14224 separates the down time of the equipment from the active repair (maintenance) time. **[check]** exact sub-categories (preparation, active maintenance, delays). Forge shows both: mean time to restore production (outage) and mean active repair time (work-order evidence).
- **Reason codes are not failure modes.** Operational stop reasons stay separate from the ISO 14224 dictionary (SME D11). A screen must not present a reason code as a failure mode.

## 3. IEC 60050-192 (dependability vocabulary)

- **[sure]** Failure = loss of ability to perform as required (an event). Fault = inability to perform as required (a state). After a failure the item has a fault.
- **[sure]** Up time / down time = time intervals in the up state / down state.
- **[sure]** MTBF = mean operating time between failures; MTTF = mean time to failure (non-repaired items or first failure).
- **[check]** IEC 60050-192 uses **MTTR = mean time to restoration** (failure to restored) and names repair-only measures separately (mean repair time, mean active repair / active corrective maintenance time). **Clash:** Forge labels **"Mean active repair time (MTTR)"** and calls the outage figure "Mean time to restore production". SMRP practice uses MTTR for repair time; Forge's MTBF ⓘ cites SMRP 3.5.1. Rule: always print the full name next to "MTTR"; never show a bare "MTTR" tile or axis label.
- **[sure]** Zero failures gives no MTBF value; report the exposure (operating time) instead (SME D9; Forge does this).

## 4. ISA-95 (IEC 62264) and ISA-88 (IEC 61512)

- **[sure]** ISA-95 role-based equipment hierarchy: enterprise → site → area → work centre (e.g. production unit for continuous production) → work unit. Forge maps roughly: Organization ≈ enterprise, Plant ≈ site, Unit ≈ production unit, Asset ≈ equipment below it. **[check]** before claiming an exact mapping in a document.
- **[sure]** ISA-95 separates production events from accounting / performance records. Forge applies this: the coding state of a stop and the accounting workflow of its periods are separate chips (DECISIONS 2026-10-18 finding 2).
- **[check]** ISA-95 does not prescribe a detailed equipment run-state model. Forge's unit states come from the plant SME (D1): running, internal stop, planned maintenance / changeover, starved, blocked, standby, not scheduled; unknown = data-quality condition, not a state.
- **[sure]** ISA-88 is batch control (procedural states such as idle, running, held). An HDPE reactor / extruder train is continuous, so ISA-88 states rarely apply. Do not borrow ISA-88 state names for stop classes.

## 5. TPM losses

- **[sure]** Six big losses: equipment failure (breakdown) and setup / adjustment → availability; idling and minor stops, and reduced speed → performance; process defects and start-up / yield loss → quality.
- Forge mapping: breakdown → unplanned stop (failure if confirmed); setup / changeover → grade transition or planned stop; minor stops → micro-stops (threshold policy); reduced speed → slowdown / fractional impact (equivalent downtime); defects → quality loss / dispositions; start-up → see §6.
- **[check]** JIPM also publishes a process-industry loss list (shutdown, production adjustment, equipment failure, process failure, normal / abnormal production, quality defect, reprocessing). Verify before citing.
- Pareto default per SME D14: **gross lost good tonnes in scheduled production** first; duration, count and value as alternatives; recovery separate. Forge's Causes page "Rank by" starts on Lost production (computed plants).

## 6. Continuous-process specifics (HDPE)

- **Stops vs slowdowns.** A continuous unit often keeps running at reduced rate. Rate loss is performance (or fractional impact as equivalent downtime). It is never stop time, never in the stop count and never an MTBF failure. A screen that adds equivalent downtime to stopped time is wrong.
- **Rate loss needs evidence.** Performance loss is attributed only when a measurement or a measured slowdown supports it; otherwise it stays Unaccounted (PLA model §4; guide §5.3).
- **Start-up losses.** After a trip: record the physical loss type (stopped, reduced rate, off-spec) and the causal link to the trip; never turn the whole ramp-up into stopped time (SME Q10). Forge's backend has the link (`recovery_of_event_id`); Event Hub screens do not show it.
- **Grade transitions.** Own events with stopped-time, rate and quality effects. Allowance from the approved transition matrix (unit × from × to × catalyst family × operating mode); only the excess over the allowance is a loss; off-grade while running is quality, not downtime (SME Q9, E1).
- **Planned maintenance and overrun.** Freeze the approved maintenance window; time past it is "unplanned extension of planned maintenance", linked to the job, not a breakdown and not an MTBF failure (SME D4; KPI Maintenance overrun).
- **Starved / blocked.** Stays in the affected unit's availability, classed external, with the originating unit / asset linked (SME D3).
- **Standby equipment.** A stop covered by a standby that starts within the takeover window has no production impact (impact `none`); standby demands, failed starts and tests are counted apart (SME D9, Q5).
- **Unknown time.** Never fill a data gap; publish coverage and availability bounds, not a flattering figure (SME D2). Forge: "Data covers X % of the window".
- **Process trips** are always events, never micro-stops (SME D6, `tripReasonCodes`).
- **Overlapping causes.** Allocate each lost second once with a documented rule (first-out default); keep contributing causes; no universal equal split (SME Q11, D7).

## 7. Reading order and decision support (practice, not a standard)

- An operator on shift asks: what is down now, and what still needs a reason? Show ongoing stops and the uncoded backlog first, one click to Code.
- A supervisor asks: is the coding complete and right before the shift is submitted? Show coded share against the 95 % / 99 % targets and the unverified stops.
- A reliability engineer asks: which assets and failure modes repeat, and is MTBF falling? Show failures, exposure, incidents, the failure definition.
- A manager asks: how much availability did we lose, to what, and are the figures approved? Show the headline with its denominator, the class split, provisional / approved.
- Every answer ends at the stop records that make it up.

## 8. Added from web research (22 Nov 2026)

Full write-up with worked examples: `docs/foundation/01_PLA_DA_PHILOSOPHY.md` Part D. App faults named here: `docs/foundation/02_CURRENT_STATE.md`.

| Practice | What it says | Certainty | In the app |
|---|---|---|---|
| **SMRP 3.5.2 MTTR** | "Mean Time To Repair or Replace" = total repair / replacement time ÷ events, delays included; EN 15341 reads the R as *restore*; SMRP calls the difference academic | **[practice]** (copy of the SMRP sheet); settles §3's "repair vs restoration" [check] for SMRP | "Mean active repair time (MTTR)" + "Mean time to restore production", side by side |
| **ISO 14224 taxonomy** | 9 levels: industry, business category, installation, plant / unit, section / system, equipment unit, subunit, component / maintainable item, part. Levels 1–5 use / location, 6–9 equipment subdivision; level 6 is the common reporting level | **[practice]** (secondary sources agree; level-6 name varies) | Organization → Plant → Site → Unit → Asset (flat); failure dictionary adds equipment class and maintainable item |
| **ISO 14224 mechanism vs cause** | Mechanism = physical / chemical process that leads to failure (observed); cause = underlying root. Do not confuse them | **[sure]** | Separate fields in the failure dictionary |
| **JIPM process losses** | Eight process-plant losses (list in `pla-sme` standards §6); confirms §5's [check] list | **[practice]** | — |
| **Reason-code design** | 2–3 levels (4 causes selection fatigue); one-sentence operational definition per leaf; smallest actionable set; named owner; micro-stops aggregated, not coded by hand; micro-stop cut-offs of 1–5 min are conventions, no standard | **[practice]** (vendor guides agree) | Versioned tree; micro-stop threshold per unit / asset class (60 s pilot) |
| **Chronic vs sporadic** | Sporadic = large visible deviation, triggers RCA; chronic = small, frequent, accepted as normal, usually larger in total and below RCA triggers | **[practice]** (Reliability Center) | Repeat-failure and cumulative-loss triggers; no chronic view |
| **Frequency × duration (jack-knife) log scatter** | Stop count vs mean duration per reason / asset: many short = chronic (reliability), few long = acute (maintainability) | **[check]** citation (Knights, 2001) | Not built |
| **Bad actors** | Pareto of failure frequency, downtime hours or repair cost, weighted by criticality; track after the fix | **[practice]** | Bad-actor report |

Sources: [SMRP MTTR (copy)](https://www.scribd.com/document/694169486/MTTR-Fuente-SMRP) · [ReliaMag: ISO 14224 hierarchy](https://reliamag.com/guides/how-to-build-asset-hierarchy-cmms/) · [Tetra Pak: mechanism vs cause](https://maintenance.tetrapak.com/service/tpms/help/b-features/ampc/maintenance-plan-development/failure-analysis-configuration/failure-mechanisms/failure-mechanisms.html) · [Vorne: downtime reasons](https://www.vorne.com/solutions/use-cases/reduce-down-time/optimizing-downtime-reasons/) · [Symestic reason catalog](https://www.symestic.com/en-us/what-is/downtime-reason-catalog) · [Reliability Center: chronic failures](https://reliability.com/resources/articles/hidden-treasure-eliminating-chronic-failures-can-cut-maintenance-costs-up-to-60/)
