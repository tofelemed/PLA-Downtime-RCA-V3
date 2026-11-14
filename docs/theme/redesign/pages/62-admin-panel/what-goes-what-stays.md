# Page 62 — Admin panel and settings (`/admin`, `/settings`, `/admin/attributes/*`, `/admin/organizations/*`, `/admin/plants/*`): what goes, what stays

Proposal, 2026-11-14. **Propose and STOP** (plan.md D23). The Admin panel holds plant settings with accounting weight (the loss accounting regime, the reporting week, the plant's calendar), the plant's custom fields and the application's branding. Every change to who may open or change them, or to where a link leads, is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`, with:
  - `?tab=settings` (default) · `attributes` · `branding` · `?view=attribute` (an attribute page);
  - `&as=admin` (default) · `reza` (manager approver: Plant settings only) · `sara` (production accountant, with Ask 62.1 (a)) · `leila` (no access);
  - `&plant=hdpe` (default, declared) · `demo` (computed, shift periods, UTC);
  - `&proposed=1` (a loss accounting version waiting for approval), `&sheet=loss` (the Change loss accounting sheet), `&help=display | week | loss | plant | attributes | branding`, `&w=390`, `&theme=night`.
- SME & functional check: `sme-check.md` (pla-sme for the loss accounting regime, the reporting week and the calendar, with an access check).
- Build list: `build-tasks.md`.

**Overlap with page 44 (Organizations & plants).** `/admin/organizations/*` and `/admin/plants/*` are only old addresses: they redirect to `/setup/plants/…`, which page 44 proposes. This page proposes its side: the redirects stay, and the Plant card links to page 44. **Ask 62.4 is the one merge question for both pages**; page 44's merge Ask is the same question, so one answer covers both.

Figures. The before shots are in `evidence/pages/62-admin-panel/before/` (HDPE-TRAIN, admin at 1440 / 1000 / 390, day and night, on Custom attributes; `role-<user>.png`), `settings/before/` (Plant settings at 1440 and 390) and `evidence/pages-demo/62-admin-panel/before-demo/` (the demo manager: Plant settings only). Read from the shots: HDPE-TRAIN Gregorian, Latin digits, week from Saturday, loss accounting "Daily accounting from 00:00 · declared by the OT production loss event · target: OT planned figure · unit: HDPE Extruder 1 · product: HDPE grade A", organization Marun, code HDPE-TRAIN, time zone Asia/Tehran (from the default site), no custom attribute on Units; the demo plant Gregorian, Latin, Monday, "Shift accounting · computed from measurements and stops", Demo Org, demo-plant, UTC (no plant time zone). The loss accounting version numbers and dates, the proposed version, the attribute rows and the branding values are **illustrative**, from the code and the test fixtures (`loss-accounting-card.test.tsx`, `admin-panel-cleanup.test.tsx`, `branding-section.test.tsx`). No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- the routes `src/app/routes/administration.tsx`: `/admin` (menu gate `canUseAdminPanel` through `withMenuGates`; the prefix `/admin` also gates `/admin/attributes/*`, `/admin/organizations/*` and `/admin/plants/*`), `/settings` → `AdministrationRedirect kind="settings"` (→ `/admin?tab=settings`; the Admin panel item's `activeAlso` gives it the same gate), `/admin/organizations/*` and `/admin/plants/*` → `AdministrationRedirect kind="plants"` (→ `/setup/plants/…`, page 44), `/admin/attributes/new`, `/admin/attributes/:attributeId`;
- `src/features/admin/admin-page.tsx` (`AdminPage`, `AdminScreen`, `TABS`, `TabBody`): tabs Custom attributes · Branding (SuperAdmin) · Status automation · Plant settings in `?tab=`, shadcn `Tabs`; `?tab=plants` → `/setup/plants`; header action "User management"; the page's own gate admits `canUseAdminPanel`, or `?tab=settings` for every member (`mayReadSettings`) — **dead in the app**, because the route gate refuses first;
- `attributes/attribute-definitions-panel.tsx`, `attribute-form-page.tsx` (`NewAttribute`, `EditAttribute`, `AttributeEditor`, `AttributeHeader`, `AttributeCards`, `DeleteAttribute`), `attribute-fields.tsx`, `attribute-form-model.ts`, `attribute-read-only.tsx`;
- `branding/branding-section.tsx` (`BrandingSection`, `BrandingTextFields`, `BrandingNumber`, `NUMBER_FIELDS`, `DESIGN_SYSTEM_COLOURS`), `image-field.tsx`;
- `automation/status-automation-card.tsx`;
- `src/features/settings/settings-page.tsx` (`SettingsPage`, `PlantFacts`, `ZONE_SOURCE`, `DISPLAY_INFO`, `WEEK_INFO`, `PLANT_INFO`), `calendar-settings-form.tsx`, `week-start-form.tsx`, `week-start-choices.ts` (`READ_ONLY_REASON`), `use-tenant-display-settings.ts`, `loss-accounting/` (`loss-accounting-card.tsx`, `-form.tsx`, `-versions.tsx`, `-version-actions.tsx`, `-model.ts`, `use-loss-accounting-summary.ts`);
- shared: `admin/shared/admin-card.tsx`, `page-gate.tsx`, `section-page.tsx`, `filter-select.tsx`, `form-field.tsx`, `use-url-filters.ts`, `ux-kit/editor-sheet.tsx`, `integration-console/components/field.tsx`, `native-select.tsx`, `console-refusal.tsx`, `policy-backdate/*`, `ApproveButton`, `ReasonConfirm`, `SelfDecisionBadge`, `PlantInstant`, `EffectiveFromText`.

Server:
- plant display settings (`/v2/tenants/:id`: `calendarSystem`, `digits`, `weekStart`): written by TenantAdmin, manager_approver of the plant and SuperAdmin (`app-settings-access.policy.ts` `canWriteSetting`, mirrored as `canManagePlantSettings`); audited by the service with "from → to" ("Changed plant settings of Marun HDPE: week start monday → saturday", DECISIONS 2026-10-21); the time zone is set on the plant's sites and calendars and locks once the plant has calculated periods or published calendars;
- loss accounting versions (`/v2/loss-accounting`, `/versions`, decide): drafted by `LOSS_ACCOUNTING_WRITERS` (integration_admin, production_accountant, TenantAdmin), approved or rejected by `LOSS_ACCOUNTING_APPROVERS` (production_accountant, manager_approver), never by the drafter (SuperAdmin may, with the self-decision flag); optional commissioning backdate with a reason; listed in Pending approvals with `reviewHref` = the approval page itself (pages 41 and 42 flagged it);
- custom attribute definitions (`ATTRIBUTE_WRITERS`: SuperAdmin, OrgAdmin, TenantAdmin, **master_data_admin**); shared organization or global definitions change only by a SuperAdmin; delete removes every value;
- branding (application-wide, SuperAdmin), audited under the acting plant; colours not applied (owner D3 / D4-3).

| Region | Controls and content |
|---|---|
| Header | h1 "Admin panel"; right: "User management" (outline, administrators) |
| Tabs | shadcn pill tablist; admin: Custom attributes · Branding · Status automation · Plant settings (Custom attributes first); a TenantAdmin: Custom attributes · Status automation · Plant settings; reza: **one tab** "Plant settings" |
| Plant settings › "Date and number display" | h2 + ⓘ (`DISPLAY_INFO`); Calendar system (Gregorian "(e.g. 2026-10-12)", Persian (Jalali / Shamsi) "(e.g. 1405/07/20)"), Digits (Latin digits, Persian digits), "Preview: 2026-11-14 13:17"; "Discard changes" and "Save" (both disabled until a change, no reason). Read-only users: the values as text and `READ_ONLY_REASON` |
| › "Reporting week" | h2 + ⓘ (`WEEK_INFO`); seven radios with hints ("Saturday (Iranian week, Saturday to Friday (weekend Thursday–Friday))", …); "Save" (disabled until a change). Read-only: "First day of the week: Saturday" and the reason again |
| › "Loss accounting" | h2 + ⓘ (`LOSS_ACCOUNTING_INFO`); the version in force in one line; "Change…" (primary, drafters) → sheet "Change loss accounting" ("Saved as a draft; it applies once production accounting or the manager approves it."): Grain ⓘ, Day start, Loss basis ⓘ, Target ⓘ, Accounting unit*, Accounting product, Identity tolerance (t), Stops cross-check, "Effective from ⓘ · when it is approved, unless a past commissioning date is given", the backdate fields, the refusal, Cancel / Save draft; "Versions" (outline toggle) → one bordered box per version: "Version n", badge (In force filled / Proposed / Approved / Rejected outline), "From …", the summary, "Drafted by X on … · approved by Y", the self-decision badge, the backdate line, and for a proposed version "Approve version n" / "Reject…" (approvers, never the drafter); "No version yet; the plant default applies." |
| › "Plant" | h2 + ⓘ (`PLANT_INFO`: "The time zone is set on the plant's sites and calendars."); Organization, Code ("—" when missing), Time zone ("Asia/Tehran (from the default site)") |
| Custom attributes | Card h2 + ⓘ ("Extra fields of organizations, plants, units and assets, filled in Master data."); "Add attribute" (outline, `canManageMasterData`); labelled "Level" (Units default; Organizations, Plants, Assets; `?level=`); table Attribute · Type · Required · Applies to · State (badge "In use" / "Hidden") · ›; a row opens `/admin/attributes/:id`; empty "No custom attributes" / "This level has no extra fields yet." |
| Branding (SuperAdmin) | Card h2 + ⓘ; "Reset to defaults" (outline, confirm; disabled when nothing is stored) and "Save changes" (primary) in the head; fields in two columns, 36 px: Application name*, Subtitle, Initials, Primary color and Secondary color (disabled, "Colours come from the Traverse design system."), Logo, Browser icon, Logo size (px), Logo frame size (px), Logo corner radius (px), Frame corner radius (px), Frame padding (px), Frame background opacity (0–1) (disabled, same reason). No unsaved-changes guard |
| Status automation | Card + ⓘ; "Status automation moved to rules in Codes & rules."; "Open the rules" → `/master-data/codes-rules?tab=rules` |
| Attribute page (`/admin/attributes/new?level=`, `/:id`) | Breadcrumb "Admin panel › …"; h1 "Add custom attribute" or the attribute's name; description "Applies to: This plant"; "Delete attribute" (destructive, header); "This attribute is shared with other plants; only a super administrator can change it." Card "Field": Hierarchy level (disabled on edit), Type of value, Display name*, Internal name* (create only; "Cannot change." on edit), Help text, Default value, Position, Required, In use (shown in forms); card "Rules" (text: shortest / longest length, pattern; number: smallest / largest value; choice list: Choices*); Cancel / Create attribute or Save changes. Read-only: the facts as text, "—" for empty |
| Foot strip | None |

### By role (code read; the before shots confirm each persona)

| Persona (role) | `/admin` | `/settings` | `/admin/attributes/*` |
|---|---|---|---|
| admin (SuperAdmin) | four tabs, Custom attributes first; "User management" in the header | Plant settings; every card editable; Change… and the approver's decisions (self-decision allowed and flagged) | create, edit, delete; shared definitions too |
| reza (manager_approver) | **one tab** "Plant settings": display and week editable, loss accounting "Versions" with Approve / Reject (not "Change…") | the same | "No access" (route gate) |
| sara (production_accountant) | "Admin panel · No access · Your roles in this plant do not include Admin panel." | **No access**, although she may draft and approve loss accounting on the server | No access |
| leila, farid, omid, neda | No access | No access (the read-only view the page was written for never shows) | No access |
| mina (integration_admin, not captured) | No access, although she may draft loss accounting | No access | No access |
| bahram (master_data_admin, not captured) | No access | No access | **No access**, although the server and the attribute page let him write attributes ("Add attribute" follows `canManageMasterData`) |
| TenantAdmin (no persona) | Custom attributes · Status automation · Plant settings | editable; Change… | create, edit |

- Plants: HDPE-TRAIN is declared (daily from 00:00, OT planned figure, accounting unit and product); the demo plant is computed with shift periods and no time zone (UTC; the shell warns, D16).
- No money on these pages.

### Items hidden today

- **Who may open Plant settings**: production accountants and integration administrators may draft a loss accounting change on the server, and production accountants approve it, but the route gate refuses them the only page that drafts it (Ask 62.1). The page's read-only view for every member is unreachable.
- **Where a loss accounting approval leads**: its record link is the approval page itself, so pages 41 and 42 show none (Ask 62.2).
- **Master-data administrators and custom attributes**: allowed on the server and on the attribute page, refused by the route gate (Ask 62.5).
- A proposed loss accounting version, the one an approver must decide, is behind the "Versions" toggle.
- The version in force's number and since when (only inside "Versions"), its identity tolerance and stops cross-check (only in the Change… form).
- That approved periods before a new version's effective date stay as they are and open ones are rebuilt (only in the Effective from ⓘ inside the sheet).
- That a time zone locks once the plant has calculated periods or published calendars (nowhere).
- That plant settings changes are recorded with their old and new values in the audit log.
- Why "Save" is disabled (nothing changed).

### Repetitive text

- "Admin panel" with a one-tab tab row for reza ("Plant settings" names the only content).
- The read-only reason twice (Date and number display, Reporting week).
- Week hints with nested brackets: "Saturday (Iranian week, Saturday to Friday (weekend Thursday–Friday))".
- "Colours come from the Traverse design system." three times on the Branding card (two colour hints, the opacity hint) and again in its ⓘ.
- The attribute page: breadcrumb and h1; "Applies to" in the description and in the list.
- The Status automation tab: one sentence and one link.

### Defects found while reading

1. The header carries the "User management" button (owner header rule; the sidebar lists it directly above).
2. The tabs are the shadcn pill tablist (design system §13 rule 7), with a one-tab row for reza; the first tab is not the one every reader can open.
3. Cards carry ⓘ toggletips (D10); the loss accounting sheet has four field ⓘ.
4. Disabled "Save" and "Discard changes" do not say why.
5. Form controls are 36 px (`h-9`, the console `NativeSelect`); forms use 40 px.
6. "—" for a missing organization or code; "—" in the attribute's read-only facts.
7. Version badges: "In force" filled primary, the rest outline; no glyph (shared `StatusBadge`).
8. The loss accounting dates use the entry format ("2026-10-27 00:00").
9. Branding has no unsaved-changes guard; "Reset to defaults" sits beside "Save changes" (destructive apart).
10. The attribute page puts "Delete attribute" in the header and a breadcrumb above the title.
11. "Add attribute" is outline though it is the card's only action (one primary per panel).
12. At 390 the attribute table and the tab row crowd (the tab row wraps to two lines today).
13. The refusals have no eyebrow (UI review 9.17).
14. The page's `mayReadSettings` branch and the read-only Plant settings never show in the app (the route gate refuses first): dead code behind a test that renders without the route gate (`administration-routing.test.tsx` "a reader keeps the read-only Settings deep link").

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Header "User management" button | Nothing: the sidebar entry above (ruling 1) |
| 3 | ⓘ toggletips (cards, sheet fields) | One help button per card; the sheet's one help (rulings 4, 9) |
| — | The Status automation tab | Nothing: `/admin?tab=automation` opens Codes & failures › Rules (**Ask 62.3**) |
| — | The one-tab tab row | No tab row when a reader has one tab (ruling 2) |
| — | The second read-only reason | Once per card, as a "Read only" badge with the reason in the help (ruling 5) |
| — | Two of the three "Colours come…" lines | Once, as the Colours part's hint (ruling 13) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 + button → eyebrow "Administration" + "Admin panel" (ruling 1) |
| 2 | Tabs | Pill tablist, Custom attributes first → route tabs "Plant settings · Custom attributes · Branding", foot strip "Next: …" (ruling 2) |
| — | Who opens Plant settings | Administrators and manager approvers → also loss accounting drafters and approvers (**Ask 62.1**) |
| 4 | Disabled Save | No reason → "No change to save." beside it (ruling 6) |
| — | Loss accounting card | One line + toggle → the facts of the version in force; a proposed version open with its decisions; "Versions" for the history (ruling 7) |
| 7 | Version badges | Filled / outline → In force success, Waiting for approval warning, Approved and Rejected neutral, each with its glyph (ruling 8) |
| 5 | Change loss accounting sheet | Field ⓘ, 36 px → titled parts, 40 px, one help (ruling 9) |
| 6 | Plant card | "—" → "Not set"; "Organizations & plants ↗" (ruling 10, **Ask 62.4**) |
| — | Loss accounting approval link | None → "Plant settings ↗" on pages 41 and 42 (**Ask 62.2**) |
| 11 | Custom attributes | Labelled Level inside the card, outline Add → the band's Level select, "Attribute list" card with "Add attribute" primary (ruling 11) |
| — | Master-data administrators | Refused → Custom attributes tab (**Ask 62.5**) |
| 9 | Branding | Head buttons, three colour hints, no guard → titled parts, Save at the foot, Reset apart, one colour hint, the shared guard (ruling 13) |
| 10 | Attribute page | Breadcrumb, header Delete, two cards → eyebrow header, a band, one card with titled parts, Delete apart at the end (ruling 14) |
| 13 | Refusals | No eyebrow → eyebrow "Administration" (ruling 16) |

## What stays

- The routes: `/admin` with `?tab=` (old keys `attributes`, `branding`, `settings`, `plants` → `/setup/plants`), `/settings` → `/admin?tab=settings` (query and hash kept), `/admin/organizations/*` and `/admin/plants/*` → `/setup/plants/…` (record path, query and hash kept), `/admin/attributes/new?level=`, `/admin/attributes/:attributeId`; the wide width of the panel, the default width of the attribute page.
- Every request and command: the plant record read and the two display saves, the loss accounting in-force read, versions, draft and decide, the attribute list, read, create, update, delete, branding read, save and reset; their query keys and refresh events (`PlantSettingsChanged`, `brandingUpdated`).
- Plant settings: Calendar system and Digits with their examples, the live preview without the zone, "Discard changes", "Save" and the toast "Plant settings saved"; the seven week starts with their meanings; the loss accounting summary words, "Change…" for drafters only, the sheet's fields, validations, backdate fields, overlap list and refusal, "Save draft"; the version list with its facts, "Approve version n" and "Reject…" (reason required, "The author sees your reason; the version in force stays as it is."), the separation-of-duties gate (`approvalAccess`, `ApproveButton`), the self-decision badge, "No version yet; the plant default applies."; Organization, Code, Time zone with its source.
- The read-only views as text, not disabled radios (cleanup 25 Oct 2026).
- Custom attributes: the four levels, every column and value, the empty texts, "Add attribute" for `canManageMasterData`, row opening; the attribute page's fields, hints, validations ("Lowercase letters, digits and "_", starting with a letter.", "Enter the name people see.", "Enter a number.", "Enter at least one choice."), the shared-definition rule and note, Delete with its confirm ("Every value entered for this attribute is deleted too. …"), the unsaved-changes guard, the return to the list at its level.
- Branding: every field, limit and message ("Enter a name.", "Enter 8–256."), the disabled colour fields with their reason (owner D4-3), Reset with its confirm, "Branding saved", the `brandingUpdated` event; SuperAdmin only.
- Sizes and density (D2-2); 36 px band controls.
- Names read by tests: h1 "Admin panel", "Plant settings", "Date and number display", "Reporting week", "Loss accounting", "Plant", "Branding", "Custom attributes", "Calendar system", test ids `plant-display-settings`, `plant-week-start`, `plant-loss-accounting`, `plant-timezone`, `calendar-preview`, `calendar-settings-read-only`, `week-start-value`, `save-week-start`, `loss-in-force`, `loss-change`, `loss-versions-toggle`, `loss-version`, `loss-approve`, `loss-reject`, `loss-accounting-form`, `loss-save`, `custom-attributes`, `attribute-read-only`, `branding`.

## Asks for the owner (Recommended answers marked)

1. **Ask 62.1 (owner): Production accountants and integration administrators may draft a loss accounting change on the server, and production accountants approve it, but the Admin panel refuses them, so they can never draft it. Open Plant settings to them?**
   - Options:
     - (a) the Admin panel (sidebar entry and route gate) also opens for loss accounting drafters and approvers (`canEditLossAccounting`, `canApproveLossAccounting`). It shows them Plant settings only: "Change…" for drafters, Approve / Reject for approvers, the display and week settings read only. The other tabs keep their readers.
     - (b) (a), and every member of the plant reads Plant settings through `/settings` (the read-only view the page was written for).
     - (c) as today: drafting stays with plant administrators in the app; production accountants decide only in Pending approvals.
   - **Recommended: (a).**
   - Why: the UI hides what the server refuses (owner 2026-10-12), but here it hides what the server allows (`LOSS_ACCOUNTING_WRITERS`, `LOSS_ACCOUNTING_APPROVERS`). The loss accounting regime is production accounting's to propose (DECISIONS 2026-10-27, declared mode). (b) widens reading to every member, and no decision needs it.
   - Cost if wrong: two roles see one more sidebar entry.
2. **Ask 62.2 (owner): A loss accounting approval has no record link on Pending approvals and the approval page, because the server's link is the approval page itself. Point it at Plant settings?**
   - Options:
     - (a) the record link opens the Loss accounting card of Plant settings (`/admin?tab=settings#loss-accounting`), named "Plant settings ↗" on pages 41 and 42 (**backend**: the `reviewHref` of `approval-workflows.ts`; frontend: one workspace label).
     - (b) no link, as today.
   - **Recommended: (a).**
   - Why: every row links its record (pla-sme D1); pages 41 and 42 flagged it as a backend item. With Ask 62.1 (a) every loss accounting approver may open it. It changes a drill destination.
   - Cost if wrong: one SQL string and one label.
3. **Ask 62.3 (owner): The Status automation tab holds no setting, only "Status automation moved to rules in Codes & rules." and a link. Remove the tab?**
   - Options:
     - (a) remove it; `/admin?tab=automation` opens Codes & failures › Rules (`/master-data/codes-rules?tab=rules`).
     - (b) keep the tab as a signpost.
   - **Recommended: (a).**
   - Why: an empty signpost (owner rule: no empty panels); the rules are in the sidebar under Configuration › Codes & failures. Removing a tab is the owner's call.
   - Cost if wrong: an administrator who looks here uses the sidebar; old links still land on the rules.
4. **Ask 62.4 (owner; the same question as page 44's merge Ask, one answer covers both): Should the Admin panel and Organizations & plants become one page?**
   - Options:
     - (a) keep two pages. Organizations & plants (Configuration, page 44) keeps organizations, plants and sites; the Admin panel (Administration) keeps plant settings, custom attributes and branding. `/admin/organizations/*` and `/admin/plants/*` keep redirecting to page 44. The Plant card here links "Organizations & plants ↗" for those who may open it (sites set the time zone).
     - (b) merge Plant settings into Organizations & plants, as each plant's own settings. Manager approvers, who change plant settings but cannot open page 44 (`canAdministerTenant`), would need page 44 opened to them.
     - (c) merge Organizations & plants back into the Admin panel as a tab, reversing 22 Oct 2026.
   - **Recommended: (a).**
   - Why: the owner moved organizations and plants into Setup on 22 Oct 2026 and kept plant settings in the Admin panel. Their readers differ: page 44 is for super and organization administrators (create) and plant administrators (read, sites), plant settings for plant administrators and manager approvers. (b) and (c) change who may open what.
   - Cost if wrong: the plant's facts stay on two pages, joined by one link.
5. **Ask 62.5 (owner): Master-data administrators may write custom attributes on the server and on the attribute page, but the Admin panel's gate refuses them the list and the pages. Let them in?**
   - Options:
     - (a) master-data administrators open the Admin panel's Custom attributes tab and the attribute pages (sidebar entry and route gate also for `canManageMasterData`); they see that tab only.
     - (b) move Custom attributes to Configuration › Plant & equipment (beside units, assets and products), out of the Admin panel: a page move better weighed with page 45.
     - (c) as today: only administrators.
   - **Recommended: (a).**
   - Why: the server allows it (`ATTRIBUTE_WRITERS` includes master_data_admin), and "Add attribute" and the attribute page already follow `canManageMasterData`. Only the route gate refuses. Custom attributes are master data ("filled in Master data").
   - Cost if wrong: one gate; (b) remains open for the Configuration pass.

## Rulings

1. **Ruling: the header is the eyebrow "Administration" and the title "Admin panel"; the "User management" button leaves the header.** — Owner header rule; the sidebar lists User management directly above. — Cost if wrong: one link.
2. **Ruling (with Ask 62.3 (a)): the tabs are route tabs (`TAB_ROW_CLASSES`, `tabLinkClass`), in the order Plant settings · Custom attributes · Branding, each shown to its readers (Plant settings: every Admin panel reader; Custom attributes: administrators, and master-data administrators with Ask 62.5 (a); Branding: SuperAdmin). `?tab=` stays; a bare `/admin` opens the first visible tab. A reader with one tab gets no tab row. Each tab but the last visible one ends with "Next: <next tab> →".** — Design system §13 rule 7; shared tab rule (distinct questions, work order, in the URL); Plant settings first because every reader may open it (reza sees only it). — Cost if wrong: a bookmark of bare `/admin` opens Plant settings instead of Custom attributes.
3. **Ruling: Plant settings is four framed cards in today's order (Date and number display · Reporting week · Loss accounting · Plant), each with one help button and no tab-level text.** — X20, D10; nothing moves between cards. — Cost if wrong: none.
4. **Ruling: one help button per card (D10), every dialog's eyebrow "Admin panel":**
   - "About date and number display": `DISPLAY_INFO` word for word; who may change it; the change is recorded in the audit log with old and new values.
   - "About the reporting week": `WEEK_INFO` word for word; a Monday week keeps its ISO week name, a week from any other day is named by its first day (DECISIONS 2026-10-21); who may change it.
   - "About loss accounting": `LOSS_ACCOUNTING_INFO` word for word; the regime's parts (accounting period, loss basis, target, accounting unit and product, identity tolerance, stops cross-check, each one line, with the version in force's tolerance and cross-check); effective from (`EFFECTIVE_INFO`: approved periods before it untouched, open ones rebuilt); separation of duties (the drafter never approves; a super administrator's own decision is flagged).
   - "About the plant": `PLANT_INFO` word for word; the time zone locks once the plant has calculated periods or published calendars.
   - "About custom attributes", "About branding" (today's ⓘ texts word for word).
   - No "server" or code names. — D10; hidden items above. — Cost if wrong: long dialogs.
5. **Ruling: a reader who may not change a card (e.g. sara with Ask 62.1 (a) on Date and number display and Reporting week) sees the values as text, as today, with a neutral "Read only" badge in the card head; the reason (`READ_ONLY_REASON`) moves into the card's help, once.** — Each fact once; page 32's read-only badge. — Cost if wrong: the reason sentence returns to the cards.
6. **Ruling: "Save" stays the one primary of each settings card and "Discard changes" outline; while nothing changed, the disabled Save says "No change to save." beside it (the button, then its reason, UI review 35.2).** — Disabled buttons say why. — Cost if wrong: one short line.
7. **Ruling: the Loss accounting card shows the version in force as a short list of facts: Accounting period ("Daily accounting from 00:00" / "Shift accounting"), Loss basis ("Declared by the OT production loss event" / "Computed from measurements and stops"), and on a declared plant Target ("OT planned figure" / "Traverse Forge plan"), Accounting unit and Accounting product; then "Version 2 · in force since 27 Oct 00:00". A proposed version shows open under it, with its badge, its facts, "Drafted by <name> · <short date>", and "Approve version n" / "Reject…" for approvers, without opening "Versions". "Versions" keeps the full history. "Change…" stays for drafters.** — Every word comes from today's summary and version list (moved, not added); the decision sits where it is made (pla-sme U4); a waiting version stays visible (C2). — Cost if wrong: the one-line summary returns.
8. **Ruling: version badges come from the shared tone map, each with its glyph: In force success, Waiting for approval (proposed) warning, Approved (not in force: superseded or effective later, with its "From …") neutral, Rejected neutral; dates in the short plant form ("27 Oct 00:00").** — Plan §11 (a version waiting for approval is warning, approved success; superseded neutral); owner date rule. — Cost if wrong: one tone.
9. **Ruling: the Change loss accounting sheet keeps every field, validation and the backdate fields, in titled parts (`FormPart`): "Accounting period" (Grain, Day start), "Loss basis" (Loss basis, then on declared: Target, Accounting unit, Accounting product, Identity tolerance (t), Stops cross-check), "Effective from" (the commissioning backdate fields); 40 px controls (`NativeSelect size="form"`); the four field ⓘ go into the sheet's one help ("About a loss accounting change"); "Save draft" (primary) and "Cancel" (outline); the shared unsaved-changes guard; the refusal and overlap list as today.** — Shared form rules; D10. — Cost if wrong: none.
10. **Ruling (with Ask 62.4 (a)): the Plant card keeps Organization, Code and Time zone with its source; an absent organization or code reads "Not set"; a flat "Organizations & plants ↗" (exit glyph) at the card's head, shown only to readers who may open that page (`canReachPath`).** — Absence words; the time zone is set on the plant's sites, which page 44 manages. — Cost if wrong: one link.
11. **Ruling: Custom attributes gets the band "Custom attributes scope" under the tab row with the Level select, unlabelled ("Units", accessible name "Hierarchy level", `w-44`); the list is the report card "Attribute list" with "Add attribute" (primary, `canManageMasterData`) and the help last; columns Attribute · Type · Required · Applies to · State · open chevron; State is the shared `StatusBadge` (In use info with its glyph, Hidden neutral); below 640 px each attribute stacks (name and state; type · required; applies to).** — Band rule; one primary per panel; design system §13 rule 5; X16. — Cost if wrong: none.
12. **Ruling: the empty and error states stay: "No custom attributes" / "This level has no extra fields yet."; "No version yet; the plant default applies."; a failed request shows its error and Retry, never the empty text.** — Design system §13 rule 12. — Cost if wrong: none.
13. **Ruling: Branding is one framed card with titled parts: "Name" (Application name, Subtitle, Initials), "Logo and browser icon" (Logo, Browser icon), "Logo frame" (Logo size, Logo frame size, Logo corner radius, Frame corner radius, Frame padding), "Colours" (Primary color, Secondary color, Frame background opacity, disabled; the part's hint "Colours come from the Traverse design system." once); 40 px; "Save changes" (primary) at the foot; "Reset to defaults" (outline, its destructive confirm) apart at the far end; the shared unsaved-changes guard.** — Owner D4-3 (the colour fields stay disabled with the reason); shared form rules. — Cost if wrong: none.
14. **Ruling: the attribute page's header is the eyebrow "Administration" and the title ("Add custom attribute" or the attribute's display name); on edit a read-only band names what cannot change: the level ("Units"), "Applies to: This plant", the internal name, the state badge, and at its far end "Custom attributes ↗" (back to the list at that level); a shared definition's note sits on the band's second line. The form is one framed card "Field" with titled parts: "Field" (Hierarchy level and Internal name on create only; Type of value, Display name, Help text), "Value" (Default value, Position, Required, In use (shown in forms)), "Rules" (for text, number and choice list); 40 px; "Create attribute" / "Save changes" (primary), "Cancel"; "Delete attribute" apart at the form's end; read-only facts read "Not set" instead of "—".** — Header and band rules; UI review 35.4 (fields that cannot change leave the form, the band names them); page 28 (Delete apart at the end); absence words. — Cost if wrong: none.
15. **Ruling: the redirects stay as they are: `/settings`, `?tab=plants`, `/admin/organizations/*`, `/admin/plants/*`, and (with Ask 62.3 (a)) `?tab=automation`.** — Old bookmarks keep working (22 Oct 2026). — Cost if wrong: none.
16. **Ruling: the refusals of `/admin` and `/admin/attributes/*` take the page header pattern: eyebrow "Administration", title "Admin panel" or "Custom attribute", at the page width, the text unchanged.** — UI review 9.17. — Cost if wrong: none.
17. **Ruling: below 640 px the tab row scrolls sideways on one line (shared tab rule), the radios and their hints wrap, the version facts stack, and nothing scrolls the page sideways.** — X2, X16. — Cost if wrong: none.
18. **Ruling: the page gate reads one capability built from the answered Asks (`canReachAdminPanel` = Admin panel users, plus loss accounting drafters and approvers with Ask 62.1 (a), plus master-data administrators with Ask 62.5 (a)), used by the sidebar entry, the route gate and the page; each tab and each card keeps its own write capability. The dead `mayReadSettings` branch goes (with Ask 62.1 (b) it would become the `/settings` rule instead).** — One rule for menu, route and page (UX audit B-7); defect 14. — Cost if wrong: see the Asks.
19. **Ruling: shared changes said once: `Section framed` replaces `AdminCard` (page 60 ruling 21); route tabs; `NativeSelect size="form"`; `StatusBadge` tones for versions and attributes; the route `gateEyebrow`.** — Owner rule "change everywhere and say so". — Cost if wrong: none.
