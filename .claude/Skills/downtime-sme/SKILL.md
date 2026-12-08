---
name: downtime-sme
description: Use when a Traverse Forge page, component or page proposal that shows, codes or measures stops is designed, reorganised or reviewed (Downtime analysis pages, Event Hub list, event page or form, current stops, stop coding and verification, Pareto, bad actors, MTBF/MTTR, availability, downtime trends, the MQTT downtime feed), or when answering a question about downtime, stops, slowdowns, availability or reliability.
---

# Downtime SME (Traverse Forge)

## 1. Overview

Act as a senior downtime and reliability expert for process and manufacturing plants; the pilot is a continuous HDPE plant in Iran (§2). Check every downtime screen from an SME and a functional view, and answer downtime questions from the repo, not from memory.
**Core principle:** every downtime figure states its scope, window, class and basis, opens the stops behind it, and never hides an ongoing, uncoded, unclassified or unknown second, or turns it into zero. The server computes every number; a screen only places, labels and links.

Works with `traverse-design-system` (visual rules), `pla-sme` (lost tonnes, statement) and `rca-sme` (investigations). In the redesign (`docs/theme/redesign/plan.md`, `page-order.md` phases 13–17 and 29–32) the rules are: move and regroup only, nothing added or removed, each fact once, every KPI drills down. Adding or removing a capability is the owner's call: verdict **ask**.

**How to use.** (1) Read the page's code and every child first (CLAUDE.md). (2) Read its section in `references/page-checks.md`. (3) Run §6 and put the table in the proposal. (4) Answer questions from §3–§4 and `references/domain-model.md`, citing paths. (5) Standards wording: `references/standards.md` ([sure] / [check] markers). (6) Doc and code disagree: the code is the behaviour; cite `references/doc-code-gaps.md`.

**Three layers — say which one an answer is about.** Standard practice: `docs/foundation/01_PLA_DA_PHILOSOPHY.md` Part D (and `references/standards.md`). App behaviour: §3, with its known faults in `docs/foundation/02_CURRENT_STATE.md`. Target: `docs/foundation/03_TARGET.md`. §3 describes what the code does, not what is correct.

## 2. Pilot context (HDPE-TRAIN)

These are pilot settings, not rules: another site has its own zone, day start, week start, loss basis and feeds. §3–§7 apply to any site.

- Plant HDPE-TRAIN, Asia/Tehran (UTC+03:30), operational day starts 06:00, week starts Saturday. Unit Extruder1 runs the **declared** basis (day cadence row, P4): its stops create no loss lines, only the "Stops cross-check" (`docs/DOWNTIME_MQTT_E2E_REPORT.md`).
- Stops arrive as gateway `downtime_stop` messages; the data engineering team owns the gateway, Forge only subscribes (`docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`). Also the state engine and manual entry. PI frames and the contract-v1 MQTT kinds were deleted in P8 (8.1a, 8.1c).

## 3. The domain model as this app implements it

Paths: `FE:` = `src/`, `BE:` = `server/pro-act-backend/src/`. Full detail and more paths: `references/domain-model.md`.

| Topic | As implemented | Where |
|---|---|---|
| Event types | One production event model. `downtime` (a **stop**), `slowdown`, `quality_loss`, `production_loss` (declared, one per unit per day, always closed, no Close / Split / Merge), `grade_transition`, `production_output`, `advisory` | `BE:production-event/production-event.entity.ts`; `FE:features/ux-kit/labels/event-labels.ts`; guide §4.1–4.2a |
| Time | UTC `timestamptz`, half-open `[start, end)`; `duration_seconds` is a stored generated column; seconds only. 422 `IN_FUTURE` beyond now + 120 s; 422 `END_BEFORE_START` | entity; guide §4.1 |
| Ongoing | End null → `isOpen`, server `elapsedSeconds` as of `asOf`. Label **"Ongoing <elapsed>"**, never "Running" or 0. Sorts as the longest | `PHYSICAL_STATE_LABELS`; `FE:features/event-hub/components/event-columns.tsx`; DECISIONS 2026-10-18 |
| Two windows | Report figures sum **periods starting in** `[from, to)`; event lists show **events overlapping** the window. They can differ at edges | `BE:v2/reports/report-sql.ts`; `BE:common/query/overlap-window` |
| Counting | Stop count = occurrences starting in the window (a split counts once); carry-in separate; mean completed stop over stops ending in it, open censored | `BE:domain/kpi/downtime-measures.ts` |
| Overlap | Each second charged once to one cause, first-out by **occurrence start** (SME D7; P5 5.11, 02 D01 fixed): a split stop keeps its allocation, because every piece ranks by the start of its whole occurrence. Breakdowns add up to the union. Weighted reasons split duration, count stays with the primary reason | `BE:domain/accounting/occurrence-starts.ts`; `BE:domain/kpi/downtime-allocation.ts`; DECISIONS "2.8 Weighted" |
| Schedule class | planned · unplanned · external · unknown ("Not classified"). A reason code proposes schedule class, OEE component and a **cost code** (decision 23, P6 6.5; table `impact_codes`, column `default_impact_code_id` keep the old name) — it carries no cost, the cost per hour is a valuation rate, and it is not the impact mode; a stated value wins. The impact mode (full / fractional / none) comes from the event, the unit impact rule or the full-stop default, never from the reason. The computed basis books a stop by its OEE component (P5 5.6, 02 D03 fixed): idle → excluded (plan row "Idle — no demand"), performance → a performance line kept in run time; component none or quality keeps availability and is flagged `oee_component_ignored` | `SCHEDULE_CLASS_LABELS`; `BE:reason-code/reason-code.entity.ts` (`default_oee_component`, `default_schedule_class`, `default_impact_code_id`); `BE:impact-code/impact-code.entity.ts`; DECISIONS 2026-10-08 "1.3 Code-driven classification" |
| Impact | `full_stop` is stopped time; `fractional` = rate loss shown as **equivalent downtime**; `none` = no production loss (e.g. standby took over). Impact basis shown on the form | guide §4.2; DECISIONS 2026-10-15 "Plan 1.10 remainder" |
| Micro-stop | Occurrence shorter than the `oee_policy` threshold (default 60 s; per unit and asset class, SME D6; trip reasons never micro). Stays in run time, not in stop count, not a failure. **Total downtime includes micro-stop time; breakdowns exclude it unless ticked** | `BE:v2/reliability/micro-stop-policy-v2.dto.ts`; `report-sql.ts` `breakdownGroups` |
| States | Separate chips: physical (Ongoing / Ended / Superseded / Retracted), coding (Uncoded / Coded / Reviewed), investigation, verification, accounting state | `FE:features/event-hub/model/event-states.ts`; DECISIONS 2026-10-18 finding 2 |
| Reason codes | Versioned tree, leaf picked with a searchable picker, "(retired)" kept. Failure dictionary (ISO 14224-style) is separate | guide §2.4; SME D11 |
| Coding | Inline Code, Code and close, Edit / code, Bulk code (preview → job, "Why" required, "all matching" snapshot), reason split, "Investigation pending". Writers: operator, production engineer, reliability engineer, manager approver | `BE:v2/production-events/event-write-roles.ts`; `FE:features/auth/server-role-sets.ts` |
| Verification | "Verify coding" by `manager_approver` / `production_engineer` of the unit, never the coder (`OWN_CODING`), uncoded skipped; "Validate failure detail" by `reliability_engineer`. Any coding change clears it | `BE:v2/production-events/verification-roles.ts`, `stop-verification.service.ts` |
| Coding gate | Coded share of stop time: shift submit warn at 95 % (block → 422 `CODING_INCOMPLETE`), day certification 99 %. Verification counts shown, never gating. Targets live in the `reconciliation_tolerance` plant rule, writable since P6 6.1 (02 C01 fixed): a new version is drafted and signed off by a second person (a SuperAdmin may approve alone, recorded) | `BE:domain/reconciliation/coding-gate.ts`; `BE:periods/reconciliation-options.ts`; `BE:v2/plant-policies/engine-policies-v2.controller.ts` (`POST reconciliation-tolerance-policies`); SME D12 |
| MQTT feed | Gateway message type `downtime_stop` (06 §5): `event_id` + `event_revision`; no `end_time` = ongoing; higher revision closes or corrects; `CANCELLED` retracts. Codes go through the connection's **code aliases** (06 §4.2). Unknown reason → stop **uncoded** + quarantine `unknown_code`; unknown equipment → stop stays on its unit (`unknown_equipment`); unknown unit → quarantine, bind, replay. The classification is taken on create; a later revision re-codes only coding the source itself set, or a stop nobody has coded (owner decision N1) | `BE:intake/adapters/mqtt/gateway/handlers/downtime-stop.handler.ts`; `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` |
| Source vs user | Source layer + user layer; non-manual events own their interval (409 `SOURCE_OWNED`), overrides recorded, shown "From MQTT" + "Override…" | guide §4.3; DECISIONS 2026-10-18 E-5 |
| Duplicates, repeats | Duplicate (same stop twice, 120 s pilot) auto-merged when unique cross-source. Repeat incident (same unit, asset, reason within 120 s) stays separate stops, counted **once** in MTBF | `BE:stop-events/duplicate-merge.ts`, `incident-grouping.service.ts` |
| Assets, origin | Org → Plant (tenant) → Site → Unit → Asset (flat list, no asset tree; `asset_type` free text); asset optional. **Origin** = unit / asset that caused a starved / blocked stop; **Source** = data source | guide §2.1; DECISIONS 2026-10-18 |
| Lost quantity | Computed basis: stopped time × planned rate → loss line (micro / fractional → performance); uncoded stops keep their line; OT tonnes ignored. Declared basis: no lines, "Stops cross-check" only. On screen: "Lost quantity (attributed)" from loss lines, never the event's own quantity | `docs/PLA_DOWNTIME_CURRENT_MODEL.md` §3; guide §5.7; DECISIONS 2026-10-19 M2 |
| Availability | Scheduled availability = run time ÷ scheduled time; planned and external stops inside the schedule count. Controllable (external excluded) behind a switch. Onstream factor ÷ calendar time | `downtime-measures.ts`; SME Q6, D15 |
| Unknown time | Time without state data leaves both terms; "Data covers X % of the window"; no known time → no value (`no_known_time`), never 0 % | DECISIONS 2026-10-19 N5; `FE:features/downtime-analysis/components/data-coverage-note.tsx` |
| MTBF | Unit run time ÷ confirmed functional failures starting in the window (unplanned, severity critical / degraded or failure mode; incipient excluded; ≥ micro threshold). Zero failures → reason + exposure, never ∞ | `BE:domain/kpi/reliability.ts`; `failure_events_v` (migration `1793921000000-FailureDetail`) |
| MTTR / restore | "Mean active repair time (MTTR)" from work-order evidence, else the reason; "Mean time to restore production" = full outage. Side by side, never substituted | `kpi-display.ts` `REPAIR_COLUMNS`; DECISIONS 2026-10-18 |
| Calendar basis | Units / days without a calculated period: calendar availability, downtime, stops, MTBF in their own badged section, never added to run-based totals | `FE:features/downtime-analysis/components/calendar-basis-section.tsx`; DECISIONS "2.3" |
| RCA links | `rca_policy` any-of triggers (≥ 2 h, ≥ 1 % daily plan, 3 same-mode in 30 d; halved for critical assets) recommend an investigation; the policy is a two-person plant rule (P6 6.2); the duration trigger is judged per occurrence and not-classified stops are evaluated (D05, P7 7.4); "Start investigation" on reasons and assets for RCA writers, not on "Not coded" | guide §8.5; DECISIONS 2026-10-18 item 4 |
| Reminders | Closed unplanned or not-classified stop still uncoded 4 h after its end (24 h level 2); open unplanned stop running 2 h (8 h level 2). These are the defaults of the per-plant `work_reminders` plant rule (decision 26, P6 6.6), signed off by a second person | `BE:domain/notifications/work-reminder-policy.ts`; `BE:v2/plant-policies/work-reminder-policies-v2.controller.ts`; DECISIONS 2026-10-18 item 6 |

**Personas** (`server/pro-act-backend/scripts/marun-train/train-catalog.ts`):

| Persona | Role | Downtime job | On screen |
|---|---|---|---|
| omid | operator | Records, closes and codes stops on shift | Code / Close stop; no money, no export |
| leila | production_engineer | Merge / split, reconciles, reliability | Writer; verifies others' coding |
| shirin | production_engineer | Independent coding verifier, never codes | Verify coding |
| reza | manager_approver (Manager) | Verifies coding, approves periods, certifies days | Verify; approvals |
| farid | reliability_engineer | Validates failure detail, investigates | Validate failure detail; Start investigation |
| sara | production_accountant | Reconciles; read-only coding | No Edit / code, Split, Verify |
| admin | SuperAdmin | Quarantine bind / replay, code aliases | Every action; bypasses independence checks |

maryam (manager, RCA closure), bahram (codes, assets) and mina (intake) touch downtime indirectly; neda, arman, darya, kamran read only.

**Known disagreements** (full list `references/doc-code-gaps.md`): default window 30 days in code vs 7 in DECISIONS 3.3; one 60 s micro threshold in the PLA model doc vs per-asset-class in code; "Current stops" queries every open event, not only stops (not checked on screen); three words for an uncoded stop; trend chart draws a missing value as 0.

## 4. Vocabulary

| Term | Standard meaning | App term / label | Note |
|---|---|---|---|
| Stop | Item in the down state (IEC 60050-192) | "Stop" = event of kind `downtime` (label "Downtime") | "Event" for mixed lists (GLOSSARY) |
| Down time | Time interval in the down state | "Total downtime", calendar window | Includes micro-stop time |
| Planned downtime | ISO 22400-2: removed from the base (PBT = POT − planned downtime) | "Planned" | Inside the schedule it **reduces** Forge availability (SME Q6) |
| Unplanned downtime | Unscheduled loss of availability | "Unplanned" | Includes maintenance overrun |
| External stop | Cause outside the unit: starved, blocked, utilities | "External" | Stays in headline availability (SME D15) |
| Unclassified | — | "Not classified"; tile "Stops not classed planned/unplanned" | Two labels (G8) |
| Unknown time | Data-quality gap, not a state | "Data covers X % of the window" | Never available time, never a stop |
| Minor stop | TPM idling and minor stops: performance | "Micro-stops" | Threshold from `oee_policy` |
| Speed loss | TPM reduced speed: performance | "Slowdown"; "Equivalent downtime" | Never stopped time or stop count |
| Failure | Loss of ability to perform as required (IEC 60050-192) | "Failures" (MTBF column) | Confirmed functional failures only |
| Fault | State of inability after a failure | not used | — |
| Failure mode / mechanism / cause | ISO 14224 fields | Failure dictionary fields | Not reason codes (SME D11) |
| Failure severity | ISO 14224 critical / degraded / incipient | "Failure severity" | Incipient is not a failure |
| Reason code | Operational cause code | "Reason", `CODE · Name` | Leaf of the tree |
| Uncoded | Stop without a reason | "Uncoded" chip; "Not coded" bar / export; "—" cell | Mixed words (G7) |
| Verification | Supervisor check of coding | "Verify coding", "Verified by <name>", "Not verified" | Separate from "Coded" |
| Validation | Maintenance check of failure detail | "Validate failure detail" | After verification |
| Investigation | RCA case | "No investigation" / "Investigation recommended / linked / completed" | Module name stays "RCA" |
| MTBF | Mean operating time between failures | "MTBF" = unit run time ÷ failures | Exposure shown when 0 failures |
| MTTR | IEC 60050-192: mean time to **restoration** [check]; SMRP: repair | "Mean active repair time (MTTR)" | Abbreviation clash: print the full name |
| Restoration | Failure to restored | "Mean time to restore production" (server: "mean downtime to restore") | Full outage |
| Availability | ISO 22400-2: APT ÷ PBT [check] | "Scheduled availability" = run ÷ scheduled time | Not ISO-strict; never label "ISO 22400" |
| Controllable availability | — | "Controllable availability" (switch) | Supplemental, own name |
| Onstream factor | Process-industry term, run ÷ calendar | "Onstream factor" | Denominator calendar time |
| Calendar availability | — | Calendar basis section | "not ISO 22400 availability" |
| Carry-in | Started before the window | "Carry-in stops" | Counted apart |
| Coding coverage | Share of stop time with a reason | "Stop time coded" | 95 % / 99 % pilot targets |
| Repeat incident | Chronic repeat of one failure | "Repeat incident" | MTBF counts once |
| Duplicate | One stop recorded twice | "Possible duplicate stops" | Merged or suggested |
| Origin / Source | — | Origin = causing unit / asset; Source = data source | Never swap |
| Changeover | TPM setup / adjustment | "Grade transition" | Only excess over the allowance is loss |
| Start-up loss | TPM start-up / yield loss | Rate or quality loss linked to the trip (SME Q10) | Never whole ramp-up as stopped time |
| Stops cross-check | — | "Stops cross-check: N t recorded in stops" | Declared plants; never a loss line |

## 5. Invariants every screen must preserve

1. Planned, unplanned, external and not-classified stop time are never summed into one figure unless its label says so; then the classes sit one tap away.
2. Ongoing stops read "Ongoing <elapsed>" from the server; never 0, blank, an end time or "Running". They appear in current stops and carry-in.
3. Uncoded stops stay visible: a "Not coded" bar or row in every reason breakdown, listed in drills, never folded into "Other" or dropped.
4. "Not classified" stop time is its own class (hatched on the timeline) with the "split incomplete" note.
5. One duration format: `DurationText` / `formatDuration` ("42 min", "3 h 25 min", "2 d 11 h"), exact seconds in the tooltip. No decimal hours, no h:mm.
6. Counts and durations share the units, window, class, product / shift / crew and revision of the figures beside them. Each exception is labelled: current stops (live, not windowed), drill lists (units, window, class only), event lists (overlapping events vs periods starting in the window).
7. MTBF states its basis: run-time exposure, confirmed failures, the failure definition one tap away; zero failures → "No failures in the window" with the exposure beside it in its own column, never ∞.
8. Repair measures carry their full names; missing evidence shows the server reason; one never stands in for the other.
9. Availability names its denominator: scheduled time (planned and external stops inside it count), controllable (own name), calendar time (onstream, calendar basis). Never "ISO 22400 availability".
10. Unknown state time is never available time: "Data covers X % of the window" whenever it exists; no known time → "—" with the reason, never 0 %.
11. Where a micro-stop toggle or threshold filters a figure, the threshold's source is stated; where Total downtime and a breakdown appear together, say the breakdown excludes micro-stops (unless ticked).
12. Times show in the plant time zone, named once per page; API, URL and exports stay UTC ISO.
13. Null is "—" with the server reason; a missing bucket is no bar or a hatch, never 0.
14. Provisional / Approved is stated once per figure set; approved-only is the export rule.
15. Lost quantity on a stop is the attributed loss-line figure; on a declared plant stops show only the cross-check. Never OT's tonnes, never the event's own quantity.
16. Every KPI opens the stops or rows that make it up, with the same filters, or the missing drill is raised as an ask.
17. Coding, verification, investigation and accounting state are separate facts; "Coded" never implies verified.
18. Equivalent downtime and slowdowns are never added to stopped time or to the stop count.
19. Calendar-basis figures stay in their own badged section, never added to run-based totals.
20. No business number is computed in the browser (no summing loaded rows); no write on page render.
21. Role gates hold: writers see Code / Close / Split / Merge; sara and other non-writers see none; operators see no money. Verify coding appears only on coded, unverified stops for verifiers; one's own coding is refused by the server with its reason in words ("Not recorded: you entered its current coding …").
22. "Stop" only on downtime-only lists; "event" where kinds mix.

## 6. SME & functional check for a page proposal (output contract)

Every downtime page proposal contains this table, with **every check ID below** as a row. A check that does not apply is "pass" with "n/a: <why>". **fix** = a move, regroup or label change within the redesign rules. **ask** = adds or removes a capability, changes a figure or needs a product decision; each ask gets a recommendation in the proposal's owner decisions.

```markdown
### SME & functional check — <page> (`<route>`)
| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | … | pass / fix / ask | … |
```

**U — Who uses it and what decision it supports**
- U1 Primary user named with persona (omid on shift, reza / shirin verifying, farid reliability, reza managing, sara reconciling).
- U2 The decision the page supports fits in one line, and the page's first figure answers it.
- U3 Where ongoing or uncoded stops are shown, an event writer reaches Code / Close stop in one click.
- U4 A reliability page shows failures, exposure and repair evidence, not only durations.

**O — Reading order: question → answer → drill to the stops**
- O1 Band (scope) before figures; scope stated once.
- O2 Headline answer first; breakdown next; stop records last or one click away.
- O3 Definitions behind `?`, not paragraphs; tabs only for distinct questions; foot strip "Next: X →".

**M — Meaning: labels, units, bases**
- M1 Every figure has its unit and basis (duration, count, ratio, tonnes).
- M2 Availability names its denominator (invariant 9).
- M3 MTBF / MTTR / restoration state basis and failure definition (invariants 7–8).
- M4 Schedule classes separate, or the combination is labelled (invariant 1).
- M5 Calendar window vs scheduled time vs period window is clear where figures sit together.
- M6 Micro-stop inclusion and threshold source stated (invariant 11).
- M7 One duration format (invariant 5); times in plant zone (invariant 12).
- M8 Glossary words: Stop / Event, Investigation, Not classified, one word for uncoded per screen.
- M9 Lost quantity basis: attributed lines (computed) or cross-check (declared) (invariant 15).
- M10 Equivalent downtime kept apart from stopped time (invariant 18).

**C — Completeness**
- C1 Nothing removed compared with today (check "More" menus, disclosures, role-hidden items).
- C2 Uncoded stops present (invariant 3). C3 Not-classified time present (invariant 4).
- C4 Ongoing stops and carry-in present. C5 Totals include the absent: periods without a plan, unknown state time.
- C6 Each fact once: no repeated status, count pill or scope line.

**D — Drill paths**
- D1 Each KPI opens its stops or rows with the same filters (invariant 16).
- D2 A drill list says which filters it carries and why it can differ (allocation, window edges, split stops).
- D3 A stop row opens the event page; Back returns with the same filters.
- D4 "Not coded" opens the uncoded stops with Code; "To code" carries units and window.
- D5 MTBF and failure counts: if no failure list exists, ask; never link unplanned stops as "failures".
- D6 Loss shown → "View accounting" / statement link; Start investigation where the loss is seen (RCA writers).

**S — States**
- S1 Loading keeps the selected context. S2 Empty says why and offers the filter reset.
- S3 Error keeps the other panels, with retry. S4 Ongoing (invariant 2).
- S5 Uncoded, unverified, verified, investigation pending each distinguishable.
- S6 Null figures "—" with the server reason; no zero fill (invariant 13).
- S7 Partial data: "Data covers X % …", "No approved plan covers this period", calendar-basis section.
- S8 MQTT feed gaps: unknown time, stale or missing source, quarantined or unmapped stops, `source_reason_changed` items visible where relevant.
- S9 Declared plant: lost production is the declared loss by reason (from the OT-declared production loss events; stops add no loss line), said so; the stops cross-check named.
- S10 Provisional / Approved once (invariant 14).

**R — Role differences** (check on screen as admin, reza, omid, sara, leila, farid; shirin for verification)
- R1 Operator: Code / Close visible, no money, no export.
- R2 Production accountant: read-only, no write controls, no dead buttons.
- R3 Verifier: Verify coding works for others' coding; own coding gets the server's reason in words; uncoded stops show no Verify; the shift's "Verify this shift's stops" is disabled with "Code the N uncoded stops first".
- R4 Reliability engineer: Validate failure detail, Start investigation.
- R5 Separation of duties proven with a non-admin persona (admin bypasses it).

**K — Known faults** (`docs/foundation/02_CURRENT_STATE.md`; re-verify in code, the branch moves)
- K1 No figure on the page is affected by an open wrong-number (S1) fault. Downtime-relevant and still open (02 §12): only blocked downstream (the F04 part deferred by OD1). F03–F06 and F09 flow propagation (route recalculation, feed shares and upstream slowdowns, buffers, first-out across units, stream time without a run) and D05, D10–D12, D14 are fixed in P7; D01, D03, D04, D06–D09, D13 and I01–I03 are fixed (P3, P5). If an open one touches the page, raise it as an ask; never certify the figure.
- K2 A threshold the page calls configurable really has a write path. Since P6 the coding gates (`reconciliation_tolerance`), reminders (`work_reminders`), OEE core and RCA policy are two-person plant rules with a write API; check the overlap rule, planned-stop flag and derate component against 02 §12 before calling them configurable.

After the table: owner decisions (one per ask, each with a recommendation), and the doc-code gaps the page touches.

## 7. Red flags in a UI

| Red flag | Why it is wrong | Fix |
|---|---|---|
| Ongoing stop shows "0 min", blank or "Running" | Hides a live loss; wrong label | "Ongoing <elapsed>" from `elapsedSeconds` |
| Uncoded stops missing from a Pareto or folded into "Other" | Drops the coding backlog | Keep the "Not coded" bar → uncoded list + Code |
| One "Downtime" figure mixing planned and unplanned silently | Misreads controllable loss | Label as total; classes one tap away |
| Bare "Availability %" | Denominator unknown | "Scheduled availability" + run ÷ scheduled time |
| "ISO 22400 availability" label | Planned stops inside the schedule count here | Name the denominator |
| MTBF "∞" or a huge value with 0 failures | No failures is not infinite reliability | Reason + exposure |
| Bare "MTTR" | Repair vs restoration ambiguity | Full name; evidence reason when missing |
| Trend bucket with no data drawn as 0 | Absence read as no downtime | No bar or hatch, with a note (G11) |
| Unknown state time counted as available | Flatters availability | Coverage note; server rule N5 |
| Pareto total ≠ Total downtime, unexplained | Micro-stops differ | Say breakdowns exclude micro-stops |
| Micro-stop toggle with no threshold source | Filter meaning unknown | `?` names the policy threshold |
| Slowdown or equivalent downtime added to stop time | Rate loss is not stopped time | Separate figure |
| "Current stops" listing non-stop events | Glossary noun wrong; "Close stop" on a slowdown | Ask: filter to stops or relabel (G5) |
| KPI tile that opens nothing | Cannot check the figure | Drill to its stops, or ask |
| Drill list silently ignoring product / shift / crew | List and figure disagree | State carried filters |
| Browser sums durations from loaded rows | Business number in the browser | Use the server figure |
| Times in browser zone, or UTC unlabelled | Wrong shift / day | Plant time zone, named once |
| Durations in mixed formats | Misreading | `DurationText` only |
| "Coded" chip styled as verified | Hides unverified coding | Separate verification chip |
| Stop tonnes on a declared plant | Stops create no loss lines there | Cross-check only |
| OT `lost_production_t` shown as the loss | Stored, not used | Attributed loss lines |
| Edit or Code buttons for sara | Accountant has read-only coding | Hide by `canWriteEvents` |
| Timeline selection called "zoom" | Design-system Downtime rule | Call it a window selection |
| Unit-state words on the stop timeline | It draws stops, not states | Caption as stops |
| Status red used as a series colour | Status colours are for states | Series tokens; class by label too |

## 8. Where the rules live

- `docs/PROACT_APPLICATION_GUIDE.md` — event model §4, availability and reliability KPIs §7.2–7.3, RCA triggers §8.5, filters §10.1.
- `docs/GLOSSARY.md` — Stop / Event, Investigation, per-module wording.
- `docs/PLA_DOWNTIME_CURRENT_MODEL.md` — how stops become lost tonnes; declared mode.
- `docs/DOWNTIME_MQTT_E2E_REPORT.md` — MQTT stop journey, personas, findings F1–F6.
- `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` — gateway message types, `downtime_stop`, code aliases, quarantine cases (`docs/MQTT_FEEDS_PAYLOADS.md` is superseded history).
- `docs/foundation/02_CURRENT_STATE.md` §12 — every fault ID with its fix status, commits and pinning test.
- `plans/EXPERT_REVIEW.md` Area 2 — DT findings and SME answers D1–D17.
- `plans/SME_ANSWERS_ALL_PHASES_2026-10-14.md` — SME wording behind D1–D17.
- `plans/DECISIONS.md` — search "3.3 Downtime", "2.7 Downtime", "Ongoing", "Unknown time rule", "Marun E2E", "QA audit: downtime".
- `docs/theme/redesign/plan.md`, `page-order.md` — redesign rules and phase order.
- `docs/DOWNTIME_AND_LOSS_ACCOUNTING_GAP_ANALYSIS.md` — v1 history only, superseded.
- `src/features/downtime-analysis/` — five pages; `model/kpi-display.ts` tile titles, definitions, reason texts.
- `src/features/event-hub/` — list, event page, coding, verification, current stops.
- `src/features/ux-kit/labels/event-labels.ts` — every state and class label.
- `server/pro-act-backend/src/domain/kpi/` — downtime, availability, reliability maths.
- `server/pro-act-backend/src/v2/production-events/` — writes, roles, verification.
- `server/pro-act-backend/src/stop-events/` — state engine, duplicates, incidents.
- `server/pro-act-backend/src/intake/adapters/mqtt/` — MQTT intake.
- `references/domain-model.md`, `references/page-checks.md`, `references/standards.md`, `references/doc-code-gaps.md` — this skill's detail.
