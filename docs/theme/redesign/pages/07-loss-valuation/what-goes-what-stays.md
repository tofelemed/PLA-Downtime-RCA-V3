# Page 7 — Loss valuation (`/pla-analytics/valuation`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12 (the recommended option taken at every decision, each recorded as a ruling below). Nothing built. Sample: `sample.html` with `?basis=margin | economic`, `&state=full | notvalued | empty`, `&plant=declared` (HDPE-TRAIN's layout), `&help=1` (the shown card's help dialog), `&theme=night`. The computed-plant figures in the sample are illustrative. The declared state uses the live HDPE-TRAIN figure of the baseline capture (HDPE Extruder 1, 21,000.00 USD, contribution margin, 11 Oct – 10 Nov). Before screenshot: `docs/theme/redesign/evidence/baseline/light-1440/pla-analytics__valuation.png` (HDPE-TRAIN, admin, 1440, day, taken before page 1). Live captures at 1440 / 1000 / 390 come with the build. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Shared: the header, tab row, band and foot strip are page 1's, reused unchanged. From the page 3 build (`build-plan-02-03.md`) this page takes, with no copy: card help (`ux-kit/card-help`, `ReportCard.help`, `AnalyticsCard.help` / `titleHidden`), the one warning note with the missing count (`SnapshotStatus`, `approvedOnly` already passed by both cards), the automatic "Data basis" help section, and the pager rule (T12).

Five shared pieces change for this page. Each change is said here, as the owner's rules ask:
- `LossValueCard` (also Reports › Loss value and the monthly statement in ops-reports). The value column becomes "Value (USD)" with bare figures. The total moves from a sentence to a table footer. Rows and total get the valuation flags. The Provisional mark follows draft periods. "Not valued" becomes a status badge beside the title. The other hosts get the same look. Row links, the hidden title and the view in the heading are opt-in, and only this page passes them.
- `EconomicBreakdownCard` / `EconomicBreakdownTable` (also Reports, the monthly statement, and the period page's valuation "Breakdown"). Figures are bare under "Value (USD)", and "Not valued" gives its reasons once, in Notes. The card's hosts get the server total as a footer; the period page does not pass it, because its tiles state the total. Row links and the hidden title are opt-in.
- `LossTable`: its "partly valued" and "provisional rate" badges move to a shared `components/value-flags.tsx`. Words and look are unchanged.
- `AnalyticsCard`: an optional `badge`, passed to `ReportCard`'s existing `badge` slot. The default is unchanged.
- `ModeField`: an optional hidden label. The default is unchanged.

## What is there today (code)

Code: `pages/valuation-page.tsx`, `reports/loss-value-card.tsx`, `reports/economic-breakdown-card.tsx`, `valuation-breakdown/economic-breakdown-table.tsx`, `valuation-breakdown/breakdown-model.ts`, `components/view-picker.tsx` (`ModeField param="valuation" label="Valuation basis"`), `components/mode-field.tsx`, `components/analytics-card.tsx`, `components/report-card.tsx`, `components/snapshot-status.tsx`, `components/scope-actions.tsx`, `components/pla-foot-strip.tsx`, `components/ledger-approved-toggles.tsx`, `pla-analytics-page.tsx` (`bandOf`: Ledger shown on this page unless declared), `model/view-modes.ts` (`VALUATION_MODES`), `model/analytics-scope.ts` (`lossValueQuery`, `lossValueComponentsQuery`), `model/display.ts` (`valueText`, `notValuedReason`), `model/money-access.ts` (`plaPagesFor`), `display-currency/*` (`DISPLAY_CURRENCY_SWITCH_ENABLED = false`, `entriesInCurrency`). Server: `v2/reports/loss-value-report.ts`, `loss-value-components.ts`, `loss-value-default.ts`, `domain/valuation/economic-view.ts`, `rework-parts.ts`. Data: one `GET /v2/reports/loss-value` per view (`groupBy=unit&metric=margin|standard_cost|operational_cost`, or `groupBy=component&metric=economic_impact`), with the band's ledger.

| Region | Controls and content |
|---|---|
| Header, tabs | Shared (page 1): eyebrow "Production loss analysis", title "Loss valuation". Tabs: Overview · Accounting statement · Loss breakdown · Trends · OEE · Reconciliation & data quality · **Loss valuation** · Capacity gap. OEE and Capacity gap are hidden on a declared plant. Loss valuation shows only for money roles (`plaPagesFor`); the route is gated by `canViewMoney` (menu gate) |
| Band | Site (several sites only), Units search field, **"Valuation basis"** select with a visible label above it (Contribution margin · Standard cost · Operational cost · Economic impact components; `?valuation=`; the first is the default), window preset, From / To, Ledger (Plan / Capacity; hidden on a declared plant), Revision (Approved only / Include drafts). Far end: "Reports & exports ↗" |
| Card (three cost views) | Title "Loss value · Commercial opportunity (contribution margin)" (server label; "Standard cost view", "Operational cost (cost per hour)"). Provisional badge when the response is provisional. A "Not valued" outline badge at the right when every total currency is unvalued. The help button "About this card: Loss value · …" contains "What it shows", which says "… The currency follows the choice in the page header", and "Data basis" (runs · policy · coverage · as of). The warning note "Totals are incomplete: 98 % of periods calculated (3 periods missing).". Table "Loss value by unit" (caption): Unit · USD, with one column per currency when the scope has no USD value; cells read "21,000.00 USD" or "Not valued in USD (<reason>)"; compact; 20 a page. Under the table, a sentence: "Total: 21,000.00 USD". Unit names are plain text |
| Card (economic view) | Title "Economic impact by component". Provisional badge. Help: "What it shows" = "Values from before the breakdown are listed as not broken down.", plus "Data basis". The warning note. Table: Component · Value (USD) · Quantity · Notes; cells "12,400.00 USD", "— USD (FX rate missing)", "— USD (not valued)"; Notes "partly valued · provisional FX rate · <reasons>". No total. Component names are plain text |
| Foot strip | "12 Oct – 11 Nov 2026" · "Next: Capacity gap →" (declared plant: the window only, because Loss valuation is the last tab) |
| States | Suspense skeleton; per card: loading skeleton, refreshing bar, error with Retry (one request). Empty: "Nothing valued in these periods." / "No economic value in these periods (the valuation policy may have no economic view)." |
| Declared plant (HDPE-TRAIN) | Same page, without the Ledger toggle (plan ledger only). Baseline: one row "HDPE Extruder 1 · 21,000.00 USD" and "Total: 21,000.00 USD" |
| Charts | None |

By role: reza, sara, leila, farid, darya, kamran and admin see the same page. omid (operator) has no tab and no route (gate). The server answers 403 `MONEY_NOT_VISIBLE` to a non-money caller. Drills today: none.

### Items hidden today

- The data basis behind the help button.
- The server's `fxProvisional` flag per currency. It is not in the frontend type (`CurrencyValueView`), so the unit table never shows it.
- The `status: mixed` (partly valued) state in the unit table.
- The server's `valuationStatus` and `approvedPeriods`. Only the "Not valued" override reads them.
- The server's economic-view `total`. It comes in the same response and is not shown.
- The policy's default valuation view. The page always sends `metric` and opens on Contribution margin.
- The USD / IRR switch, hidden app-wide (`DISPLAY_CURRENCY_SWITCH_ENABLED = false`, DECISIONS 2026-10-24).

### Repetitive text

- The card title repeats the band's choice, in other words: "Commercial opportunity (contribution margin)" under "Contribution margin"; "Economic impact by component" under "Economic impact components".
- "USD" in the column heading and again after every figure, in both tables.
- "Not valued in USD (…)": the currency again, under a USD column.
- The economic "— USD (FX rate missing)" cell and the same reason again in Notes.
- The total as a sentence, which repeats the column's currency. On a one-unit plant it repeats the single row (HDPE-TRAIN: 21,000.00 twice).

### Defects found while reading

1. The help says "The currency follows the choice in the page header". No currency choice is on the page or in the header: the switch is hidden app-wide (DECISIONS 2026-10-24), and money always shows in USD.
2. A provisional FX rate is never flagged in the unit table. The type drops `fxProvisional`, and with "Approved only" the card shows no mark at all. This breaks guide §5.5 ("those values are flagged everywhere") and pla-sme §3.7.
3. A partly valued unit ("status: mixed": some lines without a price) shows an amount with no hint that it leaves lines out.
4. The Provisional mark reads the envelope's `isProvisional`. On this report it also turns on when the total is partly valued or uses a provisional FX rate (`provisionalData`, `loss-value-report.ts`). With "Include drafts", a fully approved window can therefore say "Provisional" because of an exchange rate. That is another meaning of the word (pla-sme §3.4, M6).
5. The economic empty text guesses a cause ("the valuation policy may have no economic view").

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Visible label "Valuation basis" | The screen-reader name "Valuation view". The select is named by its options (ruling 2) |
| 2 | Card titles that repeat the band ("Loss value · Commercial opportunity (contribution margin)", "Economic impact by component") | Screen-reader headings in the band's words: "Loss value · Contribution margin", "Economic impact by component" (ruling 4) |
| 4 | "USD" after every figure; "in USD" inside "Not valued in USD (…)" | The heading "Value (USD) · Contribution margin" (ruling 5) |
| 7 | The sentence "Total: 21,000.00 USD" | The table footer "Total (3 units)" under the Value column (ruling 6); none when the table has one row (ruling 7) |
| 9 | "(FX rate missing)" in the economic value cell; "— USD (not valued)" in the "Not valued" row | "Not valued"; the reason once, in Notes. The "Not valued" row shows "—" (ruling 14) |
| 12 | "(the valuation policy may have no economic view)" in the empty text | The card's help, "When figures are missing" (ruling 17) |
| 3 | "The currency follows the choice in the page header" | Gone (defect 1). The help says the amounts are in US dollars and are never converted in the browser (ruling 16) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 3 | Help | Same single button per card, with new parts: What it shows · How the figures fit together · Figures · Where the figures lead · Valuation view and currency · Ledger and revisions · Declared accounting (declared plants) · When figures are missing · Data basis (automatic, last) (ruling 15) |
| 5 | Unit names | Plain text → link to that unit's loss events, `lossEventsLink(scope, { unitIds: [key], eventOee: 'all' })` (ruling 11) |
| 6 | Valuation flags | None → "partly valued" and "provisional rate" on unit rows and the total, as on the loss tree (ruling 8) |
| 8 | "Not valued" | Outline badge at the card's right → status badge beside the title, warning tone, glyph and word (ruling 10) |
| 10 | Economic component names | Plain text → links: the quality parts to "the periods with their lot dispositions" (`dispositionsLink`), lost contribution to the loss events (`lossEventsLink`, all components). Not broken down and Not valued get no link, and the help says why (ruling 12) |
| 11 | Economic total | Not shown → the server's economic-impact total as the footer "Total (7 components)" (ruling 13) |
| 13 | Provisional mark | From the envelope's `isProvisional` → from `valuationStatus` (draft periods only). The FX and partly-valued facts move to the rows (ruling 9) |
| 14 | Declared plant | Unchanged, plus one help part, "Declared accounting" (ruling 18) |

## What stays

- The four views, their option words, `?valuation=` values and the default (Contribution margin) (rulings 1–3).
- The band's fields and order: Site, Units, the view select, window, From / To, Ledger (computed plants), Revision.
- "Reports & exports ↗" at the band end.
- One card at a time, with the incomplete note inside it, the Provisional badge (now draft periods only), "Not valued" and one help button.
- The unit table: every row, one column per currency when USD is absent, compact density, 20 rows a page, the pager (T12 rule).
- The economic table: all four columns, the server's part order, Quantity with its unit in each cell, the "Not broken down" and "Not valued" rows, Notes with every reason.
- Signs as the server sends them (salvage negative).
- "Not valued (<reason>)", never 0.
- Every loading, refreshing, empty and error state, with Retry. The empty text "Nothing valued in these periods.".
- The foot strip "Next: Capacity gap →" (declared: window only).
- The money gate (tab and route), the role rules, the declared rules (no Ledger), sizes and density, routes and URLs.
- Test ids `pla-valuation`, `report-loss-value`, `report-value-row`, `report-value-total` (now on the footer row), `report-value-not-valued`, `report-economic-breakdown`, `breakdown-row`.

## Rulings (D12: recommended options taken)

1. **Ruling: the four valuation views stay one band choice; no row of views.** — They are four alternative costings of one question, what the window's losses are worth. They are never summed and show one at a time (pla-sme §3.7, invariant 8). The owner gives tabs only to distinct questions. The economic option differs only in how the server reports that view (by component, not by unit). This is the same pattern as the Ledger toggle and Trends' OEE policy. — Cost if wrong: a later views row over the same `?valuation=` values; nothing in the URL changes.
2. **Ruling: the select loses its visible label; its screen-reader name becomes "Valuation view" (was "Valuation basis"). The options keep their words, and `?valuation=` keeps its values. `ModeField` gets an opt-in hidden label.** — Owner band rule (unlabelled, named by short options), as page 3's "By reason" and page 4's "By day". "Valuation view" is the pla-sme vocabulary word and D11-5's word; the server's `basis` field means something else (where the values come from). — Cost if wrong: the label change in two unit tests.
3. **Ruling: the page keeps opening on Contribution margin. It does not open on the valuation policy's default view (economic impact on HDPE-TRAIN).** — A redesign changes no behaviour (design system §13 rule 27). Reports opens the same card on margin too. The help names the view in use. Recorded as an open point: SME V8 (`loss-value-default.ts`) says reports open on the policy's default view. The guide (§5.5) still says contribution margin is the default. Which view this page opens on is a product decision. — Cost if wrong: finance on HDPE-TRAIN picks "Economic impact components" once per visit.
4. **Ruling: both card titles become screen-reader headings on this page, in the band's words ("Loss value · Contribution margin", "Economic impact by component"). They also name the help button and its dialog. Reports and the monthly statement keep their visible titles and the server labels.** — Each fact once (pages 3 and 4 did the same). The server label "Commercial opportunity (contribution margin)" is a second name for the band's "Contribution margin" (M1). — Cost if wrong: a card with no visible heading; the band and the column heading name it.
5. **Ruling: the value column reads "Value (USD)" on every host of the two cards. Cells show the figure alone, and a missing value reads "Not valued (<reason>)". On this page the heading also names the view: "Value (USD) · Contribution margin", "Value (USD) · Economic impact". With no USD value, each reported currency keeps its own column, "Value (IRR)".** — Unit once per heading (pla-sme M2, pages 2 and 3). D11-5 keeps the valuation view in the amount heading wherever the title does not say it. One look on every host of a shared card (owner rule). — Cost if wrong: a heading change on Reports and in the monthly statement.
6. **Ruling: the total becomes the table's footer, "Total (3 units)", aligned under the Value column and shown on every pager page. This applies on Reports and in the monthly statement too. `report-value-total` stays on that row.** — Page 3's approved table look (D8 item 4, D11): the total as the last row, with the count of what it covers (invariant 11). It is the server total (invariant 2). — Cost if wrong: a footer back to a sentence.
7. **Ruling: when a table holds a single row, no footer is shown; the row is the total. This holds for both tables.** — Each fact once. On HDPE-TRAIN (one unit) the footer would repeat 21,000.00 under the same 21,000.00. This departs on purpose from `LossTable`, which keeps its footer for one group (approved on page 3, not changed). — Cost if wrong: one condition to remove.
8. **Ruling: unit rows and the total carry the loss tree's valuation flags, "partly valued" and "provisional rate". The badges move from `loss-table.tsx` into a shared `components/value-flags.tsx`, with the same words, look and hover text. The frontend type `CurrencyValueView` gains the `fxProvisional` field the server already sends (optional in the type, so older fixtures keep compiling). This is not an API change.** — Guide §5.5 and pla-sme §3.7: provisional FX "is flagged everywhere". Invariants 10 and 20: warnings stay on screen. Today nothing flags either state, and with Approved only no marker shows at all (defects 2, 3). — Cost if wrong: two small badges on some rows.
9. **Ruling: the Provisional mark follows the server's `valuationStatus` (provisional when a draft period is included), not the envelope's `isProvisional`. Both cards, on every host. Today's override for "nothing valued and every period approved" becomes part of the same rule.** — pla-sme §3.4 and M6: "Provisional" means draft revisions. The FX and partly-valued facts now sit on the rows (ruling 8), so no warning leaves the screen. — Cost if wrong: the mark comes back for exchange rates; the flags stay either way.
10. **Ruling: "Not valued" (every currency of the total unvalued) becomes a status badge beside the title, where the Provisional mark sits: warning tone, the warning glyph and the word. It uses a new optional `badge` on `AnalyticsCard`, passed to `ReportCard`'s existing `badge` slot.** — Owner visual rule: status badges are tone, glyph and word from one shared source, beside the title. pla-sme C2 counts not-valued among the warnings. Design system §4 puts "Incomplete" in warning. — Cost if wrong: one tone change (to neutral, "Missing").
11. **Ruling: unit names link to that unit's loss events (`lossEventsLink(scope, { unitIds: [key], eventOee: 'all' })`). The total has no link, and the help says its rows are the units above. `LossValueCard` gets an optional `unitLink`; only this page passes it.** — Every KPI drills down (owner rule, invariant 16). It is the same target as the loss tree's unit rows (`lossGroupLink`, D11) and page 5's unit rows (05-oee ruling 6). No builder exists for "the loss tree in this view for one unit". The help points there in words and states that the event list shows quantities, not values. — Cost if wrong: one optional prop to remove.
12. **Ruling: economic parts drill with existing builders.**
    - The quality parts (variable cost, salvage, disposal, downgrade price difference, rework cost, the four yield-loss parts and displaced output) open the periods with their lot dispositions (`dispositionsLink`).
    - Lost contribution opens the loss events of every component (`lossEventsLink(scope, { eventOee: 'all' })`).
    - Not broken down and Not valued get no link; the help says why.
    - `EconomicBreakdownTable` gets an optional `rowLink`; only this page passes it.

    — In the server's model (`economic-view.ts`, `rework-parts.ts`), only quality lines (scrap, downgrade, rework) produce the quality parts. Every loss kind produces lost contribution. Invariant 16 and D11-1 use the same targets. The help states the gaps: lines with no event, scrapped lots' lost sales listed under dispositions, and quantities rather than values. — Cost if wrong: a reader expecting values per event gets the event list; the help says so.
13. **Ruling: the economic table shows the server's economic-impact total (`data.total`, from the same response) as its footer, "Total (7 components)", with the total's flags in Notes and an empty Quantity cell. Every host of `EconomicBreakdownCard` gets it (this page, Reports, the monthly statement). The period page does not pass it, because its valuation tiles state the total.** — Today the economic view is the only one of the four views with no answer figure (pla-sme U2, invariant 11). The server builds the parts to add up to this total, and an integration test checks it (`valuation-economic.int-spec.ts`, "the parts add up to the total"). No browser sum. The figure is not on screen today, so this was an "ask", resolved by D12. — Cost if wrong: one footer row to remove.
14. **Ruling: economic value cells show the figure alone under "Value (USD)". A part with a missing value reads "Not valued", and its reasons appear once, in Notes (was "— USD (FX rate missing)" plus the same reason in Notes). The "Not valued" row itself shows "—" in the value cell, because its name already says it. Quantity keeps its unit in each cell, because rows can carry different units. Every host of the table gets this, the period page's "Breakdown" included.** — Unit once per heading. Each fact once. pla-sme invariant 10 is met by the row ("Not valued" plus the reason). One look for one shared table. — Cost if wrong: two words in a shared cell.
15. **Ruling: one help button per card (D10), with these parts in order: What it shows · How the figures fit together · Figures · Where the figures lead · Valuation view and currency · Ledger and revisions · Declared accounting (declared plants only) · When figures are missing · Data basis.**
    - Data basis is runs · valuation policy · coverage · as of, added last by `AnalyticsCard`.
    - Today's `VALUATION_INFO` is rewritten without its wrong last sentence.
    - The economic card's "not broken down" sentence moves into "How the figures fit together".
    - The help prints no figure that is not on the screen.
    - It names where finance maintains policies, rates and FX rates, in words only (R4).

    — D10. "Data basis" stays the automatic part's heading, because sections are keyed by heading. — Cost if wrong: a long dialog; nothing else moves.
16. **Ruling: no currency switch on this page. The app-wide USD / IRR switch stays hidden, as decided on 24 Oct 2026 (DECISIONS). The help says the amounts are in US dollars, that every value is stored in USD and IRR from approved, dated rates, and that nothing is converted in the browser. When the switch returns, it goes back to the shell header, as one toggle per screen.** — The redesign adds nothing, and the hidden switch is a recorded owner decision. Recorded as an open point: CLAUDE.md's learned rule asks for a user option to show IRR. — Cost if wrong: none for this page; the toggle component exists.
17. **Ruling: the economic empty text becomes "No economic value in these periods.". The possible causes (no economic view in the policy, or no line valued in it) go into the help.** — Owner text rule (no explanatory text on screen). pla-sme S3: an empty state names what is missing, not a guess. — Cost if wrong: a word change in `word-changes.md`.
18. **Ruling: on a declared plant the page stays as it is: the Ledger toggle hidden, and the foot strip showing only the window because Loss valuation is the last tab. The help adds "Declared accounting": each line is a reason's share of the day's shortfall, its value prices that share, and the plant has no capacity ledger.** — Valuation is not capacity-based (`isCapacityBasedPage`). pla-sme invariant 14 is met by the hidden Ledger. — Cost if wrong: one help sentence.
19. **Ruling: the band end keeps only "Reports & exports ↗", and the foot strip keeps "Next: Capacity gap →". The four views are not stepped through, because they are a band choice.** — D11-7; nothing added. Every role that reaches the page holds money. — Cost if wrong: none.
20. **Ruling: the unit table uses the loss tree's flag words ("partly valued", "provisional rate"). The economic table keeps its Notes words ("partly valued · provisional FX rate").** — Both are shared components already in use. Page 3 approved the loss tree's badges as they are, and only one of the two tables shows at a time. Recorded for a later shared pass that unifies "provisional rate" and "provisional FX rate". — Cost if wrong: two wordings for one flag across views.
