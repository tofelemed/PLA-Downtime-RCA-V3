# Page 14 — Stops & timeline (`/downtime/stops`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12 (the recommended option taken at every decision, each recorded as a ruling below). Nothing built. Sample: `sample.html` with `?view=timeline`, `&loaded=all` (the timeline once every stop is loaded), `&ongoing=1` (an ongoing uncoded stop, illustrative), `&class=unplanned`, `&unit=one`, `&carried=1` (products and shifts carried from another page), `&state=empty`, `&role=accountant`, `&help=records | timeline`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: the ten stop rows are HDPE-TRAIN's, read off the Phase 0 baseline capture `docs/theme/redesign/evidence/baseline/light-1440/downtime__stops.png` (admin, 1440, day, 10 Nov 2026 12:53 plant time, Last 30 days = 11 Oct – 10 Nov 2026) and formatted as the code will format them. The 2,223 stops in the window are page 13's live figure (`GET /v2/reports/downtime-bundle`, 13 Oct – 11 Nov). Illustrative and marked in the sample: the ongoing stop, the bar positions other than the ten listed stops, the timeline's load boundary (26 Oct 21:14) and the EXT-Line2 stop. Before screenshot: the baseline capture above. Live captures at 1440 / 1000 / 390 come with the build.

## Shared

From page 13, reused and not redefined here: the header (eyebrow "Downtime analysis", title "Stops & timeline"), the band card "Downtime scope" (units as the search field, unlabelled selects named by their options), the foot strip (window once, "Next: X →"), the tab row.

This page changes pieces others use (said once):

| Piece | File | Also used by |
|---|---|---|
| Start column date "29 Oct 09:30" and the row link's name | `event-hub/components/event-table.tsx`, new `event-hub/model/list-date.ts` | Event Hub list (page 29), Causes › Downtime reasons drill list (page 15) |
| Opt-in stop-list columns (`stopList`): no declared columns, Schedule class instead of Type, coding in the Reason cell, no Ongoing/Ended or Coded/Uncoded chips, plain States header, "Open stop on …" | `event-columns.tsx`, new `stop-list-cells.tsx`, `event-state-cell.tsx`, `states-header.tsx` | Opt-in: only this page now; Causes drill list adopts it in page 15; the Event Hub list keeps today's columns until page 29 |
| `EventListCard`: opt-in `help`, `titleHidden`, `stopList`, `caption` (default "Production events") | `event-hub/components/event-list-card.tsx` | Event Hub list (passes none: unchanged) |
| Glyphs on the accounting chip and "Repeat incident" (`toneIcon`); "View accounting ↗" | `accounting-state-chip.tsx`, `event-state-cell.tsx`, `view-accounting-button.tsx` | Event Hub list, event page summary |
| Views row and the foot strip stepping through views | `pla-analytics/components/view-row.tsx`, `pla-foot-strip.tsx` (reused, no change) | PLA pages 3, 4 |

## What is there today (code)

Code:
- `downtime-page.tsx` (`DowntimeScreen`, `ModeSelect`), `pages/stops-page.tsx`, `pages/page-types.ts`, `model/page-modes.ts` (`DOWNTIME_MODES.stops`: `presentation` = list · timeline), `model/page-settings.ts` (scope `operational`);
- `components/downtime-filters-bar.tsx` (operational scope: units, the mode select, schedule class unless the timeline, window, dates; no products, shifts, crews, micro-stops, revision), `components/downtime-header.tsx`;
- `components/state-timeline.tsx` (`StateTimeline`, `ClassLegend`, `TimelineLane`), `model/timeline.ts` (`timelineRows`), `model/class-colours.ts`, `model/reason-drill.ts` (`drillEventQuery`);
- `event-hub/components/event-list-card.tsx`, `event-table.tsx`, `event-columns.tsx`, `event-sort-headers.tsx`, `event-state-cell.tsx`, `state-badges.tsx`, `states-header.tsx`, `unit-label.tsx`, `accounting-state-chip.tsx`, `view-accounting-button.tsx`, `declared-columns.tsx`, `rca/components/event-rca-chip.tsx`;
- `event-hub/hooks/use-plant-format.ts`, `use-declared-scope.ts`, `event-hub/model/code-names.ts`, `api/v2/queries/use-paged-query.ts`, `ux-kit/data-table/data-table-pager.tsx`;
- `analysis-navigation/analysis-pages.ts` (`DOWNTIME_PAGES.stops.description`, shown in the sidebar).

Data: Stop records = `GET /v2/production-events` (`physicalTypes=downtime`, `physicalStates=closed,open`, units, `scheduleClasses` when a class is chosen, `from`/`to`, `sort=-startTime`), 20 per keyset page. Stop timeline = the same endpoint without the class, `limit=500`, "Load more stops" for the next 500. No report request on this page.

| Region | Controls and content |
|---|---|
| Header | h1 "Downtime analysis · Stops & timeline"; no badge, no export (no snapshot on this page) |
| Tabs | Overview · **Stops & timeline** · Causes & Pareto · Trends & comparisons · Reliability (MTBF/MTTR) |
| Filter row | `role=group` "Downtime filters", labels above: "Units: All" checklist; "Show" (Stop records · State timeline, `?presentation=`); "Schedule class" (All classes · Planned · Unplanned · External · Not classified; not on the timeline); "Window" (Last 24 h … Last 90 days); "From" / "To" with calendar buttons |
| Stop records (Show = Stop records, default) | Card titled "Stop records". Table: Start ("2026-10-29 09:30", link to the event) · Duration ("12 min", "Ongoing 1 h 20 min" in info colour) · on a declared plant **Planned · Actual · Lost** (empty for every stop) · Unit · asset · Type ("Downtime" with the class under it) · Reason ("ELEC-TRIP · Electrical trip", "—" when uncoded) · States ⓘ (chips "Ended" / "Ongoing", "Coded" / "Uncoded", "Accounting: approved" past draft, investigation chip, "Repeat incident", link "View accounting") · Source ("MQTT", "PI"). Row click opens the event (Back returns here). Pager: "Rows per page" 20 / 50 / 100, "1–20", First · Previous · "Page 1" · Next. No selection, no sort, no Code. Empty: "No events · No event matches the filters in this window." |
| Stop timeline (Show = State timeline) | Card titled "Stop timeline" with an ⓘ "Hatched: schedule class not set yet. Outlined: still ongoing. A bar opens its stop."; "Load more stops" (outline) at the top right while more exist; legend Unplanned · Planned · External · Not classified; one 36 px row per unit with a stop (ordered by unit id), name cut at 8 rem; bars as buttons placed on the window (at least 0.4 % wide), title and name "Stop 2026-10-23 19:41 · 42 min · Unplanned" or "… · ongoing · …"; up to 8 rows visible, the rest scroll (virtual list). No time axis. Empty: "No data · Nothing matches the current scope and filters." |
| Foot strip | None |
| States | Suspense skeleton; list skeleton rows, refresh bar, error with Retry; timeline loading, error with Retry; no plant: "Choose a plant to analyse its downtime." |
| Declared plant (HDPE-TRAIN) | The list shows the three tonnes columns, empty; the timeline reads as any plant |

Baseline (HDPE-TRAIN, 10 Nov 12:53, Last 30 days, first rows): 29 Oct 09:30 · 12 min · HDPE Extruder 1 / Main drive and gearbox · Unplanned · ELEC-TRIP · Electrical trip · MQTT; 29 Oct 08:00 · 30 min · External · FEED-STARVED · No upstream feed; 29 Oct 06:12 · 35 min · Unplanned · MECH-GEARBOX · Gearbox failure; 29 Oct 06:00 · 20 min · Planned · GRADE-CHANGE · Grade change; then PI stops of 28 Oct 19:32 … 19:08 (2–6 min, one uncoded at 19:18, three not classified). Every row "Ended", "Accounting: approved", "View accounting". Row height 60.5 px (the chips wrap to two lines).

By role:
- omid (operator): list and timeline; no Code today (none passed); no money or export on this page anyway.
- sara (production_accountant): the same, read only.
- reza, leila, shirin, farid, admin: the same today; event writers, so ruling 12 gives them Code.
- bahram, mina, neda, arman, darya, kamran, maryam: read only.
- Every role with an operations grant opens the page (`canViewOperations`); the server limits units to the caller's scope.

### Items hidden today

- What the timeline's hatching, outline and bars mean (ⓘ), and what the States chips mean (column ⓘ).
- A bar's start, duration and class: only in its tooltip; no axis.
- That the timeline is a partial drawing while "Load more stops" shows.
- That products, shifts, crews or micro-stops carried in the URL from another page are not applied (nothing on screen).
- The schedule class select on the timeline (rule kept: the timeline draws every class).

### Repetitive text

- "Downtime analysis" in the h1 beside the selected tab (page 13 ruling 1).
- The card title "Stop records" under the select "Show: Stop records".
- "Downtime" in every Type cell of a list that holds only stops.
- "Ended" on every ended row; "Ongoing" in the Duration cell and again as a chip.
- "—" in Reason and "Uncoded" in States for one uncoded stop.
- Labels "Show", "Schedule class", "Window", "From", "To" over selects whose options name them; "Units:" before "All" (page 13).

### Defects found while reading

1. On a declared plant (HDPE-TRAIN) the list shows Planned · Actual · Lost columns that are empty on every row: `declared` follows the plant's policy, but only production-loss events carry declared figures, and this list holds only stops (baseline capture).
2. The timeline draws the 500 newest stops. HDPE-TRAIN has 2,223 stops in its 30-day window, so the older part of the window is blank as if nothing stopped, with only "Load more stops" at the top right hinting otherwise (design system §13.2 rule 11; downtime-sme S7).
3. Timeline rows are sorted by unit id (a UUID), not by unit name.
4. No time axis: when a stop happened is only in its tooltip.
5. One chart, two names: "State timeline" in the select, "Stop timeline" on the card; the sidebar says "physical state timeline". It draws stops, not unit states (G10).
6. The bar tooltip says "ongoing" without the elapsed time (invariant 2) and dates "2026-10-23 19:41".
7. Products, shifts, crews and "Include micro-stops" carried in the URL (Overview tiles and Causes link here with them) are dropped from the request with nothing on screen saying so (`analysis-page-flows.test.tsx` proves the drop); a class carried to the timeline likewise.
8. The page receives `onCode` and the shell mounts `CodeEventDialog`, but the list gets no `onCode`: writers cannot code an uncoded stop here.
9. A minimum-width bar near the window's end is drawn past the right edge (left + 0.4 % > 100 %).
10. Truncated unit names carry no full name (design system §13 rule 15).
11. On a stop-only list: "No events · No event matches …", caption "Production events", link name "Open Downtime on … starting …" (invariant 22: "stop" on stop-only lists).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 2 | "Show" select and its label | The views row "Stop records · Stop timeline" (ruling 1) |
| 3 | Visible labels Schedule class, Window, From, To; "Units: All" | Page 13's band: screen-reader names, "All units" search field (ruling 3) |
| 4 | Visible card titles "Stop records", "Stop timeline" | Screen-reader headings; the views row names the card (ruling 4) |
| 5 | Timeline ⓘ and States header ⓘ | The cards' help dialogs (ruling 5) |
| 7 | Planned · Actual · Lost on the stop list | Nothing: they hold no value for a stop; the help says why on a declared plant (rulings 8, 24) |
| 8 | "Downtime" in each Type cell | Constant on a stop list; the column becomes "Schedule class" (ruling 9) |
| 9 | "Ended" / "Ongoing" chips and "Coded" / "Uncoded" chips in States | Duration says ongoing or the duration; Reason says the code or "Not coded" (ruling 11) |
| 15 | The lone "Load more stops" at the card's top right | Inside the incomplete note (ruling 17) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | "Downtime analysis · Stops & timeline" → eyebrow + "Stops & timeline" (page 13 ruling 1) |
| 2 | Views | Select → row of two views under the tab row, `?presentation=` kept (ruling 1) |
| 2 | "State timeline" | → "Stop timeline" (option, card); sidebar "Inspect stop records and the physical state timeline" → "Stop records and the stop timeline" (ruling 2) |
| 6 | Carried filters | Silent → one note "Not applied to this list: the product and shift choices carried from another page. It lists every stop of the units, window and schedule class." only when one is carried (ruling 6) |
| 7 | Start | "2026-10-29 09:30" → "29 Oct 09:30" (ruling 7) |
| 9 | Type | "Downtime / Unplanned" → column "Schedule class": "Unplanned"; left out when one class is chosen (ruling 9) |
| 10 | Unit · asset | → "Asset" when one unit is chosen (ruling 10) |
| 11 | Uncoded reason | "—" + "Uncoded" chip → warning badge "Not coded" (glyph + word) in Reason; "Reviewed" beside the reason when the server says so (ruling 11) |
| 12 | Code | None → "Code" beside "Not coded" for event writers (ruling 12) |
| 13 | Ongoing duration | Info-coloured "Ongoing 1 h 20 min" → the same with the live glyph (ruling 13) |
| 14 | Row badges | "Accounting: approved" and "Repeat incident" gain their tone's glyph; "View accounting" → "View accounting ↗" (ruling 14) |
| 15 | Empty and stop words | "No events · No event matches …" → "No stops recorded · No stop of these units overlaps this window."; timeline "No stops recorded in this window."; caption "Stop records"; link "Open stop on HDPE Extruder 1, starting 29 Oct 09:30" (ruling 15) |
| 17 | Partial timeline | Silent → "Timeline is incomplete: the 500 newest stops are drawn; stops that started before 26 Oct 21:14 are not drawn yet." with "Load more stops", and a dashed line at 26 Oct 21:14 across the rows (ruling 17) |
| 18 | Time axis | None → ticks at production-day starts under the rows ("12 Oct", "17 Oct", …), faint grid lines (ruling 18) |
| 19 | Timeline rows | By unit id → by unit name; full name on hover and for screen readers; edge bars kept inside the row (ruling 19) |
| 20 | Bar tooltip | "Stop 2026-10-23 19:41 · 42 min · Unplanned" → "HDPE Extruder 1 · 29 Oct 09:30 · 12 min · Unplanned · ELEC-TRIP · Electrical trip"; "Ongoing 1 h 20 min"; "Not coded" (ruling 20) |
| 20 | Foot strip | None → "11 Oct – 10 Nov 2026 · Next: Stop timeline →" on Stop records, "Next: Causes & Pareto →" on the timeline (ruling 1) |

## What stays

- The two views, their order, the default (Stop records) and the URL value (`presentation=timeline`); the band's filters, options, scope rule (no products, shifts, crews, micro-stops, revision; no schedule class on the timeline), defaults and URL parameters.
- Stop records: the request (`drillEventQuery` without coding states), its page size and keyset pager (20, 50, 100; "1–20" while no page count is known, D11), row click and Back state, every column with information (Start, Duration, Unit · asset, Reason, States, Source), the reason names with "(retired)", the asset under the unit, the investigation chip and its link, "Repeat incident", the accounting chip past draft, "View accounting" and its target, the loading, refresh and error states.
- Stop timeline: the request (500 a load), "Load more stops", one row per unit with a stop, bars clipped to the window and placed on it, class colours (D4-C), Not classified hatched, ongoing outlined and drawn to the server's time, the minimum bar width, bar click to the event with Back state, the legend, the virtual list with 8 rows visible, the lazy chunk, loading and error states.
- No business number computed in the browser (positions and ticks are layout); no write on render.
- Role gates (Code only for writers; nothing money-gated on this page), routes, the tab row.
- Test ids read by tests and e2e specs: `downtime-view-stops`, `event-list-card`, `downtime-stop-list`, `event-row` (with `data-event-id`), `event-duration`, `event-reason`, `event-code`, `event-state-cell`, `state-timeline`, `timeline-lane` (with `data-unit-id`), `timeline-segment`.
- Sizes and density (D2-2): 36 px band controls, 36 px timeline rows, table header and row styles of the shared table.

## Rulings (D12: recommended options taken)

1. **Ruling: "Show" becomes a row of two views — Stop records · Stop timeline — under the tab row, with today's `?presentation=` values (list default, left out of the URL; `timeline`), order and default; it reuses `ViewRow`, and the foot strip steps "Next: Stop timeline →" then "Next: Causes & Pareto →" (`PlaFootStrip views`).** — Two distinct questions (which stops, with reason and state; when, per unit), the owner's rule for tabs; pages 3 and 4 did the same (D8); page 13 ruling 5 left this page's mode select to this phase. — Cost if wrong: a row of two links; going back is a select again.
2. **Ruling: the chart is called "Stop timeline" everywhere: the view, the card heading and the help; the sidebar description reads "Stop records and the stop timeline" (was "Inspect stop records and the physical state timeline").** — Downtime-sme G10 and page-checks: it draws stop events, not unit states (running, starved, blocked, standby live in Configuration › Production rules › Unit state); one name per thing. — Cost if wrong: two strings.
3. **Ruling: the band is page 13's band for this page's scope: the Units search field, Schedule class (Stop records only, as today), the window and its dates; nothing at the far end (this page has no export or exit); no products, shifts, crews, micro-stops or revision, as today.** — Page 13 rulings 3–5; "the band must not offer a filter the figures ignore" (page-checks). — Cost if wrong: none.
4. **Ruling: the card titles "Stop records" and "Stop timeline" become screen-reader headings; the views row names the card on screen.** — Each fact once; page 4 ruling 4. — Cost if wrong: the cards carry no visible heading; the views row sits right above them.
5. **Ruling: one help button per card (D10). Stop records: What it shows · How the list fits the figures · Columns · What the list follows · Where the rows lead · Micro-stops · When rows are missing · Declared plant (declared plants only). Stop timeline: What it shows · How to read it · Classes · What it follows · Where the bars lead · When stops are missing. The timeline ⓘ and the States header ⓘ go into them (`STATES_INFO`'s accounting sentence word for word; its "physical, coding" opening no longer fits a stop list, where those states sit in Duration and Reason); the help prints no figure.** — D10; the downtime skill's M1, M5, M10, D2, S6, S8 (overlap vs periods starting in the window, carry-in, own duration not clipped or allocated, micro-stops listed, partial-impact events, carried filters, feed gaps and quarantine). — Cost if wrong: long dialogs; nothing else moves.
6. **Ruling: when the URL carries products, shifts, crews or "Include micro-stops" (or, on the timeline, a schedule class), one warning note sits above the card: "Not applied to this list: the product and shift choices carried from another page. It lists every stop of the units, window and schedule class." (timeline: "Not applied to the timeline: … It draws every stop of the units and window, in every class."), naming only the kinds carried. No note otherwise.** — Page-checks ("the list must say what it does not carry"), downtime-sme D2 and invariant 6; page 13 ruling 16 named this as its cost. The filters stay in the URL so the next page applies them again. — Cost if wrong: one line when arriving from a filtered page.
7. **Ruling: the Start column reads "29 Oct 09:30" (`formatShortDateTime`, plant zone, calendar and digits), with the year when the window does not lie in the current plant year; the row's link and checkbox names follow. Shared `EventTable`: the Event Hub list and the Causes drill list change too.** — Owner date rule; page 3 (Loss events) and page 13 ruling 22; one table, one format. — Cost if wrong: e2e link names change (`downtime-mqtt-journey.spec.ts`), listed in `build-tasks.md`.
8. **Ruling: `EventTable` gets an opt-in `stopList`; on a stop list the declared columns Planned · Actual · Lost are never shown.** — Defect 1: they are empty for every stop by construction (only production-loss events carry declared figures). — Cost if wrong: none; the columns return on lists that hold production-loss events, as today.
9. **Ruling: on a stop list the Type column becomes "Schedule class" (the class alone, as the label set says it: Planned · Unplanned · External · Not classified); it is left out when the band picks one class.** — Owner text rule (drop columns constant across rows): every row's kind is "Downtime"; page 3 hid Type with one type picked. — Cost if wrong: one header.
10. **Ruling: on a stop list with one unit chosen, "Unit · asset" becomes "Asset" (the asset, or "—" when the stop names none).** — Page 3 hid the unit column with one unit; the asset still varies. — Cost if wrong: one header.
11. **Ruling: on a stop list the coding state lives in the Reason cell: a coded stop shows its reason, plus a success badge "Reviewed" when the server says reviewed; an uncoded stop shows the warning badge "Not coded" (glyph + word). The Ongoing / Ended chip (the Duration says it) and the Coded / Uncoded chip (the Reason says it) are not repeated in States; the investigation chip, the accounting chip past draft, "Repeat incident" and "View accounting" stay there.** — Each fact once; downtime-sme G7 and M8 (one word for uncoded per screen, "Not coded" as page 3 and page 13); owner badge rule. — Cost if wrong: the Event Hub list keeps "—" and "Uncoded" until page 29, so the two screens differ for a while.
12. **Ruling: event writers get "Code" beside "Not coded" (the shared column's inline button and the `CodeEventDialog` "Code stop" the page shell already mounts); sara and read-only roles see none.** — Downtime-sme U3 and D4; the handler already reaches the page and is dropped (defect 8). Adds a button on this page (Ask 1). — Cost if wrong: one prop.
13. **Ruling: an ongoing stop's Duration keeps "Ongoing 1 h 20 min" in the info tone and gains the live glyph (`StatusIcon.live`).** — Tone + glyph + word, now that the Ongoing chip is not repeated (ruling 11); invariant 2. — Cost if wrong: one icon.
14. **Ruling: the row badges that stay take their glyph from the one shared source (`toneIcon`): the accounting chip ("Accounting: approved" success, "Accounting: in review" info, "… (inputs changed)" warning) and "Repeat incident" (info); the investigation chip already has one. "View accounting" reads "View accounting ↗". Shared: the Event Hub list and the event page summary change too.** — Owner visual rule (tone + glyph + word, one source); exits carry ↗ (page 13 "Stop records ↗", "Plans ↗"). — Cost if wrong: glyphs on two more screens.
15. **Ruling: stop words on stop lists: empty "No stops recorded" / "No stop of these units overlaps this window."; timeline empty "No stops recorded in this window."; table caption "Stop records" (was "Production events"); the row link "Open stop on HDPE Extruder 1, starting 29 Oct 09:30".** — Invariant 22 ("stop" on stop-only lists); "recorded" because an empty list means no stop was recorded, not that nothing stopped (design system §13.2). — Cost if wrong: words.
16. **Ruling: no filter-reset button in the empty states; the band sits right above.** — Nothing added; page 13 ruling 28, page 3. — Cost if wrong: one button later.
17. **Ruling: while older stops are not loaded, the timeline shows one warning note "Timeline is incomplete: the 500 newest stops are drawn; stops that started before 26 Oct 21:14 are not drawn yet." with "Load more stops" inside it, and a dashed line across the rows at that time (title "Stops before 26 Oct 21:14 are not drawn yet"). The time is the start of the oldest loaded stop; the note goes once every stop is loaded.** — Design system §13.2 rule 11 (never fill gaps; unreported intervals marked), downtime-sme S7; defect 2 (HDPE-TRAIN's default window is incomplete). — Cost if wrong: one note and one line.
18. **Ruling: the timeline gets a time axis under its rows: ticks at production-day starts (the site's operational day start, 06:00 on HDPE-TRAIN) labelled with the short date ("12 Oct"), thinned to at most 8 labels (every 1, 2, 3, 5, 7 or 14 days; 4 under 640 px), with faint grid lines across the rows; windows of up to 2 days tick every 3 hours ("06:00", the date at the first tick of each day). No new colour (chart grid and tick tokens).** — The page's question "when"; design system §13.2 rule 11 ("a time axis is a time scale"); this is the chart's own page (page 13 ruling 26 left chart drawing to its page); Ask 2. — Cost if wrong: one axis row to remove.
19. **Ruling: timeline rows are sorted by unit name (were by id); the cut unit name carries its full name as `title`; a minimum-width bar at the window's end is shifted left to stay inside the row.** — Reading order; design system §13 rule 15; defect 9. Layout only, no figure. — Cost if wrong: none.
20. **Ruling: a bar's tooltip and accessible name read "<unit> · 29 Oct 09:30 · 12 min · Unplanned · <reason>", with "Ongoing 1 h 20 min" for an ongoing stop and "Not coded" for an uncoded one.** — Invariant 2 (ongoing with its elapsed time), S5 (uncoded distinguishable where shown), owner date rule; the reason is the event's own field. — Cost if wrong: a longer tooltip.
21. **Ruling: the timeline's drawing stays: class colours (unplanned keeps today's red), hatched Not classified, outlined ongoing, the minimum bar width, the legend; the class word is in the legend and the tooltip.** — D4-C (chart colours stay until the owner asks). The skill's red flag "status red as a series colour" is recorded for an owner colour pass. — Cost if wrong: unplanned keeps a status colour.
22. **Ruling: the timeline keeps drawing every class (the schedule class select stays off it); ruling 6's note says so when a class is carried, and the help states it.** — Nothing changed; colour carries the class. — Cost if wrong: none.
23. **Ruling: nothing else is added to the list: no verification chip, no impact marker, no sort toggle, no Close stop, no selection. The help states that partial- and no-impact downtime events are listed with their full duration and are not stop time in the figures, and that verification is on the event page.** — Owner rule (nothing added); page 29 owns the shared list's columns; Asks 3 and 4. — Cost if wrong: a verifier opens the event page; a partial-impact stop is known from the help only.
24. **Ruling: on a declared plant the Stop records help adds "Declared plant": stops carry no lost tonnes; the day's declared loss and the stops cross-check are on the period page.** — Downtime-sme S9 and invariant 15. — Cost if wrong: none.
25. **Ruling: role gates: every operations role reads both views; Code only for event writers; "View accounting ↗" for every role that reads the event (as today); nothing money-gated on this page.** — Invariant 21. — Cost if wrong: none.
26. **Ruling: page sizes and pagers stay: 20 rows a page with "Rows per page", the "1–20" range (keyset lists have no page count, D11), 500 stops a timeline load.** — Nothing changed. — Cost if wrong: none.
27. **Ruling: the micro-stop threshold value is not printed; the help says micro-stops are listed and drawn like any stop, the Stops figure leaves them out, and names the source (the unit's OEE policy, per unit and asset class; process-trip reasons never micro-stops).** — Downtime-sme G4; page 13 ruling 27. — Cost if wrong: a reader asks for the number; Configuration holds it.
