# Phase 6 (Configuration clean-up, lane D) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every plant rule in Traverse Forge gets one owner, a write path and a second-person sign-off, and is never seeded on first use. The plan also removes:
- the unused configuration objects;
- the second and third copies of cost per hour;
- the deployment-wide reminder and concurrent-product switches;
- the feature flags;
- the v1 display-settings route and the `features/event-hub-v1` folder.

**Architecture:**
- **One generic maker-checker module, `server/pro-act-backend/src/policies/`.** It holds a registry (kind → parser, template, scope, roles, page link), a drafts service, a decisions service and a scope lock, all on the existing `accounting_policies` table.
- **API.** Each kind has its own create route, because the whitelist `ValidationPipe` needs one DTO per body shape. Reads and approve/reject for all kinds share `/v2/policy-versions`. Each kind is listed in the approval inbox.
- **Frontend.** The kinds are edited in a new "Plant rules" section of Plant settings (`src/features/plant-policies/`).
- **No first-use seeding.**
  - Every kind resolves only approved versions, and no read inserts a row.
  - A new plant gets draft template versions when it is created.
  - Existing tenants keep their rows in force; a one-time backfill stands in for first-use seeding.
- **Deletions.** Each deletion is a migration whose `down` restores the dropped structure: columns, tables and enum values (D-P6-6).

**Tech Stack:** NestJS 11, TypeORM 0.3, PostgreSQL 15, class-validator, Jest; React 18, TanStack Query, Vitest, Playwright. No new dependency.

**Spec:**
- `docs/foundation/04_FIX_PLAN.md`: Phase 6 (single-owner map, tasks 6.1–6.7), owner constraints K7, global constraints, review focus, phase map, fault coverage.
- `docs/foundation/02_CURRENT_STATE.md`: C01–C05, C07, C08 (C06 is deferred, decision 28), §6.1, §7, §9.
- `docs/foundation/03_TARGET.md`: R1, R3, R9, §7.
- `docs/foundation/05_DECISIONS_NEEDED.md`: #22–#26, F7.
- `plans/DECISIONS.md`: "2026-11-29 — Foundation fix plan: owner decisions" and its follow-ups (F0–F9, F5/F6, N1).
- Interfaces of earlier phases: `docs/superpowers/plans/2026-11-29-p0-p1-time-foundation.md`, `2026-11-29-p2-usd-only.md`, `2026-11-29-p3-mqtt-gateway.md`.

**Path convention:** backend paths are relative to `server/pro-act-backend/` (`src/…`, `test/…`, `scripts/…`). Frontend paths are relative to the repo root and listed under "Frontend". `contracts/` is the repo-root folder.

## Pre-flight rulings applied (29 Nov)

Source: `.superpowers/sdd/2026-11-29-p6-config-cleanup/preflight.md` (52 findings; notes N01–N22 = F31–F52). Every proposed ruling is adopted as written, except where a later owner decision overrides it (the last line of this list).

- F01 — the bulk resolver `policy-bodies-in-force.ts` and the RCA baseline reader resolve approved versions only; unit spec + int case (a pending tolerance draft never gates a day) — D-P6-3, review focus 2, 6.1a, 6.2
- F02 — seeded `loss_accounting` / `source_authority` drafts are approvable: public `findInForce`; their `current()` resolve their own kind and accept "none"; shared-files rows; `bootstrap-admin.ts` seeds drafts, `seed-demo-users.ts` recorded — D-P6-4, review focus 1, shared files, 6.1a, 6.3a
- F03 — `work_reminders` is added by rebuilding the enum (`addPolicyKind`) in the same migration as its seed (`1795300600000-WorkReminderPolicy`); int case migrates to `1795300500000`, commits, then runs the rest — lane D migrations, 6.6, 6.8
- F04 — `checkedBody` maps `PolicyBodyError`, `RcaPolicyError` and `WorkflowPolicyError`; the reminders parser throws `WorkflowPolicyError`; unit case finance < quantities → 422 — 6.1a, 6.6
- F05 — approval closes the previous version with the loss-accounting SQL (`AND "approved_at" IS NOT NULL`) — 6.1a
- F06 — month-close deadlines asserted with `toMatchObject` — 6.1a
- F07 — the nested gate error is `submitGate.codedRatioTarget` — 6.1b
- F08 — DTO tests use values valid today (`'1'`, `'28'`, `uom: 't'`, `'4200'`); field names fixed in the contract table and review focus 5 — contract table, review focus, 6.4a, 6.4c, 6.5
- F09 — the 1970 hygiene check is narrowed to the `accounting_policies` seed shape; the 6.8 grep names the other owners — 6.3a, 6.3b, 6.8
- F10 — the shared tenant builders call `approvedPlantRules` by default (opt-out); 6.3a runs the full start-delta integration list — 6.3a
- F11 — `TenantService.create(data, createdBy)`; the three callers pass the creator — 6.3a
- F12 — `policyOutcomes` / `policyChangeKinds` generated in `policy-approval-workflows.ts`, one spread line each in `approval-outcomes.ts` and `changes/workflow-changes.ts` — shared files, 6.1a
- F13 — all six kinds are labelled in the inbox in 6.1a; contract table updated — contract table, 6.1a, 6.1b, 6.2
- F14 — 6.4a deletes the dependent `rule_runs` / `rule_versions` first; 6.0 counts them — 6.0, 6.4a
- F15 — migration round trips use `revertThrough(harness, name)` (undo until that migration is gone, then re-run) — 6.3a, 6.4a, 6.4b, 6.4c, 6.4d, 6.5, 6.6, 6.7a
- F16 — 6.3a is rebase-sensitive to P4 4.2b (`unitLossBasis` + cadence row) — D-P6-9, dependencies, 6.3a
- F17 — 6.4d also waits for P4 4.1; `production-event.entity.ts` added to the shared files — D-P6-9, shared files, 6.4d
- F18 — 6.8 expects the P4 exit diffs if P4 has merged; Steps 1 and 3 name the baseline — 6.8
- F19 — 6.7a deletes the flag line of `invalidation.ts`, the `'feature-flags'` union member and its stale time — shared files, 6.7a
- F20 — 6.7b covers the admin-06 probe (now 404), the DTO spec and the `updateDisplaySettings` type; e2e paths are under `e2e/personas/` — 6.7a, 6.7b, 6.8
- F21 — route-guard-coverage: 5 libraries / 35 routes → 3 / 21 (6.4b) → 2 / 14 (6.4d); the failure-and-loss spec is trimmed; both tasks run it — 6.4b, 6.4d
- F22 — form-model, v1 DTO and payload files named; the greps are authoritative for the frontend too — 6.4c, 6.4d, 6.5
- F23 — 6.2 names the uncertainty, SuperAdmin and backdate specs; its sweep grep covers `test/integration` — 6.2
- F24 — `bridgeLimits.uncertaintyBudgetId` carried from the base while `absolute` stays non-null, else dropped — 6.1b
- F25 — placeholder test bodies written out; trip codes asserted — 6.1b, 6.2, 6.3a, 6.4b, 6.4d, 6.7a
- F26 — backfill when no tenant-wide row of the kind exists; 6.0 counts with the same predicate; `down` deletes only unreferenced rows and reports the rest — D-P6-4, 6.0, 6.3a
- F27 — owner-decided by N2 (30 Nov): the two migration seeds insert approved rows once, history actor "System (migration)"; the backfill is skipped when 6.0 finds no missing pair; `policy_signoff` lists the rows of both — D-P6-4, 6.0, 6.1a, 6.1c, 6.3a, 6.6, 6.8
- F28 — shared-files rows added (readiness int-spec, payload contract, role sets, `app.module.ts`, `approval-outcomes.ts`, P4 on `approval-kinds.ts` / `query-keys.ts`, the entity, the two P3/P4 services) — shared files
- F29 — every per-kind role list mirrored; RCA card = facts + link; the OEE card edits core fields only; 6.6 lists the role sets — 6.1c, 6.6
- F30 — `find` becomes the public `findInForce`; `policyInForce` delegates to it — 6.1a
- N01 (F31) — D-P6-2's deviation from 04's "409" recorded; the SuperAdmin question is owner-decided by N3 (30 Nov): no SuperAdmin exception for plant-rule sign-off — D-P6-2, 6.1a, 6.1c, 6.2, 6.3b, 6.8
- N02 (F32) — the coding-gate defaults test is a regression pin, run outside RED — 6.1b
- N03 (F33) — R050 policy bodies kept (parsers ignore the keys); R060 changes only the dropped `signals.cadence_seconds` column — D-P6-6, 6.4a, 6.4d
- N04 (F34) — owner-decided by N4 (30 Nov): the two read paths lose their code defaults and answer 422 `POLICY_NOT_APPROVED` — review focus 1, 6.3a, 6.8
- N05 (F35) — deleting route yield departs from 03 §1, allowed by decision 22, `down` restores it — D-P6-6
- N06 (F36) — `OeePolicyVersionsService.current` resolves `oee_policy` only — 6.3a
- N07 (F37) — readiness label `authority` becomes "Approved primary output source" — 6.3a
- N08 (F38) — `CONCURRENT_PRODUCTS` description hits and `deploy/analysis/env-vars.md` listed — 6.6
- N09 (F39) — the 6.8 role check records whether HDPE-TRAIN has a second manager_approver — 6.8
- N10 (F40) — the demo-oee-policy expectations are stated — 6.3a
- N11 (F41) — `down` source of `event_coding.oee_code_id` cited — 6.4d
- N12 (F42) — `PLANT_WIDE_POLICY` stays defensive and untested — 6.1a
- N13 (F43) — migration timestamps are consistent — no plan change
- N14 (F44) — 6.3b gets a Contract check — 6.3b
- N15 (F45) — `job.sweep(asOf)` and a fixed tenant order in the world — 6.6
- N16 (F46) — P5 5.1's HDPE `oee_policy` version must go through a draft and approval — Left for later
- N17 (F47) — `work_reminders.longStopHours` noted as an interface for P7 7.5 — 6.6, Left for later
- N18 (F48) — P7 7.8 treats `policy_signoff: needs_attention` as failing — Left for later
- N19 (F49) — the e2e helpers moved to `POST /v2/tenants` send an `Idempotency-Key` and the v2 body — 6.7b
- N20 (F50) — the 6.5 contract row lists only `costPerHour` as exposed — contract table
- N21 (F51) — review focus 2 is claimed only after 6.2 — review focus 2, 6.1b
- N22 (F52) — `setup-steps.ts` edits are sequential and P6-only — no plan change
- **Owner-decided since (30 Nov, `plans/DECISIONS.md` "2026-11-30 — Policy sign-off follow-ups N2–N5"):** F27 → N2, N01 → N3 (it overrides the ruling's "the SuperAdmin exception stays"), N04 → N4. None of the three is open any more; the sections and tasks below apply the owner's decisions.

## Owner decisions this plan implements (29–30 Nov 2026)

- **#22** Delete unused configuration objects, each with a reversible migration.
- **#23** "Impact code" is renamed "cost code". Cost per hour is kept only in valuation rates.
- **#24** Every figure-changing policy (OEE / stop policy, RCA policy, coding gates) needs a second person to approve it. 04 row 6.2 extends this to the settings that 6.1 makes writable.
- **#25** Coding-gate defaults: shift submission warns below 95 %, day certification warns below 99 %, and each plant can switch to block. These are today's defaults (`src/periods/reconciliation-options.ts:55,60`). Task 6.1b makes them writable.
- **#26** Reminder timings become a per-plant setting.
- **F7 / owner 29 Nov (Task 0.5):**
  - Operational values live in `.env`, read through `appConfig()`.
  - Plant rules live in the DB, versioned and approved.
  - `CONCURRENT_PRODUCTS` becomes per unit (04 row 6.6, P0+P1 Task 0.5a).
- **#3** Approved days never change. P6 changes plumbing, not maths. Its baseline compare must add no diff (Task 6.8).
- **#29 / F8** Tests use HDPE-TRAIN:
  - `Asia/Tehran`, Persian month calendar, weekend Thu + Fri, week start Saturday (P1 settings);
  - Extruder1 running HD5502 at 28 t/h;
  - Day shift 06:00–18:00 and Night shift 18:00–06:00 Tehran;
  - personas sara (production_accountant), reza (manager_approver), omid (operator), leila (production_engineer), farid (reliability_engineer), admin (SuperAdmin).
- **K7** No duplicated configuration. P6 closes these rows of 04's single-owner map:
  - coding defaults;
  - OEE classification;
  - cost per hour;
  - unit of measure;
  - rates;
  - the policy kinds without a write path (C01).
- **N2 (30 Nov)** Existing plants: the policy kinds they use today through first-use seeding are inserted **once as approved rows**, history actor "System (migration)", so no figure and no reminder changes. New plants get **drafts** that need approval. Built in D-P6-4, Tasks 6.0, 6.1a, 6.1c, 6.3a, 6.6.
- **N3 (30 Nov)** **No SuperAdmin exception for plant-rule sign-off.** The author of a draft can never approve it, whatever the role; SuperAdmin may approve other people's drafts. Self-approval answers 403 `SEPARATION_OF_DUTIES`. Follows decision 24 ("a second person"). Built in D-P6-2 (scope), Tasks 6.1a, 6.1c, 6.2, 6.3b.
- **N4 (30 Nov)** **No code-default fallbacks for plant rules.** When no approved OEE / tolerance policy is in force, the downtime report's calendar basis and the day-coding gate answer 422 `POLICY_NOT_APPROVED` ("not configured") like every other policy read, and readiness shows the missing sign-off. Built in review focus 1, Task 6.3a.

## Decisions made in this plan (owner may override; recorded in Task 6.8; D-P6-2 and D-P6-4 carry owner decisions N3 and N2)

- **D-P6-1 One generic maker-checker module.**
  - Kinds it covers: `month_close`, `reconciliation_sla`, `coverage_gate`, `reconciliation_tolerance`, `oee_policy` and `rca_policy`. Task 6.6 adds `work_reminders`.
  - Routes:
    - Each kind has its own create route.
    - Reads and approve/reject for all kinds are shared at `/v2/policy-versions`.
  - Drafts:
    - A draft must carry every field its form edits, so the plant makes an explicit choice (03 R9).
    - Fields the form does not edit are carried over from the version in force, or from the template when the scope has none.
    - A draft takes effect when it is approved, unless it requests a backdate (the existing backdate guard applies).
  - Out of scope: `loss_accounting` and `source_authority` keep their own maker-checker services. Phase 4 owns the loss-accounting files and Phase 3 owns source authority. Their approvals still follow N3 (D-P6-2, Task 6.2).
  - Roles:
    - `month_close`, `reconciliation_sla`, `coverage_gate`, `reconciliation_tolerance`: writers and approvers are `production_accountant` and `manager_approver`.
    - `oee_policy`, `rca_policy`: writers and approvers are `manager_approver`, as the routes are today.
    - `work_reminders`: writers are `TenantAdmin` and `manager_approver`; approvers are `manager_approver`.
- **D-P6-2 Self-approval of a plant rule is refused with 403 `SEPARATION_OF_DUTIES`, SuperAdmin included** (owner N3, 30 Nov; supersedes pre-flight N01's "the SuperAdmin exception stays").
  - 403, not 04 row 6.2's "409": loss accounting, source authority, profiles and plans already answer 403, and N3 names 403. The deviation from 04 is recorded in the build checklist (Task 6.8).
  - The author of a draft never approves or rejects it, whatever the role. SuperAdmin may decide other people's drafts. A draft without an author (`created_by` NULL: drafts seeded by `bootstrap-admin.ts` or by self-registration) stays unrestricted, as today.
  - Mechanism, no new helper: `assertNotAuthor(row, approverId, what, isSuperAdmin = false)` (`src/profiles/profile-errors.ts:14-26`; the exception is line 20) is called **without** its `isSuperAdmin` argument, with a one-line comment naming N3. The inbox marks these kinds `strictSeparation` (6.2), and their frontend approve gates call `approvalAccess(canApprove, authorId, userId)` without `isSuperAdmin` (`src/features/auth/approval-gate.ts:10-15`).
  - **In scope: every approval of an `accounting_policies` plant rule that P6 touches.**
    - the `src/policies/` kinds: `PolicyDecisionsService` (6.1a; `work_reminders` from 6.6);
    - `loss_accounting`: `loss-accounting-decisions.service.ts:258-263` passes `context.isSuperAdmin` today (6.2, one-function rule);
    - `source_authority`: `source-authority-decisions.service.ts:202-207`, the same (6.2, one-function rule);
    - `valuation_basis`: its own check `!context.isSuperAdmin && policy.createdBy === context.userId` in `assertApprovable` (`valuation-policies.service.ts:309-325`; 6.3b, after P2). It is included because 6.3b seeds a valuation draft authored by the plant's creator, who is often the SuperAdmin.
  - **Out of scope: these keep the 2026-10-16 SuperAdmin authority (`src/domain/approvals/self-decision.ts`).** They are not plant rules, or not P6 files:
    - master-data versions through `approveVersion` (`src/profiles/versioning.ts:118`: profiles, rates, valuation rates, transition standards, unit streams, flow routes, unit-impact rules, demand statuses, FX rates). `src/profiles/approval-separation.spec.ts` keeps pinning them, unchanged.
    - plans (`plan-approval.service.ts:107`, `plan-review.service.ts:87`), source status mappings (`source-status-mappings.service.ts:186`), declarative-rule activation (`rule-commands.service.ts:199`) and calendar publication;
    - uncertainty budgets, rate imports, and the adoption's budget-author check (`tolerance-adoption.service.ts:107-115`). The tolerance draft an adoption creates is in scope when it is approved.
    - the operational sign-offs: shift reconciliation, bridge review, day certification, month close, adjustments, dispositions, coding verification, RCA closure and actions.
- **D-P6-3 Approved versions only.**
  - Every policy kind resolves only approved versions (`DRAFTED_KINDS` becomes every kind). Versions written today are approved at once, so they stay in force.
  - This covers every reader: `AccountingPoliciesService`, the bulk resolver `src/periods/policy-bodies-in-force.ts` (day gate, period states, report calendar basis, slice resolver; 6.1a) and the RCA baseline reader `src/rca-case/baseline-policy-version.ts` (6.2).
  - With no approved version, an API read or a run gets 422 `POLICY_NOT_APPROVED` with `details: { kind, unitId }`. No reader falls back to a code default, the calendar basis and day gate included (owner N4, 6.3a).
  - Background jobs (reminders, SLA escalation) skip that plant and log once per sweep. They never retry in a loop.
- **D-P6-4 Seeding.**
  - **Existing tenants (owner N2):** migration `PolicySeedBackfill` inserts each kind for which the tenant has no tenant-wide (`unit_id IS NULL`) row, the predicate first-use seeding used (`accounting-policies.service.ts:241`), the way first-use seeding would have (approved, effective `1970-01-01`, `approved_by` NULL, a marker note). No figure changes. A new readiness check, `policy_signoff`, lists the versions nobody ever signed off (C05).
    - The migration is created only when Task 6.0 counts at least one missing tenant-wide pair. The reference seed `R050` suggests HDPE-TRAIN has every kind, so it probably is not needed.
    - This backfill and the 6.6 reminders seed insert approved rows with `approved_by` NULL. 04 6.3 says "never effective 1970" and 03 §7 says "never auto-approved"; the owner decided these one-off rows anyway (N2), so they are not open for override.
    - **History entry, "System (migration)":** each inserted row gets one `audit_log` entry in the same migration:
      - `actor_id` NULL, `service` `'migration'`;
      - `action` = the approval action of the kind: `policy.<kind>.approved`, or `loss_accounting.approved` / `source_authority.approved` for those two kinds (`loss-accounting-decisions.service.ts:269`);
      - `entity_type` `'accounting_policy'`, `entity_id` = the row id, `revision` = its version, `reason` = its note, `detail.migration` = the migration class name.
      - Its insert follows `recordCaseRepair` (`src/database/case-repair-history.ts:30-57`). `down` deletes these entries before the rows, using the retention-cutoff pattern of `removeCaseRepair` (`:64-87`; `audit_log` is append-only).
      - Screens read it as "System (migration)": `systemActorText('migration')` (`src/features/ux-kit/labels/actor-labels.ts:36-40`), with `SERVICE_LABELS` gaining `migration: 'migration'` (6.1c). `PolicyVersionV2View.approvedByService` carries it to the Plant rules card (6.1a).
    - `policy_signoff` lists the rows of both seeds, because no person signed them off.
  - **New plants:** get **drafts** of every kind when they are created, effective from the creation instant. This happens in `TenantService.create` for every creation path (v2 create and register-into-a-new-plant), and in `scripts/bootstrap-admin.ts` when it inserts the tenant. `scripts/seed-demo-users.ts` (raw `pg` client, demo seeder) creates its demo plant without drafts; the phase log records this (6.3a). `provisionPlant` moves to `src/tenant/plant-provisioning.ts`.
  - The seeded `loss_accounting` and `source_authority` drafts are approved through their own services. Their draft and approval base resolves only its own kind and accepts "none" (base null, so `basedOnId` is null; Task 6.3a).
- **D-P6-5 Per-plant reminders and per-unit concurrency.**
  - Reminder timings become the policy kind `work_reminders` (versioned, two-person, 03 R1). `NOTIFY_LOOKBACK_DAYS` is an operational query window, so it becomes the `appConfig()` key `NOTIFY_LOOKBACK_DAYS=62`.
  - Concurrent products per unit follow the unit's approved profiles' `capacity_model`:
    - `independent` slices need `independent_streams`;
    - `shared` slices need `shared_capacity`.
    - No new column: capacity already has one owner, the profile (K7).
- **D-P6-6 "Reversible" means the structure is restored.**
  - Each drop migration's `down` recreates the columns (old type, default and constraints), tables and enum values. It does not bring back the dropped rows. This follows the owner's F3 precedent for the lab environment.
  - Task 6.0 records what each drop deletes.
  - Stored policy bodies are not rewritten. Parsers ignore the removed keys, and the JSON schemas mark them `deprecated`. This includes the bodies in `db/seed/reference/R050`, which are snapshots of approved rows.
  - Route `yield_factor` is deleted, not implemented. This departs from 03 §1 ("flow graph: … yield …"); decision 22 allows it, `down` restores the column, and P7 7.7 does not need yield.
  - `products.uom` is removed along with the unit fields. The unit-of-measure owner is the profile's `quantity_uom`.
- **D-P6-7 "Cost code" changes words and data only.**
  - What changes:
    - the words in the UI, OpenAPI descriptions and approval labels;
    - the dropped `impact_codes.cost_per_unit`, `cost_per_hour` and `cost_basis` columns;
    - the removed `code_mapping_rules` kind `impact_to_valuation`.
  - What keeps its name: route `/v2/impact-codes`, table `impact_codes` and the JSON names `impactCodeId` and `independentImpactCodeIds`. These names appear in hash-protected stored content and in P2's valuation v4 body.
- **D-P6-8 Task 6.7 removes more than 04 names, and keeps the env switches.**
  - It also deletes v1 `POST /tenants`. P1's controller ruling for Task 1.6 expects this, and that route creates plants without provisioning.
  - `features/event-hub-v1` holds only a generic test, which moves to `src/features/ux-kit/`.
  - The env switches stay, because they are operational config, not feature flags: `AUTH_ALLOW_PUBLIC_REGISTRATION`, `REALTIME_FEED_ENABLED` and P3's `LEGACY_INTAKE_ENABLED`.
  - `PlantAccessGuard` uses `useSites()` to check plant access in place of the flags query.
- **D-P6-9 Lane order.** A task that edits a file another lane rewrites runs only after that lane has merged into `fix/foundation`:
  - Task 6.3b (valuation seed, margin readiness) waits for P2.
  - Task 6.4d (`oee_codes`, `cadenceSeconds`) waits for P3, and for P4 Task 4.1 (both edit `production-event.entity.ts`).
  - If that lane has not merged when every other task is done, the task runs just before 6.8.
  - **Rebase-sensitive:** Task 6.3a. P4 4.2b renames `lossBasisForUnit` to `legacyLossBasis`, and from P4 on a declared basis also needs a cadence row (`unitLossBasis(policy, cadenceRow)`). If P4 has merged (`git log --oneline fix/foundation | grep "(4.2b, F07)"`), 6.3a calls `unitLossBasis` and its readiness world adds a `unit_period_grains` row. P6 never edits `loss-accounting-policy.ts`.

| 04 row | Task here | Order |
|---|---|---|
| — | 6.0 start, read-only data check | 1 |
| 6.1 | 6.1a generic module + month close, SLA, coverage gate · 6.1b tolerance / coding gates / bridge limits + OEE core · 6.1c Plant rules UI | 2, 3, 4 |
| 6.2 | 6.2 existing writers (OEE sub-routes, RCA, tolerance adoption) become drafts | 5 |
| 6.3 | 6.3a no writes on GET, draft seeds, readiness · 6.3b valuation (after P2) | 6, after P2 |
| 6.4 | 6.4a policy fields, rule kinds, route yield · 6.4b loss categories, failure groups · 6.4c unit/product legacy fields · 6.4d `oee_codes`, `cadenceSeconds` (after P3 and P4 4.1) | 7, 8, 9, after P3 + P4 4.1 |
| 6.5 | 6.5 cost code | 10 |
| 6.6 | 6.6 reminders per plant, concurrent products per unit | 11 |
| 6.7 | 6.7a feature flags · 6.7b v1 routes and folder | 12, 13 |
| — | 6.8 phase exit | last |

## Global Constraints

- **Baseline compares (controller, 30 Nov, from the 0.3b review):** every phase-exit restore + export + compare runs the repeatable block in `server/pro-act-backend/scripts/foundation/BASELINE_RUNBOOK.md` (its `OUT` lies outside the repository, its time facts sit next to `OUT`, it compares the committed `test/baseline/hdpe-2026-11-asis.json` against `$OUT`). Wherever this plan says "Task 0.3 Step 8" or names `test/baseline/hdpe-2026-11-asis.pN.json` or `docs/foundation/time-facts-2026-11-29.txt` as an output, read the runbook block instead; never overwrite a committed baseline or time-facts file, and record the compare result plus the job-outcome counts in `08_PHASE_LOG.md`. Only P4 Task 4.11b writes a new committed baseline (`hdpe-2026-11.json`, the corrected one).
From `04_FIX_PLAN.md` (verbatim):

- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited.
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update`, regenerate `src/api/v2/schema.d.ts`.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: change backend DTOs and frontend payloads in the same task.
- Approved revisions are immutable. A fix that changes figures recalculates drafts only; approved days get a restatement proposal (decision 3).
- Integration tests run only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`). Seeding and full-plant e2e only after the owner says go.
- Files ≤ 400 lines, functions ≤ 40 lines, no `any`, no `console.log`, no new dependency without asking.
- Tests per task (fixtures for maths, integration for SQL, Vitest for UI); lint + typecheck + the touched suites before a task is done; run tests in chunks, Vitest from `D:\`.
- Record each answered decision in `plans/DECISIONS.md`; refer to the product as Traverse Forge.

From the P0 + P1 plan (verbatim):

- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited; class `<Name><timestamp>`, file `<timestamp>-<Name>.ts`. New timestamps in this plan start at `1794800000000` (latest applied: `1794710000000-RuleRetireReason`).
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update` (backend) and `npm run api:types` (root) to regenerate `src/api/v2/schema.d.ts`; commit `openapi/v2.json` and `schema.d.ts` with the change.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: backend DTOs and frontend payloads change in the same task (see "Contract changes" below).
- Approved revisions are immutable; figure changes recalc drafts only; approved days get restatement proposals (decision 3).
- Integration tests only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`). The baseline uses a separate database `proact_baseline` on that container, never `proact_test` (the harness recreates its schema) and never `proact` on `proact-postgres`. Seeding, dumps and full-plant e2e only after the owner says go.
- Files ≤ 400 lines, functions ≤ 40 lines, ≤ 4 parameters, no `any`, no `console.log`, named exports, kebab-case files, no new dependency.
- Tests per task (fixtures for maths, integration for SQL, Vitest for UI); lint + typecheck + the touched suites before a task is done; run tests in chunks; Vitest from `D:\` (uppercase drive). Backend lint without `--fix` for checks: `npx eslint "{src,test,scripts}/**/*.ts"`.
- Refer to the product as Traverse Forge. Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Instants on the wire: RFC 3339 with seconds and `Z` or `±HH:MM`. Dates on the wire: `YYYY-MM-DD` Gregorian, a real date. Storage: `timestamptz` UTC, half-open intervals.
- No server-side cache for the plant clock (two small indexed queries per request; YAGNI). Frontend: TanStack Query, `staleTime` 60 s, invalidated with calendar and plant-settings notices.
- Pre-flight rules (29 Nov, `.superpowers/sdd/2026-11-29-p0-p1-time-foundation/preflight.md`; list at the end of this plan):
  - Tasks 1.2 → 1.3 → 1.4 → 1.5 → 1.6 run strictly in sequence, never in parallel; each regenerates `openapi/v2.json` and `schema.d.ts` from its own HEAD; generated files are never hand-merged (A15, A22).
  - No empty test bodies and no test that cannot fail (an empty loop, an empty file scan, a `process.env` copy): every `it` asserts what its title claims before RED is accepted; reviewers reject anything else (C01, C02).
  - Shared test helpers (section below) are imported, never copied again (C03).
  - New calendar-definition rules (seconds on exclusion instants, Task 1.2; day start on a shift start, Task 1.5) apply only at the write boundary (create / update / publish in `calendar-versions.service`). Generating shifts for stored versions keeps today's validation, because published records are immutable and must keep generating (A04).
  - The root `.env.example` is a committed template, edited as F7 and spec 0.5 order; `.env` files are never read or edited (C08).
  - proact-postgres is never recreated without the owner's go-ahead and the `docker-compose.devdb.yml` override. Compose changes to its service take effect only when it is recreated (A08, C14).
  - Weekend days follow week start (A19, controller 29 Nov). `tenants.weekend_days` carries a temporary DB default `{6,7}` from Task 1.3 to Task 1.6. From Task 1.6, `weekStart` and `weekendDays` are both required at plant creation (Saturday and Thu + Fri pre-selected) and editable in Plant settings, so every tenant insert (seeders, fixtures, integration support and specs) names both values.

Lane D (this plan). Where the two lists above give P1's own values (its timestamps, its `proact_baseline` database, plain `npm run test:int`), the lane D values below apply instead:

- **Class names in snippets:** a class name in a test snippet that this plan does not create (`UnitCreateV2Dto`, `ProductCreateV2Dto`, `SignalCreateV2Dto`, `PlantFlowRouteCreateDto`, `RuleCreateV2Dto`, `CodeCreateV2Dto`) stands for the existing class in the file the task names. Use its real name.

- **Migrations:**
  - P6 timestamps start at `1795300000000`. The other lanes use P1 `17948…`, P2 `17949…`, P3 `17950…`, P4 `17951…` and P5 `17952…`, so TypeORM runs every pending migration in timestamp order with no clash.
  - Every new index, CHECK and FK is mirrored in its entity: `migrations.int-spec.ts` asserts "one table per entity" and "no pending schema changes" (`test/integration/migrations.int-spec.ts:27-38`).
  - Enum values are removed with the rename / create / `ALTER COLUMN … USING` / drop pattern of `src/database/policy-kind-enum.ts` (`dropPolicyKind`).
  - Enum values are added the same way (`addPolicyKind`, Task 6.6), never with `ADD VALUE` in a migration whose value is used in the same run: every runner applies pending migrations in one transaction (`run-migrations-on-boot.ts:22`, `test/integration/harness.ts:129-130`), and Postgres refuses to use, in the same transaction, a value just added to a type committed earlier ("unsafe use of new value", as `1794241400000-ApprovalInboxLossAccounting.ts:15-19` records).
  - Round-trip cases revert with `revertThrough(harness, name)` (`test/integration/support/migration-steps.ts`, Task 6.3a): undo the last migration, each undo committed, until `name` is gone from the `migrations` table; assert; then `harness.runMigrations()`. Never "undo the last migration" alone: later P6 migrations land on top.
- **Shared test container (same rule as the P2 and P3 lanes):**
  - This lane never starts, stops or recreates the container.
  - In this plan, "`npm run test:int -- <spec>`" means `cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_p6_test npm run test:int:ci -- <spec>`.
  - If the container is down, report BLOCKED.
  - The phase-exit snapshot uses database `proact_baseline_p6` and API port 4016, never another lane's database.
- **Jest:** paths go before the flag, for example `npx jest src/policies --selectProjects unit`. Fixtures: `npx jest test/fixtures/<file> --selectProjects fixtures`.
- **Config:** add no `process.env` / `envInt` read. Task 6.6 removes the last two `LEGACY_ENV_READERS` entries P0 left for P6 (`work-reminder-config.ts`, `plan-period-generator.service.ts`). `src/config/config-hygiene.spec.ts` stays green.
- **Worktree:**
  - Work in `D:/HMI_Project_Usama/worktrees/p6-config-cleanup` on branch `fix/foundation-p6-config`, created from `fix/foundation` after the P1 exit (1.9).
  - `git add` only the files a task names.
  - Never run `eslint --fix` or prettier over a whole file listed under "Files shared with other lanes".
- **Oversized files:** don't grow `EventHub.tsx`, `PlanDashboard.tsx` or `RCAModule.tsx`. `v2.module.ts` (418 lines) and `approval-workflows.ts` (374 lines) take registration lines only; new definitions go in new files.
- **UI tasks** load the `traverse-design-system` skill first. Use tokens only. Follow the neighbouring Plant settings cards (loss accounting) as the pattern.

## Review Focus

1. **A brand-new plant before anyone signs a rule off.**
   - Every page and route that needs a plant rule answers 422 `POLICY_NOT_APPROVED` naming the kind. The UI shows "Plant rule not configured" with the server's message naming the rule ("Month close is not configured: …"), never a blank page, a 500 or a figure from a code default.
   - The plant's creator (admin, SuperAdmin) cannot approve the drafts seeded under its name (N3): a second person does.
   - The reminder and SLA jobs skip the plant without an error loop.
   - No row is inserted.
   - Once a second person approves the seeded draft, the same route answers 200. That includes the seeded `loss_accounting` and `source_authority` drafts, approved through their own routes; once every seeded draft is approved, an HDPE-2 period calculates.
   - No exceptions (owner N4). Today two read paths fall back to code defaults:
     - `loadCalendarPolicies` uses `OEE_POLICY_DEFAULT` with `stored: false` (`src/v2/reports/calendar-basis-sql.ts:291,294`). From 6.3a, `GET /v2/reports/downtime` and `/downtime-bundle` answer 422 naming `oee_policy` instead.
     - `dayGatePolicy` uses `DAY_GATE_DEFAULT` through `dayGateOf({})` (`src/close/day-coding-gate.ts:51-65`). From 6.3a, `GET /v2/production-days/{unitId}/{localDate}` and its certification answer 422 naming `reconciliation_tolerance` instead.
     - Readiness `policy_signoff` shows `missing`, naming each rule that is not configured.
   - Pinned: Task 6.3a (`policy-seeding.int-spec.ts`).
2. **Two drafts of one scope.**
   - Approving the first puts it in force. Approving the second then answers 409 `STALE_DRAFT` and never silently overwrites.
   - A rejected or pending draft never resolves: not through `AccountingPoliciesService`, the bulk `policyBodiesInForce` or the RCA baseline reader.
   - A draft with a commissioning backdate over calculated periods answers 409 `BACKDATE_OVERLAPS_CALCULATION` at approval.
   - Pinned: Task 6.1a (`plant-policies.int-spec.ts`). Claim it only after 6.2: between 6.1b and 6.2 the direct OEE writers still close open versions without an approved filter, so they can truncate a pending OEE core draft (N21).
3. **Stored history with removed keys.**
   - Inputs: an approved `oee_policy` v1 body that still holds `maxUnknownShare`, `idealTimeWeighting`, `reconciledOeeTileEnabled` and `streamCombinationRule`, and a `source_authority` body with `cadenceSeconds`.
   - Expected: both parse without 422. A run of an old period resolves the same figures.
   - Pinned: Task 6.4a (`engine-policy-bodies.spec.ts`), Task 6.4d (`policy-bodies.spec.ts`).
4. **A foreign plant after the flags are gone.** A stored plant selection the server refuses (403 `TENANT_NOT_ALLOWED`) still shows "You do not have access to this plant", now from the sites query. Pinned: Task 6.7a (`plant-access-guard.test.tsx`).
5. **An old client sends a removed field** (route `yieldFactor`; unit `capacity`, `idealCycleTimeSeconds`, `unitOfMeasure`; product `uom`, `legacyStandardCost`; signal `cadenceSeconds`; cost-code `costPerHour`; a rule of kind `validation`). The request answers 400 naming that field. The frontend never sends it (`src/api/v2/payload-contract.test.ts`). Pinned: Tasks 6.4a, 6.4c, 6.4d, 6.5.

## Faults re-verified at HEAD (`6ee2f814`, 29 Nov)

| ID | Holds? | Evidence today |
|---|---|---|
| C01 | yes | `src/close/workflow-policies.service.ts` reads and seeds `month_close` / `reconciliation_sla` only (`:22,43,61`; seed `:125-140`); no route writes them. `coverage_gate` (`src/periods/policy-bodies.ts:18-22`) has no writer. Of the `oee_policy` body, only micro-stops, transition allowance and stop events are writable (`src/v2/reliability/micro-stop-policy-v2.controller.ts:77`, `transition-allowance-v2.controller.ts:67`, `src/v2/stop-events/stop-event-policy-v2.controller.ts:47`); overlap rule, planned stops and derate have no route (`src/periods/engine-policy-bodies.ts:10-40`). `reconciliation_tolerance` is written only by budget adoption, absolute mode (`src/uncertainty/tolerance-adoption.service.ts:75-80`); zero / percent, epsilon, submit / day gates (`src/periods/reconciliation-options.ts:8-27,55-64`) and bridge limits have none |
| C02 | yes | `src/v2/reliability/oee-policy-versions.service.ts:107-108` and `src/v2/rca-policies/rca-policies-v2.service.ts:129-130` set `approvedBy: context.userId` on create; `tolerance-adoption.service.ts:187-188` the same (`approvedBy = createdBy`) |
| C03 | yes | `src/v2/equipment-setup/readiness-policies.service.ts:109-122` requires `source === 'mqtt'` while the default is `pi_output_ef` (`src/periods/policy-bodies.ts:24-35`; P3 Task 3.9 moves it to `mqtt`); `readiness-finance.service.ts:36-38` requires `contribution_margin` rates while the seeded valuation view is `economic_impact` (`src/domain/valuation/valuation-policy.ts:61`); `readiness-policies.service.ts:76-95` flags `deriveFromState=false` and never reads `loss_accounting` (`:48`), so a declared unit is flagged |
| C04 | yes | `src/periods/accounting-policies.service.ts:189-202` (`inForce` → `seedDefault` `:231-245`) is reached by `GET v2/rca-policies[/current]`, `v2/source-authority`, `v2/loss-accounting`, `v2/{stop-event,micro-stop,transition-allowance}-policies/current`, `v2/reports/bad-actors`, `v2/production-periods/:id/reversible-lines`; `src/close/workflow-policies.service.ts:70-140` by `GET v2/month-closes/*`, `v2/reconciliation-queue`, `v2/production-periods/:id/sla`, `v2/period-summaries`; `src/valuation/valuation-policy.store.ts:21-33` by `GET v2/valuation-policies` |
| C05 | yes | `accounting-policies.service.ts:238-242` and `workflow-policies.service.ts:133-134`: `effective_from '1970-01-01T00:00:00Z'`, `approved_at now()`, `approved_by` NULL |
| C07 | yes, with three corrections | (a) The four OEE fields (`engine-policy-bodies.ts:14-17`) have no engine reader, **but the parser requires three of them** (`:142-147`). (b) `cadenceSeconds` sits in the `source_authority` body (`src/periods/policy-bodies.ts:32`) and in `signals.cadence_seconds` (`src/signals/entities/signal.entity.ts:168`), not in the OEE body; neither is read. (c) **`units.unit_of_measure` is read** for the tolerance unit shown (`src/uncertainty/tolerance-in-force.service.ts:105-110`), and **`oee_codes` is still carried through coding** (`src/production-event/revisions/revision-store.ts:145-148`, `event-coding.entity.ts:62,80`, `src/integration/master-data-code-resolver.service.ts:28,111`), though no accounting or KPI path reads it. Route `yield_factor` (`src/plant-model/entities/plant-flow-route.entity.ts:93-98`) and rule kinds `status_derivation` / `validation` (`src/rules/grammar/rule-catalog.ts:10-15`) are never applied. `loss_category_defs` / `failure_code_groups` have only generic code-library readers |
| C08 | yes | `src/notifications/work-reminder-config.ts:23-37` (`NOTIFY_*`; one caller, the default parameter of `WorkReminderNotifier.notify`, `work-reminder-notifier.ts:25-29`); `src/plans/plan-period-generator.service.ts:21-23` (`CONCURRENT_PRODUCTS`, gates only `independent` / `shared` slices, `src/domain/plans/slice-assignment.ts:46-60`) |
| 6.5 | yes | Cost per hour is stored three times: `impact_codes.cost_per_hour` (`src/impact-code/impact-code.entity.ts:29-48`, written and shown only), `valuation_rates` basis `cost_per_hour` (the only copy valuation reads, `src/valuation/valuation-context.loader.ts:58-65`), and `code_mapping_rules` kind `impact_to_valuation` (never read) |
| 6.7 | yes | `src/feature-flags/feature-flags.service.ts:52` `isEnabled` has no caller; the only live use of the flags query is `PlantAccessGuard` (`src/features/v2-foundation/plant-access-guard.tsx:20`); v1 `PUT /tenants/:id/display-settings` (`src/tenant/tenant.controller.ts:103-119`) has no frontend caller; `src/features/event-hub-v1/` holds only `select-placeholders.test.ts` |

02 §9 rows: P6 owns none outright. Week start, weekend and tzdata belong to P1. Currency belongs to P2. PI default and the `marun/hdpe` templates belong to P3. UoM `'t'` belongs to P5.4. Quality classes, `catalyst_family` and formats are deferred. P6 makes the pilot SME values (§6.1 and C05) template drafts that a person signs off.

## Contract changes (OpenAPI) and payloads that ship together

| Task | Route / DTO / view | Change | Frontend in the same task |
|---|---|---|---|
| 6.1a | **new** `GET /v2/policy-versions`, `GET /v2/policy-versions/current`, `GET /v2/policy-versions/{id}`, `POST /v2/policy-versions/{id}/approve`, `POST /v2/policy-versions/{id}/reject`; **new** `POST /v2/month-close-policies`, `/v2/reconciliation-sla-policies`, `/v2/coverage-gate-policies`; approval-inbox kinds for all six plant-rule kinds: `month-close-policy`, `reconciliation-sla-policy`, `coverage-gate-policy`, `tolerance-policy`, `oee-policy`, `rca-policy` (generated from the registry); `PolicyVersionV2View` includes `approvedByService` (N2) | new | `approval-kinds.ts` (labels of all six; screens in 6.1c) |
| 6.1b | **new** `POST /v2/reconciliation-tolerance-policies`, `POST /v2/oee-core-policies` | new | none (inbox labels came in 6.1a) |
| 6.2 | `POST /v2/micro-stop-policies`, `/v2/transition-allowance-policies`, `/v2/stop-event-policies`, `/v2/rca-policies`, `POST /v2/uncertainty-budgets/{id}/adopt-as-tolerance` | answer 201 with a **proposed** version (`state: 'proposed'`, `approvedAt: null`); not in force until approved through `/v2/policy-versions/{id}/approve` | stop-policy forms, RCA policy form, adopt confirm |
| 6.2 (N3) | `POST /v2/loss-accounting/versions/{id}/approve` / `reject`, `POST /v2/source-authority/versions/{id}/approve` / `reject`; approval-inbox items of the plant-rule kinds, `loss-accounting` and `source-authority` | the author is refused 403 `SEPARATION_OF_DUTIES`, SuperAdmin included (descriptions say so). The inbox item of a SuperAdmin's own draft carries the `disabledReason`, and `decidable=true` leaves it out | `approval-eligibility.tsx`, the loss-accounting and source-priority approve gates |
| 6.3a | every GET listed under C04 | 422 `POLICY_NOT_APPROVED` (`details.kind`, `details.unitId`) when no approved version, instead of seeding; `GET /v2/equipment-setup/readiness` + check `policy_signoff` | error message `POLICY_NOT_APPROVED` |
| 6.3a (N4) | `GET /v2/reports/downtime`, `GET /v2/reports/downtime-bundle`, `GET /v2/production-days/{unitId}/{localDate}`, `POST …/certify`; calendar-basis unit view; readiness `policy_signoff` | the four routes answer 422 `POLICY_NOT_APPROVED` (`oee_policy` / `reconciliation_tolerance`) instead of code defaults (descriptions say so). `CalendarBasisUnitView.policy` (`'stored' \| 'default'`, `calendar-basis-report.ts:62-63`) is removed; that view is not in `openapi/v2.json`, and the frontend type `src/api/v2/types/reports.ts:27` is hand-written. `policy_signoff` can be `missing` | `calendar-basis-section.tsx`, `day-certification-panel.tsx`, `src/api/v2/types/reports.ts` |
| 6.3b | `GET /v2/valuation-policies`; `POST /v2/valuation-policies/{id}/approve` | no longer seeds (empty list when none); the author is refused 403, SuperAdmin included (N3). Description reworded and files regenerated: the approve description changes for N3 | `policy-approve.tsx` (N3 gate) |
| 6.4a | plant-flow route DTO / view `yieldFactor`; rule DTOs `kind` | removed (400) / enum narrowed to `coding_default`, `rca_trigger_hint` | flow-route columns; rule form, filters, badges |
| 6.4b | `/v2/loss-category-defs*`, `/v2/failure-code-groups*` | removed (404) | code-library fields and create dialog |
| 6.4c | v2 unit DTOs / view `capacity`, `idealCycleTimeSeconds`, `unitOfMeasure`; v2 product DTOs / view `uom`, `legacyStandardCost`; v1 unit / product DTOs `capacity`, `idealCycleTime`, `unitOfMeasure`, `standardCost` | removed (400) | unit and product forms, form models and columns |
| 6.4d | `/v2/oee-codes*`; every `oeeCodeId` in v2 DTOs / views; signal DTO / view `cadenceSeconds` | removed (404 / 400) | code library, event views, signal form |
| 6.5 | impact-code DTO / view `costPerHour` (the only one exposed: `code-v2.dto.ts:105`, `code-view.ts:80`; `cost_per_unit` and `cost_basis` are columns only); mapping-rule kind `impact_to_valuation`; descriptions "cost code" | removed (400) / text | code editor, code facts, valuation link, labels |
| 6.6 | **new** `POST /v2/work-reminder-policies`; inbox kind `work-reminder-policy` | new | Plant rules card |
| 6.7a | `GET /v2/feature-flags`, `PUT /v2/feature-flags/{key}`; `SessionBootstrapV2View.featureFlags` | removed (404 / field gone) | flags hooks, menu flags, guard probe |
| 6.7b | v1 `PUT /tenants/{id}/display-settings`, v1 `POST /tenants` | removed (404; v1 routes are not in `openapi/v2.json`) | e2e helpers and integration tests move to v2 |

## Files shared with other lanes (conflict rules)

| File | Other lane | Rule |
|---|---|---|
| `server/pro-act-backend/openapi/v2.json`, `src/api/v2/schema.d.ts` | P2, P3, P4 | Never hand-merge. Take either side, then regenerate (`npm run openapi:v2:update`, root `npm run api:types`) |
| `src/v2/v2.module.ts` | P2 (removes FX controller), P3 (adds controllers), P4 | registration lines only; keep both sides |
| `src/v2/approvals/approval-workflows.ts` | P4 (cadence approval) | P6 adds one spread line `...POLICY_APPROVALS` (definitions live in the new `policy-approval-workflows.ts`), plus one `strictSeparation: true` line on each of the `source-authority` and `loss-accounting` definitions (6.2, `:115-147`) and the `valuation-policy` definition (6.3b, `:102-114`) for N3. 374 → 378 lines |
| `src/v2/approvals/approval-outcomes.ts` | P2 2.4a (`:271`) | P6 6.1a adds one spread line `...policyOutcomes(POLICY)` to `WORKFLOW_OUTCOMES`; keep both |
| `src/v2/approvals/approval-catalog.ts`, `changes/version-changes.ts` | P2 2.4a (fx-rate lines) | P6 6.2 adds the optional `strictSeparation` field to `ApprovalDefinition` in `approval-catalog.ts` (next to `ownMayDecide`, `:62-63`; N3); P6 6.4a removes only the `yieldFactor` lines (`:142`, `:157`); keep both |
| frontend `src/features/approvals/approval-kinds.ts` | P2 2.4a (fx-rate), P4 4.2a (`unit-cadence`) | add entries only; keep both |
| `src/v2/loss-accounting/loss-accounting-v2.service.ts`, `loss-accounting-decisions.service.ts` | P4 4.2b / 4.8 | one-function rule: P6 6.3a changes only `current()` (own kind through `findInForce`), adds its null-returning twin `inForceOrNone()`, and in the decisions service only the base lookup, the stale comparison and the grain-guard call for a null base; P6 6.2 drops the `context.isSuperAdmin` argument of the `assertNotAuthor` call (`loss-accounting-decisions.service.ts:258-263`, N3) and rewords the approve / reject descriptions of `loss-accounting-v2.controller.ts` (`:129`, `:157`); take P4's side for everything else and re-apply both rules |
| `src/v2/source-authority/source-authority-v2.service.ts`, `source-authority-decisions.service.ts`, `source-authority-v2.controller.ts` | P3 3.9 | same one-function rule as loss accounting (N3 call `:202-207`; descriptions `:127-129`, `:153`) |
| `src/production-event/production-event.entity.ts` (747 lines) | P3 3.3 / 3.5 (columns), P4 4.1 (two columns + index) | 6.4d only, after P3 and P4 4.1 (D-P6-9); P6 removes only the OEE-code lines; take both sides |
| `test/integration/equipment-readiness.int-spec.ts` | P2 2.4a (adds a case) | 6.1a / 6.3a / 6.3b add or edit P6 cases only; keep both |
| frontend `src/api/v2/payload-contract.test.ts` | P1, P2, P4 | add or remove P6 bodies only; keep both |
| frontend `src/features/auth/server-role-sets.ts`, `server-role-sets.test.ts` | P2 | add P6 role lists (6.1c, 6.6) and remove `FLAG_WRITERS` (6.7a) only; keep both |
| `src/app.module.ts` | P3 3.2 (module lists) | 6.7a edits it only if it registers the flags module (it does not today); keep both |
| `src/periods/accounting-policies.service.ts`, `src/periods/engine-policy-bodies.ts` | P4 (its merge-point note: "P4 does not edit them") | P6 owns both in this phase; if a later P4 revision does edit them, P4 takes only the `lossAccounting` part of `resolveEngine` |
| `src/periods/engine-policy-bodies.ts` | P5 5.1 (`transitionAllowanceInPlan` default) | P6 6.4a edits the type, parser and default of the four removed fields only; P5 owns the default value lines of `transitionAllowanceInPlan` |
| `src/periods/policy-bodies.ts`, `contracts/policies/source_authority.schema.json`, `contracts/policies/defaults/source_authority.default.json` | P3 3.9 | 6.4d only, after P3 merge (D-P6-9) |
| `src/integration/master-data-code-resolver.service.ts` (P3 moves it to `src/intake/events/`) | P3 3.1 | 6.4d only, after P3 merge, at its new path |
| `src/valuation/valuation-policy.store.ts`, `src/valuation/valuation-policies.service.ts`, `src/v2/equipment-setup/readiness-finance.service.ts`, `readiness-checks.ts` | P2 2.2–2.4a | 6.3b only, after P2 merge (D-P6-9); in `valuation-policies.service.ts` 6.3b also drops `!context.isSuperAdmin &&` from `assertApprovable` (`:315-319`, N3); 6.3a edits only `readiness-policies.service.ts` and, in `readiness-checks.ts`, adds the `policy_signoff` label and rewords the `authority` label (two lines; keep both) |
| `src/auth/money/money-redaction.ts`, `test/integration/money-redaction.int-spec.ts` | P2 2.4a (FX lines) | 6.5 removes only the `costPerHour` lines |
| `src/v2/openapi-v2.spec.ts` | P2 2.4a (`:151,455,461`) | 6.7a removes only the flag lines (`:156,471`) |
| `src/features/settings/settings-page.tsx` | P1 1.6 (merged), P4 4.10 | P6 adds one import and one `<PlantRulesSection />` line |
| `e2e/test-utils/finance-world.ts` | P2 2.9 | 6.7b changes only the tenant-creating call (`:41`) |
| `scripts/marun-train/train-catalog-setup.ts` | P2 2.9 (`:182-207`) | 6.4d changes only `:119` (`cadenceSeconds`) |
| `.env.example`, `docker-compose.yml` `x-backend-env` | P3 (keys) | 6.6 adds `NOTIFY_LOOKBACK_DAYS` under P0's Application section; keep both |
| `src/api/v2/queries/query-keys.ts`, `stale-times.ts`, `invalidation.ts` | P1, P2, P4 4.2a | `V2Resource` is a closed union and `STALE_TIME` a `Record` over it: 6.1c adds `'policy-versions'` to both (one line each; its hooks invalidate their own keys). 6.7a deletes the `'feature-flags'` member (`query-keys.ts:23`), its stale time (`stale-times.ts:19`) and the line `feature_flag: ['feature-flags']` (`invalidation.ts:26`). Keep both sides |
| `docs/foundation/07_BUILD_CHECKLIST.md`, `08_PHASE_LOG.md`, `plans/DECISIONS.md` | all | each lane edits its own section; keep both |

At merge, confirm the list: take `git diff --name-only $(git merge-base fix/foundation HEAD) HEAD`, intersect it with the same list from each lane branch still open, and record the result in the phase log (Task 6.8).

## Dependencies on earlier phases

- **P0, used as defined:**
  - `appConfig()`, `AppConfig` and `resetAppConfigForTests()` (`src/config/app-config.ts`);
  - `LEGACY_ENV_READERS` (`src/config/legacy-env-readers.ts`) and `legacyEnvInt` (`src/config/legacy-env.ts`);
  - the `jobs.config.ts` schema class (Task 6.6 adds `NOTIFY_LOOKBACK_DAYS` there);
  - `test/support/source-scan.ts` (`sourceFiles`, `grepSources`);
  - the baseline scripts `scripts/foundation/export-baseline.ts` and `compare-baseline.ts`, plus `BASELINE_RUNBOOK.md`.
- **P1, used as defined:**
  - `@IsInstant()` (`src/common/validation/instant.validator.ts`) on every `effectiveFrom` of the new DTOs;
  - `rejectedFields(dto, input)` (`test/support/dto-validation.ts`);
  - frontend `offenders(patterns)` (`src/test/source-scan.ts`);
  - `MonthClosePolicy` without `financialCalendar` / `weekendDays`, and `monthCloseDefault()` with no argument (Task 1.6);
  - `TenantService.create` with required `weekStart` / `weekendDays` (Task 1.6);
  - `loadMonthContext` loading the plant clock (1.6 / 1.7);
  - the fixture `test/fixtures/time/hdpe-clock.ts`.
- **P2, only in 6.3b:** `VALUATION_POLICY_V4_BODY`, `ensureValuationPolicy` as P2 leaves it, and `readiness-finance.service.ts` without `fxCheck`.
- **P3, only in 6.4d:** the moved resolver path (`src/intake/events/master-data-code-resolver.service.ts`); `SOURCE_AUTHORITY_DEFAULT` with `primarySource: 'mqtt'` and `primary_stale` removed (Task 3.9).
- **Not defined by any earlier plan, so decided here:**
  - **A per-plant settings store other than tenant columns.** P6 uses `accounting_policies` kinds (D-P6-5).
  - **A shared maker-checker service.** Only `assertNotAuthor`, `versionStateOf` (`src/v2/source-authority/source-authority-v2.view.ts:68`), `parseBackdate` / `effectiveFromOf` and `appendAudit` exist. P6 creates `src/policies/`.
  - **P4's per-unit cadence** (`docs/superpowers/plans/2026-11-29-p4-cadence.md`, written in parallel). P4 keeps `lossBasis` in the `loss_accounting` body, renames `lossBasisForUnit` to `legacyLossBasis` and adds `unitLossBasis(policy, cadenceRow)` in `src/periods/loss-accounting-policy.ts` (4.2b). The readiness declared-basis rule (6.3a) reads the unit's basis through today's `lossBasisForUnit`. If P4 has merged before 6.3a runs, or when P6 rebases onto P4, it calls `unitLossBasis(policy, cadenceRow)` instead and the readiness world adds a `unit_period_grains` row (D-P6-9, rebase-sensitive). P6 never edits `loss-accounting-policy.ts`.
  - **P3 / P4 maker-checker bases** (6.3a): the `current()` of `LossAccountingV2Service` (`resolveEngine`, `loss-accounting-v2.service.ts:57`) and `SourceAuthorityV2Service` (`resolve`, `source-authority-v2.service.ts:65`) are the draft and approval base; P6 changes them under the one-function rule of "Files shared with other lanes".

## Shared test fixture (created in Task 6.1a, extended in 6.1b and 6.6)

`server/pro-act-backend/test/fixtures/policies/hdpe-plant-rules.ts` (not a spec). Values are built from the defaults, so no property name is retyped:

```ts
/** HDPE-TRAIN plant rules (Persian month calendar, weekend Thu + Fri, Extruder1 HD5502 at 28 t/h). Bodies = the editable fields of each create DTO. */
export const HDPE_MONTH_CLOSE = { ...editableMonthClose(monthCloseDefault()), quantitiesCloseWorkingDay: 4 };   // finance stays 5
export const HDPE_SLA = { ...RECONCILIATION_SLA_DEFAULT, submitWithinHours: 8 };
export const HDPE_COVERAGE_GATE = { ...COVERAGE_GATE_DEFAULT, requiredCoverageRatio: 0.98 };
// 6.1b
export const HDPE_TOLERANCE = { ...editableTolerance(RECONCILIATION_TOLERANCE_DEFAULT), mode: 'percent', value: 0.005,
  submitGate: { mode: 'block', codedRatioTarget: 0.95 }, dayGate: { mode: 'warn', codedRatioTarget: 0.99 } };
export const HDPE_OEE_CORE = { plannedStopsInsideScheduleReduceAvailability: true, derateComponent: 'availability', overlapAllocation: 'first_out' };
// 6.6
export const HDPE_REMINDERS = { ...WORK_REMINDER_DEFAULT, longStopHours: 3 };
```

`editableMonthClose` and `editableTolerance` are the pick helpers of Tasks 6.1a and 6.1b, exported next to their DTOs.

---

### Task 6.0: Worktree, start delta and read-only data check

**Files:**
- Create: `server/pro-act-backend/scripts/foundation/p6-config-facts.sql` (SELECT only)
- Create (output): `docs/foundation/p6-config-facts.txt`
- Modify: `docs/foundation/08_PHASE_LOG.md` (section "P6 start (lane D)")

- [ ] **Step 1: Confirm P1 has landed.**
  - `git log --oneline fix/foundation | grep "(1.9)"` prints the P1 exit commit.
  - `server/pro-act-backend/src/domain/time/plant-clock.ts` and `test/support/dto-validation.ts` exist.
  - `npx jest src/config src/domain/time --selectProjects unit` → PASS.
  - If any check fails, STOP and report.
- [ ] **Step 2: Worktree** (superpowers:using-git-worktrees).
  - Run `git worktree add D:/HMI_Project_Usama/worktrees/p6-config-cleanup -b fix/foundation-p6-config fix/foundation`.
  - Run `npm ci --legacy-peer-deps` at the root and in `server/pro-act-backend`.
- [ ] **Step 3: Lane state.** `git log --oneline fix/foundation | grep -E "\((2\.10|3\.11)\)|\((4\.1|4\.2b), "`. Record whether P2, P3 and P4 (4.1, 4.2b) have merged. This gates 6.3b and 6.4d and tells 6.3a which loss-basis function to call (D-P6-9).
- [ ] **Step 4: Start delta.**
  - **Backend unit, in chunks:**
    - `npx jest src/periods src/close src/notifications src/plans src/domain/plans --selectProjects unit`
    - then `src/v2/reliability src/v2/stop-events src/v2/rca-policies src/v2/equipment-setup src/v2/approvals src/uncertainty src/v2/uncertainty`
    - then `src/rules src/v2/rules src/code-library src/v2/code-libraries src/plant-model src/v2/plant-model`
    - then `src/unit src/product src/impact-code src/feature-flags src/v2/feature-flags src/v2/session src/tenant src/v2/administration src/profiles`
  - **Fixtures:** `npx jest --selectProjects fixtures`.
  - **Integration, in chunks of 3–4:** every one of these that exists (`ls test/integration`):
    - `micro-stop-policy`, `transition-allowance-policy`, `stop-event-*`, `rca-policies`, `rca-triggers`, `rca-d17-cost-trigger`, `demo-oee-policy`
    - `equipment-readiness`, `month-close`, `month-close-declared`, `*sla*`
    - `work-reminder-notifications`, `work-item-resolution`, `work-item-role-lost`, `uncertainty*`, `measurement-uncertainty`, `super-admin-approval`, `policy-commissioning-backdate`, `approval-inbox`
    - `feature-flags`, `tenant-display-settings`, `v1-admin-access`, `route-guard-coverage`, `write-access-coverage`
    - `hierarchy-edit-v2`, `plans-generation`, `code-libraries`, `failure-and-loss-libraries`, `declarative-rules`, `plant-flow*`, `signals*`, `money-redaction`, `migrations`, `api-contract`
  - **Frontend:** from `D:\HMI_Project_Usama\ProAct`, run `npx vitest run src/features/<f>/`, one run each for `settings`, `master-data`, `event-hub`, `measurement-uncertainty`, `approvals`, `codes-admin`, `equipment-setup`, `month-close`, `shell`, `auth`, `v2-foundation`, `plans-profiles-calendars`, `integration-console`, `event-hub-v1`; then `npx vitest run src/api`.
  - Record verbatim, under "P6 start", every failure that is not already in the green-start lists of `08_PHASE_LOG.md`.
- [ ] **Step 5: Write `p6-config-facts.sql`**, grouped by tenant code. Count:
  - `accounting_policies` per `policy_kind`:
    - total rows;
    - approved with `approved_by` NOT NULL;
    - approved with `approved_by` NULL;
    - unapproved and not rejected;
    - rejected;
    - rows with `effective_from = '1970-01-01T00:00:00Z'`.
  - the (tenant, kind) pairs with no tenant-wide (`unit_id IS NULL`) row of the kind (cross join of tenants × the kind enum): the predicate `PolicySeedBackfill` uses;
  - policy bodies holding `maxUnknownShare`, `idealTimeWeighting`, `reconciledOeeTileEnabled`, `streamCombinationRule`, `cadenceSeconds`;
  - `feature_flags` by key / enabled;
  - `impact_codes` with a non-null `cost_per_unit`, `cost_per_hour` or `cost_basis`;
  - `code_mapping_rules` by kind;
  - `oee_codes` rows;
  - `production_events` and `event_coding` with a non-null `oee_code_id`;
  - `code_versions` by `library`;
  - `loss_category_defs` and `failure_code_groups` rows;
  - `loss_lines` with a non-null `loss_category_def_id`;
  - `rules` by kind, with the `rule_versions` and `rule_runs` rows of the kinds `status_derivation` / `validation` (6.4a deletes them first);
  - `units` with a non-null `capacity`, `ideal_cycle_time` or `unit_of_measure`;
  - `products` with a non-null `uom` or `standard_rate`;
  - `signals` with a non-null `cadence_seconds`;
  - `plant_flow_routes` with `yield_factor <> 1`;
  - tenants without a default site.
- [ ] **Step 6: Run it read-only** from `server/pro-act-backend`:

```bash
docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres psql -U postgres -d proact -v ON_ERROR_STOP=1 < scripts/foundation/p6-config-facts.sql > ../../docs/foundation/p6-config-facts.txt
```

If the container is down, ask the owner before starting it.
- [ ] **Step 7: Record the counts and the STOP conditions** in `08_PHASE_LOG.md`.
  - **(a)** Any unapproved, unrejected row of `oee_policy`, `reconciliation_tolerance`, `coverage_gate` or `rca_policy`. It resolves today and stops resolving in 6.1a, so report it to the controller before 6.1a.
  - **(b)** Any non-zero `oee_code_id` count on `production_events` or `event_coding`. That coding history would be dropped by 6.4d, so the controller decides before 6.4d.
  - **(c)** The missing tenant-wide pair count. At 0, Task 6.3a does not create `PolicySeedBackfill` (nor its int case), and the phase log says so (D-P6-4).
  - **(d)** N2 promises no reminder change, so ask the owner whether a deployment sets a `NOTIFY_*` override. The VM reads its env file (`deploy/docker-compose.forge.yml:29-30,49-50`). The dev compose passes no `NOTIFY_*` key, and neither `.env.example` nor `x-backend-env` names one. `.env` files are never read. If an override exists, report it to the controller before 6.6: that deployment's reminders version must carry its values, not `WORK_REMINDER_DEFAULT`.
- [ ] **Step 8: Commit** `git add server/pro-act-backend/scripts/foundation/p6-config-facts.sql docs/foundation/p6-config-facts.txt docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p6): lane D start delta and read-only configuration data check (6.0)"`.

### Task 6.1a: Generic plant-rule module; month close, SLA and coverage gate become writable (C01)

**Files:**
- Create: `src/policies/plant-policy-kinds.ts`, `src/policies/plant-policy-roles.ts`, `src/policies/policy-scope-lock.ts`, `src/policies/policy-drafts.service.ts`, `src/policies/policy-decisions.service.ts`, `src/policies/policy-versions-query.service.ts`, `src/policies/policy-body-check.ts`, `src/policies/policies.module.ts`, `src/policies/plant-policy-kinds.spec.ts`, `src/policies/policy-body-check.spec.ts`, `src/periods/policy-bodies-in-force.spec.ts`
- Create: `src/v2/plant-policies/policy-versions-v2.controller.ts`, `policy-versions-v2.dto.ts`, `policy-versions-v2.view.ts`, `workflow-policies-v2.controller.ts` (`month-close-policies`, `reconciliation-sla-policies`, `coverage-gate-policies`), `workflow-policies-v2.dto.ts` (+ `editableMonthClose`), `workflow-policies-v2.dto.spec.ts`
- Create: `src/v2/approvals/policy-approval-workflows.ts`: `POLICY_APPROVALS: ApprovalDefinition[]`, `policyOutcomes(outcome)` and `policyChangeKinds(make)`, each generated from the registry for all six kinds. It takes only types from them (`import type { ApprovalOutcomeSql }` from `approval-outcomes.ts:42`, `FamilyKind` from `changes/family-changes.ts:9`), so there is no runtime import cycle: those files pass in their private `POLICY` (`approval-outcomes.ts:64`) and `policyKind` (`changes/workflow-changes.ts:83`).
- Create: `test/integration/plant-policies.int-spec.ts`, `test/fixtures/policies/hdpe-plant-rules.ts`
- Modify:
  - `src/periods/accounting-policies.service.ts:76-83`: every kind resolves approved versions only; replace `APPROVED_IF_DRAFTED` with `p.approvedAt IS NOT NULL`. The private `find` (`:204-228`) becomes the public `findInForce` (F30; 6.3a uses it too).
  - `src/periods/policy-bodies-in-force.ts:24`: the predicate becomes `a."approved_at" IS NOT NULL` for every kind; fix its doc comment (`:12-13`, "source_authority and loss_accounting drafts never resolve" → "a draft or rejected version never resolves"). Callers covered: `close/day-coding-gate.ts:55`, `v2/period-overview/period-states.ts:228`, `v2/reports/calendar-basis-sql.ts:280`, `periods/slice-resolver.service.ts:220`.
  - `src/v2/equipment-setup/readiness-policies.service.ts:135-140`: in `policySpans`, approved only for every kind.
  - `src/v2/v2.module.ts`: registration lines.
  - `src/v2/approvals/approval-workflows.ts`: one spread line.
  - `src/v2/approvals/approval-outcomes.ts:160-176`: one spread line `...policyOutcomes(POLICY)` in `WORKFLOW_OUTCOMES` (the decided-record detail, `approval-inbox.service.ts:155`).
  - `src/v2/approvals/changes/workflow-changes.ts:243-254`: one spread line `...policyChangeKinds(policyKind)` in `WORKFLOW_CHANGE_KINDS` (change sets, `approval-changes.service.ts:15`).
- Modify (frontend, labels only): `src/features/approvals/approval-kinds.ts` (labels of all six kinds), `src/features/approvals/approval-kinds.test.ts` (or the test that lists the kinds)
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: `assertNotAuthor`, `invalidTransition`, `notFound`, `invalid` (`src/profiles/profile-errors.ts`); `versionStateOf` (`src/v2/source-authority/source-authority-v2.view.ts:68`); `parseBackdate` / `BackdateRequest` (`src/periods/policy-backdate.ts`); `effectiveFromOf` (`src/periods/policy-backdate.guard.ts`); `appendAudit` (`src/common/audit/audit-trail.ts`); `requireUnitRole`, `requireTenantRole`, `assertTenantWideWriter`; the parsers `parseMonthClosePolicy`, `parseReconciliationSla`, `parseCoverageGate`, `parseReconciliationTolerance`, `parseOeePolicy`, `parseRcaPolicy`.
- Produces (`plant-policy-kinds.ts`):
  - `type PlantPolicyKind = 'month_close' | 'reconciliation_sla' | 'coverage_gate' | 'reconciliation_tolerance' | 'oee_policy' | 'rca_policy'`. Task 6.6 adds `'work_reminders'`.
  - `interface PlantPolicyDefinition<T extends object> { kind: PlantPolicyKind; label: string; scope: 'plant' | 'plant_or_unit'; parse(body: unknown): T; template(): T; writers: readonly string[]; approvers: readonly string[]; href(unitId: string | null): string }`
  - `PLANT_POLICY_KINDS: readonly PlantPolicyKind[]`
  - `plantPolicy<K extends PlantPolicyKind>(kind: K): PlantPolicyDefinition<PlantPolicyBody<K>>`
  - `isPlantPolicyKind(value: unknown): value is PlantPolicyKind`
  - `type PlantPolicyBody<K extends PlantPolicyKind>`: a conditional map onto `MonthClosePolicy`, `ReconciliationSlaPolicy`, `CoverageGatePolicy`, `ReconciliationTolerance`, `OeePolicy`, `RcaPolicy` (6.6 adds `WorkReminderPolicy`).
  - Roles (`plant-policy-roles.ts`): `PLANT_RULE_WRITERS = ['production_accountant', 'manager_approver']`, `PLANT_RULE_APPROVERS = ['production_accountant', 'manager_approver']`, `OEE_RCA_RULE_ROLES = ['manager_approver']`, and `ALL_PLANT_RULE_APPROVERS` (their union, for the `@Roles` decorator of the decision routes; the service checks the kind's own list).
  - Labels: "Month close", "Reconciliation deadlines", "Coverage gate", "Tolerance and coding gates", "OEE rules", "RCA triggers"
  - Scopes: `month_close` and `reconciliation_sla` are `plant`; the rest are `plant_or_unit`.
  - `href`:
    - `/admin?tab=settings#plant-rule-<kind>` for the first four;
    - `/master-data/stop-policy[?unitId=]` for `oee_policy`;
    - `/events/rca-triggers` for `rca_policy`.
- Produces (`policy-scope-lock.ts`):
  - `interface PolicyScope { tenantId: string; kind: PolicyKind; scopeKey: string; unitId: string | null }`
  - `lockPolicyScope(manager: EntityManager, scope: PolicyScope): Promise<void>`. It takes `pg_advisory_xact_lock(hashtext('accounting_policies:<tenant>:<kind>:<scopeKey>'))`, the key `OeePolicyVersionsService` already uses, so the old and new writers serialise on the same lock.
  - `nextPolicyVersion(manager: EntityManager, scope: PolicyScope): Promise<number>`
  - `policyInForce(manager: EntityManager, scope: PolicyScope, at: Date): Promise<AccountingPolicy | null>`: approved only; the unit's own version, else the plant's. It delegates to `AccountingPoliciesService.findInForce`, never a third copy of the lookup.
- Produces (`accounting-policies.service.ts`): `findInForce(manager: EntityManager, scope: { tenantId: string; unitId: string | null }, kind: PolicyKind, at: Date): Promise<AccountingPolicy | null>` (the former private `find`, approved only; null when none).
- Produces (`policy-approval-workflows.ts`): `POLICY_APPROVALS`; `policyOutcomes(outcome: ApprovalOutcomeSql): Record<string, ApprovalOutcomeSql>`; `policyChangeKinds(make: (label: string) => FamilyKind): Record<string, FamilyKind>` (keys = the six inbox kinds).
- Produces (services):
  - `interface PolicyDraftScope extends BackdateRequest { unitId?: string; notes?: string }`
  - `PolicyDraftsService.draft<K extends PlantPolicyKind>(context: RequestContext, kind: K, scope: PolicyDraftScope, change: (base: PlantPolicyBody<K>) => PlantPolicyBody<K>): Promise<AccountingPolicy>`
  - `PolicyDecisionsService.approve(context: RequestContext, id: string, reason?: string): Promise<AccountingPolicy>`
  - `PolicyDecisionsService.reject(context: RequestContext, id: string, reason: string): Promise<AccountingPolicy>`
  - `PolicyVersionsQueryService.list(context, query: PolicyVersionListQueryDto): Promise<ListResponse<PolicyVersionV2View>>`
  - `PolicyVersionsQueryService.current(context, query: PolicyCurrentQueryDto): Promise<PolicyCurrentV2View>`
  - `PolicyVersionsQueryService.get(context, id: string): Promise<PolicyVersionV2View>`
  - `checkedBody<K>(kind: K, body: unknown): PlantPolicyBody<K>` (`policy-body-check.ts`): a `PolicyBodyError` (`src/periods/policy-body-error.ts`), `RcaPolicyError` (`src/domain/rca/policy-values.ts`) or `WorkflowPolicyError` (`src/domain/close/policy-fields.ts`, thrown by the month-close, SLA and, from 6.6, reminders parsers) becomes 422 `INVALID_POLICY`.
- Produces (views):

```ts
export interface PolicyVersionV2View {
  id: string; kind: PlantPolicyKind; unitId: string | null; version: number;
  state: 'proposed' | 'approved' | 'rejected'; signedOff: boolean;      // signedOff = approvedBy !== null
  body: Record<string, unknown>; effectiveFrom: string; effectiveTo: string | null;
  requestedEffectiveFrom: string | null; backdateReason: string | null; basedOnId: string | null; notes: string | null;
  createdBy: string | null; approvedBy: string | null; approvedAt: string | null;
  approvedByService: string | null;   // N2: who approved when no person did — the `service` of the row's approval entry in audit_log with no actor ('migration' for the rows N2 inserts); null when a person approved or nothing is recorded
  rejectedBy: string | null; rejectedAt: string | null; rejectionReason: string | null;
}
export interface PolicyCurrentV2View { kind: PlantPolicyKind; unitId: string | null; inForce: PolicyVersionV2View | null; drafts: PolicyVersionV2View[] }
```

- DTOs:
  - `PolicyVersionListQueryDto { kind: PlantPolicyKind (required); unitId?: uuid; state?: 'proposed' | 'approved' | 'rejected'; cursor?; limit? }` (keyset, `keysetPage`)
  - `PolicyCurrentQueryDto { kind; unitId? }`
  - decision bodies reuse `AdjustmentApproveDto` (optional `reason`) and a reject DTO with `reason` `@IsString() @MinLength(3) @MaxLength(500)`
  - `MonthClosePolicyCreateDto { quantitiesCloseWorkingDay: int 1–20; financeSignOffWorkingDay: int 1–20; blockOnOpenProposals: boolean; requireCertifiedDays: boolean; materiality: MaterialityDto { enabled: boolean; thresholds: Record<string, number ≥ 0>; reviewerRoles: string[] (≥ 1) }; notes?; effectiveFrom? @IsInstant(); backdateReason? }`. The parser refuses finance before quantities (422 `INVALID_POLICY`).
  - `ReconciliationSlaPolicyCreateDto`: every field of `ReconciliationSlaPolicy` (`src/domain/close/sla-policy.ts:19-31`), with `escalations: EscalationStepDto[]` (1–5, ascending `afterHours`), plus `notes?`, `effectiveFrom?`, `backdateReason?`.
  - `CoverageGatePolicyCreateDto { requiredCoverageRatio: number 0–1; allowProportionalEstimate: boolean; countApprovedSubstitutionsAsAccepted: boolean; unitId?; notes?; effectiveFrom?; backdateReason? }`.
- Routes. Every POST is `@Idempotent()` with an `Idempotency-Key`. Decisions answer `@HttpCode(200)`, as `loss-accounting/versions/:id/approve` does.
  - `GET policy-versions`, `GET policy-versions/current`, `GET policy-versions/:id`: any plant member.
  - `POST policy-versions/:id/approve` and `/reject`: role checked in the service against the kind's approvers. The decorator is `@Roles(...ALL_PLANT_RULE_APPROVERS)`. The description says "403 SEPARATION_OF_DUTIES for the author, SuperAdmin included (owner N3)".
  - `approvedByService` is read in the query service by one `LEFT JOIN LATERAL` on `audit_log` (`entity_type = 'accounting_policy'`, `entity_id` = the row, `actor_id IS NULL`, action ending `.approved`), served by `IDX_audit_log_tenant_entity_at`. It runs only for rows whose `approved_by` is NULL.
  - `POST month-close-policies` / `reconciliation-sla-policies` / `coverage-gate-policies`: `@Roles` of the kind's writers.
- **Draft rule:**
  - Role check: writers via `requireUnitRole` for a unit; via `assertTenantWideWriter` + `requireTenantRole` for the plant.
  - A `plant`-scoped kind with a `unitId` → 422 `PLANT_WIDE_POLICY`. Defensive only: the plant-scoped DTOs have no `unitId`, so such a request answers 400 first; not tested.
  - Under `lockPolicyScope`: base = `policyInForce(scope, now)`. The body is `checkedBody(kind, change(base ? parse(base.body) : template()))`.
  - Insert version n+1 with:
    - `approvedBy` / `approvedAt` NULL;
    - `basedOnId` = base id or NULL;
    - `effectiveFrom` = the requested backdate or now (re-set at approval);
    - `requestedEffectiveFrom` and `backdateReason`;
    - `createdBy`.
  - No other row changes.
- **Approve rule:**
  - The row must be a plant-rule kind (else 404 `NOT_FOUND`), and the caller must hold the kind's approver role.
  - Take `lockPolicyScope`.
  - The row must be `proposed` (else 409 `INVALID_TRANSITION`).
  - `assertNotAuthor(row, context.userId, label)` **without** the `isSuperAdmin` argument, with a comment naming N3. It gives 403 `SEPARATION_OF_DUTIES` to the author whatever the role, SuperAdmin included (D-P6-2). Rows with `created_by` NULL stay unrestricted.
  - The in-force version of the scope must still be `basedOnId` (else 409 `STALE_DRAFT`, message as `loss-accounting-decisions.service.ts:309-314`). None in force matches a null `basedOnId`, which is how the seeded drafts of 6.3a get approved.
  - `from` = `effectiveFromOf(...)`, using the draft's requested backdate.
  - The previous open **approved** version of the scope gets `effective_to = from`, with the SQL of `loss-accounting-decisions.service.ts:190-194` (`… AND "approved_at" IS NOT NULL AND "effective_to" IS NULL AND "effective_from" < $4`). Not the OEE writer's SQL (`oee-policy-versions.service.ts:89-94`): it has no approved filter and would close the draft itself and every other pending draft of the scope.
  - The draft gets `effectiveFrom = from`, `approvedBy` and `approvedAt`.
  - `appendAudit` writes action `policy.<kind>.approved`, entity `accounting_policy`.
- **Reject:** same checks. It sets `rejectedBy` / `rejectedAt` / `rejectionReason` and writes audit `policy.<kind>.rejected`.

- [ ] **Step 1: Write the failing tests**

```ts
// plant-policy-kinds.spec.ts
it('lists the six plant-rule kinds with their scope; loss accounting and source authority stay with their own services', () => {
  expect(PLANT_POLICY_KINDS).toEqual(['month_close', 'reconciliation_sla', 'coverage_gate', 'reconciliation_tolerance', 'oee_policy', 'rca_policy']);
  expect(plantPolicy('month_close').scope).toBe('plant');
  expect(plantPolicy('coverage_gate').scope).toBe('plant_or_unit');
  expect([isPlantPolicyKind('loss_accounting'), isPlantPolicyKind('source_authority'), isPlantPolicyKind('valuation_basis')]).toEqual([false, false, false]);
});
it('templates parse with their own parser (no template is invalid)', () => {
  for (const kind of PLANT_POLICY_KINDS) expect(() => plantPolicy(kind).parse(plantPolicy(kind).template())).not.toThrow();
});
// policy-body-check.spec.ts (F04)
it('finance signing off before quantities close is 422 INVALID_POLICY, not 500', () => {
  expect(() => checkedBody('month_close', { ...HDPE_MONTH_CLOSE, financeSignOffWorkingDay: 3 }))       // quantities day 4
    .toThrow(expect.objectContaining({ response: expect.objectContaining({ code: 'INVALID_POLICY' }) }));
});
// policy-bodies-in-force.spec.ts (F01; managerDouble = a local EntityManager double that records each query)
it('the bulk resolver never returns an unapproved version of any kind', async () => {
  const manager = managerDouble({ rows: [] });
  await policyBodiesInForce(manager, 'reconciliation_tolerance', [{ tenantId: 't', unitId: 'u', at: new Date() }]);
  expect(manager.queries[0]).toMatch(/a\."approved_at" IS NOT NULL/);
  expect(manager.queries[0]).not.toMatch(/NOT IN \('source_authority'/);
});
// workflow-policies-v2.dto.spec.ts (shared rejectedFields from P1)
it('a month-close draft needs every editable field; finance before quantities is refused by the parser, not the DTO', async () => {
  expect(await rejectedFields(MonthClosePolicyCreateDto, {})).toEqual(expect.arrayContaining(['quantitiesCloseWorkingDay', 'financeSignOffWorkingDay', 'materiality']));
  expect(await rejectedFields(MonthClosePolicyCreateDto, HDPE_MONTH_CLOSE)).toEqual([]);
  expect(await rejectedFields(MonthClosePolicyCreateDto, { ...HDPE_MONTH_CLOSE, weekendDays: [4, 5] })).toEqual(['weekendDays']);   // owned by Plant settings (P1)
});
// plant-policies.int-spec.ts — PolicyWorld: Persian plant, weekend [4,5]; sara (production_accountant), reza and reza2 (manager_approver), omid (operator)
it('a month-close draft changes nothing until a second person approves it; then the Aban 1405 deadlines move', async () => {
  expect((await env.get('month-closes/1405-08', reza)).body.deadlines.quantitiesDue).toBe('2026-11-24');
  const draft = (await env.post('month-close-policies', { ...HDPE_MONTH_CLOSE, notes: 'Quantities close on the 4th working day' }, sara).expect(201)).body;
  expect(draft).toMatchObject({ kind: 'month_close', state: 'proposed', signedOff: false });
  expect((await env.get('month-closes/1405-08', reza)).body.deadlines.quantitiesDue).toBe('2026-11-24');
  await env.post(`policy-versions/${draft.id}/approve`, {}, sara).expect(403);                      // SEPARATION_OF_DUTIES
  expect((await env.post(`policy-versions/${draft.id}/approve`, {}, reza).expect(200)).body).toMatchObject({ state: 'approved', signedOff: true, effectiveTo: null });
  expect((await env.get('month-closes/1405-08', reza)).body.deadlines).toMatchObject({ quantitiesDue: '2026-11-25', financeDue: '2026-11-28' });   // the view has more keys
  expect(await auditActions(draft.id)).toEqual(['policy.month_close.approved']);
});
it('an approved SLA moves submission due 4 h earlier for a production day', async () => {
  const before = (await env.get(`production-periods/${dayShiftPeriodId}/sla`, sara)).body.submitDueAt;
  await approveDraft('reconciliation-sla-policies', HDPE_SLA, { by: sara, approver: reza });
  const after = (await env.get(`production-periods/${dayShiftPeriodId}/sla`, sara)).body.submitDueAt;
  expect(Date.parse(after) - Date.parse(before)).toBe(-4 * 3_600_000);                       // 12 h → 8 h after the day ends
});
it('a unit coverage-gate version applies to Extruder1 only; the engine reads it once approved', async () => {
  await approveDraft('coverage-gate-policies', { ...HDPE_COVERAGE_GATE, unitId: extruder1 }, { by: sara, approver: reza });
  expect((await policies.resolve(manager, { tenantId, unitId: extruder1 }, new Date())).coverageGate.requiredCoverageRatio).toBe(0.98);
  expect((await policies.resolve(manager, { tenantId, unitId: poly1 }, new Date())).coverageGate.requiredCoverageRatio).toBe(1);
});
it('two drafts of one scope: the second is stale once the first is approved; a rejected draft never resolves (review focus 2)', async () => {
  const a = await draft('month-close-policies', HDPE_MONTH_CLOSE, sara);
  const b = await draft('month-close-policies', { ...HDPE_MONTH_CLOSE, quantitiesCloseWorkingDay: 2 }, sara);
  await env.post(`policy-versions/${a.id}/approve`, {}, reza).expect(200);
  expect((await env.post(`policy-versions/${b.id}/approve`, {}, reza).expect(409)).body.code).toBe('STALE_DRAFT');
  const c = await draft('month-close-policies', { ...HDPE_MONTH_CLOSE, quantitiesCloseWorkingDay: 6 }, sara);
  await env.post(`policy-versions/${c.id}/reject`, { reason: 'Finance needs day 5' }, reza).expect(200);
  expect((await env.get('policy-versions/current?kind=month_close', reza)).body).toMatchObject({ inForce: { id: a.id }, drafts: [] });
});
it('a backdated draft over a calculated period is refused at approval (review focus 2)', async () => {
  const d = await draft('coverage-gate-policies', { ...HDPE_COVERAGE_GATE, unitId: extruder1, effectiveFrom: '2026-11-01T02:30:00Z', backdateReason: 'Commissioning' }, sara);
  expect((await env.post(`policy-versions/${d.id}/approve`, {}, reza).expect(409)).body.code).toBe('BACKDATE_OVERLAPS_CALCULATION');
});
it('an operator cannot draft; month close refuses a unit scope', async () => {
  await env.post('month-close-policies', HDPE_MONTH_CLOSE, omid).expect(403);
  await env.post('month-close-policies', { ...HDPE_MONTH_CLOSE, unitId: extruder1 }, sara).expect(400);   // unitId is not a field of the month-close DTO
});
it('the approval inbox lists the draft for reza; once decided its record and change set still answer (F12)', async () => {
  const d = await draft('month-close-policies', HDPE_MONTH_CLOSE, sara);
  expect(JSON.stringify((await env.get('approval-inbox?kind=month-close-policy', reza).expect(200)).body.items)).toContain(d.id);
  await env.post(`policy-versions/${d.id}/approve`, {}, reza).expect(200);
  await env.get(`approval-inbox/month-close-policy/${d.id}`, reza).expect(200);
  await env.get(`approval-inbox/month-close-policy/${d.id}/changes`, reza).expect(200);
});
it('a pending tolerance draft with a blocking day gate does not gate the day until it is approved (F01)', async () => {
  const pending = await insertPendingTolerance(extruder1, { dayGate: { mode: 'block', codedRatioTarget: 0.99 } });   // raw row, approved_at NULL, created by sara
  expect((await env.get(`production-days/${extruder1}/2026-11-03`, sara)).body.codingGate.mode).toBe('warn');
  await env.post(`policy-versions/${pending.id}/approve`, {}, reza).expect(200);
  expect((await env.get(`production-days/${extruder1}/2026-11-03`, sara)).body.codingGate.mode).toBe('block');
  expect((await env.post(`production-days/${extruder1}/2026-11-03/certify`, {}, reza).expect(422)).body.code).toBe('CODING_INCOMPLETE');
});
it('a version a migration approved reads approvedByService "migration"; a person\'s approval reads null (N2)', async () => {
  const row = await insertMigrationApproved('coverage_gate');   // tenant-wide, above every other version; approved_by NULL + its audit_log entry (actor NULL, service 'migration')
  expect((await env.get('policy-versions/current?kind=coverage_gate', reza)).body.inForce).toMatchObject({ id: row.id, approvedBy: null, approvedByService: 'migration', signedOff: false });
  const d = await approveDraft('coverage-gate-policies', HDPE_COVERAGE_GATE, { by: sara, approver: reza });
  expect((await env.get(`policy-versions/${d.id}`, reza)).body).toMatchObject({ approvedBy: rezaId, approvedByService: null, signedOff: true });
});
```

(`approveDraft`, `draft`, `auditActions`, `insertPendingTolerance` and `insertMigrationApproved` are local helpers of the spec. `dayShiftPeriodId` is the Extruder1 Day-shift period of 3 Nov in the world; that day has one uncoded stop, so its coded ratio is below 99 %.)

- [ ] **Step 2: Run** `npx jest src/policies src/v2/plant-policies src/periods/policy-bodies-in-force.spec.ts --selectProjects unit` → FAIL (modules missing; the bulk predicate still names two kinds).
- [ ] **Step 3: Implement** the module, routes, DTOs, views, the inbox definitions (workflows, outcomes, change kinds), the `DRAFTED_KINDS` / `policy-bodies-in-force.ts` / `policySpans` change and the public `findInForce`. Each service function stays ≤ 40 lines: split role checks, the stale check and the effective-date step into private helpers.
- [ ] **Step 4: Run tests.**
  - `npx jest src/policies src/v2/plant-policies src/periods src/v2/equipment-setup src/v2/approvals --selectProjects unit` → PASS.
  - `npx tsc --noEmit -p tsconfig.json`.
  - `npm run test:int -- test/integration/plant-policies.int-spec.ts test/integration/equipment-readiness.int-spec.ts test/integration/approval-inbox.int-spec.ts test/integration/month-close.int-spec.ts` → PASS.
- [ ] **Step 5: Contract.**
  - `npm run openapi:v2:update`; root `npm run api:types`.
  - Edit `approval-kinds.ts` (labels of all six kinds).
  - `npx vitest run src/features/approvals src/api/v2` → PASS; `npm run typecheck`.
- [ ] **Step 6: Commit** `git commit -m "feat(foundation/p6): plant rules get a maker-checker write path — month close, reconciliation deadlines, coverage gate (6.1a, C01) — contract change"`.

### Task 6.1b: Tolerance, coding gates, bridge limits and OEE core rules become writable (C01, decision 25)

**Files:**
- Create: `src/v2/plant-policies/engine-policies-v2.controller.ts` (`reconciliation-tolerance-policies`, `oee-core-policies`), `engine-policies-v2.dto.ts` (+ `editableTolerance`), `engine-policies-v2.dto.spec.ts`
- Modify: `src/v2/v2.module.ts`; `test/integration/plant-policies.int-spec.ts` (extend; split into `plant-policies-engine.int-spec.ts` if it would pass 400 lines); `test/fixtures/policies/hdpe-plant-rules.ts` (6.1b constants). The inbox entries and labels of `tolerance-policy` and `oee-policy` already exist from 6.1a (no edit).
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`
- Lane note (N21): until 6.2 lands, the direct OEE writers (micro-stop, transition allowance, stop events) still close open versions without an approved filter, so they can truncate a pending OEE core draft. Expected inside the lane; review focus 2 is claimed after 6.2.

**Interfaces:**
- Consumes: `PolicyDraftsService.draft` (6.1a).
- Produces:
  - `ToleranceCreateDto { mode: 'zero' | 'percent' | 'absolute'; value: number ≥ 0; epsilon: number > 0; allowUnaccountedClassification: boolean; unaccountedTargetOfShortfall: number 0–1 | null; submitGate: GateDto; dayGate: GateDto; bridgeLimits: BridgeLimitsDto; unitId?; notes?; effectiveFrom?; backdateReason? }`
    - `GateDto { mode: 'warn' | 'block'; codedRatioTarget: number 0–1 }`
    - `BridgeLimitsDto { absolute: number ≥ 0 | null; relative: number 0–1 | null; overLimit: 'second_review' | 'refuse' }`
    - `reversibleKinds`, `uncertaintyBudgetId` and `bridgeLimits.uncertaintyBudgetId` are carried over from the base.
    - A drafted `mode` other than `absolute` drops a carried `uncertaintyBudgetId` (the parser rule at `engine-policy-bodies.ts:219-229`).
    - A drafted `bridgeLimits.absolute` of null drops a carried `bridgeLimits.uncertaintyBudgetId`; it is kept while `absolute` stays non-null (the parser rule at `reconciliation-options.ts:119-135`).
  - `OeeCoreCreateDto { plannedStopsInsideScheduleReduceAvailability: boolean; derateComponent: 'performance' | 'availability'; overlapAllocation: 'equal_share' | 'first_out'; unitId?; notes?; effectiveFrom?; backdateReason? }`. Every other `oee_policy` field (micro-stops, stop events, transition allowance, ledger view) is carried over.

- [ ] **Step 1: Write the failing tests**

```ts
// plant-policies(-engine).int-spec.ts
it('Extruder1 tolerance 0.5 % with a blocking submit gate is in force only after reza approves sara\'s draft', async () => {
  const d = await draft('reconciliation-tolerance-policies', { ...HDPE_TOLERANCE, unitId: extruder1 }, sara);
  expect((await policies.resolveEngine(manager, { tenantId, unitId: extruder1 }, new Date())).tolerance.mode).toBe('zero');
  await env.post(`policy-versions/${d.id}/approve`, {}, reza).expect(200);
  const engine = await policies.resolveEngine(manager, { tenantId, unitId: extruder1 }, new Date());
  expect(engine.tolerance).toMatchObject({ mode: 'percent', value: 0.005, submitGate: { mode: 'block', codedRatioTarget: 0.95 }, dayGate: { mode: 'warn', codedRatioTarget: 0.99 } });
  expect(engine.tolerance.reversibleKinds).toEqual(DEFAULT_REVERSIBLE_KINDS);           // carried over, not editable here
});
it('a drafted tolerance keeps the bridge-limit budget while absolute stays set, and drops it when absolute is cleared', async () => {
  await approveDraft('reconciliation-tolerance-policies', { ...HDPE_TOLERANCE, unitId: extruder1, bridgeLimits: { absolute: 3, relative: null, overLimit: 'second_review' } }, { by: sara, approver: reza });
  // the world's in-force Extruder1 tolerance carried bridgeLimits.uncertaintyBudgetId = budgetId
  expect((await policies.resolveEngine(manager, { tenantId, unitId: extruder1 }, new Date())).tolerance.bridgeLimits).toMatchObject({ absolute: 3, uncertaintyBudgetId: budgetId });
  await approveDraft('reconciliation-tolerance-policies', { ...HDPE_TOLERANCE, unitId: extruder1, bridgeLimits: { absolute: null, relative: 0.01, overLimit: 'refuse' } }, { by: sara, approver: reza });
  expect((await policies.resolveEngine(manager, { tenantId, unitId: extruder1 }, new Date())).tolerance.bridgeLimits).not.toHaveProperty('uncertaintyBudgetId');
});
it('OEE core: derate as availability for Extruder1 keeps its micro-stop 120 s and trip codes', async () => {
  await approveDraft('oee-core-policies', { ...HDPE_OEE_CORE, unitId: extruder1 }, { by: reza, approver: reza2 });
  const oee = (await policies.resolveEngine(manager, { tenantId, unitId: extruder1 }, new Date())).oee;
  expect(oee).toMatchObject({ derateComponent: 'availability', overlapAllocation: 'first_out', microStopSecondsByAssetClass: { bagger: 120 }, tripReasonCodes: ['TRIP-EXT'] });
});
// engine-policies-v2.dto.spec.ts
it('refuses a gate target above 1 and an unknown overlap rule, naming the field', async () => {
  expect(await rejectedFields(ToleranceCreateDto, { ...HDPE_TOLERANCE, submitGate: { mode: 'block', codedRatioTarget: 1.2 } })).toEqual(['submitGate.codedRatioTarget']);
  expect(await rejectedFields(OeeCoreCreateDto, { ...HDPE_OEE_CORE, overlapAllocation: 'largest' })).toEqual(['overlapAllocation']);
});
```

(The world gives Extruder1 an approved `oee_policy` unit version with `microStopSecondsByAssetClass: { bagger: 120 }` and `tripReasonCodes: ['TRIP-EXT']`, and an approved tolerance unit version (mode `zero`) whose `bridgeLimits` carry `absolute: 2.4` and `uncertaintyBudgetId: budgetId`, before the cases.)

Regression pin (passes before the change, so it is not part of RED; run it in Step 4, N02):

```ts
// engine-policies-v2.dto.spec.ts
it('the coding-gate defaults stay warn 95 % / warn 99 % (decision 25)', () => {
  expect([SUBMIT_GATE_DEFAULT, DAY_GATE_DEFAULT]).toEqual([{ mode: 'warn', codedRatioTarget: 0.95 }, { mode: 'warn', codedRatioTarget: 0.99 }]);
});
```

- [ ] **Step 2: Run** `npx jest src/v2/plant-policies --selectProjects unit` → FAIL.
- [ ] **Step 3: Implement** the controller, DTOs and pick helper.
- [ ] **Step 4: Run tests.**
  - The unit specs (with the regression pin) plus `npx jest src/periods src/reconciliation --selectProjects unit` → PASS.
  - `npx tsc --noEmit -p tsconfig.json`.
  - `npm run test:int -- test/integration/plant-policies*.int-spec.ts test/integration/micro-stop-policy.int-spec.ts test/integration/transition-allowance-policy.int-spec.ts` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/features/approvals src/api/v2` → PASS.
- [ ] **Step 6: Commit** `git commit -m "feat(foundation/p6): tolerance, coding gates, bridge limits and OEE core rules writable with sign-off (6.1b, C01) — contract change"`.

### Task 6.1c: Plant rules section in Plant settings (frontend)

**Files:**
- Create: `src/api/v2/queries/plant-policies.ts`:
  - `usePolicyCurrent(kind, unitId?)`
  - `usePolicyVersions(kind, { unitId?, state? })`
  - `useCreatePolicyDraft(kind)`
  - `useDecidePolicyVersion()`
  - the hooks invalidate `v2Keys.list(tenant, 'policy-versions')` and the kind's in-force reads (`month-closes`, `period-summaries`); the acting tenant comes from `useV2TenantId()`
- Create: `src/api/v2/types/plant-policies.ts` (aliases of the `schema.d.ts` views)
- Create: `src/features/plant-policies/`:
  - `plant-rules-section.tsx` (≤ 150 lines; one card per kind)
  - `policy-card.tsx`: the version in force as facts, `signedOff` badge "Signed off" / "Built-in default", pending drafts, "New version". The approver line uses the one actor wording: the person's name; else `systemActorText(approvedByService)`, which reads "Approved by System (migration)" for the N2 rows; else "System". The "OEE rules" card's "New version" edits the core fields only (`oee-core-policies`). The "RCA triggers" card shows the facts plus a link to `/events/rca-triggers` and has no "New version" (RCA writes go through `/v2/rca-policies`).
  - `policy-version-actions.tsx`: Approve / Reject with a reason. The author sees "Waiting for a second person" instead of Approve; Reject is also refused for the author (D-P6-2). SuperAdmin is included (N3): it calls `approvalAccess(canApprove, version.createdBy, userId)` without `isSuperAdmin`.
  - `policy-draft-dialog.tsx`
  - `fields/month-close-fields.tsx`, `fields/sla-fields.tsx`, `fields/coverage-gate-fields.tsx`, `fields/tolerance-fields.tsx`, `fields/oee-core-fields.tsx`
  - `model/policy-kinds.ts`: kind → label, create path, editable keys, `applies to` options
  - `model/policy-form.ts`: form ↔ body, client checks mirroring the DTOs
  - `model/policy-help.ts`
  - tests `plant-rules-section.test.tsx`, `model/policy-form.test.ts`
- Modify:
  - `src/features/settings/settings-page.tsx`: one import, one `<PlantRulesSection />` under the loss-accounting card.
  - `src/features/auth/server-role-sets.ts`: every per-kind role list of `src/policies/plant-policy-roles.ts` mirrored: `PLANT_RULE_WRITERS`, `PLANT_RULE_APPROVERS`, `OEE_RCA_RULE_ROLES` (6.6 adds the reminders lists).
  - `src/features/auth/server-role-sets.test.ts`: reads the new roles file for each mirrored list.
  - `src/features/ux-kit/errors/messages-accounting.ts`: `STALE_DRAFT`, `SEPARATION_OF_DUTIES`, if missing.
  - `src/features/ux-kit/labels/actor-labels.ts:7-20`: `SERVICE_LABELS` gains `migration: 'migration'`, so `systemActorText('migration')` reads "System (migration)" (N2); `actor-labels.test.ts` asserts it.
  - `src/api/v2/payload-contract.test.ts`: the five create bodies and the reject body.
  - `src/api/v2/queries/query-keys.ts` (`'policy-versions'` in the closed `V2Resource` union) and `stale-times.ts` (its entry; `STALE_TIME` is a `Record<V2Resource, number>`).

**Interfaces:**
- Consumes: the routes of 6.1a / 6.1b.
- Produces:
  - `PolicyCard({ kind, unitId }: { kind: PlantPolicyKind; unitId: string | null })`
  - `PendingPolicyVersions({ kind, unitId }: { kind: PlantPolicyKind; unitId: string | null })`, reused by 6.2 on the stop-policy, RCA and uncertainty pages
  - `policyCreateBody(kind: PlantPolicyKind, form: PolicyForm): Record<string, unknown>`

- [ ] **Step 1: Write the failing tests** (`plant-rules-section.test.tsx`, `fetch` stubbed with `stubV2Fetch` from `src/test/v2-fetch.ts` as the neighbouring settings tests do; the repo has no MSW):
  - **sara on Plant settings:**
    - she sees six cards titled "Month close", "Reconciliation deadlines", "Coverage gate", "Tolerance and coding gates", "OEE rules", "RCA triggers";
    - "Month close" shows "Quantities close — working day 3", "Finance sign-off — working day 5" and "Built-in default" when `signedOff` is false.
  - **sara drafts month close:** saving "Quantities close" 4 POSTs `/month-close-policies` with exactly the editable keys (`policyCreateBody` = `HDPE_MONTH_CLOSE` shape, no `weekendDays`). The card then shows "Version 2 — awaiting approval" and, for sara, "Waiting for a second person" with no Approve button.
  - **reza approves:** he sees Approve. Clicking it POSTs `/policy-versions/<id>/approve` with an `Idempotency-Key` and the card shows "Signed off".
  - **Refusals:**
    - a 409 `STALE_DRAFT` answer shows "Another version came into force after this draft was prepared. Draft again from it.";
    - omid (operator) sees the facts but no "New version".
  - **Per-kind roles:** sara sees no "New version" on "OEE rules" (writers `OEE_RCA_RULE_ROLES`); reza does, and its dialog has only the three core fields. "RCA triggers" shows a link to `/events/rca-triggers` and no "New version" for anyone.
  - **SuperAdmin (N3):** admin (`actAs('SuperAdmin', 'admin-1')`) on its own month-close draft (`createdBy: 'admin-1'`) sees "Waiting for a second person" and no Approve. On reza's draft it sees Approve.
  - **Migration rows (N2):** a version in force with `approvedBy: null, approvedByService: 'migration'` reads "Approved by System (migration)" with the "Built-in default" badge.
- [ ] **Step 2: Run** from `D:\HMI_Project_Usama\ProAct`: `npx vitest run src/features/plant-policies` → FAIL.
- [ ] **Step 3: Implement** (load `traverse-design-system` first; Plant settings card look and tokens only; one fact once).
- [ ] **Step 4: Run** `npx vitest run src/features/plant-policies src/features/settings src/features/auth src/features/ux-kit/labels src/api/v2` → PASS (`settings` and `auth` failures already in the green start excepted); `npm run typecheck`; `npm run lint`.
- [ ] **Step 5: Commit** `git commit -m "feat(foundation/p6): Plant rules section — view, draft, approve and reject plant rules (6.1c)"`.

### Task 6.2: Existing policy writers become drafts with a second approver; no SuperAdmin self-approval of a plant rule (C02, N3)

Lane note (N3): `PolicyDecisionsService` refuses the author, SuperAdmin included, from 6.1a. Until this task lands, the inbox still offers a SuperAdmin's own plant-rule draft as decidable, and the server then answers 403. This is expected inside the lane.

**Files:**
- Modify:
  - `src/v2/reliability/oee-policy-versions.service.ts:71-118`: `write` delegates to `PolicyDraftsService.draft(context, 'oee_policy', scope, change)`. The `effective_to` update, `approvedBy` and `nextVersion` are removed; `nextPolicyVersion` replaces the local function.
  - `src/v2/rca-policies/rca-policies-v2.service.ts:94-137`: `create` → `draft(context, 'rca_policy', …)`.
  - `src/uncertainty/tolerance-adoption.service.ts:60-110,180-194`: adoption → `draft(context, 'reconciliation_tolerance', { unitId: budget.unitId, notes }, base => ({ ...base, mode: 'absolute', value, uncertaintyBudgetId }))`. The budget-author separation (`:109-115`) stays, and the response gains `state`.
  - Their views and DTO docs: `micro-stop-policy-v2.controller.ts`, `transition-allowance-v2.controller.ts`, `stop-event-policy-v2.controller.ts`, `rca-policies-v2.controller.ts`, `uncertainty-budgets-v2.controller.ts:187-206` (descriptions: "creates a proposed version; a second person approves it at `POST /v2/policy-versions/{id}/approve`").
  - `src/rca-case/baseline-policy-version.ts:36-42`: add `AND p."approved_at" IS NOT NULL`, so an RCA draft is never reported as the version in force for action baselines (D-P6-3).
- Modify (N3, the in-scope approvals of D-P6-2):
  - `src/v2/loss-accounting/loss-accounting-decisions.service.ts:258-263` and `src/v2/source-authority/source-authority-decisions.service.ts:202-207`: `assertNotAuthor(draft, context.userId, '…')` without `context.isSuperAdmin`, with a comment naming N3. This applies to both approve and reject, since both run through the one `decide` flow. One-function rule of "Files shared with other lanes".
  - Descriptions: `loss-accounting-v2.controller.ts:129,157` and `source-authority-v2.controller.ts:127-129,153`. "SuperAdmin bypasses independence checks; it may perform every stage itself." becomes "SuperAdmin passes role checks but never decides its own draft (owner N3)." The source-authority summary loses "except SuperAdmin self-approval".
  - `src/v2/approvals/approval-catalog.ts:62-63`: new optional `strictSeparation?: boolean` on `ApprovalDefinition`, documented as "plant-rule sign-off (owner N3): the requester never decides, SuperAdmin included".
  - `src/v2/approvals/approval-inbox-query.ts`:
    - `decidableOnly` `:158` becomes `if ((context.isSuperAdmin && !definition.strictSeparation) || definition.ownMayDecide) return;`;
    - `toApprovalItem` `:265-266` becomes `const own = (!context.isSuperAdmin || definition.strictSeparation === true) && isRequester(definition, row, context.userId);`.
  - `src/v2/approvals/policy-approval-workflows.ts` (6.1a): every generated definition gets `strictSeparation: true`. `approval-workflows.ts:115-147` gets the same one line on `source-authority` and `loss-accounting`.
  - Doc lines only: `src/profiles/profile-errors.ts:10-13` and `src/domain/approvals/self-decision.ts:1-6` add "plant rules (accounting policies) have no SuperAdmin exception (owner N3)". `POLICY.selfDecided` (`approval-outcomes.ts:71`) stays: it still marks historical SuperAdmin self-approvals.
- Create: `src/policies/policy-decisions.service.spec.ts` (unit, with an in-memory manager double as `src/profiles/approval-separation.spec.ts` does)
- Modify (tests):
  - `test/integration/micro-stop-policy.int-spec.ts`, `transition-allowance-policy.int-spec.ts`, the stop-event policy int-spec(s), `policy-commissioning-backdate.int-spec.ts` (stop-event backdates), `rca-policies.int-spec.ts`, `rca-d17-cost-trigger.int-spec.ts`, and the tolerance-adoption specs `measurement-uncertainty.int-spec.ts`, `super-admin-approval.int-spec.ts`, `uncertainty-role-scope.int-spec.ts`: each write is followed by an approval from a second user.
  - `test/integration/support/*-world.ts` helpers that write these policies.
  - N3: `test/integration/super-admin-approval.int-spec.ts` (new case below); `src/v2/approvals/approval-decision-rules.spec.ts:103-123` (extend: `toApprovalItem(context({ isSuperAdmin: true }), definition('loss-accounting'), row({ requesterId: userId }))` has every action disabled and `canDecide: false`, while the `profile` definition still gives a SuperAdmin `canDecide: true`).
- **Existing tests that rely on a SuperAdmin approving its own plant-rule draft: 4 cases in 3 files.** Each is changed in the task that changes its path. A grep of `test/integration`, `src/**/*.spec.ts`, `src/features/**/*.test.ts(x)`, `e2e/` and `scripts/` for SuperAdmin tokens and personas found these:
  - `test/integration/super-admin-approval.int-spec.ts:161-212` ("approves and adopts its own metrology budget…", 6.2). Today the adoption writes the tolerance approved by its SuperAdmin author (C02). The case becomes: adopt → 201 `state: 'proposed'`; `policy-versions/{policyId}/approve` by admin → 403 `SEPARATION_OF_DUTIES`; by a unit `production_accountant` (`env.unitUser(env.world.unitA3, 'production_accountant')`) → 200. The demotion part stays as it is: it pins the out-of-scope budget-author check.
  - `src/features/approvals/approval-inbox.test.tsx:118-137` (two cases, "loss accounting drafts in the inbox", 6.2). The viewer is `actAs('SuperAdmin', 'author')` and the draft keeps the fixture's default `authorId: 'author'` (`src/test/approval-item.ts:7`), so it approves and rejects its own draft. The draft gets another author (`authorId: 'accountant-1', authorName: 'Sara'`); the assertions stay.
  - `src/features/finance/finance-flows.test.tsx:151-158` ("SuperAdmin sees approval controls for their own valuation policy and FX", 6.3b). The valuation half flips: `policy-approve-start` is disabled with the separation-of-duties reason. The FX half stays as P2 leaves it, because FX is out of scope.
  - Out of scope and unchanged: `src/profiles/approval-separation.spec.ts`; the profile, adjustment, disposition, budget and shift cases of `super-admin-approval.int-spec.ts`; `approval-inbox.int-spec.ts:133-190`; `approval-decided-read.int-spec.ts` (a profile self-approval flag); `page42-approval-detail.test.tsx:167-178` (a flow route); `src/features/auth/approval-gate.test.ts:11`.
  - None found in e2e or the seeders: `e2e/personas/hdpe-governance.spec.ts:79-103` has sara drafting and David approving; the finance e2e and `scripts/marun-train`, `scripts/demo-showcase` use independent approvers.
- Modify (frontend, same task):
  - `src/features/master-data/reliability/policy/stop-engine-form.tsx`, `micro-stop-form.tsx`, `transition-allowance-control.tsx`, `stop-policy-page.tsx`
  - `src/features/event-hub/rca-policy/rca-policy-page.tsx`, `rca-policy-form.tsx`
  - `src/features/measurement-uncertainty/components/adopt-confirm.tsx`, `tolerance-line.tsx`
  - After a save each shows "Sent for approval — a second person approves it before it applies" and renders `<PendingPolicyVersions kind=… unitId=… />`. Their tests are updated too.
  - N3 approve gates: `src/features/settings/loss-accounting/loss-accounting-version-actions.tsx:18`, `src/features/integration-console/source-authority/source-authority-page.tsx:100` and `version-actions.tsx:24` call `approvalAccess(…, version.createdBy, userId)` without `isSuperAdmin`. `src/features/auth/approval-gate.ts:1-5` gets a doc line: plant-rule callers pass no `isSuperAdmin` (N3).
  - `src/features/approvals/approval-eligibility.tsx:48-53`: `separationCase` returns `'own'` (the warning "As SuperAdmin you may decide it") only while the server leaves a decision open (`isSuperAdmin && ownRequest && decisionOpen(item)`). Otherwise the `Refusal` line shows the server's reason. No kind list is copied to the frontend.
  - Tests: `approval-inbox.test.tsx` (fixture above); `page42-approval-detail.test.tsx` gets a new case. As `actAs('SuperAdmin', AUTHOR)`, `{ ...LOSS_ACCOUNTING, authorId: AUTHOR, canDecide: false }` with both actions disabled shows no `approval-own-request` note, and `approval-refusal` reads "Approve and Reject are not open to you: A different approver must decide your own request." `source-authority-page.test.tsx` gets a new case: `actAs('SuperAdmin', 'author-1')` sees both `authority-approve` buttons disabled, with "You authored this: another approver must approve it (separation of duties)."
- Modify (seeders and e2e, not run; integration specs, run): every hit of `grep -rln "micro-stop-policies\|transition-allowance-policies\|stop-event-policies\|rca-policies\|adopt-as-tolerance" server/pro-act-backend/scripts server/pro-act-backend/test/integration e2e`. After each write, add an approval by a second persona. On HDPE, reza drafts and maryam approves (both `manager_approver`, `train-catalog.ts:136`; the same pair as P5 Task 5.1); admin is not used as an approver; tolerance is drafted by sara and approved by reza. A draft by admin is approved by reza, never by admin.
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: `PolicyDraftsService`, `PolicyDecisionsService`, `PendingPolicyVersions` (6.1a, 6.1c).
- Produces:
  - `OeePolicyVersionsService.write(context, scope, change): Promise<PolicyInForce>` keeps its signature. It returns the draft row and its body; `PolicyInForce.row.approvedAt` is null.
  - The GET `current` routes are unchanged: they still return the version in force.

- [ ] **Step 1: Write the failing tests**

```ts
// micro-stop-policy.int-spec.ts (extend)
it('reza\'s 90 s micro-stop for Extruder1 is not in force until another manager approves it; reza cannot (C02)', async () => {
  const draft = (await env.post('micro-stop-policies', { unitId: extruder1, microStopSeconds: 90, notes: 'Bagger jams cleared by operators' }, reza).expect(201)).body;
  expect(draft).toMatchObject({ state: 'proposed', approvedAt: null });
  expect((await env.get(`micro-stop-policies/current?unitId=${extruder1}`, reza)).body.microStopSeconds).toBe(60);
  expect((await env.post(`policy-versions/${draft.id}/approve`, {}, reza).expect(403)).body.code).toBe('SEPARATION_OF_DUTIES');
  await env.post(`policy-versions/${draft.id}/approve`, {}, reza2).expect(200);
  expect((await env.get(`micro-stop-policies/current?unitId=${extruder1}`, reza)).body.microStopSeconds).toBe(90);
});
// rca-policies.int-spec.ts (extend)
it('raising the RCA duration trigger to 3 h needs a second approver', async () => {
  const draft = (await env.post('rca-policies', { ...RCA_POLICY_INPUT, durationThresholdHours: 3 }, reza).expect(201)).body;
  expect((await env.get('rca-policies/current', reza)).body.durationThresholdHours).toBe(2);
  await env.post(`policy-versions/${draft.id}/approve`, {}, reza2).expect(200);
  expect((await env.get('rca-policies/current', reza)).body.durationThresholdHours).toBe(3);
});
// uncertainty adoption int-spec (extend)
it('adopting leila\'s budget (expanded uncertainty 2.4 t) makes a proposed absolute tolerance; sara who adopted cannot approve it', async () => {
  const adopted = (await env.post(`uncertainty-budgets/${budgetId}/adopt-as-tolerance`, {}, sara).expect(201)).body;
  expect(adopted).toMatchObject({ state: 'proposed', body: { mode: 'absolute', value: 2.4 } });
  await env.post(`policy-versions/${adopted.policyId}/approve`, {}, sara).expect(403);
  await env.post(`policy-versions/${adopted.policyId}/approve`, {}, reza).expect(200);
});
// policy-decisions.service.spec.ts (managerContext / draftRow shaped as in approval-separation.spec.ts) — N3
it('the author never decides its own plant-rule draft, SuperAdmin included; a SuperAdmin decides another person\'s; a draft without an author is not restricted', async () => {
  const own = decisionsWith(draftRow({ kind: 'oee_policy', createdBy: AUTHOR }));
  for (const superAdmin of [false, true]) {
    await expect(own.approve(managerContext(AUTHOR, superAdmin), 'row-1')).rejects.toMatchObject({ response: { code: 'SEPARATION_OF_DUTIES' } });
    await expect(own.reject(managerContext(AUTHOR, superAdmin), 'row-1', 'Not needed')).rejects.toMatchObject({ response: { code: 'SEPARATION_OF_DUTIES' } });
  }
  await expect(own.approve(managerContext(OTHER, true), 'row-1')).resolves.toMatchObject({ approvedBy: OTHER });
  await expect(decisionsWith(draftRow({ kind: 'oee_policy', createdBy: null })).approve(managerContext(OTHER), 'row-1')).resolves.toMatchObject({ approvedBy: OTHER });
});
// super-admin-approval.int-spec.ts (extend; admin = the world's SuperAdmin) — N3 over HTTP for every in-scope approval of this task
it('plant rules: the SuperAdmin never signs off its own OEE, loss-accounting or source-priority draft, and signs off another person\'s', async () => {
  const unitId = env.world.unitA3;
  const oee = (await env.post('micro-stop-policies', { unitId, microStopSeconds: 90, notes: 'N3 own draft' }, admin).expect(201)).body;
  const loss = (await env.post('loss-accounting/versions', { unitId, identityTolerance: 0.5 }, admin).expect(201)).body;
  const source = (await env.post('source-authority/versions', { unitId, measurementHierarchy: null }, admin).expect(201)).body;
  for (const path of [`policy-versions/${oee.id}`, `loss-accounting/versions/${loss.id}`, `source-authority/versions/${source.id}`]) {
    expect((await env.post(`${path}/approve`, {}, admin).expect(403)).body.code).toBe('SEPARATION_OF_DUTIES');
  }
  const own = 'A different approver must decide your own request.';
  expect((await env.get(`approval-inbox/oee-policy/${oee.id}`, admin).expect(200)).body).toMatchObject({
    canDecide: false, actions: [{ action: 'approve', disabledReason: own }, { action: 'reject', disabledReason: own }] });
  const manager = await env.unitUser(unitId, 'manager_approver');
  await env.post(`policy-versions/${oee.id}/approve`, {}, manager).expect(200);
  const theirs = (await env.post('micro-stop-policies', { unitId, microStopSeconds: 75, notes: 'N3 manager draft' }, manager).expect(201)).body;
  await env.post(`policy-versions/${theirs.id}/approve`, {}, admin).expect(200);
});
```

(`RCA_POLICY_INPUT` and the rule field names come from the existing `rca-policies.int-spec.ts`. Use the duration field it uses. `decisionsWith(row)` builds a `PolicyDecisionsService` over a manager double holding that row. In the N3 int case the two `own` drafts of loss accounting and source priority stay pending: the case asserts only the refusal.)

Frontend: after saving the micro-stop form the page shows "Sent for approval" and the pending version. reza2 sees Approve and reza does not. N3: see the frontend tests in the file list.

- [ ] **Step 2: Run** `npm run test:int -- test/integration/micro-stop-policy.int-spec.ts test/integration/rca-policies.int-spec.ts test/integration/super-admin-approval.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement** backend (including the N3 call sites, inbox flag and descriptions), then frontend, seeders and e2e files.
- [ ] **Step 4: Run tests.**
  - `npx jest src/policies src/v2/reliability src/v2/rca-policies src/v2/stop-events src/uncertainty src/v2/uncertainty src/rca-case --selectProjects unit`, then `npx jest src/v2/approvals src/v2/loss-accounting src/v2/source-authority src/profiles --selectProjects unit` → PASS.
  - The integration specs listed above and the sweep's `test/integration` hits, in chunks; then (N3) `super-admin-approval loss-accounting-policy source-authority-maker-checker`, then `approval-inbox approval-inbox-titles approval-decided-read approval-decided-states` → PASS.
  - Vitest `src/features/master-data/ src/features/event-hub/ src/features/measurement-uncertainty/`, then `src/features/approvals/ src/features/settings/ src/features/integration-console/ src/features/auth/` → PASS.
  - Root `npm run typecheck` (includes `e2e/`).
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/api/v2/payload-contract.test.ts` → PASS.
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p6): OEE, RCA and tolerance changes need a second approver; no SuperAdmin self-approval of a plant rule (6.2, C02, decision 24, N3) — contract change"`.

### Task 6.3a: No writes on GET, draft seeds at plant creation, readiness reads the plant's choices, no code-default fallbacks (C03, C04, C05, N4)

**Files:**
- Create: `src/policies/plant-policy-seeds.ts`. It inserts drafts of every `accounting_policies` kind except `valuation_basis` (6.3b): template bodies, `approved_at` NULL, `created_by` = the creator, `effective_from` = the creation instant, note "Template default for a new plant; a second person signs it off before it applies."
- Create: `src/policies/policy-errors.ts` (`policyNotApproved`)
- Move: `src/v2/administration/hierarchy/plant-provisioning.ts` (+ spec) → `src/tenant/plant-provisioning.ts`. It calls `ensureDefaultSite` and then `seedPlantPolicyDrafts`.
- Modify:
  - `src/tenant/tenant.service.ts`: `create(data: Partial<Tenant>, createdBy: string | null)` always runs `provisionPlant(manager, tenant, createdBy)` in its insert transaction (no optional callback).
  - The three callers pass the creator: `src/v2/administration/hierarchy/hierarchy-v2.service.ts:175` (`context.userId`), `src/auth/auth.service.ts:217-223` (`caller?.userId ?? null`; self-registration has no caller), and the v1 `POST /tenants` handler (`tenant.controller.ts:69-79`, the caller's id via `@Ctx()`) until 6.7b deletes it.
  - `scripts/bootstrap-admin.ts:88`: when it inserts the tenant (not when it finds one), call `seedPlantPolicyDrafts(AppDataSource.manager, { tenantId, createdBy: null, at: new Date() })`. `scripts/seed-demo-users.ts:50` (raw `pg` client, demo seeder) is left as is: record in the phase log that its demo plant gets no drafts and answers 422 until someone drafts and approves its rules.
  - `src/periods/accounting-policies.service.ts:186-245`: `inForce` returns `findInForce(...)` (public since 6.1a) or throws `policyNotApproved(kind, scope.unitId)`. Delete `seedDefault`, `SEED_NOTE` and `DEFAULT_BODIES`.
  - `src/close/workflow-policies.service.ts:70-140`: the same; delete `seed` and `defaultBody`.
  - `src/v2/loss-accounting/loss-accounting-v2.service.ts` and `src/v2/source-authority/source-authority-v2.service.ts` (P4 / P3 files, one-function rule of "Files shared with other lanes"):
    - new `inForceOrNone(context, unitId, manager)`: the scope's own kind only, through `findInForce` (no `resolveEngine` / `resolve`, which throw for `oee_policy` / `coverage_gate` first), `null` when none;
    - `current()` = `inForceOrNone(...)` or `policyNotApproved(kind, unitId ?? null)` (the GET routes);
    - `draft()` takes `inForceOrNone` as base: with none, the body starts from `LOSS_ACCOUNTING_DEFAULT` / `SOURCE_AUTHORITY_DEFAULT` and `basedOnId` is null.
  - `src/v2/loss-accounting/loss-accounting-decisions.service.ts:175-181` and `src/v2/source-authority/source-authority-decisions.service.ts:122-128`: the base is `inForceOrNone`; the stale check compares `base?.row.id ?? null` with `draft.basedOnId`; `assertSupportedGrainChange` runs only with a base.
  - `src/v2/reliability/oee-policy-versions.service.ts` `current()` (`:50-57`): reads `oee_policy` only (`findInForce` + `parseOeePolicy`), so its 422 names `oee_policy` and a missing tolerance or loss-accounting version never blocks the stop-policy pages (N06).
  - `src/notifications/sla-escalation-notifier.ts:65-71`: catch `POLICY_NOT_APPROVED`, skip the tenant, log once at `debug`.
  - `src/v2/rca-policies/rca-policies-v2.service.ts:67-72`: the list no longer seeds.
  - `src/v2/equipment-setup/readiness-policies.service.ts`:
    - `authorityCheck` is `ready` when an approved version covers the window, with detail "Approved primary output source: <source>"; no comparison with `mqtt`.
    - `stopCheck` reads the unit's `loss_accounting` `lossBasis` through `lossBasisForUnit` (or, if P4 4.2b has merged, `unitLossBasis(policy, cadenceRow)`; D-P6-9): on a declared unit `deriveFromState=false` is `ready`, detail "Declared basis: stops come from the PLA feed and coding".
    - New `signoffCheck` (id `policy_signoff`, stepId `plant`):
      - `missing` (N4) when a plant-rule kind (the registry's kinds, plus `loss_accounting` and `source_authority`) has no approved version covering the window for the unit. The detail is "Not configured: <labels>", for example "Not configured: Tolerance and coding gates, OEE rules". It reads the same approved spans as `policySpans`; the query's kind list (`:45-48`) grows to these kinds.
      - else `needs_attention` when a version in force has `approved_at` set and `approved_by` NULL (the backfill rows, the pre-P6 first-use seeds and, from 6.6, the reminders seed rows). The detail names their labels and says no person signed them off.
      - else `ready`.
  - `src/v2/equipment-setup/readiness-checks.ts`: label `policy_signoff` "Plant rules signed off"; label `authority` (`:20`) "Approved MQTT output priority" → "Approved primary output source" (N07).
  - **No code-default fallbacks (owner N4):**
    - `src/v2/reports/calendar-basis-sql.ts:268-302`: `loadCalendarPolicies` throws `policyNotApproved('oee_policy', unitId)` for the first unit (in `unitIds` order) that has no approved body, instead of using `OEE_POLICY_DEFAULT` (`:291`). `UnitCalendarPolicy.stored` (`:271-272`) and the `OEE_POLICY_DEFAULT` import (`:8`) go, and the doc lines `:271,275` are reworded.
    - `src/v2/reports/calendar-basis-report.ts:62-63,164,187,245`: `CalendarBasisUnitView.policy` and `UnitResult.stored` are removed.
    - `src/close/day-coding-gate.ts:51-65`: `dayGatePolicy` throws `policyNotApproved('reconciliation_tolerance', key.unitId)` when no approved body is in force at the day's first period, instead of `dayGateOf({})` (= `DAY_GATE_DEFAULT`). An approved body without a `dayGate` key keeps `dayGateOf`'s absent-option rule (`reconciliation-options.ts:186`), because stored bodies are not rewritten (D-P6-6). The doc comment `:67-77` ("absent option") is reworded.
    - The routes reached: `GET /v2/reports/downtime` and `GET /v2/reports/downtime-bundle` (`downtime-report.ts:236`, `downtime-bundle-report.ts:116` → `calendarBasisOf`), and `GET /v2/production-days/{unitId}/{localDate}` and `POST …/certify` (`day-certification.service.ts:216` → `loadDayCodingGate`). The day list does not read the gate. Their descriptions (`kpi-reports-v2.controller.ts:47-74`, `production-days-v2.controller.ts:120-150`) add "422 POLICY_NOT_APPROVED (details.kind) when no approved OEE / tolerance policy is in force".
    - Worlds: specs that read a production day or a downtime report keep passing through the shared builders' `approvedPlantRules` default. Its template bodies equal today's defaults, so the values stay. A world that builds its own tenant calls it; the sweep grep below also catches these specs.
    - Baseline impact: none expected. `export-baseline.ts:193-201` reads `/v2/reports/downtime` (`summary`, `calendarBasis.total`). HDPE-TRAIN's tenant-wide `oee_policy` and `reconciliation_tolerance` rows are approved (pre-flight check (c), `R050`), and 6.0 STOP (a) checks the live DB. Production days are not exported.
- Create (only if Task 6.0 STOP (c) counted at least one missing pair; else record "not needed" in the phase log): `src/database/migrations/1795300000000-PolicySeedBackfill.ts`
  - `up`: for every tenant and every engine / workflow kind with **no tenant-wide (`unit_id IS NULL`) row**, insert the old first-use seed (`'1970-01-01T00:00:00Z'`, `approved_at now()`, `approved_by` NULL), note `'pre-P6 first-use default (backfilled once); sign off a version to replace it'`. It uses the default bodies as JSON literals in the migration (applied migrations never import app code). Then (N2) it inserts one "System (migration)" history entry per inserted row: `audit_log` with `actor_id` NULL, `service` `'migration'` and `detail.migration` `'PolicySeedBackfill1795300000000'`, shaped as D-P6-4 describes.
  - `down`: delete the rows carrying that exact note that nothing references (no `period_product_slices.actuals_policy_id`, FK RESTRICT at `1792448000000-PeriodsActuals.ts:66`, and no `based_on_id`), after deleting their history entries under the retention cutoff (`removeCaseRepair` pattern). Report the count of rows kept, whose entries stay too, with the Nest `Logger`.
- Create: `test/integration/policy-seeding.int-spec.ts`, `src/periods/accounting-policies.service.spec.ts`, `src/policies/no-first-use-seed.spec.ts` (hygiene)
- Create: `test/integration/support/migration-steps.ts`: `revertThrough(harness: IntegrationHarness, name: string): Promise<void>` (`harness.dataSource.undoLastMigration({ transaction: 'all' })` until `name` is no longer in the `migrations` table; each undo commits). 6.4a–6.7a reuse it.
- Modify (tests that asserted seeding):
  - `test/integration/rca-policies.int-spec.ts:45` → "current answers 422 POLICY_NOT_APPROVED before any approval; a seeded draft approved by a second person is current".
  - `test/integration/demo-oee-policy.int-spec.ts:75`: the demo seeder keeps writing its approved v1 from 1970 (`scripts/demo-personas/demo-oee-policy.ts:33`, an isolated seeder). The spec's `plant()` also calls `approvedPlantRules(manager, { tenantId, approvedBy: null, except: ['oee_policy'] })` so `optionAt` (`resolveEngine`) resolves; the expectations stay (version 1, `DEMO_TRANSITION_POLICY_NOTE`, `'loss'`).
  - `test/integration/micro-stop-policy.int-spec.ts:48`, `transition-allowance-policy.int-spec.ts:36`: the world approves a version first.
  - `test/integration/equipment-readiness.int-spec.ts:43-64,108-121`
  - `src/tenant/plant-provisioning.spec.ts` (was `:61-76`, "queries has length 0" → one insert of drafts)
  - integration worlds that relied on first-use seeding: add `approvedPlantRules(manager, { tenantId, approvedBy, except? })` in `test/integration/support/plant-rules.ts`. It inserts one approved tenant-wide template version per kind that has no tenant-wide row yet, effective `2000-01-01T00:00:00Z`, approved by the named user. The shared tenant builders call it by default: `seedPlant` (`support/seed-plant.ts`), `seedAdminWorld` (`support/admin-world.ts`) and `seedEventWorld` (`support/seed-event-world.ts`), each with an opt-out option that `policy-seeding.int-spec.ts` uses. Other worlds call it where a spec needs rules in force.
- Create (N4): `src/v2/reports/calendar-basis-sql.spec.ts`, `src/close/day-coding-gate.spec.ts`
- Modify (frontend):
  - `src/features/ux-kit/errors/messages-accounting.ts`: add `POLICY_NOT_APPROVED: { title: 'Plant rule not configured' }` with no `text`, so the server's message, which names the rule, is the body (`describeError`, `src/features/ux-kit/errors/describe-error.ts:87-94`).
  - N4 screens show that not-configured state and no figure:
    - Downtime analysis renders a failed bundle through `DataState` (`report-card.tsx:134`, `window-column.tsx:88`), so the message shows in place of the tiles.
    - `src/features/plan-dashboard/day/day-certification-panel.tsx:73-77` returns `null` when the query has no data today, which would leave a blank. On `query.error` it now renders its `Section` with `<DataState state="error" error={query.error} onRetry={…} />`, with no coding verdict and no Certify. `day-accounting-card.tsx:32-45` already uses `DataState`.
    - `src/features/downtime-analysis/components/calendar-basis-section.tsx:22` drops the "(default OEE policy)" suffix, and `src/api/v2/types/reports.ts:27` drops `policy`. The fixture at `calendar-basis.test.tsx:34` is updated.
  - Tests: `src/features/downtime-analysis/calendar-basis.test.tsx`, `src/features/plan-dashboard/day-flows.test.tsx` (cases below).
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts` (422 documented on the affected GETs, including the four N4 routes)

**Interfaces:**
- Produces:
  - `policyNotApproved(kind: PolicyKind, unitId: string | null): UnprocessableEntityException` (`{ code: 'POLICY_NOT_APPROVED', message: '<label> is not configured: no approved version is in force. Sign off a version in Plant settings.', details: { kind, unitId } }`; the labels are the registry's, "Loss accounting" and "Source priority" for those two kinds, and "Valuation policy")
  - `seedPlantPolicyDrafts(manager: EntityManager, input: { tenantId: string; createdBy: string | null; at: Date }): Promise<void>`
  - `provisionPlant(manager: EntityManager, tenant: Tenant, createdBy: string | null): Promise<void>`
  - `TenantService.create(data: Partial<Tenant>, createdBy: string | null): Promise<Tenant>`: P1's data fields (required `weekStart` / `weekendDays`) stay; the `provision` callback is replaced by the creator
  - `LossAccountingV2Service.inForceOrNone(context: RequestContext, unitId: string | undefined, manager: EntityManager): Promise<LossAccountingInForce | null>` and `SourceAuthorityV2Service.inForceOrNone(...)`: `Promise<SourceAuthorityInForce | null>`
  - `approvedPlantRules(manager: EntityManager, input: { tenantId: string; approvedBy: string | null; except?: readonly PolicyKind[] }): Promise<void>` (test support)
  - `revertThrough(harness: IntegrationHarness, name: string): Promise<void>` (test support)
- Consumes: `AccountingPoliciesService.findInForce` (6.1a).

- [ ] **Step 1: Write the failing tests**

```ts
// policy-seeding.int-spec.ts (review focus 1)
it('a plant created through v2 gets one draft per plant rule, effective from its creation, none approved', async () => {
  const created = (await env.post('tenants', { code: 'HDPE-2', name: 'HDPE 2', organizationId: org, timezone: 'Asia/Tehran', weekStart: 'saturday', weekendDays: [4, 5] }, admin).expect(201)).body;
  const rows = await manager.query(`SELECT policy_kind::text AS kind, version, approved_at, created_by, effective_from FROM accounting_policies WHERE tenant_id = $1 ORDER BY 1`, [created.id]);
  expect(rows.map((r: { kind: string }) => r.kind)).toEqual(['coverage_gate', 'loss_accounting', 'month_close', 'oee_policy', 'rca_policy', 'reconciliation_sla', 'reconciliation_tolerance', 'source_authority']);
  for (const row of rows) expect(row).toMatchObject({ version: 1, approved_at: null, created_by: adminId });
  expect(rows.every((r: { effective_from: Date }) => r.effective_from.getTime() > Date.parse('2026-01-01T00:00:00Z'))).toBe(true);   // never 1970
});
it('before sign-off every rule-reading GET answers 422 naming the kind and writes nothing (C04)', async () => {
  const count = () => manager.query(`SELECT count(*)::int AS n FROM accounting_policies WHERE tenant_id = $1`, [hdpe2]).then((r) => r[0].n);
  const before = await count();
  for (const [path, kind] of [['rca-policies/current', 'rca_policy'], ['month-closes/current', 'month_close'], ['reconciliation-queue', 'reconciliation_sla'],
                              [`stop-event-policies/current?unitId=${unit}`, 'oee_policy'], ['reports/bad-actors?month=2026-11', 'rca_policy'],
                              [DOWNTIME_2_NOV, 'oee_policy'], [`production-days/${unit}/2026-11-03`, 'reconciliation_tolerance']] as const) {   // N4: no code default
    expect((await env.get(path, managerOfHdpe2).expect(422)).body).toMatchObject({ code: 'POLICY_NOT_APPROVED', details: { kind } });
  }
  expect(await count()).toBe(before);
});
it('readiness shows the missing sign-off of every plant rule that is not configured (N4)', async () => {
  const checks = byId((await env.get(`equipment-setup/readiness?unitId=${unit}&from=2026-11-01T00:00:00Z&to=2026-11-08T00:00:00Z`, managerOfHdpe2).expect(200)).body.checks);
  expect(checks.policy_signoff).toMatchObject({ status: 'missing', detail: expect.stringContaining('Not configured') });
  expect(checks.policy_signoff.detail).toEqual(expect.stringContaining('Tolerance and coding gates'));
  expect(checks.policy_signoff.detail).toEqual(expect.stringContaining('OEE rules'));
});
it('approving the seeded month-close draft by a second person makes month close readable; the creator cannot (N3)', async () => {
  expect((await env.post(`policy-versions/${seeded('month_close')}/approve`, {}, admin).expect(403)).body.code).toBe('SEPARATION_OF_DUTIES');   // admin (SuperAdmin) created HDPE-2, so it authored the draft
  await env.post(`policy-versions/${seeded('month_close')}/approve`, {}, managerOfHdpe2).expect(200);
  await env.get('month-closes/current', managerOfHdpe2).expect(200);
});
it('the seeded loss-accounting and source-authority drafts are approvable; with every seeded draft approved an HDPE-2 period calculates (F02)', async () => {
  await env.post(`loss-accounting/versions/${seeded('loss_accounting')}/approve`, {}, managerOfHdpe2).expect(200);
  await env.post(`source-authority/versions/${seeded('source_authority')}/approve`, {}, accountantOfHdpe2).expect(200);   // SOURCE_AUTHORITY_APPROVERS
  for (const kind of ['coverage_gate', 'oee_policy', 'rca_policy', 'reconciliation_sla', 'reconciliation_tolerance'] as const) {
    await env.post(`policy-versions/${seeded(kind)}/approve`, {}, managerOfHdpe2).expect(200);
  }
  await env.post(`production-periods/${hdpe2DayShiftPeriodId}/recompute`, {}, accountantOfHdpe2).expect(200);
  // N4: once approved, today's behaviour — the templates equal today's defaults
  expect((await env.get(`production-days/${unit}/2026-11-03`, managerOfHdpe2).expect(200)).body.codingGate).toMatchObject({ mode: 'warn', target: expect.stringMatching(/^0\.990*$/) });
  expect((await env.get(DOWNTIME_2_NOV, managerOfHdpe2).expect(200)).body.data.calendarBasis.units).toEqual([expect.objectContaining({ unitId: unit })]);
});
it('the SLA sweep skips a plant without approved rules: no throw, no notification', async () => {
  await slaNotifier.notify(hdpe2, new Date('2026-11-04T08:00:00Z'));     // a throw fails the test
  expect(await notificationCount(hdpe2)).toBe(0);
});
// equipment-readiness.int-spec.ts (extend; C03, C05)
it('readiness reports the plant\'s explicit choices', async () => {
  await approveSourceAuthority(extruder1, { primarySource: 'manual' });
  await approveLossAccounting(extruder1, { lossBasis: 'declared' });
  await approveOeeVersion(extruder1, { stopEvents: { deriveFromState: false } });
  const checks = byId((await readiness(extruder1)).checks);
  expect(checks.authority).toMatchObject({ status: 'ready', detail: expect.stringContaining('manual') });
  expect(checks.stop_policy).toMatchObject({ status: 'ready', detail: expect.stringContaining('Declared basis') });
});
it('policy_signoff lists backfilled defaults nobody signed off', async () => {
  await insertBackfilledSeed('reconciliation_tolerance');            // approved_at set, approved_by NULL, the migration's note
  expect(byId((await readiness(extruder1)).checks).policy_signoff).toMatchObject({ status: 'needs_attention', detail: expect.stringContaining('Tolerance and coding gates') });
});
// migration case (in policy-seeding.int-spec.ts; only if PolicySeedBackfill exists, Task 6.0 STOP (c))
it('PolicySeedBackfill gives a tenant without a tenant-wide RCA policy the old seed once; down removes only unreferenced backfilled rows', async () => {
  await revertThrough(harness, 'PolicySeedBackfill1795300000000');
  await seedTenantT({ unitRcaPolicy: extruderOfT, signedOff: ['coverage_gate'] });   // only a unit rca_policy row; a signed-off tenant-wide coverage gate
  await harness.runMigrations();
  const [backfilled] = (await rowsOf(T, 'rca_policy')).filter((r: { unit_id: string | null }) => r.unit_id === null);
  expect(backfilled).toMatchObject({ effective_from: new Date('1970-01-01T00:00:00Z'), approved_by: null, notes: BACKFILL_NOTE });
  expect(await rowsOf(T, 'rca_policy')).toEqual(expect.arrayContaining([expect.objectContaining({ unit_id: extruderOfT })]));
  expect(await historyOf(backfilled.id)).toEqual([expect.objectContaining({ actor_id: null, service: 'migration', action: 'policy.rca_policy.approved',
    reason: BACKFILL_NOTE, detail: expect.objectContaining({ migration: 'PolicySeedBackfill1795300000000' }) })]);   // N2: "System (migration)"
  expect(await rowsOf(T, 'coverage_gate')).toHaveLength(1);                         // tenant-wide row present → no backfill
  await referenceFromSlice(T, 'source_authority');                                   // a period_product_slices row uses the backfilled row
  await revertThrough(harness, 'PolicySeedBackfill1795300000000');
  expect(await backfilledKinds(T)).toEqual(['source_authority']);                    // referenced → kept and reported
  expect(await historyOf(backfilled.id)).toEqual([]);                               // its history entry went with it
  expect(await rowsOf(T, 'coverage_gate')).toHaveLength(1);                         // the signed-off row survives down
  await harness.runMigrations();
});
// accounting-policies.service.spec.ts
it('inForce never inserts: no approved row → 422 POLICY_NOT_APPROVED and no INSERT query', async () => {
  const manager = managerDouble({ rows: [] });
  await expect(new AccountingPoliciesService().resolveRca(manager, { tenantId: 't', unitId: 'u' }, new Date())).rejects.toMatchObject({ response: { code: 'POLICY_NOT_APPROVED', details: { kind: 'rca_policy' } } });
  expect(manager.queries.filter((q) => /INSERT/i.test(q))).toEqual([]);
});
// calendar-basis-sql.spec.ts (N4; managerDouble as in policy-bodies-in-force.spec.ts, rows keyed by `ord`)
it('a unit with no approved oee_policy is 422 POLICY_NOT_APPROVED naming it, never the D04 defaults', async () => {
  const manager = managerDouble({ rows: [{ ord: 1, body: OEE_POLICY_DEFAULT }] });                 // u1 has a version, u2 none
  await expect(loadCalendarPolicies(manager, { tenantId: 't', unitIds: ['u1', 'u2'], at: new Date() }))
    .rejects.toMatchObject({ response: { code: 'POLICY_NOT_APPROVED', details: { kind: 'oee_policy', unitId: 'u2' } } });
});
it('an approved oee_policy gives its micro-stop rule and overlap sharing, as today', async () => {
  const body = { ...OEE_POLICY_DEFAULT, microStopSeconds: 120, overlapAllocation: 'first_out' };
  expect(await loadCalendarPolicies(managerDouble({ rows: [{ ord: 1, body }] }), { tenantId: 't', unitIds: ['u1'], at: new Date() })).toEqual([{ unitId: 'u1',
    policy: { microStopSeconds: 120, microStopSecondsByAssetClass: OEE_POLICY_DEFAULT.microStopSecondsByAssetClass, tripReasonCodes: OEE_POLICY_DEFAULT.tripReasonCodes, overlapAllocation: 'first_out' } }]);
});
// day-coding-gate.spec.ts (N4; the tolerance lookup is the gate's first query)
it('no approved tolerance at the day\'s first period is 422 POLICY_NOT_APPROVED, never DAY_GATE_DEFAULT', async () => {
  await expect(loadDayCodingGate(managerDouble({ rows: [] }), { tenantId: 't', unitId: 'u1' }, [dayShiftRow]))
    .rejects.toMatchObject({ response: { code: 'POLICY_NOT_APPROVED', details: { kind: 'reconciliation_tolerance', unitId: 'u1' } } });
});
// no-first-use-seed.spec.ts
it('no 1970 policy seed and no policy INSERT remain outside the seed module and migrations', () => {
  expect(sourceFiles()).toContain('src/main.ts');
  expect(grepSources(/INSERT INTO "accounting_policies"[^`]*'1970-01-01/, { except: ['src/database/migrations/', 'src/valuation/'] })).toEqual([]);
  expect(grepSources(/INSERT INTO "accounting_policies"/, { except: ['src/database/migrations/', 'src/policies/plant-policy-seeds.ts', 'src/valuation/'] })).toEqual([]);
});
```

(The first pattern is the seed shape: an `accounting_policies` INSERT carrying `'1970-01-01…'` in the same SQL literal. A bare `1970-01-01` still sits in `src/periods/source-status-mappings.service.ts:99` (another table; P8 removes it) and `src/domain/valuation/currency-amounts.ts:11` (`EPOCH`, a P2 file, not a seed). `src/valuation/` (`valuation-policy.store.ts:28`) stays excepted until 6.3b removes its seed; then 6.3b removes both exceptions.)

(The HDPE-2 world is created through `POST /v2/tenants` by `admin`, the SuperAdmin, so admin authors its seeded drafts. It opts out of `approvedPlantRules` and gives the plant:
- an Extruder unit (`unit`), a published calendar, an approved plan and one Day-shift period on 3 Nov (`hdpe2DayShiftPeriodId`);
- `managerOfHdpe2` (manager_approver) and `accountantOfHdpe2` (production_accountant).

`DOWNTIME_2_NOV` is `reports/downtime-bundle?from=2026-11-02T02:30:00Z&to=2026-11-03T02:30:00Z&unitIds=<unit>&views=day`, a production day with no period, so the calendar basis reads the unit's OEE rules. `byId` and `historyOf(id)` (the `audit_log` rows of `entity_type = 'accounting_policy'` and that id) are local helpers. `managerDouble` and `dayShiftRow` are local to the unit specs. If P4 4.2b has merged, the readiness world also adds a `unit_period_grains` row for Extruder1 so the declared basis holds (D-P6-9).)

Frontend:
- A query answering `POLICY_NOT_APPROVED` with `details.kind: 'month_close'` renders "Plant rule not configured" and the server's message "Month close is not configured: …", with a link to Plant settings.
- N4, Vitest from `D:\`:
  - `calendar-basis.test.tsx`: the downtime bundle answering 422 `{ code: 'POLICY_NOT_APPROVED', message: 'OEE rules is not configured: …', details: { kind: 'oee_policy', unitId: 'u2' } }` shows "Plant rule not configured" and "OEE rules" in the report card, with no `calendar-basis-unit` and no KPI value.
  - `day-flows.test.tsx`: the production day answering 422 with `details.kind: 'reconciliation_tolerance'` shows "Plant rule not configured" and "Tolerance and coding gates" inside the "Production day" panel, with no coding verdict and no Certify button. The panel is no longer blank.

- [ ] **Step 2: Run** `npx jest src/periods/accounting-policies.service.spec.ts src/policies src/v2/reports/calendar-basis-sql.spec.ts src/close/day-coding-gate.spec.ts --selectProjects unit` → FAIL.
- [ ] **Step 3: Implement** the backend, the migration (if needed), the bootstrap script change and the test-world helpers. The shared builders call `approvedPlantRules` by default. Then sweep the integration specs that relied on first-use seeding or on the two N4 code defaults: `grep -rln "rca-policies\|month-closes\|reconciliation-queue\|stop-event-policies\|micro-stop-policies\|bad-actors\|source-authority\|loss-accounting\|resolveEngine\|resolveRca\|production-days\|reports/downtime" test/integration` is a first list only. Specs that reach rules only through calculation (recompute / approve / materialize → `resolve` / `resolveEngine`) are covered by the builders' default; a world that builds its own tenant calls `approvedPlantRules` itself.
- [ ] **Step 4: Run tests.**
  - `npx jest src/periods src/close src/notifications src/policies src/tenant src/v2/administration src/v2/equipment-setup src/v2/rca-policies src/v2/loss-accounting src/v2/source-authority src/v2/reliability src/auth --selectProjects unit`, then `npx jest src/v2/reports --selectProjects unit` → PASS.
  - `npm run test:int -- test/integration/policy-seeding.int-spec.ts test/integration/equipment-readiness.int-spec.ts test/integration/rca-policies.int-spec.ts test/integration/demo-oee-policy.int-spec.ts`; then (N4) `downtime-calendar-basis day-certification stop-coding-gate declared-reconciliation`; then the **full start-delta integration list** of Task 6.0 Step 4 plus the sweep's first list, in chunks of 3–4; then `test/integration/migrations.int-spec.ts` → no failure beyond the start delta.
  - Vitest `src/features/ux-kit src/features/equipment-setup`, then `src/features/downtime-analysis src/features/plan-dashboard src/features/event-hub` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`. Record in the phase log: whether `PolicySeedBackfill` was created, and that `seed-demo-users.ts` plants get no drafts.
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p6): reads never seed policies and never fall back to code defaults; new plants get draft plant rules; readiness reads the plant's choices (6.3a, C03 C04 C05, N4) — contract change"`.

### Task 6.3b: Valuation policy is never seeded on read; margin readiness follows the plant's view; no SuperAdmin self-approval (C03, C04, N3) — after P2 has merged

**Precondition:** `git log --oneline fix/foundation | grep "(2.10)"` prints the P2 exit commit. Rebase `fix/foundation-p6-config` on `fix/foundation` and regenerate `openapi/v2.json` / `schema.d.ts` instead of merging them.

**Files:**
- Modify:
  - `src/valuation/valuation-policy.store.ts`: `ensureValuationPolicy` is no longer called by `resolveValuationPolicy` (run path) or by the list.
  - `src/valuation/valuation-policies.service.ts:94,167`: no seeding on list or create. Create reads the in-force version without seeding first.
  - `src/policies/plant-policy-seeds.ts`: add a `valuation_basis` draft with P2's `VALUATION_POLICY_V4_BODY`.
  - `src/v2/equipment-setup/readiness-finance.service.ts:31-40`: the rate basis is the approved valuation policy's `defaultBasis`, through the new `viewBases(defaultBasis): ValuationBasis[]` in `src/domain/valuation/economic-view.ts`. It returns `['contribution_margin']` for `contribution_margin` and the bases `economicView` prices for `economic_impact`. The detail names the basis.
  - `src/policies/no-first-use-seed.spec.ts`: drop the `src/valuation/` exception from both patterns.
  - N3 (D-P6-2):
    - `src/valuation/valuation-policies.service.ts:315-319`: `assertApprovable` drops `!context.isSuperAdmin &&`, keeping its message, with a comment naming N3.
    - `src/v2/approvals/approval-workflows.ts:102-114`: `strictSeparation: true` on `valuation-policy`.
    - `src/v2/valuation/valuation-policies-v2.controller.ts:118`: "SuperAdmin bypasses independence checks; it may perform every stage itself." becomes "SuperAdmin passes role checks but never approves its own draft (owner N3)." (as P2 leaves the file)
    - frontend `src/features/finance/policies/policy-approve.tsx:32`: `approvalAccess(canApproveValuation, policy.createdBy, useCurrentUserId())` without `isSuperAdmin`.
- Modify (tests):
  - `test/integration/valuation.int-spec.ts:82-89` (the list on an empty plant returns `[]`) and a new N3 case below;
  - `test/integration/equipment-readiness.int-spec.ts` (margin case);
  - `src/features/finance/finance-flows.test.tsx:151-158`: the valuation half of "SuperAdmin sees approval controls for their own valuation policy and FX" flips (listed under 6.2's "existing tests that rely on a SuperAdmin approving its own plant-rule draft"). The FX half stays as P2 leaves it.

**Interfaces:**
- Consumes: `VALUATION_POLICY_V4_BODY` (P2 Task 2.2).
- Produces: `viewBases(defaultBasis: ValuationBasis): ValuationBasis[]`.
- A run without any valuation policy values nothing, with the stored reason `policy_unapproved`. That is what the seeded unapproved row gave, so no figure changes.

- [ ] **Step 1: Write the failing tests**

```ts
it('GET valuation-policies on a plant without one returns [] and inserts nothing', async () => {
  expect((await env.get('valuation-policies', darya).expect(200)).body.items).toEqual([]);
  expect(await policyCount(tenantId, 'valuation_basis')).toBe(0);
});
it('margin readiness follows the approved economic view, not contribution margin', async () => {
  await approveValuationPolicy({ defaultBasis: 'economic_impact' });
  await approveRate(hd5502Profile, viewBases('economic_impact')[0], '150');
  expect(byId((await readiness(extruder1)).checks).margin).toMatchObject({ status: 'ready', detail: expect.stringContaining('economic') });
});
it('a SuperAdmin never approves its own valuation policy draft, and approves a finance maintainer\'s (N3)', async () => {
  const own = (await env.post('valuation-policies', startingAt('2031-01-01T00:00:00Z'), superAdmin).expect(201)).body;
  expect((await env.post(`valuation-policies/${own.id}/approve`, {}, superAdmin).expect(403)).body.code).toBe('SEPARATION_OF_DUTIES');
  await env.post(`valuation-policies/${own.id}/approve`, {}, env.financeApprover).expect(200);
  const theirs = (await env.post('valuation-policies', startingAt('2031-02-01T00:00:00Z'), env.finance).expect(201)).body;
  await env.post(`valuation-policies/${theirs.id}/approve`, {}, superAdmin).expect(200);
});
```

(`startingAt(from)` is the spec's policy body (`valuation.int-spec.ts:110-117`, as P2 leaves it: v4, USD only) with `effectiveFrom: from` and no `backdateReason`. Both start after every approved version, so neither is a backdate. `superAdmin` is a SuperAdmin token of the world, built as `approval-inbox.int-spec.ts:45-52` builds one.)

Frontend (Vitest from `D:\`): `finance-flows.test.tsx` checks that as `actAs('SuperAdmin', 'author-1')` on its own valuation policy, `policy-approve-start` is disabled with "You authored this: another approver must approve it (separation of duties)."

- [ ] **Step 2: Run** `npm run test:int -- test/integration/valuation.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.**
  - `npx jest src/valuation src/domain/valuation src/v2/equipment-setup src/policies src/v2/approvals --selectProjects unit` → PASS.
  - `npm run test:int -- test/integration/valuation.int-spec.ts test/integration/valuation-economic.int-spec.ts test/integration/equipment-readiness.int-spec.ts test/integration/policy-seeding.int-spec.ts` → PASS.
  - `npx jest test/fixtures/valuation.spec.ts --selectProjects fixtures` → PASS.
  - Vitest `src/features/finance src/features/approvals` → PASS.
- [ ] **Step 5: Contract.** The approve description changes for N3, so run `npm run openapi:v2:update` and root `npm run api:types`. If the `GET /v2/valuation-policies` description (as P2 leaves it) mentions seeding or first use, reword it in the same step; today it does not.
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p6): valuation policy never seeded on read; new plants get a draft; margin readiness follows the plant's view; no SuperAdmin self-approval (6.3b, C03 C04, N3) — contract change"`.

### Task 6.4a: Delete never-read policy fields, never-applied rule kinds and route yield (C07, decision 22)

**Files:**
- Modify:
  - `src/periods/engine-policy-bodies.ts:14-17,72-75,142-151`: `OeePolicy` and `OEE_POLICY_DEFAULT` lose `idealTimeWeighting`, `maxUnknownShare`, `reconciledOeeTileEnabled` and `streamCombinationRule`. `parseOeePolicy` neither requires nor returns them; stored keys are ignored (D-P6-6).
  - `contracts/policies/oee_policy.schema.json`: the four drop out of `required`, and their properties are marked `"deprecated": true` with the description "history only; never read (P6)".
  - `contracts/policies/defaults/oee_policy.default.json`: the four keys removed.
  - Not modified: `db/seed/reference/R050__policies_rules_mappings.sql`. Its bodies are snapshots of approved rows and keep the four keys; the parser ignores them (D-P6-6, N03).
- Modify (rule kinds):
  - `src/rules/grammar/rule-catalog.ts:10-15,187-210`: `RULE_KINDS = ['coding_default', 'rca_trigger_hint']`.
  - `src/rules/grammar/rule-definition.schema.ts:132` and `contracts/rules/rule-definition.schema.json:178`: `statusLabel` out.
  - `src/rules/rule-simulation.ts:52`
  - `src/v2/rules/rules-v2.dto.ts:37-39,72-73,103-104`
- Modify (frontend, rule kinds):
  - `src/api/v2/types/rules.ts:2`
  - `src/features/codes-admin/model/rule-filters.ts:6`, `rules-help.ts:15-16`, `src/features/ux-kit/labels/admin-labels.ts:31,33,37` (delete `RULE_KINDS_NOT_APPLIED`), `rules/rule-kind-badges.tsx:8`, `rule-form.ts:51`, `hooks/use-rule-draft.ts:25`
  - their tests
- Modify (route yield):
  - `src/plant-model/entities/plant-flow-route.entity.ts:49,93-98`, `src/plant-model/plant-flow-rules.ts:22-24`, `plant-flow-routes.service.ts:79`
  - `src/v2/plant-model/plant-flow-v2.dto.ts:71-72`, `plant-flow-v2.view.ts:18,34`
  - `src/v2/approvals/approval-catalog.ts:142`, `changes/version-changes.ts:157`
  - frontend `src/features/master-data/plant-flow/flow-route-columns.tsx:43,65`, `plant-flow-help.ts:29`
  - `scripts/demo-showcase/seed-hdpe-model.ts:122`
- Create: `src/database/migrations/1795300100000-DropUnreadPolicyConfig.ts`
  - `up`: delete the `rule_runs` and then the `rule_versions` of the `rules` of kind `status_derivation` / `validation` (both FKs are `ON DELETE RESTRICT`, `1793052800000-DeclarativeRules.ts:51-54`), then those `rules` rows (counts from 6.0), and rebuild enum `rule_kind` without the two values (index `IDX_rules_tenant_kind_state` rebuilt by the column type change). Drop `CHK_plant_flow_routes_yield` and `plant_flow_routes.yield_factor`.
  - `down`: rebuild `rule_kind` with the four values. Add `yield_factor numeric(12,8) NOT NULL DEFAULT 1` and the CHECK as in `1794160200000-PlantFlow.ts:11,22`. Structure only: the deleted rules, versions and runs do not come back (D-P6-6).
- Create: `src/policies/config-cleanup-hygiene.spec.ts` (later tasks add cases), `test/integration/config-cleanup-migrations.int-spec.ts` (each case uses `revertThrough`, Task 6.3a)
- Modify (tests): `src/periods/engine-policy-bodies.spec.ts` (or create), `src/periods/policy-bodies.spec.ts` and `test/fixtures/policies.spec.ts` (default equality), rule specs under `src/rules`, `src/v2/rules`, plant-flow specs
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

- [ ] **Step 1: Write the failing tests**

```ts
// engine-policy-bodies.spec.ts (review focus 3)
it('a stored v1 OEE body with the four unread fields still parses, and they are gone from the result', () => {
  const stored = { ...OEE_POLICY_DEFAULT, idealTimeWeighting: true, maxUnknownShare: 0, reconciledOeeTileEnabled: true, streamCombinationRule: 'per_product_and_combined_when_compatible' };
  const parsed = parseOeePolicy(stored);
  for (const key of ['idealTimeWeighting', 'maxUnknownShare', 'reconciledOeeTileEnabled', 'streamCombinationRule']) expect(parsed).not.toHaveProperty(key);
  expect(parseOeePolicy(OEE_POLICY_DEFAULT)).toEqual(parsed);       // a body without them parses to the same policy
});
// rules DTO spec (review focus 5)
it('a rule of kind validation or status_derivation is 400 naming kind', async () => {
  expect(await rejectedFields(RuleCreateV2Dto, { ...CODING_RULE_INPUT, kind: 'validation' })).toEqual(['kind']);
  expect(await rejectedFields(RuleCreateV2Dto, CODING_RULE_INPUT)).toEqual([]);
});
// config-cleanup-hygiene.spec.ts
it('no unread OEE field, route yield or unapplied rule kind remains in src', () => {
  expect(sourceFiles()).toContain('src/main.ts');
  expect(grepSources(/maxUnknownShare|idealTimeWeighting|reconciledOeeTileEnabled|streamCombinationRule|yieldFactor|yield_factor|status_derivation|statusLabel/, { except: ['src/database/migrations/'] })).toEqual([]);
  expect(RULE_KINDS).toEqual(['coding_default', 'rca_trigger_hint']);
});
// plant-flow DTO spec (review focus 5)
it('a route body with yieldFactor is 400 naming it', async () => {
  expect(await rejectedFields(PlantFlowRouteCreateDto, { ...ROUTE_DRY1_TO_EXTRUDER1, yieldFactor: '1' })).toEqual(['yieldFactor']);   // valid today, so RED fails
});
// config-cleanup-migrations.int-spec.ts
it('DropUnreadPolicyConfig: up removes yield_factor and the two rule kinds (with their versions and runs); down restores the column, its CHECK and the enum values', async () => {
  expect(await columnExists('plant_flow_routes', 'yield_factor')).toBe(false);
  expect(await enumValues('rule_kind')).toEqual(['coding_default', 'rca_trigger_hint']);
  await revertThrough(harness, 'DropUnreadPolicyConfig1795300100000');
  expect(await columnExists('plant_flow_routes', 'yield_factor')).toBe(true);
  expect(await constraintExists('plant_flow_routes', 'CHK_plant_flow_routes_yield')).toBe(true);
  expect(await enumValues('rule_kind')).toEqual(['coding_default', 'status_derivation', 'rca_trigger_hint', 'validation']);
  const ruleId = await insertRuleWithVersionAndRun('validation');                    // the RESTRICT FKs must not stop up
  await harness.runMigrations();
  expect(await rowCount('rules', ruleId)).toBe(0);
});
```

Frontend: the rule form offers only "Coding default" and "RCA trigger hint"; the flow-route table has no "Yield" column.

- [ ] **Step 2: Run** `npx jest src/periods/engine-policy-bodies.spec.ts src/policies/config-cleanup-hygiene.spec.ts --selectProjects unit` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.**
  - `npx jest src/periods src/rules src/v2/rules src/plant-model src/v2/plant-model src/v2/approvals src/policies --selectProjects unit` → PASS.
  - `npx jest test/fixtures/policies.spec.ts --selectProjects fixtures` → PASS.
  - `npm run test:int -- test/integration/config-cleanup-migrations.int-spec.ts test/integration/migrations.int-spec.ts test/integration/declarative-rules.int-spec.ts` plus the plant-flow int-spec(s) → PASS.
  - Vitest `src/features/codes-admin/ src/features/master-data/` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; payload-contract test → PASS.
- [ ] **Step 6: Commit** `git commit -m "chore(foundation/p6): delete unread OEE fields, unapplied rule kinds and route yield (6.4a, C07) — contract change"`.

### Task 6.4b: Delete loss category definitions and failure code groups (C07, decision 22)

**Files:**
- Delete: `src/code-library/loss-category-def.entity.ts`, `src/code-library/failure-code-group.entity.ts`, their v2 controllers (`grep -rln "loss-category-defs\|failure-code-groups" src/v2`) and descriptor entries (`code-library` descriptors `:78-90`)
- Modify:
  - `src/accounting/entities/loss-line.entity.ts:171-172`: `lossCategoryDefId` removed.
  - The code-library module registrations.
  - `code_library_kind` users that list `loss_category` / `failure` (`src/code-library/code-version.entity.ts:22-27` and readers).
  - `src/v2/approvals/approval-catalog.ts`: only if it lists these libraries.
  - Frontend: `src/features/codes-admin/model/code-fields.ts:24-25`, `code-create-dialog.tsx:67`, tests.
  - `scripts/demo-showcase/seed-codes.ts:128-143`.
  - `src/features/equipment-setup/setup-steps.ts` (codes step text): "loss categories" removed.
- Create: `src/database/migrations/1795300200000-DropLossCategoryAndFailureGroups.ts`
  - `up`:
    - delete `code_versions` rows of libraries `loss_category` and `failure`, after confirming in 6.0 that `failure` versions belong to failure code groups and not to the failure dictionary;
    - rebuild `code_library_kind` without those two values;
    - drop `loss_lines.loss_category_def_id`;
    - drop the self-FKs, indexes and tables `loss_category_defs` and `failure_code_groups` (with enum `failure_code_group_kind`).
  - `down`: recreate both tables with their FKs and `parent_id` indexes exactly as `1791756800000-HierarchyMappingAndCodeLibraries.ts:93-117,238,241` and `1794242000000-FkIndexes.ts:11-12`, the enum values and the nullable column.
- Modify (tests): `test/integration/config-cleanup-migrations.int-spec.ts` (case), `test/integration/code-libraries.int-spec.ts`, `src/policies/config-cleanup-hygiene.spec.ts` (case)
- Modify (tests): `test/integration/route-guard-coverage.int-spec.ts:85-110`: libraries 5 → 3 (`toHaveLength(3)`), shared routes 35 → 21, drop `'GET /failure-code-groups/:id/versions'` from the expected paths.
- Modify or delete (tests): `test/integration/failure-and-loss-libraries.int-spec.ts`: remove the cases of the two deleted libraries; delete the file if nothing remains.
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

- [ ] **Step 1: Write the failing tests**

```ts
it('loss category definitions and failure code groups are gone from code and routes', async () => {
  expect(grepSources(/LossCategoryDef|FailureCodeGroup|loss_category_def|failure_code_group|loss-category-defs|failure-code-groups/, { except: ['src/database/migrations/', 'src/database/legacy/'] })).toEqual([]);
});
it('GET /v2/loss-category-defs and /v2/failure-code-groups are 404; reason codes still list', async () => {
  await env.get('loss-category-defs', admin).expect(404);
  await env.get('failure-code-groups', admin).expect(404);
  await env.get('reason-codes', admin).expect(200);
});
it('DropLossCategoryAndFailureGroups: down recreates both tables, their FKs and loss_lines.loss_category_def_id', async () => {
  const state = async () => [await tableExists('loss_category_defs'), await tableExists('failure_code_groups'), await columnExists('loss_lines', 'loss_category_def_id')];
  expect(await state()).toEqual([false, false, false]);
  await revertThrough(harness, 'DropLossCategoryAndFailureGroups1795300200000');
  expect(await state()).toEqual([true, true, true]);
  expect(await constraintExists('loss_category_defs', 'FK_4e8e4ce35034eb1201676740eeb')).toBe(true);   // self-FKs, 1791756800000:238,241
  expect(await constraintExists('failure_code_groups', 'FK_2a89de98b2b8da866bdeb4ae537')).toBe(true);
  expect(await enumValues('code_library_kind')).toEqual(expect.arrayContaining(['loss_category', 'failure']));
  await harness.runMigrations();
});
```

- [ ] **Step 2: Run** `npx jest src/policies/config-cleanup-hygiene.spec.ts --selectProjects unit` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.**
  - `npx jest src/code-library src/v2/code-libraries src/accounting src/v2/approvals src/policies --selectProjects unit` → PASS.
  - `npm run test:int -- test/integration/config-cleanup-migrations.int-spec.ts test/integration/code-libraries.int-spec.ts test/integration/migrations.int-spec.ts test/integration/approved-ledger.int-spec.ts`, then `route-guard-coverage.int-spec.ts`, `failure-and-loss-libraries.int-spec.ts` (if kept), `failure-dictionary.int-spec.ts` and `failure-detail.int-spec.ts` (the dictionary is untouched) → PASS.
  - Vitest `src/features/codes-admin/ src/features/equipment-setup/` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** `git commit -m "chore(foundation/p6): delete loss category definitions and failure code groups (6.4b, C07) — contract change"`.

### Task 6.4c: Delete unit and product legacy fields; unit of measure and rates have one owner (C07, K7)

**Files:**
- Modify:
  - `src/unit/unit.entity.ts:30-54` (`capacity`, `idealCycleTime`, `unitOfMeasure`)
  - v1 `src/unit/dto/create-unit.dto.ts:29,34,39`, `update-unit.dto.ts:33,38,43` (`capacity`, `unitOfMeasure`, `idealCycleTime`)
  - `src/v2/units/unit-v2.dto.ts:55,60-80,121,127-138` (`unitOfMeasure`, `capacity`, `idealCycleTimeSeconds`), `unit-v2.view.ts:19-23,39-41`, unit commands `:59-61,92-93`
  - `src/product/product.entity.ts:28-41` (`unitOfMeasure` → column `uom`, `standardCost` → column `standard_rate`)
  - v1 `src/product/dto/create-product.dto.ts:25,35` (`unitOfMeasure`, `standardCost`) and its spec `create-product.dto.spec.ts` where it covers them
  - `src/v2/products/product-v2.dto.ts:38,56` (`uom`, `legacyStandardCost`), `product-v2.view.ts:17,23,37,42`, commands `products-v2-commands.service.ts:146-151`
  - Backend list is authoritative: `grep -rln "idealCycleTime\|legacyStandardCost\|unitOfMeasure\|standardCost" src` (non-migration), plus the `uom` / `capacity` hits under `src/v2/products`, `src/v2/units`, `src/product`, `src/unit`.
- Modify: `src/uncertainty/tolerance-in-force.service.ts:105-110`. The unit shown is the distinct `quantity_uom` of the unit's approved production profiles in force at `at`: one value → it; none or several → `null`, which the view words "unit of measure not set".
- Modify (frontend; the DTO and its payload change in this task):
  - the form models that build the payloads: `src/features/master-data/units/unit-form-model.ts` (`unitOfMeasure`, `capacity`, `idealCycleTimeSeconds`) and `products/product-form-model.ts` (`uom`)
  - `src/features/master-data/units/unit-form.tsx:41,53,57`, `unit-columns.tsx:52`
  - `products/product-form.tsx:48,56`, `product-form-parts.tsx:61`, `product-columns.tsx:26`, `product-detail-page.tsx`
  - `src/features/master-data/api/master-data-types.ts`
  - Frontend list is authoritative: `grep -rln "unitOfMeasure\|idealCycleTimeSeconds\|legacyStandardCost" src --include=*.ts --include=*.tsx` (minus the regenerated `schema.d.ts`), plus the product `uom` and unit `capacity` hits under `src/features/master-data`.
  - `src/features/equipment-setup/setup-steps.ts` products text: "Create the product grades with their code and name; the quantity unit is set on each profile and used by output signals and valuation rates."
  - their tests; `src/api/v2/payload-contract.test.ts`
- Modify (seeders, not run): `scripts/demo-showcase/seed-master-data.ts:44-63,151`, `scripts/marun-train/train-catalog.ts:162`, `scripts/marun-train/step-master-data.ts:78`, `db/seed/reference/R010*`, `R040*`
- Create: `src/database/migrations/1795300300000-DropUnitProductLegacyFields.ts`
  - `up`: drop the five columns.
  - `down`: re-add them with the Baseline types (`1791411016572-Baseline.ts:19,109`): `capacity numeric(15,4)`, `ideal_cycle_time numeric(10,2)`, `unit_of_measure varchar(50)`, `uom varchar(50)`, `standard_rate numeric(15,4)`, all nullable.
- Modify (tests): `test/integration/config-cleanup-migrations.int-spec.ts`, the units / products int-specs, the tolerance-in-force spec, `src/policies/config-cleanup-hygiene.spec.ts`
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

- [ ] **Step 1: Write the failing tests**

```ts
// review focus 5
it('a unit body with capacity, and a product body with uom, is 400 naming the field (values valid today, so RED fails)', async () => {
  expect(await rejectedFields(UnitCreateV2Dto, { code: 'Extruder1', name: 'HDPE Extruder 1', capacity: '28' })).toEqual(['capacity']);
  expect(await rejectedFields(ProductCreateV2Dto, { code: 'HD5502', name: 'HD5502', uom: 't' })).toEqual(['uom']);
});
it('the tolerance unit of Extruder1 comes from its approved HD5502 profile (t), not from the unit record', async () => {
  expect((await toleranceInForce(extruder1)).unitOfMeasure).toBe('t');
  await approveProfile(extruder1, { product: 'HD5218', quantityUom: 'kg' });
  expect((await toleranceInForce(extruder1)).unitOfMeasure).toBeNull();   // several units in force → not set
});
it('no unit or product legacy field remains', () => {
  expect(grepSources(/idealCycleTime|ideal_cycle_time|legacyStandardCost|standard_rate|\bstandardCost\b/, { except: ['src/database/migrations/'] })).toEqual([]);
});
```

Frontend: the unit form has no "Capacity", "Ideal cycle time" or "Unit of measure" field, and the product form has no "Unit of measure" or "Standard cost".

- [ ] **Step 2: Run** the DTO spec and hygiene spec → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.**
  - `npx jest src/unit src/product src/v2/units src/v2/products src/uncertainty src/policies --selectProjects unit` → PASS.
  - `npm run test:int -- test/integration/config-cleanup-migrations.int-spec.ts test/integration/migrations.int-spec.ts` plus the units, products and tolerance int-specs → PASS.
  - Vitest `src/features/master-data/ src/features/equipment-setup/ src/features/measurement-uncertainty/` → PASS.
  - Root `npm run typecheck`.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; payload-contract test → PASS.
- [ ] **Step 6: Commit** `git commit -m "chore(foundation/p6): unit and product legacy fields deleted; UoM and rates owned by profiles (6.4c, C07, K7) — contract change"`.

### Task 6.4d: Delete `oee_codes` and `cadenceSeconds` (C07) — after P3 and P4 4.1 have merged

**Precondition:**
- `git log --oneline fix/foundation | grep "(3.11)"` prints the P3 exit commit.
- `git log --oneline fix/foundation | grep "(4.1, I10)"` prints P4 Task 4.1 (it adds two columns and an index to `production-event.entity.ts`, which P3 3.3 / 3.5 also edit).
- Rebase onto `fix/foundation`, then regenerate the generated files.
- Task 6.0's STOP condition (b) has been answered by the controller.

**Files:**
- The list is `grep -rln "oeeCode\|OEECode\|oee_code\|oee-codes\|cadenceSeconds\|cadence_seconds" src test scripts` (non-migration). Today it includes:
  - `src/oee-code/oee-code.entity.ts` (delete);
  - `src/v2/code-libraries/oee-codes-v2.controller.ts` (delete);
  - the production-event entity, DTO and service: `production-event.entity.ts:154,305-310`, `dto/create-production-event.dto.ts:41`, `production-event.service.ts:26`;
  - `revisions/event-coding.entity.ts:38,61-62,80-84`, `revisions/event-facts.ts:22,32,95`, `revisions/revision-store.ts:145-148`;
  - `src/domain/events/coding-verification.ts:14`, `stop-reconciliation.ts:12`, `src/event-operations/merge-command.ts:29`;
  - the resolver at its P3 path (`src/intake/events/master-data-code-resolver.service.ts`);
  - `src/attribute-mapping/attribute-rules.ts:36`, `event-field-catalog.ts:15,106-124` (behind P3's flag, deleted in P8; remove the field now);
  - `src/periods/policy-bodies.ts` (`cadenceSeconds`, `:32,126-127`) with `src/domain/actuals/period/period-actuals.types.ts:40`;
  - `src/signals/entities/signal.entity.ts:168-169`, `signals.service.ts:171`, `src/v2/signals/signal-v2.dto.ts:146`, `signal-v2.view.ts:23,52`;
  - `src/code-library/code-library.descriptors.ts`, `src/stop-events/reconcilable-stops.loader.ts`, `src/v2/production-events/production-event-history.view.ts`.
- Modify:
  - `contracts/policies/source_authority.schema.json:26,61` (`cadenceSeconds` out of `required`, `deprecated`), `contracts/policies/defaults/source_authority.default.json:16`
  - `db/seed/reference/R060__connections_signals.sql`: only the dropped `signals.cadence_seconds` column (a column, not a body). `R050` bodies keep `cadenceSeconds` (D-P6-6, N03).
- Modify (frontend; the list is `grep -rln "oeeCode\|OeeCode\|oee-codes\|cadenceSeconds" src --include=*.ts --include=*.tsx` minus the regenerated `schema.d.ts`). Today:
  - `src/api/v2/queries/reference-data.ts`, `src/api/v2/types/events.ts`, `src/api/v2/types/codes-admin.ts`
  - `src/features/codes-admin/model/code-fields.ts:23,29`, `src/features/ux-kit/labels/event-labels.ts:171`, `src/features/ux-kit/labels/admin-labels.ts`
  - `src/features/event-hub/model/source-facts.ts:59`, `src/features/event-hub/stop-links/stop-links-text.ts`, `src/features/event-hub/page30-fixtures.ts`
  - `src/features/integration-console/signals/signal-form-fields.tsx:101`, `model/signal-form.ts:21,57,92`
  - `src/features/equipment-setup/setup-steps.ts` codes text ("OEE defaults" removed)
  - tests; payload-contract test
- Modify (tests): `test/integration/route-guard-coverage.int-spec.ts:85-110`: libraries 3 → 2 (`toHaveLength(2)`), shared routes 21 → 14, drop `'PUT /oee-codes/:id'` from the expected paths.
- Modify (seeders): `scripts/demo-showcase/seed-codes.ts:136`, `scripts/demo-mqtt/seed-codes.ts:78`, `scripts/demo-showcase/seed-hdpe-telemetry.ts:53`, `scripts/marun-train/train-catalog-setup.ts:119`
- Create: `src/database/migrations/1795300400000-DropOeeCodesAndCadence.ts`
  - `up`:
    - drop index `IDX_production_events_oee_code`, the FK `FK_165571c3016f2aae50852324396` and `production_events.oee_code_id`;
    - drop `event_coding.oee_code_id`, `oee_code_version_id` and its index `IDX_event_coding_oee_code_version_id` with its FK;
    - delete `code_versions` of library `oee` and remove the enum value;
    - drop table `oee_codes`;
    - drop `signals.cadence_seconds`.
  - `down`: recreate each with its original definition (`1791411016572-Baseline.ts:61,712`, `1791756800000-HierarchyMappingAndCodeLibraries.ts:185-191,221,250` (FK `FK_4e8136c698ead2d487411c64e4c` on `event_coding.oee_code_version_id`), `1791670400000-EventRevisions.ts:172` (`event_coding.oee_code_id`), `1794242000000-FkIndexes.ts:7` (index on `oee_code_version_id`), `1793909000000-ProductionEventsForeignKeyIndexes.ts:18`, `1792102400000-SignalsAndSamples.ts:94`).
- Modify (tests): `src/periods/policy-bodies.spec.ts`, `test/integration/config-cleanup-migrations.int-spec.ts`, `src/policies/config-cleanup-hygiene.spec.ts`, every spec in the grep list

- [ ] **Step 1: Write the failing tests**

```ts
// policy-bodies.spec.ts (review focus 3)
it('a stored source-authority body with cadenceSeconds parses and the field is gone', () => {
  const parsed = parseSourceAuthority({ ...SOURCE_AUTHORITY_DEFAULT, cadenceSeconds: 60 });
  expect(parsed).not.toHaveProperty('cadenceSeconds');
  expect(parsed.primarySource).toBe('mqtt');
});
// signal DTO spec (review focus 5)
it('a signal body with cadenceSeconds is 400 naming it', async () => {
  expect(await rejectedFields(SignalCreateV2Dto, { ...EXT1_RATE_SIGNAL, cadenceSeconds: 1 })).toEqual(['cadenceSeconds']);
});
// hygiene
it('no OEE code or cadence field remains', () => {
  expect(grepSources(/oeeCode|OEECode|oee_code|oee-codes|cadenceSeconds|cadence_seconds/, { except: ['src/database/migrations/', 'src/database/legacy/'] })).toEqual([]);
});
// config-cleanup-migrations.int-spec.ts
it('DropOeeCodesAndCadence: down restores oee_codes, both event columns with FK and index, and signals.cadence_seconds', async () => {
  await revertThrough(harness, 'DropOeeCodesAndCadence1795300400000');
  expect(await tableExists('oee_codes')).toBe(true);
  expect([await columnExists('production_events', 'oee_code_id'), await columnExists('event_coding', 'oee_code_id'),
          await columnExists('event_coding', 'oee_code_version_id'), await columnExists('signals', 'cadence_seconds')]).toEqual([true, true, true, true]);
  expect(await constraintExists('production_events', 'FK_165571c3016f2aae50852324396')).toBe(true);
  expect(await constraintExists('event_coding', 'FK_4e8136c698ead2d487411c64e4c')).toBe(true);
  expect(await indexExists('IDX_production_events_oee_code')).toBe(true);
  expect(await enumValues('code_library_kind')).toContain('oee');
  await harness.runMigrations();
  expect(await tableExists('oee_codes')).toBe(false);
});
// event-facts.spec.ts (event coding)
it('coding stores reason and impact, no OEE code; an old revision whose JSON holds oeeCodeId still reads', () => {
  expect(CODING_FIELDS).not.toContain('oeeCodeId');
  const stored = { reasonCodeId: REASON_ID, impactCodeId: IMPACT_ID, oeeCodeId: LEGACY_OEE_ID };     // a revision written before 6.4d
  expect(normalizeFacts(stored, CODING_FIELDS)).toEqual(expect.objectContaining({ reasonCodeId: REASON_ID, impactCodeId: IMPACT_ID }));
  expect(normalizeFacts(stored, CODING_FIELDS)).not.toHaveProperty('oeeCodeId');
});
```

- [ ] **Step 2: Run** `npx jest src/periods/policy-bodies.spec.ts src/policies --selectProjects unit` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.**
  - `npx jest src/production-event src/domain/events src/event-operations src/intake src/attribute-mapping src/periods src/signals src/v2/signals src/v2/code-libraries src/policies --selectProjects unit` → PASS.
  - `npm run test:int -- test/integration/config-cleanup-migrations.int-spec.ts test/integration/migrations.int-spec.ts test/integration/route-guard-coverage.int-spec.ts`, then the event-coding, `event-operations`, `signals*`, `mqtt-*` and `code-libraries` int-specs in chunks → PASS.
  - Vitest `src/features/codes-admin/ src/features/integration-console/ src/features/event-hub/` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; payload-contract test → PASS.
- [ ] **Step 6: Commit** `git commit -m "chore(foundation/p6): delete OEE codes (OEE class owned by the reason default) and unread cadence settings (6.4d, C07) — contract change"`.

### Task 6.5: Impact code becomes "cost code"; cost per hour only in valuation rates (decision 23)

**Files:**
- Modify:
  - `src/impact-code/impact-code.entity.ts:29-48`: `costPerUnit`, `costPerHour`, `costBasis` removed.
  - The code DTO / view: `code-v2.dto.ts:105`, `code-view.ts:80`.
  - `src/auth/money/money-redaction.ts:29`: `costPerHour` removed.
  - The code-mapping-rule kind list: `code-mapping-rule.entity.ts` enum, `src/code-library/code-library-kind.ts:24`, `src/v2/code-libraries/code-mapping-rule-v2.dto.ts:31`, and its two uses in `src/code-library/code-mapping-rule.service.ts:184,245`. `impact_to_valuation` is removed.
  - `src/code-library/code-library.descriptors.ts:21,68`: `costPerHour` out of the impact descriptor (type and `extraFields`).
  - Backend list is authoritative: `grep -rln "costPerHour\|costPerUnit\|costBasis\|impact_to_valuation" src` (non-migration, outside the valuation-rate paths the hygiene test excepts).
  - Every OpenAPI summary / description, approval label and audit label that says "impact code": `grep -rni "impact code" src`.
  - `src/v2/impact-codes` controller tag "Cost codes".
- Modify (frontend):
  - every non-test hit of `grep -rli "impact code" src` (26 files today): the words become "Cost code" / "cost code".
  - `src/features/codes-admin/codes/valuation-link.tsx:23-27`: "Cost per hour is set as a valuation rate on the profile", with a link to the profile's valuation rates.
  - Cost fields removed (the DTO and its payload change in this task): `codes/code-editor.tsx`, `codes/code-editor-parts.tsx:51`, `codes/code-facts.tsx`, `codes/code-flat-table.tsx:35`, `model/code-fields.ts`, `model/version-diff.ts` (under `src/features/codes-admin/`), and `src/api/v2/types/codes-admin.ts`. The list is authoritative: `grep -rln "costPerHour\|impact_to_valuation" src --include=*.ts --include=*.tsx` minus the regenerated `schema.d.ts`.
  - tests; payload-contract test
- Create: `src/database/migrations/1795300500000-CostCodeCostColumns.ts`
  - `up`: drop the three columns. Delete `code_mapping_rules` rows of kind `impact_to_valuation` and rebuild `code_mapping_rule_kind` without it.
  - `down`: re-add the columns with their Baseline types (`numeric(15,4)`, `numeric(15,4)`, `varchar(20)`, nullable) and the enum value.
- Create: `src/features/ux-kit/config-cleanup-hygiene.test.ts` (frontend; uses P1's `offenders`)
- Modify (tests): `test/integration/money-redaction.int-spec.ts` (`costPerHour` cases only), `test/integration/config-cleanup-migrations.int-spec.ts`, `src/policies/config-cleanup-hygiene.spec.ts`
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

- [ ] **Step 1: Write the failing tests**

```ts
// backend hygiene
it('cost per hour lives only in valuation rates', () => {
  expect(grepSources(/costPerHour|cost_per_hour|costPerUnit|cost_per_unit|costBasis|cost_basis|impact_to_valuation/, { except: ['src/database/migrations/', 'src/profiles/', 'src/valuation/', 'src/domain/valuation/', 'src/v2/profiles/', 'src/v2/valuation/'] })).toEqual([]);
});
// code DTO spec (review focus 5)
it('a cost-code body with costPerHour is 400 naming it', async () => {
  expect(await rejectedFields(CodeCreateV2Dto, { code: 'MECH', name: 'Mechanical', costPerHour: '4200' })).toEqual(['costPerHour']);   // valid today (IsDecimal), so RED fails
});
// frontend config-cleanup-hygiene.test.ts
it('the UI says cost code, never impact code', () => {
  expect(offenders([/./])).toContain('src/main.tsx');
  expect(offenders([/[Ii]mpact code/])).toEqual([]);
});
```

The valuation fixtures stay unchanged: `npx jest test/fixtures/valuation.spec.ts test/fixtures/valuation-economic.spec.ts --selectProjects fixtures` → PASS with no edit.

- [ ] **Step 2: Run** the hygiene specs → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.**
  - `npx jest src/impact-code src/code-library src/v2/code-libraries src/auth src/policies --selectProjects unit` → PASS.
  - The valuation fixtures → PASS.
  - `npm run test:int -- test/integration/money-redaction.int-spec.ts test/integration/config-cleanup-migrations.int-spec.ts test/integration/code-libraries.int-spec.ts test/integration/migrations.int-spec.ts` → PASS.
  - Vitest `src/features/codes-admin/ src/features/ux-kit/` and every folder the word change touched → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** `git commit -m "feat(foundation/p6): impact code renamed cost code; cost per hour only in valuation rates (6.5, decision 23) — contract change"`.

### Task 6.6: Reminder timings per plant; concurrent products per unit (C08, decision 26)

**Files:**
- Create: `src/domain/notifications/work-reminder-policy.ts`:
  - `WorkReminderPolicy { dueLeadDays; overdueEscalateDays; uncodedAgeHours; uncodedEscalateHours; longStopHours; longStopEscalateHours }`, all positive integers;
  - `WORK_REMINDER_DEFAULT = { 2, 7, 4, 24, 2, 8 }`, today's `NOTIFY_*` defaults;
  - `parseWorkReminderPolicy(body: unknown): WorkReminderPolicy`, which refuses escalate ≤ age with a `WorkflowPolicyError` (`checkedBody` maps it to 422 `INVALID_POLICY`, 6.1a).
- Modify: `src/database/policy-kind-enum.ts`: new `addPolicyKind(queryRunner: QueryRunner, kind: string): Promise<void>`, the mirror of `dropPolicyKind`: drop the dependent indexes (`IDX_approval_inbox_accounting_policies`, through `dropDependentIndexes`), `IDX_accounting_policies_lookup` and `UQ_accounting_policies_kind_scope_version`; rename the type to `accounting_policy_kind_old`; `CREATE TYPE "accounting_policy_kind"` with the current labels (from `pg_enum`, in order) plus `kind`; `ALTER COLUMN "policy_kind" … USING "policy_kind"::text::…`; drop the old type; recreate the index, the unique constraint and the dependent indexes. Fix the file's doc comment (`up` no longer uses `ADD VALUE`).
- Create: `src/database/migrations/1795300600000-WorkReminderPolicy.ts`, one migration (F03):
  - `up`: `addPolicyKind(queryRunner, 'work_reminders')` (a type created in this transaction may use its new value at once), then one approved v1 per existing tenant with `WORK_REMINDER_DEFAULT` as a JSON literal, `effective_from now()`, `approved_by` NULL, note "Carried over from the deployment defaults (NOTIFY_*), owner decision 26". These are today's timings, so no reminder changes (owner N2; 6.0 STOP (d) confirms no deployment override). Then one "System (migration)" history entry per row, shaped as D-P6-4 describes: `audit_log` with `actor_id` NULL, `service` `'migration'`, action `policy.work_reminders.approved` and `detail.migration` `'WorkReminderPolicy1795300600000'`. `policy_signoff` lists its rows.
  - `down`: delete those history entries under the retention cutoff (`removeCaseRepair` pattern, `src/database/case-repair-history.ts:64-87`), then the rows with that note, then `dropPolicyKind(queryRunner, 'work_reminders')`.
  - Never `ADD VALUE` here: on a database whose enum was committed earlier (dev `proact`, the VM, the 6.8 snapshot booted with `DB_MIGRATIONS_RUN=true`) the insert in the same transaction fails with "unsafe use of new value"; a fresh test database hides it. `1795300700000` stays unused.
- Modify:
  - `src/periods/entities/accounting-policy.entity.ts:4-17` (`POLICY_KINDS` + `work_reminders`)
  - `src/policies/plant-policy-kinds.ts`: kind `work_reminders`, label "Work reminders", scope `plant`, roles per D-P6-1, href `/admin?tab=settings#plant-rule-work_reminders`.
  - `src/policies/plant-policy-seeds.ts`: plus a draft.
  - `src/close/workflow-policies.service.ts`: `reminders(manager, tenantId, at): Promise<PolicyInForce<WorkReminderPolicy>>`, throwing `POLICY_NOT_APPROVED` like the others.
  - `src/notifications/work-reminder-notifier.ts:25-39`: `notify(tenantId, asOf)` reads `reminders(...)`. On `POLICY_NOT_APPROVED` it skips the tenant with one `debug` log; the lookback comes from `appConfig().NOTIFY_LOOKBACK_DAYS`.
  - `src/notifications/downtime-alerts.ts:8,82,95-98,158-161`: takes `WorkReminderPolicy & { lookbackDays: number }`.
- Delete: `src/notifications/work-reminder-config.ts`
- Modify (config):
  - `src/config/schema/jobs.config.ts`: `NOTIFY_LOOKBACK_DAYS=62`, `@EnvInt() @IsInt() @Min(1)`.
  - `.env.example`: Application section, `# NOTIFY_LOOKBACK_DAYS=62` with one comment line.
  - `docker-compose.yml` `x-backend-env`: `NOTIFY_LOOKBACK_DAYS: ${NOTIFY_LOOKBACK_DAYS:-}`.
  - `src/config/legacy-env-readers.ts`: remove the two P6 entries.
- Modify (concurrency):
  - `src/domain/plans/slice-assignment.ts:27,30-62`: `validateSlices(slices, capacityModels: ReadonlyMap<string, CapacityModel>)`. `independent` needs every slice product's model to be `independent_streams`, and `shared` needs `shared_capacity`. Otherwise it fails with `CONCURRENT_PRODUCTS_DISABLED` (code kept; message "the unit's approved profile for <productId> is <model>; concurrent products need independent_streams / shared_capacity").
  - `src/domain/plans/plan.types.ts:30,113`: `capacityModels` replaces `concurrentProductsEnabled`.
  - `src/domain/plans/period-generator.ts:28`
  - `src/plans/plan-inputs.loader.ts`: a new `capacityModels(tenantId, unitId, slices, window): Promise<Map<string, CapacityModel>>` from the approved profiles it already loads for rates.
  - `src/plans/plan-period-generator.service.ts:20-23,61`: `concurrentProductsEnabled()` deleted.
  - Docs and descriptions that name `CONCURRENT_PRODUCTS` (the hygiene regex hits them): `src/profiles/entities/production-profile.entity.ts:39,128`, `src/domain/plans/plan.types.ts:30`, `slice-assignment.ts:27,53`, and the OpenAPI descriptions `src/v2/plans/plan-v2.dto.ts:122`, `src/v2/profiles/profile-v2.dto.ts:70` (reworded to "need the unit's approved profile capacity model"; Step 5 regenerates). Repo-root `deploy/analysis/env-vars.md:77,79`: `CONCURRENT_PRODUCTS` marked removed (per unit, from profiles) and the six `NOTIFY_*` timings marked moved to the `work_reminders` plant rule; `NOTIFY_LOOKBACK_DAYS` stays.
- Modify (roles): `src/policies/plant-policy-roles.ts`: `WORK_REMINDER_WRITERS = ['TenantAdmin', 'manager_approver']`, `WORK_REMINDER_APPROVERS = ['manager_approver']` (D-P6-1).
- Modify (frontend):
  - `src/features/plant-policies/fields/work-reminder-fields.tsx` (new), `model/policy-kinds.ts` (kind), `plant-rules-section.test.tsx` (seventh card)
  - `src/features/auth/server-role-sets.ts` and `server-role-sets.test.ts`: mirror `WORK_REMINDER_WRITERS` / `WORK_REMINDER_APPROVERS`.
  - `src/features/ux-kit/errors/messages-accounting.ts:16`: wording "Only one product can run at a time on this unit: its production profile is single-stream"
  - `src/features/approvals/approval-kinds.ts`
- Create: `src/v2/plant-policies/work-reminder-policies-v2.controller.ts` + DTO (`POST /v2/work-reminder-policies`), `test/integration/work-reminder-plant-settings.int-spec.ts`
- Modify (tests): `src/policies/plant-policy-kinds.spec.ts` (seven kinds), `test/integration/policy-seeding.int-spec.ts` (the new-plant draft list gains `work_reminders`), `test/integration/config-cleanup-migrations.int-spec.ts` (the two-step migration case below), `src/policies/policy-body-check.spec.ts` (escalate ≤ age → 422), `src/domain/plans/period-generator.spec.ts:233-238`, `test/integration/work-reminder-notifications.int-spec.ts:199,290`, `work-item-resolution.int-spec.ts:147,274`, `work-item-role-lost.int-spec.ts:86,139` (the worlds approve a reminders version), `test/integration/plans-generation.int-spec.ts`, `src/config/env-example.spec.ts` (already covers new keys), `test/fixtures/policies/hdpe-plant-rules.ts` (`HDPE_REMINDERS`)
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces:
  - `WorkReminderPolicy`, `WORK_REMINDER_DEFAULT`, `parseWorkReminderPolicy`
  - `WorkflowPoliciesService.reminders(manager: EntityManager, tenantId: string, at: Date): Promise<PolicyInForce<WorkReminderPolicy>>`
  - `validateSlices(slices: readonly SliceInput[], capacityModels: ReadonlyMap<string, CapacityModel>): SliceStream`
  - `PlanInputsLoader.capacityModels(tenantId: string, unitId: string, slices: readonly PlanProductSlice[], window: { from: Date; to: Date }): Promise<Map<string, CapacityModel>>`

- [ ] **Step 1: Write the failing tests**

```ts
// work-reminder-plant-settings.int-spec.ts — plants A (HDPE-TRAIN) and B; each has an Extruder1 open unplanned stop started 2 h 30 min before asOf
it('two plants with different long-stop hours: A (2 h) is reminded, B (3 h) is not yet', async () => {
  await approveDraft('work-reminder-policies', WORK_REMINDER_DEFAULT, { tenant: plantA, by: rezaA, approver: adminA });
  await approveDraft('work-reminder-policies', HDPE_REMINDERS, { tenant: plantB, by: rezaB, approver: adminB });   // longStopHours 3
  await notifier.notify(plantA, asOf); await notifier.notify(plantB, asOf);
  expect(await notificationKinds(plantA)).toContain('long_stop');
  expect(await notificationKinds(plantB)).not.toContain('long_stop');
});
it('a plant without an approved reminders version gets no reminder and the sweep goes on to the next plant', async () => {
  await job.sweep(asOf);                                                 // sweep(now = new Date()), work-reminder.job.ts:33
  expect(await notificationKinds(plantC)).toEqual([]);
  expect(await notificationKinds(plantA)).toContain('long_stop');        // plant A after C in the sweep order still notified
});
// config-cleanup-migrations.int-spec.ts (F03: an enum committed before the migration runs)
it('WorkReminderPolicy runs on a database whose kind enum was committed earlier; down removes the kind and its rows', async () => {
  await revertThrough(harness, 'WorkReminderPolicy1795300600000');       // now at 1795300500000, committed
  const tenantId = await insertTenant('HDPE-REM');
  await harness.runMigrations();                                         // the rest in one transaction, as on boot
  expect(await enumValues('accounting_policy_kind')).toContain('work_reminders');
  const [seed] = await policyRows(tenantId, 'work_reminders');
  expect(await policyRows(tenantId, 'work_reminders')).toEqual([expect.objectContaining({ version: 1, approved_by: null, notes: REMINDER_SEED_NOTE, body: WORK_REMINDER_DEFAULT })]);
  expect(await historyOf(seed.id)).toEqual([expect.objectContaining({ actor_id: null, service: 'migration', action: 'policy.work_reminders.approved',
    detail: expect.objectContaining({ migration: 'WorkReminderPolicy1795300600000' }) })]);   // N2: "System (migration)"
  await revertThrough(harness, 'WorkReminderPolicy1795300600000');
  expect(await enumValues('accounting_policy_kind')).not.toContain('work_reminders');
  expect(await historyOf(seed.id)).toEqual([]);
  await harness.runMigrations();
});
// policy-body-check.spec.ts (F04)
it('a reminders body whose escalation comes before its age is 422 INVALID_POLICY', () => {
  expect(() => checkedBody('work_reminders', { ...WORK_REMINDER_DEFAULT, longStopEscalateHours: 1 }))   // long stop at 2 h
    .toThrow(expect.objectContaining({ response: expect.objectContaining({ code: 'INVALID_POLICY' }) }));
});
// period-generator.spec.ts (replaces the flag test at :233)
it('independent HD5502 + HD5218 slices are refused on a single-stream unit and accepted on an independent-streams unit', () => {
  const slices = [slice('p-hd5502', 'independent'), slice('p-hd5218', 'independent')];
  expect(() => validateSlices(slices, new Map([['p-hd5502', 'single_stream'], ['p-hd5218', 'single_stream']]))).toThrow(expect.objectContaining({ code: 'CONCURRENT_PRODUCTS_DISABLED' }));
  expect(validateSlices(slices, new Map([['p-hd5502', 'independent_streams'], ['p-hd5218', 'independent_streams']]))).toBe('independent');
  expect(() => validateSlices([slice('p-hd5502', 'shared'), slice('p-hd5218', 'shared')], new Map([['p-hd5502', 'independent_streams'], ['p-hd5218', 'independent_streams']]))).toThrow();
});
// config hygiene (P0 spec stays green and the allowlist shrinks)
it('no legacy env reader is left for P6', () => {
  expect(Object.keys(LEGACY_ENV_READERS)).not.toContain('src/notifications/work-reminder-config.ts');
  expect(Object.keys(LEGACY_ENV_READERS)).not.toContain('src/plans/plan-period-generator.service.ts');
  expect(grepSources(/NOTIFY_|CONCURRENT_PRODUCTS(?!_)/, { except: ['src/config/'] })).toEqual([]);   // the error code CONCURRENT_PRODUCTS_DISABLED stays
});
```

(The world fixes the tenant ids so plant C sorts before plant A: the job sweeps `ORDER BY t."id"`, `work-reminder.job.ts:35`. `historyOf(id)` reads the `audit_log` rows of `entity_type = 'accounting_policy'` and that id, as in `policy-seeding.int-spec.ts`.)

Frontend: the Plant rules section shows a seventh card, "Work reminders", with "Long stop — after 2 h, escalate after 8 h". sara sees no "New version" there (writers are TenantAdmin and manager_approver).

Interface for P7 (N17): `work_reminders.longStopHours` is the long-stop threshold the reminders use. P7 7.5 ("one stop and one failure definition … used by reminders") consumes or supersedes it.

- [ ] **Step 2: Run** `npx jest src/domain/plans src/domain/notifications src/config src/policies --selectProjects unit` → FAIL.
- [ ] **Step 3: Implement** the backend, the enum helper and migration, config key, `.env.example` and compose, then the frontend.
- [ ] **Step 4: Run tests.**
  - `npx jest src/domain/plans src/plans src/notifications src/domain/notifications src/close src/config src/policies --selectProjects unit` → PASS.
  - `npm run test:int -- test/integration/work-reminder-plant-settings.int-spec.ts test/integration/work-reminder-notifications.int-spec.ts test/integration/work-item-resolution.int-spec.ts test/integration/work-item-role-lost.int-spec.ts`, then `plans-generation.int-spec.ts config-cleanup-migrations.int-spec.ts migrations.int-spec.ts` → PASS.
  - `docker compose config` renders `NOTIFY_LOOKBACK_DAYS` empty for backend and worker.
  - Vitest `src/features/plant-policies src/features/approvals src/features/auth` → PASS (`auth` failures already in the green start excepted).
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p6): reminder timings per plant, concurrent products per unit from its profiles (6.6, C08, decision 26) — contract change"`.

### Task 6.7a: Remove feature flags; keep the plant-access check

**Files:**
- Delete: `src/feature-flags/` (entity, keys, service, module, specs), `src/v2/feature-flags/` (controller, DTO), `test/integration/feature-flags.int-spec.ts`
- Modify:
  - `src/v2/session/session-bootstrap-v2.service.ts:50-90` and its view: the `featureFlags` part removed.
  - `src/v2/v2.module.ts:176-177,265,346`: registrations removed. `src/app.module.ts` only if it registers the flags module (it does not today).
  - `src/v2/openapi-v2.spec.ts:156,471`
  - `test/integration/rca-triggers.int-spec.ts:88,100`, `test/integration/support/rca-world.ts:75`
- Create: `src/database/migrations/1795300800000-DropFeatureFlags.ts`
  - `up`: drop table `feature_flags`.
  - `down`: recreate it exactly as `1792966400000-FeatureFlags.ts:13-19` (structure only, D-P6-6).
- Modify (frontend):
  - delete `src/api/v2/queries/feature-flags.ts`, `src/features/shell/use-menu-flags.ts`, `src/features/ux-kit/labels/feature-labels.ts`
  - `src/api/v2/types/flags.ts`: delete it; move `SiteView` to `src/api/v2/types/sites.ts` and update its importers.
  - `src/api/v2/queries/session-bootstrap.ts`: the `featureFlags` part removed.
  - `src/api/v2/queries/invalidation.ts:26` (delete `feature_flag: ['feature-flags']`), `query-keys.ts:23` (the `'feature-flags'` member of `V2Resource`), `stale-times.ts:19` (its entry); keep both sides at merge.
  - `src/features/v2-foundation/plant-access-guard.tsx:4,20,25`: it reads `useSites().error`, and its doc comment says so.
  - `src/features/shell/app-sidebar.tsx:41`, `src/features/users/components/user-pages-reached.tsx:33`
  - `src/features/auth/navigation-items.ts:239`: `NAVIGATION_FLAGS` and the `flag` item property removed.
  - `src/features/permissions/reachable-modules.ts`
  - `src/features/ux-kit/labels/index.ts`, `labels.test.ts`
  - `src/features/auth/server-role-sets.ts:96-97`: `FLAG_WRITERS` removed; `server-role-sets.test.ts:73-77` too.
  - `src/features/auth/navigation-items.test.ts:88-92` (`FLAGS_ON`)
  - `src/features/shell/app-sidebar.test.tsx`, `responsive-shell.test.tsx` (flag mocks)
  - `src/realtime/realtime-bus.ts:14` (stale comment)
  - Create `src/features/v2-foundation/plant-access-guard.test.tsx`.
- Modify (e2e, not run): `e2e/personas/admin-05-legacy-screens-flags.spec.ts:130-176` (flag tests deleted, the ADM-07 "always v2" cases kept), `e2e/personas/admin-06-cutover-security.spec.ts:93` (the `PUT /v2/feature-flags/...` probe), `e2e/personas/event-hub-v2-ux04.spec.ts:89`
- Modify: `test/integration/support/route-allowlists.ts` only if it names a flags handler (it does not today); `openapi/v2.json`, `src/api/v2/schema.d.ts`

- [ ] **Step 1: Write the failing tests**

```tsx
// plant-access-guard.test.tsx (review focus 4; fetch stubbed with stubV2Fetch / jsonResponse / errorBody of src/test/v2-fetch.ts — the repo has no MSW)
it('a stored foreign plant still gets the refusal and the way home, from the sites query', async () => {
  stubV2Fetch((call) => (call.url.pathname.endsWith('/v2/sites') ? jsonResponse(403, errorBody('TENANT_NOT_ALLOWED', 'not a member')) : undefined));
  renderWithSelection({ tenant: { id: 'other', name: 'Other plant' } }, <PlantAccessGuard><p>page</p></PlantAccessGuard>);
  expect(await screen.findByText('You do not have access to this plant')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Switch to my plant/ })).toBeInTheDocument();
});
it('no feature-flag request is sent on page load', async () => {
  const calls = stubV2Fetch(() => undefined);
  renderShell();                                                         // as app-sidebar.test.tsx renders the shell
  expect(await screen.findByRole('navigation')).toBeInTheDocument();
  expect(calls.filter((call) => call.url.pathname.includes('feature-flags'))).toEqual([]);
});
```

```ts
// backend: route-guard / openapi
it('feature-flag routes are gone and the bootstrap has no featureFlags', async () => {
  await env.get('feature-flags', reza).expect(404);
  expect((await env.get('session/bootstrap', reza).expect(200)).body).not.toHaveProperty('featureFlags');
});
it('no feature-flag code remains', () => {
  expect(grepSources(/FeatureFlag|feature_flags|feature-flags/, { except: ['src/database/migrations/'] })).toEqual([]);
});
```

- [ ] **Step 2: Run** Vitest `src/features/v2-foundation` → FAIL. Run the backend grep spec → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.**
  - `npx jest src/v2/session src/v2/openapi-v2.spec.ts src/policies --selectProjects unit` → PASS.
  - `npm run test:int -- test/integration/rca-triggers.int-spec.ts test/integration/route-guard-coverage.int-spec.ts test/integration/write-access-coverage.int-spec.ts test/integration/migrations.int-spec.ts` → no failure beyond the green start (`write-access-coverage` already fails there).
  - Vitest `src/features/v2-foundation/ src/features/shell/ src/features/auth/ src/features/users/ src/features/permissions/ src/features/ux-kit/ src/api` → no new failure.
  - Root `npm run typecheck`; `npm run lint`.
  - Smoke: `cross-env PORT=4016 npm run start` in the worktree against `proact_p6_test` → `GET /api/health` 200.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** `git commit -m "chore(foundation/p6): remove feature flags; the plant-access check probes the sites query (6.7a) — contract change"`.

### Task 6.7b: Remove v1 display-settings and v1 plant creation; remove the `event-hub-v1` folder

**Files:**
- Modify:
  - `src/tenant/tenant.controller.ts:69-79,103-119`: v1 `POST /tenants` and `PUT /tenants/:id/display-settings` removed. `GET`, `GET :id`, `PUT :id` and `DELETE :id` stay.
  - Delete `src/tenant/dto/update-tenant-display-settings.dto.ts` and `src/tenant/dto/create-tenant.dto.ts` (their only other user is the spec below).
  - `src/tenant/tenant.service.ts:115-119`: `updateDisplaySettings(caller, id, settings: TenantDisplaySettingsInput)`, an interface declared in `tenant.service.ts` with the fields of the deleted DTO. v2 still calls it (`hierarchy-v2.service.ts:205`, with a `PlantDisplaySettingsV2Dto`, which satisfies the interface).
- Modify (tests):
  - `src/tenant/dto/tenant-display-settings.dto.spec.ts:3-5,46`: remove the cases of the two deleted DTOs; keep the `UpdateTenantDto` cases (delete the file if none remain).
  - `test/integration/tenant-display-settings.int-spec.ts:22,45,61,112,118`: moved to v2 `PATCH /v2/tenants/:id/display-settings`, plus one case asserting the v1 route answers 404.
  - `test/integration/v1-admin-access.int-spec.ts:224-300` (`POST /tenants` cases)
  - `test/test-helpers.ts:98`: delete the unused `createTestTenant`.
  - `test/integration/support/route-allowlists.ts`, if it names either handler.
- Modify (frontend tests and e2e, not run): `src/test/integration/master-data.integration.test.ts:26,117`, `e2e/test-utils/api-helpers.ts:199`, `e2e/test-utils/test-fixtures.ts:39`, `e2e/test-utils/finance-world.ts:41`. Each creates plants through `POST /v2/tenants` with the v2 body (`timezone` required; `weekStart: 'saturday', weekendDays: [4, 5]`, P1 1.6) and an `Idempotency-Key` header (`plants-v2.controller.ts:105`).
- Modify (e2e, not run): `e2e/personas/admin-06-cutover-security.spec.ts:67,75`: the operator's `POST /tenants` probe now expects 404 (the route is gone), not 403.
- Move: `src/features/event-hub-v1/select-placeholders.test.ts` → `src/features/ux-kit/select-placeholders.test.ts` (fix its relative paths), then delete `src/features/event-hub-v1/`.

- [ ] **Step 1: Write the failing tests**

```ts
// tenant-display-settings.int-spec.ts
it('v1 display settings and v1 plant creation are gone; v2 does both', async () => {
  await request(app).put(`/api/tenants/${tenantId}/display-settings`).set(auth(admin)).send({ digits: 'latin' }).expect(404);
  await request(app).post('/api/tenants').set(auth(admin)).send({ code: 'HDPE-3', name: 'HDPE 3' }).expect(404);
  await env.patch(`tenants/${tenantId}/display-settings`, { digits: 'latin' }, admin).expect(200);
});
```

Frontend: `select-placeholders.test.ts` passes from its new path. `ls src/features/event-hub-v1` fails (folder gone).

- [ ] **Step 2: Run** `npm run test:int -- test/integration/tenant-display-settings.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.**
  - `npx jest src/tenant --selectProjects unit` → PASS.
  - `npm run test:int -- test/integration/tenant-display-settings.int-spec.ts test/integration/v1-admin-access.int-spec.ts test/integration/route-guard-coverage.int-spec.ts` → PASS.
  - Vitest `src/features/ux-kit/select-placeholders.test.ts` → PASS.
  - Root `npm run typecheck` (includes `e2e/`).
- [ ] **Step 5: Commit** `git commit -m "chore(foundation/p6): remove v1 display settings and v1 plant creation; v1 Event Hub folder gone (6.7b) — contract change"`.

### Task 6.8: Phase 6 exit

**Files:**
- Modify: `docs/foundation/08_PHASE_LOG.md`
- Modify: `docs/foundation/07_BUILD_CHECKLIST.md` (P6 rows):
  - split 6.1 into 6.1a / 6.1b / 6.1c, 6.3 into 6.3a / 6.3b, 6.4 into 6.4a–6.4d and 6.7 into 6.7a / 6.7b;
  - add rows 6.0 and 6.8;
  - note on row 6.2 that self-approval answers 403 `SEPARATION_OF_DUTIES`, not 04's "409", with no SuperAdmin exception for plant rules (D-P6-2, owner N3);
  - tick the boxes with commits.
- Modify: `plans/DECISIONS.md`, adding one entry "2026-11-29 — Phase 6 configuration clean-up: plan decisions D-P6-1…D-P6-9 (owner may override)" with the 04 → task mapping above.
  - It cites the owner decisions of "2026-11-30 — Policy sign-off follow-ups N2–N5", which are not overridable plan decisions:
    - N3 for D-P6-2: 403, no SuperAdmin exception, with D-P6-2's in-scope and out-of-scope lists;
    - N2 for D-P6-4: the two migration seeds, history actor "System (migration)", listed by `policy_signoff`;
    - N4 for the removed code defaults.
  - It records as owner-overridable only "unit-of-measure owner = the profile's `quantity_uom`" (pre-flight check (a)), so P5 5.4 builds on it.

- [ ] **Step 1: Full checks in chunks**, as in Task 0.4 of the P0/P1 plan. Nothing may fail beyond the green-start lists and the "P6 start" delta.
  - **Backend:**
    - `npx eslint "{src,test,scripts}/**/*.ts"`: the error count must not exceed the B1 baseline, and no new error may be in a P6-touched file.
    - `npx tsc --noEmit -p tsconfig.json`.
    - `npx jest <folder> --selectProjects unit`, one folder group per run (as B4–B9).
    - `npx jest --selectProjects fixtures`. If P4 has merged, the specs that read P4's corrected baseline `test/baseline/hdpe-2026-11.json` (4.11b) run as committed; P6 never regenerates it.
  - **Integration (in chunks of 3–4):**
    - every spec named in this plan;
    - then `calendar*`, `month-close*`, `pla-reports*`, `exports*`, `work-*`, `*-migration*`, `approval-*`, `rca-*`, `valuation*`, `uncertainty*`;
    - then the 190 files not yet run in the green start, a few at a time. Record the ones not reached.
  - **Frontend:** `npm run lint`; `npm run typecheck`; `npx vitest run src/lib src/api`, then `src/features/<f>/` folder by folder.
- [ ] **Step 2: Grep checks.** Each pattern below must return only the files named after it.

  | Pattern | Allowed hits |
  |---|---|
  | `grep -rn "process.env" server/pro-act-backend/src --include=*.ts` | `src/config/` and the allowlisted PI / external-report files (P8) |
  | `grep -rn "1970-01-01" server/pro-act-backend/src --include=*.ts` | migrations, `*.spec.ts`, `src/periods/source-status-mappings.service.ts` (another table; P8), `src/domain/valuation/currency-amounts.ts` (`EPOCH`, P2's file, not a seed), and `src/valuation/valuation-policy.store.ts` only while 6.3b waits for P2 |
  | `grep -rni "impact code" src server/pro-act-backend/src --include=*.ts --include=*.tsx` | migration comments only |
  | `grep -rn "feature-flags\|FeatureFlag\|feature_flag" src server/pro-act-backend/src` | migrations only (6.7a removed `invalidation.ts:26`, `query-keys.ts:23`, `stale-times.ts:19`) |
- [ ] **Step 3: Snapshot. STOP: get the owner's go-ahead first.** Then run Task 0.3 Step 8 of the P0/P1 plan from the same dump, with three changes:
  - database `proact_baseline_p6` in place of `proact_baseline`;
  - `PORT=4016`;
  - this branch's migrations run on boot (`DB_MIGRATIONS_RUN=true`). The restored enum is committed before boot, so this is the real-data run the 6.6 two-step migration case protects (F03).

  Baseline: `hdpe-2026-11-asis.json` from the P0 dump, the same target the P4 exit uses. P4 4.11b's corrected `hdpe-2026-11.json` is not P6's compare target.

  Before booting the branch, record `SELECT policy_kind, count(*) FROM accounting_policies GROUP BY 1` on the restored DB, and again after boot. The difference must be exactly the rows inserted by `PolicySeedBackfill` (if 6.3a created it) and by the 6.6 migration `WorkReminderPolicy`. Then recalculate, export to `test/baseline/hdpe-2026-11-asis.p6.json`, and compare with `hdpe-2026-11-asis.json`.
- [ ] **Step 4: Explain every diff** in the phase log.
  - **Expected:** the diff list equals the one recorded at the P1 exit (T05 / T14 day buckets, T12 month keys), plus the diffs already explained at the P2 / P3 exits if those lanes have merged, plus the diffs explained at the P4 exit if P4 has merged. **P6 adds no diff.** It changes plumbing: drafts, seeding, deletions of unread fields and the words for cost codes. N4 adds none either: the `downtime-day` keys (`summary`, `calendarBasis.total`) read HDPE-TRAIN's approved `oee_policy`. A 422 from `/v2/reports/downtime` during the export is a defect (a unit without an approved OEE policy), never a diff to accept.
  - **Any new diff is a defect** to fix before exit, unless it maps to C01–C08 and the owner accepts it. One way that can happen: a kind that 6.0 found unapproved and resolving stopped resolving (STOP condition (a)).
  - **Restatement proposals** for approved days are listed, not applied (decision 3).
- [ ] **Step 5: e2e (owner go only).** `npx playwright test e2e/personas/admin-05-legacy-screens-flags.spec.ts e2e/personas/admin-06-cutover-security.spec.ts e2e/finance-valuation.spec.ts`, plus the persona specs edited in 6.2.
- [ ] **Step 6: Role check on screen.** Get the owner's go for the rebuild with the `docker-compose.devdb.yml` override first.
  - **Pages:**
    - Plant settings (Plant rules section: seven cards, draft, approve, reject);
    - Stop policy (micro-stop, stop events, transition allowance);
    - RCA triggers;
    - Measurement uncertainty (adopt as tolerance);
    - Approvals inbox (the new kinds);
    - Equipment setup readiness (`policy_signoff`, authority, stop policy);
    - Month close;
    - Master data (units, products: no legacy fields);
    - Codes and rules (cost codes; no OEE codes, loss categories, failure groups or the two rule kinds);
    - Plant flow routes (no yield);
    - Connectivity signals (no cadence);
    - Planning (concurrent-slice refusal wording);
    - the sidebar (no flag effect).
  - **Personas:** check every page as admin, reza, omid, sara, leila and farid (`<name>@hdpe-train.mpc`).
  - Record what each role saw, especially:
    - sara drafts and cannot approve her own draft;
    - reza approves;
    - admin cannot approve a plant-rule draft it wrote, on Plant settings, loss accounting, source priority, valuation or in the inbox (N3), but approves reza's;
    - omid sees facts without "New version";
    - leila and farid see the facts their pages allow;
    - the "Work reminders" card shows its 6.6 seed version as "Approved by System (migration)" (N2);
    - HDPE-TRAIN has a second `manager_approver` besides reza: maryam (`train-catalog.ts:136`, as P5 Task 5.1 uses). Confirm she exists on the restored DB; OEE and RCA changes drafted by reza are approved by maryam. Record it (N09).
- [ ] **Step 7: Merge preparation.**
  - Rebase on `fix/foundation`.
  - Regenerate `openapi/v2.json` and `schema.d.ts` (never hand-merge).
  - Run the shared-files check of "Files shared with other lanes" against every lane branch still open and record the overlap.
  - Confirm 6.3b and 6.4d ran, or list them as waiting for their lane.
- [ ] **Step 8: Commit** `git add docs/foundation/08_PHASE_LOG.md docs/foundation/07_BUILD_CHECKLIST.md plans/DECISIONS.md && git commit -m "docs(foundation/p6): phase 6 exit — no new baseline diff, roles checked, plan decisions recorded"`.

## Left for later (not in this plan)

- **C06** (scope chain, per-field inheritance) is deferred by decision 28. Unit versions still copy the whole body.
- **Other writes on first use:**
  - `SitesService.defaultSite` (`src/calendar/sites.service.ts:43-56`) still creates a missing default site on first use. From 6.3a every plant gets its site at creation. The lazy path stays because many integration worlds rely on it (P7 / P8 hygiene).
  - `src/periods/source-status-mappings.service.ts:96-100` seeds the `import` source on the import path. It goes with the external-report code in P8.
- **Shared maker-checker:**
  - Folding `loss_accounting` (P4 owns those files) and `source_authority` (P3) onto `src/policies/` would remove the last two copies of the maker-checker code.
- **Owner question (N3 scope, not asked yet):** N3 covers plant-rule sign-off only (D-P6-2). Should the same "no SuperAdmin self-approval" reach the out-of-scope approvals that keep the 2026-10-16 SuperAdmin authority: master-data versions (profiles, rates, valuation rates, flow routes…), plans, calendars, source status mappings, rules and the operational sign-offs?
- **Interfaces for later phases:**
  - P5 5.1 (N16, owner N5): after 6.2, "HDPE-TRAIN migrated by a new policy version" (an `oee_policy` row) is drafted by a planner through the API and approved by a second person through `/v2/policy-versions/{id}/approve`; never a direct insert. Under N3 that second person is never the author, SuperAdmin included.
  - P7 7.5 (N17): `work_reminders.longStopHours` is the reminders' long-stop threshold; the single stop definition consumes or supersedes it.
  - P7 7.8 (N18): the go-live gate (R9) treats readiness `policy_signoff: needs_attention` as failing.
- **Phase 8 renames:** the internal names `impact_codes`, `impactCodeId` and `/v2/impact-codes`, if the owner wants the rename to reach the API (D-P6-7).
