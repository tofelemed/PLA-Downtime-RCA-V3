# Build tasks — page 44 (Organizations & plants: `/setup/plants` and its forms)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 44.1 (a), this page owns the organization and plant routes, the `/admin/organizations/*` and `/admin/plants/*` redirects stay (the bare `/admin/organizations` sent to `/setup/plants`), Plant settings stays in the Admin panel and the Plants help links it; Ask 44.2 (a), a site's time zone and day start stay set-once, the sites help says so. With those answers, rulings 1–19 and the SME check (`sme-check.md`) are the build. If Ask 44.1 is (b) or (c), stop: the move of Plant settings or of this page is its own task, planned with page 62. If Ask 44.2 is (b), add a backend task (site PATCH DTO with time zone and day start, the plant's lock check, OpenAPI snapshot) and a "Change" dialog mode before P5.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks; no file is deleted.
- The requests, query keys, payloads (exact DTO fields: blank optional site fields left out; "Automatic" week sent as nothing; PATCH only what changed), row versions, the 412 and 409 handling and the save dialogs stay as they are.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `Section framed` with `help` (X20), `CardHelp` / `CardHelpContent`, `StackedCell` (X16) with `useMediaQuery('(min-width: 640px)')`, `FormPart`, `FormField` with the danger border (X24), `ExitGlyph`, `ConfirmDialog`, `useUnsavedChangesGuard`, `PageGate eyebrow` and the route's `gateEyebrow`.
- Page 62 (Admin panel, another agent) must not re-propose the organization and plant routes; its inventory lists the two redirects as page 44's (Ask 44.1).

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| P1 | `src/features/admin/plants/plants-page.tsx` | 26 → ~30 | `PageHeader eyebrow="Configuration" breadcrumbs={false}`; `PageGate eyebrow="Configuration"` (rulings 1, 15) |
| P2 | `src/features/admin/plants/plants-section.tsx` | 134 → ~95 | Two `Section framed` cards ("Organizations", "Plants") with `help` and the add actions in the head; columns move to P3; `PLANTS_INFO` moves to P4 (rulings 3, 4) |
| P3 | `src/features/admin/plants/hierarchy-columns.tsx` (new) | — → ~140 | `useOrganizationColumns(wide)` and `usePlantColumns(wide)` (moved from P2): wide = today's columns, codes in `font-mono`, "Not recorded" for a missing organization name; stacked = one `StackedCell` column with ruling 7's lines and the action line (Edit, Add plant, Delete keep their accessible names). `EditLink` and `DeleteButton` move here unchanged |
| P4 | `src/features/admin/plants/plants-help.ts` (new) | — → ~90 | `organizationsHelp()`, `plantsHelp()`, `sitesHelp()` → `CardHelpContent` per ruling 4; today's ⓘ texts word for word except the two menu words; the Plants help ends with "Plant settings ↗" (`/admin?tab=settings`) (Ask 44.1) |
| P5 | `src/features/admin/plants/sites-section.tsx` | 74 → ~75 | `Section framed title="Sites of <plant>"` with `help` and "Add site"; no `count`; columns wide / stacked (ruling 7); "Default" stays a neutral badge (rulings 3, 7) |
| P6 | `src/features/admin/plants/site-dialog.tsx` | 81 → ~85 | No `KpiInfo`; `DialogDescription` with today's ⓘ sentence; no `[&_input]:h-9`; Time zone with the zone `datalist` (P8 export); Day start keeps its text entry, its ⓘ sentence as `hint`; "Adding…" / "Renaming…" while busy (ruling 8) |
| P7 | `src/features/admin/plants/hierarchy-form-page.tsx` | 156 → ~150 | `PageHeader eyebrow="Configuration" breadcrumbs={false}`, no `back`; one `Section framed title="Details"` with `help`; `FormPart title="Plant"` and `FormPart title="Reporting week"` (plant) or one untitled part (organization); week option "Automatic" and the new hint; `useUnsavedChangesGuard(hasUnsavedChanges(values, initial, [busy]))` (rulings 10, 13). If it passes 150 lines, move `validate` / body builders to `hierarchy-form-model.ts` |
| P8 | `src/features/admin/plants/hierarchy-fields.tsx` | 94 → ~100 | Export the zone list (`ZONE_OPTIONS`) and a `ZoneDatalist` for P6; the code on edit as read-only text (`ReadOnlyField` with the value in a `font-mono` span) with `CODE_IMMUTABLE_HINT`; 40 px everywhere (rulings 5, 11) |
| P9 | `src/features/admin/plants/hierarchy-edit-form.tsx` | 163 → ~160 | `PageHeader eyebrow="Configuration" breadcrumbs={false}`, no `back`, title and neutral kind badge kept; `Section framed title="Details"` with the "About plants" / "About organizations" help; `PageGate eyebrow` (rulings 11, 15) |
| P10 | `src/features/admin/plants/form-help.ts` (new) | — → ~60 | `plantFormHelp()` and `organizationFormHelp()` → `CardHelpContent` of ruling 10 |
| P11 | `src/app/routes/administration.tsx` | 132 → ~134 | The five `/setup/plants…` routes get `gateEyebrow: 'Configuration'` (ruling 15) |
| P12 | `src/features/admin/shared/administration-redirect.tsx` | 19 → ~20 | `plantsPathOf`: `/admin/organizations` with nothing after it → `/setup/plants`; `/admin/organizations/new` and `/admin/organizations/:id/edit` unchanged (Ask 44.1 (a)) |

Every touched file stays under 150 lines (P3 at the edge: split organization and plant columns into two files if it passes).

## Tests to write first

T1 — `src/features/admin/plants/page44-organizations-plants.test.tsx` (new; set up like `plants-page.test.tsx`: `actAs('SuperAdmin')`, `stubV2Fetch` with the four organizations, five plants and one site of the before capture, `matchMedia` stub for 1440 and 390)
- `header`: eyebrow "Configuration" above the h1 "Organizations & plants"; no breadcrumb; document title "Configuration · Organizations & plants".
- `three cards in order`: headings "Organizations", "Plants", "Sites of HDPE plant", in that order; no `record-list-count` element; each card exactly one `/^About this card: /` button; no `KpiInfo` toggletip anywhere.
- `plants help words`: the Plants help contains "Configuration › Plant & equipment" and "Administration › User management" and a link "Plant settings" to `/admin?tab=settings`; it has no "Setup ›".
- `codes`: the code cells carry the monospace class.
- `absence`: a plant with `organizationName: null` reads "Not recorded"; a plant with `timezone: null` reads "From its sites".
- `phone`: at 390 the Plants table has one column; the HDPE plant row reads "HDPE plant", "HDPE-TRAIN", "Marun", "Asia/Tehran · Gregorian · Week starts Saturday"; the Organizations rows keep "Edit organization Marun", "Add plant" and "Delete organization Marun" in reach (no element wider than the viewport by layout class).
- `roles`: as `TenantAdmin` no "Add organization" or "Add plant", "Add site" present; as `manager_approver` the route refusal shows the eyebrow "Configuration" (in `route-gates.test.tsx`).

T2 — `src/features/admin/plants/page44-site-dialog.test.tsx` (new)
- `add`: the dialog "Add site to HDPE plant" has the description "Leave time zone and day start empty to use the plant's." and no ⓘ button; its inputs are 40 px (no `h-9` class); the time zone input has a `list` attribute naming a datalist that contains "Asia/Tehran"; the day start is a text field with the hint "When the production day starts (HH:MM), e.g. 06:00." and no ⓘ; submitting "North yard", "", "06:00" posts exactly `{ name: 'North yard', operationalDayStart: '06:00' }` (today's assertion kept); "6:5" shows "Use HH:MM, e.g. 06:00." on the field with `aria-invalid`.
- `rename`: "Rename HDPE plant" with "Units on this site keep it; only the name changes."; Name only; posts `{ name }`.
- `busy`: while the request runs the primary reads "Adding…".

T3 — `src/features/admin/plants/page44-forms.test.tsx` (new; set up like `hierarchy-edit.test.tsx`)
- `add plant`: eyebrow "Configuration", h1 "Add plant", no breadcrumb and no "Back to" button; one region "Details" with help; fieldsets "Plant" (Organization, Code, Name, Time zone, Description) and "Reporting week" (First day of the week); the week select shows "Automatic" and the hint "Automatic: Saturday for Asia/Tehran, otherwise Monday. …"; the body for "Automatic" has no `weekStart` (today's assertion kept).
- `add organization`: one untitled part with Code, Name, Description; "Create organization".
- `unsaved guard`: typing a name and clicking Cancel opens the shared leave prompt; with nothing typed Cancel goes to `/setup/plants` at once.
- `edit plant`: h1 "Edit HDPE plant" with the badge "Plant"; the code "HDPE-TRAIN" is text (no input), monospace, with "Codes can't change after creation (referenced by history and integrations)."; the locked time zone keeps its disabled field and the server's reason (today's `TIMEZONE_LOCKED` assertion kept); Cancel with `?from=hierarchy` goes to `/master-data/hierarchy`.

T4 — `src/features/admin/administration-routing.test.tsx` (extend)
- `/admin/organizations` → `/setup/plants`; `/admin/organizations/new` → `/setup/plants/organizations/new`; `/admin/plants/p1/edit` → `/setup/plants/p1/edit` (today's kept).

## Shared pieces to reuse (never copy)

`Section framed` + `CardHelp`, `StackedCell`, `DataTable`, `FormPart`, `FormField`, `ReadOnlyField`, `ConfirmDialog`, `useUnsavedChangesGuard` / `hasUnsavedChanges`, `SaveResultDialog` (through `useHierarchyCreate`), `SwitchPlantDialog`, `PageGate`, `useCommandFeedback`, `CALENDAR_SYSTEM_LABELS`, `weekStartLabel`, `WEEK_START_CHOICES`.

## Existing tests and e2e specs to update

- `src/features/admin/plants/plants-page.test.tsx`: "three report-look cards with ⓘ" → one help button per card; "Add site dialog: what empty fields mean behind ⓘ, 420 px, focus in Name, h-9, Esc closes" → description line, 40 px (420 px, focus and Esc kept); "Edit plant: the kind is a badge on the title line" kept.
- `src/features/admin/plants/sites-section.test.tsx`: the count assertion (if any) goes; the HH:MM model test stays.
- `src/features/admin/plants/hierarchy-edit.test.tsx`: the read-only code is text, not an input (`getByLabelText('Code')` → the read-only field's text); the breadcrumb or back-link expectations go.
- `src/features/admin/plants/switch-plant-after-create.test.tsx`: unchanged (dialogs kept).
- `src/app/routes/route-gates.test.tsx`: the five routes keep `canAdministerTenant`; add the eyebrow on the refusal.
- `src/features/admin/administration-flows.test.tsx`: check its headings and button names; only the breadcrumb and back button go.
- e2e: `e2e/personas/admin-06-cutover-security.spec.ts` and the persona specs do not open these pages by heading (searched); no e2e change expected.

## Backend or data items (out of scope)

- Ask 44.2 (b) only: editable site time zone and day start (DTO, lock rule, OpenAPI snapshot).
- The page's own refusal words are never reached (the route gate refuses first); left as is.
- No backend change in this page.
