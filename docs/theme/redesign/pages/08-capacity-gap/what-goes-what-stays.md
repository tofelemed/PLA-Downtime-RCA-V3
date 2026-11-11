# Page 8 — Capacity gap (`/pla-analytics/capacity-gap`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12 (the recommended option taken at every decision, each recorded as a ruling below). Nothing built. Sample: `sample.html` with `?state=full | truncated | empty | declared`, `&units=one` (the Unit column hidden), `&role=operator` (no profile links, no exit), `&help=1` (the card's help dialog), `&theme=night`. It was checked in a headless Chromium at 1440, 1000 and 390, day and night: the page never scrolls sideways, and the table fits at 1440 and scrolls inside its own box at 1000 and 390. The shots are in the session scratchpad, not in `evidence/`.

Figures:
- The first two rows of the sample are HDPE-TRAIN's approved profiles as stored, read once from the dev database (HDPE Extruder 1 × HDPE grade A: sustained 28 t/h, planning 28 t/h; × HDPE grade B: 24 and 24 t/h).
- Every other row is illustrative. HDPE-TRAIN is the only tenant in the dev database with profiles, and it accounts declared losses, so no live page shows the computed layout.
- The declared state uses the live wording.

Before screenshot: `docs/theme/redesign/evidence/baseline/light-1440/pla-analytics__capacity-gap.png` (HDPE-TRAIN, admin, 1440, day, taken before page 1; declared state). Live captures at 1440 / 1000 / 390 come with the build. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Shared: the header and tab row are page 1's, reused unchanged. From the page 3 build (`build-plan-02-03.md`) this page takes, with no copy:
- card help (`ux-kit/card-help`, `ReportCard.help`, `AnalyticsCard.help` / `titleHidden`);
- the warning-note look (`ux-kit/report-look/warning-note.tsx`);
- the pager rule (T12).

From page 1 it takes `PageBand`, `ObjectSearchSelect` and `PageFootStrip` (`ux-kit/band`). From page 5 it takes ruling 14: capacity-based pages wait for the accounting mode.

Shared pieces that change for this page (said here, as the owner's rules ask):
- `pla-analytics-page.tsx` (`bandOf`): an available Capacity gap page no longer gets the separate exit row, because its own band holds the exit. Other pages are unchanged. The declared state keeps the row.
- `model/links.ts`: a new one-line `profileLink(profileId)` over the existing route `/planning/profiles/:profileId`. No other page uses it yet.
- Nothing else shared changes. `MultiCheckSelect` and `KpiInfo` stop being used here and stay as they are elsewhere.

## What is there today (code)

Code:
- `capacity-gap/capacity-gap-page.tsx` (`CapacityGapPage`, `KindDefinitionsInfo`), `capacity-gap-filters.tsx`, `capacity-gap-table.tsx`, `capacity-gap-model.ts` (`CHAIN_KINDS`, `REFERENCE_KINDS`, `KIND_DEFINITIONS`, `rateText`, `reasonText`, `parseCapacityFilters`, `capacityGapQueryOf`);
- `api/v2/queries/capacity-gap.ts` (`useCapacityGapReport`), `api/v2/types/capacity-gap.ts`;
- `pla-analytics-page.tsx` (`bandOf`, the exit row), `model/declared-access.ts`, `components/declared-unavailable.tsx`, `components/analytics-card.tsx`, `components/report-card.tsx`, `components/scope-actions.tsx`, `model/links.ts` (`capacityGapLink`);
- `event-hub/components/multi-check-select.tsx`, `dashboard/kpi-info.tsx`, `ux-kit/date-inputs/date-input.tsx`, `ux-kit/labels/planning-labels.ts` (`RATE_KIND_LABELS`, `RATE_TIMEBASE_LABELS`).

Server: `v2/reports/capacity-gap-v2.controller.ts`, `.dto.ts`, `.service.ts`, `.view.ts`, `domain/profiles/capacity-gap.ts`.

Data: one `GET /v2/reports/capacity-gap?at=&unitIds=&productIds=`. It is keyed under profiles, so a profile or rate change refreshes it, and it is not refetched on window focus. The product list comes from `GET /v2/products?limit=500`.

| Region | Controls and content |
|---|---|
| Header, tabs | Shared (page 1): eyebrow "Production loss analysis", title "Capacity gap". Tabs: Overview · Accounting statement · Loss breakdown · Trends · OEE · Reconciliation & data quality · Loss valuation (money roles) · **Capacity gap** (the last tab). OEE and Capacity gap are left out on a declared plant |
| Exit row | No band (`bandOf`: `banded` is false for `capacity`). "Reports & exports ↗" sits alone, right-aligned, in its own row (money roles). A code comment says the exit "stays reachable until the page's own phase" |
| Filters | Their own row, `role=group` "Capacity gap filters", bottom-aligned. "Units: All" is a checklist button (`MultiCheckSelect`, with a Clear button inside, applied when the list closes; the plant's units). "Products: All" works the same way. "As of" is a visible label above a date field (plant calendar: native for Gregorian, text `YYYY/MM/DD` for Persian), with an ⓘ "The plant date the approved rates are read at; leave it empty for now." URL: `units=` (the shared PLA scope), `products=a,b`, `asOf=YYYY-MM-DD` (a malformed date is ignored) |
| Card | Visible title "Approved rates and gaps". One help button "About this card: Approved rates and gaps", whose dialog has one part, "What it shows": the six kinds with their definitions and the rule paragraph. No Provisional badge and no incomplete note (master data; `response` is undefined, so there is no "Data basis" either) |
| Table | Caption for screen readers "Capacity gap by unit and product". 13 columns: Unit · Product · Nameplate · Nameplate − Demonstrated · Demonstrated · Demonstrated − Sustained · Sustained · Sustained − Planning · Planning · Sustained ÷ Nameplate · Planning ÷ Sustained · Budget · Forecast. Product reads "HDPE-A (startup)" for a mode other than normal (the raw key). Rates are the server string with the unit and timebase in words: "150 t per hour", or "not set". Gap cells show the server string "17.876543211" with "ratio 0.11917695" under it, or the reason ("not set", "different units (not converted)", "different timebases (not converted)"). Ratio cells show "0.8" or the reason (also "zero base"). Every rate, gap and ratio column is `nowrap`. Compact, client pager of 20 rows, `scrollable` (a sideways scroll region) |
| Truncation | Under the table, small muted text: "Only the first 200 profiles are shown: choose units or products to narrow the report." |
| Foot strip | None |
| States | Suspense skeleton. In the card: loading skeleton, refreshing bar over the kept rows (same tenant), error with Retry (one request), and the empty text "No approved production profile is in force for these units and products at this date." |
| Declared plant (HDPE-TRAIN) | The tab row has no OEE and no Capacity gap, so no tab is selected. No filters, no foot strip. "Reports & exports ↗" alone at the right (money roles). Dashed note "Not available: this plant accounts declared losses" (`DECLARED_NOT_AVAILABLE`). While the accounting mode loads, the computed layout renders and `GET /v2/reports/capacity-gap` is sent (page 5, defect 3). The rail still lists Capacity gap (D4-B) |
| Charts | None |
| Ways in | The Overview's "Sustained capacity" tile, "Rates" (capacity ledger, `capacityGapLink`: the same units plus window parameters, which this page ignores). The rail. The tab row. "Next: Capacity gap →" in the foot strip of Loss valuation, and of Reconciliation & data quality for operators |

By role: every role opens the page. It is an operations page and shows no money. omid (operator) sees the same filters and table, without "Reports & exports ↗". reza, sara, leila, farid, bahram, darya, kamran and admin see the same layout with the exit. On HDPE-TRAIN every role sees the declared note. The server checks only sign-in and limits units to the caller's scope (`namedReportUnits`, 422 `INVALID_REFERENCE` for others).

### Items hidden today

- The kind definitions and the rule paragraph, behind the help button.
- The As-of ⓘ.
- The Clear button inside each checklist.
- The instant the server read the rates at (`at`). With the date field empty ("now") nothing on screen says which moment the rates are from.
- Per kind, the rate version id, version number, effective from and effective to. Per row, the profile version and the quantity unit. All of these come in the response.
- The response time (`asOf`).
- The limit, which shows only in the truncation sentence.
- The page itself on declared plants (tab left out).

### Repetitive text

- "not set" up to three times for one missing kind. When Planning is not set, Planning, Sustained − Planning and Planning ÷ Sustained all read "not set".
- The word "ratio" in every gap cell.
- "Units:" and "Products:" inside the two buttons, before "All".
- The unit name on every row while the scope holds one unit (a constant column).
- The card title "Approved rates and gaps" right under the page title "Capacity gap".
- The unit and timebase in words after every rate ("t per hour"). This is needed, because kinds can differ in timebase; only the format changes.

### Defects found while reading

1. Gap figures carry no unit. "17.876543211" is a quantity per time with nothing after it. The ux-kit rule says a quantity is never shown without its unit (`Quantity`), and pla-sme M2 asks for the unit once per column or heading.
2. Rates, gaps and ratios print the raw server strings: Latin digits on a Persian-digit plant, no grouping, up to nine decimals ("132.123456789"). The ratio is a bare fraction ("0.11917695") with no whole named (pla-sme M5, M8).
3. The operating mode is printed as its key, "(startup)". The profile page uses `operatingModeLabel` ("Startup").
4. The as-of instant the server used (`at`) is never shown. With the date field empty, nothing tells the reader that the rates are those in force now.
5. Every rate, gap and ratio column is `nowrap`. A reason such as "different timebases (not converted)" therefore widens its column, and with 13 columns the table scrolls sideways inside its card at 1440 (code read).
6. The same rate version reads "28 t per hour" here and "28.00 t/h" on its profile page (pla-sme M1).
7. On a declared plant, the computed layout and its request flash while the accounting mode loads (page 5, defect 3; fixed by page 5 ruling 14, shared).
8. The e2e journey `e2e/marun-hdpe-tiers-readonly.spec.ts` (admin) expects `pla-capacity-gap` and `capacity-gap-definitions` on HDPE-TRAIN. That plant has been declared since 27 Oct, and the definitions have been in the help dialog since page 3, so the test is stale. It runs only with `MARUN_E2E_PASSWORD`.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | "Units: All" and "Products: All" checklist buttons and their Clear | The band's search fields "All units" / "2 units" and "All products" / "2 products", named for screen readers "Units" and "Products" (ruling 3) |
| 3 | The As-of ⓘ | The card's help, part "As of and approval" (ruling 4) |
| 4 | The separate exit row above the filters | "Reports & exports ↗" at the band's far end (ruling 2) |
| 5 | The visible card title "Approved rates and gaps" | A screen-reader heading that still names the help button and its dialog (ruling 7) |
| 7 | The Unit column while the scope holds one unit | Hidden; the band names the unit (ruling 10) |
| 10 | "ratio" before the share in every gap cell | The column heading names the share once: "% of Nameplate" (ruling 14) |
| 12 | "not set" in a step or ratio whose kind is not set | "—"; the kind's own cell in the same row still says "not set" (ruling 16) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1, 2, 3 | Filters | Their own row → the shared band card (`PageBand`): Units, Products, As of, then the exit at the far end (rulings 2–4) |
| 3 | "As of" | A label above the field → the word beside the field on the band's line (ruling 4) |
| 5 | Help | One part, "What it shows" → the same single button with these parts: What it shows · How the figures fit together · Figures · Where the figures lead · As of and approval · When figures are missing · Data basis (ruling 8) |
| 6 | Truncation | A muted sentence under the table → the warning note above it, with the same words (ruling 9) |
| 8 | Product cell | Plain text → a link to the profile (its rate versions, effective dates and state), for every role but operator. The mode reads "HDPE grade B (Startup)" (rulings 11, 12) |
| 9 | Rates | "150 t per hour" → "150.00 t/h": plant digits, two decimals, the profile page's unit format, and the exact server value on hover (ruling 13) |
| 10 | Steps | "17.876543211" over "ratio 0.11917695" → "17.88 t/h" over "11.9 %" (ruling 14) |
| 11 | Ratios | "0.857142857" → "85.7 %" (ruling 15) |
| 12 | Reason words in step and ratio cells | Keep the column from wrapping → wrap inside their cell; figures stay on one line (ruling 16) |
| 12 | Step and ratio headings | One line → two lines, broken after the sign: "Nameplate −" / "Demonstrated", "Sustained ÷" / "Nameplate". Same words (ruling 22) |
| 13 | Foot strip | None → "Approved rates in force at 12 Nov 2026 14:05" (from the response's `at`). No "Next" link, because Capacity gap is the last tab (ruling 6) |
| 14 | Declared plant | Unchanged, plus the wait for the accounting mode (page 5 ruling 14) (ruling 17) |

## What stays

- One card with one table; every column, in today's order (each kind, the step after it in chain order, then the two ratios, then Budget and Forecast).
- The kind labels (`RATE_KIND_LABELS`) and the step headings "Nameplate − Demonstrated", "Demonstrated − Sustained", "Sustained − Planning".
- The ratio headings "Sustained ÷ Nameplate", "Planning ÷ Sustained".
- "not set" in a kind's cell. The reasons "different units (not converted)", "different timebases (not converted)" and "zero base".
- Signs as the server sends them: a step is negative when the lower kind is higher.
- Server order: unit, product, mode.
- Compact density, 20 rows a page, the pager (T12 rule), and the sideways scroll region at narrow widths.
- The filters and what they send: units through the shared `units=` scope, products through `products=`, As of through `asOf=` at 00:00 plant time of the chosen date, and "now" when the field is empty. Choices apply when a list closes.
- The truncation words and their test id `capacity-gap-truncated`. The empty text. Loading skeleton, refreshing bar and error with Retry.
- No Provisional badge and no incomplete note: the page reads approved master data.
- "Reports & exports ↗" for money roles.
- The declared rule (page hidden from the tab row, the note, the exit for money roles), the role rules, the route and URL, `capacityGapLink` and the Overview's "Rates" drill.
- Sizes and density.
- Test ids `pla-capacity-gap`, `capacity-gap-card`, `capacity-<kind>`, `capacity-gap-<n>`, `capacity-ratio-<kind>`.

## Rulings (D12: recommended options taken)

1. **Ruling: no row of views; one card.** — The page asks one question: which rates are approved, and how far apart the kinds are. The owner gives tabs only to distinct questions. — Cost if wrong: none; the table is self-contained.
2. **Ruling: the page gets the shared band card (`PageBand`, label "Capacity gap scope") holding its own controls, in this order: Units, Products, As of. "Reports & exports ↗" sits at its far end, for money roles. No window, ledger or revision is added, because the page reads master data. No Site field is added either: the band's units come through the shared `units=` scope from the other PLA pages. `pla-analytics-page.tsx` stops drawing the separate exit row for an available Capacity gap page.** — Owner page pattern: object pages get a band, with the object selector first and links at the far end. Nothing is added. The code comment already said the exit row would last only "until the page's own phase". — Cost if wrong: a Site field can be added later (one component).
3. **Ruling: Units and Products become the band's search field (`ObjectSearchSelect`), reused as is: "All units" / "2 units" and "All products" / "2 products", applied when the list closes as today. The checklist's in-list Clear goes; unticking returns to all.** — Owner band rule: a search field with a dropdown, no registry list or Clear beside it. It is the same field the other seven PLA pages use (page 1). — Cost if wrong: clearing several ticked products takes one click each.
4. **Ruling: "As of" keeps a visible word, placed beside the date field on the band's line, not above it. The field is still named "As of" for screen readers. The ⓘ goes, and its text joins the card's help.** — A date field has no options to name it, and an empty one says nothing; the owner's "unlabelled, named by short options" rule covers dropdowns. D10: help goes behind the card's one button, not a "?" per field. — Cost if wrong: the word moves back above the field.
5. **Ruling: the as-of reading stays as it is: 00:00 plant time of the chosen date, and "now" when the field is empty. The foot strip now shows the instant (ruling 6).** — A redesign changes no behaviour (design system §13 rule 27; page 7 ruling 3). Recorded as an open point: the PLA window reads plant dates from the policy's production-day start, and HDPE-TRAIN's profiles took effect at 06:00 on 17 Oct. Choosing "17 Oct" therefore reads 00:00 and finds no profile. Reading at the production-day start would change which rates a chosen date shows; that is the owner's call. — Cost if wrong: a rate's first day can show the previous version. The foot strip's "00:00" shows the reader why.
6. **Ruling: a foot strip (`PageFootStrip`) states the instant the server read the rates at: "Approved rates in force at 12 Nov 2026 14:05". It is formatted from the response's `at` in the plant zone, calendar and digits, with the year (`formatShortDateTime(…, true)`). It has no "Next" link, because Capacity gap is the last tab of the row (as page 7's declared state). It is shown only once data has arrived.** — The owner's pattern: the foot strip states the selected item once. Fixes defect 4: the instant was nowhere on screen. With the card title hidden (ruling 7), it also keeps the word "approved" on screen. — Cost if wrong: a strip with one fact; it goes, and the instant moves into the help's "Data basis".
7. **Ruling: the card title becomes a screen-reader heading. It still names the help button: "About this card: Approved rates and gaps".** — Each fact once: it sits right under "Capacity gap". Pages 3, 4 and 7 did the same for single cards. — Cost if wrong: a card with no visible heading.
8. **Ruling: one help button (D10). Its parts, in order: What it shows · How the figures fit together · Figures · Where the figures lead · As of and approval · When figures are missing · Data basis.** — D10.
    - The parts come from a new `capacity-gap-help.ts`. `KindDefinitionsInfo` goes, and its words (`KIND_DEFINITIONS` and the rule paragraph) are kept inside the parts.
    - "Data basis" is built by the page from the response, because this report carries no calculation snapshot and `AnalyticsCard` adds none: "Approved production profiles and their approved rate versions, as stored · ordered by unit, product and operating mode · as of 12 Nov 14:05".
    - The help prints no figure that is not on the screen.
    - It names Configuration › Profiles & rates in words.

    — Cost if wrong: a long dialog; nothing else moves.
9. **Ruling: the truncation sentence becomes the shared warning note (`WarningNote`) above the table, with today's words. The lead is "Only the first 200 profiles are shown:" and the text "choose units or products to narrow the report.". The limit comes from the response, in plant digits. The test id is kept.** — Warnings stay visible (pla-sme invariant 20), in the one-note look of every PLA card, before the figures they govern. — Cost if wrong: the note moves back under the table.
10. **Ruling: the Unit column is hidden while the scope holds one unit (one unit ticked, or a plant with one unit).** — Owner text rule: drop columns that are constant across rows. It is page 3's rule for the loss-event tables. — Cost if wrong: one condition to remove.
11. **Ruling: the product name links to its profile, `/planning/profiles/<profileId>` (the approved profile version in force at the as-of instant). Its page lists every rate version with its effective dates and state. The link is built by a new one-line `profileLink` in `model/links.ts`, over the existing route. It shows only for roles with `canViewAnalysis` (the Profiles & rates gate). Operators see plain text. Steps and ratios get no link, and the help says why.** — Every row drills to its rows (owner rule, pla-sme invariant 16); the rows behind a rate are its version records. No builder existed, so one is added and flagged. A name-cell link is the pattern of pages 3, 5 and 7. — Cost if wrong: one link to remove. The more precise alternative, rate cells to `#rate-<rateVersionId>`, uses the same route and anchor and would put seven links on a row.
12. **Ruling: the operating mode reads by its label, "HDPE grade B (Startup)" (`operatingModeLabel`, as on the profile page).** — Owner text rule: names, not keys (defect 3). — Cost if wrong: none.
13. **Ruling: rates are shown with `Quantity`: the plant's digits and grouping, two decimals, and the server value on hover as sent. The unit uses the profile page's format, `t/h` (`<uom>/<timebase>`). The unit stays in each cell, not in the heading, because kinds of one row can differ in timebase and rows can differ in unit.** — pla-sme M8 and M1 (defects 2 and 6); S5 and invariant 13 keep the unit per cell where it varies. — Cost if wrong: a per-second rate below 0.005 reads 0.00. The hover keeps the exact value; the fix would be more decimals for `s` and `min` timebases.
14. **Ruling: a step shows its figure with the upper kind's unit ("17.88 t/h", from the row's `rates[upper]`, not computed). The share sits under it as a percentage from `formatRatio`, with one decimal and without the word "ratio" ("11.9 %"). The step heading gets a second, muted line that names the whole: "% of Nameplate", "% of Demonstrated", "% of Sustained".** — Fixes defect 1 (a quantity always carries its unit). pla-sme M5: every percentage names its whole, here once per column. Each fact once. — Cost if wrong: heading words only.
15. **Ruling: the ratio columns show the server's ratio as a percentage, "85.7 %", using `formatRatio`, which moves the decimal point on the digits and never goes through a float. The headings stay "Sustained ÷ Nameplate" and "Planning ÷ Sustained", which name the whole.** — pla-sme M5 and M8. The whole app shows ratios this way (OEE, coverage). — Cost if wrong: none.
16. **Ruling: a step or ratio whose reason is `not_set` reads "—". "not set" stays in the kind's own cell of the same row. The other reasons ("different units (not converted)", "different timebases (not converted)", "zero base") stay in words and wrap inside their cell; figures do not wrap.** — Each fact once. The warning stays on screen in the same row (invariants 10 and 20), and the help defines "—". Wrapping, together with ruling 22's two-line headings, fixes the sideways scroll at 1440 (defect 5). — Cost if wrong: "not set" comes back in the derived cells.
17. **Ruling: on a declared plant the page stays as it is: the note, the tab row without OEE and Capacity gap, "Reports & exports ↗" alone for money roles, no band and no foot strip. It waits for the accounting mode before choosing the content (page 5 ruling 14, shared in `pla-analytics-page.tsx`).** — pla-sme invariant 14: declared mode shows no capacity figure. The guide (§5, declared basis) names this page. Recorded as an open point: a declared policy applies to its accounting unit only, so other units stay computed, but the page is hidden plant-wide (`useLossAccountingMode()` without a unit). On HDPE-TRAIN, EXT-Line2 has no profiles, so nothing is lost today. — Cost if wrong: none for this page.
18. **Ruling: "Reports & exports ↗" stays at the band end for money roles, although the page has no window.** — D11-7: every PLA page keeps this exit, money-gated. Nothing is removed. — Cost if wrong: none.
19. **Ruling: the empty text stays: "No approved production profile is in force for these units and products at this date.". The help adds where profiles are added and approved.** — pla-sme S3: it names what is missing. Owner text rule: no explanatory text on screen. — Cost if wrong: none.
20. **Ruling: the Overview's "Rates" drill (`capacityGapLink`) and its target stay as they are. The page does not take the window's end as its as-of. The help states the difference: the capacity waterfall used the sustained rate in force in each period of its window, while this page shows one instant.** — No behaviour change. pla-sme D4: when a target's total can differ, the difference is stated. — Cost if wrong: a reader compares a past window with today's rates; the help says so.
21. **Ruling: the help says that "gap" on this page is a step between two rates, not the production gap (target − actual) of the statement and reconciliation. The page name, route and headings stay.** — pla-sme M6 and the vocabulary (§4, "Gap / shortfall"). The two meanings never meet on one screen. — Cost if wrong: none.
22. **Ruling: the table keeps its 13 columns in today's order, compact density, 20 rows a page and the pager. The step and ratio headings break after their sign onto two lines with the same words: "Nameplate −" / "Demonstrated" / "% of Nameplate" (muted), and "Sustained ÷" / "Nameplate". The table scrolls sideways only inside its own labelled region, at 1000 and 390, never the page.** — Owner: keep sizes and density; no sideways scroll of the page. The report look sets headings uppercase and on one line (`REPORT_HEAD`, `headClass`), so five long headings alone made the table about 1,620 px wide. In the sample, with every kind set and three units, the table fills 1,294 of 1,294 px at 1440 after the break, and one unit leaves room. The real cells are 2 px wider a side (`px-3`), so the build checks 1440 with every kind set. — Cost if wrong: taller headings; the words are unchanged.
