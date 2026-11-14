### SME & functional check — Approval delegations (`/delegations`)

Question the page answers: Who acts for whom in this plant, with which approval role, where, until when and why — and who may end it?

Readers and decisions:
- **reza** (manager_approver) → hand his approval role to maryam for a leave; end it early when he is back; check that "approved as delegate of Reza" in a period's history was covered;
- **sara** (production_accountant) → hand over period-revision, source-priority and loss-accounting approval for an absence; check a colleague's delegated approval;
- **neda** (quality_approver), kamran (finance_approver), arman (metrology_approver) → the same for their role;
- **admin** and plant administrators (page 60's Delegations tab) → record a delegation for someone who could not (sudden absence), end one;
- **leila**, **farid**, **omid** → none: refused.

pla-sme applies through SME R1 / R6 (time-boxed delegates; separation of duties unchanged; decisions record `asDelegate`), invariant 19 (workflow truth) and R3: a delegate approves periods, adjustments, dispositions, budgets, finance items and month steps like the role holder. downtime-sme and rca-sme: a delegated manager approver may also approve an RCA closure; the independence rules of those workflows apply to the delegate (no other effect on this page).

Basis: `GET /v2/role-delegations?state=in_force|all` (every member of the plant may read; newest first; today the page loads the newest 100), `POST /v2/role-delegations` and `/:id/revoke` with the server's rules (`delegation-rules.ts`, `role-delegations-v2.service.ts`); `inForce` from the server; Planned / Ended worked out from the start time in the browser. Checked against the code and the before shots (`evidence/pages/61-approval-delegations/before/`: admin on User management › Delegations, reza and sara on the page, neda too, leila, farid and omid refused; `pages-demo/…/before-demo/`: the demo manager with one delegation in force).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | The list under a labelled "Show" pair. | fix | Band with the segmented control, then the list (ruling 3). |
| U3 | Every element serves a named reader | Every column serves the check "who acts for whom". The recorder and the revoke facts are sent but not shown. | ask | Ask 61.1 → show them. |
| U4 | Work actions where the decision is made, by server role set | "New delegation" for `DELEGATION_WRITERS`; "Revoke…" for the delegator, the delegate or an administrator. The form offers roles the delegator does not hold. | fix | Role options follow what the delegator holds (ruling 9). |
| O1 | Question → answer → drill | One list. | pass | — |
| O2 | Statement rows in order | No statement. | pass | Not on this page. |
| O3 | Scope once, before what it governs | "Show" sits inside the card; not in the URL. | fix | Band, `?show=all` (ruling 3). |
| O4 | Hands on in work order; back links keep context | One page; administrators reach it as page 60's last tab. | pass | No foot strip (ruling 16). |
| M1 | Labels match GLOSSARY and the role words | "Hands over", "Delegate", "Where", "When", "Reason", "In force", "Revoked"; role names from `roleLabel`. | pass | Kept. |
| M2 | Unit of measure once | None. | pass | Not on this page. |
| M3 | Signs | None. | pass | Not on this page. |
| M4 | Basis on screen or in help | The 90-day rule in the "Until" label and the ⓘ; the delegator rule, the no-passing-on rule and "as delegate of" nowhere. | fix | One help with every rule (ruling 12). |
| M5 | Percentages | None. | pass | Not on this page. |
| M6 | Same word, same field | "In force" is the server's `inForce`. | pass | — |
| M7 | OEE kind | None. | pass | Not on this page. |
| M8 | Dates follow plant settings, zone once | Plant zone and calendar, entry format ("2026-11-12 02:30"). | fix | Short plant range (ruling 5). |
| C1 | Everything of today in "what stays" | Columns, statuses, both dialogs, empty texts, test ids: listed. | pass | — |
| C2 | Warnings stay visible | The status of each delegation; a revoked one says only "Revoked". | ask | Ask 61.1 (who, when, why). |
| C3 | Identity checkable | Not a figure. | pass | Not on this page. |
| C4 | Optional rows appear | Planned, ended and revoked rows under "All". | pass | Kept. |
| C5 | Disabled reasons kept | The revoke confirm says "Enter the reason."; "Delegate" is disabled without a reason. | fix | Reasons beside "Delegate" and on the Role select (rulings 9, 10). |
| D1 | Every row links its rows | People and unit as names (the unit is not named today). | fix | The unit's name (ruling 5). |
| D2 | Drill keeps the scope | `?show=` in the URL. | fix | Ruling 3. |
| D3 | Without a target, say why | No figure. | pass | Not on this page. |
| D4 | Target total matches the source | Not a figure. | pass | Not on this page. |
| D5 | Event ↔ accounting links | None. | pass | Not on this page. |
| S1 | Incomplete stated once | The list stops at the newest 100 without saying so. | fix | Keyset pages with the shared pager (ruling 11). |
| S2 | Provisional | None. | pass | Not on this page. |
| S3 | Empty names what is missing | "Nobody acts as a delegate right now." / "No delegation was recorded in this plant." | pass | Kept (ruling 13). |
| S4 | Unknown stated | A delegate or delegator without a name reads through `resolvedActorText` ("Former member"). | pass | Kept. |
| S5 | Mixed units | None. | pass | Not on this page. |
| S6 | Declared mode | Not mode dependent. | pass | Not on this page. |
| S7 | Mixed regimes | None. | pass | Not on this page. |
| S8 | Loading and errors | Shared table states; the create refusal as an alert; the revoke refusal through the confirm. | pass | Kept. |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before shots for all six and neda; the demo manager with a delegation in force. | pass | Checked again on screen at build; a planned and a revoked row need test data, only with the owner's go. |
| R2 | omid: no money | No money. | pass | Not on this page. |
| R3 | Approvals follow the role sets and separation of duties | The delegate holds the role like a grant; separation of duties applies to the delegate; decisions record "as delegate of". Not said on the page. | fix | Said in the help (ruling 12); no rule changes. |
| R4 | Finance inputs not editable here | A finance approver may delegate finance approval; no finance input is edited here. | pass | — |

### Access and audit check (every server rule the page shows)

| # | Rule (server) | What the page does today | Verdict | Change |
|---|---|---|---|---|
| A1 | Who records: an administrator for anyone, a holder only for themselves (403 `DELEGATION_NOT_ALLOWED`) | Administrators choose "Hands over"; holders see their own name as text | pass | Kept. |
| A2 | The delegator must hold the role on the scope on their own; a delegated role cannot be passed on (422 `DELEGATOR_LACKS_ROLE`) | All five roles offered, default Manager (approver) | fix | Options follow the delegator's roles; refusal shown as is (ruling 9). |
| A3 | The delegate is an active member of the plant, not the delegator | Active members, the delegator removed | pass | Kept. |
| A4 | At most 90 days; until after from; not already over | Checked on send only | fix | Checked before send, same rules (ruling 10). |
| A5 | Scope: the plant, one site or one unit of it | Whole plant or one unit offered; a site delegation shows "One site" | pass | Kept; the unit named (ruling 5). |
| A6 | Revoke: the delegator, the delegate or an administrator, with a reason; never deleted | "Revoke…" for those three, reason required | pass | Kept. |
| A7 | Recorder and revoke facts kept on the row (`createdBy`, `revokedBy`, `revokedAt`, `revokeReason`) | Not shown | ask | Ask 61.1. |
| A8 | Every member of the plant may read every delegation (no role on the list) | Shown to holders and administrators | ask | Ask 61.2 (Recommended: keep plant-wide). |
| A9 | Decisions taken under a delegation record `asDelegate` | Not said | fix | Help (ruling 12). |
| A10 | SuperAdmin may complete every stage personally (owner 2026-10-16) | Told to SuperAdmin only | pass | Kept. |
| A11 | Create and revoke are audited by the global interceptor | Not said | fix | Help (ruling 12). |

Owner decisions (one per "ask"):
- U3, C2, A7 / Ask 61.1: show who recorded a delegation and who revoked it, when and why — Recommended: (a), because delegated authority must stay attributable (SME R1 / R6; ALCOA+).
- A8 / Ask 61.2: keep the list plant-wide — Recommended: (a), because approvers check delegated approvals against it; reasons stay short and factual.
