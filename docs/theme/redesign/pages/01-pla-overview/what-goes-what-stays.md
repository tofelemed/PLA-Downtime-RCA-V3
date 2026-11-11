# Page 1 — PLA overview (`/pla-analytics`): what goes, what stays

Proposal, 2026-11-11. Nothing built. Sample: `sample.html` (`?theme=night`). Screenshots: `docs/theme/redesign/evidence/pages/01-pla-overview/before/` (7 states, 1440 / 1000 / 390, day and night, roles reza, omid, sara, leila, farid) and `…/after/`.

Shared: the header, tab row, filter band and foot strip are one set of components for all 8 PLA pages (`pla-analytics-page.tsx`, `analytics-header.tsx`, `analytics-filters.tsx`, `analysis-page-nav.tsx`). The tab row is also the Downtime pages' tab row. Each page's own content changes only in its own phase.

## What is there today (code and screenshots)

Code: `pla-analytics-page.tsx`, `components/analytics-header.tsx`, `snapshot-status.tsx`, `scope-export.tsx`, `analytics-filters.tsx`, `site-filter.tsx`, `window-range-control.tsx`, `ledger-approved-toggles.tsx`, `view-picker.tsx`, `report-chrome.tsx`, `report-card.tsx`, `analytics-card.tsx`, `tabs/waterfall-tab.tsx`, `dashboard/kpi-tile.tsx`, `plan-dashboard/components/waterfall-chart.tsx`, `analysis-navigation/analysis-page-nav.tsx`, `event-hub/components/multi-check-select.tsx`.

| Region | Controls and content |
|---|---|
| Header | Title "Production loss analysis · Overview". Under it: "Incomplete data: only calculated periods are counted (98 % of periods calculated)." and a "Details" disclosure ("42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 2026-11-11 13:25"). Right: "Export period summary (CSV)" (money roles only; disabled with a reason while figures are provisional), then its job line, Download link and error alerts |
| Tabs | Overview, Accounting statement, Loss breakdown, Trends, Reconciliation & data quality, Loss valuation (money roles). OEE and Capacity gap are hidden on this plant because it uses declared accounting |
| Filter bar | Site (only on plants with several sites), Units (checklist dropdown, applied when it closes), Window preset, From / To with calendar pickers, Ledger Plan / Capacity (plants not in declared mode), Revision "Approved only / Provisional". Visible labels above each |
| Waterfall card | "Waterfall · target → actual" (or "capacity → good"), "Provisional" chip, "Closes to actual" / "Does not close" badge; tiles Plan target (or Sustained capacity) and Actual good output with ⓘ; "Totals are incomplete: 8 slices are left out because the figure is unknown: Capacity not applicable, No calculation run."; legend Loss / Gain / Total; waterfall chart (a click on a loss bar opens its events, dispositions or reconciliation); "Show what is behind a bar:" links; "View waterfall values" table (Bar, Change, Running total) |
| States | loading skeleton; a refreshing bar over kept figures; empty "No computable period in this scope for this ledger."; error with Retry; declared plant + capacity ledger: unavailable note; no plant: "Choose a plant to analyse its production losses." |

By role: omid (operator) has no export and no Loss valuation tab; reza, sara, leila, farid see the admin layout.

### Items hidden today

"Details" disclosure (runs, policy version, coverage, as-of); "View waterfall values" table; Site filter on single-site plants; Ledger and the OEE / Capacity gap tabs in declared mode; the export for roles without money.

### Repetitive text

- "Provisional" twice: the Revision value and the card chip, always together.
- Incompleteness twice: the header line (98 % of periods calculated) and the card box (8 slices left out, one reason "No calculation run"); the coverage again inside Details.
- The chart tooltip prints the data key: "range : -15.00 t".
- Details writes "as of 2026-11-11 13:25" (owner format: "11 Nov 13:25").

### Measured

No sideways scroll at 1440, 1000, 390 (day, night). No write request sent during capture.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Title suffix " · Overview" with the section in one string | Eyebrow "Production loss analysis", title "Overview" |
| 1, 6 | Incomplete-data line under the title, "Details" disclosure | One note in the card (6); runs, policy version and "as of 11 Nov 13:25" behind its `?` |
| 6 | "Totals are incomplete" box | Merged into the same note: "Totals are incomplete: 98 % of periods calculated; 8 slices left out (capacity not applicable, no calculation run)." |
| 4 | Visible labels Window, From, To, Revision (and Site, Ledger) | Screen-reader names on the same controls |
| 9 | Revision option "Provisional" | "Include drafts" (decision); "Provisional" stays once, on the card |
| 10 | Tooltip text "range : -15.00 t" | "Quality loss: −15.00 t" |

## What moves or appears

| # | Thing | From → to |
|---|---|---|
| 5 | Export period summary (CSV) | Header → the band's far end (same action, same disabled reason). On the other PLA pages "Reports & exports ↗" moves there too |
| 3 | Scope controls | Loose row → one band card; units first, as a search field with a dropdown |
| 2 | Selected tab | Solid primary pill → `surface.selected` with `action.primary` text |
| 7 | Closes to actual / Does not close | Plain badge → status badge with tone, glyph and word |
| 8 | KPI tiles | No drill-down → "Per day ↗" to the Accounting statement rows (Planned, Actual) for the same scope |
| 11 | Foot strip (new place for existing facts) | The window once ("12 Oct – 11 Nov 2026") and "Next: Accounting statement →" |
| 12 | ⓘ explanations | A thin-ring `?` toggletip, same texts (shared: every ⓘ in the app) |

## What stays

Every tab, page, filter (Site, Units, Window, From / To, Ledger, Revision), the export and its job / download / error lines, the card, both tiles and their explanations, the incompleteness facts, the legend, the chart (colours, bars, labels, click-through), the "Show what is behind a bar" links, the values table, every loading / empty / error / declared state, the role rules, sizes and density, routes and URLs.
