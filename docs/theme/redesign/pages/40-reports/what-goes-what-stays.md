# Page 40 — Reports (`/reports`, every report it offers): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP:** the Overview pages go to the owner as proposals first (owner, 13 Nov 2026: "Overview 39–42, then the rest (Recommended)", plan.md D21). Every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`, with `?view=daily | production | shift` (the report shown; default Daily production, Ask 2), `&w=390` (phone width), `&plant=demo` (Demo Org › HDPE, computed, every period a draft), `&state=empty` (each report's own absence words), `&role=omid` (an operator, Ask 3), `&help=1` (a card's help), `&theme=night`.
- SME & functional check: `sme-check.md` (pla-sme for the production loss reports, OEE, the scorecard and the exports; downtime-sme for the downtime and reliability reports and the shift handover; rca-sme for the RCA actions report).
- Build list: `build-tasks.md`.

Figures:
- **HDPE-TRAIN** (declared, day grain), read from `evidence/pages/40-reports/before/` (admin at 1440 / 1000 / 390, day and night; sara, leila, farid, neda and omid at 1440; reza's capture caught the loading spinner, so his view is read from the code): the default report "OEE and downtime", 14 Oct – 12 Nov, Approved only; OEE by day with one figure row (17 Oct: 92.4 % · 93.8 % · 99.4 % · 99.2 %) and 20 rows of "No approved plan covers this period · Plans ↗", "Page 1 of 2"; Downtime by reason, 8 rows (MECH-GEARBOX Gearbox failure 4 h 34 min, 23.4 %, 3 periods … "Not coded" 2 h 02 min, 10.4 %, 2).
- **Demo plant** (`&plant=demo`), from `evidence/pages-demo/40-reports/before-demo/` (the manager approver at 1440 and 390): OEE by day with 20 rows "Not available: no calculated periods" (the periods are calculated drafts, left out by Approved only), and Downtime by reason "No data for these dates · Try other dates or units".
- The other fifteen reports have no capture; their columns, words and states are read from the code (`src/features/ops-reports/`, `pla-analytics/reports/`) and the test fixtures (`daily-report.test.tsx`, `production-table.test.tsx`, `handover-events-table.test.tsx`, `transition-tables.test.tsx`, `dispositions-card.test.tsx`). Every figure in the sample outside the two captured cards is **illustrative** and marked. No figure was read from the app or the API for this proposal; nobody signed in.

## What is there today (code)

Code:
- route `src/app/routes/overview.tsx` (`/reports`, lazy `ReportsV2Page`; gate from the menu: `canViewAnalysis`, every role but the operator); sidebar "Reports" (section Overview, "OEE, loss, downtime and reconciliation reports");
- `src/features/pla-analytics/reports/`: `reports-page.tsx` (`ReportsV2Page`, `ReportsScreen`, `ReportsBody`; `?view=activity` redirects to `/audit?view=work-summary`), `reports-header.tsx`, `reports-filters.tsx`, `report-view-picker.tsx`, `report-catalog.ts` (`REPORT_TYPES`, `DEFAULT_VIEW = 'production'`), `report-view-body.tsx`, `revision-options.ts`, `report-exports.tsx`, `production-report.tsx` (`OeeByDay`, `DowntimeReasonCard`), `loss-value-card.tsx`, `loss-value-table.tsx`, `economic-breakdown-card.tsx`;
- `src/features/ops-reports/` (R1–R12, `ops-report-registry.ts`): `daily/`, `shift/`, `monthly/`, `quality/`, `transitions/`, `reliability/`, `chronic/`, `rate/`, `compliance/`, `rca/`, `plan/`, `scorecard/`, `components/report-export-bar.tsx`, `components/loss-breakdown-cards.tsx`, `model/`;
- shared: `pla-analytics/components/report-chrome.tsx` (`ReportChrome`: the report look, **without `ownEmpty`**), `report-card.tsx` (`ReportCard`, the framed card with an optional help button), `analytics-card.tsx` (`AnalyticsCard`: incomplete note and help only under `AnalysisSnapshotContext`, which Reports does not set), `ux-kit/report-look/use-report-look.ts` (`REPORT_EMPTY` "No data for these dates" · "Try other dates or units"), `pla-analytics/tabs/reconciliation-tab.tsx` (page 6's card, shared), `pla-analytics/tabs/waterfall-tab.tsx` (page 1's waterfall, shared), `components/loss-table.tsx` (page 3's table).

Scope (`useAnalyticsScope({ approvedByDefault: true, productionDays })`): units (all units named in the request when none is chosen, up to 100), From / To in whole production days (a rolling default written to the URL once), Revision "Approved only" (default) or "Include drafts". URL: `view`, `from`, `to`, `units`, `approved`.

| Region | Controls and content |
|---|---|
| Header | h1 "Reports" only (redesign 24 Oct 2026) |
| Top bar | Group "Report filters", controls wrap one by one (h-9): **Units** (multi-check button "Units: All", sent when the list closes) · **Report type** (labelled select: Production loss (PLA) · Downtime · Reliability & RCA · Management; choosing a type opens its first report) · **Report** (labelled select of the type's reports) · **From / To** (plant-format date fields with calendar buttons, "Period dates") · **Revision** (labelled select: Approved only · Include drafts). Hidden in print |
| Report body | One report (`?view=`), only its cards mount. Inside `ReportChrome`: compact tables with uppercase headers; **every empty card reads "No data for these dates" · "Try other dates or units"** whatever its own text; with Include drafts, "Provisional" markers on the rows or figures the server marks provisional, else one beside the card title. Cards that have an `info` show it as an ⓘ beside the title; no help buttons. Each operating report has its own export bar (PDF and Excel; the shift handover PDF only) at its top right: started, polled, "PDF: Completed · Download"; a failure alert under it |
| Foot strip | None |

**Every report it offers** (type › report: cards, columns, own words; "empty" is the card's own text, hidden today behind the generic one):

| Type › Report (`?view=`) | Today |
|---|---|
| PLA › **Daily production** (`daily`, R1) | Export (PDF, Excel; includes the month to date). Section h2 "Chosen days": card "OEE" (four operational tiles, `OeeTiles operationalOnly`, Provisional per tile) and card "Production by product · chosen days" (Product (code · name, unit) · Plan · Actual · Plan attainment · Prime · Wide spec · Off-grade · Prime yield · Capacity; under it "Actuals are incomplete for one product: their output may still change.", counted in the browser; empty "No production periods start on these dates."). Section h2 "Month to date" (financial month of the month-close calendar) with the same two cards. "Top 5 losses (quantity)" and, for money roles, "(value)" (page 3's `LossTable`; empty "No loss lines on these dates."). "Events: coding and verification" (Events · Total · Still running · Not coded · Verified · Duration · Not coded duration; empty "No loss events start on these dates.") |
| PLA › **Monthly statement** (`monthly`, R3) | Its own month navigator (`MonthNav`, ‹ ›, component state) and the export (includes the month's certification) above the report; the band's dates are not used. "Certification" (close-state badge; Periods approved n of N · Production days certified · Scheduled shifts without a period · Open change proposals · Days without an approved plan; Quantities closed / Materiality reviewed / Finance signed off / Locked: "<name> · <date>" or "not yet"). The waterfall **on the capacity ledger** (page 1's `WaterfallTab`). "Losses by category" and "Top 10 losses" (quantity, value). "Loss value" and "Economic impact breakdown" (money roles). "Restatements" (Period · Revision · After close Yes/No · Good before · Good after · Change · Posting; "Not decided yet"; "Showing the 200 latest restatements."; empty "No period of this month was restated after approval.") |
| PLA › **Reconciliation** (`reconciliation`) | Page 6's "Reconciliation status and age" (workflow, Unaccounted and age counts; the counts sentence as an ⓘ, page 6 ruling 18 "until its own phase") and its overdue card |
| PLA › **Loss value** (`value`) | "Loss value" (`LossValueCard`) and "Economic impact breakdown" (`EconomicBreakdownCard`), money in the display currency, "Not valued (<reason>)" |
| PLA › **Rate loss** (`rate`, R8) | Export. "Running below rate, by month" (Month · Equivalent downtime · Performance, Provisional per month; "Total: … equivalent downtime · performance …"; ⓘ "Equivalent downtime: the rate lost by slowdowns as time at the reference rate."; empty "No calculated periods on these dates."). "Rate loss by cause" (top 15) and "Rate loss by unit" (quantity, value) |
| PLA › **Plan adherence** (`plan`, R11) | Export. "Plan adherence by grade" (Product · Planned days · Ran as planned · Planned, not run · Run without plan · Plan · Actual · Attainment · Volume adherence · Day adherence; ⓘ "Volume adherence counts each day's output only up to that day's plan."; empty "No production periods start on these dates."). "Prime yield by day" |
| PLA › **Quality and off-grade** (`quality`, R4) | Export. "Output by product" (the production table). "Quality loss by class" (quantity, value). "Prime yield by day" (Plant date · Product · Gross · Prime · Off-grade · Prime yield, newest first). "Lot dispositions" ("n lots wait for a quality decision (oldest since …)."; Class · Decision · Product ("—") · Lots · Quantity; empty "No lot dispositions for lots produced on these dates.") |
| PLA › **Grade transitions** (`transitions`, R5) | Export. "By product change" (Product change · Transitions · Mean · Best · Worst · Over standard "n of m" · Mean excess, "+" in red). "Transitions" (Start · Unit · Product change ("?" for an unknown grade) · Duration · Standard · Against standard ("+1 h" red, "No standard", "Not calculated", "Running") · Loss within standard · Loss over standard · Off-grade; "Showing the 500 latest transitions; choose fewer dates for the rest."; Provisional on the loss columns). "Transition loss" (quantity, value). Empty "No grade transitions start on these dates." |
| Downtime › **OEE and downtime** (`production`, the default) | "OEE" by plant date (Plant date "2026-10-17" · OEE · Availability · Performance · Quality; a row without a plan: "No approved plan covers this period · Plans ↗"; 20 per page, "Page 1 of 2"; empty "No periods start on these dates."). "Downtime by reason" (Reason · Downtime · Share · Periods; "Not coded"; empty "No downtime in these periods.") |
| Downtime › **Shift handover** (`shift`, R2) | Export (PDF only). Its own "Plant date" field and labelled "Shift" select (component state; the band's dates are not used). The shift window ("06:00 – 18:00 · crew A"). "Production by product". "Events of the shift" (the coding table, then Time "07:00 – running" · Unit ("—") · Event · Reason / grades ("No reason yet", "HD5218 → EX3") · Asset ("—") · Duration ("running") · Coding (badge "Not coded" in red, "Verified" outline); "Showing the first 100 events; the Event Hub lists all of them."). "Handover notes" (append-only list "<author> · <unit> · <date>"; "No notes for this shift yet."; for event writers a form: unit select (2+ units), "Note for the next shift" (2,000 characters), "Add note"). Empty "None of these units has this shift on this date." / "Choose a plant date and a shift." |
| Downtime › **Chronic vs sporadic** (`chronic`, R7) | "Chronic and sporadic losses" with the export and a labelled "Group by" (Reason · Asset, component state) in its head; ⓘ "Cut at the medians of these dates: …". Cause · Stops · Downtime · Mean stop · Pattern (badge: Major red, others grey; the advice in a hover title). "Showing the 100 causes with the most downtime." Empty "No unplanned stops on these dates." |
| Downtime › **Coding compliance** (`compliance`, R9) | Export. "Coding by crew and shift" (Crew / Shift · Stops · Coded · Verified · Coding delay (median) · Coding delay (90 %) · Downtime coded · Known state; ⓘ "Coding delay: from the end of a stop to its first coding with a reason."; empty "No stops or calculated periods on these dates."). "Events: coding and verification" |
| Reliability & RCA › **Reliability trend** (`reliability`, R6) | Export. Three cards "MTBF by month", "Mean time to restore by month", "MTTR (repair evidence) by month": Unit / asset · one column per plant month; "MTBF falling" badge in red; the MTBF card's ⓘ is the failure definition; empty "No calculated periods on these dates." |
| Reliability & RCA › **RCA actions** (`rca`, R10) | Export. "Open now" (Open cases · Cases past target date · Open actions; Cases by age · Cases by status (raw status keys) · Actions by due date · Actions by age, all counts plain). "Closed on these dates" (Actions done · Done on time (of those with a due date) · Cases closed · Mean days to close; "Late actions: n of m with a due date. Savings claimed and realised are in the cause portfolio." with a link) |
| Management › **Executive scorecard** (`scorecard`, R12) | Export. "Twelve-month scorecard" (the 12 plant months ending with the window's end month: Month · OEE · Availability · Performance · Quality · Utilisation · Capacity lost · Plan attainment · Loss value (money roles; "Not reported in USD", "Not fully valued", "—"); "Several units of measure"). "Top 3 loss themes, twelve months" |
| Management › **Exports** (`exports`) | "Period summary and loss lines": Period summary and Loss lines as CSV and PDF; approved content only, the reason beside when blocked |

Seen in the before captures:
- **HDPE-TRAIN at 1440 / 1000, day and night:** the labelled top bar on one line; the OEE card's 20 "No approved plan covers this period · Plans ↗" rows; no incomplete note and no Provisional marker (Approved only).
- **390:** the top bar wraps into six lines (Units, Report type, Report, From, To, Revision); the OEE table scrolls inside its box ("PERFO…" cut) with each "No approved plan …" row wrapped over five lines; Downtime by reason cuts "PERIOD…". No sideways page scroll (`results.json`).
- **sara, leila, farid, neda:** the same page as admin. **reza:** the capture shows the loading spinner. **omid:** "No access · Your roles in this plant do not include Reports."
- **Demo plant:** "Not available: no calculated periods" on every OEE row and "No data for these dates · Try other dates or units" on Downtime by reason, although the window holds 180 calculated draft periods and their stops (Approved only, no note).

### By role (code read; the captures confirm the personas)

| Persona (role) | What differs |
|---|---|
| admin (SuperAdmin) | Every report, money cards, exports, the handover note form |
| reza (manager_approver) | As admin (event writer: the note form) |
| sara (production_accountant) | Every report and money card; no handover note form (not an event writer) |
| leila (production_engineer), farid (reliability_engineer) | As admin, note form included |
| neda (quality_approver) | Every report and money card; no note form |
| omid (operator) | No access to the page (`canViewAnalysis`): not even the Shift handover written for operators (Ask 3) |
| viewer (read-only; no persona) | Every report; no note form |

- Every role that reaches Reports sees money (`canViewMoney` excludes only the operator), so the value cards and the scorecard's Loss value show to all of them.
- Exports: an export holds no money unless the requester may see money; the Exports report exports approved content only.
- Plants: HDPE-TRAIN declares its losses (no capacity figures, pla-sme invariant 14); the demo plant computes them per shift.

### Items hidden today

- **Each report's own absence words** (listed in the table above), replaced by the generic "No data for these dates · Try other dates or units" (`ReportChrome` without `ownEmpty`; the same look leaked onto My work, page 36 defect 3).
- **That Approved only leaves periods out:** no "Totals are incomplete" note (DECISIONS 2026-10-25 says the note says so; `AnalysisSnapshotContext` is not set on Reports).
- What each card's figures mean and their data basis: six ⓘ texts, the chronic quadrant advice in hover titles, the failure definition, R1–R12's definitions (DECISIONS 2026-10-20) nowhere on screen.
- That the Monthly statement and the Shift handover ignore the band's dates, and the Executive scorecard reads only the window's end month; that "Open now" in RCA actions is today, not the window.
- That a rolling window on Reports is snapped to whole production days (pla-sme §3.3; the band shows the dates).
- The Monthly statement's month and the Shift handover's date and shift (component state; Back or a shared link loses them).
- The truncation limits (100 handover events, 500 transitions, 100 chronic causes, 200 restatements) appear only when reached.

### Repetitive text

- Labels over selects whose options name them ("Report type", "Report", "Revision"); "Units: All".
- "No approved plan covers this period · Plans ↗" on 20 of 21 rows, with the same link 20 times.
- "Production by product · chosen days" under the heading "Chosen days" (and "· month to date" under "Month to date").
- "Events: coding and verification" titles both a Daily production card and a Coding compliance card (two reports, kept).

### Defects found while reading

1. No eyebrow; the top bar is not the PLA band (labelled fields, a different units control, no fixed widths, no phone fold: six lines at 390).
2. **Every empty card reads "No data for these dates · Try other dates or units"**, hiding the report's own sentence; on the demo plant it reads like an empty window while 180 draft periods hold stops.
3. **No incomplete note under Approved only** (pla-sme invariant 4; DECISIONS 2026-10-25); the demo plant's OEE rows say "no calculated periods" for calculated drafts.
4. ⓘ toggletips on six cards and none on the others; no card has a help button (D10).
5. Dates in the entry form ("2026-10-17", "2026-10-14" in the fields' text is the entry form, kept) in tables: OEE by day, prime yield, restatements, transitions, handover notes.
6. "running", "Running", "Still running" for open events (downtime-sme invariant 2: "Ongoing").
7. Badges carry state by colour or carry classification as state: "Not coded" red (destructive), Chronic "Major" red (a classification, R-1), "MTBF falling" red (a trend warning), the Certification badge plain, a transition's excess in red text; "Cases by status" prints raw status keys.
8. **Capacity figures on a declared plant:** OEE by day, the daily report's OEE card and Capacity column, the Monthly statement's capacity waterfall, the scorecard's OEE, components, Utilisation and Capacity lost, the rate-loss Performance column (pla-sme invariant 14; page 5). **Ask 1.**
9. **The default report is OEE and downtime**, whose OEE card has nothing to show on a declared plant (Ask 1). **Ask 2.**
10. **The Shift handover is written for operators (R2), but operators cannot open Reports.** **Ask 3.**
11. MTTR names: "MTTR (repair evidence)", "Mean time to restore" (downtime-sme invariant 8; page 17's words).
12. Absence words: "No reason yet", "?", "—" for unit, asset or product, "Unknown author", "not yet", "—" for a missing money figure.
13. A browser count: "Actuals are incomplete for one product" counts rows on the page (pla-sme invariant 2).
14. The exports sit at each report's top right, outside the band (D8: export at the band end).
15. The Monthly statement's and Shift handover's own controls sit inside the report, labelled, outside the URL; the band shows dates they do not read.
16. Rows that hold an id open nothing: Downtime by reason, Chronic causes, transitions and handover events (event ids), RCA counts (lists exist), restatements (period ids).
17. At 390 every table of more than three columns scrolls inside its box (X16).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Visible labels "Report type", "Report", "Revision", "Period dates" | The band's controls, named by their options; accessible names kept (ruling 2) |
| 2 | The generic empty text on cards that have their own | Each card's own sentence (ruling 6) |
| 4 | Six ⓘ toggletips | Each card's help, word for word (ruling 8) |
| — | "Plans ↗" on each no-plan row | Once, in the card's incomplete note (ruling 9) |
| — | " · chosen days" / " · month to date" in card titles | The section heading names the window once (ruling 18) |
| 13 | "Actuals are incomplete for one product …" (browser count) | A warning badge on each incomplete row (ruling 14) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 → eyebrow "Overview" + "Reports" (ruling 1) |
| 2 | Top bar | Labelled wrap-around bar → the PLA band: line 1 Units, window, Revision; line 2 report type, report, the report's own controls, and the export at the far end; one summary button below 640 px (rulings 2, 4, 17) |
| 3 | Report's own controls | Inside the report (Group by, Plant date and Shift, month) → band line 2, in the URL (ruling 4) |
| 4 | Exports | Each report's top right → the band's far end (ruling 17) |
| 5 | Empty states | Generic → each report's own sentence, the hint where it helps (ruling 6) |
| 6 | Incomplete data | Not said → one note per card (ruling 7) |
| 7 | Help | ⓘ on six cards → one help button on every card (ruling 8) |
| 8 | Dates | "2026-10-17" → "17 Oct" (ruling 10) |
| 9 | Open events | "running" → "Ongoing" (ruling 11) |
| 10 | Badges | Red "Not coded", red "Major", red "MTBF falling", plain certification, raw status keys → status badges from the shared tone maps, neutral classification (ruling 12) |
| 11 | Repair names | "MTTR (repair evidence)", "Mean time to restore" → "Mean active repair time (MTTR)", "Mean time to restore production" (ruling 13) |
| 12 | Drills | None → rows with an id open their record, counts open their list (ruling 15) |
| 13 | Phones | Tables scroll inside their box → stacked rows (ruling 16) |
| 14 | Capacity figures on a declared plant | Shown → page 5's not-available line; the monthly waterfall on the plan ledger (**Ask 1**, ruling 21) |
| 15 | Default report | OEE and downtime → **Daily production** (**Ask 2**, ruling 22) |
| 16 | Operators | No access → Reports opens on the Shift handover, their only report (**Ask 3**, ruling 23) |
| 17 | Reconciliation report | Page 6's card with its counts as an ⓘ → page 6's own look (help, count rows); counts per page 39 Ask 3 (ruling 24) |

## What stays

- The route, the menu entry, the page width (wide), "Choose a plant to see its reports.", the `?view=activity` redirect to the audit log's work summary.
- The four report types, their sixteen reports and their order (owner-approved Reports redesign, 24 Oct 2026); choosing a type opens its first report; the type derived from `?view=`; old links keep their report.
- The scope rules: named units (all units sent when none is chosen, up to 100), plant dates in whole production days, Approved only by default and "Include drafts" (D6), the URL keys `view`, `from`, `to`, `units`, `approved`.
- Every report's cards, columns, figures, server reads and their query keys; page 3's `LossTable` (it scrolls inside its own box at 390, UI review 15.7), page 1's waterfall, page 6's reconciliation card.
- Provisional markers per row or figure with "Include drafts", one beside the title otherwise; Approved only shows none.
- Every export: formats (PDF and Excel; the shift handover PDF only), the job states and Download, the money rule, approved-only for the Exports report and its disabled reason, the file names.
- The shift handover's notes: append-only, the 2,000-character limit, writers = event writers, the unit select for several units.
- The truncation notes, the "Not valued (<reason>)", "Not fully valued", "Not reported in USD", "Several units of measure", "No standard", "Not calculated", "Not decided yet" words.
- Every money gate (`canViewMoney`) and the analysis gate for every role but the one Ask 3 changes.
- Sizes and density (D2-2): compact tables, 36 px band controls; print hides the band.
- Test ids read by tests and e2e: `reports-v2`, `report-type`, `report-view`, `report-units` (on the band's units field), `report-revision`, `report-oee`, `report-downtime`, `report-exports`, `export-period-summary(-pdf)`, `export-loss-lines(-pdf)`, `report-export-<kind>`, `report-export-pdf`, `report-export-xlsx`, every ops-report test id.

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): On a declared plant (HDPE-TRAIN), several reports show capacity figures that PLA › OEE says are not computed: OEE by day, the daily report's OEE card and Capacity column, the Monthly statement's waterfall on the capacity ledger, the scorecard's OEE, components, Utilisation and Capacity lost, and the rate-loss Performance column. What should they show?** (Same question as page 39 Ask 2; one answer serves both.)
   - Options:
     - (a) as PLA › OEE (page 5): each capacity figure gives way to "Not available: this plant declares its losses, so capacity figures are not computed" (a card that holds only capacity figures shows that line; a column of them reads it in its heading's place, once per table); the Monthly statement's waterfall uses the plan ledger, as PLA overview does on a declared plant;
     - (b) keep the computed periods' figures, with a note "From the computed periods only";
     - (c) as today.
   - **Recommended: (a).**
   - Why: pla-sme invariant 14 (declared mode shows no capacity figure) and page 5's approved rule (D16): one plant, one answer on every page. Equivalent downtime, plan attainment, prime yield and every tonnage figure stay. It removes figures from management reports, so it is the owner's.
   - Cost if wrong: one condition per report; the old computed figures of a declared plant are visible nowhere.
2. **Ask (owner): Reports opens on "OEE and downtime", whose OEE card is empty on a declared plant (Ask 1). Which report should Reports open on?**
   - Options:
     - (a) **Daily production** (R1, the morning-meeting report: OEE, output against plan per product, the five largest losses, coding status), the first report of the first type;
     - (b) OEE and downtime, as today;
     - (c) the last report the reader opened, remembered in the browser.
   - **Recommended: (a).**
   - Why: the first screenful answers the reader's question (pla-sme U2); reza and sara open Reports for the day's production; on HDPE-TRAIN the default would otherwise open on a not-available line. Links that name a report (the Dashboard's "OEE and downtime report ↗") keep theirs. It changes where a menu entry lands, so it is the owner's.
   - Cost if wrong: one constant; a bookmark without `?view=` opens Daily production.
3. **Ask (owner): The Shift handover (R2) is written for operators and shift supervisors, and the server lets every event writer add a note and every unit reader read them, but operators cannot open Reports at all. Should omid reach it?**
   - Options:
     - (a) yes: operators reach Reports with the Shift handover as their only report (the report select lists it alone; no other report, no money: the handover shows quantities and events only); the menu entry shows for them;
     - (b) no, as today: supervisors read and write the handover for the shift;
     - (c) move the Shift handover to Daily operations as its own page for every role.
   - **Recommended: (a).**
   - Why: downtime-sme U1 / R1 (the operator's on-shift work) and DECISIONS 2026-10-20 R2 (any event writer writes a note; anyone who can read the unit reads them); (a) is the smallest change that gives the note's writers their report, with no money exposed (pla-sme invariant 18); (c) is a new page and route. It changes who reaches a page, so it is the owner's.
   - Cost if wrong: one route gate exception (and its allow-list test) and a filtered report list.

## Rulings

1. **Ruling: the header is the eyebrow "Overview" and the title "Reports".**
   - Why: owner header rule.
   - Cost if wrong: one word.
2. **Ruling: the band is the PLA band (`AnalyticsFilters`, ledger hidden), label "Report scope": line 1 the units field (the PLA band's search field, test id `report-units`), the window (presets and plant dates, still whole production days, the dates shown beside a preset), the Revision ("Approved only" / "Include drafts", test id `report-revision`); line 2 (an opt-in `second` line, page 13 F1) the report type (`BandSelect` id `report-type`, `sm:w-56`) and the report (`report-view`, `sm:w-56`), then the report's own controls (ruling 4), and at the far end the export (ruling 17).** Below 640 px the band folds into one summary button: "All units · 14 Oct – 12 Nov · Approved only · Daily production". Print hides the band, as today.
   - Why: band rule for analysis pages (line 1 scope, line 2 view selects at fixed widths); one band look with PLA and Downtime; X2 phone fold; design system §13 rule 14 and the pla-sme red flag on "Last 7 days" (the real dates show).
   - Cost if wrong: the top bar returns; the e2e `selectOption` on `report-type` / `report-view` keeps working (native selects, same ids).
3. **Ruling: the report choice stays two selects (type, then report), `?view=` in the URL, the type derived; no tabs.**
   - Why: owner-approved 24 Oct 2026; sixteen reports are views of one scope, not questions in work order.
   - Cost if wrong: none.
4. **Ruling: a report's own controls join band line 2, unlabelled and in the URL, and line 1 shows only what the report reads:**
   - Chronic vs sporadic: "By reason" / "By asset" (`BandSelect`, `?groupBy=`);
   - Shift handover: the plant date (the shared plant-format date field, `?date=`) and the shift (`BandSelect`, `?shift=`); line 1 drops the window (the report reads one shift);
   - Monthly statement: the month field with ‹ newer / › older (page 37's band pieces, `PlantMonthInput` in the close calendar, `?month=`); line 1 drops the window;
   - Executive scorecard: the window stays; the card's basis line names the twelve months it covers ("Twelve months to Aban 1405").
   - Why: scope stated once, before the figures, and only the scope in force (pla-sme O3); drills and Back keep scope in the URL (rca-sme D5, page 36 ruling 12).
   - Cost if wrong: the controls move back into the reports.
5. **Ruling: the foot strip reads "Next: <next report of the type> →" (for example "Next: Monthly statement →" on Daily production); the last report of a type has none.**
   - Why: shared rule (a view hands on with the foot strip); the type's order is the owner-approved menu order.
   - Cost if wrong: one strip.
6. **Ruling: every card shows its own absence words (`ReportChrome` with `ownEmpty` on Reports), followed by "Try other dates or units." only where the card's rows depend on the band's dates or units.** No hint for RCA actions › Open now, the Shift handover (it names the shift), the Monthly statement (it names the month), or the Exports. The generic "No data for these dates" stays only for a card without its own text. A failed request shows its error and Retry, never the empty text too. The generic text belongs to Reports alone (page 36 removed it from My work).
   - Own words kept from the code, for example: "No production periods start on these dates.", "No loss lines on these dates.", "No loss events start on these dates.", "No periods start on these dates.", "No downtime in these periods.", "No grade transitions start on these dates.", "No unplanned stops on these dates.", "No stops or calculated periods on these dates.", "No calculated periods on these dates.", "No lot dispositions for lots produced on these dates.", "No period of this month was restated after approval.", "None of these units has this shift on this date.", "No notes for this shift yet.", "No calculated periods in these twelve months.". With Approved only and periods left out, a card with no figure says "No approved period on these dates yet." (ruling 7).
   - Why: the brief (name each report's own absence); design system §13 rule 12.
   - Cost if wrong: none.
7. **Ruling: Reports sets `AnalysisSnapshotContext` (scope words and plant zone), so every analysis card states incomplete data once ("Totals are incomplete: 20 periods no approved plan covers are left out · Plans ↗"; "… 180 periods are not approved yet …") and its help gains the data basis (revision, window, runs, policy, as of), as on the PLA pages.**
   - Why: DECISIONS 2026-10-25; pla-sme invariant 4 and S1; one card behaviour on PLA and Reports.
   - Cost if wrong: one line per card.
8. **Ruling: every card has one help button (D10), eyebrow "Reports": "What it shows" (the card's ⓘ text word for word where it has one), the columns or figures, the report's rule from DECISIONS 2026-10-20 (R1 month to date and off-grade, R2 shift window and notes, R3 statement month and restatements, R4 classes, R5 standard and excess, R6 monthly terms and "MTBF falling", R7 medians and quadrants with each quadrant's advice, R8 equivalent downtime, R9 coding delay, R10 open and on time, R11 volume and day adherence, R12 utilisation and money), and the data basis.** No "server", no code names; "About …" in lower case mid-phrase.
   - Why: D10; the hidden items.
   - Cost if wrong: long dialogs.
9. **Ruling: in OEE by day a row with no approved plan keeps its date and "No approved plan covers this period" (muted); the "Plans ↗" link moves to the card's incomplete note, once.**
   - Why: each fact once and no duplicate actions (20 identical links today).
   - Cost if wrong: the link returns to each row.
10. **Ruling: dates in report tables read the short plant form ("17 Oct", "17 Oct 09:30", the year when not the current plant year); months as today ("Aban 1405"); the zone named once by the shell.** Restatement and certification sign-off dates, records of recorded values, may keep the full date.
    - Why: owner date rule; the audit-trail exception.
    - Cost if wrong: none.
11. **Ruling: an open event reads "Ongoing": the handover's Time "07:00 – ongoing" and Duration "Ongoing", a transition's "Ongoing", the coding table's column "Ongoing" (was "Still running").**
    - Why: downtime-sme invariant 2 and its red flag ("Running"); the handover sends no elapsed time (flagged).
    - Cost if wrong: words.
12. **Ruling: state lives in status badges from the shared tone maps, classification in the neutral badge:** "Not coded" → warning `StatusBadge` (page 29's word and tone); "Verified" → success; Chronic Pattern (Chronic, Sporadic, Major, Minor) → one neutral badge, the advice in the help (R-1); "MTBF falling" → warning `StatusBadge`; Certification → `StatusBadge` from the month-close tones (open neutral, quantities closed and finance signed off info, locked success); a transition's excess keeps its sign in neutral text (a figure, not a state); "Cases by status" uses the RCA status words and tones.
    - Why: design system §13 rules 4–6; D17; R-1.
    - Cost if wrong: tones only.
13. **Ruling: repair measures carry page 17's full names: "Mean active repair time (MTTR) by month", "Mean time to restore production by month"; the MTBF card's failure definition moves into its help.**
    - Why: downtime-sme invariant 8.
    - Cost if wrong: words.
14. **Ruling: the production table drops the browser-counted sentence; each row with incomplete actuals carries the warning `StatusBadge` "Actuals incomplete" (from the row's own slice counts), and the help says such output may still change.**
    - Why: pla-sme invariant 2 (no derived number printed); the warning stays visible (invariant 20).
    - Cost if wrong: the sentence returns.
15. **Ruling: rows that hold an id open their record through the existing builders:** Downtime by reason → the stops of that reason (`eventsByReasonLink`; "Not coded" → To code); Chronic causes → the reason's or asset's stops (`eventsByReasonLink`; the dashboard's `assetStopsHref`, which takes the same analytics scope); Grade transitions and handover events → `/events/:id`; restatements → the period page when the row carries its plan (`periodPath`), else plain; RCA actions counts → the RCA lists (`RCA_LIST_LINKS`: open, overdue, the actions tab). Rows with no single list (production, plan adherence, scorecard months, reliability series) open nothing and their help names the page that holds the detail (Accounting statement, Reliability (MTBF/MTTR)). Drills carry the band's scope and revision.
    - Why: shared drill rule; pla-sme D1–D3, downtime-sme D1–D3, rca-sme D4.
    - Cost if wrong: one link per row.
16. **Ruling: below 640 px every report table of more than three columns stacks (`StackedCell`), keeping every fact:** OEE by day (date; OEE · A · P · Q), Downtime by reason, the production table, the coding table, transitions (both tables), handover events, chronic causes, compliance (both), reliability series (unit, then "month: value" lines), plan adherence, prime yield, the scorecard, restatements, dispositions. Page 3's `LossTable` keeps its own scroll box (UI review 15.7). No sideways page scroll at 390.
    - Why: X16; defect 17.
    - Cost if wrong: none.
17. **Ruling: the report's export sits at the band's far end (line 2): "PDF" and "Excel" (outline, export glyph), the job state and "Download" beside, the failure alert under the band; the Exports report keeps its four buttons and its approved-only reason in its card.** A disabled export says why beside it.
    - Why: D8 (export at the band end); owner rule (disabled says why).
    - Cost if wrong: the bar returns to the report's top.
18. **Ruling: Daily production keeps its two sections as `h2` headings that name their window once ("Chosen days · 12 Nov", "Month to date · 23 Oct – 12 Nov"); the card titles drop the repeated suffix ("Production by product").**
    - Why: each fact once.
    - Cost if wrong: words.
19. **Ruling: the handover note form takes 40 px controls in one titled part (`FormPart` "Note for the next shift"), "Add note" its one primary button; a reader who cannot write sees one line "Roles that record events add handover notes." in its place.**
    - Why: form rules (40 px, one primary); disabled or absent controls say why.
    - Cost if wrong: one line.
20. **Ruling: absence words: "Not coded" (was "No reason yet"), "Not recorded" (unit, asset, product, author, was "—", "?", "Unknown author", "Unknown product"), "No asset recorded" as the dashboard, "Not yet" (sign-offs), "Not valued" (a scorecard month with no loss value, was "—"), "No plan" (a production or plan-adherence row with no plan target or attainment, was "—").**
    - Why: shared absence words; never a bare "—" where a word fits.
    - Cost if wrong: words.
21. **Ruling (with Ask 1 (a)): the capacity figures of a declared plant give way to the shared `DECLARED_NOT_AVAILABLE` line:** OEE by day and the daily report's OEE card show the line in the card; the production table's Capacity column and the scorecard's OEE, Availability, Performance, Quality, Utilisation and Capacity lost columns leave the table and the line sits once under it, led by the columns it replaces ("Capacity · Not available: …"); the rate-loss Performance column likewise; the Monthly statement's waterfall reads the plan ledger. No capacity request is sent.
    - Why: see Ask 1.
    - Cost if wrong: see Ask 1.
22. **Ruling (with Ask 2 (a)): `DEFAULT_VIEW` is `daily`.** Links that name a view keep it.
    - Why: see Ask 2.
    - Cost if wrong: see Ask 2.
23. **Ruling (with Ask 3 (a)): the route gate admits operators; for them the report type and report selects list the Shift handover alone and any other `?view=` shows the report's own refusal "Your roles in this plant include only the Shift handover." with the Shift handover link; the handover's note form shows for omid (an event writer).**
    - Why: see Ask 3.
    - Cost if wrong: see Ask 3.
24. **Ruling: the Reconciliation report shows page 6's card in page 6's look (help, count rows, overdue card), now that Reports sets the snapshot context; its counts follow page 39 Ask 3.**
    - Why: closes page 6 ruling 18 ("until its own phase"); one card, one look.
    - Cost if wrong: none.
25. **Ruling: the certification counts of the Monthly statement are the month-close view's, so they follow D21's coverage rule (declared periods covered by their declared target) as soon as the backend ships it; Reports counts nothing itself.**
    - Why: D21; the brief (no other count).
    - Cost if wrong: none.
26. **Ruling: role and money gates stay (every money card for `canViewMoney`; exports' money rule); only Ask 3 changes a gate.**
    - Why: pla-sme R2, R3; nothing added.
    - Cost if wrong: none.
27. **Ruling: shared changes reach their other callers and are said once:**
    - `AnalyticsFilters` gains an opt-in `second` line (PLA pages unchanged);
    - `ReportChrome` on Reports passes `ownEmpty` (PLA pages already do);
    - `OeeTiles` (the daily report and the Dashboard) shows no tile ⓘ; its card's help carries the texts (page 39 W5);
    - `ReconciliationTab` takes its PLA look on Reports (page 6's own page unchanged);
    - `EventStatusRows`, `ProductionRows`, `HandoverEventsTable` stack on phones wherever they are used (Daily, Quality, Plan adherence, Shift handover, Coding compliance);
    - the report export bar renders in the band through a small context the reports publish to;
    - files that lose their last caller stay until the owner says to delete them: `reports-filters.tsx`, `report-view-picker.tsx` (if folded into the band line), the reports' inline `ShiftPicker` and `MonthNav` use.
    - Why: owner rule "change everywhere and say so"; never delete files without asking.
    - Cost if wrong: none.
28. **Ruling: RCA actions says "investigation", as the GLOSSARY: "Open investigations", "Investigations past target date", "Investigations by age", "Investigations by status", "Investigations closed"; "Mean days to close" with no closed investigation reads "No investigation closed on these dates"; the report's own empty sentence is "No open investigations or actions, and none closed on these dates."**
    - Why: GLOSSARY ("investigation", not "case"); rca-sme M1, M3, S3.
    - Cost if wrong: words.
