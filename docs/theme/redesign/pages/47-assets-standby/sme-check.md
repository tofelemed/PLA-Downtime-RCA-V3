### SME & functional check — Assets and standby equipment (`/master-data/assets`, `/master-data/assets/:assetId`, `/master-data/assets/new`, `/master-data/standby-equipment`, `/master-data/standby-equipment/import`)

**Questions the pages answer:**
- Which equipment belongs to each production unit, with its class and criticality?
- Which spare pumps and compressors are on standby duty?
- How reliable were they on demand and when running, in a window?

**Readers and decisions:**
- bahram (master_data_admin) and admin: keep the asset register right (unit, class, criticality), because stops, the micro-stop thresholds, the failure dictionary and the RCA triggers read it.
- reza (manager_approver):
  - may write assets on the server but is refused by the page (Ask 47.2);
  - on Standby, registers and retires duty and reads the measures.
- farid (reliability_engineer): registers standby equipment, imports its demand and test log, and judges failure on demand and operating MTBF.
- omid (operator): records standby starts and registrations on shift.
- mina (integration_admin): imports the log.
- sara, leila, neda: no access to either page.

**Basis:**
- Assets: `GET /v2/assets`, keyset pages of 20, `unitIds` / `q` / `status` / `sort`. Writes by `MASTER_DATA_WRITERS`.
- Standby:
  - `GET /v2/standby-equipment` (registrations);
  - `GET /v2/standby-equipment/metrics?from&to` (one row per standby asset, the server's fractions, MTBF and exposure);
  - `GET /v2/standby-records?from&to` (entries overlapping the window; `assetIds` accepted);
  - writes by `STANDBY_WRITERS`; the import all or none.
- No money. The plant zone is named once in the shell. Accounting mode plays no part (HDPE-TRAIN declared, demo computed).

Checked against the code (files in `what-goes-what-stays.md`) and the before captures:
- `evidence/pages/47-assets-standby/before/`: admin at 1440 / 1000 / 390, day and night; reza, farid, sara, leila, neda, omid;
- `asset/before/`, `standby/before/`;
- `evidence/pages-demo/47-assets-standby/before-demo/`: the demo manager, refused.

The pages hold assets (origin of stops, asset class, criticality) and standby equipment (SME D9, failure on demand, takeover). So the downtime-sme checks apply. No loss figure is shown, so pla-sme is not run. The criticality's effect on RCA triggers is checked against rca-sme's trigger rules in M1 and C1.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | bahram / admin (register), farid (standby), omid (shift starts), reza (approver; refused on assets). | pass | Ask 47.2 for reza |
| U2 | Decision in one line; first figure answers it | Assets: "Is this asset in the right unit, class and criticality?": the list comes first, but its filters sit inside the card. Standby: the register comes first; the measures sit under a loose window row. | fix | Band before the list (ruling 4); views Registrations / Measures with the window in the Measures band (rulings 19, 21) |
| U3 | Writer reaches Code / Close in one click | No stops listed. | pass | n/a: no stop coding here |
| U4 | Reliability page shows failures, exposure, repair evidence | Measures show failure on demand, test failures and MTBF. The exposure appears only when there is no failure, inside the MTBF cell. | fix | Running time in its own column (ruling 22) |
| O1 | Band before figures; scope once | Asset filters inside the card. The standby window sits between cards and is not in the URL. | fix | Rulings 4, 21 |
| O2 | Headline first, breakdown next, records one click away | Measures (headline per asset) open no log entries. | ask | Ask 47.3 → "Log ↓" per asset (ruling 22) |
| O3 | Definitions behind `?`; tabs only for distinct questions; foot strip | Four ⓘ; Log entries has none. No views; the tab row is the Setup row. | fix | One help per card (rulings 9, 11, 14, 15, 20, 22, 23); two views with "Next: Measures →" (ruling 19) |
| M1 | Unit and basis on every figure | Fractions name numerator and denominator ("5.0 % (1 of 20)"); MTBF and standby time are durations; nothing says what asset type and criticality are used for. | fix | Help names the micro-stop class, the failure dictionary and the RCA critical rule (ruling 9); the window is the band's (ruling 21) |
| M2 | Availability names its denominator | No availability here. | pass | n/a |
| M3 | MTBF / MTTR / restoration basis | "Operating MTBF" uses the asset's own running time (said in the ⓘ). With no failure: "No failures — exposure 50 hours" in one cell. | fix | "No failures in the window" + Running time column; the help gives the formula (ruling 22; invariant 7) |
| M4 | Schedule classes separate | No classes. | pass | n/a |
| M5 | Calendar vs scheduled vs period window | One window; the log lists entries overlapping it, the measures count within it. Neither is said. | fix | Help "Data basis" (rulings 22, 23) |
| M6 | Micro-stop threshold source | The asset type is the class the micro-stop thresholds use; never said. | fix | List help (ruling 9) |
| M7 | One duration format; plant zone | Long text durations, entry-form dates "2026-10-12 06:30". | fix | `DurationText`, "12 Oct 06:30" (rulings 20, 22, 23) |
| M8 | Glossary: Stop / Event | "Stop" for a log entry's linked event (Ask 47.3); standby words are SME D9's. | pass | — |
| M9 | Lost quantity basis | No quantity. | pass | n/a |
| M10 | Equivalent downtime apart | Not here. | pass | n/a |
| C1 | Nothing removed | Every column, field, action and empty text stays. The defaults an edit writes are removed: they are not today's facts but values nobody chose. | fix | Ruling 12. Critical value: Ask 47.1 |
| C2 | Uncoded stops present | Not a stop list. | pass | n/a |
| C3 | Not-classified time present | Not a stop list. | pass | n/a |
| C4 | Ongoing and carry-in present | A running log entry without an end reads "—". Entries overlapping the window start include those started before it. | fix | "Still running" (ruling 23) |
| C5 | Totals include the absent | No totals; standby assets with no demand read "No start demands", never 0 %. | pass | — |
| C6 | Each fact once | "Assets" thrice; labels over controls named by their values; the asset name in breadcrumb, h1 and back. | fix | Rulings 1, 4, 5, 10 |
| D1 | KPI opens its rows | Measures open nothing. | ask | Ask 47.3 |
| D2 | Drill list says its filters | n/a today; with Ask 47.3 the log head says "P-101B — Standby feed pump only" with "Show every asset". | pass | Ruling 23 |
| D3 | Stop row opens the event; Back keeps filters | A log entry's linked stop is hidden. | ask | Ask 47.3 → Stop column "Open ↗" |
| D4 | "Not coded" opens uncoded | Not here. | pass | n/a |
| D5 | No fake failure list | Failures on demand come from the standby log, not from unplanned stops. | pass | — |
| D6 | Loss → accounting; Start investigation | No loss here. | pass | n/a |
| S1 | Loading keeps context | Asset page: title "Asset" and skeleton. Lists: band stays. | pass | Band field reads "Loading asset…" (ruling 16) |
| S2 | Empty says why | Asset and standby empty texts already say why, the latter by role. | pass | Kept (rulings 8, 20) |
| S3 | Error keeps panels, retry | DataTable error with Retry per card. | pass | Never with the empty text (ruling 8) |
| S4 | Ongoing | Running log entries (see C4). | fix | Ruling 23 |
| S5 | Uncoded / unverified / verified | Not here. | pass | n/a |
| S6 | Null "—" with reason | "—" for missing type, criticality, log reference and custom values. | fix | "Not set" / "Not recorded" (rulings 6, 13, 14, 23) |
| S7 | Partial data | A standby asset with no running time reads "No running time"; with no tests, "No tests". | pass | Kept; help lists them (ruling 22) |
| S8 | Feed gaps | Standby log is imported or typed, not fed; mappings card read-only. | pass | Help says the feed is the data engineering team's (ruling 15) |
| S9 | Declared plant explained | Nothing here depends on the mode. | pass | n/a |
| S10 | Provisional / Approved once | Not here. | pass | n/a |
| R1 | Operator: Code / Close, no money | omid: standby writer; no money on either page; refused on assets. Reach: Production rules opens a refusal without a link row. | ask | Ask 47.4 |
| R2 | Accountant read-only, no dead buttons | sara: refused on both. Standby readers (master-data administrators) see no Register / Retire / Import. | pass | — |
| R3 | Verifier | Not here. | pass | n/a |
| R4 | Reliability engineer: validate, investigate | farid writes standby; cannot reach it from the menu (Ask 47.4); refused on assets. | ask | Ask 47.4; reading assets is option (c) of Ask 47.2 (not recommended) |
| R5 | Separation of duties | No four-eyes write here (registrations and imports are single-person, by design). | pass | n/a |

#### Owner decisions (one per "ask")

1. **Ask 47.1 (C1, M1): "Critical" cannot be chosen, and a new asset starts at "Medium". What should the form offer?** — Recommended: **add "Critical" and start new assets at "Not set"**.
   - The RCA trigger policy in force (HDPE-TRAIN version 2, and the default) names "critical"; today no asset made in the app can match it.
   - An unrated asset must not look rated (design system §13.2; CLAUDE.md, no fabricated defaults).
2. **Ask 47.2 (U1): Manager approvers write assets and products on the server but the pages refuse them. Admit them?** — Recommended: **yes, as readers and writers of Assets, Products and Plant hierarchy** (Production units: page 45's Ask 45.2, to be put to the owner together), because actions must follow the server's role sets (pla-sme invariant 19, downtime-sme invariant 21).
3. **Ask 47.3 (O2, D1, D3): The standby measures open nothing, and each log entry's stop is hidden. Add both drills?** — Recommended: **yes, "Log ↓" per asset and a Stop column**.
   - Every KPI drills to its rows (invariant 16).
   - A failed start behind a stop is what decides standby takeover.
   - The API already supports both.
4. **Ask 47.4 (R1, R4): Production rules opens a page that refuses farid and omid, with no way on. What should a sidebar entry open?** — Recommended: **the first page of the entry the reader may open** (the same question as page 45's Ask 45.2 (a)), because the entry is listed for exactly those capabilities and a refusal with no link is a dead end.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| `domain/rca/rca-policy.ts` default `criticalities: ['critical']` vs the form's `ASSET_CRITICALITY_LABELS` High / Medium / Low | The D17 critical-asset halving never applies to an asset made in the app | Ask 47.1 |
| downtime-sme §9 "Assets and origin": asset optional on stops | The register is the source of the origin asset of starved / blocked stops; nothing on this page shows that | Not added (no capability change); the asset help says stops may name it |
| downtime-sme G4 (micro-stop threshold per unit and asset class) | The asset type is that class; editing an asset with no stored type silently set "Equipment" | Ruling 12 |
| `plans/DECISIONS.md` 2026-11-13 one duration format | Standby durations used the long text without the tooltip | `DurationText` (ruling 22) |

No point remains where no option could be recommended.
