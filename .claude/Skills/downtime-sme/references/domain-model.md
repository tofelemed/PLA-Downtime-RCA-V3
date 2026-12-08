# Downtime domain model, as Traverse Forge implements it

Detail behind SKILL.md §3. Paths: `FE:` = `src/`, `BE:` = `server/pro-act-backend/src/`, others from the repo root.
"Code" means read in the source on 12 Nov 2026; "doc" means stated in a doc and not re-checked in code.
Where a doc and the code disagree, see `doc-code-gaps.md`.

## 1. Event types (physical type)

Every stop, slowdown, quality loss, grade transition, output record, advisory and declared loss is one
**production event** on a unit, optionally on an asset (guide §4.1). Labels: `FE:features/ux-kit/labels/event-labels.ts`
(`PHYSICAL_TYPE_LABELS`). Entity: `BE:production-event/production-event.entity.ts`.

| `physical_type` | Screen label | What it is | Loss role |
|---|---|---|---|
| `downtime` | Downtime; noun "stop" (glossary) | The unit or asset is stopped | Computed basis: stopped time × planned rate → loss line. Declared basis: none, "Stops cross-check" only |
| `slowdown` | Slowdown | Running at reduced rate. Derived from analog thresholds or recorded | Performance. Never a stop, never in stop count. Quantity from its own measure, capped by measured totals |
| `quality_loss` | Quality loss | Off-spec output | Own declared quantity, capped by gross − good |
| `production_loss` | Production loss | OT's declared loss for one unit and day (declared basis) | Its shortfall, split by reason share. Always closed. No Close stop, Split or Merge (guide §4.2a) |
| `grade_transition` | Grade transition | Product change | Only the excess over the approved transition allowance is a loss (guide §5.3, SME Q9) |
| `production_output`, `advisory` | Production output, Advisory | Output record; information event | Not a loss |

Source of the loss rules: `docs/PLA_DOWNTIME_CURRENT_MODEL.md` §3 and §10 (doc).

## 2. Time, duration and windows

- Times are UTC `timestamptz`, half-open `[start, end)` (guide §4.1).
- `duration_seconds` is a STORED generated column (`production-event.entity.ts`, `DURATION_SECONDS_EXPRESSION`). Seconds are the only unit.
- **Open event:** `end_time` null. The API sends `isOpen`, `elapsedSeconds` and `asOf`; the server computes elapsed time (code: `event-hub/components/current-stops-panel.tsx` refreshes every 30 s).
- Open label is **"Ongoing"**, never "Running" (DECISIONS 2026-10-18; `PHYSICAL_STATE_LABELS.open`). Closed is "Ended".
- Future start or end beyond now + 120 s → 422 `IN_FUTURE`; end at or before start → 422 `END_BEFORE_START` (guide §4.1, DECISIONS 2026-10-19).
- Sort by duration: an open event sorts as the **longest**. `minDurationSeconds` uses elapsed time for open events (DECISIONS 2026-10-18 E-1).
- **Two window rules exist:**
  - Report figures (tiles, Pareto, trend, reliability) sum **periods that start in `[from, to)`** (code: `BE:v2/reports/report-sql.ts`, `SHOWN`).
  - Event lists (Event Hub, Stop records, drill lists, timeline) show **events overlapping the window** (code: `BE:common/query/overlap-window`).
  - So a list and the figure above it can differ at window edges. DECISIONS 2026-10-09 "3.3 Reason drill-down" says this must be stated on the page.
- Stop count = occurrences **starting** in the window. Carry-in = started earlier, still running into it. Mean completed stop = full duration of occurrences **ending** in the window; open stops are censored (code: `BE:domain/kpi/downtime-measures.ts`, `countKpis`).
- A split stop keeps one `occurrence_id`, so it counts once.
- A stop across a shift or day boundary is clipped into each period (doc: PLA model §3).
- Overlapping stops: each second is charged once to one cause. Default first-out (SME D7, `oee_policy` v2), ranked by the start of the whole occurrence so a split stop keeps its allocation (P5 5.11, 02 D01 fixed; `BE:domain/accounting/occurrence-starts.ts`), one `CauseAllocator` for ledgers and KPI breakdowns, so every breakdown adds up to the union (EXPERT_REVIEW DT-06; code `BE:domain/kpi/downtime-allocation.ts`).
- Weighted multi-reason stops (`reason_weights`, ≤ 10 reasons): the duration breakdown splits by weight; the stop count stays under the primary (largest) reason (DECISIONS "2.8 Weighted multi-reason stops").
- Display: plant time zone through `FE:features/ux-kit/plant-time.tsx` and `usePlantFormat`. Durations only through `FE:features/ux-kit/duration-text.tsx` / `format/duration.ts`: "42 min", "3 h 25 min", "2 d 11 h", exact seconds in the tooltip. A bare h:mm is not used (UX audit C-3).
- Production days: date picks map to the plant's operational day start (06:00 on HDPE-TRAIN), `FE:features/downtime-analysis/model/production-day-range.ts`.

## 3. Classification axes and states

Independent axes (guide §4.2):

| Axis | Values → label |
|---|---|
| Schedule class | `planned` Planned · `unplanned` Unplanned · `external` External · `unknown` **Not classified** |
| OEE component | availability · performance · quality · idle · `none` "No OEE impact" |
| Impact mode | `full_stop` Full stop · `fractional` "Partial (fraction of rate)" · `measured` Measured · `none` No impact |
| Impact basis | approved impact rule of the asset, standby takeover, stated by a person, derived from unit state or source (DECISIONS 2026-10-18 Marun follow-ups) |

States, each its own chip (`FE:features/event-hub/model/event-states.ts`):

| Dimension | Values → label |
|---|---|
| Physical | open **Ongoing** · closed Ended · superseded · retracted |
| Coding | uncoded **Uncoded** (warning) · coded Coded · reviewed Reviewed |
| Investigation | none "No investigation" · required "Investigation recommended" · linked · completed |
| Verification | "Verified by <name>" / "Not verified" (supervisor) and failure-detail validation (maintenance) |
| Accounting | `accountingState` chip "Accounting: in review" etc., shown beside coding, never instead (DECISIONS 2026-10-18 finding 2) |

- Only `full_stop` downtime is stopped time. `fractional` is a rate loss reported as **equivalent downtime**. `none` = equipment event without production loss, e.g. standby took over (guide §4.2).
- A reason code **proposes** schedule class, OEE component and cost code (decision 23, P6 6.5: the old "impact code"; table `impact_codes` and column `default_impact_code_id` keep the name; a cost code carries no cost); a value the user sends wins and is flagged `overridesDefault` (DECISIONS 2026-10-08 "1.3 Code-driven classification").
- Active `coding_default` rules fill open axes when MQTT gateway and state-engine events are created (PI frames are removed in P8 <!-- pending P8 -->). Precedence: stated value > reason-code default > rule > event-type default (DECISIONS 2026-10-18 item 8).
- Clearing a reason uncodes the stop, clears verification and gives back the axes the code had filled (DECISIONS 2026-10-18 "clearing a stop's reason", R1).

## 4. Micro-stops, impact rules, slowdowns

- Micro-stop = a stop occurrence shorter than the `oee_policy` threshold. D04 default 60 s. SME D6: thresholds per unit and **asset class** (pilot 120 s for operator-cleared bagger / conveyor stops); reason codes listed as process trips are never micro-stops (code: `BE:v2/reliability/micro-stop-policy-v2.dto.ts`, `tripReasonCodes`).
- The test uses the **whole occurrence**, not the part inside the window (DECISIONS 2026-10-13 DT-09).
- A micro-stop stays in run time (performance loss), is not in `stop_count`, and is not an MTBF failure (code: `downtime-measures.ts`, `reliability.ts` `eligibleFailures`).
- **Total downtime includes micro-stop time; breakdowns exclude it unless "Micro-stops" is ticked** (code: `downtime_total` sums every allocated second; `report-sql.ts` `breakdownGroups` keeps `stopKind = 'availability'` unless `includeMicroStops`). So the Pareto total and the Total downtime tile differ by the micro-stop time by default.
- Unit impact rules (`unit_impact_rules`, maker-checker per unit and asset): `full_stop`, `fractional` (0 < f ≤ 1) or `none`; standby takeover within 60 s (pilot) → impact `none` (DECISIONS 2026-10-15 "Plan 1.10 remainder").
- Reduced-rate spans become slowdown events (performance, unplanned). With a rated value: derate = 1 − mean ÷ rated; without: an unquantified `measured` slowdown with no claim (same row).
- Ramp-up after a trip: record the physical loss type (stopped / reduced rate / off-spec) **and** the link to the trip; never turn the whole ramp-up into stopped time (SME Q10, EXPERT_REVIEW §1.2). The backend carries `recovery_of_event_id` for this link; no Event Hub screen exposes it (code search).

## 5. Reason codes and coding

- Reason codes are a versioned, tenant-wide tree; operators pick a leaf with a searchable picker; a retired code shows "(retired)" (guide §2.4). Name shown as `CODE · Name` (`FE:features/event-hub/model/code-names.ts`).
- Failure dictionary is separate from reason codes (SME D11, ISO 14224-style): equipment class, maintainable item, failure mode, mechanism, cause, detection; "pending" allowed. Failure severity: critical / degraded / incipient.
- Ways to code (Event Hub): inline **Code** on uncoded rows and current stops (PATCH `reasonCodeId` with If-Match); **Code and close** in the close dialog; **Edit / code** form; **Bulk code** (preview, then a job; a written "Why" is required; "all matching" through a server selection snapshot); reason **split** by percent or seconds; **Investigation pending** instead of a reason (DECISIONS 2026-10-13 FE-06/07, SME D12/D13).
- Event writers (`EVENT_WRITERS`): operator, production engineer, reliability engineer, manager approver. Everyone else gets 403 (code: `BE:v2/production-events/event-write-roles.ts`; UI mirror `canWriteEvents` in `FE:features/auth/server-role-sets.ts`).
- "To code" quick filter = uncoded downtime of the same units and window.

## 6. Verification and gates

- **Verify coding** (supervisor): `manager_approver` or `production_engineer` of the stop's unit. Never the person who entered the current coding (`OWN_CODING`); uncoded stops are skipped (`NOT_CODED`); bulk verification never fails as a whole (code: `BE:v2/production-events/verification-roles.ts`, `stop-verification.service.ts`).
- **Validate failure detail** (maintenance): `reliability_engineer`, after supervisor verification.
- Any later coding change clears verification. A changed reason split clears it too.
- Each stamp is an event revision (DECISIONS 2026-10-18 item 1).
- "Verify this shift's stops" is disabled with "Code the N uncoded stops first" while any stop is uncoded (DECISIONS 2026-10-19 N8).
- **Coding gate** on shift submission: coded share of stop time, `warn` default at 95 %, `block` → 422 `CODING_INCOMPLETE`. **Day gate** at 99 % on day certification (SME D12; code `BE:domain/reconciliation/coding-gate.ts`). The targets are the `reconciliation_tolerance` plant rule, writable since P6 6.1 (`POST /v2/reconciliation-tolerance-policies`, `BE:v2/plant-policies/engine-policies-v2.controller.ts`): a new version needs a second person's sign-off, a SuperAdmin may approve alone and it is recorded (02 C01, C02 fixed). Verification counts are shown with the gate as information, never part of it.
- Declared basis: the gate counts production loss events (coded share of the shortfall, `LOSS_EVENT_UNCODED`) (guide §6.1).

## 7. Sources

- Sources: the MQTT gateway, the state engine (`source_kind = derived`) and manual entry (guide §4.3). PI event frames, external reports and CSV import are removed in P8 <!-- pending P8 -->.
- **Source layer and user layer:** the effective value is the source overlaid by people's coding. A re-sync keeps user work. Non-manual events own their interval: PATCH answers 409 `SOURCE_OWNED`; overriding is recorded (DECISIONS 2026-10-18 E-5).
- **Gateway message type `downtime_stop`** (`docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` §5): `event_id` (identity), `event_revision`, unit and equipment, `start_time`, `end_time` (null = ongoing), reason, stated schedule class, status. Handler: `BE:intake/adapters/mqtt/gateway/handlers/downtime-stop.handler.ts` (P3 3.6).
  - Open message → ongoing stop; a higher revision closes or corrects it; `CANCELLED` retracts it; a duplicate delivery is counted and ignored; the same revision with other content is an `order_conflict` (02 I01).
  - Codes go through the connection's **code aliases** (06 §4.2). Unknown reason → stop created **uncoded** + quarantine item `unknown_code`. Unknown equipment → the stop stays on its unit (`unknown_equipment`). Unknown unit → no stop, quarantine, bind then replay.
  - The classification is taken on create. A later revision re-codes only coding the source itself set, or a stop nobody has coded (owner decision N1); people's coding is never overwritten.
  - A revision of a stop people merged lands on the superseded original and opens `late_correction`.
  - Evidence: `docs/DOWNTIME_MQTT_E2E_REPORT.md` §2.
- The gateway belongs to the data engineering team; Forge only subscribes and parses the contract's payloads (guide §9).
- **Derived stops** (state engine): internal stop → unplanned, planned stop / changeover → planned, starved / blocked → external, standby → planned; running and not scheduled give nothing; **unknown time is never a stop** (DECISIONS 2026-10-15 "State engine").

## 8. Duplicates, repeats, incidents, split, merge

- Duplicate = one stop recorded twice (manual / MQTT / state engine), same unit and asset, start within 120 s (pilot). Unique cross-source pairs merge automatically; others are suggestions. Filter "Possible duplicate stops only" (code: `BE:stop-events/duplicate-merge.ts`).
- Repeat incident = stops of one unit, asset and reason starting ≤ 120 s after the previous one ended. They stay separate stops with their own durations; **MTBF counts the incident once**. Badge "Repeat incident"; filter "Possible repeat stops only"; a person's "new failure" mark breaks a chain (code: `BE:stop-events/incident-grouping.service.ts`).
- Split cuts a stop in time; merge joins stops of one unit; both keep the originals as superseded evidence and need a reason (MQTT e2e §3).

## 9. Assets and origin

- Hierarchy: Organization → Plant (tenant) → Site → Unit → Asset (guide §2.1 omits Site; `calendar/entities/site.entity.ts`, `units.site_id`). Assets are a flat list under a unit, no parent asset. Most stops carry no asset; the Event Hub shows the asset under the unit when it differs.
- **Origin** unit / asset = the unit or asset that caused a starved / blocked stop (SME D3). **Source** = the data source ("MQTT", "State engine · Derived"). Never swap the words (DECISIONS 2026-10-18).
- Starved / blocked stays in the affected unit's availability, classed external.

## 10. Lost quantity on stops

- **Computed basis** (default): lost tonnes = stopped time × planned rate (plan ledger; planned rate = shift target ÷ scheduled time). Full stop ≥ micro threshold → availability line; fractional or micro → performance. Uncoded stops still get their loss line, without a reason. Coding moves tonnes between reasons; it never changes them. OT's `lost_production_t` is stored, not used (doc: PLA model §3).
- **Declared basis** (a unit whose loss policy says declared and a PLA cadence row applies, P4; HDPE-TRAIN Extruder1 runs it): stops create **no** loss lines. "Stops cross-check" = stop time × planned rate, shown beside the declared shortfall, never a line (guide §5.7, GLOSSARY).
- A stop's lost quantity on screen is **"Lost quantity (attributed)"**: the loss lines of the periods (approved, else draft), never the event's own quantity (DECISIONS 2026-10-19 M2).
- "Lost production by stop reason" (Causes page) = loss tree `kinds=availability`, plan ledger, quantity or contribution margin; micro-stop and derate losses are not in it (DECISIONS 2026-10-13 FE-08). On a declared plant it holds the availability loss lines of the production loss events the OT system declares (the declared shortfall split by each reason's share, `declared-ledger.ts`); stops add no loss line of their own, and the page opens on "Downtime reasons" (MQTT e2e F3; code `use-causes-mode.ts`). Corrected 2026-11-13 (page 15 UI review): HDPE-TRAIN lists 121 t by three reasons, so it is not empty by construction.
- Every event page has **View accounting** → the Accounting statement on the event's period; disabled with "No accounting period covers this event yet" (guide §5.6).

## 11. Downtime KPIs (server)

Computed in the calculation run, stored in `kpi_results` with numerator and denominator. Null values carry a reason (code: `BE:domain/kpi/downtime-measures.ts`; display `FE:features/downtime-analysis/model/kpi-display.ts`).

| Metric | Tile title | Definition (server) |
|---|---|---|
| `downtime_total` | Total downtime | Every stop second once, calendar window (includes micro-stops and time outside the schedule) |
| `downtime_in_schedule` | Downtime in schedule | Stop time inside scheduled time; reconciles with scheduled availability |
| `downtime_planned` / `_unplanned` / `_external` | Planned / Unplanned / External | Availability stops of that class |
| `unknown_time` | Stops not classed planned/unplanned | Stop time with schedule class unknown (not unrecorded time) |
| `microstop_time` | Micro-stops | Below the threshold |
| `downtime_equivalent` | Equivalent downtime | Partial-impact loss as time at the reference rate |
| `downtime_maintenance_overrun` | Maintenance overrun | Planned stops past their approved planned end; counted unplanned, not failures (SME D4) |
| `coded_downtime_ratio` | Stop time coded | Coded stop seconds ÷ all stop seconds (stops and micro-stops) |
| `stop_count`, `carry_in_count` | Stops, Carry-in stops | Availability occurrences starting in / carried into the window |
| `mean_stop_duration` | Mean completed stop | Completed stops ending in the window |
| `scheduled_availability` | Scheduled availability | Run time ÷ scheduled time |
| `controllable_availability` | Controllable availability | Same, stops classed external not counted (switch "Show controllable view", `controllable=1`) |
| `onstream_factor` | Onstream factor | (Calendar − total downtime) ÷ calendar time |

- With a schedule class filter, total and stops are that class's breakdown cells; every other figure is returned without a value, reason `not_by_schedule_class` "Not split by schedule class" (DECISIONS 2026-10-19 Q2).
- Server reason texts: `kpi-display.ts` `REASONS` (e.g. `no_failures` "No failures in the window", `repair_evidence_missing` "No repair evidence", `no_known_time` "No state data covers this window").
- **Calendar basis** (units / days with no calculated period): calendar availability, total and unplanned downtime, stop count, MTBF over calendar run time, in its own section, never added to run-based totals; badge "Calendar basis — no plan or calendar for these units/days" (DECISIONS "2.3 Calendar-basis downtime KPIs"; `calendar-basis-section.tsx`).

## 12. Availability and unknown time

- Stops inside the schedule reduce availability, **planned and external included**; only time outside the approved schedule is excluded (guide §5.3; SME Q6, Q12, D15).
- Unknown state time (no data, stale, bad quality, unmapped; SME D2) leaves both terms: availability = (run − U) ÷ (scheduled − U); onstream = (calendar − downtime − U) ÷ (calendar − U); MTBF exposure − U. No known time → no value, reason `no_known_time`, never 0 % (DECISIONS 2026-10-19 N5).
- The page says "Data covers X % of the window" with the ⓘ "Time without state data is not counted as scheduled or available time, nor in MTBF", and "N periods in this window: No approved plan covers this period · Open Plans" (`data-coverage-note.tsx`).
- OEE availability (`/reports/oee`) is not adjusted for unknown time (same decision).

## 13. MTBF, MTTR and restoration

Code: `BE:domain/kpi/reliability.ts`; failure view `failure_events_v` (migration `BE:database/migrations/1793921000000-FailureDetail.ts`).

- **Failure** (D13, SME D8): an unplanned downtime event with failure severity critical or degraded, or with a failure mode and no severity yet; an incipient finding is not a failure. A failure work order overlapping a coded stop of the same asset counts once. Shorter than the micro threshold → not a failure. Planned stops, slowdowns and advisories never count.
- **MTBF** = operating exposure (the unit's run time) ÷ failures starting in the window. A repeat incident counts once at its start. Zero failures → null `no_failures` with the exposure shown, never infinite (SME D9). Standby assets use their own running time.
- **MTTR = mean active repair time**, from work-order (CMMS operation) evidence. Without evidence: null, reason `repair_evidence_missing`.
- **Mean time to restore production** = full outage of failures restored in the window. Server label `MDTR_LABEL = 'mean downtime to restore'` (`BE:domain/kpi/kpi.types.ts`); UI column "Mean time to restore production".
- Both repair columns are shown side by side; a row without evidence shows the reason in the MTTR column, never the outage mean (`kpi-display.ts` `REPAIR_COLUMNS`; DECISIONS 2026-10-18).
- MTBF ⓘ text: "Mean time between failures: operating time ÷ number of failures (SMRP 3.5.1)"; the failure definition is the card's ⓘ (`reliability-card.tsx`).

## 14. RCA links

- `rca_policy` any-of triggers (SME D17 pilot): stop ≥ 2 h, OR ≥ 1 % of daily planned tonnes, OR 3 same-mode incidents in 30 days, OR a bad-actor or cost limit (USD); halved for critical assets; safety overrides; **recommends** by default (guide §8.5). Page `/events/rca-triggers`. The policy is a two-person plant rule (P6 6.2; a SuperAdmin may approve alone, recorded). The duration trigger is judged per occurrence and not-classified stops are evaluated (02 D05, P7 7.4) <!-- pending P7 -->.
- The event page shows "Investigation recommended: <rule> · RCA policy vN …" with "Create or link investigation" and similar past investigations (MQTT e2e §3, farid).
- "Start investigation" links: downtime Pareto reasons, downtime asset bad actors, PLA loss events, loss candidates, reliability bad actors. RCA writers only. "Not coded" bars and asset-less groups get none (DECISIONS 2026-10-18 item 4).

## 15. Roles and personas (HDPE-TRAIN)

Personas: `BE:../scripts/marun-train/train-catalog.ts` (`PEOPLE`), i.e. `server/pro-act-backend/scripts/marun-train/train-catalog.ts`.

| Persona | Scope role | Downtime job | Writes stops | Verifies coding | Money |
|---|---|---|---|---|---|
| omid | operator | Records and codes stops on shift | yes | no | no |
| leila | production_engineer | Plan, merge / split, reliability views | yes | yes, not own coding | yes |
| shirin | production_engineer | Independent coding verifier, never codes stops | yes (role) | yes | yes |
| reza | manager_approver | Verifies coding, approves periods, certifies days | yes | yes, not own coding | yes |
| maryam | manager_approver | Independent RCA closure reviewer | yes | yes | yes |
| farid | reliability_engineer | Validates failure detail, investigates | yes | no; validates failure detail | yes |
| sara | production_accountant | Reconciles; read-only coding | no | no | yes |
| bahram | master_data_admin | Reason codes, assets, calendars | no | no | — |
| mina | integration_admin | Source intake (Integration UI is SuperAdmin-only) | no | no | — |
| neda, arman, darya, kamran | quality / metrology / finance | Not downtime users; read only | no | no | — |
| admin | SuperAdmin | Quarantine bind / replay, code aliases; holds every role | yes | yes | yes |

- SuperAdmin bypasses independence checks (DECISIONS 2026-10-16), so test separation of duties as reza / leila / shirin, not admin.
- Every role with any grant sees the Downtime pages and the Event Hub (`canViewOperations`, `FE:features/auth/navigation-items.ts`).
- Operators see quantities, not value columns, value exports or the period-summary export (DECISIONS 2026-10-19 "No money for operators"; `downtime-header.tsx`).

## 16. Reminders

- `uncoded_backlog`: closed unplanned or unknown-class stops still uncoded 4 h after they ended (level 2 at 24 h) → operator and production engineer.
- `long_open_stop`: an open unplanned stop running 2 h (level 2 at 8 h) → production engineer and manager approver.
- The hours above are the defaults of the per-plant `work_reminders` plant rule (decision 26, P6 6.6, 02 C08 fixed), signed off by a second person (`BE:domain/notifications/work-reminder-policy.ts`, `POST /v2/work-reminder-policies`). They were environment keys before P6. Source: DECISIONS 2026-10-18 item 6.
