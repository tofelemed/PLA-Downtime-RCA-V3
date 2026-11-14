### SME & functional check — Production rules (`/master-data/stop-policy`, `/master-data/unit-impact-rules`, `/master-data/unit-state`)

Question the pages answer: Which rules turn the unit's state and its stops into counted downtime — how stops are derived, merged and grouped, which short stops are micro-stops, how one asset's stop affects its unit, how the state signal maps to running, stopped or unknown time — and which version of each is in force, since when, and by whose approval?

Readers and decisions:
- reza (manager_approver) → records policy versions and mapping versions; approves or refuses others' impact-rule drafts; checks that the settings in force match the plant's practice before a period is calculated.
- farid (reliability_engineer) → drafts impact rules (which asset stops the unit, which standby holds it); needs the micro-stop threshold and incident window behind MTBF and failure counts; today refused on the policy and unit state (Ask 51.2).
- leila (production_engineer), sara (production_accountant), neda (quality_approver) → today refused; leila verifies coding and reads the Downtime pages these settings shape; sara reads the transition loss the grade-change allowance decides (Ask 51.2).
- bahram (master_data_admin), TenantAdmin → read the policy and unit state; bahram drafts impact rules.
- mina (integration_admin) → records state mapping versions for the feed the data engineering team publishes (Forge only subscribes).
- omid (operator) → Standby equipment only (page 47); lands on a refusal today (Ask 51.1).
- admin (SuperAdmin) → everything; its own impact-rule approvals are self-decided.

Basis: `GET /v2/{stop-event,micro-stop,transition-allowance}-policies/current` (one `oee_policy` version per scope, every member), `POST` by `manager_approver` (approved, effective now or a commissioning instant); `GET /v2/derived-stops/preview` (≤ 7 days, nothing written); `GET|POST /v2/unit-impact-rules` (+ `/approve`, `/retire`; maker-checker, 20 per keyset page); `GET|POST /v2/unit-state-mappings` (+ `/coverage`, ≤ 31 days). No money. Plant zone named once in the shell. Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/51-production-rules/before/`, `…/unit-impact-rules/before/`, `…/unit-state/before/`, `pages-demo/51-production-rules/before-demo/`).

The pages set downtime rules, so Table A runs the downtime-sme checks. The grade-change allowance changes the plan ledger's transition loss, so Table B runs the pla-sme checks that apply.

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | reza records and approves; farid drafts impact rules; mina maps the state feed; readers named above. | pass | Readers widen only with Ask 51.2. |
| U2 | Decision in one line; first figure answers it | "Which rule version is in force for this scope, and what does it say?" Today the answer is spread over three "In force" lines (`before/1440-day.png`); Unit state opens empty until a unit is chosen. | fix | The version once in the strip under the band (ruling 8); the band's scope first (ruling 3). |
| U3 | Writer reaches Code / Close in one click | No stops listed. | pass | n/a: settings pages, no stop rows. |
| U4 | Reliability page shows failures, exposure, repair evidence | Not a reliability report; it sets what counts as a failure (micro-stops excluded) and an incident (counted once). Neither effect is said on screen. | fix | Micro-stop and stop-engine helps name both effects (ruling 6). |
| O1 | Band before figures; scope once | Labelled selects above the cards; the scope repeated in each card's "In force" line. | fix | `PageBand` with the scope field (ruling 3); scope once in the strip (ruling 8). |
| O2 | Headline first, breakdown next, records one click away | Policy: version, then three setting cards; impact rules: one table; unit state: versions, then coverage. | pass | Order kept; preview folded into Stop-engine settings (ruling 11). |
| O3 | Definitions behind `?`; tabs only for distinct questions; foot strip | Ten ⓘ toggletips (titles, a value, side panels, a field); route tabs for four separate pages. | fix | One help button per card (rulings 5, 6); tabs kept as area pages, no foot strip (rulings 4, 37). |
| M1 | Unit and basis on every figure | Durations ("5 s", "2 min"); "Partial: 50 % of the rate"; "(within 60 s)" without `DurationText`; coverage ratios. | fix | `DurationText` for the takeover window (ruling 23). |
| M2 | Availability names its denominator | Coverage "Availability between 75.0 % and 87.5 %" without its denominator. | fix | "Scheduled availability" and the bounds' formulas in the help (rulings 6, 31). |
| M3 | MTBF / MTTR / restoration basis | Not shown here; the incident window and micro-stop threshold feed MTBF. | pass | Helps say "counted once in MTBF" and "not MTBF failures" (ruling 6). |
| M4 | Schedule classes separate | The preview hides each derived stop's class; the help never lists state → class. | ask | Ask 51.6 → class in the preview (ruling 20); the state → class list in the help (ruling 6). |
| M5 | Calendar vs scheduled vs period window | Preview window (≤ 7 days, default 24 h); coverage window (whole production days, ≤ 31). | pass | Both kept with their limits (rulings 20, 30). |
| M6 | Micro-stop threshold source stated; never a number as the plant rule | The card shows the version in force ("1 min", the built-in default); the ⓘ says what a micro-stop is but not that Total downtime includes it while breakdowns leave it out (gap G4, G9). | fix | Help states the effect on Total downtime and breakdowns and states no number as the rule (ruling 6). |
| M7 | One duration format; plant zone | Durations long form; dates "2026-10-17 06:00 → open-ended", "2026-10-01 03:30". | fix | Short plant form (ruling 7); `DurationText` (ruling 23). |
| M8 | Glossary words | "Stop", "micro-stop", "trip", "standby", "Unknown"; "Provisional" used for a bounded availability. | fix | "Provisional" badge goes (ruling 31). |
| M9 | Lost quantity basis | No quantity. The impact rule decides stopped time vs rate loss; on a declared plant stops add no loss line. | pass | Help says both (ruling 6). |
| M10 | Equivalent downtime apart | "Partial: 50 % of the rate" never called stopped time; not said that it is reported as equivalent downtime. | fix | Impact help: "a performance loss shown as equivalent downtime, never added to stopped time" (ruling 6). |
| C1 | Nothing removed | Every setting, value word, form field, check, action, refusal and the Commissioning disclosure stay; hidden values listed. | pass | "What stays" in the map. |
| C2 | Uncoded stops present | Not a stop list. | pass | n/a. |
| C3 | Not-classified time present | Unknown time stays a hatched gap in the state bar and a figure in the coverage facts. | pass | Kept (ruling 32). |
| C4 | Ongoing and carry-in present | Preview row "open at window end". | pass | "Open at window end" kept (ruling 20). |
| C5 | Totals include the absent | Coverage: running · known stopped · unknown over scheduled time; "none" for zero, never 0. | pass | Kept; "Data covers … of the scheduled time" (ruling 31). |
| C6 | Each fact once | Version line ×3, note ×2, seed note repeating "Built-in default", "Applies to" over "The whole plant", Unit column when one unit is chosen. | fix | Rulings 3, 8, 22. |
| D1 | KPI opens its rows | No KPI; coverage figures have no list behind them (the state bar is the evidence). | pass | n/a. |
| D2 | Drill list says which filters it carries | Impact rules focused from a result dialog or Pending approvals: `?unitId=` + anchor and the focused-list notice. | pass | Kept. |
| D3 | Stop row opens the event; Back keeps filters | No stop rows; preview rows are not events (nothing written). | pass | n/a. |
| D4 | "Not coded" opens uncoded with Code | Not on these pages. | pass | n/a. |
| D5 | No fake failure list | Nothing presented as failures. | pass | — |
| D6 | Loss → accounting; Start investigation | No loss here. | pass | n/a. |
| S1 | Loading keeps context | Card skeletons under the kept scope. | pass | — |
| S2 | Empty says why, filter reset | "No rules" with the full-stop default; "No state mapping yet; without one …"; "Choose a unit …". | pass | Kept; the band's field is the reset (ruling 33). |
| S3 | Error keeps panels, retry | Each card has its own error with Retry. | pass | Never with the empty text (ruling 34). |
| S4 | Ongoing | Preview "open at window end". | pass | Kept. |
| S5 | Uncoded / unverified / verified distinguishable | Not on these pages. | pass | n/a. |
| S6 | Null "—" with reason | "—" standby, "—" notes, "—" ratio without scheduled time. | fix | "No standby", "Not stated" (rulings 23, 28); the ratio's "—" keeps its reason in the help (ruling 6). |
| S7 | Partial data | "Coverage starts at … when the first state mapping came into force."; truncation note; bounds. | pass | Kept (ruling 31). |
| S8 | MQTT feed gaps visible | Unknown reasons (no data, stale, bad quality, unmapped) in the legend and segment titles; staleness settings per version. The pages never imply Forge publishes the feed. | pass | Staleness detail visible (Ask 51.6, ruling 28); help says "the feed" without implying ownership. |
| S9 | Declared plant explained | Nothing says that on a declared plant stops add no loss line and the grade-change allowance does not apply. | fix | Declared-plant parts in the helps (ruling 6). |
| S10 | Provisional / Approved once | The rule's version state badge (Draft / Approved / Retired) per row; coverage's "Provisional" is not a revision state. | fix | Badge kept per row; coverage badge goes (ruling 31). |
| R1 | Operator: Code / Close visible, no money | omid's own entry lands on a refusal with no way on (`role-omid.png`). | ask | Ask 51.1 → lands on Standby equipment (ruling 38). |
| R2 | Accountant read-only, no dead buttons | sara: refused on all three. | ask | Ask 51.2 → read-only (no write controls rendered). |
| R3 | Verifier | No coding verification here; the impact-rule approval is the four-eyes step: Approve disabled with the separation-of-duties reason for the author. | pass | Kept (`VersionActions`). |
| R4 | Reliability engineer: validate, investigate | farid drafts impact rules but is refused on the policy that defines micro-stops and incidents, and his menu entry lands on a refusal (`role-farid.png`). | ask | Asks 51.1, 51.2. |
| R5 | Separation of duties proven with a non-admin persona | e2e `hdpe-operational-governance.spec.ts`: Jonas drafts, his own approve is 403 `SEPARATION_OF_DUTIES`, Fatima approves. Approver and author not shown on screen; policy versions have no second approver. | ask | Ask 51.3 (show author and approver); Ask 51.4 (maker-checker for the policy, Recommended: keep). |

#### Table B — pla-sme (§6), for the grade-change allowance

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | reza chooses whether plans already allow for standard grade changes; sara reads the effect on the statement's transition loss but is refused. | ask | Ask 51.2. |
| U2 | First screenful answers the question | The choice in force sits in the last card. | pass | Kept in its card; the version once above (ruling 8). |
| U3 | Every element serves a named reader | Yes. | pass | — |
| U4 | Work actions follow the server role set | "Record new version" for `manager_approver` only. | pass | Kept. |
| O1 | Question → answer → drill | No figures. | pass | Not on this page. |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before the figures | Scope in the select and in each "In force" line. | fix | Band + strip (rulings 3, 8). |
| O4 | Hands on in work order; back links keep context | Result dialog "Next" setup page; no foot strip. | pass | Kept (ruling 37). |
| M1 | Labels match GLOSSARY and statement labels | "Count the allowance against the plan", "Plans already allow for standard grade changes"; the statement row is "Transition loss". | pass | Help names the statement row "Transition loss" (ruling 6). |
| M2 | Unit once per column; currency | No quantity or money. | pass | Not on this page. |
| M3 | Signs as the server sends them | No figures. | pass | Not on this page. |
| M4 | Each figure's basis on screen or in help | The choice's effect is behind an ⓘ by the value. | fix | Card help with both choices word for word (ruling 12). |
| M5 | Every percentage names its whole | None on this card. | pass | Not on this page. |
| M6 | Figures sharing a word share a field | Doc-code gap: the statement's "Transition loss" sums the allowance and the overrun (`loss-statement.ts`), while the "planned" choice says only the overrun counts. | pass | Not changed here; listed in the gaps below. |
| M7 | OEE kind and availability scope labelled | Coverage availability. | fix | "Scheduled availability" (ruling 31). |
| M8 | Dates, digits, calendar follow plant settings | Entry-form dates. | fix | Short plant form (ruling 7). |
| C1 | Every item of today in "what stays" | Yes. | pass | — |
| C2 | Warnings stay visible | Refusals, backdate overlap list. | pass | Kept (ruling 17). |
| C3 | Identity checkable | No statement. | pass | Not on this page. |
| C4 | Optional rows appear when non-zero | No statement. | pass | Not on this page. |
| C5 | Export rules and disabled reasons kept | Record disabled while unchanged, no reason. | fix | "Choose the other option first." (ruling 16). |
| D1 | Every KPI links to its rows | No figures. | pass | Not on this page. |
| D2 | The drill keeps the scope | No drills. | pass | Not on this page. |
| D3 | A figure without a target says why | No figures. | pass | Not on this page. |
| D4 | Target total matches the source basis | No figures. | pass | Not on this page. |
| D5 | Event ↔ accounting links survive | Not on this page. | pass | n/a. |
| S1 | Incomplete | Not on this page. | pass | n/a. |
| S2 | Provisional | Not on this page. | pass | n/a. |
| S3 | Empty names what is missing | A plant without a version reads the built-in default ("Built-in default (from the start)"). | pass | Kept. |
| S4 | Unknown "—" with reason | Not on this card. | pass | n/a. |
| S5 | Mixed units | Not on this page. | pass | n/a. |
| S6 | Declared mode | The choice is read by the computed plan ledger (`domain/accounting/plan-ledger.ts`); declared periods run the declared engine (`period-accounting.ts` → `computeDeclaredAccounting`). HDPE-TRAIN (declared) shows the choice with no hint that it does not apply. | fix | Help: "applies to computed periods only" (ruling 6). |
| S7 | Mixed-regime window | Not on this page. | pass | n/a. |
| S8 | Loading and error | Skeleton; error with Retry. | pass | Kept (ruling 34). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before captures: admin, reza write; farid, omid, sara, leila, neda refused. | pass | — |
| R2 | omid: no money | No money on the page. | pass | — |
| R3 | Approve follows server role sets and SoD | Policy recorded by one manager approver, approved at once. | ask | Ask 51.4 (Recommended: keep). |
| R4 | Finance inputs not editable from analysis pages | Not on this page. | pass | n/a. |

#### Owner decisions (one per "ask")

1. **Ask 51.1 (downtime R1, R4):** where "Production rules" lands for a user who cannot open Stop and plan policy → Recommended: **the first page of the entry the user may open, and a refusal keeps the area's tab row**, because farid, mina and omid get "No access" from their own menu entry with no way on.
2. **Ask 51.2 (downtime R2, R4; pla U1):** who reads the three pages → Recommended: **every role with analysis access, read-only**, because these settings define micro-stops, incidents, stopped time versus equivalent downtime, unknown time and the transition loss those roles check (downtime-sme invariants 7, 10, 11, 18).
3. **Ask 51.3 (downtime R5):** show each impact rule's version, author, approver, approval time and self-decision → Recommended: **yes, one muted line under the State badge**, because separation of duties should be visible where it is decided.
4. **Ask 51.4 (downtime R5; pla R3):** a second approver for policy versions → Recommended: **keep as today**, because calculated periods keep their version, backdates are refused over calculated periods and every write is audited; maker-checker is a workflow change for the owner.
5. **Ask 51.5 (pla R4 via design system G09):** show the version's backdate and earlier versions → Recommended: **the backdate and its reason now; a version history as a backend item**.
6. **Ask 51.6 (downtime M4, C1):** show hidden mapping and preview values → Recommended: **yes, all, inside the existing cells**.
7. **Ask 51.7 (downtime C1, M8):** pick trip reasons from the reason-code tree → Recommended: **yes**, because a mistyped code silently turns a trip into a micro-stop, moving availability loss into performance and out of MTBF.

#### Doc-code gaps these pages touch

| Gap | Effect here | Handling |
|---|---|---|
| downtime-sme G4: "one micro-stop threshold, 60 s" in `docs/PLA_DOWNTIME_CURRENT_MODEL.md` §3; code: per unit and asset class, trips never micro | The card shows "1 min" as the built-in version in force | The help states no number as the rule and names the per-class threshold (ruling 6) |
| downtime-sme G9: Total downtime includes micro-stops, breakdowns leave them out unless ticked | The micro-stop help is where a reader learns why the two differ | Said in the micro-stop help (ruling 6) |
| downtime-sme G10: the downtime "State timeline" draws stops, not states | This page's state bar does draw unit states (coverage segments) | Caption stays "State timeline of the window"; no change |
| pla-sme §3.11: statement "Transition loss" sums `transition_excess` and `transition_allowance`; the "planned" choice says only the overrun counts | A reader of this card and of the statement can read two different effects | Not changed here (a statement rule); flagged in `build-tasks.md` for the owner |
| Stop-engine API calls its starting values "pilot" (5 s, 10 s, 120 s, 120 s) | "Pilot" is the SME term, not a screen word | Help says "starting values" (ruling 6) |
| The unit-state mapping accepts a past start (after the start of the version in force) with no commissioning check, unlike the policy | Whether a past start re-derives stops already written was not checked | Help says only what the code says ("The version in force ends when the new one starts"); flagged in `build-tasks.md` |

No point remains where no option could be recommended.
