### SME & functional check — Enhanced historian (`/enhanced-historian`)

Question the page answers: What did these plant signals (rates, counters, machine states) actually deliver over this period, sample by sample, and was anything missing?

Readers and decisions:
- admin (SuperAdmin), the only reader today:
  - checks that a signal delivers at its expected cadence after setting up a connection;
  - compares the throughput and machine-state signals around a stop or a derived stop;
  - exports samples for the data engineering team when a message looks wrong.
- farid (reliability engineer) and leila (production engineer) would use the same trend as evidence for a stop or an investigation, but are refused (Ask 59.1).
- reza, sara, neda: refused.
- omid: refused by both gates.

Basis:
- stored samples per signal (`POST /v2/signals/{id}/preview`, newest revision of each), at most 31 days per request, up to five signals;
- boundary samples outside the window are left out;
- lines are thinned to 2000 points for drawing only;
- times on the plant clock, the export in UTC;
- no money, no period figure.

Checked against the code (`historian/*`, the shared date inputs, data table and chart figure) and the before captures (`evidence/pages/59-enhanced-historian/before/`, which scrolls sideways at 390; `pages-demo/…/before-demo/`).

No loss accounting figure is shown (raw samples, not approved actuals), so pla-sme does not run as a table. Its standard "one approved source per boundary; missing stays missing" is cited in Ask 59.1 and ruling 12.

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | Only admin; the engineers who would use it for stop evidence are refused | ask | Ask 59.1: who opens the historian (Recommended: SuperAdmin only, gate and words aligned) |
| U2 | Decision in one line; first figure answers it | "What did these signals do?" The chart is first under the filters | pass | Filters move to the band (ruling 2) |
| U3 | Writer reaches Code / Close | No stops | pass | n/a: not a stop page |
| U4 | Reliability page shows failures, exposure, repair | Not a reliability page | pass | n/a |
| O1 | Band before figures; scope once | Filters inside the card, labelled | fix | Band (ruling 2) |
| O2 | Headline first, breakdown next, records next | Trend, then the samples table | pass | Kept |
| O3 | Definitions behind `?`; tabs only for distinct questions | Two ⓘ | fix | One help per card (ruling 6) |
| M1 | Unit and basis on every figure | Value heading carries the unit; the tooltip shows the plant's digits | pass | Kept |
| M2 | Availability denominator | None | pass | n/a |
| M3 | MTBF / MTTR basis | None | pass | n/a |
| M4 | Schedule classes | None | pass | n/a |
| M5 | Calendar vs scheduled vs period window | A plain calendar window (last 24 h by default), the dates shown in the fields | pass | Kept (§13 rule 14) |
| M6 | Micro-stop | None | pass | n/a |
| M7 | One duration format; plant zone | Times in the entry form without seconds | fix | "13 Nov 10:05:12" (ruling 8) |
| M8 | Glossary words | "Signal", "Samples", "Quality", "Revisions" | pass | — |
| M9 | Lost quantity basis | No loss figure; raw samples only | pass | Help says these are stored samples, not accounted output (ruling 6) |
| M10 | Equivalent downtime | None | pass | n/a |
| C1 | Nothing removed | Every control and figure is listed in "what stays"; the Add button and chips become the field's tick boxes | pass | Ruling 2 |
| C2 | Uncoded stops | n/a | pass | n/a |
| C3 | Not-classified time | n/a | pass | n/a |
| C4 | Ongoing and carry-in | n/a | pass | n/a |
| C5 | Totals include the absent | No totals; state signals are not drawn, and this is not said | fix | Help says so (ruling 6) |
| C6 | Each fact once | Chips, legend and "Samples of" name the signals three times | fix | Chips go (ruling 2) |
| D1 | KPI opens its rows | The chart's rows are the Samples table below | pass | — |
| D2 | Drill list says its filters | n/a | pass | n/a |
| D3 | Stop row opens the event | n/a | pass | n/a |
| D4 | "Not coded" | n/a | pass | n/a |
| D5 | No fake failure list | n/a | pass | n/a |
| D6 | Loss → accounting | n/a | pass | n/a |
| S1 | Loading keeps context | Filters stay; the chart shows loading | pass | Band stays (ruling 2) |
| S2 | Empty says why | "Choose one or more signals to trend." / "No signals are defined yet. Integration administrators …" | fix | Words per Ask 59.1 (ruling 11) |
| S3 | Error keeps panels, retry | Error without Retry | fix | Retry per failed series (ruling 9) |
| S4 | Ongoing | n/a | pass | n/a |
| S5 | Uncoded / unverified / verified | n/a | pass | n/a |
| S6 | Null with reason | "—" for a sample without value or state; "No samples" for an empty signal | pass | Kept |
| S7 | Partial data | Thinning and boundary samples unstated | fix | Help (ruling 6) |
| S8 | MQTT feed gaps visible | A gap in samples is drawn as a flat step; a feed outage reads as a steady value | ask | Ask 59.2: break the line at gaps (Recommended: yes) |
| S9 | Declared plant explained | n/a | pass | n/a |
| S10 | Provisional / Approved once | n/a | pass | n/a |
| R1 | Operator: no access, no money | omid refused by both gates | pass | Eyebrow (ruling 13) |
| R2 | Accountant: no dead buttons | sara refused | pass | — |
| R3 | Verifier | n/a | pass | n/a |
| R4 | Reliability engineer: evidence | farid refused | ask | Ask 59.1 |
| R5 | Separation of duties | Read-only page | pass | n/a |

#### Owner decisions (one per "ask")

1. **Ask 59.1 (downtime U1, R4): Who opens the historian?** — Recommended: **SuperAdmin only, as decided on 18 Oct 2026, with the page's own gate, comment and empty text aligned**. Signals are raw samples, not approved actuals, and the owner chose least privilege for the section. Widening it is a two-line gate change if the owner wants engineers to use trends as RCA evidence.
2. **Ask 59.2 (downtime S8): Break the trend line where samples are missing for longer than the signal's longest bridged gap?** — Recommended: **yes**. Design system §13 rule 11 (never fill gaps) and downtime-sme invariant 13 (a missing bucket is never drawn as a value); the signal already stores that limit.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| DECISIONS 2026-10-12 "Enhanced Historian → signal trends on v2": "every plant member may call" the preview; the page's own gate is `canViewAnalysis`; owner 18 Oct 2026: SuperAdmin only | Three statements of who reads it | Ask 59.1; ruling 13 aligns the code's words |
| `historian-page.test.tsx` "Enhanced Historian page gate (matches the menu: canViewAnalysis)" | The menu is `canReachIntegration` | Test renamed (build-tasks) |
| downtime-sme red flag "trend bucket with no data drawn as 0" (G11) | Here a gap is drawn as the last value, the same fault in another form | Ask 59.2 |

No point remains where no option could be recommended.
