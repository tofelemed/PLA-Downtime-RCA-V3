# Page 33 — Plans list (`/planning`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP:** Daily operations is outside the standing approval D12 (owner, 13 Nov 2026: "Propose Daily ops 29–38 (Recommended)"), so every owner-level choice is an **Ask** with a Recommended answer (list at the end), and my own layout and wording calls are **Rulings**. Nothing is built. Sample: `sample.html`, with `?w=390` (phone width), `&plant=demo` (the demo plant's four plans), `&draft=1` (an open version 2 on the HDPE-TRAIN plan, to show Ask 33.2), `&state=empty | nomatch | error`, `&role=reader | viewer` (sara's view; a read-only role), `&help=list`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`. The plan page is page 34; the plan form is page 35; the period grid (`/plans/:planId`) is page 9, built, and is only linked.

Figures: HDPE-TRAIN has one plan, "Extruder1 HD5502 — 17 Oct 2026" (HDPE Extruder 1, version 1, quantity-based, approved; `evidence/pages/33-plans-list/before/1440-day.png`). The demo plant has four approved plans, "unit100 – November 2026", "unit100 – October 2026", "unit200 – November 2026" (version 2) and "unit200 – October 2026" (`evidence/pages-demo/33-plans-list/before-demo/1440-day.png`; its times are UTC, the plant has no time zone, D16). The open version 2 of `&draft=1` is illustrative. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/plans-profiles-calendars/planning-page.tsx` (`PlanningPage`, `VIEWS`, `TABS`, `viewOfTab`, `HeaderActions`; the same component serves `/setup/profiles` and `/setup/calendars`);
- `plans/plans-tab.tsx` (`PlansTab`, `columnsOf`, `STATES`, `PLANS_LOOK`), `plans/plans-header-actions.tsx` (`PlansHeaderActions`: Read-only hint, "New plan");
- `hooks/use-plan-reads.ts` (`usePagedPlans`, `usePrefetchPlanVersion`), `hooks/use-planning-refs.ts` (unit names, plant zone), `components/native-select.tsx`, `components/form-field.tsx`;
- shared: `ux-kit` `DataTable` (pager, states), `PlantTimeRange`, `VersionStateBadge` (tone, glyph and word since page 9 ruling 13), `ReportLookContext`, `ReadOnlyHint`, `DataState`; labels `BASIS_SHORT_LABELS`, `VERSION_STATE_LABELS`;
- routes `src/app/routes/production-planning.tsx` (`/planning`, `/production-plans` → `/planning`); the menu item "Plans" (`navigation-items.ts`, section Daily operations, `canViewAnalysis`).

Server: `GET /v2/production-plans` (`v2/plans/plans-v2.service.ts` `listPlans`): every plan with its **current version** (the latest one, `p.currentVersion = v.version`), keyset on that version's creation time **oldest first**, 20 per page; filters `unitId`, `approvalState` (state of the current version), `scenarioId` (not used by the page). Who may create a plan: `PLAN_WRITERS` (production_engineer, manager_approver); approve: `PLAN_APPROVERS` (manager_approver), never the version's author (SuperAdmin excepted, DECISIONS 2026-10-16).

| Region | Controls and content |
|---|---|
| Header | h1 "Plans"; right: Read-only hint (read-only roles), "New plan" (primary, add icon, `canWritePlans`) |
| Filters | Above the card, labels above: "Unit" (native select, "All units" + the plant's units), "Current version" ("Any state", Draft, Submitted for approval, Approved, Superseded). Kept in component state, not in the URL |
| Card "Production plans" | h2 "Production plans"; table caption "Production plans", report look (uppercase header band) |
| Table | Plan (name, bold; hover prefetches the version) · Unit · Version ("Version 1") · Basis ("Quantity-based") · Window ("2026-10-17 06:00 → 2026-10-18 06:00", the entry format, zone suppressed) · State (version badge) · Period accounting (link "Periods" with a calendar icon → `/plans/:planId`). A row opens `/planning/plans/:planId` (`rowLabel` "Open plan <name>"). 20 per page with the shared pager. Empty: "No plans" / "No versioned plans match these filters."; loading; error with Retry |
| No plant | "Choose a plant to manage its plans." |
| Old addresses | `/production-plans` → `/planning`; `/planning?tab=profiles\|transitions\|streams\|calendars` → `/setup/profiles` or `/setup/calendars`, other parameters kept |
| Foot strip | None |

Seen in the before captures (HDPE-TRAIN): admin and reza see "New plan"; leila too (production engineer); sara, farid and neda see the same list without it; omid gets the route gate "No access / Your roles in this plant do not include Plans." under the title "Plans", without an eyebrow. At 390 the filters stack full width and the seven-column table scrolls sideways inside its card (Plan, Unit, Version, Basis visible; Window, State and Period accounting off-screen).

### By role (code read; the before captures confirm the personas)

- **admin** (SuperAdmin): the list and "New plan".
- **reza** (manager_approver): the list and "New plan" (plan writer and the plan approver).
- **leila** (production_engineer): the list and "New plan".
- **sara** (production_accountant), **farid** (reliability_engineer), **neda** (quality_approver): the list read-only; no "New plan", no Read-only hint (their roles are not read-only).
- **omid** (operator): refused by the route gate (`canViewAnalysis`).
- A read-only role (no HDPE-TRAIN persona): the Read-only hint instead of "New plan".
- No money on the page. Plants: HDPE-TRAIN (declared, one plan) and the demo plant (computed, four plans) read alike; nothing depends on the accounting mode.

### Items hidden today

- **Which version is in force.** The State column shows the latest version. A plan whose version 1 is approved while version 2 is still open reads "Draft", although version 1 stays the plan of record until version 2 is approved (`CreateVersionConfirm` says so, the list does not). The "Current version" filter acts on that latest version too.
- **The order:** oldest first, by when each plan's latest version was created, so the plan for the coming period is on the last page as plans accumulate (plans are made every period, owner 21 Oct 2026).
- **"Superseded" never matches:** the latest version of a plan is never superseded (approving a version supersedes an earlier one), so that filter option always lists nothing.
- The page size (20) and what each state means.
- The scenario of a plan (sent; only accounting-baseline plans drive period accounting).
- The window's full instants (the cell shows wall-clock text only).

### Repetitive text

- h1 "Plans", h2 "Production plans", caption "Production plans".
- "Version 1" under the heading "Version".
- Labels "Unit" and "Current version" over selects whose first options read "All units" and "Any state".
- Two columns for one fact pair: "Version" and "State" both describe the current version.

### Defects found while reading

1. "New plan" and the Read-only hint sit in the header (owner header rule: eyebrow and title only); no eyebrow.
2. The filters are labelled fields outside a band (owner band rule).
3. The filters live in component state: opening a plan and coming back, or sharing the address, loses them (pla-sme D2).
4. The window reads "2026-10-17 06:00 → 2026-10-18 06:00" in the entry format, not the short plant form.
5. "Periods" carries a calendar icon, not the shared exit glyph (X3).
6. At 390 the seven-column table scrolls sideways inside its card (X16).
7. With no filter set the empty text still says "No versioned plans match these filters." ("versioned" is a code word).
8. No help on the list (D10).
9. omid's gate has no eyebrow (UI review 9.17).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 2 | Labels "Unit" and "Current version" above the selects | Unlabelled band selects named by their options ("All units", "All version states"); accessible names "Unit" and "Current version" (ruling 3) |
| — | h2 and caption "Production plans" | Card title "Plan list"; caption kept for screen readers as "Plans" (ruling 5) |
| — | The State column | Merged into "Current version" with the Version figure (ruling 6) |
| — | Filter option "Superseded" | Gone: it can never match (ruling 12) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 + "New plan" → eyebrow "Daily operations" + title "Plans" (ruling 1) |
| 2 | Filters | Labelled fields above the card → the page's band, one summary button below 640 px (rulings 2, 3) |
| 3 | Filter state | Component state → the URL (`unitId`, `state`), kept on the way back from a plan (ruling 4) |
| 4 | "New plan", Read-only hint | Header → the head of the "Plan list" card, with its help button last (ruling 5) |
| 5 | Version + State | Two columns → one column "Current version": "Version 1" and the state badge (ruling 6) |
| 6 | Window | "2026-10-17 06:00 → 2026-10-18 06:00" → "17 Oct 06:00 – 18 Oct 06:00", full instants on hover (ruling 7) |
| 7 | "Periods" | Calendar icon → the exit glyph (ruling 8) |
| 8 | Help | None → one help button "About this card: Plan list" (ruling 9) |
| 9 | Phones | Sideways table → stacked rows, every fact kept (ruling 10) |
| 10 | Empty | One text → "No plans in this plant yet." without filters, "No plan matches these filters." with them (ruling 11) |
| 12 | Opening a row | `/planning/plans/:id` → `/planning/plans/:id?back=<this list's address>`; the plan page's "All plans ↗" returns here as left (ruling 4) |
| 13 | In-force version | Not shown → a second line "Version 1 in force" under an open latest version (**Ask 33.2**, ruling 6) |
| 14 | Order | Oldest first → newest first (**Ask 33.3**, backend) |
| 15 | omid's gate | No eyebrow → eyebrow "Daily operations" (ruling 13) |

## What stays

- The route `/planning`, the gate (`canViewAnalysis`) and its words, the page width (wide), the no-plant text.
- The old addresses: `/production-plans` → `/planning`; `?tab=profiles | transitions | streams | calendars` → the Setup pages with the other parameters; `?tab=plans` opens this page.
- The request and its query keys (`unitId`, `approvalState`); keyset pages of 20 with the shared pager; the server's order until Ask 33.3 is built.
- Every column's fact: plan name, unit name ("Unknown unit" for an id outside the loaded list), version number, basis (short labels), window, version state (tone, glyph, word), the period-accounting link to `/plans/:planId`.
- Row click, keyboard opening (`rowLabel` "Open plan <name>"), the hover prefetch of the version.
- "New plan" → `/planning/plans/new` for plan writers only; the Read-only hint for read-only roles.
- Sizes and density (D2-2): compact rows, 36 px band controls.
- The loading, error (with Retry) and empty states of the shared table.
- Names read by tests: `planning-page`, `plans-tab`, `plan-row`, `plan-new`, `plan-periods-link`, `read-only-hint`, the accessible names "Unit" and "Current version".

## Asks for the owner (Recommended answers marked)

1. **Ask 33.1 (owner): `/setup/profiles` (Profiles & rates) and `/setup/calendars` (Calendars & crews) render through the same `PlanningPage` as this list. Do they stay as they are until the Configuration pass?** — Options: (a) yes: page 33's header, band and card apply only to the plans view; the two Setup pages keep today's header (title, ⓘ decision note, add and import buttons) and layout; (b) redesign them now with page 33. — **Recommended: (a).** — Why: D2-3 puts Configuration in a later pass, and the page order lists them under Configuration; their content (rates, valuation rates, grade transitions, streams, calendars, crews) is master data with its own approval rules that this proposal has not inventoried; splitting the plans view off keeps every Setup screen unchanged. It decides which pages are in this phase, so it is the owner's. — Cost if wrong: the two Setup pages keep the old header for a while; they get their own proposals later.
2. **Ask 33.2 (owner): When a plan's latest version is still open (draft or submitted), the list shows only that version, so a plan whose version 1 is approved and in force reads "Draft". Should the list name the version in force?** — Options: (a) yes: the server adds the in-force (approved) version number to the plan view (additive field, OpenAPI snapshot), and the "Current version" cell gets a second muted line "Version 1 in force" under an open version; until the field exists, the list's help says the column shows the latest version and that an earlier approved version stays in force; (b) no: the column keeps the latest version only, with the same help sentence. — **Recommended: (a).** — Why: the plan of record is the approved version (pla-sme §3.4, M4 each figure's basis stated); an accountant filtering "Approved" today misses a plan whose approved version still governs its periods; the plan page and the new-version dialog already say "Version 1 stays approved and in force". It needs a backend field and adds a fact to the list, so it is the owner's. — Cost if wrong: one muted line per open plan and one additive field.
3. **Ask 33.3 (owner): The list runs oldest first (server keyset on the latest version's creation, ascending). Should it run newest first?** — Options: (a) newest first (server keyset descending; the same order then serves the "Start from an existing plan" list of page 35, whose hint already says "Only the most recent plans are listed" while it actually lists the oldest 200); (b) keep oldest first and say so in the help. — **Recommended: (a).** — Why: plans are made every period (owner 21 Oct 2026), so the plan people look for is the newest; with 20 per page it falls to the last page after a few weeks; the copy list of page 35 is wrong in the same way. It is a backend change of a list contract (order, cursor), so it is the owner's. — Cost if wrong: one query direction; an old bookmark of page 2 shows other plans.

## Rulings

1. **Ruling: the header is the eyebrow "Daily operations" and the title "Plans"; "New plan" and the Read-only hint leave the header (ruling 5). The tab title reads "Daily operations · Plans".** — Owner header rule; the eyebrow is the sidebar section (`NAV_SECTIONS` "Daily operations"), shared with pages 29–38. — Cost if wrong: one word, one button.
2. **Ruling: the two filters move into the page's band (`PageBand label="Plans scope"`), in today's order: unit, then version state; one line at 1440 and 1000 with fixed widths (`w-56` each); below 640 px the band folds into one summary button ("All units · All version states", or the chosen names) that opens the controls in a sheet.** — Owner band rule (scope once, before the figures); X2 (phone fold); 13.2 (fixed widths). — Cost if wrong: the filters move back above the card.
3. **Ruling: the band's selects are unlabelled and named by their options: "All units" (accessible name "Unit") and "All version states" (accessible name "Current version"; "Any state" becomes "All version states"); the remaining options keep their words (Draft, Submitted for approval, Approved).** — Owner rule (dropdowns unlabelled, named by short options); the accessible names stay what the tests read. — Cost if wrong: one option word.
4. **Ruling: the filters live in the URL as `unitId` (the name planning deep links already use, `useUnitParam`) and `state`, replacing history entries; a row opens `/planning/plans/:id?back=<this list's path and query>` (shared `withReturnTo`), and the plan page's "All plans ↗" returns to that address (page 34 ruling 2).** — pla-sme D2 (drills keep scope), defect 3; the app's `back` pattern (pages 19, 27). — Cost if wrong: two query keys.
5. **Ruling: the list is one framed report card "Plan list" (X20, `Section framed`), its head holding the title, then "New plan" (primary, add icon, plan writers) or the Read-only hint (read-only roles), then the one help button. The table caption reads "Plans" for screen readers.** — Each fact once (h1, h2 and caption said "plans" three times); X20 (actions in the card head); page 27 ruling 5 (the add button sits with the list it adds to and stays on screen at 390). — Cost if wrong: one button moves.
6. **Ruling: "Version" and "State" merge into one column "Current version": "Version 1" and the version badge on one line; with Ask 33.2 (a), under an open version a second muted line "Version 1 in force". Columns: Plan · Unit · Window · Basis · Current version · Period accounting.** — Each fact once: both columns described the same version; a narrower table. Regrouping only; no fact removed. — Cost if wrong: one column back.
7. **Ruling: the window reads in the short plant form, "17 Oct 06:00 – 18 Oct 06:00" (spaced dash across days; the year only when it is not the current plant year), with both instants in full in the cell's `title`; the zone stays named once, in the shell.** — Owner date rule; defect 4; design system §13 rule 15 (a shortened value exposes the full one). `PlantTimeRange` gets an opt-in `short`. — Cost if wrong: none.
8. **Ruling: the period-accounting cell keeps its column title "Period accounting" and the link word "Periods", with the shared exit glyph instead of the calendar icon, and the accessible name "Period accounting of <plan>"; it shows for every role that opens the page.** — X3 (one exit glyph for links that leave the page); page 9 ruling 9 (the grid is its own page). — Cost if wrong: none.
9. **Ruling: one help button on the card (D10), "About this card: Plan list", dialog eyebrow "Plans", title "About the plan list":**
   - What it shows: every plan of the plant with its latest version, 20 per page, in the order of Ask 33.3; a row opens the plan; "Periods" opens its period accounting.
   - Columns: one line each; Window is the version's validity, its end excluded.
   - Versions and states: Draft → Submitted for approval → Approved; approving a version supersedes the plan's earlier approved version; approved and superseded versions never change (a change is a new version); with Ask 33.2 (b) or until its field exists: "Current version shows the latest version; an earlier approved version stays in force until the latest one is approved".
   - What a plan is used for: the approved version of an accounting-baseline plan is the target of period accounting; on a declared unit whose loss accounting policy takes the planned figure from the OT system, period accounting uses that figure instead (pla-sme §3.2).
   - Who can change plans: production engineers and manager approvers create plans and versions; manager approvers approve them, never a version they drafted.
   — D10; pla-sme M4 (basis stated); the hidden items above. — Cost if wrong: a long dialog.
10. **Ruling: below 640 px each plan is one stacked row (`StackedCell`): line 1 the plan name (strong); line 2 the unit and the window; line 3 the basis; line 4 "Version 1" with its badge (and the in-force line, Ask 33.2); line 5 "Periods ↗". No sideways scroll at 390.** — X16; defect 6. — Cost if wrong: none.
11. **Ruling: the empty text reads "No plans in this plant yet." when no filter is set and "No plan matches these filters." when one is; the title "No plans" stays; a failed request keeps its error and Retry, never the empty text; no reset button is added.** — Design system §13 rule 12 (the actual reason); defect 7; page 27 ruling 17. — Cost if wrong: wording only.
12. **Ruling: the version-state options drop "Superseded", which can never match: the filter reads the latest version, and only an earlier version is ever superseded.** — Hidden item above; design system §13 rule 12 (an empty result must have a real reason). — Cost if wrong: one option back.
13. **Ruling: the route gate of `/planning` and its sub-pages (`/planning/plans/…`) gets the eyebrow "Daily operations" (`gateEyebrow`); its title ("Plans") and words stay; no way onward is added (omid has no analysis page to go to).** — UI review 9.17 (the gate matches the page header); page 10's gate. — Cost if wrong: one word.
14. **Ruling: the shared pieces change only by opt-in, said once: `PlanningPage` applies the eyebrow, the band and the card to the plans view only (Ask 33.1); `PlantTimeRange` gets an opt-in `short`; `VersionStateBadge` is unchanged.** — Owner rule "change everywhere and say so". — Cost if wrong: none.
15. **Ruling: no tabs, no views row, no foot strip.** — One question: which plans exist, in which state, and where to open each. — Cost if wrong: none.
16. **Ruling: the role gates stay: every analysis role reads the list; "New plan" only for plan writers (production engineer, manager approver; admin); the Read-only hint for read-only roles; omid's gate.** — pla-sme R3, U4; server `PLAN_WRITERS`. — Cost if wrong: none.
