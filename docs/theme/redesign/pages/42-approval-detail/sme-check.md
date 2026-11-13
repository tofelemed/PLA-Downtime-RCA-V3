### SME & functional check — Approval detail (`/approvals/:kind/:id`)

Question the page answers: What exactly am I asked to approve, against what, may I decide it (and if not, why), and what will my decision do?

Readers and decisions (pla-sme `references/personas.md`):
- **reza** (manager_approver): approve or return a plan version; approve or retire master-data versions; approve or reject adjustments, loss accounting and rules; approve or reject a period revision he did not prepare; accept or dismiss change proposals; approve an RCA closure (maryam is the catalog's independent closure reviewer); review month materiality; decide duplicate stops.
- **sara** (production_accountant): approve or reject period revisions she did not submit; source priority, source status rules, loss accounting, change proposals, month materiality.
- **kamran** (finance_approver): approve FX, valuation rates and policies, demand statuses; set restatement postings (not those from his own correction); finance sign-off (not after closing the quantities himself) and lock.
- **neda** (quality_approver): approve or reject dispositions she did not record. **arman** (metrology_approver): uncertainty budgets.
- **leila, farid, omid, shirin** (event writers): merge or keep duplicate stops.
- **admin** (SuperAdmin): every kind, its own requests included (owner 2026-10-16), with the self-decision flag recorded.

Basis:
- ledger: plan (period review and restatement figures are the plan-ledger statement of the revision, `review-changes.ts`), else none;
- window: the one record;
- revision: the pending record against its approved / effective predecessor (diff), its full content (full), or two records side by side (compare);
- grain / basis: the record's own (a period revision keeps its own regime).

Requests: `GET /v2/approval-inbox/{kind}/{id}` (fresh; 404 → no longer pending), `GET …/changes` (names resolved server-side, money per reporting currency), the record's own read (stale guard), and each form's own reads.

Checked against:
- the code (files in `what-goes-what-stays.md`);
- `evidence/pages-demo/42-approval-detail/before-demo/` (the demo manager's pending plant flow route at 1440; the inbox at 1440 and 390).

There is no HDPE-TRAIN detail capture (dispatch: demo plant only). Every other role's view is read from the code and proven at build by the tests.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | What changes comes first, under a header with a breadcrumb, a description and an action. | fix | Header and band (rulings 1, 2). |
| U3 | Every element serves a reader | The Request section repeats the header and holds an id ("To unit 18d6b8a2-…"); Record content repeats What changes as a raw dump. | fix / ask | The Request facts move into the band and the decision card (rulings 2, 6, 7); the dump → Ask 42.2. |
| U4 | Work actions where the decision is made, by role set | Every decision is on the page: commands or the workspace form; the server's role sets and requester rule decide. | pass | One primary, the destructive ones apart (ruling 9). |
| O1 | Question → answer → drill | What changes → your decision → the record's own page. | pass | Kept. |
| O2 | Statement rows in the owner's order | A period review's reconciliation summary is the shared statement component (page 10); the change rows are the server's order. | pass | Kept. |
| O3 | Scope stated once, before what it governs | Workflow, record, unit and state sit in four places. | fix | Once, in the band (ruling 2). |
| O4 | Work order; back links keep context | After a decision, and from the breadcrumb, the page returns to a bare `/approvals`. | fix | `?back=` (rulings 2, 12); stepping → Ask 42.3. |
| M1 | Labels match GLOSSARY | "In review (inputs changed)" via page 41's state badge; "Revision" for revisions (was "version 2"); "Attributed", "Unaccounted" in period figures as the statement names them. | fix | The band's state badge (ruling 2, with page 41 ruling 7); the record line (page 41 A3). |
| M2 | Unit once, currency named | Each value carries its unit; money is in the display currency with its code. | pass | — |
| M3 | Signs as sent | Values as sent (decimal strings). | pass | — |
| M4 | Each figure's basis on screen or in help | The comparison basis is one intro sentence; the predecessor rule per workflow is said nowhere. | fix | The basis line (ruling 5); the predecessor per workflow in the help (ruling 14). |
| M5 | Percentages name their whole | None (capacity share and fractions are recorded values, labelled). | pass | Not on this page. |
| M6 | Same word, same figure | Period-review figures are the revision's statement figures (`figuresOf`), the same as the period page. | pass | — |
| M7 | OEE kind labelled | None. | pass | Not on this page. |
| M8 | Plant dates, digits; zone once | "2026-11-26 02:30 (+00:00 UTC)" on every time; digits up to four where two would do. | fix | Short plant form, zone once, one digit count per change (rulings 4, 17). |
| C1 | Everything of today in "what stays" | Every Request fact moved; every change field, mode and state; every decision and form; the toast and cache removal; the stale guard; both notices. | pass | — |
| C2 | Warnings stay visible | The blocked reason, the stale guard, a form's gate reasons (`approve-gate`), "In review (inputs changed)", the self-decision warning for a SuperAdmin's own request. | pass | Ruling 8 adds the warning before the decision. |
| C3 | Identity checkable | A period review shows the reconciliation summary (shortfall = net + tolerance + unaccounted) in the form, as page 10 builds it. | pass | — |
| C4 | Optional rows when non-zero | The reconciliation summary keeps its optional rows (page 10). | pass | — |
| C5 | Export rules kept | No export. | pass | Not on this page. |
| D1 | Every figure links its rows | "Open in workspace" names no page; for loss accounting it links to this page itself. | fix | The record's own page named; none for loss accounting (ruling 2; page 41 ruling 11). |
| D2 | Drill keeps scope | `reviewHref` keeps the exact item (anchor). | pass | — |
| D3 | A figure without a target says why | Loss accounting has no other page today. | pass | No link drawn, rather than a self-link (backend flag). |
| D4 | Target total matches the source | Period-review "Unaccounted" equals the period page's for the same revision (one server function). | pass | — |
| D5 | Event ↔ accounting links survive | Duplicate stops open the kept event's Related tab; period kinds open their period sections. | pass | Kept. |
| S1 | Incomplete said once | Not a total. | pass | Not on this page. |
| S2 | Provisional marker rules | A period under review is not approved; the state badge says "In review". | pass | — |
| S3 | Empty names what is missing | "No longer pending" says decided, withdrawn or outside your roles, but not who decided or when. | ask | Ask 42.1 → a read-only decision record (backend); interim notice (ruling 13). |
| S4 | Unknown stated with a reason | Absent values "—"; "User <id>" for a missing requester name. | fix | "Not set"; the shared actor words (rulings 4, 6). |
| S5 | No cross-unit totals | None. | pass | Not on this page. |
| S6 | Declared mode | A declared period's review shows its declared statement (page 10's summary). | pass | — |
| S7 | Mixed regime keeps row wording | The record's own day or shift in the title; a day title loses its trailing " · " (page 41 A3). | fix | Ruling 1. |
| S8 | Loading and errors: one Retry per request | Item, changes and each form have their own state and Retry; the record read for the dump shows its own error. | pass | With Ask 42.2 (a), the record read shows no error of its own: it only feeds the stale guard, whose refusal is in the dialog. |
| R1 | Checked as admin, reza, omid, sara, leila, farid | The demo manager is captured; the other roles are read from the code (table B). | pass | The build's tests cover each role's case; screenshots at build on the demo plant. |
| R2 | omid: no money, layout reads | omid sees duplicate stops only; no money on them. | pass | — |
| R3 | Approve follows role sets and separation of duties | The server's actions, `canDecide`, the requester rule; finer rules in the forms and commands; SuperAdmin exempt, flagged in the record. | pass | The line names the case; the SuperAdmin warning before the decision (ruling 8). |
| R4 | Finance inputs not editable here | FX, valuation rates and policies are approved, retired or rejected, never edited here. | pass | — |

#### Table B — every approval kind: who decides, separation of duties, audit effect

| Kind | Decided by | Requester rule (server) | Decision and audit effect | Page today → proposed | Verdict |
|---|---|---|---|---|---|
| `profile`, `rate`, `transition-standard`, `unit-stream`, `flow-route`, `unit-impact-rule` | manager approver (flow route: both units in scope) | creator never approves; may retire own draft | Approve (with optional supersede of the approved predecessor at the effective start) stamps the approver and the self-decision flag; Retire is irreversible, history kept | buttons → same, one primary, Retire apart; workspace link named ("Profile ↗", "Plant flow ↗", …) | pass |
| `valuation-rate`, `fx-rate`, `demand-status` | finance approver | as above | as above; an approved FX rate or demand status revalues approved periods only through a change proposal (SME V7) | as above ("Profile ↗", "Exchange rate ↗", "Demand statuses ↗") | pass |
| `plan` | manager approver | the version's creator never approves | Approve puts the version in force (plan change proposals for reconciled periods); the approval reason **replaces the change reason** until the server keeps both (page 34 Ask 34.1, D21); Return needs a reason; `expectedVersion` guards concurrency | the dialog gains "Approval reason (optional)" + "Replaces the change reason in the history." (ruling 11) | fix |
| `valuation-policy` | finance approver | creator never approves | Approve only | "Valuation policy ↗" | pass |
| `source-authority` | production accountant | creator never approves | Approve / Reject with reason | "Source priority ↗" | pass |
| `loss-accounting` | production accountant, manager approver | the drafter never approves | Approve re-accounts the periods it covers (the plant settings and periods refresh); Reject with reason | no self-link (today "Open in workspace" → this page) | fix |
| `source-status` | production accountant (source owner) | creator never approves | the version card's approve | "Source status rules ↗" | pass |
| `adjustment` | manager approver | the author never approves | Approve / Reject with reason; the period recalculates on approval | "Period actuals ↗" | pass |
| `disposition` | quality approver | the author never approves | Approve / Reject with reason; quality loss follows the class | "Period actuals ↗" | pass |
| `uncertainty-budget` | metrology approver | the author never approves | Approve / Reject with reason; adoption as tolerance is a separate step (page 38) | "Measurement uncertainty ↗" | pass |
| `rule` | manager approver | the draft author never activates | Approve & activate and Retire both need a reason; If-Match on the rule's row version | "Rule ↗"; reason required shown beside the disabled confirm | pass |
| `period-review` | manager approver, production accountant | the submitter; also line authors and the reviser (the form's `approveGate`), stale inputs, the coding gate | Approve writes an immutable revision (optional comment); Reject returns it with a reason and failed lines; the bridge review where the policy asks | the form unchanged (page 10); "Review & close ↗"; the stale reason in words on the reason line | pass |
| `finance-posting` | finance approver | the proposer of the correction behind it (not the revision's approver) | posting date and treatment, final once saved | the form unchanged; the SuperAdmin line stays general (requester not sent: backend flag) | pass |
| `change-proposal` | production accountant, manager approver | the proposer of a manual proposal | Accept opens a new draft revision; Dismiss keeps the approved figures; both need a reason | the card unchanged; "Period history ↗"; the trigger in words | pass |
| `rca-closure` | manager approver only | the closure requester; investigation independence from the server's readiness | approve closes the investigation; return sends it back | the workflow panel unchanged (page 19); "Investigation ↗" | pass |
| `month-materiality` | production accountant, manager or finance approver, within the policy's reviewer roles | the quantities closer; the materiality reviewer ≠ the finance signer | the review is recorded on the month | `CloseActions only` unchanged (page 37); "Month close ↗" | pass |
| `month-finance` | finance approver | the quantities closer | the finance sign-off | as above | pass |
| `month-lock` | finance approver | **none** (`ownMayDecide`) | the lock, with the typed month; irreversible except by reopen | as above; no separation-of-duties sentence (today's generic sentence is wrong here) | fix |
| `stop-merge` | event writers | none in practice (created by the system) | Merge or Keep both, with a reason | the duplicates section unchanged (page 30); "Event ↗"; "Requested by System" | pass |

Every kind keeps its decision, gates and audit path. No row changes who may decide, what is recorded or what a decision does. The only changes are what is said before the decision (the plan's reason hint, the month-lock sentence, the SuperAdmin warning) and how a record that is no longer pending reads (Ask 42.1).

#### Table C — cross-area rows (rca-sme, downtime-sme)

| Skill | # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|---|
| rca-sme | R4 | Approve / reject / reopen only for an independent manager approver; others see who can | The workflow panel shows the server's readiness and the independent-approver rule; the item read lists closures to manager approvers only | pass | Kept (page 19's panel) |
| rca-sme | S1 | Case states read correctly | "Closure review" is warning (R-1) through page 41's state badge | pass | — |
| rca-sme | C2 | Self-decided visible | The record shows "Self-decided (SuperAdmin)"; the page now warns before a SuperAdmin decides its own request | pass | Ruling 8 |
| downtime-sme | D3 | A stop row opens the event page | "Event ↗" opens the kept stop's Related tab at the pair | pass | Named (ruling 2) |
| downtime-sme | R5 | Separation of duties proven with a non-admin persona | Duplicate stops have no requester rule (system-made pairs); any event writer decides, as the server accepts (DECISIONS 2026-10-19 follow-up) | pass | — |
| downtime-sme | S5 | Uncoded / unverified / verified distinct | Not on this page (the pair shows reasons and durations only) | pass | — |

#### Owner decisions (one per "ask")

1. **Ask 42.1 (A-S3): What should the page show for a record that is no longer pending?** — Recommended: **a read-only decision record (who, when, outcome, reason, self-decision flag) from an additive server read, with today's notice inside the page frame until it ships**, because a decided record must read as a record, not as a form (pla-sme invariant 19), and the follower of a link must learn who decided.
2. **Ask 42.2 (A-U3): Keep the raw record dump on the page and in the dialog?** — Recommended: **no; What changes is the record, and the dialog from a list row shows What changes**, because the dump repeats it with ids and key names.
3. **Ask 42.3 (A-O4): Step through the inbox from the approval page?** — Recommended: **no steps; return to the inbox as it was left**, because the inbox is one click away and already drops the decided record, and opening the next record changes the owner's 2026-10-17 rule.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| Guide §1: separation of duties "also applies to SuperAdmin"; owner 2026-10-16: SuperAdmin exempt, the self-decision flag recorded | admin may decide its own requests | The code is the behaviour; the warning before the decision and the help say it. The guide is out of date: flagged |
| `approval-workflows.ts`: a restatement posting's requester (the correction's proposer) is not in the item | the SuperAdmin own-request warning cannot be exact for postings | Backend flag: an additive `requesterIsCaller` (or `requesterId`) on the item |
| `approval-workflows.ts`: loss accounting's `reviewHref` is the approval page | the workspace link is a self-link | No link (ruling 2); backend flag (the settings card) |
| Page 34 Ask 34.1 (D21): the plan approval reason overwrites the change reason until the server keeps both | the audit trail loses the author's reason | The dialog's hint until the field ships (ruling 11) |
| DECISIONS 2026-10-18 "Open": no generic before / after comparison across kinds | What changes is per-kind (the 2026-10-19 change endpoint) | Kept |

No point remains where no option could be recommended.
