### SME & functional check — Knowledge base (`/rca-knowledge-base`)
Question the page answers: Which lessons has this plant learned from its closed investigations, and other plants shared with it? Which of them are proven practice? Which entry should I open?
Readers and decisions:
- farid (reliability_engineer) → find past lessons for a failure, asset or reason before or during an investigation; pick drafts to review and publish (on the entry).
- reza (manager_approver), and maryam as closure reviewer → review unpublished entries to publish; choose published lessons to share with other plants (on the entry).
- leila (production_engineer) → reuse a verified practice on her unit; avoid a fix shared as a caution.
- sara (production_accountant), neda (quality_approver) → read lessons, export the register; nothing to decide here.
- omid (operator) → today: no access. Ask A3: read the lessons his event page points to.
- admin → all of it. viewer → read and export, no votes.
Basis:
- `GET /v2/rca-knowledge`: keyset, 20 a page, newest written first; server filters `q`, `unitId`, `reasonCodeId`, `published` (and `assetId` with Ask A2); scope = plant and unit grants (`scopedQuery`).
- `GET /v2/rca-knowledge/shared`: 25 a page, redacted, read-only.
- Export: every match up to 2,000 entries (100 a request), dates ISO / UTC.
- Record quality and lesson status are the server's; no money on the page; Closed is the plant day of `closedAt`.

Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/24-knowledge-base/before/`: admin at 1440 / 1000 / 390, day and night; reza, farid, leila, sara, neda, omid).

#### Table A — rca-sme (§5)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". No maintenance-planner role is assumed. | pass | — |
| U2 | First screenful answers the reader's question | 230 px of labelled filters, then rows that show title, root cause and a coloured completeness score. Whether a lesson's fix was proven is not on the list (before 1440-day). | ask | Band above the list, unlabelled (ruling 3). The lesson column is Ask A1 (ruling 8). |
| U3 | Work actions where the decision is made | Publish and share live on the entry, beside the lesson (page 25). Export sits in the header, away from the filters it obeys. | fix | Export at the band's far end, its note on the band (ruling 5). |
| O1 | Why → what we know → what we do → did it work → history | A list: title and root cause (what we know), the lesson status is missing (did it work), then the record facts. | ask | Columns Entry · Lesson · Record quality · State · Unit · Asset · Helpful · Closed (Ask A1, rulings 8–11). |
| O2 | Header states the case once | Not on this page (a register, no case header). | pass | — |
| O3 | Blockers near the move; foot strip in work order | No blocker here. No foot strip; other plants' lessons hide behind a closed disclosure. | fix | Views row and "Next: From other plants →" (rulings 2, 16). |
| M1 | Words match GLOSSARY and §3 | "Investigation", "Record quality" (QA L11), "Reason code", "Whole plant". The ⓘ says "a reliability engineer or manager publishes them"; "manager" means the manager approver, kept word for word. | pass | The help names the role sets in full. |
| M2 | Hypothesis, verified cause and root cause kept apart | The list shows the investigation's root-cause text, the case's own words. Whether the lesson's fix was verified effective is not on the list, while the completeness score is painted in the action colour. | ask | Neutral score (ruling 9); lesson badge, success only for Verified practice (Ask A1, ruling 8). |
| M3 | No absent value shown as a value | Asset "—", unit "Whole plant" / "Unknown unit", Helpful 0 is a real count. The empty text claims "No entry matches these filters." when no filter is set. | fix | Empty text by cause (ruling 14). |
| M4 | Tones from one source; classification neutral | Published = primary fill; Record quality coloured by browser thresholds; Caution red on other plants' lessons. | fix | One tone map: lesson status, publication; score neutral (rulings 8–10, 15). |
| M5 | Verdict words and basis as the server sends them | Lesson words come from the server's three values (`RCA_LESSON_STATUS_LABELS`); the score is the server's. | pass | Help gives the score's factors and the lesson rule (ruling 7). |
| M6 | Approved loss names unit, currency and basis | Not on this page. | pass | — |
| M7 | No blame wording | Labels add none. Cause texts are the investigations' own ("The inspection process failed to detect…" is a system condition). | pass | — |
| M8 | No violet unless labelled AI | None. The similarity ranking is not on this page. | pass | — |
| C1 | Everything of today in "what stays" | Filters, columns, pager, export, Clear filters, other plants' lessons, redirect, no-plant text, test ids. | pass | — |
| C2 | Warnings stay visible | The export's cut note, "Unpublished", "Caution: not effective" (other plants). | pass | Cut note on the band (ruling 5); caution in warning (ruling 15). |
| C3 | Evidence keeps its traceability | Not on this page. | pass | — |
| C4 | Actions keep owner, due, status together | Not on this page (the entry shows the count, page 25). | pass | — |
| D1 | Case ↔ trigger event ↔ linked events | Not on this page (entry → source investigation on page 25). Operators reach entries from the event page and are refused. | ask | Ask A3. |
| D2 | Case ↔ approved loss lines | Not on this page. | pass | — |
| D3 | Case ↔ actions ↔ recommendations | Not on this page. | pass | — |
| D4 | Counts and tiles drill to filtered lists | No tiles. Each row opens its entry. Helpful is a vote count with no list behind it (votes are not shown by person). | pass | — |
| D5 | Drills keep scope in the URL | Filters live in the URL and Back keeps them. The entry's back link opens the list unfiltered. | fix | The row carries the list's filters to the entry (ruling 20). |
| S1 | Each case state reads correctly | Not on this page (the source investigation's status shows on the entry). | pass | — |
| S2 | Overdue is a warning | Not on this page. | pass | — |
| S3 | Missing things are named | Today one empty text serves every cause. | fix | Ruling 14. |
| S4 | Verification states | Lesson status = the effectiveness verdict at closure (Verified practice, Caution, Not verified). Not on the list today. | ask | Ask A1. |
| S5 | AI unavailable | No AI. | pass | — |
| S6 | Loading, empty and error distinct | The list: the table's own loading, error with Retry and empty. Other plants: loading, error with Retry and its empty text. | pass | Kept; one empty text per cause (ruling 14). |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ maryam) | Role captures: admin, reza, farid, leila, sara, neda see the same list; omid gets "No access". maryam is the same role as reza. | pass | — |
| R2 | Writers vs readers | No writes on this page; Export for every role. | pass | — |
| R3 | Owners see only their own action | Not on this page. | pass | — |
| R4 | Approve / reopen only for an independent approver | Not on this page. | pass | — |
| R5 | omid: no money, his actions only, layout reads | No money anywhere on the page. The page is refused although his event page links to its entries. | ask | Ask A3 (ruling 17). |

Red flags (§6) checked: none of the list's rows are totalled; nothing is violet; no "Verified" word on anything but the lesson status of an effective verdict. Open point for the owner, no change proposed: every member sees unpublished entries by default (engineering default of 2026-10-12, never reviewed by the owner). SME CA9 asks to share approved factual lessons. The badge and the help mark drafts as not reviewed yet (ruling 22).

#### Table B — downtime-sme and pla-sme

The page shows no stop time, count, availability, loss quantity or money. Only the reason-code filter touches downtime coding.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| downtime M8 | Glossary words; one name per reason | The Reason code filter lists "CODE · Name" from the reason library, the form page 15 ruling 12 settled. | pass | — |
| downtime D2 | A list says which filters it carries | The reason-code filter matches entries whose investigation links an event coded with that reason. Today nothing says so. | fix | Help, "Filters" part (ruling 7). |
| pla M1–M8, D1–D5 | Loss figures, units, drills | None on this page. | pass | n/a |

#### Owner decisions (one per "ask")

1. **Ask A1 (U2, O1, M2, S4).** Show each entry's lesson status in the list? — Recommended: yes, a "Lesson" column with the status badge and a "Lesson" column in the CSV. Because SME CA9 and invariant 2 ask that an unverified lesson never reads as proven, and a reader picks lessons from this list.
2. **Ask A2 (U2).** Offer the server's asset filter in the band? — Recommended: yes, "All assets" after Unit. Because "has this equipment failed like this before?" is the knowledge base's first question, and the server already filters by the entry's asset and its linked events' assets.
3. **Ask A3 (D1, R5).** Open the knowledge base to operators? — Recommended: yes, read-only (menu, list, entries; votes as every member). Because operators are shown these lessons on the event page and then refused, lessons learned are meant for the people who run the equipment, and the pages hold no money.

#### Doc–code gaps this page touches (`.claude/Skills/rca-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| Guide §8.6 "Lessons are shared across the organisation" | Sharing is per entry, by a manager approver, for published entries only; other plants' lessons are a separate read-only list | The help says what is shared and by whom (ruling 7) |
| DECISIONS 2026-10-12 engineering defaults (quality formula, drafts visible to every member) | The score's factors and the default State filter | Stated in the help; drafts left as built (ruling 22) |

No point remains where no option could be recommended.
