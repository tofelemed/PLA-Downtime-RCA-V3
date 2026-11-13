### SME & functional check — RCA Analysis list (`/rca`)
Question the page answers: Which investigations need me now, which actions are due, and which stops has a trigger flagged for a decision?

Readers and decisions:
- farid (reliability_engineer): his open investigations (status, target close, overdue actions); which recommendation to turn into an investigation, link or dismiss; opening a new investigation.
- reza and maryam (manager_approver): the portfolio by status, which investigations wait in Closure review (to approve or reject as independent approvers), which are past their target close, and Re-evaluate on closed ones.
- leila (production_engineer, action owner): her own actions and their due days (Actions, Mine); read-only on investigations.
- omid (operator): "My RCA actions" only, to update progress and evidence on his own actions. No money.
- sara (production_accountant): reads the investigations (no write). Approved loss is on the workspace, not here.
- neda and the other readers: read-only.
- admin: all of it.

Basis:
- `GET /v2/rcas`: 20 per keyset page, newest first. Filters q, status, priority, overdue, open, causeCodeId, applied by the server.
- `GET /v2/rcas/summary`: counts of the caller's scope.
- `GET /v2/rca-actions`: due date first, undated last, keyset; Mine by default.
- `GET /v2/rca-recommendations?state=open`: keyset 20, optional unit.
- No money on the page. Plant time and digits.
- Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/18-rca-list/before/`: admin at 1440, 1000 and 390 in day and night; reza, sara, leila, farid, neda and omid at 1440). Role rows are code reads, checked on screen at build.

#### Table A — rca-sme (§5)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". No maintenance-planner role is assumed. | pass | — |
| U2 | First screenful answers the reader's question | 1440: header, count chips, tabs, a filter row of five labelled fields, then the table at about 345 px; on Actions the chips about investigations sit above the actions (`1440-day.png`). 390: the counts, tabs and three rows of filters push the table below 500 px, and the table scrolls sideways (`390-day.png`). | fix | Counts in the Investigations card head (ruling 7); bands with line 2 folded on a phone (rulings 3–5); stacked rows (ruling 14). |
| U3 | Work actions where the decision is made, by the server role set | New investigation (writers) in the header; Create, Link and Dismiss per recommendation row (writers); readers see "—" per row. Dismiss is open to every RCA writer (G4, code wins). | pass | New investigation at the band end on every tab (ruling 6); the reader column left out (ruling 17). |
| O1 | Why → what we know → what we will do → did it work → history | A list: the row gives status (where in the chain), trigger (why), action progress (what we will do), Re-evaluate (did it hold). The chain itself is the workspace's (page 19). | pass | — |
| O2 | The header states the case once | Not a case page. The list states each case once per row; nothing repeats it. | pass | Not on this page (the case header is page 19). |
| O3 | Blockers near the move; foot strip hands on in work order | No moves on the list. No foot strip. Tab order Investigations · Actions · Recommended. | ask | Foot strip "Next: …" (ruling 19). Order and default → Ask 2. |
| M1 | Words match GLOSSARY and §3 | "Investigation", "Action", "Recommended investigations", "Evidence request" (not here), "Stop on <unit>" (`eventNoun`), "Not coded". "Actions" names four things (tab, card, progress column, button column). The Trigger cell says "Stop" for any first linked event. | fix | Button column → screen-reader "Decide" (ruling 17). Trigger kind: backend item (ruling 22). Page name → Ask 1. |
| M2 | Hypothesis, verified, root / direct / contributing kept apart | No cause shown on the list. | pass | Not on this page. |
| M3 | No absent value shown as a value | Null priority → "Medium" (`case-table.tsx`). Missing lead, unit, trigger, actions, owner and due read "No lead", "Whole plant", "No linked stop", "No actions", "No owner", "No due date". Target close "—". | fix | "Not set" (ruling 11; K2, settled by the shared absence rule). |
| M4 | Tones: one source, glyph, overdue warning, priority and class neutral, no red for unverified | Status badges have no glyph. Action open = info in the queue but neutral elsewhere (two maps). The overdue part of "3/5 done · 1 overdue" is coloured text. Priority Critical danger and High warning. "Open critical" chip danger. Closure review info. Overdue badges are warning since D17. | ask | Glyphs (rulings 10, 12); one action map (ruling 15); priority neutral and Closure review warning → Ask 3. |
| M5 | Verdict words and reasons as sent; coverage and policy version visible | No verdict on the list. Recommendations name their RCA policy or rule version ("RCA policy v1", "rule v3"). | pass | — |
| M6 | Approved loss names unit, currency, value basis | No approved loss on the list. | pass | Not on this page. |
| M7 | No blame wording | Labels, placeholders and empty texts name things, not people. | pass | — |
| M8 | No violet unless labelled AI | No violet; recommendations are rule-based and neutral text. | pass | — |
| C1 | Every field, column, filter, tab, state, link and hidden item in "what stays" | Yes: every column, filter, URL parameter, chip, empty text, button, ⓘ text (into the help) and test id. | pass | — |
| C2 | Warnings stay visible | Re-evaluate badge, "provisional (event still open)", Overdue (chips, actions, due), "added to the open investigation". | pass | Kept. Overdue badges carry the glyph (rulings 7, 12). |
| C3 | Evidence traceability | No evidence on the list. | pass | Not on this page. |
| C4 | Actions keep owner, due, status, verifier, evidence, window, verdict together | The queue shows owner, due (with Overdue) and status. Verifier, evidence and verdict live on the workspace's action. | pass | Kept. The operator list drops the constant Owner (ruling 21). |
| D1 | Case ↔ trigger event ↔ linked events | The Trigger cell links the event page; recommendation rows link their event. | pass | — |
| D2 | Case ↔ approved loss lines ↔ period accounting | No loss figure on the list. | pass | Not on this page. |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks; queue ↔ case | Action rows link their investigation's actions. The case row's action progress opens nothing of its own (the row opens the Overview). | ask | Action row opens its investigation's actions (ruling 16). Progress cell → Ask 4. |
| D4 | Counts and tiles drill to filtered lists | Every chip filters the list (`filtersOfChip`, server). `causeCodeId` from Recurring causes lands with its chip. The progress count does not drill. | ask | Chips kept (ruling 7); progress count → Ask 4. |
| D5 | Drills keep scope in the URL | Investigations and Actions filters are in the URL. Recommended's unit is local state and lost on Back. | fix | `unitId` in the URL (ruling 5). |
| S1 | Each case state reads correctly | Draft, In progress, Analysis, Monitoring, Closure review, Closed and "Published (older investigation)" in sentence case. Closure review uses the in-progress tone (info). Reopened investigations read as Analysis (History shows it, page 19). | ask | Closure review warning → Ask 3; glyphs (ruling 10). |
| S2 | Overdue actions and evidence requests: warning | Action "Overdue" badge is warning with glyph (D17). The progress cell's overdue is warning text without glyph. | fix | Warning badge "1 overdue" (ruling 12). |
| S3 | Say what is missing | "No actions", "No linked stop", "No lead". An empty list without filters says "No investigation matches these filters." | fix | "No investigations yet." (ruling 18). |
| S4 | Verification states | Not on the list. | pass | Not on this page. |
| S5 | AI unavailable | No AI. | pass | Not on this page. |
| S6 | Loading, empty, error distinct | DataTable skeleton, own empty with reset, error with Retry. The chips' error shows `DataState` with Retry. | pass | Kept. The chips' error and skeleton sit in the card head (ruling 7). |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ maryam) | Captures for admin, reza, sara, leila, farid, neda and omid. maryam is a code read (same as reza). | pass | Build captures every role again. |
| R2 | Writers vs readers: hidden or disabled with reason; read-only hint | Writers: button and row actions. Viewer roles: "Read-only" hint. sara, leila and neda: nothing, and "—" in every Recommended row. | fix | Reader column left out (ruling 17). The Investigations help says who opens, links and dismisses (rulings 6, 9). No disabled button is added. |
| R3 | Owners see and update only their own action; never mark done | Actions › Mine; the operator screen lists only his own. Updates happen on the workspace's action (page 19). | pass | — |
| R4 | Approve, reject and reopen only for an independent approver | Not on the list. The re-evaluate row's "Open investigation" leads to the workspace, where the approver reopens it. | pass | — |
| R5 | omid: no money, "My RCA actions" only, layout reads | Yes (`role-omid.png`). | pass | Operator screen regrouped (ruling 21). |

#### Table B — downtime-sme (§6), for the Recommended tab (stops flagged by a trigger)

The list shows no downtime figure, band of downtime scope or coding. These are the checks that touch the stops a trigger flagged; the others are not on this page.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | farid and reza decide on flagged stops (see above). | pass | — |
| M7 | One duration format; plant zone | Trigger detail through `formatDuration(…, 'long')` ("3 h 25 min (limit 2 h)"). Start and Recommended on in plant time, ISO form. | fix | Short plant form (ruling 13). Durations unchanged. |
| M8 | Glossary: Stop or Event, Investigation, one word for uncoded | "Stop on HDPE Extruder 1" (`eventNoun`), "Not coded" for the reason. | pass | — |
| C2 | Uncoded stops present | A flagged stop with no reason reads "Not coded". | pass | — |
| C4 | Ongoing stops present | "provisional (event still open)" on a recommendation of an open stop. | pass | — |
| D3 | A stop row opens the event page; Back keeps filters | The Event link opens `/events/:id`. Back restores the tab but not the unit (local state). | fix | `unitId` in the URL (ruling 5). |
| S2 | Empty says why, offers the reset | "No RCA trigger has fired on an event without an investigation." The band's unit field sits right above. | pass | — |
| S5 | Uncoded, verified, investigation pending distinguishable | Not coded vs a reason name; a re-evaluate row is told apart by its trigger words "Recurred after closure". | pass | — |
| R1 | Operator: no money, no export | omid does not reach the queue. | pass | — |
| R2 | Accountant: read-only, no dead buttons | sara sees "—" in every row's last column. | fix | Column left out for readers (ruling 17). |

pla-sme: not on this page. The list shows no loss quantity, value or accounting state.

#### Owner decisions (one per "ask")

1. **Ask 1 (M1).** The page's name: "RCA Analysis" → "RCA analysis"? Recommended: **A, "RCA analysis"**, because the app writes sentence case everywhere and the name is one string read by every place that names the page. DECISIONS 2026-10-19 L10 left it with the navigation owner.
2. **Ask 2 (O3).** Tab order and default. Recommended: **A, keep Investigations · Actions · Recommended with Investigations the default**, because the main question stays first and every existing link (dashboard tiles, My work, legacy `/rca?eventId=`) keeps its landing.
3. **Ask 3 (M4, S1; doc-code-gaps T2 and T3; plan.md C1-10 and C1-11).** Tones. Recommended: **A, priority one neutral badge and Closure review warning**, because the design system treats severity and criticality as classification (§13 rule 6) and "Needs review" as warning (§4, rule 5), and D17 keeps red for real danger. The shared maps also change Tasks and page 19.
4. **Ask 4 (D3, D4; invariant 19).** Should the action-progress cell open the investigation's Recommendations & actions tab? Recommended: **A, yes (`/rca/:id/actions`)**, because every count drills down and the route exists.

#### Doc-code gaps this page touches (`.claude/Skills/rca-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| K2 null priority shown as Medium | List and the existing-investigation search | "Not set" (ruling 11) |
| T1 overdue danger vs warning | Settled by D17 (warning, app-wide); the progress cell still lacked a glyph | Ruling 12 |
| T2 priority tones | Priority badges, "Open critical" chip | Ask 3 |
| T3 Closure review info vs warning | Status badges and chips | Ask 3 |
| G4 dismiss open to every RCA writer | Dismiss shows for farid on re-evaluate rows too | Kept (code wins), ruling 25 |
| G5 no live code sets event RCA state "required" | The queue reads open trigger recommendations, not event states | Nothing to change |

No point remains where no option could be recommended.
