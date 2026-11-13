# Build tasks — page 22 (Recurring causes, `/reliability/causes`)

**This list assumes the Recommended answer of every Ask**: 22-1 = A (both pages kept, distinct by scope; each help names the other), and the shared S1 = A and S2 = B of page 21. Nothing is built until the owner says yes. Rulings S1–S16 (page 21) and 22.1–22.13 apply. SME check: `sme-check.md`.

Rules: as page 21's build list (test first; files ≤ 400 lines; tokens only; no business number in the browser; every request, query key and URL parameter kept: `unitId`, `kind`, `sort`, `useRcaCauseReport`, `causeReportQuery`; Vitest from `D:/` by folder; no file deleted).

## Depends on

- **Page 21's build** (shared frame, never copied): `ReliabilityFrame`, `ReliabilityBand`, `ReliabilityFootStrip`, `UnitSearchField`, `RankToggle` in `src/features/rca/reliability/`.
- Shared, already built: `BandSelect`, `ReportCard` (`help`, `titleHidden`, `actions`), `CardHelp`, `StatusBadge`, `DataTable` + `StackedCell`, `useMediaQuery`, `ExitGlyph`, `unitHeading`, `entriesInCurrency`, `currencyDigits`, `Quantity` / `NumberText`, `valueBasisLabel`, `basisSentence`, `DataState`, `RELIABILITY_LOOK`.

## Files to change (`src/features/rca/causes-report/`)

| File | Lines now → est. | Change |
|---|---:|---|
| `cause-report-page.tsx` | 95 → ~80 | `ReliabilityFrame title="Recurring causes" foot={<ReliabilityFootStrip scope="All investigations to date" />}` (22.9); `CauseReportBand` instead of `Controls`; `ReportCard title="Top recurring causes" titleHidden actions={canViewMoney ? <RankToggle … /> : undefined} help={causeReportHelp(…)}`, no `info`, no `badge` (22.2, 22.3); `ReportInfo` goes (its text and test ids `cause-report-note`, `cause-report-basis` move into the help) |
| `cause-report-band.tsx` (new) | — → ~40 | `ReliabilityBand summary="All units · All cause kinds"` (built from the choices' words) with `UnitSearchField value={unitId}` and `BandSelect id="cause-report-kind" label="Cause kind"` (`sm:w-48`); no `second` (one control would stand alone) (22.1) |
| `cause-report-model.ts` | 62 → ~70 | `KIND_LABELS.all` "All cause kinds" (22.1); `SORT_LABELS.cases` "Investigations" (22.2); `bandSummary(filters, unitText)`; `causeCasesHref` unchanged |
| `cause-report-table.tsx` | 94 → ~115 | `wide ? wideColumns : stackedColumns` (`useMediaQuery('(min-width: 640px)', true)`); wide: # · Cause (`CauseCell`: "CODE · Name" + `StatusBadge tone="neutral" data-testid="cause-report-retired"` "Retired") · Investigations (the count as a `Link` to `causeCasesHref`, `ExitGlyph`, `data-testid="cause-report-cases"`, `data-code`, `aria-label` "Open the investigations naming CODE · Name") · Causes recorded · `unitHeading('Approved loss', currency)` (money; `LossCell` bare amounts, hints kept); the Code and "Investigations list" columns go (22.4, S7–S9); stacked: one `StackedCell` per row as Ruling 22.11 |
| `cause-report-help.ts` (new) | — → ~95 | `causeReportHelp({ view, basis, withMoney })` → `{ eyebrow: 'Asset reliability', title: 'About top recurring causes', sections }`: What it shows (the old ⓘ sentence word for word + scope) · How the figures fit together · Figures · Where the rows lead · Other rankings · When figures are missing · Data basis (`valueBasisLabel(view)` and `basisSentence(basis)`, money roles only) (22.5–22.8, 22.10, 22.12) |

Every file stays under 120 lines.

## Tests to write first

T1 — `src/features/rca/causes-report/page22-recurring-causes.test.tsx` (new; `CauseReportPage` at `/reliability/causes`, fetch stubbed as in `cause-report.test.tsx`; fixture: its three items — MIS-01 "Coupling misalignment" 2 investigations · 3 causes · 1,500.50 USD, LUB-02 retired · 5 · 5 · not valued, OPS-03 · 1 · 1 · no approved loss)
- `frame`: eyebrow "Asset reliability", h1 "Recurring causes"; nav "Reliability analysis pages" with "Recurring causes" current; `reliability-foot-strip` "All investigations to date" and "Next: Cause portfolio →".
- `band`: group "Reliability scope" holds the combobox "Units" (placeholder "All units") and the select "Cause kind" with options "All cause kinds", "Root causes", "Direct causes", "Contributing causes"; no second line (no group "Filters"); no visible text "Unit", "Cause kind", "Rank by"; changing "Cause kind" to Contributing sends `kind=contributing` (existing assertion kept).
- `rank toggle`: radio group "Rank by" in the card head with "Investigations" (checked) and "Approved loss"; clicking "Approved loss" sends `sort=approvedLoss`; with a role without money (`actAs` with a mocked `canViewMoney: false`) no toggle and no "Approved loss" column.
- `card`: heading "Top recurring causes" `sr-only`; one help button "About this card: Top recurring causes"; no `cause-report-count`; the dialog title "About top recurring causes"; it contains the old ⓘ sentence word for word, "rows are never added", "orders the 20 codes named most often", "not ranked", "carries neither the unit nor the cause kind", "Value basis: Contribution margin".
- `columns`: headers "#", "Cause", "Investigations", "Causes recorded", "Approved loss (USD)" in that order; no header "Code" or "Investigations list"; the first cause cell reads "MIS-01 · Coupling misalignment"; `cause-report-retired` is `data-tone="neutral"`; `cause-report-loss` reads "1,500.50" with no "USD"; "Not valued" and "No approved loss" kept.
- `the count is the link`: `cause-report-cases` of row 1 is a link with text "2" (the server count), href `/rca?causeCodeId=cc-1`, an exit glyph, `data-code="MIS-01"`; no text "Open investigations".
- `no total`: no row or footer whose text starts "Total"; the existing check that 8 (investigations) and 9 (causes) never show stays.
- `phones`: with `(min-width: 640px)` false each row is a `StackedCell` whose lines read "#1 · MIS-01 · Coupling misalignment", "2 investigations · 3 causes recorded", "Approved loss 1,500.50 USD".
- `states`: empty → "No investigation in this selection names a cause code of the library yet." and no table; error → message and "Retry" only.

T2 — `src/features/rca/causes-report/cause-report-help.test.ts` (new)
- parts in order: What it shows, How the figures fit together, Figures, Where the rows lead, Other rankings, When figures are missing, Data basis; without money no Data basis value lines and no "Approved loss" term; no "server", "slice", "engine".

T3 — `cause-report.test.tsx` model case (extend): `KIND_LABELS.all` = "All cause kinds"; `SORT_LABELS.cases` = "Investigations"; `bandSummary` → "All units · All cause kinds", "EXT1 — Extruder1 · Root causes".

## Existing tests and specs to update

| Test | Change |
|---|---|
| `src/features/rca/causes-report/cause-report.test.tsx` | `getByLabelText('Cause kind')` still finds the select (sr-only label); the "cleanup" case: no `cause-report-controls` labels, no `cause-report-count`, the help button "About this card: Top recurring causes", the note inside the dialog; `columnheader` "Approved loss (USD)" (the old absence assertion reversed, Ruling S7); loss cells without "USD"; `cause-report-cases` is the count link (`data-code` order unchanged) |
| `src/features/rca/components/unit-field.test.tsx` | unchanged (`UnitField` keeps its test; no caller after pages 22 and 23, listed below) |
| `src/features/rca/pages/cause-code-filter.test.tsx` | unchanged; run it (the drill target and the list's chip) |
| `e2e/marun-hdpe-tiers-readonly.spec.ts` (lines 54–55) | unchanged: `cause-report` stays on the table's wrapper |
| `src/features/auth/page-names.test.ts`, `navigation-items.test.ts`, `src/app/routes/route-gates.test.tsx` | unchanged; run them |

## Shared pieces reused (never copied)

Page 21's frame (`ReliabilityFrame`, `ReliabilityBand`, `ReliabilityFootStrip`, `UnitSearchField`, `RankToggle`), `BandSelect`, `ReportCard`, `CardHelp`, `StatusBadge`, `DataTable` + `StackedCell`, `useMediaQuery`, `ExitGlyph`, `unitHeading`, `entriesInCurrency`, `currencyDigits`, `Quantity`, `useNumberFormat`, `valueBasisLabel`, `basisSentence`, `DataState` / `dataStateOf`, `RELIABILITY_LOOK`, `causeCasesHref`.

No shared component changes on this page.

## Out of scope — backend, another page or the owner (flagged, not built)

- **How many codes the 20-row cut leaves out**: the report sends no count (`truncated`); with it, the card could say "n smaller codes not listed" (pla-sme invariant 12, page 15's `truncationText`).
- **A window for the ranking** (Ask 22-1 option C): `from` / `to` on `GET /v2/reports/rca-causes`; not recommended now.
- **Investigations with no code**: the report does not count them; Cause portfolio's no-code row does (in its window).
- **Drill scope**: the investigation list (page 18) has no unit or cause-kind filter; with them the drill could carry the band (rca-sme D5).
- **`limit`**: the server allows 50; the page keeps the server's default 20 (nothing added).
- **Records at the records step**: `word-changes.md` (below), `changes-tracker.md`, the `page-order.md` tick, `.claude/Skills/rca-sme/references/page-checks.md` §22 (help words, the count as the drill), `plans/DECISIONS.md` for Ask 22-1 once answered.
- **Live captures**: on the :8071 preview, existing data only.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `rca/causes-report`, `rca/reliability`, `rca/pages` (cause filter), `auth`, `app/routes`.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN and the demo plant; admin, reza, farid, sara, leila, neda, omid; each kind; each rank; the help; 1440 / 1000 / 768 / 390, day and night; no sideways page scroll.
- [ ] Records — `word-changes.md`:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Recurring causes" | eyebrow "Asset reliability", title "Recurring causes" |
  | Filters | "Unit", "Cause kind: All kinds", "Rank by: Number of investigations" (labels above) | "All units" (search field), "All cause kinds" (labels for screen readers) |
  | Rank by | select | toggle "Investigations · Approved loss" |
  | Card | "Top recurring causes ⓘ (3)" | heading for screen readers; one help button |
  | Columns | "Code", "Cause", "Investigations", "Causes recorded", "Approved loss", "Investigations list" | "Cause" (CODE · Name), "Investigations" (the link), "Causes recorded", "Approved loss (USD)" |
  | Drill | "Open investigations" | the count, with the exit glyph |
  | Foot strip | — | "All investigations to date · Next: Cause portfolio →" |

- [ ] A `changes-tracker.md` entry; the `page-order.md` tick for page 22; a local commit on `feat/forge-redesign`; the post-build UI review in `ui-review/page-22.md`.
