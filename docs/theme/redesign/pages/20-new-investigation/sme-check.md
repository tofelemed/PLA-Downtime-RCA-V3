### SME & functional check — New investigation (`/rca/new`)
Question the page answers: Should this problem (or this event) get a new investigation or join an existing one, and with what problem statement, scope and evidence does it start?

Readers and decisions:
- farid (reliability_engineer, facilitator): new or existing; the problem statement (facts, no blame); priority, target close and the depth class (Ask 1); the template; whether a similar past investigation already holds the lesson.
- reza and maryam (manager_approver): the same when they open one. maryam usually stays off teams to remain an independent closure approver, so opening one makes her a participant (creator), which the help says.
- leila, omid, sara, neda and the other non-writers: "No access" with who may open one. None of them is offered the entry points.
- admin: all of it.

Basis:
- `POST /v2/rcas` (Draft, idempotency key).
- `POST /v2/production-events/:id/rca-link` (create or link, with the evidence package).
- `POST /v2/rcas/:id/links` (loss line).
- `GET` evidence package preview of the event.
- `GET /v2/rcas` search by asset, reason, ±7-day window and title, infinite pages.
- `GET` similar knowledge (server ranking).
- `GET /v2/rca-templates?status=active`.
- Money only with `canViewMoney` (every RCA writer has it). Plant time and digits.
- Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/20-new-investigation/before/`: the standalone form as admin at 1440, 1000 and 390 in day and night; reza and farid with the form; sara, leila, neda and omid with the refusal). The event mode is a code read.

#### Table A — rca-sme (§5)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". No maintenance planner assumed. | pass | — |
| U2 | First screenful answers the reader's question | Standalone: the form under a header sentence; buttons at about 640 px at 1440 (`1440-day.png`). Event mode (code): about 420 px of stop and evidence sections before the form, so the buttons fall below the first screen. | fix | Event in the band; two columns from 1280 px (rulings 2, 4). |
| U3 | Work actions where the decision is made, by server role set | Create, link and Cancel at the form's end; writers only (`canWriteRca`, server `RCA_WRITERS`). | pass | Busy words (ruling 7). |
| O1 | Why → what we know → what we will do | Event mode: stop facts, evidence package, form, then similar (collapsed). Standalone: the form only. | pass | Kept as band (why), form, evidence (what we know), similar (lessons) (rulings 2, 4; Ask 2). |
| O2 | The header states the case once | Not a case page. The event is stated in a bordered card, and its reason again in the package. | fix | The band states the event once; the reason only in the package's Cause (rulings 2, 10). |
| O3 | Blockers near the move; foot strip in work order | The disabled reasons sit right under the buttons. No foot strip (one question). | pass | Kept (ruling 16). |
| M1 | Words match GLOSSARY and §3 | "Investigation", "Evidence package", "Problem statement". But every event is a "stop" ("Stop being investigated", "Back to the stop", "Stop on …"). | fix | Kind words through `linkedEventKind` (ruling 8). |
| M2 | Hypothesis, verified cause, root, direct, contributing apart | No cause is entered here; the root cause is written on the workspace. | pass | Not on this page. |
| M3 | No absent value shown as a value | Search rows show "Medium" for an empty priority. "No asset recorded", "Not coded yet", "Not coded", "—" for recurrence without asset or reason, "No approved loss yet (…)". | fix | "Not set" (ruling 12). |
| M4 | Tones from one source; overdue warning; priority and class neutral; no red for unverified | No status badge on the form. "Record quality" is primary-filled at ≥ 70 (the knowledge base's component). Match badges neutral. | pass | `QualityBadge` left to pages 24–25 (ruling 11). |
| M5 | Verdict words and reasons as sent | No verdict here. | pass | Not on this page. |
| M6 | Approved loss names unit, currency, value basis | `ApprovedImpact`: quantity with unit per kind; "Value basis: … (at link time)"; amount per currency; "Not valued (…)"; provisional rate note; the basis sentence. | pass | Kept. The help names where the lines are (ruling 10). |
| M7 | No blame wording in labels, prompts, placeholders | "Brief description of the issue", "What happened, where and when"; the prefill states facts only ("Reason recorded: …"). | pass | The help says "facts only, no names" (ruling 5). |
| M8 | No violet unless labelled AI | None. Similar investigations are rule-based, neutral. | pass | The help says rule-based, not AI (ruling 11). |
| C1 | Every field, column, filter, tab, state, link and hidden item in "what stays" | Yes: every field, default, path, parameter, button, message, package row, the similar list and the test ids. | pass | — |
| C2 | Warnings stay visible | The provisional exchange-rate note, "Not valued", the loss-line follow-up error, the refusal alert. A closed investigation in the search looks linkable. | fix | Closed matches disabled with their reason (ruling 12). |
| C3 | Evidence keeps its traceability fields and package | Revisions, cause codes, trend window, recurrence and approved impact are previewed before the link stores them. | pass | Kept. The help says the package freezes at link time (ruling 10). |
| C4 | Actions keep owner, due, status … together | No actions here. | pass | Not on this page. |
| D1 | Case ↔ trigger event ↔ linked events | The page links the event (`rca-link`); Cancel or Back returns to it. The event page then shows the linked investigation (its chip). | pass | Cancel returns to the opener (ruling 3). |
| D2 | Case ↔ approved loss lines ↔ period accounting; a figure without a target says why | The approved impact preview has no link. The loss-line start links the line after saving. | fix | The help says where the lines are (the event page's accounting link). No link added (ruling 10). |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks | Not on this page. A recommendation is accepted by the link: the event's open recommendation clears (e2e `reliability-rca-case`). | pass | — |
| D4 | Counts and tiles drill | Recurrence counts and the revision count are stored evidence, not list counts. No filter reproduces their rule. | pass | Not linked; rule in the help (ruling 10). |
| D5 | Drills keep scope in the URL | Query parameters carry the start context (`eventId`, `mode`, `lossLineId`, `unitId`, `title`, `description`). Cancel drops the opener's context. | fix | Cancel goes back one step (ruling 3). |
| S1 | Each case state reads correctly | A new investigation starts as Draft (help). Closed investigations in the search read "Closed" but look choosable. | fix | Disabled with the reason (ruling 12). |
| S2 | Overdue warning | Not on this page. | pass | Not on this page. |
| S3 | Say what is missing | "No asset recorded", "Not coded yet", "No approved loss yet (no approved period carries a line of this cause).", "No active template in this plant." The similar empty is generic. | fix | "No similar past investigation found." (ruling 11). Template disabled with its reason (ruling 13). |
| S4 | Verification states | Not on this page. | pass | Not on this page. |
| S5 | AI unavailable | No AI. | pass | Not on this page. |
| S6 | Loading, empty, error distinct | Package: skeleton, error with Retry. Search: `DataState`. Similar: error with Retry, a generic empty. Templates: "Loading templates…". | pass | Similar's own empty text (ruling 11). |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ maryam) | Captures: admin, reza and farid with the form; sara, leila, neda and omid refused. maryam is a code read. | pass | Build captures every role again, both paths. |
| R2 | Writers vs readers: hidden or disabled with reason | Readers get "No access" naming the writer roles. Its way out is a breadcrumb only. | fix | Band exit (ruling 14). |
| R3 | Owners update only their own action | Not on this page. | pass | Not on this page. |
| R4 | Approve, reject, reopen only for an independent approver | Not on this page. A closed match says it must be reopened first, by the independent approver on the workspace. | pass | Ruling 12 words. |
| R5 | omid: no money, layout reads | omid is refused (`role-omid.png`). | pass | — |

#### Table B — downtime-sme (§6), for the event facts (the stop being investigated)

The page shows one event's facts, no downtime figure set. These are the checks that touch them; the others are not on this page.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| M7 | One duration format; plant zone | `DurationText` for the duration; times in plant time, ISO form. | fix | Short plant form (rulings 2, 19). Duration unchanged. |
| M8 | Glossary: Stop or Event, Investigation | "Stop" for every event kind. | fix | Kind words (ruling 8). |
| C4 | Ongoing stops present | "start → Ongoing", duration "Ongoing". | pass | "– ongoing" in the band (ruling 2). |
| S4 | Ongoing | As C4. A trigger recommendation of an open stop is provisional; it shows on the event page and the queue, not here. | pass | — |
| S6 | Null "—" with reason; no zero fill | Recurrence "—" when the event has no asset or reason; "No asset recorded"; "Not coded yet". | pass | — |
| D3 | Stop row opens the event; Back keeps filters | Cancel goes to the event page whatever the opener. | fix | Back one step (ruling 3). |
| R1 | Operator: no money | omid is refused. | pass | — |

#### Table C — pla-sme (§6), for the approved impact in the evidence package

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| M1 | Labels match GLOSSARY | "Approved impact", "approved lines", "Not valued", "Value basis". | pass | — |
| M2 | Unit once; currency | Quantity with its unit per kind; amount per currency in the display currency first (USD by default, IRR by the header switch). | pass | — |
| M4 | Basis on screen or in the help | The basis sentence and "Value basis: … (at link time)" on screen. | pass | The help adds that the package freezes at link time (ruling 10). |
| S2 | Provisional marker rules | Approved revisions only; a provisional exchange rate is named. | pass | — |
| S4 | Unknown stated | "Not valued (n of m lines without a value)". | pass | — |
| D3 | A figure without a target says why | No link to the lines. | fix | The help names the event page's accounting link (ruling 10). |
| R2 | omid: no money; layout reads without it | omid is refused; quantities show alone for a role without money (`ApprovedImpact`). | pass | — |

The other pla-sme checks are not on this page: no statement, band of accounting scope, revision choice or export.

#### Owner decisions (one per "ask")

1. **Ask 1 (U3, C1; standards.md risk-based depth; CA7, D-T4).** Should the form ask for the consequence class? Recommended: **A, an optional select in "Scope", default "Not classified"**, because the class sets the methods, team, charter and coded-root-cause depth the investigation will need, so it belongs where the investigation is started. The create body already carries the field.
2. **Ask 2 (U2, O1).** Similar past investigations open or collapsed? Recommended: **A, an open card beside the form**, because checking earlier lessons comes before opening a new investigation and helps choose new or existing. It costs one request per visit.

Neither ask has an "ask" verdict in the tables above: both add or move something that is not a defect today (Ask 1 adds a field; Ask 2 changes what loads first). They are listed for the owner because the redesign rule makes additions and loading changes the owner's call.

#### Doc-code gaps this page touches (`.claude/Skills/rca-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| K2 null priority shown as Medium | Search rows | "Not set" (ruling 12) |
| G1 `production_engineer` "RCA investigation" in the guide | leila is refused (code: writers are reliability engineers and manager approvers) | Kept. The refusal names the roles |
| G6 stale testing guide ("Create New RCA") | Words follow the code: "New investigation", "Create investigation" | Kept |
| T5 no violet | Similar past investigations neutral | Kept; the help says rule-based |

No point remains where no option could be recommended.
