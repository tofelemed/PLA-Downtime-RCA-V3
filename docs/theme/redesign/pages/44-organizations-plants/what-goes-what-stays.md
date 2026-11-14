# Page 44 — Organizations & plants (`/setup/plants` and its forms): what goes, what stays

Proposal, 2026-11-14. **Propose and STOP** (plan.md D23): every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built. Sample: `sample.html`, with `?w=390` (phone width), `&view=list | plant-new | plant-edit | org-new | org-edit`, `&role=tenantadmin | orgadmin | reza` (admin by default), `&dialog=site-add | site-rename`, `&state=locked | conflict | refused` (edit forms), `&help=organizations | plants | sites | plant | organization`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: the organizations, plants and site are HDPE-TRAIN's view as the before capture shows them to the HDPE-TRAIN administrator (`evidence/pages/44-organizations-plants/before/1440-day.png`): organizations ASPC, Demo Org, Marun, Partner Org; plants Demo Plant 2, HDPE (HDPE1), HDPE (demo-plant), HDPE plant (HDPE-TRAIN), Partner Plant, with their codes, organizations, time zones ("Asia/Tehran" or "From its sites"), calendars and week starts; the site "HDPE plant" (Default, Asia/Tehran, 06:00, 2 units). The edit form's values and the time-zone lock reason are the `plant-edit/before` capture's. Codes for a new plant are illustrative. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/admin/plants/plants-page.tsx` (`PlantsPage`, `PageGate` `canAdministerTenant`), `plants-section.tsx` (`PlantsSection`: Organizations and Plants cards, `useOrganizationColumns`, `usePlantColumns`, `EditLink`, `DeleteButton`, `PLANTS_INFO`), `sites-section.tsx` (`SitesSection`, `siteColumns`), `site-dialog.tsx` (`SiteDialog`, `useSiteSave`), `site-form-model.ts` (`validateSite`, `siteCreateOf`);
- forms: `hierarchy-form-page.tsx` (`HierarchyFormPage`, `HierarchyForm`, `OrganizationNewPage`, `PlantNewPage`, `OrganizationEditPage`, `PlantEditPage`), `hierarchy-edit-form.tsx` (`HierarchyEditForm`, `ConflictAlert`, `FormButtons`, `HierarchyEditor`, `useBackTarget`), `hierarchy-fields.tsx` (`HierarchyFields`, zone list from `Intl.supportedValuesOf`, `CODE_IMMUTABLE_HINT`), `use-hierarchy-create.ts` (save dialogs, directory refresh), `use-hierarchy-editor.ts` (row version, 412 conflict, `TIMEZONE_LOCKED`, unsaved-changes guard), `use-hierarchy-edit-sync.ts` (header selection rename), `switch-plant-dialog.tsx` ("Switch to <plant>");
- shared: `master-data/components/record-list-card.tsx` (`RecordListCard`: h2, count, ⓘ), `ux-kit/data-table`, `ux-kit/confirm-dialog`, `admin/shared/page-gate.tsx`, `admin/shared/use-command-feedback.ts`, `settings/week-start-choices.ts`;
- routes: `src/app/routes/administration.tsx` (five `/setup/plants…` routes; `/admin/organizations/*` and `/admin/plants/*` → `AdministrationRedirect kind="plants"`); sidebar `navigation-items.ts` (Configuration › Organizations & plants, `canAdministerTenant`).

Server: `GET /v2/organizations`, `GET /v2/tenants` (plants, keyset pages), `GET /v2/sites` (the acting plant's sites); `POST /v2/organizations` (SuperAdmin), `PATCH` (SuperAdmin, OrgAdmin of it), `DELETE` (SuperAdmin; only without plants); `POST /v2/tenants` (SuperAdmin, OrgAdmin), `PATCH` (name, description, time zone until locked: 409 `TIMEZONE_LOCKED`), `DELETE` (SuperAdmin; only an empty plant); `POST /v2/sites` (name, optional time zone and day start; SuperAdmin, OrgAdmin of the plant's organization, TenantAdmin), `PATCH /v2/sites/:id` (rename only). Each row carries `canEdit`, `canAddPlants`, `canDelete`.

| Region | Controls and content |
|---|---|
| Header | h1 "Organizations & plants" (no eyebrow, no description) |
| Card "Organizations" | h2 + ⓘ "Companies that own plants."; "Add organization" (outline, SuperAdmin) at the right. Table: Organization · Code · actions ("Edit" ghost when `canEdit`, "Add plant" ghost when `canAddPlants`, trash icon "Delete organization <name>" when `canDelete`, with a confirmation "Only an organization without plants can be deleted. This cannot be undone."). Empty "No organizations" / "No organization you can see yet."; loading; error with Retry |
| Card "Plants" | h2 + ⓘ (`PLANTS_INFO`: "Plants you administer. Units, assets and products are managed in Setup › Plant & equipment; people in Users. New units, assets and products go to the plant selected in the header."); "Add plant" (outline, SuperAdmin / OrgAdmin). Table: Plant · Code · Organization ("—" when absent) · Time zone ("From its sites" when none) · Calendar · Week starts · actions (Edit, trash icon with "Only an empty plant (no units, no users) can be deleted. This cannot be undone."). Keyset pager; empty "No plants" / "No plant you administer yet." |
| Card "Sites of <plant>" | h2 with the header's plant name, a count ("1") and ⓘ ("Units are placed on a site; a site can have its own time zone and production day start. Switch plant in the header to see another plant's sites."); "Add site" (outline, plant administrators). Table: Site (+ "Default" badge) · Time zone · Day starts ("06:00") · Units (right) · "Rename" (ghost). No pager; empty "No sites" / "This plant has no sites yet." |
| Site dialog | 420 px. "Add site to HDPE plant" + ⓘ ("Leave time zone and day start empty to use the plant's."): Name*, Time zone (free text, placeholder "e.g. Asia/Tehran", hint "IANA zone, e.g. Asia/Tehran."), Day start (placeholder "HH:MM", ⓘ "When the production day starts (HH:MM), e.g. 06:00."), all 36 px. "Rename HDPE plant" + ⓘ ("Units on this site keep it; only the name changes."): Name only. Cancel · "Add site" / "Rename site" |
| `/setup/plants/new` | "Back to Organizations & plants" button, breadcrumb "Organizations & plants › Add plant", h1 "Add plant"; section "Details": Organization* (select of organizations the user may add plants to; preselected from `?organizationId=`), Code* (hint "Short and unique, e.g. HDPE-1."), Name*, Time zone* (zone list, hint "Times of this plant are shown in this zone."), Description, "First day of the week" ("Automatic (Saturday for Asia/Tehran, otherwise Monday)", Saturday … Friday; hint "Weekly trends and reports group the days from it; it can be changed later in Plant settings."); "Create plant" · Cancel. After saving: a result dialog with "Switch to <plant>" |
| `/setup/plants/organizations/new` | Same frame, h1 "Add organization": Code*, Name*, Description; "Create organization" · Cancel. After saving: "Organization created" with "Add a plant" next |
| `/setup/plants/:plantId/edit` | Back button, breadcrumb "Organizations & plants › Edit HDPE plant", h1 "Edit HDPE plant" + badge "Plant"; section "Details": Code read-only in a grey input with "Codes can't change after creation (referenced by history and integrations).", Name*, Time zone (disabled when locked, the server's reason as hint: "The time zone can no longer change: this plant already has production events, signal samples, calculated periods, published shift calendars and generated shifts, whose local dates and shifts were worked out in the current time zone."), Description; "Save changes" · Cancel. A 412 shows "Someone else saved this plant while you were editing" with the latest values; a user without `canEdit` sees the values as text and "Only a super administrator or the organization's administrator can change this plant." |
| `/setup/plants/organizations/:id/edit` | Same, h1 "Edit <organization>" + badge "Organization", no time zone |

Seen in the before captures (HDPE-TRAIN, admin):
- 1440: three cards, every row with Edit (and Add plant, Delete).
- 390: each table scrolls sideways in its box; the Organizations rows show only "Edit" (Add plant and Delete are off-screen); plant names break ("Demo / Plant 2"); the Sites table cuts its Units column.
- `plant-new/before`: the week-start select's value reads "Automatic (Saturday for Asia/Tehran,…" indented and cut.
- `plant-edit/before`: the time zone locked with the server's reason.
- Demo plant (`pages-demo/…/before-demo/`, a manager approver): the refusal.

### By role (code read; the before captures confirm the six personas)

- admin (SuperAdmin): everything above.
- OrgAdmin (no persona): the organizations they see; "Add plant" and Edit on their organization's plants; edit their organization; no "Add organization", no Delete.
- TenantAdmin (no persona): the page opens (`canAdministerTenant`); the organizations and plants they can see, without Add, Edit or Delete (rows marked not editable by the server); the sites card with "Add site" and "Rename". The edit pages refuse them (`canManagePlants`).
- reza, sara, leila, farid, neda, omid: the route refuses: "No access · Your roles in this plant do not include Organizations & plants." (`role-*.png`; `canAdministerTenant` false). The page's own words ("Only the plant's administrators can open organizations and plants.") are never reached.
- No money; the accounting mode changes nothing.

### Items hidden today

- What each card is (three ⓘ), what an empty time zone or day start means on a site (dialog ⓘ), what the day start is (field ⓘ).
- Who may add, edit and delete what; the delete rules (only in the confirmation).
- Where a plant's calendar, digits, week start and loss accounting are set: Admin panel › Plant settings (said only in the new-plant hint, "can be changed later in Plant settings").
- That a site's time zone and day start can be set only when it is added (rename only afterwards).
- When the plant time zone locks (only in the edit page's disabled hint, after it has locked).

### Repetitive text

- "Edit" on every row under no column heading; the trash icon on every row.
- The count "1" beside "Sites of HDPE plant" repeats the one row.
- "Add plant" on every organization row and in the Plants card head (two paths: the row's preselects its organization).
- Edit pages: "Back to Organizations & plants" button and the breadcrumb "Organizations & plants" side by side.
- The kind badge "Plant" beside "Edit HDPE plant" when the page's address and the card already say plant (kept: plant and organization names can be alike, "HDPE" is both a plant and a demo-plant code).

### Defects found while reading

1. No eyebrow (owner header rule).
2. Three card ⓘ, a dialog-title ⓘ and a field ⓘ (D10: one help button per card; dialogs carry one muted line).
3. The count pill "1" (each fact once).
4. At 390 every table scrolls sideways and hides row actions (X16).
5. `PLANTS_INFO` names "Setup › Plant & equipment" and "Users": the sidebar section is "Configuration", the page "User management" (wrong menu words).
6. The site dialog's controls are 36 px (`[&_input]:h-9`); its time zone is free text without the plant form's zone list.
7. The week-start select's value is cut and indented ("Automatic (Saturday for Asia/Tehran,…").
8. The create forms have no unsaved-changes guard; the edit forms do (shared form rule).
9. The edit pages show a back button and a breadcrumb (page header pattern: no breadcrumb, Cancel keeps the navigation context).
10. "—" for a plant without an organization name (absence words).
11. The refusal pages have no eyebrow (UI review 9.17 pattern).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 2 | The three card ⓘ | One help button per card (ruling 4) |
| 2 | The site dialog's title ⓘ and the day-start ⓘ | One muted description line under the dialog title; the day start's hint under its field (ruling 8) |
| 3 | The count "1" by the sites title | Nothing: the rows say it |
| 9 | "Back to Organizations & plants" and the breadcrumb on the forms | Cancel returns to the opener (list or Plant hierarchy), as today (ruling 12) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 only → eyebrow "Configuration" + "Organizations & plants"; forms: eyebrow + "Add plant" / "Edit HDPE plant" … (rulings 1, 11) |
| 4 | Cards | `RecordListCard` with ⓘ → the framed report card (X20): title, add action, help last (ruling 3) |
| 5 | Codes | Plain text → monospace identifier style (ruling 5) |
| 6 | Phones | Sideways tables → stacked rows with every fact and every action (ruling 7) |
| 7 | Plants help words | "Setup › Plant & equipment", "Users" → "Configuration › Plant & equipment", "Administration › User management" (ruling 4) |
| 8 | Site dialog | 36 px, ⓘ in the title and on Day start, free zone → 40 px, one description line, the zone list as suggestions, the day start's sentence as its hint (ruling 8) |
| 9 | Forms | "Details" section, free grid → one framed card "Details" with titled parts and one help (ruling 10) |
| 10 | Week start | Cut "Automatic (Saturday for Asia/Tehran,…" → "Automatic", its rule in the hint (ruling 10) |
| 11 | Edit code | Grey read-only input → the code as read-only text in monospace, the hint kept (ruling 11) |
| 12 | Absence | "—" → "Not recorded" (ruling 6) |
| 13 | Refusals | Title only → eyebrow + title (ruling 15) |

## What stays

- The routes, the sidebar entry, the route gate (`canAdministerTenant`), the page gates (`canManagePlants` for plant forms and edits, SuperAdmin for new organizations), the server's row flags (`canEdit`, `canAddPlants`, `canDelete`).
- Every column, value and word: "From its sites", the calendar and week-start labels, "Default", the units count, the delete confirmations and their rules, the empty texts.
- The site dialog's fields, defaults (blank = the plant's), validation ("Enter a name.", "Use HH:MM, e.g. 06:00.", the duplicate name on the field), payload (blank fields left out) and the rename-only rule.
- Forms: every field, required marker, validation ("Use letters, digits, …", "Enter a name.", "Choose the organization.", "Choose the plant's time zone."), the zone list, `?organizationId=` preselection, the "Automatic" week start sent as nothing, the exact payloads, the code read-only on edit, the time-zone lock and its server reason, the row version and the 412 conflict alert, "Save changes" / "Create plant" / "Create organization" / Cancel, the save dialogs ("Organization created" with "Add a plant", "Plant created" with "Switch to <plant>"), the header selection refreshed after a rename, `?from=hierarchy` returning to Plant hierarchy.
- The redirects `/admin/organizations/*` and `/admin/plants/*` (Ask 44.1).
- Sizes and density (D2-2): compact table rows; the list page's wide width; the forms' default width.
- Test ids and names: `organizations-card`, `plants-card`, `sites-card`, `hierarchy-conflict`, the table captions, "Add organization", "Add plant", "Add site", "Rename site <name>", "Edit plant <name>", "Delete plant <name>".

## Asks for the owner (Recommended answers marked)

1. **Ask 44.1 (owner): The Admin panel's `/admin/organizations/*` and `/admin/plants/*` are what is left of the organization and plant tabs that moved here on 22 Oct; the Admin panel still holds Plant settings (calendar and digits, reporting week, loss accounting), which this page's Plants table shows (Calendar, Week starts) but cannot change. Page 62 is proposed by another agent. How do the two pages divide plants?** — Options: (a) this page owns every organization and plant record route; `/admin/organizations/*` and `/admin/plants/*` stay redirects only (page 62 drops them from its inventory), with the bare `/admin/organizations`, which lands on a 404 today (plan §13 item 13, C1-27), sent to `/setup/plants`; Plant settings stays a tab of the Admin panel, and this page's Plants card help names it and links "Plant settings ↗" for the plant selected in the header; (b) move Plant settings here: the plant's edit page gains a part for calendar, digits, week start and loss accounting, and the Admin panel's `?tab=settings` redirects to it; (c) move organizations and plants back into the Admin panel as a tab (reverse the 22 Oct move). — **Recommended: (a).** — Why: the owner moved organizations and plants to Configuration on 22 Oct, and the setup guide's step 1 already reads "create the plant here, then open Plant settings"; Plant settings has another audience (every operations role reads it, TenantAdmin and manager approvers write it) than this page (SuperAdmin, OrgAdmin and TenantAdmin), so moving it would change who reads and writes what; the broken redirect is one routing line. Merging or splitting pages is the owner's call. — Cost if wrong: setting a plant up keeps two stops (the record here, its display, week and accounting settings in the Admin panel), linked both ways.
2. **Ask 44.2 (owner): A site's time zone and production day start can be set only when the site is added; afterwards only its name changes (the server's rename-only rule), while a plant's time zone stays editable until it locks. Should a site's time zone and day start become editable?** — Options: (a) not now: the rule stays, and the sites help says it ("set when the site is added; to change them, add a new site and move the units"); (b) editable until the site's units have history, with the plant's lock rule (a backend change: DTO, lock check, OpenAPI snapshot). — **Recommended: (a).** — Why: a site's zone and day start define the local production days of its units' periods and stops (pla-sme §3.3); changing them after data exists rewrites how history is grouped, which the plant lock exists to prevent; nobody has asked for it, and the help closes the gap a reader meets today. It changes what may be changed, so it is the owner's. — Cost if wrong: a mistyped site zone needs a new site and the units moved to it.

## Rulings

1. **Ruling: the header is the eyebrow "Configuration" and the title "Organizations & plants"; no breadcrumb, no description. The tab title reads "Configuration · Organizations & plants".** — Owner header rule. — Cost if wrong: one word.
2. **Ruling: no band: the page has no object or scope to choose; the sites card names its plant, the one selected in the header.** — Page 28 ruling 2 (no band without an object). — Cost if wrong: none.
3. **Ruling: the three lists are framed report cards (X20, `Section framed`) in work order — "Organizations", "Plants", "Sites of HDPE plant" — each head holding the title, its add action ("Add organization", "Add plant", "Add site", outline with the add icon, for the roles of today) and the help button last. The add actions stay outline: none of the three is the page's single main action. The count goes.** — X20, D10; §13 rule 7 (one primary per panel at most); defect 3. — Cost if wrong: button looks only.
4. **Ruling: one help button per card (D10), dialog eyebrow "Configuration":**
   - "About organizations": companies that own plants (today's ⓘ); who adds (super administrators), edits (super administrators and the organization's administrator) and deletes (super administrators; only an organization without plants); "Add plant" on a row preselects that organization.
   - "About plants": today's `PLANTS_INFO` with the menu words fixed ("Plants you administer. Units, assets and products are managed under Configuration › Plant & equipment; people under Administration › User management. New units, assets and products go to the plant selected in the header."); Columns (Time zone: "From its sites" when the plant has none of its own; Calendar, Week starts: set in Admin panel › Plant settings, with Ask 44.1 (a) "Plant settings ↗"); Time zone lock (it can change until the plant has events, signal samples, calculated periods, published calendars or generated shifts); who creates, edits and deletes (only an empty plant: no units, no users).
   - "About sites": today's ⓘ ("Units are placed on a site; a site can have its own time zone and production day start. Switch plant in the header to see another plant's sites."); the default site carries the units that name no other site; blank time zone and day start use the plant's; set when the site is added, renamed only afterwards (Ask 44.2 (a)); who adds and renames.
   — D10; defect 5; hidden items above. — Cost if wrong: long dialogs.
5. **Ruling: codes read in the monospace identifier style in every table, form and dialog.** — Design system §8 (identifiers in monospace). — Cost if wrong: none.
6. **Ruling: a plant without an organization name reads "Not recorded"; "From its sites" stays.** — Absence words. — Cost if wrong: one word.
7. **Ruling: below 640 px each table stacks (`StackedCell`): Organizations — line 1 the name (strong) and the code; action line Edit · Add plant · Delete. Plants — line 1 the name and the code; line 2 the organization; line 3 "Asia/Tehran · Gregorian · Week starts Saturday"; action line Edit · Delete. Sites — line 1 the name and "Default"; line 2 "Asia/Tehran · Day starts 06:00 · 2 units"; action line Rename. Every action keeps its accessible name; no sideways scroll at 390.** — X16 (the Organizations table has three columns but its action cell is cut at 390, defect 4). — Cost if wrong: none.
8. **Ruling: the site dialog keeps its title and fields; the ⓘ becomes one muted line under the title ("Leave time zone and day start empty to use the plant's." / "Units on this site keep it; only the name changes."); controls are 40 px; Time zone keeps free text and gains the plant form's zone list as suggestions (the same `Intl` list), hint unchanged; Day start keeps its "HH:MM" text entry, its blank value (= the plant's) and its message "Use HH:MM, e.g. 06:00.", its ⓘ sentence becoming the hint "When the production day starts (HH:MM), e.g. 06:00."; buttons "Add site" / "Rename site" (primary) and Cancel; while saving the primary reads "Adding…" / "Renaming…".** — Owner dialog rule (no repeated "who/what", short buttons); D10; 40 px controls; defect 6. The shared `TimeInput` (X23) is not used: it keeps a time once typed (a cleared field keeps its value) and words its own message, so a blank day start, which means "the plant's", could no longer be restored (shared rule: every field and validation kept). — Cost if wrong: the zone list is a suggestion only.
9. **Ruling: the site dialog stays a dialog (D15).** — A three-field form opened from its list; its result is the list right behind it. — Cost if wrong: none.
10. **Ruling: the create forms are one framed card "Details" (X20) with one help button: Add plant — part "Plant" (Organization* · Code*; Name* · Time zone*; Description across both columns) and part "Reporting week" (First day of the week); Add organization — one untitled part (Code* · Name*; Description). Two aligned columns from 640 px, one below; 40 px controls. The week select's first option reads "Automatic" and the hint reads "Automatic: Saturday for Asia/Tehran, otherwise Monday. Weekly trends and reports group the days from it; it can be changed later in Plant settings." The value no longer indents or cuts. Help "About plants" / "About organizations": what each field means (the code is unique and never changes after creation; the time zone shows the plant's times and locks once data exists; the week start's rule), what happens after saving (the plant's result dialog offers "Switch to <plant>", because units, assets and products go to the plant selected in the header; an organization's offers "Add a plant").** — Owner form rule (titled parts, aligned columns, 40 px); page 35 rulings 3–5 (labels name the field, explanations become hints); defect 7. The "Reporting week" title differs from its field's label, so nothing is said twice (UI review 35.3). — Cost if wrong: one option word.
11. **Ruling: the edit forms keep the title "Edit HDPE plant" with the neutral kind badge "Plant" (names of organizations and plants can be alike), under the eyebrow "Configuration"; no band (a band would repeat the name the form edits); the card "Details" (X20) with one help; the code shows as read-only text in monospace (not a grey input) with today's hint; the time zone keeps its disabled field and the server's reason as hint when locked; the 412 alert and the read-only text keep their words.** — Owner header rule; each fact once; design system §8 (disabled and read-only say why). — Cost if wrong: none.
12. **Ruling: Cancel returns where the form was opened, as today: the edit forms to the list, or to Plant hierarchy with `?from=hierarchy` (`useBackTarget`); the create forms, opened only from the list, to the list. No back button, no breadcrumb.** — Shared form rule (Cancel keeps the navigation context); page 35 ruling 1. — Cost if wrong: none.
13. **Ruling: the create forms get the shared unsaved-changes guard (`useUnsavedChangesGuard`, as the edit forms have).** — Shared form rule; defect 8. — Cost if wrong: one prompt.
14. **Ruling: one primary per form ("Create plant", "Create organization", "Save changes"), Cancel outline; Delete stays on the list rows, apart at each row's end, behind its confirmation.** — Shared form rule (the destructive one apart). — Cost if wrong: none.
15. **Ruling: every refusal (the route gate, the page gates of the list and the forms) shows the eyebrow "Configuration" and its title; the words stay.** — UI review 9.17 pattern; defect 11. — Cost if wrong: one word.
16. **Ruling: an organization row keeps "Add plant" beside the card's "Add plant": the row's opens the form with its organization chosen.** — Two different starts, not one action twice. — Cost if wrong: one link per row.
17. **Ruling: no tabs, no views row, no foot strip: three short lists of one question (what exists and who owns it).** — Owner rule (tabs only for distinct questions). — Cost if wrong: none.
18. **Ruling: role gates stay exactly as they are (list `canAdministerTenant`; plant forms and edits `canManagePlants`; new organization SuperAdmin; row actions from the server's flags; sites from `canAdministerTenant`).** — Who may change organizations, plants and sites is an access matter, not a layout one. — Cost if wrong: none.
19. **Ruling: the page adds no header item; the demo plant's 390 shell truncation (33.5) is neither caused nor fixed here.** — Brief. — Cost if wrong: none.
