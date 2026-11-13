### SME & functional check — Investigation workspace (`/rca/:caseId/*`)

Question the page answers: Why this investigation exists, what is known, what was decided and done, whether it worked, and what it needs next to move on — one case at a time, tab by tab.

Readers and decisions:
- farid (reliability_engineer, facilitator and team lead) → collect evidence, analyse, record causes, plan and verify actions, accept the investigation, request closure.
- leila (production_engineer) and omid (operator), team members and action owners → bring requested evidence; move their own action to in progress and record its completion evidence (omid without money).
- maryam / reza (manager_approver, independent) → approve or reject the closure, reopen, decide baseline corrections; reza also writes as an RCA writer when not a participant.
- sara (production_accountant) and neda (quality / lab approver) → read the approved loss that justified the case and its outcome.
- admin (SuperAdmin) → everything; decisions marked self-decided.
- No maintenance-planner role exists (work orders are linked by number only).

Basis: `GET /v2/rcas/:id`, `/readiness`, `/links`, `/outcome`, `/actions`, `/causes`, `/analyses`, `/history` (keyset, 20 a page, `totalCount`), `/rca-reevaluations`, `GET /rca-policies/current`; band selector `GET /v2/rcas?q=` (20 a page). Money only with `canViewMoney` (the server redacts it too). Plant time for every date, due days are plant days; exports keep ISO / UTC. Writes refused on a closed case (409 `CASE_CLOSED`). Evidence: before screenshots (closed HDPE-TRAIN case; draft from the Phase 0 baseline); code read for open-case states.

Note: the brief points at "rca-sme §6" for the format; in the skill the output contract is §5 and the red flags are §6. Both are used below.

#### Table A — rca-sme (§5)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions"; every role's view read from the code, the closed case seen as admin, reza, farid, leila, omid, sara, neda. | pass | — |
| U2 | First screenful answers that reader's question | Overview: the breadcrumb, h1 and a meta row of nine facts, then the checklist; the Workflow card (the move) is in the side column, with its button at the bottom after the long residual-risk text (overview/1440-day.png). | fix | Case strip with the case once (ruling 4); the Workflow card leads with what its reader decides now (ruling 13). |
| U3 | Work actions where the decision is made, by server role set | Moves in the Workflow card (approver-only moves filtered by `approver.canApprove`); action status, Verify now, Mark done on the action row; owners' own-action controls; Delete in the header. | pass | Delete moves to the Definition card (ruling 12); disabled moves say why (ruling 14). |
| O1 | Why → what we know → what we will do → did it work → history | Tabs in that order: Overview (why, definition), Evidence, Analysis, Recommendations & actions, Links & outcome, History. "Why this case" is split between the header trace and Links. | ask | Ask 1 → keep the six tabs (A); the strip carries the trigger and approved loss on every tab (ruling 4); foot strip "Next: …" (ruling 6). |
| O2 | Header states the case once; body does not repeat it | Status three times on Overview (header, stepper, Workflow "Status"); the title twice (breadcrumb, h1). | fix | Strip once; Workflow drops "Status"; title in the band only (rulings 1, 4, 13). |
| O3 | Workflow and blockers near the move; foot strip in work order | Blockers sit above the move buttons inside the Workflow card; on a closed case the result facts and Reopen are mixed in one list; no foot strip. | fix | Order by state (ruling 13); foot strip (ruling 6). |
| M1 | GLOSSARY words | "Investigation", "Stop", "Action", "Recommendation", "Evidence request" used; "Case definition" link (GLOSSARY: never "case"); "Evidence" for both case evidence items and a link's package; History lists table-like names. | fix | "Definition" (ruling 23); "Evidence package" (ruling 39); History in words (ruling 42). |
| M2 | Hypothesis, verified cause, root / direct / contributing distinct | Typed causes grouped by kind; logic-tree unverified Cause nodes carry a red "Root cause" badge and are counted as "root causes"; typed causes without evidence look like proven ones. | ask | Ask 3 → "Cause (not verified)" neutral, "Confirmed root cause" success, counts reworded, "No supporting evidence linked" (ruling 27). |
| M3 | No absent value shown as a value | Null priority "Medium" (K2); evidence type "Note", request status "Pending", verified "No" (K3); verifier and method "—". | ask | Ask 4 → "Not set", "Not recorded", "No request", "Not verified", "Not named", "Not stated". |
| M4 | Tones: one source, glyph, overdue warning, classification neutral, no red for unverified | Status badges without glyphs; verdict badges in primary / destructive / secondary looks; priority Critical red, High amber; Closure review info; diagram severity red; FMEA "needs action" red text; Overdue already warning (D17); "Retired" warning. | ask | Ask 2 (Closure review warning; priority and severity neutral); ruling 10 (one tone map with glyphs; verdict tones); rulings 29, 31. |
| M5 | Verdict words and reasons as sent; coverage and policy version visible | "Effective" / "Not effective" / "Not enough evidence yet" with rates, coverage ("State-data coverage: after the action 2.4 % (minimum 95 %)"), reasons and "Thresholds frozen from RCA policy v1" inside "Evidence & effectiveness"; the case verdict in the Workflow card. | pass | Verdict as a status badge (ruling 10); the words and reasons unchanged. |
| M6 | Approved loss names unit, currency, value basis | Header "Approved loss 28.00 t / 4,200.00 USD" (no basis, no link); Outcome names the basis ("Value basis: Contribution margin" and the server's sentence) but repeats the currency ("USD: 4,200.00 USD"); recommendation Est. cost has no currency. | ask | Strip figure links to the Outcome where the basis stands (Ask 5); currency once (ruling 41); Ask 7 for Est. cost. |
| M7 | No blame wording | Refused root-cause phrases enforced by the server and shown in the 5-Why checklist; placeholders name conditions ("Lubrication interval too long"). | pass | Refused phrases named in the 5-Why help (ruling 25). |
| M8 | No violet unless labelled AI | No AI exists; nothing violet; similar investigations and triggers are rule-based. | pass | — |
| C1 | Every field, column, filter, tab, state, link, hidden item in "what stays" | Regions and tools tables list them; the Export menu's five items, the disclosures and the role-hidden controls are named. | pass | — |
| C2 | Warnings stay visible | Closed (banner, writers only), re-evaluate notice, self-decided badge, money hidden, coverage below minimum (in the verdict), run-hour policy note, locks (causes lock only inside an ⓘ). | fix | Read-only chip for writers and readers (ruling 4); visible "Locked" on Causes (ruling 31); notes under the strip (ruling 7). |
| C3 | Evidence keeps traceability and package | Evidence item: source, observed at, collected by / at, verified by / at, supports, files, time series; each link's package (revisions, cause, trend window, recurrence, approved impact at link time). | pass | Kept; "Evidence package" wording (ruling 39). |
| C4 | Actions keep owner, due, status, verifier, evidence, window, verdict together | Head line (title, status select, verification chip) and facts line (type, owner, due, verifier, method, claim); evidence, window, baseline and verdict in the disclosure. | pass | Head line and facts line kept adjacent; status as a badge when not editable (ruling 34). |
| D1 | Case ↔ trigger event ↔ linked events both ways | "Triggered by" links to the first linked event; "+n more events" to Links; event rows link to `/events/:id`; the event page's RCA panel links back. | pass | Kept in the strip and Links (rulings 4, 39). |
| D2 | Case ↔ approved loss lines ↔ period accounting; a figure without a target says why | Approved loss has no link; loss-line rows show no target text and no link (K4). | ask | Ask 5 → approved loss to Outcome, loss-line rows named and opening their cause stop or saying why; a period link waits for a route by period id (build-tasks, out of scope). |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks | Recommendation rows list their implementing actions (links to `#action-<id>`), "Create action for this recommendation"; actions show "Implements: …", the task link and Create task. | pass | — |
| D4 | Counts and tiles drill to filtered lists | No count tiles here; the tool tiles open their tools; recommendation action chips open the actions. | pass | Count pills that only repeated rows go (rulings 18, 32, 34). |
| D5 | Drills keep scope in the URL | Tabs keep the query; the closed note links `#rca-workflow`; gate links open the tool, definition or `#causes`. | pass | The band's main exit returns to the list with its query (ruling 3). |
| S1 | Each case state reads correctly | Draft (baseline: Start the investigation), In progress, Analysis (accept blockers), Monitoring, Closure review (approver note), Closed (result, Reopen), reopened (History "Status: Closed → Analysis"). Closed shows as a numbered "current" stage. | fix | Closed stage reached ✓ (ruling 11); Workflow card per state (ruling 13). |
| S2 | Overdue actions and requests: warning | `ActionOverdueBadge` and `TaskOverdueBadge` are warning with glyph (D17). | pass | — |
| S3 | Missing things say what is missing | "No evidence yet / Nothing collected yet.", "No actions yet.", "No approved loss yet", "Not verified yet", "No baseline: this action is not verified.", "No claims.", "No verified action yet." | pass | — |
| S4 | Verification states | "No verification planned", "Verification window open", "Verification due", verdict words; as an outline chip without tone. | fix | Status badges from one map (ruling 10). |
| S5 | AI unavailable | Not on this page (no AI). | pass | — |
| S6 | Loading, empty, error distinct | `DataState` per card; errors with Retry; a failed list is never "No …". | pass | Band and strip stay while loading (ruling 45). |
| R1 | Checked as admin, reza, omid, sara, leila, farid, maryam | Screens for admin, reza, farid, leila, omid, sara, neda (closed case); maryam read from the code (same as reza; independent). | pass | Build checks each role on screen, plus maryam on a Closure-review case. |
| R2 | Writers vs readers: hidden or disabled with reason; read-only hint for others | Readers see no edit controls and no hint; writers on a closed case see the banner; read-only action rows show a disabled select with no reason. | fix | Read-only chip with its reason (ruling 4); status badge instead of a disabled select (ruling 34). |
| R3 | Owners see and update only their own action; never mark done | `actionAccessOf` (open / in progress, evidence) and `useDoneBlockedReason` ("You own this action, so someone else checks the evidence…"). | pass | — |
| R4 | Approve / reject / reopen only for an independent approver; others see who can | Approver moves filtered by `canApprove`; "Waiting for an independent manager approver" in Closure review; on a closed case non-deciders see nothing about Reopen; reza's disabled Reopen gives no reason. | fix | "Reopening needs an independent manager approver and a reason." (ruling 15); disabled moves say why (ruling 14). |
| R5 | omid: no money, his actions only, layout reads | No Export PDF, tonnes only, no Est. cost, no claim, no Claimed avoided loss box; the outcome grid then has two boxes. | pass | Outcome columns reflow to two (ruling 41). |

Owner decisions (one per "ask", see the map's "Asks for the owner"):
- O1 → **Ask 1**: keep the six tabs as six questions in work order — Recommended: A, because each answers its own question of the RCA chain and has its own readers (rca-sme O1; page 10's precedent).
- M2 → **Ask 3**: unverified causes read as candidates — Recommended: A, because a hypothesis is never shown as a verified root cause (invariant 1; T4, P3).
- M3 → **Ask 4**: absence words — Recommended: A, because absence is not a value (invariant 16; K2, K3).
- M4 → **Ask 2**: Closure review warning, priority and severity neutral — Recommended: A, because Needs review = warning and severity is classification (design system §4, §13 rules 5–6; C1-10 / C1-11).
- M6 → **Ask 7**: Est. cost has no currency — Recommended: A (keep as typed, say so, add a field later), because every amount must name its currency and guessing one mislabels IRR.
- D2 → **Ask 5**: trace drills — Recommended: A, because every case shows what justified it one click from its source (invariant 5; K4).
- (invariant 10, K6) → **Ask 6**: the checklist stays as a visible guide — Recommended: A, because the browser checklist is a guide, never the gate.

#### Red flags (rca-sme §6) seen on this page

| Red flag | Today | Proposal |
|---|---|---|
| Red "Root cause" badge on an unverified node | Yes (logic tree) | Ask 3 |
| Typed cause without evidence shown like a proven one | Yes | Ask 3 ("No supporting evidence linked") |
| "Verified" on an evaluated action | No (fixed by QA M2: the verdict word shows) | — |
| Violet / "AI" on rule-based content | No | — |
| Outcome figures summed or netted | No | Three columns kept apart (ruling 41) |
| Overdue in danger red | No (D17) | — |
| Priority or class coloured as severity | Yes (priority; diagram severity) | Ask 2 |
| Null priority shown as "Medium"; no request shown as "Pending" | Yes | Ask 4 |
| Progress checklist shown as the gate | Partly (rule hidden in an ⓘ) | Ask 6 ("Guide" badge) |
| Root cause repeated in header, overview, causes and tools | No (two authoritative places; tools keep theirs) | Kept (map "What stays") |
| Close or reopen shown to a participant | No; but non-deciders are not told who can | Ruling 15 |
| Approved loss with no unit, currency, basis or drill | No drill in the header | Ask 5 |
| Money on an operator's screen, or an empty money slot | No | — |
| A new link or edit offered on a closed case | No | Kept (ruling 46) |

#### Table B — pla-sme (§6), for the approved loss in the strip and the Outcome card

Question: what approved production loss justified this investigation, in which unit, currency and valuation view? Basis: plan ledger, approved revisions only, value view frozen in the periods' approval snapshots; never drafts.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas with decision | sara (approved loss), reza / maryam (closure), farid, omid (tonnes). | pass | — |
| U2 | First screenful answers it | The figure sits in the strip on every tab. | pass | Ruling 4. |
| U3 | Every element serves a reader | Value basis line, provisional exchange rate, not-valued counts: sara and reza. | pass | — |
| U4 | Work actions where decided | No approval or export of loss figures here (the case PDF is a case export). | pass | — |
| O1 | Question → answer → drill | The strip's figure opens nothing. | ask | Ask 5 (to Outcome). |
| O2 | Statement rows in order | Not on this page. | pass | — |
| O3 | Scope once before the figures | Approved revisions only: said in the basis sentence. | pass | Basis sentence in the Outcome help (ruling 41). |
| O4 | Hands on in work order | Foot strip absent. | fix | Ruling 6. |
| M1 | GLOSSARY labels | "Approved loss", "Approved historical loss", "Not valued". | pass | — |
| M2 | Unit once; every amount names its currency | "USD: 4,200.00 USD" twice; Est. cost no currency. | fix / ask | Ruling 41; Ask 7. |
| M3 | Signs as sent | Amounts as sent. | pass | — |
| M4 | Basis on screen or in help | Value view visible; the sentence under the figure. | pass | Sentence into the help, view stays visible (ruling 41). |
| M5 | Percentages name their whole | No percentage. | pass | — |
| M6 | Same word, same field | "Approved loss" (strip) and "Approved historical loss" (Outcome) are the same server figure (`approvedHistoricalLoss`). | pass | Help says so. |
| M7 | OEE kind labelled | Kind per row ("Availability: 28.00 t"). | pass | — |
| M8 | Dates and digits per plant | Digits by `useNumberFormat`; package dates ISO-like. | fix | Ruling 43. |
| C1 | Everything kept | Yes. | pass | — |
| C2 | Warnings visible | Provisional exchange rate, not valued (n of m lines). | pass | — |
| C3 | Identity checkable | No identity; lines count shown. | pass | — |
| C4 | Optional rows when non-zero | Per kind rows only when present. | pass | — |
| C5 | Export rules | Case PDF for money roles only; CSV drops money columns for operators. | pass | — |
| D1 | Every figure links to its rows | Strip figure and loss-line rows: none. | ask | Ask 5. |
| D2 | The drill keeps the scope | — | pass | — |
| D3 | A figure without a target says why | Loss lines without a cause stop: nothing said. | ask | Ask 5 ("No cause stop: a period line"). |
| D4 | Target total matches or difference stated | Outcome figure = sum of the linked lines' approved impact, the same server figure as the strip. | pass | — |
| D5 | Event ↔ accounting links | The linked stop's event page keeps "View accounting". | pass | — |
| S1 | Incomplete stated once | Not valued lines counted. | pass | — |
| S2 | Provisional marker | Approved only: no provisional figures here. | pass | — |
| S3 | Empty names what is missing | "No approved loss yet (no approved period carries a line of this cause)." | pass | — |
| S4 | Unknown stated | "Not valued (n of m lines without a value)". | pass | — |
| S5 | Mixed units | One row per kind and unit; one value per currency; never added. | pass | — |
| S6 | Declared mode | HDPE-TRAIN's approved lines come from declared production loss events; the figure needs no other wording. | pass | — |
| S7 | Mixed regime | Not on this page. | pass | — |
| S8 | Loading keeps labels | Card states. | pass | — |
| R1 | Roles checked | admin, reza, omid, sara, leila, farid (+ neda). | pass | — |
| R2 | omid: no money; layout reads | Tonnes only, no Claimed box. | pass | — |
| R3 | Approve / certify role sets | Not on this page. | pass | — |
| R4 | Finance inputs not editable | Not on this page. | pass | — |

#### Table C — downtime-sme (§6), for the trigger stop, the evidence package and the effectiveness exposure

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | farid (reliability), omid (team member). | pass | — |
| U2 | Decision in one line | Not a stop page; the trigger stop is one click away. | pass | — |
| U3 | Writer reaches Code / Close | Not on this page (stops are coded on the event page; RCA flows never write coding). | pass | — |
| U4 | Reliability shows failures, exposure, repair | Effectiveness shows same-mode incidents, known run hours, coverage, MTBF lower bound (zero repeats). | pass | — |
| O1 | Band before figures | Band and strip first (rulings 2, 4). | pass | — |
| O2 | Headline, breakdown, records | Not a stop page. | pass | — |
| O3 | Definitions behind `?`, tabs for distinct questions, foot strip | ⓘ everywhere; no foot strip. | fix | Help per card (ruling 8); foot strip (ruling 6); tabs Ask 1. |
| M1 | Unit and basis on every figure | Baseline "n same-mode incidents, 3 h 25 min downtime, 24 known run hours"; rates "per 1,000 run hours". | pass | — |
| M2 | Availability denominator | No availability figure. | pass | — |
| M3 | MTBF basis and failure definition | "MTBF at least n h (95 %)" from known run time (rca-exposure-v3). | pass | Help names the basis (Actions help). |
| M4 | Schedule classes | Not on this page. | pass | — |
| M5 | Calendar vs scheduled vs period window | Verification window "Verify from / until" plant days; exposure = known state time. | pass | — |
| M6 | Micro-stops | Not on this page. | pass | — |
| M7 | One duration format; plant zone | Baseline downtime and "without data" use `formatDuration` long, not `DurationText`; dates ISO-like. | fix | Rulings 36, 43. |
| M8 | Glossary words | "Stop · 17 Oct 08:00", "Investigation". | pass | — |
| M9 | Lost quantity basis | Approved loss (Table B). | pass | — |
| M10 | Equivalent downtime apart | Not on this page. | pass | — |
| C1 | Nothing removed | Yes. | pass | — |
| C2 | Uncoded stops present | Evidence package "Cause: Not coded" when uncoded. | pass | — |
| C3 | Not-classified time | Not on this page. | pass | — |
| C4 | Ongoing and carry-in | An open trigger event is "provisional" in recommendations (page 18 / event page). | pass | — |
| C5 | Totals include the absent | Unknown state time never counted as run time; coverage shown. | pass | — |
| C6 | Each fact once | Status thrice, count pills. | fix | Rulings 4, 13, 18, 32, 34. |
| D1 | Each figure opens its rows | Trigger stop link; recurrence counts in the package ("same asset 2 · same reason 3") open nothing. | pass | Kept: package counts are frozen facts at link time, not live lists (help says so). |
| D2 | Drill says which filters it carries | Not on this page. | pass | — |
| D3 | Stop row opens the event | Yes. | pass | — |
| D4 | Not coded opens uncoded stops | Not on this page. | pass | — |
| D5 | No fake failure list | Same-mode incidents counted by the server; no failure list shown. | pass | — |
| D6 | Loss → accounting; Start investigation where seen | The trigger stop's event page holds both. | pass | — |
| S1 | Loading keeps context | Band and strip stay (ruling 45). | pass | — |
| S2 | Empty says why | "No baseline: this action is not verified." | pass | — |
| S3 | Error keeps panels | Per card. | pass | — |
| S4 | Ongoing | Not on this page. | pass | — |
| S5 | States distinguishable | Not on this page. | pass | — |
| S6 | Null "—" with reason | "Not available: <reason>" for the fault tree; verifier "—" (Ask 4). | ask | Ask 4. |
| S7 | Partial data | "State data covers X % of the window (… without data, not counted as run time)". | pass | — |
| S8 | MQTT gaps | The trigger stop came from MQTT on HDPE-TRAIN; feed health belongs to Integration. | pass | — |
| S9 | Declared plant | Approved loss from declared events (Table B, S6). | pass | — |
| S10 | Provisional / Approved once | Approved only. | pass | — |
| R1 | Operator | omid: no money, his own action only (open case). | pass | — |
| R2 | Accountant read-only | sara: no write control, no dead buttons once the read-only select becomes a badge. | fix | Ruling 34. |
| R3 | Verifier | Action verification follows separation of duties (named verifier, never the owner). | pass | — |
| R4 | Reliability engineer | farid: everything a writer has; Verify now. | pass | — |
| R5 | Separation of duties with a non-admin persona | Done by someone other than the owner; checked as farid on leila's action at build. | pass | — |

#### Doc-code gaps this page touches (`.claude/skills/rca-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| G1 production_engineer writes RCA (guide) | leila reads and works her own action only | Code kept; read-only chip says who changes investigations (ruling 4) |
| G2 accept gate always needs 5-Why and FMEA (guide) | Blockers come from the server | Server words kept |
| G3 owner, due, window required (guide) | "No owner", "No due date" shown | Kept; Ask 4 adds "Not named" / "Not stated" |
| G7 logic tree "failure, modes, hypotheses" | Tile and dialog words promise levels that do not exist | Rulings 23, 27 |
| G8 reopen role | Reopen only for the independent approver | Ruling 15 says so to others |
| K2, K3 absence as values | Strip, definition, evidence | Ask 4 |
| K4 no drills on approved loss and loss lines | Strip, Links | Ask 5 |
| K5 five root-cause places | Two authoritative places kept; tools keep their own | Kept (no copies added) |
| K6 browser checklist vs gate | Progress | Ask 6 |
| T1 overdue tone | Already warning (D17) | — |
| T2 priority tones, T3 Closure review tone | Strip | Ask 2 |
| T4 red unverified root cause | Logic tree | Ask 3 |
| P1 5P list | "Parts, Paper, People, Place, Process" kept as built | Not changed (data list) |
| P3 typed causes without verification | Causes card | Ask 3 (evidence stated) |
| P5 no cut sets | Fault tree | Said in the help (ruling 28) |

No point remains where no option could be recommended.
