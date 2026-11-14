# Page 43 — Setup guide (`/equipment-setup`, `/master-data/setup`, `/master-data`): what goes, what stays

Proposal, 2026-11-14. **Propose and STOP** (plan.md D23, "Propose all three, then stop"): every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built. Sample: `sample.html`, with `?w=390` (phone width), `&unit=1` (a unit chosen: band line 2, readiness card, step badges), `&phase=equipment | rules | connection | validation | first-run | analysis`, `&role=reza | sara | omid | bahram` (admin by default), `&state=error` (readiness refused) and `&records=error` (record counts refused), `&help=steps | readiness | records`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: the six record counts are HDPE-TRAIN's as the `/master-data` before capture shows them (`evidence/pages/43-setup-guide/master-data/before/1440-day.png`: Production units 2, Assets 2, Products 3, RCA templates 0, Cause library 8, Verification checklists 0). The step texts are the code's (`setup-steps.ts`). The readiness checks are illustrative: their labels are the server's (`readiness-checks.ts` `LABELS`), their statuses, details, coverage and "as of" time are made up and marked. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/equipment-setup/equipment-setup-page.tsx` (`EquipmentSetupPage`, `GuideToolbar`, `useOpenPhases`), `setup-steps.ts` (`SETUP_PHASES` 6, `SETUP_STEPS` 19, `canOpenStep`, `linksToUnit`), `setup-phase-section.tsx` (`<details>` per phase, phase ⓘ), `setup-step-card.tsx` (`StepLinks`, `SetupStepCard`), `use-guide-unit.ts` (`?unitId=`);
- readiness: `equipment-readiness.tsx` (`UnitReadiness`, `ReadinessHeader`, `READINESS_INFO`), `readiness-filter-fields.tsx` (product, operating mode with ⓘ, window), `use-readiness-filters.ts` (sessionStorage per plant, user and unit), `readiness-model.ts` (`STATUS_LABELS`, `stepReadiness`, `lastPlantDay`, `readinessQuery`), `readiness-results.tsx`, `readiness-status.tsx` (`READINESS_TONES`), `readiness-context.ts`;
- `/master-data`: `src/features/master-data/overview/master-data-overview-page.tsx` (`PlantRecordsOverview`, `TileGrid`), `reachable-pages-overview.tsx`; `master-data-sections.ts` (the "Overview" section, group `overview`);
- `/master-data/setup`: `src/features/admin/shared/administration-redirect.tsx` (`kind="setup"` → `/equipment-setup`, search and hash kept);
- routes: `src/app/routes/administration.tsx`; sidebar `src/features/auth/navigation-items.ts` (Configuration › Setup guide, `canReachSetupGuide`); `src/features/ux-kit/save-result/next-setup-link.ts` reads `SETUP_STEPS` for the "next step" link of every master-data save dialog.

Server: `GET /v2/equipment-setup/readiness?unitId&productId&operatingMode&from&to` (`server/pro-act-backend/src/v2/equipment-setup/`, read-only, refetched on return and every minute while visible); `GET /v2/units` (the unit select), `GET /v2/products?status=active&sort=code` (product grade); `GET /v2/master-data/summary` (the six active-record counts).

| Region | Controls and content |
|---|---|
| Header | h1 "Equipment setup guide" + ⓘ ("Set up a production unit, such as an HDPE extruder, in 6 phases and 19 steps. Each step links to the page where you do it. Choose a unit … Opening a page from this guide does not save, approve or certify anything …"). No eyebrow |
| "Guide options" bar | Bordered section: `UnitSelect` labelled "Production unit (optional)", first option "No unit selected", then "CODE — Name" (`?unitId=`); "Expand all" / "Collapse all" (outline, small; disabled when all are open / all closed, no reason) |
| "Automatic readiness checks" (unit chosen only) | h2 + ⓘ (`READINESS_INFO` + the production-day boundary); "Open Pending approvals" and "Refresh checks" ("Checking…") at the right. Filters: native select "Product grade" ("Choose a product to check rates and output", "Previously selected product (unavailable)", products "CODE — Name"); "Operating mode" text field + ⓘ ("Must match the production profile. Applied when you leave this field."; default "normal", 64 characters); "Readiness window (whole production days, maximum 31)" date range with "To", text entry and calendar. Alert "Select an ordered window of at most 31 days."; error alert with Retry; "Reading saved configuration and telemetry…". Results: "Passed n · Missing n · Needs attention n · Not checked n · Optional n", "Last checked: <long date and time>", a disclosure "Readiness checks and next actions" (open only when something is missing or needs attention) with each check's label, badge, detail, "Coverage: n %" and "Go to <page>" |
| Phases | Ordered list on a vertical timeline: a filled number circle, a `<details>` box "Phase n: <title>" + ⓘ (the phase description), "n steps" and a chevron. Every phase open at first |
| Step (19) | Outlined number circle, title, "Optional" tag (step 7), readiness badge (unit chosen), the action text, "Check: …", a hint line (steps 11, 15, 18), a **primary** "Go to <page> ›" and flat related links; for a page the role cannot open: the button disabled and "Your role cannot open this page; ask a permitted user to do this step." |
| Foot | None |
| `/master-data` (master-data administrators) | h1 "Master data" + description "Reference data of the selected plant: units, assets, products and RCA settings."; section "Equipment setup" with a description and "Open step-by-step equipment setup"; "Plant records" (description "Active records; retired ones stay in history and can be restored.") with three linked tiles (Production units 2, Assets 2, Products 3: title, icon, count, one line); "RCA settings" with three tiles (RCA templates 0, Cause library 8, Verification checklists 0); "Hierarchy and code libraries" with two bulleted links (Plant hierarchy, Codes & rules) |
| `/master-data` (other roles that reach master data) | Same header, description "Equipment setup, code libraries and the plant-data pages your role can reach.", a section "Your pages" listing the master-data pages the role may open |
| `/master-data/setup` | Redirect to `/equipment-setup` |

Seen in the before captures (HDPE-TRAIN):
- 1440 admin: 3,977 px tall, every step enabled, 19 primary buttons; 390: 7,149 px tall.
- `/master-data` at 1440 and 390 (admin): the header, two tile rows and two bullets.
- Demo plant (`pages-demo/43-setup-guide/before-demo/1440-day.png`, a manager approver): the same guide; the shell shows "Plant timezone unknown — times in UTC".

### By role (code read; the before captures confirm the six personas)

- admin (SuperAdmin), bahram (master_data_admin, not captured): every step opens.
- reza (manager_approver): the guide opens; steps 1–4, 10, 11, 13 and 15 are disabled with the sentence above (`role-reza.png`).
- sara (production_accountant): steps 1–4, 6, 7, 10–12 and 15 disabled (`role-sara.png`).
- leila (production_engineer), farid (reliability_engineer), neda (quality_approver): the guide opens; the steps outside their capabilities are disabled the same way (`role-leila.png`, `role-farid.png`, `role-neda.png`).
- omid (operator): the route refuses: "No access · Your roles in this plant do not include Equipment setup guide." (`role-omid.png`; `canReachSetupGuide` false).
- `/master-data`: admin, TenantAdmin and bahram see the record overview; reza, sara, leila, farid and neda see "Your pages"; omid reaches it too (he writes the standby log, page 26 review 26.3) and sees "Your pages" with Standby equipment. No menu entry and no link in the app lead to `/master-data`.
- No money on these pages. The accounting mode changes nothing; HDPE-TRAIN (declared) and the demo plant (computed) read alike.

### Items hidden today

- The header ⓘ: six phases, nineteen steps, and that opening a page from the guide saves, approves or certifies nothing.
- Each phase's description, behind its ⓘ.
- The readiness ⓘ: what the checks read (saved records, effective approvals, stored telemetry), the window rule, the refresh every minute, the day boundary.
- The operating-mode ⓘ.
- The check list, folded under "Readiness checks and next actions" whenever nothing is missing.
- The whole `/master-data` page: reachable only by a typed address or an old bookmark.

### Repetitive text

- "Your role cannot open this page; ask a permitted user to do this step." under every disabled step (8 times for reza, 10 for sara).
- "Go to" on all 19 step buttons and on every check.
- The phase number twice: in the circle and in "Phase n:".
- The readiness line lists its zero parts ("Not checked 0 · Optional 0").
- "Production unit (optional)" above "No unit selected".
- `/master-data`: "Equipment setup" repeats the sidebar's Setup guide; the six tiles and two bullets repeat sidebar entries; "Your pages" repeats the sidebar.

### Defects found while reading

1. Nineteen primary buttons on one page (design system §13 rule 7: one primary per panel).
2. Four kinds of ⓘ: header, phase, readiness and operating mode (D10: one help button per card).
3. The header has a title ⓘ and no eyebrow (owner header rule).
4. Length: 3,977 px at 1440 and 7,149 px at 390; "Expand all / Collapse all" exist only to get through it (D15).
5. "Last checked" in the long date form; the status line shows zero parts (each fact once; short plant date).
6. Screen words in the step texts: "payload signal", "Broker CONNACK", "A completed backend calculation", "SuperAdmin may perform all roles personally" (shared word rule: no "payload", no code or role names, no "server"-type words). "payload profile" names a Connectivity tab (page 56 owns that name).
7. The check list hides behind a disclosure when nothing is missing (owner rule: nothing hidden).
8. The readiness filters sit inside the card with labels above them (band rule: scope before the figures, unlabelled controls).
9. "Expand all" / "Collapse all" are disabled with no reason.
10. "Open Pending approvals" shows for every role with a unit chosen, also to roles that cannot reach Pending approvals and meet a refusal (downtime-sme R2: no dead buttons).
11. `/master-data`: on a failed request the error shows **and** the tiles read "—" (shared rule: an error replaces the values, never sits beside them); a description paragraph under the h1 and under two sections (no explanatory paragraphs).
12. `/master-data` is orphaned: no menu entry or link reaches it, and its content repeats the sidebar and the guide (Ask 43.1).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 3 | The header ⓘ | The steps card's help, "About the setup steps" (ruling 9) |
| 6 | The phase ⓘ (6) | The same help, section "This phase" (ruling 9) |
| 6 | "Expand all" / "Collapse all" | Nothing to expand: one phase per view (ruling 6) |
| 6 | The timeline circles of the phases | The view row orders the phases; the steps keep their numbers (ruling 7) |
| 8 | "Go to" in the visible link words | The page name with the exit glyph; the accessible name keeps "Go to <page>" (ruling 8) |
| 11 | Zero parts of the readiness line | Only non-zero parts are said (ruling 11) |
| 13 | `/master-data` as a page | Ask 43.1: a redirect to the guide; its counts move to the guide's "Plant records" card |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 + ⓘ → eyebrow "Configuration" + "Equipment setup guide" (ruling 1) |
| 2 | Unit select | Labelled select in the "Guide options" bar → the band's object selector, unlabelled, "No unit chosen" (ruling 2) |
| 4 | Readiness filters | Inside the readiness card, labelled → band line 2 (unit chosen), the window showing its dates in force (ruling 3) |
| 5 | "Open Pending approvals" | Readiness card head, every role → band end "Pending approvals ↗", roles that reach it (ruling 4) |
| 7 | Phases | Six collapsible boxes on one long page → a view row of six phases in work order, `?phase=`, with "Next: <phase> →" (ruling 6) |
| 9 | Step links | 19 primary buttons → the main page link outlined with ↗, related links flat with ↗ (ruling 8) |
| 10 | Disabled step reason | Long sentence under the button → "Your role cannot open this page." beside it; the rest in the help (ruling 8) |
| 11 | Readiness card | Hand-built section → report card "Readiness checks" with its help; the check list always open; "As of 14 Nov 10:42" (rulings 10–12) |
| 12 | Step words | "payload signal", "Broker CONNACK", "backend calculation", "SuperAdmin" → plain words (ruling 13) |
| 14 | Record counts | `/master-data` tiles → "Plant records" card on the guide, master-data administrators only (Ask 43.1, ruling 5) |
| 15 | Refusal page (omid) | Title only → eyebrow + title (ruling 18) |

## What stays

- The routes `/equipment-setup` and `/master-data/setup` (redirect, search and hash kept), the sidebar entry "Setup guide" under Configuration, the route gate (`canReachSetupGuide`) and the page gate (`canReachMasterData`).
- `?unitId=` (shared links keep the unit; 128-character guard), the units list and its "CODE — Name" words.
- The six phases (titles, order, descriptions) and the nineteen steps: titles, action and check texts (except ruling 13's words), hints, "Optional", step capabilities, `canOpenStep` (master-data administrators open master-data steps read-only), unit deep links (`linksToUnit`), related links.
- Readiness: the request and its query key, the product / operating mode / window and their defaults (the last whole production day; "normal"; the 31-day limit), the per-unit sessionStorage key (filters only, never results), the refresh on return and every minute, "Refresh checks" / "Checking…", "Reading saved configuration and telemetry…", the error with Retry, the context emptied on an error or scope change (no green badge carries over), the status words (Passed, Missing, Needs attention, Not checked, Optional) and tones (danger, warning, success, neutral, neutral), each check's label, detail and coverage, the check order (missing first), each check's link and its role rule.
- The save dialogs' "next step" links (`next-setup-link.ts` reads `SETUP_STEPS` unchanged).
- Sizes and density (D2-2); the default page width.
- Names the tests read: "Setup phases" list, step headings, `readiness-filters`, "Equipment readiness checks".

## Asks for the owner (Recommended answers marked)

1. **Ask 43.1 (owner): `/master-data` (a "Master data" overview of six active-record counts and links) has no menu entry and no link in the app; it repeats the sidebar and the guide. What happens to it?** — Options: (a) merge it into the guide: `/master-data` redirects to `/equipment-setup` (search and hash kept, as `/master-data/setup` does), and its six counts become a "Plant records" card at the top of the guide for master-data administrators, each tile opening its list; (b) keep it as its own unlisted page, restyled (eyebrow "Configuration", one framed card of six tiles); (c) retire it: the redirect only, the counts go. — **Recommended: (a).** — Why: a page that no menu or link reaches should not be kept in two places; the counts are the only fact it adds, and they belong beside the steps that create those records; its "Your pages" list for other roles is already the guide's step links, enabled per role. Merging pages is the owner's call. — Cost if wrong: an operator who types `/master-data` (a standby log writer) meets the guide's refusal instead of a one-link list; his sidebar entry Production rules still opens his page (the persona e2e `admin-06-cutover-security.spec.ts` checks today's list for liam and changes with it). The guide sends one more request (the counts) for master-data administrators.

## Rulings

1. **Ruling: the header is the eyebrow "Configuration" (the sidebar section) and the title "Equipment setup guide" (`pageNameOf('/equipment-setup')`); no breadcrumb, no description, no ⓘ. The tab title reads "Configuration · Equipment setup guide".** — Owner header rule; the brief's eyebrow for pages 43–55. — Cost if wrong: one word.
2. **Ruling: the page gets a band (`PageBand label="Guide scope"`): line 1 the unit selector, the shared `ObjectSearchSelect` in single mode, unlabelled, its first option "No unit chosen" (clears `unitId`), then each unit "CODE — Name" from the same units lookup, accessible name "Production unit", `widthClass="sm:w-80"`. Below 640 px the band folds into one summary button ("No unit chosen", or "Extruder1 — HDPE Extruder 1 · HD5502 · normal · 13 Nov") that opens it in a sheet.** — Owner band rule (object selector first, search field with a dropdown, named by its options); X2. "optional" leaves the words: the first option says it. — Cost if wrong: a component swap back to `UnitSelect`.
3. **Ruling: with a unit chosen, the readiness filters are the band's line 2 (`second`): "Choose a product grade" (unlabelled select, accessible name "Product grade", `sm:w-72`; "Previously selected product (unavailable)" kept), "Operating mode" (a text field keeps its label: it has no options to name it; applied when the field is left, as today) and the shared band date range "Window", which shows the dates in force (13 Nov 2026 – 13 Nov 2026) and marks a window over 31 days or out of order with the danger border and "Choose an ordered window of at most 31 whole days." under it. No unit, no line 2.** — Band rule (scope before the figures, line 2 holds the page's own controls); design system §13 rule 14 (show the window in force); X24 (danger border); the alert's words move under the field. — Cost if wrong: the filters move back into the card.
4. **Ruling: "Pending approvals ↗" moves to the band end (flat, exit glyph), shown with a unit chosen as today, and only to roles that reach Pending approvals (`canReachApprovals`).** — Owner rule (links at the band's far end); defect 10 (no dead buttons, downtime-sme R2). — Cost if wrong: a role without the inbox loses a link that only led to a refusal.
5. **Ruling (with Ask 43.1 (a)): the "Plant records" card (X20) sits under the band for master-data administrators (`canManageMasterData`, today's rule): six shared tiles in one row from 1280 px, three per row at 1000, two at 390 — Production units, Assets, Products, RCA templates, Cause library, Verification checklists — each opening its list (`/master-data/units`, `…/assets`, `…/products`, `…/rca/templates`, `…/rca/causes`, `…/rca/checklists`); values neutral; a skeleton while loading; a failed request shows the error and Retry in place of the tiles; one help button, "About plant records" (active records only; retired ones stay in history and can be restored; each tile opens its list).** — Ask 43.1; owner rule (every count drills to its rows); design system §13 rule 12 (an error replaces the values); defect 11. The tile one-liners ("Equipment and instruments, each under a unit") go into the help. — Cost if wrong: see Ask 43.1.
6. **Ruling: the six phases become a view row (shared `ViewRow`, label "Setup phases", `param="phase"`, values the `SetupPhaseId`s, default `equipment`), labels the phase titles without numbers ("Define the equipment", "Define production rules", "Connect the data", "Validate inputs", "Complete the first production period", "Review the results"); one phase shows at a time; a foot strip (`PageFootStrip`) under the steps reads "Next: Define production rules →" (none on the last phase). "Expand all" and "Collapse all" go.** — D15 (the page is 4,000 px long and needs two buttons to be read); owner rule (distinct questions in work order, in the URL, foot strip "Next: X →"); defects 4 and 9. Each phase is a stage of work with its own pages. — Cost if wrong: a reader scanning the whole guide clicks through six views; the views can go back to one list.
7. **Ruling: the phase's steps sit in one framed card (X20) under the view row, titleless (the view row names the phase), its head holding "4 steps" (muted) and the help button. Each step is a row in the card, separated by a rule: its number (muted, "1"–"19", across phases), title, "Optional" as a neutral badge, the readiness badge (unit chosen), the action text, "Check" as a bold lead-in, the hint line, the links. No nested frames, no circles.** — X20 (one card look; a card under a view row may go titleless); design system §7 (no nested decorative cards); R-1 (classification is a neutral badge). — Cost if wrong: none.
8. **Ruling: a step's page link is outlined with the exit glyph and reads the page's name ("Organizations & plants ↗"; accessible name "Go to Organizations & plants"); related links are flat with ↗ ("Plant settings ↗"); no primary on the page. A page the role cannot open keeps its outlined button disabled, with "Your role cannot open this page." beside it (`DisabledReason`, `aria-describedby`); its related links stay hidden, as today.** — §13 rule 7 (one primary per panel; a page of links has no main action); owner rules (short flat links "Open ↗"; disabled says why, beside it); defects 1 and 10. "Ask a permitted user to do this step." moves to the help. — Cost if wrong: link looks only.
9. **Ruling: one help button on the steps card (D10), "About this card: <phase title>", dialog eyebrow "Configuration", title "About the setup steps": This phase (its description, today's phase ⓘ); How the guide works (today's header ⓘ: six phases, nineteen steps, each links to its page; choosing a unit opens it directly from the links and runs its readiness checks; opening a page saves, approves or certifies nothing — finish each step on its page, then review its check); Check and badge (the "Check" line is what to verify on that page; the badge is the readiness check of the chosen unit); A step you cannot open (your role cannot open its page: ask a permitted user to do it); on "Connect the data" also: the MQTT feed is published by the data engineering team; Traverse Forge subscribes to it and does not publish to the broker.** — D10; CLAUDE.md (the MQTT feed belongs to the data engineering team); downtime-sme S8. — Cost if wrong: a long dialog.
10. **Ruling: the readiness card is a framed report card (X20) titled "Readiness checks" (was "Automatic readiness checks"), its head holding the title, "Refresh checks" (outline; "Checking…" while it runs; disabled with "Choose a valid window first." beside it when the window is invalid) and the help button.** — X20; owner rule (disabled says why); "Automatic" adds nothing a reader acts on. — Cost if wrong: one word.
11. **Ruling: under the head, one line: the non-zero parts in today's order of severity ("Missing 2 · Needs attention 1 · Passed 17"; "None" never shows, the server always sends checks) and "As of 14 Nov 10:42" (short plant form; zone named once by the shell); below, every check, always open (no disclosure), two columns from 1024 px: its label (h3) and badge, the detail, "Coverage 98.5 %" when sent, and the step's page link flat with ↗ ("Profiles & rates ↗", accessible name "Go to Profiles & rates") for roles that may open it. The loading line and the error with Retry stay; an error never shows results.** — Each fact once (only non-zero parts); owner date rule; nothing hidden (defect 7); §13 rule 12. The counts head the list they count, in the same order, so the list is their drill. — Cost if wrong: one line of text.
12. **Ruling: the readiness help (D10), "About this card: Readiness checks", title "About readiness checks": What it checks (today's `READINESS_INFO` word for word: saved records, effective approvals and stored telemetry for the unit, product, mode and window; refreshed on return and every minute; nothing saved or approved); Window (whole production days, at most 31; with the day boundary sentence when the day does not start at midnight); Operating mode (today's ⓘ: must match the production profile; applied when you leave the field); Statuses (Passed: the named check passed — review the rest of its evidence on its page; Missing: blocks the setup; Needs attention: a data check to look at; Not checked; Optional); Data basis (as of the time on the card).** — D10; every ⓘ sentence kept. — Cost if wrong: a long dialog.
13. **Ruling: step words without code or role names: step 11 "Measurement source keys equal payload signal" → "Measurement source keys equal the signal named in the message"; step 15 "Broker CONNACK and a valid pasted packet do not prove …" → "A broker connection and a valid pasted packet do not prove …"; step 18 "A completed backend calculation" → "A completed calculation", "SuperAdmin may perform all roles personally" → "A super administrator may perform every role personally". "payload profile" (step 10) stays while it is the Connectivity tab's name and follows page 56 if that page renames the tab. The words are recorded in `word-changes.md` at build.** — Shared word rule; a step names another page's controls by that page's words. — Cost if wrong: four phrases.
14. **Ruling: the step readiness badge and the check list both stay: the badge is a step's aggregate (`stepReadiness`), the list the checks themselves.** — Two facts (where in the guide, what exactly); downtime-sme S5 (states distinguishable). — Cost if wrong: none.
15. **Ruling: below 640 px: the band folds (ruling 2); the view row scrolls sideways keeping each label whole (X2); the record tiles two per row; each step one column, its links wrapping; the check list one column. No sideways page scroll at 390.** — X2, X16 spirit. — Cost if wrong: none.
16. **Ruling: the default phase is the first, also with a unit chosen; the view row shows no counts or badges.** — Owner rule (plain labels, no counts); nothing added. — Cost if wrong: a reader with a missing check looks for its phase through the check's link instead.
17. **Ruling: `/master-data/setup` keeps redirecting to `/equipment-setup`, search and hash kept; old links with `?unitId=` open the unit.** — Redirects are frozen behaviour (C1-27). — Cost if wrong: none.
18. **Ruling: the refusal (omid, any role without `canReachSetupGuide`) shows the eyebrow "Configuration" and the title through the route's `gateEyebrow`; its words stay; no way onward is added.** — UI review 9.17 pattern (page 26 ruling 20). — Cost if wrong: one word.
19. **Ruling: role gates stay: the route needs `canReachSetupGuide`, the page `canReachMasterData`, each step its capability with `canOpenStep`; the record card only for master-data administrators.** — Who may open which page is a product rule, not a layout one. — Cost if wrong: none.
20. **Ruling: no tabs besides the phase view row; one foot strip, in the phase views.** — One page, one ordered question per phase. — Cost if wrong: none.
21. **Ruling: the page adds no header item, so the demo plant's 390 shell truncation (page 33 review 33.5) is neither caused nor fixed here.** — Brief "Known from earlier reviews". — Cost if wrong: none.
