# Build tasks — page 62 (Admin panel and settings: `/admin`, `/settings`, `/admin/attributes/*`, `/admin/organizations/*`, `/admin/plants/*`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 62.1 (a) the Admin panel opens for loss accounting drafters and approvers, with Plant settings only; Ask 62.2 (a) a loss accounting approval links "Plant settings ↗" (backend `reviewHref`); Ask 62.3 (a) the Status automation tab goes, its address opens Codes & failures › Rules; Ask 62.4 (a) two pages stay (page 44 keeps organizations, plants and sites; the old addresses keep redirecting; the Plant card links page 44); Ask 62.5 (a) master-data administrators open the Custom attributes tab and the attribute pages. With those answers, rulings 1–19 and `sme-check.md` are the build. If an Ask is answered otherwise:
- Ask 62.1 (b) also opens `/settings` read-only to every member (A2's capability includes `canViewOperations` for the settings tab; the read-only text paths are tested); (c) drops the drafters and approvers from A2.
- Ask 62.2 (b) drops B1 and A16.
- Ask 62.3 (b) keeps the tab as a framed signpost (`Section framed` + help) after Branding.
- Ask 62.4 (b) or (c) moves to a joint build with page 44 (outside these tasks).
- Ask 62.5 (b) moves Custom attributes to page 45's tabs (outside these tasks); (c) drops master-data administrators from A2.

Can run in its own worktree (D18) beside pages 60–61 and 63: it shares only `Section framed` (already built), the gate eyebrow and the route file (one line each; resolve by keeping both).

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted (the unrouted Status automation card is listed for deletion with the owner's go).
- No accounting rule in the browser: the in-force version, its effective date, the decision gate (`approvalAccess`), the regime summary words and every refusal come from the server or the existing model.
- Requests, query keys, refresh events (`PlantSettingsChanged`, `brandingUpdated`) and command bodies stay.
- Run Vitest from `D:/` (uppercase), by folder.

## Depends on

- Shared pieces already built: `PageHeader eyebrow`, `PageBand`, `Section framed` + `help`, `CardHelp`, `StackedCell`, `StatusBadge` + `toneIcon`, `ExitGlyph`, `FormPart`, `TAB_ROW_CLASSES` / `tabLinkClass`, `PageFootStrip`, `NativeSelect size="form"`, `EditorSheet`, `use-unsaved-changes-guard`, `canReachPath`, the route `gateEyebrow`, the plant short date formatter.
- Page 44 for the "Organizations & plants ↗" target (exists today at `/setup/plants`).

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| A1 | `src/features/admin/admin-page.tsx` | 89 → ~85 | `PageHeader eyebrow="Administration" title="Admin panel"` (no actions); route tabs from A3 (`NavLink` `?tab=`), no tab row with one tab; `?tab=automation` → `Navigate` to `/master-data/codes-rules?tab=rules`, `?tab=plants` → `/setup/plants` (kept); the gate reads `canReachAdminPanel`; `mayReadSettings` goes (ruling 18); each tab but the last visible ends with `PageFootStrip` "Next: <tab> →" |
| A2 | `src/features/auth/capabilities.ts` | 287 → ~295 | `canReachAdminPanel` = `canUseAdminPanel` ∨ `canEditLossAccounting` ∨ `canApproveLossAccounting` ∨ `canManageMasterData` (Asks 62.1, 62.5); added to `Capabilities` and to the `WriteCapabilities` omit list |
| A3 | `src/features/admin/model/admin-tabs.ts` (new) | — → ~45 | `ADMIN_TABS` in order Plant settings · Custom attributes · Branding with their reader rules (settings: `canReachAdminPanel`; attributes: `canAdministerTenant` ∨ `canManageMasterData`; branding: `isSuperAdmin`); `visibleAdminTabs(caps)`, `activeAdminTab(param, tabs)`, `nextAdminTab(tab, tabs)` |
| A4 | `src/features/auth/navigation-items.ts` | 218 → 218 | Admin panel item `capability: 'canReachAdminPanel'`; description "Plant settings, custom attributes and branding" |
| A5 | `src/app/routes/administration.tsx` | (shared with page 60) | `/admin`, `/admin/attributes/new`, `/admin/attributes/:attributeId` `requires: 'canReachAdminPanel'`; `gateEyebrow: 'Administration'` on them and on `/settings`; `gateTitle: 'Custom attribute'` on the attribute routes; the redirects unchanged |
| A6 | `src/features/settings/settings-page.tsx` | 72 → ~80 | Four `Section framed` cards with `help` from A11 and the test ids kept; `titleAside` "Read only" (neutral `StatusBadge`) on a card the reader cannot change; `PlantFacts` reads "Not set"; Plant card `actions`: flat "Organizations & plants ↗" (`ExitGlyph`) when `canReachPath('/setup/plants')` (ruling 10) |
| A7 | `src/features/settings/calendar-settings-form.tsx` | 100 → ~100 | Save primary, Discard outline; "No change to save." beside the disabled Save (`DisabledReason`, button then reason); the read-only view keeps the values and the preview, drops `READ_ONLY_REASON` (to the help) |
| A8 | `src/features/settings/week-start-form.tsx`, `week-start-choices.ts` | 52, 18 → ~55, 18 | Disabled Save says "No change to save."; read-only view without the reason; hints "Iranian week: Saturday to Friday, weekend Thursday and Friday", "ISO 8601 week: Monday to Sunday", the other five unchanged |
| A9 | `src/features/settings/loss-accounting/loss-accounting-card.tsx` | 50 → ~70 | `LossAccountingFacts` (A10) of the version in force + "Version n · in force since <short date>"; the proposed version (from `useLossAccountingVersions`, state `proposed`) shown open with `LossAccountingVersionActions`; "Versions" toggle keeps the history; "Change…" for drafters; card id `loss-accounting` (the anchor of Ask 62.2) |
| A10 | `src/features/settings/loss-accounting/loss-accounting-facts.tsx` (new) | — → ~55 | A `dl` of the policy in today's words (Accounting period; Loss basis; declared: Target, Accounting unit, Accounting product), from `loss-accounting-model.ts` label helpers split out of `lossAccountingSummary` (the one-line summary stays for the version rows and approvals) |
| A11 | `src/features/settings/settings-help.ts` (new) | — → ~110 | `displayHelp()`, `weekHelp()`, `lossAccountingHelp({ policy, unitName })` (with the in-force tolerance and cross-check), `plantHelp()`, `lossChangeHelp()` → `CardHelpContent`, eyebrow "Admin panel", the ⓘ texts word for word (`DISPLAY_INFO`, `WEEK_INFO`, `LOSS_ACCOUNTING_INFO`, `PLANT_INFO`, `GRAIN_INFO`, `BASIS_INFO`, `TARGET_INFO`, `EFFECTIVE_INFO`, `READ_ONLY_REASON`) |
| A12 | `src/features/settings/loss-accounting/loss-accounting-versions.tsx` | 75 → ~80 | Badges through `StatusBadge` + `toneIcon` (In force success; proposed "Waiting for approval" warning; Approved neutral with "From <short date>"; Rejected neutral); "Drafted by <name> · <short date>" and the decision line in short dates; rows framed only by a rule, not boxes (no nested frames) |
| A13 | `src/features/settings/loss-accounting/loss-accounting-form.tsx` | 117 → ~125 | `FormPart`s "Accounting period" · "Loss basis" · "Effective from"; `NativeSelect size="form"`, inputs `h-10`; field ⓘ go (A11 `lossChangeHelp`, one help in the sheet head); "Save draft" primary, "Cancel" outline; `useUnsavedChangesGuard`. Split the declared fields into `loss-accounting-declared-fields.tsx` if the form passes 150 |
| A14 | `src/features/admin/attributes/attribute-definitions-panel.tsx` | 77 → ~85 | `PageBand label="Custom attributes scope"` with the Level `FilterSelect` (no visible label, `label="Hierarchy level"`, `w-44`); `Section framed title="Attribute list" actions={Add attribute (primary)} help={attributesHelp()}`; State through `StatusBadge` (In use `info` + glyph; Hidden neutral); narrow = `StackedCell` rows |
| A15 | `src/features/admin/attributes/attribute-form-page.tsx` | 182 → ~150 | `PageHeader eyebrow="Administration"` (no breadcrumb, description or header actions); `AttributeBand` (A17) on edit; one `Section framed title="Field" help={attributeHelp()}` with A16's parts; Create attribute / Save changes primary, Cancel; `DeleteAttribute` apart at the form's end |
| A16 | `src/features/admin/attributes/attribute-fields.tsx`, `attribute-read-only.tsx` | 103, 40 → ~110, 40 | `FormPart`s "Field" (Hierarchy level and Internal name on create only), "Value", "Rules"; controls `h-10`; read-only facts "Not set" instead of "—" |
| A17 | `src/features/admin/attributes/attribute-band.tsx` (new) | — → ~45 | Read-only `PageBand`: level, "Applies to: <scope>", internal name, state badge; `end`: "Custom attributes ↗" (`/admin?tab=attributes&level=…`); a shared definition's note as the band's second line |
| A18 | `src/features/admin/branding/branding-section.tsx` | 116 → ~130 | `Section framed title="Branding" help`; `FormPart`s "Name" · "Logo and browser icon" · "Logo frame" · "Colours" (hint `DESIGN_SYSTEM_COLOURS` once; the three fields still disabled); controls `h-10`; "Save changes" (primary) at the foot; "Reset to defaults" apart at the far end; `useUnsavedChangesGuard`. Split `BrandingNumbers` into its own file if needed |
| A19 | `src/features/admin/attributes/attributes-help.ts` (new) | — → ~50 | `attributesHelp()`, `attributeHelp()`, `brandingHelp()` (today's ⓘ texts word for word; branding `INFO`) |
| A20 | `src/features/approvals/model/workspace-links.ts` | 54 → ~54 | `'loss-accounting': 'Plant settings'`; the self-link rule stays for old rows until B1 ships |

Every touched component stays under 150 lines; `capabilities.ts` stays under 300.

## Tests to write first

T1 — `src/features/admin/page62-admin-panel.test.tsx` (new; `AdminPage` with the route gate (`RouteCapabilityGate` from `PROTECTED_ROUTES`), so the gate is tested as the app runs it)
- `header`: eyebrow "Administration", h1 "Admin panel"; no link "User management" in the `header` element.
- `tabs per role`: SuperAdmin → links "Plant settings" (current at bare `/admin`), "Custom attributes", "Branding" in that order, no "Status automation"; TenantAdmin → Plant settings, Custom attributes; `manager_approver` → no tab row, Plant settings shown; `production_accountant` and `integration_admin` → no tab row, Plant settings with "Change…" (A2); `master_data_admin` → no tab row, Custom attributes shown; `production_engineer` → refusal with eyebrow "Administration" and "Your roles in this plant do not include Admin panel.".
- `foot strip`: SuperAdmin on Plant settings → "Next: Custom attributes →"; on Branding → none.
- `redirects`: `/admin?tab=automation` → `/master-data/codes-rules?tab=rules`; `/admin?tab=plants` → `/setup/plants`; `/settings?unitId=u1#display` → `/admin?unitId=u1&tab=settings#display` (kept).

T2 — `src/features/settings/page62-plant-settings.test.tsx` (new; HDPE-TRAIN tenant (Gregorian, Latin, saturday, Asia/Tehran from the default site, organization Marun, code HDPE-TRAIN), in-force loss accounting version 2 declared (day 00:00, OT planned figure, HDPE Extruder 1, HDPE grade A, tolerance 0.5, cross-check on, effective 2026-10-26T20:30Z), versions 1 approved and 3 proposed by mina)
- `cards`: headings Date and number display · Reporting week · Loss accounting · Plant, each with one "About this card: …" button and no ⓘ toggletip; `DISPLAY_INFO` in its dialog word for word.
- `save reason`: before a change, Save is disabled and "No change to save." follows it; after choosing Persian, Save is enabled and the reason is gone.
- `read only`: as `production_accountant`, Date and number display and Reporting week show the values as text with a "Read only" badge, no radios, and `READ_ONLY_REASON` only inside the help.
- `loss facts`: the card lists "Daily accounting from 00:00", "Declared by the OT production loss event", "OT planned figure", "HDPE Extruder 1", "HDPE grade A" and "Version 2 · in force since 27 Oct 00:00"; its help contains "0.5" and "Stops cross-check".
- `proposed open`: version 3 shows without opening Versions, with a warning `StatusBadge` "Waiting for approval" and "Approve version 3" for reza; for mina (the drafter) Approve is disabled with its reason; as SuperAdmin the approve button is enabled (self-decision flagged on save).
- `separation of duties` (downtime-sme R5 via pla-sme R3, non-admin personas): sara drafts → reza approves: as reza the decide request is sent; as sara on her own version the button is disabled with the reason.
- `badges and dates`: Versions open → version 2 success badge with svg, version 1 neutral "Approved" with "From 18 Oct 00:00"; "Drafted by Mina · 13 Nov 10:42".
- `plant`: Organization "Marun", Code "HDPE-TRAIN", a missing code reads "Not set"; "Organizations & plants" link with `[data-exit-glyph]` for SuperAdmin and TenantAdmin, absent for `manager_approver`.
- `anchor`: the Loss accounting card has `id="loss-accounting"`.

T3 — `src/features/settings/loss-accounting/page62-loss-accounting-form.test.tsx` (new)
- fieldsets "Accounting period", "Loss basis", "Effective from"; selects and inputs `h-10`; no field ⓘ; the sheet's help holds `GRAIN_INFO`, `BASIS_INFO`, `TARGET_INFO`, `EFFECTIVE_INFO`; leaving with edits asks first; "Save draft" sends the same body as today for a declared change (snapshot of `lossAccountingBody`).

T4 — `src/features/admin/attributes/page62-attributes.test.tsx` (new)
- `list`: a group "Custom attributes scope" holds a combobox "Hierarchy level" reading "Units"; heading "Attribute list"; "Add attribute" is a primary link for `master_data_admin`, absent for `manager_approver`; State badges `info` / `neutral`; narrow rows stacked.
- `attribute page`: eyebrow "Administration", h1 the display name; a group naming "Units", "Applies to: This plant", the internal name and the state, with "Custom attributes" linking `/admin?tab=attributes&level=Unit`; fieldsets "Field", "Value", "Rules"; no Hierarchy level or Internal name inputs on edit; "Delete attribute" after the Save button; a shared definition shows its note and read-only facts with "Not set".

T5 — `src/features/admin/branding/page62-branding.test.tsx` (new)
- fieldsets "Name", "Logo and browser icon", "Logo frame", "Colours"; "Colours come from the Traverse design system." appears once; the three colour fields disabled; "Save changes" after the last field, "Reset to defaults" apart; leaving with edits asks first.

T6 — additions to `src/features/auth/capabilities.test.ts`: `canReachAdminPanel` true for SuperAdmin, TenantAdmin, manager_approver, production_accountant, integration_admin, master_data_admin; false for production_engineer, reliability_engineer, quality_approver, operator, viewer.

T7 — addition to the approvals workspace-link test (`workspace-links` cases of page 41): kind `loss-accounting` with `reviewHref` `/admin?tab=settings#loss-accounting` → `{ label: 'Plant settings', href }`; `/approvals/loss-accounting/x` → `null` (until B1 ships).

## Shared pieces to reuse (never copies)

`PageHeader`, `PageBand`, `Section framed`, `CardHelp`, `StackedCell`, `StatusBadge` + `toneIcon`, `ExitGlyph`, `FormPart`, `TAB_ROW_CLASSES` / `tabLinkClass`, `PageFootStrip`, `NativeSelect size="form"`, `EditorSheet`, `useUnsavedChangesGuard`, `canReachPath`, `ApproveButton` / `approvalAccess`, `ReasonConfirm`, `SelfDecisionBadge`, `CommissioningBackdateFields`, `BackdateOverlapList`, `ConsoleRefusal`, `useLossAccountingSummary` / `lossAccountingSummary`, `FilterSelect`, `useUrlFilters`, the plant short date formatter.

## Existing tests and e2e specs to update

- `src/features/admin/admin-panel-cleanup.test.tsx`: card ⓘ → help buttons; status automation case → the redirect; the read-only plant settings case runs as `production_accountant` (the Engineer persona is refused by the route gate).
- `src/features/admin/administration-routing.test.tsx`: "a manager retains Settings access" (tab list: no tab row); "a reader keeps the read-only Settings deep link" → with Ask 62.1 (a) a viewer is refused at the route (render through the route gate).
- `src/features/admin/administration-flows.test.tsx`, `attributes/attribute-navigation.test.tsx` (breadcrumb → band exit), `branding/branding-section.test.tsx`.
- `src/features/settings/loss-accounting/loss-accounting-card.test.tsx` (proposed version open; badges), `plant-settings-live.test.tsx`, `plant-settings-numbers.test.tsx`, `week-start-form.test.tsx` (hints, disabled reason).
- `src/features/auth/navigation-items.test.ts` (Admin panel capability), `page-names.test.ts`, `src/app/routes/route-gates.test.tsx` (attribute routes' gate).
- `src/features/equipment-setup/setup-page-names.test.ts` (the Plant settings link stays `/admin?tab=settings`).
- e2e `e2e/personas/admin-04-settings-audit.spec.ts` (ADM-05a: `getByRole('tab', { name: 'Branding' })` → the "Branding" link; ADM-05b), `e2e/personas/hdpe-settings-operations.spec.ts` (plant calendar, digits and week: the Save reason), `e2e/pla-declared-mode.spec.ts` (the Loss accounting card's facts and the proposed version), `e2e/a11y.spec.ts` (Settings).

## Backend and data items flagged out of scope

- **B1 (Ask 62.2):** `approval-workflows.ts` `loss-accounting` `href` → `'/admin?tab=settings#loss-accounting'`; the approvals catalog spec and the OpenAPI description if it quotes the link.
- The server's `canWriteSetting` and the loss accounting roles are unchanged (Ask 62.1 only lets the UI follow them).
- A time zone lock flag on the plant read, so the Plant card could say "Locked" itself (today only the help says when it locks).
- Deleting `automation/status-automation-card.tsx` (unrouted with Ask 62.3 (a)) and, later, `AdminCard`: only with the owner's go.
- Test data for a proposed loss accounting version on HDPE-TRAIN (for the post-build shots of the open proposal): only with the owner's go.
