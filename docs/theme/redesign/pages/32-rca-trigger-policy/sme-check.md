### SME & functional check — RCA trigger policy (`/events/rca-triggers`)

**Question the page answers:** when does an event call for an investigation, and by which rules are investigations accepted and their actions judged, now and in each earlier version?

**Readers and decisions:**
- **reza** (manager_approver) → write a new version for the plant or a unit, with a reason.
- **farid** (reliability_engineer) → read why a trigger fired, and which method, team and effectiveness rules his investigation must meet.
- **maryam** (manager_approver, closure reviewer) → read the effectiveness rules behind a verdict.
- **leila** and **omid** (team members, action owners) → read what triggered the investigation they work on.
- **sara** (production accountant) → the quantity rule, against approved loss.
- **neda** → reads.
- **admin** → all of it.

No maintenance-planner role exists and none is assumed.

**Basis:**
- `GET /v2/rca-policies/current?unitId=` (the plant-wide version when the unit has none) and `GET /v2/rca-policies` (newest first, 20 per page, each version's whole body);
- `POST /v2/rca-policies`: `manager_approver`; a plant-wide version needs a plant-wide grant; in force from now; fields left out keep the version in force; 422 `INVALID_POLICY`;
- money: the limit and its currency are withheld from roles without `canViewMoney`;
- dates: plant time.

Trigger maths is the server's (`domain/rca/rca-triggers.ts`, `rca-case/triggers/trigger-inputs.ts`). Checked against the code (files in `what-goes-what-stays.md`) and the before captures:
- HDPE-TRAIN: admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda and omid;
- the demo plant at 1440 / 390, as its manager approver.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". | pass | — |
| U2 | The first screenful answers the reader's question | The In force list comes first, but each row is a run-on sentence; at 390 they wrap in a 6-word column. A manager gets the whole form right under it. | fix | Two cards with one rule per row; the form in its own view (rulings 3–7). |
| U3 | Work actions where the decision is made, by server role set | "Save as new version" for `manager_approver` only (`canManageRcaPolicies`); others get the read-only line. Only managers have a link to the page. | ask | Ask 1: the Event Hub link for every role. The form stays manager-only (rulings 9, 10). |
| O1 | Why → what we know → what we do → did it work → history | The page is the "why" rule set (triggers) plus the "did it work" and depth rules (effectiveness, methods). History exists but is collapsed and shows triggers only. | ask | Views In force · New version · Version history (ruling 3). Ask 3: a past version in full. |
| O2 | The header states the object once | Breadcrumb and h1; the version and its date sit inside the list; the plant-wide inheritance is in brackets after the number. | fix | Eyebrow + title; "Version 2 · in force since 18 Oct 19:48" in the card head; the "Plant-wide" badge (rulings 1, 4, 8). |
| O3 | Workflow near the move; foot strip | No foot strip. The form sits under the read-out, so every value shows twice. | fix | Foot strip "Next: …"; the form in its own view (ruling 3). |
| M1 | Glossary words | "Investigation", "Recommend an investigation". Trigger names differ from the recommendations' ("unplanned stops from 2 h" vs "Long unplanned stop"). One rule has three names (form, recommendations, page 21). | fix | Recommendation names per row; "Bad-actor trigger" in page 21's words, with its recommendation name (ruling 5). Unifying the names elsewhere is flagged (ruling 21). |
| M2 | Hypothesis / verified / cause kinds apart | Not on this page; "Root causes refused on their own" is a rule list, not a cause. | pass | Not on this page. |
| M3 | No absent value shown as a value | Withheld money reads "no money limit"; the history's empty "Why" is "—". | fix | Money row only for money roles (ruling 6); "Not stated" (ruling 16). |
| M4 | Tones from one source; overdue warning; priority neutral | No badges. | pass | "Plant-wide" as the neutral classification badge (ruling 8). |
| M5 | Verdict words, reasons and policy version visible | The version is shown; the effectiveness rule words match the verdict rules. The 5-Why minimum, the zero-repeat classes and the FMEA priority rules are sent but not shown. A past version's rules cannot be read. | ask | Asks 2 and 3. |
| M6 | Approved loss: unit, currency, basis | The quantity trigger names "approved lost quantity … of the unit's daily plan". The money limit names its currency and "approved value". | pass | Kept, for money roles (ruling 6). |
| M7 | No blame wording | "Root causes refused on their own: operator error, human error, operator mistake": the policy refuses blame as a root cause. | pass | Kept, word for word. |
| M8 | No violet unless labelled AI | None; triggers are rules, not AI. | pass | The help says the triggers are fixed rules (ruling 17). |
| C1 | Everything of today in "what stays" | Fields, checks, scope, history columns, read-only line, role gate: listed. | pass | — |
| C2 | Warnings stay visible | "Takes effect immediately for new and running events; earlier recommendations stay as they were." is a section description. | fix | The New version card's head line, with the scope (rulings 8, 10). |
| C3 | Evidence keeps traceability | Not evidence. | pass | Not on this page. |
| C4 | Actions keep owner, due, status together | Not actions; the effectiveness rules that judge them are listed. | pass | Not on this page. |
| D1 | Case ↔ trigger ↔ linked events | Recommendations name "RCA policy v2", but nothing opens the policy from there. | ask | Ask 1 (a) would add that link. Recommended (b): the Event Hub link only. |
| D2 | Case ↔ approved loss | Not on this page. | pass | Not on this page. |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks | Not on this page. | pass | Not on this page. |
| D4 | Counts drill | "9 priority rules" is a count with no list. | ask | Ask 2: the table. |
| D5 | Drills keep scope in the URL | `?unit=` in the URL; the history is collapsed and not in the URL. | fix | `?view=` and `&version=` with `?unit=` kept (ruling 3, Ask 3). |
| S1 | Case states | Not a case. | pass | Not on this page. |
| S2 | Overdue: warning | Not on this page. | pass | Not on this page. |
| S3 | What is missing is said | Off triggers read "no duration trigger", "no cumulative trigger", "no money limit". The inherited version reads "(plant-wide; this unit has no own version)". | fix | "Off"; the "Plant-wide" badge and line (rulings 5, 8). |
| S4 | Verification states | The effectiveness rules (coverage, minimum run hours, required reduction) that give "Not enough evidence yet" are shown. | pass | Kept; the help says what each decides (ruling 17). |
| S5 | AI unavailable | No AI. | pass | Not on this page. |
| S6 | Loading, empty and error distinct | Skeleton, error with Retry for the current version; the history table's own states. | pass | Kept inside the cards. |
| R1 | Checked as admin, reza, omid, sara, leila, farid (and maryam) | Before captures: admin and reza get the form; farid, leila, sara, neda and omid the read-out. maryam (manager approver) would get the form like reza. | pass | At build, prove omid on the demo plant (money limit withheld). |
| R2 | Writers vs readers | The form is hidden for readers; the read-only line shows. A disabled Save says nothing. | fix | Read-only line in the card head; the Save reason (rulings 9, 13). |
| R3 | Owners update only their own action | Not on this page. | pass | Not on this page. |
| R4 | Approve / reopen only for an independent approver | Not on this page. A policy version is not approved by a second person: the writer's version is in force at once. | pass | Kept, and flagged in `build-tasks.md` (a four-eyes rule would be a product decision). |
| R5 | omid: no money, layout reads | The money limit is withheld, but the read-out says "no money limit"; the layout otherwise reads. | fix | Money row hidden for omid (ruling 6). |

#### Owner decisions (one per "ask")

1. **Ask 1 (U3, D1): who reaches the page, and from where?** — Recommended **(b)**: the Event Hub's band link for every role. Reliability engineers read why a trigger fired (rca-sme page note), the page already opens read-only for everyone, and a recommendation's "RCA policy v2" link (option (a)) changes pages 18 and 30 too.
2. **Ask 2 (M5, D4): show the 5-Why minimum levels, the zero-repeat classes and the FMEA priority rules?** — Recommended **(a)**, because rules and policy versions stay visible (rca-sme C1, M5). These values decide acceptance and verdicts, and the priority rules are illustrative values a reader should be able to check.
3. **Ask 3 (O1, M5): open a past version in full from the history?** — Recommended **(a)**, because recommendations and action baselines name the version they were made under, and the list already carries each version's whole body.
4. **Ask 4 (owner text rule; QA L9): pick methods by name instead of typing keys?** — Recommended **(a)**, because code names stay off the screen. These method rules decide investigation depth at acceptance, so a typed key is a governance error waiting for a 422.

#### Doc-code gaps and cross-page points this page touches (`.claude/Skills/rca-sme/references/doc-code-gaps.md`)

| Point | Effect here | Handling |
|---|---|---|
| G5: a trigger never changes the event's RCA state | The help says a trigger recommends and never changes the event | Help (ruling 17) |
| Pilot values wait for the reliability lead, finance and HSE | Every threshold is a pilot value | The help says the values are this plant's settings, not a standard |
| Page 21 help "never opens one", "halved for a critical asset" | True only under today's settings | Flagged (ruling 21) |
| Page 21 review 21.3: a dismissed recommendation still shows "Triggered" on Bad actors | The report's firings ignore the recommendation's state | Backend, flagged in `build-tasks.md`; this page's help does not promise otherwise |
| "Downtime adding up on one asset" vs "Bad-actor trigger" | Two names for one rule | Both shown on the bad-actor row (ruling 5); unifying is flagged (ruling 21) |

downtime-sme, for the trigger words that touch stops: durations go through the plant's duration format ("2 h", "8 h"); "unplanned" is the schedule class; incidents are counted once per occurrence (repeat incidents). Nothing on this page sums stop time in the browser.

No point remains where no option could be recommended.
