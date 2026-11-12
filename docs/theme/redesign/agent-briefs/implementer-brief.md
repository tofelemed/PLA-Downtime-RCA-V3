# Implementer brief — one redesign page of Traverse Forge

You build ONE page of the page-by-page redesign of Traverse Forge (React 18, Vite, TypeScript strict, Tailwind 3, shadcn/ui, TanStack Query, Vitest 4; repo root D:/HMI_Project_Usama/ProAct, branch feat/forge-redesign). The owner has approved the page's proposal under standing approval D12 (docs/theme/redesign/plan.md §1).

## Your requirements (read first, in order)
1. The page folder named in your dispatch: `build-tasks.md` (your task list, tests and files — follow it), `what-goes-what-stays.md` (rulings), `sme-check.md` (fixes), `sample.html` (look).
2. Project rules: `CLAUDE.md` (size limits, no `any`, named exports, no console.log, tokens only, no business numbers in the browser, Logger), and the owner page rules: `C:/Users/Admin/.claude/projects/d--HMI-Project-Usama-ProAct/memory/owner-page-rules.md`.
3. Design system: `.claude/Skills/traverse-design-system/SKILL.md`. Domain: `.claude/Skills/pla-sme/SKILL.md` (and `downtime-sme` for Downtime pages).
4. The patterns already built on pages 1–3 — reuse, never copy: `src/features/ux-kit/card-help/` (CardHelp, one help button per card, D10), `ReportCard` (`help`, `titleHidden`, `id`), `AnalyticsCard` (`help`, `titleHidden`, `sharedStatus`; on PLA pages `info` becomes "What it shows" and "Data basis" is appended), `components/snapshot-status.tsx` + `model/snapshot-basis.ts` (one warning note), `ux-kit/report-look/warning-note.tsx`, `components/view-row.tsx` + `model/view-modes.ts` (`nextViewMode`, `viewHref`) + `PlaFootStrip views`, `components/scope-actions.tsx` (band end; only "Reports & exports ↗" money-gated), `components/loss-table.tsx`, `ux-kit/data-table` (`footer`; pager shows the range only without a page count), `lib/dates/short-date.ts` (`formatShortDate`, `formatShortDateRange`, `formatShortDateTime(…, withYear)`), `components/loss-breakdown-fields.tsx` (sr-only labels, options named "By …"). Page 3 tests show the test harness: `src/features/pla-analytics/page3-loss-breakdown.test.tsx`, `statement/statement-page.test.tsx`.

## How to work
- Test-first for every task: write the failing test, run it, implement, run it green. Vitest must run from the uppercase drive: `cd "D:/HMI_Project_Usama/ProAct" && npx vitest run <file or folder>` (a lowercase `d:` cwd fails every suite). Run a folder or a few files at a time, never the whole suite. Some tests time out only under load (availability-captions, oee-section, administration-routing): re-run them alone before calling them failures. Three tests in `pla-analytics-model.test.ts` (7-day window fallbacks) failed before this work: leave them.
- Files ≤ 400 lines, components ≤ 150, functions ≤ 40 lines and ≤ 4 parameters; pure helpers in `model/` files (react-refresh lint rule: components files export components only).
- Typecheck: `npx tsc --noEmit -p tsconfig.app.json` (must be 0 errors). Lint the files you touched: `npx eslint <files>` (0 errors; no new warnings in your files).
- Update existing tests that assert old wording only when the new wording is what the rulings say; never weaken an assertion to pass.
- Do not edit `src/components/ui/*`, `.env*`, migrations, generated files, or anything under `.claude/` or `docs/theme/redesign/plan.md`. Do not run the app, build, Docker, git push, or delete files. Do not dispatch subagents.
- Never sign in to the app or the API and never write a token, password or login response to any file.
- Shared component changed → it changes everywhere it is used; run those consumers' tests too.
- When a ruling cannot be built as written (missing data, backend needed), do not invent: leave it, and list it in your report.
- Commit locally when all your tests, typecheck and lint pass: `git add` only the files you changed or created for this page (never `xlsx from sme/`, never `.claude/worktrees`, never `docs/theme/redesign/evidence`), message `redesign(forge/pla/<page-slug>): <one line>` with a short body listing what changed, ending with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Report
Write the full report to the report path in your dispatch: tasks done (with test names), files changed, test/typecheck/lint results verbatim (counts), rulings not built and why, anything the controller must do (screenshots, records). Return only: status (DONE / DONE_WITH_CONCERNS / BLOCKED), the commit hash, a one-line test summary, and concerns in one line each.
