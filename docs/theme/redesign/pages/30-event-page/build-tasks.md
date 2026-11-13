# Build tasks — page 30 (Event page, `/events/:eventId`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 1 (a) the band states the event, no selector or steps; Ask 2 (b) Periods becomes a card beside Attributed losses (six views); Ask 3 (a) "Coded by …" on the Coding verification card, nothing disabled beforehand; Ask 4 (a) each source conflict shows the value in use and the source value; Ask 5 (a) `src/features/rca/pages/event-header-card.tsx` is deleted; and page 29's Ask 2 (a) "Not coded". With those answers, rulings 1–37 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise: Ask 1 (b) adds a search selector to task P2 (`ObjectSearchSelect` over `GET /v2/production-events?q=`), (c) waits for the backend item; Ask 2 (a) keeps Periods as the last view (task P16 keeps `periods` in `event-views.ts`, task P14 is dropped); Ask 3 (b) also disables "Verify coding" with the reason (task P11), (c) drops the line; Ask 4 (b) replaces the values line by a link to the Values row, (c) drops it; Ask 5 (b) drops task P27.

Build after page 29 (same branch): this page uses the coding word (page 29 Ask 2), `OngoingText` and the shared state chips as page 29 leaves them. Split the build in two commits if needed: (1) shell, band, strip, Event card, verification, investigation, accounting cards; (2) the views.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. The only file deleted is `event-header-card.tsx`, and only with Ask 5 answered (a).
- No business number in the browser: attributed lines, values, the day statement and the declared figures are the server's, formatted only; the conflict values (Ask 4) and the coder (Ask 3) are read from the revision history the page already loads.
- Every request, query key and `?tab=` key stays; no new endpoint (ruling 19 reuses `useRcaCase`).
- Run Vitest from `D:/` (uppercase), by folder (`event-hub`, `rca`, `rca-knowledge`, `master-data/reliability`, `plan-dashboard`).
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageHeader eyebrow`, `PageBand` (`summary`), `PageFootStrip`, `ViewRow` (`pla-analytics/components/view-row.tsx`), `Section framed` + `help` + `titleAside`, `CardHelp`, `WarningNote`, `StatusBadge` + `toneIcon`, `ExitGlyph`, `DurationText`, `StackedCell`, `useDocumentTitle`, `useBackTarget`, `LossAccountingStatement` (`captionInHead`, `marker`), `useStatementHelp`, page 14's `OngoingText`, page 20's `EventBand` look, page 24's `QualityBadge` / `LessonStatusBadge`, page 26's `WorkOrderTable` cells, page 19's `shortSpan` rule.
- Page 29: `CODING_STATE_LABELS` "Not coded" (Ask 2), `EventStateCell` variants.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| P1 | `src/features/event-hub/event-detail-page.tsx` | 94 → ~95 | `Page width="wide"`; `PageHeader eyebrow="Daily operations" title="Event"` (no `back`, `breadcrumbs`, `description`, `actions`); `useDocumentTitle(identity.title + ' · Event')`; `EventBand` (P2), `EventStrip` (P4), the replaced `WarningNote`, row 1 (`EventCard` + side column `EventVerificationCard`, `EventRcaPanel`), row 2 (`AttributedLossesCard` + `ImpactedPeriodsCard` | `DayAccountingCard`), `EventDetailViews` (P16), `EventFootStrip` (P17); grid classes `xl:grid-cols-[minmax(0,1fr)_22rem]`, `lg:grid-cols-2` (rulings 1, 34) |
| P2 | `src/features/event-hub/components/event-band.tsx` (new) | — → ~85 | `PageBand label="Event" testId="event-band" summary={identity.field} end={<ViewAccountingLink band/> + <MainExit/>}`; `BandReadOnlyField` (P3) with `identity.field`, muted facts with `OngoingText` while open; loading skeleton "Loading the event"; failed "Not available"; `MainExit` = outlined link from `useBackTarget()` (`label` + `ExitGlyph`, state kept) (rulings 2, 3) |
| P3 | `src/features/ux-kit/band/band-read-only-field.tsx` (new) | — → ~35 | `BandReadOnlyField({ children, label, testId })` and `BandFacts`: the read-only look and facts line extracted from `rca/pages/event-band.tsx` (`READ_ONLY`, `FACTS`); page 20's `EventBand` imports them (no screen change; its test id `event-header-card` stays) |
| P4 | `src/features/event-hub/components/event-strip.tsx` (new) | — → ~80 | `role="region" aria-label="Event state"`, `sm:sticky sm:top-0 sm:z-20`; coding badge with glyph (`aria-label` "Coding state: <label>", read by e2e), `VerificationChip` (P5), `EventRcaChip` without `caseId`, `AccountingStateChip` (draft shown here), "Superseded" / "Retracted" neutral, open review items → `Link` to `?tab=conflicts` with a warning badge "n source conflict(s) to decide" (`data-testid="strip-conflicts"`) (ruling 5) |
| P5 | `src/features/event-hub/components/verification-chip.tsx` | 28 → ~30 | "Not verified" → tone `unknown` with its glyph; "Verified" (success, glyph) without the name in the strip (`variant="strip"` opt-in; the default keeps "Verified by …" for any other caller) (ruling 5) |
| P6 | `src/features/event-hub/model/event-identity.ts` (new) | — → ~60 | `eventIdentity(event, { unitName, assetName, shortSpan, shortDay })` → `{ field: 'Stop · 17 Oct 08:00–09:00' \| 'Production loss · 30 Oct' \| 'Stop · since 12 Nov 06:50', facts: [unit, asset \| 'No asset recorded'], open, title }` (kind from `eventNoun`, capitalised) (ruling 2) |
| P7 | `src/features/event-hub/hooks/use-plant-format.ts` | 19 → ~30 | Adds `shortDateTime`, `shortDay`, `shortSpan` through the shared short forms of page 19 (`rca/use-rca-format.ts` `useShortForms`, moved to `ux-kit/format` so both read one rule: closed dash within a day, spaced across days, the year only outside the plant year); `dateTime` unchanged for the form (ruling 9) |
| P8 | `src/features/event-hub/components/event-summary.tsx` → `event-card.tsx` | 110 → ~120 | `Section framed title="Event" actions={<EventCommands/> \| <ReadOnlyChip/>} help={eventHelp(…)} attributes={{'data-testid':'event-summary'}}`; facts: Reason, Schedule class, OEE component, Event family, Event severity ("Not set"), Failure severity ("Not recorded"), declared row (P10), Source with `ownedFieldsPhrase` (P9), Description ("No description"), Coding note; the `from-source-*` test ids move onto the phrase's words; foot: `EventRetract` (rulings 10–15) |
| P9 | `src/features/event-hub/model/source-ownership.ts` | 67 → ~80 | `ownedFieldsPhrase(event)` → "start, end and asset come from it" from `sourceOwnedFields` (start / end / asset in that order), null when none (ruling 11) |
| P10 | `src/features/event-hub/components/declared-summary.tsx` | 34 → ~35 | One row "Declared loss": "25.00 t · planned 240.00 t · actual 215.00 t" (`QUANTITY_DIGITS`), then Measurement quality, OT status ("Not stated"), OT plan; `declared-*` test ids kept on the parts (ruling 13) |
| P11 | `src/features/event-hub/components/event-detail-actions.tsx` | 54 → ~75 | `EventCommands` for the card head (Edit / code primary, Split, Close stop: same gates, same navigation state); `EventRetract` for the foot ("Retract this stop" / "this event", destructive outline, manual events); `EventReadOnlyChip` ("Read only" / "Replaced: read only", reasons as ruling 15); `ViewAccountingButton` no longer rendered here (rulings 10, 14, 15) |
| P12 | `src/features/event-hub/components/event-verification-panel.tsx` | 75 → ~100 | `Section framed title="Coding verification" actions={Verify coding \| Validate failure detail} help={verificationHelp()}`; first line "Coded by <name or source>, <short time>" from `latestCoding(history)` (P13; Ask 3); lines in ruling 16's words; "Investigation pending — no specific reason yet." as a neutral note; `Skipped` as a `WarningNote`; test ids kept (rulings 16, 17) |
| P13 | `src/features/event-hub/model/source-facts.ts` | 49 → ~85 | `latestCoding(history)` → `{ authorId, authorSource, createdAt } \| null` (newest coding entry); `conflictValues(item, revisions)` → `{ inUse, source }` raw values of `item.field` from `latestFacts` (null when the item names no field) (Asks 3, 4) |
| P14 | `src/features/event-hub/components/impacted-periods-preview.tsx` → `impacted-periods-card.tsx` | 77 → ~90 | `Section framed id="periods" title="Periods this event touches" help={periodsHelp()}`; rows: short period label + `formatTime` span, workflow `StatusBadge` with `toneIcon`, `NoPlanLink`, "Excluded" neutral `StatusBadge`; "Show more periods"; empty text kept; `data-testid` `impacted-periods`, `impacted-period`, `impacted-period-workflow` kept (Ask 2, ruling 23) |
| P15 | `src/features/event-hub/model/period-label.ts` | 14 → ~16 | Short form "17 Oct · Shift A", "30 Oct · Day" (`formatShortDate`, year outside the plant year); callers: attributed losses and periods only (ruling 20) |
| P16 | `src/features/event-hub/components/event-detail-tabs.tsx` → `event-detail-views.tsx` | 80 → ~95 | sr-only h2 "Details"; `ViewRow param="tab" label="Event details" options={viewsOf(isStop)}`; the current view in one `Section framed titleHidden title={label} help={viewHelp(view)}`; `?tab=review` read as `conflicts`; `?tab=periods` → `scrollIntoView` of `#periods` and the Values view (rulings 24, 25) |
| P17 | `src/features/event-hub/model/event-views.ts` (new) | — → ~50 | `EVENT_VIEWS` (Values `details`, Source conflicts `conflicts`, Evidence `evidence`, History `history`, Repair `repair` (stops), Duplicates & repeats `related` (stops)); `viewOf(raw, isStop)` (aliases, stop-only views fall back to Values, `periods` → Values + anchor); `nextViewOf(view, isStop)` |
| P18 | `src/features/event-hub/components/event-foot-strip.tsx` (new) | — → ~30 | `PageFootStrip testId="event-foot-strip" summary={revisionText(latest)} next={nextView && { to: ?tab=…, label, state }}`; `model/event-header.ts` `eventHeaderDescription` → `revisionText(latest)` "Revision 6" (null without history) (ruling 7) |
| P19 | `src/features/event-hub/model/event-detail-help.ts` (new) | — → ~230 | `eventHelp`, `verificationHelp`, `attributedHelp({ declared })`, `periodsHelp`, `viewHelp(view)` → `CardHelpContent`, eyebrow "Event", parts as `sample.html`; `ACTIVE_REPAIR_INFO` and the Values note word for word; no "server", "payload" |
| P20 | `src/features/event-hub/components/attributed-losses-card.tsx` | 106 → ~115 | `Section framed title="Attributed losses" actions={<DisplayCurrencyToggle/>} help={attributedHelp(…)}`; `PeriodStatus` → `StatusBadge` "Approved · revision 3" (success, glyph) / "Provisional · revision 1" (warning, glyph); quantities "Availability 28.00 t"; value and "Value basis: …" for money roles; the accounting link goes (`accountingHref` prop removed); truncation as `WarningNote`; empty text by basis through `useDeclaredScope([unitId])` and `isProductionLoss` (rulings 20, 21) |
| P21 | `src/features/event-hub/components/day-accounting-card.tsx` | 49 → ~60 | `Section framed title="Day accounting" titleAside={marker badge from statementMarker} help={useStatementHelp(…)}`; `LossAccountingStatement captionInHead marker={false}`; `PeriodStatementLink` goes; empty texts kept (ruling 22) |
| P22 | `src/features/event-hub/components/view-accounting-button.tsx` | 44 → ~45 | `ViewAccountingLink` gains `band` (opt-in: `text-sm`, no `text-xs`) for the band end; `ViewAccountingButton` loses its last caller (kept for page 31 if it needs it; otherwise flagged) (ruling 4) |
| P23 | `src/features/rca/event-rca-panel.tsx` | 43 → ~95 | `Section framed title="Investigation" actions={Create or link investigation} help={investigationHelp()}`; `RecommendationBadges` (unchanged); linked investigation by name via `useRcaCase(rcaId)` ("Open the linked investigation ↗" fallback, `data-testid="event-rca-case"` kept); "No investigation linked."; for non-RCA writers on a recommended event "Reliability engineers and manager approvers start investigations."; part "Similar past investigations" with `SimilarKnowledgePanel headingHidden showLesson emptyText="No similar past investigation found."` (rulings 18, 19). Help text in `src/features/rca/model/event-investigation-help.ts` (new, ~50) |
| P24 | `src/features/rca-knowledge/similar-knowledge-panel.tsx` | 66 → ~66 | Match labels as `StatusBadge tone="neutral"` (R-1, classification); shared: page 20 (ruling 18) |
| P25 | `src/features/event-hub/components/source-effective-table.tsx` | 92 → ~120 | Override → neutral `StatusBadge` "Changed by …"; difference → warning `StatusBadge` "Differs from the source" (glyph); rows with both sides empty leave the table → one muted "Not recorded: …" line (`data-testid="values-not-recorded"`); a kept row's empty side "Not recorded"; manual event (no source facts) → no source column; dates through `shortDateTime` resolvers; the note leaves (help) (ruling 26) |
| P26 | `src/features/event-hub/model/fact-display.ts` + `hooks/use-fact-resolvers.ts` | 135 → ~140; 40 → ~45 | `LOCAL_FIELD_LABELS`: `physicalType: 'Kind'`, `eventType: 'Event family'`; resolvers get `shortDateTime` for Values (Evidence keeps `dateTime` for recorded values) (rulings 9, 26) |
| P27 | `src/features/rca/pages/event-header-card.tsx` | 32 → deleted | Ask 5 (a); no import anywhere; tests read page 20's band test id only |
| P28 | `src/features/event-hub/components/review-items-list.tsx` | 60 → ~95 | One row per item: kind words and field, `StatusBadge` ("Open" warning + glyph; decided states neutral), "Raised <short>"; "In use: … · From the source: …" from `conflictValues` + `factText` (Ask 4); buttons "Keep the manual value" / "Accept the source value" / "Dismiss"; empty "No source conflicts." (ruling 27) |
| P29 | `src/features/event-hub/components/evidence-panel.tsx` | 95 → ~95 | Part headings; "received <short>"; "n empty fields not shown (in the message below)."; "Show the message as received (for support)"; lineage link with `ExitGlyph` (ruling 28) |
| P30 | `src/features/event-hub/components/revision-timeline.tsx` | 68 → ~70 | Short times; part headings (ruling 29) |
| P31 | `src/features/master-data/reliability/work-orders/repair-evidence-panel.tsx` | 55 → ~60 | `KpiInfo` goes (help); "None recorded" for zero waiting; `shortSpan` repair work; "1 of 1 counted as active repair"; flat link "Work-order operations" + `ExitGlyph`, same gate; the table inherits the framed report look from the view card (header band) (ruling 30) |
| P32 | `src/features/event-hub/stop-links/duplicates-section.tsx`, `incident-section.tsx`, `stop-links-panel.tsx` | 115, 75, 40 → ~115, ~75, ~40 | Pair state as `StatusBadge` (Possible duplicate warning + glyph, others neutral); "Ongoing" for an open stop; short times; part headings (ruling 31) |
| P33 | `src/features/event-hub/model/event-trail.ts` | 26 → ~15 | `eventTrail` loses its caller and is removed with its test case; `eventPageTitle` stays (the form, page 31) |
| P34 | `src/features/ux-kit/format/use-short-forms.ts` (new) + `src/features/rca/use-rca-format.ts` | — → ~40; 47 → ~25 | `useShortForms(timezone)` moved out of `use-rca-format.ts` unchanged (with `plantDayOf` imported from `rca/model/plant-day.ts`, or that helper moved beside it), so the RCA screens and the event page share one short-form rule; `useRcaFormat` imports it (no screen change on the RCA pages) |

Every touched component stays under 150 lines; `event-detail-help.ts` under 250. Shared change added by P34: the RCA short-form hook moves to `ux-kit/format` (no screen change).

## Tests to write first

T1 — `src/features/event-hub/page30-event-page.test.tsx` (new; `EventDetailPage` at `/events/e1` with `state.listSearch`, set up like `event-hub-u3.test.tsx`; fixtures in `page30-fixtures.ts`: the closed derived gearbox stop (source owns start, end, asset; coded by omid; verified by shirin; validated by farid; investigation completed with `rcaId`; one approved attributed period, Shift A rev 3, 28 t, 4,200 USD; the day statement approved; one overlapping period approved; 45 Values fields of which 25 empty on both sides; 6 revisions), the demo manual stop (linked investigation, not verified, provisional, no source facts), a production-loss day (declared figures 25 / 240 / 215), an open stop, a superseded stop, a declared-plant stop with no lines, one open `source_reason_changed` review item)
- `header`: eyebrow "Daily operations" above h1 "Event"; no breadcrumb navigation, no "Edit / code" in the `header` element; the document title starts "Stop · 17 Oct 08:00".
- `band`: a group "Event" holds the read-only field "Stop · 17 Oct 08:00–09:00", the facts "HDPE Extruder 1 · Main drive and gearbox · 1 h", a link "View accounting" with `[data-exit-glyph]`, and the main exit "Event Hub" (outlined, exit glyph) to the `listSearch` address; opened from `/downtime/stops?…` the exit reads "Stops & timeline"; the open stop reads "Stop · since 12 Nov 06:50" and "Ongoing" with an svg; the production-loss day "Production loss · 30 Oct"; narrow → one summary button reading the field.
- `one accounting link`: exactly one link to the statement href on the page; no "Open the day's accounting statement", no "Open the period in the Accounting statement".
- `strip`: region "Event state" holds badges "Coded" (aria-label "Coding state: Coded"), "Verified" (success, svg), "Investigation completed" (not a link), "Accounting: approved"; no "Ended"; the demo stop shows "Not verified" with `data-tone="unknown"` and an svg; with the open review item a link "1 source conflict to decide" to `?tab=conflicts`; the superseded stop shows "Superseded" and the note "This stop was replaced by a split or merge." with "Open the newer stop".
- `event card`: heading "Event"; its head holds "Edit / code", "Split", then "About this card: Event" last; facts hold Reason, Schedule class, OEE component, Event family, "Not set", Failure severity, Source "State engine · Derived · start, end and asset come from it", the description; no term "Start", "Unit" or "Kind" in the facts; the production-loss day shows "Declared loss" "25.00 t · planned 240.00 t · actual 215.00 t" and no "Shortfall"; the manual stop shows "Retract this stop" after the facts, not in the head; as `production_accountant` a badge "Read only" whose title names the recording roles, no commands; the superseded stop "Replaced: read only".
- `coding verification`: heading "Coding verification"; first line "Coded by Omid, 17 Oct 08:20"; "Coding verified by Shirin, 18 Oct 16:42"; "Failure detail validated by Farid, 18 Oct 16:43"; on the demo stop as `production_engineer` "Verify coding" in the card head; a refused verify shows the warning note "Not recorded: you entered its current coding — another supervisor verifies it."; no button disabled beforehand.
- `investigation`: heading "Investigation"; as `reliability_engineer` on the demo stop "Create or link investigation" in the head; on the gearbox stop (completed) none; the linked investigation reads its title from the investigation read, with an exit glyph, to `/rca/<id>`; while that read fails "Open the linked investigation"; empty similar list → "No similar past investigation found." and no "Nothing matches the current scope and filters."; match labels are `StatusBadge` neutral; as `operator` on a recommended event "Reliability engineers and manager approvers start investigations." and no "Dismiss".
- `attributed losses`: heading "Attributed losses"; row "17 Oct · Shift A" (link), badge "Approved · revision 3" (success, svg), "Availability 28.00 t", "4,200.00 USD", "Value basis: Contribution margin"; as `operator` no value, no basis, no currency toggle; the declared-plant stop "No loss lines: on a declared plant stops create none. The day's declared loss is in Day accounting."
- `day accounting`: one heading "Day accounting" (no second title), a marker badge beside it, one help button "About this card: Day accounting", the statement rows with "t" in the column head.
- `periods card` (Ask 2): heading "Periods this event touches" beside Attributed losses, row "17 Oct · Shift A" with a workflow badge (svg); `?tab=periods` shows the Values view and the card has `id="periods"`.
- `views`: a navigation "Event details" with links Values · Source conflicts · Evidence · History · Repair · Duplicates & repeats in that order, no count in any label; a production-loss day lists the first four only; `?tab=review` selects Source conflicts; the foot strip reads "Revision 6" and "Next: Source conflicts →" on Values, nothing after Duplicates & repeats.
- `values`: rows with a value on one side only; "Not recorded: APM alert type, Breach duration, …" names every both-empty field; "Asset" carries "Changed by Omid" and "Differs from the source" (warning, svg); field words "Kind" and "Event family" (no "Event kind", "Event type"); the manual stop has no column "From the source".
- `source conflicts`: the open item shows "Source now reports a different reason", the badge "Open" (warning), "In use: MECH-GEARBOX · Gearbox failure · From the source: ELEC-TRIP · Electrical trip", and for writers "Dismiss"; an override item offers "Keep the manual value" and "Accept the source value"; none → "No source conflicts.".
- `evidence`: "received 17 Oct 08:01"; the disclosure "Show the message as received (for support)"; no word "payload".
- `repair`: "Active repair 30 min", "None recorded", "17 Oct 08:10–08:40", "1 of 1 counted as active repair"; the operations table header cells sit in the report header band (the shared header class); as `reliability_engineer` a link "Work-order operations" with an exit glyph, none as `operator`.

T2 — `src/features/event-hub/model/event-identity.test.ts` (new): stop, open stop, production-loss day, no asset, cross-day span, year outside the plant year.

T3 — `src/features/event-hub/model/event-views.test.ts` (new): order per kind; aliases `review`, `periods`; stop-only fallback; `nextViewOf`.

T4 — `src/features/event-hub/model/source-facts.test.ts` (new or extend `u3-model.test.ts`): `latestCoding` picks the newest entry; `conflictValues` reads the field's latest effective and source values, null without a field.

T5 — `src/features/event-hub/model/event-detail-help.test.ts` (new): part headings per help; `ACTIVE_REPAIR_INFO` verbatim; the attributed help's declared sentence; eyebrow "Event"; no "server", "payload", "slice".

T6 — `src/features/event-hub/model/period-label.test.ts` (new or extend `event-hub-model.test.ts`): "17 Oct · Shift A", "30 Oct · Day", the year outside the plant year.

T7 — `src/features/ux-kit/band/band-read-only-field.test.tsx` (new): the read-only role, accessible name, wrap below 640 px; `src/features/rca/pages/page20-event-mode.test.tsx` passes unchanged.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/event-hub/components/event-detail-tabs.test.tsx` | Tabs → view links in "Event details"; "Source conflicts (1)" → "Source conflicts" + the strip badge; Periods leaves the views (Ask 2) |
| `src/features/event-hub/components/view-accounting.test.tsx` | The band link; no in-card copies; unavailable → no link, the Day accounting empty text |
| `src/features/event-hub/components/day-accounting-card.test.tsx` | One title; marker in the head; no period link |
| `src/features/event-hub/components/review-items-list.test.tsx` | Button words; empty "No source conflicts."; values line |
| `src/features/event-hub/components/revision-timeline.test.tsx` | Short times |
| `src/features/event-hub/components/source-effective-table.test.tsx` | Badges, "Not recorded:" line, manual events without the source column, "Kind" / "Event family", "Not coded" (page 29 Ask 2) |
| `src/features/event-hub/stop-links/stop-links.test.tsx` | Pair-state badges, "Ongoing", short times |
| `src/features/event-hub/declared-event-hub.test.tsx` | "Declared loss" row; "Edit / code" in the Event card head |
| `src/features/event-hub/event-hub-u2b.test.tsx`, `event-hub-u2c.test.tsx`, `event-hub-u3.test.tsx`, `event-hub-round3.test.tsx`, `event-hub-ux-remediation.test.tsx` | Section headings ("Summary" → "Event"), header actions → card head, breadcrumb → band exit, dates short |
| `src/features/event-hub/model/event-header.test.ts`, `model/event-trail.test.ts` | `revisionText`; `eventTrail` removed |
| `src/features/event-hub/hooks/use-back-target.test.ts` | Unchanged; run (the exit label reads it) |
| `src/features/rca/rca-qa-audit-flows.test.tsx` (line 132) | `event-rca-case` holds the investigation's title (or the fallback while the read fails) |
| `src/features/tasks/page28-task-form.test.tsx` (line 57) | Unchanged (it asserts absence on the task page); run |
| `src/features/rca-knowledge/*.test.tsx` touching the similar panel; `src/features/rca/pages/page20-*.test.tsx` | Match badges neutral `StatusBadge`; page 20 band field shared |
| `src/features/master-data/reliability/work-orders/page26-work-orders.test.tsx` | Repair panel words and link; table unchanged |
| `e2e/downtime-mqtt-journey.spec.ts` (lines 141, 152) | `getByRole('tab', { name: 'Source conflicts (1)' })` → the strip link "1 source conflict to decide" or the view link "Source conflicts" |
| `e2e/personas/operator-event-hub.spec.ts`, `e2e/event-hub-v2-ux04.spec.ts`, `e2e/personas/engineer-events-analytics.spec.ts` | `getByLabel('Coding state: Coded')` still matches (strip badge keeps the label); "Edit / code" in the Event card |
| `e2e/event-verification-d13.spec.ts`, `e2e/pla-declared-mode.spec.ts`, `e2e/personas/viewer-2-refusals.spec.ts`, `e2e/personas/reliability-rca-case.spec.ts`, `e2e/production.spec.ts` | Run; names unchanged ("Verify coding", "View accounting", "Edit / code", "Create or link investigation") |
| e2e in general | Not run on the shared plant without the owner's go (CLAUDE.md) |

## Shared pieces reused (no copies)

`PageHeader`, `PageBand`, `BandReadOnlyField` (extracted once from page 20), `PageFootStrip`, `ViewRow`, `Section framed`, `CardHelp`, `WarningNote`, `StatusBadge`, `toneIcon`, `StatusIcon`, `ExitGlyph`, `DurationText`, `OngoingText`, `EventRcaChip`, `AccountingStateChip`, `RecommendationBadges`, `DismissRecommendation`, `SimilarKnowledgePanel`, `QualityBadge`, `LessonStatusBadge`, `LossAccountingStatement`, `useStatementHelp`, `statementMarker`, `WorkOrderTable`, `PeriodLink`, `NoPlanLink`, `DisplayCurrencyToggle`, `useBackTarget`, `useRcaCase`, `useDeclaredScope`, `useDocumentTitle`, `formatShortDate`, `formatTime`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `BandReadOnlyField`: page 20's event band reads it (no visible change).
- `SimilarKnowledgePanel` match badges neutral: page 20's "Similar past investigations" too.
- `VerificationChip`: an opt-in strip variant; no other caller today.
- `periodLabel` short: attributed losses and periods only (both on this page).
- `RepairEvidencePanel`: only this page calls it.
- `CODING_STATE_LABELS` "Not coded": page 29 Ask 2.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **‹ newer / › older through the opener's list** (Ask 1 (c)): needs an exact neighbour read in the list's order (a start-time or row cursor on `GET /v2/production-events`); an additive backend item.
- **Review items carrying their values** from the server (would replace Ask 4's read of the revision facts); additive DTO and OpenAPI snapshot.
- **`ViewAccountingButton`** loses its last caller if page 31 does not use it; deleting the component needs the owner's go.
- **`StatesHeader`** (page 29) and **`eventTrail`** clean-up as listed.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` (Asks 1–5; the page 20 review 20.3 explanation: the similar search leaves the event's own investigation out by design).
- **Live captures and plant e2e**: on the :8071 preview; HDPE-TRAIN's gearbox stop (closed, derived, completed investigation, Repair data), the demo plant's manual stop (verify, create or link, provisional); an open stop, a superseded stop and a source conflict exist only in tests unless test data is seeded with the owner's go (D13 covers seeding for UI checks, the demo plant first).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `event-hub`, `rca` (event panel, page 20), `rca-knowledge`, `master-data/reliability/work-orders`, `plan-dashboard` (statement), `tasks` (page 28 guard).
- [ ] Screenshots on the :8071 preview: the HDPE-TRAIN gearbox stop as admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid at 1440; every view (Values, Source conflicts, Evidence, History, Repair, Duplicates & repeats) at 1440 and 390; the helps; a production-loss day of HDPE-TRAIN; the demo plant's manual stop at 1440 and 390 (Verify coding as a verifier who did not code it, Create or link as farid). No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | breadcrumb + "Downtime · HDPE Extruder 1" + "Derived · revision 6" + five commands | eyebrow "Daily operations", title "Event" |
  | Band | none | "Stop · 17 Oct 08:00–09:00" · "HDPE Extruder 1 · Main drive and gearbox · 1 h" · "View accounting ↗" · "Event Hub ↗" |
  | Accounting links | "View accounting", "Open the day's accounting statement", "Open the period in the Accounting statement" | "View accounting ↗" once |
  | Chips | "Ended · Coded · … · Verified by Shirin" | strip "Coded · Verified · Investigation completed · Accounting: approved" |
  | Summary | "Summary"; "From State engine" ×3; "—" | card "Event"; "start, end and asset come from it"; "Not set", "Not recorded", "No description" |
  | Declared | "Planned / Actual / Shortfall" | "Declared loss 25.00 t · planned … · actual …" |
  | Verification | "Coding: verified by Shirin, 2026-10-18 16:42" | "Coded by Omid, 17 Oct 08:20" · "Coding verified by Shirin, 18 Oct 16:42" |
  | RCA | "Open the linked investigation"; "No data / Nothing matches the current scope and filters." | the investigation's title ↗; "No similar past investigation found." |
  | Attributed | "2026-10-17 · Shift A" "Approved" "revision 3" | "17 Oct · Shift A" "Approved · revision 3" |
  | Tabs | "Values · History · Source conflicts (0) · Evidence · Repair · Duplicates & repeats · Periods" | "Values · Source conflicts · Evidence · History · Repair · Duplicates & repeats"; Periods card |
  | Values | three pages with "— —" rows; "Event kind", "Event type" | "Not recorded: …" line; "Kind", "Event family" |
  | Source conflicts | "Keep my value" / "Accept source"; "No review items." | "Keep the manual value" / "Accept the source value"; "No source conflicts." |
  | Evidence | "Show raw payload (for support)" | "Show the message as received (for support)" |
  | Repair | "Active repair ⓘ", "0 s", "Open in work-order operations" | "Active repair", "None recorded", "Work-order operations ↗" |
- [ ] A `changes-tracker.md` entry; the `page-order.md` tick for page 30; a local commit on `feat/forge-redesign`.
