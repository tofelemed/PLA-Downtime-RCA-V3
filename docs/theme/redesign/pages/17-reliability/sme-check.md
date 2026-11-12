### SME & functional check — Reliability (MTBF/MTTR) (`/downtime/reliability`)
Question the page answers: How often does each unit fail over the time it ran, and how long do its failures take to repair and to restore production?
Readers and decisions: farid (reliability_engineer) → which unit's MTBF is low or falling and whether the failures behind it are confirmed, then where to investigate; leila (production_engineer) → whether a unit's failures and outages need a reliability action, and whether repair evidence is coming in from the work orders; reza (manager_approver, Manager) → how reliable the units were in the window and whether the figures are approved; sara (production_accountant) → read only, the basis behind availability losses; omid (operator) → how often his unit failed (read only; no Plans link); bahram (asset data) → whether failures land on the right unit; neda, arman, darya, kamran → read only; admin → all of it.
Basis: `GET /v2/reports/reliability` — per unit with a calculated period: MTBF = Σ unit run time (exposure, unknown state time left out) ÷ confirmed failures **starting** in the window (repeat stops of one incident once; ≥ the unit's micro-stop threshold; `failure_events_v`); mean time to restore production over failed stops **restored** in the window (open ones censored); mean active repair time (MTTR) only from work-order repair evidence of restored failures · periods whose UTC start is in [from, to) (production days 06:00–06:00 on HDPE-TRAIN), default Last 30 days · revision default Include drafts (`approved` absent) · units only (products, shifts, crews, class, micro-stops not sent). Checked against the code (files listed in `what-goes-what-stays.md`) and the Phase 0 baseline capture (`evidence/baseline/light-1440/downtime__reliability.png`, admin); role rows are code reads, checked on screen at build.

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | See "Readers and decisions": farid first, then leila and reza. | pass | — |
| U2 | Decision in one line; first figure answers it | "Which unit fails most often for the time it runs, and how long are its outages?" The first figure of each row is MTBF, then Failures. | pass | Order kept, MTBF first (ruling 8). |
| U3 | Writer reaches Code / Close in one click | No ongoing or uncoded stops are shown on this page. | pass | n/a: no stop list here. |
| U4 | Reliability page shows failures, exposure, repair evidence | Failures column and both repair measures (with "No repair evidence"); the exposure only for a unit with no failure. | ask | Ask 1 → Exposure column on every row (ruling 8). |
| O1 | Band before figures; scope once | Loose labelled filter row; no foot strip. | fix | Page 13's band (ruling 2); foot strip with the window once (ruling 21). |
| O2 | Headline first, breakdown next, records one click away | Per-unit table first; nothing opens from it (no failure list exists). | ask | Ask 2 → no link, the reason in the help; backend B2 (ruling 11). |
| O3 | Definitions behind `?`; tabs for distinct questions; foot strip "Next" | Five ⓘ (title, badge, three columns) plus the coverage ⓘ; one question, so no views row; no foot strip. | fix | One help button (ruling 6); foot strip without "Next", the last Downtime tab (ruling 21). |
| M1 | Unit and basis on every figure | Durations via `DurationText`, counts via `formatCount`; MTBF's run-time basis missing on rows with failures. | fix | Exposure column (ruling 8); bases in the help (ruling 6). |
| M2 | Availability names its denominator | No availability figure on this page. | pass | n/a. |
| M3 | MTBF / MTTR / restoration state basis and failure definition | Definition behind the title ⓘ, but it is the older rule (G12); MTBF basis partly shown; both repair measures by full name. | ask | Ask 7 → server sentence word for word in the help, correction as backend B1 (ruling 16); exposure (ruling 8); naming kept (ruling 17). |
| M4 | Schedule classes separate or labelled | Only unplanned stops can be failures; no class mix is printed. | pass | Help: "Planned stops, slowdowns and maintenance overruns are never failures" (ruling 6). |
| M5 | Calendar vs scheduled vs period window | Not said: failures by start, means by restoration, exposure over periods starting in the window. | fix | Help "What it shows" and "How the figures fit together" (ruling 6). |
| M6 | Micro-stop inclusion and threshold source | The threshold decides what is a failure; not said where it comes from. | ask | Ask 6 → source named, no value (ruling 18). |
| M7 | One duration format; plant zone | `DurationText` everywhere ("22 h 30 min", "30 min", "1 h"); dates in the band in the plant format; zone in the shell header. | pass | Foot strip short date range (ruling 21). |
| M8 | Glossary words; one word for uncoded | "Failures", "Unit"; no uncoded state here. | pass | — |
| M9 | Lost quantity basis | No tonnes on this page. | pass | n/a. |
| M10 | Equivalent downtime apart from stopped time | Slowdowns are never failures (`eligibleFailures`). | pass | Help says so (ruling 6). |
| C1 | Nothing removed | Every ⓘ text moves into the help word for word; badge, note facts, columns, reasons kept. The server's `assets[]` and MTTR note were never shown. | pass | Ask 4 → asset rows stay off (ruling 13, open point O1); the MTTR note joins the help (ruling 6). |
| C2 | Uncoded stops present | No stop breakdown here. | pass | n/a. |
| C3 | Not-classified time present | No class breakdown here; a not-classified stop is not unplanned, so not a failure. | pass | n/a. |
| C4 | Ongoing stops and carry-in present | An open failure counts in Failures, censored from both means; a failure that started before the window counts where it started. Not said. | fix | Help (rulings 6, 22). |
| C5 | Totals include the absent | Units without a calculated period have no row; unknown state time is left out of exposure. Said in an alert and a coverage line, pointing to "the downtime summary". | fix | One note with the calendar clause and "data covers 5 %" (ruling 7); help "A unit with no row" (ruling 6). |
| C6 | Each fact once | "Reliability" twice (page and card); two blocks on the incomplete basis; exposure inside the MTBF cell. | fix | Card heading for screen readers (ruling 4); one note (ruling 7); exposure once (ruling 8). |
| D1 | Each KPI opens its rows | Nothing opens. | ask | Ask 2 → no link (ruling 11). |
| D2 | Drill list states its filters | No drill list. | pass | n/a. |
| D3 | Stop row → event page, Back keeps filters | No stop rows. | pass | n/a. |
| D4 | "Not coded" opens uncoded stops with Code | No "Not coded" here. | pass | n/a. |
| D5 | MTBF and failures: ask if no failure list; never unplanned stops as "failures" | No failure list exists (the event list has no severity or failure-mode filter). | ask | Ask 2 → no link; the help says so; backend B2 (ruling 11). |
| D6 | Loss → accounting link; Start investigation where the loss is seen | No loss shown; no Start investigation on unit rows. | ask | Ask 3 → not added; the help names Causes & Pareto (ruling 12). |
| S1 | Loading keeps context | Card skeleton under the band; band and tab kept. | pass | — |
| S2 | Empty says why, offers reset | "No data for these dates" when nothing is calculated; no reset. | fix + ask | "No calculated period in this window." (ruling 15); Ask 5 → no reset button, the band is above (ruling 23). |
| S3 | Error keeps other panels, retry | `DataState` error with Retry inside the card; band and foot strip stay. | pass | — |
| S4 | Ongoing | Open failures counted by start; no "Ongoing" figure on this page. | pass | Help (ruling 22). |
| S5 | Coding / verification / investigation distinguishable | Not on this page. | pass | n/a. |
| S6 | Null "—" with server reason; no zero fill | Null MTBF and means show the server reason, never ∞ or 0; "No repair evidence" also when no failure was restored (server `ZERO_REASON`). | pass | Help explains the last case; backend B3 (ruling 20). |
| S7 | Partial data stated | Alert, "Data covers 5 % …", "40 periods … No approved plan covers this period · Plans ↗". | fix | One note, same facts, missing-period count added (ruling 7). |
| S8 | MQTT feed gaps | Unknown state time is left out of exposure and stated as coverage; a stop in quarantine is not counted until bound. | pass | Coverage clause kept (ruling 7); help on missing figures (ruling 6). |
| S9 | Declared plant | Reads the same; no tonnes. | pass | n/a: no lost production here (ruling 24). |
| S10 | Provisional / Approved once | One "Provisional" badge on the card; ⓘ beside it. | fix | Status badge with glyph, none under Approved only (ruling 5). |
| R1 | Operator: Code / Close, no money, no export | omid: no write, no money, no export on this page; "Plans ↗" hidden. | pass | — |
| R2 | Accountant read-only, no dead buttons | sara: no controls but the band and the help. | pass | — |
| R3 | Verifier | No verification on this page. | pass | n/a. |
| R4 | Reliability engineer: validate, investigate | farid: no Validate failure detail or Start investigation here (event page and Causes & Pareto hold them). | ask | Ask 3 → not added (ruling 12). |
| R5 | Separation of duties with a non-admin persona | No write on this page. | pass | n/a. |

#### Owner decisions (one per ask) — resolved under D12, recommended option taken (marked "Ruling")

1. **Ask 1 (U4, M3, invariant 7). Should every row show its exposure?** — Recommended and **taken (ruling 8)**: yes, as an "Exposure" column after Failures, from the server's `exposureSeconds`; the zero-failure MTBF cell then reads the reason alone. Because MTBF without the run time it is measured over cannot be checked, the exposure is already on screen for some rows, and each fact is then said once.
2. **Ask 2 (D1, D5, O2). Should Failures, MTBF or the means drill?** — Recommended and **taken (ruling 11)**: no link. The event list cannot filter by failure severity or failure mode, so there is no list of failures; a unit's unplanned stops are not its failures and would bury them (one failure among a month of HDPE-TRAIN stops). The help says so; a failure filter is backend item B2.
3. **Ask 3 (D6, R4). Should unit rows get "Start investigation"?** — Recommended and **taken (ruling 12)**: no; investigations start from a reason or an asset on Causes & Pareto, which the help names. Because nothing is added and page 15 kept the same rule.
4. **Ask 4 (U4, C1). Should the server's per-asset rows be shown?** — Recommended and **taken (ruling 13)**: not now; open point O1. Because nothing is added, the list holds only assets with a failure, and asset MTBF borrows its unit's run time — a table that needs its own design and explanation.
5. **Ask 5 (S2). Should the empty state offer a filter reset?** — Recommended and **taken (ruling 23)**: no; the band is directly above (page 13 ruling 28).
6. **Ask 6 (M6). Should the micro-stop threshold value be shown?** — Recommended and **taken (ruling 18)**: no value; the help names its source (page 13 ruling 27). Because the threshold differs per unit and asset class (G4).
7. **Ask 7 (M3, G12). Which failure definition should the help show?** — Recommended and **taken (ruling 16)**: the server's sentence, word for word; its correction to the `failure_events_v` rule (critical or degraded severity, or a failure mode with no severity yet; incipient excluded; repeat incidents once) is backend item B1. Because one source keeps this page, the reliability trend report and its export in step, and the browser must not write a competing definition.

#### Doc-code gaps this page touches (`.claude/Skills/downtime-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| G1 default window 30 d vs 7 d | Band default Last 30 days | Kept; recorded with page 13 (its ruling 30) |
| G3 one repair column in DECISIONS 3.3 and guide §7.3; two in code; server label "mean downtime to restore" | Both columns side by side under their full names; the server label is not on screen | Kept (ruling 17); guide §7.3 at the records step |
| G4 one 60 s threshold vs per asset class | Which short stops are failures | Source named, no value (ruling 18) |
| G12 failure = work order or unplanned stop with a failure code (DECISIONS 2.7) vs confirmed failures by severity in code | The server's on-screen definition still uses the older wording | Shown as sent; backend B1 (ruling 16) |
| New (for the skill's list): MTTR reason when nothing was restored | "No repair evidence" for a unit with no restored failure (`ZERO_REASON.mttr`) | Help explains; backend B3 (ruling 20) |
| New (cross-page): page 13 ruling 16's calendar MTBF reason "Reliability shows MTBF by unit" | Calendar-basis units have no row here | Recorded for page 13's build (ruling 25) |

No point remains where no option could be recommended.
