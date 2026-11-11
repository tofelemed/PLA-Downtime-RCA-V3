# Page 2 — Accounting statement (`/pla-analytics/statement`): what goes, what stays

Proposal, 2026-11-12. Nothing built. Sample: `sample.html` (`?theme=night`). Sample screenshots: `docs/theme/redesign/evidence/pages/02-statement/after/sample-1440-{day,night}.png`. Before screenshots of the live page: `…/02-statement/before/`, taken once Docker Desktop runs again (it was stopped from outside at 19:40 UTC on 11 Nov).

Shared: the header, tab row, band and foot strip were built on page 1 and are reused unchanged. `LossAccountingStatement` (the Total card's body) is also used by the Event Hub's day accounting card, the plan dashboard's reconciliation summary and the day statement. Changes 2–4 reach those places too (decision 2).

## What is there today (code)

Code: `pla-analytics/statement/statement-page.tsx`, `statement-table.tsx`, `statement-row.tsx`, `statement-export.tsx`, `pla-analytics/model/statement-page.ts`, `plan-dashboard/components/loss-accounting-statement.tsx`, `plan-dashboard/model/loss-accounting-statement.ts`, `pla-analytics/components/report-card.tsx`.

| Region | Controls and content |
|---|---|
| Above the cards | "← Back to the event" when the page was opened from an event (`source=event:<id>`) |
| Card "Accounting statement" | ⓘ, "Provisional" chip; actions "Export statement (CSV)" (disabled with its reason as a paragraph under it, unless "Approved only" and nothing provisional; error alert on failure); body: the shared statement with its own Approved / Provisional badge, a table "Accounting result · t" of 10 rows (Planned production … Unaccounted loss, each with ⓘ, the unit after every figure), the identity line "Shortfall 140.000 t = net accounted 140.000 t + unaccounted 0.000 t; net accounted = gross attributed 140.000 t − recovery 0.000 t"; "37 periods are not in the total: no approved revision in this selection, or no calculation, target or actuals yet."; with mixed units "The selected units report in different units of measure, so no total is shown; see each period below."; with no complete period "No complete period to state in this selection." |
| Card "Per day" | ⓘ; table Period · Revision · Planned · Actual · Shortfall · Downtime · Throughput · Quality · Gross · Recovery · Net · Unaccounted; a header row per day "2026-10-17"; rows "▸ HDPE Extruder 1 · Day" (day grain) or "… · A" (shift grain), Revision as plain text "Approved" / "Provisional" / "Not in selection"; a row expands to the full statement (with its own badge) and "Open the period"; `focus=<periodId>` expands and scrolls to a row with a faint primary tint; "Show more"; "No production period starts in this window." |
| States | loading; one error with Retry in each card (two for one failed request) |

By role: every role sees the statement and its export (the CSV carries no money columns); the export is enabled only with "Approved only" and nothing provisional.

### Repetitive text

- "Provisional" up to four times: the band's Revision value, the card chip, the statement's own badge, the badge of an opened row.
- The page, the tab and the card are all called "Accounting statement".
- "t" after every figure and again in the column heading.
- "· Day" on every row of a day-grain plant; the unit name on every row with one unit chosen.
- The export's disabled reason is a paragraph under the button and also its tooltip.
- One failed request shows the same error and Retry twice.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 2 | Card title "Accounting statement" | "Total" (decision 1); the page title keeps the name |
| 3 | The statement's own Approved / Provisional badge (and the one in an opened row) | The card's badge, once; it reads "Approved" with a check when every revision is approved |
| 4 | "t" after every figure | The column heading only, as today ("t") |
| 4 | Identity line under the table | Into the card's `?`, same words |
| 1 | Paragraph under the disabled export | Tooltip on hover and focus, as today (`aria-describedby`) |
| 6 | Revision column when every row reads the same | Dropped; the card badge says it (decision 3) |
| 8 | "· Day" and the single chosen unit's name in row labels | Gone; the day header and the band already say them |
| — | The second error panel for one failed request | One error with Retry for the page |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Export statement (CSV) | Card header → the band's far end, before "Reports & exports ↗" (decision 4) |
| 1 | "← Back to the event" | Above the cards → band end, "Back to the event ↗" |
| 5 | "37 periods are not in the total …" | Small grey line → the warning note used on page 1: "Totals are incomplete: 37 periods not in the total (…)" |
| 6 | Revision text | Plain text → status badge with tone, glyph and word ("✓ Approved", "◌ Provisional", "Not in selection" neutral) |
| 7 | Day headers | "2026-10-17" → "17 Oct 2026" (follows the plant calendar; Persian months on a Persian plant) |
| 8 | Focused or opened row | Faint primary tint → `surface.selected` |
| 9 | "Open the period" | → "Open the period ↗" |
| — | Foot strip | Window once and "Next: Loss breakdown →" |

## What stays

Every figure and its `?`, both cards, the ten columns and their names, the day grouping, row expansion and the full statement inside it, `focus=` and `source=event:` links, "Show more", the export, its rules and error alert, the mixed-unit and no-complete-period texts, the role rules, routes and URLs.

## Total card layout (owner D8: Option A)

Sample: `total-options.html?option=a`; screenshots `evidence/pages/02-statement/after/total-a-{1440-day,1440-night,390-day}.png`.

| Part | Content | Source figure |
|---|---|---|
| Header | "Total", `?` (what the statement is + the identity line), one Provisional / Approved badge | — |
| Note | "Totals are incomplete: 37 periods not in the total (…)" directly under the header; the mixed-unit text in the same place | `incomplete`, `uom_mixed` |
| Tiles (KpiTile, as on page 1) | Planned production · Actual good production · Production shortfall (highlighted edge) · Unaccounted loss; value with the unit after it in small text; each tile's `?` = today's row explanation | planned, actual, shortfall, unaccounted |
| Losses by kind | One row per loss kind: name + `?`, an 8 px bar in the waterfall's loss colour, the figure. Transition loss and Classified as unaccounted appear when not zero, as today | availability, performance, quality, transitionExcess, unaccountedClassified |
| How it is accounted | Gross attributed loss; − Verified recovery (label from `recoveryLabel`); = Net accounted loss (bold, rule above); Tolerance adjustment when not zero | grossAttributed, recovery, netAccounted, toleranceAdjustment |
| Layout | Tiles 4 across at 1440, 2 × 2 below 1000; the two halves side by side at 1440, stacked below 1000; at 390 the bar drops under its name | — |

Bar length = figure ÷ gross attributed loss, the whole the kinds make up (drawing only, capped at the full width; no bar when the gross is zero or unknown; no share or percentage printed). Nothing else in the card. The compact list (with the approved cleanups) stays for opened rows and the three other screens.

## Decisions for the owner (answered 12 Nov 2026, D8: all recommendations)

1. **Card title "Total"** (and "Per day" kept). Recommended: yes — the tab already names the page.
2. **Unit only in the column heading, identity line into the `?`, one badge — also on the three other screens that use the shared statement** (Event Hub day card, reconciliation summary, day statement). Recommended: yes, apply everywhere — one statement, one look; the alternative is a page-only variant that drifts.
3. **Revision column as badges, dropped when every row reads the same.** Recommended: yes.
4. **Export at the band end, its reason on hover and focus only.** Recommended: yes, as page 1 did for the overview export.
