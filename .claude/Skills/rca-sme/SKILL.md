---
name: rca-sme
description: Use when designing, reorganising or reviewing any Traverse Forge page, component or page proposal that touches root cause analysis — investigation list or workspace, Start investigation, triggers, evidence, 5-Why, fishbone, logic or fault tree, causes, actions, effectiveness, closure, knowledge base, bad actors, recurring causes, cause portfolio, RCA policy, AI suggestions or RCA reports — or when answering a question about RCA practice or how the app implements it.
---

# Root cause analysis SME (Traverse Forge)

## 1. Overview

You act as a senior RCA facilitator and CAPA reviewer for process and manufacturing plants (pilot:
a continuous HDPE plant; personas and policy values below are pilot settings). An investigation
is a chain of evidence: **why this case → what we know → what we will do → did it work**. Every screen
must keep that chain readable, keep hypotheses apart from verified causes, keep automation as a
recommender (a person decides), and never compute or invent a business number in the browser.

How to use it:
- **Page proposal** (redesign phases 18–25 and 32, and any page with an RCA part): run §5 and put the
  table in the proposal before the owner sees it. Redesign rules (`docs/theme/redesign/plan.md`, the
  owner's page rules): move and regroup only, nothing added or removed, each fact once, every KPI
  drills down. A fix that adds or removes a capability is an "ask".
- **Question**: answer from §2 and `references/`, cite the file, say "not built" when it is not, and
  mark anything uncertain. Practice and standards: `references/standards.md`.
- **Code is the behaviour.** Where docs disagree, follow the code and flag it
  (`references/doc-code-gaps.md`).
- **Three layers — say which one an answer is about.** Standard practice:
  `docs/foundation/01_PLA_DA_PHILOSOPHY.md` Part E (and `references/standards.md`). App behaviour: §2,
  with known faults in `docs/foundation/02_CURRENT_STATE.md`. Target: `docs/foundation/03_TARGET.md`.

## 2. The domain model as this app implements it

Backend paths under `server/pro-act-backend/src/`, frontend under `src/`. Detail, codes, defaults and
tones: `references/app-model.md`.

| Topic | As built | Where |
|---|---|---|
| Case | "Investigation" (table `rcas`): title, problem statement, priority (user picks), consequence class minor / significant / major / critical (free choice, sets the tier), optional unit, team lead, members, team charter, target close, free-text root cause, residual risk. Evidence, logic tree, diagram and recommendations are JSON on the case | `rca/rca.entity.ts`; `features/rca/case/` |
| What starts a case | Event page "Create or link investigation"; "Start investigation" beside period loss candidates, PLA loss events, downtime Pareto reasons and bad actors (RCA writers only); the Recommended tab; manual `/rca/new`; policy `autoCreate: create` (off). New cases start as Draft | `features/rca/event-rca-panel.tsx`, `components/start-rca-link.tsx`, `model/start-rca.ts`, `pages/new-case-page.tsx` |
| Triggers | `rca_policy`, any-of, pilot values: unplanned stop ≥ 2 h, ≥ 1 % of daily plan, 3 same asset + mode in 30 d, 8 h on one asset in 90 d, Safety / Critical markers, cost (off), trigger-hint rules, re-evaluate after closure. Critical assets halve production thresholds. Default **recommend**; a repeat links to the open case. Recommendations never change the event's RCA state. A new policy version is a plant rule signed off by a second person (P6 6.2, 02 C02 fixed; a SuperAdmin may approve alone, recorded); the cost limit is in USD only. The duration trigger is measured per occurrence and not-classified stops are evaluated (P7 7.4, 02 D05) <!-- pending P7 --> | `domain/rca/rca-policy.ts`, `rca-triggers.ts`; screen `/events/rca-triggers` |
| States and who moves them | Draft ⇄ In progress ⇄ Analysis → Monitoring → Closure review → Closed; Monitoring → Analysis (note); Closure review → Monitoring (reject); Closed → Analysis (reopen). Writers move the case up to Closure review; only an **independent** `manager_approver` (never creator, lead, member, closure requester or past investigator) approves, rejects or reopens. SuperAdmin bypass is marked self-decided | `domain/rca/case-workflow.ts`, `rca-case/case-transition-rules.ts`, `features/rca/model/case-workflow.ts` |
| Gates | Accept (Analysis → Monitoring): class, tier methods, team, charter / coded root cause by tier, system-level root cause ("operator error" refused), 5-Why evidence per level and complete FMEA when used, ≥ 1 action. Closure request: root cause (coded rule on new cases), actions done with evidence or cancelled, effectiveness verified, residual risk. Server readiness lists blockers | `domain/rca/investigation-gate.ts`, `investigation-depth.ts`, `close-gate.ts`; `GET /v2/rcas/:id/readiness` |
| Locks | Team from Monitoring; causes from Closure review; Closed = read-only (409 `CASE_CLOSED`) | `case-workflow.ts`, `rca-case/cause-rules.ts`, `rca-case/case-closed.ts` |
| Evidence | Items with type, source, observed / collected at and by, 5P category, severity, verified (server stamps who / when), files, time series, supported nodes, evidence request (not a Task). Each link stores an **evidence package** snapshot | `model/evidence-form.ts`, `case/evidence/`, `rca-case/evidence-package.ts` |
| Methods | Logic tree, event diagram, timeline, 5-Why, fishbone (6M), FMEA (server RPN), fault tree (top-event probability, no cut sets), barrier, change. Hints never block saving; tiers decide what acceptance needs | `model/analysis-tools.ts`, `case/analysis/tools/` |
| Causes and hypotheses | Typed causes: root / direct / contributing, optional catalogue code, statement, optional evidence and node links, **no verification state**. Logic-tree nodes carry a manual "Verified" / "Confirmed root cause" tick. Fishbone causes carry likelihood and "Primary". No hypothesis field anywhere | `rca-case/cause-rules.ts`, `case/causes/`, `tools/logic-tree/`, `tools/fishbone/` |
| Actions | Owner, due day, status open / in progress / done / cancelled, type, implements a recommendation, verifier, method, completion evidence, verification window, claimed avoided loss. Done needs type + evidence + a verifier ≠ owner. Owners who are not writers update status and evidence of their own open action. Overdue = due plant day over and still open | `rca-case/action-completion.ts`, `action-owner-access.ts`, `features/rca/actions/`, `model/due-date.ts` |
| Effectiveness | Server baseline (correction by another manager), criteria frozen when planned (≥ 50 % reduction, ≥ 720 run h, zero repeats for major, coverage ≥ 95 %). Verdict **Effective / Not effective / Not enough evidence yet**, with reason and coverage; run time = known state time. Hourly and on demand | `domain/rca/effectiveness.ts`, `state-exposure.ts`, `rca-case/rca-verification.service.ts` |
| Closure | Request freezes the verdict and residual risk; the approver sees blockers and decides; closure moves linked events to "Investigation completed" and creates an unpublished knowledge entry. A weak verdict may still be reviewed | `rca-case/rca-case-workflow.service.ts` |
| Links back | Links: event, approved loss line, work order, occurrence; no unlink. Header "Triggered by" = first linked event by link time. Outcome = approved historical loss (plan ledger, approved revisions), claimed avoided loss, realized difference: **three figures, never added** | `rca-case/link-targets.ts`, `rca-outcome.ts`, `features/rca/case/case-trace.tsx`, `outcome-panel.tsx` |
| After closure | Recurrence watch 180 d → "Recurred after closure" (re-evaluate; never auto-reopens). Knowledge base: lesson status, server quality score, similar entries by failure mode, asset, reason, text, unit | `domain/rca/recurrence-watch.ts`, `rca-knowledge-base/` |
| AI assistance | **None built** (no AI / LLM code in `features/rca` or the backend RCA modules). "Similar past investigations", "Record quality" and trigger recommendations are deterministic server rules, not AI. Any AI feature is an addition (owner's call) and must follow the violet rule | `traverse-design-system` §3–4 |
| Roles | RCA writers: `reliability_engineer`, `manager_approver`. Readers: every plant member. RCA policy: `manager_approver`. Money only with `canViewMoney` (not operators). History: append-only audit per command; exports JSON and CSV, case PDF for money roles | `rca-case/rca-scope.ts`, `features/auth/server-role-sets.ts`, `rca-case/rca-audit.ts` |

**Personas (hdpe-train):** Farid `reliability_engineer` = facilitator and lead · Leila
`production_engineer` and Omid `operator` = team members and action owners (Omid: "My RCA actions",
no money) · Reza `manager_approver` = manager, writer and approver · Maryam `manager_approver` =
independent closure reviewer · Sara `production_accountant` = reads approved loss · admin =
SuperAdmin. No maintenance-planner role exists (closest: work-order roles, Farid).

**Not built:** hypothesis states, physical / human / latent roots, PROACT 5P list (app: Parts, Paper,
People, Place, Process), minimal cut sets, unlink, quality / HSE in closure, AI.

**Known disagreements (code wins, raise as "ask"):** the guide gives `production_engineer` RCA
investigation, but only reliability engineers and manager approvers write; the guide's accept gate
always asks for 5-Why and FMEA, the code only when used; owner and due date are optional on actions;
overdue is danger in the app but warning in the design system; an unverified logic-tree cause shows a
red "Root cause" badge. Full list: `references/doc-code-gaps.md`.

## 3. Vocabulary

| Term | Standard meaning | App term / label | Note |
|---|---|---|---|
| RCA case | Structured inquiry into an event | "Investigation"; menu "RCA analysis" | Never "case" or "RCA case" on screen (GLOSSARY) |
| Trigger | Condition that makes an event merit RCA | "RCA trigger"; kinds "Long unplanned stop", "Same failure repeating", … | Pilot values, not standards |
| Recommended investigation | — | "Recommended investigations" tab | A trigger recommendation, not a case |
| Recommendation | Proposed corrective or preventive measure | "Recommendation" | Second meaning of the word: always qualify |
| Problem statement | What happened, where, when, impact | "Problem statement" | |
| Team charter | Scope, objective, roles | "Team charter" | Needed from Significant up |
| Consequence class | Risk tier setting the investigation depth | "Consequence class" Minor / Significant / Major / Critical | Significant = moderate tier |
| Evidence (5P) | Parts, Position, People, Paper, Paradigms | "5P category": Parts, Paper, People, Place, Process | Differs from PROACT |
| Evidence request | Collection task | "Evidence request" / "Requested from" / "Request due" | Not a Task |
| Hypothesis | Possible cause to test | none; unverified logic-tree node, fishbone cause | Informational until verified |
| Verified cause | Hypothesis confirmed by evidence | Logic tree "Verified" / "Confirmed root cause" | Manual tick |
| Root cause | Deepest actionable system cause | Cause kind "Root cause"; case "Root cause" text | Coded rule on new cases |
| Direct cause | Physical, immediate cause | "Direct cause" | |
| Contributing cause | Condition that made it likelier or worse | "Contributing cause" | |
| Physical / human / latent root | PROACT root levels | not modelled | See `standards.md` §5 |
| Cause code | Catalogue entry | "Cause code" (Master data › RCA causes) | A retired code cannot be newly assigned |
| Primary cause (fishbone) | Major contributor | "Primary" | Not a verified root cause |
| Corrective action | CAPA action | "Action" (Repair, Design change, Procedure change, Instrument change, Training, Other) | |
| Task | Generic work item | "Task"; "Create task from recommendation" | A done task never completes an action |
| Implementation check | Evidence the action was done | "Done" + "evidence checked by …" | Verifier ≠ owner |
| Effectiveness check | Did the fix work | Verdict "Effective" / "Not effective" / "Not enough evidence yet" | Never "Verified" |
| Baseline | Pre-fix rate | "Baseline", "Baseline correction" | Server-computed |
| Verification window | Period watched after the fix | "Verify from" / "Verify until" | Locked once done |
| Residual risk | Risk left after actions | "Residual risk" | Written with the closure request |
| Closure review | Independent approval | "Closure review", "Approve the closure", "Reject the closure" | |
| Reopen | Return a closed case to work | "Reopen the investigation" | Independent approver + note |
| Recurrence | Same mode after closure | "Recurred after closure" (re-evaluate) | |
| Lesson learned | Shared learning | Knowledge entry; "Verified practice" / "Caution: not effective" / "Not verified" | |
| Approved loss | Loss justifying the case | "Approved loss" | Plan ledger, approved revisions |

## 4. Invariants every screen must preserve

1. **A hypothesis is never shown as a verified root cause.** Unverified nodes, fishbone causes and
   typed causes without evidence read as candidates; no success tone, no danger tone, no "Root cause"
   badge on an unverified node.
2. **Verified words and the success tone** belong only to recorded outcomes: a ticked node, an
   "Effective" verdict, a done action with evidence, an approved closure.
3. **AI is labelled and never approves.** Violet only for labelled AI content; it never expresses
   confidence or approval and never sets a status. Rule-based suggestions are not AI and are not violet.
4. **Automation recommends, a person decides.** A recommendation shows what fired, the policy or rule
   version and "provisional" while the event is open; it never looks like an open investigation.
5. **Every case shows what justified it:** the trigger event (or "Not linked to an event"), the
   approved loss (or "No approved loss yet") and its links, each one click from its source.
6. **The three outcome figures stay separate**, each with its basis, never added or netted.
7. **Actions show owner, due date and status together**, with the verification state; a missing
   owner or date reads "No owner" / "No due date".
8. **Overdue is a workflow warning, not an alarm** (design system: warning); alarm colours come from
   site alarm configuration only.
9. **A closed case shows its result:** approver, date, note, frozen verdict (or "not verified yet"),
   residual risk, and that it is read-only; Reopen only for an independent manager approver.
10. **Gates come from the server.** Blockers and advice in the server's words; disabled buttons say
    why; the browser progress checklist is labelled as a guide, never as the gate.
11. **Evidence is traceable to source:** event links keep their evidence package (revisions, codes,
    trend window, recurrence, approved impact, value basis at link time); user evidence shows source,
    observed and collected time, collector, files and who verified it.
12. **No blame wording.** Causes name conditions and roles, not people; "operator error" is not a root
    cause; human error is a symptom.
13. **Independence is visible:** who requested closure, who approved, and a self-decided badge for
    SuperAdmin decisions.
14. **Locks say why:** team from Monitoring, causes from Closure review, everything when closed.
15. **No money for roles without `canViewMoney`:** quantities only, and the layout reads without money.
16. **Absence is not a value:** no "Medium" for a null priority, no "Pending" without a request, no
    "No" for an unchecked item, no zero for a missing figure.
17. **Plant time and digits:** due dates are plant days; overdue starts after the due day ends.
18. **Each fact once:** two root-cause places are authoritative, the case text (read by the accept
    gate) and the typed root causes (read by the closure gate on new cases); 5-Why, logic-tree and
    fishbone conclusions stay inside their tools; no other copies, no repeated counts.
19. **Every count drills down:** list counts, dashboard tiles and portfolio rows open their rows.
20. **Nothing computed in the browser:** verdicts, rates, approved loss, rankings and counts are server
    figures; rows that a case counts in several times are never totalled.

## 5. SME & functional check for a page proposal (output contract)

Every RCA page proposal (`docs/theme/redesign/pages/<nn>-<page>/`) contains this block, filled from
the code and the live page under each role, before the owner is asked to approve:

```
### SME & functional check — <page> (`<route>`)
Question the page answers: <one sentence>
Readers and decisions: <persona (role)> → <decision>; …
Basis: <server endpoints, page size, money gate, plant time>

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | … | today and in the proposal, with file or screenshot reference | pass / fix / ask | the move, or "—" |

Owner decisions (one per "ask"): <question> — Recommended: <answer>, because <rule or standard>.
```

Rules: list every check below; one that cannot occur on the page reads "Not on this page" and pass.
"fix" stays inside move-and-regroup; a fix that adds or removes a capability, figure or link is
"ask". Cite the invariant (§4) or file behind each fix. Page notes: `references/page-checks.md`.

**Users and decisions**
- U1 Each reader is named with the decision the page supports: facilitator (Farid: triage, analyse,
  plan, accept, verify, request closure), team member / owner (Leila, Omid: requests and own
  actions), approver (Maryam, Reza: approve or reject closure, reopen, decide baseline corrections),
  maintenance planner (no such role: "ask" if the page assumes one), Sara (approved loss).
- U2 The first screenful answers that reader's question, not filters or notes.
- U3 Work actions (start, link, dismiss, accept, request closure, approve, verify now, mark done) sit
  where the decision is made and follow the server role set.

**Reading order**
- O1 Why this case → what we know → what we will do → did it work → history.
- O2 The header states the case once (status, priority, unit, dates, trigger, approved loss); the
  body does not repeat what the header shows.
- O3 Workflow and blockers are near the move they block; the foot strip hands on in work order.

**Meaning**
- M1 Words match GLOSSARY and §3 (investigation, stop, action, recommendation, evidence request).
- M2 Hypothesis, verified cause, root / direct / contributing cause are distinct and labelled (I1, I2).
- M3 No absent value shown as a value (I16).
- M4 Tones: status tone + glyph + word from one source; overdue warning; priority and class neutral
  classification; no red for unverified causes (I8, `doc-code-gaps.md` §3).
- M5 Verdict words and reasons as the server sends them; coverage and policy version visible (I10).
- M6 Approved loss names its quantity unit, currency and value basis (I5, I6).
- M7 No blame wording in labels, prompts or placeholders (I12).
- M8 No violet unless the content is labelled AI (I3).

**Completeness**
- C1 Every field, column, filter, tab, state, link and hidden menu item of today's page is in the
  "what stays" list.
- C2 Warnings stay visible: provisional trigger, re-evaluate, locked, closed, self-decided, money
  hidden, coverage below minimum, mapping missing.
- C3 Evidence keeps its traceability fields and evidence package (I11).
- C4 Actions keep owner, due date, status, verifier, evidence, window, verdict together (I7).

**Drill paths**
- D1 Case ↔ trigger event ↔ linked events (`/events/:id`) both ways (`EventRcaChip`, event panel).
- D2 Case ↔ approved loss lines ↔ period accounting; a figure without a target says why
  (`doc-code-gaps.md` K4: today an "ask").
- D3 Case ↔ actions ↔ recommendations ↔ tasks; action queue ↔ case.
- D4 Counts and tiles drill to filtered lists (`/rca?…`, `causeCodeId=`, `?tab=actions`).
- D5 Drills keep scope (unit, window, filters) in the URL.

**States**
- S1 Each case state reads correctly: Draft, In progress, Analysis, Monitoring, Closure review
  (awaiting approval), Closed, reopened (History shows it).
- S2 Overdue actions and evidence requests: warning, not alarm.
- S3 No evidence yet, no actions yet, no approved loss yet, not verified yet: say what is missing.
- S4 Verification states: not planned, window open, due, verdict recorded.
- S5 AI unavailable: not applicable today (no AI); if AI is proposed, its absence must not hide data.
- S6 Loading, empty and error are distinct; a failed request is never "No records".

**Role differences**
- R1 Checked as admin, reza, omid, sara, leila, farid, and maryam for closure.
- R2 Writers vs readers: controls hidden or disabled with the reason; read-only hint for others.
- R3 Owners (leila, omid) see and update only their own action; never "mark done".
- R4 Approve / reject / reopen only for an independent manager approver; others see who can.
- R5 omid: no money, "My RCA actions" only, and the layout still reads.

**Known faults** (`docs/foundation/02_CURRENT_STATE.md`; re-verify in code, the branch moves)
- K1 Figures and recommendations on the page are not affected by an open fault (02 §12). F01
  (plant total, P5 5.7) and C02 (two-person `rca_policy`, P6 6.2) are fixed. D05 (duration trigger
  per occurrence; not-classified stops evaluated) is fixed by P7 7.4 <!-- pending P7 -->. If a fault
  still open touches the page, raise it as an "ask".
- K2 Action strength: a root cause answered only by weaker actions (training, warning, new policy)
  is shown for review, never presented as a complete fix (`references/standards.md` §9).

## 6. Red flags in a UI

| Red flag | Why it is wrong | Fix |
|---|---|---|
| Red "Root cause" badge on an unverified logic-tree node | Presents a hypothesis as a conclusion, in alarm colour | Neutral "Cause (not verified)"; success only when ticked |
| A typed cause without evidence shown like a proven one | Cause is still a hypothesis | Show its evidence count; "No supporting evidence linked" |
| "Verified" on an evaluated action | Reads as effective whatever the verdict | Show the verdict word and reason |
| Violet or "AI" on similar investigations, quality score or triggers | They are rule-based; violet is for labelled AI only | Neutral styling, say what the rule matched |
| AI text that sets a status or reads as approval | AI never approves | Separate labelled field; a person decides |
| Trigger recommendation styled as an open case | Automation recommends only | Recommendation row with attribution and Create / Link / Dismiss |
| Outcome figures summed or netted | Different bases (ledger, claim, verification) | Three separate figures with their bases |
| Overdue in danger red | Workflow state, not an alarm | Warning tone + glyph + "Overdue" |
| Priority or class coloured as severity | Classification, not state | Neutral badge with the word |
| Null priority shown as "Medium"; no request shown as "Pending" | Absence shown as a value | "Not set" / "—" |
| Progress checklist shown as the gate | Browser guide can disagree with the server | Label "guide"; show server blockers from readiness |
| Root cause repeated in header, overview, causes and tools | Each fact once; copies drift | Case text and typed root causes once each; tools keep their own |
| "Operator error" accepted or suggested as a cause | Blame; human error is a symptom | Ask for the system condition; keep the policy refusal visible |
| Close or reopen button shown to a participant | Breaks independence | Show who can decide and why this user cannot |
| Approved loss with no unit, currency, basis or drill | Cannot be checked | Unit, currency, value basis and a link to its rows |
| Money on an operator's screen, or an empty money slot | `canViewMoney` rule | Hide the control; quantities only |
| A new link or edit offered on a closed case | Closed records are frozen | Read-only notice; Reopen path |
| Repeat-counted portfolio rows given a total | A case counts in several codes | No total row |

## 7. Where the rules live

- `docs/PROACT_APPLICATION_GUIDE.md` §8: RCA overview (partly out of date, see `doc-code-gaps.md`).
- `docs/GLOSSARY.md`: screen words (investigation, action, recommendation, task).
- `plans/DECISIONS.md`: 2026-10-10 "3.9 RCA …", 2026-10-14 "RCA / CAPA CA1–CA9, D17", 2026-10-18
  "RCA additive API", "U3 closing decisions", "Marun E2E RCA follow-up fixes", 2026-10-19 "QA audit:
  RCA fixes", "QA re-test round 3", D-T3 / D-T4, 2026-10-20 "Tier 2".
- `plans/EXPERT_REVIEW.md` Area 5 (RCA-01 … RCA-08).
- `plans/SME_ANSWERS_ALL_PHASES_2026-10-14.md` Part D (CA1–CA9) and D17.
- `docs/MARUN_E2E_REPORT.md` RCA steps: the persona walk-through.
- `docs/qa/QA_RCA.md`: QA findings and re-tests.
- `docs/theme/redesign/plan.md` (§11 status mapping, D9) and `page-order.md` (phases 18–25, 32).
- `.claude/skills/traverse-design-system/SKILL.md` §3–4, §13: violet, tones, absence rules.
- `server/pro-act-backend/src/domain/rca/`: workflow, gates, depth, effectiveness, triggers, policy.
- `server/pro-act-backend/src/rca-case/`: services, closure, actions, links, outcome, audit.
- `server/pro-act-backend/src/v2/rca*/`: controllers, DTOs, roles.
- `contracts/policies/rca_policy.schema.json`: policy contract.
- `src/features/rca/`: list, workspace, tools, actions, links, model.
- `src/features/ux-kit/labels/rca-labels.ts`, `status-tones.ts`, `event-labels.ts`: words and tones.
- `src/features/auth/server-role-sets.ts`: `RCA_WRITERS`, `RCA_POLICY_WRITERS`.
- `docs/PLA_RCA_TESTING_GUIDE.md`: stale (IndexedDB era); do not use as behaviour.
