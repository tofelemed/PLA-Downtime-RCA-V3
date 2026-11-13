### SME & functional check — Event form (`/events/new`, `/events/:eventId/edit`)

**Decision the page supports:** record a stop (or another production event) with its times and reason, or correct one, so that the stop list, the coding gate and the accounting are right.

**Readers:**
- **omid** (operator): records, times and codes stops on shift, with one reason.
- **leila** (production engineer) and **farid** (reliability engineer): correct times, coding and failure detail, and split a stop across reasons.
- **reza** (manager approver): the same; he also verifies others' coding on the event page, not here.
- **admin**: all of it.
- **sara** (production accountant) and **neda** (quality / lab approver): read events only, so the gate.
- **shirin** (independent verifier, production engineer): writes too; she verifies on the event page.

**Basis:**
- the requests: `POST /v2/production-events` (idempotent) and `PATCH /v2/production-events/:id` (`If-Match`, 412 review; 409 `SOURCE_OWNED`; 403 `REASON_SPLIT_ROLE`; 422 field errors);
- the impacted-periods preview: `GET /period-summaries` of the unit over the typed interval;
- writers: `EVENT_WRITERS`; splitters: `REASON_SPLITTERS`;
- times are typed on the plant clock and sent in UTC; no money on the form.

Checked against the code (files in `what-goes-what-stays.md`) and the before captures:
- new: admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda and omid;
- edit: admin at 1440 and 390, the HDPE Extruder 1 gearbox stop of 17 Oct.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | See "Readers". | pass | — |
| U2 | The decision fits in one line and the first figure answers it | No figure: the first thing is the reason picker for a stop (E-3). The edit title names the stop in the entry format. | fix | Short plant date in the title (ruling 2); Coding stays the first part (ruling 5). |
| U3 | Ongoing or uncoded stops: Code / Close stop in one click | The form is the coding place for a whole event; Code and Close live on the list and the event page. "End (empty = still ongoing)" records an ongoing stop. | pass | n/a: no list of stops here. "— not coded —" names an uncoded save (ruling 12). |
| U4 | A reliability page shows failures, exposure and repair evidence | Not a reliability page. The failure detail is entered here, and its severity decides MTBF. | pass | n/a; the severity words stay ("counts in MTBF", "not a failure"). |
| O1 | Band (scope) before figures, scope stated once | No band; the unit is a field (new) or in the title (edit). | pass | No band (ruling 3). |
| O2 | Headline first; breakdown next; stop records last | One long grid with no parts; the impacted periods appear and disappear above the buttons. | fix | Titled parts in work order, with Impacted periods last above Save (rulings 5, 24). |
| O3 | Definitions behind `?`, not paragraphs; tabs only for distinct questions; foot strip | A description sentence in the header; long hints ("Empty = the reason code's default" ×2); no help. | fix | One help per card (ruling 29); the header sentence goes (ruling 1); no tabs or foot strip (ruling 30). |
| M1 | Every figure has its unit and basis | Duration as `DurationText`; "Output lost (%)"; tonnes "(t)"; the quantity unit is labelled "Unit", like the event's unit. | fix | "Quantity unit" (ruling 17). |
| M2 | Availability names its denominator | No availability. | pass | n/a. |
| M3 | MTBF / MTTR basis and failure definition | The severity options say which count in MTBF; Incipient is "not a failure". | pass | Kept; the help repeats the rule (ruling 29). |
| M4 | Schedule classes separate | One select with Planned, Unplanned, External, Not classified; "— default —". On edit, the default choice is silently ignored. | fix | "— from the reason code —", offered on edit only while the stored value is empty (rulings 12, 13). |
| M5 | Calendar window vs scheduled time vs period window | The impacted periods are the overlapping production periods; the entry dates do not say so. | fix | Short dates; the help says the list holds periods that overlap the typed interval, an open end running to now (rulings 23, 29). |
| M6 | Micro-stop inclusion and threshold | Not on the form; a short stop is recorded the same way. | pass | n/a. The help says a stop under the unit's micro-stop threshold counts as a micro-stop in the figures, with no plant value printed (G4). |
| M7 | One duration format; plant zone named once | `DurationText` for the stored duration. The zone shows in the shell and twice more as "Plant time (Asia/Tehran)". | fix | Zone once, in the Time part's hint (ruling 8). |
| M8 | Glossary words | h1 "New event" (kinds mix); the edit title "Stop from …" for a downtime event; uncoded reads "— none —" here, but "Not coded" on pages 13–17 and "Uncoded" on the chip. | fix | "— not coded —" (ruling 12). The chip's word is page 29's (G7). |
| M9 | Lost quantity basis | No stop tonnes on the form. The declared "Production loss" kind takes Planned / Actual / Shortfall tonnes, the OT figures of that day event. | pass | Kept; the identity hint stays a warning line. |
| M10 | Equivalent downtime apart from stopped time | "Reduces output (unit keeps running)" with "Output lost (%)"; the slowdown's measured or % loss. | pass | The help says a reduced-output stop is a rate loss, shown as equivalent downtime and never as stopped time (ruling 29). |
| C1 | Nothing removed | Every field, notice, dialog, button, draft rule and gate is listed in "What stays". | pass | — |
| C2 | Uncoded stops present | Saving without a reason makes an uncoded stop; "Investigation pending" is offered. | pass | Wording (ruling 12). |
| C3 | Not-classified time present | "Not classified" is a schedule class option. | pass | — |
| C4 | Ongoing stops and carry-in present | Empty End = ongoing; the edit view shows "Ongoing <elapsed>" from the server. | pass | "Stored duration: Ongoing …" (ruling 9). |
| C5 | Totals include the absent | No totals. The impacted periods name a period with no plan ("No approved plan covers this period"). | pass | Kept. |
| C6 | Each fact once | Title twice (crumb + h1); zone three times; the source in the banner and on every owned field, with the field name again; "default" twice. | fix | Rulings 1, 6, 8, 12. |
| D1 | Each KPI opens its rows | No KPI. | pass | n/a. |
| D2 | A drill list says which filters it carries | No drill list. | pass | n/a. |
| D3 | A stop row opens the event page; Back returns with the filters | Save opens the event page. "Keep draft and close" returns to the list as left (new) or to the event (edit); the breadcrumb also led back. | pass | The breadcrumb goes; the button keeps the context (ruling 1). |
| D4 | "Not coded" opens the uncoded stops with Code | Not on this page. | pass | n/a. |
| D5 | MTBF and failure counts | Not on this page. | pass | n/a. |
| D6 | Loss shown → accounting link; Start investigation | No loss figure. The impacted periods link to their period pages (G-2(a)); the approved ones open the approved view. | pass | Kept. |
| S1 | Loading keeps the context | Edit: "Edit event", a skeleton, then the form; the preview has its own loading line. | pass | — |
| S2 | Empty says why | Preview: "No production period overlaps this interval (no accounting is affected)."; nothing shows before a unit and a start are typed. | fix | "Choose the unit and the start to see the periods this event touches." (ruling 24). |
| S3 | Error keeps the other panels, with retry | Load error with Retry. A refusal is one long string. The preview error stays inside its part. | fix | `FriendlyErrorAlert` (ruling 19). |
| S4 | Ongoing | "Ongoing <elapsed>" from the server on edit; "End (empty = still ongoing)". | pass | — |
| S5 | Uncoded, unverified, verified, investigation pending distinguishable | Investigation pending is a checkbox. A verified stop's verification is not shown, and saving a coding change clears it silently. | ask | Ask 3: one line in Coding / Failure detail (ruling 25). |
| S6 | Null figures with the reason; no zero fill | An empty impact shows "Stops the unit"; an empty asset reads "— not recorded —", failure fields "— not known yet —". | fix | "— not stated (counts as stopping the unit) —" (ruling 14). |
| S7 | Partial data | The preview's plan-less period is named; no partial figures. | pass | — |
| S8 | MQTT feed gaps, source events | A source event: banner, read-only interval, "From <source>" with Override…; already overridden fields still say "From State engine". | fix | Source badge and head line; "Already overridden" on the field (ruling 6). |
| S9 | Declared plant | The manual "Production loss" kind: Planned / Actual / Shortfall (t), OT status, the identity hint; on edit a tonnes split with Recovery for splitters. Stops of the declared unit add no loss line; the form shows none. | pass | Tonnes hint to 2 decimals (ruling 27). |
| S10 | Provisional / Approved once | The preview's badge per period ("Approved", "In review", …). What saving does to an approved period is not said. | ask | Ask 2: one warning note under the list (ruling 24). |
| R1 | Operator: Code / Close visible, no money, no export | omid gets the form with one reason; no money anywhere. | pass | — |
| R2 | Production accountant: read-only, no write controls | sara and neda get the gate "No access", with no way back once the breadcrumb goes. | fix | Gate eyebrow and "Event Hub" link (ruling 22). |
| R3 | Verifier | Verification is on the event page, not here. Editing someone's verified coding clears it with no word. | ask | Ask 3. |
| R4 | Reliability engineer | farid edits the failure detail and splits reasons. | pass | — |
| R5 | Separation of duties with a non-admin persona | The form records; it does not verify. The split is refused for operators by the server (403) and closed on screen with its reason. Checked as omid (no split) in code; shots show the same form. | pass | Prove with omid and leila at build (a split stop needs test data, owner's go). |

#### Owner decisions (one per "ask")

1. **Ask 1 (not a check row: the standing form rule meets a draft-keeping form):** the shared leave prompt with draft words, "Leave, keep the draft". — Recommended **(a)**, because the shared rule applies to every form. Its "Leave and discard" would be false here, and an unsaved stop is not recorded (the coding gate and the accounting never see it).
2. **Ask 2 (S10; pla-sme C2):** one warning note when the impacted periods include an approved or in-review period. — Recommended **(a)**, because the server opens a change proposal for an approved revision and marks a submitted one "inputs changed" (`workflow-revision-hooks.ts`). Saving there has an audit effect the badge alone does not say.
3. **Ask 3 (S5, R3):** show who verified the coding and who validated the failure detail, and that saving a change clears it. — Recommended **(a)**, because of downtime-sme invariant 17 (coding and verification are separate facts) and R3 / R5 (separation of duties). The server clears it silently (`verificationReset`), and the names are already in the event.

#### Doc-code gaps this page touches (`.claude/Skills/downtime-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| G7 three words for an uncoded stop | The picker's "— none —" | "— not coded —" here (ruling 12); the chip's "Uncoded" stays page 29's |
| G4 one 60 s micro threshold vs per asset class | The form records any length | The help says "below the unit's micro-stop threshold" and prints no value |
| G2 duration format | `DurationText` for the stored duration | Kept (DECISIONS 2026-11-13 "One duration format") |

#### Cross-area note (pla-sme, for the impacted periods and the declared figures)

| # | Check | Here | Verdict |
|---|---|---|---|
| M2 | Unit once per heading | "Planned (t)", "Actual (t)", "Shortfall (t)" | pass |
| M8 | Plant dates, zone once | Entry dates in the preview → short plant form (ruling 23) | fix |
| C2 | Warnings stay visible | The identity hint stays; the approved-period consequence is not said | ask (Ask 2) |
| D5 | Event ↔ accounting links survive | Period links, approved view, Back there returns here | pass |
| S6 | Declared mode | The production loss's figures and the tonnes split with Recovery | pass |
| R2 | omid: no money | None on the form | pass |

No point remains where no option could be recommended.
