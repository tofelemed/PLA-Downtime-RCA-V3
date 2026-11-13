# Page 21 — Bad actors (`/reliability/bad-actors`): what goes, what stays

Proposal, 2026-11-13, **propose and STOP** (the owner's standing approval D12 covered PLA and Downtime only; RCA goes back to propose-and-stop). Nothing is built. Every owner-level choice is an Ask with a Recommended answer; my own calls under the standing rules are Rulings.

Sample: `sample.html`, with `?rows=more` (illustrative extra rows: every trigger state, a linked investigation), `&group=mode` (by asset and failure mode), `&rank=value | incidents`, `&state=empty | error | complete`, `&role=reza | farid | sara | leila | neda | omid`, `&help=1`, `&w=390` (phone width), `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md` (assumes every Recommended answer).

Figures: the row "EXT1-Main Main drive and gearbox · 28.00 t · 4,200.00 USD · 8 · 4 h 17 min · Bad actor (triggered) · 2 h 55 min of 8 h same-mode downtime · Investigation recommended" and the note "41 periods not included: No approved plan covers these periods." are HDPE-TRAIN's, from the before captures (`docs/theme/redesign/evidence/pages/21-bad-actors/before/1440-day.png`, admin, review month November 2026, by asset, approved lost quantity, top 5). Illustrative and marked: the window dates (the RCA policy's rolling window is not on screen today; 90 days is the CA8 pilot value), the firing date, the extra rows of `?rows=more`, the failure modes, the help's data basis. Nobody signed in to the app or the API for this proposal; no figure was read from the server.

---

## The frame pages 21, 22 and 23 share (said once here)

These are analysis pages, like the Downtime views: a question, a scope, a ranked table, a drill. Today each is a bare h1, a labelled filter row and one card with an ⓘ and a count pill; none has an eyebrow, a band, a tab row or a foot strip, and none stacks on a phone. They should share one frame and one look.

| Region | Today (all three) | Proposed (all three) |
|---|---|---|
| Header | h1 only ("Bad actors", "Recurring causes", "Cause portfolio") | `PageHeader` eyebrow **"Asset reliability"** (the sidebar section, as PLA and Downtime take theirs) + the menu name as title (page-names test unchanged) |
| Between pages | sidebar only | a tab row "Reliability analysis pages": **Bad actors · Recurring causes · Cause portfolio**, in work order (which assets hurt → which causes recur → what is done and did it work), real links, `AnalysisPageNav` reused (Ask S1) |
| Filters | a loose row of labelled native selects, `h-9`, labels above | one band look (`PageBand`, label "Reliability scope"): line 1 the scope, line 2 the selects that change the view at fixed widths, a line 2 of one control joins line 1; unlabelled fields named by their options (labels kept for screen readers); below 640 px one summary button opening a sheet |
| Ranking measure | "Rank by" select in the filter row (21, 22) | a segmented toggle in the card head, as page 15's Duration · Frequency |
| Card | `ReportCard` with a visible title that repeats the page, an ⓘ beside it, a count pill "(n)" | the same `ReportCard`: title for screen readers only (the tab names it), the toggle, **one help button** last in the head (D10, X4); no ⓘ, no pill |
| Table | `DataTable` compact, scrolls sideways inside its box at 390, units and currencies repeated in every cell, code and name side by side or in two columns | headings carry the unit or currency, cells the bare figure; code · name in one cell; the count is the drill; below 640 px each row stacks with `StackedCell`, every fact kept |
| Foot strip | none | the scope once and "Next: X →" in tab order; none after Cause portfolio |

Pieces the three pages add for each other, said once (no copies):

| Piece | File (new unless said) | Used by |
|---|---|---|
| `RELIABILITY_PAGES` (key, path, label, in work order) | `src/features/rca/reliability/reliability-pages.ts` | tab row, foot strip |
| `ReliabilityFrame`: header, tab row, children, foot strip | `src/features/rca/reliability/reliability-frame.tsx` | 21, 22, 23 |
| `ReliabilityBand`: `PageBand` with label, test id, summary, optional second line | `src/features/rca/reliability/reliability-band.tsx` | 21, 22, 23 |
| `ReliabilityFootStrip`: `PageFootStrip` with the scope text and the next tab | `src/features/rca/reliability/reliability-foot-strip.tsx` | 21, 22, 23 |
| `UnitSearchField`: the band's search field, single mode, "All units" first, the `UnitField` lookup | `src/features/rca/reliability/unit-search-field.tsx` | 22, 23 |
| `RankToggle`: a `ToggleGroup` of ranking measures, `aria-label` "Rank by" | `src/features/rca/reliability/rank-toggle.tsx` | 21, 22 |
| Trigger tones `BAD_ACTOR_TRIGGER_TONES` | `src/features/ux-kit/labels/status-tones.ts` (one more map) | 21 |

---

## What is there today (code)

Code:
- `src/app/routes/reliability.tsx` (lazy route), `src/features/auth/navigation-items.ts:110` (menu "Bad actors", section "Asset reliability", `canViewAnalysis`), `src/app/routes/route-capability-gate.tsx` (a typed URL without the capability shows "No access");
- `src/features/rca/bad-actors/bad-actor-page.tsx` (`BadActorPage`, `Controls`, `ReportInfo`, `ExcludedNote`, `ReportBody`), `bad-actor-table.tsx` (`BadActorTable`, `ValueCell`, `TriggerCell`, `useFailureModeName`, `columnsOf`), `bad-actor-model.ts` (`filtersFromParams`, `paramsFromFilters`, `badActorQuery`, `GROUP_LABELS`, `RANK_LABELS`, `LIMITS`, `TRIGGER_LABELS`, `failureModeText`, `rcaStateOfTrigger`, `assetText`, `badActorStartRca`, `reviewWindowDates`, `excludedPeriodsNote`, `badActorEventsHref`);
- shared: `rca/components/select-field.tsx`, `reliability-look.ts` (`provisional: false, ownEmpty: true`), `event-rca-chip.tsx`, `start-rca-link.tsx`; `pla-analytics/components/report-card.tsx` (`info` → `KpiInfo`); `ux-kit/data-state`, `data-table`, `duration-text`, `quantity`, `date-inputs/plant-month-input.tsx`, `labels/value-basis.ts` (`valueBasisLabel`, `basisSentence`).

Server: `GET /v2/reports/bad-actors` (`server/pro-act-backend/src/v2/reports/bad-actor-v2.controller.ts`, `bad-actor-v2.service.ts`, `bad-actor-sql.ts`, `bad-actor-report.ts`, `bad-actor-month.ts`). Query: `month` (plant calendar, Jalali on a Persian plant), `groupBy` asset | failure_mode, `rankBy` quantity | value | stops, `limit` 1–50 (the page offers 5 / 10 / 20), `currency` USD | IRR, `unitIds` (accepted, not offered by the page). The window is the RCA policy's rolling window (CA8 pilot 90 days) ending at the end of the month.

Data per row: `rank` (server), asset code and name, `failureMode` (identity `mode:` / `reason:`), `quantity` in the report's `uom` (the unit with the most approved loss) and `quantities` (every unit; not shown), `value` (amount or null, status valued / unvalued / mixed, `fxProvisional`), `stops` (unplanned stops **and failure work orders** starting in the window, a repeat incident once, live), `downtimeSeconds` (each unplanned stop's own elapsed time, not allocated, open stops to the window's end), `trigger` (state fired / over_threshold / below / off, largest same-mode unplanned downtime, threshold, critical asset, `firedAt`, `rcaId`, `outcome`). Report: `from`, `to`, `windowDays`, `view` and `viewSource`, `valuationStatus`, `periods`, `approvedPeriods`, `uncoveredPeriods`, `basis` (a sentence).

| Region | Controls and content |
|---|---|
| Header | h1 "Bad actors" (no eyebrow) |
| Filter row (`bad-actor-controls`, labels above) | Group by (Asset · Asset and failure mode) · Rank by (Approved lost quantity · Approved value · Stops) · Top (5 · 10 · 20) · Review month (24 plant months back from the current one). All in the URL (`month`, `groupBy`, `rankBy`, `limit`) |
| Card "Top bad actors" | ⓘ beside the title: "Rolling <window days> days: <first day> – <last day> (both included). Value basis: <view>." + the server's basis sentence (for November 2026 and the 90-day pilot: "Rolling 90 days: 2026-09-02 – 2026-11-30 …", illustrative; the ⓘ was not opened in the captures); count pill "(1)" |
| Excluded periods line | muted 12 px text above the table, only while `valuationStatus` is provisional: "n of N periods not approved yet, so their loss is not included" and/or "n periods not included: No approved plan covers these periods" (browser subtracts `periods − approvedPeriods − uncoveredPeriods`) |
| Table (`caption` "Bad actors", compact, scrollable) | # · Asset (link: Event Hub, the asset's unplanned stops of the review window, `from`/`to`/`assets`/`classes=unplanned`) · Failure mode (by failure mode only; the dictionary name, else humanized) · Approved lost quantity ("28.00 t", "—") · Approved value ("4,200.00 USD", "Not valued", "No approved value", "(partly valued)", "(provisional exchange rate)" in warning text) · Stops · Unplanned downtime (`DurationText` compact) · Bad-actor trigger: a shadcn badge (fired = **destructive red**, over_threshold = primary fill, below = secondary, off = outline) "Bad actor (triggered)" / "Over the bad-actor limit" / "Below the limit" / "Trigger off"; the line "2 h 55 min of 8 h same-mode downtime (critical asset: limit halved)"; `EventRcaChip` ("Investigation linked" → `/rca/:id`, or "Investigation recommended", info); "Start investigation" (outlined button, RCA writers, only when no investigation is linked) |
| States | `DataState`: loading skeleton; error with Retry; empty "No approved loss or stops in this window." (the excluded line still shows above it) |
| Foot strip | none |

Seen in the before captures (HDPE-TRAIN, admin, 1440 day): one row, as quoted above; the trigger badge is red while its line says 2 h 55 min of an 8 h limit; the asset name is "EXT1-Main Main drive and gearbox" with no separator; at 1440 the trigger column carries four stacked items; at 1000 the table fits with the asset name over three lines (`before/1000-day.png`); at 390 the filter row takes three lines, the table scrolls sideways inside its box and the asset name wraps word by word (`before/390-day.png`). Night is legible (tokens).

By role (code read; checked on the before captures named):
- **admin** (SuperAdmin), **reza** (manager_approver), **farid** (reliability_engineer): everything, "Start investigation" on rows with no linked investigation (`role-reza.png`, `role-farid.png`).
- **sara** (production_accountant), **leila** (production_engineer), **neda** (quality_approver): the same page without "Start investigation" (`role-sara.png`, `role-leila.png`, `role-neda.png`). Money shows for all of them (`canViewMoney` holds for every role but the operator).
- **omid** (operator): the shared "No access · Your roles in this plant do not include Bad actors." page (`role-omid.png`); the menu does not list it.
- maryam, darya, kamran, arman, mina, bahram, shirin read like sara.

Declared plant (HDPE-TRAIN): the approved loss lines come from the production loss events the OT system declares; the report attributes each line to the asset of its **cause event**, which on a declared plant is that production loss event (`bad-actor-sql.ts` `APPROVED`: `cause_event_id` → `production_events`, any kind). The server's basis sentence says "of their cause stop", which is only true on computed plants. Demo plant (Demo Org › HDPE, computed): lines come from stops; not captured for this proposal (the build checks it on screen).

### Items hidden today

- The window, the value basis and the basis sentence: behind the ⓘ only.
- Where the value view comes from (`viewSource`: frozen at approval or policy default): sent, never shown.
- When the trigger fired (`firedAt`): sent, never shown.
- Quantities in other units of measure (`quantities`): sent, never shown.
- That "Stops" includes failure work orders and counts a repeat once; that "Unplanned downtime" is live and not allocated: written nowhere on screen (only in the server's basis sentence behind the ⓘ).
- "Start investigation" for roles that do not write investigations (role gate, kept).

### Repetitive text

- "Top bad actors" over a page titled "Bad actors"; a count pill "(1)" beside the one row it counts.
- "Bad actor (triggered)" under the column heading "Bad-actor trigger".
- "t" and "USD" in every cell of a column whose unit never changes.

### Defects found while reading

1. The trigger badge "Bad actor (triggered)" is **danger red**; a trigger recommends an investigation, it is not an alarm (rca-sme invariants 4 and 8; design system §13 rules 4–6: severity colours come from the site alarm configuration only). The other states use shadcn badge variants (primary fill, grey, outline) with no glyph: not status badges (owner rule: tone + glyph + word from one map).
2. "Triggered" sits beside "2 h 55 min of 8 h": the badge reads a firing recorded on a stop of the window, the line reads the asset's largest same-mode downtime as it stands now. Nothing says they are two facts, nor when it fired (`firedAt` unused).
3. The heading "Stops" counts unplanned stops **and failure work orders** (`bad-actor-sql.ts` `stops`, "CA8 incidents"); the glossary keeps "Stop" for an event of kind downtime (Ask 21-1).
4. Trigger state, investigation state and the "Start investigation" action share one cell: two separate facts (rca-sme invariant 4; downtime-sme invariant 17) and an action.
5. "Investigation recommended" names an open recommendation but leads nowhere; "Start investigation" beside it opens a new investigation that is not linked to that recommendation, which stays open in RCA Analysis › Recommended (Ask 21-2).
6. The excluded-periods line is muted 12 px text, a material warning (approved totals leave periods out) drawn as a footnote (pla-sme invariant 4, invariant 20). Its words carry two colons ("41 periods not included: No approved plan covers these periods") and its "not approved yet" count is a browser subtraction (rca-sme invariant 20; backend item).
7. The review window prints full dates (`formatDate`, e.g. "2026-09-02 – 2026-11-30", illustrative; the QA test reads "2026-08-03 – 2026-10-31") behind the ⓘ; the owner's short plant form is "2 Sep – 30 Nov 2026".
8. The value basis does not say whether the view was frozen at approval or is today's policy default (pla-sme M4; `viewSource` unused).
9. The quantity and value figures open nothing and nothing says why (pla-sme D3; owner rule: every KPI drills, or says why).
10. At 390 the table scrolls sideways inside its box and the asset name breaks word by word (X16).
11. The server's basis sentence says "cause stop"; on a declared plant the cause event is the declared production loss event (backend wording item; the help says it right).

---

## Overlap with Downtime › Causes & Pareto › Assets / bad actors (page 15)

| | Page 15, view "Assets / bad actors" (hidden title "Asset bad actors") | Page 21, Bad actors |
|---|---|---|
| Question | Which assets stop us longest in this window? | Which assets cost the most approved loss over the review window, and has the bad-actor rule fired? |
| Window | the band's window (default last 30 days), periods starting in it | the RCA policy's rolling window (90 days pilot) ending at the review month's end |
| Revision | drafts included unless "Approved only" | approved periods only |
| Downtime | **allocated** stop time, every schedule class unless one is chosen | each **unplanned** stop's own elapsed time, not allocated, live |
| Count | stop occurrences | unplanned stops and failure work orders (a repeat once) |
| Extra | share, Start investigation | approved quantity and value, trigger state, investigation chip, Start investigation |

The two never show the same fact: the same asset carries different downtime and counts on purpose. They do share a name, so a reader who sees "4 h 17 min" here and another figure on page 15 reads a contradiction. Each fact stays where it is; the name is the problem → **Ask S2**.

---

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 3 | Visible card title "Top bad actors" | Screen-reader heading; the help button keeps the name (Ruling 21.3) |
| 3 | Count pill "(1)" | Nothing: the rows are the count (owner text rule) |
| 7 | The ⓘ beside the title | The card's help button: "Data basis" holds the window rule, the value basis with its source and the basis sentence word for word (Ruling 21.10, S14) |
| 5 | "t" and "USD" in each cell | The column headings "Approved lost quantity (t)", "Approved value (USD)" (Ruling S7) |
| 6 | "Bad actor" in each trigger badge | The column heading "Bad-actor trigger" already says it (Ruling 21.6) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 → eyebrow "Asset reliability" + "Bad actors" (S1) |
| 2 | Tab row | none → Bad actors · Recurring causes · Cause portfolio (Ask S1, Ruling S2) |
| 3 | Filters | labelled row → band: line 1 the review month, line 2 "By asset" and "Top 5"; one summary button below 640 px (Ruling 21.1) |
| 4 | Rank by | band select → card-head toggle "Approved lost quantity · Approved value · Incidents" (Ruling 21.2) |
| 5 | Excluded periods | muted footnote → one warning note "Totals are incomplete: …", above the table and above the empty text (Ruling 21.4) |
| 6 | Asset name | "EXT1-Main Main drive and gearbox" → "EXT1-Main · Main drive and gearbox", the exit glyph on its Event Hub link (Rulings S8, 21.7) |
| 7 | Trigger | shadcn badges, red when fired → status badges from one tone map: Triggered (warning), Over the limit (warning), Below the limit (neutral), Trigger off (neutral); the line under it keeps the figures and adds "Fired 9 Nov 14:20" (Ruling 21.6) |
| 8 | Investigation | inside the trigger cell → its own column "Investigation": the chip ("Investigation linked" link; "Investigation recommended", a link to RCA Analysis › Recommended with Ask 21-2) and "Start investigation" as a flat row link (Ruling 21.5) |
| 9 | "Stops" | heading and toggle "Stops" → "Incidents" (Ask 21-1) |
| 10 | Quantity and value | no link, no reason → no link; the help says why and where each stop's attributed loss is (Ruling 21.8) |
| 11 | Window | ISO dates behind the ⓘ → "2 Sep – 30 Nov 2026" in the foot strip, once (Ruling 21.9) |
| 12 | Value basis | "Value basis: Contribution margin." → "… (the view frozen when the periods were approved)" or "(the policy default)" in the help (Ruling 21.10) |
| 13 | Phones | sideways table → stacked rows (Ruling 21.13) |
| 14 | Foot strip | none → "2 Sep – 30 Nov 2026 · Next: Recurring causes →" (Ruling 21.15) |

## What stays

- The route, the menu entry and its gate (`canViewAnalysis`; omid's No access page), the page name "Bad actors" (page-names test).
- Every choice and its URL parameter and default: `month` (the current plant month, Jalali months on a Persian plant, 24 offered), `groupBy` (asset), `rankBy` (quantity), `limit` (5; 5 / 10 / 20); the request, its query key and the currency rule (the header's USD / IRR switch, never converted).
- The server's ranking and every figure as sent: rank, asset, failure mode (dictionary name), approved lost quantity ("—" when none), approved value ("Not valued", "No approved value", "partly valued", "provisional exchange rate"), the count, unplanned downtime (`DurationText`), the trigger state, its figures and the critical-asset note, the investigation chip and its link, "Start investigation" for RCA writers on rows with no linked investigation, its prefill (`badActorStartRca`).
- The asset link to its unplanned stops of the review window (`badActorEventsHref`), with its accessible name.
- The excluded-periods facts (now in the warning note), the empty text "No approved loss or stops in this window.", the error with Retry, loading.
- No total row; no figure computed in the browser beyond today's excluded-period count (flagged).
- Test ids read by tests and specs: `bad-actor-report` (`data-rank-by`), `bad-actor-asset` (`data-key`), `bad-actor-value` (`data-status`), `bad-actor-trigger` (`data-state`), `event-rca-chip`, `start-rca`, `bad-actor-excluded`, `bad-actor-window`, `bad-actor-basis` (now inside the help).
- Sizes and density (D2-2): `h-9` fields, compact rows.

---

## Asks for the owner (Recommended answers marked)

### Shared with pages 22 and 23 (counted here once)

**Ask S1 (owner): One page with a views row, or three pages?** Bad actors, Recurring causes and Cause portfolio are three sidebar entries with three routes and no link between them.
- Options:
  - **A. Three pages kept** (routes, sidebar entries and inbound links unchanged), joined by a tab row "Bad actors · Recurring causes · Cause portfolio" under one eyebrow "Asset reliability", with one band look and the foot strip "Next: …", as the five Downtime pages. **Recommended.**
  - B. One page `/reliability` with a views row (`?view=bad-actors | causes | portfolio`); the three routes redirect; the sidebar goes from three entries to one.
  - C. Three pages as today, sharing the band and card look but with no tab row.
- Why A: three distinct questions with three different scopes (a review month over the policy's rolling window; every investigation to date; investigations opened in a window) and partly different readers, so the owner's rule (tabs or views only for distinct questions) is met either way, and A changes no address: the Dashboard's "Cause portfolio" link, the Reports R10 tracker's link and the RCA list's cause chip (the drill from Recurring causes) keep working; the rail keeps listing every page (D4-B); the tab row is the Downtime pattern the owner already approved (D6).
- Cost if wrong: a tab row on three pages; B later is three redirects and a views row.

**Ask S2 (owner): Two screens are called "bad actors" and show different figures for the same asset.** Page 15's view "Assets / bad actors" ranks allocated stop time of every class in the band's window, drafts included; page 21 ranks approved loss and live unplanned incidents over the policy's rolling window, with the trigger (table above). Page 15 was built under D12.
- Options:
  - **B. Rename page 15's view "Assets"** (its hidden title "Downtime by asset", foot strip "Next: Assets →", `analysis=assets` unchanged) and give both helps one line on how they differ; "Bad actors" then names only the monthly review. **Recommended.**
  - A. Keep both names; only the two helps say how they differ.
  - C. Keep both names and add a link from page 15's card to page 21.
- Why B: one name, one meaning (rca-sme M1, downtime-sme M8, owner rule "each fact once"); in reliability practice a bad actor is the reviewed, approved, trigger-checked list, which is page 21; page 15's view is an asset Pareto of stop time and its own help already says "allocated". Nothing is removed, no address changes.
- Cost if wrong: one label and four test strings on page 15 change back.

### Page 21 only

**Ask 21-1 (owner): "Stops" counts unplanned stops and failure work orders. Rename it?**
- Options:
  - **A. "Incidents"** in the column heading, the rank toggle and the Start investigation prefill ("… with 8 incidents"); the help defines it: "unplanned stops and failure work orders starting in the window; a repeat incident counts once". **Recommended.**
  - B. Keep "Stops"; the help defines it.
  - C. "Stops and work orders".
- Why A: the glossary keeps "Stop" for an event of kind downtime (`docs/GLOSSARY.md`), and a failure work order is not one; the CA8 rule and the effectiveness rules already call these incidents (`bad-actor-sql.ts` "CA8 incidents"; rca-sme §7 "same-mode unplanned incidents"); C is long for a column. The server's `rankBy=stops` value stays.
- Cost if wrong: one word in three places and `word-changes.md`.

**Ask 21-2 (owner): When the bad-actor rule has recommended an investigation, where should the row lead?** Today the row shows "Investigation recommended" (not a link) and "Start investigation", which opens a new investigation that is not linked to that recommendation; the recommendation stays open in RCA Analysis › Recommended until someone links or dismisses it.
- Options:
  - **B. "Investigation recommended" becomes a link to RCA Analysis › Recommended** (`/rca?tab=recommended`, where Create / Link / Dismiss settle it, with what fired and the policy version); "Start investigation" stays. **Recommended.**
  - A. Keep as today.
  - C. Show only the link while a recommendation is open (no "Start investigation" then).
- Why B: automation recommends and a person decides where the recommendation is shown with its attribution (rca-sme invariant 4, red flag "trigger recommendation styled as an open case"); every count or state drills (invariant 19); nothing is removed, the writer still chooses. The list is not filtered to this asset (the report does not send the firing's event); the link's name says so.
- Cost if wrong: one opt-in link on a shared chip (`EventRcaChip` `recommendedHref`, used only here).

---

## Rulings

### Shared with pages 22 and 23 (said once here; pages 22 and 23 refer to them)

- **Ruling S1: header = eyebrow "Asset reliability" + the menu name** ("Bad actors", "Recurring causes", "Cause portfolio") — owner rule "header = eyebrow + title only"; PLA and Downtime take the sidebar section as eyebrow; the page-names test holds the h1 to the menu name — cost if wrong: none.
- **Ruling S2: the tab row reuses `AnalysisPageNav` with `RELIABILITY_PAGES`, label "Reliability analysis pages"; its links open each page with that page's own defaults** (the three scopes do not share parameters: `month` · `unitId`+`kind` · `unitId`+`days`+`causeKind`), so no filter is carried (with Ask S1 = A) — the Downtime tab row; carrying a unit between 22 and 23 would need one shared parameter name, a URL change — cost if wrong: a reader re-picks the unit on the next tab.
- **Ruling S3: one band look, `ReliabilityBand` over `PageBand`** (label "Reliability scope", test id `reliability-band`): line 1 the scope, line 2 the selects that change the view, each with a fixed `widthClass`; a line 2 of one control is not drawn and the control ends line 1 (page 14 F2); below 640 px the whole band is one summary button in its options' words opening the sheet (`summary` + `second`, X2, page 13 F1); fields are unlabelled and named by their options, each keeps its label for screen readers (`BandSelect`, `sr-only` `Label`) — owner band rule, the PLA / Downtime band — cost if wrong: none; the field ids stay, so tests find them by name.
- **Ruling S4: Units is the band's search field (`ObjectSearchSelect` single mode with "All units" first) on pages 22 and 23, one unit or all as today; multi-unit choice is not added; page 21 gets no Units field** — owner band rule (search field with dropdown, no registry list); nothing added: the recurring-cause API takes one unit, and the bad-actor review is plant-wide (the API's `unitIds` stays unused) — cost if wrong: one field later, a capability the owner may add.
- **Ruling S5: "Rank by" leaves the band for the card head as a segmented toggle (`RankToggle`, `aria-label` "Rank by")** on pages 21 and 22 — it orders the card's rows like page 15's Duration · Frequency and page 16's measure toggle, so it belongs with the figures; the URL values stay — cost if wrong: one control moves back.
- **Ruling S6: one card look, the `ReportCard` the pages already use, with `titleHidden`, `actions` (the toggle) and `help`; no `info`, no `badge` count** — X20 (one card look, head inside the frame, help last, D10, X4); a card under a tab row that names it goes titleless (pages 3, 14, 15); owner text rule (no count pills) — cost if wrong: a visible title is one prop.
- **Ruling S7: units and currencies move into the column headings** ("Approved lost quantity (t)", "Approved value (USD)", "Approved loss (USD)", "Claimed avoided (USD)"); cells print bare figures and keep their hints ("partly valued", "provisional exchange rate", "Not valued", "Not reported in USD") — pla-sme M2 (unit once per heading), D8 / D11 (the unit in the heading, `LossTable`); one unit and one currency per report — cost if wrong: the earlier cleanup tests that held the currency to the cells change.
- **Ruling S8: a code and its name read "CODE · Name" in one cell** (assets, cause codes), like page 15's reasons; **"Retired" becomes a neutral status badge** (was warning) — names and tags, not ids; `status-tone.ts` puts retired under neutral ("informational or inactive"), plan §11 "retired → inactive" — cost if wrong: two words in one cell; a tone.
- **Ruling S9: links that leave the page for another module (Event Hub, the investigation list, an investigation) end in the shared `ExitGlyph`; where a row counts investigations, the count itself is the link and the separate "Investigations list" column goes** (pages 22, 23) — page 15 and 16 links carry the glyph; rca-sme invariant 19 (every count drills); each fact once (the column repeated the code: "All investigations of ME-INSPECTION-GAP") — cost if wrong: one column back.
- **Ruling S10: each drill's help says which filters it carries and why its list can differ** — the investigation list carries the cause code only (and, with Ask 23-1, the status), not the unit, window or cause kind; the Event Hub list carries the asset, the window and the unplanned class, lists stops overlapping the window and no work orders — rca-sme D5, downtime-sme D2; adding unit, window and kind filters to the investigation list is a backend and page 18 item (`build-tasks.md`) — cost if wrong: none.
- **Ruling S11: below 640 px each table row stacks with `StackedCell`, every fact kept, the action on its own last line; from 640 px the table stays and scrolls inside its own box when wider than the card** — X16; no sideways scroll of the page at 390 — cost if wrong: none.
- **Ruling S12: the foot strip states the scope once and "Next: X →" in tab order; Cause portfolio, the last tab, has none** — owner foot-strip rule, page 17 (no Next on the last view) — cost if wrong: none.
- **Ruling S13: states keep today's behaviour in the new frame**: loading = labelled skeleton with header, tabs and band kept; error = the message and Retry, never the empty text as well; empty = each page's own text (`RELIABILITY_LOOK` `ownEmpty`) — design system §9 and §13 rule 12 — cost if wrong: none.
- **Ruling S14: one help dialog per card, parts What it shows · How the figures fit together · Figures · Where the rows lead · (page-specific parts) · When figures are missing · Data basis; today's ⓘ text and the server's sentences go in word for word; title "About …" in sentence case; no "server" on screen** — D10; UI review 15.4 (sentence case); shared word rules — cost if wrong: long dialogs; nothing else moves.
- **Ruling S15: no business number in the browser: rows in the server's order, figures as sent, no total row** (a case counts in several rows on 22 and 23; page 21 lists the top N, not every asset) — rca-sme invariant 20 and red flag "repeat-counted portfolio rows given a total"; pla-sme invariant 2 — cost if wrong: none.
- **Ruling S16: role gates stay**: `canViewAnalysis` opens the three pages (omid gets the shared No access page); "Start investigation" for RCA writers only; money columns for `canViewMoney` (today every role that opens them) — rca-sme R2, invariant 15 — cost if wrong: none.

### Page 21

- **Ruling 21.1: band line 1 = the review month** (`PlantMonthInput`, label "Review month" for screen readers, the plant calendar's 24 months); **line 2 = "By asset" · "By asset and failure mode" and "Top 5" · "Top 10" · "Top 20"**, fixed widths; phone summary "November 2026 · By asset · Top 5"; no ‹ › steppers — the month is the scope, the other two shape the list; options name themselves (was "Asset", "5"); steppers would add a control — cost if wrong: steppers are an addition the owner may ask for.
- **Ruling 21.2: the rank toggle reads "Approved lost quantity · Approved value · Incidents"** (with Ask 21-1 = A; else "Stops") in the card head — Ruling S5 — cost if wrong: none.
- **Ruling 21.3: card title "Top bad actors" for screen readers only; no count pill; help "About top bad actors"** — Rulings S6, S14 — cost if wrong: none.
- **Ruling 21.4: the excluded periods become one `WarningNote` "Totals are incomplete:" above the table (and above the empty text), in words without a second colon: "41 periods not included because no approved plan covers them." / "3 of 45 periods not approved yet, so their loss is not included; …"** — pla-sme invariant 4 (approved only + missing periods = incomplete, with the count), invariant 20 (warnings stay on screen); page 13's note look — cost if wrong: two phrases in `word-changes.md`.
- **Ruling 21.5: the trigger and the investigation get a column each: "Bad-actor trigger" (badge and its line) and "Investigation" (the chip, and "Start investigation" as the flat row link `StartRcaLink flat`)** — rca-sme invariant 4 (a recommendation is not a case), downtime-sme invariant 17 (separate facts); UI review 3.4 (row actions in link tone) — cost if wrong: one column (the table gains one, the asset names are short).
- **Ruling 21.6: trigger badges are `StatusBadge`s from one map: fired "Triggered" warning, over_threshold "Over the limit" warning, below "Below the limit" neutral, off "Trigger off" neutral; the line under the badge keeps "2 h 55 min of 8 h same-mode downtime (critical asset: limit halved)" and adds "Fired 9 Nov 14:20" when `firedAt` is sent** — design system §13 rules 4–6 (state in a labelled badge; severity colours only from site alarm configuration), §4 (Pending / needs review = warning), rca-sme invariants 4 and 8, owner rule "tone + glyph + word from one source"; the date shows the reader that the badge and the figure are two facts (defect 2) — cost if wrong: a tone in one map; one date line.
- **Ruling 21.7: the asset name "EXT1-Main · Main drive and gearbox" stays the link to its unplanned stops of the review window, with `ExitGlyph`** — Rulings S8, S9; the link and its accessible name unchanged — cost if wrong: none.
- **Ruling 21.8: the quantity and value cells stay without a link; the help says why ("approved loss lines are not listed by asset; open the asset's stops, each stop's event page shows its attributed losses")** — pla-sme D3 (a figure without a target says why); no list filters loss lines by asset (`lossEventsLink` takes no asset), so a link would need a new filter (backend item) — cost if wrong: none.
- **Ruling 21.9: the review window moves to the foot strip in the plant's short form, "2 Sep – 30 Nov 2026" (the server's `to` is the next local midnight, so the last day is the day before), once; the help's Data basis names its rule ("the RCA policy's rolling 90 days ending at the end of the review month, both days included")** — owner date rule ("7 Nov 11:45", the zone named once in the header), each fact once — cost if wrong: none (`reviewWindowDates` changes form; its test follows).
- **Ruling 21.10: the help's Data basis names where the value view comes from: "Value basis: Contribution margin (the view frozen when the periods were approved)" or "(the policy default)", from `viewSource`, through `valueBasisLabel`'s note** — pla-sme invariant 8 and M4; DECISIONS 2026-10-19 (approved loss keeps the view it was approved in; `viewSource` added for these screens) — cost if wrong: a note in brackets.
- **Ruling 21.11: the help explains the declared case and the difference from page 15** ("on a declared plant the cause event is the production loss event the OT system declares, attributed to its asset"; the page 15 comparison in two lines); the server's basis sentence stays word for word in Data basis, its "cause stop" flagged for the backend — downtime-sme S9, pla-sme S6; Ask S2 — cost if wrong: two lines of help.
- **Ruling 21.12: the failure mode column and its dictionary names stay as built (only when grouped by failure mode)** — nothing to change — cost if wrong: none.
- **Ruling 21.13: phone rows stack: line 1 "#1 · EXT1-Main · Main drive and gearbox" (link); line 2 the failure mode when grouped by it; line 3 "Approved 28.00 t · 4,200.00 USD"; line 4 "8 incidents · 4 h 17 min unplanned"; line 5 the trigger badge with its figure line; last, the investigation chip or "Start investigation"** — Ruling S11 — cost if wrong: none.
- **Ruling 21.14: the empty text "No approved loss or stops in this window." and the error with Retry stay; the warning note stays above the empty text when every period is excluded** — today's behaviour (QA N7 test) — cost if wrong: none.
- **Ruling 21.15: the foot strip reads "2 Sep – 30 Nov 2026" and "Next: Recurring causes →"; while the report loads it shows only "Next"** — Ruling S12 — cost if wrong: none.
