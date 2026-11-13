### SME & functional check — Knowledge entry (`/rca-knowledge-base/:entryId`)
Question the page answers: What did this investigation learn (problem, root cause, recommendations)? Can I trust and reuse it (lesson status, record quality, actions, source investigation)? For writers: should it be published or shared?
Readers and decisions:
- farid (reliability_engineer) → judge a draft and publish it, or withdraw a published one; reuse the lesson in a new investigation.
- reza (manager_approver), and maryam as closure reviewer → publish; share a published lesson with the other plants of the organization, or stop sharing it.
- leila (production_engineer) → decide whether to apply the recommendations on her unit; vote helpful.
- sara (production_accountant), neda (quality_approver) → read; vote.
- omid (operator) → today: no access, although his event page links here. Page 24 Ask A3: read and vote.
- admin → all of it. viewer → read.
Basis:
- Reads: `GET /v2/rca-knowledge/:id` (ETag = row version; foreign or out-of-unit id → 404).
- Writes: `POST …/votes` (Idempotency-Key; read-only roles refused); `POST …/publish | unpublish` (RCA writers, If-Match; unpublishing also stops sharing); `POST …/share | unshare` (manager approvers, If-Match; 409 `NOT_PUBLISHED`).
- Names: failure-mode names from the plant failure dictionary; people from the member directory (Ask B2).
- Plant time for dates; no money on the page.

Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/25-knowledge-entry/before/`: admin at 1440 / 1000 / 390, day and night; reza, farid, leila, sara, neda, omid). The source code of the closure (`rca-case/rca-knowledge.ts`) was read for what an entry carries and how its lesson status is set.

#### Table A — rca-sme (§5)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the reader's question | Title, then a nine-item line of badges and facts. The primary-filled "Record quality" and "Published" outshine the grey "Not verified". The lesson texts start 280 px down. | fix | Two columns: the lesson on the left, trust and actions on the right (rulings 4, 5, 20). |
| U3 | Work actions where the decision is made | Publish and Share in the header, away from the badges they change; Share disabled with a loose "Publish it first." | fix | One Publication card: state beside action; reason tied to the button (ruling 11). |
| O1 | Why → what we know → what we do → did it work → history | A lesson page: problem → root cause → recommendations (what we know and do), lesson status (did it work), then publication and feedback. Today the trust facts come first in a run-on line. | fix | Lesson card first: status badge, facts, texts; then Publication, Record quality, votes (rulings 4–5). |
| O2 | Header states the case once; the body does not repeat it | The title is the h1 and again the source link's text (the entry takes its investigation's title). | fix | One title in the band field; the link reads "Source investigation ↗" (rulings 1, 6). |
| O3 | Blockers near the move | "Publish it first." sits under the Share button, which is right, but is not tied to it. | fix | `DisabledReason` with `aria-describedby` (ruling 11). |
| M1 | Words match GLOSSARY and §3 | "Source investigation", "Recommendations", lesson words. The section "Quality" breaks QA L11 ("Record quality"). | fix | "Record quality" card (ruling 10). |
| M2 | Hypothesis, verified cause and root cause kept apart | The root cause is the investigation's own text, one of its two authoritative places (invariant 18), shown once. Whether its fix was verified effective is the lesson status, styled quieter than the completeness score. | fix | Lesson badge on the lesson card; success only for Verified practice; score neutral (rulings 5, 10, 20). |
| M3 | No absent value shown as a value | "Not written down." and "None recorded." are right. A missing asset or failure mode drops its fact; an unlinked entry says nothing about its investigation. | fix | "No asset named", "No failure mode recorded", "No longer linked to an investigation" (rulings 7, 8). |
| M4 | Tones from one source; classification neutral | Caution red; Record quality and Published in the action colour; investigation status a raw word. | fix | Lesson, publication and investigation status from the tone map; score and "Shared" neutral (rulings 6, 20). |
| M5 | Verdict words and basis as the server sends them | Lesson words come from the server's three values. The source investigation's live verdict (`caseEffectiveness`) is visible only through the "Verified effective" factor. | pass | The lesson help says the status is set from the verdict at closure (ruling 5). |
| M6 | Approved loss names unit, currency and basis | Not on this page. The problem text may name tonnes ("losing 28 t"), but that is the investigation's own words, not a figure. | pass | — |
| M7 | No blame wording | Labels add none. The captured root cause names a system condition (the inspection process). | pass | — |
| M8 | No violet unless labelled AI | None. | pass | — |
| C1 | Everything of today in "what stays" | Every fact, text, button, vote, error, state and test id. | pass | — |
| C2 | Warnings stay visible | "Publish it first.", the caution status, "Not verified", the 412 and 409 errors. Unpublishing a shared entry silently stops the sharing. | fix | The Unpublish button says so (ruling 11). |
| C3 | Evidence keeps its traceability | Not on this page: an entry carries no evidence; its investigation does, one click away. | pass | — |
| C4 | Actions keep owner, due, status together | The entry shows only the count "2 done of 2 (n cancelled)". The actions themselves live on the investigation. | ask | Ask B3 (the count opens them). |
| D1 | Case ↔ trigger event ↔ linked events | Entry → source investigation (link); events through the investigation. Operators arrive from the event page's similar list and are refused. | ask | Page 24 Ask A3. The investigation → entry direction is not built (page 19). |
| D2 | Case ↔ approved loss lines | Not on this page. | pass | — |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks | Recommendations listed as titles (the closure copy); the actions count has no link. | ask | Ask B3. |
| D4 | Counts drill | Actions count: no drill (Ask B3). Helpful counts: votes have no list by person. | ask | Ask B3. |
| D5 | Drills keep scope | The back link opens the list unfiltered. | fix | "Knowledge base ↗" with the list's filters (ruling 2). |
| S1 | Each case state reads correctly | The source investigation's status is a raw word in brackets. | fix | Status badge (ruling 6). |
| S2 | Overdue is a warning | Not on this page. | pass | — |
| S3 | Missing things are named | See M3. Who reviewed the lesson is never said. | ask | Rulings 7–8; Ask B2. |
| S4 | Verification states | Lesson status: Verified practice / Caution: not effective / Not verified. A closed investigation with every action done can still be "Not verified" (no effective verdict recorded at closure), and nothing explains it. | fix | Lesson help explains the three states and that rule (ruling 5). |
| S5 | AI unavailable | No AI. | pass | — |
| S6 | Loading, empty and error distinct | Loading and error are distinct. A 404 shows Retry, which cannot help. | fix | Not-found text without Retry; the band stays (ruling 3). |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ maryam) | Role captures as listed; maryam holds reza's role. | pass | — |
| R2 | Writers vs readers; hint for others | Publish hidden for non-writers, Share hidden for farid, with no hint. Votes hidden for read-only roles. | fix | One-line hints; `ReadOnlyHint` (ruling 12). |
| R3 | Owners see only their own action | Not on this page. | pass | — |
| R4 | Decisions only for the right role; others see who can | Share (manager approvers) and Publish (RCA writers) follow the server's sets; nobody else sees who can. Who published is not shown. | ask | Hints (ruling 12); Ask B2. |
| R5 | omid: no money, layout reads | No money. Refused today. | ask | Page 24 Ask A3. |

Red flags (§6) checked:
- "Verified" appears only as "Verified practice" (an effective verdict).
- A caution is no longer red.
- No AI styling.
- Nothing summed.
- A closed source investigation shows as read-only through its own page; this page offers no edit of the lesson texts, as today.

#### Table B — downtime-sme and pla-sme

The page shows no stop time, count, availability, loss quantity or money. The failure mode comes from the linked stops (the most frequent one). The problem text may quote stop times or tonnes in the investigation's own words; nothing is computed.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| downtime M8 | Glossary words | "Failure mode" with the plant dictionary's name (QA L7). | pass | — |
| pla M1–M8, D1–D5 | Loss figures, units, drills | None on this page. | pass | n/a |

#### Owner decisions (one per "ask")

1. **Ask B1 (owner object-page rule; D5).** Give the entry page its object band: an entry field and ‹ newer / › older steppers through the list's filtered order? — Recommended: yes, both. Because the owner's object-page rule asks for them (pages 9, 10), and publishers review drafts one after another. The list endpoint already answers the neighbour reads.
2. **Ask B2 (S3, R4; invariant 13).** Show who closed the investigation, who published the entry and when, and when it was shared? — Recommended: yes, all three, by name. Because publishing is the review that makes a lesson reviewed learning, and readers and auditors need to see who did it.
3. **Ask B3 (C4, D3, D4; invariant 19).** Should "Actions 2 done of 2" open the investigation's actions? — Recommended: yes. Because every count drills down, and a reader judging a "Not verified" lesson needs to see the actions and their verification.
4. **Page 24 Ask A3 (D1, R5).** Operators' access. — Recommended there: open the knowledge base read-only.

#### Doc–code gaps this page touches (`.claude/Skills/rca-sme/references/doc-code-gaps.md` and `app-model.md`)

| Gap | Effect here | Handling |
|---|---|---|
| `app-model.md` §8: similar entries weighted "failure mode 4, asset 3, reason 2, text 1, unit 1"; the controller summary says "asset 3 + reason 2 + unit 1" | Not shown here (the event page shows the matches) | No change; noted for page 30 |
| Lesson status is set at closure and rewritten only at a later closure; the investigation's verdict can be re-evaluated while it is reopened | A reopened investigation shows its live status badge while the entry keeps the old lesson status | Investigation badge (ruling 6); help says when the status is set (ruling 5) |
| Guide §8.6 "Lessons are shared across the organisation" | Sharing is per entry, by a manager approver, published entries only | Publication help (ruling 11) |

No point remains where no option could be recommended.
