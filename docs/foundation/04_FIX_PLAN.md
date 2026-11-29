# 04 · Fix plan: phase by phase

> **For agentic workers:** this is the master plan. Each phase gets its own step-by-step TDD plan in `docs/superpowers/plans/` once the owner has answered [05_DECISIONS_NEEDED.md](05_DECISIONS_NEEDED.md). Execute with superpowers:subagent-driven-development (recommended) or superpowers:executing-plans.

**Goal:** fix every fault in [02_CURRENT_STATE.md](02_CURRENT_STATE.md), give every setting a single owner, and fit the product to the owner's constraints below — without breaking approved history.

**Architecture:** the time foundation goes first (everything depends on plant time). Currency and MQTT simplification are independent and can run alongside it. The configurable shift/day cadence comes next, because it replaces the daily-calendar mechanism that several accounting faults sit on. Accounting correctness follows, then configuration clean-up, hygiene and deletion of dead code.

**Tech stack:** NestJS 11, TypeORM 0.3, PostgreSQL 15, React 18, Vite, TanStack Query, Jest, Vitest, Playwright.

**Spec:** [01_PLA_DA_PHILOSOPHY.md](01_PLA_DA_PHILOSOPHY.md) (domain rules) · [02_CURRENT_STATE.md](02_CURRENT_STATE.md) (fault IDs) · [03_TARGET.md](03_TARGET.md) (target model) · owner constraints below · answers in [05_DECISIONS_NEEDED.md](05_DECISIONS_NEEDED.md).

## Owner constraints (29 Nov 2026)

| # | Constraint | Where handled |
|---|---|---|
| K1 | The only OT source is the **MQTT gateway**; all data comes from it | Phase 3 |
| K2 | Keep the MQTT connection simple; the owner provides each payload schema and we parse it into our model | Phase 3 |
| K3 | Declared PLA events arrive **per shift or per day** (a faulty weigher forces day); the cadence must be configurable | Phase 4 |
| K4 | Week start configurable | Phase 1 |
| K5 | **USD only** — remove the second currency entirely | Phase 2 |
| K6 | UTC in the whole backend; the frontend converts for display | Phase 1 |
| K7 | No duplicated configuration | Phases 1, 6 (single-owner map below) |

## Global constraints

- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited.
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update`, regenerate `src/api/v2/schema.d.ts`.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: change backend DTOs and frontend payloads in the same task.
- Approved revisions are immutable. A fix that changes figures recalculates drafts only; approved days get a restatement proposal (decision 3).
- Integration tests run only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`). Seeding and full-plant e2e only after the owner says go.
- Files ≤ 400 lines, functions ≤ 40 lines, no `any`, no `console.log`, no new dependency without asking.
- Tests per task (fixtures for maths, integration for SQL, Vitest for UI); lint + typecheck + the touched suites before a task is done; run tests in chunks, Vitest from `D:\`.
- Record each answered decision in `plans/DECISIONS.md`; refer to the product as Traverse Forge.

## Review focus (inputs no single task's tests cover by default)

| # | Condition | Expected behaviour | Pinned in |
|---|---|---|---|
| R1 | A daylight-saving day (23 h / 25 h) in a non-Iran zone, on both shift and day cadence | Periods cover the real day; no gap, no overlap | Task 1.3, 4.4 |
| R2 | A day-level PLA message arrives for a unit on shift cadence (or the reverse) | Flagged on the day with the one-click "account this day per day"; never silently missing | Task 4.7 |
| R3 | An MQTT correction with the same `event_revision`, or a corrected end time earlier than before | Conflict raised (same revision) or applied (higher revision); never dropped silently | Task 3.5 |
| R4 | A timestamp without an offset (`2026-11-03T06:00:00`) on the API or MQTT | 400 / quarantine with the field name; never read in the server's zone | Task 1.2, 3.5 |
| R5 | A report window that spans a cadence switch, or a month with both shift and day periods | Each period keeps its own grain; totals still add up; wording says "mixed" | Task 4.8 |

---

## Phase map

```mermaid
flowchart LR
  P0["P0 Safety net<br/>baseline · branch"] --> P1["P1 Time foundation<br/>UTC · plant clock · week start"]
  P0 --> P2["P2 USD only"]
  P0 --> P3["P3 MQTT gateway intake<br/>(needs payload schemas)"]
  P1 --> P4["P4 Shift / day cadence"]
  P3 --> P4
  P4 --> P5["P5 Accounting correctness"]
  P1 --> P6["P6 Configuration clean-up"]
  P5 --> P7["P7 Plant model · downtime · RCA hygiene"]
  P6 --> P7
  P2 --> P8["P8 Delete dead code · final verification"]
  P7 --> P8
```

| Phase | Size | Can start | Blocks on |
|---|---|---|---|
| P0 Safety net | S | immediately after decisions | decisions 1–3 |
| P1 Time foundation | M | after P0 | decisions 4–8 |
| P2 USD only | M | after P0, parallel to P1 | decisions 9–11 |
| P3 MQTT gateway intake | L | after P0; mappers wait for schemas | decisions 12–15 + **payload schemas** |
| P4 Shift / day cadence | L | after P1 and P3.1–3.5 | decisions 16–18 |
| P5 Accounting correctness | L | after P4 | decisions 19–21, 30 |
| P6 Configuration clean-up | M | after P1 | decisions 22–26 |
| P7 Hygiene | M | after P5, P6 | decision 30 |
| P8 Delete and verify | M | last | decisions 10, 13, 27, 29 |

---

## Phase 0 — Safety net

| Task | What | Test / exit |
|---|---|---|
| 0.1 | Record the owner's answers as one `plans/DECISIONS.md` entry; reverse the old D08 currency decision and the 2026-10-10 entries explicitly | Entry merged |
| 0.2 | One branch for every phase: `fix/foundation` (created 29 Nov from `feat/forge-redesign`, decision 1) | Done |
| 0.3 | **Regression snapshot (step 1 of F0)** from the Marun HDPE-TRAIN 1–14 Nov test data as it is (built on the wrong 3 × 8 h calendar, F8 — good enough to catch unintended changes, not the truth about Marun): pg_dump `proact` (read-only) → restore into `proact-test-postgres` (:5434) → export per day the statement figures, loss lines by kind/reason, downtime KPIs and OEE to `server/pro-act-backend/test/baseline/hdpe-2026-11-asis.json`; script `scripts/foundation/compare-baseline.ts` diffs a later run against it with a per-figure tolerance of 0. Used through Phases 1–3. The dev DB is never recalculated | Script re-run without changes gives zero diffs |
| 0.4 | Green start: run lint, typecheck and unit suites in chunks; record pre-existing failures in the phase log so later tasks are not blamed | Log committed |
| 0.5 | **One configuration module (owner, 29 Nov: operational values live in `.env`, not in code).** `src/config/app-config.ts`: one typed, class-validator-checked config read from `process.env` once at start-up; the process refuses to start and lists every invalid key. Each key's default is defined once (in the config schema) and documented in `.env.example`; `docker-compose.yml` passes values through without repeating defaults. All ~70 keys now read through scattered `process.env` / `envInt(name, default)` move into it. Hardcoded operational constants become keys: `RAW_RETENTION_DAYS=30`, `SAMPLE_RETENTION_DAYS=90`, `CALENDAR_HORIZON_DAYS=90`, `CALENDAR_BACKFILL_DAYS=366`, `PERIOD_MATERIALIZE_MAX_DAYS=92`, `REPORT_MAX_WINDOW_DAYS=400`, `FLOW_MAX_DEPTH=8` (one value for engine and recalc), `MQTT_MAX_FUTURE_SKEW_SECONDS=300`, `MQTT_MAX_PAST_DAYS=400`, `MQTT_SESSION_EXPIRY_SECONDS`, `MQTT_KEEPALIVE_SECONDS=60`, `PERIOD_SAMPLE_CAP` (until 5.13 removes the cap). **Not in env** — plant business rules stay versioned plant settings in the DB: reminder timings (`NOTIFY_*` move to plant settings, decision 26), `CONCURRENT_PRODUCTS` (per unit, 6.6), flow look-back and buffer-level age (flow policy), coding gates, micro-stop, duplicate window, RCA triggers, cadence. `TZ=UTC` is fixed and asserted, not configurable. PI and external-report keys go with their code in P8 | Start-up with an invalid key fails with its name; hygiene test: no `process.env` / `envInt` outside `src/config`; test: every schema key appears in `.env.example` with the same default |

Every later phase ends by running 0.3's compare; each diff must map to a fault ID fixed in that phase.

---

## Phase 1 — Time foundation (K4, K6, K7)

Faults: T05, T06, T12, T13, T14 · Tehran heuristics (02 §9) · `@IsISO8601` instants without offset.

| Task | What | Files (main) | Test |
|---|---|---|---|
| 1.1 | Pin `TZ=UTC` for Node (Dockerfile, compose, `main.ts` assert) and `TimeZone=UTC` on the Postgres pool | `src/database/data-source.ts`, `src/main.ts`, `docker-compose*.yml`, backend Dockerfile | Suite run under `TZ=Asia/Tehran` gives identical output; `SHOW TimeZone` = UTC |
| 1.2 | Shared validators: `@IsInstant()` (RFC 3339 with `Z` or `±HH:MM`, seconds) replaces `@IsISO8601` on every instant field (~72); `@IsOperationalDate()` (`YYYY-MM-DD`, Gregorian) on date fields. Contract change → OpenAPI | `src/common/validation/instant.validator.ts` (new), v2 DTOs | DTO spec: `…T06:00:00` → 400; `Z`, `+03:30` pass |
| 1.3 | **Plant clock**: one server service + SQL helper + `GET /v2/plant-clock` returning `{ timeZone, dayStart, weekStart, weekendDays, financialCalendar }` in force at an instant; `operationalDateAt(instant)`, `dayWindow(date)`, `weekKey`, `monthKey` | `src/domain/time/plant-clock.ts` (new), `src/calendar/plant-clock.service.ts` (new), `v2/calendars/` | Fixtures: Tehran day start 06:00; New York DST day; version with 07:00 effective-dated |
| 1.4 | **Time zone single owner = plant (tenant)**: site and calendar-version zone must equal it (422 on mismatch); tenant-only / site-only readers move to the plant clock; migration drops `sites.timezone`, `calendar_versions.timezone` after backfill check | `calendar/`, `v2/sites/`, `v2/reports/bad-actor-sql.ts`, `notifications/`, `exports/export-labels.ts` | 422 on mismatch; bad-actor window starts at local day start |
| 1.5 | **Day start single owner = calendar version in force**: site value derived read-only; `dayStart` removed from `loss_accounting` (policy version bump); unit overrides must equal the site version's day start; day start must equal a shift start (T06); remove `00:00` fallbacks | `calendar/calendar-versions.service.ts`, `periods/loss-accounting-policy.ts`, `v2/reports/calendar-basis-sql.ts` | Report day bucket = `local_date` under 07:00; draft with day start off a shift boundary → 422 |
| 1.6 | **Week start, weekend, financial calendar = explicit plant settings**: week start required at plant creation (no "Automatic"), editable; weekend days and financial calendar editable on Plant settings; reports and month close read the same values; delete Tehran rules (`week-start.ts`, `month-close-policy.ts`), the DB default `monday`, the backend Monday and frontend Saturday fallbacks; tzdata check covers every zone in use | `domain/calendar/week-start.ts`, `domain/close/month-close-policy.ts`, `tenant/`, `v2/administration/hierarchy/`, `src/features/admin/plants/`, `src/features/settings/` | Create without `weekStart` → 400; changing weekend moves close deadlines; reports and close use the same month |
| 1.7 | **Operational-day fixes**: close "current month", alerts, work items, bad actors, SLA reminders, reconciliation queue and reversible-line look-backs use `operationalDateAt` | `close/`, `notifications/`, `v2/reconciliation/reversible-lines.ts` | 03:00 local on the 1st belongs to the previous day and month |
| 1.8 | **Frontend: one plant-clock hook** (`usePlantClock`) in `src/lib/dates`; delete duplicate helpers (`plant-local-time.ts`, second `plantToday`, `plant-time.ts`, two day-start hooks); business windows use the day start; user-entered plant-local times converted to UTC by one helper | `src/lib/dates/`, `src/features/ux-kit/` | Vitest: 04:00 Tehran → previous production day; hygiene test forbids removed helpers |

Exit: compare-baseline shows only diffs caused by T14-type day bucketing; every page checked as admin, reza, omid, sara, leila, farid.

---

## Phase 2 — USD only (K5)

Faults made moot: P09, P10, T11. Contract changes: 5 `/v2/fx-rates*` routes removed, currency enums narrowed.

| Task | What | Test |
|---|---|---|
| 2.1 | Read-only data check (IRR rows per valuation table, FX rows, RCA claims, policies) — once the DB is up | Counts recorded in the phase log |
| 2.2 | Valuation policy v4: `reportingCurrencies = ['USD']`, no FX fields; DTO requires `['USD']`; parser still reads v1–v3 for history | `test/fixtures/policies.spec.ts`: v4 parses; `['USD','IRR']` → 422 |
| 2.3 | Narrow every currency list to USD: RCA cost and claim, PDF, bad actors, portfolio, cause report, valuation-rate DTO (`CURRENCY_NOT_REPORTED` → USD only) | DTO specs: IRR → 400 |
| 2.4 | Remove FX from the backend: controller, service, entity registration, approval kind `fx-rate`, recalc subject `fx_rate`, proposal reason `fx_rate_changed`, readiness FX check; `fx.ts` reduced to pass-through | `valuation.spec` fixtures give USD-only totals with no FX ids; route-guard allowlist test passes |
| 2.5 | Migration: `CHECK (currency IS NULL OR currency='USD')` on `valuation_rates`, the four valuation tables and `rca_actions.claimed_currency` | Int-spec: IRR insert fails |
| 2.6 | **Delete IRR and FX data** (decision 10 + F3, lab environment, no archive): migration deletes IRR valuation rows and IRR policy bodies (immutability trigger lifted only inside the migration) and drops `fx_rates`; `down` recreates the empty `fx_rates` table only (data loss accepted by the owner) | Int-spec on test DB: up leaves no IRR row and no `fx_rates`; down recreates an empty table |
| 2.7 | Exports: CSV keeps one value column in USD (second pair removed, decision 11), PDF USD only | `export-valuation.spec.ts`, `export-pdf.spec.ts` |
| 2.8 | Frontend: delete `display-currency`, FX tab/route/detail, `CurrenciesPart`, FX policy fields, currency selects (fixed USD); keep `formatCurrencyAmount` | Vitest finance flows; typecheck |
| 2.9 | Seeders and e2e: remove FX steps from marun-train and demo-showcase; update `e2e/finance-valuation.spec.ts` | e2e after go-ahead |

---

## Phase 3 — MQTT gateway intake (K1, K2)

Faults: I01, I02, I03, I06, I07, I09, I11, I13, I15, I16, I18, D13. **Tasks 3.3–3.4 wait for the owner's payload schemas.**

| Task | What | Test |
|---|---|---|
| 3.1 | Move the shared event-ingest path (`integration/pi-frame-ingest.service.ts`, `master-data-code-resolver.service.ts`) to `src/intake/events/`; MQTT downtime no longer depends on PI modules | Downtime-feed int-spec passes with PI modules not loaded |
| 3.2 | PI, external reports, CSV jobs, contract-v1 profiles and attribute mappings behind an env flag (default off); removed from menus and setup guide | App boots with flag off; route allowlist updated |
| 3.3 | **Message-type registry**: one module per schema in `06_MQTT_PAYLOAD_CONTRACT.md` (`pla_declared`, `downtime_stop`, `measurement`, `gateway_status`; decision 12: the gateway publishes tags); each = topic + JSON Schema (ajv, already in use) + `schema_version` + typed mapper | Fixture per schema → expected event; invalid payload quarantined with the failing field path |
| 3.4 | **Code mapping**: unit code → `units.code`, equipment → asset code, reason → leaf reason code, shift → calendar shift name, product/grade → product code; one alias table only where gateway codes differ; unknown code → event uncoded + review item; unknown unit → quarantine + bind + replay | Unknown reason → uncoded + review item; alias resolves |
| 3.5 | **Ingestion correctness**: revision-first ordering (time only as tie-break); same id + same revision + different content → `order_conflict`; event ids namespaced by connection; time rules (offset required, future skew, max age) on every message type; `production_date` Gregorian and within ±1 day of the window; transient handler errors retried with backoff before quarantine | I01/I02 fixtures; two sites with the same `event_id` stay separate; `+0330` and naive times quarantined |
| 3.6 | **Unmapped message never becomes a loss**: unknown template/type → quarantine (D13) | Fixture: unknown type → quarantine, no event |
| 3.7 | **Gateway health and feed monitoring**: status topic; last message per type per unit; expected cadence per unit (from P4 setting) → "no PLA for 3 Nov shift B by 15:00" alert; Prometheus counters (received, quarantined, conflicts, lag) | Alert fires once after the SLO window; counters exported |
| 3.8 | **Retention and growth**: raw MQTT kept **30 days** (decision 27): `raw_observations` moves from monthly to daily partitions so the window is exact (`RAW_RETENTION_DAYS=30`); `raw_identities` / `source_objects` pruned at the same window (late corrections checked against the event's `current_source_revision`); parsed events kept permanently; measurement samples kept per follow-up F2 (per-period summaries stored so a restatement never needs expired raw data); broker session expiry ≥ outage budget | Int-spec: day-31 partition dropped, day-29 kept; a 40-day-old correction with a higher revision still applies; recompute of a 60-day-old period gives the same actuals |
| 3.9 | **Authority simplified**: one source per unit (MQTT); `manual` allowed as an explicit override with a candidate (I06); stale detection real (I07) or removed | Fixture: manual override produces actuals |
| 3.10 | **Connectivity UI slimmed**: connection, message types (topic + schema version, read-only), code aliases, health; the profile wizard, field-path overrides and `marun/hdpe/...` templates removed | Vitest; page checked as admin, mina |

---

## Phase 4 — Shift / day cadence, configurable per unit (K3)

Faults: T01, T02, T03, T07, T08, I10, P06, F07, F10. Design: calendars are never rewritten; a day period is the union of that operational day's shift instances.

| Task | What | Test |
|---|---|---|
| 4.1 | Migration: `production_events.production_date` (date) and `shift_name` + index; backfill from `operationalDateAt(start)` | Backfill equals plant-clock value for every row |
| 4.2 | **Cadence setting**: table `unit_period_grains (unit_id, from_date, grain shift|day, reason, created_by, approved_by)`, effective by operational date, maker-checker, backdating allowed only onto days not yet approved; replaces `loss_accounting.grain`, `dayStart`, `accountingUnitId` | Overlapping rows refused; backdate onto an approved day → 422 |
| 4.3 | Periods: `grain` column and `retired_at`; overlap and unique constraints ignore retired rows; reads go through a view that hides retired periods | Int-spec: retired periods invisible; constraints hold |
| 4.4 | **Period builder**: grain day → one period from first shift start to last shift end of the operational date (gaps become unscheduled spans); grain shift → one per shift instance | DST 23 h / 25 h day; partial exclusion → still one day period |
| 4.5 | **Switch service** both ways for unapproved days: retire the old periods, build the new ones, recalculate | shift → day → shift on an unapproved day; approved day → 422 |
| 4.6 | **Matching** by unit + `production_date` (+ `shift_name` when grain = shift) in the declared ledger, the declared approval check and declared review — no exact-window equality | OT window 00:00–24:00 vs plant day 06:00 matches and is flagged as window mismatch |
| 4.7 | **Mismatch flags**: `declared_grain_mismatch`, `declared_unknown_shift`, `declared_date_window_mismatch`; review action "Account this day per day" writes the grain row for that day (two people) | Day event under shift grain → flag + action switches the day |
| 4.8 | Remove the daily-calendar switch, grain guard and `spansOperationalDay` (≈ 690 lines); views read `period.grain`; mixed-grain windows worded "mixed" | Existing daily periods still read as day; mixed-month statement adds up |
| 4.9 | Plan leaves for day periods; declared day target per product (P06) | Day target = Σ that day's plan leaves for the slice product |
| 4.10 | Settings page: per-unit cadence timeline; mode label per unit, never plant-wide (F10); shift/crew views on day-grain days show "This day was recorded as one daily total, so there are no separate shift or crew figures. Open the day to see its totals." (F4) | Checked as admin, reza, sara, omid |
| 4.11 | **Correct the Marun setup and regenerate the test data (step 2 of F0, owner's go-ahead):** HDPE-TRAIN calendar becomes 2 × 12 h from 06:00 Tehran (Day 06:00–18:00, Night 18:00–06:00, F8); Extruder1 cadence set per unit (day with weigher-fault days, shift otherwise); two weeks of HDPE test data (stops, PLA messages per the 06 contract, approvals, lots, investigations) regenerated by a committed seeder `scripts/marun-train/seed-test-weeks.ts` that publishes through the MQTT intake; new baseline `test/baseline/hdpe-2026-11.json` for Phases 5–8 | Seeder re-run on an empty test DB gives the same baseline; day = union of Day + Night shifts; planned 336 t per shift, 672 t per day |

Limit (decision 18): day grain only on the declared basis.

---

## Phase 5 — Accounting correctness (wrong numbers)

| Task | Faults | What | Test |
|---|---|---|---|
| 5.1 | P01 | Transition allowance per decision 20: grade changes are demand-driven, so the plan has no grade-change time → `transitionAllowanceInPlan = loss` for every plant (new default, HDPE-TRAIN migrated by a new policy version); lines split "within standard" / "over standard" | Fixture: 8 h at 28 t/h, 2 h change within standard → transition loss 56 t, 0 unaccounted |
| 5.2 | P02 | Plan overlap checked per unit for single-stream units | Two baseline plans A and B same week, one unit → 422 |
| 5.3 | P03 | Running product per decision 21: payload product → `grade_transition` events → plan → default profile; evidence splits slices; other-product evidence flagged, not dropped | A→B change at 10:00 splits slices; B rate used after 10:00 |
| 5.4 | P04, P05 | UoM required on every quantity; case-insensitive compare; `offgrade_uom` loaded; mismatched units refused with a flag (no `'t'` default) | kg vs t standard → flag, not 1000× |
| 5.5 | D02 | Declared basis uses the reason version in force at the event start, mapping rules and overrides; tenant-null codes refused | Re-run of an old day after a default change keeps its classification |
| 5.6 | D03 | Computed basis honours the stop's OEE component (idle / none / performance) | Stop coded "idle" → no availability line |
| 5.7 | F01, F02 | Plant totals per decision 19 (units flagged "counts in plant total"); statement, loss tree, trends, bad actors and valuation apply the same rule; site-loss ignores `alternate` routes | R feeds E: plant total counts the loss once |
| 5.8 | F11 | Product filter keeps only that product's lines | Mixed period → only product lines |
| 5.9 | T04 | Period exclusion recomputed from shift instances on calendar change (unapproved periods) | Remove a wrong holiday → period no longer excluded |
| 5.10 | I04, I05 | Output de-duplication across sources (authority per unit); `GoodQty` maps to good, not gross | PI+MQTT same hour → counted once; good not reduced twice |
| 5.11 | D01, D06, D07 | First-out by occurrence start everywhere; derate component applied the same in ledger and KPI; overlapping derates capped at capacity | Split stop keeps allocation; two 0.6 derates ≤ 100 % |
| 5.12 | D04, D08, D09 | One rule for planned overrun, unknown time and starvation in both ledger and KPI | Ledger A = KPI A on fixtures |
| 5.13 | I08, I12 | Server-side summarisation (no 50 000-sample cap); late-data recompute window from policy, reconciled periods get a proposal | 1 Hz day → actuals; sample 10 days late → proposal |
| 5.14 | decision 15 | Partial reason split from a PLA message (Σ share < 1) prefills the coding; the remainder is an uncoded share that stays Unaccounted until a person codes it (P3-6 follow-up) | Sample 2 (0.5 + 0.35) → two prefilled lines + 15 % uncoded share |

Exit: compare-baseline diffs all explained by 5.x faults; restatement proposals listed for approved days (decision 3).

---

## Phase 6 — Configuration clean-up (K7)

### Single-owner map

| Setting | Single owner after the fix | Removed / derived |
|---|---|---|
| Time zone | Plant (tenant) | Site and calendar-version copies (P1.4) |
| Operational day start | Calendar version in force | Site copy derived; policy `dayStart` removed (P1.5) |
| Week start, weekend, financial calendar | Plant settings | Tehran rules, DB default, fallbacks, `month_close.weekendDays` / `financialCalendar` copies (P1.6) |
| Period grain | Per-unit cadence rows | `loss_accounting.grain`, `dayStart`, `accountingUnitId`, daily calendars (P4) |
| Currency | USD constant | Reporting-currency list, display switch, FX (P2) |
| Source of actuals | One source per unit (MQTT) | PI defaults, authority ranks (P3.9) |
| Coding defaults | Reason defaults + mapping rules | Never-applied rule kinds (6.4) |
| OEE classification | Reason default OEE component | `oee_codes` (6.4) |
| Cost per hour | Valuation rates | `impact_codes.cost_*` columns; "impact code" renamed "cost code" (6.5) |
| Unit of measure | Profile `quantity_uom` | `units.unit_of_measure`, `products.uom` (display only) (6.4) |
| Rates | Profile rates | `units.capacity`, `ideal_cycle_time`, `products.standard_rate` (6.4) |

| Task | Faults | What | Test |
|---|---|---|---|
| 6.1 | C01 | Write paths and Plant-settings UI for `month_close` (close days, materiality), `reconciliation_sla`, `coverage_gate`, coding gates (mode + targets), tolerance modes, oee core fields (overlap rule, planned stops reduce A, derate component) | Each setting editable with audit; engine reads the new version |
| 6.2 | C02 | Two-person sign-off for `oee_policy`, `rca_policy` and the new settings | Author approving own draft → 409 |
| 6.3 | C03, C04, C05 | Readiness checks the plant's explicit choices; no writes on GET (seed at plant creation); seeds are drafts awaiting approval, never effective 1970 | GET leaves row counts unchanged; new plant has draft policies |
| 6.4 | C07 | Delete per decision 22: never-read policy fields, `cadenceSeconds`, route `yield_factor` (or implement), never-applied rule kinds, `oee_codes`, loss category defs, failure code groups, unit/product legacy fields — each with a `down` migration | Migration up/down on test DB; grep test finds no references |
| 6.5 | — | Rename impact code → cost code; cost per hour only in valuation rates | Valuation fixtures unchanged |
| 6.6 | C08 | Reminders and `CONCURRENT_PRODUCTS` become plant / unit settings | Two plants with different reminder hours |
| 6.7 | — | Remove feature flags (keep the plant-access check), v1 `PUT /tenants/:id/display-settings`, `features/event-hub-v1` | Route allowlist test; app boots |

---

## Phase 7 — Plant model, downtime and RCA hygiene

| Task | Faults | What | Test |
|---|---|---|---|
| 7.1 | F08, F12 | Retired units get no instances or periods; `assets.unit_id` FK, `tenant_id` not null | Retired unit → no new periods |
| 7.2 | T09, T10 | Unit calendar override can end; crew rotations editable with overlap check | Override ended → site calendar again |
| 7.3 | P07, P08 | Rates carried to a new profile version; default product from any approved profile mode | Supersede keeps rates |
| 7.4 | D05 | RCA duration trigger per occurrence; `unknown` class evaluated (MQTT default) | 1.5 h + 1 h split fires the 2 h trigger |
| 7.5 | D10, D14 | One "stop" and one "failure" definition in policy, used by coding gate, reminders, MTBF, RCA; one MTBF exposure | Same counts on every screen |
| 7.6 | D11, D12 | v2 writes accept only active, effective leaf codes; checklist code unique per tenant | Retired code → 422 |
| 7.7 | F03–F06, F09 | Flow fixes (decision 30, F6: automatic starvation; DRY1 → Extruder1 buffer unknown → none until the silo level tag and capacity arrive): full downstream recalc, feed shares, buffer draw-down, first-out across upstream stops, warning when streams leave time without capacity; replaces the manual "No powder feed" stops in the test data | Series fixture POLY1 → DRY1 → Extruder1; parallel fixture |
| 7.8 | 02 §8 | Setup guide becomes a go-live gate including cadence, MQTT message types and code mapping | Unit with failing check cannot be marked live |

---

## Phase 8 — Delete dead code and final verification

| Task | What | Test |
|---|---|---|
| 8.1 | Delete PI, external reports, CSV jobs, attribute mappings, contract-v1 profiles (made moot: I14, I17) | Build, route allowlist, OpenAPI diff |
| 8.2 | Remove the remaining FX code paths kept only for old policy versions, if no history needs them after 2.6 | Build, OpenAPI diff |
| 8.3 | Docs: CLAUDE.md drift (IRR switch, week-start default, date-format setting), application guide, glossary, SME skills, 02 marked fixed per ID | Docs reviewed |
| 8.4 | Final compare-baseline; full suites; e2e on HDPE-TRAIN after go-ahead; every changed page checked as admin, reza, omid, sara, leila, farid | All green; diffs explained |

---

## Fault coverage

| Fault IDs | Phase |
|---|---|
| T05, T06, T12, T13, T14 · Tehran heuristics | P1 |
| P09, P10, T11 (moot) | P2 |
| I01–I03, I06, I07, I09, I11, I13, I15, I16, I18, D13 | P3 |
| T01–T03, T07, T08, I10, P06, F07, F10 | P4 |
| P01–P05, D01–D04, D06–D09, F01, F02, F11, T04, I04, I05, I08, I12 | P5 |
| C01–C05, C07, C08 | P6 |
| F03–F06, F08, F09, F12, T09, T10, P07, P08, D05, D10–D12, D14 | P7 |
| I14, I17 (moot after deletion) | P8 |
| C06 scope chain, UoM catalogue, i18n/RTL, multi-zone sites, area level, onboarding templates, other adapters | Deferred (03_TARGET P2–P6), decision 28 |
