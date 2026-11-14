### SME & functional check — User management (`/users`, `/users/new`, `/users/:userId`)

Question the page answers: Who belongs to this plant, which plant roles does each person hold here and where (whole plant or one unit), who granted them, and is the account open?

Readers and decisions:
- **admin** (SuperAdmin) and any plant or organization administrator → add a member, grant or remove a role up to their own rank, close an account when someone leaves, check who granted what;
- **reza** (manager_approver), **sara** (production_accountant), **neda** (quality_approver) → none here: they are sent to Approval delegations (page 61) to hand over their own approval role;
- **leila**, **farid**, **omid** → none: the page refuses them;
- an **auditor** (read through an administrator's session or the audit log) → are approval roles held by the right people, and who granted them.

No PLA figure is on these pages, so the pla-sme checks apply through their role and workflow rules (§3.9, invariant 19, R1–R4): who may approve plans, periods, adjustments, dispositions, budgets and the month is decided by the plant roles granted here. The downtime-sme and rca-sme checks do not apply (no stop, code or investigation).

Basis: `GET /v2/users` (members of the acting plant; keyset by name, 20 per page; filters `q`, `roles` = the sign-in type, `isActive`; `manageable`, `accessManageable`, `plantRoles` per user), `GET /v2/user-scopes` (grants in the acting plant with granter and time; lock `home_role` / `own_grant`), `GET /v2/users/grantable-roles`, the user commands and grant commands with the server's rank, self and home-role rules; the menu derivation `reachableModules` for "what a user reaches". Checked against the code (files in `what-goes-what-stays.md`) and the before shots (`evidence/pages/60-user-management/before/`, `user/before/`, `pages-demo/60-user-management/before-demo/`).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | The users and their plant roles first, under a labelled filter row inside the card. | fix | Band first, then the list (ruling 3). |
| U3 | Every element serves a named reader | The Permissions tab serves the administrator's "what can this person reach" question, but on a second user list. | ask | Ask 60.1 → card "Pages reached" on the user page. |
| U4 | Work actions sit where the decision is made, by server role set | Add user, Grant access by e-mail in the list card; Grant access, Remove, Deactivate, Delete on the user page; all follow `USER_WRITERS`, `manageable` and `accessManageable`. A sign-in type change (an access change) rides on the profile's Save. | ask | Ask 60.3 → Save asks first when the sign-in type changed. |
| O1 | Question → answer → drill | List → user page → grants. | pass | — |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before what it governs | The plant is the shell's; the filters sit inside the card. | fix | Band "Users scope" (ruling 3). |
| O4 | Hands on in work order; back links keep context | Tabs without a foot strip; Cancel goes to bare `/users`. | fix | "Next: Delegations →" (ruling 2); `?back=` (ruling 9). |
| M1 | Labels match GLOSSARY | "Plant roles", "Sign-in type", "Access in this plant", "Granted by", "Granted on" match the QA 2026-10-19 words. The lock words say "role" for the sign-in type. | fix | "Given by the sign-in type" (ruling 14). |
| M2 | Unit of measure once | No quantities. | pass | Not on this page. |
| M3 | Signs as the server sends them | No figures. | pass | Not on this page. |
| M4 | Each figure's basis on screen or in help | The rank and self rules live in an ⓘ; "what a user reaches" says "the server decides". | fix | One help per card with the rules (ruling 5); no "server" (ruling 15). |
| M5 | Every percentage names its whole | None. | pass | Not on this page. |
| M6 | Same word, same field | "Role" filter vs "Plant roles" column: two different fields under one word (`users.role` vs grants). | ask | Ask 60.2 → filter on plant roles; truthful words until then. |
| M7 | OEE kind labelled | None. | pass | Not on this page. |
| M8 | Dates follow plant settings, zone once | "Granted on" uses the entry format with the plant clock. | fix | Short plant form "18 Oct 15:59" (ruling 14). |
| C1 | Everything of today in "what stays" | Columns, filters, both dialogs, the user page's cards, confirms, refusals, redirects, test ids: listed. The Permissions tab's content moves (Ask 60.1). | pass | — |
| C2 | Warnings stay visible | The read-only note; the lock reasons; "You cannot deactivate or delete your own account." | pass | Kept (rulings 12, 14, 16). |
| C3 | Identity still checkable | Not a figure. | pass | Not on this page. |
| C4 | Optional rows still appear | The "From <home plant>" / organization / "All plants" badges; a deactivated user under "Deactivated users". | pass | Kept. |
| C5 | Export rules and disabled reasons kept | No export. Disabled controls: Grant access (Role empty), Delete (Ask 60.4 (a)) say why. | pass | Disabled reasons beside the buttons (ruling 16). |
| D1 | Every row links its rows | A user row opens the user page; a grant names its granter (text). | pass | — |
| D2 | Drill keeps the scope | The user page loses the list's filters on return. | fix | `?back=` (ruling 9). |
| D3 | A figure without a target says why | None. | pass | Not on this page. |
| D4 | Target total matches the source | Not a figure. | pass | Not on this page. |
| D5 | Event ↔ accounting links survive | None. | pass | Not on this page. |
| S1 | Incomplete stated once | Not a figure. | pass | Not on this page. |
| S2 | Provisional | None. | pass | Not on this page. |
| S3 | Empty names what is missing | "No user matches the filters."; "No plant or unit roles are listed here. Organization or system roles may still provide access." | pass | Kept (ruling 8). |
| S4 | Unknown stated, not blank | "—" for an unknown granter. | fix | "Not recorded" (ruling 14). |
| S5 | Mixed units | None. | pass | Not on this page. |
| S6 | Declared mode | Not plant-mode dependent. | pass | Not on this page. |
| S7 | Mixed regimes | None. | pass | Not on this page. |
| S8 | Loading and errors: one error, one Retry per request | The shared table states; the user read's error with Retry. | pass | Kept. |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before shots: admin's list and Reza's page; reza, sara and neda redirected; leila, farid and omid refused. | pass | Checked again on screen at build, with a TenantAdmin added through test data only with the owner's go. |
| R2 | omid: no money anywhere | No money. | pass | Not on this page. |
| R3 | Approve, certify, submit follow the role sets and separation of duties | The grants made here feed every approval role set (`server-role-sets.ts`); nobody grants above their rank or to themselves. | pass | Server rules kept and stated in help (rulings 5, 19). |
| R4 | Finance inputs not editable from analysis pages | None. | pass | Not on this page. |

### Access and audit check (every server rule the page shows)

| # | Rule (server) | What the page does today | Verdict | Change |
|---|---|---|---|---|
| A1 | Readers: `USER_READERS` (SuperAdmin, OrgAdmin, TenantAdmin, manager_approver) | The page admits administrators only (`canUseUserManagement`); a manager approver is sent to delegations | pass | Kept (ruling 20): narrower than the server, never wider. |
| A2 | Writers: `USER_WRITERS` (SuperAdmin, OrgAdmin, TenantAdmin) | Write controls follow `manageable` | pass | Kept. |
| A3 | Rank rule: nobody edits, grants or revokes at or above their own rank (`assertMayEditProfile`, `ROLE_GRANT_NOT_ALLOWED`) | Read-only note; grantable roles listed up to the caller's rank | pass | Kept; stated in help (ruling 5). |
| A4 | Self rule: no self grant or revoke (`SELF_GRANT_NOT_ALLOWED`), no self deactivate or delete | Lock "You cannot change your own access"; "You cannot deactivate or delete your own account." | pass | Kept ("Your own access"). |
| A5 | The home-plant grant moves only through the sign-in type (`HOME_SCOPE_REQUIRED`) | Lock "Comes from the user's role; change the role instead"; the sign-in type saved with the profile, unannounced | ask | Ask 60.3 (a): Save asks first. |
| A6 | Every grant and revoke is audited (`UserScope` → "Access grant") | The Remove confirm says "The change is recorded in the audit log." | pass | Kept; the help says it for grants too. |
| A7 | A delete is a hard delete; the request log keeps only the user's id | "Deactivate instead if the history should keep a name." | ask | Ask 60.4 (a): delete only users with no recorded actions. |
| A8 | Lookup of another plant's user by exact e-mail within the organization | "Grant access to a user of another plant", exact e-mail | pass | Kept. |
| A9 | A user from another plant: profile, sign-in type and status are changed in the home plant | Read-only profile with the note; Access manageable here | pass | Kept. |
| A10 | Role filter semantics (`roles` = `users.role`) | Labelled "Role" over sign-in types | ask | Ask 60.2. |
| A11 | Plant roles shown are the acting plant's (`plantRoles`) | Column "Plant roles" | pass | Kept. |

Owner decisions (one per "ask"):
- U3 / Ask 60.1: move "what a user reaches" onto the user page and drop the Permissions tab — Recommended: (a), because each fact once and the question belongs on the person's page.
- U4, A5 / Ask 60.3: confirm a sign-in type change — Recommended: (a), because an access change must be deliberate and recorded as one.
- M6, A10 / Ask 60.2: filter on plant roles — Recommended: (a), because the plant roles decide access, not the sign-in type.
- A7 / Ask 60.4: delete only users with no recorded actions — Recommended: (a), because audit entries must stay attributable (ALCOA+).
