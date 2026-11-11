# Page 5 — OEE (`/pla-analytics/oee`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12 (recommended option taken at every decision, each recorded as a ruling below). Nothing built. Sample: `sample.html` with `?state=full | missing | empty | declared`, `&help=oee | reconciled` opens a card's help dialog, `&theme=night`. Figures in the computed states are illustrative (HDPE-TRAIN is declared and shows no OEE); the declared state uses the live wording. Before screenshot: `docs/theme/redesign/evidence/baseline/light-1440/pla-analytics__oee.png` (HDPE-TRAIN, declared state, taken before page 1). Live captures at 1440 / 1000 / 390 come with the build.

Shared: header, tab row, band and foot strip are page 1's and are reused unchanged. Pieces that page 3 is building now and this page inherits without new work: card help (`ux-kit/card-help`, `ReportCard.help`), the warning note (`ux-kit/report-look/warning-note.tsx`), the pager rule (T12), "No approved plan · Plans ↗" (T11). This page's own pieces (`OeeTile`, the OEE tab) are used nowhere else. `OeeGroupTable` is also used by Trends ("OEE by unit", "OEE by product") and the Reports production report; it only gains an optional row link that this page alone passes.

## What is there today (code)

Code: `pla-analytics-page.tsx`, `tabs/oee-tab.tsx`, `components/oee-tile.tsx`, `oee-group-table.tsx`, `analytics-card.tsx`, `report-card.tsx`, `snapshot-status.tsx`, `declared-unavailable.tsx`, `scope-actions.tsx`, `pla-foot-strip.tsx`, `dashboard/kpi-info.tsx`, `dashboard/kpi-unavailable.ts`, `model/display.ts` (`kpiText`, `OEE_METRIC_LABELS`), `model/oee-row-note.ts`, `model/oee-column-order.ts`, `model/report-text.ts`, `model/declared-access.ts`, `model/analytics-scope.ts` (`oeeQuery`); server `v2/reports/oee-report.ts`, `report-sql.ts`, `domain/kpi/operational-oee.ts`, `reconciled-oee.ts`, `aggregate.ts`.

| Region | Controls and content |
|---|---|
| Header | Eyebrow "Production loss analysis", title "OEE" (page 1) |
| Tabs | Overview · Accounting statement · Loss breakdown · Trends · **OEE** · Reconciliation & data quality · Loss valuation (money roles) · Capacity gap |
| Band | Site (several sites only), Units search field, window preset, From / To, Revision (Approved only / Include drafts); no page field and no Ledger (`bandOf`); far end "Reports & exports ↗" (money roles) |
| Two cards | Side by side from 1280 px (`xl:grid-cols-2`), stacked below. Card "OEE" (server label "Operational OEE (ISO 22400)", shortened by `reportText`) and card "Reconciled PLA OEE". One request each (`GET /v2/reports/oee?groupBy=unit&policy=…`) |
| Card header | Title; "Provisional" badge when drafts are included and the response is provisional (one per card, none per row) |
| Card lead | "Incomplete data: only calculated periods are counted (98 % of periods calculated)." when coverage < 1 or periods are missing; "Details" disclosure: "42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of …" |
| Tiles | OEE · Availability · Performance · Quality (2 × 2 below 640 px, 4 across above). Each has a `?` toggletip: "<server label> · <denominator>" and, without a value, ". Not available: <reason>". Operational denominators: OEE "good output at the sustained rate (as time) ÷ scheduled time", Availability "run time ÷ scheduled time", Performance "output at the sustained rate ÷ run time", Quality "good ÷ total output". Reconciled: OEE "capacity-ledger good ÷ capacity (only when the capacity ledger has nothing unaccounted)", the other three "capacity ledger". Value "62.1 %", or "—" over "Not available"; a figure above 100 % carries a red "Above 100 %" badge (`Badge variant="destructive"`) |
| Table | Unit · OEE · Availability · Performance · Quality (screen-reader caption "OEE by unit" / "Reconciled PLA OEE by unit"), compact, 20 rows a page with the shared pager (hidden up to 20 units). Unit name as text; row note "No approved plan · Open Plans" (`NoPlanLink`) or one "Not available: …" when the whole row has no figure (cells "—"). Empty: "No groups in this scope." No links |
| Foot strip | "12 Oct – 11 Nov 2026" · "Next: Reconciliation & data quality →" |
| States | Suspense skeleton while the page code loads; per card: loading skeleton, refreshing bar over kept figures, error with Retry (one per request); a window with no calculated period shows four "—" tiles and "No groups in this scope." in each card |
| Declared plant (HDPE-TRAIN) | Header "OEE"; tab row without OEE and Capacity gap (no tab selected); no band, no foot strip; "Reports & exports ↗" alone at the right (money roles); dashed note "Not available: this plant accounts declared losses" (`DECLARED_NOT_AVAILABLE`). The rail still lists OEE (D4-B) |
| Charts | None on this page. `charts/oee-trend-chart.tsx` ("OEE trend") and `charts/oee-loss-chart.tsx` ("Where production was lost") render in the Dashboard's OEE section (`dashboard/oee-section.tsx`, page 39) and are not touched here |

By role: every role opens the page (operations). omid (operator) sees the same cards; the band has no "Reports & exports ↗". No money figure is on the page for any role. reza, sara, leila, farid, darya, kamran, admin see the same layout. On HDPE-TRAIN every role sees the declared note.

### Items hidden today

Two "Details" disclosures (runs, policy, coverage, as of); eight tile toggletips (definitions, policy label, the "Not available" reason); the table captions (screen readers only); the pager up to 20 units; "Reports & exports ↗" for operators; the page itself on declared plants (tab left out).

### Repetitive text

- The incomplete line twice (one per card); the coverage four times (line and Details, per card); runs and policy twice. Both requests use the same `periodStats(scope)`, so the two cards always say the same thing.
- The policy label in every tile toggletip; the three reconciled A / P / Q toggletips are identical ("Reconciled PLA OEE · capacity ledger").
- "Not available" under four tiles when they share one reason (usual on the reconciled card: "loss basis incomplete").
- With one unit in scope the table's single row repeats the four tiles (the server's total and the unit row sum the same period rows).
- An empty window says it twice per card: four "—" tiles and "No groups in this scope.".

### Defects found while reading

1. The tile toggletip prints the raw server label "Operational OEE (ISO 22400)". The title and the card dropped it (owner 24 Oct 2026: no "Operational", no "(ISO 22400)"); pla-sme `references/standards.md` §1: never write ISO 22400 on a Forge screen.
2. `OeeTab` does not pass `approvedOnly` to `AnalyticsCard`, so with "Approved only" the note still says "calculated" (same defect as page 3).
3. While the plant's accounting mode is loading, `isDeclared` reads false (`useLossAccountingMode` returns computed defaults and the page ignores `isLoading`): a declared plant briefly renders the two OEE cards and sends two OEE requests before the declared note replaces them.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 3 | Eight tile `?` toggletips | One help button per card (1); each figure's meaning and denominator in its "Figures" section; the "Not available" reason on screen (5) |
| 2 | "Incomplete data …" line and "Details" in each card | One warning note above both cards: "Totals are incomplete: 98 % of periods calculated (3 periods missing)." ("approved" with Approved only); runs, policy, coverage and "as of 11 Nov 23:01" in each card's help, "Data basis" |
| 5 | "Not available" under four tiles that share one reason | Tiles keep "—" and "Not available"; the reason once under the tiles: "Not available: loss basis incomplete." |
| 8 | The table when it holds one row | Not shown: the tiles are that row; a "No approved plan · Plans ↗" note on it moves under the tiles |
| 9 | Four "—" tiles plus "No groups in this scope." in an empty window | One message per card: "No calculated period in this window." |
| 10 | "Operational OEE (ISO 22400)" in the toggletips | Gone; the help says "OEE" and "Reconciled PLA OEE" |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Help | Eight toggletips and two "Details" → one outlined "?" button at each card's top right (D10); dialog parts: What it shows · How the figures fit together · Figures · Where the figures lead · Data basis · When figures are missing |
| 2 | Incomplete facts | Inside each card → one note between the band and the cards |
| 4 | Tile drills | No drill → Availability and Performance "Loss events ↗" (the loss events of that component, same scope), Quality "Dispositions ↗" (the periods with their lot dispositions); OEE has none, its rows are the table below and the help says so. Both cards |
| 5 | Differing "Not available" reasons | Toggletip → the tile's caption: "Not available: inputs missing" |
| 6 | "Above 100 %" | Red shadcn badge → status badge, danger tone, glyph and word, from the shared `StatusBadge` |
| 7 | Unit names in the tables | Text → link to that unit's loss events (same target as the loss tree's unit rows) |
| 11 | Declared plant | No flash of OEE cards: the page waits for the accounting mode before it picks the content (skeleton meanwhile); then unchanged |
| 12 | "No approved plan · Open Plans" | → "No approved plan · Plans ↗" (page 3 T11, shared) |
| — | Pager | Drops "1–20 of N" where "Page x of y" shows (page 3 T12, shared); shows only above 20 units |

## What stays

Both cards, side by side as today, their titles "OEE" and "Reconciled PLA OEE", the four tiles in the order OEE, Availability, Performance, Quality and their values, the "—" and "Not available" of a missing figure, the "Above 100 %" flag, one Provisional badge per card, the per-unit tables with every column, row note and the pager, the band and its exit for money roles, the foot strip, the loading, refreshing and error states with Retry, the declared note and its wording, role rules, routes and URLs, sizes and density. Charts: none on the page; the Dashboard's OEE charts are untouched.

## Rulings (D12: recommended options taken)

1. **Ruling: no row of sub-views; the two cards stay side by side.** — The page answers one question (how well did the units turn time or capacity into good output) on two bases that are shown together by design and never mixed (KPI03 / KPI04, D04); the owner's rule gives tabs only to distinct questions. — Cost if wrong: a later `?policy=` views row; the cards are already self-contained.
2. **Ruling: card titles stay "OEE" and "Reconciled PLA OEE", although the page is also "OEE".** — The owner's 24 Oct naming bans "Operational", and the second card needs the plain name as its contrast; any other title would be a new word. — Cost if wrong: one rename.
3. **Ruling: one incomplete note above both cards, not one per card.** — Both requests read the same periods (`periodStats(scope)`), so coverage and missing count are identical; page 3's Repeat causes did the same for two cards. The note reads the operational response, the reconciled one when that failed. — Cost if wrong: none for the figures; each card's help still states its own coverage.
4. **Ruling: the Provisional badge stays one per card (not one above both, unlike page 3's Repeat causes).** — Each card's flag comes from its own response and can differ (reconciled figures can all be unavailable while the operational ones are provisional); pla-sme invariant 3 allows one marker per card. — Cost if wrong: one extra word on screen.
5. **Ruling: tiles drill with existing builders only: Availability and Performance → `lossEventsLink(scope, { eventOee })` "Loss events ↗", Quality → `dispositionsLink(scope)` "Dispositions ↗", on both cards; the OEE tiles get no link and the help says why.** — Owner rule "every KPI drills down", pla-sme invariant 16, and page 2's approved targets (D11-1). No builder exists for "OEE over time" on Trends or for the capacity-ledger waterfall, so the operational OEE help points to the table and Trends, the reconciled one to the Overview waterfall with Ledger "Capacity". — Cost if wrong: the reconciled A / P / Q links list events whose lost quantities are plan-ledger lines while the ratios use capacity-ledger quantities; the help says so.
6. **Ruling: unit names link to that unit's loss events (`lossEventsLink(scope, { unitIds: [key] })`).** — Same target as the loss tree's unit rows (`lossGroupLink`, D11), so each row drills to the events behind it. `OeeGroupTable` gains an optional row link; only this page passes it, Trends and Reports decide in their own phase. — Cost if wrong: one optional prop to remove.
7. **Ruling: the "Not available" reason stays on screen: once under the tiles when all four share it (`sharedUnavailableReason`), otherwise in each tile's caption, in the `kpiText` wording.** — The toggletip that held it goes (D10); pla-sme invariants 10 and 20 keep missing-data facts visible. — Cost if wrong: a small caption under some tiles.
8. **Ruling: the per-unit table is not shown when it would hold one row; a no-plan note on that row moves under the tiles.** — The row repeats the tiles exactly (server total and unit row sum the same period rows); the band names the unit; owner text rule "each fact once". — Cost if wrong: the unit's name next to its figures; an e2e assertion (T41) changes.
9. **Ruling: an empty window shows one message per card, "No calculated period in this window.", instead of four "—" tiles and "No groups in this scope.".** — Owner text rule "one note instead of several empty panels"; pla-sme S3 "empty names what is missing". Only this page's cards change; the shared table keeps its own empty text on Trends and Reports. — Cost if wrong: a word change, recorded in `word-changes.md`.
10. **Ruling: the help states the identity in words ("OEE = Availability × Performance × Quality") and lists the four live figures; it prints no product and no numerator or denominator.** — The server guarantees the identity (components summed over the periods whose OEE is complete, `report-sql.ts`), but a product of rounded figures can miss by 0.1 %; printing numerators and denominators would add figures (nothing added). — Cost if wrong: the reader multiplies for himself.
11. **Ruling: the help never says "ISO 22400" or "Operational"; Availability is explained with its denominator: run time ÷ scheduled time, planned and external stops inside the schedule count, micro-stops and slowdowns stay in run time and lower Performance.** — pla-sme standards §1, downtime-sme invariants 9 and 11; fixes defect 1. — Cost if wrong: none.
12. **Ruling: "Above 100 %" becomes a `StatusBadge` in the danger tone with its glyph.** — Owner visual rule: status badges are tone, glyph and word from one shared source; today's colour (red) is kept. — Cost if wrong: tone change in one line.
13. **Ruling: the declared state stays as it is (header, tab row, "Reports & exports ↗" for money roles, the note); no band and no foot strip.** — There is nothing to scope and the tab row hands on; pla-sme invariant 14 is met by the note; the rail lists OEE by D4-B. — Cost if wrong: a foot strip can be added later.
14. **Ruling: capacity-based pages (OEE, Capacity gap) show the skeleton until the accounting mode is known.** — Prevents OEE cards and requests on a declared plant (invariant 14); a state fix in the shared PLA page, so Capacity gap gets it too (said here as the rules ask). — Cost if wrong: a skeleton for one fast cached request (5 min) on first visit.
15. **Ruling: the percent sign stays in every cell; no unit moves to the column headings.** — Percent is the value's format, as the Share and Cumulative columns kept it on page 3; moving it would change Trends and Reports too. — Cost if wrong: one heading change in a shared table.
