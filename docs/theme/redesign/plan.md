# Traverse Forge redesign — Phase 0 decision record (draft for C1)

| Field | Value |
|---|---|
| Prompt | FORGE-UI-PRM-001 R01 (`docs/theme/FORGE-UI-PRM-001-R01.md`) |
| Design system | `traverse-design-system` skill **R1.2** (2026-11-10), by owner decision D0 |
| Branch | `feat/forge-redesign`, from snapshot `13086e8e` (pushed by the owner, verified) |
| Phase | 0 complete, stopped at **C1**. No application source has been edited |
| Date | 2026-11-10 |

## 1. Owner decisions (verbatim, dated)

| ID | Date | Decision (verbatim) | Standing |
|---|---|---|---|
| D0 | 2026-11-10 | "use the attached designed system and rev 1" | Stands. Read as: the skill folder in the repo (R1.2) governs instead of R2.0, and the prompt is R01. The guide PDF and the brief were not supplied; see C1-01 |
| D1 | 2026-11-10 | "both done" | Answers the two requests in the C1 report: the owner pushed the backup refs (verified in §3, closes C1-03) and restarted Docker Desktop (the 54 uncaptured routes are rerun, C1-29). The C1 decisions are not yet answered |
| D2-1 | 2026-11-11 | "use the attached design system in .claude skills" | Answer to "set up the design system's colours and day/night themes first, as page 0, together with the shell". Read as: page 0 adopts the skill in `.claude/skills/traverse-design-system/` (R1.2): `tokens.css` copied byte-identical; Tailwind stays at 3 with a Forge-local bridge that mirrors `shadcn-bridge.css` (C1-05 option A, no dependency change); themes `day` / `night` (C1-06) |
| D2-2 | 2026-11-11 | "use smaller one - keep the current" | Answer to the sizes question. **Current geometry stays**: header 56 px, rows as today, filter inputs 36 px, panel radius 8 px, panel padding 16 px, root 16 px. Closes C1-08 (Traverse geometry not adopted); the optional `shadcn-bridge.geometry.css` is not imported |
| D2-3 | 2026-11-11 | "yes" | Scope: 43 phases (shell, PLA, Downtime, RCA, Daily operations, Overview). Configuration, Integration and Administration in a later pass. Closes C1-18 in the form of `page-order.md` |
| D2-4 | 2026-11-11 | "order as above" | Working order as in `page-order.md` |
| D3 | 2026-11-11 | "all colors branding should be according to traverse design system" | Answer to page 0 decision A (brand colour). Every colour, branding included, comes from the Traverse tokens: the stored primary (`#2262e2`) and secondary (`#ec4899`) are no longer applied; no runtime primary override (skill §13 rule 18 is optional and not used). The brand tile uses `action.primary` / `action.on`. App name, initials, logo image and browser icon are not colours and stay. Closes C1-14 |
| D4-B | 2026-11-11 | "B- recommnedation" | Page 0 decision B: the rail lists every PLA and Downtime page (12 were hidden) |
| D4-C | 2026-11-11 | "C - yes recommended" | Page 0 decision C: today's chart colours (series and chart chrome) and the unit-state colours stay as they are in page 0, defined once in the shared stylesheet, no raw values in components; a chart changes only when the owner asks. Closes C1-12 and C1-13 for now |
| D7 | 2026-11-11 | "start page 2 and page 3 and give me its proposal. We will build front end Docker after completing every section. For example, after completing production loss accounting, then we will build our Docker image. For now, review next two pages and present me for proposal, then I will approve." | Pages 2 (Accounting statement) and 3 (Loss breakdown) proposed together, built after approval. The frontend Docker image is rebuilt once per completed section (PLA = pages 1–12), not per page; verification in between runs on the local production preview |
| D6 | 2026-11-11 | "approved with recommendations" | Page 1 (PLA overview) approved as sampled, with the four recommendations: Revision option "Include drafts" (Reports too) and "Provisional" once, as the card's warning badge; KPI tiles drill to the Accounting statement per-day rows; the shared parts roll out now (8 PLA pages, the Downtime tab row, `?` toggletips app-wide); the band's search-field units selector on the PLA pages now, other pages in their own phase |
| D5 | 2026-11-11 | "go ahead" | Answer to the page 0 report's three questions, read as yes to all: rebuild the frontend Docker image (frontend only, `--no-deps`), delete `src/App.css` and `src/features/shell/brand-colors.ts`, start the page 1 (PLA overview) proposal |
| D4-3 | 2026-11-11 | "yes" | Admin panel › Branding: "primary colour", "secondary colour" and "logo background opacity" are shown disabled with the reason "Colours come from the Traverse design system", in page 0. The rest of the Admin panel waits for the Administration pass |

| D8 | 2026-11-12 | "Go with recommendations" | Pages 2 and 3 approved with every recommendation. Page 2: card "Total"; unit in the column heading, identity line into the `?`, one badge on all four screens that use the shared statement; Revision badges, column dropped when every row reads the same; export at the band end, reason on hover and focus. The Total card uses **Option A** (headline tiles Planned / Actual good / Production shortfall / Unaccounted loss; "Losses by kind" bars; Gross attributed − Verified recovery = Net accounted), on the page's Total only; opened rows, the Event Hub day card, the reconciliation summary and the day statement keep the compact list. Page 3: the four views as a row; Loss events OEE component as a band select; pagers drop "1–20 of N" app-wide; `LossTable` unit in the Amount heading and total as the last row everywhere it is used |
| D9 | 2026-11-12 | "Also create skills as an expert of PLA sr level SME, DOWNTIME SME AND RCA SME. ALSO WE NEED TO CHECK WHILE DESIGNING FROM SME AND FUNCTIONAL PERCPECTIVE AS WELL. SO WHILE REORGANIZTING AND DESIGNING THIS THINGS SHOULD BE CONSIDERED" | Three project skills: `.claude/skills/pla-sme`, `downtime-sme`, `rca-sme`. From page 2 on, every page proposal carries an "SME & functional check" table from the skill(s) of its area (PLA pages: pla-sme; Downtime: downtime-sme; RCA: rca-sme; pages that cross areas: each one that applies), and the findings shape the proposal before it reaches the owner. Pages 2 and 3, already approved, get the check before they are built; a finding that changes what the owner approved comes back as a question |
| D10 | 2026-11-12 | "No need to add ? On every thing we can place on for each container or calculations which as matching and mention all thing well designed there like a button when we click dialog box shows qll that help meterial" | One help button ("?" in a 32 px outlined button, top right of the card, `aria-label` "About this card: <title>") per card or calculation block; it opens a dialog with all the card's help: what it shows, how the figures fit together (with the live figures), each figure's meaning, data basis (runs, policy, as of, coverage where the card has them) and what happens when figures are missing. No "?" on single tiles, rows, columns or fields inside a card that has one. Replaces the per-item toggletip of PD-008 page by page: pages 1–3 now, every other page in its own phase |
| D11 | 2026-11-12 | Answers to the SME check of pages 2 and 3 (`pages/02-statement/sme-check.md`, `pages/03-loss-breakdown/sme-check.md`): "Yes, add the links (Recommended)" · "Accept all eight (Recommended)" · "Add both (Recommended)" | (1) Drills with existing builders: Total bars downtime / throughput → `lossEventsLink` (component), quality → `dispositionsLink`, Unaccounted tile → `reconciliationLink`, Planned / Actual / Shortfall → the Per day card; treemap tiles → `lossGroupLink`; repeat-cause reason rows → `eventsByReasonLink`; figures without a target say why. (2) Corrections: unit once per half on the Total (tiles keep theirs), recovery minus once; per-day rows keep the grain marker; Revision column dropped only when the whole window is uniform (server counts); pager drops "1–20 of N" only where "Page x of y" exists; the valuation view in use stays in the Amount heading; table total is a footer on every page, "Total (n groups)", badges kept, Share cell empty; export, "Back to the event" and "Downtime stops ↗" visible to every role, only "Reports & exports ↗" money-gated; the Event Hub day card, reconciliation summary and day statement keep their own badge and help button. (3) Help dialogs say declared-plant A / P / Q are reason-code labels; the incomplete note carries the missing-period count |
| D12 | 2026-11-12 | "you need to complete all pages like this - one by one - as you know now my design pririties - go with recommneded - complete pla and downtime section" | Standing approval for the PLA (pages 1–12) and Downtime (13–17) sections: each page is still done one at a time with its inventory, sample, map, SME & functional check, test-first build, verification and records, but the recommended option is taken at every decision without stopping for approval; each page's outcome (screenshots, rulings, open points) is reported after it is committed. A question goes to the owner only when no option can be recommended or an action is irreversible. The frontend Docker image is rebuilt at the end of each section (D7) |
| D13 | 2026-11-12 | "You can seed test data to see ui" | Go-ahead to seed test data so pages can be checked on screen in the states HDPE-TRAIN cannot show (a computed plant for OEE, the four Trends views, capacity gap; data for empty or rare states). Seeders are the repo's own isolated scripts; the only database is `proact` on proact-postgres (CLAUDE.md); HDPE-TRAIN's own records are not changed |
| D14 | 2026-11-12 | "Yes, recreate the worker (Recommended)" | The `worker` container was recreated from the current backend image with the devdb override (no image build; backend and database untouched), so the showcase seeder's plan generation and recalculation jobs run. The demo tenants created by the persona seeder: `demo-plant` (named "HDPE"), "Demo Plant 2", "Partner Plant", with the `@demo.acme.com` personas |
| D15 | 2026-11-12 | "after buildin proposed pages - again review it thorugh ui - is there any thing conjusted ? ui need more refinemenst ? do we need tab or sub page pr dialog for this ? these type of things" | Every built page gets a post-build UI review from its screenshots and the live preview (1440 / 1000 / 390, day and night, roles, the seeded demo plant where HDPE-TRAIN cannot show a state): congestion, hierarchy, density, wording, and whether content should become its own tab, view, sub-page or dialog. Findings and the refinements (recommended options taken under D12) are recorded in `docs/theme/redesign/ui-review/`, built test-first and committed before the page is called done. Pages 1–8 are reviewed retroactively |
| D16 | 2026-11-12 | Answers to the UI review of pages 0–8 (`ui-review/pages-01-08.md`): "Fix both (Recommended)" · "Yes, highlight and link onward (Recommended)" · "Accept all (Recommended)" | Charts (exception to D4-C, these two only): below 640 px the waterfall labels only its two total bars (values table and tooltips keep every figure); Over-accounted is drawn in the loss colour, never the gain colour; treemap labels and the OEE trend axis go to a later chart pass. Declared plant: OEE and Capacity gap highlight their tab and offer "Next: …" (reopens ruling 13 for these two additions; the note stays). Rest: 2-decimal tonnes on every PLA page; value flags as warning status badges; one "PLA overview" link on the money-gated page; the band starts from the header's unit; the demo plant's time zone set to Asia/Tehran (test data, D13) and its shots retaken — **not done: the server refuses with TIMEZONE_LOCKED (the plant already has events, calculated periods and published calendars), a product rule that is not bypassed; the demo plant stays on UTC and its header warning is correct**; "without actuals" stays as the server sends it |
| D17 | 2026-11-12 | Answers to the page 9 UI review (`ui-review/page-09.md`): "Stay on the page (Recommended)" · "Warning, app-wide (Recommended)" | (1) "Period accounting" opens its own page when no single plan is valid today: the plan selector in the band and a one-line note, no redirect to the plan list (reopens page 9 ruling 23). (2) "Overdue" is a warning status (amber, with its glyph) on every page — period grid, My work, RCA actions and wherever else it shows — superseding DECISIONS 2026-10-18 (danger); red stays for real danger (above tolerance, failed, over-accounted) |
| D18 | 2026-11-13 | "For page 16,17 we can use diff agents" | Independent pages may be built in parallel by separate agents, each in its own git worktree (created manually under `.claude/worktrees/` with the uppercase `D:` path; the harness's own isolation refuses the lowercase drive). Their commits are cherry-picked onto `feat/forge-redesign`, and overlaps in shared files are resolved by keeping both opt-ins |
| D19 | 2026-11-13 | Answers to the end-of-Downtime questions: "Start RCA pages 18–28 (Recommended)" · "Remove p16/p17 worktrees" · "Production-loss events (Recommended)" | RCA goes back to propose-and-stop: proposals for 18–28 first (`rca-decisions.md`). The p16 / p17 worktrees and branches are removed; the locked agent worktrees and the unused code stay. On a declared plant a Lost production reason row opens the production loss events of that reason |
| D20 | 2026-11-13 | "Approve all recommended (Recommended)" for `rca-decisions.md` | Every recommended answer for pages 18–28 is approved, including R-1: Closure review is warning; priority and severity become one neutral badge; an empty priority reads "Not set". The cross-page rulings C-1 (eyebrow "Asset reliability"), C-2 (shared pieces) and C-3 (build order) stand. Pages 18–28 are built as their `build-tasks.md` say, with parallel worktrees per D18 |
| D21 | 2026-11-13 | "Approve all recommended (Recommended)" for `dailyops-decisions.md`; "Count declared periods (Recommended)"; "Corrected in both (Recommended)"; "Overview 39–42, then the rest (Recommended)" | Every recommended answer for pages 29–38 is approved, the backend changes included (newest-first plan list, the "version in force" field, a separate approval-reason field with a migration, the month-close coverage rule for declared units, the tolerance-in-force read, the panel's downtime-only filter). The cross-page rulings C-1 (eyebrow "Daily operations"), C-2 and C-3 stand; parallel worktrees per D18. The RCA realized difference uses the approved corrected baseline when there is one. After Daily operations: Overview 39–42, then a page order for Configuration, Integration and Administration for the owner to approve |
| D22 | 2026-11-14 | "Approve all recommended (Recommended)" for `overview-decisions.md`; "Keep approved until replaced (Recommended)"; "Delete the 4 files (Recommended)" | Every recommended answer for pages 39–42 is approved, the backend changes included (the Dashboard counts the work lists' periods, the actions "effectiveness pending" filter, the decided-approval read). On a declared plant, OEE and capacity figures read page 5's not-available line on the Dashboard and in Reports. An approved RCA baseline correction stays in force until a new one is approved, and both results record the baseline they used. The four tool leftovers are deleted |
| D23 | 2026-11-14 | "Approve the order (Recommended)"; "Propose all three, then stop (Recommended)" | Pages 43–63 follow `page-order-rest.md`: Configuration 43–55, Integration 56–59, Administration 60–63. All three sections get before shots and proposals in parallel, then one round of owner questions before any build |
| D24 | 2026-11-14 | "Approve all recommended (Recommended)" for `rest-decisions.md`; "Append-only (Recommended)"; "Second person for both (Recommended)"; "Keep delete, warn" | Every recommended answer for pages 43–63 is approved, the backend changes included, with three answers decided separately: the audit log becomes append-only (both old edit/delete routes retired, 63.3); a calendar's drafter cannot publish it and a rate import waits for another manager approver (52.3, 53.2); deleting a user stays allowed, with a confirmation that warns their audit entries will read "Unknown user" (60.4 option b, not the recommended a). Cross-page rulings C-1 to C-3 and the cross-page Asks X-1 to X-4 stand |
| D25 | 2026-11-14 | "Window start, newest (Recommended)"; "Server requires it (Recommended)"; "Yes, on the demo plant (Recommended)"; "Leave it, note it (Recommended)" | Open owner items of pages 33–35. The plans list orders by the plan window's start, newest first, a backend paging change (33.1). The server requires a change reason on a new plan version and on later drafts, a contract change with the OpenAPI snapshot updated (35.10). One open draft version 2 of a demo-plant plan may be created through the app's API as its planner, marked "Demo:", to capture the open-version screens (33.3, 34.6, 35.9); HDPE-TRAIN is not touched. HDPE-TRAIN plan version 1's overwritten change reason is not restored: an approved record is not rewritten outside a correction workflow, and the review records why it reads that way (34.8) |
| D26 | 2026-11-15 | "Rebuild now (Recommended)"; "Yes, on the demo plant (Recommended)"; "Green, as everywhere (Recommended)" | The backend is rebuilt for fix round 3 (plans index migration, server-side change reason, closure dating, plan-version inbox link). Screenshot test data may be created on the demo plant through the app's API, as that plant's users, marked "Demo:" and left as drafts or proposals: one draft status rule, one draft source priority, one proposed loss accounting version, one planned and one revoked delegation (reviews 57, 58, 60–62); HDPE-TRAIN is not touched. "In force" stays green (success) on approval delegations as on every page; page 61 ruling 5 is updated (61.2) |
| D27 | 2026-11-15 | "One pattern (Recommended)"; "Follow the tab (Recommended)"; "Say how it was published (Recommended)"; "Yes, show the age (Recommended)" | Unit and asset pages follow one pattern (46.4, 46.5): Retire at the band's far end on both; the name in the band field and the code in Details; when both extra cards are empty, one note with "Connectivity ↗" instead of two closed cards, folding only when a card has rows. Codes & failures titles follow the tab: "Code libraries", "Rules", "Failure dictionary" (50.2). A calendar version says how it was published when a reason is stored, in words: "Published by Reza with loss accounting policy version 1", and "Published again: <reason>" (52.2). The Connectivity Feed cell gives the age of the last message, for example "Disconnected · 18 d", an additive backend field (56.5) |
| D28 | 2026-11-15 | "Mark the one in force (Recommended)"; "Drop it from version 2 on (Recommended)"; "Once, in What changes (Recommended)"; "Show all, decide on the approval page (Recommended)"; "Yes, read-only (Recommended)"; "Show the titles (Recommended)"; "Map the prefix on screen (Recommended)"; "Leave it, note why (Recommended)" | The plan select marks the version in force: "Version 2 · Approved (in force)" (34.13). Later plan drafts (version 2 on) have no Unit field, as a new version (35.11). An RCA closure's verdict and residual risk show once, in What changes, with "frozen when closure was requested"; the decision card leaves them out (42.10). The loss accounting card shows every setting and decides on the approval page via "Review and decide ↗" (62.8). A cause's description shows read-only under its name for every reader (54.3). Valuation cards show their titles (55.5). The derived-stop prefix "State engine: " displays as "Unit state: ", stored text unchanged, and new derived stops are written without it (30.17). HDPE-TRAIN's built-in whole-plant source default stays until a second unit joins, with the reason recorded (58.7) |
| D29 | 2026-11-15 | "Yes, on the demo plant (Recommended)"; "Shorter button words (Recommended)" | Standby test data may be created on the demo plant through the app's API as its standby writer, marked "Demo:": one registered standby asset and a short log (start demands, a proof test, a running period, one linked to a stop) (47.2); HDPE-TRAIN is not touched. The user list's second button reads "Grant access…" (was "Grant access by e-mail") so both buttons fit beside the help at 390 (60.4) |
| D30 | 2026-11-15 | "Rebuild after the gates (Recommended)"; "Say why, with a stored reason (Recommended)" | The backend is rebuilt for fix rounds 4 and 5 once their gates pass. A valued zero says why: the valuation stores its reason (for example "demand not constrained") as an additive field and the card reads "0.00 USD · no lost sale: demand was not constrained"; existing valuations get the reason when recalculated (30.7, backend with Jest and a migration if a column is needed) |
| D31 | 2026-11-15 | "Count only ended days (Recommended)"; "Block the close (Recommended)"; "Reports follow the close (Recommended)"; "Name the mismatch (Recommended)" | Month close counts only days that have ended among the days without a plan or target (37.5). On a declared plant every declared-run period counts, so a missing OT target blocks quantity close as it blocks period approval (37.6). The reports follow the month close: data coverage, OEE uncovered groups and bad actors count declared periods as covered (37.7). A stale tolerance warns in words: "No longer matches its budget (U = <value> t): adopt the budget again or set a new tolerance." or "Its budget no longer exists: set a new tolerance." (38.7) |
| D32 | 2026-11-15 | "Rebuild; notifications are fine (Recommended)" | The last backend rebuild of the redesign (fix rounds 6–7: ValuationZeroReason migration, D31 month close and coverage rules). The first reminder and escalation run may notify the HDPE-TRAIN personas about the 12 declared periods without an OT target that D31 now counts; that burst is accepted as correct behavior |
| D33 | 2026-11-15 | "Yes, all six (Recommended)"; "Close as proven by tests (Recommended)" | Demo-plant screenshot data, through the app's API as that plant's users, marked "Demo:": plan v3 generated, submitted, then returned, and a manual-basis draft plan; an RCA template with a short logic tree, a checklist with items, a sub-cause; one proposed and one approved, not adopted uncertainty budget; a source status draft by a production accountant and the D26 draft retired with a reason; a custom attribute definition with a value on a demo unit; the demo stop's day recalculated for the valued-zero reason. HDPE-TRAIN is not touched. Unseen states that would need HDPE-TRAIN record changes, forced errors, typing or downloads are closed as "Kept: proven by tests" |
| D34 | 2026-11-15 | "Industry-standard colours (Recommended)" | The chart pass (39.5, D16) keeps the charts' industry-standard series colours (red for unplanned and loss, the established downtime and loss colours), per the standing rule and D4-C; only the axis dates, empty-day gaps, unclipped Pareto ticks and fitting treemap labels change. Where the design system's "status colours for status only" conflicts with chart colours, the owner's industry-standard rule wins |
| D35 | 2026-11-15 | "Yes, optional Why (Recommended)"; ""Rejected" (Recommended)"; "Only signed steps (Recommended)" | The Retire rule dialog (page 50) offers the same optional "Why" as Activate, kept with the rule and shown on its decided approval. A rejected RCA closure reads one word everywhere: the button "Reject the closure", the history "Closure rejected", the approval outcome "Rejected". A reopened month shows "Reopened" only on steps that had been signed; a step still pending reads "No longer pending" |
| D36 | 2026-11-15 | "Rebuild now (Recommended)"; "Not now (Recommended)" | The backend is rebuilt for fix rounds 8 and 9 (migration RuleRetireReason; decided reads; Reopened only on signed steps) and the frontend image after it (D7). The full e2e run stays for a session the owner schedules, because it writes data on HDPE-TRAIN |

C1-03 is closed by D1; C1-05, C1-06, C1-08 and C1-18 by D2. The owner's standing page rules (2026-11-11) govern each page phase. The remaining C1 decisions are taken up in the page where they arise.

## 2. Document check and reading record

| Document | Path | Status |
|---|---|---|
| Guide R01 PDF | `docs/design/Traverse_UI_Design_and_Development_Guide_R01.pdf` | **Missing.** Not read. No guide page was read for loss accounting, downtime or RCA |
| Skill (prompt asks R2.0) | `.claude/skills/traverse-design-system/` | **R1.2 present**, governs by D0. Read in full: `SKILL.md`, `references/tokens.css`, `references/tokens.json` (structure only), `references/shadcn-bridge.css`, `references/shadcn-bridge.geometry.css`, `references/components.md`, `references/acceptance.md`, `references/contrast-report.md`, `scripts/contrast.py`, `commands/traverse-redesign.md` |
| Brief TRV-UI-BRF-001 R04 | `docs/theme/TRV-UI-BRF-001.md` | **Missing.** Not read |
| This prompt | `docs/theme/FORGE-UI-PRM-001-R01.md` | Saved verbatim from the owner's message on 2026-11-10 |
| CPA-UI-PRM-004 R02, IAMS-UI-PRM-002 R02 | `docs/theme/` | Missing (recommended only) |

What R1.2 does not have that the prompt relies on: `guidelines/*`, `adapters/*` (no Tailwind 3 or Vite adapter, no `theme-init.js`), `verification/contrast.mjs` and `check-tokens.mjs`, the "Normal" chart fill token `chart.normal.fill`, and the 145-pair contrast set. R1.2 ships `scripts/contrast.py` (126 pairings, 121 pass, 5 documented exceptions, exit 0 on 2026-11-10). The R1.2 acceptance list already carries the two Forge corrections of prompt rule 8: RCA "Supported" stays informational until verified, and a downtime window control never calls a selection a zoom.

## 3. Step 0 — backup record

| Step | Result |
|---|---|
| Remote | `origin https://github.com/tofelemed/PLA-Downtime-RCA-V3.git` |
| Starting state | branch `main` at `243ba5f7`, level with `origin/main`; untracked: the skill folder, its `.rar`, `xlsx from sme/` |
| Snapshot commit | `13086e8e chore(backup): snapshot before FORGE-UI-PRM-001` (skill folder and archive only) |
| Excluded from the snapshot | `xlsx from sme/` (6 SME code libraries, 1.7 MB): the repository is **public**, and these are third-party files. Left untracked, not ignored |
| Secret scan of snapshot | No credentials in the committed files |
| Backup tag and branch | `backup/forge-pre-redesign-20261110` (annotated tag `f9676c87` and branch) |
| Working branch | `feat/forge-redesign` |
| Push | Blocked from this session by the permission classifier ("out-of-place publication"); the **owner pushed** the refs (D1) |
| Remote verification | 2026-11-10, `git ls-remote origin`: `main`, `feat/forge-redesign`, branch `backup/forge-pre-redesign-20261110` and tag `backup/forge-pre-redesign-20261110^{}` all at `13086e8e`. **Step 0 complete** |

The commands the owner was given:

```bash
git push origin main
git push origin refs/heads/backup/forge-pre-redesign-20261110 refs/tags/backup/forge-pre-redesign-20261110
git push origin refs/heads/feat/forge-redesign
git ls-remote origin main backup/forge-pre-redesign-20261110 feat/forge-redesign
```

The tag and the backup branch share one name, as the prompt asks. Git warns "refname is ambiguous" for that name, so full `refs/...` names are used above.

### Security findings made during Step 0

1. **The repository is public** (unauthenticated GitHub API answers 200).
2. **`CLAUDE.md` is tracked and pushed, and it contains the shared test password** for the `@hdpe-train.mpc` accounts. It is already in the public history. Recommendation: make the repository private, rotate those passwords, and move test credentials out of `CLAUDE.md`. Outside this prompt's scope; not changed.
3. Screenshot evidence shows plant figures; see C1-19 before any evidence is committed.

## 4. Stack inventory and adapter

| Item | Found |
|---|---|
| Framework, bundler | React 18.3, Vite 7.3, TypeScript 5.5, React Router |
| Styling | **Tailwind CSS 3.4** (not v4), `tailwindcss-animate`; shadcn/ui primitives in `src/components/ui/*` (generated) |
| Token mechanism | HSL triplets in `src/index.css` (`--primary: 222.2 47.4% 11.2%`), consumed as `hsl(var(--x))` in `tailwind.config.ts` |
| Theme | `next-themes` 0.3, `attribute="class"`, themes `light`/`dark`, default `light`, storage key `proact.theme`; `applyStoredTheme()` in `main.tsx` sets the class before React renders (module script, not a blocking head script) |
| Status vocabulary | One badge (`ux-kit/status-badge.tsx`) and one tone type (`ux-kit/status-tone.ts`): neutral, info, success, warning, danger; domain maps in `ux-kit/labels/status-tones.ts` and five feature files |
| Charts | Recharts 2.15 (global chrome styled in `index.css`), React Flow 11 (RCA diagrams) |
| Icons | `lucide-react` 0.462 only, wrapped in `@/lib/icons` |
| Fonts | System stack (`ui-sans-serif, system-ui …`); no Inter, no `@font-face` |
| Accessibility tooling | `@axe-core/playwright` 4.13 already a dev dependency; Playwright 1.57 |
| Parsers for an AST theme gate | `typescript-eslint` 8 and `@babel/parser` already installed |
| Security headers | nginx sets nosniff, frame and referrer headers; **no Content-Security-Policy** |
| Line endings | `core.autocrlf=true`: the skill's files are checked out with CRLF (affects byte-identical copy checks, C1-24) |

**Adapter choice.** R1.2 has one adapter, `shadcn-bridge.css`, written for Tailwind **v4** (`@custom-variant`, `@theme inline`). Forge is on Tailwind v3, so that file cannot be copied byte-identical and work. See C1-05.

## 5. Route and page inventory

Full table: `docs/theme/redesign/route-inventory.md` (125 paths in `src/app/routes`, 7 redirects, plus `/` and `*` in `App.tsx`; the sign-in screen is not a route, `ProtectedRoute` renders `LoginForm` on any protected page).

### Proposed sections and order (C1-18)

The prompt's default S5 holds 76 routes, too many for one review stop. The proposal follows the app's own menu groups.

| Order | Section | Routes | Covers |
|---|---|---:|---|
| 1 | S1 Production loss | 21 | PLA analytics (8 views), accounting statement, plans and periods, period accounting, plan editor, month close, measurement uncertainty |
| 2 | S2 Downtime | 9 | Downtime analysis (5 views), Event Hub list, new, detail, edit |
| 3 | S3 Reliability and RCA | 9 | RCA cases and case workspace, knowledge base, bad actors, recurring causes, portfolio, RCA triggers |
| 4 | S4 Overview and daily work | 8 | Dashboard, reports, approvals, my work, tasks |
| 5 | S5 Master data and codes | 34 | Master data (units, assets, products, codes and rules, RCA templates and checklists), codes admin, setup guide |
| 6 | S6 Planning and valuation setup | 13 | Calendars, profiles, valuation policies, FX rates |
| 7 | S7 Integration | 11 | Connectivity (connections, signals, mappings, quarantine), historian |
| 8 | S8 Administration | 18 | Admin, attributes, plants and organisations, users, permissions, delegations, settings, audit |
| 9 | S9 Authentication | 0 routes | The sign-in surface (visual restyle only) |
| — | Dev only | 2 | `/dev/*`: excluded from the redesign unless you say otherwise |

## 6. Colour, focus and status audit

Full report: `docs/theme/redesign/colour-audit.md` and `colour-audit.json` (script `scripts/redesign/audit-colours.mjs`, comments stripped, tests excluded from "live").

| Measure (live code) | Count | Note |
|---|---:|---|
| Files with any raw colour | 17 | The app is already tokenised (UX audit C-1) |
| Tailwind palette classes | 8 | All in generated `ui/*` (toast, dialog overlays `bg-black/80`) |
| Hex literals | 18 | `brand-colors.ts` (6), `ui/chart.tsx` (5), `App.css` (3, Vite template leftovers), branding section (2), RCA checklist (1), `index.html` theme-color (1) |
| rgb / hsl / oklch literals | 0 | |
| Inline colour styles | 7 | Recharts series fills, colour swatch, brand mark |
| `dark:` utilities | 1 | `ui/alert.tsx` |
| `hsl(var(--x))` wrappers | 150 | 62 in `tailwind.config.ts`, 25 in `index.css`, the rest in chart files. These stop working once tokens are hex |
| Opacity modifiers on token colours | 83 | `border-warning/40`, `bg-warning/10`, `bg-muted/50` … need alpha support in the adapter |
| Focus styles | 209 | 78 in `ui/*`; tokens set one global `:focus-visible` outline, so these are stripped (skill §13 rule 23) |
| `<Badge>` uses | 128 | |
| Status component uses | 103 | `StatusBadge`, state chips, verification and accounting chips |

## 7. Shell baseline (production build, 1440 × 1024, light theme)

Measured on the Docker production build at `http://localhost:8070` (API behind the same origin). Full per-route figures: `docs/theme/redesign/evidence/baseline/light-1440/capture.json`; summary in `shell-baseline.md`.

| Element | Forge today | Traverse R1.2 |
|---|---|---|
| Root font size | 16 px | 14 px (only via the optional geometry file) |
| Font | system UI stack | Inter or equivalent, system fallback |
| Sidebar | 64 px rail by default (collapsed), 208 px expanded | 220 px expanded, 64 px rail |
| Header | 56 px on every route | 64 px |
| Content padding | title 24 px from the main edge (full-width pages); 112 px on centred max-width pages | 24 px outer padding |
| Page title | 24 px / 600 | 24 px |
| Table header | 36 px, transparent background, 12 px uppercase | `surface.raised` band, 12 px uppercase |
| Table row | 29 to 60 px by content, 32.5 px most common | 44 px (40 px compact) |
| Inputs | 36 px (filter bars), 40 px (forms), 6 px radius | 40 px minimum, 6 px radius |
| Buttons | 36–40 px, 6 px radius | 40 px minimum, 6 px radius |
| Panel / card | 8 px radius (`--radius: 0.5rem`), 16 px padding | 12 px radius, 20 px padding |
| Page background | white | `surface.page` (`#F3F6FA` Day) |

**Capture status (after D1).** 125 routes; 120 captured; **113 usable** application baselines after looking at every capture (first run 69; the rerun of 2026-11-10 added 44). The rerun resolved the 14 click-only parameterised routes from ids looked up read-only in the database (`--ids`, which now also accepts a whole route as key, because `/audit/:entryId` and `/rca-knowledge-base/:entryId` share a parameter name), and the crawler now waits for loading skeletons to clear. Not usable:

- 5 routes to recapture: `/downtime`, `/planning/plans/:planId` and `/planning/profiles/import` showed "Unable to load your session"; `/production-plans` caught a skeleton (pass made before the skeleton wait); `/finance/policies/:policyId` shows "Not found" for the newest policy row, cause not checked. Listed in `evidence/baseline/light-1440/remaining-paths.txt`.
- 5 detail pages with no record to show: custom attributes, rules, RCA checklists, RCA templates and tasks are empty tables for every tenant. Creating a record is a write, so the evidence run leaves them out; their list and "new" pages are captured.
- 2 dev routes (`/dev/*`), 404 in a production build, excluded.

One request was blocked across all runs: `POST /api/v2/rules/validate` (three times), which the new-rule form sends on open; it is a validation call, not a write.

## 8. Baselines

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` (app, node and e2e configs) | **0 errors** |
| Lint | `npm run lint` | **0 errors, 258 warnings** |
| Build | `npm run build` | **succeeds** (1 m 35 s, 4342 modules) |
| Contrast | `python .claude/skills/traverse-design-system/scripts/contrast.py` | 126 pairings, 121 pass, 5 documented exceptions, exit 0 |

The prompt's gate `npx tsc --noEmit` checks nothing in this repo (the root `tsconfig.json` only references the others). `npm run typecheck` is the equivalent; see C1-02.

## 9. Substitution table (old token → Traverse token)

Proposed content of the temporary alias file (C1-07). Old names keep working and point at Traverse tokens; no literals.

| Old variable (light / dark) | Traverse token | Note |
|---|---|---|
| `--background` | `surface.page` | as the R1.2 bridge. shadcn inputs and dialogs use `bg-background`; their contracts want `surface.panel` (inputs Night `surface.raised`), set in the primitives |
| `--foreground`, `--heading` | `text.primary` | |
| `--canvas` | `surface.page` | |
| `--card`, `--popover` | `surface.panel` | |
| `--card-foreground`, `--popover-foreground` | `text.primary` | |
| `--primary` / `--primary-foreground` | `action.primary` / `action.on` | visible change: Forge primary is near-black navy today, Traverse is cyan `#006B83` |
| `--secondary`, `--muted` | `surface.raised` | |
| `--secondary-foreground`, `--accent-foreground` | `text.primary` | |
| `--muted-foreground` | `text.secondary` | as the bridge (`text.muted` exists for low emphasis) |
| `--accent` | `surface.hover` | |
| `--destructive` / `-foreground` | `status.danger.fg` / `action.on` | |
| `--border` | `border.subtle` | |
| `--input` | `border.strong` | |
| `--ring` | `focus` | |
| `--sidebar-background` | `surface.page` | |
| `--sidebar-foreground` | `text.secondary` | |
| `--sidebar-active-bg` / `-fg` / `-bar` | `surface.selected` / `action.primary` / `action.primary` | |
| `--sidebar-border`, `--sidebar-ring` | `border.subtle`, `focus` | |
| `--success`, `--warning`, `--info`, `--danger` | `status.<s>.fg` | badge tint moves from `bg-x/10` to `status.<s>.bg` |
| `--neutral` | `status.unknown.fg` or neutral badge | split by meaning, C1-10 |
| `--success-foreground` … (text on solid fills) | `action.on` | 24 solid status fills in use; Traverse defines solid fills only for destructive (proposal), C1-12 |
| `--chart-1` … `--chart-6` | `chart.series.1` … `chart.series.6` | series 2 is violet, see C1-13 |
| `--chart-7`, `--chart-8` | **no token** | 10 uses, C1-13 |
| `--chart-grid` / `--chart-axis` | `chart.grid` / `chart.axis` | tick text today uses `--chart-axis`; Traverse tick is `chart.tick` |
| `--state-running` … `--state-unknown-stripe` | **no token** | unit-state palette, 11 uses, C1-12 |
| `--radius` (0.5rem) | `radius.control` 6 px / `radius.panel` 12 px | geometry, C1-08 |

## 10. Allow-list (narrow)

Each entry names a file, the gate it is allowed past, and why. Everything else fails `lint:theme`.

| File | Gate | Reason |
|---|---|---|
| `src/styles/traverse-tokens.css` (copy) | colour literals | the token source, byte-identical copy |
| `src/components/ui/*` (generated) | `dark:`, palette | generated shadcn; restyled through the bridge and tokens, not hand-edited (CLAUDE.md) |
| `src/features/shell/brand-colors.ts` | hex | parses an admin-entered hex for contrast maths; pending C1-14 |
| `src/features/master-data/rca/color-swatch.tsx` | inline colour | renders a stored user-chosen colour as data, pending C1-14 |

## 11. Forge status mapping (C1-10, C1-11)

Today's tone → proposed Traverse treatment. Meanings and labels are unchanged; only the colour family moves. **Bold** rows change tone family.

| Domain value (label) | Today | Proposed | Rule |
|---|---|---|---|
| Event physical: Open | info | info | in progress |
| Event physical: Closed, Superseded, Retracted | neutral | neutral badge | classification, not a verdict |
| Event coding: Uncoded | warning | warning | incomplete |
| Event coding: Coded, Reviewed | success | success | recorded outcome |
| Event RCA: None | neutral | neutral badge | |
| Event RCA: Required | warning | warning | pending |
| Event RCA: Linked | info | info | in progress |
| Event RCA: Completed | success | success | |
| Verification: not verified / verified | neutral / success | **unknown** / success | "Not checked" is unknown (§4) |
| Accounting / grid workflow: none, draft | neutral | neutral badge | |
| Accounting / grid workflow: In review | info | **warning** | "Needs review" is warning (§4) |
| Accounting / grid workflow: Stale | warning | warning | |
| Accounting / grid workflow: Approved | success | success | |
| Version: draft, superseded, retired | neutral | neutral badge; retired → **unknown** | Inactive = unknown (§13 rule 5) |
| Version: submitted | info | **warning** | pending approval |
| Version: approved, published | success | success | |
| Plan lifecycle: in review / cancelled | info / neutral | **warning** / neutral badge | |
| Month close: open | neutral | neutral badge | |
| Month close: quantities closed, finance signed off | info | info | in progress |
| Month close: locked | success | success | completed |
| Residual: ok / warning / unknown | success / **danger** / neutral | success / danger / **unknown** | "warning" here means above tolerance and renders danger today; label kept, C1-11 |
| Task: Open / In progress / Completed / Cancelled | neutral / info / success / neutral | neutral badge / info / success / neutral badge | |
| RCA case: Draft / In progress / Analysis / Monitoring | neutral / info | neutral badge / info | |
| RCA case: Review | info | **warning** | needs review |
| RCA case: Published | info | info | not a verified cause |
| RCA case: Closed | success | success | completed |
| RCA action, recommendation: open / planned, in progress / done / cancelled | neutral / info / success / neutral | neutral badge / info / success / neutral badge | |
| RCA finding "Supported" / hypothesis | not found as a status in the code | info until a cause is verified | prompt rule 8; no such badge exists today |
| Evidence: Verified Yes / No | plain text | unchanged (plain text) | |
| Readiness: ready / needs attention / missing / not checked / optional | success / warning / danger / neutral / neutral | success / warning / danger / **unknown** / neutral badge | |
| Integration: ok / busy / idle / warning / error | success / info / neutral / warning / danger | success (only from received data) / info / neutral badge / warning / danger | |
| Priority: Critical / High / Medium / Low | danger / warning / neutral / neutral | **neutral badge for all** | severity colours come only from site alarm configuration (§13 rule 6), C1-11 |

## 12. Credential variables (C1-20)

`FORGE_BASE_URL`, `FORGE_USER`, `FORGE_PASSWORD` (shared password of the persona accounts). Role variants: `FORGE_USER_MANAGER` (reza), `FORGE_USER_OPERATOR` (omid), `FORGE_USER_ENGINEER` (leila), `FORGE_USER_ACCOUNTANT` (sara), `FORGE_USER_RELIABILITY` (farid). The Phase 0 crawl read the password from the environment at run time; no credential is in any file it wrote.

## 13. Risks found by measurement

1. **Tailwind v3 versus the v4 bridge.** 150 `hsl(var())` wrappers and 83 opacity modifiers break if variables become hex without an adapter that supports alpha.
2. **First paint.** The theme class is set from a module script, not a blocking head script; a Night user can see a light frame before it runs. The R1.2 rule needs a blocking script (no CSP today, so a same-origin file works).
3. **Primitives on the page colour.** shadcn inputs and dialogs use `bg-background`, which the bridge maps to `surface.page`; their contracts need `surface.panel`.
4. **Status tints.** `StatusBadge` builds tints as `bg-<tone>/10`; Traverse supplies explicit `status.<s>.bg`. One constant file changes (`status-tone.ts`).
5. **Unit-state and chart palettes** (9 states, 8 series) exceed what R1.2 defines.
6. **Violet.** Traverse `chart.series.2` equals `ai.fg`; Forge's idle state is violet today. Both collide with the AI-only rule unless series 2 stays legend-scoped.
7. **Absence-is-health candidates** to check page by page: downtime trend chart fills a missing class value with 0 (`downtime-analysis/components/charts/trend-chart.tsx:25`); loss events "lines without event" total falls back to 0 when the query has no data (`pla-analytics/tabs/loss-events.tsx:89`); month close uncovered-day count falls back to 0 (`month-close/components/no-plan-notice.tsx:44`).
8. **Sign-in claim.** The sign-in notice says sessions are monitored "in accordance with the site cybersecurity policy aligned to IEC 62443". Prompt rule 6 asks to remove an undocumented compliance claim (C1-21).
9. **Durations** read "1 h 30 min"; Traverse's Lead rule is "1.5 h" / "61.7 d" (C1-17).
10. **Environment state.** The Forge Docker stack had been stopped for three days; Phase 0 started only the database, API and frontend containers (`docker start`, existing configuration). The worker, Kafka and MQTT stayed stopped, so no background jobs ran during evidence capture. **Docker Desktop then stopped during the crawl** and was not restarted from this session. After the owner restarted it (D1) it stopped again at 10:49 UTC, right after the rerun. Docker Desktop's own log (`%LOCALAPPDATA%\Docker\log\host\com.docker.backend.exe.log`) shows each stop is an explicit `POST /app/quit` from `docker-desktop-cli`, which is what `docker desktop stop` sends: 2026-11-09 12:00:08, and on 2026-11-10 at 09:20:11, 09:50:07 and 10:49:20 UTC. Not a crash, and not this session. The only Docker-related scheduled task (`AMS Lab Docker Disk Reclaim`) is disabled and last ran on 14 Oct. The sender is unidentified; another session on this machine or a script running `docker desktop stop` is likely.
11. **Runtime branding already sets the primary colour.** `shell/use-brand-appearance.ts` writes the admin's stored primary hex into `--primary`, `--ring` and `--primary-foreground` after the branding request returns, plus a `--brand-secondary` header accent. Measured effect: the first paint shows the built-in navy primary, then switches to the brand blue. Compared with skill §13 rule 18: one value serves both themes (no lightness adjustment per theme), it skips `action.hover`, `action.active` and `surface.selected`, it is not applied before first paint, and the secondary accent is a brand override the skill does not allow.
12. **Status colours used as chart series.** Downtime Pareto bars, the PLA loss treemap and the waterfall's loss bars are drawn in the danger red; the waterfall's gain bars in success green. Traverse keeps status colours for labelled states and gives charts series tokens.
13. **Broken redirect.** `/admin/organizations/*` redirects to `/setup/plants/organizations`, which is not a route and shows the 404 page. Redirects are frozen behaviour, so this is a C3 (C1-27).
14. **Empty-looking trends.** The dashboard "OEE trend" and PLA "OEE by day" charts draw axes with no visible line in the captured window while the KPI tiles show values. Check in S1 and S4 whether this is an honest gap or a rendering fault before restyling.

## 14. Decisions needed at C1 (each with a recommendation)

| ID | Question | Recommendation |
|---|---|---|
| C1-01 | Guide PDF and brief are absent. Proceed on R1.2 alone, or supply them first? | Proceed on R1.2 and its acceptance corrections; supply the PDF when available so the loss, downtime and RCA page requirements can be read before those sections |
| C1-02 | The prompt's gate commands call R2.0 scripts. Which gates apply? | `npm run typecheck` for tsc; `npm run lint`; `npm run build`; `python <skill>/scripts/contrast.py` (expect 121 pass, 5 exceptions); Forge-local `scripts/redesign/check-tokens.mjs` (lint:theme, AST, typescript-eslint parser), `check-a11y.mjs` (@axe-core/playwright, already installed), `check-redirects.mjs`, `check-geometry.mjs`. No new dependency |
| C1-03 | Remote backup could not be pushed from this session. | **Closed by D1** (2026-11-10): the owner pushed; `git ls-remote` shows all four refs at `13086e8e` (§3) |
| C1-04 | Public repository with a published test password. | Make it private and rotate the hdpe-train passwords (outside this prompt) |
| C1-05 | Adapter for Tailwind 3. A: Forge-local v3 bridge that mirrors every alias of `shadcn-bridge.css`, colours as functions so `/10` modifiers keep working (`color-mix`), `darkMode: ['selector','[data-theme="night"]']`; `tokens.css` stays byte-identical. B: upgrade to Tailwind v4 and copy the bridge byte-identical (new major dependency). | **A.** It breaks the "bridge byte-identical" rule, so it needs your ruling (C3); B is a framework upgrade with wide risk |
| C1-06 | Theme names and migration. | `data-theme` `day`/`night`, default Day, keep key `proact.theme`, migrate `dark`→`night` and `light`→`day` once, blocking `public/theme-init.js` in `<head>`, next-themes `attribute="data-theme"`, no value map |
| C1-07 | Temporary alias file? | Yes, per §9; deleted in Phase F, after which old names fail the build |
| C1-08 | Geometry: header 56→64, rows 40.5→44, filter inputs 36→40, panel radius 8→12, page background white→`surface.page`, expanded sidebar → 220. Root 14 px? | Adopt the control, row, radius, header and sidebar values in the shared shell and primitives, each re-measured and logged. Keep the 16 px root (a 14 px root rescales every rem utility) |
| C1-09 | Inter font (self-hosted files are a new asset) or keep the system stack? | Keep the system stack now; tabular numerals come from the token base |
| C1-10 | Status mapping in §11, including splitting "neutral" into unknown and the neutral badge, and moving "in review / submitted / Review" to warning. | Approve §11 as drafted |
| C1-11 | Task priority colours and the residual "warning" rendered as danger. | Priority → neutral badge; residual keeps danger with its label until the site tolerance configuration says otherwise |
| C1-12 | Unit-state palette and solid status fills have no Traverse tokens. | Interim: running = `status.success.fg` only when computed from received data, stopped = `status.danger.fg`, reduced = `status.warning.fg`, planned = `status.info.fg`, unknown = unknown + hatch; starved, blocked, idle and not scheduled need a token group from the Lead (no token invented) |
| C1-13 | Charts use 8 series; Traverse has 6, and series 2 is violet. | Use series 1–6, fold a 7th and 8th series into a labelled "Other" or a line style per chart; keep series 2 legend-scoped as the skill says |
| C1-14 | Runtime branding (§13 item 11): admin primary colour, secondary header accent, logo tile colour, app name. | Keep the app name and logo. Rework the primary colour to §13 rule 18: the five primary tokens per theme, lightness-only adjustment, cached and applied by the blocking head script. Drop the secondary accent and draw the logo tile on tokens. All frontend; the stored branding is unchanged |
| C1-15 | Traverse header has search, a time range and an environment indicator; Forge has no function behind them. | Do not add controls with no function; keep plant selector, time zone, theme switch, approvals, notifications, user |
| C1-16 | Suite module order (Overview, Truss, CPA, Instrumental, PLC, Downtime, RCA) versus Forge's own menu groups. | Keep Forge's groups inside the shared shell; there is no suite navigation to join today |
| C1-17 | Duration format. | Adopt the Traverse format in Phase F through the one formatter, recorded in the label register |
| C1-18 | Sections and order (§5). | Approve the nine sections; exclude `/dev/*` |
| C1-19 | Evidence in a public repository. | Keep `docs/theme/redesign/evidence/` out of git and archive it locally; commit the reports only |
| C1-20 | Credential variable names (§12). | Approve; confirm the role of sara and farid |
| C1-21 | Sign-in IEC 62443 sentence. | Remove the clause "aligned to IEC 62443" and keep the authorised-use notice, in S9 |
| C1-22 | The prompt names the database `traverse_forge`; the live database is `proact`. | No action; nothing in scope touches the database |
| C1-23 | Two shared shell concerns from the audit: `index.html` theme-color `#2563eb`, and Vite template leftovers in `App.css`, which nothing imports. | Move theme-color to a token-derived value in Phase 1; delete the unused `App.css` in Phase F |
| C1-24 | Line endings: `core.autocrlf=true` rewrites the copied token files. | Add a `.gitattributes` rule (`eol=lf`) for the copied token files in Phase 1 and check copies with `cmp` after normalising |
| C1-25 | Worker, Kafka and MQTT stay stopped during evidence runs. | Keep them stopped; start them only if a page needs live realtime data |
| C1-26 | Absence-is-health candidates (§13 item 7). | Check each in its section; display-only fixes in the page commit, anything needing data in `data-issues.md` |
| C1-27 | The `/admin/organizations/*` redirect lands on a 404 (§13 item 13). Redirects are frozen. | Leave it as is in the redesign; fix it as a separate routing change if you want it (point it at `/setup/plants`) |
| C1-28 | Status colours drawn as chart series (§13 item 12). | Series tokens for categorical bars; keep loss and gain readable by label and sign, not by red and green alone. Decide per chart in S1 and S2 |
| C1-29 | Baseline completeness. After the rerun (D1): 113 of 125 usable, 5 to recapture, 5 detail pages with no record, 2 dev routes (§7). Docker Desktop is being stopped by a `docker desktop stop` from elsewhere on this machine (§13 item 10). | Find what sends `docker desktop stop` and pause it during evidence runs; then recapture the 5 routes (about 1 minute). Accept the 5 no-record pages as list-and-form evidence only, or approve creating one record each on a non-production tenant (a write, so it needs your go-ahead). Phase 1 does not depend on these 10; each is recaptured before its own section starts |
