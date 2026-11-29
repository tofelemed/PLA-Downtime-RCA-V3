# 07 · Build checklist

Tracks every task of [04_FIX_PLAN.md](04_FIX_PLAN.md) on branch `fix/foundation`. A box is ticked only with evidence: **Built** = implementer committed; **Reviewed** = independent task reviewer approved (spec + quality); **Tested** = the task's tests and the touched suites pass (lint + typecheck included). Phase exit = baseline compare explained + pages checked by role.

Legend: ☐ not started · ◐ in progress · ☑ done · ⏸ parked (reason in Notes) · — not applicable.
Detailed plans: P0 + P1 [2026-11-29-p0-p1-time-foundation.md](../superpowers/plans/2026-11-29-p0-p1-time-foundation.md); later phases get their own plan file before building.

## Lanes (what runs in parallel)

| Lane | Phases | Starts when |
|---|---|---|
| Main (`fix/foundation`) | P0 → P1 → P4 → P5 → P7 → P8 | now |
| Lane B (worktree, merged into `fix/foundation`) | P2 USD only | P0 done |
| Lane C (worktree, merged into `fix/foundation`) | P3 MQTT gateway | P0 done |
| Lane D (worktree, merged into `fix/foundation`) | P6 configuration clean-up | P1 done |

## Phase plans

| Phase | Detailed plan | Status |
|---|---|---|
| P0 + P1 | `docs/superpowers/plans/2026-11-29-p0-p1-time-foundation.md` | ☑ written, owner approved |
| P2 | `docs/superpowers/plans/2026-11-29-p2-usd-only.md` | ☑ written (11 tasks) |
| P3 | `docs/superpowers/plans/2026-11-29-p3-mqtt-gateway.md` | ☑ written (15 tasks; P3-1…P3-9 ruled) |
| P4–P8 | — | ☐ |

## P0 — Safety net

| Task | What | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|
| 0.2 | Branch check | ☑ | — | ☑ | c562158b | on fix/foundation, clean |
| 0.3 | As-is Marun snapshot + compare script | ☐ | ☐ | ☐ | | owner go received; runs after 0.4 |
| 0.4 | Green-start log | ◐ | ☐ | ☐ | | running |
| 0.5a | Config module (schema, load once, refuse invalid start) | ☐ | ☐ | ☐ | | |
| 0.5b | Move scattered env reads + constants into config | ☐ | ☐ | ☐ | | |

## P1 — Time foundation

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 1.1 | Node + Postgres pinned to UTC | — | ☐ | ☐ | ☐ | | |
| 1.2 | `@IsInstant` / `@IsOperationalDate` everywhere | — | ☐ | ☐ | ☐ | | contract change |
| 1.3 | Plant clock + `GET /v2/plant-clock` | — | ☐ | ☐ | ☐ | | contract change |
| 1.4 | Time zone single owner = plant | T13 | ☐ | ☐ | ☐ | | |
| 1.5 | Day start single owner = calendar version | T05, T06 | ☐ | ☐ | ☐ | | |
| 1.6 | Week start, weekend, month calendar = plant settings | T12, Tehran rules | ☐ | ☐ | ☐ | | |
| 1.7 | Operational-day fixes | T14 | ☐ | ☐ | ☐ | | |
| 1.8a | Frontend plant-clock hook, duplicates deleted | — | ☐ | ☐ | ☐ | | |
| 1.8b | Frontend windows from the server | — | ☐ | ☐ | ☐ | | |
| 1.9 | Phase exit (baseline diffs, roles) | — | ☐ | ☐ | ☐ | | |

## P2 — USD only (Lane B)

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 2.1 | Data check | — | ☐ | ☐ | ☐ | | |
| 2.2 | Valuation policy v4 (`['USD']`) | — | ☐ | ☐ | ☐ | | |
| 2.3 | Narrow currency lists to USD | — | ☐ | ☐ | ☐ | | |
| 2.4 | Remove FX from backend | P09, P10, T11 | ☐ | ☐ | ☐ | | |
| 2.5 | USD CHECK constraints | — | ☐ | ☐ | ☐ | | |
| 2.6 | Delete IRR data, drop `fx_rates` | — | ☐ | ☐ | ☐ | | |
| 2.7 | Exports USD only | — | ☐ | ☐ | ☐ | | |
| 2.8 | Frontend: remove currency switch and FX | — | ☐ | ☐ | ☐ | | |
| 2.9 | Seeders and e2e | — | ☐ | ☐ | ☐ | | e2e after owner go |

## P3 — MQTT gateway (Lane C)

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 3.1 | Shared ingest path out of PI modules | — | ☐ | ☐ | ☐ | | |
| 3.2 | Non-MQTT paths behind a flag | — | ☐ | ☐ | ☐ | | |
| 3.3 | Message-type registry (06 contract) | — | ☐ | ☐ | ☐ | | |
| 3.4 | Code mapping + alias table | — | ☐ | ☐ | ☐ | | |
| 3.5 | Ingestion correctness | I01, I02, I03, I09, I11 | ☐ | ☐ | ☐ | | |
| 3.6 | Unmapped message never a loss | D13 | ☐ | ☐ | ☐ | | |
| 3.7 | Gateway health + feed monitoring | I15 | ☐ | ☐ | ☐ | | |
| 3.8 | Retention 30 days + growth | I13, I16 | ☐ | ☐ | ☐ | | |
| 3.9 | One source per unit | I06, I07 | ☐ | ☐ | ☐ | | |
| 3.10 | Connectivity UI slimmed | I18 | ☐ | ☐ | ☐ | | |

## P4 — Shift / day cadence

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 4.1 | Event production date + shift name | — | ☐ | ☐ | ☐ | | |
| 4.2 | Per-unit cadence setting | F07 | ☐ | ☐ | ☐ | | |
| 4.3 | Period grain + retired | — | ☐ | ☐ | ☐ | | |
| 4.4 | Period builder (day = union of shifts) | T01, T02, T03 | ☐ | ☐ | ☐ | | |
| 4.5 | Switch both ways | T08 | ☐ | ☐ | ☐ | | |
| 4.6 | Match by date + shift | I10 | ☐ | ☐ | ☐ | | |
| 4.7 | Mismatch flags + one-click action | — | ☐ | ☐ | ☐ | | |
| 4.8 | Remove daily-calendar mechanism | T07 | ☐ | ☐ | ☐ | | |
| 4.9 | Day plan leaves, day target per product | P06 | ☐ | ☐ | ☐ | | |
| 4.10 | Cadence settings page, per-unit labels | F10 | ☐ | ☐ | ☐ | | |
| 4.11 | Correct Marun setup + regenerate test data | — | ☐ | ☐ | ☐ | | owner go |

## P5 — Accounting correctness

| Task | What | Faults | Built | Reviewed | Tested | Commits | Notes |
|---|---|---|---|---|---|---|---|
| 5.1 | Transition time as loss | P01 | ☐ | ☐ | ☐ | | |
| 5.2 | Plan overlap per unit | P02 | ☐ | ☐ | ☐ | | |
| 5.3 | Running product from evidence; org grade catalogue (F1) | P03 | ☐ | ☐ | ☐ | | |
| 5.4 | Units of measure required and checked | P04, P05 | ☐ | ☐ | ☐ | | |
| 5.5 | Declared basis uses reason version in force | D02 | ☐ | ☐ | ☐ | | |
| 5.6 | Computed basis honours OEE component | D03 | ☐ | ☐ | ☐ | | |
| 5.7 | Plant totals via "counts in plant total" | F01, F02 | ☐ | ☐ | ☐ | | |
| 5.8 | Product filter | F11 | ☐ | ☐ | ☐ | | |
| 5.9 | Period exclusion recomputed | T04 | ☐ | ☐ | ☐ | | |
| 5.10 | Output de-dup, GoodQty mapping | I04, I05 | ☐ | ☐ | ☐ | | |
| 5.11 | First-out, derate consistency and cap | D01, D06, D07 | ☐ | ☐ | ☐ | | |
| 5.12 | One rule for overrun, unknown time, starvation | D04, D08, D09 | ☐ | ☐ | ☐ | | |
| 5.13 | Server summarisation, late-data window | I08, I12 | ☐ | ☐ | ☐ | | |
| 5.14 | Partial reason split prefill (P3-6 follow-up) | decision 15 | ☐ | ☐ | ☐ | | |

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
