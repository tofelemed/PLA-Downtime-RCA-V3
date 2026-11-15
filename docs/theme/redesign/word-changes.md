# Word changes — Traverse Forge redesign

One table per page phase. "Was" and "Now" are the exact on-screen or accessible text.

## Page 0 — Shell (11 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header › theme switch (accessible name and tooltip), in Day | Switch to dark theme | Switch to night mode |
| Header › theme switch (accessible name and tooltip), in Night | Switch to light theme | Switch to day mode |
| Sidebar › Pending approvals (visible text) | Pending approvals 10 | Pending approvals (the number shows once, on the header's approvals icon; the link's accessible name still reads "Pending approvals, 10 pending") |
| Header › user › read-only marker | READ-ONLY | 🔒 READ-ONLY (lock icon added; same word, warning tone) |
| Admin panel › Branding › ⓘ | Name, logo and colors shown in the header of every plant. Initials show when there is no logo (up to 4 letters; empty = the first letters of the name). The primary color is used by buttons, links and the logo frame; the header shows the frame at most 48 px. | Name, logo and browser icon shown in every plant. Initials show when there is no logo (up to 4 letters; empty = the first letters of the name). The header shows the logo frame at most 48 px. Colours come from the Traverse design system. |
| Admin panel › Branding › Primary color (hint) | Low contrast (n:1): text on this colour is hard to read; choose a darker or lighter shade. (only when low) | Colours come from the Traverse design system. (field disabled) |
| Admin panel › Branding › Secondary color (hint) | — | Colours come from the Traverse design system. (field disabled) |
| Admin panel › Branding › Frame background opacity (0–1) (hint) | — | Colours come from the Traverse design system. (field disabled) |

Not on screen: the stored theme preference (`proact.theme`) changes from `light` / `dark` to `day` / `night`; old values are rewritten once on the next load.

## Page 1 — PLA overview, with the shared PLA header, tabs, band and foot strip (11 Nov 2026)

| Where | Was | Now |
|---|---|---|
| PLA header (every PLA page) | Production loss analysis · Overview (one h1; likewise "· Accounting statement" …) | Eyebrow "PRODUCTION LOSS ANALYSIS", h1 "Overview" (likewise "Accounting statement" …); tab title unchanged |
| PLA overview header | Incomplete data: only calculated periods are counted (98 % of periods calculated). · Details | — (merged into the card note below) |
| Waterfall card | Totals are incomplete — 8 slices are left out because the figure is unknown: Capacity not applicable, No calculation run. | Totals are incomplete: 98 % of periods calculated; 8 slices left out (capacity not applicable, no calculation run). |
| Waterfall card title `?` (was "Details" in the header) | 42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 2026-11-11 13:25 | 42 calculation runs · OEE policy v2 · as of 11 Nov 13:25 |
| PLA band (every PLA page) | Visible labels: Site, Window, From, To, Ledger, Revision | Screen-reader names only (the same words) |
| PLA band › units | Units: All (button) | Search field showing "All units" / the unit's name / "2 units"; list filter, "No match" when nothing matches |
| Revision option (PLA, Reports, Downtime) | Provisional | Include drafts |
| PLA band far end (pages other than the overview) | Reports & exports (in the header) | Reports & exports ↗ |
| Overview tiles | — | Per day ↗ (Plan target, Actual good output); Rates ↗ (Sustained capacity, capacity ledger) |
| Waterfall tooltip (PLA overview and the plan dashboard) | range : -15.00 t | Quality loss: -15.00 t |
| PLA foot strip (new, every banded PLA page) | — | 12 Oct – 11 Nov 2026 · Next: Accounting statement → (the next tab's name) |
| Explanations (every ⓘ in the app) | ⓘ icon | "?" in a thin ring; same accessible name "About …" and the same texts |

## Pages 2 and 3 (Accounting statement, Loss breakdown) and the shared parts they changed — 12 Nov 2026

| Where | Was | Now |
|---|---|---|
| Card help (pages 1–3; every PLA analytics card) | "?" beside the title, beside every tile, statement row and column | One outlined "?" button at the card's top right, named "About this card: <title>"; the dialog says what it shows, how the figures fit together, each figure's meaning, where figures lead, the data basis and the missing-data rules |
| PLA analytics cards | "Incomplete data: only calculated periods are counted (98 % of periods calculated)." + "Details" | "Totals are incomplete: 98 % of periods calculated (3 periods missing)." (approved with "Approved only"); runs, policy, coverage and as-of in the help |
| Statement, first card | Accounting statement | Total |
| Statement Total | Table "Accounting result · t" with the unit after every figure | Tiles Planned production · Actual good production · Production shortfall · Unaccounted loss; "Losses by kind · t"; "How it is accounted · t" (gross, recovery, = net) |
| Statement Total tiles | — | Per day ↗ (planned, actual, shortfall); Reconciliation ↗ (unaccounted) |
| Statement notes | "37 periods are not in the total: no approved revision …" | "Totals are incomplete: 37 periods not in the total (no approved revision …)." |
| Statement mixed units | The selected units report in different units of measure, so no total is shown; see each period below. | No total: the selected units report in different units of measure; see each period below. |
| Per day card | Revision: Approved / Provisional (grey text) | Badges ✓ Approved / ◌ Provisional / Not in selection; column dropped when the whole window is approved |
| Per day card | 2026-10-17 | 17 Oct 2026 (plant calendar and digits) |
| Per day rows | HDPE Extruder 1 · Day (always) | Day / A (one unit chosen); HDPE Extruder 1 · Day (several units) |
| Per day card | — | Figures in t (once; per cell when the units differ) |
| Opened row | Open the period | Open the period ↗ |
| Statement band end | ← Back to the event (above the cards); export in the card | Back to the event ↗ · Export statement (CSV) at the band's far end, for every role |
| Loss breakdown | "Explore" select | Views row: Loss tree · Top opportunities · Repeat causes · Loss events |
| Loss breakdown band | Group by: Reason / Impact / OEE component / Loss kind / Unit (labelled) | By reason / By impact / By OEE component / By loss kind / By unit (label for screen readers) |
| Loss events | "OEE component: Availability" + "Show all components" in the card | Band select: All components / Availability / Performance / Quality |
| Loss tree | "Drill into the stops of this scope (Downtime Analysis)" in the card | Downtime stops ↗ at the band's far end (every role) |
| Loss tables (loss tree, opportunities, downtime Pareto, ops reports) | Amount (unit after every figure); "Total (6 groups, 12 lines): 140.00 t" under the table | Amount (t) / Amount (USD) · <view in use>; footer row "Total (6 groups) · 140.00 · · 12" |
| Top opportunities | Reason; "USD" sub-heading | Reason (top 10); no sub-heading with one currency |
| Loss tree rows without a list | (no text) | Not coded: no list of its own · Impact groups have no list of their own |
| Loss events | 2026-10-29 09:30 (+ zone); Ongoing | 29 Oct 09:30 (year when the window crosses one); Ongoing 45 min |
| Loss lines with no event | No reason code; count also in the ⓘ | Not coded; "Loss lines with no event (120, the 50 largest)" |
| No-plan cells (loss lines, month close, My work) | No approved plan · Open Plans | No approved plan · Plans ↗ |
| Pagers (every paged table) | Rows per page · 1–20 of 47 · Page 1 of 3 | Rows per page · Page 1 of 3 (the range stays only where no page count exists) |
| PLA foot strip, Loss breakdown | Next: Trends → | Next: Top opportunities → … Next: Loss events → then Next: Trends → |

## Page 4 — PLA trends (12 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Trends band | "Show" select (OEE over time · Unaccounted over time · OEE by unit · OEE by product) | Row of views under the tabs, same names (one view on a declared plant: no row) |
| Trends band | Visible label "Trend by"; Shift / Day / Week / Month | Screen-reader label; By shift / By day / By week / By month |
| Trends band | Visible label "OEE" | Screen-reader label "OEE policy" (OEE / Reconciled PLA OEE) |
| Trends cards | Visible titles "OEE by day", "OEE by unit", "OEE by product" | Screen-reader headings |
| Unaccounted card | Unaccounted / over-accounted by day (plan ledger) | Unaccounted / over-accounted (plan ledger) |
| Unaccounted table | Bucket | Day / Shift / Week / Month |
| Unaccounted table | 60.00 t under "Unaccounted" | 60.00 under "Unaccounted (t)" (also Over-accounted, Overproduction) |
| Unaccounted table | red "14.6 %" | ⚠ 14.6 % above target (target in tooltip and screen-reader text) |
| Trends dates | 2026-10-17 | 17 Oct 2026 (shift "17 Oct 2026 A", "Week from 17 Oct 2026", "1 – 31 Oct 2026") |
| Trends empty card | No data for these dates · Try other dates or units | No calculated period in this window. |
| Trends note | Incomplete data: only calculated periods are counted (98 % …) + Details | Totals are incomplete: 98 % of periods calculated (3 periods missing); 7 slices left out (target or actual unknown). |
| Trends cards | ⓘ beside the title, "Details" | One help button "About this card: …" |
| OEE chart | — | Show what is behind a line: Availability · Performance · Quality |
| Unaccounted chart | — | Show what is behind a bar: Unaccounted · Over-accounted |
| OEE by unit | Unit name as text | Unit name opens its loss events |
| Foot strip | Next: OEE → from every view | Next: Unaccounted over time → … Next: OEE →; declared: Next: Reconciliation & data quality → |

## Page 5 — OEE (12 Nov 2026)

| Where | Was | Now |
|---|---|---|
| OEE page, above the cards | "Incomplete data: only calculated periods are counted (98 % of periods calculated)." + "Details" in each card | "Totals are incomplete: 98 % of periods calculated (3 periods missing)." once above both cards ("approved" with Approved only) |
| OEE cards, empty window | four "—" tiles + "No groups in this scope." | No calculated period in this window. (one per card) |
| OEE tiles, missing figure | "—" / "Not available" (reason in the ⓘ) | "—" / "Not available: <reason>" in the tile; when all four share it, once under the tiles |
| OEE tiles, drills | — | Loss events ↗ (Availability, Performance), Dispositions ↗ (Quality) |
| OEE tiles, flag | red badge "Above 100 %" | danger status badge, glyph + "Above 100 %" |
| OEE tiles, ⓘ | "Operational OEE (ISO 22400) · run time ÷ scheduled time" (etc.) | Removed; card help "About OEE" / "About Reconciled PLA OEE" |
| OEE per-unit table | Unit name as text | Opens that unit's loss events; the table is hidden when one unit is in scope |
| OEE tile captions (shared `kpiText`) | Not available: no slices · different oee policies: not combined | Not available: no approved plan covers these periods · different OEE policies: not combined |
| Trends help › Performance | Output at the sustained rate divided by run time: slowdowns and micro-stops. … | Output at the sustained rate divided by run time. Stops shorter than the micro-stop threshold of the unit's OEE policy and slowdowns stay in run time and lower this figure; they are never added to Availability. |

## Page 6 — Reconciliation & data quality (12 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Reconciliation, status card title | Reconciliation status and age (43 periods) | heading for screen readers "Reconciliation status and age"; first row "Workflow (43 periods)" |
| Reconciliation, band | Inspect: Reconciliation status · Actuals quality coverage | views row: Reconciliation status · Actuals quality coverage |
| Reconciliation, overdue | Overdue (38) + "Listing the 50 oldest; the count covers all of them." | card title "Overdue (38)" / "Overdue (120, the 50 oldest)" |
| Reconciliation, overdue rows | no plan | "No approved plan covers these periods · Plans ↗" once above the table (per row: "No approved plan covers this period · Plans ↗") |
| Reconciliation, overdue / period list | Plan dashboard · Open; Period accounting · Open / Open dispositions | (column removed; the period is the link) |
| Reconciliation, period dates; page 3 lines card; Reports reconciliation | 2026-10-18 A · 06:00 | 18 Oct A · 06:00 (18 Oct 2026 A · 06:00 when the window crosses a year) |
| Reconciliation, count link name | List the 1 periods: Not calculated | List the 1 period: Not calculated |
| Reconciliation, quality list title | Periods · quality losses from lot dispositions | Periods · Actuals & quality |
| Reconciliation, quality card | (no link) | Periods ↗ |
| Reconciliation, quality card | 40 product slices with actuals in 43 periods · 3 periods without actuals · lowest coverage 62 % | Periods (43) · Without actuals: 3 · Quality state (40 slices) · Lowest coverage 62 % |
| Reconciliation, quality output | Measured 1,826.40 t · estimated 41.20 t | Output (t): Measured 1,826.40 · Estimated 41.20; "Output (unit unknown)" without a unit |
| Reconciliation, quality note under Approved only | … of periods calculated | … of periods approved |


## Page 7 — Loss valuation (12 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Loss valuation band | "Valuation basis" (visible label) | "Valuation view" (screen-reader name only) |
| Loss valuation card title | "Loss value · Commercial opportunity (contribution margin)" / "… · Standard cost view" / "… · Operational cost (cost per hour)" (visible) | "Loss value · Contribution margin" / "· Standard cost" / "· Operational cost" (screen readers only; also names the help button) |
| Loss valuation economic card title | "Economic impact by component" (visible) | Same words, screen readers only |
| Loss value table header (Loss valuation, Reports, monthly statement) | "USD" | "Value (USD)"; on Loss valuation "Value (USD) · Contribution margin" (or the chosen view). With no USD value: "Value (IRR)" |
| Loss value cells | "21,000.00 USD" | "21,000.00" |
| Loss value cells | "Not valued in USD (No approved valuation rate)" | "Not valued (No approved valuation rate)" |
| Loss value total | "Total: 21,000.00 USD" (sentence under the table) | Footer row "Total (3 units)" with the figure; none with a single row |
| Loss value "Not valued" | Outline badge at the card's right | Warning status badge (glyph + "Not valued") beside the title |
| Loss value rows and total | No flags | "partly valued", "provisional rate" |
| Economic table header on Loss valuation | "Value (USD)" | "Value (USD) · Economic impact" |
| Economic cells (all hosts, incl. the period page's Breakdown) | "12,400.00 USD" / "— USD (FX rate missing)" / "— USD (not valued)" / "— USD" | "12,400.00" / "Not valued" / "—" / "—" |
| Economic table footer (Loss valuation, Reports, monthly statement) | No total | "Total (7 components)" with the server figure and its flags in Notes |
| Economic empty text | "No economic value in these periods (the valuation policy may have no economic view)." | "No economic value in these periods." |
| Loss valuation help | "What it shows: Values use the approved policy, effective rates and FX captured by each period calculation. Missing policy, price or FX stays unvalued with its reason. The currency follows the choice in the page header." | What it shows · How the figures fit together · Figures · Where the figures lead · Valuation view and currency · Ledger and revisions · Declared accounting (declared plants) · When figures are missing · Data basis |
| Economic help (Loss valuation) | "What it shows: Values from before the breakdown are listed as not broken down." | The same nine parts; "not broken down" is in "How the figures fit together" |


## Page 8 — Capacity gap (12 Nov 2026)


## Page 9 — Period accounting: plan dashboard (12 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Plan dashboard header | Breadcrumb "Plans › Extruder1 HD5502 — 17 Oct 2026 · period accounting"; h1 "Extruder1 HD5502 — 17 Oct 2026 · period accounting"; meta "HDPE Extruder 1 · Version 1" + badge | Eyebrow "Production loss analysis", h1 "Period accounting"; the meta and badge in the band; the tab title still "<plan> · period accounting" |
| `/period-accounting` header | "Period accounting" | Eyebrow "Production loss analysis" + "Period accounting" |
| Band, plan selector | — (plans changed only from the plan list) | Search field "Plan" (placeholder = plan name), arrow "Open the plan list", option "<plan>" or "<plan> · <unit>" with several units |
| Band, steppers | — | "Newer plan" / "Older plan"; disabled "No newer plan for this unit" / "No older plan for this unit" |
| Grid filter labels | Visible "Workflow state", "Unaccounted", "Figures of" | Screen-reader names only (aria-label); "Go to date" keeps its label |
| Workflow state, first option | "All" | "All workflow states" |
| Unaccounted, first option | "All periods" | "All Unaccounted states" |
| Unaccounted, option | "Above tolerance (unaccounted, over-accounted, conflict)" | "Above tolerance" (states in the help) |
| Figures of, option | "Current revision (draft, in review or approved)" | "Current revision" (rule in the help) |
| Exits | Back link "Plans"; Plan tab link "Open the plan (versions, preview, approval)" | Band end "Plan ↗" (outlined) and "Plans ↗" |
| Tabs | "Periods" · "Plan" | Gone |
| Plan tab | "Version 1 · Approved"; "Window 2026-10-17 06:00 (+03:30 Asia/Tehran) → 2026-10-18 06:00 (+03:30 Asia/Tehran)"; "Quantity-based; header target 224.00 (in the unit of each slice's profile)"; "Plan periods generated." / "Plan periods not generated yet." | Foot strip "17 Oct 2026 06:00 – 18 Oct 2026 06:00 · Quantity-based · header target 224.00 (unit of each slice's profile)" + "Next: Month close →"; not generated → grid empty text |
| Grid empty, plan never generated | (Plan tab line; the grid showed "No data for these dates") | "Plan periods not generated yet: generate and approve the plan first." |
| Grid empty, generated / filtered | Shown as "No data for these dates" / "Try other dates or units" (report look hid the grid's own texts) | "No production periods in the plan window yet: generate and approve the plan first." / "No production periods match these filters." |
| Card help | ⓘ "About Production periods" with the grid note | Button "About this card: Production periods" → dialog "About Production periods": What it shows · How the figures fit together · Figures · Filters · Where the rows lead · When figures are missing · Data basis |
| Column headings | "Target", "Actual", "Gap", "Attributed", "Unaccounted"; cells "224.00 t" | "Target (t)", "Actual (t)", "Gap (t)", "Attributed (t)", "Unaccounted (t)"; cells "224.00" (bare headings and per-cell units when rows differ) |
| Unaccounted cell | "0.00 t" + state word (red for Unaccounted / Over-accounted / Conflict) | "0.00" + badge with tone, glyph and word |
| Workflow cell | Badge, tone and word | Badge, tone, glyph and word |
| Period cell / row name | "2026-10-17 · A", "2026-10-26 · Day"; "Open period 2026-10-17 · A" | "17 Oct · A", "26 Oct · Day" ("20 Dec 2025 · A" across a year); "Open period 17 Oct · A" |
| Due cell | "Approved" on approved rows; "Waiting for data" as word and badge; "2026-10-18 06:00" | "—" on approved rows; "Waiting for data" once (badge); "18 Oct 06:00" |
| Calculated cell | "2026-10-18 19:39 (+03:30 Asia/Tehran)"; "not yet" | "18 Oct 19:39"; "—" |
| Version badges (whole app) | Tone and word | Tone, glyph and word (neutral: no glyph) |
| SLA badges (period SLA panel, My work › Periods) | Escalated / Waiting / Rejected without glyph | Escalated with the info glyph; Waiting and Rejected stay without one (neutral) |
| Sidebar on `/plans/…` | Daily operations › Plans highlighted | PLA › Period accounting highlighted |
| Period pages' breadcrumb, route gate on `/plans/…` | "Plans › …"; gate title "Plans" | "Period accounting › …"; gate title "Period accounting" |


## UI review batch A — shared tables, band, card header, exit glyph, shell (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Every exit link (PLA band end, KPI and OEE tile drills, "Periods", "Open the period", "Back to the event", plan dashboard "Plan"/"Plans", "No approved plan … · Plans") | "Reports & exports ↗" (text arrow; Windows drew a blue emoji tile); accessible name included "↗" | "Reports & exports" + outlined arrow icon; accessible name "Reports & exports" (same words for each link) |
| Pager of keyset lists (Loss events and every server list without a page count) | "1–20" in the middle of the bar and "Page 1" beside the buttons | "1–20" once, between the step buttons |
| PLA band below 640 px | Six to eight stacked rows of controls | One button "All units · Last 30 days · Plan · Include drafts" (accessible name "Analytics scope: …"); it opens a sheet titled "Analytics scope" with the same controls |
| Capacity gap band below 640 px | Stacked controls | "All units · All products · As of now" (accessible name "Capacity gap scope: …"); sheet "Capacity gap scope" |
| Plan dashboard band below 640 px | Stacked controls | "<plan name> · <unit> · Version n" (accessible name "Plan: …"); sheet "Plan" |
| Header below 1024 px | Name, roles and Read-only hidden (only in the icon's hover title, icon hidden below 640 px) | Button "Account: <name>" → popover: name, every plant role, Read-only badge; below 640 px also "Sign out" |
| Header below 768 px, plant zone unknown | Warning hidden | Warning glyph, accessible name and tooltip "Plant timezone unknown — times in UTC" |
| Header 640–1023 px | "Traverse Forge" beside the TF tile | Tile only (accessible name unchanged "Traverse Forge — go to Dashboard") |
| Loss valuation / economic tables (page 7, Reports, monthly statement) | "VALUE (USD) · CONTRIBUTION MARGIN" on one line | "VALUE (USD)" over "Contribution margin" (muted, normal case); accessible name unchanged |
| Page 3 › Loss lines with no event | Title "Loss lines with no event (2)" + a Unit column reading the same unit on every row | "Loss lines with no event (2) · HDPE Extruder 1", no Unit column (column returns when the lines are on several units) |
| Page 2 › Per day header | "Period · Revision · Planned …" (sentence case, plain) | Same words in the shared header look (uppercase, 12 px, muted) |
| Page 2 › Per day below 1280 px | Revision column | The same badge under the period label; no Revision column |
| Page 1 › Waterfall card | "Closes to actual" at the right beside the "?" | Beside "Provisional", by the title (same words) |

## UI review batch B1 — pages 1–8 refinements and owner answers (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Every card help dialog | Eyebrow shown even when it repeats the title ("OEE" over "About OEE") | No eyebrow when it repeats the card or dialog title; the body scrolls under a fixed title and Close |
| Page 1 › waterfall help | Eyebrow "Production loss analysis"; title "About Waterfall · target → actual"; parts: Figures (2 tiles), Where the figures lead (incl. "Rates ↗" on the plan ledger), Data basis "… · OEE policy v2 · …" | Eyebrow "Overview"; title "About the waterfall"; What it shows · How the figures fit together ("Plan target 1,392.00 t", "− Equipment downtime loss 121.00 t" … "= Actual good production 1,252.00 t") · Figures (+ Loss bars, Unaccounted, Over-accounted, Overproduction, Closes to actual) · Where the figures lead ("Rates" only on the capacity ledger) · When figures are missing · Data basis "… · Calculation policy v2 · …" |
| Data basis of every non-OEE PLA card | "OEE policy v2" | "Calculation policy v2" (OEE cards keep "OEE policy v2") |
| Page 1 › waterfall bars, values table, drills | "Availability loss", "Performance loss" | "Equipment downtime loss", "Reduced throughput loss" (also on the plan dashboard waterfall) |
| Page 1 › closing tile | Actual good output | Actual good production |
| Page 1 › incomplete note | "… 10 slices left out (capacity not applicable, no calculation run)" | "… 2 periods and 8 product parts of periods left out (…)" (whole periods without a run counted as periods) |
| Page 4 › trend incomplete note | "4 slices left out (target or actual unknown)" | "4 product parts of periods left out (target or actual unknown)" |
| Page 6 › quality card row | Quality state (40 slices) | Quality state (40 product parts) |
| Help texts (pages 2, 4, 5, 6, 7, 8) | "The server adds up …", "the server’s order", "Each figure = the summed numerators ÷ the summed denominators …", "Buckets: …", "Policy and buckets", "Ledger and buckets", "product slice", "… which the page does not have" | "Each period’s stored figures are added up", "the report’s order", "Figures are added up over the window’s periods first, then divided: never an average …", "Grain: …", "Policy and grain", "Ledger and grain", "product part of a period", dropped |
| Page 2 › Planned production meaning | What the plan (or the OT system) expected … | What the plan, or the plant’s operational technology (OT) system, expected … |
| Page 4 › "Unaccounted / gap" meaning | 9-line paragraph | Two sentences (same parts: what is in "loss nobody explained", capped, ÷ sum of the positive gaps, not the Unaccounted column; "above target" and its tooltip) |
| Page 2 › Planned / Actual / Shortfall tiles | "Per day" + exit arrow | "Per day" + down arrow (the card below) |
| Page 2 › How it is accounted | "Verified recovery  −8.000" (no sign at 0) | "− Verified recovery  8.00" (minus in the operator column, also at 0) |
| Page 2 › every tonnage | 3 decimals (1,392.000) | 2 decimals (1,392.00) — tiles, ledger, Per day, opened row, help |
| Page 3 › Metric / Value options | "Value (policy default view)", "Operational cost (per hour of downtime)" | "Policy default view", "Operational cost" (headings unchanged) |
| Page 3 › rows with no link | "No list of its own"; "Manual loss lines with no event: nothing to open" | "No event list"; "Manual line, no event" |
| Page 3 › empty states | "No loss lines in this scope." / "No stops in this scope." / "No stops on assets in this scope." | "… in this window." |
| Page 3 › help dialogs | "About Lost quantity by reason" (no eyebrow) … | Eyebrow "Loss breakdown"; "About the loss tree", "About top opportunities", "About loss events", "About repeat causes by reason / by asset", "About loss lines with no event" |
| Page 3 › loss-event rows | "Start investigation" outlined button | "Start investigation" flat link (same accessible name) |
| Page 3 › loss events below 640 px | Seven-column table | One "Loss event" column: "5 Oct 09:30 · Downtime · Ongoing 45 min" / "MECH-GEARBOX · Gearbox failure · 25.00 t · Start investigation" |
| Page 4 › several units of measure | No unit above each chart | Sub-heading "t", "m³" above each chart and table |
| Page 5 › card headings | OEE · Reconciled PLA OEE | OEE · scheduled time · Reconciled PLA OEE · capacity ledger (help buttons "About this card: …" follow) |
| OEE and Capacity gap on a declared plant | "Not available: this plant accounts declared losses"; no tab selected; exit alone above the note; no foot strip | "Not available: this plant declares its losses, so capacity figures are not computed" (also the period page's ledger comparison); the page's tab selected; exit at the end of the note; OEE foot strip "Next: Reconciliation & data quality →" |
| Page 6 › Overdue, period list | Unit column with the same unit on every row; "—" for an unknown balance; columns Period · State · Unaccounted · Age | No Unit column, title "Overdue (38) · HDPE Extruder 1" / "Periods · Draft · HDPE Extruder 1"; "Not computable" badge; Period · Age · State · Unaccounted |
| Page 6 › Age row | 3–7 days · Over 7 days | 3–7 d · Over 7 d |
| Page 6 › linked count chips | Underline on hover only | Underlined at rest |
| Page 7 › value flags | "partly valued" (grey), "provisional rate" (outline) | Same words as warning status badges with the warning glyph, under the figure |
| Page 7 › unit rows | Server order | Largest value first, unvalued last (also on Reports) |
| Loss valuation denied page (operator) | "No access — Your roles in this plant do not include Loss valuation." | Same, plus one link "PLA overview" |
| Page 8 › table | Unit column; columns of kinds "not set" on every row (and their "—" steps and ratios) | Unit as a heading row over its products; one note "Not set on any profile: Demonstrated, Budget, Forecast"; those columns left out |
| Page 8 › As of | Native date field "dd/mm/yyyy" | Plant-date field "YYYY-MM-DD" with a calendar button |
| Page 8 › rates in force | Foot strip "Approved rates in force at 12 Nov 2026 09:05" | The same words on the card header line; no foot strip |
| Page 8 › help | Button "About this card: Approved rates and gaps"; title "About Approved rates and gaps" | "About this card: Capacity gap"; title "About the capacity gap" (no repeated eyebrow); new term "Not set on any profile" |
| Period summary export (blocked) | Native disabled button, reason on hover only | Focusable, aria-disabled, reason read by screen readers |
| Page 3 › loss events below 640 px (controller fix) | The "·" before "Start investigation" left alone on a line; "· —" when no loss line is attributed | Three lines: what and when · reason and lost quantity (left out when none is attributed) · "Start investigation" on its own line |

## UI review batch B2 — page 9 refinements and owner answers D17 (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Page 9 › band end | Plans ↗ | All plans ↗ (one exit glyph; "Plan ↗" stays the outlined main exit) |
| Page 9 › plan field (plant with several units) | Extruder1 HD5502 — 17 Oct 2026 · HDPE Extruder 1 (cut mid-letter) | Extruder1 HD5502 — 17 Oct 2026 (the unit follows in the meta; a long name ends in "…" with the full name on hover); options keep " · <unit>" |
| Page 9 › Go to date | Label above a native field "dd/mm/yyyy" | "Go to date" before the plant-date field "YYYY-MM-DD" with the calendar button |
| Page 9 › band on phones | One button "Plan: <plan> · <unit> · Version 1" opening every control | Line 1 (plan, steppers, meta, exits) stays; one button "Filters: All workflow states · All Unaccounted states · Current revision" (+ "· Go to date 17 Oct 2026") opens the filters |
| Page 9 › grid headings | TARGET (T), ACTUAL (T), GAP (T), ATTRIBUTED (T), UNACCOUNTED (T) | TARGET (t), ACTUAL (t), GAP (t), ATTRIBUTED (t), UNACCOUNTED (t) |
| Page 9 › Due cell | To submit / 2 Nov 14:30 / ⚠ Overdue (red) / ⓘ Escalated to Manager (approver) | 2 Nov 14:30 ⚠ Overdue (amber) / ⓘ Escalated to Manager (approver); no "To submit" beside Draft, no "To approve" beside In review; "To submit · 2 Nov 14:30" on a Not calculated row; an approved row reads "—" on its line |
| Page 9 › grid below 640 px | Period · Target · Actual in view, the rest behind a sideways scroll | One "Period" column: "1 Nov · Morning · 06:00 [Draft]" / "Unaccounted 63.16 t [Unaccounted]" / the Due line(s) / "Target 228.15 · Actual 126.04 (100 % covered) · Gap 102.11 · Attributed 38.95" / "Data quality: Complete · Inputs: Reconciled · Calculated 12 Nov 08:08" |
| Page 9 › help | Title "About Production periods"; What it shows "… in the plan window (17 Oct 2026 06:00 – 18 Oct 2026 06:00) … Plan ledger. Attributed = losses explained by loss lines; Unaccounted = gap − attributed − tolerance adjustment (calculated by the server)."; Gap "Target − Actual, signed."; Unaccounted "Gap − Attributed − Tolerance adjustment, signed; …"; Actual "lowest share of a product slice's time"; Due "… and when, on the server clock under … are the server's verdicts."; Missing "\"—\" means the server has no figure … product slices …" | Title "About production periods"; What it shows "One row per production period of the plan's unit in the plan window, with the figures of the revision chosen in the band. Plan ledger." (window only in Data basis; formulas only in "How the figures fit together"); Gap "The shortfall against the plan target, signed. …"; Unaccounted "The shortfall no cause explains, after tolerance, signed; …"; Actual "lowest share of time with measured actuals among the product parts of the period"; Due "… and by when, under the reconciliation SLA policy version n; the stage word is left out where the Workflow badge already says it. … follow from the same policy."; Missing "\"—\" means no figure is stored … the product parts of the period …"; declared rows: the meaning of Attributed and Unaccounted in their terms |
| Page 9 › foot strip | header target 224.00 (unit of each slice's profile) | header target 224.00 (profile unit) |
| Period accounting menu entry (no single plan valid today) | Redirect to Plans and the toast "No plan has an approved version valid today. Choose a plan and open its "Periods"." / "Several plans have an approved version valid today. Choose one and open its "Periods"." | Stays on Period accounting: plan field "Choose a plan" and the line "No plan is valid today: choose one in the plan field." / "Several plans are valid today: choose one in the plan field." |
| Period accounting denied page (operator) | Breadcrumb "Period accounting" above the title, centred, no way on | Eyebrow "Production loss analysis", title "Period accounting", full width, link "PLA overview" |
| Overdue (period grid, period SLA panel, My work › Periods, RCA actions and evidence tasks, RCA "Overdue: n" chip and "· n overdue" progress, task due date, month-close deadline, uncertainty "Review overdue", tolerance "past its review date") | Red (danger); month-close "Overdue" without glyph; "Review overdue" as a destructive badge | Amber warning with the warning glyph and the same words |
| Period page statement, day statement, Event Hub day card, Event Hub reason weights in tonnes | 3 decimals (121.000, −8.000, 8.000 t) | 2 decimals (121.00, −8.00, 8.00 t) |
| OEE on a declared plant › foot strip | "12 Oct – 11 Nov 2026" · Next: Reconciliation & data quality → | Next: Reconciliation & data quality → (no window: the page has no band or figures) |
| Page 6 › help titles | About Reconciliation status and age · About Actuals quality coverage | About the reconciliation status · About actuals quality coverage |
| Page 7 › help title | About <hidden card title> | About loss valuation (both views) |
| Downtime › Causes & Pareto (declared plant, Lost production) | This plant accounts declared losses, so stops carry no lost production. … | This plant declares its losses, so stops carry no lost production. … |
| Event Hub › declared summary and declared-figures text (controller fix) | Planned 240.000 t · Actual 208.000 t · Shortfall 32.000 t | Planned 240.00 t · Actual 208.00 t · Shortfall 32.00 t (the same 2 decimals as the day statement) |
| Denied page with the page header (controller fix) | "PLA overview" centred under the full-width refusal | "PLA overview" at the refusal's start edge |
| Band date fields on phones (controller fix) | "YYYY-MM-DI" (placeholder clipped at the phone's 16 px input text) | "YYYY-MM-DD" in full (the field is 8.5 rem below 768 px, 7.5 rem from 768 px) |

### Page 10 — Production period (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Period page header | Breadcrumb "Plans › Extruder1 HD5502 — 17 Oct 2026 · period accounting › HDPE Extruder 1 — 2026-10-29 · Day"; h1 "HDPE Extruder 1 — 2026-10-29 · Day"; description "Extruder1 HD5502 — 17 Oct 2026"; back link "Extruder1 HD5502 — 17 Oct 2026 · period accounting" | Eyebrow "Production loss analysis", h1 "Production period"; the tab title "HDPE Extruder 1 — 29 Oct 2026 · Day" |
| Period page denied page | Title "Period accounting" with breadcrumb, centred | Eyebrow "Production loss analysis", title "Production period", full width |
| Band, period selector | — (h2 "2026-10-29 00:00 (+03:30 Asia/Tehran) → 2026-10-30 00:00 (+03:30 Asia/Tehran)") | Search field "Period" showing "29 Oct · Day" (in full on hover), arrow "Open the period list", options "29 Oct · Day", "28 Oct · Day" … newest first |
| Band, steppers | "‹ 2026-10-28 Day" / "Next period ›"; hover "No later period of this unit in the plan" / "No earlier period of this unit in the plan within the 7 days before this one" | ‹ "Newer period: 30 Oct · Day", › "Older period: 28 Oct · Day"; without one "No newer period of this unit in the plan" / "No older period of this unit in the plan" (focusable, tooltip and description) |
| Band, revision | Label "Revision" + "Current" · "Approved"; "No approved revision yet" beside it | Select "Current revision" · "Approved revision" ("Approved revision — none yet", disabled); screen-reader name "Revision shown" |
| Band, ledger | Label "Ledger" + "Plan" · "Capacity" (Capacity offered on declared periods) | Select "Plan ledger" · "Capacity ledger" ("Capacity ledger — not computed (declared basis)", disabled on declared periods); name "Ledger" |
| Band on phones | Header, period header and toolbar stacked | Line 1 (period, steppers, unit, exits) stays; one button "Current revision · Plan ledger" (name "Revision and ledger: …") opens the sheet "Revision and ledger" |
| Band end | Header back link "<plan> · period accounting" / "Back to the event" / "Events" | "Period accounting" (outlined, with the grid's filters) or "Back to the event" (outlined) then "Period accounting"; operator "Events" — each with the exit glyph |
| Scope line and header badges | "HDPE Extruder 1", "Asia/Tehran (+03:30)", "Unit: t", "Baseline: Plan version 1", "Approved" / "Provisional", "As of 2026-11-10 14:11 (+03:30 Asia/Tehran) · just now"; "Revision 2 · Approved", "Approved: revision 2", "Tolerance: none", "Calculated 2026-10-29 10:33 (+03:30 Asia/Tehran)", "Details" (calculation engine, policies) | Gone from the header: the unit in the band; the revision in the strip; plan, version and run time in the foot strip; the tolerance on the statement's checks line; policies and "as of" in the statement help's Data basis; the engine version leaves the screen |
| Workflow strip | Badge "Revision 2 · Approved" (tone, no glyph); link "Approval, holds and day certification: Review & close" | Badge with tone and glyph (inputs changed: warning); "Approved revision 2 in force" while another revision is shown; no link |
| Notes under the strip | Red text "Inputs changed after submission (…): recompute and resubmit."; plain "Returned by …: …"; bordered "Month October 2026 is locked — … Month close" | The same words in one warning note look; "Month close" with the exit glyph |
| Section heading | Visible h2 repeating the tab | Screen readers only |
| Foot strip | — | "29 Oct 2026 00:00 – 30 Oct 2026 00:00 · plan Extruder1 HD5502 — 17 Oct 2026, version 1 · calculated 29 Oct 10:33" ("not calculated yet"); "Next: Actuals & quality →", "Next: Review & close →", "Next: Value →", "Next: History & exports →", "Next: Month close →"; none for an operator |
| Statement help | Title "About Accounting result"; What it shows "The production accounting of the selected units and dates … With "Approved only" … "Include drafts" …"; When figures are missing "A period with no approved revision in this selection … is left out of the total …" | Eyebrow "Production period", title "About the accounting result"; What it shows "This period’s accounting on the revision chosen in the band, now revision 2 (approved), and on the plan ledger: …" (+ the declared basis on declared periods); new parts Checks · Stops cross-check (declared) · Raw calculation · Ledger; When figures are missing "A figure the period does not have reads "—", never 0: …"; Data basis "Figures of revision 2, from the calculation run of 29 Oct 10:33 · Loss policy v2 · … · as of 10 Nov 14:11 · times on the plant clock." |
| Residual badge (statement card, approve dialog) | "Within tolerance" / "Above tolerance" / "Not computable" (tone, no glyph) | The period grid's words with tone and glyph: "Balanced", "Within tolerance" (success); "Unaccounted", "Over-accounted", "Conflict (loss on overproduction)" (danger); "Overproduction", "Not computable" (neutral) |
| Statement checks line | Checks · Over-accounted · Overproduction · Tolerance threshold | Checks · "Tolerance: none" (or its justification) · Recovery (declared) · Over-accounted · Overproduction · Tolerance threshold |
| Slice flags | "Status: Capacity figures not available (declared basis)" (grey; the residual flag repeated) | "Capacity figures not available (declared basis)" (no "Status:", no residual word); review flags as warning badges, e.g. "Planned − actual ≠ shortfall (review)" |
| Stops cross-check | Text "Stops cross-check: 41.53 t recorded in stops" | The same words as a link to the period's stops in the Event Hub |
| Raw calculation | Sentence "Run ledgers (plan vs capacity) as calculated, before loss-line decisions. The reconciliation figures above include saved decisions and manual lines." | In the statement help ("Raw calculation") |
| Loss lines | "Not coded" amber chip; "Candidate changed since the decision — save again" red; state plain; "Add or cancel the manual line before saving the complete draft."; Save and "Add manual line" disabled without a reason | "Not coded" warning badge with glyph; "Candidate changed since the decision — save again" danger badge with glyph; state neutral badge; Save says "Not calculated yet: recompute first." / "Add or cancel the manual line first."; "Add manual line" says "Not calculated yet: recompute first."; help button "About this card: Loss lines (plan ledger)" → dialog "About loss lines (plan ledger)" |
| Waterfall | "Closes to actual" / "Does not close — check the excluded slices"; "Unit: t"; alert "Totals are incomplete — Slices left out: No target."; headings "Change", "Running total" (unit in every cell) | Success / danger badge with glyph, "Does not close — check the product parts left out"; no "Unit:"; note "Totals are incomplete: product parts of the period left out: no target."; "Change (t)", "Running total (t)" (bare numbers); help "About the waterfall" |
| Actuals & quality, provenance | Closed disclosure "Actuals provenance" | Card "Actuals", open, help "About the actuals"; problems with the error glyph |
| Actuals & quality, adjustments and dispositions | Descriptions "Corrections of the measured output; they count once a manager approver approves them." / "Lab and quality decisions on the lots made in this period; …"; State as text; Product column always; Produced "2026-10-29 08:00 (+03:30 Asia/Tehran) → 12:00 (+03:30 Asia/Tehran)"; Change / Quantity "−2.50 t" | Descriptions in "About actuals adjustments" / "About product dispositions"; states as badges ("Waiting for approval" info, "Approved" success, "Rejected", "Superseded", "Corrected (superseded)" neutral); Product column only when the rows name several products (a shared product in the title when the period has several); "29 Oct 08:00 → 12:00"; "Change (t)", "Quantity (t)" with bare numbers |
| Review & close | Untitled boxes; "Submitting checks codes, unaccounted quantity, tolerance and coverage on the server; unsaved line changes are not submitted."; verdict bold text; day state plain badge; "Production day 2026-10-29"; SLA "Returned 2026-10-09 09:30 (+03:30 Asia/Tehran): <reason> — corrected submission due …"; Submit, Reject, Certify disabled without a reason | Cards "Approval" (help holds "Submitting checks codes, unaccounted quantity, tolerance and coverage; unsaved line changes are not submitted."), "Bridge above the unit limit", "Stop coding" / "Production loss coding" (verdict badge: complete success, warning mode warning, blocking danger), "Deadlines" (left out when done with nothing held or returned; "Returned 9 Oct 09:30 — corrected submission due 9 Oct 21:30" without the reason), "Production day 29 Oct" (state badge: Shifts in progress neutral, Ready to certify info, Day certified success); Submit, Reject and Certify the day say why |
| Verify button reason (declared period) | "Every coded stop of this shift is already verified." | "Every production loss event of this day is already verified." |
| Value | "Provisional: includes a revision that is not approved."; status badge without glyph; tile title "USD" with one tile | The sentence in "About the loss value"; status badge with tone and glyph ("Approved, reconciled value" success, "Provisional value" warning, "Current policy view (not approved)" neutral); no tile title with one tile |
| History & exports | Proposal "Open" red; export card absent on a draft; "2026-10-29 10:41 (+03:30 Asia/Tehran)" | "Open" info badge with glyph ("Accepted" success, "Dismissed" / "Superseded" neutral); export card always, disabled with "Exports carry approved figures only: no revision is approved yet." / "Exports carry approved figures only: choose “Approved revision” in the band."; "29 Oct 10:41" |
| Dates on the period page (and the Approvals inline change proposal and restatement posting cards) | "2026-10-29 10:33 (+03:30 Asia/Tehran)", "2026-10-29" | "29 Oct 10:33", "29 Oct 2026"; times inside one period "08:00 → 12:00" |

| Period list on a period outside its plan (controller fix) | The list held only the plan window's periods ("17 Oct · C / B / A"), not the 29 Oct period on screen | The list and steps read the plan window widened to take in the shown period: "29 Oct · Day", "28 Oct · Day", "27 Oct · C" … |
| Statement card on the period page (controller fix) | Its own "Approved" badge under the strip's "Revision 2 · Approved" | No marker on the card; the strip states the revision (the help stays) |
| Actuals card, declared period (controller fix) | — (counter readings "coverage 0 % · Missing" beside an actual of 208.00 t) | "Declared period: the accounting uses the actual production the OT system declared. The measured actuals below count only when no declared actual exists." |
| Actuals findings (controller fix) | "Problem: no_data" (ten calculation codes had no words) | "Problem: No readings in the period"; words for every calculation code ("Readings are missing for part of the period", "A counter reset could not be resolved" …) |
| Actuals source summary (controller fix) | "1 segments (1 missing) · 00:00 → 00:00" | "1 segment (1 missing) · 29 Oct 00:00 → 30 Oct 00:00" |

## UI review — page 10 refinements and owner answers 10.10, 10.19 (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Reconciliation · Accounting result head | no state on a balanced period; red "Unaccounted" for a residual within tolerance | "Balanced" / "Within tolerance" (the grid's state for the period), once, beside the title |
| Reconciliation · statement column head | "Accounting result" · "t" | "t" (the caption is the card title "Accounting result") |
| Reconciliation · empty | "No calculated slices yet (recompute the period)." | "No calculated product parts yet (recompute the period)." |
| Reconciliation · waterfall empty | "No computable slice for this ledger (see the status above)." | "No computable product part of the period for this ledger (see the checks above)." |
| Reconciliation · waterfall bar table | "-32.00" | "−32.00" |
| Reconciliation · loss lines, unsaved | "Unsaved changes — the figures above are the last saved state; the server recomputes them on save." | "Unsaved changes — the figures above are the last saved state; they are recalculated on save." |
| Strip note · stale | "Inputs changed after submission (inputs changed after submission (loss event changed)):" | "Inputs changed after submission (loss event changed):" |
| History · Reason (stale row) | "inputs changed after submission (loss_event_changed)" | "Inputs changed after submission (loss event changed)" |
| History · By | "you" | "You" |
| History · export title | "Export (approved figures only)" | "Export approved loss lines" |
| History · export buttons | "Export approved loss lines (CSV)" / "Export approved loss lines (PDF)" | "CSV" / "PDF" (accessible names unchanged) |
| History · change proposal values | "Loss value before (approved, Contribution margin)"; "Loss value after (revision 3, approved, Contribution margin)" | "Loss value before (approved, contribution margin)"; "Loss value after (revision 3, approved, contribution margin)" |
| Review & close · Approval (nothing applies) | empty box | "No action for your role on this revision." |
| Review & close · coding badge | "Production loss coding complete" / "Stop coding complete"; "… incomplete — submission is blocked"; "… incomplete — shown as a warning" | "Complete"; "Incomplete — submission is blocked"; "Incomplete — shown as a warning" |
| Review & close · coding line | "(target 95 %)" | "(target 95 %, to submit)" |
| Review & close · verify dialog | "The server skips stops that are uncoded, already verified or coded by you." | "Stops that are uncoded, already verified or coded by you are skipped." |
| Review & close · day card (day grain) | "Day: Approved" | (removed: it is this period's state) |
| Review & close · day statement (day grain) | heading "Day accounting" + badge + full table | closed disclosure "Day accounting" + badge (table and help inside) |
| Review & close · day coding | bold "Production loss coding complete" / "Day stop coding complete", then "1 loss event, 0 uncoded · coded share of the shortfall 100 % (daily target 99 %)" | "Day coding · Complete · 1 loss event, 0 uncoded · coded share of the shortfall 100 % (daily target 99 %, to certify the day)"; blocked: "Incomplete — certification is blocked" |
| Review & close · restatement value row | "Loss value (Contribution margin)" with "4,800.00 USD" cells; missing "— USD (not valued)" | "Loss value, contribution margin (USD)" with "4,800.00" cells; missing "— (not valued)" |
| Review & close · restatement card | no help | help "About the restatement": What it shows · Operational date and posting date · Treatment · Decided once |
| Review & close · posting form | — | calendar button "Open calendar for Posting date" (Treatment label now above its select) |
| Value · basis note (views equal) | "Approved valuation view: Contribution margin, frozen at approval under valuation policy v2." | "Frozen at approval under valuation policy v2." |
| Value · tile status | primary filled "Valued" | status badge "Valued" (success, glyph); "Partly valued" / "Not valued" as warnings |
| Value · card status | under the tiles | the same words, in the card head beside the title |
| Actuals & quality · empty lists | "No data" + "No adjustments for this period." (framed), likewise for dispositions | "No adjustments for this period." / "No dispositions recorded for this period." (one plain line) |
| Actuals & quality · operator | tab row "Actuals & quality" | heading "Actuals & quality" |
| Band · phone button | "Revision and ledger: Current revision · Plan ledger" (every tab) | Reconciliation / Value unchanged; Review & close / History: "Revision: Current revision"; Actuals & quality: none |
| Band · steps (period outside its plan only) | "No newer period of this unit in the plan" | "No newer period of this unit" (likewise older) |
| Foot strip (period outside its plan only) | — | "· outside the plan’s window (17 – 18 Oct 2026)" |
| Review & close · restatement, figures neither revision has (controller fix) | "Gross production (t) — — —", "Good production (t) — — —", "Rejected (t) — — —" | Rows left out; one line under the table: "No figure in either revision: gross production, good production, rejected." |
| Review & close · restatement on phones (controller fix) | Four squeezed columns; heads "APPROVED REVISION 1" over three lines; "Tolerance adjustment (t)" over three lines | Each figure stacked: its name, then the three values side by side, each under its column's name ("Approved revision 1", "Revision 2", "Change") |
| Review & close · day statement, day grain (controller fix) | "Day accounting [Approved]" with no disclosure triangle | "▶ Day accounting [Approved]" (the triangle of "Raw calculation") |
| Review & close · posting form (controller fix) | "Treatment" 7 px below "Posting date"; select and button 36 px | Both labels on one line; select and "Save posting…" at the 40 px field height |
| History & exports · the three cards (controller fix, D10) | No help on "Revision history", "Change proposals", "Export approved loss lines" | One help button each: "About the revision history" (What it shows · Actions · By), "About change proposals" (What it shows · Decisions · Correcting an approved period · States), "About the export" (What it shows · Approved figures only · The file) |
| Band · period list with more than 50 periods; page 9 plan list with more than 200 plans (controller fix) | Opening the list froze the page | The list opens with every period (plan) |

### Page 11 — Propose an actuals adjustment (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Propose adjustment: header | Breadcrumb "Plans › Actuals & quality › Propose an actuals adjustment" | (none); eyebrow "Production loss analysis" |
| Propose adjustment: header description | "Period 2026-10-29 00:00 (+03:30 Asia/Tehran) → 2026-10-30 00:00 (+03:30 Asia/Tehran). A manager approver who is not you approves it." | Band "29 Oct · Day" + "HDPE Extruder 1"; window part hint "Within 29 Oct 00:00 – 30 Oct 00:00"; approver sentence in the help, "Who decides" |
| Propose adjustment: tab title | "Propose an actuals adjustment" | "Production loss analysis · Propose an actuals adjustment" |
| Propose adjustment: back link | "Actuals & quality" (header) | "Cancel" while the form shows; band end "Actuals & quality" (exit glyph) without the form |
| Propose adjustment: Product option | "HDPE grade A (t)" | "HDPE grade A"; with several products "HDPE grade A · 00:00 – 14:00" |
| Propose adjustment: Change label | "Change (t), e.g. -5" | "Change (t)", placeholder "e.g. -5" |
| Propose adjustment: Evidence label | "Evidence (ticket, report, sample number)" | "Evidence", placeholder "Ticket, report or sample number" |
| Propose adjustment: window labels | "Measured from (optional)", "Measured to (optional)" | "Measured from", "Measured to" under the part title "Measurement window (optional)" |
| Propose adjustment: form | (no titles) | Card "Actuals adjustment"; parts "Correction", "Reason and evidence", "Measurement window (optional)"; help "About actuals adjustments" |
| Propose adjustment: declared period | (nothing) | "Declared basis: the statement takes its actual from the production loss event, not from the measured actuals this adjustment corrects." |
| Propose adjustment: submit while sending | "Propose adjustment" (disabled) | "Proposing…" |
| Propose adjustment: period without a product | (empty list; "Choose the product" on submit) | Submit disabled, "No product in this period to adjust." |
| Propose adjustment: refusal title | "The adjustment was not saved" | The server's reason, e.g. "The adjustment makes good quantity negative" |
| Propose adjustment: INVALID_QUANTITY | "The quantity is not valid" / "Enter a positive number." | "The change cannot be zero" / "Enter a positive or a negative number; a negative number lowers the figure." |
| Propose adjustment: INVALID_RANGE | "The time range is not valid" / "Make sure the start is before the end." | "The measurement window is outside this product’s time" / "Enter both ends within the product’s time in the period, the end after the start." |
| Propose adjustment: SLICE_SUPERSEDED | The server's English sentence | "This product’s part of the period was replaced" / "The period was recalculated. Reload the page and choose the product again." |
| Propose adjustment: refused field names | Humanized server paths ("Evidence ref", "Window from", "Window to", "Slice id") | "Evidence", "Measured from", "Measured to", "Product" (also "Corrects", "Change", "Basis", "Reason") |
| Propose adjustment: no access | "Production engineers and manager approvers propose adjustments." | "Production engineers, production accountants and manager approvers propose adjustments." |
| Propose adjustment: period load error | Shared error, no Retry | "Retry"; on not found "Back to Period accounting" |
| Every date-time field (shared `DateTimeInput`) | Disabled time field, no reason | "Choose the date first" (tooltip and accessible description) until a date is chosen |
| Propose adjustment: Cancel after typing → "Leave and discard" (controller fix; shared guard) | Actuals & quality without the period page's way back ("Back to the event", grid filters) | The way back kept, as for Cancel with nothing typed |
| Every date-time field (shared `DateTimeInput`, controller fix) | Label 4 px closer to its field than other labels | The same label-to-field gap as every form field |

### Page 12 — Record a product disposition (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Record disposition: header | Breadcrumb "Plans › Actuals & quality › Record a product disposition" | (none); eyebrow "Production loss analysis" |
| Record disposition: header description | "Period 2026-10-29 00:00 (+03:30 Asia/Tehran) → 2026-10-30 00:00 (+03:30 Asia/Tehran). A Quality / Lab approver who is not you approves it." (+ "; the approved disposition stays in force until then" on a correction) | Band "29 Oct · Day" + "HDPE Extruder 1"; approver and in-force sentences in the help, "Who decides" |
| Record disposition: tab title | "Record a product disposition" | "Production loss analysis · Record a product disposition" |
| Record disposition: back link | "Actuals & quality" (header) | "Cancel" while the form shows; band end "Actuals & quality" (exit glyph) without the form |
| Record disposition: form | (no titles) | Card "Product disposition"; parts "Lot", "Production interval", "Evidence (optional)"; help "About product dispositions" |
| Record disposition: declared period | (nothing) | "Declared basis: the statement takes its actual from the production loss event, not from the measured actuals this disposition reclassifies." |
| Record disposition: recovery box | "Recovery of reworked material (saleable again; first-pass good is not changed)" | "Recovered from rework" |
| Record disposition: reprocessed box | "Reprocessed through this unit's production meter (not new output)" | "Reprocessed through this unit’s production meter" (typographic apostrophe) |
| Record disposition: lab field | "Lab released (optional)" | "Lab released" (part title "Evidence (optional)") |
| Record disposition: evidence field | "Evidence (lab certificate, sample number)" | "Evidence", placeholder "Lab certificate or sample number" |
| Record disposition: note field | "Note (optional)" | "Note" |
| Record disposition: Product on a correction | (disabled, no text) | "A correction keeps the product." |
| Record disposition: period without a product | (empty list; "Choose the product" could never be met) | Product and submit disabled, "No product in this period to record." |
| Record disposition: Product options | One per product part (a product that ran twice listed twice) | Each product once |
| Record disposition: submit while sending | "Record disposition" / "Propose the correction" (disabled) | "Recording…" / "Proposing…" |
| Record disposition: Recovers | "— choose the original disposition —" only | plus "Loading approved dispositions…" / "Approved dispositions could not be loaded." + Retry / "No approved downgrade, transition off-grade or rework of this unit to recover." / "Only the 200 newest approved dispositions are listed." |
| Record disposition: Recovers option quantity | "… · 1.2 t" (stored decimal) | "… · 1.20 t" (plant digits) |
| Record disposition: refusal title | "The disposition was not saved" (every refusal) | The code's own title |
| Record disposition: INVALID_RANGE | "The time range is not valid" / "Make sure the start is before the end." | "The production interval is not valid" / "The end must be after the start and not in the future; a recovery starts after the disposition it recovers." |
| Record disposition: UOM_MISMATCH | "The units of measure do not match" / "Use the same unit as the plan or rate." | "The unit does not match the original" / "A recovery is recorded in the unit of the disposition it recovers." |
| Record disposition: NOT_RECOVERABLE | The server's sentence with "transition_off_grade" | "This disposition cannot be recovered" / "Only an approved downgrade, transition off-grade or rework is recovered. Choose another one under Recovers." |
| Record disposition: INVALID_RECOVERY | The server's sentence with "recoveryOfId" | "The disposition to recover is not approved" / "Choose another one under Recovers." |
| Record disposition: INVALID_SUPERSEDE | The server's sentence | "This disposition can no longer be corrected" / "It is not approved any more, or another correction of it was approved. See its state on Actuals & quality." |
| Record disposition: RECOVERY_EXCEEDS_DISPOSITION | Status title / the server's sentence | "More than is left to recover" / the server's sentence ("At most 1.2 t of this disposition is left to recover") |
| Record disposition: refused field names | Humanized server paths ("Lot code", "Recovery of id", "Evidence ref", "Production start") | "Lot number", "Recovers", "Evidence", "Produced from" (also Product, Disposition, Quantity, Unit, Produced to, Lab released, Note, Reprocessed…, Corrected disposition) |
| Record disposition: period load error | Shared error, no Retry | "Retry"; on not found "Back to Period accounting" |
| Record disposition: failed correction read | Endless loading skeleton | Shared error with "Retry" |
| Every date-time field beside a form field (shared `DateTimeInput`, controller fix) | "Lab released" 3–4 px above "Evidence" | Both labels and fields level (the legend is built like a form-field label) |

## Shared batch X23 + X24 + X25 — dates and times in the plant format, invalid fields with the danger border (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Every date-time field (`DateTimeInput`, 35 callers, and `DateRangeInput` datetime mode): date | The browser's date control in its locale ("dd/mm/yyyy" or "mm/dd/yyyy"; "29/10/2026") | "YYYY-MM-DD" text in the plant format ("2026-10-29"), or "YYYY/MM/DD" on a Jalali plant, with a calendar button |
| Every date-time field: calendar button (accessible name) | none | "Open calendar for <label> date" |
| Every date-time field: time | The browser's time control ("--:-- --", "12:00 AM" on a 12-hour system) | "HH:MM" placeholder, 24-hour ("00:00", "15:05"), in the plant digits |
| Every date-time field: invalid time | none (the native control refused input silently) | "Enter the time as HH:MM (24-hour)." under the time |
| Every date-time field: unreadable date | none (native control) | The existing date-field messages: "Use YYYY-MM-DD, e.g. 2026-10-17" (Gregorian) or "Enter a valid date (YYYY/MM/DD)" (Jalali) |
| Every invalid input, textarea, select or button control | Message only, neutral border | Message plus the danger border (`status.danger.fg`) |
| The 20 date-only fields (RCA Due, Verify from/until, Completed on, Due date ×3, Target close date ×2, Date of the change, link picker From/To, task Due date, shift handover Plant date, calendar preview first/last date, Date of holiday N, attribute dates) | The browser's date control in its locale ("dd/mm/yyyy", "mm/dd/yyyy") | "YYYY-MM-DD" text in the plant format ("YYYY/MM/DD" on a Jalali plant), with a calendar button "Open calendar for <label>" |
| Those fields: unreadable or out-of-range date | none (native control) | "Use YYYY-MM-DD, e.g. 2026-10-17" / "Enter a valid date (YYYY/MM/DD)" / "Enter a date on or after <date>" / "Enter a date on or before <date>" (existing date-field messages) |
| Holiday "Working start" / "Working end"; loss accounting "Day start" | The browser's time control ("--:-- --", "06:00 AM" on a 12-hour system) | "HH:MM" placeholder, 24-hour, in the plant digits |
| Same three time fields: invalid time | none | "Enter the time as HH:MM (24-hour)." under the field |
| Every typed date and time field | Read on blur or Enter only (first commit) | A complete value is taken as it is typed; Enter submits the form when the value is already taken |
| Approvals · inline restatement posting date (controller follow-up) | Plant-format text field without a calendar button | The same field with "Open calendar for Posting date", as on the period page |
| Every decimal field inside a form field (shared `DecimalInput`, controller follow-up) | A field error ("Enter the correction, e.g. -5 (not zero)") left the border neutral and the message unlinked | Danger border and the message read with the field, as every other field |

## Page 13 — Downtime overview, with the downtime band (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header (all five pages) | "Downtime analysis · Overview" | eyebrow "Downtime analysis", title "Overview" |
| Band group | "Downtime filters" | "Downtime scope" (line 2 group "Filters") |
| Band | "Units: All", "Products: All", "Shifts: All", "Crews: All" | "All units", "All products", "All shifts", "All crews" |
| Band | labels Schedule class, Window, From, To, Revision (Trend by on Trends) | screen readers only |
| Band (Trends) | Trend by "Shift" … "Month" | "By shift" … "By month" |
| Band | "Micro-stops" (hover "Include micro-stops in the figures") | "Include micro-stops" |
| Band (phones) | — | button "Filters: <line 2's choices>" (e.g. "All products · All shifts · All crews · All classes") |
| Export reason | "Exports contain approved figures only: set Revision to “Approved only” and wait for approved periods" | "Exports contain approved figures only: choose “Approved only” and wait for approved periods." |
| Status | header badge "Provisional" with ⓘ "Summary, trend and breakdowns use the same 42 calculation runs · as of …" | status badge "Provisional" (warning, pending glyph) or "Approved" (success) on the first snapshot card; runs in the help's Data basis |
| Summary | "More downtime figures" | rows "Stop time split", "Other figures" |
| Tile | "Stops not classed planned/unplanned" | "Not classified" |
| Tile "—" | reason in ⓘ | "Not available" + the reason under the tile, or "Not available: <reason>." once under the row |
| Tile | "Above 100 %" in ⓘ | badge "Above 100 %" (danger) |
| Tile drills | — | "Stop records", "To code" (exit glyph) |
| Summary note | "Incomplete data · Only calculated periods are counted here. Units/days without a plan or calendar are shown separately on calendar basis in the downtime summary." + "Data covers 5 % of the window" + "40 periods in this window: …" + "Some stop time is not classed planned or unplanned yet: the planned / unplanned split is incomplete." | "Totals are incomplete: 98 % of periods calculated (1 period missing); units and days without a plan or calendar are on calendar basis below; 40 periods in this window: No approved plan covers this period · Plans; data covers 5 % of the window; some stop time is not classed planned or unplanned yet." |
| Other downtime cards' note | "Incomplete data · Only calculated periods are counted here. …" | "Totals are incomplete: <coverage>; units and days without a plan or calendar are on calendar basis in the Downtime summary." |
| Summary empty | 15 "—" tiles | "No calculated period in this window." |
| Calendar basis | "2026-10-13, 2026-10-14, …" | "13 Oct – 11 Nov 2026"; "13 – 16 Oct 2026, 6 – 11 Nov 2026" |
| Current stops (and Event Hub strip) | "Since 2026-10-23 19:41", "—" | "Since 23 Oct 19:41", "Not coded" |
| Trend | "Trend by day", "Table", "Bucket", "2026-10-17" | "Downtime by day" / "Stops by day", "View values", "Day", "17 Oct 2026" |
| Trend | — | "Show what is behind a bar: Planned · Unplanned · External · Not classified" |
| Trend empty | "No downtime in this window." (always) | "No calculated period in this window." when nothing is calculated |
| Help titles | — | "About the downtime summary", "About downtime by day" (sample: "About Downtime summary") |
| Summary help (sample text) | "the server's period figures" · "The server sums every figure over the periods; the page adds nothing" · "The server has no value" | "the stored period figures" · "Each figure is added up over the window’s periods before it reaches this page; the page adds nothing" · "No value is stored for the window" |
| Trend help (sample text) | "Days are the plant's production days (from 06:00)" · "The drawing is reviewed on Trends & comparisons." · "The server sends each class's value per day" | "… (from the plant’s day start)" · "This drawing is due for review." · "Each class’s value per production day is stored" |
| Foot strip | — | "13 Oct – 11 Nov 2026 · Next: Stops & timeline →" |
| Downtime band, phones (all five pages) | line 1 open and a "Filters: …" button for line 2 | one button "Downtime scope: All units · Last 30 days · Include drafts" (plus any narrowing filter, e.g. "· Planned", "· Film grade", "· Include micro-stops"); every control in its sheet |
| Overview, nothing open | "Current stops (0)" in a side column | "Current stops: none open." above the full-width summary |

## Page 14 — Stops & timeline (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Views | select "Show": Stop records · State timeline | views row "Stops & timeline views": Stop records · Stop timeline |
| Sidebar | "Inspect stop records and the physical state timeline" | "Stop records and the stop timeline" |
| Stop records (also Event Hub list, Causes drill list) | "2026-10-29 09:30" | "29 Oct 09:30" (year when the window is not in this plant year) |
| Stop records | Type "Downtime / Unplanned" | Schedule class "Unplanned" (left out with one class chosen) |
| Stop records | "Unit · asset" with one unit chosen | "Asset" (the asset, or "—") |
| Stop records | Reason "—" + chip "Uncoded" | badge "Not coded" (warning, glyph); "Reviewed" badge beside a reviewed reason |
| Stop records | chips "Ended", "Ongoing", "Coded" | not repeated (Duration and Reason say them) |
| Stop records | "Ongoing 1 h 20 min" (info text) | the same with the live glyph |
| Stop records (also Event Hub list) | "View accounting" | "View accounting" + exit glyph (drawn icon) |
| Stop records | "No events · No event matches the filters in this window." | "No stops recorded · No stop of these units overlaps this window." |
| Stop records | link "Open Downtime on …"; button "Code Downtime on …" | "Open stop on …"; "Code stop on …" |
| Stop records | table caption "Production events" | "Stop records" |
| Stop records | visible card title "Stop records"; States ⓘ | screen-reader heading; card help "About Stop records" |
| Event Hub list, Causes drill | "Open Downtime on HDPE Extruder 1, starting 2026-10-28 19:05" | "… starting 28 Oct 19:05" |
| Timeline | visible "Stop timeline"; ⓘ "Hatched: schedule class not set yet. Outlined: still ongoing. A bar opens its stop." | screen-reader heading; card help "About Stop timeline" |
| Timeline | tooltip "Stop 2026-10-23 19:41 · ongoing · Unplanned" | "HDPE Extruder 1 · 23 Oct 19:41 · Ongoing 1 h 20 min · Unplanned · Not coded" |
| Timeline | empty "No data · Nothing matches the current scope and filters." | "No stops recorded in this window." |
| Timeline | lone "Load more stops" | note "Timeline is incomplete: the 500 newest stops are drawn; stops that started before 26 Oct 21:14 are not drawn yet." with "Load more stops"; line title "Stops before 26 Oct 21:14 are not drawn yet" |
| Timeline | — | axis labels "12 Oct", "17 Oct", …; hour labels "12 Nov 06:00", "09:00" |
| Note | — | "Not applied to this list: the product and shift choices carried from another page. It lists every stop of the units, window and schedule class." / "Not applied to the timeline: the schedule class carried from another page. It draws every stop of the units and window, in every class." |
| Foot strip (Stop records) | "11 Oct – 10 Nov 2026 · Next: Causes & Pareto →" | "11 Oct – 10 Nov 2026 · Next: Stop timeline →" (the timeline keeps "Next: Causes & Pareto →") |
| Records help (sample text) | "newest first, 20 to a page" | "newest first, 20 to a page unless you choose more rows per page" |
| Records help (sample text) | Duration: "… so far, from the server's clock." | "… so far." (no "server", rule 8) |
| Records help (sample text) | term "View accounting ↗" | "View accounting" ("… statement of the stop's period, on its own page") |
| Records help (sample text) | "This plant accounts declared losses: …" | "This plant declares its losses: …" (the B1 wording rule) |
| Records help (sample text) | "Units, window and schedule class from the band. Products, shifts, crews and …" | "The units, window and schedule class from the band. The choices of products, shifts, crews and …" |
| Timeline help (sample text) | "ticks mark production days, which start at 06:00" | the site's day start (midnight wording for 00:00), "…, and a window of up to two days is ticked in hours" |
| Timeline help (sample text) | "Outlined: still ongoing, drawn to the server's time" | "Outlined: still ongoing, drawn up to the time the stops were loaded" |
| Timeline help (sample text) | Classes "Unplanned · Planned" in one row | four rows, each with the Overview tile's definition |
| Timeline help (sample text) | "Blank time on a row: No stop was recorded. The timeline has no state data, so blank is not running time; …" | "Means no stop was recorded, not that the unit ran: the timeline has no state data. …" |
| Timeline help (sample text) | "Units and window from the band." | "The units and window from the band." |
| Stop timeline, while older stops are not loaded (controller fix) | The span before the drawn-from time looked like days without stops | Hatched "Not drawn yet", with the legend item and help words |
| Downtime band, Stop records (controller fix) | Line 2 with one select ("All classes") | One band line ending with "All classes" |

## Page 15 — Causes & Pareto (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Band | label "Rank by" with a select | a row of views "Causes & Pareto views": Lost production · Downtime reasons · Assets / bad actors (declared plants: Downtime reasons · Assets / bad actors · Lost production) |
| Card titles | "Lost production by stop reason", "Downtime by reason", "Asset bad actors" visible | screen readers only ("Stops by reason" with Frequency) |
| Card ⓘ | "About Lost production by stop reason", "About Asset bad actors", "About Stops · <reason>" (ⓘ) | "About this card: Lost production by stop reason" / "…: Downtime by reason" / "…: Asset bad actors" / "…: Stops · <reason>" (help buttons) |
| Badge ⓘ | "About Provisional figures" (coverage, runs, policy) | none; in each help's "Data basis" ("Plan ledger · Include drafts · 42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of …") |
| Level path | disabled button "All reasons" | text "All reasons" (current level) |
| Reason list | "2 d 5 h 28.6 % Σ 28.6 %" in one button | columns Reason · Downtime (Stops) · Share · Cumulative, no "Σ"; " ›" on reasons with sub-reasons; names "Show the sub-reasons of …" / "List the stops of …" |
| Reason names | "SPEED-LOSS Reduced extrusion rate"; axis "SPEED-LOSS Reduce…" | "SPEED-LOSS · Reduced extrusion rate"; axis "SPEED-LOSS" |
| Stops list title | "Stops · MECH-GEARBOX Gearbox failure" (server label) | "Stops · MECH-GEARBOX · Gearbox failure" (library name) |
| Notes | "Incomplete data · …" alert | "Totals are incomplete: 98 % of periods calculated (1 period missing)" (+ the calendar clause on Downtime reasons and Assets) |
| Lost value | "Amount (USD)" | "Amount (USD)" + "Economic impact (policy default)" |
| Lost production | — | "2 smaller groups not listed; totals cover every group." when cut |
| Lost production rows | no link | reason links; "Not coded" → To code; "Manual line, no event" under rows without events |
| Declared empty | "This plant declares its losses, so stops carry no lost production. Rank by downtime reasons to see stopped time and stop count." | "This plant declares its losses, so stops carry no lost production. Downtime reasons shows stopped time and stop count." (B1 wording kept; ruling 17's "accounts declared losses" not used) |
| Empty, nothing calculated | own text | "No calculated period in this window." |
| Assets | "No asset", no links | asset names link (exit glyph); "Stops with no asset: no list of their own" under "No asset" |
| Start investigation | outline button | flat link "Start investigation" (same name) |
| Foot strip | — | "11 Oct – 10 Nov 2026 · Next: … →" through the views, then "Next: Trends & comparisons →" |
| Top opportunities (PLA) | "{n} smaller groups not listed; …" | same through `truncationText`; "1 smaller group not listed; …" for one |
| Pareto tooltip | "value : 14 h 59 min" / "cumulative : 94.6 %" | "Downtime 14 h 59 min" (Frequency: "Stops 37") / "Cumulative share 94.6 %" |
| Pareto bars, below 640 px | value labels on each bar ("2 d / 5 h" wrapped) | none (the stacked table holds the figures) |
| Lost production, declared empty | "This plant declares its losses, so stops carry no lost production. Downtime reasons shows stopped time and stop count." | "No declared availability loss in this window. On this declared plant stops carry no lost production; Downtime reasons shows stopped time and stop count." |
| Lost production, declared, nothing calculated | the declared text | "No calculated period in this window." |
| Lost production help › Declared accounting | "This plant declares its losses: stops create no loss lines, so this card is empty by construction. Each period page shows …" | "This plant declares its losses: the loss lines here come from the production loss events the OT system declares, by their reasons; stops add no loss line of their own. Each period page shows …" |
| Lost production help › What it shows (declared) | "… largest first: what the stops cost in production." | "One row per reason for the units, window and revision in the band, largest first: the declared loss, by reason." |
| Lost production help › How the figures fit together (declared) | "A row = the availability loss lines coded in that reason: stopped time × planned rate, …" | "A row = the availability loss lines of that reason: on this declared plant, the declared shortfall of each production loss event × that reason’s share (see Declared accounting)" |
| Lost production help › When figures are missing (declared) | "No availability losses in this scope" | "No declared availability loss in this window — Periods are calculated and their declared losses hold no availability loss line." |
| Causes help titles (controller fix) | "About Lost production by stop reason", "About Downtime by reason", "About Stops by reason" | "About lost production by stop reason", "About downtime by reason", "About stops by reason" |
| Causes › Lost production, declared plant (recorded) | "This plant accounts declared losses, …" (ruling 17) | "This plant declares its losses, …" (batch B1 wording kept) |

## Page 17 — Reliability (MTBF/MTTR) (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Downtime analysis · Reliability (MTBF/MTTR)" | eyebrow "Downtime analysis", title "Reliability (MTBF/MTTR)" (page 13) |
| Card title | "Reliability" visible, with an ⓘ | for screen readers only: "Reliability by unit"; one help button "About this card: Reliability by unit"; dialog "About Reliability by unit" |
| Status | "Provisional" plain badge with an ⓘ "Coverage 98 % · 42 calculation runs · OEE policy v2" | "Provisional" warning status badge (or "Approved" success), no ⓘ; none under Approved only or while nothing is calculated; runs, policy, coverage and as-of in the help's "Data basis" |
| Notes | "Incomplete data · Only calculated periods are counted here. Units/days without a plan or calendar are shown separately on calendar basis in the downtime summary." + "Data covers 5 % of the window" + "40 periods in this window: …" | "Totals are incomplete: 98 % of periods calculated (1 period missing); units and days without a plan or calendar are on calendar basis in the Downtime summary; 40 periods in this window: No approved plan covers this period · Plans ↗; data covers 5 % of the window." |
| MTBF cell, no failure | "No failures in the window · exposure 22 h 30 min" | "No failures in the window" (exposure in its own column) |
| Columns | Unit · MTBF ⓘ · Failures · Mean active repair time (MTTR) ⓘ · Mean time to restore production ⓘ | Unit · MTBF · Failures · Exposure · Mean active repair time (MTTR) · Mean time to restore production |
| Phones (below 640 px) | the six-column table | stacked lines: "HDPE Extruder 1" / "MTBF 22 h 30 min · Failures 1 · Exposure 22 h 30 min" / "Mean active repair time (MTTR) 30 min" / "Mean time to restore production 1 h" |
| Empty | "No data for these dates" | "No calculated period in this window." (when nothing is calculated) |
| Carried filters | — | "Not applied to these figures: … carried from another page. They cover every failure and all run time of the units and window." |
| Help (new) | five ⓘ texts | one dialog: What it shows · How the figures fit together · Figures · Where the figures lead · Micro-stops · When figures are missing · Data basis (texts as in `sample.html`) |
| Foot strip | — | "11 Oct – 10 Nov 2026" (no "Next") |
| Reliability help title (controller fix) | "About Reliability by unit" | "About reliability by unit" |
| Downtime summary help, calendar MTBF (controller fix, page 17 ruling 25) | "Calendar MTBF: there is no list of failures yet; Reliability (MTBF/MTTR) shows MTBF by unit." | "Calendar MTBF: there is no list of failures yet." |

## Page 16 — Trends & comparisons (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Band | label "Compare" with a select | views row: Time trend · Crew comparison · Previous-period comparison |
| Trend tooltip | "Planned: 0 s" (no figure) | "Planned: —" (also the Overview) |
| Trend, crew | — (measure only on Causes) | "Duration · Frequency" on the card |
| Card titles | "Trend by day", "Crew comparison", "Window comparison" visible | screen readers only; "Previous-period comparison" |
| Crew table | caption "Downtime by crew" | "Downtime by crew" / "Stops by crew" |
| Crew table | "No crew" | "No crew" + "Periods without a crew rotation: no filter for them" |
| Crew table | crew names as text | crew names as links to Causes & Pareto › Downtime reasons, with the exit glyph and the title "Causes & Pareto: this crew’s downtime by reason, same filters" |
| Comparison | "Previous last 30 days", "2026-09-13 14:05 – 2026-10-13 14:05"; "Last 30 days" + bounds | "Previous window · 13 Sep – 12 Oct 2026"; "This window" |
| Comparison | "Approved" on a window with no period | no badge; "No calculated period in this window." |
| Comparison | "Coverage 98 %" in an ⓘ | "Totals are incomplete: 98 % of periods calculated (1 period missing); 40 periods in this window: No approved plan covers this period · Plans ↗; data covers 5 % of the window." |
| Comparison tiles | ⓘ per tile | "Stop records ↗"; "Not available" + reason |
| Trend, crew empty | "No downtime in this window." (always) | "No calculated period in this window." when nothing is calculated |
| Foot strip | — | "13 Oct – 11 Nov 2026 · Next: Crew comparison →" |
| Trend help (Overview too) | "A class without stops that day: No segment; until that review its tooltip reads 0 s." | "A class without figures that day: No segment, and “—” in the tooltip and in View values: the figures hold no value for it, and it is never drawn as 0." |
| Trend help (Overview too) | "A day without figures: No bar and no label: the axis lists only days with figures, so the window can look shorter. This drawing is due for review." | "No bar and no label: no stop time that day, or no calculated period; the axis lists only days with figures, so the window can look shorter than the band’s." |
| Trend help, Overview | "… the measure (stop time or stop count) is the one chosen on Causes & Pareto; …" | "… the one chosen on Causes & Pareto or Trends & comparisons; …" |
| Trend help (sample text) | "… of that day, as the server sends them; …" | "… of that day, as calculated; …" |
| Trend help (sample text) | "A bar: Opens nothing on its own: the server names a day, shift, week or month by its key, not by its start and end." | "Opens nothing on its own: the figures name a day, shift, week or month, not its start and end." |
| Trend help (sample text) | "… the server sends no value, and it is never drawn as 0" | "… the figures hold no value for it, and it is never drawn as 0" |
| Trend help (sample text) | "Days are production days (from 06:00); … By week the plant's week (from Saturday) …" | "Days are the plant’s production days (from the plant’s day start); … By week the plant’s week (from its week start) …" (no plant value in the help) |
| Trend help (sample text) | Figures "Planned · Unplanned" in one row; "Stops (Frequency): … counted per day" | Planned and Unplanned as two rows with the tile notes; "Stops (Frequency): Stop occurrences starting in the window, counted per day" |
| Crew help (sample text) | "The server sends every figure; the page adds and divides nothing" | "Every figure is calculated before it reaches this page; the page adds and divides nothing" |
| Crew help (sample text) | "… micro-stops are left out unless …" | adds the source: "micro-stops (shorter than the micro-stop threshold of the unit’s OEE policy, set per unit and asset class; process trips never) are left out unless …" (ruling 21) |
| Comparison help (sample text) | "Each column is its own server read; nothing is subtracted …" | "Each column is read on its own; nothing is subtracted …" |
| Comparison help (sample text) | "Each window sums the periods that start in it (production days from 06:00)" | "… (the plant’s production days)" |
| Comparison help (sample text) | "— · Not available: The server has no value; …" | "No value is available; …" |
| Comparison help (sample text) | "No calculated period … (on HDPE-TRAIN, nothing before 17 Oct 2026). …" | the plant-specific parenthesis is dropped |
| Comparison help (sample text) | term "Stop records ↗" | "Stop records" (no text arrow, UI review X3) |
| Causes › Lost production, declared plant, help "Where the rows lead" (owner 13 Nov 2026) | "A reason: Event Hub: the stops coded in that reason …"; "Not coded: … the uncoded stops …" | "A reason: Event Hub: the production loss events of that reason, … the events the row's tonnes come from …"; "Not coded: … the uncoded production loss events …" (computed plants unchanged) |

## Page 18 — RCA analysis list (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Sidebar, h1, back links, setup guide link | RCA Analysis | RCA analysis |
| Header | (none) | eyebrow "Asset reliability"; tab title "Asset reliability · RCA analysis" |
| Count chips | All investigations: n | All: n |
| Count chips group name (screen reader) | Case counts (select to filter the list) | Investigation counts (select to filter the list) |
| Investigations filters | visible labels Search, Status, Priority, Target date, Open / closed | names for screen readers only: Search investigation titles, Status, Priority, Target date, Open or closed |
| Actions and Recommended filters | visible label Unit (and Status) | names for screen readers only |
| Priority, empty (list, existing-investigation search) | Medium | Not set |
| Actions cell | 3/5 done · 1 overdue (amber text) | 3/5 done (link) + badge "1 overdue" |
| Dates | 2026-10-24 · Stop 2026-10-17 08:00 · 2026-11-20 · 2026-11-06 09:30 | 24 Oct · Stop 17 Oct 08:00 · 20 Nov · 6 Nov 09:30 (year only outside this plant year) |
| Empty Investigations, no filter | No investigation matches these filters. + Clear filters | No investigations yet. |
| Recommended button column | Actions (and "—" for readers) | Decide (screen reader only); no column for readers |
| Card titles | visible Investigations / Actions / Recommended investigations | headings for screen readers only |
| Help buttons | About Investigations (ⓘ) | About this card: Investigations (and the others) |
| Help titles | — | About investigations · About actions · About recommended investigations · About my RCA actions |
| Operator screen | description sentence; section "Actions"; visible label "Status"; Owner column | description in the help; heading "My RCA actions" for screen readers only; status name for screen readers only; no Owner column |
| Foot strips | (none) | Next: Actions → · Next: Recommended → |
| Phone rows | — | "Lead Farid" / "No lead" · "Actions 2/2 done" · "Target close 30 Nov" · "Opened 18 Oct" · "Due 20 Nov" · "Owner Leila" · "Recommended on 7 Nov 06:12" |
| Phone band buttons | — | "All statuses · All priorities · Any target date · Open and closed" (+ "Cause: CODE") · "Mine · All units · All statuses" (+ "Overdue") · "All units" · "To do (open or in progress)" |

## Page 24 — Knowledge base (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Knowledge base" with Export CSV | eyebrow "Asset reliability", title "Knowledge base"; Export CSV at the band end |
| Filters | labels "Unit", "Reason code", "State", "Search" | no visible labels; the options name the fields; new "All assets" |
| Cards | "Entries" ⓘ, "From other plants" ⓘ (collapsed) | views row "Entries · From other plants"; one help button per card ("About knowledge entries", "About lessons from other plants") |
| List | Record quality badge coloured; "Published" filled; Closed "2026-10-18" | "90 / 100" plain; Published info badge; "18 Oct 2026"; new column "Lesson" |
| Empty | "No entries" · "No entry matches these filters." | "No knowledge entry yet: entries are written when an investigation closes." or "No entry matches these filters." |
| Other plants | "shared 10 Oct 2026 · failure mode: …"; caution red | "Shared 10 Oct 2026 · Failure mode: …"; caution in warning |
| Quality tooltip | "How complete the investigation record is, scored by the server" | "How complete the investigation record is, 0–100" |
| Similar past investigations (event page, New investigation) | "Record quality 77 / 100" coloured by score | same words, neutral badge |
| CSV | "Quality" | "Record quality"; new "Lesson" column after "Root cause" |
| Menu (operators) | — (no Knowledge base) | "Knowledge base" |

## Page 25 — Knowledge entry (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb + "<entry title>" | eyebrow "Asset reliability", title "Knowledge entry"; the title in the band's entry field and the tab |
| Band | — | "Newer entry: <title>" / "Older entry: <title>"; "No newer entry in this list" / "No older entry in this list"; "Source investigation ↗", "Knowledge base ↗" |
| Source | "Source investigation: <title> (Closed)" | band "Source investigation ↗"; fact "Investigation" with a status badge |
| Facts | "Written 2026-10-18", "Actions: 2 done of 2", "Asset: …" only when named | "Closed 18 Oct 2026 by Maryam", "2 done of 2" (link), "No asset named", "No failure mode recorded", "No longer linked to an investigation", "Not available without the investigation" |
| Quality | "Quality" disclosure with ⓘ "How the server scored the completeness of this investigation record." | card "Record quality 90 / 100", factors listed, help "About record quality" |
| Publication | badges in the meta line; buttons in the header | card "Publication": "Published · 18 Oct 2026 by Reza", "Shared with other plants · 18 Oct 2026" / "Not shared with other plants" |
| Share | "Publish it first." | "Publish the entry first: only published entries can be shared." |
| Unpublish | — | "Unpublishing also stops sharing with other plants." (description) |
| Hints | — | "Reliability engineers and manager approvers publish entries; manager approvers share them with other plants." / "Manager approvers share entries with other plants." |
| Not found | generic error + Retry | "Not found · This knowledge entry is not in this plant, or not in your units." |
| Help | — | "About the lesson", "About publication", "About record quality", "About helpful votes" |

## Controller follow-ups to pages 18 and 24 (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Knowledge base band, Export CSV with no matching entry | a file with the header row only | no file; "No entry matches these filters, so there is nothing to export." |
| GLOSSARY, rca-sme skill, e2e specs | RCA Analysis | RCA analysis |

## Page 21 — Bad actors (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Bad actors" | eyebrow "Asset reliability", title "Bad actors" |
| Between pages | — | tab row "Bad actors · Recurring causes · Cause portfolio" |
| Filters | "Group by: Asset / Asset and failure mode", "Top: 5", "Review month" (labels above) | "By asset" / "By asset and failure mode", "Top 5", the month (labels for screen readers) |
| Rank by | select "Approved lost quantity / Approved value / Stops" | toggle "Approved lost quantity · Approved value · Incidents" |
| Card | "Top bad actors ⓘ (1)" | heading for screen readers; one help button "About top bad actors" |
| Note | "41 periods not included: No approved plan covers these periods." | "Totals are incomplete: 41 periods not included because no approved plan covers them." |
| Headings | "Approved lost quantity", "Approved value", "Stops", "Bad-actor trigger" | "Approved lost quantity (t)", "Approved value (USD)", "Incidents", "Bad-actor trigger", "Investigation" |
| Asset | "EXT1-Main Main drive and gearbox" | "EXT1-Main · Main drive and gearbox" |
| Trigger | "Bad actor (triggered)", "Over the bad-actor limit" | "Triggered", "Over the limit"; "Fired 9 Nov 14:20" |
| Investigation | "Investigation recommended" (no link) | "Investigation recommended" (link to RCA analysis › Recommended) |
| Window | "Rolling 90 days: 2026-09-02 – 2026-11-30 (both included)" (ⓘ) | foot strip "2 Sep – 30 Nov 2026"; the help keeps "Rolling 90 days: 2 Sep – 30 Nov 2026 (both included). Value basis: … (the view frozen when the periods were approved)." |
| Prefill | "Bad actor: P-101 Feed pump …", "… with 8 stops" | "Bad actor: P-101 · Feed pump …", "… with 8 incidents" |
| Page 15 | "Assets / bad actors", "Asset bad actors", "About Asset bad actors", "On Downtime reasons and Assets / bad actors" | "Assets", "Downtime by asset", "About downtime by asset", "On Downtime reasons and Assets" |

## Page 22 — Recurring causes (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Recurring causes" | eyebrow "Asset reliability", title "Recurring causes" |
| Filters | "Unit", "Cause kind: All kinds", "Rank by: Number of investigations" (labels above) | "All units" (search field), "All cause kinds" (labels for screen readers) |
| Rank by | select "Number of investigations / Approved loss" | toggle "Investigations · Approved loss" |
| Card | "Top recurring causes ⓘ (3)" | heading for screen readers; one help button "About top recurring causes" |
| Columns | "Code", "Cause", "Investigations", "Causes recorded", "Approved loss", "Investigations list" | "Cause" (CODE · Name), "Investigations" (the link), "Causes recorded", "Approved loss (USD)" |
| Retired | warning badge | neutral badge |
| Drill | "Open investigations" | the count, with the exit glyph |
| Foot strip | — | "All investigations to date · Next: Cause portfolio →" |

## Page 23 — Cause portfolio (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Cause portfolio" | eyebrow "Asset reliability", title "Cause portfolio" |
| Filters | "Unit", "Group by", "Investigations opened" (labels above) | "All units" (search field), "Last 90 days", "Root causes" (labels for screen readers) |
| Card | "Loss, cause, action and outcome ⓘ (2)" | heading for screen readers; one help button "About loss, cause, action and outcome" |
| Cause | "Uncoded (no catalogue cause of this kind)"; code and name apart | "No root-cause code" (by kind); "CODE · Name"; Retired neutral |
| Drill | "All investigations of ME-INSPECTION-GAP", "See the investigations listed" | the count ("1 investigation"), with the exit glyph; status counts are links; "No list for investigations without a code: the newest are below" |
| Investigations | the newest always listed | "Newest investigations" (closed) |
| Actions | "2", "0 open · 0 overdue" (colour), "2 done · 0 cancelled" | "2 actions", "0 open · 2 done · 0 cancelled · 0 overdue"; badge "1 overdue" when there is one |
| Effectiveness | "0 effective", "0 not effective", "1 insufficient evidence · 1 pending" | "0 Effective · 0 Not effective", "1 Not enough evidence yet · 1 Not verified yet" |
| Claimed avoided | "None", "4,200.00 USD" | "No claim", "4,200.00" under "Claimed avoided (USD)" |
| Approved loss | "4,200.00 USD" | "4,200.00" under "Approved loss (USD)" |
| Realised difference | "0.01 recurrences (1 investigations)", "3600 s downtime" | "0.01 recurrences · 1 investigation", "1 h downtime · 1 investigation" (sign kept as "−") |
| Foot strip | — | "Investigations opened 15 Aug – 13 Nov 2026" |

## Page 26 — Work-order operations (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Work-order operations" | eyebrow "Asset reliability", title "Work-order operations" |
| Filter | label "Asset" over a select | unlabelled search field "Every asset" in the band "Operations scope" |
| Help | ⓘ "About work-order operations", ⓘ "About the CMMS import" | "?" "About this card: Operations", "About this card: Import the CMMS export" (dialogs "About work-order operations", "About the CMMS import") |
| Help words | "Rows upsert on work order + operation; …" | "A row replaces the stored operation with the same work-order and operation numbers, or adds it; …" |
| Help words | (none) | "One row per operation of the units you may see, oldest first, 20 per page." |
| Column | "Work order / operation" | "Work order" (numbers, then the operation's text) |
| Dates | "2026-10-17 08:10" | "17 Oct 08:10" |
| Waiting | "30 min — Seal kit from store" | "30 min · Seal kit from store" |
| Stop | "Open the stop" | "Open ↗" (named "Open the stop"); phone rows "Open the stop ↗" |
| Empty | "Import the CMMS export to record active repair time." for everyone | by reader and filter: "No operations linked to this stop." · "No operations on this asset." · writers "Import the CMMS export to record active repair time." · readers "No operations imported yet." |
| Empty (Repair tab, page 30) | "Import the CMMS export to record active repair time." | "No operations linked to this stop." |
| Import buttons | disabled, no reason | "Paste the rows first."; "Importing…" while it runs |
| Import refusal | "The server refused the import; nothing was stored" | "The import was refused; nothing was stored" |
| Refusal page | title only | eyebrow + title |

## Page 27 — Tasks (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Tasks header | "Tasks" + "New task" | eyebrow "Asset reliability", title "Tasks"; "New task" in the Task list card |
| Tasks filters | labels "Search", "Status", "Priority" above | unlabelled in the band ("Search tasks", "All statuses", "All priorities"); accessible names "Search tasks", "Status", "Priority" |
| Tasks cards | "Summary", "Tasks" | "Task counts", "Task list" |
| Tasks help | ⓘ "About the task counts" | "About this card: Task counts" → "About task counts"; "About this card: Task list" → "About the task list" |
| Tasks tiles | five, no drill | six (Cancelled), each "List ↓" ("List the open tasks" …) |
| Tasks priority | Critical red, High amber | neutral badges (page 18 R-1) |
| Tasks status | badge without glyph | badge with its glyph |
| Tasks due | "2026-11-12" + amber "Overdue" | "12 Nov" + badge "Overdue" |
| Tasks empty | "No task matches the filters." always | "No tasks in this plant yet." without filters |
| Task from a recommendation | "… Estimated cost: 1200" | no cost line |
| My work › Tasks | "2026-10-20", amber Overdue, no glyph | "20 Oct", Overdue badge, glyphs, stacked rows below 640 px |

## Page 28 — Task form (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Task form header | breadcrumb "Tasks › …", description, "Open the linked investigation", Mark complete, Delete task | eyebrow "Asset reliability" + title |
| Task form section | large "Details" | report card "Details" with "About this card: Details" → "About tasks" |
| Task form parts | — | "Task", "Assignment and status", "Linked record" |
| Task facts | "Assigned by … · created 2026-11-07" in the header | "Assigned by … · created 7 Nov 09:12" in the card head (+ " · completed …") |
| Task overdue | not shown | warning badge "Overdue" |
| Task link | "Linked to: Investigation" + header link | "Investigation ↗" / "Investigation action ↗" in "Linked record" |
| Task refusal | toast | inline alert: "The assignee is not an active member of this plant" / "Choose another person."; "The investigation is closed" / "Reopen it to add tasks, or remove the link." |
| Mark complete | always enabled | disabled with "Save or cancel your changes first." while edits are unsaved |
| Busy | spinner | "Creating…" / "Saving…" |
| Viewer on New task | enabled form | "Your role in this plant can view tasks but not create them." + "Back to tasks" |
| Read-only edit | no way back | "Read-only" hint and "Back to tasks" (or "Back to My work" / "Back to the investigation") |
| Task not found | "Back to Tasks" | "Back to tasks" |

## Screenshot-check fixes — pages 19A, 21, 23, 27 (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Bad actors band | line 1 "November 2026"; line 2 "By asset", "Top 5" | one line: "November 2026", "By asset", "Top 5" |
| Cause portfolio, Actions | "2 actions", "0 open · 2 done · 0 cancelled · 0 overdue" | "2 actions" (one line), "2 done"; "None" when there is no action; badge "1 overdue" unchanged |
| Cause portfolio, Effectiveness | "0 Effective · 0 Not effective · 1 Not enough evidence yet · 1 Not verified yet" | "1 Not enough evidence yet · 1 Not verified yet"; "None" when every verdict is zero |
| Cause portfolio, Realised difference | "0.01 recurrences · 1 investigation"; "−1 h 05 min downtime · 1 investigation" | "0.01 fewer recurrences than expected · 1 investigation"; "1 h 05 min more downtime than expected · 1 investigation"; "As expected" at zero (controller ruling F3b: the word carries the sign, no minus) |
| Cause portfolio help | — | "Zero counts are left out; “None” when every count is zero."; the realised difference is "the baseline’s expected count (or downtime), scaled to the verification window by its days, against what was observed"; "fewer" / "less" is better than the baseline, "more" is worse |
| Investigation foot strip | "opened 18 Oct · target 30 Nov · closed 18 Oct" | "Opened 18 Oct · target 30 Nov · closed 18 Oct" |
| Tasks, Linked to | "—" | "Not linked" |

## Page 19A — Investigation workspace, phase A (shell) (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb "RCA analysis ›" + case title as h1 | eyebrow "Asset reliability", title "Investigation" |
| Browser tab | "<case title> · <app>" | "<case title> · Investigation · <app>" |
| Band | (none) | selector "Investigation" (options "<title> · <status>"), Export PDF, Export ▾, "RCA analysis ↗" |
| Header meta → strip | "Triggered by: Stop from 2026-10-17 08:00" | "Triggered by Stop · 17 Oct 08:00 ↗" |
| Header meta → strip | "Approved loss 28.00 t / 4,200.00 USD" | "Approved loss 28.00 t · 4,200.00 USD" (link to the Outcome) |
| Priority | "High" badge (amber); null shown as "Medium" | "High priority" (neutral); "Priority not set" |
| Header meta → foot strip | "· opened 2026-10-18 · target 2026-11-30 · closed 2026-10-18" | "opened 18 Oct · target 30 Nov · closed 18 Oct" |
| Foot strip | (none) | "Next: Evidence →" … "Next: History →" |
| Under the tabs → strip | "Closed investigation — reopen to change · Go to workflow" | "Closed: read only · Go to workflow"; readers "Read only" (reason on hover and focus) |
| Event diagram legend | "High" (red) "High or critical severity" · "Low" "Other severities" | "Severity" (neutral) "Each event's severity in words: Low, Medium, High or Critical" |
| Card help | ⓘ "About <Card>" toggletip | "?" button "About this card: <Card>"; dialog "About <card>", part "What it shows" |

## Page 19B — Investigation workspace, phase B (Overview and definition) (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Progress | five rule hints under the steps | count facts ("Statement, charter, 2 team members", "4 evidence items", "Root cause written down", "2 actions, 2 done", "Approved 18 Oct" / "Not requested"); "Guide" badge; rules in the help |
| Progress stepper | Closed shown as "6" (current) | Closed ✓ (reached), still the current step |
| Workflow | "Status: Closed" line | (none; on the strip) |
| Workflow | "Maryam, 2026-10-18 18:11" | "Maryam · 18 Oct 18:11" |
| Workflow | "Not enough evidence yet (frozen when closure was requested)" as plain text | warning badge "Not enough evidence yet" + "(frozen when closure was requested)" |
| Workflow | disabled "Reopen the investigation" | + "Write a reason to reopen." beside it |
| Workflow | disabled "Accept the investigation and start monitoring" | + "Clear the blockers above first." |
| Workflow | disabled "Request closure" | + "Write the residual risk to request closure." |
| Workflow | disabled "Reject the closure" / "Back to …" | + "Write a reason to reject the closure." / "Write a reason to go back." |
| Workflow | (nothing for non-deciders on a closed case) | "Reopening needs an independent manager approver and a reason." |
| Workflow inputs | ⓘ "About Residual risk…", "About Reason…" | hint lines under the fields (same words) |
| Definition editor | one grid; ⓘ on Team charter and Root cause | parts "Investigation", "Problem and charter", "Root cause"; hints under the fields |
| Definition read view | Priority "Medium" for none; "2026-11-30" | "Not set"; "30 Nov" |
| Card helps | "About progress" / "About definition" / "About workflow" / "About team" (one part) | "About progress" (What it shows · How the steps are read · A guide, not the gate), "About the definition" (What it shows · Consequence class · Root cause · Team charter), "About the workflow" (What it shows · Moves · Effectiveness · Residual risk · Reason · Thresholds), "About the team" (What it shows · Locked team) |

## Page 19G — Investigation workspace, phase G (History) (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| History dates | "2026-10-19 18:44" | "19 Oct 18:44" |
| History "Changed:" | "RCA actions · RCA five why analyses · RCA knowledge base" | "Actions · 5-Why · Knowledge entry" |
| History "Changed:" | "Post action" | "Effectiveness result" |
| History help | "About history" (one part) | "About history": What it shows · How a change reads · Data repairs |

## Page 19C — Investigation workspace, phase C (Evidence) (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Evidence card head | "Evidence 4" | "Evidence" |
| Evidence search | label "Search evidence" above the field | no visible label; placeholder "Title, type, request or collector" |
| Type counts | "Time Series 1"; empty type counted under "Note" | "Time series 1"; "Not recorded n" when an item has no type |
| Evidence list Type | "Note" (empty) | "Not recorded" |
| Request status | "Pending" (no request), plain words | "No request"; badges "Pending" (warning) / "Done" (success) with glyph |
| Verified | "Yes" / "No" | "Verified" / "Not verified" |
| Evidence item Record | "Verified by Farid at 2026-10-18 18:00" / "Yes" / "No" | "Verified by Farid, 18 Oct 18:00" / "Verified" / "Not verified" |
| Evidence dates | "2026-10-18", "2026-10-17 10:30" | "18 Oct", "17 Oct 10:30" |
| Evidence form | "Due date" | "Request due" |
| Evidence form | ⓘ "Record which streams…", ⓘ "Photos, documents…" | part hints with the same words |
| Evidence form | — | "Who verified it and when are recorded on save." |
| Evidence form | disabled "Add evidence" | + "Enter a title." / "Files are still uploading." |
| Evidence help | ⓘ "About Evidence" | "?" → "About evidence"; item card "About this evidence item" |

## Page 19F — Investigation workspace, phase F (Links & outcome) (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Links column | "Evidence" | "Evidence package" |
| Links button | "Evidence" / "Hide evidence" | "Show package" / "Hide package" |
| Links open row | — | "Evidence package · Stop · 17 Oct 08:00", "Frozen when the link was made." |
| Links event row | "Stop from 2026-10-17 08:00" | "Stop · 17 Oct 08:00 ↗" |
| Links loss-line row | "Approved loss line" (no target) | "Availability loss · 28.00 t · 17 Oct 08:00–09:00" + "Cause stop ↗" / "No cause stop: a period line" |
| Links occurrence row | "Occurrence" | "Occurrence · 3 stops" + "First stop ↗" |
| Links Linked | "2026-10-18 13:35" | "18 Oct 13:35" |
| Add a link | heading inside the Links card | own card "Add a link", parts "What to link" · "Find it" |
| Link pickers | "2026-10-24 08:00", "2026-10-09" | "24 Oct 08:00", "9 Oct" |
| Outcome | "USD: 4,200.00 USD"; "USD: Not valued (…)" | "4,200.00 USD"; "Not valued in USD (…)" |
| Outcome | "1 approved line. Approved plan lines … periods." under the figure | "1 approved line."; the sentence in the help "Data basis" |
| Outcome realised | "Preventive…: 0.01 recurrences (expected 0.01, observed 0.00) · Not enough evidence yet" | "Preventive…: 0.01 fewer recurrences than expected (expected 0.01, observed 0.00)" + warning badge "Not enough evidence yet" |
| Outcome realised (downtime) | "…: 3,900.00 downtime (expected 7,200.00, observed 3,300.00)" | "…: 1 h 05 min less downtime than expected (expected 2 h, observed 55 min)" |
| Links / Outcome help | ⓘ toggletips | "?" → "About links" (What it shows · Targets · Evidence package · Links stay), "About the outcome" (What it shows · Data basis · Realized difference · Money) |
| Event page evidence package (page 20) | "USD: 4,200.00 USD" | "4,200.00 USD" |

## Page 19D1 — Investigation workspace, phase D1 (Analysis index and causes) (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Analysis methods link | "Case definition" | "Definition" |
| Logic tree tile | "Failure, modes, hypotheses and verified causes, with evidence." | "Causes by category, with their evidence; a person confirms each one." |
| Analysis methods | ⓘ "Use the methods… in the case definition…" | help "About analysis methods": What it shows · Which ones are needed · Hints |
| Causes | ⓘ (lock rule only inside it) | help "About causes"; neutral "Locked" badge, reason on hover and focus |
| Causes | "Evidence: A, B" (text); nothing without evidence | "Evidence: A, B" (links); "No supporting evidence linked" |
| Cause code | "Retired" (warning) | "Retired" (neutral) |
| Tool page | "All methods" in the card head; ⓘ = description | "‹ All methods" above the card; help "About <method>" |
| Tool save state | "Saved" + "Last saved 2026-10-18 17:59." beside the button | head: "Saved" + "Last saved 18 Oct 17:59" |
| FMEA rules | "Scored by the server with the RCA policy rules when saved." / "Scored by RPN (…); needs action from RPN 100 or severity 9." | "Scored with the RCA policy rules when saved: RPN (…); needs action from RPN 100 or severity 9." (in the FMEA help) |

## Page 19D2 — Investigation workspace, phase D2 (analysis tools) (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Tool dialogs | ⓘ beside the title | one line under the title |
| Logic-tree node dialog | ⓘ "A failure, mode, hypothesis or cause of the logic tree." | "A node of the logic tree: a cause or a condition, by category." |
| Fishbone dialog | "Add cause" + "Category: Machine (Equipment)" + ⓘ example | "Add cause · Machine (Equipment)"; the example as the Cause hint |
| Fishbone category head | count pill "1" | — |
| 5-Why | "Why steps" ⓘ + "3 of 5 guideline levels" (text) | parts Problem · Why steps (badge "3 of 5 guideline levels") · Root cause · Checklist (badge "Guide") |
| 5-Why | "Ask another why" disabled, no reason | + "Answer why 3 first." / "At most 20 levels." |
| Logic tree | red "Root cause" on an unticked cause; "2 root causes" | neutral "Cause (not verified)"; "2 cause nodes (1 confirmed)" |
| Fault tree | "Probability of the top event (saved tree, independent basic events): …" | "Top event probability: …" |
| FMEA | ⓘ "Scored by the server…"; "needs action" (red text); title "Computed by the server when saved" | rules in the help; "Needs action" (warning badge) |
| Event diagram / timeline | "2026-10-17 08:00" | "17 Oct 08:00" |

## Page 19E — Investigation workspace, phase E (Recommendations & actions) (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Recommendations head | "Recommendations 2 · 2 closed" | "Recommendations" |
| Recommendations head | "Open Task Management" | "Tasks ↗" |
| Recommendations filters | labels "Search recommendations", "Status", "Priority" | no visible labels; "Title or description", "All statuses", "All priorities" |
| Recommendations table | Priority "—"; Owner "—"; Due "—" / "2026-10-19" | "Not set"; "No owner"; "No due date" / "19 Oct" |
| Actions head | "Actions 2" | "Actions" |
| Action facts | Verifier "—", Verification method "—" | "Not named", "Not stated" |
| Action row (readers, closed) | disabled status select | status badge "Done" / "Open" … |
| Action row | "Task completed — record completion evidence to complete the action" (badge) | the same words as a warning note |
| Realized | "Realized: expected 0.01, observed 0.00, difference **0.01** (recurrences)" | "0.01 fewer recurrences than expected (expected 0.01, observed 0.00)" under "Realized" |
| Baseline (declared) | "declared before the server counted baselines" | "typed before baselines were counted from history" |
| Add action | ⓘ "The baseline is counted by the server from the same-mode history before the verification window." | hint "Counted from the same-mode history before the verification window." |
| Add action | disabled "Add action" | + "Enter the action's title." / the verifier message |
| Edit action | "Enter the action." | "Enter the action's title."; + "Change a field to save." |
| Baseline correction | ⓘ "A manager approver approves it before it counts…" | the same words as a field hint; + "Enter the corrected value." / "Write a reason of at least 10 characters." |
| Recommendation form | "Due date" | "Due"; + Estimated cost hint "No currency is recorded with it."; + "Enter a title." |
| Cancel record | "Cancelled by Farid at 2026-10-18 18:00" | "Cancelled by Farid at 18 Oct 18:00" |

## Page 20 — New investigation (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header (all paths) | Breadcrumb "RCA Analysis › New investigation", a description sentence, back link "RCA Analysis" / "Back to the stop" | Eyebrow "Asset reliability" + title; the sentences in "About new investigations" |
| Tab title | "New investigation" / "Investigate an event" | "Asset reliability · New investigation" / "Asset reliability · Investigate an event" |
| Event block title | "Stop being investigated" (every event) | Band "Stop being investigated", "Production loss being investigated", … (the event's kind) |
| Event time | "2026-10-17 08:00 → 2026-10-17 10:45" / "→ Ongoing" | "Stop · 17 Oct 08:00–10:45" / "Stop · 12 Nov 07:27 – ongoing" |
| Event facts | Unit / Asset / Time / Duration / Reason rows | "HDPE Extruder 1 · EXT1-Main · 2 h 45 min"; the reason only in the package's Cause |
| Duration, end known but no seconds | "—" | "Duration not recorded" |
| Band, package failed | (block absent) | "Not available" · "The event could not be loaded; see the evidence package." |
| Prefilled title | "Unit 100 · Stop · 2026-10-15 22:39" | "Unit 100 · Production loss · 15 Oct 2026 22:39" (kind; year kept) |
| Prefilled problem | "Stop on … from 2026-10-15 22:39 to …" | "<Kind> on … from 15 Oct 2026 22:39 to …" |
| Evidence package description | "Stored with the link: …" under the title | In "About the evidence package", word for word |
| Investigation description (event) | "Linking twice is harmless: an existing link is kept." | In "About new investigations", word for word |
| Mode radios | group named "Investigation" | Part "New or existing" |
| Link note | "Why this link (optional)" | Part "Link note (optional)", label "Why this link" |
| Form | — | Parts "Problem", "Scope", "Starting point (optional)", "Find the investigation" |
| Consequence class | Not on the form | "Consequence class", "Not classified" default, with the Overview's hint (Ask 1) |
| Similar past investigations | Collapsible section + inner h4 | Open card, title once (Ask 2) |
| Similar, empty | "No data · Nothing matches the current scope and filters." | "No similar past investigation found." |
| Similar row | Matches + "Record quality 80 / 100" | + lesson badge "Verified practice" / "Caution: not effective" / "Not verified" |
| Search, closed row | "title · Closed · High" (choosable) | "title · Closed · High — reopen it before linking" (disabled) |
| Same asset / Same reason disabled | (no reason) | "This event has no asset." / "This event is not coded." |
| Template, no active template | Hint under an enabled select | Same words as the disabled select's reason (and tooltip) |
| Primary while sending | Word unchanged, disabled | "Creating…" / "Linking…" |
| Trend window (also page 19 Links & outcome) | "2026-10-17 07:00 – 2026-10-17 11:45 (12 signals)" | "17 Oct 07:00–11:45 (12 signals)" |
| No access | Breadcrumb only | Band exit "RCA analysis ↗" / "Back to the event ↗" |

## Screenshot-check and close fixes — pages 19 and 20 (13 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Cause portfolio column, help and phone line; investigation Outcome | "Realised difference" (portfolio) / "Realized difference" (outcome) | "Realized difference" everywhere (US spelling, GLOSSARY) |
| Recommendations, Est. cost | "—" | "Not stated" |
| Recommendation form, Priority | an empty priority opened as "Medium" | "Not set" (first choice); a new recommendation starts at Medium |
| Definition editor, Priority | an empty priority opened as "Medium" | "Not set" until one is picked |
| Workflow card | "Farid, 2026-10-18 18:11" | "Farid, 18 Oct 18:11" |
| Evidence package (page 20 and "Show package") | "1 approved line. Approved plan lines of the latest approved revision of each period …" | "1 approved line."; the help adds "Its value follows the valuation rule in force when the periods were approved; draft and in-review figures are never included." |
| Page 20 event line | "Main drive and gearbox ·1 h" | "Main drive and gearbox · 1 h" |
| Workspace card helps, eyebrow | "Asset reliability" / "Investigation" / none | "Investigation" |

## Page 29 — Event Hub list (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Event Hub" + Export CSV, RCA trigger settings, New event | eyebrow "Daily operations", title "Event Hub" |
| Filters | labels "Window", "Ongoing or ended"; "Units: All", "Type: All", "Reason: All" | band: "All units", "Last 30 days", "All kinds", "All reasons", "Ongoing and ended" |
| More filters | "Event family: All", "Schedule: All", … "State: Ongoing, Ended" | "All event families", "All classes", "All assets", "All coding states", "Verified or not", "All investigation states", "Ongoing, Ended", "All origins", "All severities" |
| Window shift options | "2026-11-12 A · 2026-11-12 06:00" | "12 Nov · Shift A · 06:00" |
| Figure | "Downtime" + muted "Provisional"; "Incomplete data" box | "Window figures": "Total downtime" + badge "Provisional"; note "Total downtime is incomplete: only calculated periods are counted." |
| Declared count | "Production loss to code" | "Production loss days to code"; "Stops to code" on computed plants |
| Current stops | "Current stops (0)" / "Current stops (2)" | "Current stops: none open." / "Current stops" |
| Selection | "0 selected"; Merge tooltip "Select two or more events of the same unit to merge them." | nothing until a tick; "Tick events to merge or code them."; "Merge: tick two or more events of the same unit." (line and tooltip) |
| Column | "Type"; "Planned", "Actual", "Lost" | "Kind"; "Declared loss (t)" |
| Production-loss Duration | "2026-10-30" | "Production day" |
| Uncoded | "—", "Uncoded", "Not coded" | "Not coded" |
| Reason without code | "—" | "No reason" |
| Empty | "No event matches the filters in this window." always | "No events in this window." without filters |
| Read-only | "Events: read-only for your role" | "Read only" (reason on hover and focus) |
| RCA trigger settings | ghost button with settings icon | flat link "RCA trigger settings ↗" |

### Fix round 2 (14 Nov)

| Where | Was | Now |
|---|---|---|
| Event Hub list, 640–1279 px, table head | "Kind" … "States" (own column) | "Kind · states" (no States column) |
| Event Hub list, 640–1279 px, Kind cell | "Downtime / Unplanned · MQTT" | the same, then the state chips one per line ("Accounting: approved" / "View accounting ↗") |
| Event Hub list, 640–1279 px, declared head | "Declared loss (t)" on one line | the same words, may wrap onto two lines |

## Page 30 — Event page (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb + "Downtime · HDPE Extruder 1" + "Derived · revision 6" + five commands | eyebrow "Daily operations", title "Event" |
| Band | none | "Stop · 17 Oct 08:00–09:00" · "HDPE Extruder 1 · Main drive and gearbox · 1 h" · "View accounting ↗" · "Event Hub ↗" |
| Accounting links | "View accounting", "Open the day's accounting statement", "Open the period in the Accounting statement" | "View accounting ↗" once |
| Chips | "Ended · Coded · … · Verified by Shirin" | strip "Coded · Verified · Investigation completed · Accounting: approved" |
| Summary | "Summary"; "From State engine" ×3; "—" | card "Event"; "start, end and asset come from it"; "Not set", "Not recorded", "No description", "Not coded" |
| Declared | "Planned / Actual / Shortfall" | "Declared loss 25.00 t · planned 240.00 t · actual 215.00 t" |
| Retract | "Retract" (header) | "Retract this stop" / "Retract this event" (card foot) |
| Read only | (nothing) | "Read only" / "Replaced: read only" with reasons |
| Verification | "Coding: verified by Shirin, 2026-10-18 16:42" | "Coded by Omid, 17 Oct 08:20" · "Coding verified by Shirin, 18 Oct 16:42" |
| RCA | "Open the linked investigation"; "No data / Nothing matches the current scope and filters." | the investigation's title ↗; "No investigation linked."; "No similar past investigation found." |
| Attributed | "2026-10-17 · Shift A" "Approved" "revision 3"; "Availability: 28 t"; truncation text "(server limit)" | "17 Oct · Shift A" "Approved · revision 3"; "Availability 28.00 t"; "Not every period is listed: only the earliest periods are listed; this event touched more." |
| Tabs | "Values · History · Source conflicts (0) · Evidence · Repair · Duplicates & repeats · Periods" | "Values · Source conflicts · Evidence · History · Repair · Duplicates & repeats"; Periods card "Periods this event touches" |
| Values | "— —" rows; "Event kind", "Event type"; amber field text | "Not recorded: …" line; "Kind", "Event family"; badges "Changed by Omid", "Differs from the source" |
| Source conflicts | "Keep my value" / "Accept source"; "No review items." | "Keep the manual value" / "Accept the source value"; "In use: … · From the source: …"; "No source conflicts." |
| Evidence | "Show raw payload (for support)"; "(in the raw payload below)" | "Show the message as received (for support)"; "(in the message below)" |
| Repair | "Active repair ⓘ", "0 s", "3 active of 3", "Open in work-order operations" | "Active repair", "None recorded", "3 of 3 counted as active repair", "Work-order operations ↗" |
| Duplicates | "still open" | "Ongoing" |
| Foot | none | "Revision 6 · Next: Source conflicts →" |

### Fix round 2 (14 Nov)

| Where | Was | Now |
|---|---|---|
| Event page › Evidence › Source deliveries | "End 2026-10-17 09:00" listed before "Start 2026-10-17 08:00" | "Start 17 Oct 08:00", then "End 17 Oct 09:00", then the other facts |
| Event page › History › Coding history, an entry without a reason | "Coding 1 · — · Unplanned / Availability · by …" | "Coding 1 · Not coded · Unplanned / Availability · by …" |
| The same, an entry without a class or OEE component | "— / Availability" | "Availability" |

## Page 31 — Event form (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb, description "Times on the plant clock; the server validates …" | eyebrow "Daily operations" + title |
| Edit title | "… Stop from 2026-10-17 08:00" | "… Stop from 17 Oct 08:00" |
| Frame | bare grid, three framed fieldsets | report card "Details" with titled parts and "About this card: Details" |
| Source | banner "This stop comes from … Already overridden: …"; hint "From PI (Asset)" | badge "State engine", head line; "From PI" / "Already overridden · source PI" on the field |
| Duration | "Current duration (server): 1 h" | "Stored duration: 1 h" |
| Source interval | "… belong to the source and cannot be changed here. Correct them in the source system." | "… belong to the source; correct them in the source system." |
| Zone | "Plant time (Asia/Tehran)" under each time | "Plant clock (Asia/Tehran)" once |
| Empty choices | "— none —", "— default —" + hint, "Stops the unit" for empty | "— not coded —", "— from the reason code —", "— not stated (counts as stopping the unit) —" |
| Failure options | "GEARBOX — Gearbox", "… (pending)" twice | "GEARBOX · Gearbox" |
| Quantity | "Unit" | "Quantity unit" |
| Slowdown hint | "… The server attributes it within the computed performance loss." | "… It is attributed within the computed performance loss." |
| Notices | "The event changed on the server since you started …" | "This event changed since you started; saving asks you to review the differences." |
| Conflict | "the server now holds revision", "Server now", "Mine", "—" | "it is now at revision", "Stored now", "Yours", "Not stated" |
| Save, nothing changed | silent | "Nothing has changed, so there is nothing to save. A reason for the change is saved only with a change." |
| Leave | silent | "This event is not saved yet. …" / "Leave, keep the draft" |
| Verified stop | not shown | "Coding verified by …" / "Failure detail validated by …" |
| Impacted periods | "Impacted periods" heading, "2026-10-17 · Shift A" | part "Impacted periods", "17 Oct · Shift A", the approved / in-review note, "Choose the unit and the start …" |
| Split Remove | disabled, no reason; "7.500 t" | "A split needs at least two reasons."; "7.50 t" |
| Gate | no eyebrow, no way back | eyebrow "Daily operations", "Event Hub" |
| Foot | Discard · Keep draft and close (ghost) · Save | Save · Keep draft and close (outline) · Discard (far end) |

### Fix round 2 (14 Nov)

| Where | Was | Now |
|---|---|---|
| Event form, production loss, identity hint | "Planned − actual does not equal the shortfall. The server will flag this for review." | "Planned − actual does not equal the shortfall. The day’s accounting flags this for review." |

## Page 32 — RCA trigger policy (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Page 32 header | breadcrumb "Event Hub › RCA trigger settings", description "When a stop or failure calls for … Codes & rules." | eyebrow "Daily operations" + "RCA trigger settings"; the description moved to "About RCA triggers" |
| Page 32 scope | label "Applies to" + select | band select named "Applies to" by its options, "Event Hub ↗" |
| Page 32 layout | "In force now" · "New version" · collapsed "Version history" | views In force · New version · Version history + "Next: … →" |
| Page 32 triggers | "unplanned stops from 2 h · approved lost quantity from 1.0 % of the daily plan · 3 incidents … in 30 days · 8 h same-mode downtime in 90 days · no money limit" | rows: Long unplanned stop "An unplanned stop of 2 h or longer"; Large lost quantity "Approved lost quantity of one stop from 1.0 % of the unit’s daily plan"; Same failure repeating "3 incidents of the same asset and failure mode within 30 days"; Bad-actor trigger "8 h of same-mode unplanned downtime on one asset within 90 days"; High valued loss "Off" (money roles only) |
| Page 32 critical/safety | "assets with criticality critical: production thresholds × 0.50 · always triggers on Safety, Critical" | Critical assets "Criticality critical: the stop, quantity and bad-actor limits × 0.50"; Safety or critical consequence "Always, on an event marked Safety or Critical" |
| Page 32 off triggers | "no duration trigger", "no lost-quantity trigger", "no cumulative trigger", "no money limit" | "Off" |
| Page 32 inherited | "2 (plant-wide; this unit has no own version)" | badge "Plant-wide" + "Version 2 of the whole plant · this unit has no own version" |
| Page 32 version line | "Version" 2 · "In force since" 2026-10-18 19:48 | "Version 2 · in force since 18 Oct 19:48" |
| Page 32 rules | run-on Effectiveness / FMEA ("9 priority rules") / 5-Why / Methods sentences | rows "Baseline 90 days before the action · at least 600 run hours after · 50 % fewer … · a verdict needs 95 % state-data coverage · review after 90 days" + "Any repeat is not effective for: Major"; "RPN · an action from RPN 100 or severity 9+" + priority table; "5 levels as guidance, at least 1 · evidence on every level · not accepted alone: …"; methods table |
| Page 32 read-only | "Manager approvers change these settings; you can read them." | "… · Manager approvers change these settings." in the Triggers head |
| Page 32 form | section description "Takes effect immediately for new and running events; earlier recommendations stay as they were." | head line "A version for the whole plant. It applies from the moment you save, to new and running events; earlier recommendations stay as they were." (unit: "A version for <unit> only; the plant-wide version stays for the other units. …") |
| Page 32 bad-actor field | "Bad actor: same-mode downtime (hours)", "Summed small stops of one asset and mode; empty = off.", "Rolling window of the bad-actor sum." | "Bad-actor trigger: same-mode unplanned downtime (hours)", "Unplanned downtime of one asset and failure mode, summed back over the window from each stop; empty = off.", "The bad-actor trigger’s window, counted back from each stop." |
| Page 32 methods | "One group per line, methods separated by commas; … Type each method as its key: Logic tree = logic_tree, …"; "<Class>: method groups" textareas; "Accepting the investigation needs at least this many members." ×4 | part hint "Each group needs at least one of its methods. Accepting an investigation needs at least this many members; leave Critical’s fields empty to use the default."; "Group n" toggles by name, "Add a group", "Remove group", "A class needs at least one group." |
| Page 32 validation | two percent messages; Save disabled silently | per-field messages: "Enter a whole number of minutes, 0 or more", "Enter a whole number of 1 or more", "Enter a share above 0, up to 100 %", "Enter hours above 0 and whole days of 1 or more, or leave both empty", "Enter a factor above 0, up to 1", "Choose the money limit’s currency", "Enter an amount, or leave it empty", "Enter a whole number, 0 or more", "Enter a whole number from 1 to 10"; "Correct the marked fields first." |
| Page 32 saved | "Saved: the new version applies from now." | In force with "Version 3 saved; it applies from now." |
| Page 32 history | "2026-10-18 19:48", "—", one run-on Triggers sentence | "18 Oct 19:48", "Not stated", one line per trigger ("Long unplanned stop: 2 h"); a row opens "Version 1 · built-in default – 18 Oct 19:48" |
| Event Hub link | manager approvers only | every role in the plant (page 29 places it on its band) |
| Page 21 help, Bad-actor trigger | "it recommends an investigation and never opens one" | "it recommends an investigation, or opens a Draft one when the RCA trigger settings say so" |
| Page 21 help, Figures › Bad-actor trigger | "against the policy’s limit (halved for a critical asset)" | "against the policy’s limit (multiplied by the critical-asset factor of the RCA trigger settings for a critical asset)" |
| Page 21 trigger cell | "(critical asset: limit halved)" | "(critical-asset limit)" |
| Recommendations (pages 18, 30, event panel, dismiss dialog) | "Downtime adding up on one asset · RCA policy v2" | "Bad-actor trigger · RCA policy v2" |

### Fix round 2 (14 Nov)

| Where | Was | Now |
|---|---|---|
| RCA trigger settings › New version, last part | part title "Why this change" over the field "Why this change (optional)" | the field "Why this change (optional)" only; the part keeps its rule |
| RCA trigger settings › New version › Critical assets and money limit | "Thresholds of critical assets ×" | "Critical-asset threshold factor" |

## Page 33 — Plans list (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Plans" + "New plan" | eyebrow "Daily operations", title "Plans"; "New plan" in the Plan list card |
| Filters | labels "Unit", "Current version" above | unlabelled in the band ("All units", "All version states") |
| State filter | "Any state" … "Superseded" | "All version states"; no "Superseded" |
| Card | "Production plans" | "Plan list" (caption "Plans") |
| Columns | Version · State | Current version (+ "Version n in force") |
| Window | "2026-10-17 06:00 → 2026-10-18 06:00" | "17 Oct 06:00 – 18 Oct 06:00" |
| Empty | "No versioned plans match these filters." | "No plans in this plant yet." / "No plan matches these filters." |
| Order | oldest first | newest first |

## Page 34 — Plan page (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb, plan name, "HDPE Extruder 1 · version 1", "Period accounting" | eyebrow "Daily operations", title "Plan"; band: plan, unit, version, badge, "Period accounting ↗", "All plans ↗" |
| Version | "Header target: 672.00 t" | "Plan target 672.00 t" in a facts list |
| Version | "This version is approved: its periods are frozen. Changes need a new version." | in the help ("Approved and superseded versions never change…") |
| Products | "Product slices", "Active", "Slice target", "Header target" (cell), "Products run" | "Products", "Campaign", "Product target", "Plan target" (cell); "Products run" only when rows differ |
| Dates | "2026-10-17 06:00 (+03:30 Asia/Tehran)" | "17 Oct 06:00" |
| Periods | "Periods not generated yet — approval needs generated periods." | "Not generated yet: approval needs generated periods." |
| Preview | "Σ 672 t = header" (solid fill) | "Σ 672.00 t = plan target" (status badge) |
| Preview warning | "Shift outside every product slice" | "Shift outside every product’s campaign" |
| Approval | inline "Approval reason (optional)"; "The approved version becomes the plan of record for its periods." | the field in the dialog; "Version 2 becomes the plan of record for its periods. Version 1 is superseded. Reconciled periods in its window get a plan change proposal to review on their period page." |
| Approve disabled | tooltip only | visible "You authored this: …" / "Generate the periods first: approval needs them." |
| Edit draft (submitted) | enabled | disabled, "Submitted for approval: an approver returns it to draft before it changes." |
| Review | "Submitted for approval by Leila on 2026-10-16 11:20 (+03:30 …)." | "Submitted for approval by Leila · 16 Oct 11:20"; "Draft: not submitted yet." |
| History | "—"; "header 672" | "Not approved", "None", "Not stated"; "plan target 672.00"; "Open" / "Shown" |
| Generation | "waiting for the worker…" | "waiting to start…" |

## Page 35 — Plan form (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb, "Create new version · <plan>" / "Edit draft version 1 · <plan>", description "Saved as draft version 1. …" | eyebrow "Daily operations", "New version" / "Edit draft" / "New plan"; the read-only band names the plan |
| Fields | "Header target", "Window end (exclusive)", "Product of slice 1", "Weight (explicit-weight distribution)", "Slice target (replaces the header target)", "Campaign start of slice 1" | "Plan target", "Window end" + hint, "Product" under "Product 1", "Weight" + hint, "Product target" + hint, "Campaign start" + "Empty: the whole window." |
| Plan target hint | "Generated from schedule × planning rate" / "Quantity in the profile unit" | "Calculated from the schedule and the planning rate" / "Quantity in the product profile unit" |
| Basis option | "Quantity — header target distributed" | "Quantity — plan target distributed" |
| Distribution option | "Explicit slice weights" | "Explicit product weights" |
| Products | "Product slices", boxed, "Remove slice 1", "Add slice" | "Products", ruled, "Remove product 1" (+ reason), "Add product" |
| Manual | long paragraph; "Product slice"; "Slice 1" | "Exact shift starts on the published calendar; shifts not listed get zero."; "Product"; "Product 1 · HDPE grade A" |
| Copy | closed section, first 200 plans, "Only the most recent plans are listed." | first part, search over every plan; "Choose a plan to copy first." |
| Validation | "Add at least one product slice", "Choose a product slice", "A quantity plan needs a header target (or a target on every slice)" | "Add at least one product", "Choose a product", "A quantity plan needs a plan target (or a target on every product)" |
| Non-writers | enabled form | "Your role in this plant can view plans but not change them. Production engineers and manager approvers create and change plans." |
| Wrong address | editable form | notice with the right link |
| Edit | change reason opened empty | the stored reason (required on version 2+) |
| Buttons | disabled while saving | "Saving…" / "Creating…" |

## Page 36 — My work (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "My work" | eyebrow "Daily operations", title "My work" |
| Tabs | boxed segmented control | the shared tab row (links) |
| Periods cards | "Overdue (20)", "Due today (n)", "Later (n)" cards; ⓘ "About the queue" | one card; headings "Overdue" (badge), "Due today", "Later"; "?" "About this card: Periods waiting for you" |
| Periods table captions | "My reconciliation queue: <group>" | "Periods waiting for you: <group>" |
| Periods columns | To do · Period · Due · Status · Open | To do · Period · Due |
| Escalated row | "Escalated to you" + "Escalated to Manager (approver)" | "Escalated to Manager (approver)" |
| Period | "unit200 · 2026-10-13 · Morning" | "unit200 · 13 Oct · Morning" (link) |
| Due | "2026-10-14 14:30 (+00:00 UTC)"; "paused" | "14 Oct 14:30" ("Due 14 Oct 14:30" on a stacked row); "Waiting for data" badge only |
| Review row opens | Reconciliation | Review & close |
| Periods head | none | "Pending approvals ↗" |
| Periods help | ⓘ one sentence | "About periods waiting for you" (8 parts, "As of 13 Nov 10:42") |
| RCA actions | label "Status" in the card; "All RCA actions"; Owner column | band select; "All my RCA actions ↗"; no Owner |
| RCA actions help (My work and operator `/rca`) | parts What it shows · Status | + "Where a row leads" ("To its investigation’s Recommendations & actions."); eyebrow "My work" on My work |
| Tasks | "All my tasks" | "All my tasks ↗"; help "About my open tasks" |
| Empty lists | "No data for these dates · Try other dates or units" | "No open RCA actions." / "No done RCA actions." / "No open or in-progress task is assigned to you." |
| First tab | Periods for every analysis role | RCA actions for readers without a period role |
| Foot strip | none | "Next: RCA actions →" / "Next: Tasks →" |

## Page 37 — Month close (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Month close" + month navigation | eyebrow "Daily operations", title "Month close"; the month in the band |
| Steppers | "← Mehr 1405" left, "Azar 1405 →" right | month field, ‹ newer ("Newer month: …"), › older ("Older month: …") |
| Tabs | boxed tabs | the shared tab row of links |
| Overview cards | "Status and deadlines", "Sign-offs", count boxes, dashed note | "Prerequisites", "Close status", "Sign-offs", one help button each |
| Disabled reason | "Month not ended yet." (twice) | "The month ends 22 Nov 06:00." (once) |
| Days without a plan | information box on three tabs, "30 production days have no approved plan." | "Not in this close: 27 production days have no approved plan, so their periods are not counted above." on Overview; card "Days without an approved plan" on Days |
| Periods tile caption | (empty when no period counted) | "No period has an approved plan" (when days are left out and none counted) |
| Periods empty | "Every period of the month is approved." | the same when nothing is left out; else "No period of this month has an approved plan, so none is counted here." / "Every period with an approved plan is approved." |
| Days empty | "Every production day is certified (30)." | "Every production day is certified." / "No production day of this month has an approved plan, so none is counted here." / "Every production day with an approved plan is certified." |
| Periods | "Periods (3 not approved)", "All 3 shown.", "Open My work", Shift "—" | "Periods not approved", "The first 50 of 70 are listed." only when capped, "My work ↗", Shift "Day" |
| Proposals | "Proposals (0 open)", "—", "No plan link available" | "Open change proposals", "System proposal", "No approved plan covers this period · Plans ↗" |
| Exceptions workflow | "Not started", "In review (stale)" | "Not calculated", "In review (inputs changed)" |
| History | "History (2)", sentence list, "No month-close actions recorded." | table When · Step · By · Comment or reason, "No close step recorded for this month." |
| Sign-offs | "not yet"; two-sentence locked note | "Not yet"; "Locked: approved periods change only through a correction proposal, marked after close."; closing note "A correction can be proposed now; it is decided after the month is locked or reopened." |
| Materiality | "Above the materiality threshold: 12.500000 t adjusted (threshold 10 t)." | "Adjusted this month: 3.20 t" and "12.50 t adjusted, threshold 10.00 t" |
| Missing periods | "13 expected periods do not exist yet:" (closers only) | warning note "Expected periods missing: 13 expected periods do not exist yet:" (every reader) |
| Confirmations | — | Close quantities and Lock add "27 production days have no approved plan and are not part of this close." when days are left out |
| Dates | "2026-11-24", "2026-11-22 06:00" | "24 Nov", "22 Nov 06:00"; History "25 Oct 2026 11:30" |

### Fix round 2 (14 Nov)

| Where | Was | Now |
|---|---|---|
| Month close › Periods, card head | "My work ↗", underlined dark text | "My work ↗", the flat accent head link (words unchanged) |
| Month close › Days › Days without a plan or target, card head | "Plans ↗", underlined dark text | "Plans ↗", the flat accent head link (words unchanged) |
| Month close › Days › Days without a plan or target | all rows in a box that scrolls | 20 rows a page; past 20, the pager ("Rows per page", "Page 1 of 2") |

## Page 38 — Measurement uncertainty (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Measurement uncertainty" + "New budget" | eyebrow "Daily operations", title; "New budget" in the card head |
| Unit | label "Unit" over a select | the band's unit field, kept in the address |
| Card | "Uncertainty budgets ⓘ 1" | "Uncertainty budgets" with one help button |
| Tolerance | (not shown) | "Tolerance in force: absolute 1.000 t · from pellet_outlet · version 3 since 14 Oct 06:00" / "none (zero)" / "5 % · not from a budget · plant-wide version 2 since …"; badge "Adopted as tolerance" |
| State | "In force" (filled), "Approved" for an ended budget | status badges "Waiting for approval", "In force", "Approved, not yet in force", "Ended", "Rejected" |
| Result | "Combined standard uncertainty u_c", "Coverage factor k", "Expanded uncertainty U = k·u_c" | "Combined standard uncertainty (u_c)", "Coverage factor (k)", "Expanded uncertainty (U = k·u_c)" |
| Components | Component (kind) · \|c·u\| · Share of variance, "—" | Component · Kind · Standard uncertainty u (t) · Sensitivity c · Contribution \|c·u\| (t) · Share of variance, "Not available"; "Correlated: A and B, r = 0.50" |
| Evidence | "Calibration: … · <evidence> · review due 2027-02-10 02:30" | "Calibration: … · Further evidence: … · Review due 10 Feb 2027" |
| Decision | "Proposed by X · approved by Y: reason" | "Proposed by X · 13 Oct 09:10 · approved by Y · 13 Oct 11:02: reason" |
| Empty | "Its reconciliation tolerance stays at zero until a budget is approved and adopted." | "An approved budget becomes the unit's absolute tolerance only when someone adopts it." |
| Reject / Use as tolerance | disabled or missing without a reason | hidden when not yours to decide; disabled with "You authored this: another approver must approve it (separation of duties)." / "You wrote this budget: someone else adopts it as the tolerance." / "The review date has passed: review the budget before using it as the tolerance." |
| Adoption confirmation | — | "Note (optional)" |
| Form | "Unit"; legends "Components (standard uncertainty, one standard deviation, in t)", "Correlations (optional; components are independent unless stated)" | "Unit of measure"; parts Boundary · Components (hint "Standard uncertainty is one standard deviation, in t") · Correlations (optional) (hint "Components are independent unless stated") · Result · Evidence and dates; "A budget needs at least one component."; "Add a second component first." |
| Dates | "2026-10-13 02:30" | "13 Oct 02:30"; the year outside the current plant year |

### Fix round 2 (14 Nov)

| Where | Was | Now |
|---|---|---|
| Uncertainty budgets, card head, while the new budget form is open | "New budget" (enabled primary) | none until the form closes |
| New uncertainty budget › Components, from 640 px | no headings | heading row "Kind · Component · Standard uncertainty u (t) · Sensitivity c" |
| New uncertainty budget › Components, below 640 px | no labels | a label above each field, same words |
| Component field names (read by assistive tech) | "Name", "Standard uncertainty", "Sensitivity" | "Component", "Standard uncertainty u (t)", "Sensitivity c" |
| Component placeholders | "u", "c = 1" | none, "1" |
| Tolerance in force line | "version 1" (could break) | "version 1" with a no-break space |

## Page 39 — Dashboard (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Dashboard header | "Dashboard" + time period buttons | eyebrow "Overview", title "Dashboard"; the period in the band |
| Dashboard plan tiles | Shortfall · Explained loss · Unexplained | Below plan · Explained by causes · Not explained by a cause |
| Dashboard plan notes | "x % of shortfall", "above target" (red text) | "x % of below plan", "Above target" (danger badge) |
| Dashboard plan trend legend | Explained loss · Unexplained | Explained by causes · Not explained by a cause |
| Dashboard card links | "Details →", "All events →", "Investigations →", "All repeat causes" | "Reconciliation & data quality ↗", "Event Hub ↗", "RCA analysis ↗", "Repeat causes ↗" |
| Dashboard reliability chart | "MTBF and MTTR", "monthly · last 6 months", legend "MTTR" | "MTBF and mean active repair time (MTTR)", "Monthly · last 6 months", "Mean active repair time (MTTR)" |
| Dashboard reason groups | "Not categorised" | "Not coded" |
| Dashboard OEE on a declared plant | five tiles and a trend | "Not available: this plant declares its losses, so capacity figures are not computed" |
| Dashboard empty under approved only | "No downtime in this window." | "No approved period in this window yet." + "Totals are incomplete: …" |
| Dashboard Latest loss events | "2026-10-29 09:30" | "29 Oct 09:30" |
| Dashboard Most stopped assets | "—" (no downtime) | "No downtime recorded" |
| Dashboard organization note | "Showing X — organisation-wide figures are not available yet" | "Organization-wide figures are not available yet: showing X." |
| Dashboard Reconciliation | (none) | "n periods no approved plan covers are not counted · Plans ↗" |
| RCA analysis › Actions band | Unit · Status · Mine · Overdue | … · Overdue · Effectiveness pending |

### Fix round 2 (14 Nov)

| Where | Was | Now |
|---|---|---|
| Dashboard › Reconciliation, uncovered line | "41 periods no approved plan covers are not counted · Plans ↗" | "41 periods without an approved plan or declared target are not counted · Plans ↗" |
| Dashboard › About reconciliation › Which periods | "The periods an approved plan covers, and on a unit that declares its losses the periods its declared target covers: …" | "Periods with an approved plan or declared target (a declared target on a unit that declares its losses): the same periods My work and Month close count. …" |
| KPI tiles under Approved only when the periods are calculated drafts (Dashboard, Reports, Downtime pages) | "No calculated periods" / "Not available: no calculated periods" | "No approved period" / "Not available: no approved period" |
| Dashboard OEE and Downtime tiles, same case | "—" with "No calculated periods" under the row | "—", no line (the incomplete note says it) |
| Dashboard OEE trend and MTBF chart without an approved period | empty plot with legend | "No approved period in this window yet." |

## Page 40 — Reports (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Reports header | "Reports" | eyebrow "Overview", title "Reports" |
| Reports top bar | "Units: All", "Report type", "Report", "From", "To", "Revision" labels | the PLA band, unlabelled; report type and report on line 2 |
| Default report | OEE and downtime | Daily production |
| Operators | "No access · Your roles in this plant do not include Reports." | Shift handover; other reports: "Your roles in this plant include only the Shift handover." |
| Daily production sections | "Chosen days", "Production by product · chosen days" | "Chosen days · <dates>", "Production by product" |
| Production rows | "Actuals are incomplete for one product: …"; "—" plan; "Unknown product" | "Actuals incomplete" badge on the row; "No plan"; "Not recorded" |
| Coding table | "Still running" | "Ongoing" |
| Handover | "07:00 – running", "running", "No reason yet", "?", "—" unit / asset, red "Not coded", "Unknown author", "Showing the first 100 events; …" | "07:00 – ongoing", "Ongoing", "Not coded" (warning badge), "Not recorded", "No asset recorded", "Author not recorded", "The first 100 events of the shift; …" |
| Reliability | "MTTR (repair evidence)", "Mean time to restore", red "MTBF falling" | "Mean active repair time (MTTR)", "Mean time to restore production", warning "MTBF falling" |
| Chronic | red "Major", hover advice, "—" pattern | neutral badge, advice in the help, "Not classified" |
| Certification | plain badge, "not yet" | month-close status badge, "Not yet" |
| RCA actions | "Open cases", "Cases past target date", "Cases by age", "Cases by status" (raw keys), "Cases closed" | "Open investigations", "Investigations past target date", "Investigations by age", "Investigations by status" (RCA words), "Investigations closed", "No investigation closed on these dates" |
| Scorecard | "—" loss value | "Not valued" |
| OEE by day | "2026-10-17" | "17 Oct" |
| Capacity figures on a declared plant | shown | "Not available: this plant declares its losses, so capacity figures are not computed" (cards), "<columns> · Not available: …" (tables) |

| Where | Was | Now |
|---|---|---|
| Chronic vs sporadic | "Group by" label with "Reason" / "Asset" in the card | band select "By reason" / "By asset" |
| Shift handover | "Plant date" and "Shift" labels above the report | band fields, unlabelled (accessible names kept) |
| OEE by day | "No approved plan covers this period · Plans ↗" per row | "No approved plan covers this period" per row; "Plans ↗" once in the note ("… no approved plan covers some of these periods.") |
| Handover truncation | "The first 100 events of the shift; the Event Hub lists all of them." | "The first 100 events of the shift; Event Hub ↗ lists all of them." |
| Handover note form | "Note for the next shift" label, small "Add note" | part "Note for the next shift", field "Note" (hint "Up to 2,000 characters."), "Add note"; empty: "Write the note for the next shift." |
| Handover notes, non-writers | (nothing) | "Roles that record events add handover notes." |
| Handover notes | full plant date-time with zone, empty unit | "12 Nov 09:20", "Not recorded" unit |
| Transitions | full start date-time with zone, "?" grade, "—" unit, "Running", red "+1 h" | "17 Oct 11:30", "Not recorded", "Not recorded", "Ongoing", neutral "+1 h" |
| Prime yield | "2026-10-17", "Unknown product" | "17 Oct", "Not recorded" |
| Plan adherence | "Unknown product" | "Not recorded" |
| Restatements | "— · 2026-10-21 · A" | "Not recorded · 21 Oct · A" |
| Lot dispositions | "—" product, "(oldest since <full date-time with zone>)" | "Not recorded", "(oldest since 1 Nov 07:30)" |
| Chronic by asset | "Not coded" for a stop without an asset | "No asset recorded" |
| RCA statuses | plain words | status badges in the RCA tones |
| Scorecard | (no basis) | "Twelve months to <month>" |
| Every report card | ⓘ on six cards, nothing on the rest | one "About this card" help, eyebrow "Reports" |

### Fix round 2 (14 Nov)

| Where | Was | Now |
|---|---|---|
| Reports › Shift handover › Production by product, empty | "No data for these dates · Try other dates or units" | "No production recorded in this shift." |
| Reports › Shift handover › Events of the shift, empty | "No data for these dates · Try other dates or units" (twice) | "No events in this shift." (once) |
| Reports › Shift handover, shift line | "06:00 – 14:00 · crew Crew A" | "06:00 – 14:00 · Crew A" |
| Reports › Daily production › Production by product, Approved only with periods left out | "No production periods start on these dates." | "No approved period on these dates yet." |
| Reports › Daily production › Top 5 losses, same case | "No loss lines on these dates." | "No approved period on these dates yet." |
| Reports › Daily production › OEE note, Approved only | "Totals are incomplete: 0 % of periods calculated (180 periods missing)" | "Totals are incomplete: 0 % of periods approved (180 periods missing)" |
| Reports › Daily production › OEE tiles, calculated drafts | "No calculated periods" under the row | no line (the note says it) |
| Reports › Production by product figures | "1,152.0" | "1,152.00" |
| Reports › Production by product, absent quality | "—" (four cells); at 390 "Prime — · Wide spec — · Off-grade — · Prime yield —" | "Not recorded" (four cells); at 390 "Quality not recorded" |

## Page 41 — Pending approvals (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Pending approvals" | eyebrow "Overview", title "Pending approvals" |
| Filters | label "Workflow" + select; checkbox; Refresh; "Period preparation & escalations" | band: select "All my approval roles", switch "Only what I can decide", Refresh / "Refreshing…"; "My work ↗" |
| Default | all records | "Only what I can decide" on (`?decidable=0` off) |
| Groups | one card per group, "Restatement posting (5)" | one card; h3 "Restatement posting" + "Awaiting posting" badge |
| State | grey badge per row; "Stale" | once per group, or a column when mixed; "In review (inputs changed)" |
| Row actions | "Review & decide" / "View", filled quick decisions, "Open workspace" | title link; outline quick decisions; "Profile ↗", "Review & close ↗", "Period history ↗", "Event ↗", "Plant flow ↗", … |
| Created | "2026-10-18 19:39" | "18 Oct 19:39" |
| Headline | "15.00 t → 56.0667 t"; "(+03:30 Asia/Tehran)"; "—" | "15.00 t → 56.07 t"; no zone; "Not set" |
| Empty (switch off) | "There are no matching records in your approval scope. Try another workflow or check your plant selection and assigned roles in User management." | "No record waits in your approval roles in this plant." / "No exchange rates wait in your approval roles." |
| Dialog | "<workflow> · <unit> · <state> · version n"; raw summary; "Current record details"; "This record changed. Close this dialog and refresh the inbox before deciding."; "Open full workspace" | "<workflow> · <unit> · Version n"; What changes; "This record changed since the list loaded. Refresh before deciding." + Refresh |
| Dialog, disabled Confirm | (no reason) | "Enter a reason to reject.", "Refresh the record first.", "Reading the record…", "Read the record again first." |
| Plan approve reason | "Reason (optional)" | "Approval reason (optional)" |

### Fix round 2 (14 Nov)

| Where | Was | Now |
|---|---|---|
| Pending approvals › RCA closure row, second line | "Case Demo: Cutter knife breakage on the Underwater Pelletizer (fix not effective)" | "Closure requested by Viktor Petrov"; no line without a requester |
| Approval detail › What changes (RCA closure), title field | "Case" | "Investigation" |

## Page 42 — Approval detail (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb; h1 "alternate route"; "Plant flow route waiting for your decision"; "Open in workspace" | eyebrow "Overview"; h1 "Alternate route" |
| Band | none | "Plant flow route" · Version 1 · unit100 · Draft; "Plant flow ↗", "Pending approvals ↗" |
| What changes | "What needs your approval" + description; "This record has no approved predecessor: everything below is new and needs your approval."; "1 field differ from the approved version." | "What changes"; "New record: no approved version before it, so every field needs your approval."; "Against the approved version: 1 field changes." |
| Changed row | tinted row, outline "Changed" | neutral "Changed" badge, no tint |
| Absent value | "—" | "Not set" |
| Times | "2026-11-26 02:30 (+00:00 UTC)" | "26 Nov 02:30" |
| Your decision | "You can decide here: Approve, Retire."; "Separation of duties: a different approver must decide a request you made. The server checks every rule again when you decide."; "You are acting as SuperAdmin: …" | "Requested by … · created … · decided by …"; "A request is never decided by the person who made it."; "You requested this. As SuperAdmin you may decide it; the record will show “Self-approved (SuperAdmin)”." |
| Refusal | "Approve is not available to you: …" per action | "Approve and Reject are not open to you: …"; "You can still retire your draft." |
| Request | Workflow · Record · State · Unit · Requested by · Submitted · Approval roles · Summary | the band and the decision card; the summary only where it is words ("Trigger: Correction proposed", "Suggested because both from the same source", "Inputs changed after submission: loss event changed") |
| Record content | collapsible raw dump | gone (Ask 42.2) |
| Dialog stale line | "This record changed. Close this dialog and refresh the inbox before deciding." | "This record changed since you opened it. Refresh before deciding." + Refresh |
| Plan approval reason | "Reason (optional)" | "Approval reason (optional)" (+ "Replaces the change reason in the history." while the version keeps no approval reason) |
| No longer pending | empty state + "Back to Pending approvals" | framed notice + the record's own page when known + "Pending approvals ↗" |
| Decided record | (404, "No longer pending") | band outcome ("Approved", "Rejected", "Returned to author", "Retired", "Posted", …) + "Decision" card: Decided by "name · time", Reason / "Not stated", "Self-approved (SuperAdmin)", Requested by |

### Fix round 2 (14 Nov)

| Where | Was | Now |
|---|---|---|
| Approval detail › Your decision, request line (pending) | "Requested by Charlotte Evans · created 12 Nov 07:54 · decided by Manager (approver)" | "Requested by Charlotte Evans · created 12 Nov 07:54 · to be decided by Manager (approver)" |
| Approval detail › request line (decided record) | (the roles) | "… · decided by <the person>" |
| Approval detail › What changes, table head | "Field · Pending" (small, sentence case) | "FIELD · PENDING" (shared head) |
| Approval detail and Pending approvals › stored words | "Route role alternate" | "Route role Alternate" |

## Fix round — Daily operations pages 29–38 (14 Nov 2026)

### Page 29

| Where | Was | Now |
|---|---|---|
| Event Hub and stop lists, table head | "Start ↓", "Duration ↕" (sentence case) | "START ↓", "DURATION ↕" (case only; accessible names unchanged) |
| Event Hub, 640–1279 px, Kind cell | "Production loss" / "External", with a Source column "MQTT" | "Production loss" / "External · MQTT", no Source column |
| Event Hub, 640–1279 px, Declared loss (t) | "Planned 240.00 · Actual 215.00" on one line | "Planned 240.00" over "Actual 215.00" |
| Window figures badge | warning triangle + "Provisional" | pending (dashed circle) glyph + "Provisional" |

### Page 30

| Where | Was | Now |
|---|---|---|
| Coding verification, HDPE-TRAIN gearbox stop | "Coded by Maryam, 18 Oct 18:11" | "Coded by Omid, 18 Oct 16:22" (same words, the right person and time) |
| Values at 390 | badges beside the field name; "From the source" out of view ("FR…") | badges under the field name; "From the source" in view (may wrap) |
| Attributed losses status | warning triangle + "Provisional · revision 1" | pending glyph + "Provisional · revision 1" |
| Investigation › Similar past investigations, empty | empty-state block (icon, larger semibold "No similar past investigation found.") | one muted line "No similar past investigation found." |

### Page 31

| Where | Was | Now |
|---|---|---|
| Failure detail hint (edit, source event) | "Already overridden · source State engine" | "Already overridden · source State engine (Failure mode)" |
| Quantity hint (source output event, overridden) | "Already overridden · source PI" | "Already overridden · source PI (Quantity, Quantity unit)" |
| Time part, source interval | "Stored duration: 1 h" (a sentence under the rows) | row "Stored duration" · "1 h" |
| Failure detail while the dictionary loads | free text ("e.g. mechanical seal", "e.g. wear" …) | disabled selects "— not known yet —" + "Loading the failure dictionary…" |
| Failure detail when the dictionary fails | free text | "Could not load" with Retry (the shared error words) |
| Edit title | "… Stop from 17 Oct 08:00" (could break inside the date) | the same words, with non-breaking spaces inside the date |

### Page 32

| Where | Was | Now |
|---|---|---|
| RCA trigger settings › In force › Investigation rules › Methods by consequence, stacked row (below 640 px) | Minor · team 0 | Minor · minimum team 0 |

### Page 34

| Where | Was | Now |
|---|---|---|
| Plan page › band, beside the version select | "Approved" badge | (removed; the select says "Approved (current)" and the Version card's head keeps the badge) |
| Plan page › band summary below 640 px | … · Version 1 (plain space, could break as "Version / 1") | … · Version 1 (no-break space) |

### Page 35

| Where | Was | Now |
|---|---|---|
| Plan form › last part title | Change reason (part title) over the field "Change reason" | (part title removed; the field label "Change reason" stays) |
| New version › "Plan" part | "Plan" part with the disabled "Unit" select and the hint "A new version keeps the unit of the plan" | (removed; the band names the unit) |
| Plan form › Products › product head | "A plan needs at least one product." then "Remove product 1" | "Remove product 1" then "A plan needs at least one product." |

### Page 36

| Where | Was | Now |
|---|---|---|
| My work, Periods row whose unit has no plan | "No approved plan covers this period · Plans ↗" | "This unit has no plan to open the period from · Plans ↗" |
| Periods help, Which periods | "… in your units, covered by an approved plan; a period no plan covers waits for one. …" | "… in your units, covered by an approved plan or declared target; a period with neither waits for one. …" |
| Periods help, Where a row leads | (two targets only) | + "A period opens under its unit’s plan; “This unit has no plan to open the period from” leads to Plans instead." |
| To do, an escalation past the reader's role (sara) | "Escalated to Manager (approver)" | "Escalated to you" (Due: "Escalated to Manager (approver)") |
| Periods help, term "Escalated to …" | "Late enough to reach the role named, or rejected three times. You hold that role, so the period is yours to move." | "Late enough to reach the role named, which you hold, so the period is yours to move." |
| Periods help, new term "Escalated to you" | — | "Rejected three times, or late enough to pass your role: Due names the role it reached, and the period is still yours to move." |
| Tab row, readers without a period role | Periods · RCA actions · Tasks | RCA actions · Periods · Tasks |
| Foot strip on RCA actions, same readers | "Next: Tasks →" | "Next: Periods →" (Periods: "Next: Tasks →") |

### Page 37

| Where | Was | Now |
|---|---|---|
| Overview note | "Not in this close: 27 production days have no approved plan, so their periods are not counted above. Days ↗ · Plans ↗" | "Not in this close: 27 production days have no approved plan or declared target, so their periods are not counted above. Days ↗ · Plans ↗" |
| Periods tile caption (none counted) | "No period has an approved plan" | "No period has an approved plan or declared target" |
| Periods empty, none counted | "No period of this month has an approved plan, so none is counted here." | "No period of this month has an approved plan or declared target, so none is counted here." |
| Periods empty, all approved | "Every period with an approved plan is approved." | "Every period with an approved plan or declared target is approved." |
| Days empty, none counted | "No production day of this month has an approved plan, so none is counted here." | "No production day of this month has an approved plan or declared target, so none is counted here." |
| Days empty, all certified | "Every production day with an approved plan is certified." | "Every production day with an approved plan or declared target is certified." |
| Days card title, table caption, in-page link | "Days without an approved plan" | "Days without a plan or target" |
| Days card help title | "About days without an approved plan" | "About days without a plan or target" |
| Days card help, What it shows | "The month’s production days whose periods and scheduled shifts no approved plan covers. …" | "The month’s production days whose periods and scheduled shifts have no approved plan or declared target. …" |
| Close quantities and Lock confirmations | "27 production days have no approved plan and are not part of this close." | "27 production days have no approved plan or declared target and are not part of this close." |
| Periods / Proposals row whose unit has no plan (37.2) | "No approved plan covers this period · Plans ↗" | "This unit has no plan to open the period from · Plans ↗" |
| Periods help, Period column | "“Open period” opens its page; “No approved plan covers this period · Plans” when no plan links it" | "“Open period” opens its page; “This unit has no plan to open the period from · Plans” when its unit has no plan" |
| Refusal (omid) | "Month close" / "No access" | "Daily operations" eyebrow above "Month close" / "No access" |

### Page 38

| Where | Was | Now |
|---|---|---|
| Components table headings (uppercase header) | "STANDARD UNCERTAINTY U (T)", "SENSITIVITY C", "CONTRIBUTION \|C·U\| (T)" | "STANDARD UNCERTAINTY u (t)", "SENSITIVITY c", "CONTRIBUTION \|c·u\| (t)" (screen readers: "Standard uncertainty u (t)", "Sensitivity c", "Contribution \|c·u\| (t)") |
| Tolerance line, the plant's default version | "none (zero) · plant-wide version 1 since 1 Jan 1970 03:30" | "none (zero) · plant-wide version 1" |
| "Use as tolerance…" on the adopted budget | enabled, no reason | disabled; beside it "This budget is already the unit's tolerance." |
| Refusal (omid) | "Measurement uncertainty" / "No access" | "Daily operations" eyebrow above "Measurement uncertainty" / "No access" |

## Page 43 — Setup guide (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Guide header | h1 + ⓘ, no eyebrow | eyebrow "Configuration" + "Equipment setup guide" |
| Unit selector | label "Production unit (optional)", first option "No unit selected" | unlabelled (named "Production unit"), first option "No unit chosen" |
| Guide toolbar | "Expand all" / "Collapse all" | — (one phase per view) |
| Phase headings | "Phase n: <title>" | view row "<title>" |
| Foot strip | — | "Next: <phase> →" |
| Step link | "Go to <page> ›" (primary) | "<page> ↗" (outline; accessible name "Go to <page>") |
| Disabled step | "Your role cannot open this page; ask a permitted user to do this step." | "Your role cannot open this page." (the rest in the help) |
| Optional tag | bordered "Optional" | neutral badge "Optional" |
| Step check | "Check:" | "Check:" (bold, primary text colour) |
| Step 11 | "Measurement source keys equal payload signal" | "Measurement source keys equal the signal named in the message" |
| Step 15 | "Broker CONNACK and a valid pasted packet do not prove …" | "A broker connection and a valid pasted packet do not prove …" |
| Step 18 | "A completed backend calculation …" | "A completed calculation …" |
| Step 18 | "SuperAdmin may perform all roles personally" | "A super administrator may perform every role personally" |
| Step badge name | "Automatic check status" | "Readiness check" |
| Readiness card title | "Automatic readiness checks" | "Readiness checks" |
| Readiness card | "Open Pending approvals" (every role) | band end "Pending approvals ↗" (roles that reach it) |
| Product select | label "Product grade", "Choose a product to check rates and output" | unlabelled (named "Product grade"), "Choose a product grade" |
| Window | "Readiness window (whole production days, maximum 31)" | "Window" (screen readers), dates shown |
| Window error | alert "Select an ordered window of at most 31 days." | under the field "Choose an ordered window of at most 31 whole days." |
| Refresh disabled | no reason | "Choose a valid window first." |
| Readiness line | "Passed n · Missing n · Needs attention n · Not checked n · Optional n" | non-zero parts only, "Missing n · Needs attention n · Not checked n · Passed n · Optional n" |
| Readiness time | "Last checked: <long date and time>" | "As of 14 Nov 10:42" |
| Check list | disclosure "Readiness checks and next actions" | always open, no title |
| Coverage | "Coverage: 98.5 %" | "Coverage 98.5 %" |
| Check link | "Go to <page>" | "<page> ↗" (accessible name "Go to <page>") |
| `/master-data` | "Master data" overview page | redirect to the guide; card "Plant records", tiles with "List ↗" |
| Help titles | — | "About the setup steps", "About readiness checks", "About plant records" |
| Steps help (connection) | — | "The plant feed is published to the broker by the data engineering team. Traverse Forge subscribes to it and does not publish to the broker." |

## Page 44 — Organizations & plants (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | h1 "Organizations & plants" | eyebrow "Configuration" + "Organizations & plants" |
| Card heads | ⓘ "Companies that own plants." / `PLANTS_INFO` / sites ⓘ | one help each: "About organizations", "About plants", "About sites" |
| Plants help | "managed in Setup › Plant & equipment; people in Users" | "managed under Configuration › Plant & equipment; people under Administration › User management" |
| Plants help | — | "Settings of the selected plant: Plant settings ↗" |
| Sites help | — | "Time zone and day start are set when the site is added; afterwards only the name changes. To change them, add a new site and move the units to it." |
| Sites card | count "1" | — |
| Plants table | "—" (no organization name) | "Not recorded" |
| Phone rows | — | "Asia/Tehran · Gregorian · Week starts Saturday"; "Asia/Tehran · Day starts 06:00 · 2 units" |
| Site dialog | title ⓘ "Leave time zone and day start empty to use the plant's." | description line, same words |
| Site dialog | title ⓘ "Units on this site keep it; only the name changes." | description line, same words |
| Site dialog, Day start | ⓘ "When the production day starts (HH:MM), e.g. 06:00." | hint, same words |
| Site dialog, busy | "Add site" / "Rename site" with a spinner | "Adding…" / "Renaming…" with a spinner |
| Add plant, week | "Automatic (Saturday for Asia/Tehran, otherwise Monday)"; hint "Weekly trends and reports group the days from it; it can be changed later in Plant settings." | "Automatic"; hint "Automatic: Saturday for Asia/Tehran, otherwise Monday. Weekly trends and reports group the days from it; it can be changed later in Plant settings." |
| Add plant | section "Details" | card "Details" with parts "Plant" and "Reporting week" |
| Forms | "Back to Organizations & plants" + breadcrumb | — (eyebrow "Configuration") |
| Edit code | grey read-only input | monospace text, hint kept |
| Form help | — | "About plants" / "About organizations" (fields; after saving on the create forms) |

## Page 45 — Units list (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb "Plant & equipment › Production units" + "Add unit" | eyebrow "Configuration" + "Production units" |
| Card | "Units" | "Unit list" (with "Add unit" and "About this card: Unit list") |
| Filters | labels "Search", "Status", "Sort" over the controls | unlabelled (screen-reader names kept) in the band "Units scope" |
| Status options | "Active", "Retired", "Active and retired" | "Active units", "Retired units", "Active and retired units" |
| Unit of measure, empty | "—" | "Not set" |
| Description, empty | "—" | "No description" |
| Site | — | column "Site", "HDPE plant (default)" (several sites only); phone "Site: North yard" |
| Empty texts | "This plant has no units with this status yet." | "No units in this plant yet." / "No retired units." (search text unchanged) |
| Foot | — | "Next: Assets →" |
| Help | — | "About production units" |

## Page 46 — Unit page and form (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Unit page header | breadcrumb + "Back to Production units" + h1 "HDPE Extruder 1" + badge + "Retire unit" | eyebrow "Configuration" + "Production unit"; band with the selector, badge, "Retire unit", "Production units ↗" |
| Browser tab | "HDPE Extruder 1 · <app>" | "HDPE Extruder 1 · Production unit · <app>" |
| Refusal | "do not include HDPE Extruder 1." | "do not include Production unit." |
| Edit form | "Plant: Marun › HDPE plant" | — |
| New unit, Plant | ⓘ "The record is created in this plant, the one selected in the header." | hint "The unit is created in this plant, the one selected in the header." |
| Code (edit) | "Unique in this plant, e.g. EXT-LINE-3." | "Unique in this plant, e.g. EXT-LINE-3. Rate import files name the unit by this code." |
| Site | ⓘ "The site sets the unit's time zone and production day start. Sites are managed under Setup › Organizations & plants." | hint "Asia/Tehran · production day starts 06:00"; the sentence in the help with "Configuration › Organizations & plants" |
| Legacy values | ⓘ "Kept from the previous version; calculations do not use them. Rates and ideal times come from production profiles." | hint inside "Calculations do not use them; rates and ideal times come from production profiles." (the full sentence in the help) |
| Save while busy | "Save changes" / "Create" | "Saving…" / "Creating…" |
| Assets card | "—" (type, criticality) | "Not set"; criticality as a neutral badge |
| Custom attributes | folded section, value "—" | framed card, "Not set", help "About custom attributes" |
| Data source mappings | folded, ⓘ "… A SuperAdmin edits the rules in the integration console.", "Open integration console" | framed, help "… A super administrator edits the rules on the Connectivity page.", "Connectivity ↗" |
| Both empty | two closed sections | "No custom attributes are defined for units, and no data source rule points at this unit." (+ "Connectivity ↗") |
| Helps | — | "About production units", "About the assets of this unit", "About custom attributes", "About data source mappings" |

## Page 47 — Assets and standby equipment (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header (5 routes) | breadcrumb "Plant & equipment › Assets" / "Production rules › Standby equipment" | eyebrow "Configuration" + title |
| Asset page | h1 = asset name, "Back to Assets" | h1 "Asset", the name in the band field, "Assets ↗" at the band's end |
| Asset browser tab | "Configuration · Main drive and gearbox" style | "EXT1-Main — Main drive and gearbox · Asset" |
| List filters | labels "Unit", "Search", "Status", "Sort" | unlabelled band controls |
| Empty type / criticality | "—" | "Not set" ("Criticality not set" on phones) |
| Criticality choices | High · Medium · Low (new: Medium) | Critical · High · Medium · Low (new: Not set) |
| Plant on an existing record | "Plant: Marun › HDPE plant" | field "Plant" reading "Marun › HDPE plant" |
| Mappings link | "Open integration console" | "Connectivity ↗" |
| Mappings help | ⓘ "… A SuperAdmin edits the rules in the integration console." | help "… An administrator edits the rules on Connectivity." |
| Mapping state | "Active" secondary badge | "Active" info badge with glyph |
| Standby | three cards and a window row | Registrations · Measures views; the window in the band |
| MTBF without failure | "No failures — exposure 50 hours" | "No failures in the window" + Running time column |
| Standby dates | "2026-10-12 06:30" | "12 Oct 06:30" |
| Running log entry end | "—" | "Still running" |
| Log reference absent | "—" | "Not recorded" |
| Log Stop column | (none) | "Open ↗" / "Not linked" |
| Retire (standby) | "Retire" | "Retire" named "Retire standby duty of <asset>" |
| Register label | "Standby from (empty = now)" | "Standby from", hint "Leave empty to start now." |
| Register (disabled) | no reason | "Choose an asset first."; "Registering…" while it runs |
| Import page | "Back to Standby equipment" | eyebrow; Cancel returns |

## Page 48 — Plant structure (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb "Plant & equipment › …" | eyebrow "Configuration" |
| Hierarchy search | "Search" label, placeholder "Search units and assets…" | unlabelled, "Search units and assets" |
| Hierarchy rows | "Open" button | the name is the link |
| Hierarchy errors | "Could not load the units. Try again" / "The search could not be completed. Try again." | "The units could not be loaded." / "The search could not be completed." + Retry |
| Effective | "26 Nov 02:30 → open-ended" | "From 26 Nov 02:30" |
| Usable / draw on a buffered route without a value | "—" | "Not set" (direct routes: empty) |
| Retired route | badge + "Retired — kept as history" | badge only |
| Draft route (approver) | Approve + "Supersede the approved predecessor" + Retire | "Review and decide ↗" |
| Level source | "manual" | "Manual" |
| Level buffer | "unit100 → unit200" | "Demo: segregated off-grade silo S-120 · unit100 → unit200" |
| Add route | ⓘ "A draft route; another user approves it …" | line "Saved as a draft: a manager approver other than you approves it before stops propagate along it." |
| Add route / Record level (busy) | "Add draft route" / "Record level" | "Adding…" / "Recording…" |

## Page 49 — Products (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb, "Products" | eyebrow "Configuration", "Products" |
| Product page | h1 = product name, "Back to Products" | h1 "Product", the name in the band field, "Products ↗" |
| Unit of measure (empty) | "—" | "Not set" |
| Available to (product page) | text line "Available to: …" with ⓘ | band badge |
| Organization product | "Plant: Marun › HDPE plant", ⓘ "Changes apply to every plant of the organization." | "Organization: Marun (all plants)", line "Changes apply to every plant of Marun." |
| Standard cost (unconfirmed) | editable, also on Create | read-only, folded under "Legacy values"; not on Create |
| Create: Available to | preselected "All plants of the organization" | none; "Choose who can use the product." |
| List filters | labels "Search", "Status", "Sort" | unlabelled band controls |

## Page 50 — Codes & failures (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | breadcrumb "Codes & failures › Codes & rules", "New code" | eyebrow "Configuration", title; "New code" in the library card |
| Filters | "Library", "Search", "Show retired" labelled | band: "Reason codes", "Search codes", "Show retired" switch |
| Rules card | "Rules" + ⓘ; Draft waiting column | "Rule list" + help; "Draft waiting" badge in State |
| Rule kinds | "Default coding", "Status derivation", "RCA recommendation", "Validation" | "Coding default", "Status label (display)", "RCA trigger hint", "Validation flag" |
| Rule kinds nothing applies | — | "Not applied yet" |
| Classes | "Unknown", "Idle (not counted)", "Not an OEE loss" | "Not classified", "Idle", "No OEE impact" |
| Code page | h1 "ELEC-TRIP — Electrical trip", description line, header actions | title "Reason code", code band, "New sub-code" in the Details card, "Retire code…" at its foot |
| Valuation | "Valued: 2 valuation rate versions", "Cost on code: 120/h (no valuation rate)", grey "Not valued" | "Valued by 2 valuation rate versions", "Cost on the code only: 120.00 per hour (no valuation rate)", warning "Not valued" |
| Effect card | collapsed; "… in your scope …" | open; "… in your units …" + "Open these events ↗" |
| Rule page | h1 = rule name; "Activate draft…", "Retire…" in the header | title "Rule", rule band; "Activate draft…" in the card head; "Retire rule…" at its foot |
| Restore | "Roll back to this version…" | "Restore…" with "Why (optional)" |
| Rule versions | Reason "—" | "Not stated"; "Drafted by · Activated by" |
| Validation | "Checking with the server…", "Valid: 3 of at most 20 conditions.", "Not valid yet — see the marked rows." | "Checking…", "Valid · 3 of at most 20 conditions", "Not valid yet: see the marked rows" |
| Asset value | "record id" | asset picked by name |
| Dates | "2026-10-17", "2026-10-12 06:30 – ongoing" | "17 Oct", "Since 12 Oct 06:30" |
| Dictionary | "—" | "Not applicable" / "Not set" |
| Entry form | "Pending / unknown choice" | "Pending (failure not known yet)"; "Enter the code and the name first." |
| Import refusal | "Only master-data administrators import the failure dictionary." | "Master-data administrators and manager approvers import the failure dictionary." |
| Empty rule list | "No rules yet / No rules yet." | authors "Draft a rule with New rule; it applies after a second person activates it.", readers "No rules in this plant yet." |
| Empty codes (readers) | "Create the first code of this library." | "No codes in this library yet." |

## Page 51 — Production rules (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Headers | breadcrumb "Production rules › …" | eyebrow "Configuration" |
| Scope fields | labels "Applies to" ("The whole plant"), "Unit" | unlabelled "Whole plant", "All units", "Choose a unit" in the band |
| Policy version | "In force · Version 1 (plant-wide) · …" on three cards | one strip "Version 1 · plant-wide · Built-in default (from the start)" |
| Unit without override | "plant-wide (the unit has no override)" | "plant-wide (this unit has no override of its own)" |
| Backdate | — | "Backdated to 1 Nov 06:00 · <reason>" |
| Seed note | "Built-in default; change it by recording a new version." | — (the strip says it) |
| Readers | "Only manager approvers record new versions." | "· Manager approvers record new versions." |
| Preview | card "State engine preview", "Choose a unit above to preview its state engine." | "Preview derived stops" in Stop-engine settings, "Choose a unit first."; table "Derived stops and slowdowns" |
| Stop-engine check | "Enter whole seconds between 0 and 86400." | "Whole seconds from 0 to 86400" on the field; "Correct the marked fields first." |
| Notes label | "Change notes" | "Notes" |
| Grade-change Record | disabled, no reason | "Choose the other option first." |
| Trip reasons | "TRIP-01, XTRP"; typed "Trip reason codes" | "TRIP-01 · Extruder trip", "XTRP · Not in the code library"; pickers with "Add a trip reason" |
| Standby | "P-101B — Spare feed pump (within 60 s)", "—" | "P-101B — Spare feed pump · within 1 min", "No standby" |
| Effective | "2026-10-17 06:00 → open-ended" | "From 17 Oct 06:00" |
| Rule state | badge | badge + "In force" + "Version 1 · drafted by … · approved by …, 17 Oct 10:12" |
| Mapping refusal | "The server refused the mapping" | "The mapping was not recorded" |
| Mapping notes | "—" | "Not stated" |
| Stale hint | "Pilot: 3 intervals + jitter" | "Starting value: 3 intervals + jitter" |
| Heartbeat | "Heartbeat source (a quiet signal means lost communication). Off for exception-based sources." | "Heartbeat source" + hint |
| Effective from | "Effective from (empty = now)" | "Effective from" + "Empty: now" |
| Coverage | "Availability" + "Provisional", "Known-data coverage", "Scheduled" | "Scheduled availability", "Data covers … of the scheduled time", "Scheduled time" |
| Coverage window | "Window (whole production days, at most 31)" | "Window" + "Whole production days, at most 31" |
| Help | ⓘ toggletips | "About this card: <title>" |

## Page 52 — Calendars & crews (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| List header | "Calendars & crews" + ⓘ + "New calendar version" | eyebrow "Configuration", title "Calendars & crews"; the button in the card |
| Scope | "Calendar of" · "Site (default)" | band select "Site calendar" (accessible name "Calendar of") |
| Versions | Version · Time zone · Effective from · Effective to · Shifts · State | Version · Effective · Shifts (Time zone only when it differs) |
| Version cell | "Version 1" + state column | "Version 1" + state + "In force" |
| Effective | "2026-10-17" / "open-ended" | "17 Oct – open-ended" |
| Shifts | "3" | "3 shifts" |
| Empty site | "No calendar versions" | "No site calendar version yet: shifts cannot be generated until one is published." |
| Empty unit | "No calendar versions for this calendar yet." | "<unit> has no calendar of its own: the site calendar applies." |
| Site view | — | "Own calendar: <unit> ↗" / "Every unit uses the site calendar." |
| Crews card | "Crews and rotations" + ⓘ | view "Crews", card "Rotations" with help "About crews and rotations" |
| Rotation table | From · To · Cycle day 1 · Shift cycle ("A,B,C") | Effective · Cycle day 1 · Shift cycle ("A, B, C"; "off") |
| Add crew dialog | ⓘ "Crews only label shift instances; they never change shift bounds or scheduled time." | description "Crews only label shifts; they never change shift times." |
| Add rotation dialog | ⓘ "A cycle of shift names from day 1 (“-” = a day off); the server re-assigns…" · label "Cycle (shift names, “-” = off)" | description "A cycle of shift names from cycle day 1; “-” is a day off." · label "Shift cycle" · hint "Shift names separated by commas; “-” is a day off." |
| Version page header | "Back to Calendars & crews", breadcrumb, "Calendar version 2", "Unit override · HDPE Extruder 1" | eyebrow "Configuration", "Calendar version" / "Edit draft"; band "HDPE Extruder 1 · own calendar" |
| Exits | "Back to Calendars & crews", "Back to calendars" | "All calendars ↗" |
| Published version | disabled inputs; "Published versions cannot be changed; changes are a new version." | cards; the sentence in the version help; "Drafted by … · Published by … · 28 Oct 2026 10:05" |
| Calendar field | "Operational day starts at" | "Production day starts at" (hint "Start of each production day, on the calendar’s clock") |
| Dates | "Effective from (operational date)", "Effective to (exclusive, optional)" | "Effective from", "Effective to" (hint "The calendar stops before this production day.") |
| Shifts | "Shift templates" · "Start (local)" · "End (local)" · "Weekdays 1–7, Monday = 1 (empty = every day)" · "Crosses midnight (24 h)." | "Shifts" · Start · End · "Every day" or day toggles · "Next day" / "Next day (24 h)" |
| Weekday error | "Use weekdays 1–7 (Monday = 1), separated by commas" | "Choose at least one day, or Every day." |
| Exclusions | legend "Schedule exclusions (on the calendar's clock, Asia/Tehran)" | part "Exclusions", hint "On the calendar’s clock (Asia/Tehran)." |
| Reduced hours | "Working windows on this operational date, in calendar local time. Time outside these windows is excluded. …" | "Working windows on this production day, on the calendar’s clock; time outside them leaves the schedule. An end at or before its start is on the next day." |
| Buttons | Preview · Save draft · Publish · New version from this · Back to calendars / Cancel | Details: Save draft · Cancel; Preview card: Preview; Publish card: Publish…; version card: New version from this |
| Save draft | disabled, no reason | "Nothing to save yet." |
| Publish | disabled with a hover `title` "Save the draft first"; no confirmation | "Save the draft first: publishing uses the stored draft." / "You drafted this version: another calendar writer publishes it (separation of duties)."; "Publish calendar version 3?" · "Version 3 becomes the calendar of HDPE Extruder 1 from 28 Oct. Shifts are generated up to 90 days ahead; past days keep their shifts. A published version never changes." · "Publish version" |
| Preview | "Preview of the stored version" + "Run preview"; "First/Last operational date"; "Choose “Preview” above first." | "Preview" (one button); "First/Last production day"; "Enter the first and last production days." |
| Preview result | "Scheduled time (Asia/Tehran): 3 d · 9 shifts · compared with what is stored: 0 added, 0 removed, 0 changed, 9 unchanged" | "Scheduled 3.0 d over 9 shifts (Asia/Tehran, +03:30) · No change from what is stored" (non-zero parts only) |
| Preview table | Operational date · … · UTC offset · … · "Excluded (Planned shutdown: …)" | Production day · … (UTC offset only when it changes) · "Excluded: Planned shutdown, …" |
| Preview empty | "No preview yet / Choose “Preview” to check this version or your unsaved edits." | "No preview yet: choose the days and Preview." |
| Calendar note | "Create and publish the plant calendar here. A holiday with “Reduced hours” is flagged in the preview but does not shorten the shifts yet." | removed; the help says "A “Reduced hours” holiday keeps only the working windows entered for it. …" |
| Publish result | "Calendar version 2 · Unit override · HDPE Extruder 1" | "Calendar version 2 · HDPE Extruder 1 · own calendar" |

## Page 53 — Profiles & rates (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Profiles & rates" + ⓘ + buttons | eyebrow "Configuration", title "Profiles & rates"; buttons in the cards |
| Tab row | "Profiles & rates · Grade transitions · Streams" | "Profiles · Grade transitions · Streams" |
| List | Unit × product · … · Version · … · State | Profile · … · Version (state, In force) · … |
| Transitions | Catalyst family · Operating mode · "any" | Applies to · "Any catalyst · Normal" |
| Transitions | "time share" · "—" | "Time share" · "Not stated" |
| Profile header | "HDPE Extruder 1 × HDPE grade A", "Back to Profiles & rates" | eyebrow "Configuration", "Profile"; band; "All profiles ↗" |
| Profile card | "Profile version" · "Rates in t per hour · … · approved …" | "Version 1" · "Drafted by … · Approved by … · 18 Oct 2026 15:59" · facts Quantity unit, Rate timebase, Capacity model, Effective |
| Rates | "Version 1 · imported" | "Version 1" + "Imported" badge |
| Approve | "Approve" + "Supersede the approved predecessor" | "Approve…" → "Approve rate version 3?", "End the approved version it overlaps at this version's start" |
| Valuation currency | IRR preselected | "Choose a currency"; "Choose the currency of this value." |
| Dialog lines | "…another manager approves it." / "…another person approves it." | "…another manager approver approves it." / "…a finance approver other than you approves it." |
| Import | "File" + ⓘ · "CSV" | "Rate file" + help · "CSV file" · "Or paste the lines" |
| Import note | — | "The imported rates wait for another manager approver: they are stored, and replace the earlier revision of the same document, only once approved." |
| Import status | "Import accepted — waiting for the worker…" · "Rows: 42 · Inserted: 40 · Retired: 2 · Errors: 0" · bold state | "Import accepted: waiting to start…" · "42 lines read · 40 imported · 2 earlier versions retired" · state badge ("Waiting for approval", "Returned", …) |
| Import decision | — | "Approve…" → "Approve this rate import?" / "Return…" → "Return this rate import?" (Reason); "You imported this file: another manager approver approves or returns it." |

## Page 54 — RCA library (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "RCA library › RCA templates" + h1 + Export / Import / Add | eyebrow "Configuration" + title; the buttons in the card head |
| Filters | "Search", "Status", "Sort" labels | unlabelled band; phone summary |
| Help | ⓘ "About Templates" / "Causes" / "Checklists" / "Logic tree" | "About this card: …" |
| Checklists help | — | "No investigation reads them yet: …" |
| Cause retire | "RCAs that named it keep it; …" | "Investigations that named it keep it; …" |
| Template import | "skipped (invalid or already used code)" | "skipped (invalid or already used name)" |
| New pages | "Create RCA template", "Create verification checklist" | "New RCA template", "New verification checklist" |
| Record pages | h1 = the record's name, back link, header Retire | title "RCA template" / "Verification checklist", Retire in the Details card |
| Absence | "—" | "Not set", "Not stated", "None", "No items" |
| Checklist | "Badge colour" picker and a color dot | "Badge color" disabled, "Colors come from the Traverse design system." |
| Move dialog | ⓘ "Its sub-items move with it." | hint "Its sub-causes move with it." / "Its sub-nodes move with it."; "Choose another place first." |
| Dialog codes | ⓘ "Causes are grouped by category; codes are unique." | hint "Unique in the cause library." / "Unique in this template." |
| Logic tree | — | node description and "Note: …" under the name |
| Retired record | read-only without a word | "Retired templates cannot be changed; restore it to change it." |
| Empty lists | "No RCA template with this status yet.", "The cause library is empty for this status." | "No active template yet.", "No retired template.", "No template in this plant yet.", "No template matches the search." (and for causes, checklists) |
| Reader's empty tree | "The tree is empty. Add a top-level node to start." | "No nodes in this template." |

## Page 55 — Valuation (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Valuation" + ⓘ + link + button | eyebrow "Configuration" + "Valuation" + ⓘ + button |
| Valuation rates link | outline button "Profile valuation rates" (eye icon) beside the title | flat link "Profile valuation rates ↗" at the end of the tab row |
| No-policy alert | "…until a manager approver with access to the whole plant…" | "…until a finance approver with access to the whole plant…" |
| Exchange-rate dialog | long ⓘ text (approval, rate table, provisional rule) | one line "A finance approver other than you approves the draft before valuation uses it." |
| Source field | "Source (optional)" | "Source" (required; hint "The market or fixing the rate comes from."; "Name the source of this rate.") |
| Source cell / fact | "—" | "Not stated" |
| Policy page | — | groups "Exchange rates" (Average-rate limit) and "Economic view" (Quality impact codes · Quality loss without a mapped code · Manual downtime lines) |
| Demand approve | "Approve" (one click) | "Approve…" → "Approve demand status version 2?" · "Approve demand status" |
| Version rows | state only | state + "In force" |

## Page 56 — Connectivity (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Connectivity" + "New connection" | eyebrow "Integration", title "Connectivity"; "New connection" in the card head |
| Connection header | name + endpoint line + badges + actions | title "Connection"; band with selector, facts, state; Edit, Deactivate, exits at its end |
| Tab | "Payload profile" | "Message profile" |
| Tab | "Production loss events" | "Production loss events ↗" at the band end |
| Facts | "(since the worker started)" | "(since the data intake last restarted)" |
| Age | "ahead of the server clock" | "ahead of the Traverse Forge clock" |
| Signal page / button | "Define signal" | "New signal" |
| Disclosure | "Raw payload (credential-like keys redacted)" | "Raw message (credential-like keys redacted)" |
| Help | "… or publish source data again." | "… or ask the data engineering team to publish the data again." |
| Credential | "None" / "No credential" | "Not stored" / "Credential not stored" |
| Quarantine filters | "Any connection" / "Any problem" / "Any state" | "All connections" / "All problems" / "All states" |
| Match filter | "Any match" | "All match kinds" |
| Subscription status | "No live lease (waiting for a worker)" | "No live lease (waiting for the data intake)" |
| No subscription | "The worker creates the subscribe job within 10 s of an active connection." | "The subscription starts within 10 s of activating the connection." |
| Problems | "Payload is not a JSON object" / "Payload too large" | "Message is not a JSON object" / "Message too large" |
| Suggestions | maxMessageBytes / maxFutureSkewSeconds / maxPastSeconds, "fix the publisher", "the gateway must re-publish" | Max message size / Max future skew / Max age; "ask the data engineering team …" |
| Version | "v3", "v1 (current)", "Config v1" | "Version 3", "Version 1 · current", "Settings version 1" |
| Job | "Job: running" | "Job running" (neutral) |
| Restart | "restart pending (config v2, running v1)" | "Restart pending (settings version 2, running version 1)" |
| Refusals | "… needs an integration administrator or manager approver." | "Only a SuperAdmin changes connections." / "Only a SuperAdmin defines signals." |
| Feeds note | "Read only: changing the feeds needs the integration administrator role." | "Read only: only a SuperAdmin changes the feeds." |
| Sample card | "Validate MQTT sample", "Payload JSON" | "Validate a sample message", "Message JSON" |
| Hints | "Stored encrypted on the server", "the server's egress allowlist", "Larger payloads … too_large" | "Stored encrypted; never shown again", "the Traverse Forge egress allowlist", "Larger messages … \"Message too large\"" |
| Diagnostics | "each as the server reported it", "Server keep-alive" | "each as the source answered", "Broker keep-alive" |
| Reason field | "Reason (audited, required)" | "Reason" (required) + hint "Kept in the audit trail." |
| Unit of measure, empty | "—" | "Not set" |

## Page 57 — Source status rules (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "‹ Connectivity", "Source status rules" ⓘ, "New source" | eyebrow "Integration", title; "New source" in the card head |
| State | "Draft — waiting for the source owner" + "In force" | one badge: "Waiting for the source owner" / "In force" / "Approved, not yet in force" / "Ended" / "Retired" |
| Rules | "AUTHORIZED → released" | "Released: AUTHORIZED" |
| Interval | "From 1 Jan 2026 03:30 (open-ended)" | "From 1 Jan 03:30 · no end" |
| Decision | "… approved by X on 2 Jan 03:30" | "… approved by X · 2 Jan 03:30" |
| Source title | "import (API and file imports)" | "API and file imports (import)" |
| Author's draft | "You drafted this version; another source owner approves it." | "Approve version 2" disabled, "You authored this: another approver must approve it (separation of duties)." beside it |
| Draft | — | "Retire…", "Retire version 2 of lims?", "It never applies. The version in force stays as it is. Your reason is kept with the version.", "Retire version" |
| Retired | — | "Retired by Sara · 14 Nov 10:20: <reason>" |
| Form hint | "`import` = API and file imports of production reports" | "Use import for API and file imports of production reports." |
| Form | "Released (authorised final record)" checkbox | the same words on a switch; "A version needs at least one status." beside the disabled Remove |

## Page 58 — Source priority (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "‹ Connectivity", "Source priority" ⓘ, "New version" | eyebrow "Integration", title; "New version" in the card head; "Connectivity ↗" at the band end (SuperAdmin) |
| Unit | label "Unit" over a select | the band's unit search field |
| Cards | "In force now" + "Versions of this unit and of the whole plant" | one card "Versions" opening with "Applies to HDPE Extruder 1: version 1 of this unit, since 17 Oct 05:30" |
| Badge | solid "In force" beside the scope pill; "Approved" | one state badge ("In force", "Approved, not yet in force", "Ended", …); scope neutral |
| Plant-wide in force | "In force" | "In force" + "Not used for HDPE Extruder 1: this unit has its own version." |
| Source class | "(calibrated primary)" | "— Calibrated primary totalizer" |
| Boundary | — | "Boundary: reactor_outlet · A lower rank stands in when the better one is missing or stale" |
| Decision | "Drafted by X on 2026-10-18 15:59 · approved by Y" | "Drafted by X · 18 Oct 15:59 · approved by Y · 18 Oct 16:20 · from version 1" |
| Declared unit | — | "Declared unit: period accounting takes the actual the OT system declares. …" |
| Editor hint | "The slice boundary the ranked sources stand for" | "The boundary the ranked sources stand for" |
| Editor | disabled Move / Remove without reason | "Already first.", "Already last.", "A version needs at least one source.", "At most 10 sources." |
| Author's draft | tooltip only | "You authored this: another approver must approve it (separation of duties)." beside Approve and Reject… |
| Truncation | — | "The 100 newest versions are listed." |

## Page 59 — Enhanced historian (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | "Enhanced historian" + "Export CSV" | eyebrow "Integration", title; "Export CSV" at the band end, "Choose a signal first." when disabled |
| Signals | label "Signal", select, "Add to trend", chips | band field "Choose signals" / "2 signals", tick boxes, "At most 5 signals per trend." |
| Period | labels "From", "To" (and the "Period" legend) | unlabelled dates (accessible names kept) |
| Times | "2026-11-13 10:05" | "13 Nov 10:05:12" |
| Empty text | "… Integration administrators define them on a connection under Connectivity." | "… A SuperAdmin defines them on a connection under Connectivity." |
| Chart | flat step across missing samples | line breaks at gaps; tooltip "No samples 10:05 – 11:30" (Ask 59.2) |
| Samples | "Samples of" label above a select | unlabelled "Samples of" select in the card head |

## Page 60 — User management (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| User management header | h1 only | eyebrow "Administration" + h1 |
| Tabs | Users · Permissions · Delegations (pills) | Users · Delegations (route tabs) + "Next: Delegations →" |
| List card | "Users" + ⓘ | "User list" + "About this card: User list" |
| Role filter | "All roles" + sign-in types | "All plant roles" + plant roles |
| Filter labels | "Search users by name or e-mail", "Role", "Status" above the controls | none (placeholders and options) |
| User page header | breadcrumb "Users › Reza", description "Manager (approver) · HDPE plant", badge | eyebrow + "Reza"; band with "Choose a user", badges, "User management ↗" |
| Sign-in type hint | "Counts as a plant role only while … managed under Access." | "Gives the user a plant role in the home plant while no other role is granted there." (full text in the help) |
| Sign-in type save | none | "Change the sign-in type of Reza?" · "It also replaces the plant role it gave in HDPE plant. The change is recorded in the audit log." · "Change sign-in type" |
| Access › Granted by | "—" | "Not recorded" |
| Access › Granted on | "2026-10-18 15:59" | "18 Oct 15:59" |
| Access › lock | "Comes from the user’s role; change the role instead" / "You cannot change your own access" | "Given by the sign-in type" / "Your own access" (full sentence on hover) |
| Delete confirm | "…removed for good. Deactivate instead if the history should keep a name." | "…removed for good. Their entries in the audit log will then read “Unknown user”. Deactivate instead if the history should keep a name." |
| Permissions tab | "What <name> reaches in this plant", "Per-user permission overrides are not stored", "Open user and access" | card "Pages reached" on the user page; the note's facts in its help |
| Status badge | Active success, no glyph | Active info + glyph |

## Page 61 — Approval delegations (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header (holder) | h1 "Approval delegations" | eyebrow "Administration" + h1 |
| Card | "Approval delegations" + count + ⓘ | "Delegation list" + "About this card: Delegation list" |
| Filter | label "Show" + filled / outline buttons | band segmented control (group "Show") |
| Where | "One unit" | the unit's name ("unit100") |
| When | "2026-11-12 02:30 – 2026-11-26 02:30" | "12 Nov 02:30 – 26 Nov 02:30" |
| Status | "In force" filled primary | "In force" success badge with glyph |
| Reason cell | the reason only | + "Recorded by Jonas Weber · 11 Nov 09:12" (+ "Revoked by Reza · 13 Nov 10:42: Back early") |
| New delegation | one grid, ⓘ, Role default "Manager (approver)" | parts Who · What · When · Why, help button, Role = only the delegator's own roles; "Choose who hands over first."; "The only delegable role you hold here." |
| Delegate (disabled) | no reason | "Fill in every field first." / "A delegation lasts at most 90 days." / "Until must be after From." / "The delegation would already be over." |
| Help | ⓘ text | "About approval delegations" with Rules, What it does, Ending early, Who sees the list ("…so keep reasons short and factual.") |

## Page 62 — Admin panel and settings (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Admin panel header | h1 + "User management" button | eyebrow "Administration" + h1 |
| Tabs | Custom attributes · Branding · Status automation · Plant settings | Plant settings · Custom attributes · Branding (+ "Next: …") |
| Sidebar description | "Branding, custom attributes and plant settings" | "Plant settings, custom attributes and branding" |
| Settings cards | ⓘ, reason paragraph on read-only cards | "About this card: …"; "Read only" badge |
| Disabled Save | no reason | "No change to save." |
| Week hints | "Iranian week, Saturday to Friday (weekend Thursday–Friday)", "ISO 8601 week, Monday to Sunday" | "Iranian week: Saturday to Friday, weekend Thursday and Friday", "ISO 8601 week: Monday to Sunday" |
| Loss accounting | one-line summary | facts + "Version 2 · in force since 27 Oct 00:00" |
| Version badges | In force (filled) / Proposed / Approved / Rejected | In force (success) / Waiting for approval (warning) / Approved / Rejected (neutral) |
| Version line | "Drafted by X on 2026-10-27 00:00" | "Drafted by X · 27 Oct 00:00" |
| Plant card | "—" | "Not set"; "Organizations & plants ↗" |
| Custom attributes | card "Custom attributes", label "Level", outline Add | band (combobox "Hierarchy level"), card "Attribute list", primary Add; "In use" info / "Hidden" neutral |
| Attribute page | breadcrumb, header Delete, cards Field / Rules, "—" | eyebrow, band, one card in parts Field · Value · Rules, Delete at the end, "Not set" |
| Branding | three "Colours come from…" hints, head buttons | parts with the reason once, Save at the foot, Reset apart |
| Loss accounting approval link | none | "Plant settings ↗" |

## Page 63 — Audit log (14 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header | h1 + Export CSV | eyebrow "Administration" + h1; Export at the band's end |
| Views | tabs Entries · Work summary | view row + "Next: Work summary →" |
| Filters | labels "Search actions, records and details", "Action", "Record" | band without labels; switch "Include sign-ins and views" |
| Default list | every entry | changes (sign-ins, sign-outs, views behind the switch) |
| Activity | "Activity 2206" + ⓘ ("UTC days") | "2,206 entries in this period"; help "plant days" |
| Entries card | h2 "Entries" | sr-only heading; help (30 days, 10,000 rows, histories, append-only) |
| Action badge | outline badge | neutral badge |
| Record cell | "Task" | "Task ↗" link where the record has a page |
| Summary absent | "—" | "Not recorded" |
| Entry page | title "Created · Task", back link | title "Audit entry", band "Audit log ↗" + record link, card "Entry" with help |
| Work summary counts | "In Progress: 2" badges, "—" | "In progress 2 · Open 1", "None" |
| Work summary cards | ⓘ, count beside the title | one help each; "Tasks ↗" / "RCA analysis ↗"; "N entries in this period" |
| Export button | tooltip "At most 10,000 rows; times in UTC" | no tooltip (in the help) |

## Page 30 — Event page, fix round 3 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Page 30, event card, Source | State engine · Derived · start, end and asset come from it | Unit state · Derived · start, end and asset come from it |
| Pages 30 and 31, Impact, basis of a derived stop | Derived from the unit state by State engine | Derived from the unit state |
| Page 30, History and coding lines; verification panel (automatic actor) | System (State engine) / System (state engine) | System (unit state) |
| Page 31, form source badge and owned-field hints | State engine; From State engine; Already overridden · source State engine | Unit state; From Unit state; Already overridden · source Unit state |
| Event lists (pages 13, 14, Event Hub), origin cell | State engine | Unit state |
| Page 30, Related tab, stop links (who recorded) | State engine | Unit state |

## Page 33 — Plans list, fix round 3 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Page 33, help "About the plan list", What it shows | Every plan of the plant with its latest version, newest first, 20 per page. | Every plan of the plant with its latest version, newest window first, 20 per page. |

## Page 34 — Plan page, fix round 3 (15 Nov 2026)

None.

## Page 35 — Plan form, fix round 3 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Plan form, Change reason field, server refusal (new) | — | Must not be empty |

## Page 42 — Approval detail, fix round 3 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Page 42, What changes basis line (RCA closure, pending) | New record: no approved version before it, so every field needs your approval. | Closure requested for this investigation: approve or reject the closure below. |
| Page 42, What changes basis line (RCA closure, decided) | New record: no approved version before it, so every field needs your approval. | Closure requested for this investigation: the decision is below. |
| Page 42, help "About what changes", What it shows (RCA closure) | Every field of the request. It has no approved version before it, so all of it needs your approval. | The investigation as it asks for closure. Who asked and when are on the decision card; its state is in the band. |
| Page 42, What changes, Effectiveness verdict (RCA closure) | Insufficient evidence | Not enough evidence yet (warning badge) |
| Page 42, help "About your decision", What your decision does (RCA closure) | Approving closes the investigation. Returning sends it back to monitoring with your note. | Approving the closure closes the investigation. Rejecting it sends the investigation back to monitoring with your reason. |
| Page 42, help "About your decision", new part Reason (RCA closure) | (in the inner Workflow help: "Required to go back, reject or reopen: say why, in a sentence.") | Required to reject the closure: say why, in a sentence. |
| Page 42, request line and inbox time (RCA closure) | created 12 Nov 08:08 (investigation created) | created 14 Nov 11:53 (closure requested) |

## Page 43 — Setup guide, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Setup guide, step 10 (MQTT connection) | …topics and the correct payload profile. | …topics and the correct message profile. |
| Setup guide, step 10 related link | Create connection | New connection |
| Setup guide, step 11 (State and output signals) | Use Define signal for state and output. | Use New signal for state and output. |
| Setup guide, step 15 hint | Open the saved connection, then its Setup, Signals and Quarantine tabs. | Open the saved connection, then its Setup readiness, Signals and Quarantine tabs. |

## Page 44 — Organizations & plants, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Organizations & plants, organization row "Add plant" (accessible name) | Add plant | Add plant to <organization> |
| Organizations & plants, a blocked trash (tooltip and description) | (none: the trash opened a confirmation that the server then refused) | Has plants. · Has units or users. · Selected in the header. |

## Page 45 — Units list, fix round 4 (15 Nov 2026)

None.

## Page 46 — Unit page and form, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Unit page, Custom attributes card, empty | No custom attributes (title) · No custom attribute is defined for units. (icon block) | No custom attribute is defined for units. (one line) |
| Unit page / asset page, Data source mappings card, empty | No mappings · No data source rule points at this record. | No data source rule points at this unit. / …this asset. |
| Asset page, both extra cards empty | (two closed folds) | No custom attributes are defined for assets, and no data source rule points at this asset. · Connectivity ↗ |
| Asset page band field and phone summary | EXT1-Main — Main drive and gearbox (· Active) | Main drive and gearbox (· Active) |
| New unit form, first part title | Plant (part title above the field "Plant") | (no part title; the field "Plant" only) |

## Page 47 — Assets and standby equipment, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Asset form, Operating status choice "Active" | Active | In operation |
| Asset list help, Criticality | …halves their production limits (“critical” in the policy in force). | …halves their production limits; RCA policy lists them. |
| Standby equipment, Registrations card title | Registrations (visible) | (screen readers only; the view row names it) |

## Page 48 — Plant structure, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Hierarchy search, more-matches hint | More matches exist; refine the search, or use the Units and Assets lists. | More matches exist; refine the search, or use the Production units and Assets lists. (manager approvers: "… or use the Assets list.") |
| Hierarchy help, Actions › A unit or asset name | Opens its page; Cancel and its way back return here. | Opens its page when your roles include that page; Cancel and its way back return here. |
| Hierarchy help, Actions › Add unit · Add asset | Open their forms, preset to the plant or unit, and come back here. | … and come back here. Add unit shows when your roles include Production units. |
| Hierarchy help, Search | The selected plant’s active units and assets, by code or name, the first 20 of each. | … the first 20 of each. Their names open as in the tree and come back to the results. |

## Page 49 — Products, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Product page, Identity part | Plant: Marun › HDPE plant / Organization: Marun (all plants) | (field removed; the band badge, the header and the writers' line say it) |
| Product list phone row, line 2 | t / Unit not set | Measured in t / Unit of measure not set |
| Product help (existing product) | Fields › Plant · Organization | Available to › Plant · Organization |
| Product help (Create) | Fields › Plant · Organization | Fields › Plant |

## Page 50 — Codes & failures, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| `/master-data/codes-rules` title, refusal and browser tab | Codes & rules | Code libraries (codes tab) · Rules (`?tab=rules`) |
| Failure dictionary phone row, third line | Every class · Not set · since 17 Oct | Every class · Asset types not set · since 17 Oct |
| Codes, rules and calendar request failure | The request did not reach the server. Try again. | The request did not go through. Check the connection and try again. |
| Plan dashboard request failure | The request did not reach the server; nothing was saved. Try again. | The request did not go through; nothing was saved. Check the connection and try again. |
| Rule version history, Status cell for approvers | Restore… | Earlier version (Restore… moves to the unheaded actions column) |

## Page 51 — Production rules, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Stop and plan policy, first card title and help button | Stop-engine settings | Stop detection |
| Its help title | About stop-engine settings | About stop detection |
| Its side panel | Stop-engine settings: new version | Stop detection: new version |
| Its form primary | Record stop-engine settings (effective from now) / (backdated) | Record stop detection settings (effective from now) / (backdated) |
| Its result dialog | Stop-engine settings version 2 recorded | Stop detection version 2 recorded |
| Version strip, a unit without its own version | plant-wide (this unit has no override of its own) | plant-wide (this unit has no version of its own) |
| Unit state, mapping versions, Until of an open version | In force | Open-ended ("In force" moves beside the version, from the server) |
| X-4 lists (51, 53, 55), the version in force | Approved · In force | In force |

## Page 52 — Calendars & crews, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Version card head line, daily calendar | Drafted by Reza · Published by Reza · 27 Oct 2026 15:11 | Drafted by Reza · Published by Reza with loss accounting policy version 2 · 27 Oct 2026 15:11 |
| Version card head line, re-publish with a reason | (reason not shown) | … · Published again: <reason> |
| Holidays and exclusions, both empty | No holidays. / No exclusions. (two empty panels) | No holidays or exclusions. |
| Holidays list caption | (none) | Holidays |
| Preview empty line | No preview yet: choose the days and Preview. | No preview yet. |
| Calendar versions, site empty text | No site calendar version yet: shifts cannot be generated until one is published. | No site calendar version yet: units without their own calendar get no shifts until one is published. |
| Own-calendar line, failed read | (nothing) | The units on their own calendar could not be loaded. Retry |
| Draft validation | Enter the first operational date | Enter the first production day |
| Calendar list and version card, the version in force | Published · In force | In force |
| Calendar band, a unit | HDPE Extruder 1 | EXT1 — HDPE Extruder 1 (code — name, page 51's field) |

## Page 56 — Connectivity, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Connections · Feed cell | "Disconnected" | "Disconnected · 18 d" (screen reader: "last message 18 d ago") |
| Connections help · Columns | (no Name term); "Feed: Whether … or No subscription yet." | "Name: The connection, with where it points under it …"; Feed adds "then how long ago its last message arrived (\"Disconnected · 18 d\"). No age shows when no message has arrived." |
| Setup readiness · Remaining setup | "Stop-engine settings" · "Valuation and FX" | "Stop detection" (page 51's card name) · "Valuation" |
| Setup readiness · help | "the stop engine would derive" · "checking “authority” on it" | "Traverse Forge would derive" · "ticking “Authoritative source for this unit's output”" |
| MQTT wizard · Identity strategy hint | "recognised" | "recognized" |
| TLS fields | "Only honoured for …" · "the server refuses it outside development." | "Only honored for …" · "Traverse Forge refuses it outside development." |
| Signals · samples caption, help, In period column | "neighbours" · "Boundary neighbour" | "neighbors" · "Boundary neighbor" |

## Page 57 — Source status rules, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Card title | "Source status rules" | "Sources" (help title stays "About source status rules") |
| Draft dialog switch | "Released (authorised final record)" | "Released (authorized final record)" |
| Help · What it shows | "(authorised final)" | "(authorized final)" |
| Version decision line | "Drafted by Sara · approved by Reza · 2 Jan 03:30" | "Drafted by Sara · 1 Jan 03:30 · approved by Reza · 2 Jan 03:30" |
| Help · Who does what | "Integration administrators and production accountants draft. … The author or a source owner retires a draft with a reason." | "Production accountants draft here; integration administrators draft through the API, because this page opens only for source owners and SuperAdmins. … The author or a source owner retires a draft with a reason; for an integration administrator's draft, a source owner or a SuperAdmin retires it here." |

## Page 58 — Source priority, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Version decision line (unit version based on the plant version) | "· from version 1" | "· from the whole-plant version 1" |
| Boundary line / fallback | "stale, incomplete / bad quality or missing" (stored order) | "missing, stale, or of incomplete or bad quality" (editor order) |
| Help · Who does what | "Integration administrators and production accountants draft. Production accounting approves or rejects, never the author." | "Production accountants draft here; integration administrators draft through the API, because this page opens only for production accounting and SuperAdmins. Production accounting approves or rejects, never the author: a draft that should not apply is rejected with a reason." |

## Page 59 — Enhanced historian, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Trend scope band · fields | From "2026-11-14", To "2026-11-15" (dates only) | From "2026-11-14" "00:27", To "2026-11-15" "00:27" (accessible names "From date", "From time", "To date", "To time") |

## Page 60 — User management, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| User management refusal (`/users`) | You do not have permission to manage users or approval delegations. | Your roles in this plant do not include User management. |
| User page refusal (`/users/new`, `/users/:id`) | You don't have permission to access user management. | Your roles in this plant do not include User management. |
| Users band search placeholder | Search users by name or e-mail | Search name or e-mail (accessible name unchanged) |

## Page 61 — Approval delegations, fix round 4 (15 Nov 2026)

None.

## Page 62 — Admin panel and settings, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Loss accounting, version line | Version 2 · in force since 27 Oct 00:00 (a line) | row "Version" · "2 · in force since 27 Oct 00:00" |
| Loss accounting, seeded default | Version 1 · in force since 1 Jan 1970 00:00 | row "Version" · "1 · in force from the start" |
| Loss accounting Versions, replaced seeded version | From 1 Jan 1970 03:30 | Built-in default (from the start) |
| Loss accounting rows (declared plant) | — (values only in the help: "0.5 t in force: …", "On in force: …") | "Identity tolerance (t)" · "0.50"; "Stops cross-check" · "On" |
| Loss accounting help, two terms | "0.5 t in force: how far target − actual may differ …" / "On in force: declared losses are checked …" | "How far target − actual may differ …" / "Declared losses are checked …" |
| Proposed loss accounting version | Approve version 2 · Reject… | Review and decide ↗ |
| Read-only display card | Preview: 2026-11-15 00:29 (a line) | row "Preview" · "2026-11-15 00:29" |
| Read-only week card | First day of the week: Saturday (a sentence) | row "First day of the week" · "Saturday" |
| Week hints (Sunday, Tuesday–Friday) | Sunday (Sunday to Saturday) … | Sunday (to Saturday) … |
| Plant card time zone | UTC (no plant timezone is configured; times show in UTC) | UTC (no plant time zone is set; times show in UTC) |
| Shell readout (every page) | Plant timezone unknown — times in UTC | Plant time zone unknown — times in UTC |
| Branding part | Colours | Colors |
| Branding reason and help | Colours come from the Traverse design system. | Colors come from the Traverse design system. |
| Branding help, Reset | The default name, logo and colours come back for every user. | … logo and colors come back for every user. |

## Page 63 — Audit log, fix round 4 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Entries card title | Entries (screen readers only) | Entry list |
| Entries help title | About the entries | About the entry list |
| Activity | 2,252 entries in this period | 2,252 entries in this period, sign-ins and views included |
| Folded phone band | 16 Oct – 15 Nov · All actions · All records | … · All records · Changes only (switch off, no action picked) |
| Band search placeholder | Search actions, records and details | Search entries (accessible name unchanged) |
| Record cell | Task ↗ | Task · <record name> ↗ |
| Summary cell | Changed task · <name> | only what Action and Record do not say |
| Record types | Production periods, Production days, Demand statuses, … | Production period, Production day, Demand status, … |
| Summaries (server) | Created rcaaction · … | Created RCA action · … |
| Summaries (server) | Created investigation · <action title> | Added action to investigation · <action title> |
| Summaries (server) | Created investigation · <title> (a transition) | Changed state of investigation · <title> |
| Export with nothing to export | (button hidden) | Export CSV disabled · "Nothing to export for these filters." |
| Entry help terms | Action / Record type | In the band: … |

## Page 30 — Event page, fix round 5 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Event page › Values, Evidence, Event card (stored derived-stop description) | State engine: internal stop | Unit state: internal stop (display only) |
| New derived stops (stored description) | State engine: internal stop | Internal stop |
| New derived slowdowns (stored description) | State engine: reduced rate (…) | Reduced rate (…) |

## Page 34 — Plan page, fix round 5 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Plan page › band version select | Version 2 · Approved (current) / Version 3 · Draft (current) | Version 2 · Approved (in force) / Version 3 · Draft |
| Plan page › Version card note (earlier version) | Version 1 is superseded: version 2 is the current version. | Version 1 is superseded: version 2 is in force. |
| Plan page › Version card note (version in force, later one open) | Version 2 is approved: version 3 is the current version. | Version 2 is in force: version 3 is an open draft. |
| Plan page › Periods › distribution select | As saved: Proportional to scheduled planning capacity | As saved |
| Plan page › Version history › Approved (open version) | Not approved | Not yet |
| Plan page › Version history › Replaces (open version) | None | Version 2 on approval |
| Plan page › Version history › phone row | Approved Not approved · Replaces None | Approved: Not yet · Replaces: Version 2 on approval |
| Plan page › Version history › Content (same basis and distribution on all rows) | Quantity-based · Proportional to scheduled planning capacity · plan target 11,299.00 | plan target 11,299.00 |
| Plan page › Version help | … the latest one is the current version. Earlier versions open read-only … | The approved version is in force; the band marks it "(in force)", and a later version takes over only once it is approved. Other versions open read-only … |

## Page 35 — Plan form, fix round 5 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Plan form › Details help › Fields | (no Unit term) | Unit: Chosen when the plan is created and changeable on its version 1 draft; from version 2 on every version keeps the plan’s unit, which the band names. |

## Page 41 — Pending approvals, fix round 5 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Pending approvals › Period change proposal title | Approved-period change | 17 Oct · Shift A |
| Pending approvals › Period reconciliation title | 17 Oct · A | 17 Oct · Shift A |
| Pending approvals › Duplicate stop review title | Suggested duplicate stop | Main drive and gearbox stop (else "<reason> stop", else "Stop (not coded)") |
| Pending approvals › Loss accounting title | Loss accounting | Loss accounting · version 2 |
| Pending approvals › Loss accounting line | Identity tolerance 0 → 0.5 | Identity tolerance 0.00 t → 0.50 t |
| Pending approvals › Source priority line (order unchanged) | Effective from 12 Nov 07:54 → 15 Nov 04:22 | (no line) |
| Pending approvals › Quality disposition line (new disposition) | Class Downgrade | Quantity 2.50 t |

## Page 42 — Approval detail, fix round 5 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Approval page › RCA closure › Your decision › reason label | Reason (to go back, reject or reopen) | Reason (to reject the closure) |
| Approval page › RCA closure › Your decision › reason hint | Required for these moves: say why, in a sentence. | Required to reject the closure: say why, in a sentence. |
| Approval page › RCA closure › What changes › Effectiveness verdict | Not enough evidence yet | Not enough evidence yet (frozen when closure was requested) |
| Approval page › What changes help (closure) | The investigation as it asks for closure. Who asked and when are on the decision card; its state is in the band. | The investigation as it asks for closure, with the effectiveness verdict and the residual risk frozen when closure was requested. Its title is the page’s; who asked and when are on the decision card; its state is in the band. |

## Page 53 — Profiles & rates, fix round 5 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Rate, valuation rate, flow route, impact rule, stream and transition rows (trigger) | Retire | Retire… |
| A retired row's Actions cell | Retired — kept as history | (empty: the badge says it) |
| Retire confirmation, in-force rate | — | This is the version in force: until another is approved, new plans and calculations of this profile have no sustained rate. (the kind follows the row) |
| Retire confirmation, in-force valuation rate | — | This is the version in force: until another is approved, new calculations leave losses of this profile unvalued on this basis (Contribution margin). |
| Retire confirmation, in-force profile version | — | This is the version in force: until another is approved, new plans and calculations of this unit and product have no profile. |
| Version cell and profile card head | Approved · In force | In force |
| Rate file help › The file | Budget, forecast or MPC rates from a CSV file. First line: unitCode,…,effectiveTo; times with their UTC offset. | Budget, forecast or MPC rates from a CSV file. Its first line names the columns exactly as below; they hold the unit code, product code, operating mode, rate, timebase, and the effective from and to times with their UTC offset. (then the line in mono) |

## Page 54 — RCA library, fix round 5 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Templates help › What it shows | Logic trees and verification checklists an RCA can start from. | Logic trees an investigation can start from, with the verification checklists they name. |
| Cause library help › What it shows | Causes RCAs pick from, by category and as a tree. | Causes investigations pick from, by category and as a tree. … Sub-causes run by code, whatever the sort. |
| Checklists help › What it shows | Checks that confirm an RCA's fix worked; templates name the ones they need. | Checks a template names for verifying a fix. |
| Templates help › Import and export | Export writes the templates as a file; import adds the ones whose name is not used yet and counts the others as skipped. | Export writes every template, active and retired, whatever the band shows, with its logic tree; the checklists a template names are not in the file. Import adds the templates whose name is not used yet and counts the others as skipped. |
| Templates help › Retiring (new) | — | A retired template is no longer offered for new investigations and cannot be changed until it is restored. Investigations started from it keep their copy, and "Reset to template" in them still copies it. |
| Cause library help › Moving and retiring (new) | — | A cause moves with its sub-causes. A cause with active sub-causes cannot be retired until they are; a retired cause can be restored only under an active parent. |
| Cause library help › Import and export (new) | — | Export writes the whole library, active and retired, with each cause’s parent code. Import adds causes parents first; a cause whose code is in use, or whose parent cannot be found, is skipped; an unknown category becomes Equipment. |
| Checklists help › Retiring (new) | — | A retired checklist is no longer offered to templates. Templates that name it keep naming it, and such a template cannot be saved until the checklist is unticked. |
| Cause rows (tree and search) | (no description) | the stored description, read-only, under the name |

## Page 55 — Valuation, fix round 5 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Policy list › Valid, version 1 | From the start – open-ended | From the start – 17 Oct 06:00 |
| Policy list and card, the version in force | Approved · In force (on both versions) | In force (version 2 only); version 1: Approved |
| Exchange-rate and demand rows and cards | Approved · In force | In force |
| Valuation cards (visible headings) | (titles for screen readers only) | Policy versions · Exchange rates · Demand statuses |
| Policy versions help › In force | Valuation uses the newest approved version in force; a newer version that is not approved never replaces it. Version 1 is the earlier setup, kept as history. | Valuation uses the newest approved version whose start has passed, marked "In force". An approved version stays in use until the next approved version starts, where its Valid ends; a newer version that is not approved never replaces it. Version 1 is the earlier setup, kept as history. |

## Page 30 — Event page, fix round 6 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Event page › Attributed losses, a valued zero with a stored reason | 0.00 USD | 0.00 USD · no lost sale: demand was not constrained |
| Event page › Attributed losses help, Value | "Not valued" says why a line has no value; the value basis … | "Not valued" says why a line has no value, and a zero value says why it is zero ("no lost sale" when demand was not constrained); the value basis … |

## Page 50 — Codes & failures, fix round 6 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Status automation moved to rules (unrouted) | … in Codes & rules; the server applies them. | … in Codes & rules; the app applies them for everyone. |

## Page 62 — Admin panel and settings, fix round 6 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Plant settings › Loss accounting › Versions, a proposed version | Waiting for approval (warning) | Proposed (info, glyph) |
| Admin panel, own refusal | You don't have permission to access the admin panel. | Your roles in this plant do not include Admin panel. |
| Custom attribute page, own refusal | You don't have permission to manage custom attributes. | Your roles in this plant do not include Custom attribute. |
| Scope header, UTC fallback title | Plant timezone unknown: showing UTC | Plant time zone unknown: showing UTC |
| Status automation card (unrouted) | … keep every version; the server applies them. | … keep every version; the app applies them for everyone. |

## Page 63 — Audit log, fix round 6 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Audit log summaries, an action route (approve, submit, publish, return, retire, …) | Created valuation rate · Rate 3 | Approved valuation rate · Rate 3 (Summary column: "Approved valuation rate") |
| Same, a version under a policy's collection | Created loss accounting · Loss accounting · version 2 | Approved loss accounting version · Loss accounting · version 2 |
| Audit log and audit entry, own refusal | You don't have permission to read the audit log. | Your roles in this plant do not include Audit log. |

## Page 37 — Month close, fix round 7 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Overview note | "Not in this close: 27 production days have no approved plan or declared target, so their periods are not counted above. Days ↗ · Plans ↗" | "Not in this close: 9 of the days that have ended have no approved plan or declared target, so their periods are not counted above. Days ↗ · Plans ↗" (one day: "1 of the days that have ended has … so its periods are …") |
| Periods tab, Status cell (declared period without OT target) | "Draft" | "Draft" + warning badge "Declared target missing" |
| Periods help, Status | "The latest revision: Not calculated, Draft, In review, or In review (inputs changed)" | "… In review (inputs changed). “Declared target missing” when OT has not stated the target of a declared period: it cannot be approved until OT does, so it holds the close" |
| Prerequisites help, Not in this close | "A period is checked when an approved plan covers it or, on a declared unit, when its calculation has the target OT stated. A day whose periods have neither is not part of the close: its periods need no approval until a plan or a target covers them. The Days tab lists those days." | "A period is checked when an approved plan covers it or, on a declared unit, once it is calculated on the declared basis; a missing OT target then holds its approval, and so the close. A day whose periods have neither is not part of the close: its periods need no approval until a plan or a target covers them. Only days that have ended are counted: a day still to come cannot be missing its plan or target yet. The Days tab lists those days." |
| Days without a plan or target help, What it shows | "The month’s production days whose periods and scheduled shifts have no approved plan or declared target. …" | "The month’s production days that have ended whose periods and scheduled shifts have no approved plan or declared target. A day still to come is not listed: it cannot be missing its plan or target yet. …" |
| Days without a plan or target help, Declared units | "On a declared unit a period is checked once its calculation has the target OT stated; until then its day is listed here." | "On a declared unit a period is checked once it is calculated on the declared basis, its OT target stated or not; a missing target holds its approval and the close. Until it is calculated its day is listed here." |
| Days not certified (tile, Days tab) | days − certified days (browser) | the server's `uncertifiedDayCount` (same words) |

## Page 38 — Measurement uncertainty, fix round 7 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Tolerance line, absolute with no budget | "absolute 2.000 · not from a budget" | "absolute 2.000 t · not from a budget" (the unit's own unit of measure) |
| Tolerance line, the budget gone | "absolute 2.000 · not from a budget" | "absolute 2.000 t · version 3 since …" and, under it, "Its budget no longer exists: set a new tolerance." |
| Tolerance line, no longer equal to U | "absolute 8.485 t · from reactor_outlet · version 3 since …" (no warning) | the same line and, under it, "No longer matches its budget (U = 9.000 t): adopt the budget again or set a new tolerance." |
| Uncertainty budgets help, From budget to tolerance | — | adds "The line at the top warns when the tolerance no longer equals its budget’s U, or when its budget no longer exists." |

## Page 40 — Reports, fix round 7 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| — | — | No words changed; only counts (see "What the reader sees") |

## Page 42 — Approval detail, fix round 8 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Approval page band and Decision card, returned RCA closure | (page read "No longer pending") | Returned |
| Approval page band and Decision card, reopened closure or month step | (page read "No longer pending") | Reopened |
| Decision card Reason, retired rule without a stored reason | Not stated | Not recorded |
| What changes column of a decided rule activation | Active version N (against nothing) | Previous version N |

## Page 59 — Enhanced historian, fix round 8 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Any failed request with no answer (shared map `NETWORK_MESSAGE`) | Cannot reach the server · Check your network connection and try again. | Cannot connect · The request did not get through. Check your network connection and try again. |
| Any 5xx / `INTERNAL_ERROR` | The server could not complete the request | The request could not be completed |
| A refused value without a name (`UNNAMED_VALUE_TEXT`) | The server did not say which value. Copy the support reference… | The refused value was not named. Copy the support reference… |
| Only undeclared fields refused (`UNEXPECTED_FIELDS_TEXT`) | This screen sent a field the server does not accept. Report the field… | This screen sent a field that is not accepted. Report the field… |
| RCA action baseline refusal (`BASELINE_DECLARED`) | The baseline is counted by the server | The baseline is counted from history |
| PI refusals (`PI_AUTH_FAILED`, `PI_FORBIDDEN`, `PI_UNAVAILABLE`, `PI_UNREACHABLE`, `PI_TLS_FAILED`, `PI_REQUEST_REJECTED`, `PI_UNSUPPORTED`, `PI_RESPONSE_TOO_LARGE`, `PI_PROXY_HOST_NOT_ALLOWED`) | The PI server … / This PI server address is not allowed | The historian (PI) … / This historian (PI) address is not allowed |

## Page 5 — OEE, fix round 9 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| OEE by unit row note; one-unit note under the tiles | No approved plan covers this period · Plans ↗ | No approved plan or declared target covers this period · Plans ↗ |
| OEE card help (operational and reconciled) | A unit that no approved plan covers says so. | A unit that no approved plan or declared target covers says so. |
| OEE by unit help | A row that no approved plan covers says “No approved plan · Plans ↗”. | A row that no approved plan or declared target covers says so once, with Plans ↗. |

## Page 13 — Downtime overview, fix round 9 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Downtime summary note (Overview, comparison columns, Reliability) | N periods in this window: No approved plan covers this period | N periods in this window: No approved plan or declared target covers this period |
| Overview summary help, "When figures are missing" | No approved plan covers this period — Those periods have no approved plan. | No approved plan or declared target covers this period — Those periods have neither an approved plan nor, on a unit that declares its losses, a declared target. |
| Overview summary help, "Plans" | In the note, for periods no approved plan covers | In the note, for periods no approved plan or declared target covers |
| Reliability help and comparison help, "Totals are incomplete" | the periods no approved plan covers | the periods no approved plan or declared target covers |

## Page 19 — Investigation workspace, fix round 9 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Investigation History, a rejected closure | Closure sent back | Closure rejected |
| Causes lock reason (causes card, logic tree) | … they can be changed again if the closure is sent back. | … they can be changed again if the closure is rejected. |

## Page 21 — Bad actors, fix round 9 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Bad actors note | N periods not included because no approved plan covers them (it) | N periods not included because no approved plan or declared target covers them (it) |
| Bad actors help, "Totals are incomplete" | not approved yet, or no approved plan covers them. | not approved yet, or no approved plan or declared target covers them. |
| Bad actors help, "How the figures fit together" | Periods not approved yet, and periods no approved plan covers, add nothing | Periods not approved yet, and periods no approved plan or declared target covers, add nothing |

## Page 40 — Reports, fix round 9 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Reports, OEE by day note | no approved plan covers some of these periods | no approved plan or declared target covers some of these periods |
| Reports, OEE by day row | No approved plan covers this period | No approved plan or declared target covers this period |
| Reports, OEE by day help | No approved plan — A date whose periods no approved plan covers … | No approved plan or declared target — A date whose periods no approved plan or declared target covers … |

## Page 42 — Approval detail, fix round 9 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Approval page band and Decision card, rejected RCA closure | Returned | Rejected |
| Approval page toast after rejecting a closure | Closure returned to the investigation | Closure rejected |
| What changes value column, decided record | Pending | Approved / Rejected / Returned / Value (by the decision) |
| What changes basis line, decided record without predecessor | New record: no approved version before it, so every field needs your approval. | First version: no version before it. |
| What changes help "What it shows", decided record without predecessor | Every field of the request. It has no approved version before it, so all of it needs your approval. | Every field of the record as it was decided: the first version, with no version before it. |
| Approval page, month step still pending when the month was reopened | Reopened | No longer pending |

## Page 50 — Codes & failures, fix round 9 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Retire rule dialog | (no field) | Why (optional) · "0 of 500 characters · kept with the rule and shown on its approval record" |

## Page 59 — Enhanced historian, fix round 9 (15 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Trend card, state signal | (empty frame, no words) | <signal> holds states (RUN, STOP), which the trend does not plot; its samples are listed below. |
| Trend card, text signal | (empty frame, no words) | <signal> holds text values, which the trend does not plot; its samples are listed below. |
| Trend card, no samples | (left out of the legend, no words) | <signal>: no samples in this period. |
| Trend axis, first tick of a new day | 00:18 (no date) | 18 Oct |
| Trend help | State signals — State signals are not drawn; the Samples table names their states. | Signals without a line — two lines (states and text; no samples, never zero); Time axis — one line |
