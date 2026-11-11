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
