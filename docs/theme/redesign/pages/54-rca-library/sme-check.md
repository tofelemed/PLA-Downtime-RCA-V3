### SME & functional check — RCA library (`/master-data/rca/templates`, `/:templateId`, `/new`; `/master-data/rca/causes`; `/master-data/rca/checklists`, `/:checklistId`, `/new`)

Question the page answers: What can an investigation start from and code against (logic-tree templates, cause codes, verification checklists), and how are those entries kept?

Readers and decisions:
- **bahram** (master_data_admin), **admin** (SuperAdmin): keep the plant's templates, cause codes and checklists; import and export them; retire what should no longer be chosen.
- **TenantAdmin**: reads every list and record (no write controls).
- **farid** (reliability_engineer, facilitator): would read a template's tree and a cause's description before choosing them on New investigation and in the Causes card; **refused today** (Ask 54.1).
- **reza**, **maryam** (manager_approver): the server lets them change all three lists; **refused today** (Ask 54.1). As closure approvers they read cause codes on investigations, not here.
- **leila**, **omid** (team members, action owners), **sara** (approved loss), **neda**: no decision here; refused; they meet the entries inside investigations.
- No maintenance-planner role exists; the page assumes none.

Basis: `GET /v2/rca-templates`, `/rca-causes`, `/verification-checklists` (keyset pages of 20; `q`, `status`; causes `rootsOnly` / `parentId`), readable by every plant member; writes for `MASTER_DATA_WRITERS` (`master_data_admin`, `manager_approver`) with a tenant-wide grant, If-Match and Idempotency-Key; no money; no dates on screen. Checked against the code (files in `what-goes-what-stays.md`), the investigation code that consumes the library (`pages/template-select.tsx`, `rca-case/rca-case-template.ts`, `case/causes/cause-code-select.tsx`, `logic-tree-tool.tsx`) and the before captures (`evidence/pages/54-rca-library/before/` admin 1440 / 1000 / 390 day and night, reza, sara, leila, farid, neda, omid; `causes/before/`, `checklists/before/`; `pages-demo/54-rca-library/before-demo/`, a refusal as the demo plant's manager approver).

The library touches no stop, duration or loss figure, so downtime-sme and pla-sme do not apply.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | Only master-data administrators reach the pages; the facilitator (farid) and the manager approvers the server lets write (reza, maryam) are refused (`role-farid.png`, `role-reza.png`), and the pickers inside investigations show only names. | ask | Ask 54.1 → RCA writers open the pages; manager approvers and master-data administrators change them (Recommended (c)). |
| U2 | First screenful answers the reader's question | The list is the first block after a labelled filter row; at 390 the header buttons take three rows and the filters three more before any row (`390-day.png`). | fix | Header holds eyebrow and title only; filters in the band, one summary button at 390 (rulings 1, 3, 6). |
| U3 | Work actions where the decision is made, by server role set | Add / Import / Export in the header; Retire selected in the card; Retire / Restore in the record header; write controls follow `canWriteCodes` = `MASTER_DATA_WRITERS`, but the page gate refuses manager approvers. | fix + ask | Actions into the list card's head and the Details card's head (rulings 6, 14); who may open the pages: Ask 54.1. |
| O1 | Why → what we know → what we do → did it work → history | Not an investigation: the library feeds the "what we know" step (templates, cause codes) and was meant to feed "did it work" (checklists). | pass | Not on this page; the helps say where each entry is used (ruling 23). |
| O2 | Header states the object once; body does not repeat it | Breadcrumb "RCA library ›" over the tab row's same names; on record pages the Back link beside the tab row, the h1 and the facts' "Name". | fix | Eyebrow and title; Back link and "Name" fact go (rulings 1, 13, 15). |
| O3 | Workflow and blockers near the move; foot strip in work order | Retire in the header, far from the status it changes; a retired checklist blocks saving a template with no visible reason; no foot strip. | fix | Retire / Restore beside the badge (ruling 14); the retired checklist shown with its reason (ruling 18); no foot strip: the tabs are catalogues, not steps (ruling 2). |
| M1 | Glossary words | "RCAs that named it keep it" (cause retire); "an RCA can start from" (template ⓘ); otherwise "investigation". | fix | "Investigations that named it keep it" (ruling 22); helps say "investigation" (ruling 23). |
| M2 | Hypothesis, verified cause, root / direct / contributing distinct | Template nodes and cause codes carry no verification state and no "Root cause" badge; the copied nodes start open and not verified (`flattenTemplateTree`); the ⓘ "from the failure down to root causes" names no verification. | fix | The helps say a node becomes an unverified candidate and a code is never a verified cause (ruling 23); categories stay neutral badges (ruling 9). |
| M3 | No absent value shown as a value | "—" for no category, description, checklists, colour, items; the colour form turns an empty value into `#3B82F6` on save. | fix | Absence words (ruling 8); the color is no longer sent (Ask 54.3 (b)). |
| M4 | Tones from one source; overdue warning; classification neutral | `RecordStatusBadge` Active = success; categories outline badges; no overdue here. | fix | Active = info (§13 rule 5, ruling 24, shared); categories the neutral badge (ruling 9). |
| M5 | Verdict words and reasons as the server sends them | No verdict; refusals (code in use, active sub-causes, move into own subtree, retired checklist) come from the server; the checklist ⓘ promises "confirm an RCA's fix worked", which no verdict reads. | ask | Ask 54.2 → the helps say checklists are not used by investigations yet (Recommended (a)); server refusals unchanged. |
| M6 | Approved loss names unit, currency, basis | No loss here. | pass | Not on this page. |
| M7 | No blame wording | Labels and prompts carry none; the category "Personnel" is neutral; HDPE-TRAIN's PE-INSPECTION-SKILL reads "Inspection skill or training gap" (a condition). Nothing tells a writer that "operator error" is not a root cause. | fix | The causes help: name the condition, not a person; human error is a symptom (ruling 23). No block added. |
| M8 | No violet unless labelled AI | No AI, no violet; the checklist dot paints a stored hex. | ask | Ask 54.3 → no dot; the field disabled with "Colors come from the Traverse design system" (Recommended (b)). |
| C1 | Everything of today in "what stays" | Lists, columns, filters, tree, dialogs, import / export, retire / restore, facts, result dialog, guard: all listed. | pass | — |
| C2 | Warnings stay visible | Retired badge on tree rows and record pages; retire refusals as toasts and in the move dialog; the retired-checklist refusal is not explained. | fix | Ruling 18; retired lock line (ruling 14). |
| C3 | Evidence keeps its traceability | A node's description and older-format note reach every new investigation but are hidden in the library (the note always, the description outside the edit dialog). | ask | Ask 54.4 → both read-only under the node's name (Recommended (a)). |
| C4 | Actions keep owner, due, status, verifier together | No RCA actions here. | pass | Not on this page. |
| D1 | Case ↔ trigger ↔ linked events | Not on this page. | pass | Not on this page. |
| D2 | Case ↔ approved loss lines | Not on this page. | pass | Not on this page. |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks | Templates → New investigation, causes → typed causes, checklists → nothing (see M5). | pass | No link added (ruling 27); the helps name the uses. |
| D4 | Counts and tiles drill | "Logic tree nodes" and "Checklists" counts per template open the template, where the nodes and checklists are. | pass | Rows keep opening the record. |
| D5 | Drills keep scope in the URL | `q`, `status`, `sort` in the URL; opening a record and Cancel return to the bare list. | fix | `?back=` on row links (ruling 12). |
| S1 | Case states read correctly | No case states; Active / Retired only. | pass | Not on this page. |
| S2 | Overdue warning, not alarm | No due dates. | pass | Not on this page. |
| S3 | What is missing is said | "No RCA template with this status yet." for every status; "The tree is empty. Add a top-level node to start." also to readers. | fix | Empty texts by status, search and role (ruling 11). |
| S4 | Verification states | None here. | pass | Not on this page. |
| S5 | AI unavailable | No AI. | pass | Not on this page. |
| S6 | Loading, empty, error distinct | Lists and records have skeleton, empty and error with Retry; a failed sub-cause load reads "Could not load the sub-causes." without Retry. | fix | Retry on the sub-cause line (ruling 11). |
| R1 | Checked as admin, reza, omid, sara, leila, farid (maryam for closure) | Before captures: admin sees everything; reza, farid, sara, leila, neda, omid the refusal; the demo manager approver the refusal. maryam is a manager approver (as reza). | pass | Refusal gets the eyebrow (ruling 26); role views per Ask 54.1 in the sample (`&role=`). |
| R2 | Writers vs readers | TenantAdmin reads facts and a tree without actions; no dead buttons; the empty tree text invites readers to add nodes. | fix | Readers' empty tree "No nodes in this template." (ruling 11). |
| R3 | Owners update only their own action | No actions. | pass | Not on this page. |
| R4 | Approve / reject / reopen only for an independent approver | No approvals; library changes are not maker-checker (single writer, audit log). | pass | Not proposed. |
| R5 | omid: no money, layout reads | omid is refused; no money on the page. | pass | — |

#### Owner decisions (one per "ask")

1. **Ask 54.1 (U1, U3): Who may open the RCA library?** — Recommended: **(c)** RCA writers open the pages; manager approvers and master-data administrators change them, as the server already allows; reliability engineers read. Because the facilitator reads a template's tree and a cause's description before choosing them (U1, C3), and the screen follows the server's own role set (owner decision 2026-10-12), as the code library already does for manager approvers.
2. **Ask 54.2 (M5): Verification checklists are not read by any investigation. What now?** — Recommended: **(a)** keep the pages; the helps say they are not used by investigations yet; using them is a backend item. Because a help must not promise an effect the system does not have (invariant 2: the effectiveness verdict is the server's), and this phase moves and regroups.
3. **Ask 54.3 (M8): The checklist's stored "Badge colour"?** — Recommended: **(b)** no dot; the field disabled with "Colors come from the Traverse design system"; the form stops sending a color. Because D3 and its Branding precedent D4-3; it also ends the `#3B82F6` default written over an empty value.
4. **Ask 54.4 (C3): Show a node's description and older-format note in the tree?** — Recommended: **(a)** both read-only, a muted line under the name. Because what an investigation receives stays traceable where it is maintained (invariant 11); nothing new becomes editable.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| rca-sme vocabulary: "Cause code (Master data › RCA causes)" | The app names it Configuration › RCA library › Cause library | Screen words follow the app; the skill's wording is stale (no change) |
| `useMasterDataWriter` comment: writers are `master_data_admin` and `manager_approver`; the page gate admits only `canManageMasterData` | Manager approvers are writers in code and refused on screen | Ask 54.1 |
| Card ⓘ and the master-data overview tile: checklists "confirm an RCA's fix worked", "the checklists they ask for" | No investigation reads checklists (`features/rca`, `rca-case`, `domain/rca`) | Ask 54.2 (helps); the overview tile belongs to page 43 |
| Template retire note: "new investigations can no longer start from it" | True; but "Reset to template" in an investigation still copies the retired template's current tree | Said in the help (ruling 23); behaviour unchanged |
| Checklist retire note: "Templates keep naming it" | True for reading; saving such a template is refused | Ruling 18 |
| rca-sme §2 "Not built: hypothesis states" | Library entries carry no verification state, and the copied nodes start unverified | Help wording only (ruling 23) |

No point remains where no option could be recommended.
