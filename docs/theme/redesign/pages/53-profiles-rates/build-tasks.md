# Build tasks — page 53 (Profiles & rates: `/setup/profiles`, `/planning/profiles/new`, `/planning/profiles/:profileId`, `…/edit`, `/planning/profiles/import`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 53.1 (a): "In force" badges from an optional server field `inForce` on profiles, rates and valuation rates, and the drafter / approver names (`createdBy`, `approvedBy`, sent today). The frontend shows "In force" only when the field is present; until then the help states the rule.
- Ask 53.2 (b): an import waits for one batch approval by another manager approver. The frontend part is the import note and the status words; it reads the new job state only when the server sends it, and until then the note states today's behaviour ("approved at once, in your name").
- Ask 53.3 (a): the valuation currency starts empty and is required.
- Ask 53.4 (a): valuation rates show their recorded currency (no change).

With those answers, rulings 1–25 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise: Ask 53.1 (b) drops the "In force" badge (P5); (c) drops the head line too. Ask 53.2 (a) keeps the note's present wording permanently and drops P27's approval states; (c) needs its own proposal. Ask 53.3 (b) preselects USD in P22; (c) keeps IRR. Ask 53.4 (b) needs the server's two figures and the currency switch on the profile page (its own task list).

Build after page 52 on the same branch (shared `PlanningPage`, `FormDialog`); `AreaTabs` is changed once here and serves page 55 and the master-data link row too.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted (`TableCard`, `DecisionInfo`, `InfoMark` lose their last callers here and on page 55; delete them only with the owner's go).
- No business figure in the browser: in force, per-second rates, counts and values are the server's; nothing is converted between currencies.
- Every request body stays its DTO; the approve request (`action`, `supersede`) is unchanged.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Page 52's shared changes: `FormDialog` (40 px, description line), the `SETUP_GATE` eyebrow in `production-planning.tsx`.
- Shared pieces already built: `PageHeader eyebrow`, `PageBand` (`summary`), `BandSelect`, `BandReadOnlyField`, `ObjectSearchSelect` (`mode="single"`, `size`), `PageFootStrip`, `Section framed` + `help` + `titleHidden`, `CardHelp`, `StackedCell`, `VersionStateBadge`, `StatusBadge`, `SelfDecisionBadge`, `ApproveButton`, `ConfirmDialog`, `ExitGlyph`, `DisabledReason`, `ReadOnlyHint`, `FormPart`, `PlantDateTimeField`, `DecimalInput`, `DurationText`, `Quantity`, `PersonName`, `tabLinkClass` / `TAB_ROW_CLASSES`, `formatShortDateTime`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| P1 | `src/features/ux-kit/page-layout/area-tabs.tsx` | 42 → ~50 | Links take `tabLinkClass(active)`, the row `TAB_ROW_CLASSES` (nav / list / item); opt-in `end?: ReactNode` at the row's far end (page 55's exit link); `aria-current` and test ids kept. Shared: master-data link row, Profiles & rates, Valuation (said once) |
| P2 | `src/features/plans-profiles-calendars/components/profiles-area-tabs.tsx` | 17 → 17 | First label "Profiles" |
| P3 | `src/features/plans-profiles-calendars/planning-page.tsx` | ~110 → ~110 | View `profiles`: `PageHeader eyebrow="Configuration" title="Profiles & rates"`, no `titleAside`, no `actions`; then `ProfilesAreaTabs`, the tab's panel and its `PageFootStrip` ("Grade transitions", "Streams"; none on Streams). Plans view untouched; `HeaderActions` and `DecisionInfo` imports leave |
| P4 | `src/features/plans-profiles-calendars/profiles/profiles-band.tsx` (new) | — → ~60 | `PageBand label="Profiles scope" summary`: Profiles tab `BandSelect` "All units" (`label="Unit"`, `id="profileUnitFilter"`) and "All products" (`label="Product"`, `id="profileProductFilter"`); other tabs one `BandSelect` "Choose a unit" (`id="transitionUnit"` / `"streamUnit"`), `openOnFocus` while empty; values through `useUnitParam` / `useSearchParam('productId')` |
| P5 | `src/features/plans-profiles-calendars/components/version-cell.tsx` (new) | — → ~45 | `VersionCell({ version, state, inForce, imported, people })`: "Version n" + `VersionStateBadge` + "Imported" (neutral `StatusBadge`) + "In force" (info `StatusBadge`, only when `inForce === true`); `title` "Drafted by … · Approved by … · <date>" when `people` is given |
| P6 | `src/features/plans-profiles-calendars/profiles/profiles-tab.tsx` | 85 → ~70 | `ProfilesBand`; `Section framed title="Profiles" titleHidden actions={<ProfileActions/>} help={profilesHelp(…)}`; columns from P7 by `useMediaQuery('(min-width: 640px)')`; `data-testid="profiles-tab"`, `profile-row` kept |
| P7 | `src/features/plans-profiles-calendars/profiles/profile-list-columns.tsx` (new) | — → ~80 | Wide: Profile · Operating mode · Version (`VersionCell`) · Capacity model · Effective (`formatShortDateTime` range, full instants in `title`); narrow: one `StackedCell` column (ruling 25) |
| P8 | `src/features/plans-profiles-calendars/profiles/profiles-header-actions.tsx` | 48 → ~45 | `ProfileActions` order: "Import rates" (outline), "New profile" (primary), `ReadOnlyHint`; `ADD` per tab removed (each card holds its own add) |
| P9 | `src/features/plans-profiles-calendars/profiles/transition-standards-tab.tsx` | 103 → ~95 | `ProfilesBand`; `Section framed title="Transition standards" titleHidden actions={<AddTransitionStandard/>} help`; columns Grade change · Applies to (`appliesTo(s)`: "Any catalyst · Normal") · Version (`VersionCell`) · Reference · Reference off-grade ("Time share") · Evidence ("Not stated") · Effective · Actions (approvers only); stacked narrow; the "choose a unit" empty state kept; `transition-standard-row` kept |
| P10 | `src/features/plans-profiles-calendars/profiles/add-transition-standard.tsx`, `streams/add-unit-stream.tsx` | 28, 28 → ~35, ~35 | Rendered in their card heads; with no unit: the button disabled with `DisabledReason` "Choose a unit first." after it (ruling 7, 8) |
| P11 | `src/features/plans-profiles-calendars/streams/unit-streams-tab.tsx`, `stream-runs-panel.tsx` | 94, 74 → ~95, ~80 | `ProfilesBand`; `Section framed` cards "Streams" (titleHidden; "Add stream" in the head) and "Stream runs" ("Record run" primary, its reason after it); Actions only for approvers; Lot "Not recorded", End "Running"; stacked narrow |
| P12 | `src/features/plans-profiles-calendars/profiles/version-actions.tsx` | 135 → ~140 (split if over) | "Approve" → "Approve…" opening `ConfirmDialog` (`approve-confirm.tsx`, new, ~60): title by `NOUN`, the texts of ruling 10, the supersede checkbox inside ("End the approved version it overlaps at this version's start", `data-testid="supersede"` kept), the refusal inside; "Retire" → "Retire…" (destructive look); `approve-version` kept on the opening button. Shared with flow routes and unit impact rules (pages 48, 51): the same dialog there, said once |
| P13 | `src/features/plans-profiles-calendars/profiles/profile-page.tsx` | 42 → ~55 | `PageHeader eyebrow="Configuration" title="Profile"` (`breadcrumbs={false}`, document title "<profile> · profile"); the tab row; `ProfileBand` (P14); `ProfileDetail` |
| P14 | `src/features/plans-profiles-calendars/profiles/profile-band.tsx` (new) | — → ~65 | `PageBand label="Profile" summary`: `ObjectSearchSelect mode="single" label="Profile"` over `usePagedProfiles` pages read on use ("<unit> × <product> · <mode> · Version n"), navigates with `?back=`; end "All profiles ↗" (`useProfilesBack().to`) |
| P15 | `src/features/plans-profiles-calendars/profiles/profile-detail.tsx` | 65 → ~110 | `Section framed id="profile-version" title="Version n"`: `titleAside` badges; actions "Edit draft" / "Approve…"; help; head line `ProfilePeople` (names via `PersonName`, date with the year, `SelfDecisionBadge`); facts list Quantity unit · Rate timebase · Capacity model · Effective; `LegacyValues` as an info note ("not recorded" for missing); `RetireFoot` ("Retire…" or "Retired: kept as history.") apart |
| P16 | `src/features/plans-profiles-calendars/profiles/rate-table.tsx` | 115 → ~110 | `Section framed title="Rates"`, "Add rate version" primary in the head, help; Version via `VersionCell` (imported, in force, people); stacked narrow; anchors, `FocusedListNotice`, "Load older rate versions" kept |
| P17 | `src/features/plans-profiles-calendars/profiles/valuation-rate-table.tsx` | 108 → ~110 | `Section framed title="Valuation rates"`, "Add valuation rate" primary (finance maintainers), help; `LegacyCost` as a warning note with `StatusBadge tone="warning"`; Version via `VersionCell`; value as recorded; stacked narrow |
| P18 | `src/features/plans-profiles-calendars/profiles/profile-editor-page.tsx` | 52 → ~75 | Headers "New profile" / "Edit draft" (eyebrow); the tab row; edit: `BandReadOnlyField`s (profile, mode, "Version n · Draft"); a non-draft version → `NotDraftNotice` (ruling 17) with "Profile ↗" |
| P19 | `src/features/plans-profiles-calendars/profiles/profile-editor.tsx` | 113 → ~110 | `Section framed title="Details" help`; `FormPart`s "Profile" (new only), "Rates", "Validity"; 40 px (`NativeSelect size="form"`); hints of ruling 16; buttons kept |
| P20 | `src/features/plans-profiles-calendars/profiles/rate-form.tsx`, `transition-standard-form.tsx`, `streams/unit-stream-form.tsx`, `streams/stream-run-form.tsx` | 68, 88, 58, 60 → same | `compact` removed, `NativeSelect size="form"`, hints; fields, defaults and validation unchanged |
| P21 | Dialog callers (`rate-table.tsx`, `valuation-rate-table.tsx`, `add-transition-standard.tsx`, `add-unit-stream.tsx`, `stream-runs-panel.tsx`) | — | `info` texts of ruling 15 (rendered as the description line by page 52's `FormDialog`) |
| P22 | `src/features/plans-profiles-calendars/profiles/valuation-rate-form.tsx`, `model/profile-form.ts` | 90, 146 → ~92, ~150 | `currency: ''` at start, placeholder "Choose a currency", `validateValuationForm` → "Choose the currency of this value." when empty and not a ratio basis (Ask 53.3) |
| P23 | `src/features/plans-profiles-calendars/profiles/rate-import-page.tsx` | 74 → ~90 | Header (eyebrow); the tab row; `Section framed title="Rate file" help`: Kind (`size="form"`), Document reference (hint), "CSV file", "Or paste the lines" (own labels), `ImportNote` (P24), Import + Cancel, `DisabledReason` after the buttons |
| P24 | `src/features/plans-profiles-calendars/profiles/import-note.tsx` (new) | — → ~25 | The note of ruling 18: today's words, or "The imported rates wait for another manager approver." when the server advertises the approval step |
| P25 | `src/features/plans-profiles-calendars/profiles/rate-import-status.tsx` | 47 → ~70 | `Section framed title="Import status"`; `StatusBadge` per state (`IMPORT_STATE_TONES`); "Forecast FC-2026-11, revision 2"; `importCountsText(counts)` (P26); refused lines kept; "Import accepted: waiting to start…" |
| P26 | `src/features/plans-profiles-calendars/model/rate-import.ts`, `profiles/rate-import-result.ts` | 20, 36 → ~45, ~36 | `importCountsText`: "42 lines read · 40 imported · 2 earlier versions retired", zeros left out, one source for the status card and the result dialog |
| P27 | `src/api/v2/types/profiles.ts`, `src/api/v2/queries/profiles.ts` | +10 | `inForce?: boolean` on `ProfileView`, `RateView`, `ValuationRateView`; `RateImportView.state` accepts `awaiting_approval` (Ask 53.2 (b)) with its label "Waiting for approval" (warning) |
| P28 | `src/features/plans-profiles-calendars/model/profiles-help.ts` (new) | — → ~110 | `profilesHelp`, `transitionsHelp`, `streamsHelp`, `runsHelp`, `profileVersionHelp`, `ratesHelp`, `valuationRatesHelp`, `profileFormHelp`, `rateFileHelp` → `CardHelpContent`; eyebrows "Profiles & rates" / "Profile" / "Import rates"; no "server", "worker", "slice", "upsert" |
| P29 | `src/features/plans-profiles-calendars/model/decision-notes.ts` | ~16 → ~8 | The `profiles` note leaves (its sentences are in P28); `decisionNoteOf` returns null for every tab (kept for its tests until deletion is approved) |
| P30 | `src/app/routes/production-planning.tsx` | ~79 → ~83 | `SETUP_GATE` on `/setup/profiles` and `/planning/profiles/…`; `requires: 'canWriteProfiles', gateTitle: 'Profile editing'` on `…/:profileId/edit`; `requires: 'canApproveProfiles', gateTitle: 'Rate import'` on `/planning/profiles/import` |

Every touched component stays under 150 lines.

## Tests to write first

T1 — `src/features/plans-profiles-calendars/page53-profiles-list.test.tsx` (new; `PlanningPage view="profiles"` at `/setup/profiles`; fixtures: the two HDPE-TRAIN profiles (`inForce: true`), a draft version 2 of grade A, a transition standard, units and products)
- `header`: eyebrow "Configuration" above "Profiles & rates"; no `decision-banner`, `rate-import` or `profile-new` inside the `header` element.
- `tab row`: links "Profiles" (current, `aria-current="page"`, the selected-surface class), "Grade transitions", "Streams"; the foot strip reads "Next: Grade transitions" on Profiles, "Next: Streams" on Grade transitions, none on Streams.
- `band`: group "Profiles scope" with comboboxes "Unit" ("All units") and "Product" ("All products"); no `label` elements with those words; narrow → one button "All units · All products"; on Grade transitions one combobox "Unit" reading "Choose a unit".
- `card head`: `rate-import` (outline) then `profile-new` (primary) then "About this card: Profiles" as reza; as bahram only `profile-new`; as `actAs('viewer')` the Read-only hint; as sara none.
- `columns`: Profile · Operating mode · Version · Capacity model · Effective; the version cell reads "Version 1" with `version-state` approved and "In force"; the draft row has no "In force"; Effective reads "17 Oct 06:00 – open-ended" with both instants in `title`.
- `phone rows`: narrow → one column; the first stacked cell holds the profile, "Normal · Single stream", the version with its badges and the effective range.
- `transitions`: "Add transition standard" disabled with "Choose a unit first." before a unit is chosen; after, enabled for writers; the row reads "Any catalyst · Normal", "Time share", "Not stated"; as sara no Actions column.
- `streams`: "Record run" disabled with its reason beside it when no stream exists; sara (period writer) sees it, farid does not; the run row reads "Not recorded" for a lot and "Running" for an open run.
- `help`: the Profiles help contains "Plans need approved rates: there is no default rate." and the rate-kind sentences.

T2 — `src/features/plans-profiles-calendars/page53-profile-page.test.tsx` (new; `ProfilePage` at `/planning/profiles/p1?back=…`; grade A with the captured rates and valuation rates, `createdBy: bahram`, `approvedBy: reza`)
- `header and band`: eyebrow "Configuration", h1 "Profile"; no "Back to Profiles & rates", no breadcrumb; combobox "Profile" reading "HDPE Extruder 1 × HDPE grade A · Normal · Version 1"; "All profiles" with `[data-exit-glyph]` and the `back` address; the tab row with "Profiles" current.
- `version card`: `#profile-version` is the card; heading "Version 1" with "Approved" and "In force"; head line "Drafted by Bahram · Approved by Reza · 18 Oct 2026 15:59"; facts "t", "per hour", "Single stream", "17 Oct 2026 06:00 – open-ended"; "Retire…" outside the head, for approvers only.
- `approve`: on a draft rate version reza clicks "Approve…": the dialog "Approve rate version 3?" shows "New plans and calculations from its start use this version." and the supersede checkbox; confirming posts `{ action: 'approve', supersede: false }`; ticking posts `supersede: true`; a 409 overlap shows inside the dialog; on his own version the button is disabled with the separation-of-duties reason beside it.
- `rates`: Kind · Version · Rate · Per second · Effective · Actions for reza; no Actions for sara; an imported rate shows "Imported"; "Load older rate versions" when more pages exist; `#rate-<id>` lands on its row.
- `valuation rates`: "150.00 USD/t" as recorded; "Add valuation rate" for darya (finance maintainer), not for reza; Actions for kamran only; the seeded `legacy.standardRate` shows the warning badge "Unconfirmed earlier cost" and its sentence.
- `valuation dialog` (Ask 53.3): the currency select starts at "Choose a currency"; saving without one shows "Choose the currency of this value." and posts nothing; with USD posts `currency: 'USD'`; the rework-yield basis needs no currency.
- `phone`: narrow → the band is one button; the rates table stacks.

T3 — `src/features/plans-profiles-calendars/page53-profile-form.test.tsx` (new)
- `new`: h1 "New profile"; parts "Profile", "Rates", "Validity"; every control `h-10`; the result dialog as today.
- `edit`: h1 "Edit draft"; band "HDPE Extruder 1 × HDPE grade A", "Normal", "Version 2 · Draft"; no Unit, Product or Operating mode fields; the PATCH body unchanged in shape.
- `not a draft`: `/planning/profiles/p1/edit` on an approved version shows "Version 1 is approved: approved versions never change. …" and no form.
- `gate`: as sara the edit route shows the gate "Profile editing" under the eyebrow "Configuration".

T4 — `src/features/plans-profiles-calendars/page53-rate-import.test.tsx` (new)
- `gate`: as sara `/planning/profiles/import` shows the gate "Rate import"; as reza the card "Rate file".
- `fields`: "Kind", "Document reference" (with its hint), "CSV file", "Or paste the lines" each with its own label; "Import" disabled with "Choose a file and enter its document reference first." after it.
- `note`: today's words visible above Import; with the server's approval step advertised, "The imported rates wait for another manager approver.".
- `status`: a completed job shows a success `StatusBadge` "Completed" and "42 lines read · 40 imported · 2 earlier versions retired"; zero retired leaves that part out; a queued job reads "Import accepted: waiting to start…"; `awaiting_approval` reads "Waiting for approval" (warning).

T5 — `src/features/ux-kit/page-layout/area-tabs.test.tsx` (new or nearest)
- current tab has `aria-current="page"` and the `tabLinkClass(true)` classes; the row has `TAB_ROW_CLASSES.nav`; `end` renders at the row's far end; one tab renders nothing (as today).

T6 — `src/features/plans-profiles-calendars/model/profiles-help.test.ts`, `model/rate-import.test.ts` (extend)
- help parts in order without the banned words; `importCountsText` zero handling.

T7 — `src/app/routes/route-gates.test.tsx` (extend)
- the profiles routes carry the eyebrow; `…/edit` requires `canWriteProfiles`; `/planning/profiles/import` requires `canApproveProfiles`.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/plans-profiles-calendars/profiles/profiles-cleanup.test.tsx` (lines 81–145) | ⓘ beside the title → the card help; Import rates / New profile / Add transition standard / Add stream → card heads; dialogs `h-9` → `h-10` and the ⓘ → the description line; Retire still asks first ("Retire…") |
| `src/features/plans-profiles-calendars/page33-plans-list.test.tsx` (line 194) | Drop the profiles-view assertion of Ask 33.1 (the view is redesigned) |
| `src/features/plans-profiles-calendars/setup-navigation.test.tsx` (lines 63–83) | "Back to Profiles & rates" → "All profiles" at the band end; "the area tab row stays, Profiles & rates highlighted" → "Profiles" highlighted |
| `src/features/plans-profiles-calendars/save-feedback.test.tsx`, `qa-planning-forms.test.tsx`, `qa-planning-retest.test.tsx`, `planning-capabilities.test.tsx`, `planning-flows.test.tsx`, `streams/add-dialogs.test.tsx`, `result-back-target.test.ts` | Approve needs the confirm click; the valuation form needs a currency; labels by accessible name; run all |
| `src/features/finance/finance-area-tabs.test.tsx` | The tab look changes with `AreaTabs` (page 55 owns the rest) |
| `src/features/master-data/**` tests that read the link row classes (if any) | `AreaTabs` classes; run the master-data folder |
| `src/app/routes/route-gates.test.tsx` | T7 |
| `e2e/personas/masterdata-1-master-data.spec.ts`, `masterdata-3-planning.spec.ts`, `manager-1-plans.spec.ts`, `hdpe-governance.spec.ts`, `manager-4-finance-flags.spec.ts`, `e2e/a11y.spec.ts` | Test ids stay; approve needs the confirm click; label lookups by accessible name. Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageHeader`, `PageBand`, `BandSelect`, `BandReadOnlyField`, `ObjectSearchSelect`, `PageFootStrip`, `Section framed`, `CardHelp`, `DataTable`, `StackedCell`, `VersionStateBadge`, `StatusBadge`, `SelfDecisionBadge`, `ApproveButton` / `approvalAccess`, `ConfirmDialog`, `ExitGlyph`, `DisabledReason`, `ReadOnlyHint`, `FormPart`, `PlantDateTimeField`, `DecimalInput`, `DurationText`, `Quantity`, `PersonName`, `FormDialog` (page 52), `useAnchorFocus` / `useSeekAnchor` / `FocusedListNotice`, `withReturnTo` / `useReturnTo`, `useMediaQuery`, `useSearchParam` / `useUnitParam`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `AreaTabs`: the shared tab look and an opt-in `end` — every Setup area with a link row changes look (master-data entries, Profiles & rates, Valuation).
- `VersionActions`: "Approve…" with a confirmation, "Retire…" — also on flow routes (page 48) and unit impact rules (page 51).
- `PlanningPage`: the profiles view only.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Ask 53.1 (a):** `inForce` on the profile, rate and valuation rate views (`v2/profiles/profile-v2.view.ts` and the rate views): per profile key, per rate kind, per valuation basis, the approved version whose validity covers now; additive; OpenAPI snapshot (`npm run openapi:v2:update`).
- **Ask 53.2 (b):** rate imports wait for approval: the worker validates and stores the rows as one import `awaiting_approval` (rows not yet approved, the earlier revision not yet retired); `POST /rate-imports/:id/approve` and `…/return` for `PROFILE_APPROVERS`, never the importer (SuperAdmin with `selfDecided`); a Pending approvals kind "Rate import" linking to the import's status; approval applies the rows and retires the earlier revision in one transaction; migration with `down`; integration test on the throwaway test database.
- **Ask 53.3 (a):** no backend change: the DTO already requires `currency` for every money basis (`v2/profiles/rate-v2.dto.ts`, `ValidateIf` basis ≠ `rework_yield`); only the form's preselection goes.
- **Valuation rates on the Valuation page:** page 55 Ask 55.4.
- **The approval inbox's old links** `/planning?tab=transitions|streams…` redirect to this page with the anchor; unchanged (page 41).
- **Records outside this folder** at the records step: `word-changes.md` (ruling 19), `changes-tracker.md`, the `page-order-rest.md` tick, `plans/DECISIONS.md` (Asks 53.1–53.4).
- **Live captures and plant e2e:** on the :8071 preview, after the owner's go for any seeding (a draft rate version, a transition standard, a stream, an import; CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `plans-profiles-calendars` (page53-*, profiles-cleanup, setup-*, save-feedback, qa-*, planning-*, streams), `ux-kit/page-layout` (area-tabs), `finance` (finance-area-tabs), `master-data`, `app/routes` (route-gates).
- [ ] Screenshots on the :8071 preview: HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night, the three tabs, the grade A profile page, the form and the import page; reza, sara, leila, farid, neda, omid at 1440 (and darya, kamran on the profile page); the demo plant at 1440 and 390; one help dialog; the approve confirmation; the phone sheet. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Profiles & rates" + ⓘ + buttons | eyebrow "Configuration", title "Profiles & rates"; buttons in the cards |
  | Tab row | "Profiles & rates · Grade transitions · Streams" | "Profiles · Grade transitions · Streams" |
  | List | Unit × product · … · Version · … · State | Profile · … · Version (with state, in force) · … |
  | Transitions | Catalyst family · Operating mode · "any" | Applies to · "Any catalyst · Normal" |
  | Approve | "Approve" + "Supersede the approved predecessor" | "Approve…" → dialog, "End the approved version it overlaps at this version's start" |
  | Valuation currency | IRR preselected | "Choose a currency" |
  | Import | "Import accepted — waiting for the worker…" · "Rows: 42 · Inserted: 40 · …" | "Import accepted: waiting to start…" · "42 lines read · 40 imported · …" |
  - A `changes-tracker.md` entry; the `page-order-rest.md` tick for page 53.
  - A local commit on `feat/forge-redesign`.
