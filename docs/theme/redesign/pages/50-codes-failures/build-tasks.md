# Build tasks — page 50 (Codes & failures)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 50.1 (b): master-data writers only, on both sides; the backend half is listed under "Out of scope", the frontend half is built here.
- Ask 50.2 (a): who made each version.
- Ask 50.3 (a): an optional "Why" on Activate and Restore.
- Ask 50.4 (a): "Not applied yet" on two rule kinds.
- Ask 50.5 (a): keep, with who and why recorded.
- Ask 50.6 (a): not now.

With those answers, rulings 1–36 and the SME check (`sme-check.md`) are the build. Other answers:
- Ask 50.1 (a): the gate also admits `canValidateFailures` writers, and a new `canWriteDictionary` capability mirrors the server's `DICTIONARY_WRITERS`.
- Ask 50.1 (c): drop T6's gate cases.
- Ask 50.2 (b): drop task W14's "By" columns and T3's `who` cases.
- Ask 50.3 (b): the field becomes required in the dialog.
- Ask 50.3 (c): the Reason column goes.
- Ask 50.4 (b): filter the two kinds out of the builder's kind select for new rules instead of badging them.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing is added or removed beyond the rulings and the answered Asks.
- No business number in the browser: preview, simulation and reference counts stay the server's.
- Every request, query key, URL key and DTO body stays as it is. The only new body field is Ask 50.3's optional `reason`, which the API already declares (`RuleV2ReasonDto`, `RuleV2RollbackDto`).
- No file is deleted. Files that lose every caller are listed for the clean-up after the section, which needs the owner's go.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Shared pieces already built:**
  - `PageBand` (with `summary`), `ObjectSearchSelect`, `PageFootStrip` (`ux-kit/band`);
  - `ViewRow` (`pla-analytics/components/view-row.tsx`);
  - `Section framed` + `help` (X20), `CardHelp` / `CardHelpContent`;
  - `StackedCell` (X16), `StatusBadge` and `VERSION_STATE_TONES`;
  - `FormPart`, `DisabledReason`, `ExitGlyph`, `ApproveButton` / `approvalAccess`;
  - `useUserNames`, `useAssetLookup` (page 26);
  - `formatShortDateTime` / `listDateTime` (page 14);
  - `eventsByReasonLink` (`pla-analytics/model/links.ts`);
  - `MasterDataLayout eyebrow`, `MasterDataGate eyebrow` (page 26).
- **`ObjectSearchSelect` form height** (opt-in `h-10`, page 35 review 35.1): needed for Parent and Move under. If the page 35 fix round has not built it, this page adds it, opt-in only.
- **C-2 `AreaTabs` look:** whichever Configuration page builds first changes `src/features/ux-kit/page-layout/area-tabs.tsx` to `TAB_ROW_CLASSES` / `tabLinkClass` (selected surface, primary text, one row that scrolls sideways on a phone). Every Setup area changes with it; say so in the records.
- **Page 47** (standby import) shares `CsvImportForm`; W24 changes both imports, and page 47's proposal should say so.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| W1 | `src/features/ux-kit/page-layout/area-tabs.tsx` | 42 → ~40 | C-2: `TAB_ROW_CLASSES` nav / list / item and `tabLinkClass(active)`; `aria-current` kept. **Only if no earlier Configuration page did it** |
| W2 | `src/features/codes-admin/codes-admin-page.tsx` | 38 → ~60 | `MasterDataLayout eyebrow="Configuration"`, no `actions`; per tab: the band (W3 / W9), the list card, the foot strip (ruling 15) |
| W3 | `src/features/codes-admin/codes/code-library-band.tsx` (new; replaces `Toolbar` in `code-library-browser.tsx`) | — → ~70 | `PageBand label="Code library"`: unlabelled library select (`aria-label="Library"`, `w-56`), search "Search codes" (`w-72`), switch "Show retired"; phone `summary`; same URL keys (ruling 4) |
| W4 | `src/features/codes-admin/codes/code-library-browser.tsx` | 64 → ~55 | The `Section framed` card titled by the library, with `help={libraryHelp(library)}`; "New code" in the head for `canWriteCodes` (moved from `codes-header-actions.tsx`); `RcaCard` and `CAUSES_INFO` go (the sentence moves to W6) |
| W5 | `src/features/codes-admin/codes-header-actions.tsx` | 44 → ~30 | Keeps `NewCodeButton` / `NewRuleButton` as named exports for the card heads; `CodesHeaderActions` loses its caller (clean-up list) |
| W6 | `src/features/codes-admin/model/codes-help.ts` (new) | — → ~140 | `libraryHelp(library)`, `codeDetailsHelp`, `mappingsHelp`, `effectHelp`, `codeVersionsHelp`, all `CardHelpContent` with eyebrow "Configuration" or the library's singular (ruling 9); today's ⓘ sentences word for word; the precedence lines |
| W7 | `src/features/codes-admin/codes/code-tree-node.tsx` | 87 → ~85 | Failure level as the neutral classification badge; "Retired" as `StatusBadge tone="neutral"` (ruling 10) |
| W8 | `src/features/codes-admin/codes/code-flat-table.tsx`, `code-search-results.tsx` | 46 / 41 → ~60 / ~55 | Status column only with `includeRetired`; "Not set"; `StackedCell` below 640 px (`useMediaQuery`); empty texts by writer (rulings 10, 14, 33) |
| W9 | `src/features/codes-admin/rules/rules-band.tsx` (new; replaces `RuleFilters`) | — → ~50 | `PageBand label="Rules"`: "All states" (`w-44`), "All kinds" (`w-52`), phone summary (ruling 5) |
| W10 | `src/features/codes-admin/rules/rules-panel.tsx` | 75 → ~90 | `Section framed title="Rule list"` + `help={ruleListHelp()}` + "New rule" in the head; columns Name · Kind (+ `NotAppliedBadge`) · State (`StatusBadge` + info "Draft waiting") · In force ("Not activated") · Priority; stacked rows; empty texts by author / reader / filter (rulings 8, 11, 14) |
| W11 | `src/features/codes-admin/model/rules-help.ts` (new) | — → ~110 | `ruleListHelp`, `ruleDefinitionHelp`, `simulationHelp`, `ruleVersionsHelp`; `RULES_INFO` verbatim; one line per kind from a `RULE_KIND_EFFECT` map that says "Not applied yet" for `status_derivation` and `validation` (Ask 50.4) |
| W12 | `src/features/ux-kit/labels/admin-labels.ts` | 58 → ~62 | `RULE_KIND_LABELS` → "Coding default", "Status label (display)", "RCA trigger hint", "Validation flag"; new `RULE_KINDS_NOT_APPLIED` set (ruling 12, Ask 50.4) |
| W13 | `src/features/codes-admin/codes/code-detail-page.tsx` | 103 → ~95 | `MasterDataLayout eyebrow="Configuration" title={singular} alsoAllowed={canViewOperations}`; `CodeBand` (W15); `ViewRow param="tab"` (Details · Default mappings · Versions); `PageFootStrip`; document title "<CODE> · <Singular>"; the not-found states keep their words (rulings 1, 3, 16, 17) |
| W14 | `src/features/codes-admin/codes/code-versions.tsx`, `mapping-rules-table.tsx` | 70 / 53 → ~85 / ~70 | Short validity (W22); a "By" column (`useUserNames` on `createdBy`, Ask 50.2); stacked rows (rulings 21, 22) |
| W15 | `src/features/codes-admin/codes/code-band.tsx` (new) | — → ~80 | `PageBand label="Code"`: `ObjectSearchSelect` single over `useCodeList(library)` (navigates to the chosen code's page), status badge, "Version n", "Valid until …"; end link "Code libraries ↗" (`libraryListPath`, `ExitGlyph`); phone summary (ruling 16) |
| W16 | `src/features/codes-admin/codes/code-editor.tsx` | 110 → ~120 | One `Section framed title="Details"` with `FormPart`s Code / Classification defaults (+ the replace line) / Valuation / Reports / Position in the tree; 40 px fields (`NativeSelect size="form"`); "Save as version n" primary, Cancel; "New sub-code" in the head; "Retire code…" apart. Event labels (ruling 19). **Split** the defaults and valuation parts into `code-editor-parts.tsx` (~90) to stay under 150 lines per component (ruling 18) |
| W17 | `src/features/codes-admin/codes/code-facts.tsx` | 54 → ~60 | Same parts as text; "Not set"; the position line; event labels |
| W18 | `src/features/codes-admin/codes/code-move-form.tsx` | 49 → ~55 | Rendered only for `canWriteCodes` (defect 1); "Under …" / "Top level" shown by the parent part for every reader; the picker becomes `ObjectSearchSelect` single, form height |
| W19 | `src/features/codes-admin/codes/code-header-actions.tsx` | 38 → ~35 | Becomes the Details card head's actions ("New sub-code"); Retire moves to the editor's foot; the valuation badge moves to W20 |
| W20 | `src/features/codes-admin/codes/valuation-link.tsx` | 23 → ~30 | The status line of ruling 20: neutral "Valued by n valuation rate versions", neutral "Cost on the code only: … per hour (no valuation rate)", warning "Not valued" with its glyph |
| W21 | `src/features/codes-admin/codes/code-mappings-tab.tsx`, `mapping-preview.tsx`, `mapping-rule-form.tsx` | 49 / 74 / 75 → ~55 / ~85 / ~75 | Framed cards with help; Effect card open (not collapsible); "Open these events ↗" (`eventsByReasonLink` with the last 30 days and the user's units); dialog without `KpiInfo`, 40 px; event labels (ruling 21) |
| W22 | `src/features/codes-admin/hooks/use-plant-dates.ts` | 40 → ~55 | Opt-in short mode: `shortDateTime`, `shortValidity` ("Since …", "… – …", "Built-in default"); year only outside the current plant year (ruling 22) |
| W23 | `src/features/codes-admin/codes/code-create-dialog.tsx` | 147 → ~140 | No `KpiInfo`; the sentence as `DialogDescription`; no `COMPACT_FIELDS`, 40 px buttons; Parent as `ObjectSearchSelect` ("Top level") (ruling 23) |
| W24 | `src/features/ux-kit/csv-import/csv-import-form.tsx` | 92 → ~105 | Two `Section framed` cards with optional `help`; Check gets `DisabledReason` "Paste the rows or choose a file first."; the "first line" sentence moves into the help. **Shared with page 47** (standby import) (ruling 32) |
| W25 | `src/features/codes-admin/rules/rule-page.tsx`, `rule-new-page.tsx`, `rule-detail.tsx` | 32 / 27 / 68 → ~40 / ~30 / ~75 | `MasterDataLayout eyebrow` + title "Rule" / "New rule"; `RuleBand` (W26); `ViewRow` Builder · Simulation · Versions; foot strips; New rule's `KpiInfo` goes (rulings 1, 26, 30) |
| W26 | `src/features/codes-admin/rules/rule-band.tsx` (new; replaces `RuleSummary`) | — → ~70 | Read-only `PageBand label="Rule"`: name, kind badge (+ "Not applied yet"), state `StatusBadge`, "Version n in force" / "Not activated", info "Draft waiting · <author>, <short time>" ("(yours)"); end link "Rules ↗"; phone summary (ruling 25, Ask 50.2) |
| W27 | `src/features/codes-admin/rules/rule-editor.tsx` | 107 → ~115 | Inside `Section framed` titled by `definitionTitle(rule)` ("Draft (not in force)", "Version n (in force)", "Retired"); readers and retired rules render `RuleDefinitionText` (new, ~40, from `describeDefinition`); 40 px controls; foot "Save draft" + "Cancel" + "Retire rule…" apart (ruling 27) |
| W28 | `src/features/codes-admin/rules/rule-actions.tsx` | 73 → ~95 | "Activate draft…" outline in the card head (`ApproveButton`, disabled reason beside it for the author); both confirmations get an optional "Why" `Textarea` (≤ 500, counter) sent as `reason` (Ask 50.3); "Retire rule…" rendered at the editor foot |
| W29 | `src/features/codes-admin/rules/value-input.tsx`, `hooks/use-reference-options.ts` | 50 / 26 → ~60 / ~35 | Asset references from `useAssetLookup` ("CODE — Name"), payload unchanged; no "record id" hint (ruling 27) |
| W30 | `src/features/codes-admin/rules/validation-summary.tsx` | 41 → ~40 | `StatusBadge` lines; "Checking…" (ruling 28) |
| W31 | `src/features/codes-admin/rules/simulation-panel.tsx`, `simulation-result.tsx` | 78 / 64 → ~80 / ~75 | Framed "Simulation" and "Result" cards; 40 px selects; sample "Event start" as a link to `/events/:id` with `ExitGlyph`; stacked tables (ruling 29) |
| W32 | `src/features/codes-admin/rules/rule-versions.tsx`, `rule-rollback-action.tsx` | 79 / 37 → ~95 / ~55 | Short "In force from"; "Drafted by · Activated by" (`useUserNames` on `authoredBy`, `approvedBy`); Reason "Not stated"; "In force" success badge; "Restore…" with the optional "Why" (Ask 50.3); stacked rows |
| W33 | `src/features/codes-admin/codes/*` (labels) | — | Switch `OEE_COMPONENT_LABELS` / `SCHEDULE_CLASS_LABELS` imports to `ux-kit/labels/event-labels.ts` in `code-editor.tsx`, `code-facts.tsx`, `code-versions.tsx`, `mapping-preview.tsx`, `mapping-rule-form.tsx`, `mapping-rules-table.tsx` (ruling 19) |
| W34 | `src/features/ux-kit/labels/codes-finance-labels.ts` | 45 → ~30 | The two duplicate maps go (no other caller); `MAPPING_SOURCE_LABELS` and the finance maps stay |
| W35 | `src/features/master-data/reliability/failure-dictionary-page.tsx` | 129 → ~95 | `MasterDataLayout eyebrow`, `alsoAllowed={canValidateFailures \|\| canWriteCodes}` (Ask 50.1); band (W36); `Section framed title="Entries in force"` with `dictionaryHelp()`; "Add entry" + "Import CSV" in the head; columns move to W37 |
| W36 | `src/features/master-data/reliability/dictionary-band.tsx` (new; replaces `dictionary-filters.tsx`) | — → ~60 | `PageBand label="Failure dictionary"`: search (`w-72`), "All lists" (`w-48`), "Every class" (`w-44`); phone summary (ruling 6) |
| W37 | `src/features/master-data/reliability/dictionary-columns.tsx` (new) | — → ~80 | Wide: List · Equipment class ("Every class" / "Not applicable") · Code (mono) · Name (+ muted description) · Asset types / category ("Not set") · In force since (short date) · Retire; stacked: one `StackedCell` column (rulings 13, 33) |
| W38 | `src/features/master-data/reliability/dictionary-help.ts` (new) | — → ~60 | `dictionaryHelp()`, `dictionaryImportHelp()`; `DICTIONARY_INFO` verbatim; the six lists; pending; free text when empty |
| W39 | `src/features/master-data/reliability/dictionary-entry-form.tsx` | 103 → ~105 | 40 px (`COMPACT_FIELDS` and `h-9` go); "Pending (failure not known yet)"; `DisabledReason` "Enter the code and the name first." (ruling 31) |
| W40 | `src/features/master-data/reliability/dictionary-import-page.tsx` | 49 → ~50 | `eyebrow`, no `back`; gate as W35; refusal words of Ask 50.1 (b); `help` passed to W24 (ruling 32) |
| W41 | `src/features/master-data/components/master-data-sections.ts` | 93 → ~93 | Failure dictionary `visible`: `canManageMasterData \|\| canValidateFailures \|\| canWriteCodes` (Ask 50.1, the tab for reza) |
| W42 | `src/app/routes/administration.tsx` | 131 → ~133 | `ADMINISTRATION_ROUTES` gives every `/master-data` route without its own `gateEyebrow` the eyebrow 'Configuration' (work orders keep 'Asset reliability'); one shared task with page 54 W19 and page 51 S5, made by whichever Configuration page builds first (rulings 35, C-1) |
| W43 | `src/features/codes-admin/codes/code-status-badge.tsx` | 6 → 6 | Active → `tone="info"`, Retired neutral: "Active" reads info on every Configuration page, as page 54's `RecordStatusBadge` (design system §13 rule 5); the rule state badge follows (ruling 11) |

## Tests to write first

**T1 — `src/features/codes-admin/page50-codes.test.tsx`** (new; set up like `codes-header-actions.test.tsx`; fixtures: HDPE-TRAIN's six top-level reason codes, an impact code library with one retired code, `actAs` for admin, reza, bahram, farid, sara, omid).
- `header`: eyebrow "Configuration" above h1 "Codes & rules"; no breadcrumb nav; no button in the header.
- `tab row`: links "Code libraries", "Rules" (and "Failure dictionary" for admin, farid, and reza after W41) with the current one carrying `aria-current="page"` and the selected-surface class.
- `band`: a group "Code library" before the card heading; combobox named "Library" reading "Reason codes"; no `label` "Library"; searchbox "Search codes"; switch "Show retired"; choosing "Impact codes" writes `?library=impact-codes`.
- `card`: heading "Reason codes"; exactly one `About this card: Reason codes` button; its dialog holds "Root causes for investigations are kept in" and the precedence line "a default mapping in force"; no ⓘ toggletip; "New code" inside the card head for reza and bahram, absent for farid, sara and omid.
- `flat table`: impact codes without "Show retired" → no "Status" column header; with `?show=all` → Status with "Retired" (neutral tone); Cost per hour absent for omid.
- `empty`: writer "Create the first code of this library."; reader "No codes in this library yet."; a 500 → error and Retry, no empty text.
- `phone`: `matchMedia('(min-width: 640px)')` false → the band is one button "Reason codes"; the flat table has one column.
- `foot strip`: "Next: Rules →" to `?tab=rules`.

**T2 — `src/features/codes-admin/page50-rules.test.tsx`** (new; fixtures: the two showcase rules, an `rca_trigger_hint` rule with a draft by `author-1`, a `validation` rule).
- `band`: comboboxes "State" ("All states") and "Kind" ("All kinds"), unlabelled.
- `card`: heading "Rule list"; one help button; "New rule" in the head for bahram and reza only.
- `columns`: Name · Kind · State · In force · Priority; no "Draft waiting" header; the draft rule's State cell holds "Active" (info) and "Draft waiting" (info); a never-activated rule reads "Not activated"; the validation rule's Kind reads "Validation flag" with "Not applied yet".
- `kind names`: the filter options and the builder's kind select read the same four words.
- `empty`: author text, reader text, filtered text; never "No rules yet." twice.
- `phone`: stacked rows keep name, kind, state, version and priority.

**T3 — `src/features/codes-admin/page50-code-page.test.tsx`** (new).
- `header and band`: eyebrow "Configuration", h1 "Reason code"; group "Code" holds a combobox reading "ELEC-TRIP — Electrical trip", the badge "Active", "Version 2", and a link "Code libraries" with `[data-exit-glyph]` to `/master-data/codes-rules?library=reason-codes`; document title "ELEC-TRIP · Reason code".
- `views`: a view row Details · Default mappings · Versions (impact codes: no Default mappings); `?tab=versions` selects Versions; foot strip "Next: Default mappings →".
- `details parts`: part headings Code · Classification defaults · Position in the tree; the line "A default mapping in force replaces a value set here"; Default schedule class options include "Not classified", not "Unknown"; OEE options "No OEE impact", "Idle"; all controls 40 px (`h-10`).
- `move for writers only`: sara sees "Under Electrical" / "Top level" and no "Move under" control and no "Move" button; reza sees both.
- `retire apart`: "Retire code…" is not inside the head; it is the editor foot's last button; "Save as version 3" is the only primary.
- `effect`: the Effect card is open (no disclosure button); "Open these events" links to `/events?…reasons=<id>` with a 30-day window.
- `who`: the code versions table has a "By" column reading "Bahram" (`useUserNames` stub); a row with an unknown id reads "Former user".
- `valuation`: an impact code with no rate and no cost shows the warning badge "Not valued"; omid sees no Valuation part.

**T4 — `src/features/codes-admin/page50-rule-page.test.tsx`** (new).
- `band`: h1 "Rule"; group "Rule" with the name, "RCA trigger hint", "Active", "Version 2 in force", "Draft waiting · Bahram, 12 Nov 09:40"; link "Rules" with exit glyph.
- `definition title`: with a draft → "Draft (not in force)"; without → "Version 2 (in force)"; retired → "Retired".
- `reader text`: as sara, no combobox in the Builder; the lines "When all of:" and "Then flag rca_recommended" are text.
- `activate`: reza on someone else's draft → "Activate draft…" in the card head, outline; the confirmation has an optional "Why" field; confirming sends `{ reason: 'Approved after simulation on 7 days' }`; bahram (author role without approve) sees no Activate; reza as the draft's author sees it disabled with "You authored this: another approver must approve it (separation of duties)." beside it.
- `restore`: "Restore…" opens a confirmation with "Why"; the body is `{ toVersion: 1, reason }`.
- `versions`: "Drafted by · Activated by" column reads "Bahram · Reza"; Reason "Not stated" when null; short date "18 Oct 19:48".
- `validation words`: "Checking…" while fetching; no text "server" anywhere on the page.
- `asset value`: an `assetId` condition offers "EXT1-Main — Main drive and gearbox", not a free "record id" input.
- `simulation`: the sample row's "Event start" is a link to `/events/<id>`.

**T5 — `src/features/codes-admin/model/codes-help.test.ts`, `rules-help.test.ts`** (new).
- Part order; the today's ⓘ sentences verbatim (`CAUSES_INFO`, `VERSIONS_INFO`, `RULES_INFO`, the create sentence); `RULE_KIND_EFFECT` says "Not applied yet" for exactly `status_derivation` and `validation`; no "server", "upsert", "payload".

**T6 — `src/features/master-data/reliability/page50-dictionary.test.tsx`** (new).
- `header`: eyebrow "Configuration", h1 "Failure dictionary"; no header buttons.
- `band`: searchbox "Search code or name", comboboxes "List" ("All lists") and "Equipment class" ("Every class"), unlabelled.
- `card`: heading "Entries in force"; one help button; "Add entry" (primary) and "Import CSV" in the head for bahram and reza; none for farid.
- `rows`: Code in the mono class; "Gearbox" with the description line under it when sent; the equipment-class row reads "Not applicable"; "Not set" for no asset types; "17 Oct" (no "2026-10-17"); "Retire" named "Retire GEARBOX — Gearbox".
- `gate (Ask 50.1)`: reza opens the page (no "No access"); sara gets the refusal with the eyebrow "Configuration".
- `phone`: one stacked column; no sideways scroll container.
- `entry dialog`: 40 px controls; "Add entry" disabled with "Enter the code and the name first."; "Pending (failure not known yet)".

**T7 — `src/features/ux-kit/csv-import/csv-import.test.tsx`** (extend).
- Two framed cards "Expected columns" and "Rows to import", each with its help button when `help` is passed; Check disabled with "Paste the rows or choose a file first." while empty; the standby import (page 47) renders the same.

**T8 — `src/features/master-data/reliability/dictionary-import-page.test.tsx`** (extend).
- Eyebrow, no back link; a reliability engineer gets "Master-data administrators and manager approvers import the failure dictionary."; reza gets the form.

**T9 — `src/features/ux-kit/page-layout/area-tabs.test.tsx`** (new, only with W1).
- The current tab has `aria-current="page"` and `tabLinkClass(true)`'s classes; the row has `TAB_ROW_CLASSES.nav`.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/codes-admin/codes-header-actions.test.tsx` | "New code" / "New rule" are found inside the list card, not the header; the viewer case keeps "neither add action"; "Add mapping" cases keep their words |
| `src/features/codes-admin/codes-cleanup.test.tsx` | The filters case reads the band (no "Library" label); the ⓘ cases become help-button cases ("About this card: Rule list"); the New code and Add default mapping dialogs lose the ⓘ and their fields are `h-10`; "a viewer reads the code as text" stays and adds no Move control |
| `src/features/codes-admin/codes-area-tabs.test.tsx` | The new-rule page keeps the row with Rules highlighted; "a visible Back to Rules" becomes Cancel (and "Rules ↗" on the rule page) |
| `src/features/codes-admin/codes-admin-flows.test.tsx` | Role cases: Activate in the card head; Retire at the editor foot; the operator still sees no save button; the builder test keeps its field errors on rows |
| `src/features/codes-admin/codes-admin-save-feedback.test.tsx` | Result dialogs and toasts unchanged; the activation case's confirmation gains the optional field (left empty → body `{}`) |
| `src/features/codes-admin/codes-admin-model.test.ts` | Unchanged (tree, diff, rule form); run it |
| `src/features/codes-admin/codes-admin-qa-fixes.test.ts`, `codes-admin-hygiene.test.ts`, `codes/mapping-rule-form.test.tsx` | Unchanged; run them |
| `src/features/master-data/reliability/failure-dictionary-page.test.tsx` | "Import CSV and Add entry in the header" → in the card head; "filters with labels above, h-9" → the band; "ⓘ" → help button; the reader case keeps "neither" for farid |
| `src/features/master-data/reliability/dictionary-entry-form.test.tsx` | Unchanged assertions; run it |
| `src/features/master-data/components/master-data-nav.test.tsx` | "a reliability engineer sees … the failure dictionary" stays; add: a manager approver now sees "Failure dictionary" (W41) |
| `src/features/master-data/components/master-data-layout.test.tsx` | Unchanged; run it |
| `src/features/auth/server-role-sets.test.ts` | With Ask 50.1's backend half: add the `DICTIONARY_WRITERS` mirror row (`v2/reliability/reliability-roles.ts`) |
| `src/app/routes/route-gates.test.tsx` | Add: an operator at `/master-data/failure-dictionary` sees the eyebrow "Configuration" on the refusal |
| `e2e/codes-admin-t18-t22.spec.ts` (line 147), `e2e/personas/manager-3-codes-rules.spec.ts` (line 111) | The "Effect on the last 30 days" button click goes (the card is open); not run on the shared plant without the owner's go |
| `e2e/personas/masterdata-2-codes-rules.spec.ts`, `e2e/master-data.spec.ts`, `e2e/personas/engineer-refusals.spec.ts`, `e2e/personas/reliability-refusals.spec.ts`, `e2e/a11y.spec.ts` | Check selectors (labels, header buttons, ⓘ names); not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageBand`, `ObjectSearchSelect`, `PageFootStrip`, `ViewRow`, `Section framed` + `help`, `CardHelp`, `StackedCell`, `StatusBadge` + `VERSION_STATE_TONES`, `FormPart`, `NativeSelect size="form"`, `DisabledReason`, `ExitGlyph`, `ApproveButton` / `approvalAccess`, `ConfirmDialog`, `useUserNames`, `useAssetLookup`, `useMediaQuery`, `eventsByReasonLink`, `describeDefinition`, `ancestorsLabel`, `MasterDataLayout` / `MasterDataGate` (eyebrow), `CsvImportForm`, `SaveResultDialog`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `AreaTabs`: the selected look on every Setup area (C-2), if this page builds it first.
- `CsvImportForm`: framed cards, help, Check's disabled reason; also the standby import (page 47).
- `RULE_KIND_LABELS`: four new words wherever a rule kind shows (only codes-admin today).
- `codes-finance-labels.ts`: two maps leave; finance untouched.
- `master-data-sections.ts`: the dictionary tab for code writers (reza).
- `ObjectSearchSelect`: the opt-in form height, if page 35's fix round has not added it.

## Out of scope — backend, another page or the owner (flagged, not built)

- **Ask 50.1 (b), backend half:** `DICTIONARY_WRITERS` in `server/pro-act-backend/src/v2/reliability/reliability-roles.ts` drops `reliability_engineer`. Also:
  - the seeders that import the dictionary as a reliability engineer (`scripts/demo-showcase/catalog-failure-dictionary.ts` and the HDPE seed; DECISIONS 2026-10-19 line "both seeders use") move to a master-data identity;
  - the OpenAPI descriptions name the roles;
  - the frontend mirror row is added to `server-role-sets.ts`.
- **Ask 50.5 (b) / 50.6 (b), if ever chosen:** maker-checker for restore, retire, code versions and mapping versions is a backend workflow with its own decision record.
- **Two failure vocabularies:** Failure code groups (class → problem → cause → remedy) are read by no stop screen (code search). The stop's failure detail uses the failure dictionary. Whether the library stays is a product decision.
- **Dictionary entry editing:** the server's `PATCH /failure-dictionary/:id` is not offered on screen. The description and category fields can be set only by import.
- **Valuation rate count → Valuation page:** linking "Valued by n valuation rate versions" to its rates is page 55's.
- **Sub-codes on the code page:** not added.
- **Clean-up after the section (owner's go):**
  - `codes-header-actions.tsx` `CodesHeaderActions` and `dictionary-filters.tsx` lose their callers;
  - `RcaCard` in codes-admin is no longer used (it stays for RCA pages);
  - `status-rules-moved.tsx` already has no route.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, `page-order.md` tick, a DECISIONS entry for Ask 50.1 and Ask 50.4.
- **Live captures and plant e2e:** on the :8071 preview with existing data; no seeding and no full-plant e2e without the owner's go (CLAUDE.md). Capturing a waiting draft, a simulation or a restore needs test data (owner's go, D13).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `codes-admin`, `master-data/reliability` (dictionary files), `master-data/components`, `ux-kit/csv-import`, `ux-kit/page-layout`, `ux-kit/labels`, `auth`, `app/routes`.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN:
  - the three tabs as admin at 1440 / 1000 / 390, day and night;
  - reza, sara, leila, farid, neda and omid at 1440 (Code libraries; the dictionary for reza, farid, and sara's refusal);
  - a code page (ELEC-TRIP) in all three views, as admin and sara (no Move);
  - an impact code as omid (no Valuation part);
  - the Rules tab and one rule page, if HDPE-TRAIN has a rule (otherwise the demo plant's showcase rules);
  - the import page as bahram-like admin and farid;
  - every help dialog once;
  - the demo plant (Demo Org › HDPE) at 1440 and 390 as its manager approver.

  No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | breadcrumb "Codes & failures › Codes & rules", title, "New code" | eyebrow "Configuration", title; "New code" in the library card |
  | Filters | "Library", "Search", "Show retired" labelled | band: "Reason codes", "Search codes", "Show retired" |
  | Rules card | "Rules" + ⓘ; columns … Draft waiting … | "Rule list" + help; "Draft waiting" badge in State |
  | Rule kinds | "Default coding", "Status derivation", "RCA recommendation", "Validation" | "Coding default", "Status label (display)", "RCA trigger hint", "Validation flag" |
  | Classes | "Unknown", "Idle (not counted)", "Not an OEE loss" | "Not classified", "Idle", "No OEE impact" |
  | Code page | h1 "ELEC-TRIP — Electrical trip", description line, header actions | title "Reason code", code band, actions in the Details card |
  | Validation | "Checking with the server…" | "Checking…" |
  | Asset value | "record id" | asset picked by name |
  | Dates | "2026-10-17", "2026-10-12 06:30 – ongoing" | "17 Oct", "Since 12 Oct 06:30" |
  | Dictionary | "—" | "Not applicable" / "Not set" |
  | Entry form | "Pending / unknown choice" | "Pending (failure not known yet)" |
  | Import Check | disabled, no reason | "Paste the rows or choose a file first." |

  Also: a `changes-tracker.md` entry, the `page-order.md` tick for page 50, and a local commit on `feat/forge-redesign`.
