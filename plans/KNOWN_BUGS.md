# Known bugs and open items (to fix later)

Recorded 9 Dec 2026 at `main` c673ce5f. Each row needs a fix or an owner decision. Tick and add the commit when it is closed.

## Code bugs (behaviour)

| # | Area | Bug | Effect | Suggested fix | Source |
|---|---|---|---|---|---|
| - [ ] KB1 | DA → PLA | `downtime_equivalent` uses the raw derate fraction, not the ledger's capped one | Equivalent downtime can exceed what the accounting books | Use the capped fraction | System guide A1 |
| - [ ] KB2 | RCA | The quantity and cost triggers do not filter by schedule class | Planned stops can open an investigation | Count unplanned stops only, or add a policy switch | Guide A2 |
| - [x] KB3 | RCA policy | The template names critical assets `critical`; asset criticality is only High / Medium / Low | The critical-asset factor never applies | Map to `high`, or validate the policy against the criticality list | Guide A3 |
| - [ ] KB4 | PLA | An OEE policy version without `overlapAllocation` falls back to `equal_share` (seeded policies use `first_out`) | Overlapping stops split differently depending on the policy's age | Default to `first_out`, or migrate the old versions | Guide A4 |
| - [ ] KB5 | PLA | A negative declared shortfall is stored as 0 with no marker | Over-production on a declared day is silent | Add an info marker on the period | Guide A5 |
| - [x] KB6 | Setup | The plant-create form omits calendar and digits (the API accepts them) | Extra step in Plant settings | Add both to the create form | Guide A6 · fixed on feat/setup-flow (S4): Calendar and Digits on the create form |
| - [ ] KB7 | Security | No failed-login lockout (only rate limiting) | Slow password guessing is not blocked per account | Lock the account after N failures, with an admin unlock | Multi-process review |
| - [ ] KB8 | No-plan page | Mixed units across plan slices: the note's unit is null, while the statement uses the first slice's unit | The note and statement show different units (edge case) | Use the same rule as `loss-statement.ts:183` | NP re-review |
| - [ ] KB9 | No-plan page | The note's `sourceTime` is the event's current start, not the time the run read it | A revised event can show a newer time than the revision used | Store the source time in the run fingerprint | NP re-review |
| - [ ] KB10 | Infra | Behind a Docker-published port, nginx `$remote_addr` can be the bridge gateway | All clients can share one sign-in rate-limit bucket | Check on the VM; set `real_ip_from` for the host network if needed | MP re-review |

## Release blockers

| # | Item | Note |
|---|---|---|
| - [ ] RB1 | Export the 65 TypeORM migrations after 1794242000000 (ThrottleBuckets included) to `db/migrations` with `deploy/db/export-migration.sh` and `checksums.sh` | Production does not run migrations at boot. Without the export, sign-in returns 503. `verify.sh` now catches it |

## Doc and comment drift

| # | Where | Drift |
|---|---|---|
| - [ ] DD1 | `CLAUDE.md` | Says PostgreSQL 15 (compose runs 16) and a 3-guard chain (6 global guards) |
| - [ ] DD2 | `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` | Missing the 400-day past limit (`MQTT_MAX_PAST_DAYS`), quarantine rows instead of review items, the `topic_not_allowed` / `processing_failed` codes, and sample edits stored as revision rows. `capacity_loss_fraction` with `partial` books nothing |
| - [ ] DD3 | `periods/product-evidence.ts:22` | The comment still says "to confirm with the owner"; the 31-day horizon was decided on 8 Dec |
| - [ ] DD4 | `app.module` comment | Says main.ts runs migrations; it is bootstrap-api, only when `DB_MIGRATIONS_RUN=true` |
| - [ ] DD5 | Older docs | Mention an "area" level; the hierarchy is organization → plant → site → unit → asset |
| - [ ] DD6 | `docker-compose.yml` | Kafka runs but nothing uses it |

## Tests not run or missing

| # | Item |
|---|---|
| - [ ] T1 | Not run after the 9 Dec rebuild (skipped to save tokens): `scripts/realtime-two-process-check.mjs`, the 10-session load re-measure, `e2e/no-plan-period-page.spec.ts`, and the on-screen check of `/periods/<id>` by role |
| - [ ] T2 | Missing unit tests: a run with no declared event in its fingerprint, the `/dispositions/new` redirect, navigation state kept on the new redirects, `ownPlanOf` with an older server, and the `verify.sh` throttle_buckets check |
| - [ ] T3 | The app-sidebar "every sidebar path" test exceeds its 20 s timeout on this machine (the body takes about 28 s) |

## Later work

| # | Item |
|---|---|
| - [ ] LW1 | Remove the Site level completely (hidden on screen since 11 Dec 2026). About 62 backend files, 38 frontend files and 76 tests; tables `sites`, `units.site_id`, `calendar_versions.site_id`, `crews.site_id`. Risk: calendars and crews resolve by site, so a wrong move changes a unit's shifts and production day |

## Housekeeping

- [ ] Delete the stray file `D:/HMI_Project_Usama/wt/tsc-be.txt`.
- [ ] Delete the unmerged branch `fix/foundation-int-template`.
- [ ] Delete the worktrees and branches `feat/mp` and `feat/np` (both merged).
- [ ] Recreate the scratchpad `int-slots` lock folder before the next integration run.
- [ ] Manuals: the owner decides at the end.
