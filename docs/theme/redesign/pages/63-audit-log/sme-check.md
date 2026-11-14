### SME & functional check — Audit log (`/audit`, `/audit/:entryId`)

Question the page answers: Who changed what in this plant, and when — and, in the Work summary view, how much investigation and task work was created in a period?

Readers and decisions:
- **admin** and plant or organization administrators → trace a change ("who changed the week start?", "who granted Reza the approver role?", "who revoked that delegation?"), answer an auditor, export the period;
- **reza** (manager_approver) → the same for his plant; check what happened before he approves (a plan edited after submission, a setting changed);
- **sara**, **leila**, **farid**, **neda**, **omid** → none: refused (their records' own History tabs serve them);
- an external auditor → reads the CSV export.

pla-sme applies through its workflow and record rules (invariant 19; M8 dates; C1 completeness; D1 every row links its record) and SME R1 (maker–checker evidence). The page shows no PLA figure. The record trails with reasons and hashes (periods, approvals, RCA history: `audit_log`) are on each record's History, not here (rca-sme C3 "evidence keeps traceability" is met there; this page points to it in its help). downtime-sme does not apply.

Basis: `GET /v2/audit-logs` (`AUDIT_READERS`, acting plant only; keyset newest first; filters period, search, actions, record types), `GET /v2/audit-logs/summary` (total, by action, by record type, by plant day, as of), `GET /v2/audit-logs/export` (≤ 10,000 rows, UTC and plant time), `GET /v2/reports/activity-summary`; retention 30 days (owner 2026-10-14). Checked against the code and the before shots (`evidence/pages/63-audit-log/before/`: admin and reza read it; sara, leila, farid, neda and omid refused; `entry/before/`; `pages-demo/63-audit-log/before-demo/`).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | On HDPE-TRAIN the first screenful is sign-ins; the changes start pages later. | ask | Ask 63.2 → changes first, sign-ins behind a switch. |
| U3 | Every element serves a named reader | Every column serves tracing; the Activity charts serve "when was the plant busy". | pass | — |
| U4 | Work actions where the decision is made | Export CSV in the header. | fix | The band's far end (ruling 3). |
| O1 | Question → answer → drill | List → entry; the entry does not lead to its record. | ask | Ask 63.1 → the record's page. |
| O2 | Statement rows in order | No statement. | pass | Not on this page. |
| O3 | Scope once, before the figures | The period sits among labelled filters. | fix | Band line 1 = the period (ruling 3). |
| O4 | Hands on; back links keep context | Views without a foot strip; the entry's breadcrumb drops the filters. | fix | "Next: Work summary →" (ruling 2); `?back=` (ruling 9). |
| M1 | Labels match GLOSSARY | Action words ("Created", "Changed", "Signed in", "Access refused"), record words ("Investigation", "Access grant", "Plant") from the label maps. | pass | Kept. |
| M2 | Unit once | Counts only ("entries"). | pass | — |
| M3 | Signs | None. | pass | Not on this page. |
| M4 | Basis on screen or in help | Retention, what is recorded and the export's columns are said nowhere; the Activity ⓘ says "UTC days" (wrong: plant days). | fix | Helps (ruling 5). |
| M5 | Percentages | None. | pass | Not on this page. |
| M6 | Same word, same field | The Activity total is the summary's `total` for the period; the list follows more filters. Said in the ⓘ today. | pass | Kept in the help. |
| M7 | OEE kind | None. | pass | Not on this page. |
| M8 | Dates follow plant settings, zone once | Plant calendar and digits, full date and time (an audit trail keeps the full date); the demo plant in UTC with the shell's warning. | pass | Kept (ruling 7). |
| C1 | Everything of today in "what stays" | Filters, views, charts, columns, export, Work summary cards, entry facts, test ids: listed. | pass | — |
| C2 | Warnings stay visible | "Access refused" entries stay in the default list (they are not sign-ins). | pass | Ask 63.2 (a) leaves out sign-ins, sign-outs and views only. |
| C3 | Identity checkable | The Activity total and the per-action counts come from one summary. | pass | — |
| C4 | Optional rows appear | Work summary's audit card only for audit readers (all readers of this page). | pass | Kept. |
| C5 | Export rules kept | ≤ 10,000 rows, file name, refusal toast; the `title` says "times in UTC" only. | fix | The help names both time columns (ruling 5). |
| D1 | Every row links its record | An entry names only its record type. | ask | Ask 63.1. |
| D2 | Drill keeps the scope | The filters are in the URL; the entry drops them on return. | fix | Ruling 9. |
| D3 | A figure without a target says why | Work summary counts open nothing and do not say why. | fix | The help says the lists do not filter by creation date (ruling 12). |
| D4 | Target total matches the source | Work summary counts vs the Tasks and RCA lists differ (creation window). | pass | No drill drawn; said in help (ruling 12). |
| D5 | Event ↔ accounting links | Not on this page. | pass | Not on this page. |
| S1 | Incomplete stated once | Entries older than 30 days are gone; the period can reach further back without a word. | fix | The help says entries are kept 30 days (ruling 5). |
| S2 | Provisional | None. | pass | Not on this page. |
| S3 | Empty names what is missing | "Nothing was recorded for these filters."; "Nothing was recorded in this period." | pass | Kept (ruling 14). |
| S4 | Unknown stated | "Unknown user" for an actor without a name; "—" for no summary. | fix | "Not recorded" (ruling 7). |
| S5 | Mixed units | None. | pass | Not on this page. |
| S6 | Declared mode | Not mode dependent. | pass | Not on this page. |
| S7 | Mixed regimes | None. | pass | Not on this page. |
| S8 | Loading and errors | One error and Retry per request (entries, summary, entry, activity). | pass | Kept. |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before shots: admin and reza read; the rest refused. | pass | Checked again on screen at build. |
| R2 | omid: no money | No money; omid refused. | pass | — |
| R3 | Approvals and separation of duties | Not decided here; the page is their evidence (who approved, as delegate or not, is on the record's History). | pass | Said in the help (ruling 5). |
| R4 | Finance inputs not editable here | None. | pass | Not on this page. |

### Audit-trail check (what is recorded, by whom, kept how long, readable and changeable by whom)

| # | Property | Today | Verdict | Change |
|---|---|---|---|---|
| T1 | Attributable: every entry names its actor | Actor id kept; name from the directory, else "Unknown user". A deleted user loses the name (page 60 Ask 60.4) | pass (page 60 asks) | Page 60 Ask 60.4. |
| T2 | Contemporaneous: the time of the act | Server timestamp; shown in plant time, full date | pass | Kept. |
| T3 | Original: entries cannot be changed | v1 `PUT` and `DELETE /audit-logs/:id` open to SuperAdmin | ask | Ask 63.3 (a): append-only. |
| T4 | Complete: every change made through the app | Every mutating request (sub-resources against their parent), sign-ins and sign-outs, refusals, raw-delivery reads; settings with old and new values | pass | Said in the help (ruling 5). |
| T5 | Enduring: kept for a stated period | 30 days (owner 2026-10-14); not said on screen | fix | Help (ruling 5); the server's value as a field is flagged (backend). |
| T6 | Readable by the right people only | `AUDIT_READERS`, the acting plant only | pass | Kept (ruling 15). |
| T7 | Traceable to the record | Entity id kept, not linked | ask | Ask 63.1. |
| T8 | Exportable for review | CSV ≤ 10,000 rows, UTC and plant time, formula neutralization | pass | Kept; help states it. |
| T9 | Record trails with reasons | `audit_log` on each record's History (period, approvals, RCA) | pass | Pointed to in the help (ruling 5). |

Owner decisions (one per "ask"):
- U2 / Ask 63.2: open the list on changes, sign-ins behind a switch — Recommended: (a), because the page answers who changed what.
- O1, D1, T7 / Ask 63.1: link each entry's record — Recommended: (a), because every row links its record and the id is already sent.
- T3 / Ask 63.3: retire SuperAdmin's edit and delete of audit entries — Recommended: (a), because an audit trail must be original and enduring (ALCOA+).
