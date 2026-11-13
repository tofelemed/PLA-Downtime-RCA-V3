### SME & functional check — Event Hub list (`/events`)

Skill: `downtime-sme` §6 (main skill). The page shows no investigation workspace and no statement, so `rca-sme` and `pla-sme` are not run as tables; their two touch points (the investigation chip, the declared loss column) are covered in rows M8, M9 and S9.

Question the page answers: Which events of these units and this window are there, which are still running or still need a reason, and how much downtime do they add up to on the accounting basis?

Readers and decisions:
- **omid** (operator, on shift) → see what is running now, close a stop, give each stop a reason ("To code"), record a missed stop ("New event").
- **leila** (production engineer), **shirin** (production engineer, verifier) → find stops to merge or split, code in bulk, open stops to verify others' coding.
- **reza** (manager approver) → how much downtime the window holds and whether it is provisional; whether the coding backlog is cleared before approving; the RCA trigger policy.
- **farid** (reliability engineer) → find repeat and duplicate stops, long stops, the stops behind an investigation.
- **sara** (production accountant), **neda** (quality approver) → read events and open their accounting; no write.
- **admin** → all of it.

Basis: `GET /v2/production-events` (keyset, 20 a page, events **overlapping** `[from, to)`, newest first by default; superseded and retracted hidden unless asked), `GET /v2/reports/downtime` (union seconds of the **calculated periods starting** in the window, provisional flag, coverage), current stops `GET /v2/production-events?isOpen=true&physicalStates=open&limit=50` every 30 s (live, not windowed), export `GET /v2/production-events/export`. Plant zone named once by the shell; URL and export stay UTC ISO. Checked against the code (files in `what-goes-what-stays.md`) and the before captures (HDPE-TRAIN declared: admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid at 1440; demo plant computed: 1440 and 390).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | See "Readers and decisions". | pass | — |
| U2 | Decision in one line; first figure answers it | Filters, then an untitled "Downtime" figure, then current stops, then the list. The figure is unlabelled as to basis and opens nothing. | fix | Band first, then "Window figures" with "Total downtime" and its drill, then current stops, then the list (rulings 2, 5–8). |
| U3 | Ongoing / uncoded: Code / Close stop in one click | Inline "Code" on uncoded rows (writers), "Close stop" and "Code" on each current-stop card; "To code" one click. On a computed plant no count shows how many stops wait. | ask | Kept (rulings 9, 14); Ask 3 adds "Stops to code" on computed plants. |
| U4 | Reliability page shows failures, exposure, repair | Not a reliability page; "Repeat incident" chip and the two switches find repeats and duplicates. | pass | n/a: list page; kept. |
| O1 | Band before figures; scope once | The filters come first but as a loose row; Export and "RCA trigger settings" sit in the header, away from the scope. | fix | `PageBand` "Event Hub scope", exits at its far end (rulings 1, 2). |
| O2 | Headline first; breakdown; records last | Figure, live stops, records: right order, three card looks. | fix | Same order in one card look (rulings 5, 9, 10). |
| O3 | Definitions behind `?`; tabs only for distinct questions; foot strip | ⓘ on the Window field and on the States column; no tabs. | fix | One help per card (ruling 11); no tabs or foot strip (ruling 21). |
| M1 | Unit and basis on every figure | "Downtime" duration with no basis; declared tonnes with the unit only in the screen-reader label, 3 decimals. | fix | "Total downtime" with its basis in the help (ruling 6); "Declared loss (t)", two decimals (ruling 16). |
| M2 | Availability names its denominator | No availability here. | pass | n/a. |
| M3 | MTBF / MTTR basis | Not here. | pass | n/a. |
| M4 | Schedule classes separate | Each row shows its class (Planned, Unplanned, External, Not classified); Total downtime is labelled as a total, the classes are on page 13 (one drill away from the stops). | pass | Help names the classes it includes (ruling 11). |
| M5 | Calendar vs period window clear | The figure sums calculated periods **starting** in the window; the list shows events **overlapping** it; said nowhere. | fix | Help says both and why they differ; the drill says so (ruling 8). |
| M6 | Micro-stop inclusion stated | Total downtime includes micro-stop time; not said. | fix | Help: "includes micro-stops; the class breakdowns on Downtime analysis exclude them unless ticked" (ruling 11). |
| M7 | One duration format; plant zone | `DurationText` everywhere; Start in the short plant form; production-loss Duration "2026-10-30"; shift options in entry format. | fix | "Production day" (ruling 17); short shift options (ruling 20). |
| M8 | Glossary words; one word for uncoded | "Event" for the list, "stop" in current stops and To code (glossary). Uncoded is "—", "Uncoded" and "Not coded" on one screen; "Type" here vs "Kind" on the event page. | ask | Ask 2 ("Not coded"); "Kind" (ruling 13). |
| M9 | Lost quantity basis | No stop tonnes (right: a stop's loss is on its event page as attributed lines). Declared rows show OT's declared planned / actual / shortfall as "Planned / Actual / Lost". | fix | "Declared loss (t)" in the glossary's word, never "Lost" (ruling 16). |
| M10 | Equivalent downtime apart | Slowdowns list their own duration in their row; nothing is added to the stop figure (the server's figure is stopped time). | pass | — |
| C1 | Nothing removed | Every filter, column fact, action, dialog and role gate is in "What stays"; More filters moves into the band; ⓘ texts move into help. | pass | — |
| C2 | Uncoded stops present | Listed with Code; "To code" preset; declared to-code count. | pass | Ask 2 word; Ask 3 count on computed plants. |
| C3 | Not-classified time present | "Not classified" under the kind; Schedule filter offers it. | pass | — |
| C4 | Ongoing and carry-in present | Current stops (live) and "Ongoing <elapsed>" in Duration; an ongoing stop sorts as the longest. | pass | `OngoingText` with the live glyph (ruling 9). |
| C5 | Totals include the absent | "Only calculated periods are counted." when periods are missing; "No accounting period starts in this window…" at zero coverage. | pass | One warning note (ruling 7). |
| C6 | Each fact once | "Ended" / "Coded" on every row beside Duration and Reason; "Current stops (n)" over n cards; "0 selected"; "Lost" vs "Shortfall"; three empty columns. | fix | Rulings 9, 12, 14, 16. |
| D1 | Each KPI opens its stops | "Downtime" and "Production loss to code" open nothing. | fix | "Stops ↓" and "List ↓" in-page (ruling 8). |
| D2 | Drill states its filters and why it can differ | No drill today. | fix | The drill clears the filters the figure ignores; help explains period-start vs overlap (ruling 8). |
| D3 | Row opens the event; Back keeps filters | Row and start link open `/events/:id` with the list's address. | pass | Kept. |
| D4 | Not coded opens uncoded with Code | "To code" lists the uncoded stops (computed) or production-loss days (declared) of the units and window, Code on each. | pass | — |
| D5 | No fake failure list | No failure figure here. | pass | n/a. |
| D6 | Loss → accounting; Start investigation where seen | "View accounting ↗" on each row with a period; investigation chip links the investigation; "Start investigation" lives on the event page (page 30), not on the list (a list of mixed events shows no loss). | pass | Kept. |
| S1 | Loading keeps context | Band usable; each card its own skeleton. | pass | Ruling 22. |
| S2 | Empty says why; reset offered | "No event matches the filters in this window." even with no filter; Reset filters in the band. | fix | "No events in this window." without filters (ruling 19). |
| S3 | Error keeps the other panels | Figure, current stops and list each fail on their own with Retry. | pass | Ruling 22. |
| S4 | Ongoing reads "Ongoing <elapsed>" | Yes, from `elapsedSeconds`. | pass | — |
| S5 | Uncoded, unverified, verified, pending distinguishable | Coding in Reason; verification only as a filter ("Verified" / "Not verified"); investigation chip. | pass | Verification is shown on the event page (page 30). |
| S6 | Null "—" with reason; no zero fill | The figure reads "—" when no period starts in the window, with the note; the declared count "—" on error. | pass | — |
| S7 | Partial data stated | "Only calculated periods are counted." | pass | Ruling 7. |
| S8 | MQTT feed gaps visible | Source column names MQTT / PI; source conflicts and quarantine are per event (page 30) and on Integration. | pass | n/a on the list. |
| S9 | Declared plant: declared loss by reason, cross-check named | Production-loss rows carry OT's declared figures; "To code" lists production-loss days; the cross-check lives on the period page. | fix | "Declared loss (t)" (ruling 16); help says stops add no loss line on a declared plant. |
| S10 | Provisional / Approved once | Muted word under the figure. | fix | One status badge in the card head (ruling 6). |
| R1 | Operator: Code / Close, no money, no export | omid: Code, Close stop, New event, selection; no money on the page; Export CSV is offered and its cost column is empty for him (server). | pass | Kept; noted, not a money leak. |
| R2 | Accountant read-only, no dead buttons | sara and neda: read-only chip, no selection, no Code or Close; Export and "View accounting ↗" only. | pass | Chip moves to the Events card head (ruling 10). |
| R3 | Verifier | Not on the list (Verify coding is on the event page). | pass | n/a. |
| R4 | Reliability engineer | farid: writer; finds repeats, duplicates, long stops. | pass | — |
| R5 | Separation of duties with a non-admin | No decision with independence on this page. | pass | n/a. |

#### Owner decisions (one per "ask")

1. **Ask 1 (red flag "Current stops listing non-stop events", G5): Should "Current stops" ask for open stops only?** — Recommended: **yes**, on the Event Hub and the Downtime overview, because the glossary keeps "stop" for downtime events and "Close stop" is a stop command; today's captures show only stops in the panel (the 13 Nov record misread the demo's two stops), so nothing changes on screen now.
2. **Ask 2 (M8, G7): One word for an event without a reason: "Not coded"?** — Recommended: **yes**, through the Event Hub's one coding label, because three words for one fact on one screen break design system §13 rule 5, and the analysis pages, current stops and exports already say "Not coded".
3. **Ask 3 (U3, C2): A "Stops to code" tile on computed plants?** — Recommended: **yes**, because the declared plant already has the parallel tile and the Dashboard the same count; uncoded stops stay one click away on every plant.

#### Red flags (downtime-sme §7) seen on this page

| Red flag | Seen | Handling |
|---|---|---|
| "Current stops" listing non-stop events | Possible by the query; not on screen today | Ask 1 |
| KPI tile that opens nothing | "Downtime", "Production loss to code" | Ruling 8 |
| Durations in mixed formats | A date in the Duration column | Ruling 17 |
| Status red as a series colour | None | — |
| Edit or Code buttons for sara | None (hidden by `canWriteEvents`) | Kept |

#### Doc-code gaps this page touches (`.claude/Skills/downtime-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| G1 default window 7 d (DECISIONS) vs 30 d (code) | The Event Hub's default is the user's remembered preset, else 30 days (`window-preference.ts` `DEFAULT_WINDOW_PRESET`; the hook's comment still says 7 days) | Kept; the stale comment is fixed in the build (one line) |
| G5 current stops query has no kind filter | Panel and "Close stop" | Ask 1; `plans/DECISIONS.md` 13 Nov entry corrected at the records step (the demo's open events are stops) |
| G7 three words for uncoded | "—", "Uncoded", "Not coded" | Ask 2 |
| G9 Total downtime includes micro-stops, breakdowns do not | The figure here is Total downtime | Help sentence (ruling 11) |

No point remains where no option could be recommended.
