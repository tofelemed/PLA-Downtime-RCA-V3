# Build tasks — page 23 (Cause portfolio, `/reliability/portfolio`)

**This list assumes the Recommended answer of every Ask**: 23-1 = A (status counts drill through the existing list filters; action and verdict counts stay plain with the reason in the help), 22-1 = A (Recurring causes kept beside this page), and the shared S1 = A and S2 = B of page 21. Nothing is built until the owner says yes. Rulings S1–S16 (page 21) and 23.1–23.15 apply. SME check: `sme-check.md`.

Rules: as page 21's build list (test first; files ≤ 400 lines; tokens only; no business number in the browser — rows in the server's order, figures as sent, nothing summed, netted or re-sorted; every request, query key and URL parameter kept: `unitId`, `causeKind`, `days`, `useRcaPortfolio`, `portfolioQuery`, the keyset cursor; Vitest from `D:/` by folder; no file deleted).

## Depends on

- **Page 21's build** (shared frame, never copied): `ReliabilityFrame`, `ReliabilityBand`, `ReliabilityFootStrip`, `UnitSearchField`.
- Shared, already built: `BandSelect`, `ReportCard` (`help`, `titleHidden`), `CardHelp`, `StatusBadge` + `toneIcon`, `DataTable` + `StackedCell`, `useMediaQuery`, `ExitGlyph`, `DurationText`, `unitHeading`, `Quantity`, `currencyDigits`, `plural` (`ux-kit/format/plural`), `formatShortDateRange`, `valueBasisLabel`, `basisSentence`, `DataState`, `RELIABILITY_LOOK`, `statusLabel` (`rca/model/rca-labels.ts`).

## Files to change (`src/features/rca/portfolio/`)

| File | Lines now → est. | Change |
|---|---:|---|
| `portfolio-page.tsx` | 111 → ~95 | `ReliabilityFrame title="Cause portfolio" foot={<ReliabilityFootStrip scope={windowText} />}` with `windowText` = "Investigations opened " + the short plant form of `first.window` (23.12); `PortfolioBand` instead of `Controls`; `ReportCard title="Loss, cause, action and outcome" titleHidden help={portfolioHelp(…)}`, no `info`, no `badge` (23.2); `ReportInfo` goes (its text, `portfolio-note` and `portfolio-basis` move into the help); `PortfolioBody` and "Show more causes" unchanged |
| `portfolio-band.tsx` (new) | — → ~45 | `ReliabilityBand summary` ("All units · Last 90 days · Root causes") with `UnitSearchField`, `BandSelect id="portfolio-window" label="Investigations opened"` (`sm:w-40`) and `BandSelect id="portfolio-kind" label="Group by"` (`sm:w-48`); no `second` (23.1) |
| `portfolio-model.ts` | 73 → ~95 | `noCodeLabel(kind)` → "No root-cause code" / "No direct-cause code" / "No contributing-cause code" (23.5); `statusCasesHref(causeCodeId, status)` → `/rca?causeCodeId=<id>&status=<status as sent, e.g. Closed>` (Ask 23-1; the list's `status` filter takes the `RCA_STATUSES` values); `bandSummary(filters, unitText)`; `portfolioCasesHref`, `caseHref` unchanged |
| `portfolio-table.tsx` | 55 → ~85 | `wide ? wideColumns : stackedColumns` (`useMediaQuery('(min-width: 640px)', true)`); wide: # · Cause · Investigations · `unitHeading('Approved loss', currency)` · Actions · Effectiveness · `unitHeading('Claimed avoided', currency)` · Realised difference; `DrillCell` and the "Investigations list" column go (23.3, S7, S9); stacked: one `StackedCell` per row as Ruling 23.13 |
| `portfolio-cells.tsx` | 124 → ~130 | `CauseCell`: "CODE · Name" (S8), `StatusBadge tone="neutral"` "Retired" (`portfolio-retired`), no code → `noCodeLabel(kind)` (23.5); `CasesCell`: the count — a `Link` to `portfolioCasesHref` with `ExitGlyph` and `data-testid="portfolio-drill"` `data-code`, or for the no-code row plain text with the hint "No list for investigations without a code: the newest are below" —; the status line with each count a `Link` to `statusCasesHref` (coded rows only); then `<CaseSample>`; `ActionsCell`: "2 actions", "0 open · 2 done · 0 cancelled", overdue > 0 → `StatusBadge tone="warning" icon={toneIcon('warning')}` "1 overdue", else "0 overdue" plain (23.6); `VerdictsCell` words "Effective", "Not effective", "Not enough evidence yet", "Not verified yet" (23.7); `ClaimedCell` "No claim" (23.9); `ApprovedLossCell` bare amount (S7); `RealizedCell` → `RealizedLine` (23.8). Split if it passes 150 lines: `portfolio-outcome-cells.tsx` for Verdicts, Claimed, Realised |
| `portfolio-case-sample.tsx` (new) | — → ~45 | `CaseSample({ row })`: `<details>` closed, summary "Newest investigations", each case its title (`portfolio-case-link`, `ExitGlyph`), "Actions" and "Loss lines" links with today's accessible names (23.4) |
| `realized-text.tsx` (new) | — → ~35 | `RealizedLine({ entry })`: `recurrences` → the server's figure with its sign ("−" for minus), two decimals as today (`Quantity`), + " recurrences"; `downtime_seconds` → sign + `DurationText` of the magnitude + " downtime"; then " · " + `plural(cases, 'investigation', 'investigations')` (23.8). The sign is printed, never dropped |
| `portfolio-help.ts` (new) | — → ~115 | `portfolioHelp({ note, view, basis, windowText, kind, withMoney })` → `{ eyebrow: 'Asset reliability', title: 'About loss, cause, action and outcome', sections }`: What it shows · How the figures fit together (the server note word for word first) · Figures · Where the rows lead · Recurring causes · When figures are missing · Data basis (23.14); without money no money terms and no Data basis value lines |

Every file stays under 150 lines.

## Tests to write first

T1 — `src/features/rca/portfolio/page23-cause-portfolio.test.tsx` (new; `PortfolioPage` at `/reliability/portfolio`, fetch stubbed as in `portfolio.test.tsx`; fixture: its rows RC-b (1 investigation: 1 Closed, 1 Monitoring by status; "Trip b"; 4 actions, 2 open, 1 overdue, 1 done, 1 cancelled; 1,500.50 USD; claimed 900.00 USD +1 other currency; 3 recurrences) and RC-a, the second page with the uncoded row, plus a row with `actions.overdue: 0`, one realised entry `downtime_seconds` `-3900`, `window` `2026-08-15T…` – `2026-11-13T…`)
- `frame`: eyebrow "Asset reliability", h1 "Cause portfolio"; nav "Reliability analysis pages" with "Cause portfolio" current; `reliability-foot-strip` "Investigations opened 15 Aug – 13 Nov 2026" and no "Next".
- `band`: group "Reliability scope" holds the combobox "Units", the select "Investigations opened" (options "Last 30 days" … "Last 365 days", "Last 90 days" chosen) and the select "Group by" ("Root causes", "Direct causes", "Contributing causes"); no group "Filters"; no visible labels; changing "Group by" to Direct sends `causeKind=direct` (existing assertion kept).
- `card`: heading "Loss, cause, action and outcome" `sr-only`; one help button "About this card: Loss, cause, action and outcome"; no `portfolio-count`, also after "Show more causes" loads the last page; the dialog contains the server note word for word, "count the actions", "Positive = fewer recurrences or less downtime", "carries neither the window, the unit nor the cause kind", "Value basis: Contribution margin".
- `columns`: headers "#", "Cause", "Investigations", "Approved loss (USD)", "Actions", "Effectiveness", "Claimed avoided (USD)", "Realised difference"; no "Investigations list"; `portfolio-approved` "1,500.50" and `portfolio-claimed` "900.00" with no "USD"; "+1 in another currency" kept.
- `the count is the link`: `portfolio-drill` of RC-b is the count link (text "1 investigation" (RC-b's total in that fixture)), href `/rca?causeCodeId=b`, exit glyph, `data-code="RC-b"`; a status count "1 Closed" links to `/rca?causeCodeId=b&status=Closed`.
- `no-code row`: after "Show more causes", the row reads "No root-cause code" (with `causeKind=direct`: "No direct-cause code"); its count is not a link and reads "No list for investigations without a code: the newest are below"; its status counts are not links; no text "Uncoded (no catalogue cause of this kind)" and no "See the investigations listed".
- `newest investigations`: each `portfolio-cases` cell holds a closed `details` whose summary is "Newest investigations"; opening it shows `portfolio-case-link` "Trip b" and the links "Actions of Trip b" → `/rca/case-b/actions` and "Loss lines and events of Trip b" → `/rca/case-b/links` (existing names).
- `actions`: the row with `overdue: 1` shows a `StatusBadge` "1 overdue" with `data-tone="warning"` and an svg glyph; a row with none reads "0 overdue" with no badge.
- `verdict words`: `portfolio-verdicts` contains "Effective", "Not effective", "Not enough evidence yet", "Not verified yet"; no "insufficient evidence", no "pending".
- `realised`: "3.00 recurrences · 1 investigation" (no "(1 investigations)"); the downtime entry reads "−1 h 05 min downtime · 1 investigation" (no " s downtime"); "Not evaluated" kept.
- `claims`: a row with no claim reads "No claim" (no "None").
- `no money`: the existing case (money columns left out) still passes; no "Claimed avoided" heading.
- `phones`: with `(min-width: 640px)` false each row is a `StackedCell` with lines "#1 · RC-b · Cause b", "1 investigation · 1 Closed · 1 Monitoring", "Approved loss 1,500.50 USD", the actions line, the verdict line, "Claimed 900.00 USD", "Realised 3.00 recurrences · 1 investigation".
- `states`: empty → "No investigation was opened in this window." and no table; error → message and "Retry" only; "Show more causes" reads "Loading…" while fetching (existing).

T2 — `src/features/rca/portfolio/portfolio-help.test.ts` (new)
- parts in order: What it shows, How the figures fit together, Figures, Where the rows lead, Recurring causes, When figures are missing, Data basis; the first line of "How the figures fit together" is the note passed in, unchanged; `kind: 'direct'` → "No direct-cause code" in What it shows; without money no "Approved loss" or "Claimed avoided" terms; no "server", "slice", "engine".

T3 — `src/features/rca/portfolio/realized-text.test.tsx` (new)
- `recurrences` "3" with 1 case → "3.00 recurrences · 1 investigation"; "-0.5" → "−0.50 recurrences"; `downtime_seconds` "-3900" → "−1 h 05 min downtime"; "7200" with 2 cases → "2 h downtime · 2 investigations"; the sign is never dropped.

T4 — `portfolio.test.tsx` model case (extend): `noCodeLabel('root' | 'direct' | 'contributing')`; `statusCasesHref('b', 'Closure Review')` → `/rca?causeCodeId=b&status=Closure+Review`; `bandSummary`.

## Existing tests and specs to update

| Test | Change |
|---|---|
| `src/features/rca/portfolio/portfolio.test.tsx` | "shows the server rows …": `portfolio-drill` is now the count link (order RC-b, RC-a unchanged; hrefs unchanged); `portfolio-approved` / `portfolio-claimed` without "USD"; "3.00 recurrences" → "3.00 recurrences · 1 investigation"; `getByText(/Uncoded/)` → "No root-cause code"; the case links are inside the closed disclosure (open it first, or query with `{ hidden: true }`); "cleanup" case: no `portfolio-controls` labels (band fields by name), the help button "About this card: Loss, cause, action and outcome", the note inside the dialog, `columnheader` "Approved loss (USD)" and "Claimed avoided (USD)"; "a window without investigations": no `portfolio-count` "(0)" (count pill gone) |
| `src/features/pla-analytics/dashboard/reliability-section.test.tsx` | unchanged (the Dashboard link `/reliability/portfolio`); run it |
| `src/features/ops-reports/rca/*` tests | unchanged (the R10 link); run them |
| `e2e/marun-hdpe-tiers-readonly.spec.ts` (lines 56–57) | unchanged: `portfolio` stays on the table's wrapper |
| `src/features/auth/page-names.test.ts`, `navigation-items.test.ts`, `src/app/routes/route-gates.test.tsx` | unchanged; run them |

## Shared pieces reused (never copied)

Page 21's frame (`ReliabilityFrame`, `ReliabilityBand`, `ReliabilityFootStrip`, `UnitSearchField`), `BandSelect`, `ReportCard`, `CardHelp`, `StatusBadge` + `toneIcon`, `DataTable` + `StackedCell`, `useMediaQuery`, `ExitGlyph`, `DurationText`, `unitHeading`, `Quantity`, `currencyDigits`, `plural`, `useNumberFormat`, `formatShortDateRange`, `valueBasisLabel`, `basisSentence`, `DataState` / `dataStateOf`, `RELIABILITY_LOOK`, `statusLabel`, `portfolioCasesHref`, `caseHref`.

No shared component changes on this page.

## Out of scope — backend, another page or the owner (flagged, not built)

- **Drill scope**: the investigation list has no unit, opening-window or cause-kind filter, so the count and status links carry the code (and status) only; with those filters (server and page 18) they could carry the band (rca-sme D5).
- **Action and verdict counts**: the action list has no cause-code filter and nothing lists verdicts by code (Ask 23-1 option C).
- **"No code" list**: the investigation list cannot filter for investigations without a code; the no-code row's counts stay plain.
- **Server note wording** (`rca-portfolio.service.ts` `NOTE`): "in recurrences or downtime seconds" → "in recurrences or downtime"; "A case counts …" → "An investigation counts …" (glossary). Shown word for word until changed.
- **Verdict key** `insufficientEvidence` stays in the API; only the screen word changes.
- **`sample[].status`** is sent and unused; showing it per case would add a fact (not proposed).
- **Records at the records step**: `word-changes.md` (below), `changes-tracker.md`, the `page-order.md` tick, `.claude/Skills/rca-sme/references/page-checks.md` §23 (verdict words, status drills, the disclosure), `plans/DECISIONS.md` for Ask 23-1 once answered.
- **Live captures**: on the :8071 preview, existing data only; the demo plant for a portfolio with more rows (no seeding without the owner's go).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `rca/portfolio`, `rca/reliability`, `pla-analytics/dashboard` (reliability section), `ops-reports/rca`, `auth`, `app/routes`.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN and the demo plant; admin, reza, farid, sara, leila, neda, omid; each kind; each window; "Show more causes"; a disclosure open; the help; 1440 / 1000 / 768 / 390, day and night; no sideways page scroll (the table scrolls in its box at 640–1279 px).
- [ ] Records — `word-changes.md`:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Cause portfolio" | eyebrow "Asset reliability", title "Cause portfolio" |
  | Filters | "Unit", "Group by", "Investigations opened" (labels above) | "All units" (search field), "Root causes", "Last 90 days" (labels for screen readers) |
  | Card | "Loss, cause, action and outcome ⓘ (2)" | heading for screen readers; one help button |
  | Cause | "Uncoded (no catalogue cause of this kind)" | "No root-cause code" |
  | Drill | "All investigations of ME-INSPECTION-GAP", "See the investigations listed" | the count, with the exit glyph; "No list for investigations without a code: the newest are below" |
  | Investigations | the newest always listed | "Newest investigations" (closed) |
  | Actions | "0 open · 0 overdue" (colour) | "0 open · 2 done · 0 cancelled", badge "1 overdue" |
  | Effectiveness | "insufficient evidence", "pending" | "Not enough evidence yet", "Not verified yet" |
  | Claimed avoided | "None" | "No claim" |
  | Realised difference | "0.01 recurrences (1 investigations)", "3600 s downtime" | "0.01 recurrences · 1 investigation", "1 h downtime" |
  | Foot strip | — | "Investigations opened 15 Aug – 13 Nov 2026" |

- [ ] A `changes-tracker.md` entry; the `page-order.md` tick for page 23; a local commit on `feat/forge-redesign`; the post-build UI review in `ui-review/page-23.md`.
