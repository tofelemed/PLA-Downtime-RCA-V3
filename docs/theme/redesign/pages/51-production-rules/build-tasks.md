# Build tasks — page 51 (Production rules: `/master-data/stop-policy`, `/master-data/unit-impact-rules`, `/master-data/unit-state`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- 51.1 (a): the sidebar entry opens the first page of Production rules the user may open, and a refusal keeps the area's tab row;
- 51.2 (c): every role with analysis access reads the three pages, read-only;
- 51.3 (a): the audit line under each rule's state;
- 51.4 (a): policy versions recorded as today (one manager approver, in force at once);
- 51.5 (a): the backdate and its reason in the version strip; a version history stays a backend item;
- 51.6 (a): the hidden mapping and preview values shown;
- 51.7 (a): trip reasons picked from the reason-code tree.

With those answers, rulings 1–41 and the SME check (`sme-check.md`) are the build. Other answers:
- 51.1 (b): drop the sidebar part of S3; keep the refusal tab row. (c): drop S2 and S3.
- 51.2 (a): drop task S4 and the reader tests; (b): S4 admits `production_engineer` and `reliability_engineer` only.
- 51.3 (b): the audit line keeps the approver only; (c): drop P10's audit line and test T2 `audit line`.
- 51.4 (b) or (c): a backend task first (draft state, approve endpoint, migration, approvals kind), then the page follows page 41's approval pattern; not estimated here.
- 51.5 (b): add the backend versions list and a "Version history" view before P3; (c): drop the backdate from P3.
- 51.6 (b): drop the preview class and share from P7; (c): drop U2's signal, analog and staleness lines and P7's class.
- 51.7 (b): keep the typed field, add the name lookup to P5 only; (c): drop P5 and P6's picker.

Rules:
- Test first. Run Vitest from `D:/` (uppercase), by folder.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted: `derived-stop-preview-section.tsx` and `policy-summary.tsx`' old rows lose callers; listed for the clean-up, which needs the owner's go.
- No business number in the browser: every figure is the server's, formatted only (the share lost stays the server's fraction in percent).
- Requests, query keys, POST bodies (exact DTO fields), idempotency keys and URL keys (`unitId`, coverage `from` / `to`, the rule anchor) stay as they are.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageBand` and `ObjectSearchSelect` (`ux-kit/band`), `Section framed` with `help` (X20), `CardHelp` / `CardHelpContent`, `StackedCell` (X16), `DurationText`, `DisabledReason`, `FormPart`, `PlantTimeRange short` (page 33), `listDateTime` (`event-hub/model/list-date.ts`), `VersionStateBadge`, `SelfDecisionBadge`, `useUserNames` (`ux-kit/labels/use-user-names.ts`), `ReasonCodePicker` and its options (`ux-kit/reason-code-picker/`), `useMediaQuery`, `NativeSelect size="form"` and `PlantDateTimeField hint` (page 35), `MasterDataLayout eyebrow` and `MasterDataGate eyebrow` (page 26), the routes' `gateEyebrow`.
- **Shared with the other Configuration pages (C-1, C-2; whichever builds first):** the eyebrow "Configuration", the `AreaTabs` tab look (S1), the refusal tab row and the entry landing (S2, S3). Pages 45–49, 50, 52–55 meet the same changes; none of them repeats them.
- Page 47 owns Standby equipment: its tab label and gate are not touched here.

## Files to change

### Shared (C-2, Ask 51.1, Ask 51.2)

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| S1 | `src/features/ux-kit/page-layout/area-tabs.tsx` | 42 → ~45 | `linkClass` → `tabLinkClass(active)`; the nav, list and item take `TAB_ROW_CLASSES` (one row, scrolls sideways on phones, X2); `aria-current` and test ids unchanged. Every Setup area (master data, `/finance?tab=`) changes with it: said once in the records (ruling 4) |
| S2 | `src/features/master-data/components/master-data-gate.tsx` | 31 → ~40 | Under the refusal, `MasterDataNav` when the user may open another section of the path's group (`visibleMasterDataSections` ∩ `masterDataGroupOf(pathname)`), else nothing (ruling 38) |
| S3 | `src/features/master-data/components/master-data-sections.ts` | 93 → ~110 | `firstOpenPathOf(group, capabilities)`: the first visible section's `to` in menu order, or null; section gates of the `rules` group gain `|| c.canViewAnalysis` for Stop and plan policy, Unit impact rules and Unit state (Ask 51.2); Standby equipment unchanged |
| S3b | `src/features/shell/app-sidebar.tsx` | 70 → ~78 | A Setup entry whose `href` is a master-data path links to `firstOpenPathOf(masterDataGroupOf(href), capabilities) ?? href`; active highlighting (`activeAlso`) unchanged (ruling 38) |
| S4 | `src/features/auth/capabilities.ts` | 287 → ~288 | `canReachProductionRules` adds `canViewAnalysis` (Ask 51.2); writes unchanged |
| S5 | `src/app/routes/administration.tsx` | 132 → ~133 | `ADMINISTRATION_ROUTES` gives every `/master-data` route without its own `gateEyebrow` the eyebrow 'Configuration' (work orders keep 'Asset reliability'); one shared task with page 50 W42 and page 54 W19, made by whichever Configuration page builds first (ruling 2); `requires` unchanged |

### Stop and plan policy

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| P1 | `src/features/master-data/reliability/policy/stop-policy-page.tsx` | 40 → ~55 | `MasterDataLayout eyebrow="Configuration"`, `alsoAllowed={canWriteOeePolicy \|\| canViewAnalysis}`; `PolicyScopeBand` (P2) and `PolicyVersionStrip` (P3) above the three cards; the readers' paragraph and `DerivedStopPreviewSection` go (rulings 1, 3, 8, 10, 11) |
| P2 | `src/features/master-data/components/unit-band-field.tsx` (new, shared by the three pages) | — → ~60 | `PageBand` with one `ObjectSearchSelect` (single, unlabelled, `widthClass="w-80"`): options from the active units ("code — name"), `allLabel` "Whole plant" / "All units" or none ("Choose a unit", `openOnFocus`), accessible name by prop, summary text for the phone sheet (ruling 3). Check `rca/reliability/use-unit-options.ts` first and reuse it if it takes the all label |
| P3 | `src/features/master-data/reliability/policy/policy-version-strip.tsx` (new) | — → ~60 | Reads `useMicroStopPolicy(unitId)` (cached with its card): `policyVersionLine` text, the backdate badge and reason when `requestedEffectiveFrom` is set, the version note when not a seed note (truncated, `title` with the full text), readers' "· Manager approvers record new versions."; its own skeleton and error with Retry (rulings 8–10) |
| P3b | `src/features/master-data/reliability/policy/policy-version-line.ts` | 21 → ~25 | One format for every scope: "Version n · plant-wide" / "· this unit" / "· plant-wide (this unit has no override of its own)" · since (short plant form) |
| P4 | `src/features/master-data/reliability/policy/policy-section.tsx` | 51 → ~45 | `Section framed` with `help`; actions slot takes extra actions (the preview); the sheet loses `KpiInfo`; `RcaCard` import goes (rulings 5, 13, 17) |
| P5 | `src/features/master-data/reliability/policy/micro-stop-section.tsx` | 37 → ~45 | Rows Threshold, Per asset class, Trip reasons ("CODE · Name" through the reason-code options; "CODE · Not in the code library"; "None"); no In force or Notes rows; help `microStopHelp()` (rulings 8, 19) |
| P6 | `src/features/master-data/reliability/policy/micro-stop-form.tsx` (+ `micro-stop-form-model.ts`, `class-thresholds-editor.tsx`) | 59 + 59 + 36 → ~85 + ~65 + ~40 | `FormPart`s Thresholds · Trip reasons · Notes · Commissioning; 40 px fields (no `COMPACT_FIELDS`); `TripReasonsEditor` (new, ~60): one `ReasonCodePicker` per row with Remove and "Add a trip reason", the draft keeps codes (`tripCodes: string[]`, body unchanged: `tripReasonCodes`) (rulings 14, 19) |
| P6b | `src/features/master-data/reliability/policy/trip-reasons-editor.tsx` (new) | — → ~60 | See P6 |
| P7 | `src/features/master-data/reliability/policy/stop-engine-section.tsx` → split `stop-engine-form.tsx` (new) | 82 → ~45 + ~95 | Section: the preview action (P8) before "Record new version"; help `stopEngineHelp()`. Form: `FormPart`s Derived stops · Duplicates and incidents · Notes · Commissioning; per-field "Whole seconds from 0 to 86400" with `aria-invalid`; disabled Record with `DisabledReason` "Correct the marked fields first."; "Change notes" → "Notes"; shared checkbox (rulings 14, 15, 18) |
| P7b | `src/features/master-data/reliability/policy/stop-engine-summary.tsx` | 27 → ~20 | Rows without In force and Notes (ruling 8) |
| P8 | `src/features/master-data/reliability/policy/derived-stop-preview-action.tsx` (new; replaces the use of `derived-stop-preview-section.tsx`) | — → ~40 | Outline "Preview derived stops" + `DisabledReason` "Choose a unit first." on the whole plant; opens the same `EditorSheet` without its ⓘ (ruling 11) |
| P9 | `src/features/master-data/reliability/policy/derived-stop-preview.tsx` | 28 → ~70 | Results as a `DataTable` "Derived stops and slowdowns": Start · End ("Open at window end") · Derived as ("Stop · Unplanned" from `scheduleClass` via `SCHEDULE_CLASS_LABELS`; "Slowdown · 35 % of the rate lost" from `fraction`); stacked below 640 px; the count line unchanged (rulings 7, 20) |
| P10 | `src/features/master-data/reliability/policy/transition-allowance-control.tsx` | 98 → ~85 | Value = the chosen title only; help `allowanceHelp()`; `DisabledReason` "Choose the other option first." beside the disabled Record (rulings 12, 16) |
| P11 | `src/features/master-data/reliability/policy/stop-policy-help.ts` (new) | — → ~120 | `stopEngineHelp()`, `microStopHelp()`, `allowanceHelp()` → `CardHelpContent` with the parts of ruling 6 and `sample.html`; the shared "Recording a version" part; titles "About stop-engine settings", "About micro-stops and trips", "About the grade-change allowance"; eyebrow "Configuration" |

### Unit impact rules

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| I1 | `src/features/master-data/reliability/impact-rules/unit-impact-rules-page.tsx` | 129 → ~85 | `eyebrow="Configuration"`, `alsoAllowed={… \|\| canViewAnalysis}`; `UnitBandField` ("All units"); "Add rule" leaves the header into the Rules card's actions; `Section framed` + `impactRulesHelp()`; columns from I2; the dialog loses its ⓘ (rulings 1, 3, 5, 21) |
| I2 | `src/features/master-data/reliability/impact-rules/impact-rule-columns.tsx` (new) | — → ~120 | `impactRuleColumns({ refs, assetLabel, names, withUnit, approver, wide })`: Asset · Unit (only with "All units") · Impact · Standby ("… · within 1 min" `DurationText`, "No standby") · Why · Effective (`PlantTimeRange short`, "From …" open-ended) · State (`VersionStateBadge`, the audit line "Version n · drafted by … · approved by …, 17 Oct 10:12" from `useUserNames`, `SelfDecisionBadge`; "Retired — kept as history" for non-approvers) · Actions (approvers only, `VersionActions` unchanged); stacked = one `StackedCell` column (rulings 22–25, 41) |
| I3 | `src/features/master-data/reliability/impact-rules/impact-rule-form.tsx` | 99 → ~110 | `FormPart`s Rule · Standby · Why · Validity; 40 px (`NativeSelect size="form"`, no `COMPACT_FIELDS`, default-size buttons); labels, checks and body unchanged (ruling 14) |
| I4 | `src/features/master-data/reliability/impact-rules/impact-rules-help.ts` (new) | — → ~60 | `impactRulesHelp()`: today's `RULES_INFO` word for word, the impact words, Approval, Declared plants, Pending approvals (ruling 6) |

### Unit state

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| U1 | `src/features/master-data/reliability/unit-state/unit-state-page.tsx` | 91 → ~85 | `eyebrow="Configuration"`, `alsoAllowed={canWriteStateMappings \|\| canViewAnalysis}`; `UnitBandField` ("Choose a unit", opens on focus); the empty card keeps its text; both cards `Section framed` with helps; the sheet loses its ⓘ (rulings 1, 3, 5, 29, 33) |
| U2 | `src/features/master-data/reliability/unit-state/mapping-versions-table.tsx` | 35 → ~100 | Columns Version · Signal (name + tag from `useUnitStateSignals(unitId, true)`, "Signal not in the unit's list" fallback) · Signal value → state (one per line, the analog line muted) · Staleness ("Stale after 32 s" + muted detail; "Exception-based (never stale)") · From · Until · Notes ("Not stated"); short dates; stacked below 640 px (rulings 7, 28, 32) |
| U3 | `src/features/master-data/reliability/unit-state/mapping-editor.tsx` (+ `state-rules-editor.tsx`, `analog-fields.tsx`) | 99 + 48 + 43 → ~115 + ~45 + ~45 | `FormPart`s Signal · Signal value → state · Analog signal · Staleness · When and why; 40 px; alert title "The mapping was not recorded"; state-rules ⓘ → fieldset hint; heartbeat label + hint; `PlantDateTimeField` "Effective from" with hint "Empty: now" (rulings 14, 26, 27) |
| U4 | `src/features/master-data/reliability/unit-state/coverage-panel.tsx` (+ `coverage-facts.tsx`, `coverage-facts-text.ts`) | 57 + 27 + 18 → ~60 + ~30 + ~20 | Window field in the card head ("Window", hint "Whole production days, at most 31"); facts "Scheduled availability", "Data covers … of the scheduled time", "On observed time only", "Scheduled time", "Running · known stopped · unknown"; the "Provisional" badge goes; help `coverageHelp()` (rulings 30, 31) |
| U5 | `src/features/master-data/reliability/unit-state/state-timeline.tsx` | 59 → ~60 | Segment titles in the short plant form; colours unchanged (D4-C) (ruling 7) |
| U6 | `src/features/master-data/reliability/unit-state/unit-state-help.ts` (new) | — → ~80 | `mappingVersionsHelp()`, `coverageHelp()`: today's `MAPPING_INFO`, `NEW_VERSION_TEXT`, `COVERAGE_INFO` (with the day-start sentence) word for word, plus the parts of ruling 6 |

Every touched file stays under 150 lines except the help modules (text only, under 150).

## Tests to write first

T1 — `src/features/master-data/reliability/policy/page51-stop-policy.test.tsx` (new; set up like `stop-policy-page.test.tsx`: `actAs`, `stubV2Fetch`; fixtures: the seeded version 1 as HDPE-TRAIN shows it, a unit without an override, a backdated version 2 with `requestedEffectiveFrom` and `backdateReason`, trip codes `['TRIP-01', 'XTRP']` with a reason-code list holding only `TRIP-01 · Extruder trip`)
- `header`: eyebrow "Configuration" above the h1 "Stop and plan policy"; no breadcrumb navigation.
- `band`: a group named by the band label holds a combobox named "Applies to" reading "Whole plant"; no visible label "Applies to"; choosing a unit sets `unitId` in the URL and every policy request's `unitId`.
- `version once`: the text "Version 1 · plant-wide · Built-in default (from the start)" appears exactly once on the page; no row named "In force" or "Notes" inside the three cards; the seed sentence "Built-in default; change it by recording a new version." is absent.
- `unit without override`: with the unit chosen the strip reads "plant-wide (this unit has no override of its own)".
- `backdate`: version 2 shows "Backdated" and its reason in the strip.
- `cards and helps`: exactly three `/^About this card: /` buttons (Stop-engine settings, Micro-stops and trips, Grade-change allowance); no `KpiInfo` toggletip button; no card titled "State engine preview"; the helps contain today's sentences word for word and "counted once in MTBF", "not an MTBF failure", "applies to computed periods only"; none contains "server", "oee_policy", "D04" or "pilot"; the micro-stop help contains no duration figure presented as the rule.
- `preview action`: on the whole plant "Preview derived stops" is disabled and described by "Choose a unit first."; with a unit it opens the panel; a preview reply renders a table with "Stop · Unplanned" and "Slowdown · 35 % of the rate lost" and "Open at window end".
- `trip reasons`: the card reads "TRIP-01 · Extruder trip" and "XTRP · Not in the code library"; the form has one picker per trip reason and "Add a trip reason"; saving posts `tripReasonCodes: ['TRIP-01', 'XTRP']` unchanged in shape.
- `stop-engine checks`: typing -10 in Restart confirmation marks that field (`aria-invalid`, "Whole seconds from 0 to 86400" under it), the other fields unmarked, Record disabled and described by "Correct the marked fields first."; the body sends only the DTO fields (today's test kept).
- `grade-change`: the value reads the chosen title with no button beside it; in the form Record is disabled and described by "Choose the other option first." until the other option is chosen.
- `40 px`: no element in the side panels carries the compact field class (`COMPACT_FIELDS`); the Record buttons are default size.
- `roles`: `actAs('manager_approver')` → three "Record new version" buttons; `actAs('production_accountant')`, `('production_engineer')`, `('reliability_engineer')`, `('quality_approver')` → the page with no Record button and "Manager approvers record new versions." once (Ask 51.2); `actAs('operator')` → the refusal with the eyebrow "Configuration" and the tab row holding "Standby equipment" only (Ask 51.1).
- `dates`: a version in force since `2026-11-12T04:24:00Z` on the Tehran fixture reads "12 Nov 07:54".

T2 — `src/features/master-data/reliability/impact-rules/page51-impact-rules.test.tsx` (new; set up like `unit-impact-rules-page.test.tsx`; fixtures: the HDPE-TRAIN-like approved rule with `createdBy` / `approvedBy` ids resolved by a stubbed user list, a draft with a standby and 60 s takeover, a self-decided rule, a retired rule)
- `header and band`: eyebrow "Configuration"; combobox "Unit" reading "All units"; "Add rule" inside the Rules card head, not in the header.
- `columns`: headers Asset · Unit · Impact on the unit · Standby · Why · Effective · State · Actions for a manager approver; with `?unitId=u1` no Unit header; for `reliability_engineer` no Actions header and "Add rule" present; for `production_accountant` neither.
- `cells`: standby "P-101B — Spare feed pump · within 1 min" (duration with an exact-seconds `title`); a rule without standby "No standby"; open-ended validity "From 17 Oct 06:00"; no "→" and no "2026-".
- `audit line`: "Version 1 · drafted by Farid · approved by Reza, 17 Oct 10:12" under the Approved badge; the draft reads "Version 1 · drafted by Farid"; the self-decided rule shows "Self-approved (SuperAdmin)"; a retired rule for a reader shows "Retired — kept as history" in the State cell.
- `approval kept`: as the draft's author the Approve button is disabled with the separation-of-duties reason; as another manager approver it is enabled, with "Supersede the approved predecessor" (today's e2e expectation).
- `phone rows`: with `(min-width: 640px)` false, one column; the first row's `StackedCell` reads the asset, impact, standby, "Why: …", the validity, the badge and the audit line; actions on their own line.
- `form`: parts Rule · Standby · Why · Validity in order; every label of today ("Unit", "Asset", "Impact on the unit", "Share of the rate lost (%)", "Standby that takes over (optional)", "Takeover window (s)", "Why", "Effective from", "Effective to (optional)"); "Add draft rule"; the body unchanged (today's model test kept).
- `help`: one help button "About this card: Rules"; title "About unit impact rules"; today's sentence word for word; "equivalent downtime"; no "server".

T3 — `src/features/master-data/reliability/unit-state/page51-unit-state.test.tsx` (new; fixtures as `unit-state-page.test.tsx`, plus a version with analog thresholds and a signal list holding `Line state (L1.STATE)`)
- `band`: combobox "Unit" reading "Choose a unit"; without a unit the card "Choose a unit to see its state mapping and coverage." and no other card.
- `versions table`: headers Version · Signal · Signal value → state · Staleness · From · Until · Notes; cells "Line state" with "L1.STATE", "RUN → Running", the analog line "Analog: stopped below 5 · …", "Stale after 32 s" with "every 10 s · jitter 2 s · 3 intervals · heartbeat", "1 Oct 03:30", "In force", "Not stated".
- `coverage words`: "Scheduled availability" with "between 75.0 % and 87.5 %"; "Data covers" "87.5 % of the scheduled time"; no "Provisional"; "none" for a zero time kept.
- `editor`: parts in order; alert "The mapping was not recorded" on a 422 (no "server"); the field hint "A value not listed here counts as unknown time, never as running or stopped."; no `KpiInfo` button inside the editor; the body unchanged.
- `roles`: `actAs('integration_admin')` → "New mapping version"; `actAs('production_engineer')` → the table and coverage, no button (Ask 51.2).

T4 — `src/features/master-data/reliability/policy/stop-policy-help.test.ts`, `impact-rules/impact-rules-help.test.ts`, `unit-state/unit-state-help.test.ts` (new)
- Parts in the order of ruling 6; today's ⓘ sentences verbatim; banned words absent ("server", "upsert", "oee_policy", "D04", "pilot", "slice").

T5 — `src/features/master-data/components/master-data-sections.test.ts` (new) and `master-data-nav.test.tsx` (extend)
- `firstOpenPathOf('rules', capabilitiesOf(['operator']))` → `/master-data/standby-equipment`; for `manager_approver` → `/master-data/stop-policy`; for `production_accountant` → `/master-data/stop-policy` (Ask 51.2); for a role with none → null.
- The tab row uses the shared tab classes: the current link has the selected-surface class and `aria-current="page"`.

T6 — `src/features/master-data/components/master-data-gate.test.tsx` (new)
- An operator at `/master-data/stop-policy` (after Ask 51.2 only operations-only roles are refused there) gets the refusal with the eyebrow and a tab row listing only "Standby equipment"; a user who may open no other section of the group gets the refusal with no tab row.

T7 — `src/features/shell/app-sidebar.test.tsx` (extend or new)
- As `operator`, the "Production rules" link points to `/master-data/standby-equipment` and is marked current there; as `manager_approver` it points to `/master-data/stop-policy`.

T8 — `src/features/auth/capabilities.test.ts` (extend)
- `canReachProductionRules` is true for `production_accountant`, `production_engineer`, `quality_approver`; write capabilities unchanged (`canWriteOeePolicy` only `manager_approver`).

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/master-data/reliability/policy/stop-policy-page.test.tsx` | QA M1 / M7: "Built-in default (from the start)" now in the strip once; the plain note test reads the strip. QA M4: the refusal now names the eyebrow; for an analysis role the page opens read-only (Ask 51.2), so the refused role becomes `operator`. "a reader sees the settings": the readers' line moves to the strip. Cleanup tests: "every section is a card titled h2 with its ⓘ" → one help button per card, three cards (the preview card is gone); "the grade-change choice … explanation behind an ⓘ" → in the card help. Preview panel test: opened from the Stop-engine settings head |
| `src/features/master-data/reliability/policy/policy-save-result.test.ts` | Unchanged (words kept); run it |
| `src/features/master-data/reliability/policy/micro-stop-form-model.test.ts` | `tripCodes` becomes a list; `tripCodesOf` stays for reading stored text if still used, else its cases move to the editor test |
| `src/features/master-data/reliability/impact-rules/unit-impact-rules-page.test.tsx` | "Add rule" queried inside the Rules card; the ⓘ assertions of the cleanup tests → the help button; "effective dates carry no zone line" stays true with the short form; the dialog's ⓘ test → no ⓘ |
| `src/features/master-data/reliability/unit-state/unit-state-page.test.tsx` | "provisional availability bounds" → the bounds words without the badge; the cleanup tests' ⓘ → help buttons; "New mapping version: ⓘ instead of a description" → no ⓘ; the window label "Window" |
| `src/features/master-data/reliability/unit-state/mapping-save-result.test.ts` | Unchanged; run it |
| `src/features/master-data/components/master-data-nav.test.tsx`, `master-data-layout.test.tsx` | The tab classes (S1); the `rules` group visibility for analysis roles (S3) |
| `src/features/auth/navigation-items.test.ts` | "Production rules" is listed for analysis roles (S4) |
| `src/features/equipment-setup/setup-page-names.test.ts`, `equipment-setup-page.test.tsx` | Unchanged section names; run them (the setup guide links these pages) |
| `src/features/ux-kit/save-result/save-result.test.tsx` | Unchanged; run it |
| `src/features/plans-profiles-calendars/save-feedback.test.tsx` | `VersionActions` unchanged; run it |
| `e2e/personas/hdpe-operational-governance.spec.ts` (unit impact rule draft and approval) | Selectors kept (`impact-rule-new`, `#impactUnit`…, "Add draft rule", "View rule", `approve-version`, `supersede`, "Partial: 25 % of the rate"); "Add rule" is now inside the card, the test id finds it. Not run on the shared plant without the owner's go |
| `e2e/master-data.spec.ts` (line 29) | Unchanged hrefs; run with the e2e set when the owner allows |

## Shared pieces reused (no copies)

`PageBand`, `ObjectSearchSelect`, `Section framed` + `help`, `CardHelp`, `StackedCell`, `DataTable`, `DurationText`, `DisabledReason`, `FormPart`, `NativeSelect size="form"`, `PlantDateTimeField`, `PlantTimeRange short`, `listDateTime`, `VersionStateBadge`, `SelfDecisionBadge`, `VersionActions`, `useUserNames`, `ReasonCodePicker`, `useMediaQuery`, `EditorSheet`, `AddDialog`, `CommissioningBackdateFields`, `BackdateOverlapList`, `SaveFailureAlert`, `MasterDataLayout` / `MasterDataGate` / `MasterDataNav`, `tabLinkClass` / `TAB_ROW_CLASSES`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `AreaTabs` (S1): the shared tab look on every Setup area's tab row (master data, Valuation's tabs).
- `MasterDataGate` (S2): the refusal shows the group's tab row when the user may open another page of it, on every master-data page.
- `app-sidebar.tsx` + `master-data-sections.ts` (S3, S3b): every Setup entry whose address is a master-data page opens the first page of its group the user may open ("Plant & equipment" for profile writers lands on Plant flow).
- `capabilities.ts` (S4): Production rules reaches analysis roles.
- `UnitBandField` (P2): new, used by the three pages here; other master-data pages may take it in their own phase.

## Out of scope — backend, another page or the owner (flagged, not built)

- **Policy version history** (Ask 51.5 (b)): no list endpoint for `oee_policy` versions; a list (version, scope, from, until, recorded by, note, backdate) is a backend change with an OpenAPI snapshot update. Until then the audit log (page 63) holds who recorded each version.
- **Who recorded the version in force**: the policy views do not carry the recorder; adding it is a response change (OpenAPI).
- **Maker-checker for policy versions** (Ask 51.4 (b) / (c)): backend, migration, approvals kind.
- **Past starts of a mapping version**: the server accepts a start after the start of the version in force with no commissioning check; whether it re-derives stops already written was not checked. A product question for the owner if it matters.
- **Statement "Transition loss"** sums the allowance and the overrun although the "planned" choice says only the overrun counts (pla-sme §3.11): a statement rule, not changed here.
- **Trip codes are not checked by the server** against the code library (`MicroStopPolicyCreateDto.tripReasonCodes` is free strings); the picker prevents new typos, a server check is a contract change.
- **Standby equipment** (tab, page, import): page 47.
- **Clean-up after the section** (owner's go): `derived-stop-preview-section.tsx` loses its caller; `RcaCard` and `KpiInfo` imports leave these pages (both stay for other callers).
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` for Asks 51.1 and 51.2 (access and navigation).
- **Live captures and plant e2e:** on the :8071 preview with the existing data; no seeding and no full-plant e2e without the owner's go (CLAUDE.md). HDPE-TRAIN has no captured unit with a state mapping and no draft impact rule; showing them needs the owner's go for test data (D13).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `master-data/reliability/policy`, `master-data/reliability/impact-rules`, `master-data/reliability/unit-state`, `master-data/components`, `auth`, `shell`, `ux-kit/page-layout`, `ux-kit/band`, `equipment-setup`, `plans-profiles-calendars` (save-feedback).
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN: each page as admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda and omid at 1440 (readers under Ask 51.2; omid lands on Standby equipment); the six helps; the three policy side panels with a marked field; the impact dialog; the mapping editor; Unit state with HDPE Extruder 1 chosen. The demo plant at 1440 and 390 as its manager approver (the note once in the strip; "Count the allowance against the plan"). No sideways scroll at 390 (the tab row scrolls inside itself, X2).
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Headers | breadcrumb "Production rules › …" | eyebrow "Configuration" |
  | Scope fields | labels "Applies to", "Unit" | unlabelled "Whole plant", "All units", "Choose a unit" in the band |
  | Policy version | "In force · Version 1 (plant-wide) · …" on three cards | one strip "Version 1 · plant-wide · Built-in default (from the start)" |
  | Seed note | "Built-in default; change it by recording a new version." | — (the strip says it) |
  | Readers | "Only manager approvers record new versions." under the select | "· Manager approvers record new versions." at the end of the strip |
  | Preview | card "State engine preview", "Choose a unit above to preview its state engine." | "Preview derived stops" in Stop-engine settings, "Choose a unit first." |
  | Stop-engine check | "Enter whole seconds between 0 and 86400." | "Whole seconds from 0 to 86400" on the field; "Correct the marked fields first." |
  | Notes label | "Change notes" | "Notes" |
  | Grade-change Record | disabled, no reason | "Choose the other option first." |
  | Trip reasons | "TRIP-01, XTRP" | "TRIP-01 · Extruder trip", "XTRP · Not in the code library" |
  | Standby | "P-101B — Spare feed pump (within 60 s)", "—" | "P-101B — Spare feed pump · within 1 min", "No standby" |
  | Effective | "2026-10-17 06:00 → open-ended" | "From 17 Oct 06:00" |
  | Rule state | badge | badge + "Version 1 · drafted by … · approved by …, 17 Oct 10:12" |
  | Mapping refusal | "The server refused the mapping" | "The mapping was not recorded" |
  | Mapping notes | "—" | "Not stated" |
  | Coverage | "Availability" + "Provisional", "Known-data coverage" | "Scheduled availability", "Data covers … of the scheduled time" |
  | Coverage window | "Window (whole production days, at most 31)" | "Window" with the hint "Whole production days, at most 31" |
  | Help | ⓘ toggletips | "?" "About this card: <title>" |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 51; `plans/DECISIONS.md` entries for Asks 51.1 and 51.2.
  - A local commit on `feat/forge-redesign`.
