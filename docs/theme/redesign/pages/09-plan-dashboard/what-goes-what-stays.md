# Page 9 — Period accounting: plan dashboard (`/period-accounting` → `/plans/:planId`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12. The recommended option is taken at every decision and recorded as a ruling below. Nothing is built yet.

Sample: `sample.html`. Use `?state=live | mixed | empty | error` to pick the state, `&help=grid` to open the card's help dialog, `&select=open` to open the plan selector, and `&theme=night` for Night.

Figures in the sample:
- Live: the plan, its version and window, and the three 17 Oct rows (HDPE-TRAIN, admin, baseline captured 10 Nov before page 1: `docs/theme/redesign/evidence/baseline/light-1440/plans__planId.png`).
- Illustrative: every `mixed` row (a November plan with draft, in-review, stale, overdue and not-calculated periods), the two extra plans in the open selector, and the empty and error states. HDPE-TRAIN has one plan, and all three of its periods are approved and balanced.

Before screenshots: `…/evidence/baseline/light-1440/plans__planId.png` (the page) and `period-accounting.png` (the menu entry on HDPE-TRAIN, which lands on the plan list with a toast because no plan is valid today). Live captures at 1440 / 1000 / 390 come with the build. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

This is the first **object page** of the redesign. The plan is the object, so the page gets a band with the plan selector first, as the owner's page rules ask. It has no PLA tab row (Period accounting is its own sidebar entry, not one of the eight PLA views).

Shared pieces, said once (each changes everywhere it is used):
- `ObjectSearchSelect` gets an opt-in single-choice mode (the PLA Units field keeps its multi-choice mode).
- `VersionStateBadge` gets the tone glyph: plans list, plan page, profile, rate, FX and calendar versions show it too.
- `SlaBadges` gets the tone glyphs: the period page's SLA panel and My work › Periods (`month-close/my-periods-tab.tsx`) show them too.
- `/plans/…` paths move from the "Plans" sidebar entry to "Period accounting": the sidebar highlight, the route gate title and the first breadcrumb of pages 10–12 follow.
- From page 6 (reused, created there or here, whichever builds first): `RESIDUAL_STATE_TONES`, the tone-to-glyph helper, `WorkflowBadge` / `ResidualBadge` (`pla-analytics/tabs/period-cells.tsx`) and `formatShortDate(…, withYear)`.

## What is there today (code)

Code:
- Route: `app/routes/production-planning.tsx` (`/period-accounting`, `/plans/:planId`); gate from the menu item that owns the path (`app/routes/route-gates.ts`: today "Plans", `canViewAnalysis`).
- Menu entry: `features/shell/period-accounting/period-accounting-page.tsx`, `period-accounting-target.ts` (one active approved plan → `/plans/:id`, none or several → `/planning` with a toast).
- Page: `features/plan-dashboard/plan-dashboard-page.tsx`.
- Components: `components/period-grid.tsx`, `period-grid-columns.tsx`, `period-grid-filters.tsx`, `plan-summary.tsx`; `sla/sla-badges.tsx`.
- Models and hooks: `hooks/use-plan-context.ts`, `hooks/use-period-grid.ts`, `model/period-grid-params.ts`, `model/grid-notes.ts`, `model/period-row-label.ts`, `model/period-regime.ts`, `model/period-title.ts`, `model/plan-meta.ts`, `model/display.ts`, `model/sla-labels.ts`.
- Data: `usePlan` (`GET /v2/production-plans/:id`), `usePeriodGrid` (`GET /v2/period-summaries`, keyset 20), `usePeriodSummaryList` (same endpoint with `residualStates`, append "Show more"), `useLossAccountingMode`.
- Server: `v2/period-overview/period-summary.view.ts` (figures, residual state, workflow state), `v2/close/period-sla.view.ts` (Due).

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Plans › Extruder1 HD5502 — 17 Oct 2026 · period accounting". h1 "Extruder1 HD5502 — 17 Oct 2026 · period accounting". Meta line "HDPE Extruder 1 · Version 1" and the badge "Approved" (tone, no glyph). Back target `/planning` |
| Tabs | "Periods" (default) · "Plan" (`?tab=plan`), shadcn `Tabs` |
| Periods card | Title "Production periods" with an ⓘ toggletip holding the grid note ("Plan ledger. Attributed = losses explained by loss lines; Unaccounted = gap − attributed − tolerance adjustment (calculated by the server)."; the declared variant; "Each row is one plant day."). Filters with visible labels: **Workflow state** (All · Not calculated · Draft · In review · In review (inputs changed) · Approved; `?state=`), **Unaccounted** (All periods · Unaccounted only · Above tolerance (unaccounted, over-accounted, conflict); `?residual=`), **Figures of** (Current revision (draft, in review or approved) · Approved revision only; `?view=approved`), **Go to date** (plant date within the plan; `?date=`) with "From plan start" while a date is set, and the notice "<date> is outside this plan (<min> – <max>): showing it from the plan start." |
| Grid | Compact report table, 20 rows a page (keyset; pager "Rows per page", range "1–20", First / Previous / "Page 1" / Next). With an Unaccounted filter: append list ("Showing 20", "Show more"). Columns: Period ("2026-10-17 · A" and "06:00" below; "2026-10-26 · Day" for a day period) · Target ("224.00 t") · Actual ("189.00 t", below "100 % covered" or "no actuals") · Gap · Attributed · Unaccounted ("0.00 t", below the state word; red for Unaccounted, Over-accounted, Conflict) · Data quality ("Complete", "Partly measured, Estimated", or "—") · Inputs (header "Declared (OT)" when every listed row is declared; "Open", "Inputs complete", "Reconciled") · Workflow (badge, tone only) · Due (stage word "To submit", "To approve", "Waiting for data", "Production day not ended" or "Approved"; due date-time; badges Overdue, Waiting for data, Escalated to <role>, Rejected n×) · Calculated ("2026-10-18 19:39 (+03:30 Asia/Tehran)" or "not yet"). A row opens `/plans/:planId/periods/:periodId` (row label "Open period 2026-10-17 · A") |
| Plan tab | Section "Version 1 · Approved": "Window 2026-10-17 06:00 (+03:30 Asia/Tehran) → 2026-10-18 06:00 (+03:30 Asia/Tehran)", "Quantity-based; header target 224.00 (in the unit of each slice's profile)", "Plan periods generated." (or "not generated yet."), link "Open the plan (versions, preview, approval)" to `/planning/plans/:planId` |
| States | No plant: "Choose a plant to open its plans." Plan loading: header "Period accounting" and a skeleton. Plan error: header "Period accounting" and the error with the detail "This plan has no versioned plan yet. Create it under Production › Plans to account its periods." and **no Retry**. Grid: loading skeleton, error with Retry, empty "No production periods match these filters." or "No production periods in the plan window yet: generate and approve the plan first." |
| Menu entry `/period-accounting` | Header "Period accounting" with a loading or error state (Retry), then a redirect; the toast "No plan has an approved version valid today. Choose a plan and open its "Periods"." or "Several plans …" |

By role:
- admin, reza, sara, leila, farid, neda, mina, arman, darya, kamran, maryam, bahram, shirin: the same page. Nothing on it depends on money or on a write role; submit, approve and certify sit on the period page (page 10).
- omid (operator) cannot open it: the route needs `canViewAnalysis`, the sidebar does not list "Period accounting", and a pasted link shows the route gate.

### Items hidden today

- The whole Plan tab (version, window, basis, header target, generation state, the link to the plan's page) behind a tab.
- The grid note behind the ⓘ.
- The sidebar highlights **Daily operations › Plans** on `/plans/:planId`, although the page is opened from **PLA › Period accounting** (`activeAlso: ['/plans/']` on the Plans item).
- Response fields shown nowhere: `plan.toleranceAdjustment`, `plan.overAccounted`, `plan.overproduction`, `plan.tolerance`, `plan.flags`, `revision`, `publishedRevision`, `run.status`, `sla.policyVersion`. None is added to the screen; the SLA policy version and the run rule go into the help (D10).

### Repetitive text

- The plan name three times: breadcrumb, h1 and (on the period page) the back link.
- "Version 1" and "Approved" in the header meta and again as the Plan tab's section title.
- The unit after every figure ("224.00 t" × 5 columns × every row).
- "(+03:30 Asia/Tehran)" on every Calculated cell; the shell header already names the zone.
- "Approved" twice per approved row: the Workflow badge and the Due stage word.
- "Waiting for data" twice in a held period's Due cell: the stage word and the badge.
- "not yet" under Calculated beside the Workflow badge "Not calculated".
- Long option texts that repeat what the label says ("Current revision (draft, in review or approved)").

### Defects found while reading

1. The plan error offers no Retry (S8), and its detail ("This plan has no versioned plan yet …") is shown for any error that has no friendly message, including a server failure.
2. The sidebar highlight (above) contradicts the menu entry the user clicked.
3. The `/period-accounting` entry on HDPE-TRAIN always lands on the plan list: the plant's only plan covers 17 Oct, and the 43 later periods have no plan. Not a layout defect; flagged out of scope in `build-tasks.md`.
4. A row opens the period on its **current** revision even when the grid shows **approved** figures, so the period page can show other figures than the row clicked (pla-sme D2 / D4). Back from the period returns to the unfiltered grid.
5. `route-inventory.md` lists approve / reject / correction dialogs and a waterfall for `/plans/:planId`; they live on the period page (`period-workspace.tsx`). The inventory row is stale.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb, back link and meta line under the title | Header becomes eyebrow "Production loss analysis" + title "Period accounting" (ruling 1). "Plans" moves to the band end as "Plans ↗" (ruling 9); the meta line "HDPE Extruder 1 · Version 1" and its badge move into the band (ruling 6) |
| 1 | The plan name in the h1 | The plan selector in the band shows it (ruling 3); the browser tab title keeps "<plan> · period accounting" |
| 6 | Tab row "Periods · Plan" | Gone (ruling 7): one question. The Plan tab's facts are regrouped: its title "Version 1 · Approved" was the meta line again (now in the band, ruling 6); window, basis and header target → foot strip (ruling 20); "Open the plan (versions, preview, approval)" → band end "Plan ↗" (ruling 9); "Plan periods not generated yet." → the grid's empty state (ruling 7) |
| 4 | Visible labels "Workflow state", "Unaccounted", "Figures of" | Screen-reader names (`aria-label`); the fields are named by short options (ruling 8) |
| 4 | Long option texts "(draft, in review or approved)", "(unaccounted, over-accounted, conflict)" | The card's help, under "Filters" (rulings 8, 10) |
| 7 | The ⓘ beside "Production periods" | One help button for the card (D10, ruling 10) |
| 8 | Unit after every figure | Column headings "Target (t)", "Actual (t)", "Gap (t)", "Attributed (t)", "Unaccounted (t)" while every row on the page has one unit (ruling 11) |
| 11 | "Approved" stage word on approved rows; "Waiting for data" stage word beside its badge | The Workflow badge and the Waiting badge say it (ruling 14) |
| 12 | "(+03:30 Asia/Tehran)" per row | Named once in the shell header (ruling 15) |
| — | "not yet" under Calculated | "—"; the Workflow badge "Not calculated" says it (ruling 14) |
| — | Red text on the Unaccounted figure | The state badge carries the tone (ruling 12) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 2 | Plan | No selector (only via the plan list) → band: search field with dropdown, ‹ newer / › older plan of the unit (rulings 3, 4) |
| 3 | Unit, version and state | Header meta "HDPE Extruder 1 · Version 1" + badge (tone) → band, after the selector and steppers, same words (`planMetaText`) + badge with tone, glyph and word (rulings 6, 13) |
| 4 | Grid filters | Inside the card, labelled → band, unlabelled: "All workflow states", "All Unaccounted states" / "Unaccounted only" / "Above tolerance", "Current revision" / "Approved revision only", "Go to date" (labelled) and "From plan start"; the outside-plan notice stays under them (ruling 8) |
| 5 | Exits | Back link "Plans" and the Plan tab's link → band end: "Plan ↗" (outlined, main exit) then "Plans ↗" (flat) (ruling 9) |
| 9 | Unaccounted state | Word under the figure (red when blocking) → `StatusBadge` from `RESIDUAL_STATE_TONES`: Balanced, Within tolerance success; Unaccounted, Over-accounted, Conflict danger; Overproduction, Not computable neutral (ruling 12) |
| 10 | Workflow badge | Tone and word → tone, glyph and word (ruling 13) |
| 11 | Due cell | Stage word + "2026-10-18 06:00" + badges → stage word (none for Approved, none beside the Waiting badge) + "18 Oct 06:00" + badges with glyphs (rulings 14, 15) |
| 12 | Dates | Period "2026-10-17 · A" → "17 Oct · A" (year added when the plan window crosses a year); Calculated "2026-10-18 19:39 (+03:30 Asia/Tehran)" → "18 Oct 19:39" (ruling 15) |
| 13 | Foot strip | None → "17 Oct 2026 06:00 – 18 Oct 2026 06:00 · Quantity-based · header target 224.00 (unit of each slice's profile)" and "Next: Month close →" (ruling 20) |
| 14 | Row drill | `/plans/:planId/periods/:periodId` → the same, plus `?view=approved` while the grid shows approved figures, and the grid's filters handed to the period page for its Back (ruling 19) |
| 15 | Sidebar | "Plans" highlighted → "Period accounting" highlighted (ruling 2) |
| — | Plan error | No Retry → Retry; the band stays above it so another plan can be chosen (ruling 5) |

## What stays

**Grid**
- Every column and its server figure: Period (with the shift start time below), Target, Actual with "x % covered" / "no actuals", Gap (signed), Attributed, Unaccounted (signed) with its state, Data quality, Inputs / Declared (OT), Workflow, Due with Overdue / Waiting for data / Escalated to <role> / Rejected n×, Calculated.
- The column order, which follows the statement (planned, actual, shortfall, …, unaccounted).
- Row click and keyboard opening of the period, and the row's accessible name ("Open period 17 Oct · A").
- Per-row regime: "Day" for a whole-day period, the shift name otherwise; "Declared (OT)" and the declared note only when every listed row is declared (`listRegime`).
- 20 rows a page (keyset), the pager as today (range "1–20" stays because the list has no page count; T12 rule), the residual-filtered append list with "Showing 20" and "Show more".
- Empty texts, loading skeleton, error with Retry; compact density and sizes (D2-2).

**Filters**
- Every filter, option and URL parameter (`state`, `residual`, `view`, `date`), the plan-window bounds of "Go to date", "From plan start" and the outside-plan notice.

**Plan facts**
- Version number and approval state, unit, window, basis, header target and its unit note, the not-generated fact, the link to the plan's page, the link to the plan list.

**Page frame**
- Route, gate capability (`canViewAnalysis`), `/period-accounting` resolution and its toasts (B-5), plant-required state, `Page width="wide"`.
- Test ids the specs read: `plan-dashboard-v2`, `period-grid`, `period-row` (with `data-period-id`, `data-residual-state`, `data-workflow`, `data-grain`), `cell-target`, `cell-actual`, `cell-gap`, `cell-attributed`, `cell-residual`, `cell-due`, `sla-badges`, `sla-overdue`, `sla-waiting`, `sla-escalated`, `sla-rejections`, `grid-residual`, `grid-go-to-date`, `grid-date-clear`, `grid-date-outside`, `version-state`; field ids `gridWorkflow`, `gridResidual`, `gridView`, `gridDate`.

No chart, KPI tile, money figure or workflow action is on this page. The day accounting, reconciliation summary, waterfall, shared `LossAccountingStatement`, submit / approve / certify and separation-of-duties gates are on the period page (page 10) and are not touched here.

## Rulings (D12: recommended options taken)

1. **Ruling: the header is the eyebrow "Production loss analysis" and the title "Period accounting". No breadcrumb, no back link, no meta line. The browser tab keeps "<plan> · period accounting" (`periodGridTitle`), and so does the period page's back link until page 10.**
   - Why: owner header rule (eyebrow + title only). On an object page the selector names the object, so the plan name is said once, in the band. The tab title keeps open tabs apart (QA re-test N5's reason for one grid label).
   - Cost if wrong: the h1 no longer equals the period page's back-link text; page 10 aligns it in its own phase.

2. **Ruling: `/plans/…` belongs to the PLA entry "Period accounting": `activeAlso: ['/plans/']` moves from "Plans" to "Period accounting" in `navigation-items.ts`.**
   - Why: the user opens the page from PLA › Period accounting and the page-order lists it there; today the sidebar lights Daily operations › Plans (defect 2). Both entries need `canViewAnalysis`, so no access changes.
   - Shared: the route gate title on `/plans/…` reads "Period accounting", and the first breadcrumb on pages 10–12 becomes "Period accounting" (to `/period-accounting`). Three tests change (`build-tasks.md`). It reverses the 2026-10-12 engineering default "active on /plans/… too" for the Plans item, which predates the PLA entry (2026-10-18).
   - Cost if wrong: one line back.

3. **Ruling: the band starts with the plan selector: `ObjectSearchSelect` in a new opt-in single-choice mode, `aria-label` "Plan", showing the plan's name.**
   - Options: every plan of the plant from `usePlans()` (200 a page, server order). The label is the plan name, followed by " · <unit>" when the plant has more than one unit. When the server has more pages, they load when the list opens.
   - Choosing a plan opens `/plans/:id` with the same `state`, `residual` and `view`; `date` is dropped (it belongs to the old plan's window).
   - Why: owner page rule for object pages (selector first, search field with dropdown, no registry list or Clear). Today switching plans means going back to the plan list.
   - This is the SME "ask" O3, resolved by D12.
   - Cost if wrong: the selector duplicates the plan list's job; the list stays one click away ("Plans ↗").

4. **Ruling: ‹ › steppers beside the selector: ‹ the newer plan, › the older plan of the same unit, by window start. Disabled with a reason: "No newer plan for this unit" / "No older plan for this unit". › past the oldest loaded plan loads the next page.**
   - Why: owner band rule ("‹ newer, › older, › past oldest loads more"); plans are made every period (owner 21 Oct), so the step is month to month or day to day. Ordering by date is presentation, no figure is computed.
   - Part of the SME "ask" O3, resolved by D12.
   - Cost if wrong: two buttons.

5. **Ruling: the band (plan selector, steppers, exits) renders while the plan loads and when it fails, so another plan can be chosen. The plan error gets Retry. The detail "This plan has no versioned plan yet …" is shown only when the server answers 404.**
   - Why: pla-sme S8 (one error, one Retry per failed request) and defect 1. A design-system rule: keep the selected context while loading.
   - Cost if wrong: none.

6. **Ruling: today's meta line moves whole into the band, right after the selector and steppers: "HDPE Extruder 1 · Version 1" (`planMetaText`, unchanged) and the version state badge.**
   - Why: the object's unit, version and state belong beside the object; a Draft or Submitted plan version is a warning that must stay at the top (invariant 20), not only in the foot strip. Said once (the version and state were in the meta line and again in the Plan tab title).
   - Cost if wrong: none.

7. **Ruling: the tabs "Periods · Plan" go. The page answers one question; the Plan tab's four facts are the object's identity and regroup as in "What goes". `?tab=plan` links still open the page (the parameter is ignored).**
   - "Plan periods generated." goes: listed rows say it. When `periodsGeneratedAt` is null the grid's empty state reads "Plan periods not generated yet: generate and approve the plan first." (today: "No production periods in the plan window yet: generate and approve the plan first.", which stays for a generated plan with no periods).
   - Why: owner rule, tabs only for several distinct questions; one question → regroup. Nothing is removed.
   - Cost if wrong: one word change, recorded in `word-changes.md`; `tab-periods` / `tab-plan` test ids go (no spec reads them).

8. **Ruling: the four grid filters move into the band, unlabelled and named by short options.**
   - Workflow state: "All workflow states", then the five states as today.
   - Unaccounted: "All Unaccounted states", "Unaccounted only", "Above tolerance".
   - Figures of: "Current revision", "Approved revision only".
   - Go to date keeps its visible label (a date field has no options to name it) and "From plan start"; the outside-plan notice is the band's last line.
   - `aria-label`s "Workflow state", "Unaccounted", "Figures of"; ids `gridWorkflow`, `gridResidual`, `gridView`, `gridDate` and test ids kept; URL parameters unchanged.
   - The removed parentheses go into the help's "Filters": Current revision = the open revision (draft or in review), else the approved one; Above tolerance = Unaccounted, Over-accounted and Conflict.
   - Why: owner band rule (the page's own controls after the selector, dropdowns named by options). The grid card is the page's only card, so its filters are the page's.
   - Cost if wrong: the labels are only read by screen readers.

9. **Ruling: the band end holds "Plan ↗" (outlined, the main exit, `/planning/plans/:planId`) and "Plans ↗" (flat, `/planning`).**
   - Why: owner band rule (main exit outlined with ↗, others flat with ↗). "Plan ↗" is today's "Open the plan (versions, preview, approval)"; "Plans ↗" is today's back link. Both open for every role that opens this page.
   - Cost if wrong: none.

10. **Ruling: one help button on "Production periods" (D10), replacing the ⓘ. The dialog has "What it shows", "How the figures fit together", "Figures", "Filters", "Where the rows lead", "When figures are missing" and "Data basis".**
    - "What it shows" carries the grid note for the listed rows' regime (`gridNote(listRegime(...))`): plan ledger, declared variant, "Each row is one plant day."
    - "How the figures fit together": Gap = Target − Actual (negative = above plan); Gap = Attributed + Tolerance adjustment + Unaccounted; the tolerance adjustment and the full statement are on the period page.
    - "Figures" names each column, the whole of "x % covered" (the lowest share of a product slice's time with measured actuals), the seven Unaccounted states and which three block submission, the Due stages and badges (server clock, SLA policy version from the rows), and "Calculated" (the finish time of the period's current calculation run; its start while it runs).
    - No "ISO 22400". The card is the shared `ReportCard` (`help`, `testId="period-grid"`).
    - Why: D10; pla-sme M4, M5, C3.
    - Cost if wrong: none.

11. **Ruling: the unit moves to the column headings, "Target (t)", "Actual (t)", "Gap (t)", "Attributed (t)", "Unaccounted (t)", while every row on the page has one unit. When rows of the page have different units, or one has none, the headings stay bare and each cell keeps its unit.**
    - Why: pla-sme M2 and invariant 13 (unit once per heading, never mixed); page 3 T7. The rows' unit is the server's; nothing is converted.
    - Cost if wrong: a heading that changes between pages when units differ by page.

12. **Ruling: the Unaccounted cell shows the signed figure and a residual state badge (tone, glyph, word) from the shared `RESIDUAL_STATE_TONES` and `ResidualBadge` of page 6. The red text on the figure goes.**
    - Why: owner visual rule (status from one shared source, tone + glyph + word); design system §13 rule 4 (values stay neutral, the badge carries state); page 6 ruling 8 named this grid as the next adopter.
    - Cost if wrong: none; same tones as `ResidualStateBadge` on the period page.

13. **Ruling: the Workflow badge (`WorkflowBadge`, page 6) and `VersionStateBadge` get the glyph of their tone from the shared helper (success ✓, info ⓘ, warning ⚠, danger ⚠; neutral none).**
    - Shared: `VersionStateBadge` is used on the plans list, the plan page and the profile, rate, FX and calendar version screens; they show the glyph too.
    - Why: owner visual rule (tone + glyph + word); page 6's helper, no second icon set.
    - Cost if wrong: a glyph on version badges before their pages' own phases.

14. **Ruling: the Due cell drops the stage word when another element already says it: none for stage "done" (the Workflow badge says Approved), and none beside the "Waiting for data" badge. "Calculated" shows "—" without a run (the Workflow badge says Not calculated). `SlaBadges` take the tone glyphs (Escalated gets the info glyph; Overdue keeps its warning glyph).**
    - Shared: `SlaBadges` is also the period page's SLA panel and My work › Periods; the Due-cell word rules stay in this grid's column.
    - Why: owner text rule, each fact once; `GRID_WORKFLOW_LABELS` and `SLA_STAGE_LABELS` say the same word.
    - Cost if wrong: an approved row's Due cell is "—".

15. **Ruling: dates follow the owner's short form with the plant calendar and digits: Period "17 Oct · A" with "06:00" below, "29 Oct · Day"; Due "18 Oct 06:00"; Calculated "18 Oct 19:39". The year is added when the plan window crosses a year. No zone per cell.**
    - `periodRowLabel` uses `formatShortDate(…, withYear)` (page 6's opt-in); Due and Calculated use `formatShortDateTime`.
    - Why: owner date rule ("7 Nov 11:45", zone named once); pla-sme M8.
    - Cost if wrong: one test expectation (`declared-mode.test.tsx`).

16. **Ruling: "Attributed" keeps its name.** The help says: Attributed is the loss the period's lines explain after recovery, bridge lines included; on the accounting statement it is Net accounted loss plus the bridge part of Tolerance adjustment, so the two can differ when a period has bridges. Unaccounted is the same figure on both.
    - Why: invariant 17 and pla-sme M6 (same word, same field): the grid's `attributed` (`reconcile.ts`) counts bridge lines, the statement's `netAccounted` does not (`loss-statement.ts` adds bridges to the tolerance row). Renaming it "Net accounted" would give one word two figures.
    - Cost if wrong: none.

17. **Ruling: no Tolerance adjustment column is added. The identity Gap = Attributed + Tolerance adjustment + Unaccounted is in the help, and the period page shows the full statement one click away.**
    - Why: owner rule, nothing added; tolerance defaults to zero (HDPE-TRAIN: "Tolerance: none"), and the residual state already says when a balance is out of tolerance.
    - This is the SME "ask" C3, resolved by D12.
    - Cost if wrong: with a non-zero tolerance adjustment the identity cannot be checked from the grid alone.

18. **Ruling: cells keep "—" for a missing figure; the reasons are in the help's "When figures are missing": no target, no actuals yet ("no actuals" under Actual), product slices with different units (the server never adds them; the state reads Not computable), no calculation yet (Not calculated).**
    - Why: invariant 10 (missing is stated, never zero) within D10; adding a reason to every cell would add text to the grid.
    - Cost if wrong: the reason for a "—" takes one click.

19. **Ruling: a row opens the period with the grid's revision choice: `?view=approved` is added while the grid shows approved figures. The grid's search is passed in the navigation state (`gridSearch`) so the period page's Back can return to the filtered grid (page 10 reads it).**
    - Why: pla-sme D2 (the drill keeps the scope) and D4 (the target shows the same basis); defect 4. The period page already reads `view` (`periodSelection`).
    - Cost if wrong: a period never approved opens on "No accounting revision for this view yet", which explains itself.

20. **Ruling: the foot strip states the plan's window and basis once, "17 Oct 2026 06:00 – 18 Oct 2026 06:00 · Quantity-based · header target 224.00 (unit of each slice's profile)", and holds "Next: Month close →" (`/month-close`).**
    - Window instants on the plant clock with `formatShortDateTime(…, withYear)`; header target "—" when the plan has none, as today.
    - Why: owner foot strip rule (the selected item once, the forward link); month close is the next step of the accounting work after periods are approved (pla-sme §3.4), and it has the same gate.
    - The "Next" link is the SME "ask" O4, resolved by D12.
    - Cost if wrong: one link.

21. **Ruling: no card-level Provisional badge. Each row's Workflow badge is its marker; the grid keeps the report look without provisional (`GRID_LOOK`).**
    - Why: invariant 3 is met row by row and more precisely (a draft beside an approved row); one card badge would say less and repeat the rows.
    - Cost if wrong: none.

22. **Ruling: Data quality and Inputs stay text.** They are classifications (measured, estimated; open, reconciled), not workflow states; colouring them would add meaning (design system §13 rule 6).
    - Cost if wrong: none.

23. **Ruling: the `/period-accounting` resolver page gets the same header (eyebrow "Production loss analysis", title "Period accounting"). Its resolution rule, toasts and redirects stay (2026-10-18 B-5).**
    - Why: one header for the entry and its target.
    - Cost if wrong: none.

24. **Ruling: sizes, density and the pager stay. The grid stays compact (D2-2); 20 rows a page; the range "1–20" stays because the keyset list has no page count (T12, D11).**
    - Cost if wrong: none.
