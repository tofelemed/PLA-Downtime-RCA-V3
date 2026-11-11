# Page 3 — Loss breakdown (`/pla-analytics/losses`): what goes, what stays

Proposal, 2026-11-12. Nothing built. Sample: `sample.html` with `?view=tree | opportunities | repeat | events` (and `&theme=night`). Sample screenshots: `docs/theme/redesign/evidence/pages/03-loss-breakdown/after/sample-1440-day-{tree,opportunities,repeat,events}.png`, `sample-1440-night-tree.png`. The opportunities, repeat-cause and attributed figures in the sample are illustrative; the loss tree uses the live 12 Oct – 11 Nov figures. Before screenshots of the live page: `…/03-loss-breakdown/before/`, taken once Docker Desktop runs again.

Shared: header, tab row, band and foot strip from page 1. Three pieces reach beyond this page: `SnapshotStatus` (every PLA analytics card), `LossTable` (also downtime "Lost production" Pareto and the ops-reports loss breakdown cards), the `DataTable` pager (every paged table in the app).

## What is there today (code)

Code: `tabs/losses-tab.tsx`, `loss-tree-tab.tsx`, `opportunities-tab.tsx`, `repeat-causes-tab.tsx`, `loss-events.tsx`, `lines-without-event.tsx`, `components/loss-breakdown-fields.tsx`, `view-picker.tsx`, `loss-table.tsx`, `analytics-card.tsx`, `snapshot-status.tsx`, `charts/loss-treemap.tsx`, `ux-kit/data-table/data-table-pager.tsx`, `model/view-modes.ts`, `model/display.ts`, `model/links.ts`.

| Region | Controls and content |
|---|---|
| Band | "Explore" select (Loss tree · Top opportunities · Repeat causes · Loss events; `?breakdown=`; no Top opportunities without a money role), then per view: Group by (Reason, Impact, OEE component, Loss kind, Unit) and Metric (loss tree); Value (opportunities); Event type (All loss events, Stops, Slowdowns, Quality losses, Production losses (declared)) (loss events); then units, window, dates, revision. Visible labels above each |
| Loss tree | Card "Lost quantity by reason" (title repeats Group by and Metric), "Incomplete data: only calculated periods are counted (98 % of periods calculated)." and "Details" (runs · policy · coverage again · as of); a unit / currency radio when the lines carry several; treemap; table Reason · Amount (unit after every figure; "partly valued", "provisional rate" badges) · Share · Cumulative · Lines; rows link to their records or say why not ("Manual loss lines with no event: nothing to open"); "Total (6 groups, 12 lines): 140.00 t" under the table; "Drill into the stops of this scope (Downtime Analysis)" inside the card |
| Top opportunities | Card "Top 10 opportunities · Contribution margin", same note and Details; one table per currency with a sub-heading "USD" (and "Not valued" when lines have no price), table as above with its own total line; "2 smaller groups not listed; totals cover every group." |
| Repeat causes | Two cards "By reason" and "By asset", each with its own incomplete note, Details and Provisional chip; tables Reason/Asset · Stops · Periods · Cumulative |
| Loss events | Card "Loss events": when opened from a waterfall bar, "OEE component: Availability" and "Show all components" in the card header; table Start (2026-10-29 09:30) · Unit · Type · Reason · Duration · Lost quantity (attributed) · RCA (chip or "Start investigation"); row opens the event; pager "Rows per page", "1–20 of 47", First / Previous / "Page 1 of 3" / Next. Card "Loss lines with no event" with its count and the count again in its ⓘ; Period · Unit · Loss kind · Lost quantity · Reason · Evidence; lines without an approved plan read "No approved plan · Open Plans" |
| States | each card: loading, empty ("No loss lines in this scope.", "No stops in this scope.", …), error with Retry; declared plant rules as today |

By role: omid has no Top opportunities and no money metrics; reza, sara, leila, farid see all four views.

### Repetitive text

- The card title repeats the band ("Lost quantity by reason" under Group by = Reason, Metric = Lost quantity).
- Coverage twice per card (note and Details); twice more on Repeat causes (two cards).
- "Provisional" in the band and on every card.
- The unit after every amount, and the total as a sentence under the table.
- "USD" as a sub-heading over a table whose amounts already say USD.
- The no-event count beside the title and again in its ⓘ.
- Pager "1–20 of 47" beside "Page 1 of 3".
- Unit column with one unit; Type column with one type picked.

### Defect found while reading

`SnapshotStatus` is not given `approvedOnly` on the loss tree, opportunities and repeat causes, so with "Approved only" it still says "calculated". The new note says "approved" there (no figure changes).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | "Explore" select | A row of four views under the tab row (decision 1); same `?breakdown=` values, same order, same role rule |
| 2 | Visible labels Group by, Metric, Value, Event type | Screen-reader names; options read "By reason" … "By unit" so the field still says what it does |
| 4 | Card titles that repeat the band (loss tree, opportunities, loss events) | Screen-reader headings; "By reason", "By asset", "Loss lines with no event" stay visible (they are not in the band) |
| 4, 5 | "Incomplete data …" line and "Details" per card | One warning note "Totals are incomplete: 98 % of periods calculated." (or "approved"); runs, policy and "as of 11 Nov 23:01" behind the card's `?` |
| 6 | Unit after every amount | "Amount (t)" / "Amount (USD)" heading (the table already shows one unit at a time) |
| 7 | "Total (6 groups, 12 lines): 140.00 t" | Last table row: Total · 140.00 · 100 % · · 12 |
| 8 | "USD" sub-heading over a single table | Gone; it stays when a "Not valued" table sits beside it |
| 9 | "OEE component: Availability" + "Show all components" | A band select: All components / Availability / Performance / Quality (decision 2) |
| 10 | Second note, Details and Provisional chip on Repeat causes | One note with one badge above both cards |
| 11 | Unit column (both tables) while the scope holds one unit; Type with one event type picked; Loss kind with one kind left | Hidden; the band says them |
| 12 | "1–20 of 47" | Gone; "Page 1 of 3" stays (decision 3) |
| — | The no-event count inside its ⓘ | Beside the title only |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 3 | "Drill into the stops of this scope (Downtime Analysis)" | Card body → band end, "Downtime stops ↗" (loss tree), before "Reports & exports ↗" |
| 11 | Event dates | "2026-10-29 09:30" → "29 Oct 09:30" |
| — | "No approved plan · Open Plans" cells (shared `NoPlanLink`, also on month close) | → "No approved plan · Plans ↗", same link to `/planning`, same role rule |
| 13 | Foot strip | Window once; "Next: Top opportunities →" → "Repeat causes" → "Loss events" → "Trends" (operator: tree → repeat causes) |

## What stays

Every view, field and option, the unit / currency radio, the treemap (one colour, as today), every column with information, row links and their no-link reasons, "partly valued" and "provisional rate" badges, the truncation note, RCA chips and "Start investigation", row click to the event, the lines-without-event card, empty and error texts, role and declared-mode rules, routes and URLs.

## Decisions for the owner

1. **"Explore" becomes a row of four views** (Loss tree · Top opportunities · Repeat causes · Loss events), `?breakdown=` kept, foot strip steps through them. Recommended: yes — four distinct questions, which is the rule for tabs.
2. **Loss events: OEE component as a band select** instead of the header line and "Show all components". This adds a direct choice that today is only reachable from a waterfall bar. Recommended: yes — same server filter, and it ends the hidden state.
3. **Pager without "1–20 of N", app-wide.** Recommended: yes — one rule for every paged table; the page count stays.
4. **`LossTable`: unit in the Amount heading and the total as the last row, also on the downtime Pareto and the ops-reports loss cards.** Recommended: yes, everywhere — same component, one look.
