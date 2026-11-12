### SME & functional check — Record a product disposition (`/plans/:planId/periods/:periodId/dispositions/new`, `?supersedes=<id>`)
Question the page answers: What became of this lot (or part of it) made on the period's unit — wide-spec grade, downgrade, transition off-grade, scrap, rework — or how much reworked material came back saleable, when was it produced, and on what evidence, so that a Quality / Lab approver can decide it?

Readers and decisions:
- omid (operator), leila / shirin (production_engineer): record the lot's disposition from the shift's or day's quality result; correct it when a late lab result arrives.
- sara (production_accountant): records dispositions that explain a quality gap in the period's balance (quality loss is driven by approved dispositions on computed periods).
- reza / maryam (manager_approver): record or correct on behalf of production.
- neda (quality_approver): records lab decisions herself; decides other people's on the period page (never her own).
- farid, mina, arman, darya, kamran, bahram, viewer: no disposition role — they meet the "No access" state and the way back to Actuals & quality.

Basis: no ledger, window or revision on this page; the record is scoped by the period's unit (`unitId`) and the chosen product; the quantity is in the product slice's unit; the production interval (default the period's window, plant clock) decides which periods the quantity is shared over, by time; it counts only once approved by `DISPOSITION_APPROVERS`. Grain/basis: the period's own run decides the effect — computed: the approved disposition classifies the measured actuals and drives the quality loss; declared (HDPE-TRAIN Extruder 1): the statement's actual is the production loss event's OT actual, so the measured actuals count only when the event carries none (`domain/accounting/declared-ledger.ts` `actualOf`).

Checked against code only: `dispositions/record-disposition-page.tsx`, `disposition-form.tsx`, `recovery-fields.tsx`, `dispositions-section.tsx`, `model/disposition-form.ts`, `hooks/use-disposition-commands.ts`, `ux-kit/disposition-labels.ts`, `ux-kit/errors/*` (how refusals read), `ux-kit/use-anchor-focus.ts`, `auth/capabilities.ts`, `auth/server-role-sets.ts`; server `v2/quality-dispositions/*`, `quality-dispositions/lot-disposition-rules.ts`, `lot-dispositions.service.ts`, `domain/actuals/period/quality-classes.ts`, `domain/accounting/declared-ledger.ts`, `domain/valuation/economic-view.ts`; `e2e/personas/hdpe-quality.spec.ts`; DECISIONS 2026-10-15 (E3) and 2026-10-16; baseline `evidence/baseline/light-1440/plans__planId__periods__periodId__dispositions__new.png` (admin, 10 Nov). Consistency with the page 11 proposal (`../11-adjustment-form/`) checked for every shared choice. The app was not run, so R1 is a code read.

Only pla-sme applies: the page records the input of the quality loss (E3). No stop, coding or availability figure is on it (downtime-sme: nothing to check); no investigation link (rca-sme: nothing to check). An "ask" row is resolved by D12 with the recommended answer and marked **Ruling (D12)**. Ruling numbers refer to `what-goes-what-stays.md`.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Today (baseline): breadcrumb, h1, a one-line window sentence, then the fields; the whole form fits at 1440 × 1024. Proposal: header, band, the declared note, then the card; the buttons near 910 px at 1440, still in the first screen. | pass | Rulings 1, 2, 4, 6. |
| U3 | Every element serves a named reader | Each field serves the recorder and the approver. The breadcrumb's "Plans" step serves no decision here (the sidebar has Plans and Period accounting) and its last step repeats Cancel. | ask | **Ruling (D12)**: see Ask 1 (rulings 1, 3). |
| U4 | Work actions where the decision is made, role-correct | Record / Propose the correction on this form for `DISPOSITION_WRITERS`; approve / reject on the period page for `DISPOSITION_APPROVERS`, never the author (server SEPARATION_OF_DUTIES; SuperAdmin bypass). Kept. | pass | — |
| O1 | Question → answer → drill | Field order: product, lot, kind, class, quantity, interval, lab release, evidence, note — a lot is identified, classified, timed and evidenced. In one flat grid the lab release sits in the interval's run and the recovery mode breaks the rows. | fix | Three titled parts; Lab released into "Evidence (optional)" (ruling 6). |
| O2 | Statement rows in owner's order | Not on this page. | pass | — |
| O3 | Scope stated once, before the figures | The period window twice (sentence and the default interval), the zone twice; the unit not named, although the disposition is recorded on it. | ask / fix | Fix: window only in the fields, zone in the shell. **Ruling (D12)**: see Ask 2 — the read-only band names "29 Oct · Day" and the unit (ruling 2). |
| O4 | Hands on in work order; back links keep context | Save and Cancel return to Actuals & quality with the period page's query (`supersedes` dropped); the navigation state (event origin, grid filters) is lost; the new row is not pointed at. No foot strip (one question). | ask / fix | Fix: state handed in and back (ruling 14). **Ruling (D12)**: see Ask 3 — the return lands on the new row when it is in this period's list (ruling 14). |
| M1 | Labels match GLOSSARY and statement labels | Class labels from `DISPOSITION_CLASS_LABELS` (E3 words: wide-spec grade, downgrade / off-grade, transition off-grade, scrap, rework / recycle, recovered from rework). Kept. | pass | — |
| M2 | Unit once per heading; currency named | "Quantity (t)": the product slice's unit in the label; each Recovers option names its own unit. No money. Unit assumed "t" when the slice has none (see S4). | pass | — |
| M3 | Signs as the server sends them | Quantity must be above zero (browser and server); no signed figure on the page. | pass | — |
| M4 | Basis on screen or in the dialog | Nowhere: that the production interval, not the lab release, aligns the actuals; that the quantity is shared by time over the periods the interval overlaps; that it counts once approved and the periods are recalculated. Only "A Quality / Lab approver … approves it" is said. | fix | Help "Fields" and "Who decides" (ruling 5). |
| M5 | Every percentage names its whole | No percentage on this page. | pass | Not on this page. |
| M6 | Same word, same server field | "Recovery of reworked material" uses the statement's word "recovery" (an offset of output above the baseline rate, kind `gain`) for a recovered quantity that is reported, not credited against the plan (DECISIONS 2026-10-15). | fix | Box reads "Recovered from rework" (the class label the period table shows); the help says it is not the statement's "Verified recovery" (rulings 5, 8). |
| M7 | OEE kind / availability scope | Not on this page. | pass | — |
| M8 | Dates and digits follow plant settings | Date fields in the plant calendar and entry format ("29/10/2026"), times on the plant clock (`DateTimeInput`); the sentence printed "(+03:30 Asia/Tehran)" twice; Recovers options print raw decimals. | fix | Zone only in the shell, "29 Oct · Day" in the band (ruling 2); option quantity in plant digits (ruling 10). |
| C1 | Everything of today is in "what stays" | Every field, option, default, validation, payload field, state text, button and test id is listed. Leaving: the breadcrumb and the window sentence (to the band and the help); the fixed alert title (to the code's title). | ask | **Ruling (D12)**: see Ask 1 (rulings 1–3, 13). |
| C2 | Warnings stay visible | The refusal alert, every field error, the "No access" and "cannot be corrected" states stay on screen; the declared effect becomes an on-screen note; no warning moves into the help. | pass | Ruling 4. |
| C3 | Identity checkable | Not on this page. | pass | — |
| C4 | Optional rows when non-zero | Not on this page. | pass | — |
| C5 | Export rules and disabled reasons kept | No export. Disabled without a reason: Product on a correction, the primary while saving; an empty Product list on a period without slices. | fix | Reasons, "Recording…" / "Proposing…" (ruling 9). |
| D1 | Every KPI, tile, bar, row drills | No KPI or figure on this page; the recorded row is reached on the period's Actuals & quality, where the form returns. | pass | Not on this page. |
| D2 | Drills keep the scope | The return keeps the period page's query; the correction link carries it in. | pass | Plus the navigation state (ruling 14). |
| D3 | A figure without a target says why | Not on this page. | pass | — |
| D4 | Target total matches the source basis | Not on this page. | pass | — |
| D5 | Event ↔ accounting links survive | The period page's event origin is lost on the round trip (see O4). The form sends no `productionEventId` (the DTO accepts one); no event link exists today, none is added. | fix | Navigation state kept (ruling 14); the event link flagged for the owner in `build-tasks.md` (capability). |
| S1 | Incomplete: share and periods left out, once | Not on this page. | pass | — |
| S2 | Provisional marker rules | Not on this page (the record reads "Waiting for approval" on the period page). | pass | — |
| S3 | Empty names what is missing | Recovers with no approved downgrade, transition off-grade or rework shows only "— choose the original disposition —"; a period without slices shows an empty Product list. | fix | Empty reasons (rulings 9, 10). |
| S4 | Unknown is stated | The quantity unit falls back to "t" when the product slice has none, and "t" is sent as `uom`. | ask | **Ruling (D12)**: see Ask 5 (ruling 17). |
| S5 | Mixed units / currencies | One product, one unit; a recovery must use its original's unit (server UOM_MISMATCH), whose refusal text speaks of "the plan or rate". | fix | Context text for UOM_MISMATCH (ruling 13). |
| S6 | Declared mode | On a declared period an approved disposition does not move the statement's actual good production (OT actual first, `actualOf`); the form says nothing. | ask | **Ruling (D12)**: see Ask 4 — one warning note under the band on periods whose own run is declared, the fallback in the help (rulings 4, 5), as page 11. |
| S7 | Mixed-regime window | Not on this page (one period). | pass | — |
| S8 | Loading keeps labels; one error per request with Retry | Period error without Retry; a failed correction read loads for ever; the Recovers list shows no loading or error. | fix | Band and card skeletons, Retry on both page reads, Recovers states (rulings 10, 12). |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ neda) | Code read per role (map "By role"): writers get the form, farid gets "No access" and the band-end way back; neda records and later decides others'. Live check at build on HDPE-TRAIN. | pass | Live check at build. |
| R2 | omid: no money, layout reads without it | No money on the form; omid's way back (Actuals & quality) is the one section he reaches. | pass | — |
| R3 | Approve / certify / submit follow role sets | The form follows `DISPOSITION_WRITERS` (`canWriteDispositions`, mirrored by `server-role-sets.test.ts`); the "No access" text names the same five roles; deciding stays on the period page with `approvalAccess`. | pass | — |
| R4 | Finance inputs not editable | No valuation input on this page (the economic view prices dispositions from finance rates elsewhere). | pass | — |

#### SME findings beyond the table (E3 practice)

| # | Finding | Verdict | Change |
|---|---|---|---|
| E3-1 | Accepted rework is not good output: the form must not suggest that rework restores first-pass good. Today only the recovery box label says "first-pass good is not changed"; the Rework class says nothing. | fix | Help "Fields": Rework / recycle — quality loss, accepted rework is not good output; Recovered from rework — reported, not credited against the plan (ruling 5). |
| E3-2 | Wide-spec grade is conforming (good, reported apart), unlike the other four classes. The option label says "(ordered, good)"; kept, and the help says it counts as good production. | pass | Ruling 5. |
| E3-3 | The production interval, not the lab release, aligns the actuals; a lot spanning periods is shared by time and listed on each period it overlaps. The lab release field sits in the interval's run today. | fix | Lab released into Evidence; help "Produced from, to" (rulings 5, 6). The return anchor is used only when the interval overlaps this period (ruling 14). |
| E3-4 | A default class ("Downgrade / off-grade") pre-selects a quality decision. | ask | **Ruling (D12)**: see Ask 6 (ruling 16). |
| E3-5 | A correction may be saved without new evidence, although it usually follows a late lab result. | ask | **Ruling (D12)**: see Ask 7 (ruling 18). |
| E3-6 | Recovers offers only the 200 newest approved dispositions of the unit, silently. | ask | **Ruling (D12)**: see Ask 8 (rulings 10, 19). |

#### Doc–code gaps noticed

- `plans/DECISIONS.md` (Marun E2E entry, "Not changed, for the owner") says operators cannot record a disposition in the UI and that there is no "Correct this disposition" action; both were built later (same file, entries on `canReachPeriodQuality` and "Correcting an approved disposition"). The code is the behaviour.
- The hooks comment calls the recorders "an operator or production engineer"; the role set has five roles (`DISPOSITION_WRITERS`).

#### Owner decisions (one per "ask"), resolved by D12

1. Breadcrumb, back link and fixed alert title go; the form leaves by Cancel and, without the form, by "Actuals & quality ↗" at the band end — Recommended: yes, because the owner's header rule is eyebrow + title and "no duplicate actions"; pages 10 and 11 did the same. **Ruling (D12)**, rulings 1, 3, 13.
2. Name the unit (new on this page) in a read-only period band — Recommended: yes, because the disposition is recorded on that unit and pages 10 and 11 name the period the same way (unit × day). **Ruling (D12)**, ruling 2.
3. Return to the new row — Recommended: yes, `#disposition-<id>` when the saved interval overlaps the period's window (else the list as today), with the navigation state round trip, because the saved row is the feedback and the period page already has the anchor (page 11 ruling 12, design system G07). **Ruling (D12)**, ruling 14.
4. Say on screen that a declared period's statement takes its actual from the production loss event — Recommended: yes, one warning note, because the recorder would otherwise expect the shortfall to move (invariants 1, 19; `actualOf`); same note as page 11. **Ruling (D12)**, ruling 4.
5. Unit fallback "t" when a product slice has no unit — Recommended: keep on this page and flag to backend / data, because blocking the save is a new rule and the body needs a unit (pla-sme invariant 10 asks the data to carry it). **Ruling (D12)**, ruling 17.
6. Default class "Downgrade / off-grade" — Recommended: keep, because an independent Quality / Lab approver releases the decision (ISO 9001 §8.7, DECISIONS 2026-10-15) and removing it adds a validation. **Ruling (D12)**, ruling 16.
7. Evidence on a correction stays optional — Recommended: keep, because the server contract has it optional and the approver judges the evidence. **Ruling (D12)**, ruling 18.
8. Recovers beyond 200 approved dispositions — Recommended: say so now, search or "load more" as backlog, because a search is a new capability (owner's call) while an unstated truncation breaks design system §13 rule 15. **Ruling (D12)**, rulings 10, 19.
