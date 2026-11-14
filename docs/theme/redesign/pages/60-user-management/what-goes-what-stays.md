# Page 60 — User management (`/users`, `/users/new`, `/users/:userId`): what goes, what stays

Proposal, 2026-11-14. **Propose and STOP** (plan.md D23). These pages decide who may do what in the plant, so every change to access, grants or what is recorded is an **Ask** with a Recommended answer (list at the end), and my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`, with:
  - `?view=list` (default) · `user` (Reza's page) · `new` (Add user);
  - `&as=admin` (default) · `reza` (an approval-role holder: sent to Approval delegations, page 61) · `leila` (no access);
  - `&help=list | details | access | pages | status`, `&dialog=role` (Ask 60.3's confirmation), `&w=390` (phone width), `&theme=night`.
- SME & functional check: `sme-check.md` (pla-sme, with an access and audit check of every server rule the page shows).
- Build list: `build-tasks.md`.
- The Delegations tab of User management is page 61's content (`/delegations`).

Figures. The before shots are in `evidence/pages/60-user-management/before/` (HDPE-TRAIN, admin at 1440 / 1000 / 390, day and night; `role-<user>.png`), `user/before/` (Reza's page at 1440 and 390) and `evidence/pages-demo/60-user-management/before-demo/`. The demo shots were taken as the demo plant's manager approver (Jonas Weber), so they show the redirect to Approval delegations. The 14 HDPE-TRAIN users, their plant roles and Reza's grant ("Manager (approver) · Whole plant · HDPE-TRAIN administrator · 2026-10-18 15:59") are read from the before shots. The "From Demo Plant 2" user, the deactivated user and the "Pages reached" lists are **illustrative**, built from the code (`reachable-modules.ts`, `navigation-items.ts`) and the test fixtures (`user-management-cleanup.test.tsx`). No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- the routes `src/app/routes/administration.tsx`: `/users` (`requires: 'canViewOperations'`, the page refuses or redirects itself), `/users/new` and `/users/:userId` (menu gate `canUseUserManagement` through `withMenuGates`), `/permissions` → `UserManagementRedirect tab="permissions"`;
- `src/features/users/user-management-page.tsx` (`UserManagementPage`: tabs Users · Permissions · Delegations in `?tab=`, shadcn `Tabs`; a holder of a delegable role who is not an administrator is sent to `/delegations`);
- `users-page.tsx` (`UsersPage`, `UsersFilterBar`, `UsersScreen`, `DEFAULTS`, `ROLE_OPTIONS` from `LEGACY_ROLE_LABELS`, `STATUS_OPTIONS`, `USERS_INFO`);
- `user-form-page.tsx` (`NewUser`, `EditUser`, `ReadOnlyNote`, `UserDetail`, `NEW_USER_INFO`, `STATUS_INFO`);
- `components/`: `user-details-form.tsx` (`UserDetailsForm`, `SignInTypeField`, `PlantField`, `ReadOnlyDetails`), `user-access-section.tsx` (`UserAccessSection`, `RevokeCell`), `grant-scope-dialog.tsx`, `grant-scope-fields.tsx`, `grant-by-email-dialog.tsx` (`LookupResult`), `user-lifecycle-actions.tsx`, `user-activation-button.tsx`, `user-columns.tsx` (`USER_COLUMNS`, `placeOf`, `plantRolesText`), `user-status-badge.tsx`, `from-plant-badge.tsx`, `use-from-other-plant.ts`;
- `model/user-form.ts` (`validateUserForm`, `toCreateInput`, `toUpdateInput`, `signInTypeHint`), `model/scope-choice.ts`;
- the Permissions tab: `src/features/permissions/permissions-page.tsx` (`PermissionsScreen`, `ActivationCard`), `module-permissions-panel.tsx` (`ReachableModules`, `ReadOnlyNote`), `reachable-modules.ts`;
- shared: `admin/shared/admin-card.tsx` (`AdminCard`: h2, count, ⓘ, actions), `page-gate.tsx`, `section-page.tsx`, `use-url-filters.ts`, `filter-select.tsx`, `form-field.tsx`, `admin-dialog.tsx`, `use-command-feedback.ts`; `ux-kit` `DataTable`, `ConfirmDialog`, `IconButton`, `StatusBadge`, `PlantTime`, `use-unsaved-changes-guard.ts`; labels `roleLabel`, `roleListLabel`, `SCOPE_KIND_LABELS`, `SCOPE_LOCK_LABELS`.

Server (`server/pro-act-backend/src/v2/administration/`):
- `GET /v2/users` (`USER_READERS`: SuperAdmin, OrgAdmin, TenantAdmin, manager_approver): members of the acting plant (home plant or a grant there), keyset by name, 20 per page; filters `q` (name, e-mail), `roles` (**the sign-in type**, `"u"."role" = ANY`, `plant-user-directory.ts`), `isActive`; each user carries `manageable`, `accessManageable` and `plantRoles`.
- `POST`, `PATCH`, `DELETE /v2/users/:id` (`USER_WRITERS`: SuperAdmin, OrgAdmin, TenantAdmin): the rank rule (`assertMayEditProfile`); 422 `CANNOT_DEACTIVATE_SELF`, `CANNOT_DELETE_SELF`; 409 `EMAIL_EXISTS`. A sign-in type change moves the home-plant grant with it (`users-v2-commands.service.ts`: the home scope row's role is updated or removed). **Delete is a hard delete** (`legacyUsers.remove`).
- `GET /v2/users/grantable-roles`: sign-in types and scope roles at most the caller's rank.
- `GET`, `POST`, `DELETE /v2/user-scopes`: list, grant (whole plant or one unit) and revoke in the acting plant; no self grant or revoke (`SELF_GRANT_NOT_ALLOWED`); a role at most the caller's rank and only for users ranked below (`ROLE_GRANT_NOT_ALLOWED`); the home-role row only through the sign-in type (`HOME_SCOPE_REQUIRED`); audited by the global interceptor as `UserScope` ("Access grant").
- `GET /v2/users/lookup?email=`: a user of the organization by exact e-mail (Grant access by e-mail).

| Region | Controls and content |
|---|---|
| Header (`/users`) | h1 "User management". No eyebrow |
| Tabs | shadcn pill tablist "Users · Permissions · Delegations", `?tab=` (Users = no key). No foot strip |
| Users tab › card "Users" | h2 "Users" + ⓘ (`USERS_INFO`: "Members of the selected plant. A user granted access from another plant shows a "From <home plant>" badge."); right: "Grant access by e-mail" (outline, add icon) and "Add user" (primary, add icon). Filters inside the card, labels above, 36 px: "Search users by name or e-mail", "Role" ("All roles", Super administrator, Organization administrator, Plant administrator, Manager, Analyst, Engineer, Operator: **sign-in types**), "Status" ("Active users" default, "Deactivated users", "Active and deactivated"); URL keys `q`, `role`, `status` |
| Users table | Compact: Name (name, the "From <home plant>" / organization / "All plants" badge, e-mail muted) · Plant roles (`plantRolesText`) · Status (Active success / Deactivated neutral, no glyph) · › . Row opens `/users/:id`. Keyset pager of 20. Empty "No users" / "No user matches the filters."; loading; error with Retry |
| Grant access by e-mail (dialog) | Title "Grant access to a user of another plant" + ⓘ; "E-mail" + "Find"; the result line "<name> · <sign-in type> · Home plant: <plant>" or "No user of your organization has this e-mail."; then Role and Where; Cancel / Grant access |
| Permissions tab | Two columns. Card "Users" ⓘ: labelled "Search users", table Name (+ badge) · Plant roles · Status, a row sets `?user=`. Card "Module permissions": "Select a user to see their permissions", or "What <name> reaches in this plant", the menu sections and their pages, the line "Per-user permission overrides are not stored ⓘ" and "Open user and access" (outline). Card "Status": "<name> can sign in." + Activate / Deactivate |
| Delegations tab | Page 61 |
| User page (`/users/:id`) header | Breadcrumb "Users › Reza", h1 "Reza", description "Manager (approver) · HDPE plant", the Active badge under it |
| Read-only note | Alert: "Home plant: <plant>. You manage this user's access in this plant; …" or "You can see this user but not change it: it has your rank or a higher one, or it belongs elsewhere." |
| Card "Details" | Name*, E-mail*, Sign-in type (select of grantable sign-in types; hint "Counts as a plant role only while the user holds none in the home plant. Changing it also changes the plant role it gave there; plant roles are managed under Access."), New password ("Leave empty to keep the current password."); Cancel → `/users`, Save changes (primary). 36 px. Unsaved-changes guard. A profile the caller may not change: Name and E-mail as text |
| Card "Access in this plant" | h2 + ⓘ ("Roles the user holds here, for the whole plant or one unit. You can grant roles up to your own; nobody changes their own access."); "Grant access" (outline). Table Role · Where · Granted by ("—" when unknown) · Granted on ("2026-10-18 15:59") · last column: the lock words ("Comes from the user's role; change the role instead", "You cannot change your own access") or the Remove icon with its confirm ("Remove Manager (approver) access from Reza?", "The user loses this role here at once. The change is recorded in the audit log.") |
| Card "Status" (manageable users) | h2 + ⓘ ("Deactivated users cannot sign in; their history keeps their name."); "Deactivate user" (outline, confirm) or "Activate user"; "Delete user" (filled red, confirm "The user and its access grants are removed for good. Deactivate instead if the history should keep a name."); on one's own page "You cannot deactivate or delete your own account." |
| New user (`/users/new`) | Breadcrumb, h1 "Add user" + ⓘ (`NEW_USER_INFO`); card "Details": Name*, E-mail*, Sign-in type* (hint "Gives the first plant role in the home plant. …"), Password* ("At least 8 characters."), Plant (SuperAdmin and OrgAdmin: "The selected plant" placeholder); Cancel / Create user → the new user's page |
| Foot strip | None |

### By role (code read; the before shots confirm each persona)

| Persona (role) | `/users` | `/users/:id`, `/users/new` |
|---|---|---|
| admin (SuperAdmin) | User management, three tabs; all 14 HDPE-TRAIN users; Add user, Grant access by e-mail | every user's page; edits, grants, deactivates, deletes (never himself); Add user with the Plant field |
| reza (manager_approver) | sent to `/delegations` ("Approval delegations", page 61) | the route's menu gate (`canUseUserManagement`): "No access" (the server would let him read users: `USER_READERS`) |
| sara (production_accountant), neda (quality_approver) | sent to `/delegations` | "No access" |
| leila (production_engineer), farid (reliability_engineer), omid (operator) | "User management · No access · You do not have permission to manage users or approval delegations." (narrow, no eyebrow) | "No access" |
| TenantAdmin, OrgAdmin (no HDPE-TRAIN persona) | as admin, without users of higher rank to change; OrgAdmin chooses the plant of a new user | rank rule: a higher-ranked user's page is read-only with the note |

- Plants: user management does not depend on the accounting mode. The demo plant's shots show its manager's redirect only; its administrators read alike.
- No money on these pages.

### Items hidden today

- **The Role filter filters on the sign-in type**, not on the plant roles the table shows: "Analyst" lists sara, neda, arman, darya, kamran and bahram, whose plant roles all differ (Ask 60.2).
- **A sign-in type change also changes access**: the home-plant grant moves with it (server). It rides on "Save changes" in Details without a confirmation; the Access table changes after (Ask 60.3).
- **Deleting a user loses the name in the audit log**: the request log keeps only the user's id (`audit_logs.user_id`), so after a delete every entry of that person reads "Unknown user" (Ask 60.4).
- The list's order (by name) and page size (20).
- A removed grant leaves the Access table; who granted it and who removed it is only in the audit log ("Access grant").
- What the plant roles let a user reach: only on the Permissions tab, with its own user list (Ask 60.1).
- The rank rule and the self rule: only in the Access ⓘ.
- The "From <home plant>" badge's meaning: only in the Users ⓘ.

### Repetitive text

- h1 "User management", tab "Users", h2 "Users", table caption "Users".
- Labels above controls that already name themselves: "Search users by name or e-mail" (same placeholder and accessible name), "Role" above "All roles", "Status" above "Active users".
- The user page: breadcrumb "Users › Reza" and h1 "Reza"; the description's plant roles repeat the Access table, its plant name repeats the shell.
- The Permissions tab lists the same users as the Users tab, and its Status card repeats the user page's Status card.
- The lock words "Comes from the user's role; change the role instead" in a fifth, header-less column; "role" there means the sign-in type.

### Defects found while reading

1. The user page and Add user have a breadcrumb, a description, a badge or an ⓘ in the header (owner header rule).
2. The tabs are the shadcn pill tablist, not the route tab look (design system §13 rule 7); no foot strip.
3. The filters sit inside the list card with labels above (owner band rule: scope once, above the figures).
4. The "Role" filter's options are sign-in types (defect behind Ask 60.2).
5. Cards carry ⓘ toggletips (D10), and h2 "Users" repeats the tab.
6. The status badge has no glyph, and Active is success where the design system says Active is info (§13 rule 5).
7. At 390 the users table scrolls sideways inside its box (Status cut to "Ac…"); the Access table too, cut at "Granted on" (X16).
8. Form controls are 36 px (`h-9`); forms use 40 px.
9. The sign-in type hint is a three-line paragraph under the field.
10. "Granted by" reads "—" when unknown; "Granted on" uses the entry format.
11. "Delete user" (filled red) stands right beside "Deactivate user" (destructive apart).
12. The refusal of leila, farid and omid has no eyebrow and sits at the narrow width (page 26 ruling 20; UI review 9.17).
13. Cancel and Save on the user page go to bare `/users`, losing the list's filters.
14. The Permissions tab's note says "the server decides" on screen ("server" is a banned word).
15. A delete loses attribution in the audit log (behind Ask 60.4).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 3 | Labels "Search users by name or e-mail", "Role", "Status" above the controls | The band's unlabelled controls, named by their placeholder and options (ruling 3) |
| 5 | h2 "Users", the ⓘ toggletips | Card "User list"; each card's one help button, ⓘ text word for word (rulings 4, 5) |
| 1 | User page breadcrumb and description | The band ("User management ↗" at its far end); plant roles are the Access card (ruling 11) |
| 1 | The ⓘ beside "Add user" | The Details card's help (ruling 17) |
| 15 | Permissions tab: its user list, its Status card, "Select a user to see their permissions" | The user page's card "Pages reached"; Status is already on the user page (**Ask 60.1**) |
| 14 | "Per-user permission overrides are not stored" and "the server decides" | The help of "Pages reached" (ruling 15) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 → eyebrow "Administration" + "User management"; the user page's title is the user's name; "Add user" (ruling 1) |
| 2 | Tabs | Pill tablist of three → route tabs "Users · Delegations" with "Next: Delegations →" (ruling 2; Ask 60.1) |
| 3 | Filters | Inside the card → the band "Users scope" above the list card; one summary button below 640 px (ruling 3) |
| 4 | Role filter | Sign-in types under "All roles" → plant roles ("All plant roles"), sign-in types named as such until the backend ships (**Ask 60.2**) |
| 6 | Status badge | Active success, no glyph → Active info with its glyph; Deactivated neutral (ruling 7) |
| 7 | Phones | Sideways tables → stacked rows, every fact kept (rulings 6, 14) |
| 11 | User page band | None → user search, status and home-plant badges, "User management ↗" (ruling 11) |
| 8 | Details | Two columns of 36 px, long hint → titled parts "Profile" and "Sign-in", 40 px, one-line hints (ruling 13) |
| 9 | Sign-in type change | Saved silently → Save asks first and says the plant role changes too (**Ask 60.3**) |
| 10 | Access table | "—", "2026-10-18 15:59", long lock words → "Not recorded", "18 Oct 15:59", "Given by the sign-in type" (ruling 14) |
| 15 | What a user reaches | Permissions tab → card "Pages reached" on the user page (**Ask 60.1**, ruling 15) |
| 11 | Status card | Delete beside Deactivate → Delete apart at the card's far end; Delete only for users with no recorded actions (**Ask 60.4**, ruling 16) |
| 13 | Opening a user | `/users/:id` → `/users/:id?back=<list address>`; Cancel and the band's exit return there (ruling 9) |
| 12 | Refusal | No eyebrow, narrow → eyebrow "Administration", page width (ruling 10) |

## What stays

- The routes, their gates and the redirects: `/users` (canViewOperations; the page refuses, or sends a holder of a delegable role who is not an administrator to `/delegations`), `/users/new`, `/users/:userId`, `/permissions` (redirect), the wide width of the list and the default width of the user page.
- Every request and query key (`useUsersPage`, `useUser`, `useUserScopes`, `useGrantableRoles`, `useUserLookup`, the commands), the URL keys `q`, `role`, `status`, `tab`, keyset pages of 20 with the shared pager, the server's order.
- Every column: Name (name, the "From <home plant>" / organization / "All plants" badge, e-mail), Plant roles, Status, the open chevron; row opening by click and keyboard (`rowLabel` "Open <name>").
- "Add user" → `/users/new`; "Grant access by e-mail" with its lookup by exact e-mail, the result line and its refusal texts, Role and Where.
- The user page's facts: Name, E-mail, Sign-in type (grantable types, the current one kept selectable), New password ("Leave empty to keep the current password."), the read-only profile as text, the read-only note's words, the unsaved-changes guard, `toUpdateInput` (only what changed is sent).
- Access: Role, Where, Granted by, Granted on, the lock reasons, Remove with its confirm, Grant access with Role ("at most your own rank") and Where ("The whole plant", "Only <unit>"); write controls follow `accessManageable`.
- Status: Deactivate (confirm) / Activate (immediate), Delete (confirm), and "You cannot deactivate or delete your own account."; shown only when `manageable`.
- Add user: Name, E-mail, Sign-in type, Password (at least 8 characters), Plant for SuperAdmin and OrgAdmin, every validation message, Create user → the new user's page.
- What a user reaches: the same derivation (`reachableModules(userRolesInPlant(...))`), nothing stored (moved, Ask 60.1).
- Sizes and density (D2-2): compact rows, 36 px band controls.
- Names read by tests: h1 "User management", "Add user" (link and h1), "Create user", "Save changes", "Grant access", "Grant access by e-mail", "Access in this plant", the confirm titles, test ids `users-card`, `user-access`, `user-details-read-only`, `grant-scope-dialog`, `grant-by-email-dialog`, `module-permissions`, `reachable-modules`, `modules-none`.

## Asks for the owner (Recommended answers marked)

1. **Ask 60.1 (owner): The Permissions tab lists the plant's users a second time, to show what one user reaches. Move "what a user reaches" onto the user page and drop the tab?**
   - Options:
     - (a) a read-only card "Pages reached" on the user page, under Access: the menu sections and their pages, as today's panel derives them. The Permissions tab, its second user list and its Status card go. `/permissions?user=<id>` and `/users?tab=permissions&user=<id>` open that user's page; without `user=` they open Users.
     - (b) keep the Permissions tab, restyled: list and panel side by side.
     - (c) keep both: the tab and the card.
   - **Recommended: (a).**
   - Why: each fact once. The same users are listed twice, and Status is on two pages. The reader asks "what can Reza do?" on Reza's page, next to the grants that decide it. Nothing stored is lost: the list is derived from the roles and the menu (`reachableModules`), and per-user overrides do not exist. Removing a tab is the owner's call.
   - Cost if wrong: one tab comes back; e2e ADM-04d moves to the user page.
2. **Ask 60.2 (owner): The "Role" filter filters on the sign-in type (Manager, Analyst, Engineer…), not on the plant roles the table shows. Filter on plant roles?**
   - Options:
     - (a) filter on plant roles (**backend**: `GET /v2/users` gains a `plantRoles` filter on the grants in the acting plant; OpenAPI snapshot updated). The select reads "All plant roles" with the plant-role names. Until it ships, (b)'s words.
     - (b) keep the sign-in type filter, named truthfully: "All sign-in types", then "Super administrator", "Plant administrator", "Manager", "Analyst"…
     - (c) as today.
   - **Recommended: (a).**
   - Why: the table, the menu and every page gate use plant roles (QA 2026-10-19: "the roles that decide what the user sees"). "Who holds Production accountant here?" is the administrator's question; the sign-in type is a compatibility field. It changes a filter's meaning and a query contract.
   - Cost if wrong: one backend filter; for (b), wording only.
3. **Ask 60.3 (owner): Changing a user's sign-in type also replaces the plant role it gave in the home plant, but it is saved with the profile, unannounced. Ask first?**
   - Options:
     - (a) when the sign-in type changed, "Save changes" opens a confirmation: "Change the sign-in type of Reza? It also replaces the plant role it gave in HDPE plant. The change is recorded in the audit log." (frontend only; the command is unchanged).
     - (b) take the sign-in type out of Details: the home-role row of the Access card gets "Change sign-in type…" with its own dialog.
     - (c) as today.
   - **Recommended: (a).**
   - Why: an access change must not ride on a profile save unannounced. Grants are an audit matter, and every other grant change on the page (Grant access, Remove) is a deliberate, confirmed act. (a) is the smallest change and computes nothing in the browser (no role mapping is shown).
   - Cost if wrong: one more click on a rare edit.
4. **Ask 60.4 (owner): Deleting a user removes the record for good; their audit entries then read "Unknown user". Allow Delete only for users who never acted?**
   - Options:
     - (a) Delete only users with no recorded actions (**backend**: the user view gains `deletable`; the delete answers 409 `USER_HAS_HISTORY` otherwise). The page shows Delete disabled with "This user has recorded actions; deactivate instead." beside it. Until it ships, the confirmation adds "Their entries in the audit log will no longer name them."
     - (b) remove Delete from the page: deactivate only.
     - (c) as today.
   - **Recommended: (a).**
   - Why: an audit trail must stay attributable (ALCOA+). The request log keeps only the user's id, and the entry names it from the user directory, so a deleted user's actions lose their name. Deactivation already closes sign-in and keeps the name. A user created by mistake can still be deleted.
   - Cost if wrong: a test account that acted cannot be deleted from the page.

## Rulings

1. **Ruling: the header is the eyebrow "Administration" and the title only: "User management" on `/users`, the user's name on `/users/:id`, "Add user" on `/users/new`.** — Owner header rule; the eyebrow is the sidebar section. "Add user" stays the page's name because the button and two e-mail specs read it. — Cost if wrong: one word.
2. **Ruling (with Ask 60.1 (a)): User management's tabs are route tabs (`TAB_ROW_CLASSES`, `tabLinkClass`) "Users · Delegations", in that order, `?tab=delegations` (Users = no key, as today); the Users tab ends with the foot strip "Next: Delegations →".** — Two distinct questions (who belongs and what they hold; who acts for whom), in work order; design system §13 rule 7; shared tab rule. — Cost if wrong: see Ask 60.1.
3. **Ruling: the filters move to the band "Users scope" above the list card, in today's order: the search field (placeholder "Search users by name or e-mail", `w-64`), the role select ("All plant roles" with Ask 60.2 (a); "All sign-in types" until then; accessible name "Role", `w-48`), the status select ("Active users", accessible name "Status", `w-48`). Below 640 px the band folds into one summary button ("All plant roles · Active users", plus the search words when set).** — Owner band rule; X2; 13.2 (fixed widths). — Cost if wrong: the filters move back into the card.
4. **Ruling: the list card is the report card "User list" (X20); its head holds "Add user" (primary, add icon), "Grant access by e-mail" (outline) and the help button last. Below 640 px the head wraps: the title and the help on line 1, the two buttons on line 2.** — h2 "Users" repeated the tab; one primary per panel (§13 rule 7). — Cost if wrong: one title.
5. **Ruling: one help button per card (D10); every help dialog's eyebrow is the page's name ("User management", the user's name, "Add user"):**
   - "About the user list": What it shows (`USERS_INFO` word for word); Order (by name, 20 per page); Columns (each one line; "From <home plant>": granted access here from another plant, the profile is changed there; organization or "All plants": users without a home plant); Who can change users (plant and organization administrators, super administrators; a user of your rank or higher is read-only; nobody deactivates or deletes their own account).
   - The user page's helps: "About the details" (the sign-in type: today's hint text in full; the password rule), "About access in this plant" (today's ⓘ, the rank rule, the self rule, "Given by the sign-in type"), "About pages reached" (Ask 60.1: derived from the plant roles exactly like the menu; nothing is stored per user; access changes through grants), "About the status" (`STATUS_INFO`; Delete and Ask 60.4's rule).
   - "About adding a user" (`NEW_USER_INFO` word for word; the Plant field for super and organization administrators).
   - No "server" or code names. — D10; X20. — Cost if wrong: long dialogs; nothing else moves.
6. **Ruling: the user table keeps its columns and order from 640 px: Name (name and badge on line 1, e-mail muted on line 2) · Plant roles · Status · open chevron. Below 640 px each user is one stacked row (`StackedCell`): the name with its badge; the e-mail; the plant roles; the status badge.** — X16; defect 7; four columns, so it stacks. — Cost if wrong: none.
7. **Ruling: the status badge takes tone and glyph from the shared map: Active info (`StatusIcon.info`), Deactivated neutral (no glyph). The shared `UserStatusBadge` changes for the users list and the user page (and the Permissions tab while it exists).** — Design system §13 rule 5 (Active = info, an inactive state is not an alarm); owner rule (tone, glyph and word from one source). — Cost if wrong: one tone.
8. **Ruling: the list's states stay: "No users" / "No user matches the filters." (a plant always has its administrator, so an unfiltered empty list cannot occur); loading; a failed request shows its error and Retry, never the empty text.** — Design system §13 rule 12. — Cost if wrong: none.
9. **Ruling: a row opens `/users/:id?back=<the list's path and query>` (the shared `withReturnTo`); the user page's Cancel, its band exit and a delete return there.** — Shared form rule (Cancel keeps the navigation context); defect 13; page 27 ruling 18. — Cost if wrong: one query parameter.
10. **Ruling: the three routes refuse with the page header pattern: eyebrow "Administration", title "User management", at the page's own width (`gateEyebrow`), the refusal text unchanged.** — UI review 9.17, page 26 ruling 20, 37.4; defect 12. — Cost if wrong: none.
11. **Ruling: the user page gets an object band: first the user search (`ObjectSearchSelect`, placeholder "Choose a user", the plant's users by name; choosing one opens that page and keeps `?back=`), then the status badge and the home-plant badge, and at the far end "User management ↗" (outlined, main exit). The description goes: the plant roles are the Access card, the plant is in the shell.** — Owner object-page rule; each fact once. — Cost if wrong: the header description returns.
12. **Ruling: the read-only note keeps its words and its info notice, directly under the band; on a read-only profile Details shows Name and E-mail as text, as today.** — Nothing removed. — Cost if wrong: none.
13. **Ruling: Details is one framed card with two titled parts (`FormPart`): "Profile" (Name, E-mail) and "Sign-in" (Sign-in type, New password); every control is 40 px; the sign-in type's hint is one line ("Gives the user a plant role in the home plant while no other role is granted there."), its full text in the help; "Save changes" (primary) and "Cancel" (outline) end the card.** — Shared form rules (titled parts, 40 px, one primary); defects 8, 9. — Cost if wrong: hint wording.
14. **Ruling: Access is one framed card; its head holds "Grant access" (outline) and the help. Columns Role · Where · Granted by · Granted on · the last column (a screen-reader heading "Change"): "Not recorded" for an unknown granter, the short plant form "18 Oct 15:59" (the year when not the current plant year), the lock words "Given by the sign-in type" and "Your own access" (their full sentence on hover and for screen readers), else the Remove icon with its confirm. Below 640 px each grant stacks: role · where; "Granted by <name> · 18 Oct 15:59"; the lock words or a small outline "Remove".** — Absence words; owner date rule; X16. — Cost if wrong: wording only.
15. **Ruling (with Ask 60.1 (a)): the card "Pages reached" lists the menu sections in sidebar order, each as one row "Section: page · page"; "<name> reaches no page in this plant." when empty; no Save, no switch; its help says why there is nothing to save. "Open user and access" goes (the reader is on that page).** — Ask 60.1; each fact once. — Cost if wrong: see Ask 60.1.
16. **Ruling: Status is one framed card: "Deactivate user" or "Activate user" at its start, "Delete user" (destructive) apart at its far end; both confirms keep their words; with Ask 60.4 (a) a disabled Delete says why beside it (the button, then its reason, UI review 35.2).** — Shared form rule (the destructive one apart); disabled reasons beside the button. — Cost if wrong: none.
17. **Ruling: Add user is the same Details card: parts "Profile" (Name, E-mail) and "Sign-in" (Sign-in type, Password, and Plant for super and organization administrators), 40 px, "Create user" (primary) and "Cancel" (outline, returning to the list as left); the title's ⓘ moves into the card's help.** — Header rule; shared form rules. — Cost if wrong: none.
18. **Ruling: the two grant dialogs keep their shared dialog frame and words; their fields become 40 px; Grant access by e-mail keeps "E-mail" and "Find" on one line, the result line under it.** — 40 px rule; nothing else moves. — Cost if wrong: none.
19. **Ruling: no business rule moves to the browser: the rank rule, the self rule and the home-role lock come from the server (`manageable`, `accessManageable`, `lock`); Ask 60.3's confirmation names no role it cannot read from the server.** — CLAUDE.md (no business rules in the browser). — Cost if wrong: none.
20. **Ruling: role gates stay: administrators (`canUseUserManagement`) use the page; holders of a delegable role who are not administrators go to `/delegations`; every other role gets the refusal.** — The QA re-test decisions of 19 Oct 2026; no access change is proposed beyond the Asks. — Cost if wrong: none.
21. **Ruling: shared changes reach their other callers and are said once: `UserStatusBadge`; `AdminCard` → `Section framed` with `help` (all its 13 callers are on pages 60–63; once they are built it has none, and its file is listed for deletion with the owner's go, not deleted); the route `gateEyebrow` on the administration routes.** — Owner rule "change everywhere and say so"; no file deleted without asking. — Cost if wrong: pages 61–63 change with this one (they are proposed together).
22. **Ruling: no foot strip on the user page or Add user.** — One object, one question each. — Cost if wrong: none.
