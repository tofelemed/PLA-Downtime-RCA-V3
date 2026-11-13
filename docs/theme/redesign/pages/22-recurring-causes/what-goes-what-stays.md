# Page 22 — Recurring causes (`/reliability/causes`): what goes, what stays

Proposal, 2026-11-13, **propose and STOP** (RCA is outside the standing approval D12). Nothing is built. Owner-level choices are Asks with a Recommended answer; my own calls are Rulings.

Sample: `sample.html`, with `?rows=more` (illustrative extra rows, a retired code, an unvalued row, a row with no approved loss), `&kind=root`, `&rank=loss`, `&state=empty | error`, `&role=reza | farid | sara | leila | neda | omid`, `&help=1`, `&w=390`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md` (assumes every Recommended answer).

Figures: the three rows MAT-LUBE-CONTAM "Lubricant contamination degraded gearbox lubrication", ME-INSPECTION-GAP "Inspection plan did not detect progressive contamination", ME-OIL-LIMITS "Lubricant condition limits and response not defined", each 1 investigation · 1 cause recorded · 4,200.00 USD, are HDPE-TRAIN's from the before capture (`docs/theme/redesign/evidence/pages/22-recurring-causes/before/1440-day.png`, admin, all units, all kinds, by number of investigations). They are one investigation naming three codes. Everything else in the sample is illustrative and marked. Nobody signed in to the app or the API for this proposal.

## Shared frame

Pages 21, 22 and 23 share one frame: the header with the eyebrow "Asset reliability", the tab row, the band look, the card look, the stacked phone rows and the foot strip. It is defined once in `../21-bad-actors/what-goes-what-stays.md` ("The frame pages 21, 22 and 23 share"), with the shared **Asks S1 and S2** and the shared **Rulings S1–S16**; they apply here and are not repeated. This page uses `ReliabilityFrame`, `ReliabilityBand`, `ReliabilityFootStrip`, `UnitSearchField` and `RankToggle` from page 21's build.

## What is there today (code)

Code:
- `src/app/routes/reliability.tsx`; menu "Recurring causes" (`navigation-items.ts:111`, section "Asset reliability", `canViewAnalysis`); the route gate's No access page for others;
- `src/features/rca/causes-report/cause-report-page.tsx` (`CauseReportPage`, `Controls`, `ReportInfo`), `cause-report-table.tsx` (`CauseReportTable`, `LossCell`, `CauseCell`, `columnsOf`), `cause-report-model.ts` (`filtersFromParams`, `paramsFromFilters`, `causeReportQuery`, `KIND_LABELS`, `SORT_LABELS`, `causeCasesHref`);
- shared: `rca/components/select-field.tsx`, `unit-field.tsx`, `reliability-look.ts`; `pla-analytics/components/report-card.tsx`; `ux-kit/labels/value-basis.ts`; `display-currency/money-format.ts` (`entriesInCurrency`, `currencyDigits`).

Server: `GET /v2/reports/rca-causes` (`server/pro-act-backend/src/rca-case/rca-cause-report.service.ts`, DTO `RcaCauseReportQueryDto` in `v2/rca/rca-case-causes-v2.dto.ts`). Query: `kind` (root | direct | contributing; all when absent), `unitId` (one unit), `sort` cases | approvedLoss, `currency`, `limit` (default 20, max 50; the page sends none). The ranking counts **every investigation to date** (no window), any status, of the caller's units that names a library code in a cause of that kind, ordered by investigations, then causes recorded, then code. `sort=approvedLoss` re-orders **that top 20** by approved loss in the currency (unvalued last); a code outside the 20 most-named never shows. Investigations naming no code are not ranked. Approved loss = the investigation outcome's calculation over the investigations' linked events and loss lines (approved revisions only), one figure per code; amounts left out for roles without money.

| Region | Controls and content |
|---|---|
| Header | h1 "Recurring causes" (no eyebrow) |
| Filter row (`cause-report-controls`, labels above) | Unit ("All units" or "CODE — Name", disabled until the units load) · Cause kind (All kinds · Root causes · Direct causes · Contributing causes) · Rank by (Number of investigations · Approved loss; only the first without money). URL: `unitId`, `kind`, `sort`, default values left out |
| Card "Top recurring causes" | ⓘ beside the title: "Investigations of your units naming each code of the cause library; the top 20 by number of investigations." + "Value basis: Contribution margin." + the basis sentence (money roles); count pill "(3)" |
| Table (`caption` "Recurring causes", compact, scrollable) | # (position in the server's order) · Code · Cause (name; "Retired" warning badge on an inactive code) · Investigations · Causes recorded · Approved loss (money roles: "4,200.00 USD", "No approved loss", "Not valued", "(partly valued)", "(provisional exchange rate)" in warning text) · Investigations list ("Open investigations" → `/rca?causeCodeId=<id>`, named "Open the investigations naming CODE Name") |
| States | `DataState`: skeleton; error + Retry; empty "No investigation in this selection names a cause code of the library yet." (the table's own empty text "No investigation names a cause code of the library yet." is never reached) |
| Foot strip | none |

Seen in the before captures (HDPE-TRAIN, admin): three rows as quoted; each says "Open investigations" in the last column; at 1440 the Cause column is wide and the figures sit far right; at 390 the filter row takes three lines and the table scrolls inside its box. Night is legible.

By role (code read; before captures `role-*.png`):
- **admin**, **reza**, **farid**, **sara**, **leila**, **neda**: the same page (no write action on it); everyone who opens it has money (`canViewMoney`), so "Approved loss" and its rank option show for all of them.
- **omid**: the shared No access page.
- The "no money" branch (no Approved loss column, ranking by investigations only) is unreachable for today's roles; it stays.

Declared and computed plants: the approved loss is the outcome calculation over linked events and loss lines; on a declared plant the lines are the declared production loss lines the investigation links. No plant-specific wording on this page.

### Items hidden today

- What the ranking counts (every investigation to date, any status), the top-20 rule and the value basis: behind the ⓘ.
- That ranking by approved loss only re-orders the 20 most-named codes: written nowhere.
- That a case naming several codes counts in each of their rows (HDPE-TRAIN's three rows are one investigation): written nowhere.
- That investigations without a code are not ranked: written nowhere.
- `asOf` (sent): not shown; the figures are live.
- The response does not say how many codes the 20-row cut leaves out (no `truncated`): a backend item.

### Repetitive text

- "Top recurring causes" over a page titled "Recurring causes"; the count pill "(3)" beside three rows.
- "Open investigations" in every row, under a heading "Investigations list", beside the column "Investigations" that holds the count; "Open" also reads like the investigation state "open".
- "USD" in every cell.
- The code and its name in two columns, side by side.

### Defects found while reading

1. The drill opens the RCA list filtered by the code only: not by the unit chosen in the band, nor by the cause kind; so the list can hold more investigations than the row counts, and nothing says so (rca-sme D5).
2. "Rank by Approved loss" reads as "the costliest causes" but only re-orders the 20 codes named most often (rca-sme M5; pla-sme M5 / invariant 12).
3. No total is shown, rightly (a case counts in several rows), but nothing says why; a reader sums 3 × 4,200 USD (rca-sme red flag "repeat-counted rows given a total").
4. "Retired" is a warning badge; a retired code is inactive (plan §11, `status-tone.ts`: neutral).
5. "All kinds" in an unlabelled field would not say what kind (the band names fields by their options).
6. At 390 the table scrolls sideways inside its box (X16).
7. No foot strip; the page states no scope at all, while it has one: every investigation to date.

## Overlap with Cause portfolio (page 23) and Bad actors (page 21)

- **Cause portfolio** ranks the same catalogue codes by the same investigation counts, with the same approved-loss calculation. It differs in scope (investigations **opened in a window**, one cause kind, an Uncoded row, pages of 20) and adds actions, effectiveness, claims and realised differences. With a window of 365 days and kind Root, the two pages show near-identical first columns. → **Ask 22-1**.
- **Bad actors** ranks assets, not causes; no shared fact.
- **PLA › Loss breakdown › Repeat causes** (`?breakdown=repeat-causes`) ranks stop reasons that repeat (event reason codes), not RCA cause codes; different library, no shared fact. The help says the difference in one line (a reader meets "repeat causes" and "recurring causes" in two sections).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 3 | Visible card title "Top recurring causes" | Screen-reader heading; the help keeps the name (Ruling 22.3) |
| 3 | Count pill "(3)" | Nothing: the rows are the count |
| 4 | The ⓘ | The help: "What it shows" starts with its sentence word for word; value basis and basis sentence in Data basis (Ruling 22.12) |
| 5 | "Investigations list" column and its "Open investigations" links | The Investigations count is the link, same target, same accessible name (Ruling 22.4, S9) |
| 6 | "USD" in each cell | The heading "Approved loss (USD)" (S7) |
| 7 | The separate Code column | The Cause cell reads "MAT-LUBE-CONTAM · Lubricant contamination …" (Ruling 22.4, S8) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 → eyebrow "Asset reliability" + "Recurring causes" (S1) |
| 2 | Tab row | none → Bad actors · Recurring causes · Cause portfolio (Ask S1) |
| 3 | Filters | labelled row → one band line: Units (search field, "All units") · "All cause kinds" / "Root causes" / "Direct causes" / "Contributing causes"; one summary button below 640 px (Ruling 22.1) |
| 4 | Rank by | band select → card-head toggle "Investigations · Approved loss" (Ruling 22.2) |
| 5 | Retired | warning badge → neutral status badge (S8) |
| 6 | Drill | "Open investigations" link in its own column → the count, with `ExitGlyph`; the help says it carries the code only (Rulings 22.4, 22.10) |
| 7 | Help | ⓘ → one help button with the ranking rules: every investigation to date, top 20, "Approved loss" re-orders those 20, no total, investigations without a code (Rulings 22.5–22.8, 22.12) |
| 8 | Phones | sideways table → stacked rows (Ruling 22.11) |
| 9 | Foot strip | none → "All investigations to date · Next: Cause portfolio →" (Ruling 22.9) |

## What stays

- The route, menu entry, gate and page name; every choice, its URL parameter and default (`unitId` '', `kind` all, `sort` cases), the money rule (Approved loss only with `canViewMoney`; ranking by it only then), the currency rule (the header's switch, never converted).
- The server's order and every figure as sent: position, code, name, "Retired", investigations, causes recorded, approved loss with "No approved loss", "Not valued", "partly valued", "provisional exchange rate"; no total.
- The drill target `/rca?causeCodeId=<id>` and its accessible name; the RCA list's cause chip that names the code (page 18).
- The empty texts, the error with Retry, loading.
- Test ids: `cause-report` (the e2e spec `marun-hdpe-tiers-readonly.spec.ts` reads it), `cause-report-cases` (`data-code`), `cause-report-loss` (`data-status`), `cause-report-retired`, `cause-report-note` and `cause-report-basis` (now inside the help).
- Sizes and density.

---

## Asks for the owner (Recommended answers marked)

Shared Asks S1 (one page or three) and S2 (the two "bad actors") are on page 21.

**Ask 22-1 (owner): Recurring causes and Cause portfolio rank the same cause codes by the same investigation counts, with the same approved loss. Keep both pages?**
- Options:
  - **A. Keep both, distinct by scope and question**: Recurring causes = every investigation to date, every cause kind, ranked by investigations or approved loss ("which causes keep coming back?"); Cause portfolio = investigations opened in a window, one kind, with actions and outcomes ("is what we do about them working?"). Each help names the other and the difference in one line. **Recommended.**
  - B. Merge: Recurring causes becomes a view of Cause portfolio ("Ranking · Outcomes" in a views row); `/reliability/causes` redirects; the sidebar loses one entry.
  - C. Keep both and give Recurring causes the portfolio's window (a server change: the ranking takes `from` / `to`).
- Why A: the questions differ, and recurrence is read over the whole history (a cause that came back three times in two years is a recurring cause even if none of its cases opened this quarter); the all-kinds view and "Causes recorded" exist only here; the RCA list's cause chip and its tests are built around this page; nothing is removed or moved. C would add a filter the owner has not asked for.
- Cost if wrong: two pages that look alike stay side by side; B later is a redirect and a views row; C is a server filter and one band field.

---

## Rulings

Shared Rulings S1–S16 are on page 21.

- **Ruling 22.1: the band is one line — Units (`UnitSearchField`, "All units" first) · cause kind (`BandSelect id="cause-report-kind" label="Cause kind"`, "All cause kinds" · "Root causes" · "Direct causes" · "Contributing causes", `sm:w-48`); a second line would hold one control, so there is none; phone summary "All units · All cause kinds"** — Rulings S3, S4; "All kinds" → "All cause kinds" because the field has no visible label (owner band rule) — cost if wrong: two words.
- **Ruling 22.2: the rank toggle in the card head reads "Investigations · Approved loss" (was the select "Number of investigations · Approved loss"); "Approved loss" only with `canViewMoney`; with one option no toggle is drawn** — Ruling S5; one option is no choice (`ViewRow` rule) — cost if wrong: one word.
- **Ruling 22.3: card title "Top recurring causes" for screen readers only; no count pill; help "About top recurring causes"** — Rulings S6, S14 — cost if wrong: none.
- **Ruling 22.4: the table reads # · Cause ("CODE · Name" and "Retired") · Investigations (the count, a link to `/rca?causeCodeId=`, `ExitGlyph`, name "Open the investigations naming CODE · Name") · Causes recorded · Approved loss (USD); the separate Code column and the "Investigations list" column go** — Rulings S7, S8, S9; seven columns become five, nothing removed — cost if wrong: the code in a column of its own again.
- **Ruling 22.5: no total row; the help says why ("an investigation that names several codes counts in each of their rows, so rows are never added")** — rca-sme invariant 20 and red flag; HDPE-TRAIN's three rows are one investigation — cost if wrong: none.
- **Ruling 22.6: the help says what "Approved loss" ranking does: "orders the 20 codes named most often by their approved loss in the display currency; a code outside those 20 is not listed, however large its loss"** — rca-sme M5 (verdicts and rules as the server applies them), pla-sme invariant 12 (a share or ranking names its whole) — cost if wrong: none.
- **Ruling 22.7: the 20-code cut is said in the help ("the 20 codes named most often"); no truncation sentence on screen, because the report does not send how many codes are left out (backend item)** — pla-sme invariant 12 met in words until the count exists — cost if wrong: none.
- **Ruling 22.8: the help says investigations naming no code of the library are not ranked, and that Cause portfolio lists them in its "No root-cause code" row** — rca-sme S3 (say what is missing), Ask 22-1 — cost if wrong: one line.
- **Ruling 22.9: the foot strip reads "All investigations to date" and "Next: Cause portfolio →"** — Ruling S12; the page's scope stated once (it has no window) — cost if wrong: none.
- **Ruling 22.10: the help's "Where the rows lead" says the count opens RCA Analysis filtered by the code ("Cause: CODE — Name"), carrying neither the unit nor the cause kind, so the list can hold more investigations** — Ruling S10, rca-sme D5; unit and kind filters on the investigation list are a backend and page 18 item — cost if wrong: none.
- **Ruling 22.11: below 640 px each row stacks: line 1 "#1 · MAT-LUBE-CONTAM · Lubricant contamination degraded gearbox lubrication" (and "Retired"); line 2 "1 investigation · 1 cause recorded" (the count is the link); line 3 "Approved loss 4,200.00 USD" (money roles)** — Ruling S11 — cost if wrong: none.
- **Ruling 22.12: the help's parts: What it shows (the ⓘ sentence word for word, then "every investigation to date, any status; the unit and cause kind in the band") · How the figures fit together · Figures · Where the rows lead · Other rankings (Cause portfolio; PLA repeat causes rank stop reasons, not cause codes) · When figures are missing · Data basis (value basis, basis sentence word for word)** — Ruling S14 — cost if wrong: long dialog.
- **Ruling 22.13: the empty texts stay as built; the error with Retry stays** — nothing to change — cost if wrong: none.
