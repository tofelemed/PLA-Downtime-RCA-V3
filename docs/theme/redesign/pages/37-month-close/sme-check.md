### SME & functional check — Month close (`/month-close`)
Question the page answers: Can this plant month be closed now — what still blocks it, by when must each sign-off happen, and who has signed — and, once closed, what was signed and what did the close leave out?
Readers and decisions: reza (manager_approver) → close the month's quantities when every period is approved, every day certified and the month has ended, or reopen a closing month; kamran (finance_approver) → sign off finance and lock the month (never if he closed the quantities), or reopen; sara (production_accountant) → clear the periods not approved and the open change proposals before the deadline, review materiality when the policy requires it; leila (production_engineer) → which of her periods and exceptions hold the close; darya (finance_maintainer), farid, neda, arman → read what is closed and when; admin → all of it (SuperAdmin may sign both steps); omid (operator) → no access.
Basis: no ledger figures — workflow counts of the plant's financial month in the close calendar (Solar Hijri on HDPE-TRAIN, policy `month_close`); periods counted by operational date, all units, only those an approved plan covers (P-0); approved latest revisions; deadlines in working days from the plant's published calendar; materiality on the approved ledger's adjustment lines; grain and basis per period (HDPE-TRAIN day + declared; the demo plant shift + computed).

Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/37-month-close/before/`: admin 1440 / 1000 / 390 day and night; reza, sara, leila, farid, neda, omid at 1440; `evidence/pages-demo/37-month-close/before-demo/`: 1440, 390).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". kamran and darya are not in the before captures. | pass | Capture kamran at build (R1). |
| U2 | First screenful answers the question | At 1440 the days-without-a-plan table pushes Status and Sign-offs to y ≈ 690, below a 1024 px window; at 390 Sign-offs start near y 1230. | fix | Overview order and the table moved to Days (rulings 6, 10). |
| U3 | Every element serves a named reader | Every element does; the month's adjustment totals, reopen count, comment and "as of" are sent and never shown. | ask | Ask 3 (adjustment totals for the materiality reviewer and finance); the rest stay hidden (no reader decision) and the help gives "as of". |
| U4 | Work actions where the decision is made, by server role set | Steps in Sign-offs by capability (`QUANTITY_CLOSERS`, `MATERIALITY_REVIEWERS`, `FINANCE_SIGNERS`, `MONTH_REOPENERS`); disabled with reasons (QA P-7). But the month end and the missing expected periods render only with "Close quantities…", so sara, leila and kamran cannot see a blocker; two primary fills for admin; destructive steps beside the sign-offs. | fix | Month end and missing periods for every reader (rulings 9, 11); one primary, destructive apart (ruling 13). |
| O1 | Question → answer → drill | Headline, counts that open their tabs, tables. | pass | Kept, regrouped (rulings 6, 8). |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before the figures | The month and its dates sit in the header meta; tabs below. | ask | Band with the month (ruling 2); the month field is Ask 2. |
| O4 | Hands on in work order; back links keep context | No foot strip; count links keep the month and the section; the period page's foot strip already says "Next: Month close" (pages 9, 10). | fix | Foot strip "Next: <tab> →" (ruling 5). |
| M1 | GLOSSARY words | "Proposals" for change proposals; "Exceptions"; no statement words. | fix | Card "Open change proposals" (ruling 18); tab labels kept. |
| M2 | Unit once; currency named | Materiality findings print raw decimals ("12.500000 t … threshold 10 t"). No money. | fix | Shared quantity format with the unit (ruling 15). |
| M3 | Signs as sent | No signed figures; the materiality sum is of sizes (absolute values), not said. | fix | Said in the help (ruling 29). |
| M4 | Basis on screen or in the help | Working days, weekend and policy version only in an ⓘ; the threshold's basis not shown; the coverage rule (only periods an approved plan covers) said only in the days-without-a-plan ⓘ. | fix | Card helps (ruling 23); totals by Ask 3. |
| M5 | Every percentage names its whole | No percentages. | pass | Not on this page. |
| M6 | Same word, same field | "Periods not approved" = `pendingCount`; "x of y approved" = server counts. "Days not certified" is `days − certifiedDays` worked out in the browser (invariant 2): the server sends no count of uncertified days. | fix | Kept as is; an `uncertifiedDayCount` field is flagged as a backend item (`build-tasks.md`). |
| M7 | OEE kind labelled | No OEE. | pass | Not on this page. |
| M8 | Dates, calendar and digits follow plant settings; zone once | Month names follow the close calendar (Aban 1405), dates the display calendar, in the entry form "2026-10-23"; proposals and history in full date-times; deadline instants in a hover title. | fix | Short plant form, History with the year (ruling 21); deadline rule in the help (ruling 11). |
| C1 | Everything of today in "what stays" | Counts, captions, notes, steps, dialogs, tables, filters, links, anchors, test ids: listed. | pass | — |
| C2 | Warnings stay visible | Overdue deadlines (warning, D17) and the locked / closing notes show. The days without an approved plan are an information box; on HDPE-TRAIN they are every day of the month, so the close would cover nothing, and the headline still says "Prerequisites met". Missing expected periods hidden from most readers. | ask | Ask 1; rulings 9, 27. |
| C3 | Identity checkable | No statement. The materiality finding names a threshold whose basis (the month's adjustment totals) is not shown. | ask | Ask 3. |
| C4 | Optional rows when non-zero | No statement rows. | pass | Not on this page. |
| C5 | Export rules and disabled reasons kept | No export. Every disabled step says why (QA P-7); "Close quantities…" says it twice. | fix | Once, beside the button, naming the time (ruling 14). |
| D1 | Every KPI drills to its rows | The three counts open their tabs. The days-without-a-plan count has its table on the same card; materiality findings have no row list (the adjustment lines sit on each period's page). | pass | Overview note links "Days ↗" (ruling 10); the help says where adjustment lines are read. |
| D2 | The drill keeps the scope | Tab and count links keep `month`, `unit`, `problem`. | pass | Kept in the tab links (ruling 3). |
| D3 | A figure without a target says why | Days rows have no link: the view carries no period or plan for a production day. Proposals have no unit name. | fix | The Days help says why (ruling 23); a period link per day and a unit name per proposal are backend items. |
| D4 | Target totals match or the difference is stated | Counts are full; lists are capped at 50 and say "First 50 of 70 shown." | pass | Only the capped line stays (ruling 16). |
| D5 | Event ↔ accounting links | Exceptions link to the period page's sections, to the stops to code and to duplicate review; period links on Periods and Proposals. | pass | Exit glyphs (rulings 16, 18, 19). |
| S1 | Incomplete: what is left out, once | Days without an approved plan are left out of every count, said in one box (three copies across tabs). On a declared plant that is every day. | ask | Ask 1; one note, one list (ruling 10). |
| S2 | Provisional | Workflow states only; no provisional figures (`CLOSE_LOOK`). | pass | Not on this page. |
| S3 | Empty names what is missing | "Every period of the month is approved." with no period counted at all (HDPE-TRAIN); "No month-close actions recorded."; "No open accounting problems" with its reason. | ask | Ask 1 wording (ruling 27); "No close step recorded for this month." (ruling 20). |
| S4 | Unknown stated with a reason | "—" for the shift of a day period and the reason of a system proposal. | fix | "Day", "System proposal" (rulings 16, 18). |
| S5 | Mixed units: no cross total | Materiality per unit of measure. | pass | Kept, one line per unit (rulings 15, 29). |
| S6 | Declared mode | The coverage rule ignores the declared target, so a declared plant's periods are never counted (defect 5). | ask | Ask 1 (Recommended (b)). |
| S7 | Mixed-regime window | Periods keep their own grain in rows (Shift "Day" on day periods). | pass | Ruling 16. |
| S8 | Loading, refreshing, one error with one Retry | `DataState` with Retry for the month; the exceptions list has its own error and Retry; a refused step keeps its dialog open with the reason. | pass | Kept; no empty text with an error (ruling 19). |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya / kamran where money shows) | Before captures: admin, reza, sara, leila, farid, neda, omid; kamran (finance steps) and the demo plant's manager seen on the demo capture. | pass | Capture kamran and a locked month at build. |
| R2 | omid: no money, layout reads | omid gets "No access" (route gate). | pass | Kept. |
| R3 | Steps follow the role sets and separation of duties | Close (manager approver), review (reviewer roles of the policy), finance sign-off and lock (finance approver), reopen (manager or finance approver); "You closed the quantities; finance sign-off needs someone else."; SuperAdmin may sign both. | pass | Kept (ruling 24). |
| R4 | Finance inputs not editable from analysis pages | The close policy (working days, materiality, reviewer roles) is read, not edited, here. | pass | — |

#### Owner decisions (one per "ask")

1. **Ask 1 (C2, S1, S3, S6): On a declared plant the month close checks nothing; what should the close do?** — Recommended: **(b) count a declared unit's periods as covered by their declared target** (server change to the coverage rule), with the page and the close confirmations saying what the close leaves out from now on, because P-0 (19 Oct) predates declared accounting (27 Oct), a declared unit takes its target from OT (pla-sme §3.2, invariant 15), and a month close that signs off nothing defeats the control (SME R1 / R4; invariants 4, 11, 19).
2. **Ask 2 (O3): Add a month field to the band?** — Recommended: **yes**, the shared plant-month field in the close calendar beside ‹ newer / › older, because the owner's band rule puts the object selector first and page 21 already offers the same field.
3. **Ask 3 (U3, C3, M4): Show the month's adjustment totals in the Materiality card?** — Recommended: **yes, in that card only**, because the reviewer and finance confirm a threshold whose basis they cannot see (invariant 11) and the figure is the server's, per unit of measure.

#### Doc-code gaps and server items this page touches

| Item | Effect here | Handling |
|---|---|---|
| P-0 coverage rule vs declared accounting (`close/plan-coverage-sql.ts`; DECISIONS 2026-10-19 vs 2026-10-27) | Every HDPE-TRAIN period is outside the close | Ask 1; backend task flagged in `build-tasks.md` |
| A period never approved before the lock is not guarded by `correctionAllowed` (`close/month-lock.ts` guards revisions of approved periods) | A day left out of a locked month could be approved later without an "after close" mark | Flagged with Ask 1 (backend) |
| No `uncertifiedDayCount` in the month view | "Days not certified" is a browser subtraction (invariant 2) | Kept; backend field flagged |
| Materiality thresholds are in the view only inside a finding | The card cannot say "threshold 10.00 t" before it is reached | Ask 3 shows the totals; thresholds flagged |
| History capped at 50 with no total (`month-close.service.ts` `HISTORY_LIMIT`) | "History (50)" could hide older steps | The count goes; a total or keyset pager flagged |
| pla-sme personas: materiality reviewer "default production_accountant" | Matches `month_close.reviewerRoles`; the server role set also admits manager and finance approvers, checked against the policy | Help names the policy's reviewer roles |

No point remains where no option could be recommended.
