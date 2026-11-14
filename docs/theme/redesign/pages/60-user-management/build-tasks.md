# Build tasks — page 60 (User management: `/users`, `/users/new`, `/users/:userId`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 60.1 (a) "Pages reached" on the user page, the Permissions tab goes; Ask 60.2 (a) filter on plant roles (backend), with "All sign-in types" wording until it ships; Ask 60.3 (a) Save asks first when the sign-in type changed; Ask 60.4 (a) Delete only users with no recorded actions (backend), with the extra confirmation sentence until it ships. With those answers, rulings 1–22 and `sme-check.md` are the build. If an Ask is answered otherwise:
- Ask 60.1 (b) drops U8 and U9 and keeps the Permissions tab (restyled with `Section framed` and route tabs); (c) does both.
- Ask 60.2 (b) drops B1 and keeps the sign-in type filter with the words of U3; (c) keeps today's words.
- Ask 60.3 (b) moves the field into the Access card instead of U6's confirmation; (c) drops U6's confirmation.
- Ask 60.4 (b) removes Delete (U10 without Delete); (c) keeps today's Delete and drops B2.

Build page 60 and page 61 together (one branch, page 60 first): page 61's content is page 60's Delegations tab, and both use the same `Section framed` move and route gate eyebrow. Pages 62 and 63 can follow in parallel worktrees (D18).

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted without the owner's go (listed below).
- No business rule in the browser: rank, self and home-role rules come from `manageable`, `accessManageable`, `lock`, the grantable roles and the server's refusals.
- Requests, query keys and URL keys (`q`, `role`, `status`, `tab`) stay; the role key carries plant roles once B1 ships.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageHeader eyebrow`, `PageBand` with `summary`, `Section framed` + `help` (X20), `CardHelp`, `StackedCell` (X16), `StatusBadge` + `toneIcon`, `ExitGlyph`, `withReturnTo` (`ux-kit/page-layout/return-to.ts`), `FormPart`, `TAB_ROW_CLASSES` / `tabLinkClass`, `PageFootStrip`, `ObjectSearchSelect` (with page 35.1's opt-in form height if built; the band uses 36 px), `use-unsaved-changes-guard`, route `gateEyebrow`.
- Page 61 renders inside the Delegations tab.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| U1 | `src/features/users/user-management-page.tsx` | 41 → ~60 | `PageHeader eyebrow="Administration" title="User management"`; route tabs Users · Delegations (`TAB_ROW_CLASSES`, `tabLinkClass`, `NavLink` with `?tab=`); `?tab=permissions` → `Navigate` to `/users/<user>` when `user=` is set, else `/users` (Ask 60.1); the holder redirect and the refusal unchanged; Users tab ends with `PageFootStrip` "Next: Delegations →" (ruling 2) |
| U2 | `src/features/users/model/users-list-filters.ts` (new) | — → ~50 | `USERS_DEFAULTS`, `toFilters` (moved from `users-page.tsx`; `plantRoles` once B1 ships, else `roles`), `bandSummary(values, labels)` → "All plant roles · Active users" (+ search words), `ROLE_FILTER_OPTIONS` (plant roles with "All plant roles", or sign-in types with "All sign-in types" behind one flag) |
| U3 | `src/features/users/users-page.tsx` | 101 → ~90 | `UsersBand` (`PageBand label="Users scope" summary=…`): `DebouncedSearchInput` placeholder and name "Search users by name or e-mail" `w-64`, two `FilterSelect` without visible labels (`label="Role"`, `label="Status"`, `w-48`); `Section framed title="User list" actions={Add user (primary), Grant access by e-mail (outline)} help={userListHelp()}`; `onRowClick` → `withReturnTo('/users/<id>', current address)`; columns per width (U4) |
| U4 | `src/features/users/components/user-columns.tsx` | 48 → ~75 | `userColumns({ wide })`: wide as today; narrow = one column of `StackedCell` (name + badge; e-mail; plant roles; status) (ruling 6). `placeOf`, `plantRolesText` unchanged |
| U5 | `src/features/users/components/user-status-badge.tsx` | 6 → ~10 | Active `tone="info"` with `toneIcon('info')`; Deactivated neutral (ruling 7) |
| U6 | `src/features/users/components/user-details-form.tsx` | 158 → ~150 | Two `FormPart`s "Profile" (Name, E-mail) and "Sign-in" (Sign-in type, New password / Password, Plant); controls `h-10`; one-line sign-in hint (full text to help); "Save changes" / "Create user" primary, "Cancel" outline; on edit, when `values.role !== initial.role`, Save opens `ConfirmDialog` "Change the sign-in type of <name>?" with "It also replaces the plant role it gave in <home plant>. The change is recorded in the audit log." before `onSubmit` (Ask 60.3). Split `SignInTypeField` and `PlantField` into `user-sign-in-fields.tsx` if the file passes 150 |
| U7 | `src/features/users/user-form-page.tsx` | 113 → ~120 | `PageHeader eyebrow="Administration"` (title the user's name / "Add user"; no breadcrumb, description, meta or ⓘ); `UserBand` (U11); the read-only note under the band; Details, Access, Pages reached (U8), Status as `Section framed` with `help`; Cancel and delete return through `?back=` (ruling 9) |
| U8 | `src/features/users/components/user-pages-reached.tsx` (new) | — → ~55 | `UserPagesReached({ user })`: `Section framed title="Pages reached" help={pagesReachedHelp(name)}`; rows "Section: page · page" from `reachableModules(userRolesInPlant(user, acting), useMenuFlags())`; "<name> reaches no page in this plant." (ruling 15). Moves the derivation from `permissions/module-permissions-panel.tsx` (no copy) |
| U9 | `src/features/permissions/permissions-page.tsx`, `module-permissions-panel.tsx` | 106, 77 → 0 callers | No longer routed (Ask 60.1); `reachable-modules.ts` stays and is imported by U8. **Not deleted**: listed for deletion with the owner's go |
| U10 | `src/features/users/components/user-lifecycle-actions.tsx` | 39 → ~50 | Deactivate / Activate at the start, Delete apart at the far end (`justify-between`); Delete disabled with "This user has recorded actions; deactivate instead." beside it when `user.deletable === false` (B2); until B2, the confirm adds "Their entries in the audit log will no longer name them." (Ask 60.4) |
| U11 | `src/features/users/components/user-band.tsx` (new) | — → ~55 | `PageBand label="User"`: `ObjectSearchSelect` over the plant's users (placeholder "Choose a user", keeps `?back=`), `UserStatusBadge`, `FromPlantBadge`; `end`: "User management ↗" (outlined, `ExitGlyph`, the `back` address or `/users`) (ruling 11) |
| U12 | `src/features/users/components/user-access-section.tsx` | 72 → ~95 | `Section framed title="Access in this plant" actions={GrantScopeDialog} help={accessHelp()}`; Granted by "Not recorded"; Granted on through the short plant form (`formatShortDateTime`, year when not the current plant year); the last column: `SCOPE_LOCK_SHORT` words with the full sentence as `title`, or Remove; narrow = `StackedCell` grant rows with a small outline "Remove" (ruling 14) |
| U13 | `src/features/ux-kit/labels/administration-labels.ts` | 99 → ~104 | `SCOPE_LOCK_SHORT`: home_role "Given by the sign-in type", own_grant "Your own access" (the long `SCOPE_LOCK_LABELS` stays as the `title`) |
| U14 | `src/features/users/model/user-help.ts` (new) | — → ~110 | `userListHelp()`, `detailsHelp()`, `accessHelp()`, `pagesReachedHelp(name)`, `statusHelp()`, `newUserHelp()` → `CardHelpContent` with the parts of ruling 5 (eyebrows: "User management", the user's name, "Add user"); `USERS_INFO`, `NEW_USER_INFO`, `STATUS_INFO` and the Access ⓘ word for word |
| U15 | `src/features/users/components/grant-scope-fields.tsx`, `grant-by-email-dialog.tsx`, `grant-scope-dialog.tsx` | 49, 112, 61 → same | Controls `h-10` (ruling 18); nothing else |
| U16 | `src/app/routes/administration.tsx` | 132 → ~136 | `gateEyebrow: 'Administration'` on `/users`, `/users/new`, `/users/:userId` (ruling 10); `/permissions` keeps its redirect (U1 resolves `user=`) |

Every touched file stays under 150 lines.

## Tests to write first

T1 — `src/features/users/page60-user-list.test.tsx` (new; `UserManagementPage` at `/users`; fixtures: the 14 HDPE-TRAIN users of the before shot with their plant roles, plus "Grace" (home plant Demo Plant 2, `tenantId` of another plant) and one deactivated user)
- `header`: eyebrow "Administration" above h1 "User management"; no button inside the `header` element.
- `route tabs`: links "Users" (current, `aria-current="page"`) and "Delegations" (`href` `/users?tab=delegations`); no "Permissions"; the Users tab ends with "Next: Delegations →".
- `band first`: a group "Users scope" precedes the heading "User list"; it holds a searchbox "Search users by name or e-mail", comboboxes "Role" ("All plant roles") and "Status" ("Active users"); no `label` elements reading "Role" or "Status".
- `phone band`: narrow → one button reading "All plant roles · Active users"; with `?q=ar` → "… · "ar"".
- `list card`: heading "User list"; "Add user" (`href` `/users/new`, primary) and "Grant access by e-mail" in its head; "About this card: User list" last; the dialog contains `USERS_INFO` word for word.
- `wide row`: headers Name · Plant roles · Status; Reza's row reads "Manager (approver)"; Grace's name cell holds "From Demo Plant 2"; Active badges have `data-tone="info"` and an svg; the deactivated user (with `?status=all`) has `data-tone="neutral"`.
- `phone rows`: narrow → one column; a row's `StackedCell` holds name, e-mail, plant roles and the status badge.
- `row opens with back`: clicking Reza's row at `/users?status=all` navigates to `/users/reza?back=%2Fusers%3Fstatus%3Dall`.
- `old permission links`: `/users?tab=permissions&user=reza` → `/users/reza`; `/users?tab=permissions` → `/users`.
- `roles`: `actAs('manager_approver')` → navigates to `/delegations`; `actAs('production_engineer')` → refusal with eyebrow "Administration" (through `RouteCapabilityGate` or `PageGate eyebrow`).

T2 — `src/features/users/page60-user-page.test.tsx` (new; `UserFormPage` at `/users/reza?back=%2Fusers%3Fstatus%3Dall`; fixtures: Reza (manageable, `home_role` grant by "HDPE-TRAIN administrator" 2026-10-18 12:29Z), a grant with `createdByName: null`, Grace (not manageable, another home plant), the signed-in admin)
- `header and band`: eyebrow "Administration", h1 "Reza"; no breadcrumb, no "Manager (approver) · HDPE plant" line; a group "User" holds a combobox "Choose a user" reading "Reza", the Active badge and the link "User management" with `[data-exit-glyph]` and `href` `/users?status=all`.
- `details`: heading "Details"; fieldsets "Profile" (Name, E-mail) and "Sign-in" (Sign-in type, New password); inputs and the select trigger have `h-10`; one primary button "Save changes"; "About this card: Details" holds the full sign-in type hint.
- `sign-in type confirm`: changing the sign-in type and pressing Save opens an alertdialog "Change the sign-in type of Reza?" containing "It also replaces the plant role it gave in HDPE plant."; Cancel sends nothing; Confirm sends one PATCH with `role` only; changing only the name sends no dialog (Ask 60.3).
- `access`: heading "Access in this plant"; Granted on reads "18 Oct 15:59" (Asia/Tehran); the unknown granter reads "Not recorded"; the home-role row reads "Given by the sign-in type" with `title` "Comes from the user’s role; change the role instead"; narrow → stacked grant rows with "Remove" buttons where removable.
- `pages reached`: heading "Pages reached"; Reza's rows include "Administration: Approval delegations · Admin panel · Audit log" (from `reachableModules`); no Save, no switch; no link "Open user and access".
- `status`: "Deactivate user" first, "Delete user" last in the card; with `deletable: false` Delete is disabled and "This user has recorded actions; deactivate instead." follows it; without the field the confirm contains "Their entries in the audit log will no longer name them." (Ask 60.4).
- `read-only`: Grace's page shows the note "Home plant: Demo Plant 2. …", Name and E-mail as text (`user-details-read-only`), no Status card, and Access writable when `accessManageable`.
- `back`: Cancel navigates to `/users?status=all`.

T3 — `src/features/users/page60-new-user.test.tsx` (new; `/users/new` as SuperAdmin and as TenantAdmin)
- eyebrow "Administration", h1 "Add user", no ⓘ in the header; "About this card: Details" holds `NEW_USER_INFO`; parts "Profile" and "Sign-in"; Plant shown for SuperAdmin only; empty submit shows the four messages with the danger border (X24); "Create user" sends `toCreateInput` unchanged.

T4 — `src/features/users/model/users-list-filters.test.ts` (new)
- `toFilters` unchanged behaviour; `bandSummary` texts; the role options switch between plant roles and sign-in types by the flag.

## Shared pieces to reuse (never copies)

`PageHeader`, `PageBand`, `Section framed`, `CardHelp`, `StackedCell`, `StatusBadge` + `toneIcon`, `ExitGlyph`, `withReturnTo`, `FormPart`, `TAB_ROW_CLASSES` / `tabLinkClass`, `PageFootStrip`, `ObjectSearchSelect`, `ConfirmDialog`, `DataTable`, `useMediaQuery`, `useUnsavedChangesGuard`, `reachableModules` / `userRolesInPlant`, `useMenuFlags`, the plant short date formatter used by pages 27 and 33.

## Existing tests and e2e specs to update

- `src/features/users/user-management-page.test.tsx`: the permission redirect expectations (Ask 60.1); the tab names.
- `src/features/users/user-management-cleanup.test.tsx`: card ⓘ → help buttons; labelled filters → band; "permissions:" cases move to T2's `pages reached`.
- `src/features/users/model/user-form.test.ts`: unchanged (validation kept); add nothing.
- `src/features/users/components/user-columns.test.ts`: the `userColumns({ wide })` signature.
- `src/features/permissions/reachable-modules.test.ts`: unchanged (the derivation stays).
- `src/features/auth/navigation-items.test.ts`: User management's `activeAlso` (`/permissions`) stays.
- e2e `e2e/personas/admin-03-users-permissions.spec.ts`: ADM-04a (h1 "User management", not "Users"), ADM-04b (labelled "Role" → combobox "Role"), ADM-04d (Permissions → the user page's "Pages reached"); `e2e/personas/manager-5-users-mqtt.spec.ts` (h1 "User management"; "Add user" stays); `e2e/a11y.spec.ts` (Users, Delegations).

## Backend and data items flagged out of scope

- **B1 (Ask 60.2):** `GET /v2/users?plantRoles=` filtering on the grants in the acting plant (`plant-user-directory.ts`); OpenAPI snapshot (`npm run openapi:v2:update`); a contract change.
- **B2 (Ask 60.4):** `deletable` on the user view and 409 `USER_HAS_HISTORY` on delete when the user has audit entries or record trail entries; OpenAPI snapshot; a contract change.
- A user's access history (granted and removed grants) as one list: the audit log files grants under the grant's id, not the user's, so it cannot be filtered by user today.
- `UserDirectoryEntry` carries no plant roles; page 61's Role options for an administrator read the user list (`plantRoles`) instead.
- Deleting the unrouted Permissions files and `AdminCard` once it has no caller: only with the owner's go.
