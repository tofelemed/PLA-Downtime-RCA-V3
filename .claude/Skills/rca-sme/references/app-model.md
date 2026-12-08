# RCA as built in Traverse Forge: detailed model

Read with `SKILL.md` §2. Every line names its source. Verified against the code on 12 Nov 2026; trigger policy, approvals and currency re-checked 8 Dec 2026 (foundation fix).
Backend paths are under `server/pro-act-backend/src/`; frontend paths under `src/`.

## 1. The case record

Table `rcas` (`rca/rca.entity.ts`). Evidence, logic tree, event diagram and recommendations are JSON
text on the case row; tool records live in `rca_*_analyses` / `rca_fishbone_diagrams`
(`rca-analysis-methodology/entities/`); typed causes in `rca_causes`, actions in `rca_actions`, links
in `rca_case_links`, trigger recommendations in `rca_trigger_evaluations` (`rca/entities/`).

| Field (screen label) | Rule | Source |
|---|---|---|
| Title | required to create ("Enter a title to create the investigation.") | `features/rca/pages/new-case-form.tsx`, DECISIONS 2026-10-19 L12 |
| Problem statement (`description`) | free text | `case/overview/definition-summary.tsx` |
| Priority | Low / Medium / High / Critical; user picks, not derived from impact; column is nullable | `rca.entity.ts:61`, DECISIONS 2026-10-18 audit §8 |
| Consequence class | minor / significant / major / critical; free choice; sets the investigation tier | `domain/rca/rca-policy-rules.ts`, `docs/MARUN_E2E_REPORT.md` step 1 |
| Unit | optional; a whole-plant case needs a whole-plant grant (403 `TENANT_SCOPE_REQUIRED`) | DECISIONS 2026-10-10 "3.9 RCA roles and scope" |
| Team lead, members, team charter | team locked from Monitoring | `domain/rca/case-workflow.ts` `TEAM_LOCKED_STATUSES` |
| Target close date | plant day | `case/case-header.tsx` |
| Root cause (free text) | read by the accept gate on every case, and by the closure gate on older cases | `rca-case/case-gate-facts.ts`, `domain/rca/investigation-gate.ts`, `close-gate.ts` |
| Residual risk | written with the closure request | `rca-case/rca-case-workflow.service.ts` `changesOf` |
| `investigatorIds` | append-only list of everyone who opened, led, joined or requested closure | `case-workflow.ts` `withInvestigators` |
| `codedRootCauseRequired` | true for every case created after migration `1794220500000-RcaTypedCauses` | DECISIONS 2026-10-18 item 7 |

## 2. Workflow

Transitions (`domain/rca/case-workflow.ts` `TRANSITIONS`; anything else is 422 `INVALID_TRANSITION`).
Button words from `features/rca/model/case-workflow.ts` `LABELS`.

| From → To | Gate | Button | Who |
|---|---|---|---|
| Draft → In Progress | none | Start the investigation | RCA writer |
| In Progress → Draft | none | Back to draft | RCA writer |
| In Progress → Analysis | none | Move to analysis | RCA writer |
| Analysis → In Progress | none | Back to investigation | RCA writer |
| Analysis → Monitoring | investigation gate | Accept the investigation and start monitoring | RCA writer (confirm dialog: team locks) |
| Monitoring → Analysis | note ≥ 5 chars | Back to analysis | RCA writer |
| Monitoring → Closure Review | closure gate + residual risk | Request closure | RCA writer (verdict frozen) |
| Closure Review → Monitoring | independent approver + note | Reject the closure | independent `manager_approver` |
| Closure Review → Closed | independent approver | Approve the closure | independent `manager_approver` |
| Closed → Analysis | independent approver + note | Reopen the investigation | independent `manager_approver` |

`Published` is a v1 status read as Analysis (`case-stages.ts` alias); the list filter does not offer it.
Independence (`case-workflow.ts` `independenceConflict`): never the creator, team lead, team member,
closure requester or a past investigator. SuperAdmin bypasses it and the view carries `selfDecided`
(badge "Self-approved (SuperAdmin)", DECISIONS 2026-10-19 Tier 1 1.3).

### Investigation gate (Analysis → Monitoring), `domain/rca/investigation-gate.ts`

Blocker codes: `CONSEQUENCE_CLASS_MISSING`, `METHOD_MISSING` (plant tier, CA7), `METHOD_REQUIRED`
(D-T4 depth, with `methods`), `TEAM_CHARTER_REQUIRED`, `CODED_CAUSE_REQUIRED`, `TEAM_TOO_SMALL`,
`ROOT_CAUSE_MISSING` (blank, or only a refused phrase), `FIVE_WHY_TOO_SHALLOW`,
`FIVE_WHY_EVIDENCE_MISSING`, `FIVE_WHY_ROOT_CAUSE` (only when a 5-Why was used), `FMEA_INCOMPLETE`
(only when an FMEA was used), `ACTIONS_MISSING`. Advice (never blocks): `FIVE_WHY_BELOW_GUIDELINE`.
Cases already in Monitoring or later are never blocked by D-T4.

D-T4 depth (`domain/rca/investigation-depth.ts`, version `d-t4-v1`, a code constant):

| Class | Methods (one per group) | Charter | Coded root cause |
|---|---|---|---|
| minor | 5-Why, fishbone, logic tree or fault tree | no | no |
| significant (moderate) | same group | yes | no |
| major | logic tree or fault tree | yes | yes |
| critical | logic tree, plus FMEA or fault tree | yes | yes |

Plant tier defaults on top (`RCA_RULES_DEFAULT.investigation`): significant needs a timeline and a team
of 2; major and critical a timeline, a barrier / fault tree / FMEA, and a team of 3.
Refused root-cause phrases (`fiveWhy.unsupportedRootCauses`): "operator error", "human error",
"operator mistake". 5-Why: guideline 5 levels, minimum 1, evidence per level on.

### Closure gate (Monitoring → Closure Review), `domain/rca/close-gate.ts`

Blockers: `ROOT_CAUSE_MISSING` (text rule) or `CODED_ROOT_CAUSE_MISSING` (coded rule),
`ACTIONS_NOT_DONE`, `ACTION_EVIDENCE_MISSING`, `EFFECTIVENESS_NOT_VERIFIED` (no verdict yet, or a planned
verification still pending), `RESIDUAL_RISK_MISSING`. A not-effective or insufficient verdict may still
go to review; the independent reviewer decides with the residual-risk statement.
Messages: `rca-case/case-transition-rules.ts` `CLOSE_MESSAGES`.

### Readiness (`GET /v2/rcas/:id/readiness`, type `src/api/v2/types/rca-workflow.ts`)

`next` moves with gates · `investigation {blockers, advice}` · `closure {blockers, effectiveness,
rootCauseRule}` · `approver {canApprove, reason}` · `linkedRecurrences` · `rules` (5-Why guideline,
refused phrases, consequence class, D-T4 depth). The workflow panel renders it
(`features/rca/case/workflow/workflow-panel.tsx`, `gate-list.tsx`, `move-controls.tsx`).

### Locks

Team: from Monitoring. Causes: from Closure Review (422 `CAUSES_LOCKED`; 409 `CASE_CLOSED` once
closed). Closed: every write 409 `CASE_CLOSED` (`rca-case/case-closed.ts`); UI read-only with
"Closed investigation — reopen to change"; the hourly verification sweep skips closed cases.

## 3. Starting a case and triggers

| Path | What happens | Source |
|---|---|---|
| Event page "Create or link investigation" | `/rca/new?eventId=`: evidence package preview, new or existing case, similar past investigations; hidden once the event's investigation is completed | `features/rca/event-rca-panel.tsx`, `pages/event-case-section.tsx` |
| "Start investigation" beside a loss | period loss candidates, PLA loss events, downtime Pareto reasons, downtime asset bad actors, reliability bad-actor table; carries `eventId`, `lossLineId`, `title`, `description`, `unitId`; RCA writers only; not on uncoded Pareto bars or asset-less groups | `components/start-rca-link.tsx`, `model/start-rca.ts`, DECISIONS 2026-10-18 item 4 |
| Recommended tab | open trigger recommendations; create or link, or dismiss with a reason (RCA writers) | `recommendations/recommended-tab.tsx`, `v2/rca/rca-actions-v2.controller.ts` |
| Manual | `/rca/new`; starts as Draft | `pages/new-case-page.tsx` |
| Policy `autoCreate: create` | off by default (`recommend`) | `domain/rca/rca-policy.ts` |

Trigger policy `rca_policy` (`domain/rca/rca-policy.ts`, screen `/events/rca-triggers`, writer
`manager_approver`, plant-wide or per unit, applies from now). A new version is drafted, then signed off
by a second person (P6 6.2, 02 C02 fixed); a SuperAdmin may approve alone and it is recorded. Defaults (SME D17 pilot values):

| Kind (screen words, `model/trigger-detail.ts`) | Default |
|---|---|
| duration "Long unplanned stop" | unplanned or not-classified downtime ≥ 7,200 s, measured per occurrence (P7 7.4, 02 D05) <!-- pending P7 -->; open events fire as provisional, confirmed on close |
| quantity "Large lost quantity" | ≥ 1 % of the unit's daily planned quantity |
| repeat "Same failure repeating" | 3 incidents in 30 days, match `asset_and_mode` |
| cumulative "Bad-actor trigger" | 28,800 s in 90 days (same asset and mode) |
| consequence "Safety or critical consequence" | `sol_type` Safety or severity Critical, whatever the loss |
| cost "High valued loss" | null = off; the limit is in USD only (owner decision 9); fires on approved impact |
| rule "RCA trigger rule" | every active `rca_trigger_hint` rule |
| reevaluate "Recurred after closure" | recurrence watch, 180 days after closure |

Critical assets: duration, cumulative and quantity thresholds × 0.5. Outcomes: `recommended`,
`case_created`, `linked_to_case` (a same-problem firing adds evidence to the open case),
`suppressed_duplicate`. Advisory events can only recommend. Recommendations never change the event's
RCA state (DECISIONS 2026-10-10 "3.9 RCA trigger policy").

## 4. Evidence

Item fields (`src/api/v2/types/rca.ts` `RcaEvidenceItem`, form `model/evidence-form.ts`): title,
description, type (Photo / Document / Video / Note / Time Series), source, collected at / by, category,
location, observed at, asset, severity (Low–Critical, form default Medium), tags, 5P category (Parts /
Paper / People / Place / Process, form default Parts), verified (server stamps `verifiedBy` /
`verifiedAt`), evidence request (task text, due day, status pending / completed, requested from), the
logic-tree nodes and diagram events it supports, time-series query, files.
Evidence requests are not Tasks (DECISIONS 2026-10-19 M5).

Evidence package of a link (`rca-case/evidence-package.ts`, DECISIONS 2026-10-10): event facts and row
version, ≤ 50 revisions with source refs, trend window (unit signals ±1 h, ids), cause codes with coding
versions, recurrence (same asset / reason, 90 days before), approved impact, value basis "at link time".

## 5. Analysis methods

Nine tools (`model/analysis-tools.ts`), each a sub-page `/rca/:caseId/analysis/:tool`: logic tree,
event diagram, timeline (stored on the case); 5-Why, fishbone, FMEA, fault tree, barrier, change (own
records with row versions, `GET/PUT /v2/rcas/:id/analyses/:tool`). Completeness hints never block
saving (`tools/tool-checklist.tsx`). Specifics:
- 5-Why: levels with justification; "apply root cause" is an opt-in copy to the case
  (`tools/five-why/apply-root-cause.tsx`); the checklist uses the policy's refused phrases.
- Fishbone: categories Man (People), Machine (Equipment), Material, Method (Process), Measurement,
  Environment (`model/analysis-settings.ts`); each cause has a likelihood (default Medium) and a
  "Primary cause (a major contributor)" mark.
- Logic tree: node categories Equipment, Process, Material, Personnel, Environment, Method, Cause;
  a `verified` tick ("Verified" / "Confirmed root cause"); evidence linked per node.
- FMEA: severity, occurrence, detection per cause; RPN by the server; missing rating = incomplete;
  priority rules are illustrative, not the AIAG-VDA table (`rca-policy-rules.ts`).
- Fault tree: top-event probability for independent basic events (AND = Π p, OR = 1 − Π(1 − p)) or
  null with a reason; minimal cut sets not computed (DECISIONS 2026-10-13 RCA-06).

## 6. Causes

`rca_causes` (`rca-case/cause-rules.ts`, UI `case/causes/`): kind `root` / `direct` / `contributing`,
optional cause code from the plant's RCA cause library (retired code refused when newly assigned),
statement ≤ 4,000 chars, supporting evidence ids and logic-tree node ids (≤ 50 each, optional).
No verification state. New-cause form defaults to kind `root` (`model/cause-form.ts`).
Report: recurring causes `GET /v2/reports/rca-causes` (≤ 50 codes, by number of cases).

## 7. Actions and effectiveness

Action (`rca/entities/rca-action.entity.ts`, DTO `v2/rca/rca-actions-v2.dto.ts`): title (required),
description, owner (optional), due day (optional), status `open` / `in_progress` / `done` /
`cancelled`, type (repair, design change, procedure change, instrument change, training, other),
implements recommendation (optional), completion evidence (reference or files), verification method,
named verifier, verification window, claimed avoided loss + currency, cancel reason.

Done (`rca-case/action-completion.ts`): type + evidence + actor ≠ owner (403 `SEPARATION_OF_DUTIES`);
only the named verifier when one is named (403 `NOT_THE_VERIFIER`); completion date not in the future.
Verifier ≠ owner at save (422 `VERIFIER_IS_OWNER`). Owners who are not writers may set open / in
progress and add evidence on their own open action (`rca-case/action-owner-access.ts`). Window locked
once done (409 `VERIFICATION_WINDOW_LOCKED`). A completed linked Task never changes the action status.
Overdue: due plant day over and status open / in progress (`model/due-date.ts`; server
`rca-case/action-overdue.ts`). Reminders `rca_action_due` / `rca_action_overdue` to the owner,
escalated to the team lead after 7 days overdue.

Verification status: `not_planned`, `pending`, `due`, `evaluated` (`model/rca-labels.ts`). Baseline:
computed by the server from history (typed value refused, 422 `BASELINE_DECLARED`); a correction is
proposed and decided by a `manager_approver` who did not propose it. An approved correction stays in force
(`baseline.approvedCorrection`) until a newer proposal is approved: the newer one waits beside it as `correction`,
and rejecting it leaves the approved one (owner 14 Nov 2026, `domain/rca/baseline-correction.ts`). The action row
lists it as "(approved, in force)" and says which baseline the results were worked out from. Criteria frozen when planned
(`RCA_RULES_DEFAULT.effectiveness`): reduction ≥ 50 %, ≥ 720 run hours after the action, zero repeats
for class `major`, coverage ≥ 0.95, baseline lookback 90 days, review 90 days, plus the policy version.

Verdict (`domain/rca/effectiveness.ts`), in order: insufficient evidence when a case unit has no state
mapping, coverage < minimum, or run hours < minimum; not effective when a zero-repeat mode repeated;
with no baseline history: not effective if it occurred after, else insufficient; otherwise effective
when the reduction meets the target, not effective when not. Zero repeats give a 95 % lower MTBF bound
(exposure ÷ 2.996), never "infinite". Case verdict: any not effective → not effective; any
insufficient → insufficient; all effective → effective; none → not verified yet. Run time is known
state time (`rca-exposure-v3`, `domain/rca/state-exposure.ts`). Verification runs hourly in the worker
and on demand ("Verify now").

## 8. Links, outcome, recurrence, knowledge

Link types (`model/rca-labels.ts`): Event, Approved loss line (run or approved manual line), Work order,
Occurrence. Linking an event moves its RCA state to `linked`; closing to `completed`; never its coding
(`rca-case/event-rca-pointer.ts`). No unlink. Closed case: new link 409 `CASE_CLOSED`.

Outcome (`rca-case/rca-outcome.ts`, `features/rca/outcome-panel.tsx`): approved historical loss (plan
ledger, approved revisions only, valued in the view frozen in the periods' approval snapshots),
claimed avoided loss (owners, per currency), realized difference (per evaluated action: expected,
observed, difference, basis, verdict). Never added or netted. Money only with `canViewMoney`.

Realized difference (`domain/rca/rca-verification.ts` `realizedDifference`, owner and controller
13 Nov 2026): expected = baseline value × (verification-window run seconds ÷ baseline run seconds),
the same exposure as the verdict; difference = expected − observed; `basis` says which scaling:
- `run_hours`: the baseline's frozen run time is positive and the window's run time is known. A known
  zero (state data covers at least part of the window, or the standby log on the standby basis)
  expects nothing: expected 0. Partial coverage keeps run hours; the verdict says the evidence is short.
- `calendar_days` (expected = value × window days ÷ baseline days) only when an exposure is unknown: a
  baseline typed before CA3 or with zero run time (nothing to scale from), or a window without exposure,
  counted before state coverage, or without any state data (coverage 0, e.g. no state mapping).
- Results stored before 13 Nov 2026 carry no `basis` and were scaled by calendar days; they are not
  recomputed without the owner's go. Screen words stay ("0.01 fewer recurrences than expected"); the
  helps (portfolio, Outcome, Actions) share `REALIZED_SCALING` (`features/rca/model/realized-difference.ts`).
- Baseline value: the approved correction when there is one (`approvedCorrection`), else the counted
  value, as in the verdict (owner 13 Nov 2026, "Corrected in both"); a pending or rejected proposal never
  counts. Approving a correction clears the stored result, so the next sweep evaluates both figures again.
  Since 14 Nov 2026 the verdict and the realized difference each record the baseline they used
  (`baselineUsed`: `counted` / `corrected`, the value and the correction's approval time); the Outcome card says
  "Expected from the approved baseline correction." Results stored before carry no record.

Recurrence watch (DECISIONS 2026-10-20 Tier 2 2.2, `domain/rca/recurrence-watch.ts`): closed cases with
a verified action, 180 days; fires `reevaluate` when the same-mode rate beats the frozen baseline; never
reopens automatically. UI: `components/reevaluate-badge.tsx`, `case/overview/reevaluate-notice.tsx`.

Knowledge base (`rca-knowledge-base/`): closure creates or updates one unpublished entry attributed to
the closer; RCA writers publish; quality score 0–100 on the server (`domain/rca/knowledge-quality.ts`,
"verified effective" earns points, "done" alone does not); similar entries weighted failure mode 4,
asset 3, reason 2, text 1, unit 1 (`knowledge-similar.service.ts`); lesson status Verified practice /
Caution: not effective / Not verified.

## 9. Roles and screens by persona (hdpe-train)

| Persona | Role | RCA powers |
|---|---|---|
| Farid | `reliability_engineer` | RCA writer: open, lead, link, analyse, plan and verify actions, request closure, dismiss trigger recommendations |
| Reza | `manager_approver` | RCA writer; independent closure approve / reject / reopen when not a participant; RCA policy; baseline correction decision |
| Maryam | `manager_approver` (closure reviewer) | as Reza; kept off teams so she stays independent |
| Leila | `production_engineer` | reads; works her own actions (status open / in progress, evidence); no other RCA writes |
| Omid | `operator` | "My RCA actions" on `/rca`; own actions as Leila; no money anywhere |
| Sara | `production_accountant` | reads; sees approved loss with money; no RCA writes |
| admin | SuperAdmin | everything; independence bypassed, marked self-decided |

No maintenance-planner role exists. Work orders: `/master-data/work-orders` (work-order roles).
Capabilities: `features/auth/server-role-sets.ts` (`RCA_WRITERS`, `RCA_POLICY_WRITERS`) and
`features/auth/capabilities.ts` (`canWriteRca`, `canViewMoney`).

## 10. Screens

| Route | Content | Source |
|---|---|---|
| `/rca` | tabs Investigations · Actions (`?tab=actions`) · Recommended (`?tab=recommended`); list columns Investigation, Status, Priority, Lead, Unit, Trigger, Actions, Target close, Opened | `pages/rca-list-page.tsx`, `pages/case-table.tsx` |
| `/rca/new` | new or event-driven case | `pages/new-case-page.tsx` |
| `/rca/:caseId/*` | header (status, priority, unit, dates, "Triggered by", approved loss, exports, delete) and tabs Overview · Evidence · Analysis · Recommendations & actions · Links & outcome · History | `case/case-header.tsx`, `case/case-trace.tsx`, `case/case-nav.tsx` |
| `/reliability/bad-actors`, `/causes`, `/portfolio` | bad actors, recurring causes, cause portfolio | `features/rca/bad-actors/`, `causes-report/`, `portfolio/` |
| `/rca-knowledge-base(/:entryId)` | knowledge base | `features/rca-knowledge/` |
| `/events/rca-triggers` | RCA trigger policy | `features/event-hub/rca-policy/` |
| `/my-queue?tab=rca-actions` | my RCA actions | `actions/my-rca-actions-list.tsx` |
| `/dashboard` | RCA tiles: open, overdue actions, effectiveness pending (`GET /v2/rcas/summary`) | DECISIONS 2026-10-15 |

## 11. Tones in use today

`features/ux-kit/labels/status-tones.ts`: case Draft neutral; In progress, Analysis, Published,
Monitoring, Closure review info; Closed success. Priority Critical danger, High warning, Medium / Low
neutral. Action open neutral, in progress info, done success, cancelled neutral. Overdue (actions,
evidence requests) danger. Event RCA state: Event Hub `required` warning
(`event-hub/model/event-states.ts`) but `EventRcaChip` info. See `doc-code-gaps.md` for where these
differ from the Traverse design system.
