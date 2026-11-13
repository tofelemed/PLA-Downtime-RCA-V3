# Post-build UI review: page 19, Investigation workspace (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | Phase A, the shell (`6c70394a`, main checkout), then six phases in four parallel worktrees from `7f7efe7e`, each cherry-picked without a conflict:<br>- B (Overview and definition) `d2054689` + follow-up `41a9ee1c`;<br>- G (History) `7ce1d0e2`;<br>- C (Evidence) `eb9543e1`;<br>- F (Links & outcome) `bd0bba80`;<br>- D1 (Analysis index and causes) `5727d850`;<br>- D2 (the nine tools) `235be4e2`;<br>- E (Recommendations & actions) `96b56651`.<br>Controller commits:<br>- `e18fb801`: foot strip;<br>- `7f7efe7e`: shared realized-difference rule;<br>- `fa1656ea`: recommendation priority;<br>- `44192f14`: close (40 px controls, one help eyebrow);<br>- `e32499a0`: FMEA model test;<br>- `958be645`: screenshot-check words. |
| Evidence | `evidence/pages/19-investigation-workspace/<tab>/`, for the tabs `overview`, `evidence`, `analysis`, `actions`, `links` and `history`:<br>- `after/`: HDPE-TRAIN's closed case at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440;<br>- `overview/after-A/`: the shell alone.<br>`evidence/pages-demo/19-investigation-workspace/<tab>/after-demo/`: the demo plant's open case (Monitoring) at 1440 and 390. |
| Answer to D15 | Nothing is congested. The shell states the investigation once:<br>- the header;<br>- a band with the case selector, the exports and "RCA analysis ↗";<br>- a strip with status, priority, unit, trigger, approved loss and lock;<br>- six tabs in the URL;<br>- a foot strip with the dates and "Next: …".<br>Each tab holds framed cards, each with one help button. At 390 the band is one summary button, the tabs scroll sideways inside their row, and every table stacks. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 19.1 | The foot strip started in lower case: "opened 18 Oct · target 30 Nov · closed 18 Oct". | overview/after-A/1440-day.png | low | "Opened 18 Oct · …". | Fixed (`e18fb801`). |
| 19.2 | Overview: long dates in the Workflow card; "Reopen the investigation" disabled with no reason; the reached Closed stage shown as "6". | overview/after-A/ | medium | Sent to Phase B: "Maryam, 18 Oct 18:11"; "Write a reason to reopen." beside the button; ✓ on Closed. | Fixed (B, `41a9ee1c`). |
| 19.3 | The definition editor opened a null priority as "Medium", and saving wrote it, a silent data change. | B report | medium | The editor shows "Not set" and sends no priority unless one is picked. A new investigation keeps its visible "Medium" default. | Fixed (`41a9ee1c`). |
| 19.4 | The recommendation form did the same. | E report | medium | The server accepts a null priority. "Not set" is offered first, and an unset priority is saved as null. | Fixed (`fa1656ea`). |
| 19.5 | Once an investigation has a priority, the editor cannot clear it: the update request has no way to remove it. | B follow-up | low | Backend item. | Open (backend). |
| 19.6 | Forms mixed 36 px and 40 px controls. | C, E reports | low | Every workspace form uses 40 px controls (design system §7). The evidence date and time entries drop `compact`. | Fixed (`44192f14`). |
| 19.7 | Card helps had three eyebrows: "Asset reliability", "Investigation" and none. | C report | low | Every card help reads under "Investigation", the page's name, set once in `CaseCard`. | Fixed (`44192f14`). |
| 19.8 | The Outcome card said "Realized difference" and page 23 "Realised". | links/after/1440-day.png | low | US spelling everywhere (GLOSSARY): "Realized". | Fixed (`958be645`). |
| 19.9 | A recommendation's empty estimated cost showed "—". | actions/after/1440-day.png | low | "Not stated" (Ask 4 words). | Fixed (`958be645`). |
| 19.10 | "Show package" printed the full value-basis paragraph inside the package. | page 20 event shots | low | Each fact once: the package keeps its figures, and the rule moves into the package help and the Links help. | Fixed (`958be645`). |
| 19.11 | History's change values print stored dates in full ("Due date: none → 2026-11-15"). | history/after/1440-day.png | low | Kept: an audit trail of recorded values, with the year, shared with the export; the When column is short. | Kept. |
| 19.12 | No link from the investigation to its knowledge entry. | F report, UI review 25.3 | low | The API has no read of the entry for a case. It needs an `rcaId` filter on `GET /v2/rca-knowledge` or a `knowledgeEntryId` on the case. | Open (backend). |
| 19.13 | "Unknown unit" flashes in the strip while units load. | 19A report | low | Existing behaviour, more visible on the strip; a small follow-up would show nothing until the units arrive. | Open (follow-up). |
| 19.14 | The Workflow card's Analysis and Closure-review states, and filled task states, are proven by tests only on HDPE-TRAIN. | B report | low | The demo plant's open Monitoring case shows the blockers, the advice and both disabled moves with their reasons. | Checked on the demo plant. |

## Checked and right

- **Header and band:** eyebrow "Asset reliability", title "Investigation"; the case selector first, then Export PDF and Export, then "RCA analysis ↗", which returns to the list as it was left. omid gets Export without Export PDF.
- **Strip:** Closed (success, glyph), "High priority" neutral (R-1), "Triggered by Stop · 17 Oct 08:00 ↗", "Approved loss 28.00 t · 4,200.00 USD", which opens the Outcome card (`#outcome`). omid sees tonnes without USD.
- **Ask 1:** six tabs with the same labels, order and paths, plus the foot strip.
- **Ask 3:** an unticked logic-tree cause reads "Cause (not verified)", neutral; a ticked one "Confirmed root cause", success; "n cause nodes (n confirmed)".
- **Ask 4:** "Not set", "Not named", "Not stated", "Not recorded", "No request".
- **Ask 5:** loss-line rows name the line and open their cause stop; evidence names open their items.
- **Ask 6:** "Guide" badge on Progress; its rules are in the help.
- **Ask 7:** the help says the estimated cost carries no currency.
- **R-1:** event-diagram severity is one neutral badge; "Closure review" is warning.
- **Realized difference:** "0.01 fewer recurrences than expected (expected 0.01, observed 0.00)" through the shared rule, with the verdict as a badge.
- **Defects fixed** (Reopen and the stacked tables seen on screen; the others proven by the phase tests):
  - Reopen says why it is disabled;
  - read-only action rows show a badge, not a disabled select;
  - unverified causes are no longer a red "Root cause";
  - the four tables that scrolled sideways at 390 now stack.
- **Phones and theme:** no sideways scroll on any tab, width or plant; night uses tokens only.
