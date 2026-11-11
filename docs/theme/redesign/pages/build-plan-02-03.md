# Build plan — pages 2 (Accounting statement) and 3 (Loss breakdown)

Approved: plan.md D8, D10, D11. Proposals: `02-statement/`, `03-loss-breakdown/` (maps, samples, `sme-check.md`). Rules: test-first, files ≤ 400 lines, tokens only, nothing added or removed beyond D8–D11, Vitest from `D:/` (uppercase). Tick each task when its tests pass.

## Done
- [x] T1 Card help (D10): `ux-kit/card-help/` (button + dialog, 4 tests); `ReportCard.help` (2 tests); `KpiTile` info optional; Total model `model/statement-total.ts` (4 tests), help `model/statement-help.ts` (3 tests), `statement/statement-total.tsx` (5 tests).

## Page 2
- [x] T2 Shared `LossAccountingStatement`: no unit after figures (heading only), no per-row `?`, identity line → its help; `embedded` hosts (opened row) show no marker/help; stand-alone hosts (Event Hub day card, reconciliation summary, day statement) keep one marker + one help button (D11-8).
- [x] T3 Statement page: Total card = `StatementTotal` + help + note under header (count, reasons; mixed-unit text) + badge from `statementMarker(total)`; unit once per half (D11-2.1), recovery minus once; drills (D11-1): planned / actual / shortfall → `#per-day`, availability / performance → `lossEventsLink`, quality → `dispositionsLink`, unaccounted → `reconciliationLink`; help lists where each figure leads or why not; declared sentence when every row is declared (D11-3a); data basis section.
- [x] T4 Per day card: help (column meanings with statement labels, revision badges, data basis); Revision as `StatusBadge`, column dropped only when the window is uniform by server counts; day headers via plant calendar ("17 Oct 2026"); row label keeps the grain marker, never empty; focused / opened row `surface.selected`; "Open the period ↗"; unit in heading when one uom, per cell otherwise; one error panel.
- [x] T5 Band end (both pages): export (aria-disabled + describedby reason, error under the band), "Back to the event ↗", "Downtime stops ↗" for every role; only "Reports & exports ↗" money-gated (D11-7).

## Page 3
- [x] T6 Views row for `?breakdown=` (Loss tree · Top opportunities · Repeat causes · Loss events), role rule kept; foot strip steps views then Trends.
- [x] T7 Band fields unlabelled (sr-only) with "By reason … By quality class" options; Loss events OEE component select (All components / Availability / Performance / Quality) replacing the header chip (ruling: always shown; the empty text names type and component).
- [x] T8 Snapshot note → one warning note "Totals are incomplete: 98 % of periods calculated (3 periods missing)", `approvedOnly` passed everywhere; runs / policy / as of / coverage / `lossLinesNote` in each card's help; titles that repeat the band sr-only; Repeat causes one note + badge above both cards.
- [x] T9 `LossTable` (also downtime Pareto, ops-reports): unit / currency in the Amount heading with fallbacks, valuation view in use beside it (D11-5); `tfoot` "Total (n groups)" with amount, empty Share, lines, badges kept.
- [x] T10 Drills: treemap tiles → `lossGroupLink`; repeat-cause reason rows → `eventsByReasonLink`; impact / Not coded rows say why.
- [x] T11 Loss events: Unit column hidden when one unit; Type hidden when one type picked; Loss kind hidden when one kind left; dates "29 Oct 09:30" from the plant formatter (year when the window crosses a year); "Ongoing <elapsed>"; "Not coded" in both tables; lines card title keeps count and truncation; "No approved plan · Plans ↗".
- [x] T12 Pager (app-wide): range text only when no page count exists.
- [x] T13 Page 1 waterfall card: tile `?` → card help (D10).

## Close
- [ ] T14 Lint, typecheck, build, unit tests by folder; screenshots 1440 / 1000 / 390 day and night as admin, reza, omid, sara, leila, farid on the :8071 preview (needs Docker Desktop); records (word-changes, changes-tracker, prod_decision PD-009+, page-order ticks); local commit.
