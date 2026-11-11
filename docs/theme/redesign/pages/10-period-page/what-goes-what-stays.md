# Page 10 — Period page (`/plans/:planId/periods/:periodId` and `/actuals`, `/review`, `/value`, `/history`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12. The recommended option is taken at every decision and recorded as a ruling below. Nothing is built yet.

Sample: `sample.html`. Use `?tab=reconciliation | actuals | review | value | history` to pick the tab, `?state=live | draft | error` for the state, `&help=statement` to open the statement's help dialog, `&select=open` to open the period selector and `&theme=night` for Night.

Figures in the sample:
- Live: the 29 Oct day period of HDPE Extruder 1 under the plan "Extruder1 HD5502 — 17 Oct 2026" (HDPE-TRAIN, admin, baseline captured 10 Nov before page 1: `docs/theme/redesign/evidence/baseline/light-1440/plans__planId__periods__periodId__.png`): planned 240.000 t, actual 208.000 t, shortfall 32.000 t, equipment downtime loss 32.000 t, gross and net 32.000 t, recovery and unaccounted 0.000 t, checks 0.00 t, "Tolerance: none", "Status: Capacity figures not available (declared basis)", "Stops cross-check: 41.53 t recorded in stops", Revision 2 · Approved, calculated 29 Oct 10:33, as of 10 Nov 14:11, previous period 28 Oct · Day, no next period in the plan. The two declared lines (20 t MECH-GEARBOX, 12 t FEED-STARVED) and the day certification at revision 2 come from the demo record of 29 Oct (`docs/DEMO_GUIDE_PLA_AND_DOWNTIME_JOURNEYS.md`).
- Illustrative: reason-code names, candidate states, waterfall bar labels, every figure on the Value and History & exports tabs, the draft state (revision 3, returned, not calculated), the error state and the extra periods in the open selector.

Before screenshot: `…/evidence/baseline/light-1440/plans__planId__periods__periodId__.png` (Reconciliation, admin). Live captures at 1440 / 1000 / 390 for every tab come with the build. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

This is an **object page**: the period is the object. It gets a band with the period selector first and ‹ › steppers, as the owner's page rules ask, consistent with page 9 (plan dashboard, the period's parent).

Shared pieces, said once (each changes everywhere it is used):
- `statementHelp` (`plan-dashboard/model/statement-help.ts`) gets opt-in `whatItShows` and `whenMissing` texts. The PLA Accounting statement, the Event Hub day card and the day statement keep today's texts.
- `Section` (`ux-kit/page-layout/section.tsx`) gets an opt-in `help` (one help button at the head's end, D10). Every other caller is unchanged.
- `BandSelect` (`pla-analytics/components/band-select.tsx`) gets an opt-in `reasonOf(value)`: an option with a reason is disabled and reads "<label> — <reason>". PLA bands are unchanged.
- `ResidualStateBadge` shows the server's residual state with the grid's words and tones (`RESIDUAL_LABELS`, `RESIDUAL_STATE_TONES` of page 6) and the tone glyph. It is also in the approve dialog.
- New tone maps in `ux-kit/labels/status-tones.ts`: `ADJUSTMENT_STATE_TONES`, `DISPOSITION_STATE_TONES`, `CHANGE_PROPOSAL_TONES`, `DAY_STATE_TONES`, `SLICE_FLAG_TONES`.
- `periodTitle` (browser tab of the period) uses the short date: "HDPE Extruder 1 — 29 Oct 2026 · Day".
- From page 9 (reused, built there): `ObjectSearchSelect` single mode, `periodRowLabel` short form ("29 Oct · Day"), `SlaBadges` glyphs, the `gridSearch` navigation state. From page 6: the tone-to-glyph helper, `RESIDUAL_STATE_TONES`, `formatShortDate(…, withYear)`.

## What is there today (code)

Code:
- Route: `app/routes/production-planning.tsx` (`/plans/:planId/periods/:periodId/*`, gate `canReachPeriodQuality`, title "Period accounting"; the adjustment and disposition forms are pages 11 and 12).
- Page: `features/plan-dashboard/period-page.tsx`; `components/period-detail.tsx` (URL `view` and `ledger`, reconciliation and accounting reads), `components/period-workspace.tsx` (sections).
- Header and frame: `components/period-header.tsx`, `period-neighbour-nav.tsx`, `detail-toolbar.tsx`, `month-lock-banner.tsx`, `period-draft-notices.tsx`, `period-section-nav.tsx`, `tolerance-badge.tsx`; `workflow/sticky-workflow-bar.tsx`; `ux-kit/scope-header.tsx`.
- Reconciliation: `components/reconciliation-summary.tsx`, `loss-accounting-statement.tsx` (page 2 look), `residual-state-badge.tsx`, `ledger-comparison.tsx`, `waterfall-panel.tsx`, `waterfall-chart.tsx`; `editor/*` (loss-line editor, candidates, derivation, manual lines and form, conflict dialogs).
- Actuals & quality: `components/actuals-provenance.tsx`, `source-segment-groups.tsx`, `source-substitution.tsx`, `quality-classes.tsx`; `adjustments/adjustments-section.tsx`, `adjustment-actions.tsx`; `dispositions/dispositions-section.tsx`, `disposition-actions.tsx`.
- Review & close: `workflow/workflow-bar.tsx`, `approve-revision-dialog.tsx`, `reject-dialog.tsx`, `reason-confirm.tsx`, `review-correction.tsx`, `bridge-review-panel.tsx`; `coding/coding-gate-panel.tsx`; `sla/sla-panel.tsx`, `hold-controls.tsx`, `sla-badges.tsx`, `sla-data-state.tsx`; `restatement/restatement-panel.tsx`; `day/day-certification-panel.tsx`, `certify-day-button.tsx`, `day-statement.tsx`, `day-coding-gate.tsx`.
- Value: `components/valuation-tiles.tsx`, `valuation-basis-note.tsx`, `valuation-breakdown.tsx`; `restatement/restated-value-note.tsx`.
- History & exports: `workflow/period-history.tsx`, `change-proposals-panel.tsx`, `propose-correction-dialog.tsx`, `export-panel.tsx`.
- Roles: `features/auth/server-role-sets.ts` (`PERIOD_WRITERS`, `REVISION_APPROVERS`, `DAY_CERTIFIERS`, `BRIDGE_WRITERS`, `ADJUSTMENT_APPROVERS`, `DISPOSITION_WRITERS` / `APPROVERS`, `STOP_VERIFIERS`, `CORRECTION_PROPOSERS`, `POSTING_DECIDERS`), `capabilities.ts`, `approval-gate.ts`; separation of duties in `model/display.ts` (`reviewGate`, `approveGate`, `bridgeGate`).
- Data: `useReconciliation` (`GET /v2/production-periods/:id/reconciliation?view=`), `usePeriodAccounting` (run, totals, as of), `usePlan`, `useProductionPeriod`, `useWaterfall`, `usePeriodSummaries` (neighbours), `useLossValue`, `usePeriodSla`, `useProductionDay`, `useApprovalActions`, `useChangeProposals`, `useRestatement`, `useLotDispositions`.

| Region | Controls and content |
|---|---|
| Page header | Breadcrumb "Plans › Extruder1 HD5502 — 17 Oct 2026 · period accounting › HDPE Extruder 1 — 2026-10-29 · Day" (analysis roles; none for an operator). h1 "HDPE Extruder 1 — 2026-10-29 · Day" (`periodTitle`, also the tab title). Description "Extruder1 HD5502 — 17 Oct 2026" (plan name). Back link: "Back to the event" (opened from an event's Periods tab), else "<plan> · period accounting" to `/plans/:planId`, or "Events" for an operator |
| Period header | h2 "2026-10-29 00:00 (+03:30 Asia/Tehran) → 2026-10-30 00:00 (+03:30 Asia/Tehran)". Right: "‹ 2026-10-28 Day" and "Next period ›" (disabled, hover "No later period of this unit in the plan"; the previous one says "No earlier period of this unit in the plan within the 7 days before this one"). Scope line: "HDPE Extruder 1", badge "Asia/Tehran (+03:30)", "Unit: t", "Baseline: Plan version 1", "Approved" / "Provisional", "As of 2026-11-10 14:11 (+03:30 Asia/Tehran) · just now". Badge row: "Revision 2 · Approved" (" · inputs changed" when stale), "Approved: revision 2", "Tolerance: none" (or "Tolerance: 0.5 % · expanded measurement uncertainty" with a disclosure: U, k, u_c, budget, calibration, review due, red lines when the budget failed), "Calculated 2026-10-29 10:33 (+03:30 Asia/Tehran)" or "Not calculated yet", "▸ Details" (calculation engine version, policy versions). Red line "Inputs changed after submission (…): recompute and resubmit." when stale. "Returned by <name>: <reason>" on a returned draft |
| Month lock | "Month October 2026 is locked — approved figures change only through a correction proposal. Month close" or "… is closing (quantities closed) — corrections of approved periods are paused …" |
| Toolbar | "Revision" [Current · Approved] ("No approved revision yet" beside a disabled Approved), "Ledger" [Plan · Capacity] (Capacity offered on declared periods too) |
| Draft notices | Retained draft "An unsaved loss-line draft is available from your earlier visit." (+ changed-figures sentence) with "Restore loss-line draft" / "Discard retained draft"; "Twenty unsaved period drafts are already retained …"; disclosure "Other unsaved period drafts (n)" with links and Discard buttons |
| Sticky strip | Pinned at the top while scrolling: badge "Revision 2 · Approved" (tone, no glyph), "Submit for approval" (draft, writers, not on Review & close) with its blockers ("Not calculated yet: recompute first." / "Stop coding is below the submission gate (n stops without a reason)." / "Unsaved loss-line changes: save or discard them on Reconciliation first."), recompute state, link "Approval, holds and day certification: Review & close" (analysis roles, not on Review & close), the last refusal |
| Unsaved note | "Unsaved loss-line changes. Return to Reconciliation to save or discard." on the other sections |
| Section nav | Links "Reconciliation · Actuals & quality · Review & close · Value · History & exports" (`aria-label` "Period sections"; an operator sees only Actuals & quality), then an h2 repeating the section name |
| Reconciliation | Capacity note "The reconciliation and the loss lines are always on the plan ledger …" (Capacity chosen). The statement (page 2 look: marker Approved / Provisional, one help button, "Accounting result" with the unit as heading, 10 rows + optional rows). Per product slice: residual badge "Within tolerance" / "Above tolerance" / "Not computable"; "Checks" Recovery (declared), Over-accounted, Overproduction, Tolerance threshold; "Status: <flags>"; "Stops cross-check: 41.53 t recorded in stops"; the equation layout for servers without a statement; "No calculated slices yet (recompute the period).". Disclosure "Raw calculation (before loss-line decisions)" with a sentence and a 12-row Plan ledger / Capacity ledger table (declared: "Not available: this plant accounts declared losses"). "Loss lines (plan ledger)" with "Discard changes" (confirm dialog) and "Save lines"; "Automatic candidates": kind badge, quantity, "counts as", basis and cause link, RCA chip, reason / impact or "Not coded" chip, state badge, "Start investigation for this loss line", "Candidate changed since the decision — save again", Decision select (Proposed · Accept · Adjust · Replace · Reject) with Quantity, Replacement kind and Reason; "How was this calculated?" (basis, window or shortfall and share, rate, cross-check, source event, evidence, flags). "Manual lines" with "Add manual line", rows, "No manual lines.", the form (Slice, Loss kind, Quantity (unit), reversal fields or "No event" / reason / "Reason code missing", events picker, evidence fields, Reason / comment, Add line, Cancel). "Tolerance adjustment line(s) written on submission: …". Problems, conflict dialog (Rebase on the latest). "Waterfall · plan ledger", badges "Closes to actual" / "Does not close — check the excluded slices" and "Unit: t", alert "Totals are incomplete — Slices left out: …", legend, chart, table Bar · Change · Running total, "Planned grade transition (within standard, already in the plan target): … — not a loss" |
| Actuals & quality | Disclosure "Actuals provenance" (closed): per product "Good … · gross … · from <method> · coverage 100 % · Complete", substitution note, quality classes, source segment groups (each a disclosure), "Problem: …" / "Note: …" findings. "Actuals adjustments" with the description "Corrections of the measured output; they count once a manager approver approves them.", "Propose adjustment" (writers), table Product · Corrects · Change · Basis · Reason · Evidence · Proposed by · State (· Decision: Approve / Reject…). "Product dispositions" with its description, "Record disposition" (disposition writers), table Lot · Product · Disposition · Quantity · Produced · Evidence · Recorded by · State (· Action: Approve / Reject… / "Correct this disposition…") |
| Review & close | Workflow box: "Read-only", Recompute, Submit for approval, Approve… (dialog: summary, comment), Reject… (dialog: "What has to change", failed lines), Cancel draft…, Reopen for revision…, recompute state, approve-gate sentence, the sentence "Submitting checks codes, unaccounted quantity, tolerance and coverage on the server; unsaved line changes are not submitted.", refusals. Correction text for a locked / closing month and "Propose a correction…". Current revision only: bridge review ("Bridge above the unit limit", findings, justification, "Confirm the bridge as second reviewer"), coding gate (verdict, counts, failed rules with links to the Event Hub, verification counts, "Verify this shift's stops" / "Verify this day's loss coding" with its dialog), SLA (stage word, badges, data state, "Pause for late data…" / "Data arrived…", due line, hold line, last rejection). Restatement panel. Production day panel ("Production day 2026-10-29", state badge, self-decided badge, "Certify the day" with dialog, the day's periods, "Day total (approved period): 208.00 of 240.00 t", Day accounting statement with its own marker and help, incomplete note, day coding gate, "You submitted a shift of this day; another manager certifies it.", reopened note) |
| Value | "Loss value · <view>" and the (hidden app-wide) currency switch; restated note; approved valuation view note with "Approved view" / "Current policy view (not approved)"; one tile per display currency (currency title, amount, valued status, reasons); "No valuation for this period …"; "Not priced: …"; status badge "Approved, reconciled value" / "Provisional value" / "Current policy view (not approved)"; "Provisional: includes a revision that is not approved."; "Breakdown" (economic impact) |
| History & exports | "Revision history" table When · Action · State · By · Reason; "Change proposals" cards (state badge, triggers, date, before / after, coding changes, comparison, affected exports, Accept… / Dismiss…), "Propose a correction…", "The month is open: correct this approved period with "Reopen for revision…" in Review & close."; "Export (approved figures only)" (approved revisions only): CSV and PDF, job status, "Details" with the SHA-256 checksum, Download |
| States | No plant: "Choose a plant to open its plans.". Plan loading / failed: header "Period" and the data state (no Retry). Period loading / failed: toolbar, section links and the data state with "No accounting revision for this view yet (the period is not calculated, or nothing is approved)." for any error, no Retry. Unknown section → Reconciliation; an operator on any other section → Actuals & quality |

By role (server role sets; the server decides, the screen hides what it would refuse):
- admin (SuperAdmin): every control; may approve and certify its own work (separation of duties bypassed).
- reza, maryam (manager_approver): recompute, submit, cancel draft (period writer); approve / reject (never their own submission, reopening or lines; bridge rule); reopen for revision; certify the day (not if they submitted a shift of it); approve adjustments; verify stops; propose corrections; holds.
- sara (production_accountant): period writer and revision approver (never her own work); the only bridge writer; confirms bridges as second reviewer; proposes corrections; records dispositions. No certify, no verify, no adjustment approval.
- leila, shirin (production_engineer): recompute, submit, cancel; propose adjustments; verify stops; record dispositions. No approve.
- farid (reliability_engineer): reads every section; "Start investigation for this loss line" (RCA writer). No period, disposition or approval action.
- neda (quality_approver): reads; records and approves lot dispositions (never her own).
- kamran (finance_approver): reads; decides the restatement posting. darya, mina, arman, bahram: read only.
- omid (operator): only Actuals & quality (any other section redirects there); records dispositions; band end "Events"; no Review & close link; no money is on that section. viewer: "Read-only".
- Money: the Value section is reached only with the analysis screens, and every analysis role may see money (`canViewMoney`), so no analysis user sees an empty Value.

### Items hidden today

- "Actuals provenance" behind a closed disclosure, although it is the first content of the Actuals & quality section.
- "Details" in the header: the calculation engine version and the policy versions.
- The tolerance justification behind the tolerance badge.
- "Raw calculation (before loss-line decisions)" behind a closed disclosure (by design: run totals before decisions, D04).
- Each candidate's "How was this calculated?" and each source segment group (row-level detail, by design).
- The export section is absent, not disabled, while the shown revision is not approved.
- Response fields shown nowhere and not added: `plan.flags`, `run.status`, the SLA `policyVersion` (into the Deadlines help), `accounting.calculationRunId`.

### Repetitive text

- The period four times: breadcrumb, h1, the h2 window and (for the date) the neighbour links.
- The unit name in the h1, the breadcrumb and the scope line.
- The plan in the breadcrumb, the description and "Baseline: Plan version 1".
- The revision state five times: "Revision 2 · Approved" (header), "Approved: revision 2", "Approved" (scope line), "Revision 2 · Approved" (sticky strip) and the statement marker "Approved".
- The time zone on every time: the h2 twice, the scope badge, "As of", "Calculated". The shell header names it.
- "Unit: t" in the scope line and in the waterfall, beside the statement's "t" heading.
- The section name: the active link and an h2 under it.
- "Review & close": the section link and the sticky strip's link, 40 px apart, same target.
- "Provisional" twice on the Value section: "Provisional value" and "Provisional: includes a revision that is not approved.".
- The returned reason: "Returned by <name>: <reason>" in the header and "Returned <time>: <reason>" in the SLA panel.
- On the Value tile the currency in the tile title and after the amount.
- The residual flag in the residual badge and again in "Status: …".
- "Approved" in the SLA panel's stage word on an approved period, beside the revision badge.

### Defects found while reading

1. The statement's help on this page says "The production accounting of the selected units and dates … With "Approved only" … "Include drafts" …" and "A period with no approved revision in this selection … is left out of the total": window texts of the PLA statement page. This page has one period, no "Approved only" / "Include drafts" option and no total over periods (pla-sme M4).
2. The residual words differ from the parent grid: the grid row says "Balanced" / "Unaccounted" / "Over-accounted"; this page says "Within tolerance" / "Above tolerance" for the same server flags (pla-sme M1, invariant 17).
3. On a declared period the Ledger toggle still offers Capacity; the waterfall then answers "No computable slice for this ledger" (invariant 14).
4. The previous-period disabled reason says "within the 7 days before this one", but the query is exact however long the gap (`model/period-neighbours.ts`).
5. Period errors show "No accounting revision for this view yet …" for any failure, server errors included, and neither the plan nor the period error offers Retry (S8).
6. "Submit for approval" in Review & close and "Reject…" are disabled without a reason (owner rule); "Save lines" and "Add manual line" too when no calculation or slice exists.
7. "Verify this shift's stops" says "Every coded stop of this shift is already verified." on day-grain and declared periods, where the gate counts the day's loss events.
8. The stops cross-check figure opens nothing (pla-sme D1, downtime-sme D1).
9. Change proposal state "Open" is drawn red (danger) though an open proposal is waiting, not failed (design system §13 rule 4).
10. When the period lies outside the plan's window (the baseline: a 29 Oct period opened under the 17 Oct plan), "Next period" reads "No later period of this unit in the plan" and "Baseline: Plan version 1" is shown although the declared target comes from OT. Data, not layout; flagged in `build-tasks.md`.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb, back link, description, the h1 "HDPE Extruder 1 — 2026-10-29 · Day" | Header = eyebrow "Production loss analysis" + title "Production period" (ruling 1). The period → band selector (ruling 2); unit → band (ruling 4); plan name and version → foot strip (ruling 12); back targets → band end (ruling 6); the tab title keeps the period (ruling 1) |
| 3 | h2 period window | Foot strip, once, in the short form (ruling 12) |
| 3 | Scope line: zone badge, "Unit: t", "Baseline: Plan version 1", "Approved" / "Provisional", "As of …" | Zone: shell. Unit: the statement heading. Plan version: foot strip. Marker: the strip's revision badge and the statement's marker. As of: statement help "Data basis" (rulings 10, 12, 13) |
| 8 | Header badges "Revision 2 · Approved", "Approved: revision 2" | The strip's one revision badge; "Approved revision 2 in force" only when the shown revision is another one (ruling 8) |
| 10 | "Calculated …", "Details" (engine version, policies) | Calculated → foot strip; policy versions → statement help "Data basis"; the engine version leaves the screen (ruling 10) |
| 8 | Sticky link "Approval, holds and day certification: Review & close" | The tab "Review & close" is the same target (ruling 8) |
| 11 | Visible section h2 | Screen-reader heading, same test id (ruling 11) |
| 13 | Help texts of the period statement that describe a window | Period texts (ruling 13) |
| 16, 18–23 | Paragraphs: raw-calculation sentence, adjustments and dispositions descriptions, the submit sentence, "Provisional: includes a revision that is not approved." | The card's help (D10) (rulings 16, 18, 20, 21, 22) |
| 19 | Waterfall "Unit: t" badge | "Change (t)", "Running total (t)" headings and the axis (ruling 19) |
| 14 | Residual flag repeated in "Status: …" | The residual badge says it (ruling 14) |
| 21 | Returned reason in the SLA panel | The note under the strip says it once (ruling 9) |
| 21 | Deadlines card when the stage is done and nothing is held or returned | The strip's "Approved" badge says it (ruling 21) |
| 22 | Value tile title "USD" with one tile | The amount names the currency (ruling 22) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 2 | Period | No selector → band: search field with dropdown listing the unit's periods in the plan, newest first (ruling 2) |
| 3 | Neighbour links "‹ 2026-10-28 Day" / "Next period ›" | Band steppers ‹ newer / › older, the target in the name, disabled with a reason (ruling 3) |
| 4 | Unit | h1 and scope line → band, once (ruling 4) |
| 5 | Revision and Ledger toggles | Labelled toolbar → band selects "Current revision" / "Approved revision", "Plan ledger" / "Capacity ledger"; a disabled option says why (ruling 5) |
| 6 | Exits | Header back link and breadcrumb → band end: "Period accounting ↗" (outlined; with the grid's filters) or "Back to the event ↗" first, "Events ↗" for an operator (ruling 6) |
| 7 | Loading and errors | Header-only page → band stays, Retry, the "no revision" detail only on 404 (ruling 7) |
| 8 | Workflow strip | Badge with tone → tone, glyph and word; stays pinned under the band; Submit with its reason (ruling 8) |
| 9 | Stale, returned, month lock | Header text / banner → notes under the strip, one look (`WarningNote`) (ruling 9) |
| 12 | Foot strip | None → "29 Oct 2026 00:00 – 30 Oct 2026 00:00 · plan Extruder1 HD5502 — 17 Oct 2026, version 1 · calculated 29 Oct 10:33" and "Next: <next tab> →" (ruling 12) |
| 14 | Tolerance badge | Header → the statement card's Checks line beside "Tolerance threshold" (ruling 14) |
| 14 | Residual badge | "Within tolerance" (tone) → the grid's word with tone and glyph ("Balanced ✓") (ruling 14) |
| 14 | Slice flags | Grey "Status: …" → review flags as warning badges, the rest as text (ruling 14) |
| 15 | Stops cross-check | Text → link to the period's stops in the Event Hub (ruling 15) |
| 18 | Loss-line badges | "Not coded" amber outline → warning badge with glyph; "Candidate changed …" red → danger badge with glyph; state → neutral badge (ruling 18) |
| 19 | Waterfall | "Closes to actual" badge → success / danger with glyph; the alert → the shared warning note (ruling 19) |
| 20 | Actuals provenance | Closed disclosure → card "Actuals", open (ruling 20) |
| 20 | Adjustment and disposition states | Text → badges with tone and glyph (ruling 20) |
| 21 | Review & close blocks | Untitled boxes → titled cards: "Approval", "Bridge review", "Stop coding", "Deadlines", restatement, "Production day 29 Oct" (ruling 21) |
| 21 | Coding verdict, day state | Bold text / plain badge → badges with tone and glyph (ruling 21) |
| 24 | Dates | "2026-10-29 10:33 (+03:30 Asia/Tehran)" → "29 Oct 10:33" everywhere on the page (ruling 24) |

## What stays

**Frame**
- Route, gate (`canReachPeriodQuality`), the operator redirect to Actuals & quality, the unknown-section redirect, the no-plant state, `Page width="wide"`, the draft boundary (`PeriodDraftBoundary`, reload warning) and the single draft owner across sections.
- URL: the section path segments, `view`, `ledger` and every other query parameter kept across sections and steps; anchors `#period-review`, `#restatement`, `change-proposal-<id>`, `adjustment-<id>`, `disposition-<id>` with their highlight labels.
- The five sections, their order and words; `nav[aria-label="Period sections"]`; test ids `plan-dashboard-v2`, `period-detail`, `period-section-heading`, `period-reconciliation-panel`, `sticky-workflow-bar`, `sticky-submit`, `sticky-recompute-state`, `period-previous`, `period-next`, `month-lock-banner`, every section and control test id listed in `build-tasks.md`.

**Figures and words**
- The statement (every row, optional rows, signs, marker, help button, unit heading), the equation layout for older servers, the checks (recovery, over-accounted, overproduction, tolerance threshold), every flag, the stops cross-check, the capacity-ledger note, the raw calculation table, the waterfall (chart design, legend, bar table, planned transition), candidate and manual-line content, the tolerance line, the actuals per product, adjustments, dispositions, SLA figures, restatement, day roll-up, day statement, valuation tiles, reasons, breakdown, history, proposals, export.

**Actions, forms and dialogs** (fields and validation unchanged)
- Save lines, Discard changes (confirm), decisions with Quantity / Replacement kind / Reason, Add manual line and its form, Remove, Rebase on the latest, Start investigation, event links with their back target.
- Recompute, Submit for approval, Approve… (summary, comment), Reject… ("What has to change", failed lines), Cancel draft…, Reopen for revision…, Propose a correction… (What is wrong, Evidence, Reference), Accept… / Dismiss…, Confirm the bridge, Verify this shift's stops (dialog and review link), Pause for late data… / Data arrived…, posting form, Certify the day (dialog with roll-up and coding verdict), Propose adjustment, Record disposition, Approve / Reject…, Correct this disposition…, Restore / Discard retained drafts, Export CSV / PDF, Download, Breakdown, Approved view / Current policy view.
- Every role gate and separation-of-duties gate as today (`approvalAccess`, `reviewGate`, `approveGate`, `bridgeGate`, day submitter rule), the read-only hint.

**States**
- Every empty text ("No automatic candidates in this run …", "No manual lines.", "No adjustments for this period.", "No dispositions recorded for this period.", "No workflow actions yet.", "No proposals: …", "No valuation for this period …", "No calculated slices yet …"), skeletons, the recompute and export job states, compact density and sizes (D2-2).

## Rulings (D12: recommended options taken)

1. **Ruling: the header is the eyebrow "Production loss analysis" and the title "Production period". No breadcrumb, no back link, no description. The browser tab keeps the period: "HDPE Extruder 1 — 29 Oct 2026 · Day" (`periodTitle` with the short date).**
   - Why: owner header rule (eyebrow + title only); page 9 took the same form ("Period accounting"), and on an object page the band names the object. "Production period" is the grid card's word ("Production periods"). The tab title keeps open periods apart (QA planning, period h1).
   - Cost if wrong: three test expectations of `periodTitle`.

2. **Ruling: the band starts with the period selector: `ObjectSearchSelect` in single mode (page 9), `aria-label` "Period", options = the unit's periods overlapping the plan window, newest first, labelled "29 Oct · Day" / "17 Oct · A" (`periodRowLabel`, year when the window crosses a year), 50 a page, more on open. Choosing keeps the section, `view`, `ledger` and the grid's filters (`gridSearch` in the navigation state).**
   - Why: owner object-page rule (selector first, search field with dropdown); consistent with page 9's plan selector. Today another period of the plan is reached only through the grid or the two neighbour links.
   - This is the SME "ask" O3, resolved by D12.
   - Cost if wrong: one field; the grid stays one click away ("Period accounting ↗").

3. **Ruling: ‹ › steppers beside the selector: ‹ the newer period, › the older period of the unit in the plan, from today's exact neighbour queries. Named "Newer period: 30 Oct · Day" / "Older period: 28 Oct · Day"; disabled with "No newer period of this unit in the plan" / "No older period of this unit in the plan".**
   - Why: owner band rule ("‹ newer, › older") as on page 9; the old "within the 7 days" text was wrong (defect 4). The steps carry `gridSearch`; the event origin stays with the period it came from.
   - Cost if wrong: the arrows swap direction against today's links.

4. **Ruling: the unit name stands once in the band after the steppers ("HDPE Extruder 1").**
   - Why: each fact once (h1, breadcrumb and scope line today); page 9 shows the unit in the same place.
   - Cost if wrong: none.

5. **Ruling: the Revision and Ledger toggles become band selects named by their options: "Current revision" / "Approved revision" (`aria-label` "Revision shown", id `periodView`), "Plan ledger" / "Capacity ledger" (`aria-label` "Ledger", id `periodLedger`). A disabled option reads "Approved revision — none yet"; on a declared period "Capacity ledger — not computed (declared basis)".**
   - Why: owner band rule (the page's own controls after the selector, unlabelled, named by options, disabled says why); invariant 14 (declared mode offers no capacity ledger; defect 3). `BandSelect` gets the opt-in reason (shared, PLA bands unchanged).
   - Cost if wrong: two controls look different from page 9's grid filters only by their words.

6. **Ruling: the band end holds the exits that the header held. Opened from an event: "Back to the event ↗" (outlined) then "Period accounting ↗" (flat). Otherwise "Period accounting ↗" (outlined) to `/plans/:planId` plus the grid's filters (`gridSearch`). Operator: "Events ↗".**
   - Why: owner band rule (main exit outlined with ↗, others flat); page 2 moved "Back to the event" to its band end the same way; page 9 hands the grid's search over for this Back (its ruling 19). "Period accounting" is the grid page's h1 since page 9; the breadcrumb's "Plans" crumb led to the same grid.
   - Cost if wrong: one e2e selector (`/· period accounting$/`) changes.

7. **Ruling: the band (selector, steppers, unit, selects, exits) renders while the plan or period loads and when it fails. Both errors get Retry. "No accounting revision for this view yet (the period is not calculated, or nothing is approved)." shows only when the server answers 404.**
   - Why: pla-sme S8 (one error, one Retry per failed request); defect 5; page 9 ruling 5.
   - Cost if wrong: none.

8. **Ruling: the workflow strip stays pinned under the band and carries the revision state once: "Revision 2 · Approved" with tone and glyph (shared `REVISION_LIFECYCLE_TONES`, warning when stale), then "Approved revision 2 in force" only when the shown revision is another one, Submit with its reason, the recompute state. The header's revision badges, the scope line's Approved / Provisional and the strip's "Review & close" link go.**
   - Why: each fact once (five mentions today); the strip already exists to keep the state and Submit in sight while scrolling (UX D-10). The link duplicated the tab below it (owner: no duplicate actions). The statement keeps its own marker (invariant 3, one per card).
   - This is part of the SME "ask" C1 (a duplicate link removed), resolved by D12.
   - Cost if wrong: one link back in the strip.

9. **Ruling: the stale line, the returned reason and the month lock become notes directly under the strip, in the shared `WarningNote` look, with today's words: "Inputs changed after submission (<reason>): recompute and resubmit.", "Returned by <name>: <reason>", "Month October 2026 is locked — … Month close ↗". The SLA card keeps the return time, the new due time, the failed lines and the escalation, without repeating the reason. The retained-draft notices and the unsaved note stay as they are.**
   - Why: warnings stay on screen on every tab (invariant 20, C2); one note instead of several looks (owner text rule); each fact once.
   - Cost if wrong: the reason sits 300 px above the SLA facts on Review & close.

10. **Ruling: the period's window, plan name and version and the calculation time go to the foot strip (ruling 12). The policy versions and "as of" go into the statement help's "Data basis". The calculation engine version leaves the screen.**
    - Why: owner rules: zone named once (shell), dates "29 Oct 10:33", dialogs carry no build or engine metadata. The engine version was behind "Details" and serves no reader's decision (U3); the run time and policies are the basis readers need (M4).
    - This is part of the SME "ask" C1 (an item removed), resolved by D12.
    - Cost if wrong: one line back in "Data basis".

11. **Ruling: the five sections stay as tabs, in today's order and words, on today's path URLs (`/actuals`, `/review`, `/value`, `/history`). The visible h2 under the tabs becomes a screen-reader heading with the same test id.**
    - Why: five distinct questions (is the balance explained · are the inputs right · may it be approved and certified · what is it worth · what happened to it), which the owner rule keeps as tabs. The statement answers the page's question, so Reconciliation stays first. Paths already put the tab in the URL; `?tab=` would break bookmarks, My work links and the operator redirect.
    - Cost if wrong: tab order is one constant (`PERIOD_SECTIONS`).

12. **Ruling: one foot strip under every tab: "29 Oct 2026 00:00 – 30 Oct 2026 00:00 · plan Extruder1 HD5502 — 17 Oct 2026, version 1 · calculated 29 Oct 10:33" ("not calculated yet" without a run), and the next tab: Reconciliation → "Next: Actuals & quality →", Actuals & quality → "Next: Review & close →", Review & close → "Next: Value →", Value → "Next: History & exports →", History & exports → "Next: Month close →". The Next link keeps `view` and `ledger`; an operator gets no Next.**
    - Why: owner foot strip rule (the selected item once, the forward link in work order); month close follows approved periods, as page 9's foot strip says. Window instants with `formatShortDateTime(…, withYear)`.
    - This is the SME "ask" O4, resolved by D12.
    - Cost if wrong: five links.

13. **Ruling: the period statement gets period help texts through the opt-in options of `statementHelp`: "What it shows" (this period's statement on the shown revision, plan ledger), "How the figures fit together" (unchanged), "Figures" (unchanged), "Checks" (recovery, over-accounted, overproduction, tolerance threshold and tolerance), "Stops cross-check" (declared periods: stop time × planned rate, a comparison, never a loss line), "Raw calculation" (today's disclosure sentence), "Ledger" (the reconciliation is always on the plan ledger), "When figures are missing" (no target, no actuals, units differ, not calculated) and "Data basis" (revision n, run of 29 Oct 10:33, policy versions, as of 10 Nov 14:11, plant time).**
    - Why: defect 1; pla-sme M4, C3, S6; D10. The PLA statement, the Event Hub day card and the day statement keep their texts.
    - Cost if wrong: none.

14. **Ruling: the statement card's Checks line holds the tolerance badge (moved from the header, with its justification disclosure and its danger tone when the budget fails) beside "Tolerance threshold". The residual badge shows the grid's word for the server flag with its tone and glyph ("Balanced", "Within tolerance" ✓; "Unaccounted", "Over-accounted", "Conflict (loss on overproduction)" ⚠; "Overproduction", "Not computable" plain). "Status: …" drops the flag the badge shows; review flags (identity mismatch, OT loss missing, OT actual missing, duplicate loss event, claim exceeds component, changed since the decision) become warning badges with glyph (`SLICE_FLAG_TONES`), the other flags stay text.**
    - Why: the tolerance and its threshold are one fact family, read where the balance is judged (sara, arman); defect 2 (same word as the grid, invariant 17); invariant 20 and C2 (declared flags must stand out, today grey text-xs).
    - Cost if wrong: the tolerance is not visible on the other tabs (the approve dialog shows the residual state).

15. **Ruling: "Stops cross-check: 41.53 t recorded in stops" links to the period's stops in the Event Hub (`periodStopsHref(view, 'all')`: the unit, the period window, stops).**
    - Why: every figure drills to its rows with an existing builder (pla-sme D1, downtime-sme D1, D11 precedent). The cross-check is stop time × planned rate, so its rows are those stops.
    - This is the SME "ask" D1, resolved by D12.
    - Cost if wrong: one link.

16. **Ruling: "Raw calculation (before loss-line decisions)" stays a closed disclosure under the statement; its sentence moves into the statement help ("Raw calculation").**
    - Why: it is a secondary table of run totals before decisions (D04); opened it would put 26 rows between the statement and the loss lines. The paragraph is help text (owner text rule, D10).
    - Cost if wrong: none.

17. **Ruling: the capacity-ledger note stays as one line above the statement while "Capacity ledger" is chosen.**
    - Why: invariant 1: a figure on another basis states its basis beside it. The statement and the loss lines stay on the plan ledger while the band says capacity; the note is that basis, not an explanation.
    - Cost if wrong: none.

18. **Ruling: "Loss lines (plan ledger)" gets one help button (candidates and their decisions, manual line kinds and who may write a bridge, the tolerance line written on submission, the save and rebase rules). "Not coded" becomes a warning badge with glyph, "Candidate changed since the decision — save again" a danger badge with glyph, the candidate state a neutral badge. "Save lines" disabled says why ("Not calculated yet: recompute first." / "Add or cancel the manual line first."); "Add manual line" disabled says "No calculated slices yet".**
    - Why: D10; owner visual rules (status = tone + glyph + word; disabled says why; defect 6); downtime-sme invariant 3 (uncoded visible). The kind badge stays a plain classification (design system §13 rule 6).
    - Cost if wrong: none.

19. **Ruling: the waterfall card drops the "Unit: t" badge (headings "Change (t)", "Running total (t)" and the axis carry it), shows "Closes to actual" as a success badge with glyph and "Does not close — check the excluded slices" as a danger badge with glyph, turns the "Totals are incomplete" alert into the shared warning note "Totals are incomplete: slices left out: <reasons>.", and gets one help button (bars, colours, the closing check, the ledger, the planned transition). Its bars are not linked: the loss lines above are its rows.**
    - Why: unit once per heading (M2, D8); status look; one warning note (page 1); D10. The chart keeps its design (D4-C).
    - Cost if wrong: none.

20. **Ruling: on Actuals & quality the "Actuals provenance" disclosure opens into a card "Actuals" (per product: good, gross, method, coverage, quality; substitution; quality classes; segment groups still disclosures; findings, problems with the danger glyph) with one help button. The descriptions of "Actuals adjustments" and "Product dispositions" move into their help buttons. Their State columns become badges (`ADJUSTMENT_STATE_TONES`, `DISPOSITION_STATE_TONES`: waiting for approval info, approved success, rejected and superseded neutral). The Product column shows only when the period has more than one product. Produced reads "29 Oct 08:00 → 12:00".**
    - Why: owner rule (hidden items onto the page; neda, mina and arman open this tab for the provenance); D10; status look; owner text rule (drop a column constant on every row; the Actuals card names the product).
    - Cost if wrong: a product column returns on one-product periods.

21. **Ruling: Review & close becomes titled cards in today's order: "Approval" (the workflow box; the submit sentence and the separation-of-duties rules in its help), the month correction text, "Bridge review", "Stop coding" ("Production loss coding" on declared periods; verdict as a badge: complete success, warning-mode warning, blocking danger), "Deadlines" (left out when the stage is done with nothing held or returned; SLA policy version in its help), the restatement, "Production day 29 Oct" (state badge from `DAY_STATE_TONES`: shifts in progress neutral, ready to certify info, day certified success). Submit, Reject and Certify the day disabled say why (`submitBlockers`, the review gate, the submitter rule, each wired with `aria-describedby`). The verify wording follows the regime ("this day's loss events" on declared periods).**
    - Why: owner dialog and page rules (titled parts, disabled says why; defects 6 and 7); D10; each fact once (the done stage word repeated "Approved"). Titles come from today's words.
    - Cost if wrong: the Deadlines card is absent on approved periods.

22. **Ruling: on Value the sentence "Provisional: includes a revision that is not approved." goes into the card help; the status badge "Provisional value" (warning, glyph) says it on screen. The tile title is shown only when tiles of two currencies show. The card gets one help button (view, frozen view at approval, reasons, data basis).**
    - Why: invariant 3 (one marker per card); each fact once; D10.
    - Cost if wrong: none.

23. **Ruling: on History & exports the export card is shown for every revision; while the shown revision is not approved both buttons are disabled with "Exports carry approved figures only: choose "Approved revision" in the band." (or "… no revision is approved yet."). Change proposal states take tones from `CHANGE_PROPOSAL_TONES`: open info, accepted success, dismissed and superseded neutral.**
    - Why: invariant 19 and C5 (exports are approved content; disabled actions say why) instead of an absent section; defect 9.
    - This is the SME "ask" C5, resolved by D12.
    - Cost if wrong: two disabled buttons on draft periods.

24. **Ruling: every date and time on the page follows the owner's short form in the plant calendar and digits ("29 Oct 10:33"; "29 Oct 2026" where a year is needed), without a zone per value.**
    - Why: owner date rule; pla-sme M8; downtime-sme M7 (zone named once). `PlantTime` callers on this page pass the short form.
    - Cost if wrong: test expectations with ISO dates.

25. **Ruling: the dialogs keep their titles, fields, validation and buttons. Only their badges take the shared glyphs.**
    - Why: owner rule (forms keep every field and validation); the dialogs already follow the dialog rules (titled, short buttons, reasons required).
    - Cost if wrong: none.

26. **Ruling: no headline tiles, no new figures, no tolerance-adjustment or capacity figure on declared periods, no money outside Value. Sizes and density stay (D2-2).**
    - Why: owner rule (nothing added); invariants 2 and 14.
    - Cost if wrong: none.
