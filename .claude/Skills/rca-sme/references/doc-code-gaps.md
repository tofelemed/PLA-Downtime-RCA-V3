# Where docs, code and standards disagree (RCA)

Checked 12 Nov 2026; G6 and the doc references re-checked 8 Dec 2026. **The code is the behaviour.** When a page proposal depends on one of these,
raise it as an "ask" with a recommendation; do not fix it silently inside a move-only phase.

## 1. Docs vs code

| # | Doc says | Code does | Sources |
|---|---|---|---|
| G1 | Application guide §1: `production_engineer` does "RCA investigation" | RCA writers are `reliability_engineer` and `manager_approver` only; a production engineer (Leila) reads the case and works only her own actions | `docs/PROACT_APPLICATION_GUIDE.md` §1; `rca-case/rca-scope.ts`; `src/features/auth/server-role-sets.ts` `RCA_WRITERS`; DECISIONS 2026-10-10 "3.9 RCA roles and scope" |
| G2 | Guide §8.2: Analysis → Monitoring needs "a 5-Why with evidence per level, and complete FMEA scores" | 5-Why and FMEA are checked only when that method was used; the gate also needs a consequence class, the tier's methods (CA7 + D-T4), team size, team charter / coded root cause by tier, and at least one action | `domain/rca/investigation-gate.ts`, `investigation-depth.ts` |
| G3 | Guide §8.4: "Each action has an owner, due date, evidence and a verification window" | Owner, due date and window are optional; the UI shows "No owner" / "No due date"; the action queue lists undated actions last | `v2/rca/rca-actions-v2.dto.ts` (`@IsOptional` on `ownerId`, `dueDate`); `features/rca/actions/action-meta.tsx` |
| G4 | DECISIONS 2026-10-20 Tier 2 2.2: a `reevaluate` recommendation is dismissed by a manager approver | `POST /v2/rca-recommendations/:id/dismiss` is open to every RCA writer (reliability engineer too), with no reevaluate-specific check | `v2/rca/rca-actions-v2.controller.ts`; `rca-case/rca-recommendations.service.ts` `dismiss` |
| G5 | Guide §8.5 and the event chip "Investigation recommended" suggest a trigger marks the event | No live code sets event RCA state `required` (`markRcaRequired` has no caller; only a legacy migration wrote it). Open trigger recommendations live in `rca_trigger_evaluations` and never change the event's RCA state | `production-event/event-write-model.ts`; DECISIONS 2026-10-10 "3.9 RCA trigger policy"; `features/rca/components/event-rca-chip.tsx` |
| G6 | `docs/PLA_RCA_TESTING_GUIDE.md` seeds RCA data in IndexedDB (`seedPLARCAData()`), "Create New RCA", "Initiate RCA" | The app is v2 and server-only; the IndexedDB `StorageService` is removed from the code; buttons say "Start investigation" / "Create or link investigation". The guide is stale | DECISIONS 2026-10-12 "RCA is v2 only", 2026-10-19 words; `CLAUDE.md` |
| G7 | `analysis-tools.ts` / logic-tree tool: "Failure, modes, hypotheses and verified causes" | Node categories are Equipment, Process, Material, Personnel, Environment, Method, Cause; there is no failure / mode / hypothesis level | `features/rca/model/analysis-tools.ts`, `model/analysis-settings.ts` `LOGIC_NODE_KINDS` |
| G8 | Guide §8.2: "A closed case can be reopened with a note" (no role named) | Reopen is Closed → Analysis and needs an independent manager approver as well as the note | `domain/rca/case-workflow.ts`, `rca-case/case-transition-rules.ts` |

## 2. Code vs code

| # | Finding | Sources |
|---|---|---|
| K1 | Event RCA state `required` is **warning** in the Event Hub state chips but **info** in `EventRcaChip` (bad actors, loss lines, drill lists) | `features/event-hub/model/event-states.ts`; `features/rca/components/event-rca-chip.tsx` |
| K2 | A null priority renders as "Medium" in the list and the header (`?? 'Medium'`); the column is nullable | `features/rca/pages/case-table.tsx`, `case/case-header.tsx`; `rca/rca.entity.ts` |
| K3 | Evidence list: a null type shows "Note", a missing request status shows "Pending", a null `verified` shows "No" | `features/rca/case/evidence/evidence-list-page.tsx` |
| K4 | Header "Approved loss" and Links-tab loss-line / occurrence rows have no link (loss lines show no target text at all) | `case/case-trace.tsx`; `links/links-tab.tsx` `TargetText` |
| K5 | Root cause can be stated in five places: case free text, typed causes (kind root), 5-Why root cause (opt-in copy), logic-tree "Confirmed root cause", fishbone "Primary" | `definition-summary.tsx`, `case/causes/`, `tools/five-why/`, `tools/logic-tree/`, `tools/fishbone/` |
| K6 | The Overview progress checklist is computed in the browser and can read "Analysis" done while the server gate refuses the root cause | `model/case-progress.ts` vs `domain/rca/investigation-gate.ts` |

## 3. Design system vs app

| # | Traverse design system | App today | Sources |
|---|---|---|---|
| T1 | Overdue = **warning** (§13 rule 5) | Overdue = **danger** on actions and evidence requests (DECISIONS 2026-10-18 status tones: "only Overdue is danger") | `features/rca/actions/action-meta.tsx`, `case/evidence/task-overdue-badge.tsx` |
| T2 | Severity and criticality = neutral badge (§13 rule 6); `plan.md` §11 proposes priority neutral | Priority Critical = danger, High = warning | `features/ux-kit/labels/status-tones.ts` `PRIORITY_TONES` |
| T3 | "Needs review" = warning; `plan.md` §11 proposes Closure review warning | Closure review = info | `RCA_CASE_STATUS_TONES` |
| T4 | Supported hypothesis stays informational until verified (§4) | An unverified logic-tree "Cause" node shows a red (`destructive`) "Root cause" badge | `case/analysis/tools/logic-tree/logic-node-item.tsx` |
| T5 | Violet only for labelled AI content | No AI exists in RCA; nothing is violet today — keep it so | grep of `src/features/rca`, backend RCA modules |

## 4. Standard vs app

| # | Standard practice | App | Sources |
|---|---|---|---|
| P1 | PROACT 5P: Parts, Position, People, Paper, Paradigms | Parts, Paper, People, Place, Process; the form preselects Parts | `features/rca/model/evidence-form.ts` |
| P2 | Physical / human / latent roots | Kinds direct / contributing / root | `src/api/v2/types/rca-causes.ts` |
| P3 | A cause is a hypothesis until evidence verifies it | Typed causes have no verification state and need no evidence link; the form defaults to kind `root` | `rca-case/cause-rules.ts`, `model/cause-form.ts` |
| P4 | Logic-tree verification rests on evidence | The "Verified" / "Confirmed root cause" tick needs no linked evidence | `logic-node-item.tsx` |
| P5 | Fault-tree analysis includes minimal cut sets | Not computed | DECISIONS 2026-10-13 RCA-06 |
| P6 | Quality / HSE take part in closure where relevant (SME CA1) | Not modelled; closure is one independent `manager_approver` | `rca-case/case-transition-rules.ts` |

## 5. Open items recorded elsewhere

- Removing a recommendation leaves its actions' `recommendation_id` dangling (DECISIONS 2026-10-18 item 5).
- RCA link removal not built (DECISIONS 2026-10-18 audit §8 G-3).
- D-T4 matrix is a code constant until the plant's matrix is confirmed.
- Pilot values (triggers, effectiveness criteria) wait for the reliability lead, finance and HSE.
