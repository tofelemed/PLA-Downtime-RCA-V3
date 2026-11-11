# Build tasks — page 7 (Loss valuation, `/pla-analytics/valuation`)

Approved under D12: rulings 1–20 in `what-goes-what-stays.md`, SME check in `sme-check.md`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines.
- Tokens only.
- Nothing added or removed beyond the rulings.
- No business number computed in the browser: every amount, total, flag and count comes from the response. The "(n units)" count is the number of rows the server returned.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Page 3 build (`pages/build-plan-02-03.md`):
  - T1 card help (`ux-kit/card-help`, `ReportCard.help`).
  - T8 `AnalyticsCard` help / `titleHidden`, the warning note with the missing count and the automatic "Data basis" (both cards already pass `approvedOnly`).
  - T9 `LossTable` badges.
  - T12 pager rule.
  - All done; no work here.
- Page 5 (`05-oee/build-tasks.md` O2) also adds an opt-in to `AnalyticsCard`. Add `badge` (V7) next to it, in one edit, so that both phases do not change the file at once.
- Page 6 (Reconciliation & data quality) owns the other `ModeField` user ("Inspect"). If page 6 turns "Inspect" into a views row first, `ModeField` keeps one user and the hidden label can become its default; otherwise use the opt-in prop (V6).

## Files to change

| File | Lines now | Change |
|---|---:|---|
| `src/features/pla-analytics/pages/valuation-page.tsx` | 18 | Composition only. Picks the view label from `VALUATION_MODES`. Renders `LossValueCard` with `titleHidden`, `viewLabel`, `unitLink`, `info` and `help` from `valuation-help.ts`, or `EconomicBreakdownCard` with `titleHidden`, `viewLabel`, `componentLink`, `info` and `help`. `VALUATION_INFO` moves into the help model, rewritten (ruling 15, defect 1). Passes `isDeclared` from `useLossAccountingMode()` to the help builders |
| `src/features/pla-analytics/model/valuation-help.ts` (new) | — | `lossValueHelp({ viewLabel, ledger, isDeclared })` and `economicHelp({ ledger, isDeclared })` → `{ info, help: CardHelpContent }`. Section order of ruling 15; "Data basis" stays the automatic last part. Split one builder into `economic-help.ts` if the file passes 200 lines. No figure in any text |
| `src/features/pla-analytics/model/valuation-card.ts` (new) | — | Pure helpers. `valuationViewLabel(value)` uses the `VALUATION_MODES` labels. `valueUnitLink(scope)` returns `(key) => lossEventsLink(scope, { unitIds: [key], eventOee: 'all' })`. `economicComponentLink(scope)`: the keys in `QUALITY_PARTS` (`variable_cost`, `salvage`, `disposal`, `price_difference`, `rework_cost`, `yield_loss_contribution`, `yield_loss_variable_cost`, `yield_loss_salvage`, `yield_loss_disposal`, `displaced_contribution`) → `dispositionsLink(scope)`; `lost_contribution` → `lossEventsLink(scope, { eventOee: 'all' })`; `not_broken_down`, `unvalued` and unknown keys → `null`. `markProvisional(report)` returns `report.valuationStatus === 'provisional'` |
| `src/features/pla-analytics/reports/loss-value-card.tsx` | 99 | Opt-in props `titleHidden`, `viewLabel`, `unitLink`, `help` (with `info`, `ledgerInTitle` as today). The response passed to `AnalyticsCard` takes `isProvisional` from `markProvisional` (replaces today's "unvalued and approved" override, ruling 9). "Not valued" moves to `badge` as `StatusBadge` tone warning with `StatusIcon.warning`, test id `report-value-not-valued` kept (ruling 10). On this page the sr-only title uses the band words: `Loss value · ${viewLabel}`. The table moves to a new file |
| `src/features/pla-analytics/reports/loss-value-table.tsx` (new) | — | Columns: Unit (a `Link` when `unitLink` is given, else text; `report-value-row` kept) and one value column per shown currency, headed `Value (<currency>)` plus ` · <viewLabel>` when given. Cells show `valueFigure` plus `ValueFlags`. Footer row `Total (n units)` (`report-value-total`) with the total's figure and flags, only when there are two or more rows (rulings 6, 7). Caption "Loss value by unit" |
| `src/features/pla-analytics/model/display.ts` | — | Add `valueFigure(value, digits)`: the figure without currency, or `Not valued (<reason>)` from `notValuedReason`. **Keep `valueText`**: the Event Hub "attributed value" and `qa-pla-fixes` use it |
| `src/features/pla-analytics/components/value-flags.tsx` (new) | — | `PartlyValuedBadge` and `ProvisionalFxBadge` moved from `loss-table.tsx`: same `Badge` variants, the words "partly valued" / "provisional rate", the same `title`, test id `fx-provisional-mark`. Plus `ValueFlags({ status, fxProvisional })` for the value table |
| `src/features/pla-analytics/components/loss-table.tsx` | 140 | Imports the two badges from `value-flags.tsx`. No visual change (page 3 tests stay green) |
| `src/features/pla-analytics/reports/economic-breakdown-card.tsx` | 39 | Opt-in `titleHidden`, `viewLabel`, `componentLink`, `info`, `help`. Defaults keep Reports as today: visible title, `NOT_BROKEN_DOWN` as `info`. Passes `data.total` to the table as its footer on every host (ruling 13). Provisional from `markProvisional` (ruling 9). Empty text "No economic value in these periods." (ruling 17) |
| `src/features/valuation-breakdown/economic-breakdown-table.tsx` | 65 | Optional `total?: LossValueGroupView` → footer `Total (n components)` (value figure, empty Quantity, flags in Notes), only with two or more rows. Optional `rowLink?: (key: string) => To \| null` → the component label as a `Link`. Optional `viewLabel` → `Value (USD) · Economic impact`. Value cell via `breakdownFigure`. The period page passes none of these |
| `src/features/valuation-breakdown/breakdown-model.ts` | 46 | `breakdownMoney` → `breakdownFigure(value, digits)`: the figure without currency; `"Not valued"` when the amount is null; `"—"` for the `unvalued` row and when no entry exists in that currency. Reasons stay in Notes only (ruling 14). `breakdownStatus` unchanged |
| `src/features/pla-analytics/components/analytics-card.tsx` | 155 | Optional `badge?: ReactNode` → `ReportCard badge` (and beside the title in `PlainAnalyticsCard`). Default unchanged. Shared with page 5's option (see Depends on) |
| `src/features/pla-analytics/components/mode-field.tsx` | 38 | Optional `labelHidden` → `Label className="sr-only"`. Default unchanged |
| `src/features/pla-analytics/components/view-picker.tsx` | 70 | Valuation: `ModeField param="valuation" label="Valuation view" labelHidden options={VALUATION_MODES}` (ruling 2) |
| `src/api/v2/types/period-overview.ts` | 216 | `CurrencyValueView.fxProvisional?: boolean`, with a doc line that the server sends it (`loss-value-report.ts`). Optional so existing fixtures compile. Not an API change; the OpenAPI snapshot is untouched |
| `src/features/analysis-navigation/analysis-page-flows.test.tsx` | 190 | `getByLabelText('Valuation basis')` → `'Valuation view'` |
| `src/features/pla-analytics/pla-pages-cleanup.test.tsx` | 219 | Same label. The help button name becomes `/^About this card: Loss value · Contribution margin/`. The h2 reads "Loss value · Contribution margin" and is sr-only. Still no "Values use the approved policy" on screen |
| `src/features/valuation-breakdown/economic-breakdown.test.tsx` | 68 | `breakdownMoney` expectations → `breakdownFigure`: `'600.00'`, `'Not valued'`, `'—'`. Cell texts `'600.00'` and `'360,000,000'` |
| `e2e/personas/hdpe-settings-operations.spec.ts` | — | The skipped USD / IRR test: assert the column header `Value (USD)` / `Value (IRR)` and the switch's effect on the heading. `report-value-total` no longer carries the currency. The test stays skipped while the switch is hidden |

`reports-text-cleanup.test.tsx` and `reports-tables.test.tsx` keep passing: Reports keeps visible titles, its ⓘ and its empty texts. Run them to prove it.

## Tests to write first

V1 — `src/features/pla-analytics/model/valuation-help.test.ts`
- `loss value help has its parts in order`: headings What it shows, How the figures fit together, Figures, Where the figures lead, Valuation view and currency, Ledger and revisions, When figures are missing. "Declared accounting" comes before "When figures are missing", only with `isDeclared`. No "Data basis" heading (`AnalyticsCard` adds it).
- `never points to a currency choice`: the serialised help has no `/page header|follows the choice/`, and contains "US dollars" and "converts nothing" (or "nothing is converted").
- `names the three cost views and that views are never added`: contains "Contribution margin", "Standard cost", "Operational cost", "never added together".
- `states what the total covers`: contains "Recovery is not subtracted" and "neither the accounting statement's nor the loss tree's figure".
- `ledger part per ledger`: plan → "keep the values stored when they were approved"; capacity → "always the calculation's values".
- `where the figures lead`: the unit term says "lost quantities, not values"; the Total term says "No link of its own".
- `economic help explains the parts in plain words`: contains "only when demand was not met", "Scrap →", "Downgrade →", "Successful rework →", "Not broken down"; the Not broken down and Not valued terms each say why there is no link.
- `prints no figure`: no `/\d[\d,]*\.\d{2}/` in either help.

V2 — `src/features/pla-analytics/model/valuation-card.test.ts`
- `unit link keeps the scope and names the unit`: `/pla-analytics/losses`, `breakdown=loss-events`, `units=u1`, the same `from` / `to` / `approved`.
- `quality parts lead to the dispositions`: each `QUALITY_PARTS` key → `/pla-analytics/reconciliation` with `periods=quality`.
- `lost contribution leads to all loss events`: `breakdown=loss-events`, no unit narrowing, component all.
- `not broken down, not valued and unknown keys have no link`: `null`.
- `provisional follows draft periods only`: `valuationStatus: 'approved'` with a provisional-FX total → false; `'provisional'` → true.
- `view label from the band options`: `margin` → "Contribution margin", `economic_impact` → "Economic impact components".

V3 — `src/features/pla-analytics/reports/loss-value-card.test.tsx` (new; MSW or a mocked `useReport`, as in `reports-tables.test.tsx`)
- `heading names the currency, and the view when given`: column header "Value (USD) · Contribution margin" with `viewLabel`, "Value (USD)" without it; no cell text ends in "USD".
- `missing value reads Not valued with the reason, without the currency`: "Not valued (No approved valuation rate)"; no "Not valued in USD".
- `no USD entry: one column per reported currency`: header "Value (IRR)".
- `total is the footer with the server figure`: `report-value-total` is a `tr` in `tfoot` reading "Total (2 units)" and the server total. Not rendered with one row.
- `rows and total carry the valuation flags`: `status: 'mixed'` → "partly valued"; `fxProvisional: true` → `fx-provisional-mark` "provisional rate", on the row and on the total.
- `Not valued is a warning status badge beside the title`: every currency unvalued → `report-value-not-valued` has `data-tone="warning"`, an `svg` and the text "Not valued", and sits inside the title group, not the actions group.
- `Provisional follows valuationStatus`: `valuationStatus: 'approved'` with `isProvisional: true` → no `provisional-mark`; `'provisional'` → one mark (inside `ReportChrome` with drafts).
- `titleHidden: the h2 is sr-only and reads Loss value · <view>`.
- `unit names link only when unitLink is given`: with it, a link to the given target; without it (Reports), text.

V4 — `src/features/valuation-breakdown/economic-breakdown.test.tsx` (extend)
- `figure only under Value (USD)`: `'600.00'`; header "Value (USD)", or "Value (USD) · Economic impact" with `viewLabel`.
- `a part with a missing value reads Not valued, with the reason once`: IRR `displaced_contribution` → cell "Not valued"; Notes contains "No approved FX rate for the date" once; the row's text does not contain "FX rate missing" twice.
- `the Not valued row shows —`: key `unvalued` → value cell "—"; Notes holds its reasons.
- `total footer when given and two or more rows`: "Total (3 components)" with the server figure and its flags in Notes; none with one row; none without `total` (the period page).
- `rowLink renders the label as a link`: for `rework_cost`; plain text when it returns `null`, or when no `rowLink` is given.

V5 — page, in `src/features/pla-analytics/pla-pages-cleanup.test.tsx` (or a new `pages/valuation-page.test.tsx` if that file would pass 400 lines)
- `band select named by its options`: an accessible name "Valuation view"; no visible label text "Valuation basis"; options in order Contribution margin, Standard cost, Operational cost, Economic impact components; value `margin` by default.
- `one help button per card, named in the band's words`: "About this card: Loss value · Contribution margin". After switching to economic: "About this card: Economic impact by component". No other `/^About /` button.
- `economic view sends groupBy=component and shows the server total`: request `groupBy=component&metric=economic_impact` with the band's ledger; `tfoot` present with two components.
- `unit rows open their loss events`: link `units=<id>` and `breakdown=loss-events`.
- `foot strip`: "Next: Capacity gap →" on a computed plant; on a declared plant, no "Next" link, no Ledger toggle, and the help contains "Declared accounting".
- `operator cannot reach it`: keep the existing route-gate test green (`canViewMoney`, menu gate).

V6 — `src/features/pla-analytics/components/mode-field.test.tsx` (new, small)
- `labelHidden: the label is sr-only and still names the select`: `getByLabelText('Valuation view')` resolves; the label has the class `sr-only`.
- `default: visible label as today`.

V7 — `src/features/pla-analytics/components/report-card.test.tsx` (extend) or `analytics-card` test
- `AnalyticsCard badge renders beside the title, before the Provisional mark` (inside `ReportChrome` with drafts); absent by default.

## Shared components reused (no change unless listed above)

- `ReportCard` (`badge`, `help`, `titleHidden`), `CardHelp` (`ux-kit/card-help`), `AnalyticsCard` (help, Data basis, the incomplete note through `SnapshotStatus`).
- `WarningNote`, `ProvisionalMark`, `StatusBadge` + `StatusIcon`, `DataState` (via `AnalyticsCard` `isEmpty` / `emptyText`).
- `DataTable` (`footer`, pager rule).
- `LocalizedNumber`, `Quantity`, `useCalendarPreference`.
- `links.ts` (`lossEventsLink`, `dispositionsLink`, `revisionSelectionLabel`).
- `display.ts` (`notValuedReason`), `valuationReasonLabel`, `ECONOMIC_COMPONENT_LABELS`.
- `entriesInCurrency` and `shownCurrency` (USD first, else every reported currency; nothing converted).
- `useLossAccountingMode` (declared sentence), `VALUATION_MODES`, `PlaFootStrip`, `ScopeActions`, `AnalyticsFilters`, `LedgerApprovedToggles`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `LossValueCard`: "Value (USD)", bare figures, footer total, flags, Provisional from `valuationStatus`, the "Not valued" status badge. Applies to Reports › Loss value and the monthly statement.
- `EconomicBreakdownCard`: the server total as footer, Provisional from `valuationStatus`. Applies to Reports and the monthly statement.
- `EconomicBreakdownTable`: bare figures, "Not valued" / "—" with the reasons once. Applies to the period page's "Breakdown" too.
- `LossTable`: the badges move file, with no visible change.
- `AnalyticsCard.badge` and `ModeField.labelHidden` are opt-in.

## Out of scope — needs the backend or the owner (flagged, not built)

- **Envelope `isProvisional` on `GET /v2/reports/loss-value`.** The server also sets it for partly valued or provisional-FX totals (`provisionalData` in `loss-value-report.ts`). The UI stops reading it for the mark (ruling 9). Narrowing it on the server changes a response, other readers and the OpenAPI snapshot.
- **Server view labels.** `VIEW_LABELS` ("Commercial opportunity (contribution margin)", "Standard cost view", "Operational cost (cost per hour)") differ from the band's words. This page uses the band's words; Reports still shows the server's.
- **Policy default view (SME V8).** The page always sends `metric`, so the server's default view is never used here (ruling 3, open point). Opening on the policy default would mean omitting `metric` and choosing the card from the response: a behaviour change for the owner.
- **USD / IRR switch.** Hidden app-wide (`DISPLAY_CURRENCY_SWITCH_ENABLED = false`, DECISIONS 2026-10-24), while CLAUDE.md's learned rule asks for an IRR option (ruling 16, open point).
- **Unvalued quantities per unit.** The server sends `unvalued` (quantity and seconds per unit of measure) per unit row. The page does not show them today, and they are not added.
- **A loss tree drill.** No link builder exists for "the loss tree in a valuation view for one unit or one economic part" (a better money drill than the event list). It would be a frontend addition in a later phase; the help names the place meanwhile.
- **Flag words.** "provisional rate" (loss tree, unit table) vs "provisional FX rate" (economic Notes), to unify in a shared pass (ruling 20).

## Close

- [ ] Lint, typecheck, build; unit tests by folder: `pla-analytics/model`, `pla-analytics/components`, `pla-analytics/reports`, `pla-analytics/pages`, `valuation-breakdown`, `analysis-navigation`, `display-currency`.
- [ ] Screenshots on the :8071 preview, as admin, reza, sara, leila, farid, darya and kamran, plus omid for the gate:
  - widths 1440 / 1000 / 390, day and night;
  - HDPE-TRAIN (declared, one unit, no footer);
  - a computed tenant (several units, both ledgers, the economic view);
  - no sideways scroll.
- [ ] Records:
  - `word-changes.md`: "Valuation basis" → "Valuation view" (sr-only); the column header "USD" → "Value (USD) · <view>"; "Total: …" → "Total (n units)"; "Not valued in USD (…)" → "Not valued (…)"; "— USD (FX rate missing)" → "Not valued"; the economic empty text; the help text.
  - A `changes-tracker.md` entry.
  - The `page-order.md` tick for page 7.
  - A local commit on `feat/forge-redesign`.
