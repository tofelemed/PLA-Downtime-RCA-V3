# Phase 5 (Accounting correctness — wrong numbers) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every S1 fault that P5 owns stops producing wrong numbers. Transition time is a loss against the plan. Plans overlap per unit. The running product comes from evidence. Units of measure are checked. Each loss component comes from the reason or coding in force at the event. Plant totals count each loss once. Product filters keep only that product's lines. Exclusions follow the calendar. Outputs are counted once. First-out, derates, planned overruns, unknown time and starvation follow one rule in the ledgers and the KPIs. Signals have no sample cap. Late data opens restatement proposals. A partial reason split from the gateway prefills the coding and leaves the rest Unaccounted.

**Architecture:** The fixes are small and live in the existing pure engine modules (`src/domain/accounting`, `src/domain/kpi`, `src/domain/actuals`, `src/periods/slice-plan*.ts`), and both ledgers and the KPI engine share them. Segmentation, the cause allocator, derate claims and starvation feed both, so ledger A and KPI A agree by construction, and a parity fixture pins that. Two schema additions carry configuration: `units.counts_in_plant_total` (decision 19) and `plant_products` (F1 grade catalogue). The other migrations only widen or narrow constraints and enums. Report totals get a second unit list, `ReportScope.totalUnitIds`. Per-unit rows still show every unit. Figure changes recalculate drafts only. Approved days get restatement proposals through the existing `onInputsChanged` path (decision 3).

**Tech Stack:** NestJS 11, TypeORM 0.3, PostgreSQL 15, class-validator, Jest; React 18, TanStack Query, Vitest, Playwright. No new dependency.

**Spec:**
- `docs/foundation/04_FIX_PLAN.md`, Phase 5: tasks 5.1–5.14, owner constraints, global constraints, review focus, phase map, fault coverage.
- `docs/foundation/02_CURRENT_STATE.md`: P01–P05, D01–D04, D06–D09, F01, F02, F11, T04, I04, I05, I08, I12.
- `docs/foundation/01_PLA_DA_PHILOSOPHY.md` §5, §8–§13, §17, §19: measure once then distribute; ledgers never added; gross − recovery = net; signed Unaccounted; each second once; the D0 worked example.
- `docs/foundation/03_TARGET.md` R5, R7, R10 and §2, §4, §5.2, §6.
- `docs/foundation/05_DECISIONS_NEEDED.md` #3, #15, #19–#21, #28, #30, F1, F2, F5, F6, F8.
- `plans/DECISIONS.md`: the 2026-11-29 entries (owner decisions; F0–F9; F5/F6; N1) and 2026-10-19 "Unknown time is never available time".
- `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` §3.1, samples 1–3.
- Domain checks: skills `pla-sme`, `downtime-sme`.
- Interfaces: P0+P1, P2, P3 and P4 plans of 2026-11-29.
- Format model: `docs/superpowers/plans/2026-11-29-p2-usd-only.md`.

## Pre-flight rulings applied (30 Nov)

Source: `.superpowers/sdd/2026-11-29-p5-accounting/preflight.md` (114 rows: 91 findings — 3 blockers in 5 rows, 44 should-fix, 42 notes — and 23 passes). The controller adopted every proposed ruling as written. Where a ruling offered two options, the line names the one taken. O1–O5 are controller rulings, standards-based, as the scan recommends (the owner may override); N3 (as revised the same day) and N5 are owner decisions of 30 Nov.

- T0.2 — 5.0 facts (j) slices / actuals results without a unit and (k) explicitly coded `none` stops — 5.0
- T1.1 — `contracts/policies/defaults/oee_policy.default.json` (value and `notes` sentence) and `policy-bodies.spec.ts:87` join 5.1; P5 owns that key and sentence, P6 the four removed keys — 5.1, shared files
- T1.2 — the four frontend statement readers listed; both new keys typed `string` (fmtZero); two CSV rows; `KIND_KEYS` swaps `transitionExcess` for the two keys — 5.1, contract table
- T1.3 — one approval path (N5 decided): reza drafts, maryam approves; "reza only" deleted — owner decisions, 5.1 Step 7
- T1.4 — script `--effective-from`, default the approval instant (O1), recorded in the phase log; 5.15 Step 5 follows it — 5.1, 5.15
- T1.5 — `reliability.ts:28` and the two stop-policy test fixtures listed; body type `'loss'`, view type keeps `'planned' | 'loss'`; the control posts `loss` only — 5.1
- T1.6 — int cases "`GET …/current` still answers `planned`" and "author self-approval 403" (after P6 6.2) — 5.1
- T1.7 — `hdpeShift` default `good: null` (time lines unaffected, `actuals_missing`) — shared fixture
- T1.8 — every engine bump names its rule in the version comment; 5.15 checks it — Global Constraints, 5.15
- T1.9 — P6 writers that carry a stored `planned` over to new versions: accepted and stated — D-P5-1
- T4.1 — two helpers, `sameUom` (strict) and `uomEquals` (null-tolerant), a per-site table and a "slice without a unit, actuals in t" fixture; `normUom` keeps today's rule (all whitespace removed, lower case) — 5.4, D-P5-5 (blocker)
- T4.2 — decoder path `intake/adapters/mqtt/profiles/feeds.decoder.ts:111` ("if still present after P3"); frontend `declared-columns.tsx:61` default removed — 5.4
- T4.3 — `@Length(1, 50)` — 5.4
- T2.1 — the DB binds sequential ∧ sequential only; sequential vs independent is the service's check — D-P5-2
- T2.2 — int case: re-approving a plan's new version with another campaign split → 200 — 5.2
- T2.3 — the independent-stream case is a guard; concurrency enabled the way the lane merged first requires — 5.2
- T3a.1 — P3's `gateway-code-resolver.service.ts` in Files; `mqtt-gateway-codes` case for a grade not enabled — 5.3a
- T3a.2 — `GET /v2/products?enabledOnly=` in the contract table — contract table, 5.3a
- T3a.3 — `plans/plan-versions.service.ts` named; error messages in `messages-accounting.ts` — 5.3a
- T3a.4 — `IDX_plant_products_product`, mirrored in the entity — 5.3a
- T3a.5 — path `src/features/master-data/api/master-data-types.ts`; the real product specs named — 5.3a, 5.7b, shared files
- T3b.1 — no frontend reader and no v2 view shows the slice `source`: UI item dropped, no type to change — 5.3b, contract table
- T3b.2 — pure `clipLeafTarget` exported and tested — 5.3b
- T3b.3 — Night-window case (cut at `01:30Z`) — 5.3b
- T3b.4 — fixture: a 2 h HD5502→TRAIN-B change = plan 56 t, capacity 48 t; effect recorded — 5.3b, D-P5-4
- T5.1 — hash-only proposals expected — 5.15
- T6.1 — idle stop attributed on the plan ledger (O2); plan residual pinned — 5.6, D-P5-6
- T6.2 — `exclusion:idle_stop` asserted; `isExcluded` returns the stop's own kind — 5.6
- T6.3 — an explicitly coded `none` raises `oee_component_ignored` (O4) — 5.6, D-P5-6
- T11.1 — `Segment.derates` carries the capped fractions; `claims.ts` and `timeTerms` read them — 5.11
- T11.2 — D-P5-11 reworded to the interface rule (0.6 / 0.4 / 0) — D-P5-11
- T11.3 — noted (query not widened): a fractional derate's occurrence start falls back to its in-window events — dependency 3, 5.11
- T12.1 — O3: S and R net of U; P and OEE provisional `unknown_time_in_run` when U > 0; fixture pins P and OEE — 5.12, D-P5-12
- T12.2 — `UNKNOWN_EXCLUDED` not skipped; engine reason `no_known_time` when S′ = 0 and U > 0 — 5.12
- T12.3 — `COALESCE(k."cohort" ? 'unknownTimeExcluded', false)` — 5.12
- T12.4 — cohort key `unknownTimeExcluded` — 5.12, D-P5-12
- T12.5 — `hdpeShift` gains `flow?`; `hdpe-engine.ts` in 5.12 Files — shared fixture, 5.12
- T12.6 — 5.0 records where `engineInput` lives after P4; 5.12 edits that file — 5.0, 5.12, P4 files
- T12.7 — U over the KPI's non-excluded segments — 5.12
- T12.8 — O5: DA durations keep recorded stops; the starvation case asserts it — 5.12
- T9.1 — `scheduledIntervals` loses the `periodExcluded` short-circuit too — 5.9
- T10.1 — PI + MQTT case — 5.10
- T10.2 — `GoodQty` → `goodQuantity` with no alias; `Quantity` → `quantity` (gross) — 5.10
- T10.3 — split named for `output-distribution.ts` (`output-candidates.ts`) — 5.10, Global Constraints
- T13b.1 — a unit without an approved version uses 45 days (debug log), tested — 5.13b
- T13b.2 — window from the `output`, product-null version in force per unit — 5.13b, D-P5-13
- T13b.3 — key optional, not in `required`; the window-7 case is a guard that asserts the 201 first — 5.13b
- T14.1 — writer checked on save only; the read side accepts any stored list (≥ 1 entry, Σ ≤ 1) before `reasonCodeId`; the prefill leaves `reason_code_id` null; 27 t + 27 t case — 5.14, D-P5-14 (blocker)
- T14.2 — int case: unknown code → `unknown_code` link, `uncodedShare` 0.5 — 5.14
- T14.3 — the declared coding gate named — D-P5-14
- T7a.1 — int cases POLY1 alone and POLY1 + DRY1 — 5.7a
- T7a.2 — BAG1-profile backfill case; predicate `effective_to IS NULL OR effective_to > now()` — 5.7a
- T8.1 — world gets a TRAIN-B plan leaf 10:00–18:00 at 24 t/h; the 1 h grade change's transition line is counted (zero length is refused by `CHK_production_events_interval`); TRAIN-B 48 t, 7 200 USD; response shapes corrected — 5.8 (blocker)
- T8.2 — line filters join the line's own slice with no superseded predicate — 5.8
- T15.1 — Step 8 on the 4014 stack; `proact` only after P6 6.3a and an owner STOP that names its writes — 5.15
- T15.2 — Step 2 greps the JSON default; Step 5 expects hash-only proposals — 5.15
- X2 — `transition-allowance-control.tsx` row, owner P6 — shared files, 5.1
- X3 — `transition-allowance-policy.int-spec.ts` row, owner P6 — shared files, 5.1
- X4 — `step-policies.ts` row, owner P6; P5 changes only the `TRANSITION_ALLOWANCE` constant; maryam approves — shared files, 5.1
- X5 — JSON default and three policy-spec rows, owner P6 with P5's key carved out — shared files
- X6 — the P5 source-authority row goes into P6's table at merge — 5.15 Step 9
- X7 — env row corrected (P6 uses `jobs.config.ts`); `env-vars.md` in 5.13b — shared files, 5.13b
- X8 — path fixed in this plan (P6's rows are P6's) — shared files, 5.3a, 5.7b
- X9 — guard-inventory and messages rows, owner P6 — shared files, 5.3a
- X10 — `approvedPlantRules` only in worlds that build their own tenant — shared files, 5.0, 5.15 Step 9
- X11 — as T1.9 — D-P5-1
- X14 — as T12.6 — 5.0, 5.12
- X16 — the partial keeps `reasonCodeId` null — 5.14
- X17 — as T3a.1 — 5.3a
- X20 — `actuals-inputs.loader.ts` measured at 5.0, split before any P5 line — 5.0, Global Constraints
- X23 — as T1.7, T12.5 — shared fixture
- X26 — as T8.1 — 5.8
- X27 — each `segmentation.ts` task re-checks 400 lines and 40-line functions — Global Constraints
- X28 — as T12.7 — 5.12
- X29 — as T11.1 — 5.11
- R1 — the contract table gains a "frontend type file" column; each task lists it — contract table, tasks
- R2 — as T3a.2 — contract table
- R4 — as T15.1 — 5.15
- R5 — guard cases labelled "guard: passes in Step 2" — 5.1, 5.2, 5.6, 5.10, 5.12, 5.13b, 5.14
- R6 — review-focus pins written (T1.6, T7a.1, T14.2, T3b.3) — 5.1, 5.3b, 5.7a, 5.14
- R7 — each task labels its new flags (`FLAG_LABELS`, `actuals-labels.ts`, `kpi-display.ts`) with a Vitest case — 5.3b, 5.4, 5.5, 5.6, 5.11, 5.12
- R8 — int case: engine (new run) and report SQL (old run) give the same scheduled availability — 5.12
- R9 — as O5 — 5.12, D-P5-12
- R10 — as T8.1 — 5.8
- S-a — D-P5-6 kept, coded `none` flagged (O4), deviation recorded — D-P5-6, 5.6, 5.15
- S-b — 409 kept and recorded — no change (D-P5-2, 5.15)
- S-c — BAG1 case; `plantTotal.basis`; warning when a counted unit feeds a counted unit — D-P5-7, 5.7a, 5.7b
- S-d — NULL-safe marker; skip only numerator / denominator; unmarked `availability`, `performance` and `oee` rows lose U in report SQL and the OEE report asks for it (one basis across the deploy) — 5.12, D-P5-12
- S-e — `env-vars.md:78` and the `period-sweep.job.ts:33` comment; 7 → 45 days stated — 5.13b, D-P5-13
- S-f — as T15.1 — 5.15
- S-g — ten shared files get a row with one owner each; `calendar.config.ts` row corrected — shared files
- O1 — HDPE's `loss` version takes effect from the approval instant, no backdating; approved 1–14 Nov days do not restate — owner decisions, 5.1, 5.15
- O2 — an idle-coded stop in a plan window gets a plan-ledger line (cause = the stop, "Idle — no demand"); the capacity ledger and OEE exclude the time — D-P5-6, 5.6, contract table
- O3 — S and R net of U; P and OEE provisional (`unknown_time_in_run`) when U > 0; A × P × Q = OEE kept — D-P5-12, 5.12
- O4 — `none` (uncoded) stays availability (ISO 22400); an explicitly coded `none` raises `oee_component_ignored` — D-P5-6, 5.6
- O5 — DA durations keep recorded stops only until P7 7.7; derived starvation enters OEE availability and the ledgers — D-P5-12, 5.12
- N3 revised (supersedes the first N3 of 30 Nov) — two-person approval for every role except SuperAdmin, whose self-approval is allowed and marked in the version history; reza cannot approve his own draft, and the HDPE approver stays maryam, not admin — owner decisions, 5.1, 5.15
- N5 — HDPE's 5.1 change: draft (reza) + second-person approval (maryam) through the API; "pending / subject to N5" wording removed — owner decisions, 5.1, 5.15
- Controller addition (30 Nov) — phase-exit restore + export + compare follow the `BASELINE_RUNBOOK.md` block (`OUT` outside the repository); no `hdpe-2026-11-asis.pN.json` or time-facts file is written or committed; results and job-outcome counts go to the phase log; the as-is dump has null OEE, so OEE / KPI fixes are checked through the corrected `hdpe-2026-11.json` only — Global Constraints, dependency 6, 5.15
- Binding (30 Nov) — integration only through the explicit-env `INT` command on `proact_p5_test`, never `npm run test:int` or `testdb:*`; every task that changes accounting, KPI, valuation or actuals logic bumps its engine version — Global Constraints, every task

## Owner decisions this plan implements (29 Nov 2026)

- **#3** Approved days never change. A fix that moves figures recalculates drafts only. An approved day gets a restatement proposal; the owner approves restatements month by month.
- **#15** A PLA message may carry the reason split or not. Reasons in the message prefill the coding, and a person's edits are overrides. P3-6 left partial splits to this phase (task 5.14).
- **#19** Each unit gets a "counts in plant total" flag, with finishing units on. Every plant total uses it.
- **#20 / F5** Grade changes follow market demand, so the plan carries no grade-change time. Transition time is a loss against plan (`transitionAllowanceInPlan = loss`). The approved standard splits it into "within standard" and "over standard". HDPE-TRAIN moves to `loss` with a new version.
- **#21 / F1** The running product is taken in this order: the MQTT message's product, then grade-change events, then the plan, then the unit's default. There is a grade catalogue at organisation level (code, name, family, spec). Each plant enables the grades it makes. Rates, transition standards, plans and prices stay per unit.
- **#24 + N5 + N3 revised (owner, 30 Nov; `plans/DECISIONS.md` "2026-11-30 — Policy sign-off follow-ups N2–N5" and "2026-11-30 — SuperAdmin full access; blocked downstream deferred").** HDPE-TRAIN's new `oee_policy` version (5.1) is drafted by reza through the API and approved by maryam (`manager_approver`, the role that writes and approves `oee_policy`; `scripts/marun-train/train-catalog.ts:136`). It is never written by a migration. Two-person approval stays for every role except SuperAdmin (N3 revised): reza, a manager_approver, cannot approve his own draft (403 `SEPARATION_OF_DUTIES`); a SuperAdmin may approve its own, and the version history then marks it as a SuperAdmin self-approval. Admin is not used here: an approval by a second manager_approver is what proves the separation of duties.
- **#28** No unit-of-measure conversion catalogue. Units that differ are refused with a flag (5.4).
- **#30 / F6** The HDPE flow map is in use: POLY1 → DRY1 → Extruder1 → BAG1, no buffer. Automatic starvation and the flow fixes (F03–F06, F09) are Phase 7. P5 only makes the KPIs use the same starvation stops the ledger already derives (D09).
- **2026-10-19 "Unknown time is never available time"** Unknown state time leaves both time terms. It now applies to OEE too, not only to the reports (D08).
- **N1** A later, higher gateway revision may replace source-set coding while no person has coded the event. A partial prefill (5.14) is source-set coding.
- **F8** HDPE-TRAIN setup used by every fixture in this plan:
  - Asia/Tehran, UTC+03:30, no DST.
  - Day shift 06:00–18:00 (`02:30Z`–`14:30Z`); Night shift 18:00–06:00 (`14:30Z`–`02:30Z`).
  - HD5502 at 28 t/h: 336 t per shift, 672 t per day. TRAIN-B at 24 t/h (`scripts/marun-train/train-catalog.ts:191-206`).
  - Extruder1 owns the production account.
  - Contribution margin 150 USD/t (P2 fixture `hdpe-usd.ts`).
- **Controller rulings, standards-based (30 Nov; the owner may override; recorded in Task 5.15):**
  - **O1** HDPE-TRAIN's `loss` version takes effect from its approval instant. No backdating, so the approved 1–14 Nov days do not restate. The 5.1 script takes `--effective-from`, default the approval instant; that is the only value the route supports (the transition-allowance DTO has no `effectiveFrom`, "no backdate on this API", `step-policies.ts:146`; P6 re-sets `effectiveFrom` at approval).
  - **O2** A stop coded `idle` inside a plan window is attributed on the plan ledger: a line with the stop as cause, labelled "Idle — no demand". The capacity ledger and OEE exclude the time (01 §10).
  - **O3** S and R are net of unknown time U (one availability). P and OEE are flagged provisional (`unknown_time_in_run`) whenever U > 0. A × P × Q = OEE is kept.
  - **O4** D-P5-6 stands: `none` (uncoded) stays availability, as ISO 22400 has no "no-loss" component for a stop in planned busy time. An explicitly coded `none` raises `oee_component_ignored`.
  - **O5** Downtime-analysis durations keep recorded stops only until P7 7.7. Derived starvation affects OEE availability and the ledgers (04 5.12).

## Decisions made in this plan (owner may override; recorded in Task 5.15)

- **D-P5-1 Transition allowance.**
  - New versions accept only `transitionAllowanceInPlan: 'loss'`. `'planned'` gets 400. Decision 20 makes `planned` incoherent: no generator can deduct grade changes it does not schedule.
  - Stored `planned` versions keep today's behaviour, with the existing period flag `transition_allowance_planned`, until a second person approves a `loss` version.
  - The statement shows two optional rows, "Transition loss — within standard" (`transition_allowance` lines) and "Transition loss — over standard" (`transition_excess`). `transitionExcess` stays in the API as their sum, described as such, so the identity is unchanged.
  - HDPE-TRAIN moves through the API (N5: reza drafts, maryam approves; effective from the approval instant, O1).
  - P6 writers that carry every other `oee_policy` field over to their new versions (6.1b OEE core, micro-stop and stop-event writes) also carry a stored `planned` over. Accepted: those writes make no transition choice. Only a transition-allowance write chooses, and it accepts only `loss` (T1.9).
- **D-P5-2 Plan overlap.**
  - A `sequential` (single-stream) approved slice conflicts with any approved slice of the same scenario and unit whose window overlaps. Concurrent streams keep the per-product rule.
  - The answer stays today's 409 `PLAN_OVERLAP`, not 04's "422" (the same reasoning as D-P6-2). A partial exclusion constraint backs the sequential rule.
  - The constraint binds two sequential slices only. A sequential slice against an independent one is refused by the service only: one version holds one stream kind (`domain/plans/slice-assignment.ts:37-40`), so the conflict is always across versions (T2.1).
- **D-P5-3 Grade catalogue (F1).**
  - `products` gains `family` and `spec`. A plant enables an organisation product through the new `plant_products` row. Plant-only products need no row.
  - Profiles, plan slices, transition standards and valuation rates refuse an organisation product the plant has not enabled: 422 `PRODUCT_NOT_ENABLED`.
  - Disabling a product that an approved profile or plan in force uses: 409 `PRODUCT_IN_USE`.
  - The migration enables every organisation product a plant already references.
- **D-P5-4 Running product.**
  - A computed period is cut at each `grade_transition` start. The new product is the transition's `to_product_id`, and the product in force at the period start is carried in. So the grade change sits in the to-grade slice: the capacity ledger prices it at the to-grade rate and the plan ledger at the plan rate of that slice. A 2 h HD5502→TRAIN-B change on a displaced HD5502 leaf is 2 h × 28 = 56 t on the plan ledger and 2 h × 24 = 48 t on the capacity ledger (T3b.4).
  - A declared period takes the matched PLA event's product (fact `productCode`, resolved among the plant's visible products).
  - Without evidence, today's plan → default profile rule applies.
  - An evidence slice uses its own product's profile, so capacity, OEE ideal and the transition matrix use the running grade.
  - The plan target comes from the plan leaves of the slice's product overlapping its window, clipped to the window (P4 B29). If no leaf of that product overlaps, it comes from the leaves the slice displaced, flagged `running_product_differs_from_plan`. The plan ledger keeps answering "why did we miss the plan?".
  - Dispositions, signals, report lines and outputs of a product with no slice raise the finding `other_product_evidence`. They are no longer dropped silently.
- **D-P5-5 Units of measure.**
  - No conversion (decision 28). Codes compare ignoring case and whitespace (today's rule of the four copies, e.g. `domain/valuation/rate-pieces.ts:22`). Two helpers: `sameUom` is strict (a missing unit never matches) and serves the declared, transition and P05 paths; `uomEquals` treats two missing units as equal and serves the sites that tolerate a missing unit today. Task 5.4 lists each site (T4.1).
  - A missing unit is `null` with the flag `uom_missing`, never `'t'`. A declared ledger with a missing or mismatched unit books no line.
  - `DeclaredFiguresDto.uom` becomes required.
  - When a transition standard's off-grade unit differs from the event's unit, only the time share is used and the flag `transition_uom_mismatch` is raised.
- **D-P5-6 Loss components.**
  - **Declared basis**, per (event, reason), as of the event start, in this order:
    1. the event's user override (single-reason event, `classificationBasis` marks the component user-set);
    2. the `reason_to_oee` mapping rule in force;
    3. the reason's `code_versions` snapshot in force.
    A code of another plant, or one without a tenant, books `unaccounted_classified` with the flag `reason_not_plant_code`.
  - **Computed basis:** only `idle` and `performance` change how a full stop is booked:
    - `idle` is an exclusion of kind `idle_stop` on the capacity ledger and in the KPIs, treated like `planned_stop` there. On the plan ledger (O2) the time stays eligible plan time, so the plan rate is not rescaled, and books a `schedule_exclusion` line with the stop as cause and the flag `exclusion:idle_stop`. The statement shows it as "Idle — no demand" (`idleNoDemand`, inside `grossAttributed`), so "why did we miss the plan?" keeps a cause;
    - `performance` follows the micro-stop path.
  - `none` is the column default, so it is also the value of every uncoded stop (`production-event.entity.ts:609-614`). `none` and `quality` keep availability; `quality` is flagged `oee_component_ignored`, and so is `none` when the stop was coded explicitly: it has a reason (`reasonCodeId` or reason weights) or a `classification_basis` entry for `oeeComponent` (O4). "No production loss" stays expressed by impact mode `none`. Treating `none` as "no loss" would silently drop uncoded stops. This deviates from 04 row 5.6's word "none".
- **D-P5-7 Plant total.**
  - `units.counts_in_plant_total`: new units default to on.
  - The migration turns a unit off when it feeds, through approved `feed` routes in force (transitively), a unit with an approved production profile. HDPE-TRAIN: Extruder1 and BAG1 on, POLY1 and DRY1 off.
  - A total over a scope sums only the scope's flagged units. A scope with one unit, or with no flagged unit, sums all its units. Every affected response states `plantTotal { countedUnitIds, leftOutUnitIds, basis, countedFeedsCounted }`: `basis` is `'flagged'`, or `'all_selected'` when the one-unit / no-flagged-unit rule fired; `countedFeedsCounted` lists the counted units of the scope that feed another counted unit through an approved `feed` route in force (the flag is not re-derived, e.g. when BAG1 later gets a profile), and the plant-total note warns about them (S-c).
  - Site loss uses the same flag as its boundary (F02: one rule). Alternate routes never make a unit upstream.
  - Downtime and reliability time totals keep summing every unit: stops are facts where they happen. P7 7.7 removes the cascade duplicates.
- **D-P5-8 Product filter.**
  - Line-based PLA reports (loss tree, loss value, bad actors) accept `productIds` and keep only the lines whose own slice (`slice_id`) is of those products, superseded or not: the slice resolver supersedes changed slices while results and approved lines keep pointing at them (`slice-resolver.service.ts:34-37`), T8.2.
  - Downtime durations and counts keep the documented whole-period rule. The rule now ignores superseded slices, and the response says `productFilterBasis: 'period'`. Product-exact downtime KPIs need slice-level breakdown cells (not in P5).
- **D-P5-9 Exclusion.**
  - The engine decides exclusion from the schedule spans only (no stale `periodExcluded` short-circuit).
  - P4's rebuild comparison key gains `is_excluded` / `exclusion_kind` (P4 B28).
  - A kept date (approved revision, adjustment or hold) gets its period flags synced in place. Its recompute opens a restatement proposal.
- **D-P5-10 Outputs.**
  - Output events are grouped by origin, and each origin feeds one candidate:
    - `pi`: PI connection, or legacy `source` / `imported` rows without a connection;
    - `mqtt`: MQTT connection;
    - `manual`.
  - Authority picks one candidate; the others are cross-checks.
  - The default mapping `GoodQty` → field `goodQuantity`, and the builder stores gross = good + scrap.
- **D-P5-11 Derates.**
  - A derate is a slowdown or a fractional downtime.
  - When Σ fractions in a segment is above 1, the cap follows `overlapAllocation`: under `first_out`, occurrences in order of their start each keep `min(fraction, 1 − Σ earlier)` (three 0.6 derates → 0.6 / 0.4 / 0); under `equal_share`, fractions are scaled proportionally. Flag `derate_capped` (T11.2).
  - `derateComponent: 'availability'` moves the equivalent seconds into KPI stopped time as well.
  - First-out inside flow propagation (F06) stays P7 7.7.
- **D-P5-12 Unknown time.**
  - New KPI runs store availability, performance, OEE, scheduled and controllable availability, onstream factor and MTBF exposure net of unknown state time: S′ = S − U and R′ = R − U, one availability for all of them (O3). U is the unknown state time over the KPI's non-excluded segments, clamped at 0 like `unknown-time-sql.ts`, so unknown time inside an excluded stop is not removed twice (T12.7). Those rows carry `cohort.unknownTimeExcluded = true` (not `unknownExcluded`, the report's seconds field, `report-sql.ts:146`).
  - A × P × Q = OEE is kept. P = ideal gross time ÷ R′ and OEE = ideal good time ÷ S′ rise when output was made during unknown time (P can pass 100 %), so whenever U > 0 both rows are `provisional` with reason `unknown_time_in_run` (O3). A period whose known scheduled time is 0 with U > 0 gets reason `no_known_time`.
  - Report SQL subtracts U only from rows without that marker (runs before P5). For those rows it also subtracts U from `availability` (numerator and denominator), `performance` (denominator) and `oee` (denominator), and the OEE report asks for the adjustment, so a window across the P5 deploy has one basis (S-d).
  - Derived starvation enters the OEE time terms and the ledgers. Downtime-analysis durations and counts, MTBF / MTTR and scheduled / controllable availability keep the recorded stops only until P7 7.7 (O5), so a Pareto still adds up to its total and every second drills to a stop.
  - Approved runs keep their stored rows until restated (decision 3).
- **D-P5-13 Samples and late data.**
  - Every signal candidate comes from a per-slice summary (P3 3.8b). A fresh summary is computed from keyset pages of `PERIOD_SAMPLE_PAGE_SIZE` (default 10 000; it replaces `PERIOD_SAMPLE_CAP`). Each page is a sub-window cut at sample instants, so sums are exact.
  - The late-data window is `source_authority.lateDataWindowDays` of the unit's `output`, product-null version in force (default 45, 1–400; a unit without an approved version uses 45). It replaces env `ACTUALS_RECHECK_DAYS` (default 7), so the sweep now looks up to 45 days back instead of 7 (S-e). Reconciled periods inside it recompute, and an approved revision gets a proposal.
- **D-P5-14 Partial reason split.**
  - Only the gateway (`CONNECTOR_ACTOR`) may save reason weights that sum to less than 1. The writer is checked on save: people save through `normaliseReasonWeights`, which keeps refusing Σ ≠ 100 % (`REASON_WEIGHTS_SUM`). Stored weights carry no writer, so the read side (`storedReasonWeights`, `isWeighted`, `declared-lines.ts`) accepts any stored list with ≥ 1 entry and Σ ≤ 1 and uses it before `reasonCodeId` (T14.1). Shares of unknown codes join the uncoded remainder.
  - The partial prefill leaves `reason_code_id` null. The event stays `uncoded`, and the declared coding gate counts it as uncoded: `domain/reconciliation/declared-coding-gate.ts` with counts from `reconciliation/declared-events.ts` (coded = `reason_code_id IS NOT NULL`), so `LOSS_EVENT_UNCODED` is raised and its shortfall stays out of the coded share (T14.3).
  - The ledger books shortfall × weight per reason, with no remainder absorption. Unaccounted holds the rest.
  - A person saves only complete splits (100 %).
  - The event view gets `uncodedShare`, computed on the server.

| 04 row | Task here | Executes |
|---|---|---|
| — | 5.0 start check + read-only facts | 1st |
| 5.1 | 5.1 transition loss (P01) | 2nd |
| 5.4 | 5.4 units of measure (P04, P05); type split of `accounting.types.ts` | 3rd |
| 5.2 | 5.2 plan overlap per unit (P02) | 4th |
| 5.3 | 5.3a grade catalogue (F1) · 5.3b running product from evidence (P03, P4 B29) | 5th, 6th |
| 5.5 | 5.5 declared component as of event start (D02) | 7th |
| 5.6 | 5.6 computed basis honours the component (D03) | 8th |
| 5.11 | 5.11 first-out by occurrence start, derates (D01, D06, D07) | 9th |
| 5.12 | 5.12 overrun, unknown time, starvation (D04, D08, D09) | 10th |
| 5.9 | 5.9 exclusion follows the calendar (T04, P4 B28) | 11th |
| 5.10 | 5.10 outputs once, `GoodQty` (I04, I05) | 12th |
| 5.13 | 5.13a paged signal summaries (I08) · 5.13b late-data window (I12) | 13th, 14th |
| 5.14 | 5.14 partial reason split prefill (decision 15) | 15th |
| 5.7 | 5.7a plant-total flag and report totals (F01) · 5.7b value, bad actors, close, site loss, UI (F01, F02) | 16th, 17th |
| 5.8 | 5.8 product filter (F11) | 18th |
| — | 5.15 exit | last |

## Global Constraints

From `04_FIX_PLAN.md` (verbatim):

- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited.
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update`, regenerate `src/api/v2/schema.d.ts`.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: change backend DTOs and frontend payloads in the same task.
- Approved revisions are immutable. A fix that changes figures recalculates drafts only; approved days get a restatement proposal (decision 3).
- Integration tests run only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`). Seeding and full-plant e2e only after the owner says go. *(P5: never `npm run test:int`; see "Integration tests" below.)*
- Files ≤ 400 lines, functions ≤ 40 lines, no `any`, no `console.log`, no new dependency without asking.
- Tests per task (fixtures for maths, integration for SQL, Vitest for UI); lint + typecheck + the touched suites before a task is done; run tests in chunks, Vitest from `D:\`.
- Record each answered decision in `plans/DECISIONS.md`; refer to the product as Traverse Forge.

From the P0 + P1 plan (verbatim):

- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited; class `<Name><timestamp>`, file `<timestamp>-<Name>.ts`. New timestamps in this plan start at `1794800000000` (latest applied: `1794710000000-RuleRetireReason`).
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update` (backend) and `npm run api:types` (root) to regenerate `src/api/v2/schema.d.ts`; commit `openapi/v2.json` and `schema.d.ts` with the change.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: backend DTOs and frontend payloads change in the same task (see "Contract changes" below).
- Approved revisions are immutable; figure changes recalc drafts only; approved days get restatement proposals (decision 3).
- Integration tests only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`). The baseline uses a separate database `proact_baseline` on that container, never `proact_test` (the harness recreates its schema) and never `proact` on `proact-postgres`. Seeding, dumps and full-plant e2e only after the owner says go. *(P5: never `npm run test:int`; see "Integration tests" below.)*
- Files ≤ 400 lines, functions ≤ 40 lines, ≤ 4 parameters, no `any`, no `console.log`, named exports, kebab-case files, no new dependency.
- Tests per task (fixtures for maths, integration for SQL, Vitest for UI); lint + typecheck + the touched suites before a task is done; run tests in chunks; Vitest from `D:\` (uppercase drive). Backend lint without `--fix` for checks: `npx eslint "{src,test,scripts}/**/*.ts"`.
- Refer to the product as Traverse Forge. Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Instants on the wire: RFC 3339 with seconds and `Z` or `±HH:MM`. Dates on the wire: `YYYY-MM-DD` Gregorian, a real date. Storage: `timestamptz` UTC, half-open intervals.

Phase 5 values. Where the lists above give another phase's own values, these apply instead:

- **Branch and order.** P5 runs on the main lane `fix/foundation`, after the P4 exit (4.12), with P0–P4 merged. P6 may still be running in its worktree; see "Files shared with P6". Run `git add` only on the files a task names. Never run `eslint --fix` or prettier over a whole file listed there.
- **Migrations.**
  - P5 timestamps start at **`1795200000000`** (P1 `17948…`, P2 `17949…`, P3 `17950…`, P4 `17951…`, P6 `17953…`).
  - Never edit an applied migration.
  - Every migration runs in one transaction (`transaction: 'all'`, `run-migrations-on-boot.ts:22`). So never use `ALTER TYPE … ADD VALUE` and the new value in the same run: rebuild the enum with rename → create → `ALTER COLUMN … USING …::text::…` → drop, as in `src/database/policy-kind-enum.ts`. A `down` that removes a value first deletes or maps the rows using it.
  - Every index, CHECK, exclusion and FK is mirrored in its entity (`migrations.int-spec.ts` "no pending schema changes"). New tenant tables extend `TenantScopedEntity` with RLS and keys that start with `tenant_id` (MIGRATIONS.md rules 4, 4a).
  - A migration that touches a `production_periods` column recreates `current_production_periods` (P4 rule).
- **Integration tests.** In this plan "`INT <files>`" stands for this command, run from `server/pro-act-backend` against the running container (Jest paths or path patterns before `--selectProjects`):
  ```bash
  npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_p5_test npx jest <files> --selectProjects integration --runInBand
  ```
  Never run `npm run test:int` or `testdb:up` / `testdb:down`: `test:int` runs `docker compose up` first, which can recreate the tmpfs container and wipe every lane's database and `proact_baseline`. If the container is down, STOP and ask the controller; only the controller starts or recreates it.
- **Dev DB.** `proact` on `proact-postgres` is read-only in this phase, except Task 5.15 Step 6 after the owner's go. Never recalculate or seed it. Opening pages against it counts as a write until P6 6.3a has merged (some GETs seed policies), so it needs the same owner go (Task 5.15 Step 8).
- **Jest.** Paths go before the flag: `npx jest src/domain/accounting --selectProjects unit`; fixtures: `npx jest test/fixtures/<file> --selectProjects fixtures`.
- **Vitest** runs from `D:\HMI_Project_Usama\ProAct` (uppercase drive): `npx vitest run <path>`.
- **Test bodies.** No empty test bodies and no test that cannot fail. A body written here as `/* … */` is an outline of real assertions; the reviewer rejects a comment-only body. Shared helpers are imported, never copied: `test/support/source-scan.ts`, `test/support/dto-validation.ts` (`rejectedFields`), frontend `src/test/source-scan.ts` (`offenders`).
- **Config.** Every operational value comes from `src/config/app-config.ts`. Add no `process.env` / `envInt` read outside `src/config`, and keep `config-hygiene.spec.ts` green. Every tenant insert in specs names `week_start` and `weekend_days` (P1 1.6).
- **Oversized files.** These take only the lines a task names: `production-event.entity.ts` (747), `v2.module.ts`, `EventHub.tsx`, `PlanDashboard.tsx`, `RCAModule.tsx`. Near-limit files are split in the task that would push them over 400 lines:
  - `domain/accounting/accounting.types.ts` (400 at HEAD): Task 5.4;
  - `accounting/accounting-run.service.ts` (399; P4 moves `prepare` out): Task 5.12;
  - `periods/actuals-inputs.loader.ts` (390 at HEAD, plus P3 3.8b / 3.9 lines; 5.0 Step 3 measures it): Task 5.10 moves the output SQL out before any P5 line is added, then 5.13a moves the sample loading (X20);
  - `domain/actuals/period/output-distribution.ts` (367 at HEAD, plus P3's `sourceKind`): Task 5.10 moves the candidate filters into `output-candidates.ts` if `origin` would pass 400 (T10.3);
  - `domain/accounting/segmentation.ts` (245; edited in turn by 5.6, 5.11, 5.12, 5.9): each of those tasks re-checks ≤ 400 lines and functions ≤ 40 lines before it commits (X27).
- **Engine versions** (R10; controller standing rule, 30 Nov). Run reuse is keyed on these constants, so a missed bump hides a change from the baseline compare and leaves stale runs. Every task that changes accounting, KPI, valuation or actuals calculation logic bumps the matching constant in that task and adds one comment line naming its rule, in the style of the existing comments:
  - `ACCOUNTING_ENGINE_VERSION` (`src/domain/accounting/period-accounting.ts:29`, `2.9.0` at HEAD): 5.1, 5.3b, 5.4, 5.5, 5.6, 5.9, 5.11, 5.12, 5.14;
  - `KPI_ENGINE_VERSION` (`src/domain/kpi/period-kpis.ts:36`, `2.7.11`): 5.4, 5.6, 5.9, 5.11, 5.12;
  - `ACTUALS_ENGINE_VERSION` (`src/periods/actuals-runner.service.ts:28`, `2.4.4`): 5.3b, 5.10, 5.13a;
  - `VALUATION_ENGINE_VERSION` (`src/domain/valuation/valuation.types.ts:42`, `2.8.1`): no P5 task changes valuation logic (5.4 moves `normUom` with its rule unchanged). A task that finds it must change it bumps it too.
  - Each task's Step 3 names its bump; reviewers check it; Task 5.15 checks that the comments name every P5 rule change (T1.8).
- **Baseline compares (controller, 30 Nov).** Every phase-exit restore + export + compare runs the repeatable block in `server/pro-act-backend/scripts/foundation/BASELINE_RUNBOOK.md` (its `OUT` lies outside the repository, time facts sit next to `OUT`, it compares the committed `test/baseline/hdpe-2026-11-asis.json` against `$OUT`). Never write `test/baseline/hdpe-2026-11-asis.pN.json` or `docs/foundation/time-facts-2026-11-29.txt`; record the compare result plus the job-outcome counts (and the new runs' engine_version) in `08_PHASE_LOG.md`. Only P4 Task 4.11b writes a new committed baseline (`hdpe-2026-11.json`, the corrected one), and P5 compares against it when it exists.
- **UI tasks** load the `traverse-design-system` skill first. Use tokens only. Business numbers are never computed in the browser.

## Review Focus

1. **A plant on a stored `planned` transition version, between deploy and the second person's approval.**
   - Expected: the engine keeps today's numbers with the flag `transition_allowance_planned`, and `GET …/current` still answers `planned`.
   - A new `planned` post is 400 naming the field. A `loss` draft the author approves alone is 403 `SEPARATION_OF_DUTIES` (when P6 6.2 has merged; N3 revised: any author but a SuperAdmin, and reza is a manager_approver).
   - Pinned: Task 5.1 (`transition-loss.spec.ts`, `transition-allowance-policy.int-spec.ts`).
2. **A scope whose only units are off the plant total** (a user picks POLY1 alone, or POLY1 + DRY1).
   - Expected: the total is the sum of the selected units. It is never empty, never `0` and never `null`. `plantTotal.leftOutUnitIds` is `[]` and `plantTotal.basis` is `'all_selected'`, so nothing is hidden.
   - Pinned: Task 5.7a (`plant-total.spec.ts`, `plant-total.int-spec.ts`).
3. **A partial split where one code is unknown** (sample 2 with `PROC-SCREEN` not in the plant's tree).
   - Expected: FEED-STARVED 0.5 is prefilled, `uncodedShare` is 0.5, and the `unknown_code` quarantine is linked.
   - A later complete revision replaces the source-set prefill while no person has coded the event (N1). After a person codes, it opens `source_reason_changed` instead.
   - Pinned: Task 5.14 (`mqtt-gateway-partial-split.int-spec.ts`).
4. **A grade change that starts before the period** (HD5502 → TRAIN-B 05:00–07:00 Tehran on 3 Nov, across the 06:00 shift start).
   - Expected: the Night period of 2 Nov is cut at 05:00 (`01:30Z`). The Day period of 3 Nov starts on TRAIN-B, at 24 t/h on the capacity ledger, and its transition claims come from the same event.
   - Pinned: Task 5.3b (`slice-plan.spec.ts`).
5. **A counter rollover or a data gap exactly at a page boundary** of the paged summary.
   - Expected: the paged result equals the single-pass result, including its quantity, gap findings and coverage. A rollover is counted once.
   - Pinned: Task 5.13a (`paged-quantity.spec.ts`).

## Contract changes (OpenAPI) and payloads that ship together

`openapi/v2.json` components hold request DTOs only (no `*V2View`), so a response change gives no regeneration diff. For responses the hand-written frontend type file is the contract: each row names it, and the task changes it with the backend view (R1).

| Task | Route / DTO / view | Change | Frontend in the same task | Frontend type file |
|---|---|---|---|---|
| 5.1 | `POST /v2/transition-allowance-policies` `transitionAllowanceInPlan` | enum `['loss']` (400 for `planned`); views keep `'planned' \| 'loss'` (stored versions) | `transition-allowance-control.tsx` posts `loss` only | `src/api/v2/types/reliability.ts` (body type `'loss'`; `TransitionAllowanceOption` stays for views) |
| 5.1 | loss statement figures (period, day, total views) | + `transitionWithinStandard`, `transitionOverStandard` (`string`, fmtZero like `availability`); `transitionExcess` described as their sum | statement rows (two optional rows), `KIND_KEYS`, two CSV rows | `src/api/v2/types/loss-statement.ts` |
| 5.3a | `ProductV2View` + `family`, `spec`, `enabledAtPlant`; create / change DTO + `family?`, `spec?`; `GET /v2/products` query + `enabledOnly?: boolean` (query DTO, forbidNonWhitelisted); **new** `PUT` / `DELETE /v2/products/{id}/plant-enablement`; 422 `PRODUCT_NOT_ENABLED` on profile, plan, transition-standard, valuation-rate writes | additive + new | product form fields, enable toggle, pickers send `enabledOnly=true`, error messages, `payload-contract.test.ts` case | `src/features/master-data/api/master-data-types.ts` (`MasterProductView`) |
| 5.3b | `period_product_slices.source` | DB enum + `evidence_transition`, `evidence_declared`; no v2 view exposes `source`, so no OpenAPI or response change | none (no reader) | none |
| 5.4 | `DeclaredFiguresDto.uom` | required (400 when missing), `@Length(1, 50)` | declared-figures form always sends `uom` | `src/api/v2/types/events.ts:60` (`DeclaredFigures.uom: string \| null` for stored figures) |
| 5.6 | loss statement figures | + `idleNoDemand` (`string`, fmtZero: plan-ledger `schedule_exclusion` lines of idle stops, O2), inside `grossAttributed` | optional row "Idle — no demand", `KIND_KEYS`, CSV row | `src/api/v2/types/loss-statement.ts` |
| 5.7a | `UnitV2CreateDto` / `UnitV2ChangeDto` + `countsInPlantTotal?: boolean`; `UnitV2View.countsInPlantTotal`; statement total, PLA waterfall, loss tree, reconciliation trend, OEE report + `plantTotal: PlantTotalV2View` (`countedUnitIds`, `leftOutUnitIds`, `basis`, `countedFeedsCounted`) | additive | none (UI in 5.7b) | `master-data-types.ts` (`MasterUnitView`), `loss-statement.ts`, `pla-analytics.ts`, `period-overview.ts` (waterfall), `reports.ts` (OEE) |
| 5.7b | loss value, bad actors, monthly scorecard + `plantTotal`; `GET /v2/reports/site-loss` boundary = flag | additive / semantics | unit form checkbox; plant-total note | `period-overview.ts` (loss value), `bad-actors.ts`, `ops-reports.ts` (scorecard); site loss has no frontend reader |
| 5.8 | loss tree, loss value, bad actors query + `productIds?: string[]`; downtime report / bundle views + `productFilterBasis: 'period' \| null` | additive | PLA product filter; downtime note | `reports.ts` (downtime report and bundle views) |
| 5.13b | source-authority version DTO / view + `lateDataWindowDays?: number` (1–400, default 45; not in the schema's `required`) | additive | source-authority form field | `src/api/v2/types/source-authority.ts` |
| 5.14 | `ProductionEventV2View` + `uncodedShare: string \| null` | additive | reason-split section "Uncoded share" row | `src/api/v2/types/events.ts` (`ProductionEventView`) |

## Files shared with P6 (and P4 files P5 edits)

P6 runs in parallel on `fix/foundation-p6-config` (lane D). Migrations never clash (P5 `17952…`, P6 `17953…`). Owner of each shared edit:

| File | P6 task | P5 task | Rule |
|---|---|---|---|
| `openapi/v2.json`, `src/api/v2/schema.d.ts` | many | many | never hand-merge; take either side, regenerate |
| `src/api/v2/payload-contract.test.ts`, `src/v2/v2.module.ts` | 6.1–6.7 | 5.3a, 5.4 | add own cases / registration lines only; keep both |
| `src/periods/engine-policy-bodies.ts` | 6.4a (four removed fields: type, parser, default) | 5.1 (the `transitionAllowanceInPlan` default line `:78` only) | P5 owns that default line (P6 plan row) |
| `src/v2/reliability/transition-allowance-v2.dto.ts`, `transition-allowance-v2.service.ts`, `src/v2/reliability/oee-policy-versions.service.ts` | 6.2 (writes become drafts; approval at `/v2/policy-versions/{id}/approve`) | 5.1 (DTO enum only) | P6 owns the draft and approval mechanism; P5 edits only `@IsIn` and its description |
| `src/periods/policy-bodies.ts`, `contracts/policies/source_authority.schema.json`, `contracts/policies/defaults/source_authority.default.json`, `src/v2/source-authority/source-authority-v2.dto.ts`, `source-authority-v2.service.ts` | 6.4d (`cadenceSeconds` removed), 6.3a (`current()` one-function rule) | 5.13b (`lateDataWindowDays` key) | each removes or adds its own key; keep both; P6's `current()` rule wins in the service |
| `src/product/product.entity.ts`, `src/v2/products/*`, frontend `src/features/master-data/products/*`, `src/features/master-data/api/master-data-types.ts` | 6.4c (removes `uom`, `legacyStandardCost`, `standard_rate`) | 5.3a (adds `family`, `spec`, enablement) | each its own fields; keep both |
| `src/unit/unit.entity.ts`, `src/v2/units/unit-v2.dto.ts`, `unit-v2.view.ts`, `units-v2-commands.service.ts`, frontend `src/features/master-data/units/unit-form*.ts(x)`, `unit-columns.tsx` | 6.4c (removes `capacity`, `unit_of_measure`, `ideal_cycle_time`) | 5.7a / 5.7b (adds `counts_in_plant_total`) | each its own fields; keep both |
| `src/code-library/code-defaults.service.ts`, `code-mapping-rule.entity.ts` | 6.5 (removes kind `impact_to_valuation`), 6.4d (`oee_codes`) | 5.5 (reads `reason_to_oee` and version snapshots) | P5 adds a bulk as-of reader in a new file and leaves these two files alone |
| `src/domain/plans/slice-assignment.ts`, `src/plans/plan-inputs.loader.ts` | 6.6 (`validateSlices(slices, capacityModels)`) | — (5.2 edits only `plan-approval.service.ts`) | no overlap; 5.2 calls nothing P6 changes |
| `.env.example`, `docker-compose.yml` `x-backend-env` (`src/config/schema/calendar.config.ts` is P5's only: P6 puts `NOTIFY_LOOKBACK_DAYS` in `jobs.config.ts`) | 6.6 (`NOTIFY_LOOKBACK_DAYS`) | 5.13a / 5.13b (key replaced / removed) | each its own keys; keep both (X7) |
| `deploy/analysis/env-vars.md` | 6.6 (`:79`) | 5.13b (`:78`, `ACTUALS_RECHECK_DAYS` and its `7` removed) | owner P6; P5 edits only row `:78` (X7) |
| `scripts/marun-train/train-catalog-setup.ts` | 6.4d (`:119`) | 5.1 (`TRANSITION_ALLOWANCE` constant `:30-34`) | each its own lines |
| `scripts/marun-train/step-policies.ts` (`ensureTransitionAllowance`) | 6.2 (approval step after each write) | — (5.1 changes only the `TRANSITION_ALLOWANCE` constant it posts) | owner P6, which owns the approval call; the HDPE approver is maryam, not admin: an approval by a second manager_approver is what proves the separation of duties (X4) |
| `src/features/master-data/reliability/policy/transition-allowance-control.tsx` | 6.2 (draft / approval flow, "Sent for approval") | 5.1 (choice list and the stored-value label) | owner P6; P5 edits only the choice list and the label; keep both (X2) |
| `test/integration/transition-allowance-policy.int-spec.ts` | 6.2 / 6.3a (world approves first; a second user approves each write) | 5.1 (400 / 201 / `current` / 403 cases) | owner P6; P5 adds its own cases only; keep both (X3) |
| `contracts/policies/defaults/oee_policy.default.json` (repo root) | 6.4a (four removed keys and their `notes` sentences) | 5.1 (`transitionAllowanceInPlan` value `:18` and its `notes` sentence) | owner P6; P5 owns only that key and sentence (X5) |
| `src/periods/policy-bodies.spec.ts` | 6.4d | 5.1 (`:87` expectation), 5.13b (`lateDataWindowDays` cases) | owner P6; P5 adds or changes only its own cases (X5) |
| `src/periods/engine-policy-bodies.spec.ts` (P6 creates it) | 6.4a | 5.1 (the `transitionAllowanceInPlan` default expectation, if the spec asserts it) | owner P6 (X5) |
| `test/fixtures/policies.spec.ts` | 6.4a (default equality) | — (no transition key there today; touched only if the default check fails) | owner P6 (X5) |
| `src/common/security/route-guard-inventory.spec.ts` | 6.1a | 5.3a (the two enablement routes) | owner P6; add own entries; keep both (X9) |
| `src/features/ux-kit/errors/messages-accounting.ts` | 6.1a | 5.3a (`PRODUCT_NOT_ENABLED`, `PRODUCT_IN_USE`, `PRODUCT_IS_PLANT_PRODUCT`) | owner P6; add own entries; keep both (X9) |
| `test/integration/support/plant-rules.ts` (`approvedPlantRules`) | 6.3a (creates it; the shared builders `seedPlant`, `seedAdminWorld`, `seedEventWorld` call it by default) | P5 integration worlds that build their own tenant and calculate | the lane merging second adds `approvedPlantRules(world)` to the other's new specs whose world builds its own tenant; worlds on the shared builders need nothing (P4 B24 rule, X10) |
| `docs/foundation/07_BUILD_CHECKLIST.md`, `08_PHASE_LOG.md`, `plans/DECISIONS.md` | 6.8 | 5.15 | each its own section |

P4 files P5 edits after P4 has merged (no parallel conflict):
- `src/accounting/plan-targets.loader.ts` (4.9; 5.3b);
- `src/periods/period-rebuild.service.ts` (4.5; 5.9);
- the file that holds `engineInput` after P4 (at HEAD `accounting/accounting-run.service.ts:343`; P4 names `run-preparation.ts` (4.2b) and `accounting-inputs.loader.ts`); 5.0 Step 3 records which, and 5.12 edits that file (T12.6);
- the declared matching files (4.6; read only);
- `test/fixtures/cadence/hdpe-cadence.ts` (imported, not edited).

At merge, record `git diff --name-only $(git merge-base fix/foundation HEAD) HEAD` ∩ the P6 branch in the phase log.

## Dependencies on earlier phases

Used as their plans define them (not redefined here):
- **P0:** `appConfig()`, `export-baseline.ts` / `compare-baseline.ts`, `BASELINE_RUNBOOK.md`, `test/support/source-scan.ts`.
- **P1:** `loadPlantClock`, `PlantClock`, SQL `plant_operational_date`, `@IsInstant()` / `@IsOperationalDate()`, `rejectedFields`, `test/fixtures/time/hdpe-clock.ts`.
- **P2:** `REPORTING_CURRENCY`, `test/fixtures/valuation/hdpe-usd.ts`, valuation arrays with one USD entry.
- **P3:**
  - `production_events.source_connection_id` (P3-2);
  - the `event_revisions.source_facts` keys `productCode` and `reasonSplit`;
  - `GatewayCodeResolver.product` / `.reason`, `reasonWeightsOf` and `PlaDeclaredHandler`;
  - `PeriodOutputEvent.sourceKind` and `manualCandidate` (3.9);
  - `period_signal_summaries`, `StoredSignalSummary`, `SignalInput.summary` and `signalCandidateOf` (3.8b);
  - `CONNECTOR_ACTOR`; `GatewayWorld`, `test/fixtures/mqtt/gateway.ts` and samples 1–11.
- **P4:**
  - the `production_date` / `shift_name` columns;
  - `current_production_periods`, `PeriodGrain`, `CadenceRow`, `loadCadenceRows`, `unitLossBasis` / `runLossBasis`;
  - `calculation_runs.loss_basis`;
  - `declaredMatch`, `matchedPeriodOf`;
  - `PeriodRebuildService.rebuildDays`, `dayBlockers`, `lockPeriod`;
  - `loadSliceTargets` with the product filter (4.9);
  - `cadence-world.ts` (`approvedCadence`, `approvePeriodOn`), `test/fixtures/cadence/hdpe-cadence.ts`;
  - the corrected baseline `test/baseline/hdpe-2026-11.json` (4.11b).

Not provided by those plans, built or decided here:
1. **The resolved product id of a PLA message.** P3 stores only the delivered code (`productCode` fact) and a linked `unknown_product` quarantine. Task 5.3b resolves the code among the plant's visible products (5.3a) when it builds slices.
2. **Weights for a partial split.** P3's `reasonWeightsOf` returns `{ kind: 'partial' }` with no weights (P3-6). Task 5.14 widens the return type and the handler's partial branch.
3. **An occurrence start column.** No plan adds one. Task 5.11 takes occurrence starts from `PeriodAccountingInput.occurrences` (`kpi-inputs.loader.ts:43-48`), else from the earliest start of the occurrence's events in the input. `OCCURRENCES_SQL` skips `impact_mode IN ('none','fractional')`, so a fractional derate's start always falls back to its in-window events: a derate split before the window ranks by its in-window start. Noted, not widened in P5 (T11.3).
4. **The rebuild comparison key (P4 B28) and the target clip to the slice window (P4 B29).** P4 left both to P5 explicitly (Tasks 5.9, 5.3b).
5. **P6 6.2's draft approval for `oee_policy`** (needed by 5.1's HDPE step: N5, reza drafts and maryam approves). If P6 has not merged when 5.1 runs, Step 7 is deferred to Task 5.15 Step 6. If P6 still has not merged then, STOP and ask the owner.
6. **P4's exit compare.** It lives in P4's phase-log entry, not in a committed file (no `hdpe-2026-11-asis.pN.json`, Global Constraints "Baseline compares"). Task 5.15 compares against the committed `hdpe-2026-11-asis.json` and explains P1–P4 diffs from their phase-log entries; the corrected `hdpe-2026-11.json` (P4 4.11b) is the reference for the seeded-weeks compare when it exists.
7. **P0's `PERIOD_SAMPLE_CAP` and `ACTUALS_RECHECK_DAYS`.** They are replaced by `PERIOD_SAMPLE_PAGE_SIZE` (5.13a) and `lateDataWindowDays` (5.13b).

## Faults re-verified at HEAD `6734965f` (paths under `server/pro-act-backend/src/`)

P1–P4 move some of these lines. Task 5.0 Step 3 re-checks each row at the P5 start HEAD and records the new line numbers.

| ID | Evidence | Task |
|---|---|---|
| P01 | `periods/engine-policy-bodies.ts:78` default `'planned'`; `domain/plans/target-rules.ts:33-34` time-basis target = full capacity, no transition deduction anywhere in `domain/plans`, `plans/`; `domain/accounting/plan-ledger.ts:159-171,217` drop `transition_allowance` lines under `planned` → the allowance lands in the residual | 5.1 |
| P02 | `plans/plan-approval.service.ts:188-228` (`:208` `s.productId IN`, `:223`); DB `EX_plan_product_slices_approved_no_overlap` per product (`1792361600000-PlanVersions.ts:206-207`) | 5.2 |
| P03 | `periods/slice-plan.ts:55-91` `planSlices` takes no evidence; `periods/slice-resolver.service.ts:192-197` `normal` profiles only; `periods/period-actuals.compute.ts:63-65,84,93,196` other-product lots, signals, report lines, outputs dropped without a finding; `production_events` has only `from_product_id` / `to_product_id` | 5.3b |
| F1 | `product/product.entity.ts` no family / grade fields; org products (`tenant_id NULL`) visible to every plant (`v2/products/products-v2.service.ts:83-103`), no per-plant enablement | 5.3a |
| P04 | `accounting/transition-standards.loader.ts:7-13` never selects `offgrade_uom`; `accounting/loss-event-rows.ts:49` no `quantity_uom`; `domain/accounting/transition-split.ts:68-77` divides with no unit check | 5.4 |
| P05 | `domain/events/declared-figures.ts:26,79` default `'t'`; `domain/accounting/declared-ledger.ts:121-124` strict `!==`; same in `domain/accounting/ledger-common.ts:209`, `claim-pooling.ts:48`, `domain/kpi/reconciled-terms.ts:90`; `'t'` defaults also in `intake/adapters/mqtt/handlers/pla-declared-figures.ts:8,87`, `intake/adapters/mqtt/profiles/feeds.decoder.ts:111` (P3 3.2 / 3.10 may remove it), DTO `v2/production-events/declared-figures.dto.ts:90-95`; four duplicate normalisers (`slice-actuals.ts:148`, `quality-classes.ts:63`, `domain/valuation/rate-pieces.ts:22`, `profiles/valuation-rates.service.ts:271`) | 5.4 |
| D02 | `accounting/reason-components.loader.ts:14-15` reads the live `default_oee_component`, accepts `tenant_id IS NULL`; consumer `domain/accounting/declared-lines.ts:69-70` | 5.5 |
| D03 | `domain/accounting/segmentation.ts:55-60` `isStoppingDowntime` reads `impactMode` only; `time-lines.ts:133` every stop → availability | 5.6 |
| D01 | `domain/accounting/cause-allocator.ts:8-13,35-39` first-out ranks the earliest *active* event; a split child starts at the split time (`event-operations/split-command.ts:27-31`) | 5.11 |
| D06 | `domain/accounting/ledger-common.ts:286` `isDerate` = slowdown only; no KPI reader of `derateComponent` | 5.11 |
| D07 | `domain/accounting/claims.ts:75-82` derate fractions summed without a cap | 5.11 |
| D04 | `domain/kpi/downtime-allocation.ts:19-21,34-36,74` cuts at `plannedEnd`, overrun unplanned; `segmentation.ts:91-93,128-170` never cuts at `plannedEnd`, excludes the whole stop | 5.12 |
| D08 | `domain/kpi/state-kpis.ts:33-37` unknown stays in S; `operational-oee.ts:28-41` no unknown input; `v2/reports/unknown-time-sql.ts:16-31` removes U from four metrics but not OEE | 5.12 |
| D09 | `domain/accounting/period-accounting.ts:72-73,81-84` starvation derived inside the ledger; `accounting/accounting-run.service.ts:198-199,280` KPIs get the input before starvation | 5.12 |
| T04 | `periods/period-materializer.service.ts:49-56` copies `is_excluded` once; `domain/accounting/segmentation.ts:162` reads `input.periodExcluded` first; `accounting/accounting-run.service.ts:350-351` | 5.9 |
| I04 | `periods/actuals-inputs.loader.ts:38-44` no origin column; `domain/actuals/period/output-distribution.ts:84,342-353` one `pi_output_ef` bucket, identity-only de-dup | 5.10 |
| I05 | `attribute-mapping/event-field-catalog.ts:184-185` `GoodQty` → `quantity`; `output-distribution.ts:16-18` and `slice-actuals.ts:46-49` treat `quantity` as gross | 5.10 |
| I08 | `periods/actuals-inputs.loader.ts:287,294,296` cap; `periods/period-actuals.compute.ts:155` `too_many_samples` → no quantity; key `config/schema/calendar.config.ts:39-43` | 5.13a |
| I12 | `periods/period-sweep.job.ts:104` skips `reconciled`; `:106` window `ACTUALS_RECHECK_DAYS` (env, `calendar.config.ts:32`) | 5.13b |
| F01 | `v2/reports/report-scope.ts:78-79` scope = every unit; `v2/loss-statement/statement-sum.ts:47-62`; `v2/pla-reports/loss-tree-report.ts:157-211`; `v2/reports/loss-value-report.ts:107-130`; `v2/reports/bad-actor-sql.ts:26-42`; `v2/reports/oee-report.ts:40-60`; `reconciliation-trend.ts:59-67`; `v2/ops-reports/monthly-scorecard.ts:81-89`; `close/month-prerequisites.ts:251-269` | 5.7a, 5.7b |
| F02 | `v2/plant-model/site-loss-v2.service.ts:31-34` no `route_role` predicate; `domain/accounting/site-consolidation.ts:66` | 5.7b |
| F11 | `v2/reports/report-sql.ts:36-39` keeps whole periods and ignores `superseded_at`; line reports have no product filter | 5.8 |
| dec. 15 | `domain/accounting/declared-lines.ts:56-66` last share absorbs the remainder; `domain/events/reason-weights.ts:163,231-245,307` Σ = 1 enforced, ≥ 2 entries | 5.14 |

## Shared test fixture (created in Task 5.1, extended by 5.6, 5.11, 5.12)

`server/pro-act-backend/test/fixtures/support/hdpe-engine.ts` (not a spec). It builds engine inputs for the HDPE Day shift of 3 Nov, so later specs never retype instants or rates:

```ts
/** F8: Day shift 3 Nov = 02:30Z–14:30Z; HD5502 28 t/h, TRAIN-B 24 t/h; plan 336 t. */
export const HD5502 = 'p-hd5502';
export const TRAIN_B = 'p-train-b';
export function tehran(hhmm: string, date = '2026-11-03'): Date;   // UTC+03:30, no DST: '08:00' → 2026-11-03T04:30:00Z
export function hdpeShift(over?: { good?: string; target?: string; policy?: Partial<EnginePolicy>;
  events?: LossEvent[]; occurrences?: PeriodAccountingInput['occurrences'];
  flow?: PeriodAccountingInput['flow'] }): PeriodAccountingInput;   // one HD5502 slice (uom 't'), planning = sustained = 28 t/h
// good: default null = no actuals (time lines unaffected, flag actuals_missing, no residual); when given, gross = good, uom 't' (T1.7)
// flow: added by 5.12 (the D09 starvation case); absent = no flow map
export function stop(id: string, from: string, to: string, over?: Partial<LossEvent>): LossEvent;  // downtime, full_stop, unplanned, availability, occurrenceId = id
export function derate(id: string, from: string, to: string, fraction: string, over?: Partial<LossEvent>): LossEvent;  // slowdown, fractional
export function gradeChange(id: string, from: string, to: string, over?: Partial<LossEvent>): LossEvent;  // HD5502 → TRAIN-B, quantity '0'
export function sumKind(result: PeriodAccounting, ledger: 'plan' | 'capacity', kind: LossKind): string;  // 8 dp, '0.00000000' when none
export function residualOf(result: PeriodAccounting, ledger: 'plan' | 'capacity'): string;           // the ledger's unaccounted residual, 8 dp
export function flagsOf(result: PeriodAccounting, ledger: 'plan' | 'capacity'): string[];            // period + line flags of that ledger
export const DAY_WIN: BoundedInterval;                                                                // the Day shift window
export const AS_OF: Date;                                                                             // 2026-11-04T00:00:00Z (closed period)
export function kpiInput(accounting: PeriodAccountingInput, options?: { unknown?: [string, string] }): PeriodKpiInput;  // optional unknown-state span, Tehran HH:MM
export function kpiValue(drafts: readonly KpiDraft[], metric: KpiMetric): string | null;            // period-level row, 8 dp
export function kpiTerms(input: PeriodAccountingInput, metric: KpiMetric): { numerator: string; denominator: string };  // period-level terms, integers as strings
```

Other helpers in the snippets below (`linesOf`, `availabilityByClass`, `performanceByEvent`, `secondsByOccurrence`, `lineQuantityByOccurrence`, `figuresOf`, `declared`, `slice`, `splitAtTen`, `NIGHT_2NOV`) are local to their spec. A local `linesOf(r, ledger)` returns the engine's line drafts (`kind`, `quantity` as an 8 dp string, `cause`, `flags`). `src/**` unit specs may import this fixture.

---

### Task 5.0: Start check and read-only accounting facts

**Files:**
- Create: `server/pro-act-backend/scripts/foundation/accounting-facts.sql` (SELECT only)
- Modify: `docs/foundation/08_PHASE_LOG.md` (section "Phase 5 — start (5.0)")

- [ ] **Step 1: Earlier phases landed.**
  - `git log --oneline fix/foundation | grep -ciE "phase [1-4] exit|\((1\.9|2\.10|3\.11|4\.12)\)"` gives at least 4. A squash-merged lane counts its squash subject.
  - These files exist: `src/periods/period-rebuild.service.ts`, `src/cadence/unit-cadence.loader.ts`, `src/periods/period-signal-summaries.ts`, `src/domain/actuals/period/manual-candidate.ts`, `src/intake/adapters/mqtt/gateway/handlers/reason-split.ts`, `test/baseline/hdpe-2026-11.json`.
  - Otherwise STOP and report.
  - Record whether P6 has merged (`git log --oneline fix/foundation | grep -E "\((6\.2|6\.3a|6\.4c|6\.8)\)"`). The answer sets the 5.1 Step 7 path and whether new specs whose world builds its own tenant call `approvedPlantRules` (worlds on the shared builders get it by default, X10).
- [ ] **Step 2:** run `npm ci --legacy-peer-deps` at the root and in `server/pro-act-backend`.
- [ ] **Step 3: Re-verify the faults.** Re-read each file:line of the table above at this HEAD. Record moved lines, and any fault already fixed, in the phase log. A fixed fault drops its task step and says so. Also record:
  - where `engineInput` lives after P4 (`accounting-run.service.ts`, `run-preparation.ts` or `accounting-inputs.loader.ts`): 5.12 edits that file (T12.6);
  - the line counts of `periods/actuals-inputs.loader.ts` and `domain/actuals/period/output-distribution.ts` after P3 (X20, T10.3);
  - the four engine version constants and their values (Global Constraints, "Engine versions").
- [ ] **Step 4: Start delta.** Run each chunk and record verbatim, under "P5 start", every failure not already in the green-start list or the P1–P4 deltas:
  - `npx jest src/domain/accounting src/domain/kpi src/domain/actuals --selectProjects unit`
  - `npx jest src/accounting src/periods src/plans src/profiles src/product src/v2/reports src/v2/pla-reports src/v2/loss-statement --selectProjects unit`
  - `npx jest --selectProjects fixtures`
  - `INT` in chunks of three or four (Jest path patterns under `test/integration/`): `declared-*`, `grade-transitions`, `transition-*`, `plans-api`, `period-plan-link`, `loss-statement`, `pla-reports`, `bad-actor-report`, `kpi-results`, `kpi-reports-scope`, `periods-actuals`, `period-settle-recompute`, `reconciliation-late-corrections`, `plant-flow`, `maintenance-overrun`, `downtime-unknown-time`, `units-api`, `weighted-reasons`, `migrations`
  - `npx vitest run src/features/plan-dashboard src/features/pla-analytics src/features/event-hub src/features/master-data`
- [ ] **Step 5: Write `accounting-facts.sql`.** One SELECT per item:
  - (a) Every `oee_policy` row with `body->>'transitionAllowanceInPlan'`, scope, version and approval, per tenant.
  - (b) Pairs of approved `sequential` plan slices of one scenario and unit whose windows overlap (rows the 5.2 constraint would refuse).
  - (c) Organisation products (`tenant_id IS NULL`) referenced per plant by profiles, plan slices, transition standards, valuation rates and grade-transition events.
  - (d) Per tenant, units with an approved profile, and the approved `feed` routes in force (the 5.7a backfill input).
  - (e) Events with `declared_figures` whose `uom` is missing or not `t`, and distinct `quantity_uom` / `offgrade_uom` values.
  - (f) Stops by `oee_component` and `coding_state` per unit.
  - (g) Per unit, segments with more than one active slowdown or fractional stop (Σ fraction > 1).
  - (h) Events whose stored `reason_weights` sum differs from 1.
  - (i) Signals with more than 50 000 samples in one period.
  - (j) Counts of `period_product_slices` rows with `quantity_uom IS NULL` and of `actuals_results` rows with `uom IS NULL`, per unit (sizes 5.4's null-tolerant sites, T0.2).
  - (k) Stops whose `oee_component = 'none'` and that have a non-null `reason_code_id`, reason weights or a `classification_basis ? 'oeeComponent'` entry, per unit (the stops 5.6 flags `oee_component_ignored`, O4).
- [ ] **Step 6: Run read-only** from `server/pro-act-backend`:
  ```bash
  docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres psql -U postgres -d proact -v ON_ERROR_STOP=1 < scripts/foundation/accounting-facts.sql > ../../docs/foundation/accounting-facts-2026-11-29.txt
  ```
  If the container is down, ask the owner before starting it. If (b) is not empty, STOP: 5.2's constraint would fail on that data, so the owner decides which plan to retire.
- [ ] **Step 7: Commit** `git add server/pro-act-backend/scripts/foundation/accounting-facts.sql docs/foundation/accounting-facts-2026-11-29.txt docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p5): start delta and read-only accounting facts (5.0)"`.

### Task 5.1: Transition time is a loss against the plan (P01, decision 20 / F5)

**Files:**
- Create: `server/pro-act-backend/test/fixtures/support/hdpe-engine.ts` (shared fixture above), `test/fixtures/transition-loss.spec.ts`
- Modify: `src/periods/engine-policy-bodies.ts` (`:78` only: `transitionAllowanceInPlan: 'loss'`), `src/domain/accounting/period-accounting.ts` (engine version)
- Modify (T1.1; shared with P6 6.4a, owner P6, P5 owns only this key and sentence): `contracts/policies/defaults/oee_policy.default.json` at the repo root (`body.transitionAllowanceInPlan` `"loss"` at `:18`; in `notes` the sentence "transitionAllowanceInPlan planned (LA-08, …) … plan-ledger loss." becomes "transitionAllowanceInPlan loss (owner decision 20, 2026-11-29): grade changes follow market demand and are not in the plan, so standard transition time is a plan-ledger loss, split within / over standard."); `contracts/policies/oee_policy.schema.json:54` (the description's last clause "new versions default to planned" becomes "new versions accept only loss; planned stays on stored versions"); `src/periods/policy-bodies.spec.ts:87` (expects `'loss'`; `:65` keeps the TS default equal to the JSON)
- Modify: `src/v2/reliability/transition-allowance-v2.dto.ts` (`@IsIn(['loss'])`, description "Grade changes are not scheduled in the plan (decision 20): transition time is a loss against the plan; `planned` is kept only on stored versions")
- Modify: `src/v2/loss-statement/loss-statement.ts` (`STATEMENT_FIGURES` + `transitionWithinStandard` = Σ `transition_allowance`, `transitionOverStandard` = Σ `transition_excess`; `transitionExcess` = their sum, as today; `LossStatementView` gets both as `string` through `fmtZero`, like `availability`), `statement-sum.ts` (adds the two keys), `loss-statement.spec.ts`
- Modify (frontend; T1.2, T1.5):
  - `src/features/plan-dashboard/model/loss-accounting-statement.ts` and its row list: the optional "Transition loss" row becomes two optional rows, "Transition loss — within standard" and "Transition loss — over standard"; ⓘ text "Grade-change time and off-grade within the approved standard" / "… beyond the approved standard".
  - `src/api/v2/types/loss-statement.ts:15` (`transitionWithinStandard: string`, `transitionOverStandard: string`); `src/features/pla-analytics/model/statement-total.ts:17` and `src/features/plan-dashboard/model/statement-help.ts:8` (`KIND_KEYS`: `transitionExcess` swapped for the two keys); `src/features/pla-analytics/model/statement-page.ts:51` (`CSV_FIGURES`: the two rows replace "Transition loss").
  - `src/api/v2/types/reliability.ts:28`: `TransitionAllowanceOption` stays `'planned' | 'loss'` for views (stored versions); the write body type is `{ unitId?: string; transitionAllowanceInPlan: 'loss' }`.
  - `src/features/master-data/reliability/policy/transition-allowance-control.tsx` (shared with P6 6.2, owner P6; P5 edits only the choice list and the label): no `planned` choice; `:33-35` starts the choice at `loss` and posts `loss` only, never the stored value; the read-only stored value shows "Deducted in the plan (old setting)".
  - Tests: `page51-stop-policy.test.tsx:22`, `stop-policy-page.test.tsx:19` (same folder; fixtures with `planned` stay as stored views, posts expect `loss`), and the statement tests.
- Modify: `scripts/marun-train/train-catalog-setup.ts:30-34` (`TRANSITION_ALLOWANCE = { transitionAllowanceInPlan: 'loss', notes: 'Grade changes follow market demand and are not in the plan (owner decision 20): every grade change is transition loss, split within / over standard' }`), `scripts/marun-train/verify-checks-flow.ts:72-82`. `scripts/marun-train/step-policies.ts` is not edited here: P6 6.2 owns its approval call, with maryam as the HDPE approver (X4).
- Create: `scripts/foundation/p5-hdpe-transition-loss.ts` (+ `.spec.ts`): reza drafts `loss` for HDPE-TRAIN's Extruder1 and plant scopes through the API, maryam approves (N5, N3); `--effective-from` defaults to the approval instant (O1); `--dry-run` lists the scopes
- Test: `test/integration/transition-allowance-policy.int-spec.ts` (extend; shared with P6, owner P6, P5 adds its own cases only), `test/fixtures/grade-transition-accounting.spec.ts` (its default-policy case now expects `loss`)
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: `computePeriodAccounting` (unchanged), `standardTransitionCapacity`, `transitionLines`; after P6 6.2, `POST /v2/policy-versions/{id}/approve`.
- Produces: `StatementFigure` + `'transitionWithinStandard' | 'transitionOverStandard'`; `LossStatementView.transitionWithinStandard: string`, `.transitionOverStandard: string` (fmtZero). The shared fixture `hdpe-engine.ts`. `OEE_POLICY_DEFAULT.transitionAllowanceInPlan = 'loss'`.

- [ ] **Step 1: Write the failing tests**

```ts
// test/fixtures/transition-loss.spec.ts — Day shift 3 Nov, HD5502 28 t/h, plan 336 t, standard HD5502→TRAIN-B 7200 s
it('decision 20: a 2 h grade change within standard is 56 t transition loss and 0 unaccounted (loss is the default)', () => {
  const r = computePeriodAccounting(hdpeShift({ good: '280', events: [gradeChange('GC', '08:00', '10:00')] }));
  expect(sumKind(r, 'plan', 'transition_allowance')).toBe('56.00000000');
  expect(sumKind(r, 'plan', 'transition_excess')).toBe('0.00000000');
  expect(residualOf(r, 'plan')).toBe('0.00000000');
});
it('a 2.5 h change against a 2 h standard: 56 t within, 14 t over, 0 unaccounted', () => {
  const r = computePeriodAccounting(hdpeShift({ good: '266', events: [gradeChange('GC', '08:00', '10:30')] }));
  expect([sumKind(r, 'plan', 'transition_allowance'), sumKind(r, 'plan', 'transition_excess')]).toEqual(['56.00000000', '14.00000000']);
  expect(residualOf(r, 'plan')).toBe('0.00000000');
});
it('guard (passes in Step 2): a stored planned version keeps the old numbers and says so (review focus 1)', () => {
  const r = computePeriodAccounting(hdpeShift({ good: '280', events: [gradeChange('GC', '08:00', '10:00')],
    policy: { transitionAllowanceInPlan: 'planned' } }));
  expect(residualOf(r, 'plan')).toBe('56.00000000');                          // P01 reproduced on purpose
  expect(flagsOf(r, 'plan')).toContain('transition_allowance_planned');
});
// loss-statement.spec.ts
it('splits transition loss within / over standard; transitionExcess stays their sum', () => {
  expect(figuresOf(lines({ transition_allowance: '56', transition_excess: '14' }))).toMatchObject({
    transitionWithinStandard: '56.00000000', transitionOverStandard: '14.00000000', transitionExcess: '70.00000000' });
});
// transition-allowance-policy.int-spec.ts
it('a new planned version is 400 naming the field; loss is accepted', async () => {
  const res = await env.post('transition-allowance-policies', { unitId: env.ext1, transitionAllowanceInPlan: 'planned' }, env.reza).expect(400);
  expect(JSON.stringify(res.body)).toContain('transitionAllowanceInPlan');
  await env.post('transition-allowance-policies', { unitId: env.ext1, transitionAllowanceInPlan: 'loss' }, env.reza).expect(201);
});
it('review focus 1: a stored planned version still reads planned after the deploy', async () => {
  await env.insertApprovedOeePolicy(env.ext1, { transitionAllowanceInPlan: 'planned' });   // as written before P5 (SQL, approved)
  const res = await env.get(`transition-allowance-policies/current?unitId=${env.ext1}`).expect(200);
  expect(res.body.transitionAllowanceInPlan).toBe('planned');
});
it('review focus 1: a loss draft its author approves is 403 SEPARATION_OF_DUTIES (only when P6 6.2 has merged; else omit)', async () => {
  const draft = await env.post('transition-allowance-policies', { unitId: env.ext1, transitionAllowanceInPlan: 'loss' }, env.reza).expect(201);
  const res = await env.post(`policy-versions/${draft.body.id}/approve`, {}, env.reza).expect(403);
  expect(res.body).toMatchObject({ code: 'SEPARATION_OF_DUTIES' });
});
// p5-hdpe-transition-loss.spec.ts
it('plans one draft per HDPE scope still on planned, approved by a second person', () => {
  expect(planSteps([{ unitId: 'ext1', value: 'planned' }, { unitId: null, value: 'loss' }]))
    .toEqual([{ unitId: 'ext1', author: 'reza', approver: 'maryam' }]);
});
it('O1: --effective-from defaults to the approval instant and refuses a backdate', () => {
  expect(parseArgs([]).effectiveFrom).toBe('approval');
  expect(() => parseArgs(['--effective-from', '2026-11-01T02:30:00Z'])).toThrow(/approval instant/);
});
```

- [ ] **Step 2: Run** these and expect FAIL (default `planned`, no split keys, 201 for `planned`; the guard passes):
  - `npx jest test/fixtures/transition-loss.spec.ts --selectProjects fixtures`
  - `npx jest src/v2/loss-statement scripts/foundation --selectProjects unit`
  - `INT test/integration/transition-allowance-policy.int-spec.ts`
- [ ] **Step 3: Implement**
  - Change the default line, the JSON default and its `notes` sentence, the schema clause and `policy-bodies.spec.ts:87`.
  - Engine version: bump `ACCOUNTING_ENGINE_VERSION`, comment "transitionAllowanceInPlan default loss (decision 20): transition time is a plan-ledger loss, within / over standard".
  - Add the two statement figures; `addStatement` sums them like the others.
  - Narrow the DTO enum. If P6 6.2 has merged, the route answers 201 with a proposed version, so the int case asserts `state: 'proposed'`. The 403 case runs only when P6 6.2 has merged.
  - Update the frontend rows, types and control.
  - Write `planSteps(current: ReadonlyArray<{ unitId: string | null; value: 'planned' | 'loss' }>): Array<{ unitId: string | null; author: 'reza'; approver: 'maryam' }>`, `parseArgs(argv: readonly string[]): { dryRun: boolean; devDb: boolean; effectiveFrom: 'approval' }` and the script around them. The approver is never the author, and never admin (the HDPE pair of N5; N3 revised would allow only a SuperAdmin to approve its own draft, which this script never does). `--effective-from` accepts only `approval` (the default): the route has no `effectiveFrom`, and P6 re-sets it at approval; any other value throws "takes effect from the approval instant (O1)". The script prints the approved version's `effectiveFrom` for the phase log. It uses `PROACT_API_URL` and `MARUN_TRAIN_PASSWORD` like the Marun seeders, and refuses port 4004 unless `--dev-db`.
  - Regenerate the OpenAPI files.
- [ ] **Step 4: Run** Step 2's commands plus `npx jest test/fixtures/grade-transition-accounting.spec.ts test/fixtures/fixtures.spec.ts --selectProjects fixtures`, `npx jest src/periods src/domain/accounting --selectProjects unit` and `INT test/integration/grade-transitions.int-spec.ts test/integration/loss-statement.int-spec.ts`. From `D:\`, run `npx vitest run src/features/plan-dashboard src/features/pla-analytics src/features/master-data/reliability src/api/v2`. Then lint and typecheck both projects. Everything should PASS.
- [ ] **Step 5: Do not run the script.** It runs only in Task 5.15 Step 6, on a throwaway stack or after the owner's go on `proact`.
- [ ] **Step 6: Commit** with `git commit -m "fix(foundation/p5): grade-change time is transition loss against the plan, split within / over standard (5.1, P01)"`.
- [ ] **Step 7: HDPE approval path (N5, decided 30 Nov).**
  - One path: reza drafts, maryam approves through the API, effective from the approval instant (O1).
  - If P6 6.2 has not merged, note in the phase log that the HDPE second-person approval waits for 5.15 Step 6.

### Task 5.4: Units of measure required and compared one way (P04, P05)

**Files:**
- Create: `src/domain/units/uom.ts` + `uom.spec.ts`; `src/domain/accounting/loss-event.types.ts` (moved `LossEvent` and `TransitionStandard`, `accounting.types.ts` re-exports both, so no importer changes); `test/fixtures/uom-tolerance.spec.ts`
- Modify: `src/domain/events/declared-figures.ts` (`DECLARED_DEFAULT_UOM` deleted; `uom: string | null`) and every comparison site of the table below. `normUom` moves from `domain/valuation/rate-pieces.ts:22` to `domain/units/uom.ts` with its rule unchanged; `rate-pieces.ts` re-exports it, so the valuation importers (`economic-parts.ts`, `rework-outcome.ts`, `value-line.ts`) and valuation figures do not change. The local copies in `domain/actuals/period/slice-actuals.ts:148-149`, `domain/actuals/period/quality-classes.ts:63-64` and `profiles/valuation-rates.service.ts:271-273` are deleted in favour of the imports (same rule).
- Modify: `src/accounting/transition-standards.loader.ts` (select `offgrade_uom`), `src/accounting/loss-event-rows.ts` (select `quantity_uom` → `LossEvent.quantityUom`), `src/domain/accounting/transition-split.ts` (`offGradeShare`, see the table; flag `transition_uom_mismatch`), `src/domain/accounting/transition-lines.ts` (flag carried to the lines)
- Modify: `src/intake/adapters/mqtt/handlers/pla-declared-figures.ts:8,87` and `src/intake/adapters/mqtt/profiles/feeds.decoder.ts:111` if still present after P3 3.2 / 3.10 (legacy paths: no `'t'`, `null`), `src/v2/production-events/declared-figures.dto.ts:90-95` (`uom` required, `@IsString() @Length(1, 50)`: unit columns are `varchar(50)`, T4.3)
- Modify (frontend): the declared-figures form model of the event page (`src/features/event-hub/model/declared-split.ts` and the form that builds `declaredFigures`), so it always sends `uom` (prefilled from the slice profile unit, never typed blank); `src/features/event-hub/components/declared-columns.tsx:61` (`?? 't'` removed: a missing unit shows "—"); `src/api/v2/types/events.ts:60` (`DeclaredFigures.uom: string | null` for stored figures); `src/features/plan-dashboard/model/display.ts` `FLAG_LABELS` (`uom_missing`: "Unit of measure missing — figures not used"; `transition_uom_mismatch`: "Off-grade unit differs from the standard — time share used"); `src/api/v2/payload-contract.test.ts`
- Test: `src/domain/events/declared-figures.spec.ts`, `src/domain/accounting/declared-ledger.spec.ts`, `src/domain/accounting/grade-transition.spec.ts`, `src/v2/production-events/declared-figures.dto.spec.ts` (create if absent), the `display.ts` label test
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Comparison sites (T4.1).** "Guards kept" means the site still skips the check when either side is missing, as today; only the comparison itself changes.

| Site | Today | After |
|---|---|---|
| `domain/accounting/declared-ledger.ts:121-124` `uomMismatch` | mismatch only when both present and `!==` | strict: no lines unless `sameUom(figures.uom, slice.uom)`; either side missing → `uom_missing`, different → `uom_mismatch` (D-P5-5) |
| `domain/accounting/transition-split.ts:68-77` `offGradeShare` | divides with no unit check | strict: when `reference` and `made` are numbers and `made > 0`, `!sameUom(event.quantityUom, standard.offgradeUom)` → time share + `transition_uom_mismatch` (a missing side counts as different); the `null` and `made ≤ 0` branches are unchanged |
| `domain/events/declared-figures.ts:26,79`, `pla-declared-figures.ts:8,87`, `feeds.decoder.ts:111`, DTO `:90-95` (P05) | `'t'` default | `null`; the declared ledger then flags `uom_missing` |
| `domain/accounting/ledger-common.ts:209` `productionOf` | `actuals.uom && slice.uom && actuals.uom !== slice.uom` | guards kept, `!sameUom(…)` → `uom_mismatch`; a slice without a unit keeps today's figures (fixture below) |
| `reconciliation/reversal-references.ts:81` | `row.uom && uom && row.uom !== uom` | guards kept, `!sameUom(…)` |
| `domain/actuals/period/slice-actuals.ts:148-150`, `quality-classes.ts:103` | guards + local `norm` | guards kept, `sameUom` (same rule) |
| `profiles/valuation-rates.service.ts:271` local `sameUom(a: string, b: string)` | local `norm` | the shared `sameUom` (both sides are strings there) |
| `domain/accounting/claim-pooling.ts:48` | `last.uom === slice.uom` (null = null continues a product run) | `uomEquals(last.uom, slice.uom)` |
| `domain/kpi/reconciled-terms.ts:90` | `p.terms.uom !== uom` | `!uomEquals(p.terms.uom, uom)` |
| `domain/profiles/capacity-gap.ts:70` | `a.uom !== b.uom` | `!uomEquals(a.uom, b.uom)` |
| `domain/rca/approved-triggers.ts:93` | `entry.uom === lost.uom` | `uomEquals(entry.uom, lost.uom)` |
| `v2/reports/bad-actor-report.ts:123` | `r.uom === uom` | `uomEquals(r.uom, uom)`; the SQL grouping is unchanged |
| `domain/reconciliation/restatement-delta.ts:87` `uomKey`, `v2/reports/loss-value-components.ts:146-152`, `loss-value-report.ts:162-170` (groupings) | raw code as group key, `null` its own group | key `null` or `normUom(uom)` in both the distinct list and the filter, so one unit is one group and no row is summed twice; `null` stays its own group |

**Interfaces:**
- Produces: `normUom(uom: string): string` (all whitespace removed, lower case: today's rule); `sameUom(a: string | null | undefined, b: string | null | undefined): boolean` (strict: false when either is missing); `uomEquals(a: string | null | undefined, b: string | null | undefined): boolean` (true when both are missing, else `sameUom`). `LossEvent.quantityUom?: string | null`; `TransitionStandard.offgradeUom: string | null`. Flags `UOM_MISSING = 'uom_missing'`, `TRANSITION_UOM_MISMATCH = 'transition_uom_mismatch'`.

- [ ] **Step 1: Write the failing tests**

```ts
// uom.spec.ts
it('compares ignoring case and whitespace; a missing unit never matches', () => {
  expect([sameUom('T', 't'), sameUom(' t ', 't'), sameUom('t / h', 't/h'), sameUom('kg', 't'), sameUom(null, 't'), sameUom('t', undefined)])
    .toEqual([true, true, true, false, false, false]);
});
it('uomEquals: two missing units are equal; one missing is not', () => {
  expect([uomEquals(null, null), uomEquals(undefined, null), uomEquals(null, 't'), uomEquals('T ', 't')]).toEqual([true, true, false, true]);
});
// test/fixtures/uom-tolerance.spec.ts — guard (passes in Step 2, must stay green): a null-tolerant site keeps today's figures
it('a slice without a unit and actuals in t: 56 t availability, 0 unaccounted, no uom flag (T4.1)', () => {
  const base = hdpeShift({ good: '280', events: [stop('S', '08:00', '10:00')] });
  const r = computePeriodAccounting({ ...base, slices: [{ ...base.slices[0], uom: null }] });
  expect([sumKind(r, 'plan', 'availability'), residualOf(r, 'plan')]).toEqual(['56.00000000', '0.00000000']);   // 336 − 280 = 56 = 2 h × 28
  expect(flagsOf(r, 'plan')).not.toContain('uom_mismatch');
});
// declared-figures.spec.ts
it('a missing uom stays null — no t default (P05)', () => {
  expect(parseDeclaredFigures({ planned: '336', actual: '321.4', shortfall: '14.6' })?.uom).toBeNull();
});
// declared-ledger.spec.ts
it('T on the figures and t on the slice still books the lines (P05)', () => {
  expect(linesOf(declared({ uom: 'T' }, slice({ uom: 't' }))).map((l) => l.quantity)).toEqual(['11.70000000', '2.90000000']);
});
it('a missing uom books no line and flags uom_missing', () => {
  const r = declared({ uom: null }, slice({ uom: 't' }));
  expect(linesOf(r)).toEqual([]);
  expect(flagsOf(r, 'plan')).toContain('uom_missing');
});
// grade-transition.spec.ts
it('standard off-grade 8 t vs an event in kg: no 1000× share — time share and transition_uom_mismatch (P04)', () => {
  const split = transitionSplit(event({ quantity: '8000', quantityUom: 'kg' }), [std({ referenceOffgradeQuantity: '8', offgradeUom: 't' })], AS_OF);
  expect(split.offGrade.toString()).toBe(split.rate.toString());    // falls back to the time share
  expect(split.flags).toContain('transition_uom_mismatch');
});
// declared-figures.dto.spec.ts
it('declared figures without uom are 400 naming the field', async () => {
  expect(await rejectedFields(DeclaredFiguresDto, { planned: '336', actual: '321.4', shortfall: '14.6' })).toEqual(['uom']);
});
```

- [ ] **Step 2: Run** `npx jest src/domain/units src/domain/events src/domain/accounting src/v2/production-events --selectProjects unit` and `npx jest test/fixtures/uom-tolerance.spec.ts --selectProjects fixtures`; expect FAIL except the guard.
- [ ] **Step 3: Implement**
  - First move the two types out of `accounting.types.ts`, which is at 400 lines. Then add the helpers and change every site of the table, each with the helper the table names.
  - `TransitionSplit` gains `flags: string[]`.
  - Frontend: the declared form, `declared-columns.tsx`, the type and the two labels.
  - Engine versions: bump `ACCOUNTING_ENGINE_VERSION` (declared and transition units checked, one case-insensitive comparison) and `KPI_ENGINE_VERSION` (`reconciled-terms.ts` compares through `uomEquals`). No valuation or actuals bump: their normaliser rule does not change.
  - Regenerate the OpenAPI files.
- [ ] **Step 4: Run**
  - Step 2's command plus `npx jest src/domain src/accounting src/profiles src/reconciliation src/v2/reports src/intake --selectProjects unit` and `npx jest --selectProjects fixtures`.
  - `INT test/integration/declared-accounting.int-spec.ts test/integration/grade-transitions.int-spec.ts test/integration/transition-standard-context.int-spec.ts`.
  - From `D:\`, `npx vitest run src/features/event-hub src/features/plan-dashboard src/api/v2`.
  - Lint and typecheck.
  - Expect PASS.
  - `grep -rnE "\?\? *'t'|DECLARED_DEFAULT_UOM|DEFAULT_UOM = 't'" server/pro-act-backend/src src/features/event-hub` should return nothing.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): every quantity carries its unit; one case-insensitive comparison; transition off-grade unit checked (5.4, P04, P05)"`.

### Task 5.2: Plan overlap per unit for single-stream plans (P02)

**Files:**
- Create: `src/database/migrations/1795200000000-PlanSequentialUnitOverlap.ts`
- Modify: `src/plans/entities/plan-product-slice.entity.ts` (mirror the exclusion), `src/plans/plan-approval.service.ts` (`overlapping`)
- Test: `test/integration/plans-api.int-spec.ts` (415 lines: the new cases go in a new `test/integration/plan-overlap-unit.int-spec.ts`), `test/integration/plans-migration.int-spec.ts` (round trip)

**Interfaces:**
- Produces: the constraint `EX_plan_product_slices_sequential_unit_no_overlap EXCLUDE USING gist ("scenario_id" WITH =, "unit_id" WITH =, tstzrange("active_from","active_to",'[)') WITH &&) WHERE ("is_approved" AND "stream" = 'sequential')`. Its `up` first raises a clear error that lists the conflicting slice ids when existing rows violate it. `down` drops it.
- Produces: `overlapping(manager, version, slices)` keeps its signature. A conflict is the same scenario and unit, overlapping windows, and either (one of the two slices is `sequential`) or (same product). It answers 409 `PLAN_OVERLAP` with `PlanConflict[]` (D-P5-2).

- [ ] **Step 1: Write the failing tests**

```ts
// plan-overlap-unit.int-spec.ts (HDPE plans world: Extruder1, HD5502 and TRAIN-B profiles approved)
it('two baseline plans for HD5502 and TRAIN-B on Extruder1 in the same week: the second approval is 409 naming the first', async () => {
  const a = await env.approvedPlan({ unit: env.ext1, product: env.hd5502, from: '2026-11-02', to: '2026-11-09' });
  const b = await env.draftPlan({ unit: env.ext1, product: env.trainB, from: '2026-11-05', to: '2026-11-12' });
  const res = await env.approve(b, env.reza).expect(409);
  expect(res.body).toMatchObject({ code: 'PLAN_OVERLAP', details: { conflicts: [expect.objectContaining({ planId: a.id })] } });
});
it('guard (passes in Step 2): independent-stream plans of two products on one unit still approve (per-product rule kept)', async () => {
  /* the world enables concurrent products the way the lane merged first requires: the CONCURRENT_PRODUCTS env flag
     today (`config/legacy-env-readers.ts`), the per-unit setting after P6 6.6; both slices stream 'independent' → 200 */
});
it('the database refuses two overlapping approved sequential slices of one unit', async () => {
  await expect(env.insertApprovedSlices([{ product: env.hd5502 }, { product: env.trainB }], 'sequential'))
    .rejects.toThrow('EX_plan_product_slices_sequential_unit_no_overlap');
});
it('re-approving a plan\'s new version with another campaign split is 200: the previous approved version is superseded first (T2.2)', async () => {
  /* approve v1: HD5502 2–9 Nov; draft v2 of the same plan: HD5502 2–5 Nov + TRAIN-B 5–9 Nov, sequential → approve 200;
     v1 superseded, one approved slice set in force */
});
```

- [ ] **Step 2: Run** `INT test/integration/plan-overlap-unit.int-spec.ts` and expect FAIL (200 on the second approval); the guard passes.
- [ ] **Step 3: Implement** the migration (precheck and constraint), the entity mirror and the new conflict predicate. Approval supersedes the plan's previous approved version before it inserts the new slices, as the per-product constraint already requires. No engine version change (plan approval only).
- [ ] **Step 4: Run** `INT test/integration/plan-overlap-unit.int-spec.ts test/integration/plans-api.int-spec.ts test/integration/plans-migration.int-spec.ts test/integration/migrations.int-spec.ts` and `npx jest src/plans --selectProjects unit`, then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): single-stream plans overlap per unit, not per product (5.2, P02)"`.

### Task 5.3a: Organisation grade catalogue; plants enable their grades (F1)

**Files:**
- Create: `src/database/migrations/1795200100000-GradeCatalogue.ts`.
  - `up`: adds `products.family varchar(64) NULL` and `products.spec text NULL`; creates table `plant_products` (`TenantScopedEntity` + `product_id uuid NOT NULL` FK `FK_plant_products_product` → `products` RESTRICT, `enabled_by uuid NULL`, `enabled_at timestamptz NOT NULL DEFAULT now()`; unique `UQ_plant_products_product ("tenant_id","product_id")`; index `IDX_plant_products_product ("product_id")` for the FK, which the unique does not lead with (T3a.4); RLS). It then inserts one row per (plant, organisation product) that the plant's profiles, plan slices, transition standards, valuation rates or grade-transition events reference.
  - `down`: drops the table and the two columns.
- Create: `src/product/entities/plant-product.entity.ts` (mirrors the unique, the index and the FK), `src/product/plant-products.ts` (+ `.spec.ts`), `src/v2/products/product-enablement-v2.controller.ts` (register in `v2.module.ts`, registration line only)
- Modify: `src/product/product.entity.ts` (two columns), `src/v2/products/product-v2.dto.ts` (`family?`, `spec?`), `product-v2.view.ts` (`family`, `spec`, `enabledAtPlant`), `products-v2.service.ts` and its list query DTO (list: plant products + organisation products, each with `enabledAtPlant`; query `enabledOnly?: boolean`, a new query field), the product lookup of `profiles/profiles.service.ts` (create), `src/plans/plan-versions.service.ts` (the product check of draft slices, `:264-271`), `profiles/transition-standards.service.ts`, `profiles/valuation-rates.service.ts` (each calls `assertPlantProduct`), `src/common/security/route-guard-inventory.spec.ts` (shared with P6 6.1a, owner P6: add the two routes only)
- Modify (P3's resolver, T3a.1): `src/intake/adapters/mqtt/gateway/codes/gateway-code-resolver.service.ts` (`.product` resolves only codes in `plantProductIds`)
- Modify (frontend): `src/features/master-data/products/product-form-model.ts`, `product-form-parts.tsx` (Family, Spec), `product-detail-page.tsx` (an "Enabled at this plant" switch for organisation products, shown to product writers), the product pickers of profiles and plans (`enabledOnly: true`), `src/features/master-data/api/master-data-types.ts` (`MasterProductView`), `src/features/ux-kit/errors/messages-accounting.ts` (shared with P6 6.1a, owner P6: add `PRODUCT_NOT_ENABLED` "This grade is not enabled at this plant. Enable it on the product page first.", `PRODUCT_IN_USE` "An approved profile or plan uses this grade, so it stays enabled.", `PRODUCT_IS_PLANT_PRODUCT` "Only organisation grades are enabled per plant."), `src/api/v2/payload-contract.test.ts`, their tests
- Test: `test/integration/grade-catalogue.int-spec.ts`, `test/integration/mqtt-gateway-codes.int-spec.ts` (P3's, extend); `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces:
  - `plantProductIds(manager: EntityManager, tenantId: string): Promise<Set<string>>`: the plant's own products plus its enabled organisation products.
  - `assertPlantProduct(manager: EntityManager, tenantId: string, productId: string): Promise<void>`: 422 `PRODUCT_NOT_ENABLED` with `details.productId`.
  - `isPlantProduct(product: { tenantId: string | null }, enabled: ReadonlySet<string>, id: string): boolean`.
- Produces (HTTP):
  - `PUT /v2/products/:id/plant-enablement` returns 200 `ProductV2View` (product writers; an organisation product only, else 422 `PRODUCT_IS_PLANT_PRODUCT`).
  - `DELETE /v2/products/:id/plant-enablement` returns 204, or 409 `PRODUCT_IN_USE` (`details.uses: Array<'profile' | 'plan'>`) when an approved profile or a plan slice in force references it.
  - Both carry `@Idempotent()`.
- Produces: `GatewayCodeResolver.product` (P3) resolves only codes in `plantProductIds` (one changed query).

- [ ] **Step 1: Write the failing tests**

```ts
// grade-catalogue.int-spec.ts (org "Marun" with org product TRAIN-B family 'HDPE film', HDPE-TRAIN not enabled)
it('a profile for an organisation grade the plant has not enabled is 422 PRODUCT_NOT_ENABLED', async () => {
  const res = await env.post('profiles', env.profileBody(env.trainB), env.leila).expect(422);
  expect(res.body).toMatchObject({ code: 'PRODUCT_NOT_ENABLED', details: { productId: env.trainB } });
});
it('enabling the grade lets the profile through and the list says enabledAtPlant', async () => {
  await env.put(`products/${env.trainB}/plant-enablement`, {}, env.bahram).expect(200);
  await env.post('profiles', env.profileBody(env.trainB), env.leila).expect(201);
  expect((await env.get('products?enabledOnly=true')).body.items.map((p: { code: string }) => p.code)).toContain('TRAIN-B');
});
it('disabling a grade an approved profile uses is 409 PRODUCT_IN_USE', async () => { /* approve the profile, DELETE → 409, details.uses ['profile'] */ });
it('the migration enables every organisation product a plant already references', async () => { /* seed refs before 1795200100000 → one plant_products row each */ });
// mqtt-gateway-codes.int-spec.ts (P3's; extend)
it('a PLA message naming an organisation grade the plant has not enabled is unknown_product (T3a.1)', async () => {
  /* org TRAIN-B exists, HDPE-TRAIN has not enabled it; deliver a PLA message with productCode TRAIN-B →
     the code does not resolve, one linked unknown_product quarantine, no product evidence for 5.3b */
});
```

- [ ] **Step 2: Run** `INT test/integration/grade-catalogue.int-spec.ts test/integration/mqtt-gateway-codes.int-spec.ts` and expect FAIL.
- [ ] **Step 3: Implement**, then regenerate the OpenAPI files. No engine version change (master data and intake only).
- [ ] **Step 4: Run**
  - `INT test/integration/grade-catalogue.int-spec.ts test/integration/mqtt-gateway-codes.int-spec.ts test/integration/migrations.int-spec.ts` and the existing product, profile and plan specs: `profiles-api`, `profiles-scope`, `plans-api`, `valuation-rates`, `transition-standard-context` (no integration spec matches `products-*`, T3a.5).
  - `npx jest src/product src/v2/products src/profiles src/plans --selectProjects unit`.
  - From `D:\`, `npx vitest run src/features/master-data src/api/v2`.
  - Lint and typecheck.
  - Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "feat(foundation/p5): organisation grade catalogue with family and spec; plants enable the grades they make (5.3a, F1)"`.

### Task 5.3b: Running product from evidence splits slices (P03, P4 B29)

**Files:**
- Create: `src/database/migrations/1795200200000-SliceEvidenceSources.ts`. It rebuilds enum `period_product_slice_source` with `evidence_transition` and `evidence_declared` (rename → create → alter → drop). `down` maps rows of the two values to `plan` (`plan_period_id` set) or `profile_default`, then rebuilds without them.
- Create: `src/periods/product-evidence.ts` (+ `.spec.ts`: pure), `src/periods/product-evidence.loader.ts`
- Create: `src/accounting/plan-target-clip.ts` (pure `clipLeafTarget`, T3b.2)
- Modify: `src/periods/entities/period-product-slice.entity.ts` (`SLICE_SOURCES`), `src/periods/slice-plan.ts` (`planSlices(…, evidence)`), `src/periods/slice-plan-declared.ts` (payload product), `src/periods/slice-resolver.service.ts` (loads evidence and passes it to `planSlices`; the `normal`-only default fallback at `:192-197` stays, because P08 is P7 7.3), `src/accounting/plan-targets.loader.ts` (window clip through `clipLeafTarget` and displaced leaves, B29), `src/periods/period-actuals.compute.ts` (findings instead of silent drops)
- Modify (frontend): no slice-source label: no frontend reader shows the slice `source` (grep `profile_default` over `src/` finds nothing) and no v2 view exposes it (T3b.1). Labels for the new flags (R7): `src/features/plan-dashboard/model/actuals-labels.ts` (`other_product_evidence`: "Evidence of another product in this period") and `display.ts` `FLAG_LABELS` (`running_product_differs_from_plan`: "Running product differs from the plan"), with a Vitest case.
- Test: `src/periods/slice-plan.spec.ts`, `src/periods/period-actuals.compute.spec.ts`, `test/fixtures/plan-targets.spec.ts`, `test/fixtures/transition-loss.spec.ts` (extend), `test/integration/running-product.int-spec.ts`

**Interfaces:**
- Consumes: `plantProductIds` (5.3a); the P3 `productCode` fact; P4 `matchedPeriodOf`; `loadSliceTargets` (P4 4.9).
- Produces:
  - `interface ProductEvidence { at: Date; productId: string; source: 'grade_transition' | 'declared_payload'; eventId: string }`.
  - `runningProductSpans(window: { from: Date; to: Date }, evidence: readonly ProductEvidence[], fallbackProductId: string | null): Array<{ from: Date; to: Date; productId: string | null; source: 'evidence_transition' | 'evidence_declared' | null }>`. The product at an instant is the `to` product of the latest transition with `at ≤ instant`, so carry-in counts. A `declared_payload` item covers the whole window and wins.
- Produces: `loadProductEvidence(manager, scope: { tenantId: string; unitId: string; from: Date; to: Date; declared: boolean }): Promise<ProductEvidence[]>`. It reads grade transitions of the unit with `start_time < to`, plus the latest before `from`. For declared periods it also reads the matched PLA event's `productCode`, resolved with `plantProductIds`; an unknown code gives no evidence.
- Produces: `planSlices(period, planRows, profiles, evidence: readonly ProductEvidence[] = []): SlicePlan`. Evidence spans cut the plan slices. An evidence slice takes its product's in-force profile (none → warning `no_profile` for that span). Its `planPeriodId` is the plan leaf of its own product overlapping it, else the displaced leaf, with the warning `running_product_differs_from_plan`.
- Produces: `clipLeafTarget(leafTarget: Dec, leafWindow: BoundedInterval, sliceWindow: BoundedInterval): Dec` (target × overlap ÷ leaf duration; 0 without overlap). `loadSliceTargets` clips every leaf with it. It filters by the slice's product, or by the displaced leaf's product when the slice is flagged.
- Produces: the finding `OTHER_PRODUCT_EVIDENCE = 'other_product_evidence'` (severity warning, `detail: { kind: 'disposition' | 'signal' | 'report_line' | 'output'; productId; count }`) on the period's actuals.

- [ ] **Step 1: Write the failing tests**

```ts
// slice-plan.spec.ts — Day 3 Nov (02:30Z–14:30Z), plan HD5502 336 t all shift
it('an HD5502→TRAIN-B change at 10:00 splits the slices; TRAIN-B profile after 10:00 (P03)', () => {
  const plan = planSlices(DAY, [planRow(HD5502, DAY)], [profile(HD5502, '28'), profile(TRAIN_B, '24')],
    [{ at: tehran('10:00'), productId: TRAIN_B, source: 'grade_transition', eventId: 'GC' }]);
  expect(plan.slices.map((s) => [s.productId, s.windowFrom.toISOString(), s.windowTo.toISOString(), s.source])).toEqual([
    [HD5502, '2026-11-03T02:30:00.000Z', '2026-11-03T06:30:00.000Z', 'plan'],
    [TRAIN_B, '2026-11-03T06:30:00.000Z', '2026-11-03T14:30:00.000Z', 'evidence_transition']]);
  expect(plan.slices[1].profileId).toBe('prof-train-b');
  expect(plan.warnings).toContain('running_product_differs_from_plan');
});
it('review focus 4: a change 05:00–07:00 across the shift start — the Day period starts on TRAIN-B', () => {
  const plan = planSlices(DAY, [planRow(HD5502, DAY)], PROFILES,
    [{ at: tehran('05:00'), productId: TRAIN_B, source: 'grade_transition', eventId: 'GC' }]);
  expect(plan.slices.map((s) => s.productId)).toEqual([TRAIN_B]);
});
it('review focus 4: the Night period of 2 Nov is cut at 05:00 (01:30Z) by the same change (T3b.3)', () => {
  // NIGHT_2NOV = 2026-11-02T14:30Z–2026-11-03T02:30Z, plan HD5502 all night
  const plan = planSlices(NIGHT_2NOV, [planRow(HD5502, NIGHT_2NOV)], PROFILES,
    [{ at: tehran('05:00'), productId: TRAIN_B, source: 'grade_transition', eventId: 'GC' }]);
  expect(plan.slices.map((s) => [s.productId, s.windowFrom.toISOString(), s.windowTo.toISOString()])).toEqual([
    [HD5502, '2026-11-02T14:30:00.000Z', '2026-11-03T01:30:00.000Z'],
    [TRAIN_B, '2026-11-03T01:30:00.000Z', '2026-11-03T02:30:00.000Z']]);
});
it('a declared payload product wins over the plan for the whole period', () => { /* evidence_declared TRAIN-B → one slice TRAIN-B */ });
// plan-targets.spec.ts (B29, T3b.2)
it('clipLeafTarget: a 336 t leaf over 12 h gives 112 t to 4 h and 224 t to 8 h', () => {
  expect([clipLeafTarget(dec('336'), DAY_WIN, { start: DAY_WIN.start, end: tehran('10:00') }),
    clipLeafTarget(dec('336'), DAY_WIN, { start: tehran('10:00'), end: DAY_WIN.end })].map(String)).toEqual(['112', '224']);   // 336 × 4/12, 336 × 8/12
});
it('targets are clipped to the slice window: 112 t for the HD5502 slice, 224 t (displaced, flagged) for TRAIN-B', () => {
  expect(targetsOf(slicesAbove, [leaf(HD5502, DAY, '336')])).toEqual(['112.00000000', '224.00000000']);
});
// transition-loss.spec.ts (extend; T3b.4) — slices cut at the 10:00 transition start: HD5502 02:30Z–06:30Z (target 112 t);
// TRAIN-B 06:30Z–14:30Z on the displaced HD5502 leaf (224 t over 8 h; TRAIN-B planning 24 t/h scaled by k = 224 / 192 to 28 t/h; sustained 24 t/h)
it('a 2 h HD5502→TRAIN-B change sits in the TRAIN-B slice: plan 56 t (2 h × 28), capacity 48 t (2 h × 24) (D-P5-4)', () => {
  const r = computePeriodAccounting(splitAtTen({ events: [gradeChange('GC', '10:00', '12:00')] }));
  expect([sumKind(r, 'plan', 'transition_allowance'), sumKind(r, 'capacity', 'transition_allowance')]).toEqual(['56.00000000', '48.00000000']);
  expect(flagsOf(r, 'plan')).toContain('planned_rate_scaled');
});
// period-actuals.compute.spec.ts
it('a TRAIN-B lot in a period whose only slice is HD5502 raises other_product_evidence, not silence', () => {
  expect(findingsOf(compute([slice(HD5502)], inputs({ lots: [lot(TRAIN_B, '3')] }))))
    .toContainEqual(expect.objectContaining({ code: 'other_product_evidence', detail: expect.objectContaining({ kind: 'disposition', productId: TRAIN_B, count: 1 }) }));
});
// running-product.int-spec.ts (computed Extruder1, plan HD5502; grade transition event HD5502→TRAIN-B 10:00–11:00)
it('the capacity ledger prices the TRAIN-B slice at 24 t/h: 8 h → 192 t sustained capacity', async () => {
  expect(await env.sliceCapacities(periodId)).toEqual({ [env.hd5502]: '112.00000000', [env.trainB]: '192.00000000' });
});
```

- [ ] **Step 2: Run** `npx jest src/periods src/accounting --selectProjects unit`, `npx jest test/fixtures/plan-targets.spec.ts test/fixtures/transition-loss.spec.ts --selectProjects fixtures` and `INT test/integration/running-product.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement** the migration, the pure spans, the loader, the slice plan, the target clip, the findings and the two labels. Engine versions: bump `ACCOUNTING_ENGINE_VERSION` (slices cut at the running product, targets clipped to the slice window) and `ACTUALS_ENGINE_VERSION` (`other_product_evidence` instead of silent drops).
- [ ] **Step 4: Run** Step 2's commands plus `INT test/integration/period-plan-link.int-spec.ts test/integration/accounting-plan-split.int-spec.ts test/integration/unit-streams.int-spec.ts test/integration/declared-accounting.int-spec.ts test/integration/periods-migration.int-spec.ts test/integration/migrations.int-spec.ts` and `npx jest test/fixtures/period-actuals.spec.ts test/fixtures/plan-split-accounting.spec.ts --selectProjects fixtures`. From `D:\`, run `npx vitest run src/features/plan-dashboard`. Then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): the running product comes from evidence and splits slices; other-product evidence is flagged (5.3b, P03)"`.

### Task 5.5: Declared basis classifies with the reason version in force at the event start (D02)

**Files:**
- Create: `src/accounting/reason-components-as-of.ts` (+ `.spec.ts` for the pure part)
- Modify: `src/accounting/reason-components.loader.ts` (delegates; keeps `loadReasonComponents`'s signature), `src/domain/accounting/declared.types.ts` (`ReasonComponents` keyed per event and reason, + `notPlantCodes`), `src/domain/accounting/declared-lines.ts` (`kindOf(input, event, reasonCodeId)`; flag `reason_not_plant_code`), `src/accounting/run-input-hash.ts` (the key format is part of the hash input, so it stays deterministic; every declared run's hash moves, so approved declared days get hash-only proposals, T5.1)
- Modify (frontend, R7): `src/features/plan-dashboard/model/display.ts` `FLAG_LABELS` (`reason_not_plant_code`: "Reason code is not one of this plant's codes") and its Vitest case
- Test: `test/integration/declared-components.int-spec.ts`, `src/domain/accounting/declared-ledger.spec.ts`

**Interfaces:**
- Produces:
  - `reasonComponentKey(eventId: string, reasonCodeId: string): string` (`${eventId}:${reasonCodeId}`).
  - `ReasonComponents = Readonly<Record<string, ReasonComponent | null>>`.
  - `interface ComponentSources { plantCode: boolean; override: string | null; rule: string | null; versionDefault: string | null }`.
  - `componentOf(sources: ComponentSources): { component: ReasonComponent | null; flag: 'reason_not_plant_code' | null }`: a non-plant code gives `null` plus the flag; otherwise override → rule → version default. Each value is valid only when it is `availability | performance | quality`, else `null`.
- Produces: `loadReasonComponents(manager, tenantId, events)`. It runs three bulk queries for every (event, reason) pair: the plant's codes (tenant-strict), `reason_to_oee` rules in force at each event start (`mappingVersionsInForce` / `isInForceAt`, `code-library/version-in-force.ts`), and the `code_versions` snapshot in force at each event start (`defaults.oeeComponent`). The override is the event's `oee_component` when the event has one reason and `classificationBasis` marks the component user-set. No N+1.

- [ ] **Step 1: Write the failing tests**

```ts
// declared-components.int-spec.ts (declared Extruder1, day 3 Nov, event coded FEED-STARVED; code v1 default availability, effective 1 Oct)
it('re-running 3 Nov after the default changed on 20 Nov keeps availability (D02)', async () => {
  await env.newCodeVersion('FEED-STARVED', { oeeComponent: 'performance' }, '2026-11-20T00:00:00Z');
  await env.recalculate(periodId);
  expect(await env.lineKinds(periodId)).toEqual(['availability']);
});
it('a reason_to_oee rule in force on 3 Nov wins over the version default', async () => { /* rule → quality, effective 1 Nov → ['quality'] */ });
it('a user override on a single-reason event wins', async () => { /* set oeeComponent quality as a user (override) → ['quality'] */ });
it('a code without a tenant books unaccounted_classified with reason_not_plant_code', async () => {
  /* insert reason_codes row tenant_id NULL, code the event with it via SQL */
  expect(await env.lineKinds(periodId)).toEqual(['unaccounted_classified']);
  expect(await env.periodFlags(periodId)).toContain('reason_not_plant_code');
});
// reason-components-as-of.spec.ts
it('order: plant check, override, rule, version default', () => {
  expect(componentOf({ plantCode: true, override: null, rule: 'quality', versionDefault: 'availability' })).toEqual({ component: 'quality', flag: null });
  expect(componentOf({ plantCode: false, override: 'quality', rule: null, versionDefault: null })).toEqual({ component: null, flag: 'reason_not_plant_code' });
});
```

- [ ] **Step 2: Run** `npx jest src/accounting src/domain/accounting --selectProjects unit` and `INT test/integration/declared-components.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement.** `declared-reconciliation.int-spec.ts` and `declared-accounting.int-spec.ts` set the default with `UPDATE reason_codes`. Switch them to a new code version (`env.newCodeVersion`), because the live column is no longer read. Engine version: bump `ACCOUNTING_ENGINE_VERSION` (declared component as of the event start; non-plant codes unaccounted).
- [ ] **Step 4: Run** Step 2's commands plus `INT test/integration/declared-accounting.int-spec.ts test/integration/declared-reconciliation.int-spec.ts` and `npx jest test/fixtures/declared-accounting.spec.ts --selectProjects fixtures`; from `D:\`, `npx vitest run src/features/plan-dashboard`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): declared lines take the loss component in force at the event start; non-plant codes refused (5.5, D02)"`.

### Task 5.6: Computed basis honours the stop's OEE component (D03)

**Files:**
- Create: `src/domain/accounting/stop-treatment.ts` (+ `.spec.ts`), `test/fixtures/oee-component-stops.spec.ts`
- Modify: `src/domain/accounting/segmentation.ts` (`classifyEvents`: `idle` → `excludedStops` with kind `idle_stop`; `performance` → `microStops`; `quality` and coded `none` → stops + flag; `isExcluded` (`:157-170`) returns the excluding stop's own kind, `idle_stop` or `planned_stop`, instead of `'planned_stop'` for all, T6.2; `Segment.excludedBy: LossEvent | null`, set for `idle_stop` segments only), `src/domain/accounting/time-lines.ts` (flag carried; a `schedule_exclusion` entry takes `cause` from `excludedBy`, so planned-stop exclusions keep `cause: null` as today), `src/domain/accounting/plan-ledger.ts` (`planCandidates` `:214-231`: `idle_stop` segments stay eligible plan time and book a `schedule_exclusion` line at the planned rate, cause = the idle stop, O2), `src/accounting/loss-event-rows.ts` (`classification_basis ? 'oeeComponent'` → `LossEvent.componentCoded: boolean`), `src/domain/accounting/loss-event.types.ts` (`componentCoded?: boolean`)
- Modify: `src/v2/loss-statement/loss-statement.ts` (`STATEMENT_FIGURES` + `idleNoDemand` = Σ plan-ledger `schedule_exclusion` lines, which only idle stops book on the plan ledger; added to `grossAttributed`; `LossStatementView.idleNoDemand: string` through `fmtZero`), `statement-sum.ts`, `loss-statement.spec.ts`
- Modify (frontend; load `traverse-design-system` first): `src/features/plan-dashboard/model/loss-accounting-statement.ts` (optional row "Idle — no demand", ⓘ "Plan time the unit stood idle for lack of demand (stop coded idle); not an equipment loss"), `src/api/v2/types/loss-statement.ts` (`idleNoDemand: string`), `KIND_KEYS` in `src/features/pla-analytics/model/statement-total.ts` and `src/features/plan-dashboard/model/statement-help.ts`, `CSV_FIGURES` in `statement-page.ts`, `display.ts` `FLAG_LABELS` (`oee_component_ignored`: "Stop's OEE component not used here — booked as availability"; `exclusion:idle_stop`: "Idle — no demand"), their tests
- Modify: `test/fixtures/support/hdpe-engine.ts` (no change expected; extend only if a builder is missing)

**Interfaces:**
- Produces: `type StopTreatment = 'stop' | 'micro' | 'idle' | 'no_loss'`; `stopTreatment(e: LossEvent, microStop: boolean): StopTreatment`.
  - Impact mode `none` → `no_loss` (today's `NOT_STOPPING`).
  - `fractional` is not a full stop (unchanged).
  - `full_stop`: `idle` → `idle`; `performance` → `micro`; a micro-stop by duration → `micro`; everything else → `stop`.
- Produces: `IDLE_STOP_EXCLUSION = 'idle_stop'`; flag `OEE_COMPONENT_IGNORED = 'oee_component_ignored'` on lines of a stop coded `quality`, and of a stop with component `none` that is coded explicitly (`reasonCodeId`, reason weights or `componentCoded`; O4). An uncoded `none` stop gets no flag. The KPI engine shares `segmentSlice`, so OEE follows without its own change.
- Produces (O2): on the plan ledger an idle stop's time is eligible and its line is `schedule_exclusion` (cause = the stop, flag `exclusion:idle_stop`); `LossStatementView.idleNoDemand: string` (contract table, 5.6 row).

- [ ] **Step 1: Write the failing tests**

```ts
// oee-component-stops.spec.ts — Day 3 Nov, 28 t/h, plan 336 t
it('a 2 h stop coded idle: no availability line; plan ledger "Idle — no demand" 56 t, residual 0; capacity excludes it (56 t, exclusion:idle_stop); KPI S = 36 000 s (D03, O2)', () => {
  const input = hdpeShift({ good: '280', events: [stop('S', '08:00', '10:00', { oeeComponent: 'idle' })] });
  const r = computePeriodAccounting(input);
  expect([sumKind(r, 'plan', 'availability'), sumKind(r, 'capacity', 'availability')]).toEqual(['0.00000000', '0.00000000']);
  // plan: the idle time stays eligible (k = 336 / (12 h × 28) = 1, no rescale): 2 h × 28 = 56 t, cause S; shortfall 336 − 280 = 56 → residual 0
  expect(linesOf(r, 'plan').filter((l) => l.kind === 'schedule_exclusion').map((l) => [l.quantity, l.cause?.id, l.flags.includes('exclusion:idle_stop')]))
    .toEqual([['56.00000000', 'S', true]]);
  expect(residualOf(r, 'plan')).toBe('0.00000000');
  expect(flagsOf(r, 'plan')).not.toContain('planned_rate_scaled');
  // capacity and KPI: the 2 h leave scheduled time (T6.2: the exclusion names its own kind)
  expect(sumKind(r, 'capacity', 'schedule_exclusion')).toBe('56.00000000');
  expect(flagsOf(r, 'capacity')).toContain('exclusion:idle_stop');
  expect(kpiTerms(input, 'availability')).toEqual({ numerator: '36000', denominator: '36000' });   // 43 200 − 7 200, no stop left
});
it('a 30 min stop coded performance is a 14 t performance line and stays in run time', () => {
  const r = computePeriodAccounting(hdpeShift({ events: [stop('P', '08:00', '08:30', { oeeComponent: 'performance' })] }));
  expect([sumKind(r, 'plan', 'availability'), sumKind(r, 'plan', 'performance')]).toEqual(['0.00000000', '14.00000000']);
});
it('guard (passes in Step 2): D-P5-6: an uncoded stop (component none, the column default) still books 56 t availability, no flag', () => {
  const r = computePeriodAccounting(hdpeShift({ events: [stop('U', '08:00', '10:00', { oeeComponent: 'none', reasonCodeId: null })] }));
  expect(sumKind(r, 'plan', 'availability')).toBe('56.00000000');
  expect(flagsOf(r, 'plan')).not.toContain('oee_component_ignored');
});
it('O4: a coded stop whose component is none keeps 56 t availability and is flagged oee_component_ignored', () => {
  const r = computePeriodAccounting(hdpeShift({ events: [stop('N', '08:00', '10:00', { oeeComponent: 'none', reasonCodeId: 'r-no-loss' })] }));
  expect(sumKind(r, 'plan', 'availability')).toBe('56.00000000');
  expect(flagsOf(r, 'plan')).toContain('oee_component_ignored');
});
it('a stop coded quality keeps availability and is flagged oee_component_ignored', () => { /* 56 t availability, flag on the line */ });
// loss-statement.spec.ts (extend)
it('O2: plan-ledger schedule_exclusion lines show as idleNoDemand inside grossAttributed', () => {
  expect(figuresOf(lines({ availability: '10', schedule_exclusion: '56' }))).toMatchObject({ idleNoDemand: '56.00000000', grossAttributed: '66.00000000' });
});
```

- [ ] **Step 2: Run** `npx jest test/fixtures/oee-component-stops.spec.ts --selectProjects fixtures` and `npx jest src/domain/accounting src/v2/loss-statement --selectProjects unit`. Expect FAIL except the guard.
- [ ] **Step 3: Implement.** Engine versions: bump `ACCOUNTING_ENGINE_VERSION` (idle stops excluded on the capacity ledger and attributed as idle on the plan ledger; performance stops as rate loss; ignored components flagged) and `KPI_ENGINE_VERSION` (idle time leaves the KPI scheduled time). Re-check `segmentation.ts` ≤ 400 lines and functions ≤ 40 (X27). Regenerate the OpenAPI files.
- [ ] **Step 4: Run** Step 2's commands plus `npx jest src/domain/kpi --selectProjects unit` and `npx jest test/fixtures/loss-accounting.spec.ts test/fixtures/kpi-engine.spec.ts test/fixtures/cause-allocator.spec.ts --selectProjects fixtures`. T20/T21, the D0 day (A 87.5 %), must stay green. Then run `INT test/integration/kpi-results.int-spec.ts test/integration/loss-statement.int-spec.ts`; from `D:\`, `npx vitest run src/features/plan-dashboard src/features/pla-analytics src/api/v2`; lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): computed basis books idle stops as exclusions and performance stops as rate loss (5.6, D03)"`.

### Task 5.11: First-out by occurrence start; derates one rule in ledger and KPI, capped (D01, D06, D07)

**Files:**
- Create: `src/domain/accounting/occurrence-starts.ts` (+ `.spec.ts`), `src/domain/accounting/derate-cap.ts` (+ `.spec.ts`), `test/fixtures/first-out-occurrence.spec.ts`, `test/fixtures/derates.spec.ts`
- Modify: `src/domain/accounting/cause-allocator.ts` (`allocateCauses(active, rule, starts?)`), `segmentation.ts:193-196` (passes the starts; stores each segment's capped derates, T11.1), `src/domain/accounting/accounting.types.ts` (`Segment.derates: CappedDerate[]` instead of `LossEvent[]`), `src/domain/kpi/downtime-allocation.ts` (`allocateDowntime(events, window, asOf, options?)`, caller `downtime-measures.ts`), `src/domain/kpi/calendar-basis.ts:100-105`, `src/domain/accounting/ledger-common.ts:282-293` (`isDerate` = slowdown or fractional downtime), `src/domain/accounting/claims.ts:75-82` (reads `segment.derates[].fraction`, the capped value), `src/domain/kpi/ideal-time.ts` (`timeTerms(segments, derateComponent)`), `src/domain/kpi/period-kpis.ts` (passes the policy's `derateComponent`)
- Modify (frontend, R7): `src/features/plan-dashboard/model/display.ts` `FLAG_LABELS` (`derate_capped`: "Overlapping slowdowns capped at 100 %") and its Vitest case

**Interfaces:**
- Produces: `occurrenceStarts(input: Pick<PeriodAccountingInput, 'events' | 'occurrences'>): ReadonlyMap<string, Date>`. It uses `occurrences[].start`, else the earliest `start` of the occurrence's events.
- Produces: `allocateCauses(active: readonly LossEvent[], rule?: OverlapAllocation, starts?: ReadonlyMap<string, Date>): SegmentCause[]`. First-out ranks occurrences by `starts.get(occurrenceId) ?? event.start`, then `occurrenceId`.
- Produces: `allocateDowntime(events, window: BoundedInterval, asOf: Date, options?: { rule?: OverlapAllocation; starts?: ReadonlyMap<string, Date> }): CauseSeconds[]` (≤ 4 parameters).
- Produces: `interface CappedDerate { event: LossEvent; fraction: Dec; capped: boolean }`; `cappedDerates(derates: readonly LossEvent[], rule: OverlapAllocation, starts: ReadonlyMap<string, Date>): CappedDerate[]`. Σ is at most 1.
  - `first_out`: by occurrence start, each takes `min(fraction, 1 − Σ earlier)`.
  - `equal_share`: when Σ > 1, each is scaled by `1 / Σ`.
  - Flag `DERATE_CAPPED = 'derate_capped'`.
- Produces: segmentation calls `cappedDerates` once per segment and stores the result on `Segment.derates`. `claims.ts` (ledger) and `timeTerms` (KPI) read the same stored fractions, so ledger and KPI cap alike by construction (T11.1).
- Produces: `timeTerms(segments: readonly Segment[], derateComponent: 'performance' | 'availability' = 'performance'): TimeTerms`. With `availability`, `stopped` gains Σ `segment.derates[].fraction` × seconds of each segment without a full stop.
- Occurrence starts of fractional derates come from their in-window events only (dependency 3, T11.3).

- [ ] **Step 1: Write the failing tests**

```ts
// first-out-occurrence.spec.ts — stop A 08:40–09:40 split at 09:00 into A1, A2 (occurrence oA); stop B 08:50–09:20 (oB); first_out
it('the split stop keeps its allocation: oA 3600 s / 28 t, oB 0 (today 2400 s / 1200 s) (D01)', () => {
  const events = [stop('A1', '08:40', '09:00', { occurrenceId: 'oA' }), stop('A2', '09:00', '09:40', { occurrenceId: 'oA' }), stop('B', '08:50', '09:20')];
  const input = hdpeShift({ events, policy: { overlapAllocation: 'first_out' } });
  expect(secondsByOccurrence(allocateDowntime(events, DAY_WIN, AS_OF, { rule: 'first_out', starts: occurrenceStarts(input) })))
    .toEqual({ oA: 3600, B: 0 });
  expect(lineQuantityByOccurrence(computePeriodAccounting(input), 'plan', 'availability')).toEqual({ oA: '28.00000000' });
});
// derates.spec.ts — two 0.6 slowdowns 09:00–10:00
it('two 0.6 derates never claim more than 100 %: first_out 16.8 t + 11.2 t, flagged (D07)', () => {
  // equal occurrence starts: the occurrence id breaks the tie, so D1 ranks first
  const r = computePeriodAccounting(hdpeShift({ events: [derate('D1', '09:00', '10:00', '0.6'), derate('D2', '09:00', '10:00', '0.6')],
    policy: { overlapAllocation: 'first_out' } }));
  expect(performanceByEvent(r)).toEqual({ D1: '16.80000000', D2: '11.20000000' });
  expect(flagsOf(r, 'capacity')).toContain('derate_capped');
});
it('equal_share scales both to 14 t', () => { /* 14.00000000 each */ });
it('derateComponent availability: a 0.5 fractional stop for 2 h is 28 t availability in the ledger and 3600 s stopped in the KPI (D06)', () => {
  const input = hdpeShift({ events: [stop('F', '08:00', '10:00', { impactMode: 'fractional', impactFraction: '0.5' })], policy: { derateComponent: 'availability' } });
  expect(sumKind(computePeriodAccounting(input), 'capacity', 'availability')).toBe('28.00000000');
  expect(kpiValue(computePeriodKpis(kpiInput(input)), 'availability')).toBe('0.91666667');   // (43 200 − 3 600) / 43 200
});
```

- [ ] **Step 2: Run** `npx jest test/fixtures/first-out-occurrence.spec.ts test/fixtures/derates.spec.ts --selectProjects fixtures` and `npx jest src/domain/accounting src/domain/kpi --selectProjects unit`. Expect FAIL.
- [ ] **Step 3: Implement.** Update every caller of `allocateDowntime` to the options form. Add the label. Engine versions: bump `ACCOUNTING_ENGINE_VERSION` and `KPI_ENGINE_VERSION` (first-out by occurrence start; derates capped and treated alike). Re-check `segmentation.ts` ≤ 400 lines and functions ≤ 40 (X27).
- [ ] **Step 4: Run** Step 2's commands, `npx jest --selectProjects fixtures` (`cause-allocator.spec.ts` must still hold its property: ledger stop seconds = KPI seconds per cause, both rules), `INT test/integration/kpi-results.int-spec.ts test/integration/downtime-calendar-basis.int-spec.ts`, lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): first-out ranks occurrences by their start; derates capped and treated alike in ledger and KPI (5.11, D01, D06, D07)"`.

### Task 5.12: One rule for planned overrun, unknown time and starvation in ledger and KPI (D04, D08, D09)

**Files:**
- Create: `src/accounting/engine-input.ts` (`engineInput` moved out of the file 5.0 Step 3 recorded: `accounting-run.service.ts:343` at HEAD, or P4's `run-preparation.ts` / `accounting-inputs.loader.ts`; if P4 already took it out of `accounting-run.service.ts`, edit it where it is and skip the move, T12.6), `src/domain/kpi/unknown-time.ts` (+ `.spec.ts`), `test/fixtures/ledger-kpi-parity.spec.ts`
- Modify:
  - `test/fixtures/support/hdpe-engine.ts`: `hdpeShift` gains `flow?` (the D09 case, T12.5).
  - `src/domain/accounting/segmentation.ts`: `boundaries` cuts at `plannedEnd`; `isExcluded` excludes only the planned part.
  - `src/domain/accounting/time-lines.ts`: an overrun piece gets `scheduleClass: 'unplanned'` and the flag `planned_overrun`.
  - `src/domain/accounting/period-accounting.ts`: export `withStarvation`.
  - `src/accounting/accounting-run.service.ts` (or the `engineInput` caller after P4): the KPIs get `withStarvation(input)`.
  - `src/domain/kpi/period-kpis.ts`: unknown-net terms and the cohort marker; the OEE time terms take every event, the DA measures take `recordedEvents(input)` (O5).
  - `src/domain/kpi/operational-oee.ts`: P and OEE carry `provisional` reason `unknown_time_in_run` when U > 0 (an existing `actuals_incomplete` reason wins); reason `no_known_time` when S′ = 0 and U > 0 (O3, T12.2).
  - `src/v2/reports/unknown-time-sql.ts`: `UNKNOWN_NUMERATOR` / `UNKNOWN_DENOMINATOR` skip marked rows, tested with `COALESCE(k."cohort" ? 'unknownTimeExcluded', false)` because `kpi_results.cohort` is nullable (`kpi-result.entity.ts:85`, T12.3). `UNKNOWN_EXCLUDED` keeps adding U for marked rows too, so `GroupTerms.unknownExcluded` and `noKnownTime` (`domain/kpi/aggregate.ts:107-113`) and the reliability-trend sum keep working (T12.2). `UNKNOWN_TIME_TERMS` gains `availability` (numerator and denominator), `performance` and `oee` (denominator) for unmarked rows (S-d). The doc comment states the rule.
  - `src/v2/reports/oee-report.ts`: calls `kpiGroups` with `excludeUnknownTime: true`, so old and new rows in one window share one basis (S-d).
  - Frontend (R7): `src/features/plan-dashboard/model/display.ts` `FLAG_LABELS` (`planned_overrun`: "Planned stop ran past its planned end — overrun is unplanned"), `src/features/downtime-analysis/model/kpi-display.ts` (`unknown_time_in_run`: "Provisional: output during unknown state time"), their Vitest cases.
- Test: `test/integration/downtime-unknown-time.int-spec.ts` (old rows still adjusted, new rows not adjusted twice, engine = SQL), `test/integration/maintenance-overrun.int-spec.ts`

**Interfaces:**
- Produces: `withStarvation(input: PeriodAccountingInput): PeriodAccountingInput` (today's `:81-84`). It is deterministic, so `computePeriodAccounting(raw)` and the KPIs see the same derived stops.
- Produces: `recordedEvents(input: PeriodKpiInput): readonly LossEvent[]`: the events without `starvedFrom`. Downtime durations and counts, breakdowns, MTBF / MTTR, scheduled / controllable availability and onstream factor use them until P7 7.7 (O5).
- Produces: `unknownSecondsOf(timeline: readonly StateSegment[], segments: readonly Segment[]): Dec`: unknown state seconds inside the KPI's non-excluded segments, so unknown time inside an excluded stop is not removed twice (T12.7); `netOfUnknown(terms: TimeTerms, unknown: Dec): TimeTerms` (`scheduled − U`, clamped at 0, `stopped` unchanged, so R − U, as `unknown-time-sql.ts`); `UNKNOWN_TIME_EXCLUDED_COHORT = 'unknownTimeExcluded'` (T12.4).
- Produces: `computePeriodKpis` applies `netOfUnknown` to the OEE time terms, scheduled and controllable availability, onstream factor and MTBF exposure when `stateTimeline` is present. It puts `cohort.unknownTimeExcluded = true` on those drafts.

- [ ] **Step 1: Write the failing tests**

```ts
// ledger-kpi-parity.spec.ts — Day 3 Nov, 43 200 s, 28 t/h; parity = ledger availability seconds = KPI (S − R)
it('a planned stop 08:00–10:00 with planned end 09:30: 42 t planned + 14 t unplanned overrun; KPI A 83.33 % (D04)', () => {
  const input = hdpeShift({ events: [stop('PM', '08:00', '10:00', { scheduleClass: 'planned', plannedEnd: tehran('09:30') })] });
  const r = computePeriodAccounting(input);
  expect(availabilityByClass(r, 'plan')).toEqual({ planned: '42.00000000', unplanned: '14.00000000' });
  expect(linesOf(r, 'plan').find((l) => l.scheduleClass === 'unplanned')?.flags).toContain('planned_overrun');
  expect(kpiValue(computePeriodKpis(kpiInput(input)), 'availability')).toBe('0.83333333');
});
it('the same stop when planned stops do not reduce availability: 1.5 h excluded, 14 t overrun booked; KPI A = 36 000 / 37 800', () => {
  /* ledger: schedule_exclusion planned_stop 42 t (capacity), availability 14 t unplanned; KPI availability '0.95238095' */
});
it('1 h unknown state time and a 1 h stop: OEE A = 36 000 / 39 600; the row says unknownTimeExcluded (D08)', () => {
  const drafts = computePeriodKpis(kpiInput(hdpeShift({ events: [stop('S', '12:00', '13:00')] }), { unknown: ['08:00', '09:00'] }));
  expect(kpiValue(drafts, 'availability')).toBe('0.90909091');   // S′ = 43 200 − 3 600 = 39 600, R′ = 39 600 − 3 600 = 36 000
  expect(drafts.find((d) => d.metric === 'availability' && d.scope.level === 'period')?.cohort).toMatchObject({ unknownTimeExcluded: true });
});
it('O3: with U > 0, P and OEE are provisional unknown_time_in_run and A × P × Q = OEE (308 t made, 11 h of ideal time)', () => {
  // good = gross = 308 t at 28 t/h → ideal time 39 600 s; S′ 39 600, R′ 36 000
  const drafts = computePeriodKpis(kpiInput(hdpeShift({ good: '308', events: [stop('S', '12:00', '13:00')] }), { unknown: ['08:00', '09:00'] }));
  expect(['availability', 'performance', 'quality', 'oee'].map((m) => kpiValue(drafts, m as KpiMetric)))
    .toEqual(['0.90909091', '1.10000000', '1.00000000', '1.00000000']);   // 36 000/39 600 · 39 600/36 000 · 1 = 39 600/39 600
  const row = (m: string) => drafts.find((d) => d.metric === m && d.scope.level === 'period');
  expect([row('performance'), row('oee')].map((d) => [d?.quality, d?.reason])).toEqual([['provisional', 'unknown_time_in_run'], ['provisional', 'unknown_time_in_run']]);
});
it('a period whose scheduled time is all unknown answers no_known_time, not no_scheduled_time (T12.2)', () => { /* unknown 06:00–18:00 → availability null, reason no_known_time */ });
it('starvation from DRY1 (2 h, feed route, no buffer) is in Extruder1 OEE availability and the ledger, not in DA durations (D09, O5)', () => {
  /* hdpeShift({ flow }) with the flow fixture of flow-propagation.spec.ts: OEE availability '0.83333333' ((43 200 − 7 200) / 43 200);
     downtime_external numerator '0' (DA keeps recorded stops until P7 7.7); capacity availability line 56 t (2 h × 28) with cause event = the DRY1 stop */
});
it('ledger availability seconds equal KPI (OEE) stopped seconds on the D04, D08 and D09 fixtures (parity)', () => { /* loop over the three inputs above */ });
// downtime-unknown-time.int-spec.ts (extend)
it('guard (passes in Step 2): an older run is still adjusted in report SQL', async () => { /* unmarked rows → known-time value */ });
it('a run calculated after P5 is not adjusted twice (cohort marker read NULL-safe)', async () => { /* marked row → known-time value, once */ });
it('R8: the same period gives the same scheduled availability through the engine (new run) and through report SQL (old run)', async () => {
  /* one period, 1 h unknown, 1 h stop: the P5 run (marked) and a copy of its rows with the marker removed (as before P5)
     both report scheduled availability '0.90909091' through `kpiGroups` */
});
```

- [ ] **Step 2: Run** `npx jest test/fixtures/ledger-kpi-parity.spec.ts --selectProjects fixtures`, `npx jest src/domain/kpi src/domain/accounting src/accounting src/v2/reports --selectProjects unit` and `INT test/integration/downtime-unknown-time.int-spec.ts test/integration/maintenance-overrun.int-spec.ts`. Expect FAIL except the guard.
- [ ] **Step 3: Implement.** Move `engineInput` first, so `accounting-run.service.ts` stays at or under 400 lines. Engine versions: bump `ACCOUNTING_ENGINE_VERSION` (planned overrun cut at the planned end) and `KPI_ENGINE_VERSION` (unknown time net in OEE with P / OEE provisional; derived starvation in OEE availability, DA on recorded stops; overrun unplanned). Re-check `segmentation.ts` ≤ 400 lines and functions ≤ 40 (X27).
- [ ] **Step 4: Run** Step 2's commands, `npx jest --selectProjects fixtures`, `INT test/integration/kpi-results.int-spec.ts test/integration/plant-flow.int-spec.ts test/integration/unit-state.int-spec.ts test/integration/kpi-reports-scope.int-spec.ts`; from `D:\`, `npx vitest run src/features/plan-dashboard src/features/downtime-analysis`; lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): planned overrun, unknown time and starvation follow one rule in ledger and KPIs (5.12, D04, D08, D09)"`.

### Task 5.9: Period exclusion follows the calendar (T04, P4 B28)

**Files:**
- Modify: `src/domain/accounting/segmentation.ts:157-170` (`isExcluded` reads the schedule spans only; the `input.periodExcluded` short-circuit goes), `src/domain/reliability/state-coverage.ts:85-90` (`scheduledIntervals(window, excluded)` loses its `periodExcluded` parameter and short-circuit too; callers `src/domain/kpi/state-kpis.ts:43-47` and `src/v2/reliability/unit-state-v2.service.ts:170`, which passes `false` today), so state coverage and 5.12's U follow the same spans as OEE (T9.1), `src/periods/period-rebuild.service.ts` (comparison key + kept-date sync), `src/accounting/run-input-hash.ts:33` (keeps hashing `is_excluded`; it is now always fresh)
- Create: `src/periods/exclusion-sync.ts`
- Test: `src/domain/accounting/period-accounting.spec.ts` is 418 lines, so the new case goes in `src/domain/accounting/exclusion-spans.spec.ts`; `src/domain/reliability/state-coverage.spec.ts` (create if absent); `test/integration/period-exclusion-sync.int-spec.ts`

**Interfaces:**
- Consumes: `PeriodRebuildService.rebuildDays`, `dayBlockers`, `lockPeriod` (P4 4.5); `requestRecalculation`.
- Produces: the rebuild compares desired and current periods by (`utc_start`, `utc_end`, `grain`, `is_excluded`, `exclusion_kind`).
- Produces: `syncKeptExclusions(manager: EntityManager, scope: { tenantId: string; unitId: string; dates: readonly string[] }): Promise<string[]>`. On each kept date, after its locks, it sets `is_excluded` / `exclusion_kind` from the date's current pieces (every piece excluded → excluded, D-P4-4) and returns the changed period ids. The caller queues their recompute (reason `calendar_republished`). Approved revisions then get proposals through `onInputsChanged` (decision 3).

- [ ] **Step 1: Write the failing tests**

```ts
// exclusion-spans.spec.ts
it('a stale periodExcluded no longer excludes a period whose spans are scheduled (T04)', () => {
  const r = computePeriodAccounting({ ...hdpeShift({ events: [stop('S', '08:00', '10:00')] }), periodExcluded: true, periodExclusionKind: 'holiday' });
  expect(sumKind(r, 'plan', 'availability')).toBe('56.00000000');
});
// state-coverage.spec.ts
it('scheduledIntervals follows the spans only: a scheduled window with no excluded span is all scheduled (T9.1)', () => {
  expect(scheduledIntervals(DAY_WIN, [])).toEqual([DAY_WIN]);
});
// period-exclusion-sync.int-spec.ts (HDPE 2 × 12 h calendar, Extruder1 computed)
it('removing a wrong holiday on 3 Nov un-excludes both periods and recalculates them', async () => {
  await env.publishWithHoliday('2026-11-03'); expect(await env.excluded('2026-11-03')).toEqual([true, true]);
  await env.republishWithout('2026-11-03', { regenerateFrom: '2026-11-03' });
  expect(await env.excluded('2026-11-03')).toEqual([false, false]);
  expect(await env.queuedRecomputes('2026-11-03')).toBe(2);
});
it('an approved 2 Nov keeps its periods, gets its flags synced and an open restatement proposal', async () => {
  /* approvePeriodOn(env, ext1, '2026-11-02') with holiday; republish without it →
     keptDates ['2026-11-02'], is_excluded false on the same period ids, one open period_change_proposals row each */
});
```

- [ ] **Step 2: Run** `npx jest src/domain/accounting src/domain/reliability src/domain/kpi --selectProjects unit` and `INT test/integration/period-exclusion-sync.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement.** Engine versions: bump `ACCOUNTING_ENGINE_VERSION` and `KPI_ENGINE_VERSION` (exclusion from the schedule spans only, in segmentation and state coverage). Re-check `segmentation.ts` ≤ 400 lines and functions ≤ 40 (X27).
- [ ] **Step 4: Run** Step 2's commands plus `INT test/integration/unit-state.int-spec.ts test/integration/cadence-switch.int-spec.ts test/integration/calendars-api.int-spec.ts test/integration/baseline-recalc.int-spec.ts test/integration/month-close.int-spec.ts`, then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): period exclusion follows the calendar; approved days get restatement proposals (5.9, T04)"`.

### Task 5.10: Outputs counted once per authority; `GoodQty` is good, not gross (I04, I05)

**Files:**
- Create: `src/periods/output-events.loader.ts` (`OUTPUT_EVENTS_SQL` and `toOutputEvent` moved from `actuals-inputs.loader.ts`, + `LEFT JOIN integration_connections c ON c.id = e.source_connection_id` for `c.source_type`), `src/domain/actuals/period/output-origin.ts` (+ `.spec.ts`)
- Modify: `src/domain/actuals/period/output-distribution.ts` (`PeriodOutputEvent.origin`; 367 lines at HEAD plus P3's `sourceKind`: if `origin` would pass 400, first move the candidate filters into `src/domain/actuals/period/output-candidates.ts`, T10.3), `src/periods/period-actuals.compute.ts` (`candidates.pi_output_ef` ← `origin === 'pi'`; `mqtt` output events join the `mqtt` candidate's output path when no MQTT signal exists; `manual` stays P3's `manualCandidate`), `src/plant-model/stream-inputs.loader.ts:114-123` (same origin column)
- Modify: `src/attribute-mapping/event-field-catalog.ts:184` (`rule('GoodQty', 'goodQuantity', 'number')` with no alias; the former alias becomes its own rule `rule('Quantity', 'quantity', 'number')`, gross as before, so a gross `Quantity` never turns into good and scrap is never added twice, T10.2; field def "Good quantity: stored as gross = good + scrap"), the attribute mapper's event builder (`quantity = goodQuantity + (defectiveQuantity ?? 0)` when `goodQuantity` is set)
- Test: `src/domain/actuals/period/output-origin.spec.ts`, `src/periods/period-actuals.compute.spec.ts`, `src/attribute-mapping/event-field-catalog.spec.ts`, `src/attribute-mapping/attribute-mapper.spec.ts`, `test/integration/periods-actuals.int-spec.ts` (extend)

**Interfaces:**
- Produces: `type OutputOrigin = 'pi' | 'mqtt' | 'manual'`; `outputOrigin(row: { sourceKind: string; connectionSourceType: string | null }): OutputOrigin`.
  - `sourceKind === 'manual'` → `manual`.
  - connection type `mqtt` → `mqtt`.
  - anything else (`pi_web_api`, or no connection for `source` / `imported` legacy rows) → `pi`.
  - `derived` rows are not output candidates (unchanged).
- Produces: `PeriodOutputEvent.origin: OutputOrigin`. Each candidate distributes only its own origin's events.

- [ ] **Step 1: Write the failing tests**

```ts
// period-actuals.compute.spec.ts — Day 3 Nov, one HD5502 slice, primary pi_output_ef
it('a PI and a manual output event for the same hour count once (I04)', () => {
  const a = compute([slice()], inputs({ outputs: [output('pi1', '09:00', '10:00', '28', 'pi'), output('m1', '09:00', '10:00', '28', 'manual')] }));
  expect(a.get(SLICE)?.gross).toBe('28.00000000');
});
it('a PI and an MQTT output event for the same hour count once (04 row 5.10, T10.1)', () => {
  const a = compute([slice()], inputs({ outputs: [output('pi1', '09:00', '10:00', '28', 'pi'), output('q1', '09:00', '10:00', '28', 'mqtt')] }));
  expect(a.get(SLICE)?.gross).toBe('28.00000000');
});
it('guard (passes in Step 2): with manual as primary the same input gives 28 t from the manual event', () => { /* primarySource manual → 28.00000000 */ });
// output-origin.spec.ts
it('a connection of source_type mqtt gives origin mqtt; no connection gives pi', () => {
  expect([outputOrigin({ sourceKind: 'source', connectionSourceType: 'mqtt' }), outputOrigin({ sourceKind: 'imported', connectionSourceType: null })]).toEqual(['mqtt', 'pi']);
});
// attribute-mapper.spec.ts
it('GoodQty 26 and ScrapQty 2 store gross 28 and rejects 2, so good stays 26 (I05)', () => {
  expect(mapped({ GoodQty: 26, ScrapQty: 2 })).toMatchObject({ quantity: '28', defectiveQuantity: '2' });
});
// event-field-catalog.spec.ts
it('Quantity stays gross and is no alias of GoodQty (T10.2)', () => {
  expect(mapped({ Quantity: 28, ScrapQty: 2 })).toMatchObject({ quantity: '28', defectiveQuantity: '2' });
});
```

- [ ] **Step 2: Run** `npx jest src/domain/actuals src/periods src/attribute-mapping --selectProjects unit` and expect FAIL except the guard.
- [ ] **Step 3: Implement.** Move the SQL first, so `actuals-inputs.loader.ts` loses lines before any P5 line is added (X20). Engine version: bump `ACTUALS_ENGINE_VERSION` (outputs grouped by origin, one candidate each).
- [ ] **Step 4: Run** Step 2's command, `npx jest test/fixtures/period-actuals.spec.ts test/fixtures/measurement-hierarchy.spec.ts --selectProjects fixtures` and `INT test/integration/periods-actuals.int-spec.ts test/integration/unit-streams.int-spec.ts test/integration/typed-attribute-mapping.int-spec.ts`. Then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): output events count once per source authority; GoodQty maps to good (5.10, I04, I05)"`.

### Task 5.13a: Signals have no sample cap: paged per-slice summaries (I08)

**Files:**
- Create: `src/domain/actuals/paged-quantity.ts` (+ `paged-quantity.spec.ts`), `src/periods/signal-page-quantifier.ts`, `src/periods/signal-samples.loader.ts` (keyset pages; the sample loading moves out of `actuals-inputs.loader.ts`)
- Modify: `src/periods/actuals-inputs.loader.ts` (no raw sample arrays: every signal reaches compute as a `SignalInput.summary`, fresh or stored, P3 3.8b), `src/periods/period-signal-summaries.ts` (fresh summaries from the quantifier), `src/periods/period-actuals.compute.ts` (the `truncated` / `too_many_samples` branch deleted), `src/signals/sample-store.ts` (`samplesPage(manager, { tenantId, signalId, after: Date | null, to: Date, limit })`)
- Modify: `src/config/schema/calendar.config.ts` (`PERIOD_SAMPLE_CAP` → `PERIOD_SAMPLE_PAGE_SIZE = 10_000`, `@Min(1000) @Max(100000)`), `src/config/app-config.spec.ts:81`, root `.env.example` (`:273`), `docker-compose.yml` `x-backend-env` (pass-through, no default repeated)
- Test: `test/integration/actuals-sample-paging.int-spec.ts`

**Interfaces:**
- Produces: `pageWindows(window: TimeWindow, pageEnds: readonly Date[]): TimeWindow[]`. It cuts `window` at the last sample instant of each page. The boundary sample belongs to both neighbours, so counter deltas and trapezoid integrals add up exactly.
- Produces: `combineQuantities(parts: readonly SignalQuantity[]): SignalQuantity`.
  - quantity = Σ, or `null` if any part is `null`;
  - observed intervals concatenated and merged;
  - findings unioned by code;
  - coverage recomputed from the merged intervals.
- Produces: `SignalPageQuantifier.quantify(manager: EntityManager, input: { tenantId: string; signal: EngineSignal; window: TimeWindow; pageSize: number }): Promise<SignalQuantity>`. It reads keyset pages of at most `pageSize` (`observed_at > after ORDER BY observed_at`, plus the boundary sample) and calls `quantifySignal` per page window.

- [ ] **Step 1: Write the failing tests**

```ts
// paged-quantity.spec.ts — 3 600 samples, 1 Hz counter rising 28 t/h, pages of 500
it('paged equals single-pass for a counter and a rate signal', () => {
  expect(paged(samples, counter, WIN, 500)).toEqual(quantifySignal(samples, counter, WIN));
  expect(paged(rateSamples, rate, WIN, 500)).toEqual(quantifySignal(rateSamples, rate, WIN));
});
it('review focus 5: a rollover and a gap exactly at a page boundary give the single-pass result', () => {
  expect(paged(withRolloverAt(samples, 500), counter, WIN, 500)).toEqual(quantifySignal(withRolloverAt(samples, 500), counter, WIN));
  expect(paged(withGapAt(samples, 1000), counter, WIN, 500)).toEqual(quantifySignal(withGapAt(samples, 1000), counter, WIN));
});
// actuals-sample-paging.int-spec.ts — Day 3 Nov, MQTT counter every 0.5 s (86 400 samples, above the old 50 000 cap)
it('a 2 Hz counter over the 12 h shift gives 336 t by counter delta, no too_many_samples (I08)', async () => {
  await env.insertCounterSamples(env.fq1001, DAY_SHIFT_3NOV, { everyMs: 500, ratePerHour: 28 });
  await env.computeActuals(periodId);
  expect(await env.currentSliceActuals(periodId)).toMatchObject({ gross: '336.00000000', method: 'counter_delta' });
  expect(await env.findingCodes(periodId)).not.toContain('too_many_samples');
});
```

- [ ] **Step 2: Run** `npx jest src/domain/actuals src/periods src/config --selectProjects unit` and `INT test/integration/actuals-sample-paging.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement.** Engine version: bump `ACTUALS_ENGINE_VERSION` (every signal from a paged summary; no sample cap).
- [ ] **Step 4: Run** Step 2's commands plus `INT test/integration/periods-actuals.int-spec.ts test/integration/actuals-sample-horizon.int-spec.ts` and `npx jest test/fixtures/actuals-engine.spec.ts --selectProjects fixtures`, then lint and typecheck. Expect PASS. `grep -rn "PERIOD_SAMPLE_CAP\|too_many_samples" server/pro-act-backend/src` should find only stored-history labels, if any.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): signal actuals from paged per-slice summaries, no sample cap (5.13a, I08)"`.

### Task 5.13b: Late data recomputes inside a policy window; reconciled periods get a proposal (I12)

**Files:**
- Modify: `src/periods/policy-bodies.ts` (`SourceAuthorityPolicy.lateDataWindowDays: number`, default `45`, parse 1–400, a stored body without it → 45), `contracts/policies/source_authority.schema.json` (optional key: not in the body's `required` list, which P6 6.4d also edits, T13b.3), `contracts/policies/defaults/source_authority.default.json`, `src/v2/source-authority/source-authority-v2.dto.ts` (`@IsOptional() @IsInt() @Min(1) @Max(400) lateDataWindowDays?`), its view, `src/periods/period-sweep.job.ts` (`queueSettled`: per-unit windows, no `<> 'reconciled'` filter, reads `current_production_periods`; the doc comment at `:33` names the policy window instead of "`ACTUALS_RECHECK_DAYS` (default 7)"), `src/config/schema/calendar.config.ts` (`ACTUALS_RECHECK_DAYS` removed, `:34-37`; `ACTUALS_SETTLE_SECONDS` kept), `.env.example` (`:271`), `docker-compose.yml` (`:133`), `deploy/analysis/env-vars.md:78` (`ACTUALS_RECHECK_DAYS` and its `7` removed from the row; shared with P6 6.6, owner P6, P5 edits only `:78`; X7, S-e)
- Modify (frontend): the source-authority form (`src/features/integration-console/source-authority/*`) shows a "Late data window (days)" field (default 45); `src/api/v2/types/source-authority.ts`; its payload test
- Test: `src/periods/policy-bodies.spec.ts` (shared with P6, owner P6: own cases only), `src/periods/late-windows.spec.ts` (pure), `test/integration/late-data-window.int-spec.ts`; `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: `policyBodiesInForce` (approved only after P6 6.1a); `onInputsChanged` (unchanged).
- Produces: `lateWindowsOf(policies: ReadonlyMap<string, SourceAuthorityPolicy>, unitIds: readonly string[]): Map<string, number>`. The window of a unit is the one of its approved `source_authority` version in force for `measurement: 'output'` and `productId: null` (T13b.2). A unit without one gets `LATE_DATA_WINDOW_DEFAULT_DAYS = 45` and one debug log line per sweep, never a throw (T13b.1). The sweep reads approved versions in bulk, not through the per-unit `current()` that answers 422 `POLICY_NOT_APPROVED` after P6 6.3a. `queueSettled(manager, tenantId: string, now: Date): Promise<number>` passes `unnest($units, $windows)`.
- No engine version change: the sweep only decides which periods recompute; the calculation is unchanged.

- [ ] **Step 1: Write the failing tests**

```ts
// late-data-window.int-spec.ts (Extruder1 computed, Day 3 Nov approved; MQTT counter)
it('a sample inserted 10 days after the period end recomputes the approved day and opens a proposal (I12)', async () => {
  await env.insertSample(env.fq1001, '2026-11-03T08:00:00Z', { insertedAt: '2026-11-13T14:30:00Z' });
  await env.sweep(new Date('2026-11-13T15:00:00Z'));
  await env.drainActuals();
  expect(await env.openProposals(periodId)).toHaveLength(1);
});
it('guard for the window (queues nothing at HEAD too, env default 7): with lateDataWindowDays 7 the same sample queues nothing', async () => {
  /* first assert the write: an output / product-null source-authority version with lateDataWindowDays 7 → 201
     (RED here: 400 on the unknown key), approved by a second person; then sweep → 0 queued */
});
it('a unit without an approved output source-authority version uses 45 days and the sweep does not throw (T13b.1)', async () => {
  /* no approved output version for ext1 → the 10-day-late sample still queues one recompute */
});
// late-windows.spec.ts
it('lateWindowsOf takes the output, product-null version per unit, else 45 (T13b.2)', () => {
  expect(lateWindowsOf(new Map([['ext1', authority({ lateDataWindowDays: 7 })]]), ['ext1', 'bag1'])).toEqual(new Map([['ext1', 7], ['bag1', 45]]));
});
// policy-bodies.spec.ts
it('a stored source_authority body without lateDataWindowDays reads 45; 0 and 401 are refused', () => { /* parse */ });
```

- [ ] **Step 2: Run** `npx jest src/periods --selectProjects unit` and `INT test/integration/late-data-window.int-spec.ts`. Expect FAIL (the window-7 case fails on the 400).
- [ ] **Step 3: Implement**, then regenerate the OpenAPI files.
- [ ] **Step 4: Run** Step 2's commands plus `INT test/integration/period-settle-recompute.int-spec.ts test/integration/reconciliation-late-corrections.int-spec.ts test/integration/source-authority*.int-spec.ts` and `npx jest src/config --selectProjects unit` (hygiene and `.env.example` parity). From `D:\`, run `npx vitest run src/features/integration-console src/api/v2`. Then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): late data recomputes inside the source-authority window; approved days get proposals (5.13b, I12)"`.

### Task 5.14: A partial reason split from a PLA message prefills the coding (decision 15, P3-6 follow-up)

**Files:**
- Modify: `src/intake/adapters/mqtt/gateway/handlers/reason-split.ts` (`reasonWeightsOf` partial result with weights), `pla-declared.handler.ts` (partial branch: writes the prefill through the coding path as `CONNECTOR_ACTOR` with `reason_code_id` left null, unlike P3's complete splits, which set the largest weight; `coding_state` stays `uncoded`; N1 replacement rule unchanged; X16)
- Modify (T14.1, writer on save, stored list on read):
  - Write side: people save through `weightedReasonColumns` → `normaliseReasonWeights` (`src/v2/production-events/reason-weight-columns.ts:77-101`), which keeps refusing Σ ≠ 100 % (`REASON_WEIGHTS_SUM`) and one-reason splits; the DTO is unchanged. Only the handler's partial branch stores a partial list, and the coding path refuses a partial list from any actor other than `CONNECTOR_ACTOR`.
  - Read side, `src/domain/events/reason-weights.ts` (347 lines): `storedReasonWeights` (`:338-347`) accepts any stored list with ≥ 1 valid entry whose Σ loss − Σ recovery ≤ 1 (else `null`); `isWeighted` (`:307`) is true for any list with ≥ 1 entry (doc: "a stored split: two or more reasons, or a gateway partial"); `fractionsOf` keeps Σ = 1. Callers keep working: `declared-lines.ts:40` already prefers weights over `reasonCodeId`; `lossWeightTotal` gives 0.5 for a one-entry 0.5 partial, so `src/reconciliation/declared-state.ts:90` takes gross from the coded part only (unchanged formula, test added); `domain/accounting/reason-split.ts` (computed basis) never sees a partial, because only PLA production-loss events carry one.
  - `src/domain/accounting/declared-lines.ts:56-66` (`shareQuantities`).
- Modify: `src/v2/production-events/production-event-v2.view.ts` (+ `uncodedShare`)
- Modify (frontend): `src/features/event-hub/components/reason-split-section.tsx` (read-only row "Uncoded share 15 % — from the PLA message; code it to account for it"), `src/features/event-hub/model/reason-split.ts`, `hooks/use-reason-split.ts` (Save needs 100 %, as today), `src/api/v2/types/events.ts` (`ProductionEventView.uncodedShare: string | null`), `reason-split.test.tsx`
- Test: `reason-split.spec.ts` (P3's), `src/domain/accounting/declared-ledger.spec.ts`, `src/domain/events/reason-weights.spec.ts` (397 lines; new cases in `reason-weights-partial.spec.ts`), `test/integration/mqtt-gateway-partial-split.int-spec.ts`; `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: P3 `reasonWeightsOf`, `GatewayCodeResolver.reason`, `CONNECTOR_ACTOR`, the coding path.
- Produces: `reasonWeightsOf(...)` returns one of:
  - `{ kind: 'weights'; weights }` (unchanged);
  - `{ kind: 'partial'; weights: ReasonWeight[]; uncodedShare: string }`: weights of resolved codes only, 8 dp, `uncodedShare = 1 − Σ`;
  - `{ kind: 'invalid'; reason }`.
- Produces: `shareQuantities(shortfall: Dec, weights: readonly Dec[]): Dec[]`. Each share is `shortfall × w`. The last share takes the remainder only when Σ w = 1.
- Produces: `ProductionEventV2View.uncodedShare: string | null` (8 dp when Σ stored weights < 1, else `null`).

- [ ] **Step 1: Write the failing tests**

```ts
// reason-split.spec.ts
it('sample 2: shares 0.5 + 0.35 → partial with weights and 0.15 uncoded (decision 15)', () => {
  expect(reasonWeightsOf([s('FEED-STARVED', 0.5), s('PROC-SCREEN', 0.35)], 54, known)).toEqual({ kind: 'partial',
    weights: [{ reasonCodeId: 'r-feed', weight: '0.50000000' }, { reasonCodeId: 'r-screen', weight: '0.35000000' }], uncodedShare: '0.15000000' });
});
it('an unknown code joins the uncoded share (review focus 3)', () => {
  expect(reasonWeightsOf([s('FEED-STARVED', 0.5), s('PROC-SCREEN', 0.35)], 54, onlyFeedKnown)).toMatchObject({ kind: 'partial', uncodedShare: '0.50000000' });
});
// declared-ledger.spec.ts — 54 t shortfall
it('0.5 + 0.35 books 27 t + 18.9 t and leaves 8.1 t unaccounted', () => {
  const r = declared({ shortfall: '54', weights: ['0.5', '0.35'] });
  expect(linesOf(r).map((l) => l.quantity)).toEqual(['27.00000000', '18.90000000']);
  expect(residualOf(r, 'plan')).toBe('8.10000000');                                        // 54 − 27 − 18.9
});
it('one stored 0.5 weight and no reasonCodeId books 27 t and leaves 27 t unaccounted — never 54 t through reasonCodeId (T14.1)', () => {
  const r = declared({ shortfall: '54', weights: ['0.5'], reasonCodeId: null });
  expect(linesOf(r).map((l) => l.quantity)).toEqual(['27.00000000']);                        // 54 × 0.5
  expect(residualOf(r, 'plan')).toBe('27.00000000');                                         // 54 − 27
});
// reason-weights-partial.spec.ts
it('a stored one-entry list with Σ ≤ 1 is read and counts as weighted; Σ > 1 is unreadable', () => {
  expect(storedReasonWeights([{ reasonCodeId: 'r-feed', weight: '0.50000000' }])).toEqual([{ reasonCodeId: 'r-feed', weight: '0.50000000' }]);
  expect(isWeighted([{ reasonCodeId: 'r-feed', weight: '0.50000000' }])).toBe(true);
  expect(storedReasonWeights([{ reasonCodeId: 'a', weight: '0.6' }, { reasonCodeId: 'b', weight: '0.6' }])).toBeNull();
});
// mqtt-gateway-partial-split.int-spec.ts (declared Extruder1, day cadence on 4 Nov)
it('sample 2 prefills two reasons, stays uncoded, shows uncodedShare 0.15 and 8.1 t unaccounted', async () => {
  await env.deliver(TOPIC.pla, env.fresh(2));
  const e = await env.eventView('MRN-HDPE-EXT1-PLA-20261104-DAILY');
  expect(e).toMatchObject({ codingState: 'uncoded', reasonCodeId: null, uncodedShare: '0.15000000' });
  expect(await env.statementOf('2026-11-04')).toMatchObject({ unaccounted: '8.10000000' });
});
it('review focus 3: PROC-SCREEN not in the plant tree — FEED-STARVED 0.5 prefilled, uncodedShare 0.5, unknown_code linked, 27 t unaccounted (T14.2)', async () => {
  await env.retireCode('PROC-SCREEN');
  await env.deliver(TOPIC.pla, env.fresh(2));
  const e = await env.eventView('MRN-HDPE-EXT1-PLA-20261104-DAILY');
  expect(e).toMatchObject({ codingState: 'uncoded', reasonCodeId: null, uncodedShare: '0.50000000', reasonWeights: [expect.objectContaining({ weight: '0.50000000' })] });
  expect(await env.linkedQuarantines(e.id)).toContainEqual(expect.objectContaining({ kind: 'unknown_code', delivered: 'PROC-SCREEN' }));
  expect(await env.statementOf('2026-11-04')).toMatchObject({ unaccounted: '27.00000000' });   // 54 − 54 × 0.5
});
it('a person saving 50 % + 35 % is refused with REASON_WEIGHTS_SUM (the writer is checked on save)', async () => { /* PATCH weights 50/35 as omid → REASON_WEIGHTS_SUM; stored prefill unchanged */ });
it('a person completing the split (MECH-VIBRATION 15 %) codes the event and Unaccounted goes to 0', async () => { /* PATCH weights 50/35/15 as omid → coded, unaccounted 0 */ });
it('guard (passes in Step 2): a later complete revision replaces the source prefill while nobody coded; after omid coded it opens source_reason_changed (N1)', async () => { /* … */ });
```

```tsx
// reason-split.test.tsx
it('shows the uncoded share from the server and keeps Save disabled until 100 %', async () => {
  render(<ReasonSplitSection event={eventWith({ uncodedShare: '0.15000000', reasonWeights: W_50_35 })} />);
  expect(screen.getByText(/Uncoded share 15 %/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
});
```

- [ ] **Step 2: Run** `npx jest src/intake/adapters/mqtt/gateway src/domain/events src/domain/accounting src/reconciliation src/v2/production-events --selectProjects unit`, `INT test/integration/mqtt-gateway-partial-split.int-spec.ts` and, from `D:\`, `npx vitest run src/features/event-hub`. Expect FAIL except the guard.
- [ ] **Step 3: Implement**, then regenerate the OpenAPI files. Engine version: bump `ACCOUNTING_ENGINE_VERSION` (a partial split books shortfall × weight per reason, the rest stays unaccounted).
- [ ] **Step 4: Run** Step 2's commands plus `INT test/integration/mqtt-gateway-codes.int-spec.ts test/integration/weighted-reasons.int-spec.ts test/integration/declared-reconciliation.int-spec.ts` and `npx jest test/fixtures/weighted-reasons.spec.ts test/fixtures/declared-accounting.spec.ts --selectProjects fixtures`, then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "feat(foundation/p5): a partial PLA reason split prefills the coding; the rest stays Unaccounted until a person codes it (5.14, decision 15)"`.

### Task 5.7a: "Counts in plant total" flag; report totals count each loss once (F01, decision 19)

**Files:**
- Create: `src/database/migrations/1795200300000-UnitPlantTotalFlag.ts`.
  - `up`: adds `units.counts_in_plant_total boolean NOT NULL DEFAULT true`, then sets it `false` for every unit that reaches a unit with an approved production profile through approved `feed` routes in force (a recursive CTE over `plant_flow_routes`, `route_role = 'feed'`, `state = 'approved'`, `effective_from <= now()` and `(effective_to IS NULL OR effective_to > now())`, T7a.2).
  - `down`: drops the column.
- Create: `src/v2/reports/plant-total.ts` (+ `plant-total.spec.ts`)
- Modify: `src/unit/unit.entity.ts`, `src/v2/units/unit-v2.dto.ts` (`countsInPlantTotal?: boolean` on create and change), `unit-v2.view.ts`, `units-v2-commands.service.ts`, `src/v2/reports/report-scope.ts` (`totalUnitIds`, `totalBasis`, and `countedFeedsCounted` from one query over the approved `feed` routes in force between counted units of the scope, S-c), `src/v2/loss-statement/loss-statement-v2.service.ts` (`foldTotal` over `totalUnitIds`), `src/v2/pla-reports/pla-reports-v2.service.ts` (waterfall fold, reconciliation-trend totals), `src/v2/pla-reports/loss-tree-report.ts` (cells over `totalUnitIds`), `src/v2/pla-reports/reconciliation-trend.ts`, `src/v2/reports/oee-report.ts` (`'total'` group over `totalUnitIds`; unit groups keep every unit), the views of these responses (+ `plantTotal`)
- Modify (frontend types only, R1; UI in 5.7b): `src/features/master-data/api/master-data-types.ts` (`MasterUnitView.countsInPlantTotal`), `PlantTotalV2View` in `src/api/v2/types/loss-statement.ts`, `pla-analytics.ts`, `period-overview.ts` (waterfall) and `reports.ts` (OEE)
- Test: `test/integration/plant-total.int-spec.ts`, `test/integration/units-api.int-spec.ts` (extend), `test/integration/units-migration.int-spec.ts` (create if absent: backfill on the HDPE topology); `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces:
  - `units.counts_in_plant_total`, `Unit.countsInPlantTotal: boolean`, `UnitV2View.countsInPlantTotal: boolean`.
  - `ReportScope.totalUnitIds: string[]`, `ReportScope.totalBasis: 'flagged' | 'all_selected'`, `ReportScope.countedFeedsCounted: string[]`.
  - `totalUnitsOf(units: ReadonlyArray<{ id: string; countsInPlantTotal: boolean }>): { unitIds: string[]; basis: 'flagged' | 'all_selected' }`: the flagged ones (`flagged`), or all of them when there is one unit or none is flagged (`all_selected`), D-P5-7.
  - `interface PlantTotalV2View { countedUnitIds: string[]; leftOutUnitIds: string[]; basis: 'flagged' | 'all_selected'; countedFeedsCounted: string[] }` (S-c).
  - `plantTotalOf(scope: ReportScope): PlantTotalV2View`.
- Every query that already takes `scope.unitIds` keeps taking it for per-unit groups. Only totals and folds switch to `totalUnitIds`.

- [ ] **Step 1: Write the failing tests**

```ts
// plant-total.spec.ts
it('sums only flagged units; one unit or no flagged unit sums them all (review focus 2)', () => {
  expect(totalUnitsOf([u('poly1', false), u('ext1', true)])).toEqual({ unitIds: ['ext1'], basis: 'flagged' });
  expect(totalUnitsOf([u('poly1', false)])).toEqual({ unitIds: ['poly1'], basis: 'all_selected' });
  expect(totalUnitsOf([u('poly1', false), u('dry1', false)])).toEqual({ unitIds: ['poly1', 'dry1'], basis: 'all_selected' });
});
// plant-total.int-spec.ts — POLY1 → Extruder1 feed route (approved), both with profiles and periods on 3 Nov Day; DRY1 (off, no periods);
// POLY1 stops 4 h (112 t at 28 t/h); Extruder1 has the matching 4 h "No powder feed" stop (112 t)
const WINDOW = 'from=2026-11-03T02:30:00Z&to=2026-11-03T14:30:00Z';
it('R feeds E: the plant statement counts the loss once (F01)', async () => {
  await env.setCountsInPlantTotal(env.poly1, false);
  const body = (await env.get(`reports/loss-statement?${WINDOW}`)).body;
  expect(body.total.availability).toBe('112.00000000');                         // today 224 (112 + 112)
  expect(body.total.plantTotal).toEqual({ countedUnitIds: [env.ext1], leftOutUnitIds: [env.poly1], basis: 'flagged', countedFeedsCounted: [] });
});
it('review focus 2: a scope of off units sums the selected units and hides none (T7a.1)', async () => {
  const one = (await env.get(`reports/loss-statement?${WINDOW}&unitIds=${env.poly1}`)).body.total;
  expect([one.availability, one.plantTotal]).toEqual(['112.00000000', { countedUnitIds: [env.poly1], leftOutUnitIds: [], basis: 'all_selected', countedFeedsCounted: [] }]);
  const two = (await env.get(`reports/loss-statement?${WINDOW}&unitIds=${env.poly1}&unitIds=${env.dry1}`)).body.total;
  expect([two.availability, two.plantTotal.leftOutUnitIds, two.plantTotal.basis]).toEqual(['112.00000000', [], 'all_selected']);   // 112 + 0
});
it('the loss tree, the reconciliation trend and the OEE total follow the same units; the unit rows still list both', async () => { /* … */ });
it('two counted units joined by a feed route are named in countedFeedsCounted (S-c)', async () => { /* both flags on → countedFeedsCounted [poly1] */ });
// units-migration.int-spec.ts
it('backfill on POLY1 → DRY1 → Extruder1 → BAG1 with a profile on Extruder1: Extruder1 and BAG1 on, POLY1 and DRY1 off', async () => { /* seeded before 1795200300000 */ });
it('backfill with profiles on Extruder1 and BAG1: only BAG1 on; Extruder1 feeds a profiled unit, so it is off too (transitive rule, T7a.2)', async () => { /* seeded before 1795200300000 */ });
it('a feed route that ended before now() does not turn a unit off', async () => { /* effective_to in the past → unit stays on */ });
```

- [ ] **Step 2: Run** `npx jest src/v2/reports --selectProjects unit` and `INT test/integration/plant-total.int-spec.ts test/integration/units-migration.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement**, then regenerate the OpenAPI files. No engine version change (report totals only).
- [ ] **Step 4: Run** Step 2's commands plus `INT test/integration/loss-statement.int-spec.ts test/integration/pla-reports.int-spec.ts test/integration/kpi-reports-scope.int-spec.ts test/integration/units-api.int-spec.ts test/integration/migrations.int-spec.ts` and `npx jest src/v2/loss-statement src/v2/pla-reports src/v2/units --selectProjects unit`; from `D:\`, `npx vitest run src/api/v2 src/features/master-data`; then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): units flagged 'counts in plant total'; plant statement, loss tree, trend and OEE totals count each loss once (5.7a, F01)"`.

### Task 5.7b: Value, bad actors, scorecard, close materiality and site loss use the flag; UI (F01, F02)

**Files:**
- Modify: `src/v2/reports/loss-value-report.ts`, `loss-value-components.ts` (totals over `totalUnitIds`), `src/v2/reports/bad-actor-sql.ts` (`APPROVED` CTE over `totalUnitIds`), `bad-actor-v2.service.ts`, `src/v2/ops-reports/monthly-scorecard.ts:81-89`, `src/close/month-prerequisites.ts:251-269` (`adjustmentTotals` joins `units` on `counts_in_plant_total`), `src/v2/plant-model/site-loss-v2.service.ts:31-34` (`AND fr."route_role" = 'feed'`; selects `u.counts_in_plant_total`), `src/domain/accounting/site-consolidation.ts:57-103` (boundary = flag; `upstreamUnitIds` = units with an outgoing feed route, for information), the response views (+ `plantTotal`)
- Create (frontend): `src/features/pla-analytics/components/plant-total-note.tsx` (+ test): "Plant total counts Extruder1, BAG1. POLY1, DRY1 feed them and are not added." Unit names come from the units query; renders nothing when `leftOutUnitIds` and `countedFeedsCounted` are both empty. For each id in `countedFeedsCounted` it adds a warning line, "Extruder1 feeds another counted unit: check 'Counts in plant total'." (S-c).
- Modify (frontend): `src/features/master-data/units/unit-form-model.ts` (`countsInPlantTotal` in `UnitDraft`, `UnitBody`, `EMPTY_UNIT` true), `unit-form.tsx` (switch "Counts in plant total", help: "Turn off for units whose output another unit measures again, such as a reactor feeding an extruder"), `unit-columns.tsx`, `src/features/master-data/api/master-data-types.ts`, the types of 5.7b's contract row (`period-overview.ts`, `bad-actors.ts`, `ops-reports.ts`), the PLA statement, loss tree, loss value and bad-actor pages (render `PlantTotalNote` once beside the total), `src/api/v2/payload-contract.test.ts`, their tests
- Test: `test/integration/plant-total-value.int-spec.ts`, `src/domain/accounting/site-consolidation.spec.ts`, `test/integration/plant-flow.int-spec.ts` (site-loss case with an alternate route), `test/integration/month-close.int-spec.ts` (materiality case)

**Interfaces:**
- Consumes: `ReportScope.totalUnitIds`, `PlantTotalV2View`, `plantTotalOf` (5.7a).
- Produces: `SiteLossRow.countsInPlantTotal: boolean`; `consolidateSiteLoss(rows)` skips rows whose unit does not count (one rule with 5.7a). `PlantTotalNote({ plantTotal, units }: { plantTotal: PlantTotalV2View | null; units: ReadonlyArray<{ id: string; code: string }> })`.

- [ ] **Step 1: Write the failing tests**

```ts
// plant-total-value.int-spec.ts (same world as 5.7a; contribution margin 150 USD/t)
it('the loss value total counts the 112 t once: 16 800 USD, not 33 600 (F01)', async () => {
  // LossValueReportView.total is a LossValueGroupView: per-currency `currencies[]` (P2: one USD entry); 112 t × 150 USD/t
  expect((await env.get(`reports/loss-value?${WINDOW}`)).body.total.currencies).toEqual([expect.objectContaining({ currency: 'USD', amount: '16800.00000000' })]);
});
it('bad actors rank only counted units’ lines; the POLY1 asset still ranks through Extruder1’s line charged to its stop', async () => { /* … */ });
it('month-close materiality sums adjustments of counted units only', async () => { /* … */ });
// site-consolidation.spec.ts
it('a unit with only an alternate route stays in the site total; a unit flagged off is left out (F02)', () => {
  expect(consolidateSiteLoss([row('ext1', { upstream: false, counts: true }), row('poly1', { upstream: false, counts: false })]).boundaryUnitIds).toEqual(['ext1']);
});
```

```tsx
// plant-total-note.test.tsx
it('names the counted and left-out units once; nothing when none is left out', () => {
  render(<PlantTotalNote plantTotal={{ countedUnitIds: ['e', 'b'], leftOutUnitIds: ['p', 'd'], basis: 'flagged', countedFeedsCounted: [] }} units={UNITS} />);
  expect(screen.getByText('Plant total counts Extruder1, BAG1. POLY1, DRY1 feed them and are not added.')).toBeInTheDocument();
});
it('warns when a counted unit feeds another counted unit (S-c)', () => {
  render(<PlantTotalNote plantTotal={{ countedUnitIds: ['e', 'b'], leftOutUnitIds: [], basis: 'flagged', countedFeedsCounted: ['e'] }} units={UNITS} />);
  expect(screen.getByText(/Extruder1 feeds another counted unit/)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run** `INT test/integration/plant-total-value.int-spec.ts`, `npx jest src/domain/accounting/site-consolidation.spec.ts --selectProjects unit` and, from `D:\`, `npx vitest run src/features/pla-analytics src/features/master-data/units`. Expect FAIL.
- [ ] **Step 3: Implement.** Load the `traverse-design-system` skill before the UI edits. Regenerate the OpenAPI files. No engine version change (report totals and site consolidation at read time).
- [ ] **Step 4: Run** Step 2's commands plus `INT test/integration/bad-actor-report.int-spec.ts test/integration/plant-flow.int-spec.ts test/integration/month-close.int-spec.ts test/integration/exports.int-spec.ts` and, from `D:\`, `npx vitest run src/features/pla-analytics src/features/rca src/features/master-data src/api/v2`, then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): value, bad actors, scorecard, close and site loss count each loss once; unit flag in the UI (5.7b, F01, F02)"`.

### Task 5.8: A product filter keeps only that product's lines (F11)

**Files:**
- Create: `src/v2/reports/product-lines-sql.ts` (+ `.spec.ts`), `src/v2/reports/product-filter.dto.ts` (`ProductFilterQueryDto`: `@IsOptional() @IsArray() @IsUUID('all', { each: true }) @ArrayMaxSize(50) productIds?: string[]`)
- Modify: `src/v2/pla-reports/pla-reports.dto.ts` (loss tree query extends the mixin), `src/v2/pla-reports/loss-tree-report.ts`, `src/v2/reports/loss-value-report.ts`, `loss-value-components.ts`, `src/v2/reports/bad-actor-sql.ts` and its query DTO (line filter by `l.slice_id → ps.product_id`), `src/v2/reports/report-sql.ts:36-39` (+ `ps."superseded_at" IS NULL`: the period-level downtime filter is the only place with that predicate), `src/v2/reports/downtime-report.ts`, `downtime-bundle-report.ts` (views + `productFilterBasis`)
- Modify (frontend): `src/features/pla-analytics/model/analytics-scope.ts` (`productIds`, sent only when length > 0, like units), the PLA scope band (product filter beside units, enabled products from 5.3a), `src/features/downtime-analysis/` (note "Durations count whole periods that ran the selected product" when `productFilterBasis === 'period'`), `src/api/v2/types/reports.ts` (`productFilterBasis` on the downtime report and bundle views), tests
- Test: `test/integration/product-filter.int-spec.ts`; `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces: `PRODUCT_LINES(alias: string, param: string): string` gives `EXISTS (SELECT 1 FROM "period_product_slices" ps WHERE ps."id" = ${alias}."slice_id" AND ps."product_id" = ANY(${param}::uuid[]))`. No `superseded_at` predicate: a line keeps the slice it was booked on, and the slice resolver supersedes changed slices while results and approved lines keep pointing at them (`slice-resolver.service.ts:34-37`), T8.2. When no product is selected the fragment is `true`.
- Produces: `productFilterBasis: 'period' | null` on the downtime report and bundle views (`'period'` when `productIds` is given).

- [ ] **Step 1: Write the failing tests**

```ts
// product-filter.int-spec.ts — world (T8.1): Extruder1 computed, oee_policy on loss (the 5.1 default); Day 3 Nov (02:30Z–14:30Z, Tehran 06:00–18:00);
//   approved plan leaves HD5502 06:00–10:00 = 112 t (4 h × 28) and TRAIN-B 10:00–18:00 = 192 t (8 h × 24), sequential;
//   grade change HD5502→TRAIN-B 10:00–11:00, no asset, within the 7 200 s standard (a zero-length event is refused: CHK_production_events_interval, end > start);
//   so the slices are HD5502 02:30Z–06:30Z and TRAIN-B 06:30Z–14:30Z, each on its own leaf (plan rate = planning rate, k = 1, both ledgers alike);
//   stops on asset EXT1-Main: HD5502 08:00–09:00, TRAIN-B 12:00–13:00; contribution margin 150 USD/t on both profiles; the day approved.
// Lines (plan = capacity): HD5502 stop 28 t (1 h × 28); TRAIN-B transition_allowance 24 t (1 h × 24) + stop 24 t (1 h × 24) = 48 t; all lines 76 t.
const WINDOW = 'from=2026-11-03T02:30:00Z&to=2026-11-03T14:30:00Z';
it('the loss tree for TRAIN-B keeps only the TRAIN-B lines: 48 t (F11)', async () => {
  const body = (await env.get(`reports/loss-tree?${WINDOW}&productIds=${env.trainB}`)).body;   // default ledger plan, metric qty
  expect(body.totals).toEqual([expect.objectContaining({ unit: 't', amount: '48.00000000' })]);  // today 76
});
it('loss value and bad actors follow the same lines', async () => {
  /* loss value: body.total.currencies [USD '7200.00000000'] (48 t × 150; today 11 400 = 76 × 150);
     bad actors (approved plan lines with an asset): EXT1-Main 24 t (the TRAIN-B stop; unfiltered 52 t = 28 + 24; the grade change has no asset) */
});
it('lines of a slice superseded after approval still filter by their own slice\'s product (T8.2)', async () => {
  /* re-resolve the approved day's slices so the TRAIN-B slice is superseded; approved lines keep its slice_id → TRAIN-B filter still 48 t */
});
it('the downtime product filter ignores superseded slices and says it counts whole periods', async () => {
  /* supersede the TRAIN-B slice → period no longer matches; body.productFilterBasis === 'period' */
});
```

- [ ] **Step 2: Run** `INT test/integration/product-filter.int-spec.ts` and expect FAIL.
- [ ] **Step 3: Implement.** Load the `traverse-design-system` skill before the UI edits. Regenerate the OpenAPI files. No engine version change (report filters only).
- [ ] **Step 4: Run** Step 2's command plus `INT test/integration/pla-reports.int-spec.ts test/integration/bad-actor-report.int-spec.ts test/integration/kpi-results.int-spec.ts`, `npx jest src/v2/reports src/v2/pla-reports --selectProjects unit` and, from `D:\`, `npx vitest run src/features/pla-analytics src/features/downtime-analysis src/api/v2`, then lint and typecheck. Expect PASS.
- [ ] **Step 5: Commit** with `git commit -m "fix(foundation/p5): product filters keep only that product's lines; downtime says it counts whole periods (5.8, F11)"`.

### Task 5.15: Phase 5 exit

**Files:**
- Modify `docs/foundation/08_PHASE_LOG.md`.
- Modify `docs/foundation/07_BUILD_CHECKLIST.md`: P5 rows 5.0, 5.3a / 5.3b, 5.7a / 5.7b, 5.13a / 5.13b and 5.15 added; boxes ticked with commits.
- Modify `plans/DECISIONS.md`. Add one entry, "2026-11-30 — Phase 5 accounting correctness: plan decisions D-P5-1 … D-P5-14 (owner may override)". It also records:
  - D-P5-2's 409 instead of 04's 422;
  - D-P5-6's deviation on component `none` from 04 row 5.6;
  - O1–O5, each marked "controller ruling, standards-based" (the owner may override): O1 HDPE `loss` version effective from the approval instant, no backdating, approved 1–14 Nov days not restated; O2 idle-coded stop attributed on the plan ledger as "Idle — no demand", excluded from the capacity ledger and OEE; O3 S and R net of unknown time, P and OEE provisional (`unknown_time_in_run`) when U > 0; O4 uncoded `none` stays availability, explicitly coded `none` flagged; O5 DA durations keep recorded stops until P7 7.7;
  - the owner decisions applied: N5 (HDPE's 5.1 change by draft + second-person approval through the API: reza drafts, maryam approves) and N3 revised (two-person approval for every role except SuperAdmin, whose self-approval is allowed and marked in the version history), with pointers to "2026-11-30 — Policy sign-off follow-ups N2–N5" and "2026-11-30 — SuperAdmin full access; blocked downstream deferred";
  - that DA time totals stay per unit until P7 7.7.
- Modify `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` §4.3. Add one sentence: "A split whose shares sum below 1 prefills the coding; the remainder stays Unaccounted until a person codes it (decision 15)".

- [ ] **Step 1: Full checks in chunks** (as Task 0.4 of the P0/P1 plan). Expect no failure beyond the green-start list and the P1–P4 / 5.0 deltas.
  - Backend: lint (`npx eslint "{src,test,scripts}/**/*.ts"`, no `--fix`); `npx tsc --noEmit -p tsconfig.json`; `npx jest <folder> --selectProjects unit` folder by folder (B4–B9 chunks); `npx jest --selectProjects fixtures`.
  - Integration: `INT` over every spec this plan touched or created, plus `migrations`, `approval-inbox`, `month-close-*`, `exports*`, `pla-reports*`, `rls-policy-form`.
  - Frontend: `npm run lint`, `npm run typecheck`, then Vitest folder by folder from `D:\`.
- [ ] **Step 2: Grep and version check.**
  - Run `grep -rnE "DECLARED_DEFAULT_UOM|PERIOD_SAMPLE_CAP|ACTUALS_RECHECK_DAYS|\?\? *'t'" server/pro-act-backend/src`. Expect only migrations and stored-history readers.
  - Run `grep -rn "transitionAllowanceInPlan: 'planned'" server/pro-act-backend/src` and `grep -n '"transitionAllowanceInPlan": "planned"' contracts/policies/defaults/oee_policy.default.json` (T15.2). Expect only the parser's history branch and migrations, and nothing in the JSON.
  - Read the four engine version constants and their comments. Each bump of Global Constraints "Engine versions" is there, and the comments name every P5 rule change (T1.8). Record start and end values in the phase log.
- [ ] **Step 3: STOP — owner go-ahead for the as-is snapshot.**
  - Ask: "May I restore the 0.3 dump into `proact_baseline` on proact-test-postgres, start the throwaway API of `BASELINE_RUNBOOK.md` with this branch (port 4014; P5 migrations run on boot), run `p5-hdpe-transition-loss.ts` against it (reza drafts, maryam approves, effective from the approval instant), recalculate the window and export outside the repository? Nothing touches `proact`."
  - Then run the repeatable block of `scripts/foundation/BASELINE_RUNBOOK.md` ("Restore and run") exactly (Global Constraints "Baseline compares"): `$OUT` outside the repository, time facts next to `$OUT`, final compare of the committed `test/baseline/hdpe-2026-11-asis.json` against `$OUT`. Run the script after the health check and before the recalculate line, with `PROACT_API_URL=http://127.0.0.1:4014`; record the approved version's `effectiveFrom` (O1). Never write `hdpe-2026-11-asis.p5.json` or `docs/foundation/time-facts-2026-11-29.txt`.
  - Record in the phase log: the `$OUT` path, the compare output, the job-outcome table and the engine-version table of the block (the new calculation runs carry a `RUN_ENGINE_VERSION` other than `2.9.0+kpi.2.7.11+val.2.8.1`, and actuals runs show `reused = false` with the new `ACTUALS_ENGINE_VERSION`), and the migrations the boot applied.
  - The as-is dump has no measured actuals, so OEE is null on every day there. It checks the ledgers, statements and proposals, not P5's OEE / KPI fixes; those are checked against plant data only through the corrected baseline of Step 4.
- [ ] **Step 4: STOP — owner go-ahead for the corrected-baseline compare.**
  - Needs P4's committed `test/baseline/hdpe-2026-11.json` (4.11b). Without it, record "corrected-baseline compare not run (no 4.11b baseline)" and continue.
  - Ask to repeat P4 Task 4.11b Step 2 with this branch: database `proact_seedweeks_test`, port 4014 (after Step 3's server is stopped), throwaway broker on 1895. The seeder posts `loss` (5.1 constant); after P6 6.2 its approval step (owned by P6) has maryam approve it.
  - Export with the 4.11b Step 3 line, but `BASELINE_OUT` outside the repository (`D:/HMI_Project_Usama/backups/baseline-runs/hdpe-2026-11-seeded-<UTC stamp>.json`), then `npx ts-node scripts/foundation/compare-baseline.ts test/baseline/hdpe-2026-11.json "$OUT"`. Never write `hdpe-2026-11.p5.json`; record the compare result, the job-outcome counts and the new runs' engine versions in the phase log.
  - This export must show non-null Extruder1 OEE (availability, performance, quality, OEE) on the seeded days. Null there means the OEE / KPI fixes of 5.6, 5.11 and 5.12 went unchecked: stop and report.
- [ ] **Step 5: Explain every diff** in the phase log, mapped to a P5 fault ID, read as the runbook's "Reading a phase-exit compare" says (draft days recompute; approved and in-review days stay `revision_locked`, and on approved days a changed hash opens or refreshes a proposal).
  - Expected:
    - D09: Extruder1 OEE availability lower wherever POLY1 or DRY1 stopped (no buffer, F6); DA `downtime_external` unchanged (recorded stops only until P7 7.7, O5).
    - D08: availability-type KPIs where state coverage < 100 %; P and OEE `provisional` with `unknown_time_in_run` there (O3).
    - D01: per-cause allocation on split stops.
    - D04: overrun lines on planned stops with a planned end.
    - D03 / O2: idle-coded stops move from availability to "Idle — no demand" on the plan ledger and to exclusions on the capacity ledger.
    - P01: on the as-is export (Step 3) none: the HDPE `loss` version takes effect at its approval instant (O1), so 1–14 Nov keep `planned`. On the seeded weeks (Step 4) transition lines on computed periods with a grade change, wherever the seeder's `loss` version is in force; Extruder1 is declared, so expect few.
    - 5.14: `uncodedShare` and lower gross on days whose PLA split is partial.
    - Open restatement proposals on approved days whose recalculated figures or input hash moved. Expect hash-only proposals too (equal figures): the P5 engine bumps and 5.5's per-(event, reason) key move every input hash (T5.1). List them, never apply them (decision 3).
  - Expected unchanged:
    - F01 and F02: only Extruder1 has periods.
    - P04, P05: every unit is `t`, unless 5.0 facts (e) / (j) said otherwise.
    - I04, I05, I08, T04: no such data.
  - A diff that maps to no P5 fault is a defect: fix it before the exit. A changed stage that shows only reuse is a missed engine bump: a defect.
- [ ] **Step 6: STOP — owner go-ahead for the dev DB HDPE policy (N5).**
  - Propose: back up first (`pg_dump -Fc proact` to `D:/HMI_Project_Usama/backups/proact-<date>-before-p5.dump`), then `p5-hdpe-transition-loss.ts --dev-db` (reza drafts, maryam approves, effective from the approval instant, O1), then `--dry-run` again, which lists nothing.
  - This needs P6 6.2 merged. Without it, or without the owner's go, record "HDPE transition policy still `planned` on `proact` (owner)".
- [ ] **Step 7: e2e (owner go).**
  - Run `npx playwright test e2e/personas/hdpe-settings-operations.spec.ts` and the specs that `grep -rln "loss-statement\|loss-tree\|bad-actors\|reason split\|units" e2e/personas` lists.
  - Run them only against what the owner allowed in Steps 3–6 (Playwright reuses `:8070` / `:4004`, `playwright.config.ts:22,47-58`).
  - A spec that would write to `proact` without a go is listed as not run.
- [ ] **Step 8: Role check on screen, on the 4014 stack only** (`proact_seedweeks_test`, re-seeded with 4.11b Step 2 if the RAM-backed container lost it, through a frontend started with `VITE_API_BASE_URL=http://127.0.0.1:4014/api`).
  - The check writes (omid completes a split; reza drafts and maryam approves), and before P6 6.3a some GETs seed policies, so opening these pages on `proact` writes too. It never runs on `proact` unless the owner answers a separate STOP that names those writes ("On `proact` the role check would complete one reason split as omid, draft and approve one policy, and, before P6 6.3a, seed policy versions on first read. May I?"), and only after P6 6.3a has merged (T15.1). Without that answer, record "role check on the 4014 stack only".
  - Check as admin, reza, omid, sara, leila and farid at `<name>@hdpe-train.mpc`, add darya for the money pages and maryam for the approval.
  - Pages:
    - PLA statement: the two transition rows, the "Idle — no demand" row and the plant-total note.
    - Loss tree with a product filter.
    - Loss value.
    - Bad actors.
    - Unit form "Counts in plant total" (admin, bahram).
    - Product page "Enabled at this plant".
    - Event page of a 4 Nov day message: "Uncoded share 15 %"; omid completes the split; sara sees no Save.
    - Period page of a day with an idle-coded stop.
    - Downtime → Overview availability with the coverage note and the product-filter note.
    - Plant settings → source authority "Late data window".
    - Stop policy → transition allowance: no "planned" choice.
  - Record per role what was seen:
    - omid sees no money and no unit or product writes;
    - sara reads only;
    - reza approves, never his own draft (403, N3 revised); maryam approves reza's transition draft; admin is not used as an approver (its self-approval, allowed by N3 revised and marked "Self-approved (SuperAdmin)", is pinned by P6's tests);
    - farid reads the reliability figures with the unknown-time note.
- [ ] **Step 9: Merge check with P6.** Record `git diff --name-only $(git merge-base fix/foundation HEAD) HEAD` ∩ the P6 branch, and the rules of "Files shared with P6" (each shared file has one owner). If P6 merged first, confirm every new P5 integration spec whose world builds its own tenant calls `approvedPlantRules(world)`; worlds on the shared builders get it by default (X10). Add the P5 rows (source-authority `lateDataWindowDays`, T13b.1 behaviour; the 5.1 / 5.3a shared files) to P6's shared-files table, or list them for the controller if P6's plan is closed (X6).
- [ ] **Step 10: Commit** with `git add docs/foundation/08_PHASE_LOG.md docs/foundation/07_BUILD_CHECKLIST.md docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md plans/DECISIONS.md && git commit -m "docs(foundation/p5): phase 5 exit — baseline diffs mapped to P5 faults, proposals listed, roles checked, plan decisions recorded"`. No baseline or time-facts file is committed: the compares live in the phase log (Global Constraints "Baseline compares").

## Left for later phases (not in this plan)

- **Phase 7, 7.7 (F03–F06, F09):**
  - full downstream recalculation;
  - feed shares;
  - buffer draw-down;
  - first-out across upstream stops inside `flow-propagation.ts` `merged()` (D-P5-11);
  - removal of the manual "No powder feed" stops, which duplicate starvation in DA time totals (D-P5-7).
- **Phase 7, 7.3 (P08):** the default-product fallback for non-`normal` profile modes (`slice-resolver.service.ts:192-197`).
- **Product-exact downtime KPIs:** per-slice breakdown cells in the KPI engine (D-P5-8). Not scheduled. It goes to the owner with the 03 §4 "product-level PLA" item.
- **Phase 8:**
  - drop the `planned` branch of `parseOeePolicy` and `withoutAllowance` once no stored version or shown run uses it;
  - drop the `transitionExcess` sum figure if the frontend no longer reads it;
  - delete the attribute-mapping catalog (the `GoodQty` fix lives there until then).
