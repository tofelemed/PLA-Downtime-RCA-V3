# Build tasks — page 52 (Calendars & crews: `/setup/calendars`, `/planning/calendars/new`, `/planning/calendars/:versionId`, `…/edit`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 52.1 (a): an `inForce` badge and the drafter / publisher line. The frontend reads optional `inForce` and `createdBy` fields and shows them only when present; until the server sends them, the help carries the rule and the line names the publisher alone (`publishedBy`, `publishedAt` are sent today).
- Ask 52.2 (a): the site view names the units on their own calendar, from a new server read; the frontend line renders only when the read answers.
- Ask 52.3 (b): separation of duties on publish (drafter ≠ publisher, SuperAdmin excepted). The frontend disables "Publish…" for the drafter once `createdBy` is sent; the server check is a backend item below.

With those answers, rulings 1–25 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise: Ask 52.1 (b) drops the "In force" badge (task C4) and keeps the publisher line; (c) drops both. Ask 52.2 (b) drops task C5's line and keeps the help sentence. Ask 52.3 (a) drops the drafter's disabled reason in task C14; (c) needs its own proposal.

Build pages 52 and 53 on one branch, 52 first: both change `PlanningPage`, `FormDialog` and the shared `AreaTabs` (page 53, page 55) only by opt-in.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted (`TableCard` and `DecisionInfo` stay for page 53 until it is built; delete them only with the owner's go).
- No business figure in the browser: in force, scheduled time, durations, differences and warnings are the server's; day names come from the stored ISO weekdays and the plant `weekStart`.
- Every request body stays the DTO it is today (`whitelist + forbidNonWhitelisted`).
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageHeader eyebrow`, `PageBand` (`summary`), `BandSelect` (`widthClass`), `BandReadOnlyField`, `ViewRow`, `PageFootStrip`, `Section framed` + `help`, `CardHelp` / `CardHelpContent`, `StackedCell`, `VersionStateBadge`, `StatusBadge`, `ExitGlyph`, `DisabledReason`, `ReadOnlyHint`, `FormPart` (`FORM_SELECT_CLASS`), `DateInput`, `TimeInput`, `DurationText`, `ConfirmDialog`, `withReturnTo` / `useReturnTo` / `useCurrentAddress`, `useMediaQuery`, `useSearchParam` / `useUnitParam`, `formatShortDate` / `formatShortDateTime` (`lib/dates/short-date.ts`), `weekdayLabels` / `weekStartIndex` (`ux-kit/date-inputs/calendar-month-model.ts`).
- The plant `weekStart` from the plant record the shell already holds (the same value `CalendarMonthGrid` reads).

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| C1 | `src/features/plans-profiles-calendars/planning-page.tsx` | 107 → ~110 | View `calendars`: `PageHeader eyebrow="Configuration" title="Calendars & crews"`, no `titleAside`, no `actions`; renders `CalendarsView` (C2). The plans view is untouched (page 33 as built); the profiles view is page 53's |
| C2 | `src/features/plans-profiles-calendars/calendars/calendars-view.tsx` (new) | — → ~70 | `ViewRow param="view"` ("Calendar versions" / "Crews", label "Views"); renders `CalendarVersionsView` or `CrewsView`; `PageFootStrip next="Crews"` on the first view (ruling 2) |
| C3 | `src/features/plans-profiles-calendars/calendars/calendars-tab.tsx` → `calendar-versions-view.tsx` (rename by new file; old one re-exports until tests move) | 51 → ~85 | `PageBand label="Calendar" summary={…}` with `BandSelect id="calendarScope" label="Calendar of"` ("Site calendar" + units, `sm:w-56`); `Section framed title="Calendar versions" actions={<CalendarsHeaderActions/>} help={calendarVersionsHelp(…)}`; head line from C5; empty texts of ruling 8; `data-testid="calendars-tab"` kept |
| C4 | `src/features/plans-profiles-calendars/calendars/calendar-version-list.tsx` | 44 → ~90 | Columns Version (`VersionCell`: "Version n" + `VersionStateBadge` + `StatusBadge tone="info"` "In force" when `inForce === true`) · Effective (`formatShortDate` range, "open-ended", full dates in `title`) · Shifts ("3 shifts") · Time zone (only when some row's zone ≠ plant zone); narrow: one `StackedCell` column (ruling 6); `calendar-version-row` kept |
| C5 | `src/features/plans-profiles-calendars/calendars/own-calendar-line.tsx` (new) | — → ~40 | "Own calendar: <unit> ↗ · …" or "Every unit uses the site calendar." from `useOwnCalendarUnits(siteId)` (C17); renders nothing while the read is absent or fails (ruling, Ask 52.2) |
| C6 | `src/features/plans-profiles-calendars/calendars/calendars-header-actions.tsx` | 30 → 30 | Unchanged in code; rendered in the card head (C3) |
| C7 | `src/features/plans-profiles-calendars/calendars/crews-view.tsx` (new; from `crew-rotation-editor.tsx`) | — → ~110 | `PageBand label="Crew"` with `BandSelect id="crewSelect" label="Crew"` ("Choose a crew", `openOnFocus` when none), `?crewId=` through `useSearchParam`; `Section framed title="Rotations" titleHidden actions={<AddActions/>} help={crewsHelp()}`; `AddActions`: "Add crew" outline, "Add rotation" primary, `DisabledReason` after it (ruling 10); rotation table columns Effective · Cycle day 1 · Shift cycle (`cycleWords`), stacked narrow; the three empty states with ruling 10's words |
| C8 | `src/features/plans-profiles-calendars/calendars/crew-rotation-editor.tsx` | 109 → re-export | Re-exports `CrewsView` pieces for the existing tests until they move; no behaviour |
| C9 | `src/features/plans-profiles-calendars/model/crew-cycle.ts` | 11 → ~18 | `cycleWords(cycle)` → "A, B, C", null → "off"; `cycleOf` / `cycleText` unchanged (the dialog format) |
| C10 | `src/features/plans-profiles-calendars/components/form-dialog.tsx` | 49 → ~45 | Drops `[&_input]:h-9 [&_select]:h-9`; `info` renders as one muted line under the title (`DialogDescription`), not a `KpiInfo` (ruling 13). Callers on pages 52, 53, 55 pass the same text |
| C11 | `src/features/plans-profiles-calendars/calendars/crew-dialog.tsx`, `rotation-dialog.tsx` | 47, 67 → same | `className="h-9"` and `compact` removed; info texts of ruling 13; the cycle hint "Shift names separated by commas; “-” is a day off." under the field |
| C12 | `src/features/plans-profiles-calendars/calendars/calendar-editor-page.tsx` | 133 → ~140 | Headers of ruling 14 (eyebrow, no `back`, no `description`, `breadcrumbs={false}`, document title with the object); renders `CalendarVersionBand` (C13); a view page for a published version or a reader renders `CalendarVersionView` (C15), an editable draft or `/new` renders `CalendarEditor` (C14); `Workspace` keeps the preview and the publish dialog |
| C13 | `src/features/plans-profiles-calendars/calendars/calendar-version-band.tsx` (new) | — → ~75 | `PageBand label="Calendar version" summary={…}`: `BandReadOnlyField` scope ("Site calendar" / "<unit> · own calendar"); `BandSelect id="calendarVersion" label="Version"` over `useCalendarVersionPage(scope)` rows ("Version 2 · Published"; navigates with `?back=`); end "All calendars ↗" (`ExitGlyph`, the `back` address); new/edit modes: read-only fields only, empty end (ruling 15) |
| C14 | `src/features/plans-profiles-calendars/calendars/calendar-editor.tsx` | 147 → ~120 | `Section framed title="Details"` with `FormPart`s Calendar · Shifts · Holidays · Exclusions; 40 px controls (no `compact`); labels and hints of rulings 18 and 22; buttons "Save draft" (primary, `DisabledReason` "Nothing to save yet.") and "Cancel"; "Publish" moves to `PublishCard` (C16); "Preview" moves to the preview card (C18); "New version from this" moves to the version card (C15) |
| C15 | `src/features/plans-profiles-calendars/calendars/calendar-version-view.tsx` (new) | — → ~120 | Read-only cards: "Version n" (`VersionStateBadge`, "In force", head line `PublishedLine`: "Drafted by … · Published by … · 28 Oct 2026 10:05" through `PersonName`, drafter only when `createdBy` is sent; facts Time zone · Production day starts · Effective with the year; action "New version from this" primary for writers; help), "Shifts" (Name · Start · End · Days, stacked narrow), "Holidays and exclusions" (two tables, "No holidays." / "No exclusions."); the readers' line when a reader opens a draft (`calendar-view-only`), `calendar-immutable` text into the help |
| C16 | `src/features/plans-profiles-calendars/calendars/publish-card.tsx` (new) | — → ~80 | `Section framed title="Publish"`: "Draft: not published yet."; "Publish…" primary; `DisabledReason` "Save the draft first: publishing uses the stored draft." / the separation-of-duties reason when `createdBy === currentUser && !isSuperAdmin`; `ConfirmDialog` with ruling 21's words; on confirm `editor.publishStored()` and the existing result dialog; `calendar-publish` kept on the button |
| C17 | `src/api/v2/queries/calendars.ts`, `src/api/v2/types/calendars.ts` | +20 | `CalendarVersionView.inForce?: boolean`, `createdBy?: string \| null`; `useOwnCalendarUnits(siteId)` reading the read of Ask 52.2 (path per the backend item; `enabled` only when the server advertises it, else no request) |
| C18 | `src/features/plans-profiles-calendars/calendars/calendar-preview-panel.tsx` | 97 → ~110 | `Section framed title="Preview" help={previewHelp()}`; controls Unit · First production day · Last production day (40 px) · "Preview" (outline; `data-testid="calendar-preview-run"`, also `calendar-preview-submit`), which asks the editor for `candidate()` itself (no separate step; `request` prop dropped); `previewBlockedReason` loses its first branch; the result line from `previewSummary(view)` (C19); one warning note; empty "No preview yet: choose the days and Preview." |
| C19 | `src/features/plans-profiles-calendars/model/calendar-preview.ts` | 65 → ~95 | `previewSummary(view, count)`: "Scheduled <DurationText> over n shifts (<zone>, +03:30)" + "No change from what is stored" or the non-zero differences; `offsetsDiffer(view)`; words of ruling 22 in `warningText` unchanged |
| C20 | `src/features/plans-profiles-calendars/calendars/calendar-preview-table.tsx` | 55 → ~85 | Columns Production day · Shift · Interval (short form) · Duration · Scheduled ("Yes" / "Excluded: <kind>, <reason>"); UTC offset only when `offsetsDiffer`; stacked narrow |
| C21 | `src/features/plans-profiles-calendars/calendars/shift-templates-editor.tsx` | 65 → ~110 | Visible labels per field (Name* · Start* · End* · Days), 40 px; `DaysField`: "Every day" checkbox + seven toggles in the plant week order, reading and writing the same `days` text (ISO, "" = every day); "Next day" / "Next day (24 h)" hints; "Remove shift n" ghost |
| C22 | `src/features/plans-profiles-calendars/model/calendar-days.ts` (new) | — → ~45 | `dayToggles(weekStart)` → ordered `{ iso, short }`; `daysTextOf(isoList)`; `daysWords(days, weekStart)` → "Sat, Sun, Mon" / "Every day"; validation message "Choose at least one day, or Every day." replaces the ISO text in `calendar-draft.ts` |
| C23 | `src/features/plans-profiles-calendars/calendars/holidays-editor.tsx`, `exclusions-editor.tsx` | 91, 54 → ~95, ~60 | 40 px controls; reduced-hours windows under a rule, not a bordered box; the exclusions legend becomes the part hint "On the calendar's clock (Asia/Tehran)." |
| C24 | `src/features/plans-profiles-calendars/model/calendar-draft.ts` | 136 → ~138 | Only the weekday message (C22); defaults, validation and bodies unchanged |
| C25 | `src/features/plans-profiles-calendars/model/calendar-help.ts` (new) | — → ~90 | `calendarVersionsHelp({ inForceKnown })`, `crewsHelp()`, `versionCardHelp()`, `detailsHelp()`, `previewHelp()`, `publishHelp()` → `CardHelpContent`, eyebrows "Calendars & crews" / "Calendar version"; no "server", "template", "override", "instance" |
| C26 | `src/features/plans-profiles-calendars/model/decision-notes.ts` | 22 → ~16 | The `calendars` note leaves (its corrected words are in C25); the `profiles` note stays for page 53 |
| C27 | `src/app/routes/production-planning.tsx` | 75 → ~79 | `SETUP_GATE = { gateEyebrow: 'Configuration' }` spread into `/setup/calendars` and the three `/planning/calendars/…` routes (ruling 23) |

Every touched component stays under 150 lines.

## Tests to write first

T1 — `src/features/plans-profiles-calendars/page52-calendars-list.test.tsx` (new; `PlanningPage view="calendars"` at `/setup/calendars`; fixtures: the HDPE-TRAIN site calendar version 1 (Asia/Tehran, `effectiveFrom 2026-10-17`, 3 shifts, published, `inForce: true`), Extruder 1's own versions 2 (`2026-10-28`, 1 shift, `inForce: true`) and 1, crews A/B/C with one rotation; plant `weekStart: 'saturday'`)
- `header`: eyebrow "Configuration" above h1 "Calendars & crews"; no `decision-banner`, no `calendar-new` inside the `header` element.
- `views`: a views row with "Calendar versions" (current) and "Crews"; choosing Crews writes `view=crews`; the foot strip reads "Next: Crews" on the first view only.
- `band`: a group "Calendar" holds a combobox named "Calendar of" reading "Site calendar"; no `label` element reads "Calendar of"; narrow → one button "Site calendar"; at `?unitId=u1` it reads "HDPE Extruder 1".
- `card`: heading "Calendar versions"; `calendar-new` (href keeps `unitId` and `back`) and "About this card: Calendar versions" in its head, the help last; as `actAs('viewer')` the Read-only hint, as `actAs('production_accountant')` neither.
- `columns`: headers Version · Effective · Shifts (no Time zone); the cell reads "Version 1" with `version-state` `data-state="published"` and "In force"; Effective reads "17 Oct – open-ended" with the full dates in `title`; "3 shifts". A fixture row in `Europe/Berlin` brings the Time zone column back.
- `own calendars` (Ask 52.2): with the read answering `[u1]` the head line reads "Own calendar: HDPE Extruder 1" and its link sets `unitId=u1`; with the read absent, no line.
- `empty texts`: site with no version → "No site calendar version yet: shifts cannot be generated until one is published."; `?unitId=u2` with none → "HDPE Extruder 2 has no calendar of its own: the site calendar applies."; a failed list → error with Retry and no empty text.
- `phone rows`: narrow → one column; the first stacked cell holds "Version 1", its badges, "17 Oct – open-ended", "3 shifts".
- `crews view`: band combobox "Crew"; choosing Crew A writes `crewId`; the card head holds "Add crew" (outline) and "Add rotation" (primary) for writers; with no crew "Add rotation" is disabled and "Add a crew first." follows it; the rotation row reads "17 Oct – open-ended", "17 Oct", "A, B, C"; a cycle `['A', null]` reads "A, off".
- `help`: the versions help contains "keeps only the working windows entered" and not "does not shorten the shifts".

T2 — `src/features/plans-profiles-calendars/page52-calendar-version.test.tsx` (new; `CalendarVersionPage` at `/planning/calendars/v2`; the published Extruder 1 version 2 with `publishedBy: reza`, `createdBy: bahram`)
- `header`: eyebrow "Configuration", h1 "Calendar version"; no breadcrumb, no "Back to Calendars & crews", no "Back to calendars".
- `band`: read-only "HDPE Extruder 1 · own calendar"; combobox "Version" reading "Version 2 · Published", options newest first; choosing version 1 navigates to its page keeping `back`; "All calendars" at the end with `[data-exit-glyph]` and the `back` address.
- `version card`: heading "Version 2" with `version-state` and "In force"; the head line "Drafted by Bahram · Published by Reza · 28 Oct 2026 10:05"; facts Time zone "Asia/Tehran", Production day starts "00:00", Effective "28 Oct 2026 – open-ended"; no `input` in the card; "New version from this" for writers only.
- `shifts card`: row "Day", "00:00", "00:00 next day (24 h)", "Every day"; a template with `daysOfWeek [6,7,1,2,3]` reads "Sat, Sun, Mon, Tue, Wed" on a Saturday plant.
- `holidays card`: "No holidays." and "No exclusions." when both lists are empty.
- `preview`: one button "Preview" in the Preview card (`calendar-preview-run`); with unit and days set it posts `candidateVersionId`; the result line reads "Scheduled 3 d over 3 shifts (Asia/Tehran, +03:30) · No change from what is stored"; differences `{ added: 3 }` read "3 added" only; no UTC offset column when all offsets are +210; a column when one differs.
- `phone`: narrow → the band is one button "HDPE Extruder 1 · Version 2" (no-break space inside "Version 2").

T3 — `src/features/plans-profiles-calendars/page52-calendar-editor.test.tsx` (new; `/planning/calendars/d3/edit`, a stored draft; `/planning/calendars/new`)
- `details card`: heading "Details"; parts "Calendar", "Shifts", "Holidays", "Exclusions"; every input and select is `h-10`; labels "Production day starts at", "Effective from", "Effective to".
- `days`: "Every day" checked for a template with no days; unchecking shows seven toggles in the order Sat … Fri; choosing Sat and Sun saves `daysOfWeek: [6, 7]` in the PATCH body; checking "Every day" again saves no `daysOfWeek` key; nothing chosen shows "Choose at least one day, or Every day.".
- `buttons`: one primary "Save draft", disabled with "Nothing to save yet." beside it until a field changes; "Cancel" goes to `back`.
- `publish card`: "Publish…" disabled with "Save the draft first: publishing uses the stored draft." while edited; enabled when clean; opens "Publish calendar version 3?" with ruling 21's text; confirming posts `…/publish` and opens "Calendar published"; for the drafter (`createdBy` = current user, not SuperAdmin) disabled with "You drafted this version: another calendar writer publishes it (separation of duties)."; for SuperAdmin enabled.
- `new mode`: h1 "New calendar version"; band reads "Site calendar" (or the unit) and no version select; no Publish card.

T4 — `src/features/plans-profiles-calendars/model/calendar-days.test.ts`, `model/crew-cycle.test.ts`, `model/calendar-preview.test.ts` (extend), `model/calendar-help.test.ts` (new)
- day order for `saturday`, `monday`, unset (Saturday); `daysTextOf` round trip; `cycleWords`; `previewSummary` zero and non-zero parts; help parts in order without the banned words.

T5 — `src/app/routes/route-gates.test.tsx` (extend)
- `/setup/calendars`, `/planning/calendars/new` and `/planning/calendars/:versionId` carry `gateEyebrow: 'Configuration'`.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/plans-profiles-calendars/calendars/calendars-cleanup.test.tsx` (lines 67–170) | "ⓘ beside the title" → the help in the versions card; "New calendar version is beside the title" → in the card head; "Calendar of" found by accessible name; dialogs: `h-9` → `h-10`, the ⓘ → the description line; editor `h-9` dates → `h-10`; "the preview waits in a centred empty state" → the new empty words |
| `src/features/plans-profiles-calendars/calendars/holidays-editor.test.tsx` | Working windows: same fields and errors; the bordered box assertion (if any) → the rule |
| `src/features/plans-profiles-calendars/page33-plans-list.test.tsx` (line 194, "the Setup views stay as they are (Ask 33.1)") | The calendars view now has the eyebrow and no `decision-banner`; keep the assertion for the profiles view only until page 53 is built, then drop it |
| `src/features/plans-profiles-calendars/setup-navigation.test.tsx` (lines 85–96) | Back and Cancel still return to the same unit; "Back to Calendars & crews" → "All calendars" at the band end |
| `src/features/plans-profiles-calendars/save-feedback.test.tsx`, `qa-planning-forms.test.tsx`, `manual-and-holiday.test.tsx`, `planning-flows.test.tsx`, `planning-capabilities.test.tsx` | Calendar parts: Publish is in its card and asks first (add the confirm click); "Run preview" → "Preview"; field labels "Production day starts at"; run all |
| `src/features/plans-profiles-calendars/setup-pages-redirect.test.tsx` | Unchanged redirects; run |
| `src/app/routes/route-gates.test.tsx` | T5 |
| `e2e/plans-profiles-calendars-plan03.spec.ts`, `e2e/personas/masterdata-3-planning.spec.ts`, `e2e/personas/masterdata-1-master-data.spec.ts`, `e2e/personas/manager-1-plans.spec.ts`, `e2e/a11y.spec.ts` | Selectors by test id stay; label lookups "Calendar of", "Operational day starts at" → accessible name / "Production day starts at"; publish needs the confirm click. Not run on the shared plant without the owner's go (CLAUDE.md) |

## Shared pieces reused (no copies)

`PageHeader`, `PageBand`, `BandSelect`, `BandReadOnlyField`, `ViewRow`, `PageFootStrip`, `Section framed` + `help`, `CardHelp`, `DataTable`, `StackedCell`, `VersionStateBadge`, `StatusBadge`, `ExitGlyph`, `DisabledReason`, `ReadOnlyHint`, `FormPart`, `DateInput`, `TimeInput`, `DurationText`, `ConfirmDialog`, `PersonName`, `RefusalNotice`, `SaveRefusalAlert`, `useSaveResult`, `useUnsavedChangesGuard`, `withReturnTo` / `useReturnTo`, `useMediaQuery`, `useSearchParam`, `weekdayLabels`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `FormDialog`: 40 px controls and the info as a description line; it serves pages 52, 53 and 55 only.
- `PlanningPage`: the calendars view only; the plans view stays as page 33 built it.
- Route gates of `/setup/calendars` and `/planning/calendars/…`: eyebrow "Configuration".

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Ask 52.1 (a):** `inForce` (per calendar: the published version whose validity covers today, plant date) and `createdBy` on the calendar version view (`v2/calendars/calendar-v2.view.ts`); additive; OpenAPI snapshot (`npm run openapi:v2:update`).
- **Ask 52.2 (a):** the site's own-calendar units: an additive summary on `GET /calendar-versions?siteId=` (for example `ownCalendarUnitIds`) or `GET /calendar-versions/own-calendar-units?siteId=`; scoped by `RequestContext`; OpenAPI snapshot.
- **Ask 52.3 (b):** on `POST /calendar-versions/:id/publish`, refuse the drafter (`created_by`) with 403 `SEPARATION_OF_DUTIES` unless SuperAdmin (who gets `selfDecided`); integration test on the throwaway test database; HDPE-TRAIN data already follows it (Bahram drafted, Reza published).
- **Re-publishing with a reason** (server capability, not on screen): not added; a capability for the owner if ever wanted.
- **Records outside this folder** at the records step: `word-changes.md` (ruling 22's words, the empty texts), `changes-tracker.md`, the `page-order-rest.md` tick, `plans/DECISIONS.md` (Asks 52.1–52.3).
- **Live captures and plant e2e:** on the :8071 preview, after the owner's go for any seeding (a draft version to show the editor and the Publish card; CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `plans-profiles-calendars` (page52-*, calendars-cleanup, holidays-editor, setup-*, save-feedback, qa-planning-forms, planning-*), `app/routes` (route-gates).
- [ ] Screenshots on the :8071 preview: HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night, list, Crews view and the Extruder 1 version 2 page; reza, sara, leila, farid, neda, omid at 1440; the demo plant at 1440 and 390; one help dialog; the phone sheet. No sideways scroll at 390. The shell note of UI review 33.5 (the plant name and the time-zone warning at 390 on the demo plant) is unchanged: this page adds no header item.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | List header | "Calendars & crews" + ⓘ + "New calendar version" | eyebrow "Configuration", title "Calendars & crews"; the button in the card |
  | Scope | "Calendar of" · "Site (default)" | band select "Site calendar" |
  | Versions | Version · Time zone · Effective from · Effective to · Shifts · State | Version · Effective · Shifts |
  | Empty unit | "No calendar versions for this calendar yet." | "<unit> has no calendar of its own: the site calendar applies." |
  | Calendar field | "Operational day starts at" | "Production day starts at" |
  | Shifts | "Shift templates" · "Weekdays 1–7, Monday = 1 (empty = every day)" | "Shifts" · "Every day" or day toggles |
  | Preview | "Preview" + "Run preview" | "Preview" |
  - A `changes-tracker.md` entry; the `page-order-rest.md` tick for page 52.
  - A local commit on `feat/forge-redesign`.
