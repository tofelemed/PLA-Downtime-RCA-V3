# Page 45 — Units list (Plant & equipment, `/master-data/units`): what goes, what stays

Proposal, 2026-11-14. **Propose and STOP** (plan.md D23): every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built. Sample: `sample.html`, with `?w=390` (phone width), `&status=all | retired`, `&q=line` (a search), `&sites=2` (a plant with two sites, Ask 45.1), `&role=tenantadmin | reza | farid` (admin by default), `&state=empty | nomatch | error`, `&help=units`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: the two units are HDPE-TRAIN's as the before capture shows them (`evidence/pages/45-units-list/before/1440-day.png`, admin): "EXT-Line2 · EXT-Line2 · t · test" and "Extruder1 · HDPE Extruder 1 · t · Extruder production function; owns the production account (pellet output at the extruder outlet)". The retired unit, the second site ("North yard") and the empty and error states are illustrative and marked. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/master-data/units/units-page.tsx` (`UnitsPage`, `useColumns`);
- shared: `master-data/components/master-data-layout.tsx` (header, `ReadOnlyHint`, `MasterDataNav`, opt-in `eyebrow`), `master-data-gate.tsx`, `master-data-nav.tsx` → `ux-kit/page-layout/area-tabs.tsx` (`AreaTabs`, its own link look), `master-data-sections.ts` / `master-data-tabs.ts` (group `equipment`: Production units, Assets, Products, Plant hierarchy, Plant flow), `record-list-card.tsx` (`RecordListCard`), `list-toolbar.tsx` (`ListToolbar compact`: "Search" over the search box, "Status", "Sort"; also used by the assets, products and RCA lists), `labelled-search.tsx`, `record-link.tsx`, `record-status-badge.tsx`;
- hooks: `hooks/use-list-filters.ts` (`?q=&status=&sort=`, defaults active and by code), `hooks/use-master-data-writer.ts` (`canWriteCodes`), `api/use-record-queries.ts` (`useRecordPage`, `usePrefetchRecord`);
- labels: `ux-kit/labels/master-data-labels.ts` (`RECORD_STATUS_FILTER_LABELS`: Active, Retired, Active and retired; `MASTER_DATA_SORT_LABELS`: Code (A–Z), Name (A–Z), Newest first);
- routes: `src/app/routes/administration.tsx` (the route takes `canReachMasterData`); sidebar `navigation-items.ts` (Configuration › Plant & equipment → `/master-data/units`, `canReachPlantEquipment`).

Server: `GET /v2/units?q=&status=&sort=` (keyset, 20 per page; `q` searches code and name; the caller's unit scope); each unit carries `siteId`, `siteName`, `description`, `unitOfMeasure`, the legacy `capacity` and `idealCycleTimeSeconds`, `retiredAt`. Writes are `MASTER_DATA_WRITERS` (`master_data_admin`, `manager_approver`).

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Plant & equipment › Production units", h1 "Production units"; "Add unit" (primary, add icon) at the right for writers; `ReadOnlyHint` for read-only roles |
| Area tabs | "Production units · Assets · Products · Plant hierarchy · Plant flow" (the pages of the group the role may open; the current one on a muted fill), wrapping at 390 |
| Card "Units" | h2 "Units" (no ⓘ). Toolbar: "Search" label over "Search units…" (debounced), "Status" over a select (Active · Retired · Active and retired), "Sort" over a select (Code (A–Z) · Name (A–Z) · Newest first) |
| Table "Production units" | Code · Name (bold link, prefetch on hover) · Unit of measure ("—" when none) · Description ("—" when none) · Status ("Active" success / "Retired" neutral badge, only with "Active and retired"). A row opens the unit (`/master-data/units/:id`, no `back`). Keyset pager of 20. Empty "No units" / "No unit matches the search." or "This plant has no units with this status yet."; loading; error with Retry |
| Foot | None |

Seen in the before captures (HDPE-TRAIN):
- 1440 admin: two units; the description of Extruder1 runs the full width.
- 390: the four-column table scrolls sideways in its box; names break ("EXT- / Line2", "HDPE / Extruder / 1"); the description column is cut to a few letters per line.
- reza, farid, sara, leila, neda: "No access · Your roles in this plant do not include Production units." under the breadcrumb and title (`role-*.png`); omid the same.
- Demo plant (`pages-demo/…/before-demo/`, a manager approver): the same refusal.

### By role (code read; the before captures confirm the six personas)

- admin (SuperAdmin), bahram (master_data_admin, not captured): the list and "Add unit".
- TenantAdmin, OrgAdmin (no persona): the list; TenantAdmin without "Add unit" (not a code writer: `canWriteCodes`), with the read-only hint.
- reza (manager_approver): **"Plant & equipment" is in his sidebar** (`canReachPlantEquipment` through `canWriteProfiles`) and opens this page, which refuses him (`MasterDataGate` needs `canManageMasterData`); his only page of the group is Plant flow (Ask 45.2). The server would let him write units (`MASTER_DATA_WRITERS`).
- sara, leila, farid, neda: no sidebar entry; a typed address passes the route gate (`canReachMasterData`) and meets the page's refusal.
- omid: the same refusal (he reaches master data as a standby log writer).
- No money; the accounting mode changes nothing: HDPE-TRAIN (declared) and the demo plant (computed) read alike.

### Items hidden today

- What a production unit is for (the scope of plans, profiles, periods, events and assets), what "Unit of measure" governs, what retiring does: said nowhere on the list.
- Each unit's site (`siteName`, sent with every row, never shown); it decides the unit's time zone and production day start (Ask 45.1).
- The legacy capacity and ideal cycle time (sent, shown only on the unit page, folded).
- Who may add and change units.

### Repetitive text

- "Units" under the title "Production units", and the table caption "Production units".
- The labels "Status" and "Sort" over selects whose options name them; "Search" over "Search units…".
- The breadcrumb "Plant & equipment" repeats the sidebar entry above the area tabs, which list the same pages.

### Defects found while reading

1. No eyebrow; a breadcrumb (owner header rule).
2. "Add unit" in the header, away from the list it adds to (page 27 ruling 5, page 33 ruling 5).
3. The filters sit inside the card with labels above them (band rule).
4. The area tabs use their own look (`bg-muted`), not the shared tab look (design system §13 rule 7: the selected surface with primary text; `tabLinkClass`).
5. At 390 the table scrolls sideways and names break a word per line (X16).
6. "—" for a missing unit of measure or description (absence words).
7. A row opens the unit without the list's address: Back and Cancel return to the bare list, losing the search, status and sort (page 27 ruling 15).
8. The code is plain text, not the identifier style (design system §8).
9. Manager approvers are sent by the sidebar to a refusal (Ask 45.2).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | The breadcrumb | The eyebrow names the section; the area tabs name the group's pages (ruling 1) |
| 3 | The labels "Search", "Status", "Sort" | The fields are named by their options and keep their accessible names (ruling 3) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | Breadcrumb + h1 + "Add unit" → eyebrow "Configuration" + "Production units" (ruling 1) |
| 2 | Area tabs | Own muted look → the shared tab look, scrolling sideways on phones (ruling 2) |
| 3 | Filters | Labelled toolbar inside the card → the page's band, one line, fixed widths; one summary button at 390 (ruling 3) |
| 4 | Card | `RecordListCard` "Units" → framed report card "Unit list" with "Add unit" and one help (rulings 4, 5) |
| 5 | Code | Plain → monospace identifier (ruling 6) |
| 6 | Absence | "—" → "Not set" / "No description" (ruling 6) |
| 7 | Phones | Sideways table → stacked rows, every fact kept (ruling 7) |
| 8 | Row link | Bare unit address → with the list's address in `?back=` (ruling 8) |
| 9 | Site | Not shown → a column when the plant has more than one site (**Ask 45.1**, ruling 6) |
| 10 | Foot | None → "Next: Assets →" (ruling 10) |
| 11 | Refusal | Breadcrumb + title → eyebrow + title (ruling 12) |

## What stays

- The route, the sidebar entry (Ask 45.2 aside), the route gate (`canReachMasterData`) and the page gate (`canManageMasterData`), "Add unit" for code writers (`canWriteCodes`), the read-only hint for read-only roles.
- The URL keys `q`, `status`, `sort` and their defaults (active, by code); the debounce; the request, its query key and keyset pages of 20 with the shared pager; prefetch on hover.
- Every column and value: code, name, unit of measure, description, the Status column only with "Active and retired", the "Active" / "Retired" badges.
- The empty texts' meanings (no match for a search; no units with this status) and the error with Retry.
- The area tabs' pages and order, and which roles see which tab.
- Sizes and density (D2-2): compact rows, 36 px band controls; the master-data page width (page 26 review 26.4).
- Names the tests read: the table caption "Production units", `units-card` (moves to the framed card), the link "Add unit", the h1 "Production units".

## Asks for the owner (Recommended answers marked)

1. **Ask 45.1 (owner): Each unit's site comes with every row but the list never shows it; the site decides the unit's time zone and production day start. Should the list show it?** — Options: (a) yes, a "Site" column (and a line on phones) shown only when the plant has more than one site, "HDPE plant (default)" style as the unit form names it; (b) always a Site column; (c) no, as today. — **Recommended: (a).** — Why: two units on different sites close their production days at different times, which a reader of the list cannot see today (pla-sme §3.3); with one site the column would repeat one value on every row, and the owner's rule drops a column that is constant across rows. HDPE-TRAIN has one site, so nothing changes there. Showing a field the page hides adds a fact, so it is the owner's (page 26 Ask 1 precedent). — Cost if wrong: one column on multi-site plants.
2. **Ask 45.2 (owner): Manager approvers see "Plant & equipment" in the sidebar because they write profiles, but the entry opens the units list, which refuses them; their only page of the group is Plant flow. What should the entry do for them?** — Options: (a) the entry opens the first page of the group the role may open (Plant flow for manager approvers; the units list for master-data administrators, as today); (b) keep the target and add "Plant flow ↗" as the way onward on the refusal; (c) admit manager approvers to the units list (they are server writers of units). — **Recommended: (a).** — Why: a menu entry should open a page its reader may use; (a) changes only where the entry points, not who may open what; (c) changes access, which is not this pass's call to make; (b) keeps a refusal on every click. Changing a menu destination is the owner's. — Cost if wrong: one menu target rule; if the owner prefers (c), it is a separate access decision with its own tests.

## Rulings

1. **Ruling: the header is the eyebrow "Configuration" and the title "Production units"; no breadcrumb, no description; "Add unit" and the read-only hint leave the header for the card head (ruling 4). `MasterDataLayout eyebrow="Configuration"` (the opt-in page 26 added). The tab title reads "Configuration · Production units".** — Owner header rule; defect 1. — Cost if wrong: one word, one button.
2. **Ruling: the area tabs stay under the header and take the shared tab look (`tabLinkClass` / `TAB_ROW_CLASSES`: the selected surface with primary text, one row scrolling sideways on a phone). `AreaTabs` is shared by every Setup area (Plant & equipment, Codes & failures, Production rules, RCA library, Valuation): the look changes on all of them at once, said here and in pages 47–55.** — Design system §13 rule 7; defect 4; owner rule (a shared component changed is changed everywhere and said so). — Cost if wrong: one class file.
3. **Ruling: the filters move into the page's band (`PageBand label="Units scope"`), in today's order and on one line at 1440 and 1000: the search field ("Search units", `sm:w-72`), the status select (options "Active units", "Retired units", "Active and retired units"; accessible name "Status"; `sm:w-56`), the sort select (options "Code (A–Z)", "Name (A–Z)", "Newest first"; accessible name "Sort"; `sm:w-44`). Below 640 px the band folds into one summary button ("Active units · Code (A–Z)", the search text first when set) that opens the controls in a sheet. A new `RecordListBand` (master-data components) does this; `ListToolbar` stays for the lists that have not moved yet, and the status words are passed per list (other lists keep "Active", "Retired", "Active and retired" until their pages).** — Owner band rule (scope once, before the list; unlabelled fields named by their options); X2; 13.2 (fixed widths); defect 3. "Active" alone does not say what it filters, "Active units" does. — Cost if wrong: the toolbar moves back into the card.
4. **Ruling: the list is one framed report card "Unit list" (X20, `Section framed`), its head holding the title, then "Add unit" (primary, add icon, code writers) or the read-only hint, then the one help button. The table caption stays "Production units" for screen readers and tests.** — X20; page 33 ruling 5 (the add action sits with the list; one primary in the card); each fact once (the card is no longer a second "Units"). — Cost if wrong: one button's place.
5. **Ruling: one help button on the card (D10), "About this card: Unit list", dialog eyebrow "Configuration", title "About production units": What a unit is (the scope that plans, profiles, periods, events, assets and source mappings refer to; for loss accounting, the unit whose production is accounted, at its site's production day); Columns (Code: unique in the plant, the name rate import files use; Unit of measure: the quantity unit of the unit's production, e.g. t, which profiles, products and output signals should share; Description; Status; with Ask 45.1, Site: sets the unit's time zone and production day start); Active and retired (a retired unit keeps its history and can no longer be chosen for new records; a unit with active assets cannot be retired; restore it on its page); Order and paging (20 per page, by the band's sort); Who changes units (master-data administrators add and change them; plant administrators read them).** — D10; the hidden items above; pla-sme M4 (basis in the help). — Cost if wrong: a long dialog.
6. **Ruling: columns, in today's order: Code (monospace) · Name (the row's link) · Unit of measure ("Not set" when empty) · Description (one line with an ellipsis, the whole text on hover and in the accessible name; "No description" when empty) · Status (only with "Active and retired units") · with Ask 45.1 (a) Site (only when the plant has more than one site; "HDPE plant (default)" for the default site).** — Design system §8 (identifiers monospace), §13 rule 15 (a truncated value exposes the whole); absence words; defect 6. — Cost if wrong: none.
7. **Ruling: below 640 px each unit is one stacked row (`StackedCell`): line 1 the name (strong, the link) and, with "Active and retired units", the status badge; line 2 the code (monospace) · the unit of measure; line 3 the description (two lines at most, the rest on hover); with Ask 45.1 a line "Site: North yard". No sideways scroll at 390.** — X16; defect 5. — Cost if wrong: none.
8. **Ruling: a row (click, Enter, or the name link) opens `/master-data/units/:id?back=<this list's path and query>` (shared `withReturnTo`); the unit page's way back and Cancel return to that address (`useRecordBack` already accepts the list with its query).** — Page 27 ruling 15; pla-sme D2 (drills keep scope); defect 7. — Cost if wrong: one query key.
9. **Ruling: the empty texts read "No units in this plant yet." (active, no search, nothing at all), "No retired units." (retired, no search), "No unit matches the search." (with a search); the title "No units" stays; a failed request keeps its error and Retry, never the empty text; no reset button is added (the band is right above).** — Design system §13 rule 12 (the actual reason); page 33 ruling 11. — Cost if wrong: wording only.
10. **Ruling: the page ends with the foot strip "Next: Assets →" (`/master-data/assets`), for roles that may open the assets list.** — Owner rule (route tabs in work order with the foot strip); the setup guide's order (a unit, then its assets). — Cost if wrong: one strip.
11. **Ruling: no bulk retire, import or export is added; the band adds no filter (no site filter: with Ask 45.1 the column shows the site, and few plants have several).** — Nothing added. — Cost if wrong: none.
12. **Ruling: the refusal (any role without `canManageMasterData`) shows the eyebrow "Configuration" and the title "Production units", no breadcrumb (`MasterDataGate eyebrow`); the words stay; with Ask 45.2 (a) manager approvers no longer reach it from the menu.** — UI review 9.17; page 26 ruling 20. — Cost if wrong: one word.
13. **Ruling: role gates stay: the route `canReachMasterData`, the page `canManageMasterData`, "Add unit" `canWriteCodes`.** — Who may open and change units is an access matter (Ask 45.2 (c) is the access option, not recommended). — Cost if wrong: none.
14. **Ruling: the page adds no header item; the demo plant's 390 shell truncation (33.5) is neither caused nor fixed here.** — Brief. — Cost if wrong: none.
