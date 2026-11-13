### SME & functional check — My work (`/my-queue`)

Question the page answers: What is waiting for me now — which periods I must prepare, approve or take over after an escalation, which of my RCA actions are still to do, which of my tasks are open — and what is due first?

Readers and decisions:
- **sara** (production_accountant): prepare and submit periods; approve other people's revisions; take first-level escalations and third rejections (default policy); her own RCA actions and tasks.
- **reza** (manager_approver): approve revisions; take manager-level escalations; see which periods are late. Also his own RCA actions (as owner or writer) and tasks.
- **leila** (production_engineer): prepare and submit her units' periods; work her RCA actions as owner (progress and evidence on the investigation); her tasks.
- **shirin** (production_engineer, coding verifier): as leila for periods. Her verification work is in the Event Hub (Ask 4).
- **farid** (reliability_engineer): his RCA actions and tasks. The default policy gives him no period work (Ask 1).
- **neda** (quality_approver): her actions and tasks. No period work.
- **omid** (operator): his RCA actions (record progress and evidence; someone else marks them done) and his tasks. No Periods tab, no money.
- **admin** (SuperAdmin): all of it.
- No maintenance-planner role exists, and none is assumed.

Basis:
- `GET /v2/reconciliation-queue`:
  - keyset on due time, 20 per page (the page's size);
  - ended, not approved periods of the last 62 production days in the caller's units, plan-covered only;
  - the task comes from the caller's server roles: prepare = `PERIOD_WRITERS`; review = `REVISION_APPROVERS`, never one's own submission; escalated = a level of the plant's `reconciliation_sla` policy whose role the caller holds, or the third rejection;
  - due, overdue, waiting for data and escalation are the server's; `asOf` on every page.
- `GET /v2/rca-actions?mine=true&status=…` (20 per page, due first, undated last).
- `GET /v2/tasks?assignedToMe=true&statuses=Open,In Progress&sort=dueDate` (20 per page).
- No figures and no money anywhere on the page. Plant time: HDPE-TRAIN Asia/Tehran, the demo plant UTC; the shell names the zone.
- Checked against:
  - the code (files in `what-goes-what-stays.md`);
  - the before captures: `evidence/pages/36-my-work/before/` (admin 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid) and `evidence/pages-demo/36-my-work/before-demo/` (the demo plant's manager at 1440 and 390, 20 overdue escalated periods).

The page crosses three areas:
- **Table A**, pla-sme: the Periods tab (period preparation, review, escalation) and its approvals link.
- **Table B**, rca-sme: the RCA actions tab, and the Tasks tab (tasks carry RCA work).
- **Table C**, downtime-sme: stop coding and verification, which My work does not list today. Most rows are n/a, and U1 raises Ask 4.

#### Table A — pla-sme (§6), for the Periods tab and its approvals link

Basis: ledger — none (the queue shows no figure) · window: ended periods of the last 62 production days, not a PLA window · revision: each period's current workflow state (not approved) · grain / basis: each period's own (HDPE-TRAIN day + declared; demo plant shifts, computed).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Rows first on the demo plant. But farid, neda and any role without a period role open on a tab the default policy never fills ("Nothing waiting for you", role-farid.png, role-neda.png). | ask | Ask 1 → readers without a period role open on RCA actions (ruling 19). |
| U3 | Every element serves a reader | Group counts "(20)" count one loaded page, not the queue; "Open" repeats the row's click. | fix | Counts go (ruling 4); the Period cell is the link (ruling 8). |
| U4 | Work actions where the decision is made | My work submits and approves nothing; it routes. A review row opens Reconciliation, while the approval card, the coding gate and the deadlines are on Review & close (`review-section.tsx`). | ask | Ask 2 → a submitted period opens Review & close (ruling 9). |
| O1 | Question → answer → drill | Groups, then rows, then the period page. | pass | Kept (ruling 4). |
| O2 | Statement rows in the owner's order | No statement here. | pass | Not on this page. |
| O3 | Scope stated once, before what it governs | The queue's scope (62 days, plan-covered, by role) is said nowhere; the ⓘ gives the order and the policy only. | fix | The help's "Which periods" and "Who sees which" (ruling 11). |
| O4 | Hands on in work order; back links keep context | No foot strip. Pending approvals links here ("Period preparation & escalations"), but My work does not link back. The period page has no way back to My work. | ask | Foot strip (ruling 3); Ask 3 → "Pending approvals ↗" (ruling 20). The period page's way back is flagged for page 10 (`build-tasks.md`). |
| M1 | Labels match GLOSSARY | "Prepare and submit", "Review and approve", "Escalated to you", "Waiting for data", "Overdue", "Rejected n×", "No approved plan covers this period" (shared wording). | pass | "Escalated to <role>" on escalated rows (ruling 7). |
| M2 | Unit once, currency named | No quantity or amount. | pass | Not on this page. |
| M3 | Signs as sent | No figure. | pass | Not on this page. |
| M4 | Each figure's basis on screen or in help | The deadlines' basis ("the plant's reconciliation policy") sits in an ⓘ on the first group card only. | fix | One help on the one card (rulings 4, 11). |
| M5 | Percentages name their whole | None. | pass | Not on this page. |
| M6 | Same word, same figure | "Overdue" is the server's "current stage past its due time", the same verdict as the period grid and the period page (D17). | pass | — |
| M7 | OEE kind labelled | None. | pass | Not on this page. |
| M8 | Plant dates, digits, calendar; zone once | "2026-10-13" (entry format) and "2026-10-14 14:30 (+00:00 UTC)" on every row. | fix | "13 Oct", "14 Oct 14:30", the zone in the shell (rulings 6, 8, 21). |
| C1 | Everything of today in "what stays" | Groups, every column's facts, the plan-less row, the pager, the empty, loading and error states, row opening. | pass | — |
| C2 | Warnings stay visible | Overdue, Waiting for data, Escalated, Rejected n×, no plan: all on the row today, Overdue 21 times. | pass | Overdue once per group, as the heading's badge (ruling 5); the others stay in the Due cell (ruling 6). |
| C3 | Identity checkable | No statement. | pass | Not on this page. |
| C4 | Optional rows when non-zero | No statement. | pass | Not on this page. |
| C5 | Export rules kept | No export. | pass | Not on this page. |
| D1 | Every row links its rows | Each row opens its period; a plan-less row says why it cannot. | pass | The Period cell is the link (ruling 8). |
| D2 | Drill keeps scope | The target is one period; no scope to carry. | pass | — |
| D3 | A figure without a target says why | "No approved plan covers this period · Plans ↗". | pass | Kept (ruling 8). |
| D4 | Target total matches the source | No totals. | pass | Not on this page. |
| D5 | Event ↔ accounting links survive | Not on this page. | pass | Not on this page. |
| S1 | Incomplete said once | No totals. The page counts are covered under U3. | pass | — |
| S2 | Provisional marker rules | No figures. | pass | Not on this page. |
| S3 | Empty names what is missing | "Nothing waiting for you · No ended period of the last two months needs your action." | pass | Kept, inside the card (ruling 17). |
| S4 | Unknown stated with a reason | While waiting for data, Due reads a bare lower-case "paused" beside the "Waiting for data" badge. | fix | The badge only, as page 9's Due cell (ruling 6). |
| S5 | No cross-unit totals | No totals. | pass | Not on this page. |
| S6 | Declared mode | HDPE-TRAIN's day periods carry no shift ("HDPE Extruder 1 · 29 Oct"). | pass | — |
| S7 | Mixed regime keeps row wording | Each row its own shift or day. | pass | — |
| S8 | Loading and errors: one Retry per request | One request, one error with Retry. | pass | Kept inside the card (ruling 4). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Captures for all, plus neda; HDPE-TRAIN empty for everyone; the demo plant as manager. | pass | Filled states checked at build on the demo plant. |
| R2 | omid: no money, layout reads | No Periods tab; no money anywhere. | pass | — |
| R3 | Approve follows role sets and separation of duties | The server never lists one's own submission for review; the approval itself happens on the period page. | pass | — |
| R4 | Finance inputs not editable here | None. | pass | Not on this page. |

#### Table B — rca-sme (§5), for the RCA actions tab and the Tasks tab

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | Action owners (leila, omid, farid) update their own actions on the investigation; reza follows his. Every reader follows their open tasks. | pass | — |
| U2 | First screenful answers that reader's question | omid opens on RCA actions. farid, whose work is RCA actions, opens on an empty Periods tab. | ask | Ask 1 (ruling 19). |
| U3 | Work actions where the decision is made, by role set | The list is read-only. A row opens the action on its investigation, where owners record progress and evidence and a verifier marks it done. Tasks complete on the task page. | pass | — |
| O1 | Why → what we know → what we do → did it work | A work list, not an investigation. | pass | Not on this page. |
| O2 | The header states the object once | h2 "My RCA actions" under the tab "RCA actions"; an Owner column that always reads the reader. | fix | Titleless card (ruling 13); Owner column goes (ruling 14). |
| O3 | Workflow near the move; foot strip in work order | No foot strip. | fix | "Next: Tasks →" (ruling 3). |
| M1 | GLOSSARY words | "RCA actions", "Investigation", "Task". "All RCA actions" opens all *my* actions. | fix | "All my RCA actions ↗" (ruling 13). |
| M2 | Hypothesis / verified causes apart | No causes. | pass | Not on this page. |
| M3 | No absent value shown as a value | "No due date"; tasks "Not linked" (page 27). | pass | — |
| M4 | Tones from one source; overdue warning; priority neutral | Pages 18 and 27 tones: open neutral, in progress info, done success, cancelled neutral, Overdue warning with glyph, priority neutral. | pass | Kept. |
| M5 | Verdicts as sent | None in these lists. | pass | Not on this page. |
| M6 | Approved loss with unit, currency, basis | None. | pass | Not on this page. |
| M7 | No blame wording | Titles are the users' own. | pass | — |
| M8 | No violet unless AI | None. | pass | — |
| C1 | Everything of today in "what stays" | Status choices and words, the action table, the full-list link, the task table, "All my tasks", pagers, row opening. | pass | — |
| C2 | Warnings stay visible | Overdue on actions and tasks. | pass | — |
| C3 | Evidence traceable | Not evidence. | pass | Not on this page. |
| C4 | Actions keep owner, due, status together | Every row is the reader's own action (the request is `mine`); due and status sit together; verification is on the investigation. | pass | The help says "actions you own" (ruling 13); the Owner column goes (ruling 14). |
| D1 | Case ↔ trigger ↔ events | Not on this page. | pass | Not on this page. |
| D2 | Case ↔ approved loss | Not on this page. | pass | Not on this page. |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks | An action row and its Investigation link open the action on the investigation's Recommendations & actions. A task's "Investigation" / "Investigation action ↗" opens the case. A task row opens the task with `?back=`. | pass | Kept. |
| D4 | Counts drill to filtered lists | No counts. | pass | Not on this page. |
| D5 | Drills keep scope in the URL | The RCA actions status is component state, so Back from the investigation, or a shared link, loses "Done" or "All". | fix | `?status=` in the band (ruling 12). |
| S1 | Case states | Not cases. | pass | Not on this page. |
| S2 | Overdue actions and requests: warning | Warning badge with glyph (D17). | pass | — |
| S3 | What is missing is said | The empty lists read "No data for these dates · Try other dates or units" (role-omid.png), not "No open RCA actions." or "No open or in-progress task is assigned to you." | fix | The list's own text (ruling 17). |
| S4 | Verification states | The action's verification lives on the investigation. | pass | Not on this page. |
| S5 | AI unavailable | No AI. | pass | Not on this page. |
| S6 | Loading, empty, error distinct | The empty text reads like a date-filter result. | fix | Ruling 17. |
| R1 | Checked as admin, reza, omid, sara, leila, farid | omid's capture shows RCA actions; the others show Periods first. | pass | Each tab checked per role at build. |
| R2 | Writers vs readers | My work writes nothing: no Mark complete (page 27 `canWrite: false`), no status change. | pass | — |
| R3 | Owners update only their own action; never "mark done" | The list reads only; the investigation enforces it (`action-owner-access.ts`). | pass | — |
| R4 | Approve / reopen only for an independent approver | No approvals of investigations here. | pass | Not on this page. |
| R5 | omid: no money, "My RCA actions", layout reads | No money column. The same list as his `/rca` page. Older task descriptions may carry "Estimated cost" (page 27 Ask 4 stopped it for new tasks). | pass | One shared body for both pages (ruling 15); stored descriptions flagged (page 27). |

#### Table C — downtime-sme (§6), for stop coding and verification

My work lists no stop today. These checks ask whether it should, and that the page never hides or mislabels stop work.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | omid's main on-shift work (code and close stops), and reza's and shirin's (verify coding), are not in My work. They live in the Event Hub ("Not coded", "Not verified") and in reminders. | ask | Ask 4 → not now; the help names where they live (ruling 26). |
| U2 | Decision in one line | "What is waiting for me" — periods, actions, tasks. | pass | — |
| U3 | Writer reaches Code / Close in one click | n/a: no stop shown. | pass | — |
| U4 | Reliability page shows failures, exposure, repair | n/a: not a reliability page. | pass | — |
| O1 | Band before figures | n/a: no figures. RCA actions gets a band for its one control (ruling 12). | pass | — |
| O2 | Headline, breakdown, records | n/a. | pass | — |
| O3 | Definitions behind `?`; tabs for distinct questions; foot strip | ⓘ on one card; tabs for three queues; no foot strip. | fix | Help per card (ruling 18); foot strip (ruling 3). |
| M1 | Unit and basis on every figure | n/a: no figures. | pass | — |
| M2 | Availability denominator | n/a. | pass | — |
| M3 | MTBF / MTTR basis | n/a. | pass | — |
| M4 | Schedule classes apart | n/a. | pass | — |
| M5 | Calendar vs scheduled vs period window | The queue's window is periods, not calendar time. The help says so. | pass | Ruling 11. |
| M6 | Micro-stops | n/a. | pass | — |
| M7 | One duration format; plant zone | No durations. Times carry the zone on every row. | fix | Zone once (ruling 21). |
| M8 | Glossary words | No "stop" or "event" on the page. | pass | — |
| M9 | Lost quantity basis | n/a. | pass | — |
| M10 | Equivalent downtime apart | n/a. | pass | — |
| C1 | Nothing removed | Nothing removed. | pass | — |
| C2 | Uncoded stops present | n/a: no stop list. The period's coding gate (95 % to submit) is on Review & close, where Ask 2 sends a submitted period. | pass | — |
| C3 | Not-classified time | n/a. | pass | — |
| C4 | Ongoing and carry-in | n/a. | pass | — |
| C5 | Totals include the absent | n/a: no totals. | pass | — |
| C6 | Each fact once | Overdue 21 times, escalation twice per row, the zone per row. | fix | Rulings 5, 7, 21. |
| D1 | Each KPI opens its rows | n/a. | pass | — |
| D2 | Drill states its filters | n/a. | pass | — |
| D3 | Stop row opens the event page | n/a. | pass | — |
| D4 | "Not coded" opens uncoded stops with Code | n/a. | pass | — |
| D5 | No fake failure list | n/a. | pass | — |
| D6 | Loss → accounting; Start investigation | n/a. | pass | — |
| S1 | Loading keeps context | The tab row and the card stay while a list loads. | pass | — |
| S2 | Empty says why | The RCA actions and Tasks empty texts are wrong (Table B, S3). | fix | Ruling 17. |
| S3 | Error keeps the other panels | One list per tab, with Retry. | pass | — |
| S4 | Ongoing | n/a. | pass | — |
| S5 | Uncoded / unverified / verified distinct | n/a. | pass | — |
| S6 | Null with a reason | "No approved plan covers this period"; "No due date". | pass | — |
| S7 | Partial data | n/a. | pass | — |
| S8 | MQTT feed gaps | n/a: the feed belongs to Integration. | pass | — |
| S9 | Declared plant | HDPE-TRAIN's day periods are listed like any period. | pass | — |
| S10 | Provisional / Approved once | n/a. | pass | — |
| R1 | Operator: Code / Close, no money, no export | omid: no money, no export; no stop actions on this page (Ask 4). | pass | — |
| R2 | Accountant read-only, no dead buttons | sara: no write control on the page. | pass | — |
| R3 | Verifier | n/a: verification happens in the Event Hub. | pass | — |
| R4 | Reliability engineer | farid: his actions (Ask 1 sets his first tab). | pass | — |
| R5 | Separation of duties with a non-admin persona | Shown by the server: a reviewer never sees their own submission. Checked as sara at build. | pass | — |

#### Owner decisions (one per "ask")

1. **Ask 1 (A-U2, B-U2): Which tab opens first for a reader without a period role?** — Recommended: **RCA actions**, with Periods still listed, because the first screenful must answer the reader's question, and the default policy never gives a reliability or quality role a period.
2. **Ask 2 (A-U4): Where should a queue row open?** — Recommended: **a submitted period opens Review & close, a period still to prepare opens Reconciliation**, because the reviewer's decision, the coding gate and the deadlines sit on Review & close (the same section Pending approvals opens).
3. **Ask 3 (A-O4): How should My work and Pending approvals meet?** — Recommended: **a "Pending approvals ↗" link in the Periods card head**, because Pending approvals already links here, and a tab would repeat page 41.
4. **Ask 4 (C-U1): Should My work list stops to code or verify, or evidence requests?** — Recommended: **not now**; the help names where that work lives. Stop coding is unit work with its own list and reminders, and evidence requests are not Tasks by decision (DECISIONS 2026-10-19 M5).

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| rca-sme T1 (Overdue danger in the app) | Already warning on every My work list since D17 | Kept (rulings 5, 6) |
| rca-sme G3 (owner and due date optional on actions) | "No due date" on action rows | Kept |
| pla-sme personas: reza "My work" | reza's queue = review + manager-level escalations + prepare | Readers and decisions above |
| rca-sme page checks, "My work (36): own actions, status filter To do / Done / All, overdue" | All three kept | Status in the band and the URL (ruling 12) |
| DECISIONS 2026-10-15 (default escalation roles: production accounting at 48 h, manager approvers at 72 h) | Why farid and neda never see a period | Ask 1; the help states no plant values (ruling 11) |
| DECISIONS 2026-11-13 Overdue warning, escalation info, waiting and rejections neutral | The Due cell's badges | Kept |

No point remains where no option could be recommended.
