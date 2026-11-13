# Page 23 — Cause portfolio (`/reliability/portfolio`): what goes, what stays

Proposal, 2026-11-13, **propose and STOP** (RCA is outside the standing approval D12). Nothing is built. Owner-level choices are Asks with a Recommended answer; my own calls are Rulings.

Sample: `sample.html`, with `&open=1` (the newest investigations shown), `?rows=more` (illustrative extra rows: overdue actions, every verdict, a downtime difference, a claim in another currency, a retired code), `&kind=direct`, `&state=empty | error | more` (`more` = "Show more causes"), `&role=reza | farid | sara | leila | neda | omid`, `&help=1`, `&w=390`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md` (assumes every Recommended answer).

Figures: the two rows are HDPE-TRAIN's from the before capture (`docs/theme/redesign/evidence/pages/23-cause-portfolio/before/1440-day.png`, admin, all units, root causes, last 90 days):
- ME-INSPECTION-GAP "Inspection plan did not detect progressive contamination" · 1 investigation, 1 Closed, "Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)" · 4,200.00 USD · 2 actions (0 open, 0 overdue, 2 done, 0 cancelled) · 0 effective, 0 not effective, 1 insufficient evidence, 1 pending · claimed 4,200.00 USD · realised 0.01 recurrences (1 investigations);
- Uncoded (no catalogue cause of this kind) · 1 investigation, 1 Draft, "Pelletiser cutter vibration 2026-10-24 (UI review test case)" · No approved loss · 0 actions · all verdicts 0 · None · Not evaluated.

The window dates ("15 Aug – 13 Nov 2026", 90 days back from the capture day) and everything in `?rows=more` are illustrative and marked. Nobody signed in to the app or the API for this proposal.

## Shared frame

Pages 21, 22 and 23 share one frame, defined once in `../21-bad-actors/what-goes-what-stays.md` with the shared **Asks S1 and S2** and **Rulings S1–S16**; they apply here and are not repeated. This page uses `ReliabilityFrame`, `ReliabilityBand`, `ReliabilityFootStrip` and `UnitSearchField` from page 21's build.

## What is there today (code)

Code:
- `src/app/routes/reliability.tsx`; menu "Cause portfolio" (`navigation-items.ts:112`, `canViewAnalysis`); inbound links from the Dashboard's Asset reliability header (`pla-analytics/dashboard/reliability-links.ts`, "Cause portfolio") and the Reports R10 RCA tracker (`ops-reports/rca/rca-action-tracker-report.tsx`, "cause portfolio");
- `src/features/rca/portfolio/portfolio-page.tsx` (`PortfolioPage`, `Controls`, `ReportInfo`, `PortfolioBody` with "Show more causes"), `portfolio-table.tsx` (`PortfolioTable`, `DrillCell`, `columnsOf`), `portfolio-cells.tsx` (`CauseCell`, `CasesCell`, `ApprovedLossCell`, `ClaimedCell`, `ActionsCell`, `VerdictsCell`, `RealizedCell`), `portfolio-model.ts` (`WINDOW_DAYS` 30 / 90 / 180 / 365, default 90, `PORTFOLIO_KIND_LABELS`, `WINDOW_LABELS`, `portfolioFiltersFromParams`, `paramsFromPortfolioFilters`, `portfolioQuery`, `portfolioCasesHref`, `caseHref`);
- data: `useRcaPortfolio` (`api/v2/queries/rca-portfolio.ts`, keyset `useInfiniteQuery`, minute-stable window);
- shared: `select-field.tsx`, `unit-field.tsx`, `reliability-look.ts`, `ReportCard`, `value-basis.ts`, `rca/model/rca-labels.ts` (`statusLabel`).

Server: `GET /v2/reports/rca-portfolio` (`server/pro-act-backend/src/rca-case/portfolio/rca-portfolio.service.ts`, `portfolio-figures.ts`, `portfolio-sql.ts`; DTO `v2/reports/rca-portfolio-v2.dto.ts`). Query: `from` / `to` (≤ 400 days; investigations **opened** in it), `unitIds` (the page sends one or none), `causeKind` root | direct | contributing (default root), `currency` USD | IRR, `limit` (default 20, max 50), `cursor`. Rows per catalogue code of that kind plus the no-code row, ordered by investigations, coded before no-code. Per row: investigations by status and the five newest; approved loss (the investigation outcome's calculation, approved revisions only); actions total / open / overdue / done / cancelled (the RCA action overdue rule); verdict counts **per action** (effective, not effective, insufficient evidence, and "pending" = not cancelled and no verdict); claims in the asked currency and the number of claims in other currencies (never converted); realised difference per metric (recurrences, or downtime in seconds), summed over each investigation's latest evaluated action, = the baseline scaled to the post-action window minus what was observed (positive = fewer than expected). Note `NOTE`: "Approved loss (ledger, approved revisions only), claimed avoided loss (action owners) and realised difference (verification against the baseline, in recurrences or downtime seconds) are separate figures with different bases; they are never added together. A case counts in every row of its codes."

| Region | Controls and content |
|---|---|
| Header | h1 "Cause portfolio" (no eyebrow) |
| Filter row (`portfolio-controls`, labels above) | Unit ("All units" / "CODE — Name") · Group by (Root causes · Direct causes · Contributing causes) · Investigations opened (Last 30 / 90 / 180 / 365 days). URL: `unitId`, `causeKind`, `days`, defaults left out |
| Card "Loss, cause, action and outcome" | ⓘ: the server note + "Value basis: …" + basis sentence (money roles); count pill "(2)" only once every page is loaded |
| Table (`caption` "Loss, cause, action and outcome by cause", compact, scrollable) | # (position) · Cause (code bold, name; "Retired" warning badge; no code: "Uncoded (no catalogue cause of this kind)") · Investigations (total; "1 Closed" by status; up to five newest, each "title" → `/rca/:id`, "Actions" → `/rca/:id/actions`, "Loss lines" → `/rca/:id/links`) · Approved loss (money: "4,200.00 USD", "No approved loss", "Not reported in USD", "Not valued", hints) · Actions ("2", "0 open · 0 overdue" — overdue in warning text when > 0 —, "2 done · 0 cancelled") · Effectiveness ("0 effective", "0 not effective", "1 insufficient evidence · 1 pending") · Claimed avoided (money: "4,200.00 USD" or "None", "+1 in another currency") · Realised difference ("0.01 recurrences (1 investigations)", "3600 s downtime (…)", "Not evaluated") · Investigations list ("All investigations of ME-INSPECTION-GAP" → `/rca?causeCodeId=`; no code: "See the investigations listed") |
| Under the table | "Show more causes" (outline, small; "Loading…" while fetching) while the server has a next page |
| States | `DataState`: skeleton; error + Retry; empty "No investigation was opened in this window." |
| Foot strip | none |

Seen in the before captures (HDPE-TRAIN, admin): the two rows above; at 1440 the nine columns fit only by wrapping each cell to three to six lines (the cause name over four lines, "0 open · 0 overdue" over two); at 1000 the table already scrolls sideways inside its box and the last two columns are cut (`before/1000-day.png`); at 390 the filter row takes three lines and only "#", Cause and Investigations are visible (`before/390-day.png`). Night is legible.

By role (code read; before captures `role-*.png`):
- **admin**, **reza**, **farid**, **sara**, **leila**, **neda**: the same page; no write action on it; all of them have money (`canViewMoney`), so Approved loss and Claimed avoided show.
- **omid**: the shared No access page.
- The no-money branch (both money columns left out) is unreachable for today's roles; it stays.

Plants: approved loss is the outcome calculation over linked events and loss lines on both bases; realised differences come from action verification (state data), not from loss lines.

### Items hidden today

- The server note and the value basis: behind the ⓘ.
- That Actions and Effectiveness count **actions**, not investigations; that "pending" means "no verdict yet": written nowhere.
- What "Realised difference" is (baseline expected over the post-action window minus observed; sign meaning): only the server note says "verification against the baseline".
- Which window the figures cover: only the select ("Last 90 days"); `report.window` (sent) is never shown.
- The status of each of the newest investigations (`sample[].status`): sent, not shown (the status counts line gives the totals).

### Repetitive text

- "Loss, cause, action and outcome" over a page titled "Cause portfolio"; the count pill "(2)".
- "All investigations of ME-INSPECTION-GAP" repeats the code in its own column, beside the Investigations count.
- "USD" in every money cell; "0 …" for every empty verdict and action count.

### Defects found while reading

1. **Congestion.** Nine columns; each row stacks up to fifteen lines in one cell (five newest investigations × three links); at 1000 px the table already scrolls sideways and cuts Realised difference and the drill; at 390 two thirds of the row is off-screen (X16).
2. **Verdict words differ from the glossary:** "insufficient evidence" (glossary and the action verdict: "Not enough evidence yet"), "pending" (the case verdict word: "Not verified yet"; rca-sme M5).
3. **Durations in seconds:** a downtime difference prints "3600 s downtime" through `Quantity`, not `DurationText` (downtime-sme invariant 5, DECISIONS 2026-11-13 "One duration format").
4. **"(1 investigations)"**: not pluralised.
5. **Overdue as coloured text** ("0 overdue" in warning colour when > 0): a status shown by colour alone, no glyph (owner rule: tone + glyph + word; D17 makes Overdue a warning status everywhere).
6. **Counts that do not drill:** the status counts, the action counts and the verdict counts open nothing (rca-sme invariant 19 "portfolio rows open their rows"); only the code's investigations open, through a separate column (Ask 23-1).
7. **The drill drops the scope:** "All investigations of CODE" opens `/rca?causeCodeId=` without the unit, window or cause kind, so it can list more (and older) investigations than the row counts; not said (rca-sme D5).
8. **"Uncoded (no catalogue cause of this kind)"** spells out in brackets what the band already says (the kind), and "See the investigations listed" names a target that is the same cell.
9. **The window is never stated as dates**, only as "Last 90 days" in the select (owner date rule; design system §13 rule 14 "show the window in force").
10. **"Retired"** in warning tone (inactive is neutral).
11. **"None"** for no claim reads like a value; "No claim" says what is absent (rca-sme invariant 16).

## Overlap with Recurring causes (page 22)

The same catalogue codes, ranked by the same investigation counts, with the same approved-loss calculation, but over a window of opening, one cause kind and with the outcome chain. Kept apart by Ask 22-1 (Recommended: keep both, each help names the other). Each fact lives once per scope: here "investigations opened in this window"; there "every investigation to date".

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 2 | Visible card title "Loss, cause, action and outcome" | Screen-reader heading; the help keeps it in its title (Ruling 23.2) |
| 2 | Count pill "(2)" | Nothing: the rows are the count |
| 3 | "Investigations list" column ("All investigations of CODE", "See the investigations listed") | The Investigations count is the link (S9); the no-code row's count says why it has none (23.5) |
| 6 | The ⓘ | The help: the server note word for word in "How the figures fit together"; value basis and basis sentence in Data basis (23.14) |
| 7 | "USD" in each money cell | The headings "Approved loss (USD)", "Claimed avoided (USD)" (S7) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 → eyebrow "Asset reliability" + "Cause portfolio" (S1) |
| 1 | Tab row | none → Bad actors · Recurring causes · Cause portfolio (Ask S1) |
| 1 | Filters | labelled row → one band line: Units (search field) · "Last 90 days" · "Root causes"; one summary button below 640 px (23.1) |
| 4 | Newest investigations | always open in the cell → a closed disclosure "Newest investigations" under the count, each title with "Actions" and "Loss lines" as today (23.4) |
| 5 | No-code row | "Uncoded (no catalogue cause of this kind)" → "No root-cause code" (the kind from the band); its count says "No list for investigations without a code: the newest are below" (23.5) |
| 6 | Actions | "0 open · 0 overdue" coloured text → "0 open · 2 done · 0 cancelled" and a warning status badge "1 overdue" when there is one (23.6) |
| 7 | Effectiveness | "insufficient evidence", "pending" → "Not enough evidence yet", "Not verified yet" (23.7) |
| 8 | Realised difference | "0.01 recurrences (1 investigations)", "3600 s downtime" → "0.01 recurrences · 1 investigation", "−1 h downtime · 2 investigations" through `DurationText`, sign as sent (23.8) |
| 9 | Claimed avoided | "None" → "No claim" (23.9) |
| 10 | Retired | warning → neutral status badge (S8) |
| 11 | Status counts | text → links to the code's investigations of that status (Ask 23-1) |
| 12 | Window | the select only → "Investigations opened 15 Aug – 13 Nov 2026" in the foot strip (23.12) |
| 13 | Phones | sideways table → stacked rows (23.13) |
| 14 | Help | ⓘ → one help button (23.14) |

## What stays

- The route, menu entry, gate, page name and inbound links (Dashboard, Reports R10).
- Every choice, its URL parameter and default (`unitId` '', `causeKind` root, `days` 90 of 30 / 90 / 180 / 365); the minute-stable rolling window; the currency rule (the header's switch; claims in other currencies counted, never converted); the money rule (both money columns only with `canViewMoney`).
- The server's order and every figure as sent: position, code and name, "Retired", investigations by status, the five newest with their three links, approved loss with "No approved loss", "Not reported in USD", "Not valued", "partly valued", "provisional exchange rate"; actions total / open / overdue / done / cancelled; verdict counts; claimed avoided and "+n in another currency"; realised difference per metric and "Not evaluated"; the no-code row.
- Keyset paging and "Show more causes" (and "Loading…"); no total row; nothing summed, netted or re-sorted in the browser.
- The drill target `/rca?causeCodeId=` and the case links `/rca/:id`, `/rca/:id/actions`, `/rca/:id/links`.
- Empty text, error with Retry, loading.
- Test ids: `portfolio` (read by `e2e/marun-hdpe-tiers-readonly.spec.ts`), `portfolio-drill` (now on the count, `data-code`), `portfolio-cases`, `portfolio-case-link`, `portfolio-approved`, `portfolio-claimed`, `portfolio-actions`, `portfolio-verdicts`, `portfolio-realized`, `portfolio-retired`, `portfolio-more`, `portfolio-note` and `portfolio-basis` (inside the help).
- Sizes and density.

---

## Asks for the owner (Recommended answers marked)

Shared Asks S1 (one page or three) and S2 (the two "bad actors") are on page 21; Ask 22-1 (keep Recurring causes beside the portfolio) is on page 22.

**Ask 23-1 (owner): Should the portfolio's counts drill?** Today only the code's investigations open (through a separate column). The investigation list already filters by cause code **and** status; the action list cannot filter by cause code; nothing lists verdicts by code.
- Options:
  - **A. The count of each status opens the code's investigations of that status** (`/rca?causeCodeId=<id>&status=<status>`, existing filters); the investigation count opens all of them (as today, moved onto the count); action and verdict counts stay plain, and the help says why ("no list of actions by cause code; the newest investigations' Actions links open theirs"). **Recommended.**
  - B. No new links; the help says why each count has none.
  - C. A and also action / overdue counts drill, after a cause-code filter is added to the action list (server and page 18).
- Why A: every count drills to its rows (rca-sme invariant 19, owner rule "every KPI drills down"), through existing routes and filters only (as D11-1 decided for PLA); a reviewer clicks "1 Closure review" to reach the cases waiting for him. The links carry the code and the status, not the window, unit or kind (the list has no such filters); the help says so (S10).
- Cost if wrong: a few links in one cell; B is their removal.

---

## Rulings

Shared Rulings S1–S16 are on page 21.

- **Ruling 23.1: the band is one line — Units (`UnitSearchField`) · window (`BandSelect id="portfolio-window" label="Investigations opened"`, "Last 30 days" · "Last 90 days" · "Last 180 days" · "Last 365 days", `sm:w-40`) · cause kind (`BandSelect id="portfolio-kind" label="Group by"`, "Root causes" · "Direct causes" · "Contributing causes", `sm:w-48`); a second line would hold one control, so there is none; phone summary "All units · Last 90 days · Root causes"** — Rulings S3, S4; the same kind words as page 22 — cost if wrong: none.
- **Ruling 23.2: card title "Loss, cause, action and outcome" for screen readers only; no count pill (also not after every page loads); help "About loss, cause, action and outcome"** — Rulings S6, S14 — cost if wrong: none.
- **Ruling 23.3: the table reads # · Cause · Investigations · Approved loss (USD) · Actions · Effectiveness · Claimed avoided (USD) · Realised difference; the "Investigations list" column goes, the investigation count is the link (`portfolio-drill`, `ExitGlyph`)** — Rulings S7, S9; nine columns become eight; the order keeps the chain cause → loss → action → outcome — cost if wrong: one column back.
- **Ruling 23.4: the newest investigations (up to five) move into a closed disclosure "Newest investigations" under the count and the status line; inside, each reads its title (link to the investigation) with "Actions" and "Loss lines" as today** — the busiest cell becomes two lines until opened, nothing is removed (a disclosure is a regroup, as page 10's day statement); the code's full list is the count's link — cost if wrong: one click more to reach a sample case; `open` by default is one prop.
- **Ruling 23.5: the no-code row reads "No root-cause code" ("No direct-cause code", "No contributing-cause code" by the band's kind); its count is plain with the hint "No list for investigations without a code: the newest are below"** — names say what is missing (rca-sme invariant 16), the kind is said once (in the band) with the row's own words; a figure without a target says why (pla-sme D3) — cost if wrong: one phrase in `word-changes.md`.
- **Ruling 23.6: the Actions cell reads "2 actions" then "0 open · 2 done · 0 cancelled"; an overdue count above zero shows as a `StatusBadge` warning "1 overdue" with its glyph; zero overdue reads "0 overdue" in the plain line** — D17 (Overdue = warning status, tone + glyph + word, app-wide), owner rule (no colour alone) — cost if wrong: none.
- **Ruling 23.7: Effectiveness uses the verdict words of the app: "Effective", "Not effective", "Not enough evidence yet", "Not verified yet" (was "insufficient evidence" and "pending"), as counts of actions in plain text; the help says they count actions** — rca-sme §3 vocabulary and M5; verdict colours would add tones to counts, so they stay plain (invariant 2 keeps the success tone for recorded outcomes) — cost if wrong: four words.
- **Ruling 23.8: Realised difference keeps the server's sign (a minus as "−") and figure: recurrences with two decimals as today ("0.01 recurrences"), downtime through `DurationText` ("−1 h downtime"; was "3600 s downtime"); "(1 investigations)" becomes "· 1 investigation"; "Not evaluated" stays; the help says "positive = fewer recurrences or less downtime than the baseline expected"** — downtime-sme invariant 5 and DECISIONS 2026-11-13 (one duration format); pla-sme M3 (signs as sent); pluralisation (QA 2026-10-19 "counts are pluralised") — cost if wrong: none.
- **Ruling 23.9: "None" under Claimed avoided becomes "No claim"; "+1 in another currency" stays** — rca-sme invariant 16 (absence is not a value) — cost if wrong: one word.
- **Ruling 23.10: Approved loss keeps "No approved loss", "Not reported in USD", "Not valued" and its hints; only the currency moves to the heading** — Ruling S7 — cost if wrong: none.
- **Ruling 23.11: "Show more causes" stays under the table, with "Loading…" while it fetches; no count appears when every page is loaded** — keyset paging kept; owner text rule (no count pill) — cost if wrong: none.
- **Ruling 23.12: the foot strip reads "Investigations opened 15 Aug – 13 Nov 2026" (the server's `window`, plant short form) and no "Next" (last tab)** — Rulings S12, design system §13 rule 14 (show the window in force) — cost if wrong: none.
- **Ruling 23.13: below 640 px each row stacks: line 1 "#1 · ME-INSPECTION-GAP · Inspection plan did not detect progressive contamination"; line 2 "1 investigation · 1 Closed" (links) and the disclosure; line 3 "Approved loss 4,200.00 USD"; line 4 "2 actions · 0 open · 2 done · 0 cancelled" (and the overdue badge); line 5 "Not enough evidence yet 1 · Not verified yet 1" with the other verdicts; line 6 "Claimed 4,200.00 USD"; line 7 "Realised 0.01 recurrences · 1 investigation"** — Ruling S11; zero verdicts are kept in the line (facts) — cost if wrong: none.
- **Ruling 23.14: the help's parts: What it shows · How the figures fit together (the server note word for word, then: rows never added; actions and verdicts count actions; claims in another currency counted, not converted; realised difference defined) · Figures · Where the rows lead (the count, the status counts with Ask 23-1, the newest investigations' three links, the no-code row; what each carries) · Recurring causes (one line on the difference) · When figures are missing · Data basis (the window opened, value basis, basis sentence)** — Ruling S14 — cost if wrong: long dialog.
- **Ruling 23.15: the empty text "No investigation was opened in this window." and the error with Retry stay** — nothing to change — cost if wrong: none.
