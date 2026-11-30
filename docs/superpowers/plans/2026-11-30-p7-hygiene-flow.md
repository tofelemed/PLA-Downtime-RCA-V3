# Phase 7 (Plant model, downtime and RCA hygiene, and flow) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Traverse Forge's plant model, downtime and RCA rules each have one meaning, and the flow map does the starvation accounting by itself:
- retired units get no shift instances or periods;
- every asset belongs to a real unit of its plant;
- a unit calendar override can end, and crew rotations can be changed and deleted, with an overlap check;
- a new profile version keeps its rates, and a unit's default product comes from any approved operating mode;
- one "stop" and one "failure" definition and one MTBF exposure serve the coding gate, reminders, MTBF and RCA;
- the RCA duration trigger measures the whole stop, including stops not classified yet;
- event writes accept only active, effective leaf reason codes, and checklist codes are unique per plant;
- "starved by upstream" loss comes from the flow map (POLY1 → DRY1 → Extruder1 → BAG1), is charged to the upstream stop, counted once, and shows in downtime analysis as a labelled row;
- the setup guide becomes a go-live gate.

**Architecture:**
- **Flow.** The pure module `src/domain/accounting/flow-propagation.ts` stops merging outages across causes. It emits one derived piece per upstream cause, with a supply fraction from feed shares and upstream derates, after a buffer that drains and refills. The engine's existing first-out allocator (P5 5.11) then charges each second once.
- **One rule in all consumers.** Ledgers, KPIs, downtime analysis and the declared stops cross-check all read the same derived pieces through P5's `withStarvation(input)`.
- **Stop and failure definitions** live in one domain module, `src/domain/reliability/stop-definition.ts`. It holds TS predicates plus the SQL fragments that select candidates. The coding gate, reminders, RCA triggers, the failure view and both MTBF bases use it.
- **Go-live gate.** It reuses the readiness checks: the check set is fixed in `src/v2/equipment-setup/go-live-gate.ts`. Going live is recorded on the unit.
- **Schema changes.** Six migrations: the asset FK, the crew-rotation exclusion, per-plant checklist codes, the failure view, the route share and refill columns, and the unit go-live columns.

**Tech Stack:** NestJS 11, TypeORM 0.3, PostgreSQL 15, class-validator, Jest; React 18, TanStack Query, Vitest, Playwright. No new dependency.

**Spec:**
- `docs/foundation/04_FIX_PLAN.md`: Phase 7 (tasks 7.1–7.8), owner constraints, global constraints, review focus, phase map, fault coverage.
- `docs/foundation/02_CURRENT_STATE.md`: F03, F04, F05, F06, F08, F09, F12, T09, T10, P07, P08, D05, D10, D11, D12, D14, §8. Each fault is re-verified at HEAD `e5373532` below.
- `docs/foundation/01_PLA_DA_PHILOSOPHY.md`:
  - §5: series, no buffer → upstream stop is a loss with upstream origin; series with buffer → a loss only while the buffer is empty.
  - §17: origin vs location; cascade counted at the accounting point; micro-stops stay in run time.
  - §18–§19: failure ≠ every stop; MTBF = operating time ÷ failures.
  - §23: triggers recommend, a person decides.
- `docs/foundation/03_TARGET.md`:
  - R7, R9;
  - §2: flow propagation, recalc;
  - §3: crews, unit override;
  - §6: write validation, one stop / one failure, first-out everywhere;
  - §8: go-live gate.
- `plans/DECISIONS.md`:
  - "2026-11-29 — Foundation fix plan: owner decisions" (#3, #29, #30);
  - "F5 and F6", "Gateway re-coding (N1)";
  - "2026-11-30 — Policy sign-off follow-ups N2–N5";
  - "2026-11-15 — Marun only" (the HDPE line).
- `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` §3.3 and open point 6: the powder silo level `MRN.HDPE.DRY1.LI2101.PV`, if a buffer exists.
- Domain checks: skills `downtime-sme`, `pla-sme`, `rca-sme`.
- Interfaces: the P0+P1, P2, P3, P4, P5 and P6 plans of 2026-11-29.
- Format model: `docs/superpowers/plans/2026-11-29-p2-usd-only.md`.

**Path convention:** backend paths are relative to `server/pro-act-backend/` (`src/…`, `test/…`, `scripts/…`). Frontend paths start with `src/features`, `src/api` or `src/lib` and are relative to the repo root.

## Pre-flight rulings applied (30 Nov)

Source: `.superpowers/sdd/2026-11-30-p7-hygiene-flow/preflight.md` (111 rows). The controller adopted every proposed ruling as written and ruled OD2–OD10 as the scan recommends; OD1 went to the owner, who decided on 30 Nov: deferred (`plans/DECISIONS.md` "2026-11-30 — SuperAdmin full access; blocked downstream deferred"). Passes, no change: T0.1, T1.6, T2b.3, T3a.2, T5.6, T6.3, T7b.7, T8.4, T9.2, X1, X6, X8, X16, X23, X26, R5, R6, R7, R9, R10, R11, R12, S1. Format: `<ID> — <ruling> — <task(s) changed>`.

- T0.2 — real Jest names (`stop-coding-gate`, `event-bulk-code`, `production-events`, `month-close`, `periods-*`, `baseline-recalc`); no 7.0 pattern for specs P7 creates — 7.0, 7.3b, 7.5, 7.6, 7.7c, 7.9
- T0.3 — facts (m) views on `assets.unit_id`, (n) upstream slowdowns and fractional stops; `retired_at` in (l) — 7.0, 7.1
- T0.4 — index `IDX_production_events_tenant_occurrence` — 7.4
- T1.1 — `rca-case-writer.ts:108` and `unit-asset-presence.ts:34` named, grep widened, `rca-cases` int run — 7.1
- T1.2 — lock current periods from the instant in id order, then blockers per period — D-P7-1, 7.1
- T1.3 — retire instant from the injected `Clock`; specs pass `at` through the world helper; production note — D-P7-1, 7.1
- T1.4 — SET NULL shift-instance link accepted, phase log — D-P7-1, 7.1
- T1.5 — one retire text — contract table, 7.1
- T2a.1 — new rule for unit versions only (OD10) — D-P7-2, 7.2a
- T2a.2 — override world with day start 06:00; P1 `day-start-guards.ts` calls `versionOn` — 7.2a
- T2a.3 — clock pinned on 10 Nov — 7.2a
- T2a.4 — test 2 marked guard — 7.2a
- T2b.1 — `HDPE_ROTATIONS` spec-local with `effectiveFrom` = anchor — 7.2b
- T2b.2 — `route-guard-inventory.spec.ts` in Files; view `started` from the server; null `effectiveTo` rule — D-P7-2, 7.2b, contract table
- T3a.1 — positive 28 t/h assertion; one toast text; carry rule in DECISIONS — 7.3a, 7.9, contract table
- T3b.1 — evidence slices through `profileFor` / `defaultProfileOf`, one case — D-P7-3, 7.3b
- T6.1 — `bulk-code-plan.ts` / `bulk-code.service.ts` in Files; preview row in the contract table — 7.6
- T6.2 — server filters usable codes (`usableAt`); NULL-tenant checklist rows STOP 7.6; gateway item names the reason — D-P7-5, 7.0, 7.6
- T5.1 — **blocker:** one SQL micro fragment `STOP_OCCURRENCE_SQL` in the reminder producer, resolver and refresh; int case "last uncoded stops are micro-stops → resolved" — D-P7-4, 7.5
- T5.2 — micro rule as a SQL fragment, so only predicate lines of `downtime-alerts.ts` change — 7.5, shared table
- T5.3 — MTBF RED with `derateComponent: 'availability'` (28 920 today → 30 000) — 7.5
- T5.4 — no approved `oee_policy` → no micro filter in the sweeps, readiness flags it (OD7) — D-P7-4, 7.5
- T5.5 — hygiene scan in `stop-definition-hygiene.spec.ts`; coded occurrence defined; `rca-recurrence.ts` listed; view from `pg_get_viewdef`; split `period-kpis.ts` over 400 — 7.5, 7.7d
- T4.1 — `occurrenceSecondsOf` → `{ seconds, open }`, context `occurrenceOpen` — 7.4
- T4.2 — key assertion is a guard; pre-CA8 policy versions keep counting unplanned stops — 7.4
- T7a.1 — `flow-propagation.spec.ts:152` retitled (onset tie, 20 / 20) plus an after-onset case (40 / 0) — 7.7a
- T7a.2 — one `firstOutOrder` in `occurrence-starts.ts` for `allocateCauses`, `cappedDerates`, `downtime-allocation.ts`; derate tie test — D-P7-6, 7.7a
- T7a.3 — derived span = onset → end at the unit (OD4) — D-P7-6, 7.7a, dependencies
- T7a.4 — TWIN test guard; onset inside the look-back; `overlapAllocation: 'first_out'` explicit — 7.7a
- T7b.1 — `max(max required f, min(1, Σ share × f))`; full-stop pieces at 1, fractional `share × f` below (OD5) — D-P7-7, 7.7b
- T7b.2 — alternates gate the feed pieces only; the cause stays the feed's — D-P7-7, 7.7b
- T7b.3 — **blocker:** event-change closure covers slowdowns (`period-recalc.consumer.ts:104-112`), one shared type list, int case — D-P7-8, 7.7b
- T7b.4 — buffered routes extend the recalc end by usable ÷ refill (else the look-back) — D-P7-8, 7.7b, 7.7c
- T7b.5 — `yieldFactor` 400 asserted only once P6 merged, else 7.9 Step 8 — 7.7b, 7.9
- T7b.6 — `hdpe-flow.ts` in Files; `starvationFlags` on `loss-event.types.ts`; P6 6.4a service / rules rows — 7.7b, shared table
- T7c.1 — `streams?` on `PeriodAccountingInput`, its type in `flow.types.ts`; prefix parsing in `FLAG_LABELS` — 7.7c
- T7d.1 — controllable availability changes with derived time; fixture 0.9; 7.9 expected — D-P7-9, 7.7d, 7.9
- T7d.2 — `'none'` keeps the total; derived pieces skip the reason split — D-P7-9, 7.7d
- T7d.3 — stop-count source gets derived full-stop occurrences after the micro rule; fractional pieces only equivalent downtime; fixture — D-P7-9, 7.7d
- T7d.4 — P5 `ledger-kpi-parity.spec.ts` D09 flips to 7 200 — 7.7d
- T7d.5 — `origin.ongoing` supported and tested — D-P7-9, 7.7d, review focus 2, contract table
- T7d.6 — Pareto = total excluding micro-stops; guard marked; mean-duration rule; drill note — D-P7-9, 7.7d
- T7e.1 — `legacyPlaFigures` rebuilds the twins as `schedule.ts`; twin end = upstream end, else STOP — 7.7e
- T7e.2 — exit wording on coding-gate counts and ratio — 7.9
- T8.1 — backfill skips retired units, `live_readiness {"basis":"migration"}`, label (OD3) — D-P7-10, 7.8, contract table
- T8.2 — test world has a gateway connection naming Extruder2 — 7.8
- T8.3 — `@IsInstant()` and ≤ now; `live_by` without FK (stated); retire / restore keep live; providers in the equipment-setup module — 7.8
- T9.1 — Step 5 adds controllable availability, reminders of every class, upstream derates — 7.9
- X2 — as T7a.2 / T7b.6 — 7.7a, 7.7b
- X3 — 7.7a asserts DA measures unchanged (O5 until 7.7d) — 7.7a
- X4 — as T7b.3 / T7b.4 — 7.7b
- X5 — as T7d.3 — 7.7d
- X7 — keep both; retired units vs backfill as T8.1 — 7.8
- X9 — as T3b.1 — 7.3b
- X10 — as T7a.2 — 7.7a
- X11 — as T7d.4 — 7.7d
- X12 — MTBF exposure vs P5's derate stopped time recorded in DECISIONS — D-P7-4, 7.9
- X13 — OD9 — D-P7-9, 7.7d
- X14 — as T1.2 — 7.1
- X15 — as T1.3 — 7.1
- X17 — as T2a.2 — 7.2a
- X18 — as T7e.1; OD6 — 7.7e, 7.9
- X19 — `gatewayPlaUnits` uses P3's `validateGatewayProfile` — dependencies, 7.8
- X20 — as T5.1 / T5.2 — 7.5
- X21 — as T5.4 — 7.5
- X22 — shared-table rows for the route service and rules; T7b.5 — shared table, 7.7b
- X24 — keep both — shared table (unchanged)
- X25 — shared-table row for `downtime-report.ts` / `downtime-bundle-report.ts` — shared table
- X27 — `SitesService.defaultSite` lazy creation handed to P8 — left for later
- X28 — specs clean up shared codes; revert tests re-apply migrations in `finally` — Phase 7 values
- R1 — the reviewer holds every outline body to "Test bodies" — none (rule stands)
- R2 — guards marked "guard, passes in Step 2" — 7.2a, 7.4, 7.7a, 7.7b, 7.7d
- R3 — TS-against-view failure parity case; T6.2, T2b.2, T5.1 — 7.5
- R4 — contract rows for preview refusals, `ambiguous_operating_mode`, new flags — contract table
- R8 — `upstream(…)` 5 parameters accepted on P5's `derate` precedent, noted — shared fixture
- Ca — as T1.2 / T1.3 — 7.1
- Cb — OD2 — D-P7-4
- Cc — as T7a.1 / T7d.4; OD4 — 7.7a, 7.7d
- Cd — OD1 owner-decided 30 Nov (deferred); F04 recorded as partly fixed — D-P7-7, 7.7b, 7.9
- Ce — as T7e.1; OD6 — 7.7e, 7.9
- Cf — as T8.1; OD3 — 7.8
- S2 — as T4.1 — 7.4
- S3 — as T6.2 — 7.6
- S4 — OD4 — D-P7-6
- S5 — as T7b.1 / T7b.2; proportional supply stated on screen — D-P7-7, 7.7b
- S6 — as T7b.3 / T7b.4 — 7.7b
- S7 — as T7d.1–T7d.3, T7d.5, T7d.6 — 7.7d
- S8 — OD3 — 7.8
- OD1 — owner 30 Nov: blocked downstream deferred, F04 partly fixed; the owner STOP before 7.7b is answered — 7.7b Step 0, 7.9, left for later
- OD2 — "definitions in policy" read as "parameters in policy"; per-leaf failure attribute later — D-P7-4, left for later
- OD3 — backfill non-retired units only, labelled; no calculation gated in P7 — D-P7-10, 7.8
- OD4 — derived starvation ranks by its onset at the unit — D-P7-6, 7.7a
- OD5 — full-stop rule when partial feeds reach 1, written out with its fixture — D-P7-7, 7.7b
- OD6 — successor corrected baseline committed only after the owner approves the P7 diffs — Phase 7 values, 7.9
- OD7 — no approved `oee_policy` → no micro filter in the sweeps; readiness flags it — D-P7-4, 7.5
- OD8 — reminders for every stop class — D-P7-4, 7.5, 7.9
- OD9 — multi-unit totals: derived row outside the sum when the origin unit is in scope — D-P7-9, 7.7d
- OD10 — new calendar rule for unit versions only — D-P7-2, 7.2a

## Owner decisions this plan implements

- **#30 / F6 (29 Nov).** The app creates "starved by upstream" loss automatically from the flow map POLY1 → DRY1 → Extruder1 → BAG1. The loss is charged to the upstream stop as its cause and counted once (Tasks 7.7a–7.7e).
- **F6, powder silo unknown.** The owner does not know whether a silo buffers DRY1 → Extruder1. Until it is known, the route has **no buffer**: an upstream stop starves Extruder1 from its first second. Nothing in this plan invents a buffer, and the HDPE route keeps `usable_inventory` NULL. The silo level tag (`MRN.HDPE.DRY1.LI2101.PV`) and its usable capacity remain contract open point 6 (06 §6). The plan builds the buffer mechanics (7.7b) so the route can be set the day the data team answers. Binding the tag is left for later.
- **O5 (P5 controller ruling, 30 Nov).** Downtime-analysis durations keep recorded stops only until P7 7.7. This plan ends O5: D-P7-9, Task 7.7d.
- **#3.** Approved days never change. A figure change recalculates drafts only. An approved day gets a restatement proposal, listed and never applied (Task 7.9).
- **N2 (30 Nov).** One-off rows a migration inserts get a "System (migration)" history entry. The go-live backfill in 7.8 follows the pattern D-P6-4 uses for P6's rows.
- **OD1 (30 Nov, `plans/DECISIONS.md` "2026-11-30 — SuperAdmin full access; blocked downstream deferred").** Blocked downstream is not built in Phase 7. P7 builds starvation (a unit stops because the unit before it stopped feeding it, F6); blockage (a unit stops because the unit after it cannot take more product) is deferred. F04 is recorded as partly fixed (D-P7-7, Task 7.7b Step 0, 7.9).
- **N4.** No code-default fallbacks. The stop definition reads the micro-stop threshold from the approved `oee_policy` only (P6 6.3a), and the go-live gate treats a missing sign-off as failing. Without an approved `oee_policy` the reminder and long-stop sweeps apply no micro filter (OD7).
- **P6 interfaces for P7, owner-backed:**
  - **N17:** `work_reminders.longStopHours` stays the long-stop threshold. 7.5 consumes it unchanged.
  - **N18:** the go-live gate treats readiness `policy_signoff: needs_attention` as failing (7.8).
- **#29 / F8.** Every fixture uses HDPE-TRAIN:
  - Asia/Tehran, UTC+03:30, no DST;
  - Day shift 06:00–18:00 = `02:30Z`–`14:30Z`; Night shift 18:00–06:00 = `14:30Z`–`02:30Z`;
  - HD5502 at 28 t/h: 336 t per shift, 672 t per day;
  - Extruder1 owns the production account;
  - feed routes effective 31 Oct 2026 00:00 Tehran = `2026-10-30T20:30:00Z`.

## Decisions made in this plan (owner may override; recorded in Task 7.9)

- **D-P7-1 Plant-model hygiene (F08, F12).**
  - **Retiring a unit cleans its future** (one transaction, refused while active assets remain, as today):
    - its shift instances that start at or after the retire instant are deleted;
    - its current periods that start at or after that instant are locked first (P4 `lockPeriod`, in `id` order, as P4 A20 requires of every `retirePeriods` caller), then checked for blockers **per period** (the predicates of P4 `dayBlockers`: approved revision, approved or proposed adjustment, open hold; `dayBlockers` answers per local date, so it cannot tell the period holding the instant from a later shift of the same date), then retired through P4's `retirePeriods` (reason `unit_retired`);
    - the period that holds the instant stays and is never checked (a period starting exactly at the instant goes);
    - a blocker on a period starting at or after the instant refuses the whole retirement with 409 `UNIT_HAS_ACCOUNTED_PERIODS`;
    - retired periods lose their shift-instance link (`FK_production_periods_shift_instance` is `ON DELETE SET NULL`, `1792448000000-PeriodsActuals.ts:60`; plan slices alike). Accepted and recorded in the phase log.
  - **Retire instant.** It comes from the injected `Clock` (`src/common/clock/clock.ts`), not `new Date()` (`units-v2-commands.service.ts:111`). In production it is now, and P4 creates a period only once its first piece has started, so the period part only keeps the period holding the instant; the instance deletion and the generation skip are what matter there.
  - **Generation and materialization** skip a unit from its `retired_at`. Restore regenerates from the plant's next operational date.
  - **Assets.**
    - `assets.unit_id` becomes `uuid` with FK `FK_assets_unit` → `units` `ON DELETE RESTRICT` and index `IDX_assets_unit`.
    - `assets.tenant_id` becomes `NOT NULL`, backfilled from the unit.
    - An asset whose unit is missing, or belongs to another plant, stops the migration with its id. Task 7.0 counts such assets first and STOPs when the count is not 0.
- **D-P7-2 Calendars (T09, T10).**
  - **Override resolution.** A newer published unit version supersedes every older unit version from its own `effective_from`. When the newest applicable unit version has ended (`effective_to` ≤ date), the site calendar applies. This is 03 §3, "endable (`effective_to` settable on a new version)". The rule applies to **unit versions only** (OD10): site resolution stays "the highest site version containing the date".
  - **Ending an override needs no new route.** "End this override" opens the editor with a copy of the version in force: the same content, the same `effective_from`, and `effective_to` = the end date, which must be ≥ the plant's next operational date. Publishing it needs a second person, as today.
  - **Semantic change.** A short window version (v2 `[5 Nov, 7 Nov)` over v1 `[1 Nov, ∞)`) now hands over to the site from 7 Nov, not back to v1. Task 7.0 lists stored cases; if one exists, STOP.
  - **Crew rotations.**
    - `PATCH` may set `effectiveTo` to a date ≥ the next operational date at any time, and may change `pattern` / `effectiveFrom` only before the rotation starts. `effectiveTo: null` (reopen, no end) follows the same rule as a date, overlap checks included.
    - Whether a rotation has started is computed on the server (view `started: boolean`); the browser only renders it.
    - `DELETE` is allowed only before the rotation starts. A started one answers 409 `ROTATION_STARTED` ("end it instead").
    - **Overlaps are refused with 409 `CREW_ROTATION_OVERLAP`:**
      - two rotations of one crew whose dates overlap (DB exclusion constraint);
      - another crew of the site put on the same shift on the same date, checked over the overlap range for lcm(cycle lengths) days, capped at 3 660 days, and reported with the first clashing date and shift.
- **D-P7-3 Profiles (P07, P08).**
  - **Carrying rates.** Approving a profile version **with supersede** copies over the predecessor's rates and valuation rates that are approved and in force at the new version's `effective_from`:
    - only for kinds / bases for which the new version has no rate (draft or approved);
    - as **approved** rows, approved by the profile's approver;
    - effective from the new version's `effective_from` to the source rate's `effective_to`;
    - with the note "Carried over from profile v{n} on supersede (P07)";
    - with a baseline change recorded for each.
  - **Default product.** The default-product fallback reads approved profiles of every operating mode. Candidates are grouped by product. One product → its `normal` profile, else its only profile. A product with several non-`normal` modes and no `normal` → warning `ambiguous_operating_mode`. Plan rows without a profile id, and P5 5.3b's evidence slices ("its product's in-force profile"), keep preferring `normal` through the same rule.
- **D-P7-4 One stop, one failure, one exposure (D05, D10, D14).**
  - **Stop:** a `downtime` event, live (`open` / `closed`), stopping impact (not `none` / `fractional`), whose occurrence lasts at least the unit's micro-stop threshold (`oee_policy` per unit and asset class, trip codes never micro). Every schedule class counts.
  - **Unplanned stop:** a stop classed `unplanned` or `unknown` ("not classified": the MQTT default).
  - **Failure:** an unplanned stop with failure evidence (a failure mode, or severity critical / degraded; incipient excluded), or a `FailureWO` event, counted once per incident.
  - **Where the definition lives.** The definition's only plant parameter is the micro-stop threshold, which is already in `oee_policy` (P6: writable, two-person). The failure rule is the ISO 14224 / IEC 60050-192 rule, fixed in code and stated on screen. 04 says "definitions in policy"; this plan reads it as "parameters in policy" (OD2, controller ruling). A per-leaf "counts as failure" attribute (01 §18, 03 §6) is left for later.
  - **Micro rule in SQL (one fragment).** The reminder producer (`BACKLOG_SQL`) and the set-based resolver (`UNCODED_BACKLOG`, `REFRESH_UNCODED_BACKLOG`) cannot call TS per row, so both use one SQL fragment, `STOP_OCCURRENCE_SQL`, that mirrors `microStopThresholdOf`. An integration case pins it against `isStopOccurrence`. Otherwise a day whose last uncoded stops are micro-stops (never coded by hand, 01 §17) would keep its backlog notification open forever.
  - **No approved `oee_policy`** (N4, OD7): the coding gate answers 422 `POLICY_NOT_APPROVED`; the reminder and long-stop sweeps apply no micro filter (every stop is a candidate), and readiness shows the missing sign-off. Never a code-default threshold.
  - **Coded occurrence:** every stop event of the occurrence is coded.
  - **Consumers:**

    | Consumer | Counts |
    |---|---|
    | Coding gate counts and `coded_downtime_ratio` | stops; micro-stop time leaves both |
    | Reminder backlog, its resolution and refresh | uncoded stops of any class (OD8), one SQL micro fragment |
    | Long-stop alert, RCA duration and cumulative triggers, bad-actor cumulative seconds | unplanned stops |
    | MTBF, RCA repeat trigger | failures |
    | RCA effectiveness exposure | not changed: it stays on its frozen query version `rca-exposure-v3` (CA3) |

  - **RCA duration trigger.** It measures the **occurrence** (Σ of its live unplanned-stop events), so a stop split 1.5 h + 1 h fires a 2 h trigger. An `unknown`-class stop fires with `detail.scheduleClass = 'unknown'` ("Long stop (not classified yet)"). A later reclassification does not withdraw a recorded recommendation; a person dismisses it.
  - **MTBF exposure (one function).** Scheduled seconds minus the allocated stop seconds (each second once, every class). Micro-stops and derates count as operating time. Unknown state time is removed where state data exists (P5 D-P5-12). The calendar basis uses calendar − (stop time − micro-stop time). Leaving derates in the exposure differs on purpose from P5's `derateComponent: 'availability'` stopped time (D10); recorded in DECISIONS.
- **D-P7-5 Reason codes and checklist codes (D11, D12).**
  - **Usable reason code.** A v2 write may set a reason code (single or in a split) only when the code is:
    - the plant's own;
    - `is_active`;
    - effective at the event's start (`effective_from` ≤ start < `effective_to`; a legacy deactivated code counts as retired since its last update, the resolver's rule);
    - a leaf (no active child).
  - **Refusal.** Otherwise 422 `REASON_CODE_NOT_USABLE` with `details.reason` (`retired` | `not_yet_effective` | `not_leaf`) and the field. The check runs only when the request sets or changes a code. Stored codings and unrelated edits are never refused.
  - **Gateway.** A non-usable code is treated as unknown: the stop stays uncoded with an `unknown_code` item whose detail names the reason (`retired` / `not_yet_effective` / `not_leaf`).
  - **Picker.** The server filters the codes (`usableAt` on the reason-code list query, same `reasonCodeUsableAt`); the browser only renders them.
  - **Checklist codes** are unique per plant, case-insensitive (`UQ_verification_status_codes_tenant_code`). The migration's `down` refuses, naming the codes, when two plants already share one. `verification_status_codes.tenant_id` is nullable and NULL-tenant rows escape the per-plant index: 7.0 (h) counts them, and when any exist 7.6 STOPs for the owner.
- **D-P7-6 Flow allocation (F06).**
  - Derived starvation is emitted per upstream cause and never merged across causes.
  - The engine's overlap rule (`overlapAllocation`, first-out by occurrence start per P5 5.11, or equal share) charges each second once. A derived piece ranks by the **starvation onset at the unit** (OD4, controller ruling): its derived occurrence spans onset → end at the unit. Without a buffer (HDPE) that is the cause's own span; with a buffer, a downstream trip that started before the buffer ran dry stays first, and the span is the right one for the micro-stop rule (DT-09).
  - The unit's own recorded stops compete under the same rule. SME E2's "own recorded stops take precedence" goes: 03 §6 says first-out everywhere, flow included.
  - **Tie on equal occurrence start:** a recorded stop of the unit wins over a derived piece. So the as-is "No powder feed" twins keep their time and never double count.
  - **One ordering function.** P5 5.11 orders occurrences in `allocateCauses` (`cause-allocator.ts`), `cappedDerates` (`derate-cap.ts`, first-out for derates) and `downtime-allocation.ts`. 7.7a makes them call one `firstOutOrder` in `occurrence-starts.ts` holding the tie rule, so fractional derived pieces (7.7b) rank alike under the derate cap.
- **D-P7-7 Feed shares, upstream derates, buffers (F04, F05).**
  - **Feed shares.** `plant_flow_routes.feed_share` is in (0, 1]. NULL means a **required** feed: losing it stops the unit, today's meaning. A share means a partial supplier.
  - **Upstream derates** propagate: an upstream fractional downtime or slowdown with fraction f gives an out-fraction of f (a stop: f = 1).
  - **Starved fraction** at an instant: `starvedFraction = max(max over required feeds of f, min(1, Σ over partial feeds of share × f))`. A required feed at f = 0.4 gives 0.4, not 1.
  - **Pieces per cause (OD5, controller ruling).** Where the starved fraction is 1, the unit really stopped: every cause contributing to it gets a **full-stop** piece, and first-out charges each second to one of them (01 §17). Below 1, each cause gets a **fractional** piece of `share × f` (a required feed: `f`), capped by the derate rule of D-P5-11.
    - Fixture (7.7b): partial feeds R1 and R2 (share 0.5) into EXT1 at 28 t/h; R1 stops 08:00–10:00, R2 09:00–11:00. 08–09: 0.5 × 1 = 0.5 → R1 fractional 0.5 → 1 h × 0.5 × 28 = 14 t. 09–10: 0.5 + 0.5 = 1 → two full-stop pieces, first-out picks R1 (onset 08:00) → 28 t. 10–11: R2 fractional 0.5 → 14 t. R1 = 14 + 28 = 42 t, R2 = 14 t, Σ 56 t. Each cause keeping its share would give 28 / 28 and show no stop.
    - A required feed out at f = 0.4 (POLY1 slowdown, 2 h) gives one fractional piece of 0.4: 2 h × 0.4 × 28 = 22.4 t.
  - **Alternates.** An alternate's outage only gates the feed pieces (intersection, as today): the unit starves only while the alternate is out too, and the piece's cause stays the feed's (`flow-propagation.spec.ts:201` stays green).
  - **Proportional supply.** No yield factor exists (P6 6.4a removes it), so an upstream derate passes on in proportion. The route form says so.
  - **Shares validated at approval.** Σ of the partial shares of the approved feed routes into a unit in force must be ≤ 1, else 422 `FEED_SHARES_EXCEED_ONE`.
  - **Buffer simulation.** Starts at the look-back start from the latest recorded level, else the usable inventory. It drains at draw rate × out-fraction while supply is out and refills at `refill_rate_per_hour` while supply runs, capped at the usable inventory. A recorded level resets it.
  - **Refill rate required.** A new route version with a buffer needs `refillRatePerHour`, else 422 `BUFFER_REFILL_REQUIRED`. Stored buffered routes without one keep today's full cover per outage, with the line flag `buffer_refill_unknown`.
  - **Blocked downstream is not built** (owner OD1, 30 Nov: deferred; 04 row 7.7 does not list it, but F04's text says "no 'blocked'"). At HDPE the only downstream route, Extruder1 → BAG1, ends in pellet silos of unknown size, so blocking would invent Extruder1 losses from every bagging stop. F04 is recorded as partly fixed (shares and fractional upstream fixed, blocked open).
- **D-P7-8 Recalculation and streams (F03, F09).**
  - An approved, superseded or retired route, and a recorded buffer level, recalculate the route's to-unit **and its downstream closure** (`downstreamUnits`, `FLOW_MAX_DEPTH`) over the change window. The depth part of F03 was already fixed by P0 0.5b: one `FLOW_MAX_DEPTH` = 8.
  - **Event changes.** The event-change path adds the closure only for `physical_type = 'downtime'` (`period-recalc.consumer.ts:104-112`). It now adds it for every kind that propagates starvation (downtime of any impact and slowdowns), read from one shared list that `UPSTREAM_STOPS_SQL` also uses, so editing a POLY1 slowdown recalculates Extruder1.
  - **Buffer horizon.** With refill, one stop changes the starvation of later stops, also in later periods. When the closure crosses an approved buffered route, the recalc end extends by usable inventory ÷ refill rate (no refill rate: `FLOW_LOOKBACK_MS`); an open end stays open. HDPE has no buffer, so its windows are unchanged.
  - On a unit with streams, configured stream time without a recorded run raises the slice flag `stream_time_without_run:<streamId>:<seconds>`. No capacity is added: 04 asks for a warning.
- **D-P7-9 Derived starvation in downtime analysis and the declared cross-check (ends O5).**
  - **Counted in the unit's DA measures:** total downtime (class external), scheduled availability, onstream factor, controllable availability, stop count and MTBF exposure.
    - **Stop count:** one per derived **full-stop** occurrence that passes the micro rule (as 01 §19's D0 counts its feed stop), added to the stop-count source `PeriodKpiInput.occurrences` (`period-kpis.ts:247,267`), which is not the `PeriodAccountingInput.occurrences` that 7.7a extends. Fractional derived pieces (7.7b) count as equivalent downtime only, never as stops or stopped time (01 §17).
    - **Controllable availability** takes the same events: derived time leaves both its run time and its denominator, so it changes wherever the unit's own stops coexist with derived time. 1 h own unplanned stop + 2 h derived over 43 200 s: (43 200 − 3 600 − 7 200) / (43 200 − 7 200) = 32 400 / 36 000 = 0.9, where O5 gave 39 600 / 43 200 = 0.91666667.
    - **Mean stop duration:** Σ stop seconds ÷ stop count, derived full-stop occurrences included with the seconds charged at the unit.
  - **Breakdown rows.** In every dimension except `oee_component` and `none` (the undimensioned total cell, `downtime-breakdown.ts:9-15`, keeps the total), rows of derived time carry `origin: { kind: 'upstream_starvation', unitId, ongoing }` with key null; `ongoing` = the cause is still open at the run's `asOf`. Derived pieces skip the reason split (`splitAmountByReason`), although they carry the cause's `reasonWeights`. The screen reads "Starved by upstream (derived) — POLY1" (with "· Ongoing" while open) and opens POLY1's stops of the window, so the Pareto adds up to total downtime excluding micro-stops. The drill notes that POLY1's listed durations can exceed the row's seconds: first-out charges Extruder1 only the seconds no earlier cause took (downtime-sme D2).
  - **Excluded from** the coded ratio and coding gate (nobody codes a derived piece), failures and MTTR.
  - **Unchanged:** the calendar-basis section (recorded stops only, labelled).
  - **Multi-unit time totals (OD9, controller ruling).** Units still sum ("stops are facts where they happen", D-P5-7), but in a scope that contains the origin unit, derived starvation is a labelled row left out of the sum ("Starved by upstream (derived) — counted at POLY1"). With only the affected unit in scope, it is included. HDPE is unaffected today (POLY1 and DRY1 have no periods). The loss is counted once by the plant-total flag (P5 5.7).
  - **Declared stops cross-check** counts derived starvation, each second once.
  - **Seeder.** It stops publishing Extruder1's "No powder feed" twins (FEED-STARVED). PLA shortfalls keep counting the starved minutes, so declared figures do not change.
- **D-P7-10 Go-live gate (02 §8, R9).**
  - **Live is a recorded unit state** (`live_from`, `live_by`, `live_readiness`). `POST /v2/units/{id}/go-live` runs the gate on the server and refuses 422 `READINESS_FAILED` with the failing checks.
  - **The gate set:** `unit`, `assets`, `codes`, `stop_policy`, `calendar`, `profile`, `planning_rate`, `sustained_rate`, `connection`, `authority`, `valuation_policy`, `margin`, `policy_signoff` (P6), plus the new `cadence`, `message_types` and `code_mapping`. On computed units `signals` and `state_mapping` are added. A check blocks when it is `missing` or `needs_attention`.
  - **Not in the gate:** workflow and telemetry evidence checks (`product`, `impact`, `fx`, `state_coverage`, `output_coverage`, `plan`, `period`, `day`, `events`, `analysis`) stay advice.
  - **Window and products.** The gate runs over [from, from + 31 d) for each product of the unit's approved profiles in force at `from`. No profile → a failing `profile` check.
  - **In P7, live gates no calculation** (OD3, controller ruling). Periods and feed alerts keep running for every unit. Making accounting wait for go-live would stop every existing world and is the owner's call.
  - **Backfill (OD3).** Units that are **not retired**, with an approved profile and current periods, are backfilled live from their first period start, with `live_readiness = {"basis":"migration"}` and a "System (migration)" entry (N2 pattern). They read "Live before the go-live gate (checks not run)", and the go-live card shows the current failing checks.
  - **Retire and restore:** retiring clears nothing, and a restored unit keeps its `live_from`.

| 04 row | Task here | Executes |
|---|---|---|
| — | 7.0 start check, read-only facts | 1st |
| 7.1 | 7.1 retired units, asset FK (F08, F12) | 2nd |
| 7.2 | 7.2a unit override can end (T09) · 7.2b crew rotations editable (T10) | 3rd, 4th |
| 7.3 | 7.3a rates carried on supersede (P07) · 7.3b default product from any mode (P08) | 5th, 6th |
| 7.6 | 7.6 usable reason codes, checklist codes per plant (D11, D12) | 7th |
| 7.5 | 7.5 one stop / failure definition, one exposure (D10, D14) | 8th: before 7.4, which uses its predicates |
| 7.4 | 7.4 RCA duration per occurrence, unknown evaluated (D05) | 9th |
| 7.7 | 7.7a per-cause first-out (F06) · 7.7b shares, derates, buffer draw-down (F04, F05) · 7.7c downstream recalc, stream warning (F03, F09) · 7.7d derived starvation in DA and cross-check (O5) · 7.7e seeder | 10th–14th |
| 7.8 | 7.8 go-live gate (02 §8) | 15th (after P6 6.3a, which adds `policy_signoff`) |
| — | 7.9 exit | last |

### Owner questions from the pre-flight (30 Nov)

OD2–OD10: **controller ruling, standards-based; owner may override.** OD1 was answered by the owner on 30 Nov: deferred, as recommended. Task 7.9 records all ten in DECISIONS.

- **OD1 Blocked downstream (F04, D-P7-7). Owner 30 Nov: deferred; F04 partly fixed** (`plans/DECISIONS.md` "2026-11-30 — SuperAdmin full access; blocked downstream deferred"). The reason, as recommended: BAG1's pellet-silo capacity is unknown, and the no-buffer default would make every bagging stop block Extruder1 at once, inventing losses (owner F6: no fabricated buffer). F04 is recorded as partly fixed (shares and fractional upstream fixed, blocked open) in 08 (7.9) and in 02 at 8.3.
- **OD2 "Definitions in policy" (D-P7-4).** Read as "parameters in policy": the micro threshold is the only plant-variable part and already sits in the approved two-person `oee_policy`; the failure rule is ISO 14224 / IEC 60050-192, stated on screen. A per-leaf "counts as failure" attribute is left for later.
- **OD3 Live backfill (D-P7-10).** Backfill only units that are not retired, labelled "Live before the go-live gate (checks not run)"; calculations stay ungated in P7.
- **OD4 First-out key (D-P7-6).** A derived piece ranks by the starvation onset at the unit; with no buffer that equals the cause's start.
- **OD5 Partial feeds reaching 1 (D-P7-7).** Keep the full-stop rule: full-stop pieces for every contributing cause, first-out picks one (R1 42 t / R2 14 t, fixture in 7.7b), not 28 / 28.
- **OD6 Successor baseline (7.9).** After 7.7e the seeder no longer matches `hdpe-2026-11.json`. A successor corrected baseline (new file name) is committed only after the owner approves the P7 diff explanation (7.9 Step 5b STOP). The baseline rule "only P4 4.11b writes a committed baseline" gains this owner-approved exception. P8 compares against the successor.
- **OD7 Sweeps without an approved `oee_policy` (N4, 7.5).** No micro filter (every stop is a candidate); readiness flags the missing sign-off; no code-default threshold.
- **OD8 Reminders for every stop class (D-P7-4).** Accepted: uncoded planned and external stops get reminders too. Expect more reminders where planned stops stay uncoded.
- **OD9 Multi-unit totals (D-P7-9, D-P5-7).** In a scope that contains the origin unit, derived starvation is a labelled row outside the sum ("counted at POLY1"); with only the affected unit in scope it is included.
- **OD10 Calendar rule scope (D-P7-2).** Unit versions only; site resolution stays "highest version containing the date". 7.0 (c) STOPs on a stored case.

## Global Constraints

From `04_FIX_PLAN.md` (verbatim):

- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited.
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update`, regenerate `src/api/v2/schema.d.ts`.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: change backend DTOs and frontend payloads in the same task.
- Approved revisions are immutable. A fix that changes figures recalculates drafts only; approved days get a restatement proposal (decision 3).
- Integration tests run only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`). Seeding and full-plant e2e only after the owner says go. *(P7: never `npm run test:int`; see "Integration tests" below.)*
- Files ≤ 400 lines, functions ≤ 40 lines, no `any`, no `console.log`, no new dependency without asking.
- Tests per task (fixtures for maths, integration for SQL, Vitest for UI); lint + typecheck + the touched suites before a task is done; run tests in chunks, Vitest from `D:\`.
- Record each answered decision in `plans/DECISIONS.md`; refer to the product as Traverse Forge.

From the P0 + P1 plan (verbatim):

- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited; class `<Name><timestamp>`, file `<timestamp>-<Name>.ts`. New timestamps in this plan start at `1794800000000` (latest applied: `1794710000000-RuleRetireReason`). *(P7: `1795400000000`, below.)*
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update` (backend) and `npm run api:types` (root) to regenerate `src/api/v2/schema.d.ts`; commit `openapi/v2.json` and `schema.d.ts` with the change.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: backend DTOs and frontend payloads change in the same task (see "Contract changes" below).
- Approved revisions are immutable; figure changes recalc drafts only; approved days get restatement proposals (decision 3).
- Integration tests only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`). The baseline uses a separate database `proact_baseline` on that container, never `proact_test` (the harness recreates its schema) and never `proact` on `proact-postgres`. Seeding, dumps and full-plant e2e only after the owner says go. *(P7: never `npm run test:int`.)*
- Files ≤ 400 lines, functions ≤ 40 lines, ≤ 4 parameters, no `any`, no `console.log`, named exports, kebab-case files, no new dependency.
- Tests per task (fixtures for maths, integration for SQL, Vitest for UI); lint + typecheck + the touched suites before a task is done; run tests in chunks; Vitest from `D:\` (uppercase drive). Backend lint without `--fix` for checks: `npx eslint "{src,test,scripts}/**/*.ts"`.
- Refer to the product as Traverse Forge. Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Instants on the wire: RFC 3339 with seconds and `Z` or `±HH:MM`. Dates on the wire: `YYYY-MM-DD` Gregorian, a real date. Storage: `timestamptz` UTC, half-open intervals.

Controller lines (as in the P4 / P5 plans, verbatim where they apply):

- **Baseline compares (controller, 30 Nov, from the 0.3b review):** every phase-exit restore + export + compare runs the repeatable block in `server/pro-act-backend/scripts/foundation/BASELINE_RUNBOOK.md` (its `OUT` lies outside the repository, its time facts sit next to `OUT`, it compares the committed `test/baseline/hdpe-2026-11-asis.json` against `$OUT`). Never write `test/baseline/hdpe-2026-11-asis.pN.json` or `docs/foundation/time-facts-2026-11-29.txt`; never overwrite a committed baseline or time-facts file, and record the compare result plus the job-outcome counts (and the new runs' engine_version) in `08_PHASE_LOG.md`. Only P4 Task 4.11b writes a new committed baseline (`hdpe-2026-11.json`, the corrected one); P7 compares against it. **Owner-approved exception (OD6):** after the owner approves the 7.9 diff explanation, the controller commits one successor corrected baseline under a new name (`test/baseline/hdpe-2026-11-corrected-p7.json`) from the 7.9 Step 4 export; nothing else writes a baseline, and no committed file is overwritten.
- **Integration tests.** In this plan "`INT <files>`" stands for this command, run from `server/pro-act-backend` against the running container (Jest paths or path patterns before `--selectProjects`):
  ```bash
  npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_p7_test npx jest <files> --selectProjects integration --runInBand
  ```
  Never run `npm run test:int` or `testdb:up` / `testdb:down`: `test:int` runs `docker compose up` first, which can recreate the tmpfs container and wipe every lane's database and `proact_baseline`. If the container is down, STOP and ask the controller; only the controller starts or recreates it.
- **Engine versions** (controller standing rule, 30 Nov). Run reuse is keyed on these constants, so a missed bump hides a change from the baseline compare and leaves stale runs. Every task that changes accounting, KPI, valuation or actuals calculation logic bumps the matching constant in that task and adds one comment line naming its rule, in the style of the existing comments:
  - `ACCOUNTING_ENGINE_VERSION` (`src/domain/accounting/period-accounting.ts`): 7.7a, 7.7b, 7.7c, 7.7d;
  - `KPI_ENGINE_VERSION` (`src/domain/kpi/period-kpis.ts`): 7.5, 7.7a, 7.7b, 7.7d;
  - `ACTUALS_ENGINE_VERSION` (`src/periods/actuals-runner.service.ts`): 7.3b (slice planning, as P5 5.3b did);
  - `VALUATION_ENGINE_VERSION`: no P7 task changes valuation logic.
  - 7.0 Step 3 records the values P5 left. Each task's Step 3 names its bump, and 7.9 checks that the comments name every P7 rule.

Phase 7 values. Where the lists above give another phase's own values, these apply instead:

- **Branch and order.**
  - P7 runs on the main lane `fix/foundation` after the P5 exit (5.15), with P0–P5 merged.
  - P6 may still be in flight on `fix/foundation-p6-config`; see "Files shared with P5 and P6".
  - `git add` only the files a task names. Never run `eslint --fix` or prettier over a whole file listed there.
- **Migrations.**
  - P7 timestamps start at **`1795400000000`**. Other lanes: P1 `17948…`, P2 `17949…`, P3 `17950…`, P4 `17951…`, P5 `17952…`, P6 `17953…`.
  - Every migration runs in one transaction (`transaction: 'all'`, `run-migrations-on-boot.ts:22`). P7 adds no enum value. If one is ever needed, rebuild the enum (rename → create → `ALTER COLUMN … USING …::text::…` → drop, `src/database/policy-kind-enum.ts`), never `ALTER TYPE … ADD VALUE` in a run that uses the value.
  - Every index, CHECK, exclusion and FK is mirrored in its entity (`migrations.int-spec.ts` "no pending schema changes"). Expression indexes use `@Index(name, { synchronize: false })`.
  - Migration round trips use P6's `revertThrough(harness, name)` (`test/integration/support/migration-steps.ts`). All specs share one `proact_p7_test`: a revert test re-applies the migrations in `finally` / `afterAll` (`asset-unit-fk` reverts all six), and specs delete the shared checklist codes they create, so 7.6's `down` never meets another spec's leftovers.
- **Dev DB.**
  - `proact` on `proact-postgres` is read-only in this phase. Never seed or recalculate it.
  - Opening pages against it, running its migrations, or any write needs an explicit owner STOP step (Task 7.9).
  - Nothing publishes to the dev stack's Compose `mqtt` broker.
- **Jest.** Paths go before the flag: `npx jest src/domain/accounting --selectProjects unit`. Fixtures: `npx jest test/fixtures/<file> --selectProjects fixtures`.
- **Vitest** runs from `D:\HMI_Project_Usama\ProAct` (uppercase drive): `npx vitest run <path>`.
- **Test bodies.**
  - No empty test bodies and no test that cannot fail. A body written here as `/* … */` is an outline of real assertions; the reviewer rejects a comment-only body.
  - Shared helpers are imported, never copied: `test/support/source-scan.ts`, `test/support/dto-validation.ts` (`rejectedFields`), frontend `src/test/source-scan.ts` (`offenders`), P6's `approvedPlantRules`, `revertThrough`.
- **Config.** Every operational value comes from `src/config/app-config.ts`, with no `process.env` / `envInt` read outside `src/config`. Every tenant insert in specs names `week_start` and `weekend_days` (P1 1.6).
- **Oversized files.**
  - `production-event.entity.ts`, `v2.module.ts`, `EventHub.tsx`, `PlanDashboard.tsx` and `RCAModule.tsx` take only the lines a task names. New UI code goes into `src/features/<area>/`.
  - Near-limit files are split in the task that would push them over 400 lines: `accounting/accounting-run.service.ts`, `domain/accounting/accounting.types.ts` and `domain/accounting/flow-propagation.ts` (7.7a / 7.7b).
- **UI tasks** load the `traverse-design-system` skill first. Use tokens only. Business numbers are never computed in the browser, and no GET writes.

## Review Focus

1. **An upstream stop across a shift boundary.**
   - Input: POLY1 stops 17:00–20:00 Tehran on 3 Nov (`13:30Z`–`16:30Z`), feed chain, no buffer.
   - Expected: the Day period of Extruder1 gets 17:00–18:00 = 28 t and the Night period 18:00–20:00 = 56 t, both charged to the same POLY1 event. The day statement adds them to 84 t, counted once.
   - Pinned: Task 7.7b (`flow-shares-buffers.spec.ts`).
2. **An ongoing upstream stop.**
   - Input: POLY1 open since 08:00, run `asOf` 11:00.
   - Expected: Extruder1 has 3 h of derived starvation (84 t), its period is provisional, and DA shows the derived row with "Ongoing", never 0. When POLY1 closes at 10:30, the event-change path recalculates Extruder1 (downstream closure) and it falls to 2.5 h = 70 t.
   - Pinned: Task 7.7a (`flow-first-out.spec.ts`), Task 7.7c (`flow-recalc.int-spec.ts`), Task 7.7d (`derived-starvation-da.spec.ts`: origin row 10 800 s with `ongoing: true`, then 9 000 s with `ongoing: false`).
3. **The as-is "No powder feed" twin.**
   - Input: an Extruder1 FEED-STARVED stop with the same start as its POLY1 stop.
   - Expected: the twin wins the tie (D-P7-6). Derived time adds nothing, so ledger, DA total and cross-check count the 2 h once, never 4 h.
   - Pinned: Task 7.7a, Task 7.7d.
4. **Retiring a unit inside a period.**
   - Input: retire at 11:30 Tehran on 10 Nov.
   - Expected: the Day period holding the instant stays current and calculable; the Night period of 10 Nov and later ones are retired; no instance of the unit starts at or after the instant; a re-run of materialization builds none.
   - Pinned: Task 7.1 (`unit-retirement.int-spec.ts`).
5. **A reason code retired after an event was coded with it.**
   - Expected: the event still shows its code ("(retired)"). A PATCH that changes only the comment or the end time answers 200. Setting that code again, on this or any event, answers 422 `REASON_CODE_NOT_USABLE` with `details.reason: 'retired'`.
   - Pinned: Task 7.6 (`reason-code-usable.int-spec.ts`).

## Contract changes (OpenAPI) and payloads that ship together

`openapi/v2.json` components hold request DTOs only, so for responses the hand-written frontend type file is the contract: each row names it.

| Task | Route / DTO / view | Change | Frontend in the same task | Frontend type file |
|---|---|---|---|---|
| 7.1 | `POST /v2/units/{id}/retire` | also cleans future instances and periods; + 409 `UNIT_HAS_ACCOUNTED_PERIODS` (description) | retire confirm text: "Its shifts and periods after now are removed; history stays." | none |
| 7.2a | calendar versions (semantics of `effectiveTo` on a unit version, descriptions) | description only | "End this override" action, editor prefill | `src/api/v2/types/calendars.ts` (none if unchanged) |
| 7.2b | **new** `PATCH /v2/crew-rotations/{id}` (`If-Match`, `CrewRotationChangeDto { effectiveTo?: string \| null; pattern?; effectiveFrom? }`), **new** `DELETE /v2/crew-rotations/{id}`; POST / PATCH + 409 `CREW_ROTATION_OVERLAP`, 409 `ROTATION_STARTED`; `CrewRotationV2View` + `started: boolean` | new / additive | rotation edit / delete in `crews-view.tsx`, `rotation-dialog.tsx` (read `started`); hooks; payload-contract case | `src/api/v2/types/calendars.ts` |
| 7.3a | the profile approve route (`src/v2/profiles/`) response view + `carriedRates: Array<{ kind: string; rateId: string }>` | additive | approve result toast "Carried over: planning rate, sustained rate, contribution margin" (the kinds carried) | `src/api/v2/types/profiles.ts` |
| 7.3b | period warnings + `ambiguous_operating_mode` (a new response value) | description only | `FLAG_LABELS` entry | none (warning codes are strings) |
| 7.4 | RCA recommendation `detail` + `occurrenceSeconds`, `scheduleClass` | additive (JSON) | `trigger-detail.ts` wording | `src/api/v2/types/rca.ts` (detail keys typed) |
| 7.6 | event create / PATCH / code / bulk code / reason split | + 422 `REASON_CODE_NOT_USABLE` (`details.reason`, `fieldErrors`) | error message entry | none |
| 7.6 | bulk-code preview: `exclusions[].reason` + `'reason_code_not_usable'` (`BulkExclusionReason`, `src/event-operations/bulk-code.types.ts:50`) | additive | `bulk-preview-table.tsx` label for the new exclusion | `src/api/v2/types/event-operations.ts` (`BulkExclusionReason`) |
| 7.6 | reason-code list query `CodeV2ListQueryDto` + `usableAt?: string` (`@IsInstant()`: active, effective, leaf at that instant) | additive | event-hub picker passes the event start | none (query) |
| 7.6 | verification checklists create / change | 409 `MASTER_DATA_CODE_EXISTS` per plant (description) | none | none |
| 7.7b | plant-flow route create / change DTO and view + `feedShare: string \| null`, `refillRatePerHour: string \| null`; 422 `FEED_SHARES_EXCEED_ONE`, 422 `BUFFER_REFILL_REQUIRED`; line flag `buffer_refill_unknown` (new value) | additive | `flow-route-fields.tsx`, `plant-flow-form-model.ts`, `flow-route-columns.tsx`, `flow-route-text.ts`; `FLAG_LABELS`; payload-contract case | `src/api/v2/types/plant-model.ts` |
| 7.7c | slice flag `stream_time_without_run:<streamId>:<seconds>` (new value) | description only | `FLAG_LABELS` prefix entry | none |
| 7.7d | downtime report and bundle breakdown groups + `origin: { kind: 'upstream_starvation'; unitId: string; unitCode: string; ongoing: boolean } \| null`; report and bundle data + `starvationAtOrigin: Array<{ originUnitId: string; originUnitCode: string; seconds: string }>` (OD9) | additive | Pareto / reason table label, "· Ongoing", drill; "counted at" row | `src/api/v2/types/reports.ts` |
| 7.8 | **new** `GET /v2/equipment-setup/go-live?unitId=` → `GoLiveCheckV2View`; **new** `POST /v2/units/{id}/go-live` (`GoLiveV2Dto { from?: string }`) → `UnitV2View`, 422 `READINESS_FAILED`, 409 `UNIT_ALREADY_LIVE`; `UnitV2View` + `liveFrom: string \| null`, `liveBy: string \| null`, `liveBasis: 'gate' \| 'migration' \| null`; readiness + checks `cadence`, `message_types`, `code_mapping` | new / additive | go-live card, live badge ("Live before the go-live gate (checks not run)" for `migration`), readiness labels; payload-contract case | `src/api/v2/types/equipment-readiness.ts`, `src/features/master-data/api/master-data-types.ts` (`MasterUnitView`) |

## Files shared with P5 and P6

P5 has merged before P7 starts, so its files are not a parallel conflict. P7 builds on P5's versions and names the P5 interface it uses. P6 may still be running. Owner of each shared edit:

| File | P6 task | P7 task | Rule |
|---|---|---|---|
| `openapi/v2.json`, `src/api/v2/schema.d.ts` | many | 7.1, 7.2b, 7.3a, 7.6, 7.7b, 7.7d, 7.8 | never hand-merge; take either side, regenerate |
| `src/api/v2/payload-contract.test.ts`, `src/common/security/route-guard-inventory.spec.ts`, `src/v2/v2.module.ts` | 6.1–6.7 | 7.2b, 7.7b, 7.8 | owner P6; add own cases / lines only; keep both |
| `src/unit/unit.entity.ts`, `src/v2/units/unit-v2.dto.ts`, `unit-v2.view.ts`, `units-v2-commands.service.ts`, `units-v2.controller.ts`, frontend `src/features/master-data/units/*`, `master-data-types.ts` | 6.4c (removes `capacity`, `unit_of_measure`, `ideal_cycle_time`) | 7.1 (retire), 7.8 (live columns, route) | each its own fields and methods; keep both |
| `src/plant-model/entities/plant-flow-route.entity.ts`, `src/v2/plant-model/plant-flow-v2.dto.ts`, `plant-flow-v2.view.ts`, `src/v2/approvals/approval-catalog.ts` / `changes/version-changes.ts` (route change lists), frontend `src/features/master-data/plant-flow/*` | 6.4a (removes `yieldFactor`, `:142`, `:157`) | 7.7b (adds `feedShare`, `refillRatePerHour`) | each its own fields; keep both |
| `src/plant-model/plant-flow-routes.service.ts`, `src/plant-model/plant-flow-rules.ts` | 6.4a (`yieldFactor` at `:79` and `:22-24`) | 7.7b (share and refill checks) | each its own lines; keep both |
| `src/notifications/downtime-alerts.ts` | 6.6 (policy type and reader lines `:8,82,95-98,158-161`) | 7.5 (predicate `:19` and the two SQL `WHERE` clauses; no new query parameter, because the micro rule is a SQL fragment) | owner P6 for the policy lines, P7 for the predicate lines; keep both |
| `src/v2/reports/downtime-report.ts`, `downtime-bundle-report.ts` | N4 (`calendarBasisOf` → 422, `:236` / `:116`) | 7.7d (origin group, `starvationAtOrigin`) | owner P6 for the N4 lines, P7 for the origin lines; keep both |
| `src/intake/events/master-data-code-resolver.service.ts` (P3's path) | 6.4d (OEE-code lines) | 7.6 (leaf check in the reason entry) | each its own lines |
| `src/v2/equipment-setup/readiness-checks.ts`, `equipment-readiness.service.ts`, `test/integration/equipment-readiness.int-spec.ts` | 6.3a (`policy_signoff`, `authority` label) | 7.8 (three labels, one composed service) | owner P6; P7 adds lines; keep both |
| `src/features/equipment-setup/setup-steps.ts` | 6.x (N22: P6-only edits) | 7.8 (go-live step text) | P7 edits only after P6 merged (7.8 waits) |
| `src/features/ux-kit/errors/messages-accounting.ts` and the message file that holds `INVALID_REFERENCE` | 6.1a / 6.3a | 7.1, 7.2b, 7.6, 7.7b, 7.8 (new codes) | owner P6; add entries only |
| `src/features/auth/server-role-sets.ts`, `.test.ts` | 6.1c, 6.6, 6.7a | 7.8 (`UNIT_GO_LIVE_ROLES`) | owner P6; add own list only |
| `test/integration/support/plant-rules.ts` (`approvedPlantRules`) | 6.3a | every P7 int spec whose world builds its own tenant | the lane merging second adds `approvedPlantRules(world)` to the other's new specs (P4 B24 rule) |
| `docs/foundation/07_BUILD_CHECKLIST.md`, `08_PHASE_LOG.md`, `plans/DECISIONS.md` | 6.8 | 7.9 | each its own section |

P5 (and P4) files P7 edits after they merged:
- `src/domain/accounting/period-accounting.ts`: `withStarvation` (5.12), the engine version. Owner P7 from now on.
- `src/domain/kpi/period-kpis.ts`: `recordedEvents` (5.12).
- `src/domain/accounting/cause-allocator.ts`, `derate-cap.ts`, `occurrence-starts.ts` and `src/domain/kpi/downtime-allocation.ts`: P5 5.11's first-out ordering, made one `firstOutOrder` in 7.7a.
- `src/domain/accounting/loss-event.types.ts` (5.4): `starvationFlags` (7.7b).
- `test/fixtures/ledger-kpi-parity.spec.ts` (5.12): the D09 assertion flips in 7.7d.
- `src/domain/accounting/segmentation.ts`, `time-lines.ts`, `declared-ledger.ts` (5.4 / 5.5 / 5.12).
- `src/periods/slice-plan.ts` (5.3b).
- `test/fixtures/support/hdpe-engine.ts`: imported, not edited. P7's flow helpers live in a new file.
- `src/features/plan-dashboard/model/display.ts` (`FLAG_LABELS`), `src/features/downtime-analysis/model/kpi-display.ts`.
- P4: `scripts/marun-train/test-weeks/schedule.ts` and `schedule.spec.ts` (7.7e), `src/periods/period-materializer.service.ts` (7.1), `src/periods/day-blockers.ts` (7.1: its blocker predicates exported as one fragment), `src/periods/period-retirement.ts` (used, not edited).

At merge, record `git diff --name-only $(git merge-base fix/foundation HEAD) HEAD` ∩ the P6 branch in the phase log (Task 7.9).

## Dependencies on earlier phases

Used as their plans define them (not redefined here):
- **P0:** `appConfig()` (`FLOW_MAX_DEPTH`, `CALENDAR_HORIZON_DAYS`), `export-baseline.ts` / `compare-baseline.ts`, `BASELINE_RUNBOOK.md`, `test/support/source-scan.ts`.
- **P1:** `loadPlantClock`, `PlantClock.operationalDateAt` (the "next operational date" in 7.1, 7.2a, 7.2b), `@IsInstant()` / `@IsOperationalDate()`, `rejectedFields`, `test/fixtures/time/hdpe-clock.ts` (`HDPE_PLANNED_PER_SHIFT_T` = 336).
- **P2:** `REPORTING_CURRENCY` (carried valuation rates are USD).
- **P3:**
  - `MasterDataCodeResolverService` at `src/intake/events/`;
  - `GatewayCodeResolver.reason(scope, code, at)`;
  - `ingestion_exceptions` codes `unknown_code`, `unknown_equipment`, `unknown_product`;
  - `GATEWAY_MESSAGE_TYPES`;
  - the gateway connection's stored `plaUnits` (3.10);
  - `CONNECTOR_ACTOR`;
  - `GatewayWorld`.
- **P4:**
  - `retirePeriods`, `dayBlockers`;
  - `loadPieces` / `buildPeriods`;
  - `PeriodRebuildService.rebuildDays` (calendar republish rebuilds unapproved days, used by 7.2a);
  - `current_production_periods`;
  - `loadCadenceRows`, `cadenceOn`, `unitLossBasis`;
  - the seeder `scripts/marun-train/test-weeks/*`;
  - `test/fixtures/cadence/hdpe-cadence.ts`, `cadence-world.ts`;
  - the corrected baseline `test/baseline/hdpe-2026-11.json` (4.11b).
- **P5:**
  - `withStarvation(input)`, `recordedEvents(input)`;
  - the first-out comparator by occurrence start and the derate cap (5.11);
  - `units.counts_in_plant_total` (5.7a);
  - the fixture `test/fixtures/support/hdpe-engine.ts` (`hdpeShift({ flow })`, `tehran`, `stop`, `derate`, `kpiInput`, `kpiValue`, `flagsOf`, `DAY_WIN`, `AS_OF`);
  - the engine version constants.
- **P6:**
  - approved-only policy resolution (`policyBodiesInForce`, `policyNotApproved`);
  - `approvedPlantRules`, `revertThrough`;
  - readiness `policy_signoff` (6.3a);
  - `work_reminders.longStopHours` (6.6, N17);
  - the OEE core writer (`overlapAllocation`, 6.1b).

Not provided by those plans, built or decided here:
1. **Occurrence starts of derived starvation.** P5 left occurrence starts to `PeriodAccountingInput.occurrences` (its dependency 3). 7.7a adds one span per derived occurrence, from the starvation onset at the unit to its end there (OD4), so first-out and the micro-stop rule (DT-09) see the starvation as the unit felt it.
2. **A unit "live" state and a gate route.** Built in 7.8.
3. **A server reader of the gateway connection's `plaUnits`.** If P3 exposes no backend reader of its stored config, 7.8 adds `gatewayPlaUnits(manager, tenantId)` in its new readiness service. It parses the stored profile with P3's `validateGatewayProfile` / `GatewayProfile` (3.10), never a second parser.
4. **Buffer refill data.** No route field exists. 7.7b adds `refill_rate_per_hour` and `feed_share`.
5. **One stop / failure module.** Built in 7.5. RCA occurrence seconds are built in 7.4.
6. **P4's seeder publishes the twins on purpose** ("Phase 7.7 replaces them"). Changed in 7.7e.
7. **P6 not merged when a task runs.**
   - 7.8 needs `policy_signoff`: it waits and runs just before 7.9. If P6 still has not merged then, STOP and ask the controller.
   - 7.5 edits only its predicate lines of `downtime-alerts.ts`.
   - 7.7b asserts "an old client sending `yieldFactor` is 400" only when 7.0 recorded P6 6.4a merged; otherwise 7.9 Step 8 checks it after the merge.
   - New P7 int specs whose world builds its own tenant get `approvedPlantRules` at merge.

## Faults re-verified at HEAD `e5373532` (paths under `server/pro-act-backend/src/`)

P1–P6 move lines. Task 7.0 Step 3 re-checks each row at the P7 start HEAD and records moved lines and anything already fixed.

| ID | Evidence | Task |
|---|---|---|
| F03 | `plant-model/plant-flow-routes.service.ts:149-162`: `changed()` records `plant_flow` with `unitId: row.toUnitId` only. `plant-model/buffer-levels.service.ts:72`: the same. `periods/baseline-recalc-scope.ts:57-63`: `UNIT_SUBJECTS` recalculates the named unit only. Event changes already use the closure (`periods/period-recalc.consumer.ts:103-112`, `downstreamUnits` in `plant-model/flow-inputs.loader.ts:150-178`). **Depth part fixed by P0 0.5b:** one `FLOW_MAX_DEPTH = 8` (`config/schema/calendar.config.ts:49`), read at `flow-inputs.loader.ts:137,175` | 7.7c |
| F04 | `domain/accounting/flow-propagation.ts:146-151`: feeds merged as a union, alternates by intersection, no share. `accounting/loss-event-rows.ts:94`: upstream `fractional` excluded. `FlowRoute` has no share (`domain/accounting/accounting.types.ts:125-139`). No blocked propagation | 7.7b |
| F05 | `flow-propagation.ts:80-106`: `usableAt` / `coverMs` are read at each outage start. `:123-130`: `starvedBy` gives every outage the full cover | 7.7b |
| F06 | `flow-propagation.ts:24-40`: `merged` keeps the first starter's cause for the whole union (A 10–11, B 10:30–13 → 3 h to A). `:166-195`: own recorded stops subtracted | 7.7a |
| F08 | `calendar/sites.service.ts:71-85`: `unitIdsOf` has no `retired_at`. `periods/period-materializer.service.ts:106-118`: `unitsWithProfile` has no `retired_at`. `v2/units/units-v2-commands.service.ts:103-115`: retire sets `retired_at` only | 7.1 |
| F09 | `domain/accounting/streams.ts:54-62`: `slicePieces` keeps the runs of the slice's product; uncovered stream time raises no flag | 7.7c |
| F12 | `asset/asset.entity.ts:27-28`: `unit_id varchar(36)`, no relation. `:81-82`: `tenant_id` nullable. Baseline `database/migrations/1791411016572-Baseline.ts:55`. `v2/master-data/master-data-summary.service.ts:27` compares `unit_id` with `text[]` | 7.1 |
| T09 | `database/migrations/1792188800000-Calendars.ts:64-65`: `effective_from` / `effective_to` immutable. `:225-239`: trigger. `calendar/calendar-resolution.ts:27-47`: the highest containing unit version wins, so an older open override outlives a newer ended one | 7.2a |
| T10 | `calendar/crews.service.ts:84-118`: create only, no overlap check. `:121-146`: date checks only. `v2/calendars/crews-v2.controller.ts:51-97`: GET / POST only. `domain/calendar/crew-rotation.ts:43-75`: a clash is only a `crew_conflict` warning | 7.2b |
| P07 | `profiles/profiles.service.ts:55-84`: create copies nothing. `:123-155`: approve / supersede carries no rate. Rates and valuation rates are keyed on `profile_id` (`profiles/entities/unit-product-rate.entity.ts:60`, `valuation-rate.entity.ts:59`) | 7.3a |
| P08 | `periods/slice-resolver.service.ts:188-198`: `"operating_mode" = 'normal'`. `periods/slice-plan.ts:66-94`: default fallback over those rows | 7.3b |
| D05 | `domain/rca/rca-triggers.ts:84-88`: `isUnplannedStop` = `unplanned` only. `:91-97`: `triggerSeconds` per event. `:130-148`: duration candidate. `rca-case/triggers/trigger-inputs.ts:20-21,138`: unplanned only | 7.4 |
| D10 | `domain/kpi/period-kpis.ts:286`: exposure `time.scheduled − time.stopped`. `domain/kpi/calendar-basis.ts:164`: `calendar − downtime`, with micro-stops in downtime (`:142`) | 7.5 |
| D11 | `v2/production-events/event-references.validator.ts:142-165`: tenant ownership only. Callers `:74`, `production-event-operations-v2.service.ts:121-131`, `reason-weight-columns.ts:149-164` | 7.6 |
| D12 | `verification-status-code/verification-status-code.entity.ts:17`: `unique: true`. Baseline constraint `UQ_547ed4b92d53d98e137c8e20c91`. `v2/rca-settings/verification-checklists-v2.service.ts:179-190`: `assertCodeFree` across tenants | 7.6 |
| D14 | `reconciliation/coding-gate.loader.ts:21-30`: every stopping downtime, micro-stops included (02 cites `domain/reconciliation/…`; the file is `reconciliation/`). `domain/kpi/downtime-measures.ts:213-229`: coded ratio includes micro. `notifications/downtime-alerts.ts:19`: unplanned + unknown. `rca-triggers.ts:79-88` and `failure_events_v` (`database/migrations/1793921000000-FailureDetail.ts:24`): unplanned only. Also `notifications/work-item-resolution-sql.ts:14`, `v2/reports/bad-actor-sql.ts:197` | 7.5 |
| 02 §8 | `v2/equipment-setup/equipment-readiness-v2.controller.ts:15-33`: read-only advice. `src/features/equipment-setup/setup-steps.ts:30-50` (frontend). No unit "live" state (`unit/unit.entity.ts`) | 7.8 |

## Shared test fixture (created in Task 7.7a, extended in 7.7b)

`server/pro-act-backend/test/fixtures/support/hdpe-flow.ts` (not a spec). It builds `FlowInput`s on top of P5's `hdpeShift({ flow })` (Day shift of 3 Nov, 28 t/h), so later specs never retype routes or instants:

```ts
/** F6 / decision 30: POLY1 → DRY1 → Extruder1 → BAG1, feed routes from 2026-10-30T20:30:00Z (31 Oct 00:00 Tehran), no buffer (silo unknown, 06 open point 6). */
export const POLY1 = 'u-poly1', DRY1 = 'u-dry1', EXT1 = 'u-ext1', BAG1 = 'u-bag1';
export function hdpeRoutes(over?: Partial<Record<'poly1Dry1' | 'dry1Ext1' | 'ext1Bag1', Partial<FlowRoute>>>): FlowRoute[];   // role feed; usableInventory, minLevel, drawRatePerHour, refillRatePerHour, feedShare all null (the last two from 7.7b)
export function upstream(unitId: string, id: string, from: string, to: string | null, over?: Partial<LossEvent>): { unitId: string; event: LossEvent };   // Tehran HH:MM on 3 Nov via tehran(); downtime full_stop unplanned, occurrenceId = id; 5 parameters accepted on the precedent of P5's derate(id, from, to, fraction, over?)
export function flowInput(over: { routes?: FlowRoute[]; stops?: Array<{ unitId: string; event: LossEvent }>; levels?: BufferLevel[]; unitId?: string; from?: Date }): FlowInput;   // unitId EXT1, maxDepth 8, from = DAY_WIN.start − 7 d
export function quantityByCause(r: PeriodAccounting, ledger: 'plan' | 'capacity'): Record<string, string>;   // cause eventId → Σ line quantity, 8 dp
/** Generic parallel plant (not HDPE): reactors R1 and R2 each feed EXT1 (7.7b). */
export const R1 = 'u-r1', R2 = 'u-r2';
export function parallelRoutes(share: string | null): FlowRoute[];
```

---

### Task 7.0: Start check and read-only facts

**Files:**
- Create: `server/pro-act-backend/scripts/foundation/p7-hygiene-facts.sql` (SELECT only)
- Modify: `docs/foundation/08_PHASE_LOG.md` (section "Phase 7 — start (7.0)")

- [ ] **Step 1: Earlier phases landed.**
  - `git log --oneline fix/foundation | grep -ciE "phase [1-5] exit|\((1\.9|2\.10|3\.11|4\.12|5\.15)\)"` gives at least 5. A squash-merged lane counts its squash subject.
  - These files exist: `src/periods/period-retirement.ts`, `src/periods/day-blockers.ts`, `src/cadence/unit-cadence.loader.ts`, `test/fixtures/support/hdpe-engine.ts`, `test/baseline/hdpe-2026-11.json`, `scripts/marun-train/test-weeks/schedule.ts`.
  - `grep -n "export function withStarvation\|export function recordedEvents" src/domain/accounting/period-accounting.ts src/domain/kpi/period-kpis.ts` gives two lines.
  - Otherwise STOP and report.
  - Record whether P6 has merged (`git log --oneline fix/foundation | grep -E "\((6\.3a|6\.4a|6\.6|6\.8)\)"`). It decides the 7.5 and 7.8 paths, the 7.7b `yieldFactor` assertion and `approvedPlantRules` in new specs.
- [ ] **Step 2:** run `npm ci --legacy-peer-deps` at the root and in `server/pro-act-backend`.
- [ ] **Step 3: Re-verify the faults.**
  - Re-read each row of the table above at this HEAD. Record moved lines and any fault already fixed in the phase log. A fixed fault drops its task step and says so.
  - Record the four engine version constants with their values.
  - Record the first-out ordering(s) P5 5.11 left in `allocateCauses` (`cause-allocator.ts`), `cappedDerates` (`derate-cap.ts`) and `downtime-allocation.ts`, and whether they already share one function (7.7a makes them one `firstOutOrder` in `occurrence-starts.ts`).
  - Record the line counts of `flow-propagation.ts`, `accounting.types.ts`, `accounting-run.service.ts` and `period-kpis.ts`.
- [ ] **Step 4: Start delta.** Run each chunk and record verbatim, under "P7 start", every failure not already in the green-start list or the P1–P6 deltas:
  - `npx jest src/domain/accounting src/domain/kpi src/domain/rca src/domain/calendar src/domain/reliability --selectProjects unit`
  - `npx jest src/calendar src/periods src/profiles src/plant-model src/rca-case src/notifications src/reconciliation src/v2/equipment-setup src/v2/production-events --selectProjects unit`
  - `npx jest --selectProjects fixtures`
  - `INT` in chunks of three or four, as `test/integration/<name>.int-spec.ts` paths: `plant-flow`, `units-api`, `calendar-*`, `profiles-*`, `periods-*`, `baseline-recalc`, `rca-trigger*`, `rca-d17-*`, `rca-cases`, `work-reminder-*`, `work-item-*`, `stop-coding-gate`, `event-bulk-code`, `downtime-*`, `kpi-*`, `equipment-readiness`, `weighted-reasons`, `production-events`, `migrations`. (`crew-rotations` and `verification-checklists` do not exist before 7.2b / 7.6; a pattern that matches no spec makes Jest exit 1 with "No tests found".)
  - `npx vitest run src/features/equipment-setup src/features/plans-profiles-calendars src/features/downtime-analysis src/features/master-data src/features/rca src/features/event-hub`
- [ ] **Step 5: Write `p7-hygiene-facts.sql`.** One SELECT per item, grouped by tenant code:
  - (a) Assets whose `unit_id` is not a UUID, names no unit, names a unit of another tenant, or has `tenant_id` NULL.
  - (b) Units with `retired_at` set, with their shift instances and current periods starting after it.
  - (c) Published unit calendar versions where a newer unit version ends before an older, still-open one (the dates whose calendar D-P7-2 changes).
  - (d) Crew rotations of one crew with overlapping dates, and pairs of crews of one site whose rotations put two crews on one shift on one date in the next 366 days (from `shift_instances` with `crew_id` NULL and warning `crew_conflict`).
  - (e) Profile versions superseded without rates on the successor (count of `missing_planning_rate` periods by unit).
  - (f) Approved profiles by `operating_mode` per unit.
  - (g) Events whose `reason_code_id` names a code that is inactive, not effective at the event start, or not a leaf.
  - (h) `verification_status_codes` with `tenant_id` NULL, and codes repeated case-insensitively within one tenant.
  - (i) Stops by `schedule_class` that carry a failure mode or a critical / degraded severity.
  - (j) Approved flow routes with their buffer fields.
  - (k) Extruder1 stops with reason `FEED-STARVED` whose start equals a POLY1 or DRY1 stop start (the twins).
  - (l) Units with an approved profile and current periods, with their `retired_at` (the 7.8 backfill input; retired units are not backfilled).
  - (m) Views and rules that depend on `assets.unit_id` (`pg_depend` / `pg_rewrite`). No migration view references `assets` today, so expect none; 7.1 drops and recreates any found.
  - (n) POLY1 and DRY1 slowdowns and fractional downtime in 1–14 Nov (count and seconds per day): sizes the 7.7b diffs at the exit.
- [ ] **Step 6: Run read-only** from `server/pro-act-backend`:
  ```bash
  docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres psql -U postgres -d proact -v ON_ERROR_STOP=1 < scripts/foundation/p7-hygiene-facts.sql > ../../docs/foundation/p7-hygiene-facts-2026-11-30.txt
  ```
  - If the container is down, ask the owner before starting it.
  - **STOP and report** when (a), (c) or the same-crew part of (d) is not empty: the 7.1 FK, the 7.2a semantics or the 7.2b exclusion constraint would fail on that data or change a calendar. The owner decides.
  - (h) duplicates within a tenant also STOP 7.6, and so do NULL-tenant rows: the per-plant index does not cover them, and the owner decides whether they are assigned to a plant or removed.
- [ ] **Step 7: Commit** with `git add server/pro-act-backend/scripts/foundation/p7-hygiene-facts.sql docs/foundation/p7-hygiene-facts-2026-11-30.txt docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p7): start delta and read-only hygiene facts (7.0)"`.

### Task 7.1: Retired units get no instances or periods; assets need a real unit (F08, F12)

**Files:**
- Create: `src/database/migrations/1795400000000-AssetUnitForeignKey.ts`.
  - `up`:
    1. backfill `tenant_id` from `units` where NULL;
    2. `RAISE EXCEPTION 'assets without a unit of their plant: %'` listing up to 50 ids when one remains;
    3. `ALTER COLUMN "unit_id" TYPE uuid USING "unit_id"::uuid`;
    4. `SET NOT NULL` on `tenant_id`;
    5. `FK_assets_unit` `REFERENCES "units"("id") ON DELETE RESTRICT`;
    6. `CREATE INDEX "IDX_assets_unit" ON "assets" ("unit_id")`.
  - Dependent views: 7.0 fact (m) lists them (`pg_depend`). Drop and recreate any in the migration exactly as last defined.
  - `down`: drop the FK and the index, `TYPE varchar(36) USING "unit_id"::text`, `DROP NOT NULL`.
- Create: `src/periods/retired-units.ts` (+ `.spec.ts`)
- Modify:
  - `src/asset/asset.entity.ts:27-28,81-82`: `type: 'uuid'`, `@ManyToOne(() => Unit, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'unit_id', foreignKeyConstraintName: 'FK_assets_unit' })`, `@Index('IDX_assets_unit', ['unitId'])`, `tenantId: string` not null.
  - Every SQL comparing `assets.unit_id` with text; after the change each fails with "operator does not exist: uuid = text":
    - `src/v2/master-data/master-data-summary.service.ts:27` (`$3::uuid[]`);
    - `src/rca-case/rca-case-writer.ts:108` (`"unit_id" = $3::text`, no alias → `$3::uuid`);
    - `src/v2/units/unit-asset-presence.ts:34` (`a.unit_id = u.id::text`, unquoted → `a.unit_id = u.id`; it serves the units list);
    - any other hit of `grep -rnE "unit_id[^;]*::text" src` in SQL that reads `assets`.
  - `src/calendar/sites.service.ts:71-85`: `unitIdsOf(site: Site, at?: Date)` leaves out units with `retired_at <= at` (default `now()`).
  - `src/periods/period-materializer.service.ts`: `unitsWithProfile` joins `units` and drops units with `retired_at <= request.from`; the builder's pieces pass through `beforeRetirement`.
  - `src/periods/day-blockers.ts` (P4): export its three blocker predicates as one SQL fragment, so `periodBlockers` and `dayBlockers` use one text.
  - `src/v2/units/units-v2-commands.service.ts:103-125` (`retire`, `restore`): the retire instant comes from the injected `Clock` (`src/common/clock/clock.ts`), not `new Date()` (`:111`). `src/v2/units/units-v2.controller.ts` (descriptions).
- Frontend: the unit retire confirm text in `src/features/master-data/units/` (the component that calls retire): "Its shifts and periods after now are removed; history stays."
- Test: `test/integration/unit-retirement.int-spec.ts`, `test/integration/asset-unit-fk.int-spec.ts`, `src/periods/retired-units.spec.ts`; `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: P4 `retirePeriods(manager, { tenantId, periodIds, reason, actor })` (the caller has locked the periods and found no blocker in the same transaction, P4 A20), `lockPeriod` (`src/reconciliation/revision-access.ts`, base table), the `dayBlockers` predicates; P1 `loadPlantClock(manager, tenantId)`; `CalendarMaterializerService.materialize`.
- Produces:
  - `beforeRetirement<T extends { unitId: string; utcStart: Date }>(rows: readonly T[], retiredAt: ReadonlyMap<string, Date>): T[]`: rows starting before their unit's retirement.
  - `periodBlockers(manager: EntityManager, input: { tenantId: string; periodIds: readonly string[] }): Promise<DayBlocker[]>`: the `dayBlockers` predicates over the given periods.
  - `retireUnitFuture(manager: EntityManager, input: { tenantId: string; unitId: string; at: Date; actor: Actor }): Promise<{ instancesDeleted: number; periodsRetired: number }>`: locks the unit's current periods with `utc_start ≥ at` in `id` order (`lockPeriod`), then runs `periodBlockers` on those periods only (the period holding `at` stays and is never checked); throws 409 `UNIT_HAS_ACCOUNTED_PERIODS` (`details.dates`) when one has a blocker; else deletes the instances starting at or after `at` and calls `retirePeriods`.
  - `SitesService.unitIdsOf(site, at?)`.
- Clock seam: the integration app's `Clock` is fixed at `TEST_NOW` (2030-01-01, `test/integration/support/test-app.ts:72`), so the world helper `env.retireAt(unit, at)` runs `retireUnitFuture` with `at` and sets `retired_at = at` in one transaction; the route path takes `at` from `this.clock.now()`.

- [ ] **Step 1: Write the failing tests**

```ts
// retired-units.spec.ts
it('keeps only rows that start before their unit retired', () => {
  const at = new Map([['line2', new Date('2026-11-10T02:30:00Z')]]);
  expect(beforeRetirement([row('line2', '2026-11-09T14:30:00Z'), row('line2', '2026-11-10T02:30:00Z'), row('ext1', '2026-11-12T02:30:00Z')], at)
    .map((r) => [r.unitId, r.utcStart.toISOString()])).toEqual([['line2', '2026-11-09T14:30:00.000Z'], ['ext1', '2026-11-12T02:30:00.000Z']]);
});
// unit-retirement.int-spec.ts — world: Extruder1 and EXT-Line2 (approved HD5502 profile, no active asset), site calendar Day/Night, materialized 1–14 Nov
it('retiring EXT-Line2 at 10 Nov 06:00 Tehran deletes later instances, retires later periods, and materialization builds none (F08)', async () => {
  await env.retireAt(env.line2, '2026-11-10T02:30:00Z');
  expect(await env.instanceStarts(env.line2, { from: '2026-11-10T02:30:00Z' })).toEqual([]);
  expect(await env.currentPeriodStarts(env.line2, { from: '2026-11-10T02:30:00Z' })).toEqual([]);
  expect(await env.retiredReasons(env.line2)).toContain('unit_retired');
  await env.materialize({ from: '2026-11-10T02:30:00Z', to: '2026-11-15T02:30:00Z' });
  expect(await env.currentPeriodStarts(env.line2, { from: '2026-11-10T02:30:00Z' })).toEqual([]);
  expect(await env.currentPeriodStarts(env.line2, { from: '2026-11-09T02:30:00Z', to: '2026-11-10T02:30:00Z' })).toHaveLength(2);   // 9 Nov Day + Night kept
});
it('review focus 4: retired at 11:30 Tehran, the 10 Nov Day period stays current; Night 10 Nov and later go', async () => {
  await env.retireAt(env.line2, '2026-11-10T08:00:00Z');
  expect(await env.currentPeriodStarts(env.line2, { from: '2026-11-10T02:30:00Z' })).toEqual([new Date('2026-11-10T02:30:00Z')]);
});
it('a later period with an approved revision: 409 UNIT_HAS_ACCOUNTED_PERIODS naming 12 Nov; nothing changes', async () => { /* approvePeriodOn(env, line2, '2026-11-12'); retire at 10 Nov → 409, details.dates ['2026-11-12']; retired_at still NULL, instance count unchanged */ });
it('the period holding the instant is not checked: an approved 10 Nov Day period does not refuse a retirement at 11:30 Tehran (per-period check, not per date)', async () => { /* approve the 10 Nov Day period; retireAt 2026-11-10T08:00:00Z → succeeds; 10 Nov Night and later retired */ });
it('restore: the next materialization builds the unit again from the next operational date', async () => { /* restore at 10 Nov 03:00Z; materialize 11–14 Nov → 8 current periods */ });
// asset-unit-fk.int-spec.ts
it('an asset needs a unit: a random unit id is 23503, a NULL tenant is 23502 (F12)', async () => { /* raw INSERTs in a savepoint; error codes asserted */ });
it('migration: tenant_id is backfilled from the unit; an orphan asset stops it with the id; down restores varchar and nullable', async () => {
  await revertThrough(harness, 'AssetUnitForeignKey1795400000000');
  const orphan = await insertAsset({ unit_id: randomUUID(), tenant_id: tenantId });
  await expect(harness.runMigrations()).rejects.toThrow(`assets without a unit of their plant: ${orphan}`);
  await deleteAsset(orphan); const nullTenant = await insertAsset({ unit_id: env.ext1, tenant_id: null });
  await harness.runMigrations();
  expect(await tenantOf(nullTenant)).toBe(tenantId);
  expect(await columnType('assets', 'unit_id')).toBe('uuid');
});
```

- [ ] **Step 2: Run** `npx jest src/periods/retired-units.spec.ts --selectProjects unit` and `INT test/integration/unit-retirement.int-spec.ts test/integration/asset-unit-fk.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement.** Order inside `retire`, one transaction: lock the unit; assets check (today's rule); `at = this.clock.now()`; `retireUnitFuture` (lock the current periods with `utc_start ≥ at` in `id` order, then `periodBlockers` on them, then delete instances and `retirePeriods`); set `retired_at = at`. No engine version change (materialization only). Record in the phase log that retired periods lose their shift-instance link (`ON DELETE SET NULL`), as accepted in D-P7-1.
- [ ] **Step 4: Run** Step 2's commands, plus `INT test/integration/units-api.int-spec.ts test/integration/rca-cases.int-spec.ts test/integration/calendar-schedule.int-spec.ts test/integration/period-builder.int-spec.ts test/integration/migrations.int-spec.ts`, `npx jest src/calendar src/periods src/v2/units src/rca-case --selectProjects unit`, and from `D:\` `npx vitest run src/features/master-data/units`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** with `git commit -m "fix(foundation/p7): retired units get no shifts or periods; assets need a unit of their plant (7.1, F08, F12)"`.

### Task 7.2a: A unit calendar override can end (T09)

**Files:**
- Modify: `src/calendar/calendar-resolution.ts:22-47` (`versionOn`), its doc comment; `src/v2/calendars/calendar-version-v2.dto.ts:223` (`effectiveTo` description: "on a unit version, ends the unit override; the site calendar applies from that date")
- Modify: P1's `src/calendar/day-start-guards.ts` (1.5): guard 3's "override in force" (the override that wins resolution on a date) calls the new `versionOn`, so validation and resolution follow one rule.
- Create (frontend): `src/features/plans-profiles-calendars/model/end-override.ts` (+ test). Modify `src/features/plans-profiles-calendars/calendars/calendar-version-view.tsx` ("End this override" on the unit version in force, for calendar writers) and the editor entry it opens.
- Test: `src/calendar/calendar-resolution.spec.ts` (create or extend), `test/integration/calendar-override-end.int-spec.ts`

**Interfaces:**
- Produces:
  - `versionOn<V extends ResolvableVersion>(versions: readonly V[], unitId: string, date: string): V | null`. The signature is unchanged; the rule is D-P7-2: among the unit's published versions with `effectiveFrom <= date`, take the highest version; it applies when `date < effectiveTo` (or no end); else the site version by today's site rule, the highest site version containing the date (OD10: the new rule is for unit versions only).
  - Frontend: `endOverrideDraft(version: CalendarVersionView, endDate: string): CalendarDraftInput`, which copies content and `effectiveFrom` and sets `effectiveTo = endDate`; `earliestEndDate(plantToday: string): string` (the next operational date).
- Consumes: P4's republish rebuild (`calendarRecalcRequest` with `regenerateFrom`, P4 4.5), unchanged.

- [ ] **Step 1: Write the failing tests**

```ts
// calendar-resolution.spec.ts — site s1 [2026-10-01, ∞); unit u1 v1 [2026-11-01, ∞); unit u1 v2 copy [2026-11-01, 2026-11-10)
it('a newer unit version that ends hands the unit back to the site calendar (T09)', () => {
  const versions = [site('s1', 1, '2026-10-01', null), unit('u1-v1', 1, '2026-11-01', null), unit('u1-v2', 2, '2026-11-01', '2026-11-10')];
  expect(versionOn(versions, 'u1', '2026-11-09')?.id).toBe('u1-v2');
  expect(versionOn(versions, 'u1', '2026-11-10')?.id).toBe('s1');   // today: u1-v1
  expect(versionOn(versions, 'u1', '2026-10-31')?.id).toBe('s1');
});
it('guard, passes in Step 2: a newer unit version not yet in force leaves the older one in force until its start', () => {
  const versions = [site('s1', 1, '2026-10-01', null), unit('u1-v1', 1, '2026-11-01', null), unit('u1-v2', 2, '2026-11-20', null)];
  expect(['2026-11-19', '2026-11-20'].map((d) => versionOn(versions, 'u1', d)?.id)).toEqual(['u1-v1', 'u1-v2']);
});
it('guard, passes in Step 2 (OD10): an ended newest site version leaves the older open site version in force', () => {
  const versions = [site('s1-v1', 1, '2026-10-01', null), site('s1-v2', 2, '2026-11-01', '2026-11-10')];
  expect(versionOn(versions, 'u9', '2026-11-10')?.id).toBe('s1-v1');   // u9 has no unit version
});
// calendar-override-end.int-spec.ts — HDPE-like world: site Day/Night, day start 06:00; Extruder1 unit override with day start 06:00 (one 24 h "Day" shift 06:00–06:00, so P1 1.5's DAY_START_DIFFERS_FROM_SITE lets it publish) from 1 Nov; clock pinned at 2026-11-10T00:00:00Z (Tehran 10 Nov 03:30 → operational date 9 Nov), so 12 Nov ≥ the next operational date
it('publishing "End this override" from 12 Nov gives Extruder1 Day/Night shifts from 12 Nov and keeps earlier instances', async () => {
  const draft = await env.post('calendar-versions', endOverrideBody(env.override, '2026-11-12'), env.reza).expect(201);
  await env.post(`calendar-versions/${draft.body.id}/publish`, {}, env.admin).expect(201);   // second person
  expect(await env.instanceNames(env.ext1, '2026-11-12')).toEqual(['Day', 'Night']);
  expect(await env.instanceNames(env.ext1, '2026-11-11')).toEqual(['Day']);
});
```

Frontend (`end-override.test.ts`): `endOverrideDraft(v, '2026-11-12')` keeps `shiftTemplates`, `workingIntervals`, `holidays`, `exclusions`, `effectiveFrom` and sets `effectiveTo: '2026-11-12'`. `earliestEndDate('2026-11-30')` is `'2026-12-01'`. The view shows "End this override" only for the unit version in force and only for writers.

- [ ] **Step 2: Run** `npx jest src/calendar --selectProjects unit`, `INT test/integration/calendar-override-end.int-spec.ts` and, from `D:\`, `npx vitest run src/features/plans-profiles-calendars`. Expect FAIL except the guards.
- [ ] **Step 3: Implement.** Load the `traverse-design-system` skill before the UI edit. No engine version change (calendars feed periods through P4's rebuild).
- [ ] **Step 4: Run** Step 2's commands, plus `INT test/integration/calendar-*.int-spec.ts test/integration/period-builder.int-spec.ts test/integration/cadence-switch.int-spec.ts`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update` (description); root `npm run api:types`.
- [ ] **Step 6: Commit** with `git commit -m "fix(foundation/p7): a unit calendar override can end; the site calendar applies again (7.2a, T09)"`.

### Task 7.2b: Crew rotations can be changed and deleted, with an overlap check (T10)

**Files:**
- Create: `src/database/migrations/1795400100000-CrewRotationNoOverlap.ts`.
  - `up`: `EX_crew_rotations_crew_no_overlap EXCLUDE USING gist ("crew_id" WITH =, daterange("effective_from", "effective_to", '[)') WITH &&)` (`btree_gist` exists).
  - `down`: drops it.
- Create: `src/domain/calendar/rotation-conflicts.ts` (+ `.spec.ts`), `src/calendar/crew-rotation-commands.ts` (change, delete, overlap check; `crews.service.ts` stays ≤ 400 lines)
- Modify: `src/calendar/entities/crew-rotation.entity.ts` (`@Exclusion` mirrored), `src/calendar/crews.service.ts` (`createRotation` calls `assertNoRotationOverlap`), `src/v2/calendars/crews-v2.controller.ts` (PATCH, DELETE; roles `CALENDAR_WRITERS`), `src/v2/calendars/crew-v2.dto.ts` (`CrewRotationChangeDto`; `effectiveTo` may be `null`, D-P7-2), `crew-v2.view.ts` (+ `started: boolean`, computed on the server; `rowVersion` is already there, `:47`), `src/common/security/route-guard-inventory.spec.ts` (the two new routes)
- Frontend:
  - `src/api/v2/types/calendars.ts`;
  - `src/api/v2/queries/calendars.ts` (`useChangeRotation`, `useDeleteRotation`, invalidating rotations and the schedule);
  - `src/features/plans-profiles-calendars/calendars/crews-view.tsx`, `rotation-dialog.tsx` (edit mode: end date always; pattern and start only before the start, read from `started`, never computed in the browser);
  - `src/api/v2/payload-contract.test.ts`, the error-message entries.
- Test: `test/integration/crew-rotations.int-spec.ts`; `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces:
  - `rotationClashes(a: CrewRotationInput, b: CrewRotationInput, limitDays?: number): Array<{ localDate: string; shiftName: string }>`. The overlap range is checked for lcm(cycle lengths) days, capped at `limitDays` (default 3 660). It returns the first 5 clashes.
  - `assertNoRotationOverlap(manager: EntityManager, input: { tenantId: string; siteId: string; rotation: CrewRotationInput; exceptId?: string }): Promise<void>`: 409 `CREW_ROTATION_OVERLAP` with `details.clashes`.
  - `changeRotation(context: RequestContext, target: { id: string; expectedRevision: number }, patch: { effectiveTo?: string | null; pattern?: RotationPattern; effectiveFrom?: string }): Promise<{ rotation: CrewRotation; materialization: UnitMaterialization[] }>`.
  - `deleteRotation(context: RequestContext, id: string): Promise<void>`.
  - "Started" = `effectiveFrom <= ` the site's operational date today (`materializer.today(site)`). Every write regenerates future instances from tomorrow, as `createRotation` does today.

- [ ] **Step 1: Write the failing tests**

```ts
// rotation-conflicts.spec.ts — HDPE crews (P4 4.11a): cycle ['Day','Day','Night','Night',null,null,null,null], anchors 1, 3, 5, 7 Nov.
// HDPE_ROTATIONS is defined in this spec (no shared constant exists): crews A–D, each with effectiveFrom = its anchor (1, 3, 5, 7 Nov) and no end.
// (P4's seeder starts every rotation on 17 Oct, `step-calendar.ts:77`; with that start crew E on A's pattern would clash first on 17 Oct.)
it('the four HDPE rotations never clash (guard against an over-strict check)', () => {
  const [a, b, c, d] = HDPE_ROTATIONS;
  expect([rotationClashes(a, b), rotationClashes(a, c), rotationClashes(a, d), rotationClashes(b, d)]).toEqual([[], [], [], []]);
});
it('a crew E on crew A's anchor clashes on 1 Nov Day first', () => {
  expect(rotationClashes(HDPE_ROTATIONS[0], { ...HDPE_ROTATIONS[0], crewId: 'crew-e' })[0]).toEqual({ localDate: '2026-11-01', shiftName: 'Day' });
});
it('rotations that never overlap in dates do not clash', () => {
  expect(rotationClashes({ ...HDPE_ROTATIONS[0], effectiveTo: '2026-11-05' }, { ...HDPE_ROTATIONS[0], crewId: 'crew-e', effectiveFrom: '2026-11-05' })).toEqual([]);
});
// crew-rotations.int-spec.ts — clock 2026-11-04T00:00:00Z (Tehran 4 Nov 03:30 → operational date 3 Nov)
it('a second rotation of crew A over its dates is 409 CREW_ROTATION_OVERLAP (exclusion)', async () => { /* … */ });
it('crew E with crew A's pattern from 9 Nov is 409 naming 2026-11-09 Day (A is off 5–8 Nov)', async () => { /* … */ });
it('PATCH effectiveTo = 2026-11-06 ends crew A; its 9 Nov Day instance gets crew_id NULL; 3 and 4 Nov Night keep crew A', async () => { /* If-Match rowVersion */ });
it('PATCH pattern of a started rotation is 409 ROTATION_STARTED; DELETE of a started one too; DELETE before start is 204', async () => { /* … */ });
it('the view says started: true for crew A and false for a rotation from 10 Nov; PATCH effectiveTo: null removes the 20 Nov end of a rotation when nothing overlaps', async () => { /* … */ });
it('stale If-Match is 412', async () => { /* … */ });
```

Frontend: a started rotation row offers "Change end date" and no Delete. A future rotation offers Edit and Delete. sara (not a calendar writer) sees neither. A 409 shows the server's clash text.

- [ ] **Step 2: Run** `npx jest src/domain/calendar src/calendar --selectProjects unit`, `INT test/integration/crew-rotations.int-spec.ts`, and from `D:\` `npx vitest run src/features/plans-profiles-calendars`. Expect FAIL.
- [ ] **Step 3: Implement.** Load the `traverse-design-system` skill before the UI edits. No engine version change.
- [ ] **Step 4: Run** Step 2's commands, plus `INT test/integration/calendar-*.int-spec.ts test/integration/migrations.int-spec.ts test/integration/day-accounted.int-spec.ts`, and `npx vitest run src/api/v2`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** with `git commit -m "fix(foundation/p7): crew rotations can be ended, edited before they start and deleted; overlaps refused (7.2b, T10) — contract change"`.

### Task 7.3a: A superseding profile version keeps the rates (P07)

**Files:**
- Create: `src/profiles/carry-rates.ts` (+ `.spec.ts`)
- Modify: `src/profiles/profiles.service.ts:123-155` (`approve` calls `carryRates` when `result.superseded`), `src/v2/profiles/*` (approve view + `carriedRates`, description)
- Frontend: `src/api/v2/types/profiles.ts`; the profile approve mutation's success text in `src/features/plans-profiles-calendars/profiles/` ("Carried over: planning rate, sustained rate, contribution margin", listing the kinds actually carried; the one toast text)
- Test: `test/integration/profiles-carry-rates.int-spec.ts`; `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces:
  - `ratesToCarry(source: readonly RateRow[], target: readonly RateRow[], at: Date): RateRow[]`. It returns the source rows approved and in force at `at` whose `kind` (`rate_kind`, or the valuation `basis`) the target has in no state.
  - `carryRates(manager: EntityManager, input: { from: ProductionProfile; to: ProductionProfile; approvedBy: string }): Promise<Array<{ kind: string; rateId: string }>>`. It inserts approved copies with `effective_from = to.effectiveFrom`, `effective_to = source.effectiveTo` and `notes = 'Carried over from profile v{n} on supersede (P07)'`, then records `recordBaselineChanges` for each.

- [ ] **Step 1: Write the failing tests**

```ts
// profiles-carry-rates.int-spec.ts — Extruder1 HD5502 v1 approved from 2026-10-30T20:30:00Z with planning 28, sustained 28 t/h and contribution margin 150 USD/t
it('approving v2 with supersede from 10 Nov 06:00 Tehran carries the three rates; 10 Nov resolves 28 t/h (P07)', async () => {
  const v2 = await env.draftProfile({ effectiveFrom: '2026-11-10T02:30:00Z' });
  const res = await env.approveProfile(v2, { supersede: true, by: env.reza });   // world helper over the profile approve route; asserts 2xx
  expect(res.body.carriedRates.map((c: { kind: string }) => c.kind).sort()).toEqual(['contribution_margin', 'planning', 'sustained']);
  expect(await env.ratesOf(v2)).toEqual(expect.arrayContaining([expect.objectContaining({ rate_kind: 'planning', value: 28, state: 'approved', effective_from: new Date('2026-11-10T02:30:00Z') })]));
  expect(await env.planningRateOn(env.ext1, '2026-11-10')).toBe('28');   // positive: the 10 Nov Day period resolves 28 t/h
  expect(await env.periodFlags(env.ext1, '2026-11-10')).not.toContain('missing_planning_rate');   // today: missing_planning_rate
});
it('a planning rate drafted on v2 (30 t/h) is kept; only sustained and margin are carried', async () => { /* … */ });
it('approving without supersede carries nothing', async () => { /* … */ });
```

- [ ] **Step 2: Run** `npx jest src/profiles --selectProjects unit` and `INT test/integration/profiles-carry-rates.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement** in one transaction with the approval. No engine version change: the data change opens recalculations through `recordBaselineChanges`.
- [ ] **Step 4: Run** Step 2's commands, plus `INT test/integration/profiles-*.int-spec.ts test/integration/valuation-rates.int-spec.ts`, and from `D:\` `npx vitest run src/features/plans-profiles-calendars`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** with `git commit -m "fix(foundation/p7): a superseding profile version keeps the rates in force (7.3a, P07)"`.

### Task 7.3b: The default product comes from any approved operating mode (P08)

**Files:**
- Modify: `src/periods/slice-resolver.service.ts:188-198` (all modes; selects `operating_mode`), `src/periods/slice-plan.ts` (`ProfileRow.operatingMode`; the default fallback by product; `profileFor` prefers `normal`; P5 5.3b's evidence slices look up their product's profile through the same `profileFor` / `defaultProfileOf` rule), `src/periods/slice-plan-declared.ts` (same rule for the declared default), `src/periods/actuals-runner.service.ts` (`ACTUALS_ENGINE_VERSION`)
- Frontend: `ambiguous_operating_mode` label in `src/features/plan-dashboard/model/display.ts` ("Several operating modes and no plan: approve a plan to choose the mode") + Vitest case
- Test: `src/periods/slice-plan.spec.ts`, `slice-plan-declared.spec.ts`

**Interfaces:**
- Produces: `ProfileRow.operatingMode: string`; `defaultProfileOf(candidates: readonly ProfileRow[]): ProfileRow | PeriodWarning`. The rule is D-P7-3: one product → its `normal` row, else its only row; several products → `ambiguous_default_product`; one product with several non-`normal` rows → `ambiguous_operating_mode`; none → `no_profile`.

- [ ] **Step 1: Write the failing tests**

```ts
// slice-plan.spec.ts — Day 3 Nov window, no plan
it('a unit with only a campaign-mode HD5502 profile gets an HD5502 default slice (P08)', () => {
  expect(planSlices(DAY, [], [profile({ productId: HD5502, operatingMode: 'campaign' })]).slices[0]).toMatchObject({ productId: HD5502, source: 'profile_default' });   // today: no_profile
});
it('normal and campaign for HD5502: the normal profile', () => { /* profileId of the normal row */ });
it('campaign and start-up for HD5502, no normal: ambiguous_operating_mode', () => { /* warnings[0].code */ });
it('plan rows without a profile id still take the normal profile when several modes exist', () => { /* … */ });
it('an evidence slice of HD5502 (P5 5.3b) with normal and campaign profiles takes the normal one', () => { /* planSlices(DAY, [], [campaign, normal] (campaign listed first), [transitionTo(HD5502, '08:00')]): the evidence slice's profileId = the normal row */ });
```

- [ ] **Step 2: Run** `npx jest src/periods/slice-plan.spec.ts src/periods/slice-plan-declared.spec.ts --selectProjects unit`. Expect FAIL.
- [ ] **Step 3: Implement.** Bump `ACTUALS_ENGINE_VERSION`, comment: "P08: default product from any approved profile mode".
- [ ] **Step 4: Run** `npx jest src/periods --selectProjects unit`, `INT test/integration/periods-*.int-spec.ts`, and from `D:\` `npx vitest run src/features/plan-dashboard`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p7): default product from any approved profile mode (7.3b, P08)"`.

### Task 7.6: Event writes accept only usable reason codes; checklist codes are per plant (D11, D12)

**Files:**
- Create: `src/domain/codes/reason-code-usable.ts` (+ `.spec.ts`)
- Create: `src/database/migrations/1795400200000-VerificationChecklistCodePerPlant.ts`.
  - `up`: drop `UQ_547ed4b92d53d98e137c8e20c91` and `IDX_verification_status_codes_tenant_code`; `CREATE UNIQUE INDEX "UQ_verification_status_codes_tenant_code" ON "verification_status_codes" ("tenant_id", lower("code"))`.
  - `down`: when `SELECT lower(code) … GROUP BY 1 HAVING count(DISTINCT tenant_id) > 1` returns rows, `RAISE EXCEPTION 'checklist codes shared by plants: %'`; else restore the global unique constraint and the old index.
- Modify:
  - `src/v2/production-events/event-references.validator.ts:142-165`: `assertReasonCodeUsable`, `assertReasonCodesUsable` replace the two `Owned` methods.
  - Callers: `:74` (create / PATCH, `at` = the event's start, stored or new); `production-event-operations-v2.service.ts:121-131` (bulk code enqueue: one check of the requested code, as today); `reason-weight-columns.ts:149-164`.
  - Bulk code per item: `src/event-operations/bulk-code-plan.ts` and `bulk-code.service.ts` check each item at its own start, in the preview and in the job apply. A failing item becomes an exclusion with reason `reason_code_not_usable` (`BulkExclusionReason`, `bulk-code.types.ts:50`); the atomic apply answers 422 with the event ids.
  - The check runs only when the request sets a code different from the stored one (review focus 5).
  - `src/v2/code-libraries/code-v2.dto.ts` (`CodeV2ListQueryDto` + `usableAt?: string`, `@IsInstant()`) and the reason-code list query: only codes `reasonCodeUsableAt` accepts at that instant (D-P7-5 picker).
  - `src/intake/events/master-data-code-resolver.service.ts`: the reason entry also checks the leaf rule through `reasonCodeUsableAt`, so a non-usable code resolves as unknown, and the `unknown_code` item's detail names the reason (D-P7-5).
  - `src/verification-status-code/verification-status-code.entity.ts:12-18`: no `unique`; `@Index('UQ_verification_status_codes_tenant_code', { synchronize: false })`.
  - `src/v2/rca-settings/verification-checklists-v2.service.ts:179-190`: `assertCodeFree(manager, tenantId, code, exceptId?)`.
- Frontend: the `REASON_CODE_NOT_USABLE` message entry ("This reason code cannot be used for this stop: {reason}"); the reason picker in `src/features/event-hub/` asks the server for codes with `usableAt` = the event start and only renders them (Vitest: the query carries `usableAt`; no effectivity check in the browser); `bulk-preview-table.tsx` label for `reason_code_not_usable`; `src/api/v2/types/event-operations.ts`
- Test: `test/integration/reason-code-usable.int-spec.ts`, `test/integration/verification-checklists.int-spec.ts` (create or extend; it deletes the shared codes it creates), `test/integration/mqtt-gateway-codes.int-spec.ts` (extend: a retired code), `src/event-operations/bulk-code-plan.spec.ts` (extend); `openapi/v2.json`, `src/api/v2/schema.d.ts`
- Before Step 1: if 7.0 (h) found NULL-tenant checklist rows, STOP until the owner has decided them (D-P7-5).

**Interfaces:**
- Produces:
  - `type ReasonCodeUnusable = 'retired' | 'not_yet_effective' | 'not_leaf'`.
  - `reasonCodeUsableAt(code: { isActive: boolean; effectiveFrom: Date | null; effectiveTo: Date | null; updatedAt: Date }, at: Date, hasActiveChild: boolean): ReasonCodeUnusable | null`.
  - `EventReferencesValidator.assertReasonCodeUsable(tenantId: string, input: { reasonCodeId: string; at: Date; field?: string }): Promise<void>` and `.assertReasonCodesUsable(tenantId: string, input: { reasonCodeIds: readonly string[]; at: Date; field?: string }): Promise<void>`. Both are tenant-scoped, one query each, and throw 422 `REASON_CODE_NOT_USABLE` `{ details: { reason, reasonCodeId }, fieldErrors }`, or `INVALID_REFERENCE` as today for another plant's code.

- [ ] **Step 1: Write the failing tests**

```ts
// reason-code-usable.spec.ts
const at = new Date('2026-11-03T04:30:00Z');   // 08:00 Tehran, 3 Nov
it('active, effective, leaf → usable; each failing rule names itself (D11)', () => {
  expect(reasonCodeUsableAt(code({}), at, false)).toBeNull();
  expect(reasonCodeUsableAt(code({ isActive: false }), at, false)).toBe('retired');
  expect(reasonCodeUsableAt(code({ effectiveFrom: new Date('2026-12-01T00:00:00Z') }), at, false)).toBe('not_yet_effective');
  expect(reasonCodeUsableAt(code({ effectiveTo: new Date('2026-11-01T00:00:00Z') }), at, false)).toBe('retired');
  expect(reasonCodeUsableAt(code({}), at, true)).toBe('not_leaf');
});
// reason-code-usable.int-spec.ts — Extruder1 stop 08:00–10:00 Tehran on 3 Nov, uncoded; codes MECH (parent), MECH-VIBRATION (leaf), MECH-OLD (retired), MECH-NEW (from 1 Dec)
it('coding with a retired, a future or a parent code is 422 REASON_CODE_NOT_USABLE; the leaf is 200', async () => {
  for (const [code, reason] of [['MECH-OLD', 'retired'], ['MECH-NEW', 'not_yet_effective'], ['MECH', 'not_leaf']] as const)
    expect((await env.patchEvent(stop, { reasonCodeId: env.code(code) }, env.omid).expect(422)).body).toMatchObject({ code: 'REASON_CODE_NOT_USABLE', details: { reason } });
  await env.patchEvent(stop, { reasonCodeId: env.code('MECH-VIBRATION') }, env.omid).expect(200);
});
it('review focus 5: retire MECH-VIBRATION after coding; a comment-only PATCH is 200, re-setting it is 422 retired', async () => { /* … */ });
it('a reason split with a parent code is 422 on reasonWeights; bulk code preview lists the stop under exclusions with reason reason_code_not_usable', async () => { /* … */ });
it('GET reason codes with usableAt = 3 Nov 08:00 Tehran lists MECH-VIBRATION only (not MECH, MECH-OLD, MECH-NEW)', async () => { /* … */ });
// verification-checklists.int-spec.ts
it('two plants may both use checklist code CHK-01; one plant twice (chk-01) is 409 MASTER_DATA_CODE_EXISTS (D12)', async () => { /* … */ });
it('migration down refuses while two plants share a code, naming it', async () => { /* revertThrough → rejects 'checklist codes shared by plants: chk-01' */ });
// mqtt-gateway-codes.int-spec.ts (extend)
it('a downtime message with a retired reason code creates the stop uncoded with an unknown_code item whose detail reason is retired', async () => { /* … */ });
```

- [ ] **Step 2: Run** `npx jest src/domain/codes src/event-operations --selectProjects unit` and `INT test/integration/reason-code-usable.int-spec.ts test/integration/verification-checklists.int-spec.ts test/integration/mqtt-gateway-codes.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement.** Load the `traverse-design-system` skill before the picker edit. No engine version change (write validation only).
- [ ] **Step 4: Run** Step 2's commands, plus `INT test/integration/production-events.int-spec.ts test/integration/weighted-reasons.int-spec.ts test/integration/event-bulk-code.int-spec.ts test/integration/migrations.int-spec.ts`, `npx jest src/v2/production-events src/intake --selectProjects unit`, and from `D:\` `npx vitest run src/features/event-hub src/features/rca`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update` (422 descriptions, `usableAt`); root `npm run api:types`.
- [ ] **Step 6: Commit** with `git commit -m "fix(foundation/p7): event writes accept only active, effective leaf reason codes; checklist codes per plant (7.6, D11, D12) — contract change"`.

### Task 7.5: One stop and one failure definition; one MTBF exposure (D10, D14)

**Files:**
- Create: `src/domain/reliability/stop-definition.ts` (+ `.spec.ts`), `src/domain/reliability/stop-definition-hygiene.spec.ts` (source scan, no DB), `src/database/migrations/1795400300000-FailureEventsUnplannedOrUnknown.ts`
  - The migration recreates `failure_events_v` exactly as its latest applied definition: copy the text `SELECT pg_get_viewdef('failure_events_v', true)` returns on the test DB (FailureDetail's `viewSql(CONFIRMED, SEVERITY)` as `1794070000000-CoreTenantUuid.ts` rebuilt it). Only the unplanned predicate changes, to `e."schedule_class" IN ('unplanned', 'unknown')`. `down` restores the previous text.
- Modify:
  - `src/reconciliation/coding-gate.loader.ts:21-60`: the counts come from candidate rows (`STOP_CANDIDATE_SQL`), grouped by occurrence and filtered by `isStopOccurrence` with the unit's approved micro-stop thresholds (P6 `policyBodiesInForce(manager, 'oee_policy', …)`; none approved → 422 `POLICY_NOT_APPROVED`, N4). An occurrence counts as coded when every stop event of it is coded.
  - `src/domain/kpi/downtime-measures.ts:213-229`: `codedKpi` over allocated stop seconds without micro-stop time.
  - `src/domain/kpi/period-kpis.ts:282-288`: exposure through `mtbfExposure`. If the file passes 400 lines (298 at HEAD, plus P5), split the reliability terms into their own module.
  - `src/domain/kpi/calendar-basis.ts:148-178`: `exposureSeconds` = calendar − (downtime − micro-stop seconds); unplanned through `isUnplannedClass`.
  - `src/notifications/downtime-alerts.ts:19` and its two SQL clauses (predicate lines only, no new query parameter; P6 6.6's lines stay untouched): `BACKLOG_SQL` takes `${STOP_CANDIDATE_SQL('e')} AND ${STOP_OCCURRENCE_SQL('e')}` (any class, OD8); `OPEN_STOPS_SQL` takes `UNPLANNED_STOP_SQL('e')`.
  - `src/notifications/work-item-resolution-sql.ts:14`: `UNCODED_BACKLOG` and `REFRESH_UNCODED_BACKLOG` take the producer's backlog predicate, the same `STOP_CANDIDATE_SQL` + `STOP_OCCURRENCE_SQL` text (one definition); `LONG_OPEN_STOP` takes `UNPLANNED_STOP_SQL('e')`. Their comments follow.
  - `src/domain/rca/rca-triggers.ts:79-88`: `isFunctionalFailure` / `isUnplannedStop` re-exported from `stop-definition.ts`.
  - `src/rca-case/triggers/trigger-inputs.ts:20-21,138`.
  - `src/v2/reports/bad-actor-sql.ts:197`.
  - `src/domain/kpi/period-kpis.ts` (`KPI_ENGINE_VERSION`).
- Follows the view with no edit: `src/rca-case/rca-recurrence.ts:52` (`assetFailures` counts `failure_events_v` rows, so not-classified failures count too, as D-P7-4 says).
- Not modified (D-P7-4): `src/rca-case/effectiveness-exposure.ts:110` stays on `EXPOSURE_QUERY_VERSION = 'rca-exposure-v3'`. A hygiene test pins it.
- Frontend:
  - `src/features/downtime-analysis/model/kpi-display.ts`: "Stop time coded" definition "Micro-stops are not coded by hand and are not counted"; MTBF definition "Failures: unplanned or not-classified stops with a failure mode or critical / degraded severity, and failure work orders; one per incident; incipient and micro-stops excluded".
  - `src/features/event-hub/rca-policy/rca-policy-help.ts:21`: "One unplanned or not-classified stop (all its parts) reaches the length".
  - The tests of both.
- Test: `test/integration/stop-definition.int-spec.ts`, `test/fixtures/stop-definition.spec.ts`, `src/domain/reliability/stop-definition-hygiene.spec.ts`

**Interfaces:**
- Produces (`stop-definition.ts`):
  - `isStopEvent(e: Pick<LossEvent, 'physicalType' | 'impactMode'>): boolean`;
  - `isStopOccurrence(events: readonly LossEvent[], policy: MicroStopPolicy, asOf: Date): boolean`, the micro rule through `microStopThresholdOf`;
  - `STOP_OCCURRENCE_SQL(alias: string): string`: the same micro rule in SQL, for set-based readers that cannot call TS per row. True when the event's occurrence (Σ of its live stopping events; an open one counts to `now()`) lasts at least the threshold of the unit's approved `oee_policy` in force at the occurrence start. The policy is read by a LATERAL top-1 over `accounting_policies` in the shape of `IN_FORCE_SQL` (`src/periods/policy-bodies-in-force.ts`), approved rows only (P6). The threshold follows `microStopThresholdOf`: 0 when an event of the occurrence has a trip reason code (`rc."code"` in `tripReasonCodes`) or a critical / degraded `failure_severity`; else `microStopSecondsByAssetClass` of the first event with a configured asset class (`a."asset_type"`); else `microStopSeconds`. True when no approved policy is in force (OD7). It adds no query parameter;
  - `isUnplannedClass(scheduleClass: string): boolean` (`'unplanned' | 'unknown'`);
  - `isUnplannedStop(e: { physicalType: string; scheduleClass: string; impactMode?: string }): boolean`;
  - `isFunctionalFailure(e: { eventType: string | null; physicalType: string; scheduleClass: string; failureMode: string | null; severity?: string | null }): boolean`;
  - `STOP_CANDIDATE_SQL(alias: string): string` (live downtime, stopping impact);
  - `UNPLANNED_STOP_SQL(alias: string): string`;
  - `mtbfExposure(input: { scheduledSeconds: Dec; stopSeconds: Dec; unknownSeconds?: Dec }): Dec`. Micro-stop and derate seconds are never passed in `stopSeconds`.
- Consumes: P6 `policyBodiesInForce`, `work_reminders.longStopHours` (unchanged); P5 `netOfUnknown`.

- [ ] **Step 1: Write the failing tests**

```ts
// test/fixtures/stop-definition.spec.ts — Extruder1 Day 3 Nov (43 200 s), micro threshold 60 s:
// S1 unplanned 08:00–10:00 coded, failure mode overheating, critical · S2 unknown 11:00–11:30 uncoded · S3 planned 12:00–13:00 coded
// S4 14:00:00–14:00:40 uncoded (micro) · S5 fractional 0.3 15:00–16:00 · S6 unknown 16:00–16:10 uncoded, mode electrical, degraded
it('stops 4 (S1 S2 S3 S6), unplanned stops 3 (S1 S2 S6), failures 2 (S1 S6) (D14)', () => { /* counts via the predicates over hdpeShift({ events }) */ });
it('coded ratio over stops only: 10 800 / 13 200 = 0.81818182 (today 10 800 / 13 240 = 0.81570997)', () => {
  expect(kpiValue(computePeriodKpis(kpiInput(SHIFT)), 'coded_downtime_ratio')).toBe('0.81818182');
});
it('one MTBF exposure: 43 200 − 13 200 = 30 000 s; MTBF 15 000 s with 2 failures; derates stay operating time (D10)', () => {
  expect(mtbfExposure({ scheduledSeconds: new Dec(43_200), stopSeconds: new Dec(13_200) }).toString()).toBe('30000');
  // run with derateComponent 'availability', where today's run exposure (time.scheduled − time.stopped) also subtracts S5's 0.3 × 3 600 = 1 080 equivalent seconds
  const input = kpiInput({ ...SHIFT, policy: { ...SHIFT.policy, derateComponent: 'availability' } });
  const mtbf = computePeriodKpis({ ...input, failures: [failureSpan('S1'), failureSpan('S6')] })   // spec-local spans = the view's rows
    .find((d) => d.metric === 'mtbf' && d.scope.level === 'period');
  expect([mtbf?.numerator, mtbf?.denominator]).toEqual(['30000', '2']);   // today ['28920', '2'] = 43 200 − 13 200 − 1 080; with the default 'performance' it is 30 000 already
});
it('calendar basis of 3 Nov with the same stops: exposure 86 400 − 13 200 = 73 200 s (today 73 160)', () => { /* calendarBasisTerms(...).exposureSeconds */ });
// stop-definition.int-spec.ts — the same six stops through the API and the gateway (S2, S6 from MQTT), the day recalculated, asOf 3 Nov 21:00 Tehran; Extruder1's oee_policy approved (micro 60 s)
it('same counts on every screen: coding gate 4 stops / 2 coded, reminder backlog 2 uncoded stops, downtime report stop_count 4, failures 2', async () => {
  expect(await env.codingCounts(env.ext1, DAY_3NOV)).toMatchObject({ stops: 4, coded: 2 });
  expect(await env.backlogStops(env.ext1, '2026-11-03')).toBe(2);   // today 3: S4 (40 s) counts
  expect((await env.get(`reports/downtime?unitIds=${env.ext1}&${WINDOW}`)).body.summary.stopCount).toBe(4);
  expect(await env.failureCount(env.ext1, DAY_3NOV)).toBe(2);
});
it('blocker T5.1: a day whose last uncoded stops are micro-stops resolves its reminder — after S2 and S6 are coded, the 3 Nov uncoded_backlog notification resolves although S4 (40 s) stays uncoded', async () => {
  /* sweep at 4 h after S6 ended → one uncoded_backlog notification (stops 2); code S2 and S6; WorkItemResolver.resolve → resolved_at set, resolution 'completed'. Today it stays open forever. */
});
it('the refresh counts what the producer counts: with S2 coded the open notification reads 1 uncoded stop (S6), not 2', async () => { /* REFRESH_UNCODED_BACKLOG */ });
it('one micro rule in SQL and TS: STOP_OCCURRENCE_SQL keeps exactly the occurrences isStopOccurrence keeps', async () => {
  /* the six stops plus a 40 s stop coded with a trip reason (threshold 0 → a stop) and a 90 s stop of asset class "pump" with a 120 s class threshold (micro); SELECT occurrence ids WHERE STOP_OCCURRENCE_SQL vs isStopOccurrence over the loaded events: equal sets */
});
it('no approved oee_policy on the unit: the sweeps apply no micro filter (S4 is a backlog candidate) and readiness shows policy_signoff needs_attention (OD7)', async () => { /* … */ });
it('one failure rule in SQL and TS: failure_events_v rows equal the events isFunctionalFailure accepts over the six stops', async () => { /* S1, S6 */ });
it('the long-stop alert fires for an open unknown stop after longStopHours (2 h), not for an open planned stop', async () => { /* … */ });
// src/domain/reliability/stop-definition-hygiene.spec.ts (unit project, no DB)
it('hygiene: no "schedule_class\\" = \'unplanned\'" literal outside stop-definition.ts, migrations and effectiveness-exposure.ts (frozen v3)', () => {
  expect(grepSources(/schedule_class" = 'unplanned'/, { except: ['src/domain/reliability/stop-definition.ts', 'src/database/migrations/', 'src/rca-case/effectiveness-exposure.ts'] })).toEqual([]);
});
```

- [ ] **Step 2: Run** `npx jest test/fixtures/stop-definition.spec.ts --selectProjects fixtures`, `npx jest src/domain/reliability src/domain/kpi --selectProjects unit` and `INT test/integration/stop-definition.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement.** Bump `KPI_ENGINE_VERSION`, comment: "D10/D14: one stop and failure definition (unknown class is unplanned); coded ratio without micro-stops; one MTBF exposure".
- [ ] **Step 4: Run** Step 2's commands, plus `INT test/integration/stop-coding-gate.int-spec.ts test/integration/work-reminder-*.int-spec.ts test/integration/work-item-*.int-spec.ts test/integration/kpi-*.int-spec.ts test/integration/bad-actor-report.int-spec.ts test/integration/rca-trigger*.int-spec.ts test/integration/rca-cases.int-spec.ts test/integration/migrations.int-spec.ts`, `npx jest src/notifications src/reconciliation src/rca-case src/domain/rca --selectProjects unit`, and from `D:\` `npx vitest run src/features/downtime-analysis src/features/event-hub/rca-policy`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p7): one stop and one failure definition for coding gate, reminders, MTBF and RCA; one MTBF exposure (7.5, D10, D14)"`.

### Task 7.4: The RCA duration trigger measures the whole stop, classified or not (D05)

**Files:**
- Modify:
  - `src/domain/rca/rca-triggers.ts`: `TriggerContext.occurrenceSeconds?: number` and `occurrenceOpen?: boolean`; `durationCandidate` uses `max(triggerSeconds(event), occurrenceSeconds ?? 0)`, eligible through `isUnplannedStop` (7.5); detail `{ seconds, thresholdSeconds, occurrenceSeconds, scheduleClass }`; `provisional` when the event is open or `occurrenceOpen` (a closed part sees its open sibling). Policy versions before CA8 (`repeatMatch ≠ 'asset'`) keep counting unplanned stops in `repeatEligible`: frozen versions keep their meaning and do not switch to failures.
  - `src/rca-case/triggers/trigger-inputs.ts` (+ `occurrenceSecondsOf`), `rca-trigger.service.ts:63-82` (passes it).
- Frontend: `src/features/rca/model/trigger-detail.ts` ("Long stop (not classified yet)" when `scheduleClass === 'unknown'`; "all parts of the stop: 2 h 30 min"), `src/api/v2/types/rca.ts` (detail keys), `src/features/rca/rca-model.test.ts`
- Test: `src/domain/rca/rca-triggers.spec.ts` (extend), `test/integration/rca-trigger-occurrence.int-spec.ts`

**Interfaces:**
- Consumes: `isUnplannedStop`, `UNPLANNED_STOP_SQL` (7.5).
- Produces: `occurrenceSecondsOf(manager: EntityManager, input: { tenantId: string; occurrenceId: string; now: Date }): Promise<{ seconds: number; open: boolean }>`. `seconds` is Σ over the occurrence's live unplanned-stop events of `coalesce(end, now) − start`; `open` is true when one of them has no end. It uses `IDX_production_events_tenant_occurrence` (`production-event.entity.ts:107`). The caller sets `occurrenceSeconds` and `occurrenceOpen` from it.

- [ ] **Step 1: Write the failing tests**

```ts
// rca-triggers.spec.ts — policy duration 7 200 s, not critical
it('a stop split 1.5 h + 1 h fires the 2 h trigger on its second part, keyed by the occurrence (D05)', () => {
  const second = event({ eventId: 'e2', occurrenceId: 'occ-1', start: '2026-11-03T06:00:00Z', end: '2026-11-03T07:00:00Z' });
  const [c] = evaluateTriggers(second, context({ occurrenceSeconds: 9_000 }));
  // the key part is a guard (already per occurrence, rca-triggers.ts:117); the RED is seconds: 9 000 = 5 400 + 3 600
  expect(c).toMatchObject({ trigger: 'duration', idempotencyKey: expect.stringContaining(':duration:occ-1'), detail: { seconds: 9_000, occurrenceSeconds: 9_000, thresholdSeconds: 7_200 } });
});
it('a closed part of an occurrence whose other part is still open is provisional (occurrenceOpen)', () => { /* context({ occurrenceSeconds: 9_000, occurrenceOpen: true }) on a closed event → provisional true */ });
it('a 2.5 h stop still classed unknown (MQTT default) fires, scheduleClass unknown; a 3 h planned stop does not', () => { /* … */ });
it('a critical asset halves the threshold to 1 h for an unknown stop of 1.25 h', () => { /* 4 500 s ≥ 3 600 s */ });
it('guard, passes in Step 2: a policy version before CA8 (repeatMatch not asset) still counts unplanned stops for the repeat trigger', () => { /* … */ });
// rca-trigger-occurrence.int-spec.ts — Extruder1 stop 08:00–10:30 Tehran split at 09:30 (split command), unplanned
it('the recommendation appears once for the occurrence, with 9 000 s', async () => { /* recommendations of tenant: one duration row, detail.occurrenceSeconds 9000 */ });
it('a gateway stop with no reason (unknown) open since 08:00 is recommended provisionally at 10:00 Tehran', async () => { /* … */ });
```

Frontend (`rca-model.test.ts`): `recommendationText` for an unknown-class duration reads "Long stop (not classified yet) · RCA policy v1 · provisional (event still open)".

- [ ] **Step 2: Run** `npx jest src/domain/rca src/rca-case/triggers --selectProjects unit` and `INT test/integration/rca-trigger-occurrence.int-spec.ts`. Expect FAIL except the guard.
- [ ] **Step 3: Implement.** No engine version constant applies (RCA triggers are not in the four).
- [ ] **Step 4: Run** Step 2's commands, plus `INT test/integration/rca-trigger*.int-spec.ts test/integration/rca-d17-*.int-spec.ts`, and from `D:\` `npx vitest run src/features/rca src/features/event-hub/rca-policy`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Contract.** If `src/api/v2/types/rca.ts` types the detail, the change is in this task (no OpenAPI diff: the detail is JSON).
- [ ] **Step 6: Commit** with `git commit -m "fix(foundation/p7): RCA duration trigger per occurrence, not-classified stops evaluated (7.4, D05)"`.

### Task 7.7a: Derived starvation per cause, first-out across upstream stops (F06)

**Files:**
- Create: `test/fixtures/support/hdpe-flow.ts` (shared fixture above), `test/fixtures/flow-first-out.spec.ts`
- Modify:
  - `src/domain/accounting/flow-propagation.ts`: `merged` only within one cause; `starvationStops` emits per-cause pieces, no `subtract(own)`; new `deriveStarvation`.
  - `src/domain/accounting/period-accounting.ts`: `withStarvation` appends events **and** `occurrences`; `ACCOUNTING_ENGINE_VERSION`.
  - `src/domain/accounting/occurrence-starts.ts` (P5 5.11, + `.spec.ts`): one `firstOutOrder` that `allocateCauses` (`cause-allocator.ts`), `cappedDerates` (`derate-cap.ts`) and `downtime-allocation.ts` all sort with; on equal occurrence start an event without `starvedFrom` ranks first, then `occurrenceId` (D-P7-6). Orderings P5 left separate (7.0 Step 3) are merged into it.
  - `src/domain/accounting/flow-propagation.spec.ts` (`:152` at HEAD, "keeps the extruder's own recorded stop as the fact"): under OD4 the starvation onset at X is 09:00 (R-7H from 04:00 + 5 h of cover), equal to X-OWN's start, so the recorded stop wins the tie and the numbers stay derived 20 t (10:00–11:00) and own 20 t (09:00–10:00) at 20 t/h. Retitle it "an own stop starting at the starvation onset wins the tie (D-P7-6)". Add a case with X-OWN 09:30–10:30: the derived piece ranks first (onset 09:00), so derived 40 t (09:00–11:00) and own 0.
  - `src/domain/kpi/period-kpis.ts`: `KPI_ENGINE_VERSION`.
- Test: `test/integration/plant-flow.int-spec.ts` (extend: an ongoing upstream stop)

**Interfaces:**
- Produces:
  - `interface DerivedStarvation { events: LossEvent[]; occurrences: Array<PeriodAccountingInput['occurrences'][number]>; }`;
  - `deriveStarvation(input: PeriodAccountingInput): DerivedStarvation`, where `occurrences` holds one span per derived occurrence, from the **starvation onset at the unit** to its end there (OD4). Without a buffer that is the cause's own span (HDPE). A cause occurrence whose first part lies before the look-back starts at the earliest start of its upstream events inside the look-back;
  - `firstOutOrder(starts: ReadonlyMap<string, Date>): (a: LossEvent, b: LossEvent) => number` (`occurrence-starts.ts`);
  - `starvationStops(input) = deriveStarvation(input).events`, the signature kept;
  - `withStarvation(input)` keeps its signature and now also extends `input.occurrences`.
  - Each derived event keeps the cause's `eventId`, `revisionId` and `occurrenceId`; it has `scheduleClass 'external'`, `oeeComponent 'availability'` and `starvedFrom` = the origin unit.

- [ ] **Step 1: Write the failing tests**

```ts
// flow-first-out.spec.ts — Extruder1 computed fixture (hdpeShift, planning = sustained 28 t/h), HDPE routes, no buffer;
// every case passes FIRST_OUT = { overlapAllocation: 'first_out' } explicitly (hdpeShift's default is not relied on)
it('series: POLY1 08:00–10:00 starves Extruder1 2 h = 56 t, charged to the POLY1 stop', () => {
  const r = computePeriodAccounting(hdpeShift({ policy: FIRST_OUT, flow: flowInput({ stops: [upstream(POLY1, 'A', '08:00', '10:00')] }) }));
  expect(quantityByCause(r, 'capacity')).toEqual({ A: '56.00000000' });
  expect(linesOf(r, 'capacity')[0].flags).toEqual(expect.arrayContaining(['upstream_starvation', `origin_unit:${POLY1}`]));
});
it('F06: POLY1 A 10:00–11:00 and DRY1 B 10:30–13:00 → A 28 t, B 56 t, 84 t once (today 84 t to A)', () => {
  const r = computePeriodAccounting(hdpeShift({ policy: FIRST_OUT, flow: flowInput({ stops: [upstream(POLY1, 'A', '10:00', '11:00'), upstream(DRY1, 'B', '10:30', '13:00')] }) }));
  expect(quantityByCause(r, 'capacity')).toEqual({ A: '28.00000000', B: '56.00000000' });
});
it('equal_share splits the 10:30–11:00 overlap: A 21 t, B 63 t', () => { /* policy overlapAllocation equal_share */ });
it('review focus 3, guard (passes in Step 2, own stop subtracted today): an Extruder1 FEED-STARVED stop with the same start as POLY1 wins the tie; 56 t once, all to the Extruder1 stop', () => {
  // after the change it pins the tie rule: without it, occurrenceId order ('A' < 'TWIN') would rank A first
  const r = computePeriodAccounting(hdpeShift({ policy: FIRST_OUT, events: [stop('TWIN', '08:00', '10:00', { reasonCodeId: 'r-feed-starved', scheduleClass: 'external' })],
    flow: flowInput({ stops: [upstream(POLY1, 'A', '08:00', '10:00')] }) }));
  expect(quantityByCause(r, 'capacity')).toEqual({ TWIN: '56.00000000' });
});
it('an Extruder1 trip 09:00–09:30 inside a POLY1 stop 08:00–10:00: first-out keeps it with POLY1 (56 t to A; today A 42 t, trip 14 t)', () => { /* own stops compete (D-P7-6) */ });
it('review focus 2: POLY1 open since 08:00, asOf 11:00 → 84 t to A; OEE availability (43 200 − 10 800) / 43 200 = 0.75', () => { /* hdpeShift asOf override */ });
it('DA measures untouched until 7.7d (O5): stop_count and downtime_total of the series case equal those of the same shift without the POLY1 stop', () => { /* computePeriodKpis(kpiInput(...)) with and without flow */ });
// occurrence-starts.spec.ts (extend) — one comparator for causes and derates
it('tie on equal start in cappedDerates: a recorded derate ranks before a derived one (OWN 0.7 kept, D capped to 0.3)', () => {
  const own = derate('OWN', '08:00', '10:00', '0.7'); const derived = derate('D', '08:00', '10:00', '0.4', { starvedFrom: POLY1 });
  const capped = cappedDerates([derived, own], 'first_out', new Map([['OWN', tehran('08:00')], ['D', tehran('08:00')]]));
  expect(Object.fromEntries(capped.map((c) => [c.event.eventId, c.fraction.toString()]))).toEqual({ OWN: '0.7', D: '0.3' });   // without the tie rule: D 0.4, OWN 0.6
});
```

- [ ] **Step 2: Run** `npx jest test/fixtures/flow-first-out.spec.ts --selectProjects fixtures` and `npx jest src/domain/accounting/occurrence-starts.spec.ts src/domain/accounting/flow-propagation.spec.ts --selectProjects unit`. Expect FAIL except the guard.
- [ ] **Step 3: Implement.**
  - Keep `flow-propagation.ts` ≤ 400 lines and functions ≤ 40; 7.7b splits it further.
  - Bump `ACCOUNTING_ENGINE_VERSION`, comment: "F06: starvation per upstream cause, first-out by onset at the unit across causes; own stops compete, ties to recorded stops".
  - Bump `KPI_ENGINE_VERSION`, comment: "F06: OEE availability from per-cause starvation".
- [ ] **Step 4: Run** Step 2's command, `npx jest src/domain/accounting src/domain/kpi --selectProjects unit`, `npx jest --selectProjects fixtures` (P5's `ledger-kpi-parity.spec.ts` must stay green), and `INT test/integration/plant-flow.int-spec.ts test/integration/kpi-results.int-spec.ts`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p7): starvation charged per upstream stop, first-out across causes (7.7a, F06)"`.

### Task 7.7b: Feed shares, upstream derates and buffer draw-down (F04, F05)

- [ ] **Step 0: OD1 recorded decision (blocked downstream, F04): owner 30 Nov: deferred; F04 partly fixed.** No STOP: the owner answered it (`plans/DECISIONS.md` "2026-11-30 — SuperAdmin full access; blocked downstream deferred").
  - 7.7b runs as written and builds no `blocked` piece; F04 is recorded as partly fixed (shares and fractional upstream fixed, blocked open) in 08 (7.9) and in 02 at 8.3.
  - What would be built if the owner revisits it is described under "Left for later".

**Files:**
- Create: `src/database/migrations/1795400400000-FlowRouteSharesRefill.ts`.
  - `up`: `plant_flow_routes` + `feed_share numeric(9,8) NULL CHECK ("feed_share" > 0 AND "feed_share" <= 1)` (`CHK_plant_flow_routes_feed_share`), + `refill_rate_per_hour numeric NULL CHECK ("refill_rate_per_hour" > 0)` (`CHK_plant_flow_routes_refill_rate`).
  - `down`: drops both.
- Create: `src/domain/accounting/flow-supply.ts` (supply out-fractions per route and cause), `src/domain/accounting/flow-buffer.ts` (draw-down / refill), `src/domain/accounting/flow.types.ts` (`FlowRoute`, `FlowInput`, `BufferLevel`, `StreamRun` moved from `accounting.types.ts`, importers follow), `test/fixtures/flow-shares-buffers.spec.ts`
- Modify:
  - `test/fixtures/support/hdpe-flow.ts` (from 7.7a): + `R1`, `R2`, `parallelRoutes(share)`; `hdpeRoutes` sets `feedShare` and `refillRatePerHour` null.
  - `src/domain/accounting/flow-propagation.ts`: walks through `flow-supply` and `flow-buffer`; pieces per cause under D-P7-7 (fraction 1 → `full_stop` pieces for every contributing cause; below 1 → `fractional` pieces with `impactFraction` = `share × f`, or `f` on a required feed); an alternate's outage only gates the feed pieces, whose cause stays the feed's.
  - `src/domain/accounting/time-lines.ts`: appends `cause.starvationFlags`.
  - `src/domain/accounting/loss-event.types.ts` (P5 5.4; `accounting.types.ts` is at 400 lines): `LossEvent.starvationFlags`.
  - `src/accounting/loss-event-rows.ts:91-96`: `UPSTREAM_STOPS_SQL` takes stopping and `fractional` downtime and slowdowns with a fraction; its type filter reads `STARVING_PHYSICAL_TYPES`.
  - `src/periods/period-recalc.consumer.ts:104-112` (blocker T7b.3): the downstream closure is added for every `physical_type` in `STARVING_PHYSICAL_TYPES` (today only `'downtime'`), and its `to` is extended by `recalcEndThroughBuffers` (D-P7-8).
  - `src/plant-model/flow-inputs.loader.ts`: routes select the two columns; `FlowInput.from`; + `recalcEndThroughBuffers`.
  - `src/plant-model/entities/plant-flow-route.entity.ts`, `src/plant-model/plant-flow-routes.service.ts` and `src/plant-model/plant-flow-rules.ts` (`BUFFER_REFILL_REQUIRED` on draft save; `FEED_SHARES_EXCEED_ONE` at approval; P6 6.4a's `yieldFactor` lines are P6's), `src/v2/plant-model/plant-flow-v2.dto.ts` / `.view.ts`, the route lines of `approval-catalog.ts` / `changes/version-changes.ts`.
  - `src/domain/accounting/period-accounting.ts`, `src/domain/kpi/period-kpis.ts` (versions).
- Frontend:
  - `src/api/v2/types/plant-model.ts`;
  - `src/features/master-data/plant-flow/flow-route-fields.tsx` ("Feed share (blank = required feed)", "Buffer refill rate per hour", the latter shown when a buffer is entered);
  - `plant-flow-form-model.ts` (+ test), `flow-route-columns.tsx`, `flow-route-text.ts` (help text: "An upstream slowdown passes on in proportion: there is no yield factor");
  - `src/features/plan-dashboard/model/display.ts` (`buffer_refill_unknown`: "Buffer refill rate not set: each upstream stop gets the full buffer cover");
  - `src/api/v2/payload-contract.test.ts`; the error-message entries.
- Test: `test/integration/plant-flow.int-spec.ts` (extend: shares at approval, refill required, slowdown recalc closure, buffer horizon); `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces:
  - `FlowRoute.feedShare: string | null`, `FlowRoute.refillRatePerHour: string | null`, `FlowInput.from: Date`.
  - `interface SupplyOutage { start: number; end: number; fraction: Dec; cause: LossEvent; originUnitId: string }`, per cause; `fraction` is the cause's piece fraction under D-P7-7 (1 where the starved fraction is 1).
  - `supplyOutages(unitId: string, walk: Walk): SupplyOutage[]`, per cause, recursive.
  - `bufferedOutages(route: FlowRoute, outages: readonly SupplyOutage[], ctx: { levels: readonly BufferLevel[]; maxLevelAgeSeconds: number; from: number }): { outages: SupplyOutage[]; refillUnknown: boolean }`.
  - `starvedFraction(feeds: ReadonlyArray<{ share: Dec | null; fraction: Dec }>): Dec` = `max(max over feeds with share null of fraction, min(1, Σ over feeds with a share of share × fraction))` (share null = required feed).
  - `STARVING_PHYSICAL_TYPES = ['downtime', 'slowdown'] as const` (`flow-supply.ts`): the event kinds that can starve a downstream unit, read by `UPSTREAM_STOPS_SQL` and the event-change recalc.
  - `recalcEndThroughBuffers(manager: EntityManager, input: { tenantId: string; unitIds: readonly string[]; to: Date | null }): Promise<Date | null>`: `to` + the largest usable inventory ÷ refill rate over the approved buffered routes into `unitIds` (no refill rate: `FLOW_LOOKBACK_MS`); `to` itself when none is buffered; null stays null.
  - `LossEvent.starvationFlags?: readonly string[]` (in `loss-event.types.ts`).
  - `PlantFlowRouteV2View` + `feedShare`, `refillRatePerHour`. Create / change DTO + `feedShare?: string | null` (`@Matches(/^(0\.\d{1,8}|1(\.0{1,8})?)$/)`) and `refillRatePerHour?: string | null` (positive decimal).

- [ ] **Step 1: Write the failing tests**

```ts
// flow-shares-buffers.spec.ts — policy FIRST_OUT, 28 t/h
it('OD5: parallel R1, R2 share 0.5: R1 08–10, R2 09–11 → R1 42 t, R2 14 t; Σ 56 t (today 84 t to R1) (F04)', () => {
  // 08–09: 0.5 × 1 = 0.5 < 1 → R1 fractional 0.5 → 14 t · 09–10: 0.5 + 0.5 = 1 → full-stop pieces for R1 and R2, first-out R1 → 28 t · 10–11: R2 fractional 0.5 → 14 t
  const r = computePeriodAccounting(hdpeShift({ policy: FIRST_OUT, flow: flowInput({ routes: parallelRoutes('0.5'), stops: [upstream(R1, 'R1S', '08:00', '10:00'), upstream(R2, 'R2S', '09:00', '11:00')] }) }));
  expect(quantityByCause(r, 'capacity')).toEqual({ R1S: '42.00000000', R2S: '14.00000000' });
});
it('guard (holds after 7.7a already): required feeds (share null) keep today's rule, either stop starves fully', () => { /* parallelRoutes(null): R1S 56 (08–10), R2S 28 (10–11) */ });
it('POLY1 slowdown at 0.4 for 2 h on required feeds: starved fraction max(0.4) = 0.4, one fractional piece: 2 h × 0.4 × 28 = 22.4 t (today 0)', () => {
  const r = computePeriodAccounting(hdpeShift({ policy: FIRST_OUT, flow: flowInput({ stops: [upstream(POLY1, 'D', '08:00', '10:00', { physicalType: 'slowdown', impactMode: 'fractional', impactFraction: '0.4' })] }) }));
  expect(quantityByCause(r, 'capacity')).toEqual({ D: '22.40000000' });
});
it('starvedFraction: required 0.4 alone → 0.4; partial 0.5 × 1 + 0.5 × 1 → 1; required 0.3 with partial 0.5 × 1 → 0.5', () => { /* the D-P7-7 formula */ });
// buffer on DRY1 → Extruder1 in this fixture only (HDPE has none: F6): usable 28 t, draw 28 t/h, refill 14 t/h
it('draw-down: DRY1 08:00–09:30 and 10:30–11:30 → 14 t + 14 t = 28 t (today 14 t: the second stop got a full hour of cover) (F05)', () => {
  const buffered = hdpeRoutes({ dry1Ext1: { usableInventory: '28', drawRatePerHour: '28', refillRatePerHour: '14' } });
  const r = computePeriodAccounting(hdpeShift({ flow: flowInput({ routes: buffered, stops: [upstream(DRY1, 'B1', '08:00', '09:30'), upstream(DRY1, 'B2', '10:30', '11:30')] }) }));
  expect(quantityByCause(r, 'capacity')).toEqual({ B1: '14.00000000', B2: '14.00000000' });
});
it('a recorded level of 7 t at 08:00 resets the buffer: a 15 min cover, B1 starves 08:15–09:30 = 35 t', () => { /* levels: [{ fromUnitId: DRY1, toUnitId: EXT1, at: tehran('08:00'), level: '7' }] (a level read at the stop start, so no refill minutes before it) */ });
it('a stored buffered route without refill rate keeps today's numbers (14 t, 0 t) and flags buffer_refill_unknown', () => { /* … */ });
it('guard (holds after 7.7a already): HDPE route DRY1 → Extruder1 has no buffer, a 1 min DRY1 stop starves 1 min (F6)', () => { /* 08:00–08:01 → 28 / 60 = 0.46666667 t */ });
it('review focus 1: POLY1 17:00–20:00 → Day period 28 t, Night period 56 t, both to the POLY1 event', () => { /* hdpeShift (Day) and a spec-local nightShift(): hdpeShift's input with window and slice 2026-11-03T14:30:00Z–2026-11-04T02:30:00Z */ });
// plant-flow.int-spec.ts (extend)
it('approving a second partial feed that brings Σ shares to 1.2 is 422 FEED_SHARES_EXCEED_ONE', async () => { /* … */ });
it('a route draft with a buffer and no refill rate is 422 BUFFER_REFILL_REQUIRED', async () => { /* … */ });
it('only when 7.0 recorded P6 6.4a merged: an old client sending yieldFactor is 400 (else 7.9 Step 8 checks it)', async () => { /* … */ });
it('blocker T7b.3: changing an upstream slowdown requests the downstream unit's recalculation (event-change closure covers slowdowns; today only the upstream unit)', async () => { /* PATCH the upstream slowdown's fraction; recalculation requests since the mark name both units */ });
it('a stop on a buffered route (usable 28 t, refill 14 t/h, this test only) requests the downstream recalc to the stop end + 2 h (28 ÷ 14)', async () => { /* recalcEndThroughBuffers */ });
```

Frontend (`plant-flow-form-model.test.ts`): blank share → body `feedShare: null`; `'0.5'` kept as a string; a buffer without refill shows "Enter the refill rate". Rendering: "Required feed" for a null share; the proportional-supply help text.

- [ ] **Step 2: Run** `npx jest test/fixtures/flow-shares-buffers.spec.ts --selectProjects fixtures` and `INT test/integration/plant-flow.int-spec.ts`. Expect FAIL except the guards.
- [ ] **Step 3: Implement.**
  - Load the `traverse-design-system` skill before the UI edits.
  - Every flow file stays ≤ 400 lines with functions ≤ 40 and ≤ 4 parameters (hence `Walk` and `ctx` objects).
  - Bump `ACCOUNTING_ENGINE_VERSION`, comment: "F04/F05: feed shares, upstream derates, buffer draw-down and refill".
  - Bump `KPI_ENGINE_VERSION`, comment: "F04/F05: OEE availability from fractional and buffered starvation".
- [ ] **Step 4: Run** Step 2's commands, `npx jest src/domain/accounting src/plant-model src/v2/plant-model src/periods --selectProjects unit` (`flow-propagation.spec.ts:201`, the alternate case, stays green), `npx jest --selectProjects fixtures`, `INT test/integration/migrations.int-spec.ts test/integration/kpi-results.int-spec.ts test/integration/baseline-recalc.int-spec.ts`, and from `D:\` `npx vitest run src/features/master-data/plant-flow src/features/plan-dashboard src/api/v2`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** with `git commit -m "fix(foundation/p7): feed shares, upstream derates and buffer draw-down in starvation (7.7b, F04, F05) — contract change"`.

### Task 7.7c: Route changes recalculate the whole downstream; uncovered stream time is flagged (F03, F09)

**Files:**
- Modify:
  - `src/periods/baseline-recalc-scope.ts:57-63`: `plant_flow` leaves `UNIT_SUBJECTS`; its scope is the named unit + `downstreamUnits` over the message window, its end extended by `recalcEndThroughBuffers` (7.7b).
  - `src/periods/period-recalc.consumer.ts` (the baseline path calls the closure).
  - `src/domain/accounting/streams.ts`: `uncoveredStreamSeconds`.
  - The slice-totals builder that collects slice flags (in `period-accounting.ts` / `ledger-common.ts`; 7.0 names it).
  - `src/plant-model/stream-inputs.loader.ts` (+ approved stream versions in force over the window).
  - `src/accounting/accounting-inputs.loader.ts` (passes `streams`), `src/accounting/run-input-hash.ts` (hashes `streams`).
  - `src/domain/accounting/period-accounting.ts` (`ACCOUNTING_ENGINE_VERSION`).
- Frontend: `src/features/plan-dashboard/model/display.ts` / `slice-flags.ts`: the parameterised flag `stream_time_without_run:<streamId>:<seconds>` is matched by its prefix (today `labelOf(FLAG_LABELS, flag)` looks up whole flag strings), with the label "A stream had no recorded run for part of the period; that capacity is not counted" + Vitest case
- Test: `test/integration/flow-recalc.int-spec.ts`, `test/fixtures/streams-uncovered.spec.ts`

**Interfaces:**
- Produces:
  - `PeriodAccountingInput.streams?: readonly StreamWindow[]`: the field on `PeriodAccountingInput` (`accounting.types.ts`, room made by 7.7b's move), its type `StreamWindow { streamId: string; share: string; from: Date; to: Date | null }` in `flow.types.ts`.
  - `uncoveredStreamSeconds(input: PeriodAccountingInput, slice: SliceInput): Array<{ streamId: string; seconds: Dec }>`.
  - Slice flag `stream_time_without_run:<streamId>:<seconds>`.
  - `recalcScopeOf('plant_flow', …)` returns `[toUnitId, ...downstreamUnits(...)]`.

- [ ] **Step 1: Write the failing tests**

```ts
// flow-recalc.int-spec.ts — HDPE line with periods on Extruder1 and BAG1 (BAG1 profile added for the test), routes approved
it('superseding POLY1 → DRY1 recalculates DRY1, Extruder1 and BAG1 over the change window (F03)', async () => {
  await env.supersedeRoute(env.poly1Dry1, { feedShare: null, effectiveFrom: '2026-11-03T02:30:00Z' });
  expect(await env.recalcUnits({ since: env.mark })).toEqual([env.dry1, env.ext1, env.bag1].sort());   // today: [dry1]
});
it('a buffer level on DRY1 → Extruder1 recalculates Extruder1 and BAG1', async () => { /* … */ });
it('review focus 2: closing the open POLY1 stop at 10:30 recalculates Extruder1 to 70 t', async () => { /* event-change path, closure */ });
// streams-uncovered.spec.ts — streams S1, S2 share 0.5 all shift; S1 runs HD5502 02:30Z–14:30Z, S2 only 02:30Z–08:30Z
it('S2 6 h without a run: flag stream_time_without_run:S2:21600; capacity unchanged at 252 t (F09)', () => {
  const r = computePeriodAccounting(streamShift());
  expect(flagsOf(r, 'capacity')).toContain('stream_time_without_run:S2:21600');
  expect(capacityTargetOf(r)).toBe('252.00000000');   // spec-local: the capacity ledger's target, 8 dp; (12 h × 0.5 + 6 h × 0.5) × 28, as today
});
```

- [ ] **Step 2: Run** `npx jest test/fixtures/streams-uncovered.spec.ts --selectProjects fixtures` and `INT test/integration/flow-recalc.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement.** Bump `ACCOUNTING_ENGINE_VERSION`, comment: "F09: uncovered stream time flagged". The recalc scope is not engine logic.
- [ ] **Step 4: Run** Step 2's commands, `npx jest src/periods src/domain/accounting src/plant-model --selectProjects unit`, `INT test/integration/plant-flow.int-spec.ts test/integration/unit-streams.int-spec.ts test/integration/baseline-recalc.int-spec.ts`, and from `D:\` `npx vitest run src/features/plan-dashboard`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p7): flow changes recalculate the downstream closure; stream time without a run is flagged (7.7c, F03, F09)"`.

### Task 7.7d: Derived starvation in downtime analysis and the declared stops cross-check (ends O5)

**Files:**
- Modify:
  - `src/domain/kpi/period-kpis.ts`: DA measures take every stopping event of `withStarvation(input)`, controllable availability included (D-P7-9); `stoppingOccurrences` (`:247`, the stop-count source fed at `:267`) adds the derived **full-stop** occurrences that pass the micro rule, never fractional derived pieces; `recordedEvents` stays only for the coded ratio and its counts. If the file passes 400 lines, split the DA inputs into their own module.
  - `src/domain/kpi/downtime-breakdown.ts`: a derived event gives `key: null` and `origin: { kind: 'upstream_starvation', unitId, ongoing }` in every dimension except `oee_component` and `none` (the `none` cell, `:9-15`, keeps the undimensioned total); derived pieces bypass `splitAmountByReason`.
  - `src/domain/kpi/kpi.types.ts`: `KpiScope.origin?`.
  - `src/domain/kpi/downtime-measures.ts`: `codedKpi` leaves derived seconds out; stop count and mean stop duration include derived full-stop occurrences (D-P7-9).
  - `src/v2/reports/report-sql.ts` (`breakdownGroups` groups null-key rows by `scope->'origin'->>'unitId'` apart from "Not coded"), `src/v2/reports/downtime-report.ts`, `downtime-bundle-report.ts` (group view + `origin` with the unit code and `ongoing`; OD9: the multi-unit summary leaves out derived seconds whose origin unit is in the scope, read from the reason-dimension origin rows, and lists them in `starvationAtOrigin`).
  - `src/domain/accounting/declared-ledger.ts` (`withCrossCheck` over `withStarvation(input)`, each second once).
  - `src/domain/accounting/period-accounting.ts`, `period-kpis.ts` (versions).
  - `test/fixtures/ledger-kpi-parity.spec.ts` (P5 5.12): the D09 case's `downtime_external numerator '0'` (O5) becomes `'7200'`, the intended end of O5.
- Frontend:
  - `src/api/v2/types/reports.ts`;
  - `src/features/downtime-analysis/model/breakdown-label.ts` (new, + test);
  - `components/reason-table.tsx`, `components/charts/pareto-chart.tsx` (the label, "· Ongoing" when `origin.ongoing`; drill to `/events?unitIds=<origin>&from&to&physicalType=downtime` with the note "POLY1's stop durations can exceed the seconds charged here: first-out charges only what no earlier cause took"); the multi-unit summary row "Starved by upstream (derived) — counted at POLY1" outside the total;
  - `model/kpi-display.ts` (total downtime definition "includes time starved by an upstream stop (derived from the flow map)"; Pareto note "adds up to total downtime excluding micro-stops").
- Test: `test/fixtures/derived-starvation-da.spec.ts`, `test/fixtures/ledger-kpi-parity.spec.ts`, `test/integration/downtime-derived-starvation.int-spec.ts`, `test/integration/declared-accounting.int-spec.ts` (cross-check case)

**Interfaces:**
- Produces:
  - `KpiScope.origin?: { kind: 'upstream_starvation'; unitId: string; ongoing: boolean }` (`ongoing` = the derived piece's cause has no end at the run's `asOf`);
  - `DowntimeBreakdownGroupV2View.origin: { kind: 'upstream_starvation'; unitId: string; unitCode: string; ongoing: boolean } | null`;
  - downtime report / bundle data `starvationAtOrigin: Array<{ originUnitId: string; originUnitCode: string; seconds: string }>` (OD9; empty when no origin unit is in scope);
  - frontend `breakdownLabel(group: DowntimeBreakdownGroup, names: ReadonlyMap<string, string>): string` ("Starved by upstream (derived) — POLY1" | the reason / asset label | "Not coded").

- [ ] **Step 1: Write the failing tests**

```ts
// derived-starvation-da.spec.ts — Extruder1 Day 3 Nov, POLY1 08:00–10:00, no recorded Extruder1 stop
it('DA counts the derived 2 h: downtime_total 7 200 s, external 7 200 s, stop_count 1, scheduled availability 0.83333333 (today 0 s / 1.0, O5)', () => {
  const drafts = computePeriodKpis(kpiInput(hdpeShift({ flow: flowInput({ stops: [upstream(POLY1, 'A', '08:00', '10:00')] }) })));
  expect(['downtime_total', 'stop_count', 'scheduled_availability', 'controllable_availability'].map((m) => kpiValue(drafts, m as KpiMetric)))
    .toEqual(['7200.00000000', '1.00000000', '0.83333333', '1.00000000']);
});
it('the reason breakdown has one origin row POLY1 7 200 s and no "Not coded" row; the none cell keeps 7 200 s without origin; Pareto Σ = total downtime excluding micro-stops', () => { /* drafts with dimension reason: key null, origin { unitId: POLY1, ongoing: false } */ });
it('controllable availability with an own unplanned Extruder1 stop 12:00–13:00: scheduled 32 400 / 43 200 = 0.75, controllable 32 400 / 36 000 = 0.9 (O5: 39 600 / 43 200 = 0.91666667) (T7d.1)', () => {
  /* events [stop('OWN', '12:00', '13:00')], POLY1 08:00–10:00: ['0.75000000', '0.90000000'] */
});
it('a POLY1 slowdown at 0.4 for 2 h is never a stop: stop_count 0, downtime_total 0, downtime_equivalent 0.4 × 7 200 = 2 880 s (T7d.3)', () => { /* ['0.00000000', '0.00000000', '2880.00000000'] */ });
it('review focus 2: POLY1 open since 08:00, asOf 11:00 → origin row POLY1 10 800 s with ongoing true; closed at 10:30 → 9 000 s, ongoing false', () => { /* … */ });
it('guard, passes in Step 2: coded ratio leaves derived time out, no recorded stop → null with reason no_downtime', () => { /* … */ });
it('F06 case: origin rows POLY1 3 600 s and DRY1 7 200 s; total 10 800 s', () => { /* … */ });
it('MTBF exposure 36 000 s, failures 0 (derived time is stopped time, never a failure)', () => { /* … */ });
// ledger-kpi-parity.spec.ts (P5, D09 case flipped): downtime_external numerator '7200' (2 h of DRY1 starvation), OEE availability still '0.83333333'
// declared-accounting.int-spec.ts (extend) — Extruder1 declared, stopsCrossCheck on, Day 3 Nov
it('the cross-check counts POLY1's 2 h once: stops_cross_check:56.00000000:t; with the as-is twin present still 56 t', async () => { /* today: 0 t without twin, 56 t with it */ });
// downtime-derived-starvation.int-spec.ts
it('GET /v2/reports/downtime for Extruder1 lists the origin group with unitCode POLY1 and 7 200 s', async () => { /* … */ });
it('OD9: scope Extruder1 + POLY1 (POLY1 given periods in this world): downtime_total counts POLY1's 7 200 s once; starvationAtOrigin lists POLY1 7 200 s outside it; Extruder1 alone includes them', async () => { /* … */ });
```

Frontend (`breakdown-label.test.ts`): the origin group reads "Starved by upstream (derived) — POLY1" ("· Ongoing" when `ongoing`) and its drill href names POLY1's unit id and the same window. A null key without an origin reads "Not coded". The `starvationAtOrigin` row reads "Starved by upstream (derived) — counted at POLY1" and is not added to the total.

- [ ] **Step 2: Run** `npx jest test/fixtures/derived-starvation-da.spec.ts --selectProjects fixtures` and `INT test/integration/downtime-derived-starvation.int-spec.ts`. Expect FAIL except the guard.
- [ ] **Step 3: Implement.**
  - Load the `traverse-design-system` skill before the UI edits; chart colours stay industry standard (D34: external = its existing series token).
  - Bump `KPI_ENGINE_VERSION`, comment: "O5 ended: derived starvation in DA measures with origin rows; not in coded ratio".
  - Bump `ACCOUNTING_ENGINE_VERSION`, comment: "declared stops cross-check includes derived starvation".
- [ ] **Step 4: Run** Step 2's commands, `npx jest src/domain/kpi src/domain/accounting src/v2/reports --selectProjects unit`, `npx jest --selectProjects fixtures`, `INT test/integration/kpi-*.int-spec.ts test/integration/declared-*.int-spec.ts test/integration/downtime-*.int-spec.ts`, and from `D:\` `npx vitest run src/features/downtime-analysis src/api/v2`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** with `git commit -m "fix(foundation/p7): derived starvation shows in downtime analysis as 'Starved by upstream' and in the declared cross-check (7.7d) — contract change"`.

### Task 7.7e: The seeder stops publishing the "No powder feed" twins

**Files:**
- Modify: `scripts/marun-train/test-weeks/schedule.ts` (no Extruder1 `FEED-STARVED` stop; `plaFigures` counts Extruder1's own stops ∪ POLY1 and DRY1 stops, the starvation the app now derives, so every declared figure keeps its value), `schedule.spec.ts`, `messages.spec.ts` (counts), `scripts/foundation/BASELINE_RUNBOOK.md` ("Corrected baseline" section: one sentence on the P7 seeder)
- Test: `scripts/marun-train/test-weeks/schedule.spec.ts`

**Interfaces:**
- Consumes: P4's `STOPS`, `plaFigures`, `TEST_DAYS`, `WEIGHER_FAULT_DAYS`.
- Produces: `STOPS` without twins; `starvedMinutes(date: string, shift: 'Day' | 'Night' | null): number` (POLY1 ∪ DRY1 stop minutes in the window, minus Extruder1's own stop minutes there).

- [ ] **Step 1: Write the failing tests**

```ts
// schedule.spec.ts
it('no Extruder1 FEED-STARVED stop is published any more (7.7 replaces them)', () => {
  expect(STOPS.filter((s) => s.unitCode === 'Extruder1' && s.reasonCode === 'FEED-STARVED')).toEqual([]);
});
it('every PLA figure equals the P4 figure built with the twins', () => {
  for (const date of TEST_DAYS) for (const shift of shiftsOf(date))
    expect(plaFigures(date, shift)).toEqual(legacyPlaFigures(date, shift));   // spec helper: P4 formula over STOPS + the twins, rebuilt exactly as P4's schedule.ts builds them (read it at execution)
});
it('guard: each P4 twin has its upstream stop's start and end, and P4 counts Extruder1 stop minutes as a union', () => {
  /* legacyTwins() against the POLY1 / DRY1 stops of STOPS: equal start, equal end. If an end differs, STOP and report: derived starvation would not equal the twin minutes and the declared figures would change */
});
```

- [ ] **Step 2: Run** `npx jest scripts/marun-train/test-weeks --selectProjects unit`. Expect FAIL except the guard; a failing guard is a STOP, not a fix.
- [ ] **Step 3: Implement.** Do not run any script, not even with `--dry-run`. Nothing is published or seeded.
- [ ] **Step 4: Run** `npx jest scripts --selectProjects unit`, `npx tsc --noEmit -p tsconfig.json`, `npx eslint "scripts/**/*.ts"`. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "chore(foundation/p7): test-weeks seeder relies on automatic starvation instead of 'No powder feed' stops (7.7e, F6)"`.

### Task 7.8: The setup guide becomes a go-live gate (02 §8, R9, N18)

**Files:**
- Create: `src/database/migrations/1795400500000-UnitGoLive.ts`.
  - `up`:
    1. `units` + `live_from timestamptz NULL`, `live_by uuid NULL`, `live_readiness jsonb NULL`. `live_by` has no FK, like every other actor column (`approved_by`, `decided_by` carry none): users are never deleted, and the audit entry names the actor;
    2. backfill (OD3): units with `retired_at IS NULL`, an approved production profile and at least one current period get `live_from = min(utc_start)`, `live_by` NULL and `live_readiness = '{"basis":"migration"}'` (never NULL, which would read as a passed gate);
    3. one `audit_log` entry per backfilled unit: `actor_id` NULL, `service 'migration'`, `action 'unit.went_live'`, `entity_type 'unit'`, `detail.migration 'UnitGoLive1795400500000'`, inserted like `recordCaseRepair` (`src/database/case-repair-history.ts:30-57`).
  - `down`: deletes those entries under the retention cutoff (`removeCaseRepair` pattern), then drops the columns.
- Create:
  - `src/v2/equipment-setup/go-live-gate.ts` (+ `.spec.ts`);
  - `src/v2/equipment-setup/readiness-intake.service.ts` (checks `cadence`, `message_types`, `code_mapping`);
  - `src/v2/equipment-setup/go-live.service.ts`;
  - `src/v2/equipment-setup/go-live-v2.dto.ts` (`from` with `@IsInstant()`, ≤ now), `go-live-v2.view.ts`.
  - The new providers join `EQUIPMENT_READINESS_SERVICES` (`src/v2/equipment-setup/readiness-providers.ts`), which `v2.module.ts` already spreads, so `v2.module.ts` (418 lines) gains no line (both routes go on existing controllers).
- Modify:
  - `src/v2/equipment-setup/readiness-checks.ts`: three labels — `cadence` ['cadence', 'PLA cadence'], `message_types` ['connection', 'MQTT message types for the unit'], `code_mapping` ['connection', 'Gateway codes mapped'].
  - `equipment-readiness.service.ts` (composes `readiness-intake`), `equipment-readiness-v2.controller.ts` (`GET go-live`).
  - `src/unit/unit.entity.ts`, `src/v2/units/unit-v2.view.ts` (+ `liveFrom`, `liveBy`, `liveBasis` = `live_readiness->>'basis'` = `'migration'` ? `'migration'` : `'gate'`, null when not live), `units-v2.controller.ts` (`POST :id/go-live`, roles `UNIT_GO_LIVE_ROLES = ['TenantAdmin', 'manager_approver']`), `src/common/security/route-guard-inventory.spec.ts`. Retire and restore do not touch the live columns (D-P7-10).
- Frontend:
  - `src/api/v2/types/equipment-readiness.ts`, `src/api/v2/queries/equipment-readiness.ts` (`useGoLiveCheck`, `useGoLive`);
  - `src/features/equipment-setup/go-live-card.tsx` (+ test) placed after the "Validate inputs" phase; for a backfilled unit it reads "Live before the go-live gate (checks not run)" and lists the current failing checks;
  - `setup-steps.ts` (step `go-live`, phase `validation`, text "Mark the unit live once every gate check passes");
  - `src/features/master-data/units/unit-columns.tsx` and the unit facts ("Live since …" / "Live before the go-live gate (checks not run)" / "Not live");
  - `master-data-types.ts`, `src/features/auth/server-role-sets.ts` (+ test), `src/api/v2/payload-contract.test.ts`; message entries `READINESS_FAILED`, `UNIT_ALREADY_LIVE`.
- Test: `test/integration/go-live-gate.int-spec.ts`, `test/integration/units-go-live-migration.int-spec.ts`, `test/integration/equipment-readiness.int-spec.ts` (three checks); `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes:
  - `EquipmentReadinessService.read`;
  - P4 `loadCadenceRows`, `cadenceOn`, `unitLossBasis`;
  - P3 gateway connections (`plaUnits`, read through P3's `validateGatewayProfile` / `GatewayProfile`), `ingestion_exceptions`;
  - P6 `policy_signoff`.
- Produces:
  - `GO_LIVE_CHECK_IDS: readonly string[]` (D-P7-10 list); `COMPUTED_ONLY_CHECK_IDS = ['signals', 'state_mapping']`.
  - `gateVerdict(checks: readonly ReadinessCheckView[], basis: LossBasis): { passed: boolean; failing: ReadinessCheckView[] }`: a gate check is failing when `missing` or `needs_attention`.
  - `GoLiveService.check(context: RequestContext, unitId: string, from?: Date): Promise<GoLiveCheckV2View>`: readiness over [from, from + 31 d) per product of the unit's approved profiles in force at `from` (none → a synthetic `profile` check `missing`, "No approved production profile").
  - `GoLiveService.goLive(context: RequestContext, unitId: string, dto: GoLiveV2Dto): Promise<UnitV2View>`: re-runs `check` in the transaction; 422 `READINESS_FAILED` `{ details: { failing } }`, 409 `UNIT_ALREADY_LIVE`, 409 `RECORD_RETIRED`; stores `live_readiness` = the checks.
  - `GoLiveCheckV2View { unitId: string; from: string; live: { from: string; by: string | null } | null; passed: boolean; failing: ReadinessCheckView[]; checks: ReadinessCheckView[] }`.
  - **New checks:**
    - `cadence`: ready with a cadence row in force ("PLA per shift from …" / "per day from …"); `needs_attention` when the unit is in a gateway connection's `plaUnits` but has no cadence row; else ready ("Computed basis: one period per shift").
    - `message_types`: missing without an active gateway connection; on a declared unit, the connection's `plaUnits` must name the unit code; on a computed unit, at least one effective signal of the unit.
    - `code_mapping`: `needs_attention` with counts when open `unknown_code`, `unknown_equipment` or `unknown_product` items exist on the unit's events in the window; else ready.

- [ ] **Step 1: Write the failing tests**

```ts
// go-live-gate.spec.ts
it('missing and needs_attention gate checks fail; optional, not_checked and evidence checks never do (N18)', () => {
  const v = gateVerdict([c('policy_signoff', 'needs_attention'), c('impact', 'missing'), c('events', 'missing'), c('calendar', 'ready'), c('signals', 'missing')], 'declared');
  expect([v.passed, v.failing.map((x) => x.id)]).toEqual([false, ['policy_signoff']]);   // signals counts on computed units only
});
// go-live-gate.int-spec.ts — HDPE-2 world: Extruder2 declared, calendar and profile approved, no cadence row, reminders and OEE rules approved, valuation approved;
// an active gateway connection whose plaUnits names Extruder2 (so cadence is needs_attention, not "computed basis") with its approved policies, and its codes mapped (message_types and code_mapping ready for the 200 case)
it('a unit without a cadence row cannot be marked live: 422 READINESS_FAILED naming cadence (04 test)', async () => {
  const res = await env.post(`units/${env.ext2}/go-live`, {}, env.reza).expect(422);
  expect(res.body).toMatchObject({ code: 'READINESS_FAILED', details: { failing: [expect.objectContaining({ id: 'cadence' })] } });
  expect(await env.liveFrom(env.ext2)).toBeNull();
});
it('after the cadence row is approved: 200 with liveFrom and the readiness snapshot; again is 409 UNIT_ALREADY_LIVE', async () => { /* … */ });
it('an open unknown_code item on the unit fails code_mapping', async () => { /* … */ });
it('a retired unit is 409 RECORD_RETIRED; omid (operator) is 403; a from in the future is 400', async () => { /* … */ });
it('GET go-live never writes (row counts of units and audit_log unchanged)', async () => { /* … */ });
// units-go-live-migration.int-spec.ts
it('backfill: Extruder1 (profile + periods) live from its first period start with live_readiness {"basis":"migration"}, POLY1 not, a retired unit with profile and periods not; one System (migration) entry; down removes both', async () => { /* revertThrough('UnitGoLive1795400500000'), migrations re-applied in finally */ });
```

Frontend (`go-live-card.test.tsx`):
- Failing gate → "Not ready to go live: PLA cadence, Plant rules signed off", and "Mark unit live" disabled with that reason.
- Passed gate → the button enabled for reza; sara sees no button.
- A live unit shows "Live since 17 Oct 2026, 06:00"; a backfilled one (`liveBasis: 'migration'`) shows "Live before the go-live gate (checks not run)" and its current failing checks.

- [ ] **Step 2: Run** `npx jest src/v2/equipment-setup --selectProjects unit`, `INT test/integration/go-live-gate.int-spec.ts test/integration/units-go-live-migration.int-spec.ts`, and from `D:\` `npx vitest run src/features/equipment-setup`. Expect FAIL.
- [ ] **Step 3: Implement.** Load the `traverse-design-system` skill before the UI edits. No engine version change.
- [ ] **Step 4: Run** Step 2's commands, plus `INT test/integration/equipment-readiness.int-spec.ts test/integration/units-api.int-spec.ts test/integration/policy-seeding.int-spec.ts test/integration/migrations.int-spec.ts`, and from `D:\` `npx vitest run src/features/master-data/units src/features/auth src/api/v2`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** with `git commit -m "feat(foundation/p7): setup guide go-live gate — a unit with a failing check cannot be marked live (7.8, R9) — contract change"`.

### Task 7.9: Phase 7 exit

**Files:**
- Modify `docs/foundation/08_PHASE_LOG.md`.
- Modify `docs/foundation/07_BUILD_CHECKLIST.md`: P7 rows 7.0, 7.2a / 7.2b, 7.3a / 7.3b, 7.7a–7.7e, 7.9 added; boxes ticked with commits.
- Modify `plans/DECISIONS.md`. Add one entry, "2026-11-30 — Phase 7 hygiene and flow: plan decisions D-P7-1 … D-P7-10 (owner may override)". It also records:
  - OD2–OD10 as "controller ruling, standards-based; owner may override", and OD1 as owner-decided (30 Nov: deferred, blocked downstream not built), pointing to "2026-11-30 — SuperAdmin full access; blocked downstream deferred";
  - D-P7-3's carry rule (carried rows are approved by the profile's approver without a second person, because the profile approval itself is two-person);
  - D-P7-4's MTBF exposure leaving derates as operating time, unlike P5's `derateComponent: 'availability'` stopped time (D10);
  - OD8's consequence: more reminders on plants that leave planned stops uncoded;
  - that O5 is ended;
  - that the HDPE DRY1 → Extruder1 route still has no buffer (F6, contract open point 6).
- Record F04 in `08_PHASE_LOG.md` as partly fixed (shares and fractional upstream fixed, blocked downstream open, OD1); 02 is updated at 8.3.
- Modify `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` §6 row 6. Add one sentence: "Traverse Forge needs usable inventory, draw rate and refill rate (t/h) to model the buffer; until then the route has none".

- [ ] **Step 1: Full checks in chunks** (as Task 0.4 of the P0/P1 plan). Expect no failure beyond the green-start list (08 "Green start (P0.4)", "Integration green start") and the P1–P6 / 7.0 deltas.
  - Backend: lint (`npx eslint "{src,test,scripts}/**/*.ts"`, no `--fix`); `npx tsc --noEmit -p tsconfig.json`; `npx jest <folder> --selectProjects unit` folder by folder; `npx jest --selectProjects fixtures`.
  - Integration: `INT` over every spec this plan touched or created, plus `migrations`, `approval-inbox`, `month-close`, `month-close-declared`, `exports*`, `pla-reports*`, `rls-policy-form`, `route-guard*`, in chunks of three or four (each as a `test/integration/<name>.int-spec.ts` path).
  - Frontend: `npm run lint`, `npm run typecheck`, then Vitest folder by folder from `D:\`.
- [ ] **Step 2: Grep and version check.**
  - `grep -rnE "subtract\(.*own|OCCURRENCE_MERGE|schedule_class\" = 'unplanned'" server/pro-act-backend/src`: expect only `stop-definition.ts`, migrations and `effectiveness-exposure.ts`.
  - `grep -rn "operating_mode\" = 'normal'" server/pro-act-backend/src/periods`: expect nothing.
  - Read the four engine version constants and their comments. Each bump of Global Constraints "Engine versions" is there and names its P7 rule. Record start and end values.
- [ ] **Step 3: STOP — owner go-ahead for the as-is snapshot.**
  - Ask: "May I restore the 0.3 dump into `proact_baseline` on proact-test-postgres, start the throwaway API of `BASELINE_RUNBOOK.md` with this branch (port 4014; the six P7 migrations run on boot: asset FK, crew exclusion, checklist codes, failure view, route columns, go-live backfill), recalculate the window and export outside the repository? Nothing touches `proact`."
  - Then run the repeatable block "Restore and run" of `scripts/foundation/BASELINE_RUNBOOK.md` exactly: `$OUT` outside the repository, time facts next to `$OUT`, final compare of the committed `test/baseline/hdpe-2026-11-asis.json` against `$OUT`.
  - Record in the phase log: the `$OUT` path, the compare output, the job-outcome table and the engine-version table of the block (new runs carry the bumped `RUN_ENGINE_VERSION`; actuals runs show `reused = false` with the new `ACTUALS_ENGINE_VERSION`), and the migrations applied.
  - If the 7.1 migration fails on the dump (an orphan asset), stop and report: the owner decides.
- [ ] **Step 4: STOP — owner go-ahead for the corrected-baseline compare.**
  - Ask to repeat P4 Task 4.11b Step 2 with this branch and the 7.7e seeder: database `proact_seedweeks_test`, port 4014 after Step 3's server is stopped, throwaway broker `proact-seedweeks-mqtt` on 1895, `targets.ts` guard on.
  - Export with the 4.11b Step 3 line, but `BASELINE_OUT` outside the repository (`D:/HMI_Project_Usama/backups/baseline-runs/hdpe-2026-11-seeded-p7-<UTC stamp>.json`).
  - Then run `npx ts-node scripts/foundation/compare-baseline.ts test/baseline/hdpe-2026-11.json "$OUT"`.
  - Never write `hdpe-2026-11.p7.json`. Record the compare, the job-outcome counts and the engine versions in the phase log.
- [ ] **Step 5: Explain every diff** in the phase log, mapped to a P7 fault ID, read as the runbook's "Reading a phase-exit compare" says (draft days recompute; approved and in-review days stay `revision_locked`, and a changed hash opens or refreshes a proposal).
  - **Expected on the as-is export:**
    - F06 / D-P7-6 / 7.7d: no DA, cross-check or OEE change where an Extruder1 twin covers its upstream stop exactly (the twin wins the tie); "Starved by upstream (derived)" rows only for upstream time no twin covers (record those intervals);
    - D-P7-9: controllable availability changes on days where Extruder1's own stops coexist with derived time (derived time leaves its run time and its denominator);
    - D14 / D10: `coded_downtime_ratio` without micro-stop time, failure counts including not-classified stops with failure detail, MTBF exposure;
    - D-P7-4 / OD8: reminder backlogs also cover uncoded planned and external stops (where exported);
    - F04: upstream-derate pieces wherever 7.0 fact (n) found POLY1 / DRY1 slowdowns or fractional downtime (record them);
    - F08: no EXT-Line2 period after its retirement (none expected inside 1–14 Nov: it was retired on 15 Nov);
    - hash-only proposals from the engine bumps, listed and never applied (decision 3).
  - **Expected on the seeded export:**
    - 7.7d / 7.7e: Extruder1 FEED-STARVED rows replaced by "Starved by upstream (derived)" rows with equal seconds; total downtime, DA stop counts and availability equal; coding-gate stop and coded counts lower by the twins (derived pieces are never coded); the coded ratio moves per day with the twins' coding and can rise or fall (twins coded through 11 Nov, none from 12 Nov); declared figures and statements unchanged (plaFigures equal);
    - F04: upstream-derate pieces only where 7.0 fact (n) finds slowdowns; F05: none (no buffer at HDPE).
  - **Expected unchanged:** P07, P08 (one normal profile per grade), F09 (no streams), T09 (no ended override, 7.0 c), T10.
  - A diff that maps to no P7 fault is a defect: fix it before the exit. A changed stage that shows only reuse is a missed engine bump: also a defect.
- [ ] **Step 5b: STOP — owner approval of the diff explanation (OD6).**
  - Ask: "Do you approve the P7 diff explanation in the phase log? If yes, the controller commits the Step 4 export as the successor corrected baseline `test/baseline/hdpe-2026-11-corrected-p7.json`, and P8 compares against it instead of `hdpe-2026-11.json`."
  - Only after a yes, and only the controller (not a task implementer): copy the Step 4 `$OUT` to that path and commit it alone with `git add server/pro-act-backend/test/baseline/hdpe-2026-11-corrected-p7.json && git commit -m "test(foundation/p7): successor corrected baseline after owner approval of the P7 diffs (OD6)"`. `hdpe-2026-11.json` and `hdpe-2026-11-asis.json` stay as they are.
  - Without a yes, no baseline file is written; record "successor baseline not approved" in the phase log, and P8 compares against `hdpe-2026-11.json` with the P7 diffs listed.
- [ ] **Step 6: e2e (owner go).**
  - Run `npx playwright test e2e/personas/hdpe-settings-operations.spec.ts` and the specs that `grep -rln "downtime\|calendar\|crew\|equipment-setup\|plant-flow\|units" e2e/personas` lists.
  - Run them only against what the owner allowed in Steps 3–4. A spec that would write to `proact` without a go is listed as not run.
- [ ] **Step 7: Role check on screen, on the 4014 stack only** (`proact_seedweeks_test`, through a frontend started with `VITE_API_BASE_URL=http://127.0.0.1:4014/api`).
  - The check writes (crew edits, a go-live, a calendar draft). It never runs on `proact` unless the owner answers a separate STOP that names those writes. Without that answer, record "role check on the 4014 stack only".
  - Check as admin, reza, omid, sara, leila and farid at `<name>@hdpe-train.mpc`; add bahram for units, assets and flow routes.
  - Pages:
    - Units list and unit page: Live badge; retire text.
    - Plant flow: feed share and refill fields; "Required feed".
    - Calendars: "End this override"; crews edit / delete.
    - Profiles: approve with supersede shows the carried rates.
    - Event page: coding with a retired code shows the server message.
    - RCA → Recommended: an unknown-class long stop.
    - Downtime → Overview and Pareto of Extruder1: the "Starved by upstream (derived) — POLY1" row, its drill, the total equal to the Pareto sum.
    - Plan dashboard: a stream flag label if any.
    - Setup guide: the go-live card.
  - Record per role what was seen:
    - omid sees no money, no write on units, crews or routes, and can code stops;
    - sara reads only, with no "Mark unit live";
    - reza marks live and approves; admin publishes the override end drafted by reza (second person);
    - leila codes and splits;
    - farid sees the recommendation and the MTBF definition.
- [ ] **Step 8: Merge check with P6.** Record `git diff --name-only $(git merge-base fix/foundation HEAD) HEAD` ∩ the P6 branch, and the rules of "Files shared with P5 and P6" (each shared file has one owner). If P6 merged during P7, confirm that every new P7 integration spec whose world builds its own tenant calls `approvedPlantRules(world)`, and, if 7.7b skipped it, run the "old client sending `yieldFactor` is 400" case in `plant-flow.int-spec.ts` now.
- [ ] **Step 9: Commit** with `git add docs/foundation/08_PHASE_LOG.md docs/foundation/07_BUILD_CHECKLIST.md docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md plans/DECISIONS.md && git commit -m "docs(foundation/p7): phase 7 exit — baseline diffs mapped to P7 faults, proposals listed, roles checked, plan decisions recorded"`. No time-facts file is committed, and no baseline file except the OD6 successor of Step 5b, committed separately by the controller after the owner's yes.

## Left for later (not in this plan)

- **Powder silo (06 open point 6).** When the data team publishes `MRN.HDPE.DRY1.LI2101.PV` and the usable capacity:
  - bind the point to `buffer_levels` (source `signal`);
  - set usable inventory, minimum level, draw and refill rates on a new DRY1 → Extruder1 route version (bahram authors, reza approves).
- **Blocked downstream (D-P7-7, OD1; owner 30 Nov: deferred, F04 partly fixed).** If the owner revisits it, Traverse Forge would build a `blocked` derived piece on Extruder1 for each stop of BAG1 (its only downstream route, Extruder1 → BAG1): class external, origin BAG1, charged to the BAG1 stop and ranked first-out with the other causes. The piece starts only once the pellet silo between them is full, which needs the silo's usable capacity and fill rate on the Extruder1 → BAG1 route; without them every bagging stop would stop Extruder1 from its first second and invent losses (F6: no fabricated buffer). The controller would plan it as its own task after 7.7c, with the owner's silo data. F04 stays partly fixed until then.
- **What "live" gates (D-P7-10, OD3).** Owner question: should periods, feed alerts or approvals wait for go-live? P7 gates nothing.
- **Per-leaf "counts as failure" attribute (OD2).** 01 §18 / 03 §6; P7 keeps the ISO 14224 rule in code.
- **`SitesService.defaultSite` lazy creation** (`src/calendar/sites.service.ts:43-56`, P6 L1828 "P7 / P8 hygiene"): handed to P8; many integration worlds still rely on it.
- **Flow policy.** `FLOW_LOOKBACK_MS` (7 days) and `MAX_LEVEL_AGE_SECONDS` stay code constants (`plant-model/flow-inputs.loader.ts:18`, `plant-flow-rules.ts`). 04 0.5 names them as a future versioned flow policy; no task asks for it yet.
- **RCA effectiveness exposure.** It stays on `rca-exposure-v3` (unplanned only) so frozen baselines compare like with like. A v4 that follows D-P7-4 would apply to new baselines only.
- **Phase 8:**
  - drop `recordedEvents` if no consumer is left;
  - delete the `starvedFrom`-only line flag path if every line carries `starvationFlags`;
  - update 02 per fault ID (8.3).
