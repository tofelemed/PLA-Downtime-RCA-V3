# Changes tracker — Traverse Forge redesign

One entry per page phase: why, what changed, services updated, what to run, tests.

## Page 0 — Shell and design-system foundation (11 Nov 2026)

**Why.** Owner decisions D2-1 ("use the attached design system in .claude skills"), D2-2 (keep current sizes), D3 ("all colors branding should be according to traverse design system"), D4-B (rail lists every page), D4-C (chart and unit-state colours unchanged), D4-3 (Admin colour fields disabled with the reason). Proposal: `pages/00-shell/sample.html`, `pages/00-shell/what-goes-what-stays.md`.

**What changed**

- Foundation (every page, colours only; sizes unchanged):
  - `src/styles/traverse/tokens.css`: byte-identical copy of the skill's `references/tokens.css`.
  - `src/styles/traverse/shadcn-bridge-tw3.css`: shadcn colour names as Traverse tokens, for Tailwind 3.
  - `src/styles/traverse/forge-aliases.css`: Forge's own colour names as Traverse tokens. Temporary; the final sweep removes it.
  - `src/index.css`: loads the three files. Keeps the radius, chart palette and unit-state palette. Adds `--chart-danger / --chart-warning / --chart-success`, holding the colours the charts used before.
  - `tailwind.config.ts`: colours resolve through `color-mix`, so opacity modifiers keep working. `dark:` means `[data-theme="night"]`. Traverse token classes added (`bg-status-warning-bg` …).
- Themes:
  - `public/theme-init.js`: a blocking `<head>` script. It sets `data-theme` before the first frame, rewrites `light` / `dark` once, and prints in Day.
  - `index.html` loads that script, and its brand-blue `theme-color` meta is gone.
  - next-themes switches to `attribute="data-theme"` with themes `day` / `night`.
  - The theme switch now reads "Switch to night / day mode" and has `aria-pressed`.
  - The browser theme colour follows `surface.page`, set at runtime and in `manifest.json`.
  - `applyStoredTheme` is removed.
- Shell:
  - Header and sidebar sit on `surface.page` with a `border.subtle` edge.
  - The selected item uses `surface.selected`, `action.primary` text and its 3 px bar.
  - An open section heading stays neutral; a closed heading that holds the current page shows it in `action.primary`.
  - The approvals count shows once, on the header icon, in the warning tone.
  - The rail lists all PLA and Downtime pages, and brings the current page into view.
  - The read-only badge has a lock glyph.
  - The shell's own focus ring is replaced by the design system's outline.
- Branding:
  - Stored primary and secondary colours are no longer applied (`use-brand-appearance` keeps only the browser icon).
  - The brand tile is drawn on `action.primary` / `action.on`.
  - Admin › Branding: primary colour, secondary colour and frame opacity are disabled with "Colours come from the Traverse design system." Their stored values are saved back unchanged.
- Charts:
  - Status-coloured series point at the new chart variables, holding the same values as before (11 files).
  - Chart tooltip, label and border colours follow the theme tokens.
- Gate:
  - `scripts/theme/check-tokens.mjs` (`npm run lint:theme`) runs in `prebuild`.
  - It fails on palette classes, hex, `rgb()` / `hsl()` / `oklch()` literals, `dark:` and `.dark`, and undefined `--traverse-*` names.
  - Four allow-list entries, each with its file, gate and reason.
- `.gitattributes`: the token copy stays LF.

**Follow-up (owner D5, "go ahead", 11 Nov).**
- Deleted `src/App.css`, the Vite template leftover that nothing imported (C1-23).
- Deleted `src/features/shell/brand-colors.ts`, the colour maths on stored brand colours, used by nothing after PD-001.
- Removed their allow-list entries and the helper test.
- Rebuilt the frontend Docker image (frontend only).

**Services updated.** Frontend only. No API, DTO, route or database change.

**To run on deploy.** Rebuild the frontend image; `npm run build` now runs the token gate first. No migration, no config or env change, no backend restart. Users with a stored "dark" choice keep Night: it is rewritten to "night" on their next load.

**Tests**

- New:
  - `src/styles/traverse/tokens.test.ts`: byte-identical copy, every `--traverse-*` defined, import order, no literals in the bridge or aliases.
  - `src/features/shell/theme-init.test.ts`: Day default, Night kept, legacy rewrite, unknown value falls back to Day, print.
  - `src/features/shell/user-badge.test.tsx`.
- Updated:
  - `theme-toggle`, `branding-appearance`, `app-header`, `header-approvals` and `app-sidebar` tests: rail lists every page, heading cue, approvals count once, current page scrolled into view.
  - `branding-section` test.
  - The colour assertions in `downtime-cleanup`, `pla-pages-cleanup` and `dashboard-chart-labels`.
- Results:
  - Unit suite: 2,860 passed, 14 failed. All 14 failures predate this change and are in files it does not touch: 3 in `pla-analytics-model` (default window 30 days since commit `d303d1e9`), 9 in `navigation-items`, 1 in `page-names` (menu tests not updated since 24 Oct), and 1 load-sensitive `availability-captions` test that passes alone.
  - Typecheck: 0 errors.
  - Lint: 0 errors, 258 warnings (unchanged).
  - Build and token gate: clean.

## Page 1 — PLA overview, with the shared PLA header, tabs, band and foot strip (11 Nov 2026)

**Why.** Owner approval D6 ("approved with recommendations"). Proposal: `pages/01-pla-overview/sample.html` and `what-goes-what-stays.md`.

**What changed**

- Shared, all 8 PLA pages:
  - Header: eyebrow plus title (`PageHeader` gains an optional `eyebrow`; the tab title stays "Production loss analysis · …").
  - Tab row restyled: `surface.selected` with `action.primary` text. The Downtime pages share it.
  - Band: `PageBand`. Units come first as `ObjectSearchSelect` (typing filters, the arrow lists all, applied when the list closes). The shared controls have screen-reader labels (`DateRangeInput` gains `hideFieldLabels`). The export or "Reports & exports ↗" link sits at the far end (`ScopeActions`).
  - Foot strip: `PageFootStrip` / `PlaFootStrip`, with the window in plant production days and "Next: X →".
  - The Capacity gap page has no band, so its exit link stays in a right-aligned row until its own phase.
- Overview card:
  - One incomplete note (`model/waterfall-incomplete.ts`, `tabs/waterfall-notes.tsx`).
  - Runs, policy version and as-of time behind the title's `?`.
  - "Closes to actual" / "Does not close" as a `StatusBadge` with glyph.
  - Tiles drill down (`KpiTile` gains `drill`; `statementLink`, `capacityGapLink`).
- Shared everywhere:
  - `REVISION_OPTIONS.shown` reads "Include drafts" (Reports, PLA, Downtime).
  - `ProvisionalMark` is a warning `StatusBadge` with a glyph (Reports, PLA).
  - `KpiInfo` (87 files) draws a thin-ring "?" by CSS.
  - The waterfall tooltip names the bar (`plan-dashboard/model/waterfall-tooltip.ts`; the plan dashboard too).
- New text format: `lib/dates/short-date.ts` (`12 Oct 2026`, `1 – 7 Oct 2026`, `11 Nov 13:25`; Persian calendar and digits honoured).

**Services updated.** Frontend only. No API, DTO, route or database change. Exports send the same request.

**To run on deploy.** Rebuild the frontend image. No migration, no config.

**Tests**

- New:
  - `page1-overview.test.tsx` (6 tests)
  - `ux-kit/band/object-search-select.test.tsx` (6)
  - `ux-kit/band/page-band.test.tsx` (3)
  - `lib/dates/short-date.test.ts` (3)
  - `page-header-eyebrow.test.tsx` (2)
  - `dashboard/kpi-parts.test.tsx` (3)
  - `report-look/provisional-mark.test.tsx` (2)
  - `analysis-page-nav.test.tsx` (1)
  - `waterfall-tooltip.test.ts` (2)
- Updated: `pla-pages-cleanup` (header), `capacity-gap-page` (header), and the revision-option tests in `downtime-cleanup`, `qa-reports-window` and `reports-top-bar`.
- Results:
  - Unit suite: 2,886 passed, 15 failed. 13 predate this change and are in untouched files (`pla-analytics-model` ×3, `navigation-items` ×9, `page-names` ×1). 2 are load-sensitive (`availability-captions`, `administration-routing`) and pass when run alone.
  - Typecheck: 0 errors.
  - Lint: 0 errors, 257 warnings (baseline 258).
  - Build and token gate: clean.

## Pages 2 and 3 — Accounting statement and Loss breakdown, with card help, the views row and the shared table rules (12 Nov 2026)

**Why.** Owner decisions D8 (pages 2 and 3 approved with every recommendation; Total = Option A), D10 (one help button per card instead of a "?" on every item), D11 (SME check answers: drill-downs, eight corrections, declared note and missing-period count), D12 (standing approval for PLA and Downtime). SME & functional checks: `pages/02-statement/sme-check.md`, `pages/03-loss-breakdown/sme-check.md` (made with the new `pla-sme` and `downtime-sme` skills).

**What changed.**
- Page 2: Total card (`statement/statement-total-card.tsx`, `statement-total.tsx`, `model/statement-total.ts`): tiles, losses by kind as bars drawn from server figures, gross − recovery = net, each figure leading to its rows; help built from the statement (`plan-dashboard/model/statement-help.ts`, `model/statement-help.ts`, `model/statement-page-help.ts`). Per day card (`statement-rows-card.tsx`): `#per-day` anchor, Revision badges, column dropped when the server counts say the window is approved, plant-calendar day headers, grain kept in row labels, `surface.selected` rows, unit once. One error for the page. Export and "Back to the event ↗" at the band end (`statement-band-end.tsx`; export focusable while blocked, reason via `aria-describedby`).
- Page 3: views row (`components/view-row.tsx`, `model/view-modes.ts`: `nextViewMode`, `viewHref`), foot strip steps through views; band fields unlabelled with "By …" options and the OEE component select; one warning note per card (`snapshot-status.tsx`, `model/snapshot-basis.ts`) and data basis in the help; titles that repeat the band hidden; Repeat causes one note and badge, reason rows open their events; treemap tiles open the table row's target; rows without a list say why (`noLinkReason`); Loss events hides fixed columns, plant dates (year across a new year), "Ongoing <elapsed>", empty text names type and component.
- Shared: `ux-kit/card-help/` (button + dialog); `ReportCard` `help`, `titleHidden`, `id`; `AnalyticsCard` `help`, `titleHidden`, `sharedStatus` (on PLA pages `info` becomes the help's "What it shows" plus "Data basis"); `KpiTile` info optional; `LossAccountingStatement` (unit in heading only, no row "?", identity in its help, `embedded`; Event Hub day card, reconciliation summary and day statement keep one marker and one help button); `StatementMarker` with glyphs; `ux-kit/report-look/warning-note.tsx`; `DataTable` `footer`; `LossTable` Amount heading and footer total (downtime Pareto and ops reports too); pager range only without a page count (every paged table); `ScopeActions(view)` — only "Reports & exports ↗" money-gated; `formatShortDateTime(…, withYear)`; `NoPlanLink` "Plans ↗"; page 1 waterfall card help (tile "?" removed).
- Tooling: `scripts/redesign/page-shots.mjs` signs in once per user (the login endpoint is rate limited).
- Skills: `.claude/Skills/pla-sme`, `downtime-sme`, `rca-sme` (D9), with references.

**Services updated.** Frontend only. No API, DTO, route or database change.

**To run on deploy.** Rebuild the frontend image (at the end of the PLA section, D7). No migration, no config.

**Tests.** New: `ux-kit/card-help/card-help.test.tsx` (4), `components/report-card.test.tsx` (2), `model/statement-total.test.ts` (4), `model/statement-help.test.ts` (3), `statement/statement-total.test.tsx` (5), `plan-dashboard/components/loss-accounting-statement.test.tsx` (3), `components/scope-actions.test.tsx` (4), `components/view-row.test.tsx` (3), `components/loss-breakdown-fields.test.tsx` (2), `page3-loss-breakdown.test.tsx` (6). Rewritten: `statement/statement-page.test.tsx` (7). Updated: `pla-pages-cleanup`, `qa-pla-fixes`, `pla-analytics-flows`, `model/links.test.ts`, `lib/dates/short-date.test.ts`, `ux-kit/data-table/data-table.test.tsx`, three month-close tests ("Plans ↗").

## Page 4 — PLA trends (12 Nov 2026)

**Why.** Page 4 of the redesign under standing approval D12: rulings 1–22 and SME asks 1–4 in `pages/04-pla-trends/` (map, sme-check, build-tasks); fixes the map's defects 1–6. Built by an implementer agent from the build list, checked on screen by the controller.

**What changed.** Views row for `?series=`; band fields named by their options; titles that repeat the band hidden; one help button per card; one warning note with the slices left out; chart drills (Availability / Performance → loss events, Quality → dispositions, Unaccounted / Over-accounted → reconciliation); OEE-by-unit rows open the unit's loss events; unaccounted table with the grain as first heading, units in headings, "above target" as tone + glyph + words; short plant dates; empty text; on a declared plant only "Unaccounted over time" (no OEE request) and the OEE / Capacity gap content waits for the accounting mode. Shared, opt-in: `ChartDrills`, `BandSelect` (from page 3's select), `OeeGroupTable.rowLink`, `SnapshotStatus.extra` / `AnalyticsCard.incompleteExtra`, `SeriesChart.labelHeader` / `below`, `ChartFigure.below`, `bucketLabel` style "short"; `ViewRow` renders nothing with one view.

**Services updated.** Frontend only. **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** `page4-trends.test.tsx` (15) and 12 new or extended unit test files (view-modes, trend-drills, oee-trend-help, unaccounted-trend-help, slices-left-out, buckets, chart-drills, oee-group-table, series-values-table, snapshot-status); typecheck 0 errors; lint 0 errors. Commit f50ebf45. Screenshots on :8071 at 1440 / 1000 / 390, day and night, six roles: HDPE-TRAIN shows the declared layout; no sideways scroll. The four OEE views need a computed plant and were not seen on screen.

## Page 5 — OEE (12 Nov 2026)

**Why.** Standing approval D12, rulings 1–15 in `pages/05-oee/`; D10 help per card; one note instead of repeats; every KPI drills down; missing-data reasons visible; no "ISO 22400" on screen. Built by an implementer agent (commit 7ffdcc02), checked by the controller.

**What changed.** Card help (`model/oee-help.ts`), tile drills (`model/oee-card.ts`), reason in the tile, "Above 100 %" as a danger status badge with glyph, one incomplete note above both cards (`AnalyticsCard.sharedNote`), unit rows open their loss events (`OeeGroupTable.rowLink`), the per-unit table hidden with one unit, one empty message per card; OEE definitions in one module (`model/oee-definitions.ts`, Trends' Performance term reworded); `AnalyticsCard` merges its data basis into a help part named "Data basis" when the card has one. Controller fix: the shared `kpiText` keeps acronyms and has words for `no_slices` and `no_downtime` (`downtime-analysis/model/kpi-display.ts`).

**Services updated.** Frontend only. **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** oee-help (8), oee-card (5), oee-tile (6), analytics-card (3), oee-tab (11), analysis-page-flows (+3), cleanup and flows updated, kpiText (+2). Typecheck and lint clean. Screenshots on :8071 (1440 / 390, day and night, six roles): HDPE-TRAIN shows the declared note (unchanged, ruling 13); the cards need a computed plant and were checked by tests only. E2E to update at the section's end: `e2e/pla-analytics-an02.spec.ts` T41 line 148 (the per-unit table is hidden with one unit).

## Page 6 — Reconciliation & data quality (12 Nov 2026)

**Why.** Standing approval D12: rulings 1–22 and SME asks S1 / D1 in `pages/06-reconciliation/`. Built by an implementer agent (commit 0e03a436), checked by the controller on :8071.

**What changed.** The "Inspect" select became a views row (`?inspection=` kept; switching closes an open period list); status counts as status badges with a shared residual-state tone map, no incomplete note on the counts (they include every period, the missing ones as "Not calculated"); Overdue as its own card with its count and truncation in the title; the period cell is the link (the constant "Open" column went); "No approved plan" said once when no row has a plan; the Unit column hidden with one unit; short plant dates ("18 Oct A · 06:00"); one help button per card; the quality card gained "Periods ↗" (`dispositionsLink`) and passes `approvedOnly`. Shared for pages 9–10: `RESIDUAL_STATE_TONES` (`ux-kit/labels`), `toneIcon` (`ux-kit/status-tone.ts`), `WorkflowBadge`, `ResidualBadge` (`ux-kit/`), `formatShortDate(iso, opts, withYear)`; `viewHref(location, { param, options, reset? }, value)`.

**Services updated.** Frontend only. **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** `page6-reconciliation.test.tsx` (15), status-counts, reconciliation-card / -help, period-state-badges and updated period-list, labels, short-date, view-modes, qa tests; typecheck 0; lint 0 errors. Screenshots on :8071 (1440 / 1000 / 390, day and night, six roles; quality view at 1440 / 390): no sideways scroll. Open: whether HDPE-TRAIN's declared periods count as "without actuals" (ruling 22) — the help sentence explains it. E2E to update at the section's end: `pla-analytics-an02` and `personas/manager-6-analytics` (stale `tab-reconciliation`; the quality view is now a link in the views row).

## Page 7 — Loss valuation (12 Nov 2026)

**Why.** Standing approval D12: rulings 1–20 in `pages/07-loss-valuation/`. Built by an implementer agent (commit 344accd2), checked by the controller on :8071 (HDPE-TRAIN and the seeded demo plant).

**What changed.** Valuation view as a `BandSelect` (screen-reader "Valuation view"); loss value card (also Reports, monthly statement): "Value (USD) · <view>" heading, figure alone, "Not valued (reason)", footer "Total (n units)" with two or more rows, "partly valued" / "provisional rate" flags, Provisional from `valuationStatus` (drafts only), "Not valued" warning badge; economic card: server total as the footer; economic table (also the period page's Breakdown): figure alone, reasons once in Notes; on this page unit and economic-part rows link to their records (`lossEventsLink`, `dispositionsLink`), one help button per card, the wrong currency sentence corrected. Unchanged as decided: opens on Contribution margin; the USD/IRR switch stays hidden.

**Services updated.** Frontend only. **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** Valuation card/help, economic help, loss-value and economic-breakdown cards; consumers ops-reports 33/33, month-close 76/76, plan-dashboard 213/213; typecheck 0; lint 0. E2E to update at the section's end: `e2e/personas/hdpe-settings-operations.spec.ts` lines 113–118 (column headers "Value (USD)"; no total row with one unit). `mode-field.tsx` has no importer any more (left in place: deleting a file needs the owner).

## Page 8 — Capacity gap (12 Nov 2026)

**Why.** Standing approval D12: rulings 1–22 in `pages/08-capacity-gap/`. Built by an implementer agent (commit dfc55639), checked by the controller on :8071 (HDPE-TRAIN declared note; the seeded demo plant for the computed table).

**What changed.** The page's own filters became the shared band (units and products as search selects, "As of" beside its plant-date field — empty means now, the foot strip states the rates in force); one help button with the chain definitions; step and ratio headings with units once; row drills to the rate profiles; the accounting-mode wait tested. Controller fix after the screenshot check: the Product column keeps a minimum width so names take at most two lines (the table scrolls inside its card, the page does not).

**Services updated.** Frontend only. **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** capacity-gap folder, page8 and analysis-page-flows 57/57; related 182/182; typecheck 0; lint 0 errors. E2E to update: `e2e/marun-hdpe-tiers-readonly.spec.ts` lines 59–60 (expect `declared-unavailable` on HDPE-TRAIN).

## Page 9 — Period accounting: plan dashboard (12 Nov 2026)

**Why.** Standing approval D12: rulings 1–24 in `pages/09-plan-dashboard/`. Built by an implementer agent (commit 103cbc97), checked by the controller on :8071 (HDPE-TRAIN's plan and the seeded demo plant's plans).

**What changed.** The Periods / Plan tabs went (one question); the plan is the band's object: plan selector first (opt-in single-choice mode of the shared `ObjectSearchSelect`), ‹ › steppers between the unit's plans, version and state badge, the grid's filters, "Go to date", "Plan ↗" and "Plans ↗" at the far end; eyebrow + "Period accounting" header; the plan's window, basis and header target in the foot strip with "Next: Month close →"; one help button (the identity and "Attributed" vs net accounted); `WorkflowBadge` / `ResidualBadge` and SLA badges with glyphs (shared, also on the period page's SLA panel and My work › Periods); short dates; grid filters handed to the period page in navigation state; `/plans/…` highlights "Period accounting" in the sidebar. Fixes: the grid's own empty texts show (`ownEmpty`); a plan-load error has Retry.

**Services updated.** Frontend only. **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** `page9-plan-dashboard.test.tsx` (18), four model suites (18), plan-dashboard 249/249, shared consumers green; typecheck 0; lint 0; token gate clean. Known failures unchanged (navigation-items 9, page-names 1, pla-analytics-model 3). Open (data, owner): HDPE-TRAIN has one plan (17 Oct), so "Period accounting" lands on the plan list and the later periods have no plan.

## UI review batch A — shared parts (13 Nov 2026)

**Why.** Owner D15 (post-build UI review) and D16; findings in `ui-review/pages-01-08.md` (build-order steps 1–5, item 0.4). Built by an implementer agent (commit 909d4141), checked by the controller on :8071.

**What changed.** DataTable: opt-in sticky first column, a focusable scroll region with an end fade when a table overflows, `wrapHeader` and the kit's `SplitHeading`, figure cells that never wrap, one position on keyset pagers; `sharedValueOf` / `rowsUnit` for constant columns (applied to page 3's loss lines with no event). Band: date fields sized to a date, From–To and the preset kept together (one row at 1440); below 640 px one summary button opens a sheet (PLA, Capacity gap, Plan dashboard); tab and view rows scroll sideways on phones. Card header: the help button stays top right at every width. One outlined exit icon instead of "↗" (accessible names without the arrow). Selected segment rule in the Forge bridge. Shell: account popover below 1024 px, app name hidden below 1024 px, the UTC warning kept on phones as a glyph. The band starts from the header's unit on a fresh arrival. Controller fix after the screenshot check: the plant crumb keeps a minimum width so the plant name never shrinks to nothing on phones (seen on the demo plant).

**Services updated.** Frontend only. **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** Consumer folders green in chunks (load timeouts re-run alone and green); known failures unchanged; typecheck 0; lint 0 errors.

## UI review batch B1 — pages 1–8 refinements and owner answers (13 Nov 2026)

**Why.** Owner D15 (post-build UI review) and D16 (answers). Findings are in `ui-review/pages-01-08.md`, build-order steps 6–8 for pages 1–8, plus the regroups left from batch A (6.1, 6.2, 6.7, 8.1, 8.2). Built by an implementer agent (commit ea761131).

**What changed.**
- **Help:** the dialog body scrolls under a fixed title. Eyebrows are page names and are dropped when they repeat the title. Titles are sentence case and name the card the reader sees. Page 1's help is complete, with live figures. No engineering words remain in help ("server", "bucket", "slice", "numerator"). Non-OEE cards name the "Calculation policy".
- **Notes:** "product parts of periods" in place of "slices".
- **Words:** the statement's loss names on the waterfall; "Actual good production"; "Per day ↓"; the recovery minus in the operator column; short Metric options; short no-link reasons and "in this window"; plain declared wording; short age bands; OEE headings with their basis.
- **Layout:** one-currency opportunities at full width; flat row "Start investigation"; reason codes on one line; stacked loss-event rows on phones; clamped evidence; unit sub-headings on trends; Overdue and period list without a constant Unit column, Age beside Period, "Not computable"; underlined chips; ranked value rows at a readable width.
- **Page 8:** not-set kinds folded into one note; unit heading rows (DataTable `groupOf`) with a sticky Product column; the plant-date As of field; the rates-in-force line in the card header.
- **Shared fixes:** focusable blocked export; views row on a raised track.
- **Owner answers:** waterfall labels only the totals on phones, and Over-accounted is drawn in the loss colour (also on the plan dashboard); declared OEE and Capacity gap keep their tab, with the exit in the note row and "Next"; tonnes with 2 decimals; value flags as warning badges; a "PLA overview" link on the money gate.

**Controller fixes after the screenshot check.** Phone loss-event rows: the RCA on its own line, no separator left alone, no bare "—" for an event with no attributed loss. The tab row and the views row scroll sideways to the selected item (a phone opened on Capacity gap or Loss events showed none selected; shared hook `useSelectedInView`). The Overdue and period lists keep a readable width (`max-w-4xl`), so Age sits near Period at 1440.

**Services updated.** Frontend only. **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** Every consumer folder is green in chunks. Known failures are unchanged: pla-analytics-model ×3, navigation-items ×9, page-names ×1. Typecheck 0 errors; lint 0 errors, and its 8 warnings were all there before.

## UI review batch B2 — page 9 refinements and owner answers D17 (13 Nov 2026)

**Why.** Owner D15 (post-build UI review) and D17 (answers to page 9: "Stay on the page", "Warning, app-wide"). The findings are in `ui-review/page-09.md`: 9.1–9.17 and the shared fixes X16–X19. The batch also covers the 1.13 follow-up (one quantity format) and four leftovers from batch B1. Built by an implementer agent (commit 817613dc).

**What changed.**
- **Period accounting, Due cell:** at most two lines. The stage word appears only where the Workflow badge does not say it, the due time sits with Overdue, and the other badges go on line 2. With nothing to say the cell is a plain "—".
- **Period accounting, band:** two planned lines. Line 1 holds the plan with "Plan ↗" and "All plans ↗"; line 2 holds the grid's filters, including the band's plant-date "Go to date". On phones only the filters fold into a sheet. The plan field shows the plan name only, in full on hover. The steppers stay focusable with their reason.
- **Period accounting, grid:** stacked rows on phones, every fact kept in decision order. The unit in the headings keeps its own case. The Period column is sticky from 640 px.
- **Period accounting, help and foot strip:** formulas and the window are said once, with no "server" or "slice"; the title is "About production periods"; "(profile unit)".
- **Owner answers:**
  - The Period accounting entry stays on its own page with the plan selector and one line when no single plan is valid today (no toast, no redirect).
  - Overdue is a warning on every surface: period grid, SLA panel, My work, RCA, tasks, month close and uncertainty budgets. Recorded in DECISIONS 2026-11-13.
- **Gate:** the Period accounting denied page has the page header, full width, and a "PLA overview" link.
- **Shared fixes:**
  - X16 `StackedCell` (page 3 loss events use it too)
  - X17 `unitHeading` (also pages 3 and 4)
  - X18 the two-line object band
  - X19 SLA badges in grids
  - the band's end slot centred on its controls
  - 2-decimal tonnes in `LossAccountingStatement` on every host
- **B1 leftovers:** no window in the declared OEE foot strip; help titles on pages 6 and 7; the declared wording on the Downtime Pareto.

**Controller follow-ups after the screenshot check.**
- Event Hub's declared summary and declared-figures text read the shared 2 quantity decimals. Uncertainty figures keep their 3-decimal metrology precision, and so does the reason split's entry check.
- The denied page's "PLA overview" link sits at the refusal's start edge in the full-width header pattern.
- Below 768 px the compact band date field is 8.5 rem wide, because phone inputs use 16 px text and the placeholder was clipped. This applies to every band date field.
- A DECISIONS entry (2026-11-13) records the Period accounting landing (9.1).

**Services updated.** Frontend only (no API, migration, config or script). **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** Every consumer folder is green in chunks. Known failures are unchanged: pla-analytics-model ×3, navigation-items ×9, page-names ×1. One load-sensitive timeout (analysis-page-flows) passed when re-run alone. Typecheck 0 errors. Lint 0 errors; the 25 warnings in three files were all there at HEAD.

## Page 10 — Production period (13 Nov 2026)

**Why.** Standing approval D12: rulings 1–26 and asks 1–5 in `pages/10-period-page/`, with the controller's updates from batches A, B1 and B2 (exit glyph, X18 two-line band with the phone sheet, X9 steppers, X17 unit headings, sentence-case help titles without model words, 2-decimal tonnes). Built by an implementer agent (commit 6f2f2139).

**What changed.**
- **Header and band:** eyebrow "Production loss analysis" + "Production period"; the tab title keeps the period. Line 1 of the band holds the period selector (the unit's periods in the plan, newest first), ‹ newer / › older steppers that say why when there is no step, the unit and the exits ("Period accounting" with the grid's filters, "Back to the event", "Events" for an operator). Line 2 holds "Current revision" / "Plan ledger", folded into a sheet below 640 px. Disabled options say why ("Approved revision — none yet", "Capacity ledger — not computed (declared basis)"). The band stays while the plan or period loads or fails; both errors have Retry; the "no accounting revision" detail shows only on 404.
- **Strip, notes and foot strip:** the revision state once, in the strip, with tone and glyph, and "Approved revision n in force" while another one is shown; no Review & close link. Stale, returned and month-lock notes in one warning look. The foot strip gives the window, plan, version and run time, and "Next: <next tab> →" (Month close after History & exports).
- **Reconciliation:** period texts in the statement help (Checks, Stops cross-check, Raw calculation, Ledger, Data basis with revision, run, policies and as of); the tolerance on the checks line; the grid's residual words with glyphs; review flags as warning badges; the stops cross-check opens the period's stops; loss lines and waterfall with one help button each, badges with glyphs, disabled reasons and the unit in the headings.
- **Actuals & quality, Review & close, Value, History & exports:** the Actuals card open; descriptions moved into help; state badges; the Product column only when the rows name several products; titled cards (Approval, Bridge, Stop / Production loss coding, Deadlines, Production day); Submit, Reject and Certify say why; one provisional marker on Value; the export card shown and disabled with its reason; open proposals in info.
- **Dates:** the short form ("29 Oct 10:33") everywhere on the page, without a zone per value.
- **Gate:** the period page's denied page has the page header (eyebrow, "Production period"); who may enter is unchanged.
- **Shared, opt-in:** `BandSelect` `reasonOf`, `Section` `help`, `PlantTime` `short`, `PageFootStrip` `next.state`, `LossAccountingStatement` `helpOptions`, `statementHelp` `whatItShows` / `whenMissing` / `tail`. Not opt-in: `ResidualStateBadge` (also in the approve dialog), `LineCodes` "Not coded", `ChangeProposalCard` and `PostingDecisionText` (also in Approvals inline), `BandStepper` (page 9's plan steppers; same behaviour). New tone maps: adjustment, disposition, change proposal, day state, slice review flags.

**Services updated.** Frontend only (no API, migration, config or script). **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** `page10-period-page.test.tsx` (13), `page10-period-tabs.test.tsx` (7), nine model suites and three shared-part suites; plan-dashboard 332/332; every consumer folder green in chunks. Known failures unchanged (pla-analytics-model ×3, navigation-items ×9, page-names ×1). Typecheck 0; lint 0 errors, no new warnings; token gate clean. e2e not run: four specs need the selector updates listed in the report.

**Screenshot check fixes (controller, 13 Nov 2026).** Found on the :8071 preview at 1440 / 1000 / 390, day and night, as admin, reza, sara, leila, farid, neda and omid on HDPE-TRAIN; each fixed test-first.
- The period list missed the period on screen: HDPE-TRAIN's 29 Oct period opens under the 17 Oct plan (version valid 17–18 Oct only), and the list read the plan window. The list and the steps now read the plan window widened to take in the shown period (`windowWithPeriod`). The server-side check that a period belongs to the plan stays a product decision (build-tasks "Period outside its plan's window").
- The statement card repeated the strip's revision state ("Approved" under "Revision 2 · Approved"): `LossAccountingStatement` opt-in `marker={false}` on the period page.
- The strip was 4 px wider than the band on each side (`-mx-1` gone).
- The ledger select took the width of its long disabled option at one moment and its own at another: `BandSelect` opt-in `widthClass`; both band selects `sm:w-44` (full width in the phone sheet).
- On phones the tabs wrapped onto two lines: one row that scrolls sideways with the selected tab brought into view (`useSelectedInView`, as the analysis menu).
- The open Actuals card showed "Problem: no_data": words for the ten calculation codes that had none. On a declared period it now says the accounting uses the OT system's actual (backend `declared-ledger.ts` `actualOf`). "1 segments" reads "1 segment"; the source span names its dates ("29 Oct 00:00 → 30 Oct 00:00").
- Checked live: omid's steppers and period list answer (operators read `/period-summaries`). Separation of duties (reza / shirin) is covered by the unit tests; no revision submitted by reza exists on HDPE-TRAIN and the screenshot runs are read-only.
- Tests: page 10 (frame +1, checks on tests 5, 8, 11, 17), `period-options` +1, `loss-accounting-statement` +1, `band-select` +1, `plan-dashboard-model` +1, `source-segment-groups` (new, 2). plan-dashboard 339/339; pla-analytics green apart from the known three and two load-sensitive tooltip tests that pass alone. Typecheck 0; token gate clean.
- E2E to update at the section end (from the build): `personas/hdpe-period-workspace.spec.ts:45,68`, `plan-dashboard-ux05.spec.ts:90,95,98`, `personas/engineer-period-accounting.spec.ts:76` (selectors listed in the build report).

## UI review — page 10 refinements and owner answers (13 Nov 2026)

**Why.** Owner D15 (post-build UI review): the findings in `ui-review/page-10.md` (10.1–10.19) and the shared fixes X20–X22. The owner answers 10.10 and 10.19 take the review's recommendations under the standing approval D12. Built by an implementer agent (commit a5c40843).

**What changed.**
- **Residual state (X22):** the "Accounting result" card and the approve dialog read the period summary's `residualState` (the grid's field, on the band's revision choice). The badge says "Balanced" or "Within tolerance" on real data, once, beside the card title. Slice flags give the state only in the equation layout of older servers.
- **Stale reason (X21):** one helper names the trigger in words in the strip note and the history ("Inputs changed after submission (loss event changed)").
- **One card look (X20):** every block is the report card of pages 1–9: Accounting result (statement, checks, flags, cross-check, raw calculation), Loss lines, Waterfall, Actuals, Actuals adjustments, Product dispositions, Approval, Bridge, coding, Deadlines, Restatement (now with its help), Production day, Loss value, Revision history, Change proposals and Export. Inner frames are gone. One table-header look. Empty lists are one plain line. The help button stays top right on phones.
- **Approval card:** "No action for your role on this revision." when nothing applies.
- **Coding and day:** the badge says the verdict only ("Complete"). On day-grain periods the day card drops the period list, folds the day statement (badge and help inside) and shows the day verdict as one line "… (daily target 99 %, to certify the day)"; the coding card says "(target 95 %, to submit)". Shift-grain days are unchanged.
- **Band and tabs:** line 2 holds only the selects that change the tab (none on Actuals & quality). The operator's single section is a heading, not a tab row.
- **Value:** the card status sits in the head. The note keeps only "Frozen at approval under valuation policy vN." while the views match. The tile status is a status badge.
- **Phones:** history rows are stacked (X16); checks read as rows; candidate rows keep one order.
- **Words:** "You"; export title "Export approved loss lines" with "CSV" / "PDF"; "contribution margin" mid-phrase; the restatement row "Loss value, contribution margin (USD)" with bare figures; the Treatment label above its select and the plant-calendar button on the posting date; U+2212 in the bar table; no "server" or "slice" on screen.
- **Owner answers:** 10.10, a period outside its plan's window: the list and both steps read the unit's periods by date with no plan bound, and the foot strip says once "outside the plan’s window (<dates>)"; inside the window nothing changes. 10.19, the statement keeps no marker of its own; the pinned strip is the page's one revision marker on every tab.
- **Shared, opt-in:** `Section` `framed` / `attributes`; `LossAccountingStatement` `captionInHead`; `ReconciliationSummary` `framed` / `shown`; `DayStatement` `collapsed`; `DetailToolbar` `withLedger`; `PostingForm` `calendarPicker`; `SliceFigures` `boxed`; new `VALUATION_STATUS_TONES`.
- **Shared, not opt-in:**
  - residual state source (X22: also the Approvals inline page and its approve dialog);
  - `BridgeReviewPanel` framed (also Approvals inline);
  - `ProposalValues` lower case (also Approvals inline);
  - `PostingForm` Treatment label above its select (also Approvals inline);
  - `Section` help geometry (help callers are all on page 10);
  - `FigureCell` minus sign;
  - slice checks as rows on phones.

**Services updated.** Frontend only (no API, migration, config or script). Backend follow-ups flagged: `residualState` on the reconciliation view (X22 alternative, API contract); trigger code stored apart from the stale sentence (X21, also the Approvals inbox summary); the server-side plan-membership check (10.10, a product decision). **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.**
- New suites: `page10-ui-review.test.tsx` (13) and `page10-ui-review-cards.test.tsx` (11), and `model/stale-reason.test.ts`.
- Extended suites: `section.test.tsx`, `workflow-blockers`, `period-options`, `period-neighbours`, `period-foot`, `review-card-help`, coding gate, day flows, restatement flows, valuation basis, export panel, change proposals, candidate rows, and page 10 tests 3, 8, 9, 14, 16, 18.
- Results: plan-dashboard 381/381; every consumer folder green in chunks. Known failures unchanged (pla-analytics-model ×3; availability-captions and oee-section pass alone).
- Typecheck 0. Lint 0 errors, no new warnings. Token gate clean.
- e2e not run; Playwright proofs for 10.4, 10.9, 10.11 and 10.13 are listed as follow-ups.

**Recapture fixes (controller, 13 Nov 2026).** Retaken on the :8071 preview at 1440 / 1000 / 390, day and night, as admin, reza, sara, leila, farid, neda and omid on HDPE-TRAIN (29 Oct · Day, approved), and as jonas.weber on the demo plant (3 Nov · Morning, a computed shift-grain draft: Submit in the strip, "Unaccounted" from the summary, open day statement, Overdue amber). No sideways scroll; no write blocked. Fixed test-first:
- **The period list froze the page when it held more than one page** (the demo unit has 57 periods, 50 a page). Focus and pointer-down both started `loadAll`; each `fetchNextPage` cancelled the other's fetch, and a cancelled call resolves at once with more pages to come, so the two loops spun in microtasks. New shared `useLoadAllPages` (`src/api/v2/queries/use-load-all-pages.ts`): one run at a time, `cancelRefetch: false`, stops when a fetch adds no page. Used by the period list and page 9's plan list (same pattern, over 200 plans). The test reproduces the old loop (the worker runs out of memory) and passes with the new one.
- The folded day statement's summary had lost its disclosure triangle (`flex` on `summary`): the summary keeps its list-item display.
- The posting form's "Treatment" label sat below "Posting date": the select and the button take the 40 px field height and the label the 20 px line of the inline date label.
- Restatement: rows with no figure in either revision are left out and named once under the table; below 640 px each figure stacks with its three values named by their columns, the values on one line at the cell bottom.
- History & exports: one help button on each card (D10), texts checked against the code (the server's proposal states are open, accepted and dismissed only).
- Kept: the open day statement's "Accounting result" column caption under its "Day accounting" title, the shared statement look of page 2 and the Event Hub day card.
- Tests: `use-load-all-pages` (3, new), `restatement-rows` (3, new), `history-card-help` (4, new), restatement flows +2 and two assertions, day flows +1 assertion, page 10 cards +1. plan-dashboard 394/394 before the last two class fixes, then the affected suites green. Typecheck 0; lint 0 errors, no new warnings; token gate clean.

## Page 11 — Propose an actuals adjustment (13 Nov 2026)

**Why.** Standing approval D12: rulings 1–17 and asks 1–4 in `pages/11-adjustment-form/`, with the controller's rulings from page 10's review (X20 card frame with one help button, exit glyph, one-line band, the row anchor of the period page, short dates, X17 unit heading, no model words, the server's reason as the refusal title). Built by an implementer agent (commit 01df8f3b).

**What changed.**
- **Header and band:** eyebrow "Production loss analysis" + "Propose an actuals adjustment"; no breadcrumb, back link or description. The band states the period read-only ("29 Oct · Day") and the unit; its end holds "Actuals & quality" only when the form is not shown (no access, load error), Cancel being the one way back otherwise.
- **Declared periods:** one warning note under the band ("Declared basis: the statement takes its actual from the production loss event, …"); nothing while that read loads or fails, never blocking.
- **Form:** one framed card "Actuals adjustment" with one help button (what it does, each field, who decides, when it is refused, declared periods) and three titled parts — Correction (Product · Corrects / Change (t) · Basis), Reason and evidence (Reason across both columns), Measurement window (optional) with "Within <the product's time>". Selects at the 40 px form height; examples are placeholders; product options name the product, with their times when the period holds several.
- **Submit and refusals:** "Proposing…" while sending; disabled with "No product in this period to adjust." on a period without a product. Refusals show the server's reason as the title, three codes in this form's words and refused fields under the form's labels.
- **Return:** after a proposal, Actuals & quality at the new row (`#adjustment-<id>`, scrolled to and highlighted) with the period page's event origin and grid filters; Cancel hands them back too.
- **States:** band skeleton, Retry on a load error, "Back to Period accounting" on not found; the no-access text names production accountants.
- **Dates:** the short form, no zone per value.
- **Shared:** `FormPart` (new; page 12 reuses it). Not opt-in: `DateTimeInput`'s time field says "Choose the date first" while it waits for a date, on every form. Opt-in: `ADJUSTMENT_MESSAGES`. `FriendlyErrorAlert` unchanged (no title = the derived title).

**Services updated.** Frontend only (no API, migration, config or script). **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** `page11-adjustment-form.test.tsx` (15), `adjustment-help` (4, new), `form-part` (3, new), `adjustment-model` (+8), `date-inputs` (+2), `errors` (+1), `adjustments-flows` (onSaved). plan-dashboard 417/418 (page 10 card test 10.4 times out under load, 12/12 alone); ux-kit 314/314; every `DateTimeInput` consumer folder green in chunks (rca 309/309 on re-run). Typecheck 0; lint 0 errors, 0 warnings; token gate clean. e2e not run; no spec reads the form.

**Screenshot check and UI review (controller, 13 Nov 2026, D15).** On the :8071 preview at 1440 / 1000 / 390, day and night, as admin, reza, sara, leila, farid, neda and omid on HDPE-TRAIN (29 Oct · Day, declared) and as jonas.weber on the demo plant (3 Nov · Morning, computed). No sideways scroll; no write blocked. Review in `ui-review/page-11.md`: nothing congested, no tab, sub-page or dialog needed.
- **Cancel after typing kept the context only without the app dialog:** the shared unsaved-changes guard held the link and then navigated to its bare address, dropping the link's state. After "Leave and discard" it now follows the held link again, so the link's own navigation (state, replace) runs. Shared by every guarded form; every consumer folder green (ux-kit + plan-dashboard 733, admin/codes-admin/finance/users 184, integration-console/master-data 339, plans-profiles-calendars/rca 406).
- The date-time legend sat on line height 1, 4 px closer to its field than other labels: `leading-5` (shared).
- Deferred to a shared batch after page 12, checked in the full recapture: **X23** `DateTimeInput` in the plant date format with the calendar button and a 24-hour text time (35 callers; today the browser's own "dd/mm/yyyy" and 12-hour time); **X24** invalid fields take the danger border (§8), app-wide.
- Tests: `use-unsaved-changes-guard` +1, `date-inputs` +1.

## Page 12 — Record a product disposition (13 Nov 2026)

**Why.** Standing approval D12: rulings 1–20 and asks 1–8 in `pages/12-disposition-form/`, with the controller's page 12 rulings (generalize page 11's shared pieces, X20 card frame with one help button, exit glyph, short dates, the unit once in the label, no model words, the code's own refusal title). Built by an implementer agent (commit 6d22fc97).

**What changed.**
- **Header and band:** eyebrow "Production loss analysis" + "Record a product disposition" ("Correct a product disposition" with `?supersedes=`); no breadcrumb, back link or description. The band states the period read-only ("29 Oct · Day") and the unit; its end holds "Actuals & quality" only when the form is not shown (no access, cannot be corrected, a failed read), Cancel being the one way back otherwise.
- **Declared periods:** one warning note under the band ("Declared basis: the statement takes its actual from the production loss event, not from the measured actuals this disposition reclassifies."); nothing while that read loads or fails, never blocking.
- **Form:** one framed card "Product disposition" with one help button (what it does, each field and class — Recovered from rework is not the statement's "Verified recovery", accepted rework is not good output — who decides, when it is refused, declared periods) and three titled parts — Lot (Product · Lot number; Recovered from rework; Disposition or Recovers · Quantity (t); Reprocessed… on a recovery), Production interval (one row in every mode), Evidence (optional) (Lab released · Evidence; Note across both columns). Selects at the 40 px form height; checkboxes on their own line; labels name the field, the evidence example is the placeholder.
- **Choices:** Product lists each product once; disabled with "A correction keeps the product." on a correction and "No product in this period to record." without a product. Recovers says when it loads, fails (Retry), is empty (select disabled with the reason) or is cut at the 200 newest; quantities in plant digits.
- **Submit and refusals:** "Recording…" / "Proposing…" while sending; disabled with its reason on a period without a product. Refusals show the code's own title, six codes in this form's words (the quantity left to recover keeps the server's sentence) and refused fields under the form's labels.
- **Return:** after saving, Actuals & quality at the new row (`#disposition-<id>`) when its production interval overlaps the period, else the list; the period page's event origin and grid filters survive the round trip (Cancel, save, and the section's Record / Correct links).
- **States:** band and card skeletons; Retry on the period read and on the correction read (no more endless loading); "Back to Period accounting" on not found; "No access" and "cannot be corrected" texts unchanged.
- **Shared:** page 11's band and declared note generalized into `PeriodContextBand` and `DeclaredPeriodNote` (page 11 keeps its texts and test ids; the old files are removed); the navigation-state type and reader in `model/period-entry-state.ts`; `FORM_SELECT_CLASS` exported from `FormPart` (page 11 uses it). Opt-in: `DISPOSITION_MESSAGES`.

**Services updated.** Frontend only (no API, migration, config or script). **To run on deploy.** Rebuild the frontend image at the end of the PLA section (D7).

**Tests.** `page12-disposition-form.test.tsx` (15, all red against the old page), `disposition-route` (3, new), `disposition-help` (4, new), `disposition-form` model (+3), `period-entry-state` (2, new), `period-context-band` (4, new), `declared-period-note` (2, new), `form-part` (+1). plan-dashboard 477/477 (76 files, page 11 suite unchanged and green); ux-kit + payload contract 342/342. Typecheck 0; lint 0 errors, no new warnings (the one warning, `validateDisposition` complexity 11, predates the page); token gate clean. e2e not run; `hdpe-quality.spec.ts` needs its two labels and the return URL updated at the section end.

**Screenshot check and UI review (controller, 13 Nov 2026, D15).** Retaken on the :8071 preview:
- HDPE-TRAIN 29 Oct · Day, declared: 1440 / 1000 / 390, day and night, as admin, reza, sara, leila, farid, neda and omid.
- The help, invalid and recovery states.
- A correction of an approved downgrade on HDPE-TRAIN (17 Oct · A).
- The demo plant (8 Nov · Afternoon): new, recovery and correction.

No sideways scroll; no write blocked. Review in `ui-review/page-12.md`: nothing congested; no tab, sub-page or dialog needed.
- A date-time field sat 3–4 px above a form field beside it ("Lab released" and "Evidence"). Form-field labels are inline text on the parent's line; page 11's fixed `leading-5` matched only text-sm parents. The `DateTimeInput` legend is now built like a form-field label (an unstyled legend around an inline label span), so it sits level in any form. Pages 11 and 12 were checked on screen.
- Kept: the repeated "No product in this period to record." (field and button each explain themselves); the server's sentence without a full stop on "More than is left to recover"; no `<form>` element (as page 11).
- Next: the shared batch X23 (plant-format date and 24-hour time in `DateTimeInput`) and X24 (danger border on invalid fields).
- Tests: `date-inputs` (legend test replaced); page 12 test 6 reads the label from the span.

## Shared batch X23 + X24 — date-time fields in the plant format; invalid fields with the danger border (13 Nov 2026)

**Why.** UI reviews of pages 11 (11.3, 11.4) and 12 (12.3) deferred two app-wide fixes to one batch, approved under the owner's standing approval D12 (recommended options). CLAUDE.md: a plant date or time setting applies everywhere. Design system §8: invalid = `status.danger.fg` border + message. Built by an implementer agent (commit 350aac78).

**What changed.**
- **Date-time fields (X23, every `DateTimeInput` caller, 35 in 11 folders, and `DateRangeInput`'s datetime mode):**
  - The date is the plant-format text entry with the calendar button, as the band date fields of pages 9 and 10 ("YYYY-MM-DD"; "YYYY/MM/DD" on a Jalali plant). The calendar opens on the field's date, else today on the plant clock.
  - The time is a 24-hour "HH:MM" text entry in the plant digits. "0830" or "8:30" reads as 08:30 when the field is left or Enter is pressed; anything else shows "Enter the time as HH:MM (24-hour)." under the field and changes nothing.
  - A compact date is sized to its 10 characters, with the time right after its calendar button.
  - Unchanged: props, UTC conversion (DST-safe), the 00:00 default, the "Choose the date first" wait, the field names.
- **Invalid fields (X24, app-wide):** every input, textarea, select and button control marked invalid takes the danger border, from one rule in the Forge bridge. The shadcn primitives and the focus ring are untouched.

**Services updated.** Frontend only (no API, migration, config or script). **To run on deploy.** Rebuild the frontend image.

**Tests.** New: `date-time-plant-format` (16, 12 red against the old field), `time-text` (5), `invalid-field` (4). Caller tests blur after typing (14 files, no assertion changed). The four Playwright fill helpers press Enter after each part (not run). Results: ux-kit + styles 347/347; every consumer folder green in chunks (known failures only: pla-analytics-model ×3, navigation-items ×9, page-names ×1; oee-section and analysis-page-flows pass alone). Typecheck 0; lint 0 errors, no new warnings; token gate clean.

## X23 follow-up and X25 — complete entries taken at once; every date field in the plant format (13 Nov 2026)

**Why.** Controller rulings on the X23 concerns, under the owner's standing approval D12: a field takes a complete value as it is typed (ruling A); every date field and the two remaining time inputs in the plant format (ruling B, X25); Enter submits a form when the field's value is already taken. CLAUDE.md: a plant date or time setting applies everywhere. Built by an implementer agent (commit 82c571d3).

**What changed.**
- **Complete entries (every typed date and time field, including the page 9 and 10 band fields):** a full "YYYY-MM-DD" ("YYYY/MM/DD" on a Jalali plant) or "HH:MM" ("HHMM") is taken as it is typed. A button waiting for the field turns on at once, and one click sends it. Partial or invalid text waits for blur or Enter, then shows its message.
- **Enter:** a field whose value is already taken lets Enter submit the form as before; it holds Enter only to take a value.
- **Date fields (X25):** the shared date field is the plant-format text entry with the calendar button by default. The 20 date-only fields leave the browser's control: RCA Due, Verify from/until, Completed on, Target close date, Date of the change, link picker; task Due date; shift handover Plant date; calendar preview; holiday dates; attribute dates. An empty field's calendar opens on today on the plant clock. The Approvals inline posting date has its calendar button too (controller follow-up).
- **Time fields (X25):** holiday "Working start/end" and loss accounting "Day start" use the shared 24-hour "HH:MM" entry.
- **Unchanged:** ISO values, labels and ids.

**Services updated.** Frontend only (no API, migration, config or script). **To run on deploy.** Rebuild the frontend image.

**Tests.** 27 new (`date-entry-complete` 13, `time-input` 5, `holidays-editor` 3, one each in `time-text`, `date-input-model`, `date-inputs`, `delegations-page` (one click, no blur), `plant-flow-forms` (Enter in a form), `loss-accounting-card`); 26 red first. The X23 caller tests are back to their original form. The Playwright fill helpers are back to plain fills (the finance one by placeholder); not run. Every consumer folder green in chunks (known failures only; availability-captions and actions-pages-redesign pass alone). Typecheck 0; lint 0 errors, no new warnings; token gate clean.

**Screenshot check (controller, 13 Nov 2026).** Retaken on the :8071 preview as admin on HDPE-TRAIN: pages 11 and 12 (with the calendar open: October 2026, week from Saturday, 24-hour "00:00"), the Event Hub event form, the calendar version (compact dates, holiday row), the RCA action form (Due, Verify from/until), tasks, delegations and Approvals. No sideways scroll. Fixed test-first:
- **Decimal fields ignored the form field's error:** `DecimalInput` overwrote the `aria-invalid` and `aria-describedby` that `FormField` gives it with its own parse state, so "Change (t)" showed its message without the danger border, and screen readers did not read the message with the field. It now keeps both: invalid when the field or its parsing says so, described by both messages (`decimal-input.test.tsx`, 2 new). Consumer folders green.
- **The Approvals inline posting date** now has its calendar button, as every date field (X25 wins over the 10.15 note); `PostingForm` lost its `calendarPicker` opt-in (`approval-detail.test.tsx`).
- Noted for the RCA section: the action form's "Type of action" label sits higher than its neighbours; the case header prints "opened 2026-10-24".
- E2E at the section end: the four Playwright fill helpers and `reliability-rca-case.spec.ts` (not run).

## Full recapture of PLA pages 1–12 (13 Nov 2026)

**Why.** Plan step after page 12: one recapture of every PLA page on both plants, after the shared batches. It closes the X14 evidence gaps before the frontend image is rebuilt (D7).

**What was taken.**
- HDPE-TRAIN: 17 screens at 1440 / 1000 / 390, day and night, as admin, and as reza, sara, leila, farid, neda and omid at 1440 day (204 shots). The screens are pages 1–8, Period accounting, the plan dashboard, the five period-page tabs, and pages 11 and 12.
- Demo plant: the same 17 screens at 1440 and 390, day, as jonas.weber (34 shots).
- Read-only; every write blocked. Evidence in `evidence/recapture-2026-11-13/` with `results.json` (sideways scroll, h1, alerts).

**Found.**
- 0 failed shots; no sideways scroll at any width.
- Every alert is an expected refusal: omid on Loss valuation and Period accounting; farid and neda on page 11; farid on page 12.
- One defect: omid on page 11 met the menu's "Period accounting" gate (old breadcrumb header), not the form's own refusal. The adjustment route had no gate of its own. Both form routes now carry the period page gate under their page names and the "Production loss analysis" eyebrow (commit e4352081, `route-gates.test.tsx` +1).
- Demo Period accounting stays on the page with "Several plans are valid today: choose one in the plan field." (D17, as designed).

## Page 13 — Downtime overview, with the downtime band (13 Nov 2026)

**Why.** Standing approval D12: rulings 1–32 in `pages/13-downtime-overview/`, with the controller's page 13 rulings: the X20 card look with one help button, the PLA band pattern (X18) with the phone sheet, exit glyph, X16 stacked rows, short dates, one status word and tone, absence is not health, no model words. Built by an implementer agent (commit b0ed4eeb).

**What changed.**
- **Header (all five Downtime pages):** eyebrow "Downtime analysis" and the tab's label as title; the browser tab keeps "Downtime analysis · <page>".
- **Band (all five pages):** one card, "Downtime scope".
  - Line 1, the scope: units as the band's search field; the window with its plant-date From–To; the revision. "Export period summary" sits at its far end on the snapshot pages (money roles, `sm`, reason on hover and focus: "choose “Approved only”").
  - Line 2, "Filters": the page's mode (still labelled), products, shifts and crews as search fields, schedule class, "By day"-style trend step, "Include micro-stops".
  - Below 640 px, line 2 folds into one "Filters: …" button.
  - Dropdowns are named by their options. URL parameters and scope rules are unchanged.
- **Foot strip (all five pages):** the window once in production days and "Next: <next tab> →" with the same filters; none after Reliability.
- **Cards:**
  - Every downtime card is the PLA report card (`Section framed`).
  - The snapshot's one status badge (Provisional warning / Approved success, none under Approved only) sits on the page's first snapshot card: Overview summary, Trends trend or crew card, Causes › Assets.
  - "Incomplete data" banners become one "Totals are incomplete: …" note.
- **Downtime summary:**
  - One note with its clauses (coverage, calendar basis, no-plan periods with Plans, state coverage, unclassified time).
  - Every figure on the card in three rows (headline; "Stop time split"; "Other figures"), with no disclosure. "Not classified" replaces the long tile name.
  - "—" with "Not available" and the reason on screen; "Above 100 %" as a danger badge.
  - Drills: "Stop records" (class-narrowed for the class tiles) and "To code"; none for micro-stops, equivalent downtime, maintenance overrun and the calendar MTBF (the help says why).
  - "No calculated period in this window." instead of 15 "—" tiles.
  - Calendar-basis days as ranges, its tiles opening the section's units.
  - One help dialog: definitions word for word, the identity with the shown figures, drills, micro-stop source, missing-data rules, calendar basis, data basis.
- **Trend:**
  - "Downtime by day" or "Stops by day", with one help dialog.
  - "Show what is behind a bar:" per class.
  - "View values" with the grain heading and short dates, stacked on phones.
  - "No calculated period in this window." when nothing is calculated. The chart is drawn as before.
- **Current stops (also the Event Hub strip):** "Since 19:41" / "Since 23 Oct 19:41"; "Not coded".
- **Shared, opt-in:** `KpiTile` `caption`; `PlaFootStrip` `testId` (and `scope` widened to `{ from, to }`); `NoPlanLink` `inheritTone`; `FigureTile` `info` (previous-period comparison until page 16).
- **Shared, not opt-in:**
  - `FigureStatus` look and `approvedOnly`, also on Lost production, Downtime by reason, Reliability and the previous-period comparison;
  - the downtime `ReportCard` look and note;
  - `stopSinceText` and "Not coded" on the Event Hub strip.

**Services updated.** Frontend only (no API, migration, config or script). Backend follow-up flagged: `exposureSeconds` on the calendar-basis total (MTBF "No failures · exposure"). **To run on deploy.** Rebuild the frontend image at the end of the Downtime section (D7).

**Tests.**
- New suites: `page13-overview` (15), `downtime-band` (14), `downtime-links` (5), `summary-help` (6), `trend-help` (3), `day-ranges` (3), `figure-status` (4), `stop-since` (5) and `figure-row` (3). All were red first except `figure-row`.
- Updated suites: cleanup, round3, flows, qa-fixes, calendar-basis, period-selection, analysis-page-flows and event-hub-cleanup.
- Results:
  - downtime-analysis 146/146;
  - event-hub + analysis-navigation + month-close 460/460;
  - ux-kit 361/361;
  - pla-analytics green apart from the known three (availability-captions and oee-section pass alone).
- Typecheck 0; lint 0 errors and 0 warnings on the changed files; token gate clean; build passes.
- e2e not run. `downtime-analysis-an01.spec.ts:141` reads "Downtime by shift". The an01 and manager-6 specs still expect the pre-split single page and need the per-page routes at the section end.

**Screenshot-check fixes (controller, 13 Nov 2026, commit 55c19df0).** Checked on the :8071 preview at 1440 / 1000 / 390, day and night, all roles, both plants. Fixed test-first:
- **F1:** the page scrolled sideways on phones (397 px on 390): band line 1 stayed open and From–To with their calendar buttons overflowed. Below 640 px the downtime band is now one summary button, as on the PLA pages ("All units · Last 30 days · Include drafts", plus any narrowing filter). Its sheet holds both lines and the export. `PageBand` with both `summary` and `second` folds the whole band (opt-in; the plan and period bands are unchanged).
- **F2:** on Trends at 1440 line 2 wrapped. Its fields now have fixed widths: search fields `sm:w-40` (new opt-in `ObjectSearchSelect` `widthClass`), class `sm:w-36`, trend `sm:w-32`.
- **F3:** tiles in one row had different heights, and the drill sat beside the value in four-column rows. Every tile now fills its row, with the drill on its own line at the foot (opt-in `KpiTile` `stacked`).
- **F4:** "Current stops (0)" kept an empty column at 1440. With nothing open the overview shows "Current stops: none open." above the full-width summary; the column returns while a stop is open. The panel's query moved unchanged into `useCurrentStops`; `emptyLine` is opt-in; the Event Hub strip is unchanged.
- Rulings: durations stay `DurationText` (downtime-sme invariant 5); "OEE policy" stays in the data basis; the calendar-basis frame and `ChartDrills` stay. Ruling 29 checked in the database: HDPE-TRAIN has no open event; the demo plant's two open ProductionLoss events read as "Current stops (2)" with "Close stop", left for page 29.
- Tests: `downtime-band` +8, `page13-overview` +3, `page-band` +2, `object-search-select` +1, `kpi-tile` +2. downtime-analysis 157/157; event-hub + analysis-navigation 384/384; ux-kit 364/364; pla-analytics and plan-dashboard green apart from the known three and the load-sensitive suites that pass alone. Typecheck 0; lint 0 errors, no new warnings; token gate clean.

**Screenshot check and UI review (controller, 13 Nov 2026, D15).**
- Captured on the :8071 preview, before and after the fix round:
  - HDPE-TRAIN: 1440 / 1000 / 390, day and night, as admin, reza, sara, leila, farid, neda and omid;
  - the four sibling views and the Event Hub strip;
  - the demo plant.
- The review is in `ui-review/page-13.md`. The four findings (phone band, line-2 widths, tile rows, empty stops column) were fixed in `55c19df0`; no sideways scroll on any Downtime view at 390.
- Recorded in `plans/DECISIONS.md`:
  - `DurationText` stays over design system §13 rule 13 (owner may override);
  - the ruling 29 check: HDPE-TRAIN has no open event; the demo plant's two open ProductionLoss events show as "Current stops" with "Close stop". This is left for page 29.

## Page 14 — Stops & timeline, with the views row (13 Nov 2026)

**Why.** Standing approval D12: rulings 1–27 in `pages/14-stops-timeline/`, with the controller's page 14 rulings:
- the X20 card look with one help button;
- page 13's band unchanged;
- the exit glyph;
- X16 stacked rows;
- `DurationText` durations and short dates;
- one status word and tone;
- absence is not health;
- no model words.

Built by an implementer agent (commit c6372ba0).

**What changed.**
- **Views:** the "Show" select becomes a views row under the tab row, "Stop records · Stop timeline" (`?presentation=` as before, list default). The foot strip steps "Next: Stop timeline →", then "Next: Causes & Pareto →". "State timeline" is "Stop timeline" everywhere; the sidebar reads "Stop records and the stop timeline".
- **Band:** page 13's band for this page's scope. Units, window and dates on line 1; Schedule class on line 2 (Stop records only).
- **Carried filters:** one note "Not applied to this list: …" / "Not applied to the timeline: …" when products, shifts, crews or "Include micro-stops" (or a class on the timeline) arrive in the URL. They stay in the URL.
- **Stop records:**
  - The PLA report card with a screen-reader heading and one help dialog (what it shows; how the list fits the figures; columns, with the States sentence word for word; what it follows; where rows lead; micro-stops; missing rows; Declared plant on declared plants).
  - Stop-list columns: Start "29 Oct 09:30" · Duration (ongoing with the live glyph) · Unit · asset ("Asset" with one unit) · Schedule class (none with one class) · Reason ("Not coded" warning badge with Code for event writers; "Reviewed" beside a reviewed reason) · States (accounting chip, investigation, "Repeat incident", "View accounting" with the exit glyph) · Source.
  - No declared tonnes columns.
  - Stacked rows below 640 px.
  - "No stops recorded · No stop of these units overlaps this window."
  - Links "Open stop on …".
- **Stop timeline:**
  - The report card with a screen-reader heading, the legend on the head row and one help dialog.
  - Lanes in unit-name order with full names on hover; edge bars kept inside the row.
  - Bars named "HDPE Extruder 1 · 29 Oct 09:30 · 12 min · Unplanned · ELEC-TRIP · Electrical trip" ("Ongoing …", "Not coded").
  - "Timeline is incomplete: the 500 newest stops are drawn; …" with "Load more stops", and a dashed line where the drawing stops.
  - A time axis on production-day starts (at most 8 labels, 4 on phones; hours for windows up to 2 days) with faint grid lines.
  - "No stops recorded in this window."
- **Shared, opt-in:**
  - `Section` `titleHidden`;
  - `WarningNote` `action`;
  - downtime `ReportCard` `titleHidden` and `legend`;
  - `EventTable` `stopList` (stop-list columns in `stop-list-columns.tsx`, cells in `stop-list-cells.tsx`);
  - `EventStateCell` `stopList`.
- **Shared, not opt-in:**
  - short Start dates and the matching row and Code names on the Event Hub list and the Causes drill list;
  - the start link named by `aria-label`;
  - glyphs on the accounting chip (also the event page summary) and "Repeat incident";
  - "View accounting" with the exit glyph on list rows.
  - `EventListCard` is unchanged.

**Services updated.** Frontend only: no API, migration, config or script. **To run on deploy:** rebuild the frontend image at the end of the Downtime section (D7).

**Tests.**
- New suites, all red first:
  - `page14-stops` (14);
  - `state-timeline` (6);
  - `timeline-axis` (8);
  - `carried-filters` (4);
  - `stops-help` (6);
  - `stop-list-cells` (5);
  - `list-date` (5).
- `downtime-model` +4.
- Updated suites: `downtime-cleanup` (views row, card help) and `analysis-page-flows` (note).
- Results:
  - downtime-analysis 199/199;
  - event-hub 354/354;
  - analysis-navigation + event-hub parts 202/202;
  - pla-analytics + ux-kit green apart from the known three;
  - every folder importing `Section` green;
  - auth only the known ten.
- Typecheck 0; lint 0 problems on the changed files; token gate clean; build passes.
- e2e not run. `downtime-mqtt-journey.spec.ts:25` needs the new link names; `downtime-analysis-an01.spec.ts:142` and `operator-analytics-tasks.spec.ts:60` need `?presentation=timeline`.

**Screenshot check and UI review (controller, 13 Nov 2026, D15).**
- **Captured** on the :8071 preview:
  - HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin, reza, sara, leila, farid, neda and omid;
  - the timeline;
  - the Event Hub list;
  - the demo plant.
- **Result:** no sideways scroll. The review is in `ui-review/page-14.md`.
- **Fixes:** the not-yet-drawn timeline span is hatched "Not drawn yet" (§13 rule 11), and a one-control second band line joins line 1 (`d8a72ff4`).
- **Commit:** the fix-round agent stopped on an API error before committing, so the controller verified its finished change and committed it:
  - typecheck 0, lint 0, token gate clean;
  - downtime-analysis 205/205 and event-hub + analysis-navigation 394/394;
  - the load-sensitive `page13-overview`, oee-section and availability-captions suites pass alone.
- **Deferred to the Event Hub list page:** the production day as "2026-10-30" in Duration, and 3-decimal tonnes.

## Page 15 — Causes & Pareto, with the views row (13 Nov 2026)

**Why.** Standing approval D12: rulings 1–28 in `pages/15-causes-pareto/`, with the controller's page 15 rulings:
- the X20 card look with one help button;
- page 13's band unchanged;
- the exit glyph;
- X16 stacked rows;
- `DurationText` durations;
- one status word and tone;
- absence is not health;
- no model words.

Built by an implementer agent (commit 56297c60).

**What changed.**
- **Views:** "Rank by" becomes a views row "Lost production · Downtime reasons · Assets / bad actors" (`?analysis=` as before). A declared plant lists Downtime reasons first (its default) and Lost production last. Without `analysis` the page shows a skeleton until the accounting mode is known, and sends no loss-tree or reason request first. The foot strip steps through the views, then "Next: Trends & comparisons →".
- **Band:** page 13's band without a mode select. Lost production: units, window, dates, revision on one line. Downtime reasons and Assets: products, shifts, crews, class, micro-stops on line 2. "Export period summary" at the end on Assets (money roles).
- **Cards:** titles for screen readers only. One status badge without an ⓘ. One warning note (Lost production without the calendar clause). One help button per card (Lost production, Downtime reasons, Asset bad actors, Stops · <reason>). The three ⓘ texts are kept word for word in the help. Help names the ledger and its total, the micro-stop gap to Total downtime and the threshold source, allocation, and the filters each drill carries.
- **Downtime reasons:**
  - The level path stands in the title's place ("All reasons" as text at level 1).
  - The list becomes the shared table: Reason · Downtime (Stops) · Share · Cumulative · Start investigation (flat link). No "Σ"; " ›" on reasons with sub-reasons.
  - Reasons are named "CODE · Name" from the library; the axis shows the code.
  - The chart is unchanged (D4-C).
- **Stops list:** the report card with its visible title, figure, "Close list" and help. Page 14's stop-list table, stacked on phones, with Code on uncoded stops for event writers.
- **Lost production:**
  - A reason opens its stops in the Event Hub; "Not coded" opens To code; manual lines read "Manual line, no event".
  - Lost value names its view in the Amount heading.
  - "n smaller groups not listed; totals cover every group." when the 20-row limit cuts.
- **Assets:** names open their stops in the Event Hub (units, window, class), with the exit glyph. "No asset" reads "Stops with no asset: no list of their own". The table is stacked on phones.
- **Empty:** "No calculated period in this window." when nothing is calculated (also the Overview trend, one helper).
- **Shared, opt-in:**
  - downtime `ReportCard` `lead`;
  - `ReportMeta` `withInfo` (no ⓘ beside the badge on cards with help);
  - `downtimeViewsOf` / `causesViewsFor` in `page-modes.ts`;
  - `reasonStopsHref`, `assetStopsHref`, `lostProductionLink`;
  - `truncationText` (also PLA Top opportunities).
- **Shared, not opt-in:** `drillSelectionOf` labels with the library name; `noPeriodText` on the Overview trend (same words).

**Services updated.** Frontend only: no API, migration, config or script. **To run on deploy:** rebuild the frontend image at the end of the Downtime section (D7).

**Tests.**
- New suites, all red first:
  - `page15-causes` (28);
  - `page-modes` (4);
  - `empty-text` (2);
  - `report-card` (3);
  - `reason-help` (4);
  - `lost-production-help` (4);
  - `bad-actors-help` (2);
  - PLA `display` (1).
- Extended: `reason-drill` +3, `downtime-links` +3, `causes-page` +1.
- Updated suites: `downtime-cleanup`, `downtime-band`, `lost-production-pareto`, `analysis-page-flows`.
- Results:
  - downtime-analysis 260/260 in chunks;
  - analysis-navigation 40/40;
  - event-hub 354/354;
  - ux-kit 364/364 (one load timeout, passes alone);
  - pla-analytics: all green except the known pla-analytics-model ×3.

**Screenshot-check fixes (commit 815e8396).**
- F1: the Pareto tooltip names its figures — "Downtime 14 h 59 min" (Frequency "Stops 37") and "Cumulative share 94.6 %" — in the app's chart tooltip look, with no data keys and no " : " (`model/pareto-tooltip.ts`).
- F2: below 640 px the Pareto draws no value labels on its bars; the stacked reason table carries the figures.
- F3: on a declared plant (HDPE-TRAIN), Lost production lists the availability loss lines of the production loss events the OT system declares (121 t over three reasons in the window), not an empty card. The help's "Declared accounting", its row rule, its "What it shows" and its missing-data term say so. The empty text reads "No declared availability loss in this window. On this declared plant stops carry no lost production; Downtime reasons shows stopped time and stop count.", and "No calculated period in this window." when nothing is calculated.
- Tests:
  - new `pareto-tooltip` (3) and `pareto-chart` (3);
  - `lost-production-help` +2;
  - `page15-causes` +1 (declared lines) and the declared empty case extended;
  - `downtime-hygiene` B1 check moved to the new words.

**Screenshot check and UI review (controller, 13 Nov 2026, D15).**
- **Captured** on the :8071 preview:
  - HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin, reza, sara, leila, farid, neda and omid;
  - the three views;
  - the demo plant.
- **No sideways scroll.** The review is in `ui-review/page-15.md`.
- **Fix round `815e8396`:** tooltip words, no bar labels on phones, and the declared Lost production words. The help said "empty by construction" while HDPE-TRAIN lists 121 t; it now follows pla-sme.
- **Controller fixes:** sentence-case help titles (tests first). The downtime-sme skill's "empty by construction" corrected in `SKILL.md` (S9), `references/domain-model.md` and `references/page-checks.md`.
- **Open:** the declared drill question is recorded in `plans/DECISIONS.md`.

## Page 17 — Reliability (MTBF/MTTR), the last Downtime view (13 Nov 2026)

**Why.** Standing approval D12: rulings 1–25 in `pages/17-reliability/`, with the controller's page 17 rulings:
- the X20 card look with one help button;
- page 13's band unchanged;
- X16 stacked rows;
- `DurationText` durations;
- one status word and tone;
- absence is not health;
- no model words.

Built by an implementer agent (commit 89da924e) in the `redesign/p17` worktree.

**What changed.**
- **Card:** "Reliability" becomes the screen-reader heading "Reliability by unit" with one status badge ("Provisional" warning / "Approved" success; none under Approved only or while nothing is calculated) and one help dialog: what it shows; how MTBF, exposure and failures fit together (one row as shown: "HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min"); figures with the server's failure definition, the MTBF text (SMRP 3.5.1) and both repair notes word for word; why nothing drills yet (no list of failures); micro-stops and the threshold's source; missing figures with the server's MTTR note; the data basis. The five ⓘ are gone.
- **Note:** one "Totals are incomplete: …" note with the coverage, the calendar clause (while periods are missing), the periods no approved plan covers ("Plans ↗" for analysis roles) and the state data coverage.
- **Table:** Unit · MTBF · Failures · **Exposure** · Mean active repair time (MTTR) · Mean time to restore production. Every value right-aligned; a zero-failure MTBF reads "No failures in the window" alone; no drill, no total; stacked lines below 640 px.
- **Empty:** "No calculated period in this window." when nothing is calculated.
- **Carried filters:** one note "Not applied to these figures: … They cover every failure and all run time of the units and window." when products, shifts, crews, a schedule class or "Include micro-stops" arrive in the URL. They stay in the URL.
- **Foot strip:** the window once, no "Next" (last Downtime tab).
- **Shared, opt-in:** `SummaryNote` `calendarClause` (the Overview reads as before); a `reliability` view in `notAppliedKinds` / `notAppliedText`; a `noPeriodText` overload for a card without its own text.
- **Shared, removed:** the `DataCoverageNote` component (no caller left); `UNKNOWN_TIME_INFO` stays in `data-coverage-note.tsx`.

**Services updated.** Frontend only: no API, migration, config or script. **To run on deploy:** rebuild the frontend image now that the Downtime section is complete (D7).

**Tests.**
- New suites, all red first:
  - `page17-reliability` (17);
  - `reliability-help` (6);
  - `summary-note` (3).
- Extended: `carried-filters` +2, `empty-text` +1.
- Updated suites: `downtime-cleanup` (Reliability: one card help), `downtime-round3` (N5 through `SummaryNote`), `analysis-page-flows` (the carried note).
- Results:
  - downtime-analysis 288/288;
  - pla-analytics: known `pla-analytics-model` ×3 only;
  - analysis-navigation, event-hub and ux-kit pass, with the load-sensitive suites passing alone.

**Open.**
- B1: failure definition text (server).
- B2: failure list filter (owner).
- B3: MTTR reason when nothing was restored (server).
- O1: asset rows (owner).
- Page 13's summary help: drop "Reliability (MTBF/MTTR) shows MTBF by unit" (ruling 25).
- E2E: `downtime-analysis-an01.spec.ts:88`.

**Screenshot check and UI review (controller, 13 Nov 2026, D15).**
- **How it was built:** in its own worktree (`.claude/worktrees/p17`, branch `redesign/p17`) in parallel with page 16 (owner: "For page 16,17 we can use diff agents"). Cherry-picked onto `feat/forge-redesign` without conflict after page 15's fix round.
- **Gates:** typecheck 0; downtime-analysis model, components, page 17 and cleanup suites green.
- **Captured** on the :8071 preview: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin, reza, sara, leila, farid, neda and omid; the demo plant. No sideways scroll.
- **Review:** in `ui-review/page-17.md`.
- **Controller fixes:**
  - sentence-case help title;
  - page 13's calendar-MTBF help sentence (ruling 25);
  - downtime-sme invariant 7 (exposure in its own column).

## Page 16 — Trends & comparisons, with the views row (13 Nov 2026)

**Why.** Standing approval D12: rulings 1–25 in `pages/16-downtime-trends/`, with the controller's page 16 rulings:
- the X20 card look with one help button;
- page 13's band without a mode select;
- the exit glyph;
- X16 stacked rows;
- `DurationText` durations and short dates;
- one status word and tone;
- absence is not health;
- no model words.

Built by an implementer agent (commit f357a05f).

**What changed.**
- **Views:** the "Compare" select becomes a views row under the tab row, "Time trend · Crew comparison · Previous-period comparison" (`?comparison=` as before, Time trend default). The foot strip steps "Next: Crew comparison →", "Next: Previous-period comparison →", then "Next: Reliability (MTBF/MTTR) →".
- **Band:** page 13's band without the mode slot; no Downtime page keeps a mode select. "By day" on Time trend only; "Export period summary" at the far end on all three views (money roles).
- **Time trend:**
  - The report card with a screen-reader heading ("Downtime by day" / "Stops by day"), the status badge, "Duration · Frequency" and one help dialog. The help covers allocation, the micro-stop source, Frequency, the shared measure, why a bar opens nothing, what the class drills carry, and the gap and axis rules.
  - A class without a value draws no segment and reads "—" in the tooltip, never 0 (also the Overview's trend).
  - "No calculated period in this window." when nothing is calculated, with no badge.
- **Crew comparison:**
  - The report card with a screen-reader heading, the status badge (no ⓘ), "Duration · Frequency" and one help dialog (the old ⓘ word for word).
  - Crew names and "Unknown crew" open Causes & Pareto › Downtime reasons for that crew with every other filter kept. "No crew" reads "Periods without a crew rotation: no filter for them".
  - Caption "Downtime by crew" / "Stops by crew"; stacked rows below 640 px.
- **Previous-period comparison:**
  - One report card ("Previous-period comparison" for screen readers, was "Window comparison") with one help dialog that holds both windows' data basis.
  - Columns "Previous window · 13 Sep – 12 Oct 2026" and "This window". Each has its own badge (none without a calculation run), one note (coverage, periods without a plan, data coverage; no calendar or unclassified clause), and four tiles without ⓘ that open Stop records of that column's window ("Chosen dates" for the earlier one).
  - "No calculated period in this window." in place of four "—" tiles.
- **Shared, opt-in:**
  - `TrendPanel` `titleHidden` and `onMetric`;
  - `SummaryNote` `omit`;
  - `trendHelp` `onTrends`;
  - `crewReasonsHref`;
  - `trendPoints` / `tooltipValue`;
  - `MetricToggle` in its own file (Causes › Downtime reasons uses it unchanged).
- **Shared, not opt-in:**
  - the trend chart's no-zero tooltip and the trend help's missing-figure lines (Overview too);
  - the band's `mode` slot removed (all five pages);
  - `SnapshotBadge` without `withInfo`;
  - `previousWindow` named "Chosen dates";
  - a loading state instead of a false empty while the asked series loads (trend, crew).

**Services updated.** Frontend only: no API, migration, config or script. **To run on deploy:** rebuild the frontend image at the end of the Downtime section (D7), after page 17.

**Tests.**
- New suites, all red first:
  - `page16-trends` (13);
  - `window-column` (7);
  - `trend-rows` (4);
  - `crew-help` (2);
  - `comparison-help` (3).
- Extended: `trend-help` +3, `downtime-links` +1, `page-modes` +1, `downtime-model` +1.
- Updated suites:
  - `downtime-cleanup` (filter order, crew help button, one badge per column with a run);
  - `downtime-band` (no mode select);
  - `analysis-page-flows` (views row link).
- Results:
  - downtime-analysis 294/294;
  - event-hub 354/354;
  - analysis-navigation 40/40;
  - ux-kit 364/364;
  - pla-analytics green apart from the known three (`oee-section` and `availability-captions` pass alone).
- Typecheck 0; lint 0 errors on the changed files (one existing complexity warning, also on HEAD); token gate clean; build passes.
- e2e not run. `downtime-analysis-an01.spec.ts:111` and `personas/manager-6-analytics.spec.ts:100` need `/downtime/trends?comparison=crew`.

**Screenshot check and UI review (controller, 13 Nov 2026, D15).**
- **Built:** in its own worktree (`.claude/worktrees/p16`, branch `redesign/p16`), in parallel with page 17. Cherry-picked onto `feat/forge-redesign` after pages 15 and 17. The one conflict (`components/summary-note.tsx`) was resolved by keeping both opt-ins: page 17's `calendarClause` and page 16's `omit`. `omit` wins over the caller's own clause.
- **Gates:** typecheck 0. downtime-analysis (in chunks), event-hub and analysis-navigation green.
- **Captured** on the :8071 preview:
  - HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin, reza, sara, leila, farid, neda and omid;
  - the three views;
  - Overview and Causes after the merge;
  - the demo plant.
- **Result:** no sideways scroll and no fix needed. The review is in `ui-review/page-16.md`.
- **Open:** deleting the now unused `analysis-mode-select.tsx` and `FigureTile` `info` (owner's go).

## Downtime section complete — frontend image rebuilt (13 Nov 2026)

Pages 13–17 are built, reviewed (D15) and committed. Pages 16 and 17 were built in parallel by separate agents in their own worktrees (owner, 13 Nov 2026) and cherry-picked onto `feat/forge-redesign`.

- **Image rebuilt (D7, end of the section):** `docker compose build frontend && docker compose up -d --no-deps --force-recreate frontend`. The container is healthy on :8070.
- **Checked on :8070:** Downtime Overview and Reliability render the new look. A first shot of the Overview trend caught the bar animation before it drew; a retake after 3 s shows the bars.
- **Open for the owner:**
  - removal of the p16 / p17 worktrees and the two locked agent worktrees;
  - deletion of the unused `analysis-mode-select.tsx` and `FigureTile` `info`;
  - the declared Lost production drill (`plans/DECISIONS.md`);
  - the e2e spec updates listed per page above (run with the owner's go).

**Owner decision built (13 Nov 2026).** Causes › Lost production on a declared plant: a reason row opens the production loss events of that reason, and "Not coded" opens the uncoded ones. These are where the row's tonnes come from. Computed plants keep opening the stops. Built test-first by the controller: `downtime-links.test.ts` +1, `lost-production-help.test.ts` +1. Page 15 suite and lost-production tests green; typecheck 0.

## Page 18 — RCA analysis list, with the shared tab look and the R-1 tones (13 Nov 2026)

**Why.** Owner approval D20 (13 Nov 2026): Asks 1–4 (Recommended answers) and rulings 1–25 in `pages/18-rca-list/`, with the controller's cross-page rulings C-1 (eyebrow "Asset reliability"), C-2 (one tab look from page 10's tab row) and R-1 (Closure review warning, priority neutral, "Not set"). Built by an implementer agent (commit 4ae7f4fd).

**What changed.**
- **Header and tabs:** eyebrow "Asset reliability" + "RCA analysis" (sentence case: sidebar, h1, tab title, back links). Investigations · Actions · Recommended become a tab row of links in page 10's look (same `?tab=` values and test ids, Back works, one row that scrolls on a phone); Actions opens at its defaults.
- **Bands:** Investigations has two lines (the title search with New investigation at the far end; Status · Priority · Target date · Open or closed named by their options, then the cause chip; below 640 px the second line is one "Filters" button). Actions has one line (Unit, Status, Mine, Overdue). Recommended has the unit, now kept in the URL (`unitId`). New investigation sits at the far end of every band for writers, with the Read-only hint for viewers.
- **Cards:** one titleless framed card per tab with one help button (the old ⓘ texts word for word, then counts, columns, filters, where rows lead and who decides). The count chips move into the Investigations card head ("All: 2"), with tone and glyph, still filtering.
- **Rows:** status badges with tone, glyph and word; priority one neutral badge, empty "Not set"; "3/5 done" opens the investigation's actions with an amber "1 overdue" badge; short plant dates with the year only outside this plant year; action rows open their investigation's actions; one action tone map (open neutral); the Recommended button column is "Decide" for screen readers and left out for readers. Stacked rows below 640 px on every table.
- **States:** "No investigations yet." without filters; the old text and Clear filters with filters; errors keep Retry.
- **Foot strips:** "Next: Actions →", "Next: Recommended →".
- **Operator (omid):** eyebrow + "My RCA actions", the status in a band, one card with its help (the description moved there), no Owner column.
- **Shared, not opt-in:**
  - R-1 tone maps: Tasks priority and the investigation header's priority are neutral; Closure review is amber in the header, workflow panel and list;
  - the action queue table: tone, glyph, stacked rows and row click, also in My work's RCA actions list;
  - the page name.
- **Shared, opt-in or additive:**
  - `tabLinkClass` / `TAB_ROW_CLASSES` (page 10's row reads them unchanged);
  - `withYearOutside` beside `listDateTime`;
  - `useRcaFormat` `shortDay` / `shortDateTime`;
  - `ActionQueueTable` / `MyRcaActionsList` `showOwner`;
  - `priorityLabel` (also the existing-investigation search).

**Services updated.** Frontend only (no API, migration, config or script). **To run on deploy.** Rebuild the frontend image at the end of the RCA section (D7).

**Tests.**
- New suites: `page18-rca-list` (19), `page18-rca-tabs` (13), `list-band-summary` (6), `list-help` (5), `rca-labels` (2), `use-rca-format` (5), `tab-link-class` (3).
- Extended: `list-date` +2, `rca-u3-model` +1, `labels` +1.
- Updated: `rca-list-cleanup`, `rca-u2b-components`, `rca-u3-flows`, `rca-retest-round3`, `rca-marun-fixes`, `cause-code-filter`, `page-names`, `setup-page-names`, `app-sidebar`, `navigation-items`, `status-badge`.
- Results:
  - rca green in chunks;
  - ux-kit 368/368;
  - event-hub 356/356;
  - downtime-analysis 334/334;
  - plan-dashboard green apart from the load-sensitive `page10-ui-review-cards`, which passes alone;
  - known failures unchanged (navigation-items ×9, page-names ×1).
- Typecheck 0. Lint 0 errors and no warnings on the changed files. Token gate clean.
- e2e not run. `admin-05-legacy-screens-flags.spec.ts:120` and `reliability-refusals.spec.ts:68` name the page "RCA Analysis" (case-insensitive match; update the text).

## Page 24 — Knowledge base (`/rca-knowledge-base`) · 13 Nov 2026 · commit 6874a278 on redesign/rca-kb, cherry-picked as 7828a9d1

Owner answers (D20): A1 (a) Lesson column + CSV column; A2 (a) asset filter; A3 (a) operators read the knowledge base.

- Header: eyebrow "Asset reliability" + "Knowledge base"; Export CSV at the band's far end, its note and error on the band's last line.
- Views row "Entries · From other plants" (`?view=shared`); foot strip "Next: From other plants →" on Entries.
- Band (two lines, phone sheet): search · Unit · Asset │ Reason code · State, fixed widths, no visible labels.
- One framed card per view with one help button; the two ⓘ texts moved word for word into the help.
- List: Lesson badge column; Record quality plain "90 / 100"; Published info / Unpublished neutral; Closed "18 Oct 2026"; Unit column hidden while one unit is chosen; stacked rows below 640 px; empty text by cause; a row carries the filters to the entry.
- From other plants: divided list, lesson badge from the shared map (caution warning).
- Shared: `RCA_LESSON_STATUS_TONES`, `KNOWLEDGE_PUBLISH_TONES`, `LessonStatusBadge`, `PublicationBadge`; `QualityBadge` neutral (also Similar past investigations, pages 20 and 30); Knowledge base menu and routes on `canViewOperations`.
- Tests: page24-knowledge-base (14), knowledge-filters, knowledge-help, knowledge-tones, route-gates (A3).

## Page 25 — Knowledge entry (`/rca-knowledge-base/:entryId`) · 13 Nov 2026 · commit dda82c89 on redesign/rca-kb, cherry-picked as 8d9db5e2

Owner answers (D20): B1 (a) entry field and steppers; B2 (a) who closed, published and shared, and when; B3 (a) the actions count opens the investigation's actions; page 24 A3 (a) operators read and vote.

- Header: eyebrow "Asset reliability" + "Knowledge entry"; no breadcrumb; tab "<title> · Knowledge entry".
- Band: entry field (100 newest of the list it was opened from) + newer / older steppers through that list; exits "Source investigation ↗" and "Knowledge base ↗" (filters kept); renders while loading; 404 → not-found notice without Retry.
- Two columns from 1024 px: Lesson (lesson badge, facts, problem, root cause, recommendations) | Publication, Record quality, Was this helpful?.
- Facts name every absence; Closed "18 Oct 2026 by Maryam", "Written" only on another day; "2 done of 2" opens the actions.
- Publication: state beside action, published by whom and when, shared day; Share on a draft says why; Unpublish says it stops sharing; who may act for the rest.
- Record quality: plain score, factors always listed, help with each rule and the entry's sum. Chosen vote in the selected look.
- Shared: ObjectSearchSelect widthClass in single mode (opt-in).
- Tests: page25-knowledge-entry (14), entry-nav, entry-help, object-search-select (+1); e2e J5b locators updated (not run).

## Shared — one tab look app-wide, and controller follow-ups to pages 18, 24 and 25 (13 Nov 2026)

**Why.** The page 18 build took page 10's underline tab row for `tabLinkClass`; design system §13 rule 7 and page 18's `build-tasks.md` ask for the selected surface with primary text (UI review 18.1).

- **`c3de820d`:** `tabLinkClass` and `TAB_ROW_CLASSES` in `src/features/ux-kit/page-layout/tab-link-class.ts` now give the PLA / Downtime pill look: the current tab is `surface.selected` with `action.primary` text and semibold; others are muted and darken on hover; one row that scrolls sideways on a phone under a bottom rule. One change serves pages 10, 18 and 19. Test: `tab-link-class.test.ts`.
- **Words:** "RCA Analysis" → "RCA analysis" in `docs/GLOSSARY.md`, the rca-sme skill (`SKILL.md` vocabulary, `references/page-checks.md` §18) and two e2e specs (`admin-05-legacy-screens-flags.spec.ts:120`, `reliability-refusals.spec.ts:68`). The e2e run waits for the owner's go.
- **UI reviews:** `ui-review/page-18.md`, `page-24.md`, `page-25.md`. Open from them:
  - 18.4: page 19 finishes R-1 (case header "Medium", event-diagram severity);
  - 24.1 (fixed here): with no matching entry, Export CSV writes no file and the band says "No entry matches these filters, so there is nothing to export." (`use-knowledge-export.ts`; test page24-knowledge-base "UI review 24.1");
  - 24.3: drafts for every member (owner);
  - 24.5 and 25.1: backend items.

## Page 21 — Bad actors (`/reliability/bad-actors`), 13 Nov 2026 (commit 4e13cff3 on redesign/rca-analysis, cherry-picked as 42ce3699; screenshot-check fixes 3f6ea035)
- Shared 21–23 frame (`src/features/rca/reliability/`): eyebrow "Asset reliability", tab row "Bad actors · Recurring causes · Cause portfolio" (`RELIABILITY_PAGES`, no filter carried), `ReliabilityBand` (PageBand "Reliability scope", phone summary), `ReliabilityFootStrip` (scope + "Next: …", none after Cause portfolio), `UnitSearchField` + `useUnitOptions`, `RankToggle`.
- Band: review month; "By asset / By asset and failure mode" and "Top 5 / 10 / 20" on line 2; labels for screen readers.
- Card: "Top bad actors" for screen readers, rank toggle in the head ("Incidents", Ask 21-1), one help (old ⓘ word for word + view source, declared cause event, page 15 difference, why quantity and value open nothing); no ⓘ, no count pill.
- Warning note "Totals are incomplete: …" (no second colon) above the table and the empty text.
- Table: unit and currency in the headings, bare figures; "CODE · Name" with exit glyph; trigger status badges from `BAD_ACTOR_TRIGGER_TONES` (Triggered / Over the limit warning, Below the limit / Trigger off neutral; was red) with "Fired <date>"; own Investigation column (chip links to RCA analysis › Recommended, Ask 21-2; Start investigation flat); stacked rows below 640 px.
- Window once in the foot strip, short plant form.
- Shared, opt-in: `EventRcaChip recommendedHref`; `ObjectSearchSelect widthClass` in single mode; `status-tones.ts` one map.
- Page 15 (Ask S2): view "Assets", hidden title "Downtime by asset", help "About downtime by asset" with one line on how it differs from Bad actors.
- Open: trigger data check on HDPE-TRAIN (read-only query), dismissed recommendations still read "Triggered" (backend), basis sentence "cause stop", `waitingPeriods`.

## Page 22 — Recurring causes (`/reliability/causes`), 13 Nov 2026 (commit 96e8cb29 on redesign/rca-analysis, cherry-picked as e23d784e)
- Page 21's frame: eyebrow "Asset reliability", tab row, foot strip "All investigations to date · Next: Cause portfolio →".
- Band (one line): Units search field ("All units") and "All cause kinds / Root / Direct / Contributing causes"; labels for screen readers; phone summary.
- Card: "Top recurring causes" for screen readers; rank toggle "Investigations · Approved loss" (money roles only; none without money); one help (old ⓘ word for word, rows never added, what the approved-loss ranking re-orders, codeless investigations not ranked, the drill carries the code only, other rankings, data basis); no ⓘ, no count pill.
- Table: # · Cause ("CODE · Name", Retired now neutral) · Investigations (count = link with exit glyph) · Causes recorded · Approved loss (USD) bare; Code and "Investigations list" columns folded in; stacked rows below 640 px; no total.
- No shared component changed.

## Page 23 — Cause portfolio (`/reliability/portfolio`), 13 Nov 2026 (commit 8a7b73b0 on redesign/rca-analysis, cherry-picked as 3509a698; screenshot-check fixes 3f6ea035, 90cd5f33, 7f7efe7e, e18fb801)
- Page 21's frame: eyebrow "Asset reliability", tab row, foot strip "Investigations opened <short plant dates>" (no Next: last tab).
- Band (one line): Units search field, "Last 30/90/180/365 days", "Root/Direct/Contributing causes"; labels for screen readers; phone summary.
- Card: title for screen readers; one help (report note word for word first, rows never added, actions and verdicts count actions, realised difference with "Positive = fewer …", what each drill carries, Recurring causes, data basis); no ⓘ, no count pill (also after the last page).
- Table: # · Cause ("CODE · Name", Retired neutral; "No root-cause code" by kind) · Investigations (count = link with exit glyph; status counts open that status, Ask 23-1; newest investigations in a closed disclosure) · Approved loss (USD) · Actions ("2 actions", counts, warning badge "1 overdue") · Effectiveness (Effective / Not effective / Not enough evidence yet / Not verified yet) · Claimed avoided (USD, "No claim") · Realised difference (sign kept, durations, "· 1 investigation"); "Investigations list" column folded in; stacked rows below 640 px.
- Shared: `plantDaysText` (rca/reliability/window-text.ts), also used by Bad actors.

## Page 26 — Work-order operations, with the band and one card (13 Nov 2026; commit 6a3b6e55 on redesign/rca-wo, cherry-picked as 702e0ff1)

**Why.** Owner approval D20 (13 Nov 2026) of the RCA section: rulings 1–24 in `pages/26-work-order-operations/`, Ask 26.1 (the CMMS description as a muted second line, also on the stop's Repair tab) and Ask 26.2 (oldest first stays, the help says so), with the controller's cross-page rulings:
- C-1 eyebrow "Asset reliability";
- the X20 card look with one help button;
- the object band with the exit glyph;
- X16 stacked rows;
- `DurationText` durations and short dates;
- absence is not health;
- no "server" or code words.

Built by an implementer agent in worktree `rca-wo` (commit 6a3b6e55).

**What changed.**
- **Header:** eyebrow "Asset reliability" and "Work-order operations", no breadcrumb; tab "Asset reliability · Work-order operations". The refusal page (sara, leila, neda, omid) has the eyebrow too.
- **Band "Operations scope":** the asset search field, unlabelled, named by its options ("Every asset" / "CODE — Name"); from a stop's Repair tab "Operations of one stop ↗" and "Show every stop". `assetId` / `eventId` and the request unchanged.
- **Cards:** "Operations" and "Import the CMMS export" as report cards, one help each.
  - "About work-order operations": today's definition word for word, oldest first, the columns, where the operations count (Mean active repair time (MTTR) vs Mean time to restore production), the filters, the missing-value words.
  - "About the CMMS import": the matching rule in words, Check and Import, the times, the recalculation after an import.
  - The two ⓘ go.
- **Table:**
  - "Work order" with the numbers in mono and the CMMS description under them (Ask 26.1);
  - "17 Oct 08:10" (year only outside the plant year);
  - Waiting "45 min · Permit to work" with exact seconds on hover;
  - Stop "Open ↗" (named "Open the stop");
  - "Not linked" muted;
  - stacked rows below 640 px;
  - the server's order (oldest first, Ask 26.2).
- **Empty:** by reader and filter: stop, asset, writer, reader. A failed request shows the error and Retry only.
- **Import:** "Paste the rows first." on Check and Import while the box is empty; "Importing…" while it runs; refusal "The import was refused; nothing was stored".
- **Shared, opt-in:** `MasterDataLayout` / `MasterDataGate` `eyebrow`; `WorkOrderTable` `writer`; the route's `gateEyebrow`.
- **Shared, not opt-in:**
  - `WorkOrderTable` cells, phone rows and empty text also on each stop's Repair tab (page 30), which keeps its own facts, ⓘ and link;
  - `RowsImportPanel` words and disabled reason (only caller: this page).

**Services updated.** Frontend only: no API, migration, config or script. **To run on deploy:** rebuild the frontend image at the end of the RCA section.

**Tests.**
- New suites, all red first:
  - `page26-work-orders` (19);
  - `work-order-empty` (1);
  - `work-order-help` (2);
  - `master-data-layout` (4);
  - `rows-import-panel` (3).
- Extended: `route-gates` +1.
- Updated: `work-orders-page` (help button names).
- Results:
  - master-data 216/216 (with setup-pages-redirect);
  - app/routes, event-detail-tabs, reliability-queries, ux-kit band / data-table / page-layout 125/125.

**Left for later.** Newest first and a time window (backend sort option); naming the stop; who may read the page; the Repair tab's own help (page 30); clean-up of `work-order-card.tsx` and `work-order-filters.tsx` after the RCA section (owner's go).

## Page 27 — Tasks (`/tasks`) — built 13 Nov 2026 (commit 625ac025 on redesign/rca-tasks, cherry-picked as 030c5c72; controller fix 5ac55ccc)

- Header: eyebrow "Asset reliability" + "Tasks"; "New task" moves to the "Task list" card head (writers).
- Band "Tasks scope" above both cards: Search tasks, Status, Priority named by their options, My tasks, Overdue only; one summary button below 640 px.
- "Task counts": six shared KPI tiles (Cancelled added, 27.3), each "List ↓" sets the list's Status or Overdue only and scrolls to it, the tile in force marked (27.2).
- One help per card: "About task counts" (the former ⓘ sentence word for word, how the counts fit, data basis with the as-of time), "About the task list" (columns, completing never completes the action, who can change tasks).
- Rows: status glyphs, neutral priority (R-1 from page 18, 27.1), short due day + warning "Overdue" badge, full description on hover, investigation links with ↗, stacked rows with "Mark complete" below 640 px.
- Empty list by cause; rows open the task with `?back=` the list's address.
- 27.4: new tasks from an RCA recommendation no longer copy "Estimated cost"; stored tasks unchanged.
- Shared: `taskColumns` options object + stacked rows (My work › Tasks, page 36, follows); `KpiDrill.name` opt-in; `LinkedTo` / `linkTargetOf` / `CompleteButton` in their own files.

## Page 28 — Task form (`/tasks/new`, `/tasks/:taskId`) — built 13 Nov 2026 (commit 87132293 on redesign/rca-tasks, cherry-picked as 6c35f31c)

- Header: eyebrow "Asset reliability" + "New task" / the task's title; no breadcrumb, description, link or actions.
- One framed card "Details" with one help ("About tasks"); titled parts Task · Assignment and status · Linked record (shared FormPart, plant-format DateInput); every field, default, check and payload unchanged.
- Card head: "Assigned by … · created 7 Nov 09:12" (+ "· completed …", 28.2), the warning "Overdue" badge (28.2), Mark complete (disabled with "Save or cancel your changes first." while edits are unsaved), Read-only hint.
- The link once ("Investigation ↗" / "Investigation action ↗") with Remove link.
- Refusals inline above the buttons in the form's words; the Assignee trigger marked invalid and described; "Creating…" / "Saving…".
- Cancel, Delete and Save-with-nothing-changed return to the opener (`?back=` under /tasks, /my-queue, /rca); a created task keeps it; read-only roles get "Back to tasks"; a viewer at /tasks/new gets the refusal.
- The shared unsaved-changes guard (28.1).
- Shared: the investigation's "Task: <status>" link and "Open the task" hand `?back=` (page 19).

## Page 19 — Investigation workspace, phase A (shell) — 13 Nov 2026, commit 6c70394a
- **Header:** eyebrow "Asset reliability" (C-1) and "Investigation"; the browser tab reads "<title> · Investigation". The breadcrumb, h1 title and meta row are gone.
- **Band:**
  - the investigation selector first: server search `GET /v2/rcas?q=`, 20 newest, options "title · status", keeps the tab and the list query;
  - at the far end: Export PDF (money roles), Export ▾, and "RCA analysis ↗" back to the list with its query;
  - below 640 px it folds into one button and a sheet.
- **Case strip:**
  - pinned from 640 px: status with tone and glyph (Closure review warning), neutral priority ("Priority not set"), unit, trigger stop, approved loss linked to `#outcome` (tonnes only for operators);
  - lock chip: "Closed: read only · Go to workflow" for writers, "Read only" with its reason for readers. The closed banner is gone.
- **Tabs and foot strip:** six tabs in the shared `tabLinkClass` look (labels, paths and test ids kept; the definition marks Overview). The foot strip shows the set dates and "Next: <tab> →".
- **Notes:** the kept-draft note and the re-evaluate notice are warning notes under the strip (the re-evaluate one on Overview only).
- **Delete:** moved to the Definition card.
- **Cards:** every RCA case card is `Section framed` with one help button. The old ⓘ text becomes the help's "What it shows" part until each phase writes its help.
- **Tones and words:**
  - verdict, verification and evidence-request tone maps;
  - absence words (Not set, Not recorded, No request, Not verified, Not named, Not stated);
  - trace texts for loss lines and occurrences;
  - event-diagram severity neutral (R-1).
- **Shared parts:**
  - `ObjectSearchSelect` gains opt-in `onQueryChange`;
  - `WarningNote` gains opt-in `as="div"`;
  - `useRcaFormat` gains `shortSpan`;
  - page 18's list rows pass the list query to the workspace.
- **Adapted:**
  - no `SectionTabs` (C-2 uses `tabLinkClass`);
  - `useRcaFormat` long forms left as they are (opt-in rule);
  - selector without "more on scroll".

## Page 19 — Investigation workspace, phase B (Overview and definition) — 13 Nov 2026, commit 2d24552a on redesign/rca-ws-bg, cherry-picked as d2054689; follow-up 41a9ee1c
- **Progress:**
  - a neutral "Guide" badge (Ask 6 A);
  - each step shows its count fact; the five step rules move word for word into the help;
  - the Closed stage reads reached ✓ and stays the current step.
- **Workflow:**
  - no Status line;
  - ordered by state (open: verdict → blockers → advice → moves; closure review: request → frozen verdict → residual risk → who decides; closed: result → Reopen or who may reopen); rules last;
  - dates in the short plant form ("Maryam · 18 Oct 18:11");
  - the verdict as a status badge with glyph.
- **Moves:**
  - every disabled move says why beside it (`moveBlockedReason`, `aria-describedby`);
  - reason and residual risk explained by hints under the fields, never red before a submit;
  - non-deciders read "Reopening needs an independent manager approver and a reason."
- **Cards:** real helps on Progress, Definition, Workflow and Team; no field ⓘ left.
- **Definition sub-page:**
  - titled parts "Investigation", "Problem and charter", "Root cause" with hints;
  - read view in the same parts, short target day, priority "Not set";
  - draft notes as warning / info notes.
- **Adapted:**
  - the "who · when" separator follows the coordinator (" · ");
  - the read view says "Not set" (Ask 4);
  - the Actions step rule names the at-least-one condition the code applies.

## Page 19 — Investigation workspace, phase G (History) — 13 Nov 2026, commit c8f37f9b on redesign/rca-ws-bg, cherry-picked as 7ce1d0e2
- **Dates:** short plant form ("19 Oct 18:44").
- **Words:**
  - "Changed:" names repaired records in words (Actions, 5-Why, Knowledge entry, Fishbone, FMEA, Fault tree, Links, …);
  - `postAction` reads "Effectiveness result".
- **Help:** one help: What it shows · How a change reads · Data repairs.
- **Phones:** below 640 px each entry stacks: "when · by", then the change; every fact is kept.
- **Kept:** columns, test ids and the "Page 1 of 3" pager unchanged.
- **Adapted:** the words live in the field map that "Changed:" reads (not the entity map named in build-tasks).

## Page 19 — Investigation workspace, phase C (Evidence) — 13 Nov 2026, commit 23295cf3 on redesign/rca-ws-cf, cherry-picked as eb9543e1
- **List:** help "About evidence"; no count; the search is named by its placeholder and sits on the type-counts line; type counts in sentence case with "Not recorded n" for items without a type; request status as a status badge with glyph (Pending warning, Done success) or "No request"; Type "Not recorded"; Verified "Verified" / "Not verified"; short due days with the Overdue warning; one stacked column below 640 px.
- **Item:** help "About this evidence item" on the item card only; Files without a count; short dates; "Verified by Farid, 18 Oct 18:00"; request status badge.
- **Form:** titled parts Details · Time series (PI historian) · Classification · Evidence request · Files; the old ⓘ notes as part hints; "Request due"; the verified hint; a disabled Save says why.
- **Words:** `verifiedText` has one copy (`model/absence-words`); the old "Yes" / "No" one is gone.
- **Adapted:** `h-9` controls kept (shared RCA form controls, 40 px at Close); wide fields wrapped locally; kit search box instead of the shared labelled `SearchField`.

## Page 19 — Investigation workspace, phase F (Links & outcome) — 13 Nov 2026, commit b54fe098 on redesign/rca-ws-cf, cherry-picked as bd0bba80
- **Links:**
  - help "About links";
  - each row names its target from the stored package and opens it: a stop, a loss line with "Cause stop ↗" or "No cause stop: a period line", an occurrence with "First stop ↗", a work order by number;
  - short times; "Show package" / "Hide package" under "Evidence package · <target>";
  - one stacked column below 640 px.
- **Add a link:** its own card for writers on an open investigation, parts "What to link" · "Find it"; the closed note stays in Links; the pickers stack below 640 px and read short dates.
- **Outcome:**
  - anchored at `#outcome`, scrolled to from the strip's "Approved loss";
  - three columns divided by rules (two without money); currency once;
  - the basis sentence and the server note in "About the outcome";
  - realised rows in words (no minus) with durations for downtime and the verdict badge.
- **Shared:** `ApprovedImpact` says the currency once everywhere (also the link package and the event page's package) and gains opt-in `basisInHelp`; `model/case-trace` gains `linkTargetText`.
- **Not built:** the investigation → knowledge entry link, because the API has no per-case read (backend follow-up).

## Page 19 — Investigation workspace, phase D1 (analysis index, Causes, tool frame) — 13 Nov 2026, commit e03de3de on redesign/rca-ws-d, cherry-picked as 5727d850
- **Analysis methods:** framed card with one help (what the methods are for, the consequence-class minimum, hints never block a save); "Case definition" → "Definition"; logic-tree tile "Causes by category, with their evidence; a person confirms each one."
- **Causes:** framed card with help (kinds, codes, two root-cause places, lock, not verified); "Locked" neutral badge with its reason on hover and focus from Closure review; evidence names open their evidence items; "No supporting evidence linked"; "Retired" neutral.
- **Tool frame:** "‹ All methods" above the card; one help per method (`tool-help.ts`: description, completeness hints, policy rules — 5-Why depth and refused phrases from the policy, FMEA scoring from the saved record, fault-tree basis and no cut sets); the save state in the card head ("Unsaved changes" / "Saved · Last saved 18 Oct 17:59"), the foot keeps the button.
- **Shared:** `SaveBar` reports to an opt-in `ToolHeadContext`; without one it is unchanged.
- **Adapted:** the bar does not repeat "Last saved" when the head shows it; "Cause codes" help part added.

## Page 19 — Investigation workspace, phase D2 (the nine analysis tools) — 13 Nov 2026, commit 100374de on redesign/rca-ws-d, cherry-picked as 235be4e2
- **Dialogs:** no ⓘ in a dialog title; what the dialog is for is one line under it (node, event, connection); fishbone "Add cause · <category>" with the example as the field hint.
- **5-Why:** titled parts Problem · Why steps (neutral depth badge) · Root cause · Checklist ("Guide"); "Ask another why" says why it is disabled.
- **Fishbone:** no count pills; "Primary" neutral.
- **Logic tree (Ask 3):** "Cause (not verified)" neutral, "Confirmed root cause" / "Verified" success with glyph; counts "n cause nodes (n confirmed)"; node dialog line.
- **Fault tree:** "Top event probability: …" as one fact; basis and no cut sets in the help.
- **FMEA:** no "server"; "Needs action" warning badge; shared header look; stacked labelled rows below 640 px.
- **Event diagram and timeline (R-1):** one neutral severity badge for every level; short dates; timeline classification badges neutral.
- **Shared:** `ToolPart` (titled part of a method); `ToolDialog` `info` → `description`; `treeCounts` counts cause nodes and confirmed ones.

## Page 19 — Investigation workspace, phase E (Recommendations & actions) — 13 Nov 2026, commit 4306abab on redesign/rca-ws-e, cherry-picked as 96b56651; controller fix fa1656ea
- **Recommendations:**
  - no count, one help (statuses, closure rule, tasks are not actions, Est. cost without a currency);
  - search, Status and Priority on one line without visible labels;
  - "Create investigation task", "Add recommendation", "Tasks ↗";
  - status badges with glyphs, absence in words, short days, stacked rows below 640 px.
- **Actions:**
  - no count, one help (separation of duties, owners, verification, thresholds, verdict, realised difference, correction);
  - head line title · status · verification · Verify now · Edit;
  - read-only status as a badge;
  - verification and verdict badges with tones and glyphs;
  - "Not named" / "Not stated";
  - the task-completed hint as a warning note.
- **Evidence & effectiveness:** parts Completion · Baseline · Verdict · Realized; durations through `DurationText`; the realised difference in words ("0.01 fewer recurrences than expected").
- **Forms:**
  - add / edit action in parts Action · Verification plan · Claim;
  - the recommendation form in parts Recommendation · Plan with "Due";
  - 40 px controls; ⓘ become hints;
  - every disabled button says why; the verifier who owns the action gets the danger border.
- **Anchors:**
  - `#action-<id>` on each action and `#rca-actions` on the card;
  - the action queue and My work rows open the action;
  - the list's "3/5 done" opens the Actions card.
- **Shared:** `OwnerSelect` gains opt-in `selectClass` and `error`; `ActionStatusBadge` moves to its own file.

## Page 20 — New investigation, with the event band and the inspector column (13 Nov 2026; commit bc2c8b9d on redesign/rca-new, cherry-picked as 068c406e)

**Why.** Owner approval D20 (Recommended answers): Asks 1 and 2 and rulings 1–20 in `pages/20-new-investigation/`, with the controller's RCA rulings:
- C-1 eyebrow "Asset reliability";
- C-2 reuse of page 24's neutral `QualityBadge` and `LessonStatusBadge`;
- the X20 card look with one help button;
- titled form parts with 40 px controls and the unsaved-changes guard;
- short plant dates; absence words; a disabled control says why.

Built by an implementer agent (commit bc2c8b9d).

**What changed.**
- **Header:** eyebrow "Asset reliability" + "New investigation" / "Investigate an event"; no breadcrumb, description or back link. The three sentences are in the Investigation help.
- **Event band:** the event once — "Stop · 17 Oct 08:00–10:45" in a read-only field, then unit · asset · duration; labelled skeleton; "Not available" on failure. Every word follows the event's kind ("Production loss being investigated", "Production loss on …"). Stored prefills keep the year.
- **Investigation card:** one framed card with "About new investigations"; parts Problem · Scope · Starting point (optional); event mode adds New or existing · Find the investigation · Link note (optional) ("Why this link"). Ask 1: optional Consequence class in Scope, default "Not classified". "Creating…" / "Linking…". Template disabled with "No active template in this plant." when none is active.
- **Columns:** from 1280 px the form on the left; Evidence package and Similar past investigations (Ask 2: open, loaded with the page) in a 24 rem column on the right; one column below.
- **Evidence package:** framed card; the description in its help with the frozen-at-link-time note, the recurrence rule, money roles and where the approved lines are. Trend window in the short span.
- **Similar past investigations:** framed card, title once, page 24's neutral record-quality and lesson badges, "No similar past investigation found.", help says rule-based, not AI.
- **Existing search:** closed investigations listed but disabled ("— reopen it before linking"); Same asset / Same reason say why when disabled; the chosen row takes the selected look; "Not set" for an empty priority.
- **Way back:** Cancel returns to the opener (back one step inside the app, else the event page or the list), asking first when something was typed. No access: a band holding only "RCA analysis ↗" / "Back to the event ↗".
- **Shared, opt-in:** `SimilarKnowledgePanel` `headingHidden`, `emptyText`, `showLesson` (the event page's panel unchanged).
- **Shared, not opt-in:** `EvidenceView`'s trend window in the short plant span (page 19 Links & outcome too).

**Services updated.** Frontend only: no API, migration, config or script. The create body already carried `consequenceClass`. **To run on deploy:** rebuild the frontend image at the end of the RCA section.

**Tests.**
- New suites, all red first: `page20-new-investigation` (11), `page20-event-mode` (13), `use-leave-target` (3), `new-case-help` (8), `event-case-prefill` (4).
- Extended: `rca-knowledge` +1 (opt-ins; default heading kept).
- Updated: `rca-ux-model` (prefill shape, stored dates), `rca-ux-flows` F-2 (band, reason in the package, Cancel a button).
- Results: rca 514 tests in five chunks, all green except `actions-pages-redesign` ×2 under load (11/11 alone); rca-knowledge 60/60.

## Page 19 and 20 — controller follow-ups at close (13 Nov 2026)

- **`e18fb801`:** foot strip "Opened 18 Oct · …"; the cause portfolio's "2 actions" on one line.
- **`7f7efe7e`:** one realized-difference rule (`rca/model/realized-difference.ts`, `RealizedFigure`) for the portfolio, the Outcome card and the action row.
- **`fa1656ea`:** a recommendation without a priority keeps none, and "Not set" is offered (the server accepts null).
- **`44192f14`:** 40 px controls on every workspace form (`form-controls.tsx`; the evidence date entries drop `compact`); the unused `FieldGroup` removed; every card help under the eyebrow "Investigation"; e2e "Show package".
- **`e32499a0`:** the FMEA model test follows phase D2 (needs action is its own badge flag).
- **`958be645`:**
  - "Realized difference" in US spelling;
  - "Not stated" for an empty estimated cost;
  - the package's value-basis sentence moved into the package and Links helps;
  - page 20's "gearbox · 1 h" spacing.
- **`2b93b1ae`:** the e2e status text "Closure review".
- **e2e lines still stale, not run** (they need the owner's go):
  - `reliability-rca-case.spec.ts:184` and `rca-integration-rca01-03.spec.ts:131` look for `evidence-package` inside the link row, while it renders in the next row;
  - `reliability-rca-case.spec.ts:244` expects "Verified" where the badge shows the verdict.
- **UI reviews:** `ui-review/page-19.md`, `page-20.md`.

## RCA section complete — frontend image rebuilt (13 Nov 2026)

- **Pages 18–28** are built, merged on `feat/forge-redesign`, screenshot-checked on both plants and every role, reviewed (`ui-review/page-18.md` … `page-28.md`) and ticked in `page-order.md`. The last records commit is `a01a6fde`.
- **How it was built:** by parallel worktree agents (D18), cherry-picked without a conflict except the `ObjectSearchSelect` `widthClass` opt-in (pages 21 and 25). Page 19 was the shell, then six phases in four worktrees.
- **Image rebuilt (D7, end of the section):** `docker compose build frontend && docker compose up -d --no-deps --force-recreate frontend`. The container is healthy on :8070; checked there: `/rca`, an investigation's Links & outcome, and `/rca/new` from an event (`evidence/recapture-2026-11-13/docker-rca/`).
- **Open for the owner:**
  - remove the RCA worktrees;
  - delete the UI-review test task `a6fdddd2…`;
  - run the e2e specs listed per page;
  - decide the realized-difference exposure basis (DECISIONS 13 Nov) and the "any member changes any task" rule;
  - pass on the backend items in `rca-decisions.md` and the reviews.

## Page 29 — Event Hub list (14 Nov 2026; merged as fb4aee6a)

`2026-11-13 · Page 29 Event Hub list · fa215338 (redesign/do-events)` — band "Event Hub scope" (units, window, custom range; Export CSV and RCA trigger settings ↗ at the far end; line 2 filters; phone summary), "Window figures" (Total downtime, Provisional badge, one note, in-page drills, to-code tile per basis — Ask 3), "Current stops" framed card, stops only (Ask 1; shared with page 13), Events card (toolbar with reason, New event / Read only, one help), Kind, one Declared loss (t) column, "Production day", "Not coded" everywhere (Ask 2), "No reason", hub chips without Ended/Coded, stacked rows below 640 px, empty text by narrowing. Shared: `CurrentStopsPanel`, `EventStateCell` variant, `MultiCheckSelect` opt-ins, `StopReasonCell`, page 14 stacked builder, `CODING_STATE_LABELS`.

`2026-11-14 · Page 29 Event Hub list · fix round 2 6af8f2a1 (built as bc6800c0 on redesign/fr2-dailyops)` — from 640 to 1279 px the state chips fold under the Kind cell ("Kind · states"), one per line, and the declared heading wraps, so the table fits its card at 1000. Shared: `EventStateCell` opt-in `stacked`.

## Page 30 — Event page (14 Nov 2026; merged as 785f1a84)

`2026-11-13 · Page 30 Event page · 9cb57fa8 (redesign/do-events)` — header eyebrow + "Event"; band (event once, View accounting ↗, main exit by opener; Ask 1); pinned state strip (coding, verification unknown/verified, investigation, accounting, replaced, conflicts link); report cards Event, Coding verification ("Coded by …", Ask 3), Investigation (title link, similar list), Attributed losses, Periods this event touches (Ask 2), Day accounting; ViewRow "Event details" with six views in work order and titleless view cards; Values "Not recorded" line, no source column on manual events; conflicts with both values (Ask 4); foot strip "Revision n · Next"; `event-header-card.tsx` deleted (Ask 5). Shared: `useShortForms` → ux-kit, `BandReadOnlyField`, ViewRow opt-ins, ViewAccountingLink `band`, VerificationChip `strip`, neutral similar-match badges, `periodLabel` short.

`2026-11-14 · Page 30 Event page · fix round 2 7f224f3c (built as 9cb6478a on redesign/fr2-dailyops)` — Evidence lists Start then End in the short plant form; the coding history says "Not coded" for an entry without a reason and leaves out empty class parts.

## Page 31 — Event form (14 Nov 2026; merged as 200f7bf6)

`2026-11-13 · Page 31 Event form · fa4c174b (redesign/do-events)` — header eyebrow + short edit title; one report card "Details" (source badge + override rule in the head, one help, notices as lines, titled parts in the stop / other-kind order, 40 px selects, shared field wiring, plant clock once, stored duration, source rows); empty choices "— not coded —" / "— from the reason code —" / "— not stated …"; "Already overridden"; failure options "CODE · Name"; "Quantity unit"; verification lines (Ask 3); Impacted periods part with the approved / in-review note (Ask 2); refusal alert, nothing-to-save line, foot order; draft leave prompt via the shared dialog's opt-in words (Ask 1); conflict words; split Remove reason and two-decimal tonnes; route gates with eyebrow and Event Hub link. Shared: leave dialog opt-in words, `ReasonCodeSelect` empty word, split section, `SourceOwnedField`, `ImpactedPeriodsList` note.

`2026-11-14 · Page 31 Event form · fix round 2 7bb96357 (built as 8ab9e696 on redesign/fr2-dailyops)` — the form routes' gate (eyebrow, Event Hub link) is under test; the declared identity hint drops "server". E2E labels `09fe1c25`.

## Page 32 — RCA trigger policy, and the page 21 follow-up (14 Nov 2026; merged as aa754f8f, c1cd3592)

**Page 32, RCA trigger policy (`/events/rca-triggers`), 14 Nov 2026, D21.**

- Header: the eyebrow and the title.
- Scope band with the "Event Hub ↗" exit.
- Views In force · New version · Version history, with the foot strip.
- In force: two report cards with helps. Each rule has its own row under its recommendation name, a switched-off rule reads "Off", and the money row is for money roles only. The Plant-wide badge marks a unit without a version of its own. The read-only line sits in the head.
- Ask 2: the 5-Why minimum, the zero-repeat classes and the FMEA priority table are shown.
- New version: one card with its scope line and titled parts. Selects are 40 px. Each field has its own message, and Save says why it is disabled. The shared leave prompt covers the views, links and the band scope. After saving, In force shows "Version n saved".
- Ask 4: a method picker by name.
- History: short dates, "Not stated", stacked rows on phones. Ask 3: a row opens its version in full.
- Ask 1: the trigger settings link for every role.
- Commits `83f905ca`; page 21 follow-up `74c32fb1`. The follow-up makes the help follow the policy, gives the bad-actor rule one name ("Bad-actor trigger") on recommendations, and changes the critical-asset limit wording in the page 21 cell.

`2026-11-14 · Page 32 RCA trigger settings · fix round 2 24d1bce3 (built as 4f7a109e on redesign/fr2-dailyops)` — "Why this change" once; the critical-asset factor's label in words.

## Page 21 follow-up

- **Help follows the policy** (`src/features/rca/bad-actors/bad-actor-help.ts`):
  - the "Bad-actor trigger" part now reads "it recommends an investigation, or opens a Draft one when the RCA trigger settings say so";
  - the Figures term reads "against the policy’s limit (multiplied by the critical-asset factor of the RCA trigger settings for a critical asset)". This matches page 32's "multiplied by the factor" and quotes no value that a manager can change.
  - Test: `bad-actor-help.test.ts` "page 32 follow-up: …" (contains the new words, not "never opens one", not "halved").
- **The same fact on screen:** page 21's trigger cell said "(critical asset: limit halved)" and now reads "(critical-asset limit)". The limit shown is already scaled by the server.
  - This adaptation goes beyond the help; I made it because the cell was wrong for any factor other than 0.50.
  - Test: `page21-bad-actors.test.tsx`.
- **One name:** `TRIGGER_LABELS.cumulative` is now "Bad-actor trigger", the name used on page 21 and on the policy page. It reaches every recommendation badge, the Recommended list and the dismiss dialog.
  - Page 32 dropped its sub-line ("Recommendations name it …") and the help clause that explained the second name.
  - `.claude/Skills/rca-sme/references/app-model.md` (line 112) follows.
  - Tests: `rca-model.test.ts` ("Bad-actor trigger · RCA policy v2"); page 32 T1, T2 and T4 assert there is no "Downtime adding up".
- **Not changed:** prefilled investigation titles "Bad actor: <asset>" (`bad-actor-model.ts`, `downtime-analysis/model/start-rca-context.ts`). They call the asset a bad actor; they do not name the rule.

## Page 33 — Plans list (14 Nov 2026; merged as 884d5307 (backend), c6aef662)

2026-11-14 · Page 33 Plans list (`/planning`) · built on `redesign/do-plans` (`7a20c329` backend, `23efc9aa` page): eyebrow header; band "Plans scope" (unit, version state, URL, phone sheet); Plan list card with New plan / Read-only hint and help; one Current version column with "Version n in force" (new `inForceVersion`); short window; Periods ↗; stacked rows; empty texts by filters; "Superseded" dropped; list newest first (backend); gate eyebrow; rows and New plan hand `back`. Shared: `PlantTimeRange short` (opt-in). Owner D21 (Asks 33.1–33.3 Recommended).

## Page 34 — Plan page (14 Nov 2026; merged as 81e76ed0 (backend, migration), 20f6fa37)

2026-11-14 · Page 34 Plan page (`/planning/plans/:planId`) · built on `redesign/do-plans` (`7a3806ea` backend + migration `PlanVersionApprovalReason`, `33e285b8` page): eyebrow header; object band with page 9's plan selector (opt-in target), version select (`?version=`), exits; Version card (head line with author, scenario, version in force; facts; Products); Periods card (one primary, status-badge Σ, one warning note, stacked preview); Approval card (review state, disabled reasons beside Approve, reason in the dialog, what approval does); Version history card (absence words, Open/Shown, approval-reason column); declared-unit note; Retry/404. Backend: approval reason kept apart from the change reason. Owner D21 (Asks 34.1–34.4 Recommended).

## Page 35 — Plan form (14 Nov 2026; merged as 84cd4d1d)

2026-11-14 · Page 35 Plan form (new plan, new version, edit draft) · built on `redesign/do-plans` (`57421e79`): eyebrow headers; read-only band in version modes; one Details card with help and titled parts (copy via page 9's plan search, Plan, Window, Targets, Products with per-product fieldsets, Manual shift targets, Change reason); 40 px selects; hints instead of label explanations; "Plan target", no "slice"; refusal for non-writers; notices on approved / submitted / already-open addresses; generated-draft warning; stored change reason kept and required on version 2+; Cancel to `back`; Saving… / Creating…. Shared: `NativeSelect size="form"`, `PlantDateTimeField hint`, planning label words. Owner D21 (Asks 35.1–35.3 Recommended).

## Page 36 — My work (14 Nov 2026; merged as ed2971ea)

**Page 36, My work (`/my-queue`), 13 Nov 2026 (D21), branch `redesign/do-mywork`, commit `35a62b1a`.** Header eyebrow "Daily operations". Tabs become the shared tab row as links; the reader's first tab is a bare `/my-queue`, and readers without a period role open on RCA actions (Ask 1). Foot strip "Next: …". Periods: one framed card "Periods waiting for you" (title for screen readers) with "Pending approvals ↗" (Ask 3) and one help (8 parts, as-of time); groups Overdue (the warning badge, once) / Due today / Later without counts; columns To do · Period · Due; the To do names the escalation's role and Due does not repeat it; Period "unit200 · 13 Oct · Morning" is the link; a submitted period opens Review & close (Ask 2); short plant dates without the zone per row; "paused" gone; stacked rows below 640 px; the pager inside the card. RCA actions: one shared body with the operator's `/rca` (band with Status in `?status=`, titleless card, "All my RCA actions ↗", no Owner, help eyebrow "My work" + "Where a row leads"). Tasks: framed "My open tasks" with "All my tasks ↗" and "About my open tasks". Own empty texts everywhere. Shared: `SlaBadges` opt-in `omitEscalation`; `myActionsHelp` opt-in eyebrow + "Where a row leads" (operator `/rca` too); `MyRcaActionsBody` new; `task-help` new export. Left without callers (kept): `my-work-card.tsx`, `my-work-look.ts`, `owner-status-filter.tsx`, `MyRcaActionsList.statusFilter`. No backend change. Ask 4: no new tab.

## Page 37 — Month close (14 Nov 2026; merged as 19dc7483 (backend), 4a20a076)

`2026-11-13` · Page 37 Month close (`/month-close`) · branch `redesign/do-close`, commits `c078c5a7` (backend) and `8ba87704` (page).
- **Backend D21:** the month close coverage rule counts a declared unit's periods with a declared target. It applies to month prerequisites, days without a plan, My work, SLA reminders and escalations; reports are unchanged. On HDPE-TRAIN Aban 1405: 0 → 3 periods checked, 30 → 27 days left out.
- **Page:**
  - band with the month field (Ask 2) and ‹ / ›;
  - the section tab row of links and the foot strip;
  - Prerequisites, Close status, Materiality (adjustment totals, Ask 3) and Sign-offs with one primary and the destructive row;
  - one help per card;
  - shared badges in the lists, History as a table, stacked rows on phones;
  - what the close leaves out, said on the page and in the Close quantities and Lock confirmations (Ask 1).
- **Shared:** `CloseActions` (approval page inline step), `StepConfirm` opt-ins, `PlantMonthInput` opt-in `calendar`, `MONTH_CLOSE_STATE_TONES`.

`2026-11-14 · Page 37 Month close · fix round 2 8a994ba5 (built as dc2b9d83 on redesign/fr2-dailyops)` — the list tabs' head exits use the shared `HeadExitLink`; "Days without a plan or target" pages instead of scrolling inside its card.

## Page 38 — Measurement uncertainty (14 Nov 2026; merged as 0595fd3b (backend), c880e81b)

`2026-11-13` · Page 38 Measurement uncertainty (`/measurement-uncertainty`) · branch `redesign/do-close`, commits `733ed2c7` (backend) and `65b36c69` (page).
- **Backend D21:** `GET /v2/uncertainty-budgets/tolerance-in-force?unitId=`, the unit's tolerance in force and the budget it came from. Read only, additive; OpenAPI snapshot and `schema.d.ts` refreshed.
- **Page:**
  - the unit band in the address;
  - one card with the tolerance line (Ask 2) and the "Adopted as tolerance" badge;
  - budgets as blocks with status badges ("Ended");
  - the whole record: u, c, correlations and decision times (Ask 1);
  - one access rule with visible reasons;
  - the adoption note (Ask 3);
  - the new budget as a framed card in titled parts, with the unsaved-changes guard;
  - stacked component rows on phones.
- **Shared:** `ApproveButton` opt-in `reasonId`, `BUDGET_STATE_TONES`.

`2026-11-14 · Page 38 Measurement uncertainty · fix round 2 f568d50e (built as 8293c4d0 on redesign/fr2-dailyops)` — "New budget" hides while the form is open and the form takes the focus; component rows get a heading row and phone labels; the tolerance line keeps "version" with its number. E2E labels `09fe1c25`.

## Page 39 — Dashboard (14 Nov 2026; merged as 2433bfdd (backend), a0795b6f (backend), a339c7b4)

2026-11-14 · Page 39 Dashboard (`/dashboard`) · owner D22 · `41553a3f` (backend: reconciliation status counts the work lists' periods, `uncoveredPeriods`), `342297c5` (backend: `GET /v2/rca-actions?effectiveness=pending`), `e6b2c22d` (page): eyebrow + band (node in words, time period select, phone fold) and one note; cards reordered (Production vs plan first), framed with one help each (eyebrow "Dashboard"); plan tiles renamed (Ask 1); declared OEE line, no OEE request (Ask 2); reconciliation counts of the work lists with the uncovered line (Ask 3); Effectiveness pending drill and page 18 chip (Ask 4); every tile drills with "Approved only"; incomplete notes and "No approved period in this window yet."; captions for missing values; badges instead of red text and highlights; "Not coded", full MTTR name, short dates, stacked Latest loss events; cards clip sideways overflow at 390. Shared: `OeeTiles` (no ⓘ, opt-in drill), page 6 overdue anchor, RCA actions filter field.

2026-11-14 · Page 39 Dashboard · fix round 2 (UI review 39.1–39.4) · `b73cf811` (backend: period list `coveredOnly`), `01157ff9` (backend: `no_approved_periods`), `4cd3fe32` (page): the uncovered line and the help in the month close's phrase; Reconciliation drills open only the counted periods; "No approved period" as the reason, said once by the note; no empty OEE trend or MTBF plot.

## Page 40 — Reports (14 Nov 2026; merged as 3e729c3a, e73528a9, 7673b313)

2026-11-14 · Page 40 Reports (`/reports`) · owner D22 · `c2a54225` (partial): eyebrow; the PLA band ("Report scope") with report type and report on line 2 and the report's export at its far end; foot strip to the next report; snapshot context and own empty words on Reports; Daily production first (Ask 2); operators on the Shift handover only (Ask 3, menu gate canViewOperations); declared plants: OEE by day, daily OEE card, Capacity column, scorecard capacity columns, rate-loss Performance give way to page 5's line and the monthly waterfall reads the plan ledger (Ask 1); report words and status badges (Ongoing, Not coded, Verified, MTTR names, MTBF falling, certification, investigation words, Actuals incomplete, Not valued, No plan). Open: own controls in the band/URL, help on ReportCard cards, stacked phone rows, row drills, no-plan row link, remaining short dates, handover form.

2026-11-14 · Page 40 Reports (`/reports`) · owner D22 · `d0886b3a`, `f39f68de` (completes `c2a54225`): each report's own controls on band line 2 and in the URL (groupBy, date, shift, month; the phone summary names them and drops the unread window); one help per card under "Reports" with the former ⓘ texts, R1–R12 rules and where rows lead (report-help.ts, ops-report-help.ts); stacked rows below 640 px for every report table of more than three columns (useReportColumns, StackedCell); row drills with the band's revision (reasons and chronic causes → stops, Not coded → To code, handover events and transitions → event page, overdue actions → RCA actions); OEE by day's "Plans ↗" once in the incomplete note; short plant dates in prime yield, transitions, handover notes, restatements, dispositions; the handover note form in FormPart with 40 px controls, danger border and unsaved-changes guard, and the non-writer line; transitions "Ongoing" / "Not recorded" / neutral excess; RCA status badges; scorecard basis line. Shared opt-ins: OeeGroupTable `noPlanLink` / `stacked`, AnalyticsCard `noteLink`, SnapshotStatus `link`, useBandSummary `showWindow`.

2026-11-14 · Page 40 Reports · fix round 2 (UI review 40.1–40.6) · `01157ff9` (backend: `no_approved_periods`), `7bf9445e` (page): the handover's own empty words once per card and "Crew A"; "No approved period on these dates yet." on the daily production and loss cards; the daily OEE note says "approved"; tonnes in two digits; "Not recorded" / "Quality not recorded" for absent quality.

## Page 41 — Pending approvals (14 Nov 2026; merged as fb42fcba)

- **14 Nov 2026 — Page 41 Pending approvals (`/approvals`), commit `ce941802`.** Eyebrow "Overview"; the band (workflow select, "Only what I can decide" on by default with `?decidable=0`, Refresh / "Refreshing…", "My work ↗"); one framed card with one help, groups as h3 without page counts, the state once per group from the app's tone maps ("In review (inputs changed)"), the pager inside; the title is the one link to the approval page, with `?back=` the inbox as left; outline quick decisions, destructive apart; the record's own page named ("Review & close ↗", "Plant flow ↗"); short plant times without the zone; one digit count per change; "Not set"; stacked phone rows; the quick decision dialog shows What changes (Ask 42.2) with a stale line and Refresh, and disabled Confirm says why; empty texts give the reason only. Owner D22 (Ask 41.1 (a), Ask 42.2 (a)). Shared: page 27's band switch exported.

- **14 Nov 2026 — Page 41 Pending approvals, fix round 2 (UI review 41.5, controller 41.8).** `b70fd1e8` (backend: a declared period's disposition opens its period page by `periodPlanIdSql`), `7e36e5f7` (backend: the closure row's line names the requester; "Investigation" for the title field), `601d80f7` (approvals suite), `c7204552` (permissions test).

## Page 42 — Approval detail (14 Nov 2026; merged as 58d633ff (backend), 00421ebc)

- **14 Nov 2026 — Page 42 Approval detail (`/approvals/:kind/:id`), commits `a7c2894a` (backend) and `ea6b6be1`.** Eyebrow "Overview" and the record's title in sentence case; an object band (workflow, record line, unit, state; the record's own page ↗ and "Pending approvals ↗" to the inbox as left); "What changes" framed with one help, the basis line in words, a neutral "Changed" badge, short plant dates, one digit count, "Not set"; "Your decision" framed with one help: the request line, the request's own words, one separation-of-duties line by case (SuperAdmin's own request in warning), one primary and the destructive decisions apart; the Request section and the record dump gone (Ask 42.2); after a decision the inbox as left (Ask 42.3); a decided record reads as a read-only Decision card from the new decided read (Ask 42.1, backend: additive `outcome` on the item read, OpenAPI updated); "No longer pending" inside the page frame. Owner D22.

- **14 Nov 2026 — Page 42 Approval detail, fix round 2 (UI review 42.2–42.4).** `7d20a1f6`: "to be decided by" for a pending record and the person for a decided one; the What changes head in the shared look; stored words in sentence case through `ChangeValue`. New findings 42.6–42.9 (closure detail) open for fix round 3.

## Page 43 — Setup guide (14 Nov 2026; merged as 9c4a2716)

14 Nov 2026, page 43 Setup guide (`redesign/rest-setup`, `3ef343e8`): eyebrow header; band "Guide scope" (unit selector, readiness filters on line 2, Pending approvals for inbox roles, phone summary); `/master-data` redirects to the guide and its counts become the "Plant records" card (Ask 43.1); framed "Readiness checks" with non-zero line, "As of" and an always-open list; six phases as a view row with a foot strip; one steps card with one help; outlined page links, flat related links, short disabled reason; four step phrases without code or role names; `DateRangeInput` opt-in caller error.

## Page 44 — Organizations & plants (14 Nov 2026; merged as 37db90e3)

14 Nov 2026, page 44 Organizations & plants (`redesign/rest-setup`, `c03af11d`): eyebrow header and refusals; three framed cards with one help each, no count; codes monospace; "Not recorded"; stacked phone rows with every action; Plants help with today's menu words and "Plant settings ↗" (Ask 44.1 (a)); Sites help says set-once (Ask 44.2 (a)); site dialog with a description line, 40 px, zone suggestions, day start hint and busy words; create forms in one "Details" card with titled parts, "Automatic" week, unsaved-changes guard; edit code as monospace text; bare `/admin/organizations` → `/setup/plants`.

## Page 45 — Units list (14 Nov 2026; merged as ad12ee78)

14 Nov 2026, page 45 Units list (`redesign/rest-setup`, `c85fb7c1`): eyebrow header; `ListBand` "Units scope" with unit status words; framed card "Unit list" with "Add unit" and one help; monospace codes, "Not set" / "No description", truncated description with its whole text on hover; Site column on multi-site plants (Ask 45.1); stacked phone rows; rows open the unit with `?back=`; exact empty texts; "Next: Assets →"; opt-in `ListBand status` and `ReadOnlyHint readOnly`.

## Page 46 — Unit page and form (14 Nov 2026; merged as 644d12f0)

14 Nov 2026, page 46 Unit page and form (`redesign/rest-setup`, `38890000`): eyebrow header "Production unit" and tab "<unit> · Production unit"; band with the unit selector, status, Retire / Restore and the way back; one framed Details card with parts Plant (new) / Unit / Legacy values and one help; Code import hint (Ask 46.1 (a)); Site hint with zone and day start (Ask 46.2 (a)); framed assets card with neutral criticality and stacked rows; custom attributes and data source mappings framed and open by default (opt-in `collapsible`), "Connectivity ↗", one note when both are empty; opt-in `tabTitle`, `ActingPlantField hint`, `LegacyValues hint`, `FormActions busyWords`.

## Page 47 — Assets and standby equipment (14 Nov 2026; merged as 33eac11a, bb875afe)

14 Nov 2026, page 47 Assets and standby equipment (`redesign/rest-assets`, `bc9a7092`): eyebrow headers; the asset list band (unit field, search, status, sort) and one framed card; criticality neutral, "Not set" for absence, stacked rows; the asset page's object band and framed Details card in titled parts with no default written on save; framed folded custom attributes and mappings (opt-in); Critical added and new assets unrated (47.1); manager approvers open Assets (47.2 / X-2); sidebar entries open the first page the reader may open (47.4 / X-1); Standby in Registrations · Measures views with the window in the band and URL, Running time column, "Log ↓" drill and Stop column (47.3), short plant dates, outcome badges, the register dialog at 40 px with its reason.

## Page 48 — Plant structure (14 Nov 2026; merged as 0cac4895)

14 Nov 2026, page 48 Plant structure (`redesign/rest-assets`, `482d443a`): eyebrow headers; the hierarchy band and framed card; names as links; neutral "Selected plant"; rows that wrap on phones; errors with Retry. Plant flow: framed Routes and Buffer levels cards; route notes, levels and yield (48.1); drafts decided on the approval page (48.2); 40 px dialogs in titled parts with required marks and the draft line; the level's unit prefilled from its buffer. Period writers open Plant flow and see Plant & equipment (48.3); manager approvers open the hierarchy (47.2).

## Page 49 — Products (14 Nov 2026; merged as b4257b6a)

14 Nov 2026, page 49 Products (`redesign/rest-assets`, `97d974d3`): eyebrow headers; the list band and one framed card with its help; availability as neutral badges; "Not set" for a missing unit; stacked rows; the product page's object band (field, status, availability, "Products ↗"); the Details card in titled parts at 40 px; organization products name the organization and say changes reach every plant; the legacy standard cost read-only and folded, no longer sent (49.1); Create with no preselected availability (49.2); manager approvers open Products (47.2).

## Page 50 — Codes & failures (14 Nov 2026; merged as 61edbc91 (backend), d40bd408)

14 Nov 2026, page 50 Codes & failures (`redesign/rest-codes`, `a9a2b247`, `4f8e71bd`, `2beb350c`): eyebrow headers, bands, framed cards with one help, foot strips; code and rule object pages with bands and view rows; who made each version and the server's in-force mark (X-4); optional "Why" on Activate and Restore; "Not applied yet" on two rule kinds; one word per class and rule kind; failure dictionary written by master-data writers on both sides (reliability engineers read).

## Page 51 — Production rules (14 Nov 2026; merged as 37e88607 (backend), d4c36794)

14 Nov 2026, page 51 Production rules (`redesign/rest-codes`, `95433755`, `2176d7b2`): eyebrow headers; unit scope band; framed cards with one help each; the policy version once in a strip with its backdate; the preview inside Stop-engine settings with class and share; trip reasons from the reason-code picker; impact rules show who drafted and approved, the server's in-force mark and the approve confirmation; unit state shows signal, analog bands and staleness; analysis roles read the three pages; a master-data refusal keeps the area's tab row.

## Page 52 — Calendars & crews (14 Nov 2026; merged as a1b0bb95 (backend), 39a90ecb)

14 Nov 2026, page 52 Calendars & crews (`redesign/rest-plans`, `06a31858`, `e568ff47`, `b695eda7`):
- the list takes the eyebrow, two views (Calendar versions · Crews), a band per view, one card per view with its help, short dates, "In force", stacked rows on a phone and empty texts that say what applies;
- the site view names the units on their own calendar (new server read, Ask 52.2);
- the version page shows a published version as cards with who drafted and who published (Ask 52.1), a draft as one Details card at 40 px with day toggles in the plant week order, one Preview button and a Publish card that asks first;
- the drafter of a calendar version cannot publish it, SuperAdmin excepted (server check and the disabled reason; owner D24 "Second person for both", Ask 52.3);
- `FormDialog` info is a description line (also on the page 53 and 55 dialogs).

## Page 53 — Profiles & rates (14 Nov 2026; merged as 823646f6 (backend), 06b4894d, 1c07c122)

14 Nov 2026, page 53 Profiles & rates (`redesign/rest-plans`, `b4a6aef9`, `05fe4d84`, `c604a8dc`, `46f6981c`): eyebrow header, "Profiles" tab and foot strips, buttons and helps in the cards; one Version cell with "Imported", "In force" and who drafted and approved (Ask 53.1, server `inForce`); approve asks first on all five tables; valuation currency chosen, never preselected (Ask 53.3); rate imports wait for another manager approver who approves or returns them, a new Pending approvals kind (owner D24, Ask 53.2; backend workflow and migrations).

## Page 54 — RCA library (14 Nov 2026; merged as f669a4a3)

14 Nov 2026, page 54 RCA library (`redesign/rest-codes`, `a4d5bfdb`): eyebrow headers; list bands; framed cards with their actions and one help each; record pages with framed Details and Logic tree / Items; RCA writers open the library and master-data writers change it (Ask 54.1); checklists said to be unused by investigations (54.2); no checklist colors and no color sent (54.3); node descriptions and notes shown (54.4).

## Page 55 — Valuation (14 Nov 2026; merged as 903b7273 (backend), 17334e80)

15 Nov 2026, page 55 Valuation (`redesign/rest-plans`, `ae33ce51`, `32e3b0ad`, `11aa1976`): eyebrow header; the profile valuation-rates link ends the tab row (Ask 55.4); every stored policy setting on the policy page (Ask 55.2); exchange-rate source required on new drafts, server and form (Ask 55.3, contract change); "In force" on policy, exchange-rate and demand rows from the server (Ask 55.1); the alert names the finance approver; demand approval asks first.

## Page 56 — Connectivity (14 Nov 2026; merged as d9e21ba4 (backend), 0554d28f)

14 Nov 2026, page 56 Connectivity (`redesign/rest-integration`: `7bea8790`, `8deb96d6`, `8eacba21`):
- **Backend:** `GET /v2/connections` items carry `feed { status, label } | null`, from one jobs query per page.
- **Pages:**
  - eyebrow "Integration" and a title on every route;
  - tabs as links with the foot strip, and bands with unlabelled selects;
  - a Feed column;
  - the connection band, with MQTT tabs in work order and the Production loss events link at the band end;
  - report cards with one help each, badges from one map, short plant dates and stacked phone rows;
  - counters as tiles with two drills;
  - the quarantined item as an object page, with disabled reasons;
  - forms in titled parts at 40 px, with the guard;
  - words without "server", "payload", "worker" or code names, and republishing sent to the data engineering team.
- **Shared:** `IntegrationCard` (local) is framed with help, and `ToneBadge` has glyphs.

## Page 57 — Source status rules (14 Nov 2026; merged as 7da54009 (backend), 0c13c875)

14 Nov 2026, page 57 Source status rules (`41a6d893`, `474b5c71`, `da550996`):
- **Backend:** `POST /v2/source-status-mappings/:id/retire`, the migration `1794681634056-SourceStatusMappingRetire` (three nullable columns) and the retired fields on the view.
- **Page:**
  - eyebrow and title;
  - one card with the sources as parts;
  - one state badge (shared `approvalVersionStateOf`);
  - Released / Not released facts and short dates;
  - Approve with its separation-of-duties reason, and Retire with a reason;
  - the inbox highlight;
  - the draft dialog in titled parts at 40 px with the guard.

## Page 58 — Source priority (14 Nov 2026; merged as 39a821a4)

14 Nov 2026, page 58 Source priority (`e3f8d6f0`):
- eyebrow and title;
- the unit band (shared `UnitBand`, moved to ux-kit) with the SuperAdmin exit;
- the declared note;
- one Versions card with the "Applies to" line;
- one state badge and a neutral scope;
- "Not used for" on an overridden plant-wide version;
- every audit fact (boundary, step-down, adjustments, decision times, basis version);
- class labels;
- the separation-of-duties reason beside Approve and Reject…;
- the inbox highlight and the truncation line;
- the editor sheet in titled parts with switches, 40 px, reasons, and the guard on every close (opt-in `EditorSheet.confirmClose`).

## Page 59 — Enhanced historian (14 Nov 2026; merged as 29b632cf)

14 Nov 2026, page 59 Enhanced historian (`b070f068`):
- the eyebrow and title;
- the Trend scope band, with a multi signals field capped at five with its reason (opt-in `ObjectSearchSelect.max`), unlabelled dates, the export at the band end with its reason, and a phone fold;
- the 31-day danger border and alert;
- two report cards, each with one help;
- "Samples of" in the card head;
- times with seconds in the short plant form;
- a stacked phone table;
- a per-series error with Retry;
- the line breaks at gaps longer than the signal bridges (display only);
- the SuperAdmin empty text;
- the sideways scroll at 390 removed.

## Page 60 — User management (14 Nov 2026; merged as 236de1f2 (backend), 73917bad)

14 Nov 2026, page 60 User management (`redesign/rest-admin`, `9d6012b7`, `3652c1b6`, `5678aa45`): eyebrow header; route tabs Users · Delegations with the foot strip; band "Users scope"; Role filter on plant roles (backend `plantRoles`, Ask 60.2); "User list" card with help; stacked rows; Active info; Permissions tab replaced by "Pages reached" on the user page (Ask 60.1); user band with search and exit; Details in parts at 40 px; sign-in type change confirmed (Ask 60.3); Access short dates, "Not recorded", short lock words; Delete apart with the "Unknown user" warning (Ask 60.4, keep delete, warn); `?back=` return.

## Page 61 — Approval delegations (14 Nov 2026; merged as 858b94db)

14 Nov 2026, page 61 Approval delegations (`redesign/rest-admin`): eyebrow header; band with the In force · All segmented control in the URL; "Delegation list" card with help; unit names, short ranges, `InForceBadge`; recorder and revoke lines (Ask 61.1); plant-wide list with the short-and-factual help (Ask 61.2); stacked phone rows; keyset pages of 20; New delegation in titled parts at 40 px with plant-format dates, only the delegator's own roles (no Manager default), the interval rules before sending and the disabled reason.

## Page 62 — Admin panel and settings (14 Nov 2026; merged as 2aed49fa (backend), 9e83bf12)

14 Nov 2026, page 62 Admin panel (`redesign/rest-admin`, `0f108f89`, `c6fed59f`): `canReachAdminPanel` (drafters, approvers, master-data administrators); eyebrow header; route tabs Plant settings · Custom attributes · Branding with the foot strip; Status automation removed (redirect to the rules); four settings cards with help, Read only badge, Save reason; loss accounting facts, proposed version open, shared version badges, the sheet in parts; Plant card "Not set" and the link to Organizations & plants; Custom attributes band and card; attribute page band and parts; branding parts; loss accounting approvals link Plant settings (backend).

## Page 63 — Audit log (14 Nov 2026; merged as 0fef85b9 (backend), aedf6788)

14 Nov 2026, page 63 Audit log (`redesign/rest-admin`, `eea2be91`, `616feb45`): request log append-only (v1 PUT / DELETE retired, e2e ADM-06b); eyebrow header; view row with the foot strip; band "Audit scope" with the sign-ins switch; changes first (Ask 63.2); Activity total in words, help in plant days; titleless entries card with help; neutral action badge, record links (Ask 63.1), "Not recorded", full summary on hover; stacked phone rows; `?back=`; entry page band and card; work summary label words, "None", list exits.

## Page 30 — Event page, fix round 3 (15 Nov 2026; merged as cc72944a)

Page 30, fix round 3 (14 Nov), `redesign/fr3`: 30.16 the derived-stop source's stored name "State engine" reads "Unit state" at display (`sourceNameText`), with the impact basis "Derived from the unit state" and the actor "System (unit state)"; stored values and the Evidence tab's stored description unchanged (`f8143f69`). Shared: `event-labels` `SOURCE_NAME_LABELS`, `actor-labels` `SERVICE_LABELS`, stop-links kind word.

## Page 33 — Plans list, fix round 3 (15 Nov 2026; merged as 76b9cd70, a35d2292)

Page 33, fix round 3 (14 Nov), `redesign/fr3`: 33.1 the plans list orders by the window start, newest first, ties on the plan id (backend `8bee7659`: keyset, opt-in `keysetPage` tiebreak, sort allowlist `-validFrom`, migration `PlanVersionsWindowIndex`); the help reads "newest window first" (`8fd38979`). OpenAPI `21b216e8`.

## Page 34 — Plan page, fix round 3 (15 Nov 2026; merged as a8888eeb, 27c523da)

Page 34, fix round 3 (14 Nov), `redesign/fr3`: 34.9 the plan version's inbox link opens `/planning/plans/:id?version=<n>` (`6b77b5e1`); 34.10 the entities declare the 34 `FkIndexes` indexes, and the migration parity test passes on a throwaway DB (`01ba6912`).

## Page 35 — Plan form, fix round 3 (15 Nov 2026; merged as 0a927f27, eb9af27f)

Page 35, fix round 3 (14 Nov), `redesign/fr3`: 35.10 the server requires a change reason on a new plan version (`PlanNewVersionDto`) and on drafts of version 2 and later, 422 `VALIDATION_FAILED` on `changeReason` (`d9f7c2c2`, contract change, OpenAPI `21b216e8`); the form's new-version body has its own type and always sends the trimmed reason (`854f48b8`).

## Page 42 — Approval detail, fix round 3 (15 Nov 2026; merged as 5da2be23, 27c523da)

Page 42, fix round 3 (14 Nov), `redesign/fr3`: 42.6 the closure's request time is the closure request (backend `6b77b5e1`); 42.7 a closure basis line, never "New record"; 42.8 the closure decision unframed in "Your decision" with one help, who asked and when only on the request line; 42.9 the verdict as the shared "Not enough evidence yet" badge, no Status row (`e4950b33`). Shared: `VerdictBadge` (moved), `WorkflowContent`, `WorkflowSections omitFacts`, workflow help strings exported. OpenAPI `21b216e8`.

## Page 43 — Setup guide, fix round 4 (15 Nov 2026; merged as 75387add)

Page 43 fix round 4 (15 Nov, `31452e6f`): the guide's step and related-link gates follow each master-data page's own gate (manager approvers open Assets and Products with Plant hierarchy; analysis roles open Stop and plan policy, Unit impact rules and Unit state; Failure dictionary only for those who open it); the one-field band no longer folds on phones; Plant records titles reserve two lines; four step texts use Connectivity's current control names.

## Page 44 — Organizations & plants, fix round 4 (15 Nov 2026; merged as 1860a9cf, 4188774a)

Page 44 fix round 4 (15 Nov, `56bf1b9d`, `90c53a17`): the server says whether each organization and plant can be deleted and why not (`deleteBlockedReason`), and the super administrator's trash stays dimmed with that reason instead of failing after the confirmation; each organization row's "Add plant" has its icon and names its organization.

## Page 45 — Units list, fix round 4 (15 Nov 2026; merged as 0ddbd2d2)

Page 45 fix round 4 (15 Nov, `241d952c`): the unit description uses the column's whole width and is cut only when it overflows; names stay on one line.

## Page 46 — Unit page and form, fix round 4 (15 Nov 2026; merged as cf628c91)

Page 46 fix round 4 (15 Nov, `a236a77a`): unit and asset pages follow one pattern (owner D27): Retire at the band's far end, the name in the band field, the shared `RecordExtras` (one note when both extra lists are empty, only cards with rows fold on the asset page); data source mappings stack on phones; an empty extra card reads one line; the unit form spans the card; "Plant" once on the new-unit form; Legacy values in the part look; record badges centred on the band field.

## Page 47 — Assets and standby equipment, fix round 4 (15 Nov 2026; merged as 690a0c3c)

Page 47 fix round 4 (15 Nov, `d2339a8b`): the asset band fits one line at 1000 px; the Registrations card no longer repeats the view name; the operating status "Active" reads "In operation"; the criticality help no longer quotes a policy value; the Setup tab rows snap to whole tabs and fade the side with more tabs on phones.

## Page 48 — Plant structure, fix round 4 (15 Nov 2026; merged as dcf713ba)

2026-11-15 · page 48 Plant structure · fix round 4 (UI review 48.2–48.5): the selected plant opens when it becomes selected; "Add unit" and unit links follow the unit pages' gate; row actions at the row end; search results link like the tree and return with the search words · `056ffe6a`.

## Page 49 — Products, fix round 4 (15 Nov 2026; merged as 586edc3f)

2026-11-15 · page 49 Products · fix round 4 (UI review 49.2–49.4): the plant stated once on the product page, the phone unit line names its fact, the band badges centred · `0ac99648`.

## Page 50 — Codes & failures, fix round 4 (15 Nov 2026; merged as da594f31)

2026-11-15 · page 50 Codes & failures · fix round 4 (owner D27 50.2; UI review 50.3–50.6): titles follow the tab; dictionary phone absence word; no "server" in the request-failure words (three models) with a hygiene check; full names on tree links; Restore in its own column · `c5059996`.

## Page 51 — Production rules, fix round 4 (15 Nov 2026; merged as 9b84b84a, f81abb89)

2026-11-15 · page 51 Production rules · fix round 4 (UI review 51.2–51.7): "Stop detection" words, one-control bands unfolded, "In force" in place of the state badge (shared opt-in, also pages 53 and 55), strip separators, short cells unbroken, server `inForce` on mapping versions · `a4a76939`, `a14c17eb`.

## Page 52 — Calendars & crews, fix round 4 (15 Nov 2026; merged as 24bb3c02, 73761787)

2026-11-15 · page 52 Calendars & crews · fix round 4 (owner D27 52.2; UI review 52.3–52.8): the version says how it was published (additive server fields), one line for empty holidays and exclusions, page 51's unit field without folding, "In force" in place of "Published", the Preview reason after its button, own-calendar failure with Retry, "production day" · `6fbea368`, `9a4e1946`.

## Page 56 — Connectivity, fix round 4 (15 Nov 2026; merged as 83b1a4f0, 8f95fa88, 998e9850)

15 Nov 2026, page 56 Connectivity, fix round 4 (`redesign/fr4-c`: `f097da8c`, `698f0112`, `e30a70ae`; OpenAPI `256f56a0`): the Feed cell gives the age of the last message (`feed.since`, from the live last message or the newest stored delivery); the endpoint shows under the name at every width and leads the phone row; the one-switch band stays open on phones; banned words and British spellings out of the folder, with a test that keeps them out; the readiness link names page 51's "Stop detection"; six e2e tab selectors now ask for links.

## Page 57 — Source status rules, fix round 4 (15 Nov 2026; merged as a515018a, a45c2a2a, 0c107383)

15 Nov 2026, page 57 Source status rules, fix round 4 (`redesign/fr4-c`: `9323049d`, `c208dcd3`, `589c842e`, `256f56a0`): the sidebar marks only the menu's own entry as current on every page (shared shell, nested and `activeAlso` pages); the card is "Sources"; "authorized"; versions say when they were drafted (backend `createdAt`); while a draft waits for the reader, Approve is the card's one primary; every reason trigger is 40 px (shared `ReasonConfirm`); the help says who drafts through the API and who retires those drafts.

## Page 58 — Source priority, fix round 4 (15 Nov 2026; merged as 2a5c6b07)

15 Nov 2026, page 58 Source priority, fix round 4 (`redesign/fr4-c`: `6e86f5e9`): the basis names its scope; backdate and note muted; conditions in words and in the editor's order; typed keys in mono; one primary while a draft waits for the reader; the help says who drafts through the API. Shared: `useShortForms` keeps each short date and date-time whole on every page.

## Page 59 — Enhanced historian, fix round 4 (15 Nov 2026; merged as af6fec7b)

15 Nov 2026, page 59 Enhanced historian, fix round 4 (`redesign/fr4-c`: `30fdf5d5`): the band's fields show the dates and times the request uses, as the folded summary does; the summary never splits a date (shared `useShortForms`, page 58). Shared, opt-in: `DateRangeInput` datetime toolbar and `DateTimeInput.hideLegend`.

## Page 60 — User management, fix round 4 (15 Nov 2026; merged as b54849e2)

15 Nov 2026, fix round 4, page 60 (`redesign/fr4-d`, `52a5d3b3`): the users list drops the Status column and the phone badge unless the band lists active and deactivated users; the band search's placeholder fits ("Search name or e-mail"); page names in Pages reached and the stacked grant date stay whole; one refusal sentence across User management ("Your roles in this plant do not include User management."). 60.4 not fixed (needs a Section change or shorter words).

## Page 61 — Approval delegations, fix round 4 (15 Nov 2026; merged as b7342066)

15 Nov 2026, fix round 4, page 61 (`redesign/fr4-d`, `101b1a1c`): "New delegation" carries the add glyph like the section's other create buttons. Owner D26: "In force" stays success on delegations (no code change).

## Page 62 — Admin panel and settings, fix round 4 (15 Nov 2026; merged as 55ef4b8d, 7ef90b2e, 88546915)

15 Nov 2026, fix round 4, page 62 (`redesign/fr4-d`, `2554aaad`, `5eec5c9a`, `8f0022e8`): Plant settings opens on Loss accounting; every card uses one label/value list (preview, first day of the week, version in force as rows); the seeded default reads "in force from the start"; plain week hints name only the last day; "time zone" in two words, the shell's UTC warning included (every page); Branding spells "Colors". Owner D28: a declared plant's Loss accounting rows include the identity tolerance and the stops cross-check, and a proposed version is decided on its approval page through "Review and decide ↗" (no Approve or Reject on the card; 62.9 resolved).

## Page 63 — Audit log, fix round 4 (15 Nov 2026; merged as 5898e206, 21d516d5)

15 Nov 2026, fix round 4, page 63 (`redesign/fr4-d`, `6223e202` backend, `49ae91c2` page, `e2e390f4` OpenAPI): audit entries carry `recordName` and `summaryRest` (additive), record types made of an acronym and a word read as words ("RCA action"), and writes under an investigation say what they added ("Added action to investigation · …"); the list says each fact once ("Task · <name> ↗", Summary only what is left), the card is "Entry list", Activity says its count includes sign-ins and views and the phone band says "Changes only", record types are singular, Export stays in place with its reason, the search placeholder fits, and the entry band names the action and the record type.

## Page 30 — Event page, fix round 5 (15 Nov 2026; merged as e6bdf475, bbb0ee98)

- 15 Nov, fix round 5 (fr5-a), page 30: 30.17 (owner D28) the derived-stop prefix reads "Unit state: " on screen and new derived stops are written without it; 30.7 reported (valued zero by SME V3, not a missing price).

## Page 34 — Plan page, fix round 5 (15 Nov 2026; merged as 0f3b4985)

- 15 Nov, fix round 5 (fr5-a), page 34: the select marks the version in force (34.13, owner D28); the Periods select fits the card at 390 and reads "As saved" (34.11); the history's draft row words (34.12) and constant content dropped (34.14).

## Page 35 — Plan form, fix round 5 (15 Nov 2026; merged as 86975fcb)

- 15 Nov, fix round 5 (fr5-a), page 35: later drafts have no Unit field, as a new version (35.11, owner D28); the change reason is a three-row text area (35.12).

## Page 41 — Pending approvals, fix round 5 (15 Nov 2026; merged as ce771059, e9df93cb)

- 15 Nov, fix round 5 (fr5-a), page 41: titles name the period, the stop and the loss accounting version (41.2, 41.10); the tolerance carries its unit, source priority's line names an order change only, a disposition's line skips the class; "Proposed" is info with its glyph on every kind (41.9).

## Page 42 — Approval detail, fix round 5 (15 Nov 2026; merged as 43bbd5f3)

- 15 Nov, fix round 5 (fr5-a), page 42: an RCA closure's verdict and residual risk show once, in What changes, with the frozen note; no Investigation row (42.10, owner D28); the reason names the move offered (42.11); what the decision rests on comes first, the buttons last (42.12).

## Page 53 — Profiles & rates, fix round 5 (15 Nov 2026; merged as eb1145c3)

Page 53, fix round 5 (15 Nov, `f0b0ffd1`):
- one Retire look ("Retire…", outlined), and no repeated "retired" in a row;
- the in-force retire warning;
- "In force" in place of the state;
- the date and time kept whole, and the add buttons kept beside the help on a phone;
- the rate file's column line in mono.

## Page 54 — RCA library, fix round 5 (15 Nov 2026; merged as df56d325)

Page 54, fix round 5 (15 Nov, `42755024`):
- cause descriptions read-only for every reader (owner D28);
- phone rows for causes and logic-tree nodes;
- aligned cause codes;
- helps in glossary words, with the parts the rulings require.

## Page 55 — Valuation, fix round 5 (15 Nov 2026; merged as 30a059de, 25b4195e)

Page 55, fix round 5 (15 Nov):
- `03a234ba`: the server's in-force rule for valuation policy versions plus the additive `validUntil`;
- `b63fd888`: Valid ends where use ends; one "In force"; card titles (owner D28); the tab row's end link on its own line on a phone; one outlined Retire…; unfolded one-control bands;
- `4f511424`: OpenAPI.

## Page 30 — Event page, fix round 6 (15 Nov 2026; merged as 3d9fd185, 73505453)

- 15 Nov, fix round 6, page 30 (`4ae03f0d`, `fc9cefa6`): owner D30 — a valued zero stores its reason (`zero_reason` on run and approved line valuations, migration `ValuationZeroReason`), the event's attributed losses send it, and the card reads "0.00 USD · no lost sale: demand was not constrained".

## Page 50 — Codes & failures, fix round 6 (15 Nov 2026; merged as 2e76a9b1)

15 Nov 2026, fix round 6, page 50 (`023e2835`): the moved status rules card no longer says "server"; the hygiene test has no exception left.

## Page 62 — Admin panel and settings, fix round 6 (15 Nov 2026; merged as 3240991c)

15 Nov 2026, fix round 6, page 62 (`77da3e28`, `023e2835`): a proposed loss accounting version reads "Proposed" in the shared info tone with its glyph, as the inbox; the Admin panel's and the custom attribute page's own refusals use the current words under "Administration"; the scope header says "time zone".

## Page 63 — Audit log, fix round 6 (15 Nov 2026; merged as 672a5ddc, 7210f378)

15 Nov 2026, fix round 6, page 63 (`7f2860cc`, `fb57bb31`): an action on a record reads as the action in the audit summary ("Approved loss accounting version · …"), stored entries included; the audit pages' own refusals use the current words under "Administration".

## Page 37 — Month close, fix round 7 (15 Nov 2026; merged as a19ff44f)

`2026-11-15` · Page 37 Month close · fix round 7 (owner D31), branch `redesign/fr7`, commits `ab66e37d` (backend), `bb28b322` (page), `a52d062c` (OpenAPI). 37.5: only ended days count as days without a plan or target, and the note says "of the days that have ended". 37.6: every declared-run period counts; one without an OT target shows "Declared target missing" and holds the close. 37.8: `uncertifiedDayCount` from the server. Shared: `closeCoveredSql` (My work, SLA, Dashboard, reports), `PeriodWorkflow` opt-in. No migration.

## Page 38 — Measurement uncertainty, fix round 7 (15 Nov 2026; merged as d314d90f, 39f6dd31)

`2026-11-15` · Page 38 Measurement uncertainty · fix round 7 (owner D31), branch `redesign/fr7`, commits `ddef7677` (backend), `1f3892cb` (page), `a52d062c` (OpenAPI). 38.7: a stale tolerance warns in the owner's words, warning tone and glyph. 38.6: the read's new `uom` gives an absolute tolerance without a budget its unit. No migration.

## Page 40 — Reports, fix round 7 (15 Nov 2026; merged as 042d213c)

`2026-11-15` · Pages 39 Dashboard and 40 Reports · fix round 7 (owner D31, 37.7), branch `redesign/fr7`, commit `ab66e37d`. Data coverage, the OEE uncovered groups and bad actors read `closeCoveredSql`: a declared-run period counts as covered, as in the month close. No frontend change; no migration.

## Page 42 — Approval detail, fix round 8 (15 Nov 2026; merged as 846d3250, 6589786f)

- **15 Nov 2026 — Page 42 Approval detail, fix round 8 (UI review 42.5), commits `9c63887b` (backend), `843c4668` (page), `7ebc80a4` (OpenAPI).** A decided record's What changes reads against the predecessor in force when it was decided (never "New record" after a Supersede; a decided rule activation against its previous version). A returned RCA closure, a reopened investigation, a reopened month step and a returned plan version read as decided ("Returned", "Reopened", "Returned to author") with who, when and the reason, from the workflow history. A rule's retire reason is stored (`rules.retire_reason`, migration with down) and shown; older retired rules read "Not recorded". The closure's self-decision flag uses the shared participant rule, team members included. Additive OpenAPI: decision word `reopened`, optional retire body.

## Page 59 — Enhanced historian, fix round 8 (15 Nov 2026; merged as bb83759d)

- **15 Nov 2026 — Page 59 Enhanced historian, fix round 8 (UI review 59.2), commit `ec454978`.** Cause found: the read-only capture blocks every POST, and the trend reads stored samples through the read-only `POST /v2/signals/:id/preview`; `EXT1-State` is an MQTT signal whose samples end on 18 Oct, so the captured window had none. No server defect, no PI outage. The shared error map no longer says "server" anywhere on screen ("Cannot connect", "The request could not be completed", "the historian (PI)"). Recapture needs the preview POST allowed and a window with samples.

## Page 5 — OEE, fix round 9 (15 Nov 2026; merged as 86e24e13)

- **15 Nov 2026 — Page 5 OEE (shared with page 40), fix round 9 (fix round 7 follow-up, owner D31), commit `a5ee5755`.** An OEE row or unit without plan or declared target reads "No approved plan or declared target covers this period", in line with the month close. Words only.

## Page 13 — Downtime overview, fix round 9 (15 Nov 2026; merged as 9ba56bee)

- **15 Nov 2026 — Pages 13, 16, 17 Downtime, fix round 9 (fix round 7 follow-up, owner D31), commit `52d97692`.** The coverage clause and its helps read "No approved plan or declared target covers this period", in line with the month close; the figures already counted declared periods. Words only.

## Page 19 — Investigation workspace, fix round 9 (15 Nov 2026; merged as 82f3e628)

- **15 Nov 2026 — Page 19 Investigation workspace, fix round 9 (owner D35), commit `5f4e632e`.** A rejected closure reads "Closure rejected" in the history and "if the closure is rejected" in the causes lock, the word of its button and of the approval page's "Rejected".

## Page 21 — Bad actors, fix round 9 (15 Nov 2026; merged as 1e1aa098)

- **15 Nov 2026 — Page 21 Bad actors, fix round 9 (fix round 7 follow-up, owner D31), commit `9c87f7da`.** The periods the figures leave out read "no approved plan or declared target covers them", in line with the month close. Words only.

## Page 40 — Reports, fix round 9 (15 Nov 2026; merged as a77c4c04)

- **15 Nov 2026 — Page 40 Reports, fix round 9 (fix round 7 follow-up, owner D31), commit `8bc07eaa` (and `a5ee5755` shared).** The OEE note, row and help read "no approved plan or declared target", in line with the month close. Words only; a source guard keeps every close-rule note on the same phrase.

## Page 42 — Approval detail, fix round 9 (15 Nov 2026; merged as 5b3062be)

- **15 Nov 2026 — Page 42 Approval detail, fix round 9 (owner D35; fix round 8 follow-ups), commits `ceb73912` (backend), `c0af4e26` (page).** A rejected RCA closure reads "Rejected" (stored `returned`), with the toast "Closure rejected". A reopened month reads "Reopened" only on steps the reopen undid; a step still pending reads "No longer pending". A decided record's What changes heads its value column with the decision ("Approved", "Rejected", "Returned", else "Value") and, without a predecessor, reads "First version: no version before it." No migration, no OpenAPI change.

## Page 50 — Codes & failures, fix round 9 (15 Nov 2026; merged as 148fd771)

- **15 Nov 2026 — Page 50 Codes & failures, fix round 9 (owner D35), commit `15f9d178`.** The Retire rule dialog asks the same optional "Why" as Activate; the text is sent as the retire reason, kept with the rule and shown on its decided approval. No backend change.

## Page 59 — Enhanced historian, fix round 9 (15 Nov 2026; merged as badfd8ea)

- **15 Nov 2026 — Page 59 Enhanced historian, fix round 9 (UI review 59.4–59.6), commit `aa7abc19`.** The trend names each signal it does not draw (states with their names, text values, no samples in the period) instead of an empty frame or a silent legend; the time axis spans the chosen period, thins its ticks to the width and marks the date where the day changes.

## Chart pass — Dashboard, PLA and Downtime charts, fix round 8 (15 Nov 2026; merged as 0978cb10, 3594bcd7, 793461c8, 6b6db5f5)

15 Nov 2026, chart pass (UI review 39.5, D16; owner D34): time axes in the short plant date on a time scale; slots and lines break over missing days (never zero-filled, never joined across a gap); Pareto ticks never clipped (the reason code, axis sized to fit, the full name in the tooltip and the line under the chart); treemap tiles named only where the name fits, the label in the theme's text token; legend text in text.secondary. Series colours kept industry standard (D34: red for unplanned and loss, the established downtime and loss colours); one shared colour map for the two OEE trends. Charts: Dashboard (Plan trend, Downtime trend, Pareto, Where production was lost, MTBF months), Downtime pages 13–16 and the page 14 timeline axis, PLA page 4 OEE trend and the Unaccounted trend axis, the loss treemap.
