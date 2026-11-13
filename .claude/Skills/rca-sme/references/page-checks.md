# Page notes for the RCA phases of the redesign

Phases from `docs/theme/redesign/page-order.md`. For each page: who reads it, the question it answers,
what must survive the regrouping, and known gaps (asks, not silent fixes). Use with `SKILL.md` §5–§6.

## 18. RCA analysis list `/rca`

- Readers: Farid (triage, own cases), Reza / Maryam (portfolio, closure queue), Omid ("My RCA
  actions" only), Leila and Sara (read).
- Questions: which investigations need me; which actions are due; which stops a trigger flagged.
  Three questions → three tabs today (Investigations · Actions · Recommended), `?tab=` in the URL.
- Keep: status, priority, lead, unit, trigger ("Stop 2026-10-17 08:00" / "No linked stop"), action
  progress ("3/5 done · 1 overdue"), target close, opened; the re-evaluate badge on closed cases;
  filters (status, priority, overdue, open, target date, cause code from `/reliability/causes`).
- Recommended tab: what fired, policy or rule version, "provisional (event still open)", and "added to
  the open investigation" for linked firings; create / link / dismiss with a reason.
- Gaps: K2 null priority shown as Medium; T2 priority tones; T1 overdue tone.

## 19. Investigation workspace `/rca/:caseId` (6 tabs)

- Readers: Farid (does the work), team members (their requests and actions), Maryam (reviews closure),
  Reza (oversight), Sara (approved loss).
- Reading order to protect: why this case (header trace, definition) → what we know (evidence,
  analysis, causes) → what we will do (recommendations, actions) → did it work (verdicts, outcome,
  closure) → what changed (history).
- Header: status, priority, unit, opened / target / closed, "Triggered by" (first linked event by link
  time, or "Not linked to an event"), approved loss (or "No approved loss yet"), exports, delete
  (hidden on closed or linked cases).
- Overview: progress checklist (a guide; label it so), definition, workflow panel with server
  blockers and advice, team, re-evaluate notice, residual-risk policy note (M7).
- Evidence: list with type, 5P, request, requested from, due (overdue), status, verified, files; item
  page with source, observed at, collected, verified by / at, supports, time series, files.
- Analysis: nine tools with status ("3 nodes", "Saved", "Not started") and the Causes panel
  (anchor `causes`; the coded root-cause blocker links there).
- Recommendations & actions: recommendations (owner, cost for money roles, status, implementing
  actions, create task), actions (type, owner, due, verifier, method, claim, status, completion,
  verification window, baseline, verdict, coverage, policy version of the thresholds).
- Links & outcome: links with evidence package; outcome with the three separate figures.
- History: audit entries, plant time, actor, item changes ("Evidence: “Oil sample” edited"); the pager
  follows the app-wide pager rule (plan.md D8 drops "1–20 of N").
- Gaps: T4 red "Root cause" on unverified nodes; K4 approved loss and loss-line links do not drill;
  K5 five root-cause places; K6 client checklist vs gate; P3 typed causes without verification.

## 20. New investigation `/rca/new`

- Readers: RCA writers. Non-writers see the heading and the refusal.
- Keep: event evidence package preview, new or existing case choice, similar past investigations
  (server, "Record quality 80 / 100"), prefilled title / problem statement, required title, unsaved
  changes prompt, loss-line follow-up error with a link into the saved case.
- Similar investigations are rule-based, not AI: no violet, no "AI" label.

## 21. Bad actors `/reliability/bad-actors`

- Readers: Farid, Reza, Sara (money). Monthly report; value in the view frozen at approval.
- Keep: "Start investigation" per row for RCA writers; event RCA chip linking to the case; basis
  sentence.

## 22. Recurring causes `/reliability/causes`

- Server ranking (`GET /v2/reports/rca-causes`); nothing summed or re-sorted in the browser; no loss
  column without money; drill `/rca?causeCodeId=`.

## 23. Cause portfolio `/reliability/portfolio`

- A case counts once in every code it names: rows are never totalled. Approved, claimed and realised
  figures stay separate and are never summed; other-currency claims are counted, not converted.

## 24–25. Knowledge base and entry

- Lesson status words (Verified practice / Caution: not effective / Not verified); quality score with
  its factors; published / unpublished; link back to the source case when it still exists.
- A lesson from a case without an effective verdict is never styled as proven practice.

## 32. RCA trigger policy `/events/rca-triggers`

- Readers: Reza (writes new versions), Farid (reads why a trigger fired).
- Keep: version in force (plant-wide or unit), history, the thresholds with units, critical-asset
  factor, consequence markers, `autoCreate` ("Recommend an investigation"), effectiveness / FMEA /
  5-Why / tier rules; no "New version" section for roles that cannot write.

## Cross-area pages that carry RCA parts

| Page | RCA part | Must keep |
|---|---|---|
| Event page `/events/:eventId` (30) | `EventRcaPanel` | open recommendations with attribution, "Create or link investigation" (writers, until completed), linked case chip, similar past investigations |
| Period page, PLA loss events, Pareto, bad actors (10, 3, 15, 17, 21) | `StartRcaLink` | writers only; not on uncoded bars or asset-less groups; click does not open the row |
| My work (36) | RCA actions tab | own actions, status filter To do / Done / All, overdue |
| Dashboard (39) | RCA tiles | open cases, overdue actions, effectiveness pending; each tile must drill to its list |

## Worked example (shape only, page 18)

```
### SME & functional check — RCA analysis list (`/rca`)
Question the page answers: which investigations, actions and flagged stops need attention now.
Readers and decisions: Farid (reliability_engineer) → open / triage; Maryam (manager_approver) → pick
cases awaiting closure review; Omid (operator) → update my actions.
Basis: server list, 20 per page; counts from `GET /v2/rcas/summary`; plant time.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| M3 | Absence is not a value | null priority shows "Medium" (`case-table.tsx`) | ask | show "Not set"; owner decides (display rule) |
| S4 | Overdue reads as a workflow warning | "Overdue" badge is danger (`action-meta.tsx`) | ask | warning tone per design system §13 rule 5 |

Owner decisions: Overdue tone — Recommended: warning, because the design system maps Overdue to
warning and the alarm palette belongs to site alarm configuration.
```
