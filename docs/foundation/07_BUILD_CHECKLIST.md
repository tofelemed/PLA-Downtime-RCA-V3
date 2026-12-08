# 07 · Build checklist

Tracks every task of [04_FIX_PLAN.md](04_FIX_PLAN.md) on branch `fix/foundation`. A box is ticked only with evidence: **Built** = implementer committed; **Reviewed** = independent task reviewer approved (spec + quality); **Tested** = the task's tests and the touched suites pass (lint + typecheck included). Phase exit = baseline compare explained + pages checked by role.

Legend: ☐ not started · ◐ in progress · ☑ done · ⏸ parked (reason in Notes) · — not applicable.
Detailed plans: P0 + P1 [2026-11-29-p0-p1-time-foundation.md](../superpowers/plans/2026-11-29-p0-p1-time-foundation.md); later phases get their own plan file before building.

## Paused — 30 Nov 2026 (owner)

The owner paused the work. Every agent is stopped. The two throwaway ProAct containers (`proact-test-postgres`, `proact-mqtt-test`) are stopped too; the dev database `proact-postgres` is still up and idle. Nothing is lost: each lane's half-done task sits uncommitted in its own worktree.

**Progress:**

| Phase | Done (built + reviewed + tested) | Left |
|---|---|---|
| P0 Safety net | all tasks | — |
| P1 Time foundation | 1.1–1.4 | 1.5 (fix round 1 code written; tests were running), 1.6, 1.7, 1.8a, 1.8b, 1.9 |
| P2 USD only | 2.1–2.4b, 2.6 | 2.5 (fix round 1 written; tests were running), 2.7, 2.8, 2.9, 2.10 |
| P3 MQTT gateway | 3.0–3.3b | 3.3c (half written), 3.4–3.11 |
| P4 · P5 · P6 · P7 · P8 | plans written (17 · 19 · 16 · 16 · 18 tasks) | not started |

**Where each lane stopped:**

| Lane | Branch @ last commit | Uncommitted work in the worktree | On resume |
|---|---|---|---|
| Main (`D:/HMI_Project_Usama/ProAct`) | `fix/foundation` @ `d5ab4d6c` | Task 1.5 fix round 1: 18 changed + 6 new files (calendar day-start guards over the whole span, plant advisory lock, frontend messages); its `08_PHASE_LOG.md` section; report `task-1.5-report.md` (test section unfinished). `CLAUDE.md` holds the owner's own edit, not part of this work | re-run the 1.5 fix tests (unit first; integration: `calendar-day-start-span`, `loss-accounting-policy-settings`), commit, scoped re-review |
| P2 (`wt/proact-p2`) | `fix/foundation-p2-usd` @ `d6967ac7` (2.5 built) | 2.5 fix round 1: 3 files (guarded undo, no migration counts, unrequested test 2 removed) | run `usd-only-checks` (+ `usd-only-data`), commit, scoped re-review, then 2.7 |
| P3 (`wt/proact-p3`) | `fix/foundation-p3-mqtt` @ `f7eccfd7` (3.3b done) | 3.3c half done: 8 changed + 6 new files; drafts in the session scratchpad `p3/3.3c-draft/` | resume the 3.3c implementer from its report and the files |
| Infra (`wt/proact-harness`) | `fix/foundation-int-template` @ `d5ab4d6c` | template-database harness: `harness.ts`, `jest.setup.ts`, 3 new files; the template built once (22 MB) before the stop | finish its spec with one light run, review, cherry-pick into all lanes **before** any other integration run |

**Test policy from now on (owner, 30 Nov):** unit tests carry the proof.
- **Per task:** unit tests, typecheck and lint, plus only the task's own new or changed integration spec (one or two files).
- **Neighbouring integration suites:** only at a phase exit, run once by the controller.
- **Never more than one lane on the test database at a time.**
- **Template harness first:** no integration run starts before the template harness has landed.

The test server restarts from the main checkout, with its new limits: at most 4 cores and `max_locks_per_transaction=256` (`docker-compose.testdb.yml`).

**Why the test database was so heavy:**
- Durability is already off and the data lives in RAM, so the settings were not the problem.
- The load came from each integration file deleting its whole schema and re-running all 158 migrations (about 2.7 minutes of DDL).
- 4 agents were doing this at once, about 10–20 files per task each, with reruns after timeouts.
- Under that contention `DROP SCHEMA … CASCADE` alone took 1.5 minutes or more, and the lock table ran out of shared memory.

The template harness replaces that per-file rebuild with a database copy of a few seconds.

## Lanes (what runs in parallel)

| Lane | Phases | Starts when |
|---|---|---|
| Main (`fix/foundation`) | P0 → P1 → P4 → P5 → P7 → P8 | now |
| Lane B (worktree, merged into `fix/foundation`) | P2 USD only | P0 done |
| Lane C (worktree, merged into `fix/foundation`) | P3 MQTT gateway | P0 done |
| Lane D (worktree, merged into `fix/foundation`) | P6 configuration clean-up | P1 done |

## Infrastructure (outside the phase plans)

| Item | Built | Reviewed | Tested | Notes |
|---|---|---|---|---|
| Integration tests clone a migrated template database (owner request 30 Nov) | ◐ | ☐ | ☐ | paused: code written, template built once, spec not yet green. worktree `wt/proact-harness`, branch `fix/foundation-int-template`. Per-file setup was DROP SCHEMA + 158 migrations (~2.7 min); now CREATE DATABASE … TEMPLATE. Cherry-picked into each lane between tasks |

## Phase plans

| Phase | Detailed plan | Status |
|---|---|---|
| P0 + P1 | `docs/superpowers/plans/2026-11-29-p0-p1-time-foundation.md` | ☑ written, owner approved |
| P2 | `docs/superpowers/plans/2026-11-29-p2-usd-only.md` | ☑ written (11 tasks) |
| P3 | `docs/superpowers/plans/2026-11-29-p3-mqtt-gateway.md` | ☑ written (15 tasks; P3-1…P3-9 ruled) |
| P4 | `docs/superpowers/plans/2026-11-29-p4-cadence.md` | ☑ written (17 tasks), 49 pre-flight rulings applied |
| P6 | `docs/superpowers/plans/2026-11-29-p6-config-cleanup.md` | ☑ written (16 tasks), 52 pre-flight rulings applied; owner N2–N5 decided 30 Nov and applied |
| P5 | `docs/superpowers/plans/2026-11-29-p5-accounting.md` | ☑ written (19 tasks), 91 pre-flight findings applied; O1–O5 ruled on standards |
| P7 | `docs/superpowers/plans/2026-11-30-p7-hygiene-flow.md` | ☑ written (16 tasks), 88 pre-flight findings applied; OD1 decided by owner 30 Nov (deferred) |
| P8 | `docs/superpowers/plans/2026-11-30-p8-delete-verify.md` | ☑ written (18 tasks); pre-flight runs just before P8 starts |

## P0 — Safety net

| Task | What | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|
| 0.2 | Branch check | ☑ | — | ☑ | c562158b | on fix/foundation, clean |
| 0.3a | Baseline export / compare scripts, time-facts SQL, runbook | ☑ | ☑ | ☑ | 4f85f1a3, 6ee2f814 | spec 14/14; CLIs checked against a stub API (rerun 0 differences); per-period change-proposal route used (no list route exists) |
| 0.3b | Dump → restore copy → export as-is snapshot, prove determinism | ☑ | ☑ | ☑ | 468ebb50, 59fe4705, 46f30c98, 7215617d | 5,302 figures (151 requests) at 91b9aea3; repeat run 0 differences; dump 27 MB; 14 recalculation jobs: 5 unapproved days (10–14 Nov) recomputed; 6 approved (1–6 Nov) and 3 in review (7–9 Nov) locked. OEE is empty for every unit (no measured actuals) and POLY1, DRY1 and BAG1 have no periods, so OEE regressions are not covered until the corrected baseline (4.11) |
| 0.4 | Green-start log | ☑ | ☑ | — | 0b7b4f26, 3db4af30, d2cae76d | Backend unit 375/375 and fixtures 35/35 pass, typecheck passes; ESLint already has 298 errors. Frontend lint and typecheck pass; Vitest has 20 failures that also fail run alone. Integration: 39 of 229 files run, 4 failures, all already there. The other 190 files run per phase-exit chunk and in full at 8.4. |
| 0.5a | Config module (schema, load once, refuse invalid start) | ☑ | ☑ | ☑ | a1d32057 | config 16/16; bootstrap/auth/health/openapi suites pass; invalid PORT exits 78; PORT default now 4004 |
| 0.5b | Move scattered env reads + constants into config | ☑ | ☑ | ☑ | 6734965f, 91b9aea3 | 123 files; config-check test passes; unit + fixtures pass; integration 14 files, only the three failures already at green start; compose: only RAW_RETENTION_DAYS 365→30 |

## P1 — Time foundation

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 1.1 | Node + Postgres pinned to UTC | — | ☑ | ☑ | ☑ | 56a2f2ee | domain tests identical under UTC and Tehran; database session zone set by the app; containers not recreated yet |
| 1.2 | `@IsInstant` / `@IsOperationalDate` everywhere | — | ☑ | ☑ | ☑ | 6960283d, d621d03e | contract change; 122 timestamp fields and 19 date fields now strictly checked |
| 1.3 | Plant clock + `GET /v2/plant-clock` | — | ☑ | ☑ | ☑ | 3f7de7a1 | contract change; plant clock, weekend days, SQL plant_operational_date |
| 1.4 | Time zone single owner = plant | T13 | ☑ | ☑ | ☑ | 4d824264, fb7b953a | contract change; sites and calendars follow the plant zone |
| 1.5 | Day start single owner = calendar version | T05, T06 | ☑ | ☑ | ☑ | 33531f8f..034b733c | contract change; day start on a shift start; override needs a site calendar |
| 1.6 | Week start, weekend, month calendar = plant settings | T12, Tehran rules | ◐ | ☐ | ☐ | | |
| 1.7 | Operational-day fixes | T14 | ☐ | ☐ | ☐ | | |
| 1.8a | Frontend plant-clock hook, duplicates deleted | — | ☐ | ☐ | ☐ | | |
| 1.8b | Frontend windows from the server | — | ☐ | ☐ | ☐ | | |
| 1.9 | Phase exit (baseline diffs, roles) | — | ☐ | ☐ | ☐ | | |

## P2 — USD only (Lane B · worktree `wt/proact-p2`, branch `fix/foundation-p2-usd`)

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 2.1 | Start check + read-only IRR / FX data check | — | ☑ | ☑ | ☑ | aed7bf30 | lane start check passes against the green-start record; IRR rows to delete: 664 + 604 + 156 + 121 and 1 FX rate; 3 in-review revisions to resubmit |
| 2.2 | Valuation policy v4 (`['USD']`) | — | ☑ | ☑ | ☑ | 62b32bdf, 5b7739f5 | contract change; USD-only policy; 2 IRR tests expected red until 2.3 / 2.4a |
| 2.3 | Narrow currency lists to USD | — | ☑ | ☑ | ☑ | 8ac7e35c, 9dd00d4d | contract change; currency fields on 8 routes accept USD only |
| 2.4a | Remove FX API, service, entity, screens | P09, P10, T11 | ☑ | ☑ | ☑ | 48fb1ae9 | contract change; FX routes removed (404) |
| 2.4b | Valuation engine without FX; history readers USD only | P09, P10 | ☑ | ☑ | ☑ | 5a3a5a9e | VALUATION_ENGINE_VERSION 2.9.0; approved history read in USD only |
| 2.6 | Delete IRR data, drop `fx_rates` (runs before 2.5) | — | ☑ | ☑ | ☑ | 2ffec0e1 | migration proven on a seeded test DB; not yet run on dev (owner go at stack rebuild) |
| 2.5 | USD CHECK constraints | — | ☑ | ☑ | ☑ | | d6967ac7..7d9cbdc4; review fix 1 clean. Unit/typecheck/lint green; its integration specs run at the P2 exit. Three neighbouring integration files passed only with a 900 s setup limit (load) |
| 2.7 | Exports USD only | — | ☑ | ☑ | ☑ | | also fixes write-access-coverage (parked from 0.4) |
| 2.8 | Frontend: remove currency switch and FX | — | ◐ | ☐ | ☐ | | |
| 2.9 | Seeders and e2e | — | ☐ | ☐ | ☐ | | e2e after owner go |
| 2.10 | Phase 2 exit | — | ☐ | ☐ | ☐ | | |

## P3 — MQTT gateway (Lane C · worktree `wt/proact-p3`, branch `fix/foundation-p3-mqtt`)

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 3.0 | Worktree + start delta | — | ☑ | ☑ | ☑ | 6f1cfb9f, f51cfa98 | no failure caused by P0 code; MQTT tests now run against a throwaway broker (proact-mqtt-test) |
| 3.1 | Shared ingest path out of PI modules | — | ☑ | ☑ | ☑ | f51cfa98 | MQTT no longer loads PI modules; MQTT tests pass with the throwaway broker |
| 3.2 | Non-MQTT paths behind a flag | — | ☑ | ☑ | ☑ | ae094af6, 87192446 | contract change; LEGACY_INTAKE_ENABLED off by default |
| 3.3a | Contract schemas, message-type registry, decoder | — | ☑ | ☑ | ☑ | 9376b51e, ff2463b9 | contract change; 06 schemas, registry, gateway decoder |
| 3.3b | Gateway event handlers (PLA, downtime) | — | ☑ | ☑ | ☑ | | f7eccfd7; review approved (0 Critical/Important); carries to 3.3c/3.4/3.5/3.7/3.11 in the P3 ledger. Contract: `DeclaredFiguresDto` + `weigherFault`, `qualityNote` (OpenAPI regenerated). month-close-declared passed only with a longer setup timeout (load) |
| 3.3c | Measurement batches, gateway status | — | ☑ | ☑ | ☑ | | 4d77735a; review approved; unit/typecheck/lint green; its integration specs run at the P3 exit |
| 3.4 | Code mapping + alias table (N1 re-coding) | — | ☑ | ☑ | ☑ | | |
| 3.5 | Ingestion correctness | I01, I02, I03, I09, I11 | ◐ | ☐ | ☐ | | |
| 3.6 | Unmapped message never a loss | D13 | ☐ | ☐ | ☐ | | |
| 3.7 | Gateway health + feed monitoring | I15 | ☐ | ☐ | ☐ | | |
| 3.8a | Raw MQTT 30 days, daily partitions | I16 | ☐ | ☐ | ☐ | | |
| 3.8b | Period actuals survive expired samples | I13 | ☐ | ☐ | ☐ | | |
| 3.9 | One source per unit | I06, I07 | ☐ | ☐ | ☐ | | |
| 3.10 | Connectivity UI slimmed | I18 | ☐ | ☐ | ☐ | | |
| 3.11 | Phase 3 exit | — | ☐ | ☐ | ☐ | | |

## P4 — Shift / day cadence

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 4.1 | Event production date + shift name | I10 | ☑ | ☑ | ☑ | 878377e2 | trigger `trg_production_events_day` (D-P4-1) |
| 4.2a | Per-unit cadence rows (`unit_period_grains`) | F07 | ☑ | ☑ | ☑ | 98c7f5ae | |
| 4.2b | Loss basis per unit, `anyDeclared`, run records its basis | F07 | ☑ | ☑ | ☑ | 15f0e9ae | |
| 4.3 | Period grain + retired | — | ☑ | ☑ | ☑ | 8078b002 | |
| 4.4 | Period builder (day = union of shifts) | T01, T02, T03 | ☑ | ☑ | ☑ | 51f796e9 | |
| 4.5 | Switch both ways; calendar republish rebuild | T08, T07 | ☑ | ☑ | ☑ | 705b877b | T07 moved here from 4.8 |
| 4.6 | Match by date + shift | I10 | ☑ | ☑ | ☑ | 9fb84764 | |
| 4.6b | Declared match follow-ups | I10 | ☑ | ☑ | ☑ | dcc5254f | |
| 4.7 | Mismatch flags + one-click action | — | ☑ | ☑ | ☑ | 19eb5d8c | |
| 4.8 | Remove daily-calendar mechanism | — | ☑ | ☑ | ☑ | 4ec53bf1 | |
| 4.9 | Day plan leaves, day target per product | P06 | ☑ | ☑ | ☑ | b425cc24 | |
| 4.10a | Reports: `dayAccounted`, F4 note | F10 | ☑ | ☑ | ☑ | c12c859e | |
| 4.10b | Cadence settings card, per-unit labels | F10 | ☑ | ☑ | ☑ | bd319542; 56cdb258 (4.12 fix) | |
| 4.11a | Marun seeder on the 06:00 clock, 2 × 12 h, cadence | — | ☑ | ☑ | ☑ | 6651b015 | |
| 4.11b | Corrected Marun seed + baseline (dev stack, ruling 34) | — | ☑ | ☐ | ☑ | 6aa71c31, 844012fd, 8dffd336, 70af9d51, 72e0dc9c, 56ef25fd, b36e1006, 6ca072f4, 52da7a7d, 517c5090, 8c9eeda9, 7c1ea747 | seed 27/27, Step 4 pass, 5,692 figures; throwaway determinism rerun not run (ruling) |
| 4.12 | Phase 4 exit (dev stack) | — | ☑ | ☐ | ◐ | f872897a, 56cdb258 | e2e in chunks + role check; Step 1 full suites and Step 3 as-is restore not run here, see 08 log |

## P5 — Accounting correctness

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 5.0 | Start check, read-only accounting facts | — | ☑ | ☑ | ☑ | b2653c06 | facts run on the dev DB at 5.15 (`accounting-facts-2026-11-29.txt`, (b) empty); start delta unit/fixtures/Vitest green, INT not run |
| 5.1 | Transition time as loss | P01 | ☑ | ☑ | ☑ | fc896992, cb0e60db | HDPE `loss` on the dev DB: reza drafted, maryam approved, from 8 Dec 05:12Z (O1, N5) |
| 5.2 | Plan overlap per unit | P02 | ☑ | ☑ | ☑ | b21c7992, 08bc61c1 | |
| 5.3a | Organisation grade catalogue (F1) | F1 | ☑ | ☑ | ☑ | 8bf2663e, 52310a44 | |
| 5.3b | Running product from evidence | P03 | ☑ | ☑ | ☑ | 4cd6f6cd, 454efde9 | grade transitions re-resolve open slices |
| 5.4 | Units of measure required and checked | P04, P05 | ☑ | ☑ | ☑ | ae95093d | |
| 5.5 | Declared basis uses reason version in force | D02 | ☑ | ☑ | ☑ | b2a1ab5d | |
| 5.6 | Computed basis honours OEE component | D03 | ☑ | ☑ | ☑ | 716b43d4 | |
| 5.7a | "Counts in plant total" flag, report totals | F01 | ☑ | ☑ | ☑ | 35f18ea8, 45f92c69 | versioned with two-person approval (I7) |
| 5.7b | Value, bad actors, scorecard, close, site loss; UI | F01, F02 | ☑ | ☑ | ☑ | a0f7be15, a12b7843 | |
| 5.8 | Product filter | F11 | ☑ | ☑ | ☑ | 5fb4d715, 9c78939a | |
| 5.9 | Period exclusion recomputed | T04 | ☑ | ☑ | ☑ | 90ffaa94 | |
| 5.10 | Output de-dup | I04 (I05 dropped) | ☑ | ☑ | ☑ | 3286b66e | |
| 5.11 | First-out, derate consistency and cap | D01, D06, D07 | ☑ | ☑ | ☑ | b5af175d | |
| 5.12 | One rule for overrun, unknown time, starvation | D04, D08, D09 | ☑ | ☑ | ☑ | cff6e83e, bde945a7, 822604a1, 4db48bc5 | 5.15 fixes: downtime in schedule not capped by U (KPI 2.10.2); no_known_time on P/OEE |
| 5.13a | Signals have no sample cap | I08 | ☑ | ☑ | ◐ | dccb8a77, 0f045e50 | paged quantification (5.13a-b) deferred to P8; F2 bound stays |
| 5.13b | Late-data window | I12 | ☑ | ☑ | ☑ | 752de61a, 65f39441 | sweep queued 0 after deploy (I6) |
| 5.14 | Partial reason split prefill (P3-6 follow-up) | decision 15 | ☑ | ☑ | ☑ | 9b71f60f | |
| 5.15 | Phase 5 exit (dev stack) | — | ☑ | ☐ | ◐ | cb0e60db, 822604a1, 4db48bc5 | compare 640 diffs all explained; **Extruder1 OEE null (D08, no state samples): owner decision**; role check 6 roles; INT/e2e not run |

## P6 — Configuration clean-up (Lane D)

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 6.1 | Write paths for every policy | C01 | ☐ | ☐ | ☐ | | |
| 6.2 | Two-person sign-off | C02 | ☐ | ☐ | ☐ | | |
| 6.3 | Readiness, no writes on GET, draft seeds | C03, C04, C05 | ☐ | ☐ | ☐ | | |
| 6.4 | Delete unused config objects | C07 | ☐ | ☐ | ☐ | | |
| 6.5 | Impact code → cost code | — | ☐ | ☐ | ☐ | | |
| 6.6 | Reminders, concurrent products per plant/unit | C08 | ☐ | ☐ | ☐ | | |
| 6.7 | Remove flags, v1 route, v1 folder | — | ☐ | ☐ | ☐ | | |

## P7 — Hygiene and flow

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 7.1 | Retired units, asset FK | F08, F12 | ☐ | ☐ | ☐ | | |
| 7.2 | Unit override end, crews editable | T09, T10 | ☐ | ☐ | ☐ | | |
| 7.3 | Rates carried forward, default product | P07, P08 | ☐ | ☐ | ☐ | | |
| 7.4 | RCA trigger per occurrence | D05 | ☐ | ☐ | ☐ | | |
| 7.5 | One stop / failure definition | D10, D14 | ☐ | ☐ | ☐ | | |
| 7.6 | Code validation, checklist codes per tenant | D11, D12 | ☐ | ☐ | ☐ | | |
| 7.7 | Flow fixes (automatic starvation) | F03–F06, F09 | ☐ | ☐ | ☐ | | |
| 7.8 | Setup guide as go-live gate | — | ☐ | ☐ | ☐ | | |

## P8 — Delete and verify

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 8.1 | Delete PI and other non-MQTT code | I14, I17 | ☐ | ☐ | ☐ | | |
| 8.2 | Remove leftover FX paths; drop duplicated time columns | — | ☐ | ☐ | ☐ | | |
| 8.3 | Docs, CLAUDE.md, skills | — | ☐ | ☐ | ☐ | | |
| 8.4 | Final compare, full suites, e2e, roles | — | ☐ | ☐ | ☐ | | e2e after owner go |
