### SME & functional check — Admin panel and settings (`/admin`, `/settings`, `/admin/attributes/*`)

Question the page answers: How does this plant account its losses and show its dates and weeks — which loss accounting version is in force, which one waits for approval — and which extra fields and branding does the application carry?

Readers and decisions:
- **sara** (production_accountant) → propose a loss accounting change (grain, declared or computed basis, target, accounting unit and product, identity tolerance, cross-check), or approve one she did not draft (refused the page today: Ask 62.1);
- **reza** (manager_approver) → approve or reject a proposed loss accounting version; set the plant's calendar, digits and reporting week;
- mina (integration_admin) → draft a loss accounting change when OT's feed changes (refused today: Ask 62.1);
- **admin** and plant administrators → all of the above where their roles allow; custom attributes; branding (SuperAdmin);
- bahram (master_data_admin) → define the custom fields master data fills (refused today: Ask 62.5);
- **leila**, **farid**, **neda**, **omid** → none; they read the effect of these settings on every page (dates, weeks, declared or computed figures).

pla-sme applies fully to the Loss accounting card (§3: the period regime; invariants 14, 15, 19; DECISIONS 2026-10-27 declared mode) and to the reporting week and calendar (M8: dates, digits and calendar follow plant settings). A downtime-sme note follows the table (the loss basis decides what the Downtime pages call lost production). rca-sme does not apply.

Basis: the plant record (`calendarSystem`, `digits`, `weekStart`, written by TenantAdmin, manager_approver and SuperAdmin; audited with old and new values); `GET /v2/loss-accounting` (the version in force, its number and effective date), `/versions` (newest first, proposed / approved / rejected, in force, drafter, decider, self-decision flag, commissioning backdate); draft by `LOSS_ACCOUNTING_WRITERS`, decide by `LOSS_ACCOUNTING_APPROVERS`, never by the drafter; custom attribute definitions (`ATTRIBUTE_WRITERS`); branding (SuperAdmin). Checked against the code and the before shots (`evidence/pages/62-admin-panel/before/`, `settings/before/`, `pages-demo/62-admin-panel/before-demo/`): HDPE-TRAIN declared, daily from 00:00, week from Saturday, Asia/Tehran; the demo plant computed, per shift, week from Monday, UTC.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | admin lands on Custom attributes, not on the plant's settings. | fix | Plant settings first (ruling 2). |
| U3 | Every element serves a named reader | The Status automation tab serves nobody (a signpost). The loss accounting card serves sara and mina, who cannot open it. | ask | Ask 62.3 (remove the tab); Ask 62.1 (open Plant settings to them). |
| U4 | Work actions where the decision is made, by server role set | Change… for `canEditLossAccounting`; Approve / Reject for `canApproveLossAccounting`, never the drafter (`approvalAccess`); a proposed version hides behind "Versions". | fix | The proposed version shows open with its decisions (ruling 7). |
| O1 | Question → answer → drill | Version in force → proposed version → history. | fix | Ruling 7. |
| O2 | Statement rows in order | No statement. | pass | Not on this page. |
| O3 | Scope once | The plant is the shell's; the attribute level is a labelled filter inside the card. | fix | Level select in the band (ruling 11). |
| O4 | Hands on; back links keep context | Tabs without a foot strip; the attribute page returns to its level (kept). A loss accounting approval has no link to this card. | ask | "Next: …" (ruling 2); Ask 62.2 (the approval's link). |
| M1 | Labels match GLOSSARY and the statement words | "Loss accounting", "Shift accounting", "Daily accounting from", "declared by the OT production loss event", "computed from measurements and stops", "OT planned figure", "Traverse Forge plan", "Identity tolerance", "Stops cross-check" match the declared-mode plan. | pass | Kept word for word (ruling 7). |
| M2 | Unit once per heading | "Identity tolerance (t)" in the form. | pass | Kept. |
| M3 | Signs | None. | pass | Not on this page. |
| M4 | Each figure's basis on screen or in help | The version in force's number, effective date, tolerance and cross-check are not on the card; "Effective from" rules only in a sheet ⓘ. | fix | Version and since when on the card; the regime and effective-from rules in the help (rulings 4, 7). |
| M5 | Percentages | None. | pass | Not on this page. |
| M6 | Same word, same field | "In force" = the server's `inForce`. | pass | — |
| M7 | OEE kind and availability scope | Not shown; the help of the loss basis says OEE is not available on a declared plant (`BASIS_INFO`). | pass | Kept in the help. |
| M8 | Dates, digits and calendar follow plant settings; zone once | The preview follows the draft; version dates in the entry format. | fix | Short plant form for version dates (ruling 8). |
| C1 | Everything of today in "what stays" | Every card, field, validation, version fact, decision, attribute column, branding field, redirect and test id: listed. The Status automation signpost goes only with Ask 62.3. | pass | — |
| C2 | Warnings stay visible | A proposed version (waiting for approval) is hidden behind a toggle; the read-only reason shows twice. | fix | Proposed version open (ruling 7); "Read only" badge per card (ruling 5). |
| C3 | Identity checkable | The declared identity's tolerance (target − actual vs declared shortfall) is not on the card. | fix | In the card's help with the in-force value (ruling 4). |
| C4 | Optional rows appear when non-zero | Accounting product only when set; Day start only on a daily grain; backdate line only when requested. | pass | Kept. |
| C5 | Disabled reasons kept | "Approve" disabled for the drafter with its reason (`ApproveButton`); Save without a reason. | fix | "No change to save." (ruling 6). |
| D1 | Every row links its rows | A loss accounting approval in Pending approvals links nowhere. | ask | Ask 62.2 → "Plant settings ↗". |
| D2 | Drill keeps the scope | The attribute page keeps `level`. | pass | Kept. |
| D3 | Without a target, say why | — | pass | — |
| D4 | Target total matches the source | Not a figure. | pass | Not on this page. |
| D5 | Event ↔ accounting links | Not on this page. | pass | Not on this page. |
| S1 | Incomplete | None. | pass | Not on this page. |
| S2 | Provisional | None. | pass | Not on this page. |
| S3 | Empty names what is missing | "No version yet; the plant default applies."; "This level has no extra fields yet." | pass | Kept (ruling 12). |
| S4 | Unknown stated | "—" for organization or code; "—" in attribute facts. | fix | "Not set" (rulings 10, 14). |
| S5 | Mixed units | None. | pass | Not on this page. |
| S6 | Declared mode | The card states the declared basis, the OT target and the accounting unit and product; the cross-check is part of the version, not a loss. | pass | Kept; tolerance and cross-check in the help (ruling 4). |
| S7 | Mixed-regime window | A new version applies from its effective date; earlier approved periods keep their regime (invariant 15). Said only in a sheet ⓘ. | fix | In the card's help (ruling 4). |
| S8 | Loading and errors | `DataState` per card; one Retry per failed read. | pass | Kept. |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before shots: admin four tabs; reza one tab; sara, leila, farid, neda and omid refused; the demo manager one tab. | pass | Checked again on screen at build, with sara under Ask 62.1 (a). |
| R2 | omid: no money | No money. | pass | Not on this page. |
| R3 | Approve follows the role sets and separation of duties | Loss accounting: approvers only, never the drafter; SuperAdmin's own decision flagged. | pass | Kept; said in the help (ruling 4). |
| R4 | Finance inputs not editable from analysis pages | No finance input here. | pass | Not on this page. |

### Access check

| # | Rule (server) | What the page does today | Verdict | Change |
|---|---|---|---|---|
| A1 | Plant display settings: TenantAdmin, manager_approver of the plant, SuperAdmin (`canWriteSetting`) | Editable for them; read-only text for others (unreachable today) | pass | Kept. |
| A2 | Loss accounting drafts: integration_admin, production_accountant, TenantAdmin | Only TenantAdmin (and SuperAdmin) reach the card | ask | Ask 62.1. |
| A3 | Loss accounting decisions: production_accountant, manager_approver; never the drafter | reza decides; sara cannot reach the card (decides only in Pending approvals) | ask | Ask 62.1. |
| A4 | Custom attributes: SuperAdmin, OrgAdmin, TenantAdmin, master_data_admin; shared definitions SuperAdmin only | master_data_admin refused by the route gate | ask | Ask 62.5. |
| A5 | Branding: SuperAdmin; colours not applied (D3, D4-3) | Tab for SuperAdmin; colour fields disabled with the reason | pass | Kept. |
| A6 | Every settings change is audited with old and new values | Not said | fix | Help (ruling 4). |
| A7 | The time zone locks once periods are calculated or calendars published | Not said; shown read-only | fix | Help (ruling 4). |

### Downtime cross-check (downtime-sme)

- **S9 / M9 (declared plant):** the loss basis set here decides whether the Downtime pages show lost production as declared loss by reason (stops add no loss line) or as attributed lines. The card names the basis in the statement's words; the help says what changes on the analysis pages. pass, kept.
- **M7 (times in plant zone):** the Plant card names the zone and its source once. pass.
- **R5 (separation of duties proven with a non-admin persona):** reza approves a version sara drafted (Ask 62.1 (a)); the build proves it with those two personas, not with admin. fix (test, `build-tasks.md`).

Owner decisions (one per "ask"):
- U3, A2, A3 / Ask 62.1: open Plant settings to loss accounting drafters and approvers — Recommended: (a), because the UI must not hide what the server allows to the role that owns the regime.
- U3 / Ask 62.3: remove the Status automation tab — Recommended: (a), because it holds no setting.
- O4, D1 / Ask 62.2: link a loss accounting approval to Plant settings — Recommended: (a), because every row links its record.
- A4 / Ask 62.5: let master-data administrators in to custom attributes — Recommended: (a), because the server already allows it.
- Ask 62.4 (merge with page 44, no check above turns on it): keep the two pages — Recommended: (a), because the owner moved organizations and plants out on 22 Oct 2026 and their readers differ.
