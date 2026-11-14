# Page 61 — Approval delegations (`/delegations`): what goes, what stays

Proposal, 2026-11-14. **Propose and STOP** (plan.md D23). A delegation hands one person's approval authority to another for an absence, so every change to who may delegate, what a delegation does or what is recorded about it is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. This proposal changes none of the delegation rules. Nothing is built.

- Sample: `sample.html`, with:
  - `?as=reza` (default: a holder of a delegable role, the page on its own) · `admin` (User management › Delegations, page 60's tab) · `leila` (no access);
  - `&plant=demo` (the demo plant's delegation in force, as captured) · `hdpe` (HDPE-TRAIN: none);
  - `&show=all` (in force, planned, ended and revoked rows), `&dialog=new | revoke`, `&help=list | form`, `&w=390` (phone width), `&theme=night`.
- SME & functional check: `sme-check.md` (pla-sme R1 / R6 delegation rules, with an access and audit check of every server rule).
- Build list: `build-tasks.md`.
- The user list and the user page are page 60.

Figures. The before shots are in `evidence/pages/61-approval-delegations/before/` (HDPE-TRAIN: admin at 1440 / 1000 / 390, day and night, on User management › Delegations; `role-<user>.png`) and `evidence/pages-demo/61-approval-delegations/before-demo/` (the demo plant's manager approver, Jonas Weber, at 1440 and 390). HDPE-TRAIN has no delegation ("Nobody acts as a delegate right now."). The demo plant has one in force, read from its shot: "Manager (approver) · Jonas Weber · Fatima Haddad · One unit · 2026-11-12 02:30 – 2026-11-26 02:30 · Demo: planned shutdown leave cover for unit100 · In force · Revoke…" (e2e `hdpe-governance.spec.ts` reads the same row). The planned, ended and revoked rows of `&show=all`, the recorder and the revoke reasons are **illustrative**, built from the code and `delegations-page.test.tsx`. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- the route `src/app/routes/administration.tsx`: `/delegations` (`requires: 'canDelegateApprovals'`) → `src/features/users/delegations-route.tsx` (`DelegationsRoute`): an administrator (`canUseUserManagement`) is redirected to `/users?tab=delegations` (page 60's tab); a holder of a delegable role gets the page on its own;
- `src/features/delegations/delegations-page.tsx` (`DelegationsPage`, `DelegationsScreen`, `StateFilter`, `RevokeButton`, `columns`, `statusOf`, `SCOPE_LABELS`), `delegation-form.tsx` (`DelegationForm`, `DelegatorField`, `SelectField`, `useDelegationDraft`, `missing`, `toInput`, `DELEGABLE_ROLES`), `delegations-description.ts`;
- `src/api/v2/queries/role-delegations.ts` (`useRoleDelegations`: the newest **100**, no pager; `useCreateDelegation`, `useRevokeDelegation`), `types/role-delegations.ts`;
- shared: `admin/shared/admin-card.tsx`, `section-page.tsx`, `admin-dialog.tsx`, `integration-console/components/native-select.tsx`, `ux-kit/date-inputs` (`DateTimeInput compact`), `ConfirmDialog`, `DataTable`, `PlantTime`, `resolvedActorText`, `roleLabel`;
- the menu (`navigation-items.ts`): "Approval delegations" (`canReachDelegationsOnly`: holders who are not administrators); administrators reach it through "User management".

Server (`server/pro-act-backend/src/v2/administration/role-delegations/`, `src/auth/delegations/`):
- `GET /v2/role-delegations?state=in_force|all` (no `@Roles`: every member of the plant reads every delegation of the plant), newest first, keyset;
- `POST /v2/role-delegations` (`DELEGATION_WRITERS`: SuperAdmin, OrgAdmin, TenantAdmin, manager_approver, production_accountant, finance_approver, quality_approver, metrology_approver):
  - an administrator records a delegation for anyone; a holder only for themselves (403 `DELEGATION_NOT_ALLOWED`);
  - the delegator must hold the role on the scope **on their own** (own grant or legacy home-plant role; a delegated role can never be passed on): 422 `DELEGATOR_LACKS_ROLE`;
  - the delegate must be an active member of the plant (422 `DELEGATE_NOT_MEMBER`) and not the delegator (`SELF_DELEGATION`);
  - `validUntil` after `validFrom` (`INVALID_INTERVAL`), at most **90 days** (`TOO_LONG`), not already over (`ALREADY_ENDED`); the scope is the plant, one site or one unit of it (`INVALID_SCOPE`);
  - delegable roles: manager_approver, production_accountant, finance_approver, quality_approver, metrology_approver;
- `POST /v2/role-delegations/:id/revoke` (reason required): the delegator, the delegate or an administrator (403); 409 `DELEGATION_OVER` once revoked or ended; rows are never deleted;
- while in force, the delegate holds the role like a grant; separation of duties applies to the delegate; a decision taken under it records `asDelegate` ("approved as delegate of …", `acting-delegation.ts`); audited by the global interceptor;
- the view carries `createdBy`, `createdAt`, `revokedAt`, `revokedBy`, `revokeReason`, `scopeId` and `inForce` (started, not ended, not revoked: server).

| Region | Controls and content |
|---|---|
| Header (holder) | h1 "Approval delegations". Administrators see User management's header and its Delegations tab instead (page 60) |
| Card "Approval delegations" | h2 + the row count ("0", "1") + ⓘ (`delegationsDescription`: "Hand an approval role to a delegate for an absence (at most 90 days). The delegate approves like the role holder and must stay independent of the work they approve."; SuperAdmin adds "As SuperAdmin you may complete every stage personally."); right: "New delegation" (primary; holders and administrators) |
| Filter "Show" | Label "Show" above two buttons "In force" (filled primary when chosen) and "All" (outline); local state, not in the URL |
| Table | Compact: Role · Hands over · Delegate · Where ("Whole plant", "One site", "One unit": the unit is not named) · When ("2026-11-12 02:30 – 2026-11-26 02:30") · Reason · Status (shadcn badge: "In force" filled primary, "Planned" / "Ended" grey, "Revoked" outline) · "Revoke…" (small outline; the delegator, the delegate or an administrator, on a row not revoked and not ended). No pager (newest 100). Empty "No delegation" / "Nobody acts as a delegate right now." (In force) or "No delegation was recorded in this plant." (All); loading; error |
| Revoke (confirm) | "End this delegation now?" · "The delegate loses the role at once; decisions already taken stay recorded." · "Reason" (required; the confirm is disabled with "Enter the reason.") · "Revoke delegation" (destructive) |
| New delegation (dialog) | "New delegation" + ⓘ (the same text). Two columns, 36 px: "Hands over" (an administrator chooses any active member; a holder sees their own name as text), "To (delegate)" (active members but the delegator), "Role" (all five delegable roles; default Manager (approver)), "Where" ("The whole plant" or one unit), "From", "Until (at most 90 days)" (compact date-time entries in the plant zone and calendar), then "Reason". Cancel / "Delegate" (disabled until every field is filled). A refusal shows as an error alert |
| Foot strip | None |

### By role (code read; the before shots confirm each persona)

| Persona (role) | What they see | What they can do |
|---|---|---|
| admin (SuperAdmin) | `/delegations` → User management › Delegations (page 60's tab) | record a delegation for anyone ("Hands over" is a select); revoke any running delegation; the SuperAdmin sentence in the ⓘ |
| reza (manager_approver) | the page "Approval delegations" (sidebar entry), every delegation of the plant | hand over his own Manager (approver) role; revoke a delegation he gave or received |
| sara (production_accountant), neda (quality_approver) | the same page | the same, for their own role (the form still offers all five roles and defaults to Manager (approver), which the server refuses: `DELEGATOR_LACKS_ROLE`) |
| leila, farid, omid | "Approval delegations · No access · Your roles in this plant do not include Approval delegations." (route gate; narrow, no eyebrow) | nothing |
| kamran (finance_approver), arman (metrology_approver) (not captured) | as reza | their own role |
| a delegate, while the delegation is in force | the page, if the session lists the delegated role (not checked on screen: HDPE-TRAIN has no delegation) | revoke the delegation they received; handing the delegated role on is refused (`DELEGATOR_LACKS_ROLE`) |

- Plants: HDPE-TRAIN has none; the demo plant has one in force on one unit. Its times read in UTC (the demo plant has no time zone; the shell's warning is correct, D16).
- No money on this page.

### Items hidden today

- **Who recorded a delegation, and who revoked it, when and why**: sent (`createdBy`, `createdAt`, `revokedBy`, `revokedAt`, `revokeReason`), not shown (Ask 61.1).
- **Which unit** a "One unit" delegation covers (the view sends `scopeId`; the page shows "One unit").
- **Every member of the plant can read every delegation, reasons included** (the list has no role rule on the server; the page is shown to holders and administrators): Ask 61.2.
- Delegations beyond the newest 100 (no pager).
- That the delegator must hold the role themselves (the form offers roles they do not hold), that a delegated role cannot be passed on, and that decisions taken as a delegate say so in the approval history.
- Who may revoke (the delegator, the delegate, an administrator).
- "Planned" and "Ended" are worked out in the browser from the start time (the server sends only `inForce`).

### Repetitive text

- h1 "Approval delegations" and h2 "Approval delegations"; the caption "Delegations of approval roles".
- The count beside the title repeats the rows below it (and counts only the loaded page).
- "Show" above two buttons that name themselves.
- The ⓘ text in the card and again in the dialog's ⓘ.

### Defects found while reading

1. The header has no eyebrow (owner header rule).
2. Two filled primary buttons in one card: the selected "In force" segment and "New delegation" (design system §13 rule 7: one primary per panel; a selected segment is the selected surface with primary text).
3. The filter is labelled and not in the URL (band rule; views and filters in the URL).
4. The count pill repeats the rows (each fact once).
5. The status is a shadcn badge without glyph, "In force" filled primary (shared `StatusBadge`).
6. "One unit" does not name the unit (names, not ids).
7. Dates read "2026-11-12 02:30" (the short plant form).
8. At 390 the eight-column table scrolls sideways inside its box (demo shot: cut at "Where"); X16.
9. The dialog's controls are 36 px and its dates are the compact entries (forms: 40 px, the shared plant-format date-time field, X23 / X25); its fields are one grid without titled parts.
10. The Role select offers roles the delegator does not hold, and defaults to Manager (approver) for a production accountant; the server refuses only after "Delegate" (owner 2026-10-12: the UI hides what the server can only refuse).
11. The 90-day limit and the order of the dates are checked only by the server; "Delegate" stays enabled for an interval the server refuses, and a disabled "Delegate" does not say why.
12. An administrator's "Hands over" lists people who hold no delegable role (the server refuses them).
13. The list stops at 100 rows with no way on.
14. The refusal (leila, farid, omid) has no eyebrow and sits at the narrow width (UI review 9.17).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 4 | The count beside the title | Nothing: the rows are the count (ruling 4) |
| 3 | The label "Show" | The segmented control's accessible group name (ruling 3) |
| 1 | h2 "Approval delegations", the ⓘ | Card "Delegation list" and its one help button, text word for word (rulings 4, 12) |
| — | The dialog's ⓘ | The dialog keeps one help button with the form's rules (ruling 8) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 → eyebrow "Administration" + "Approval delegations"; administrators: page 60's Delegations tab (rulings 1, 2) |
| 2 | Show filter | Labelled pair of filled / outline buttons, local → the band's segmented control "In force · All", `?show=all` in the URL (ruling 3) |
| 5 | Status | shadcn badge → `StatusBadge`: In force info with glyph, Planned / Ended / Revoked neutral (ruling 5) |
| 6 | Where | "One unit" → the unit's name ("unit100") (ruling 5) |
| 7 | When | "2026-11-12 02:30 – 2026-11-26 02:30" → "12 Nov 02:30 – 26 Nov 02:30" (ruling 5) |
| — | Who recorded and who revoked | Not shown → one muted line per row: "Recorded by Jonas Weber · 11 Nov 09:12"; a revoked row adds "Revoked by Reza · 13 Nov 10:42: back early" (**Ask 61.1**) |
| 8 | Phones | Sideways table → stacked rows, Revoke on its own line (ruling 7) |
| 9 | New delegation | One grid of 36 px → titled parts Who · What · When · Why, 40 px, plant-format date-time fields (ruling 8) |
| 10 | Role options | All five → the delegable roles the delegator holds (ruling 9) |
| 11 | Dates checked | On send → before send, with the danger border and the reason beside "Delegate" (ruling 10) |
| 13 | Rows | Newest 100 → every delegation, keyset pages of 20 with the shared pager (ruling 11) |
| 14 | Refusal | No eyebrow, narrow → eyebrow "Administration", page width (ruling 14) |

## What stays

- The route and its gate (`canDelegateApprovals`), the two homes (administrators on User management › Delegations through the redirect; holders on the page with its own sidebar entry), the menu entries and their capabilities, the wide width.
- Every request (`useRoleDelegations` with `state`, the create and revoke commands, their idempotency keys) and every delegation rule (all the server's).
- Every column and value: Role, Hands over, Delegate, Where (Whole plant, One site, One unit), When, Reason, Status (In force, Planned, Ended, Revoked), Revoke….
- Who sees "New delegation" (holders and administrators with a user id) and "Revoke…" (`mayRevoke`: not revoked, not ended, and the reader is an administrator, the delegator or the delegate).
- The revoke confirmation's words, its required reason, its disabled reason "Enter the reason.", its first-field focus.
- The dialog's fields and words: Hands over (a select for administrators, the holder's own name as text), To (delegate) (active members but the delegator), Role, Where ("The whole plant" or one unit), From, Until (at most 90 days), Reason; Cancel; "Delegate"; the refusal alert; the delegator defaulting to the reader.
- The empty texts "Nobody acts as a delegate right now." and "No delegation was recorded in this plant."; loading; error.
- The SuperAdmin sentence, told to SuperAdmin only.
- The plant zone and calendar for the dates.
- Sizes and density (D2-2).
- Test ids read by unit tests and e2e: `delegations`, `delegation-new`, `delegation-revoke`, `delegation-revoke-reason`, `delegation-form`, `delegation-delegator`, `delegation-delegator-text`, `delegation-delegate`, `delegation-role`, `delegation-unit`, `delegation-save`, `delegation-reason`.

## Asks for the owner (Recommended answers marked)

1. **Ask 61.1 (owner): Show who recorded each delegation and, for a revoked one, who revoked it, when and why? The server sends all of it; the page shows none.**
   - Options:
     - (a) yes: under the reason, one muted line "Recorded by <name> · <short date>"; a revoked row adds "Revoked by <name> · <short date>: <reason>". The stacked phone row shows the same lines.
     - (b) no, as today: the audit log keeps the request, without the reason in words.
   - **Recommended: (a).**
   - Why: a delegation hands over approval authority. Who set it up, and who ended it early and why, are the first facts an auditor checks (SME R1 / R6; ALCOA+ attributable). An administrator can record a delegation for someone else, so the recorder is not always the person handing over. Nothing new is recorded or requested.
   - Cost if wrong: one muted line per row.
2. **Ask 61.2 (owner): Every member of the plant can read every delegation, with its reason, which is often a personal absence. The page shows them to every holder of a delegable role. Keep that?**
   - Options:
     - (a) keep it plant-wide: approvers need to know who acts for whom (an approval taken "as delegate of" is checked against the list); the help says reasons are visible to every holder, so they stay short and factual.
     - (b) a holder sees only the delegations they hand over or receive; administrators and manager approvers see all (**backend**: the list filters by the reader; the page follows).
   - **Recommended: (a).**
   - Why: separation of duties is checked by people too. A production accountant who sees "approved as delegate of Reza" needs to see that delegation. The reason field is the place to keep personal detail out, not the list. It is an access matter, so it is the owner's.
   - Cost if wrong: (b) needs a server rule and leaves holders unable to check a colleague's delegated approval.

## Rulings

1. **Ruling: the holder's page header is the eyebrow "Administration" and the title "Approval delegations"; administrators keep page 60's header and its "Delegations" tab.** — Owner header rule; the sidebar section. — Cost if wrong: one word.
2. **Ruling: the two homes stay as decided (QA re-test 2026-10-19): administrators at `/users?tab=delegations` (`/delegations` redirects them, query and hash kept), holders at `/delegations` with the sidebar entry "Approval delegations". One component serves both.** — A recorded decision; no access change. — Cost if wrong: none.
3. **Ruling: the filter becomes the band "Delegations scope" with a segmented control "In force · All" (group name "Show"; the selected segment is the selected surface with primary text), kept in the URL as `?show=all` (In force = no key). At 390 the two segments stay visible (the band has nothing to fold).** — Design system §13 rule 7; band rule; views and filters in the URL; defect 2, 3. — Cost if wrong: one query key.
4. **Ruling: the list is the report card "Delegation list" (X20); its head holds "New delegation" (primary) and the help button last; the count goes.** — h2 repeated the h1; each fact once; defect 4. — Cost if wrong: one title.
5. **Ruling: the cells: Where names the unit through the shared unit names ("unit100"), "Whole plant", "One site" (a site has no name in the view: flagged); When is the short plant range (`PlantTimeRange short`: "12 Nov 02:30 – 26 Nov 02:30", the year when not the current plant year, the full instants on hover); Status is the shared `StatusBadge`: In force info with its glyph, Planned, Ended and Revoked neutral.** — Names, not ids; owner date rule; design system §13 rule 5 (an active state is info; ended and revoked are records, not alarms). — Cost if wrong: one tone.
6. **Ruling: "Revoke…" stays a small outline button on the row, for the same readers; its confirmation keeps every word, the required reason (40 px field) and the disabled reason.** — Nothing removed. — Cost if wrong: none.
7. **Ruling: below 640 px each delegation is one stacked row (`StackedCell`): line 1 the role and the status badge; line 2 "<hands over> → <delegate>"; line 3 where and when; line 4 the reason (with Ask 61.1, the recorder and revoke lines); the action line "Revoke…".** — X16; defect 8. — Cost if wrong: none.
8. **Ruling: the New delegation dialog keeps its fields and words in titled parts (`FormPart`): "Who" (Hands over, To (delegate)), "What" (Role, Where), "When" (From, Until (at most 90 days)), "Why" (Reason); every control is 40 px (`NativeSelect size="form"`); the dates are the shared plant-format date-time fields (`PlantDateTimeField`, X23 / X25) in the plant zone and calendar; one help button replaces the ⓘ; "Delegate" (primary) and "Cancel" (outline).** — Owner dialog rule; shared form rules; defect 9. — Cost if wrong: none.
9. **Ruling: the Role select offers the delegable roles the delegator holds in this plant: a holder's own roles (from the session's roles in this plant), an administrator's chosen person's plant roles (from the user list); it starts on the first of them, not on Manager (approver); for an administrator it is disabled until "Hands over" is chosen, with "Choose who hands over first." beside it. "Hands over" lists only active members who hold a delegable role. The server still checks every rule and its refusal shows as it is.** — Owner 2026-10-12 (the UI hides what the server can only refuse); defects 10, 12. No rule changes: a role the delegator does not hold is refused today. — Cost if wrong: a delegated role held only by delegation may still be offered; the server refuses it, as today.
10. **Ruling: the dialog checks the server's interval rules before sending: "Until" after "From"; at most 90 days; "Until" not already past. A broken rule marks its field with the danger border and its message ("A delegation lasts at most 90 days."), and the disabled "Delegate" says why beside it ("Fill in every field first." or the rule).** — X24; disabled buttons say why; the same rules as `delegationRefusal`. — Cost if wrong: none; the server checks again.
11. **Ruling: the list shows every delegation in keyset pages of 20 with the shared pager (`useV2List`), newest first, instead of the newest 100.** — CLAUDE.md (paginate every list); defect 13. The request's filter is unchanged. — Cost if wrong: a reader pages through.
12. **Ruling: one help button per card (D10), eyebrow "Approval delegations":**
    - "About approval delegations": What it shows (today's ⓘ text word for word; the SuperAdmin sentence for SuperAdmin only); Rules (at most 90 days; a holder delegates their own role, an administrator for anyone; the person handing over must hold the role on that scope themselves, so a delegated role cannot be passed on; the delegate must be an active member of the plant; separation of duties applies to the delegate as to the role holder); What it does (while in force, the delegate approves like the role holder, and each decision records "as delegate of <name>"); Ending early (the person handing over, the delegate or an administrator revokes, with a reason; decisions already taken stay recorded); Who sees the list (with Ask 61.2 (a): every holder of a delegable role, so reasons stay short and factual).
    - "About a new delegation" in the dialog: each part in one line, the rules above in short.
    - No "server", no codes. — D10. — Cost if wrong: long dialogs.
13. **Ruling: the empty texts stay ("Nobody acts as a delegate right now." / "No delegation was recorded in this plant."); a failed list shows its error and Retry, never the empty text.** — Design system §13 rule 12. — Cost if wrong: none.
14. **Ruling: the route refuses with the page header pattern: eyebrow "Administration", title "Approval delegations", at the page width (`gateEyebrow`), the refusal text unchanged.** — UI review 9.17, 37.4; defect 14. — Cost if wrong: none.
15. **Ruling: "Planned" and "Ended" stay worked out from the start time in the browser for now; a server state field is flagged (backend), and the words do not change when it ships.** — CLAUDE.md (no business figures in the browser): a status, not a figure; the fix belongs to the server. — Cost if wrong: none.
16. **Ruling: no tabs, view row or foot strip on the holder's page; on page 60 the Delegations tab is the last tab and has no foot strip.** — One question: who acts for whom, until when, and why. — Cost if wrong: none.
17. **Ruling: shared changes said once: `Section framed` replaces `AdminCard` here (page 60 ruling 21); `PlantTimeRange short` (opt-in, page 33) and `PlantDateTimeField` reused; `NativeSelect size="form"` (opt-in, page 35); the route `gateEyebrow`.** — Owner rule "change everywhere and say so". — Cost if wrong: none.
