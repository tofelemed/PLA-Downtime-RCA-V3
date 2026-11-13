# Page 24 — Knowledge base (`/rca-knowledge-base`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP**: the RCA section is outside standing approval D12, so every owner-level choice is an Ask with a Recommended answer (below), and nothing is built until the owner answers. Sample: `sample.html` with `?view=shared` (From other plants), `&plant=demo` (several entries, every lesson status), `&state=nomatch | empty | error`, `&unit=1` (one unit chosen), `&role=operator | viewer`, `&help=entries | shared`, `&w=390` (phone frame), `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md` (assumes every Recommended answer).

Figures. HDPE-TRAIN's one entry is taken from the before captures (`evidence/pages/24-knowledge-base/before/1440-day.png`, admin, and the role captures): "Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)", root cause "The inspection process failed to detect progressive lubrication contamination", Record quality 90 / 100, Published, HDPE Extruder 1, Main drive and gearbox, Helpful 1, closed 2026-10-18. Its lesson status "Not verified" is from the entry page capture (`25-knowledge-entry/before/1440-day.png`). Illustrative and marked in the sample: the demo plant's entries (`&plant=demo`), the lesson of "Plant B" under From other plants (the unit-test fixture), the asset names in the open Asset list. No figure was read from the app or the API for this proposal.

## Shared: what this page takes from earlier pages (not redefined here)

The header (`PageHeader eyebrow`), `PageBand` with `summary` and `second` (pages 13–17), `BandSelect` with `widthClass` (page 10), `ViewRow` (page 4, X15 look), `PageFootStrip`, the framed `Section` with `help` and `titleHidden` (X20, page 10), `CardHelp` (D10, X7), `StatusBadge` and `toneIcon` (one tone map, D17), `DataTable` with a stacked phone layout through `StackedCell` (X16), the short plant date (`formatShortDate`), `ExitGlyph` (X3).

Pieces this page adds for the other RCA pages, said once:

| Piece | File | Used by |
|---|---|---|
| Lesson status tones: Verified practice success, Caution: not effective warning, Not verified neutral | `ux-kit/labels/status-tones.ts` (`RCA_LESSON_STATUS_TONES`) | Knowledge base list, entry (page 25), lessons from other plants |
| Publication tones: Published info, Unpublished neutral | `ux-kit/labels/status-tones.ts` (`KNOWLEDGE_PUBLISH_TONES`) | List and entry |
| One lesson badge (tone, glyph, word) | `rca-knowledge/components/lesson-status-badge.tsx` | List, entry, other plants |

## What is there today (code)

Code:
- `rca-knowledge-page.tsx` (`RcaKnowledgePage`, `KnowledgeScreen`, `ExportButton`): no-plant state, the legacy `?entry=` redirect, header with Export CSV, two `RcaCard`s;
- `components/knowledge-filters-bar.tsx` (`KnowledgeFiltersBar`: Unit, Reason code, State with visible labels; `DebouncedSearchInput` under a fake "Search" label);
- `components/knowledge-table.tsx` (`KnowledgeTable`: `usePagedQuery` 20 per page, hover prefetch, row click, `rowLabel`);
- `components/quality-score.tsx` (`QualityBadge` coloured by score: ≥ 70 primary fill, ≥ 40 secondary, else outline);
- `components/shared-lessons.tsx` (`SharedLessons`, CA9);
- `model/knowledge-filters.ts` (URL ↔ filters ↔ query, role helpers, factor and match labels), `model/knowledge-export.ts` (CSV, 2,000 entries).
- Shared: `rca/components/rca-card.tsx` (`RcaCard` with a `KpiInfo` ⓘ), `pla-analytics/components/filter-classes.ts`, `ux-kit/labels/rca-labels.ts` (`RCA_LESSON_STATUS_LABELS`), `ux-kit/labels/glossary.ts` ("Whole plant").

Server: `v2/rca-knowledge/rca-knowledge-v2.controller.ts`, `rca-knowledge-base/knowledge-v2.service.ts` (keyset on `created_at`, newest first; filters `q` over title, root cause, problem statement and description; `unitId` = the entry's unit; `assetId` = the entry's asset or an asset of a linked event; `reasonCodeId` = a linked event coded with it; `published`; `from` / `to` on `created_at`; `sort=createdAt` for oldest first), `knowledge-details.ts` (names, case, actions, votes in five set-based queries), `domain/rca/knowledge-quality.ts` (the score), `knowledge-shared.service.ts` (lessons of other plants, redacted).

Data: `GET /v2/rca-knowledge?limit=20[&q][&unitId][&reasonCodeId][&published]&cursor=`; `GET /v2/rca-knowledge/shared?limit=25`; the export reads `GET /v2/rca-knowledge?limit=100` page by page up to 2,000 entries; the reason codes from the code library; units from the unit directory.

| Region | Controls and content |
|---|---|
| Header | h1 "Knowledge base". Right: "Export CSV" (outline; "Exporting…" while busy; after a cut export "Exported the first 2,000 entries; narrow the filters for the rest."; an error alert under it). Every role |
| Card "Entries" | ⓘ "Learning from closed investigations of this plant. Entries are written when an investigation closes; a reliability engineer or manager publishes them." |
| Filters (inside the card) | Labelled selects Unit ("All units" + the units), Reason code ("All reason codes" + "CODE · Name"), State ("Published and unpublished" · "Published only" · "Unpublished only"); a "Search" caption over the search field (named "Search knowledge entries", placeholder "Search title, root cause or problem", debounced). URL `q`, `unitId`, `reasonCodeId`, `published` |
| Table "Knowledge entries" | Entry (title; root cause on one clamped line) · Record quality ("90 / 100" badge, coloured by score) · State ("Published" primary fill / "Unpublished" outline) · Unit (name, "Unknown unit", "Whole plant") · Asset (name or "—") · Helpful (count) · Closed (`closedAt ?? createdAt`, "2026-10-18"). Row click or Enter opens the entry ("Open entry <title>"); hover prefetches it. Keyset pager, 20 a page |
| Empty | "No entries" · "No entry matches these filters." · "Clear filters" (also when no filter is set) |
| Card "From other plants" | Collapsible, closed at first; ⓘ "Lessons other plants of your organization shared. Check the fit (process, operating envelope, design) and use your own change control before copying a change." Each lesson in its own bordered box: title, lesson status badge ("Caution: not effective" red, others grey), "Plant B · shared 10 Oct 2026 · failure mode: Seal leak · <equipment category>", "Problem: …", "Root cause: …", recommendations; "Show more"; empty "No other plant of your organization has shared a lesson yet."; error with Retry |
| Foot strip | None |
| States | No plant: "Choose a plant to see its RCA knowledge base."; loading and error per list (error with Retry) |

Seen in the before captures (HDPE-TRAIN, admin):
- 1440 and 1000: the State field shows "Published and…", cut and centred, while Unit and Reason code are left-aligned.
- 390: the table scrolls sideways inside its box; the entry title wraps over five lines and its root cause reads "The…"; the four labelled filters take 230 px before the list.
- reza, farid, leila, sara and neda see the same list as admin.
- omid sees "No access · Your roles in this plant do not include Knowledge base." on the list and on the entry.

By role (code read, checked against the role captures):
- admin (SuperAdmin) and reza (manager_approver): list, both views, export; publish and share on the entry.
- farid (reliability_engineer): list, export; publish on the entry, no share.
- leila (production_engineer), sara (production_accountant), neda (quality_approver): list, export; vote on the entry.
- omid (operator): the menu leaves the page out (`canViewAnalysis`), and the route gate taken from the menu (`withMenuGates`) answers "No access", on the list and on every entry.
- viewer (read-only): list and export; no votes on the entry.
- No money on this page, so `canViewMoney` changes nothing here.

### Items hidden today

- Lesson status, failure mode, "Shared with other plants", the not-helpful count, the problem statement, the source investigation and the actions done: only on the entry page.
- What each filter reads (the entry's own unit; reason code = a linked event coded with it; search = title, root cause, problem statement and description) and what each column means: no help on the page.
- The export's 2,000-entry limit and its UTC dates: said only once an export is cut.
- Filters the server takes but the page does not offer: asset (the entry's or a linked event's), written from–to, oldest first.
- The ⓘ texts of the two cards.
- Other plants' lessons: behind a closed disclosure.
- For operators, the whole page.

### Repetitive text

- Labels over fields whose options already say it: "Unit" over "All units", "Reason code" over "All reason codes", "State" over "Published and unpublished".
- The search is named three times: the "Search" caption, the placeholder and its accessible name.
- The empty state says one fact twice: "No entries" and "No entry matches these filters."

### Defects found while reading

1. The State field's closed value is cut ("Published and…") and centred (before 1440 and 1000).
2. Record quality is painted in the action colour by thresholds set in the browser (70 / 40). It is the only coloured mark in a row, so a completeness score reads as trust (design system §13.1 rule 4; rca-sme invariant 2).
3. "Published" uses the primary (action) fill as a status colour.
4. The lesson status is not in the list. On the entry and the other plants' lessons, "Caution: not effective" is red (`destructive`), an alarm colour for a caution (D17: red for real danger).
5. The filters sit inside the Entries card, yet the "From other plants" card below ignores all four.
6. "No entry matches these filters." and "Clear filters" also show when no filter is set (a plant that has not closed an investigation yet).
7. Dates read "2026-10-18", not the plant short form.
8. Each lesson from another plant is a bordered box inside the card (design system §7: no nested decorative frames).
9. At 390 the table scrolls sideways, and the title and root cause become unreadable.
10. The quality badge's tooltip says "scored by the server" (no "server" on screen).
11. Operators reach entries from the event page's "Similar past investigations" (they see that panel), then hit "No access". See Ask A3.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 3 | Visible labels "Unit", "Reason code", "State" and the "Search" caption | Screen-reader names; the options name the fields (ruling 3) |
| 7 | ⓘ beside "Entries" and "From other plants" | One help button per card, the texts word for word (ruling 7) |
| 7 | Visible card title "Entries" | A screen-reader heading "Knowledge entries"; the views row names the view (ruling 7) |
| 14 | Empty title "No entries" | One sentence per cause (ruling 14) |
| 15 | The bordered box around each lesson from another plant | A divided list (ruling 15) |
| 2 | The closed disclosure "From other plants" | The second view (ruling 2) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 with Export CSV → eyebrow "Asset reliability" + "Knowledge base" (ruling 1) |
| 2 | The two cards | Two stacked cards, the second collapsed → a views row "Entries · From other plants", `?view=shared` (ruling 2) |
| 3 | Filters | Labelled fields inside the card → the band above it: line 1 Search · Unit · Asset, line 2 Reason code · State; one summary button below 640 px (ruling 3) |
| 4 | Asset filter | Not offered → "All assets" after Unit (Ask A2, ruling 4) |
| 5 | Export CSV | Header → the band's far end; its note and error on the band's last line (ruling 5) |
| 6 | State field | Cut, centred value → a fixed width that shows the whole option (ruling 6) |
| 8 | Lesson status | Entry page only → a "Lesson" column with the status badge, and a "Lesson" column in the CSV (Ask A1, ruling 8) |
| 9 | Record quality | Coloured badge → a plain right-aligned figure "90 / 100" (ruling 9) |
| 10 | State badges | Primary fill / outline → status badges: Published info with its glyph, Unpublished neutral (ruling 10) |
| 11 | Closed | "2026-10-18" → "18 Oct 2026", the plant day (ruling 11) |
| 12 | Unit column | Always → left out while the band names one unit (ruling 12) |
| 13 | Phones | Sideways table → stacked rows, every fact kept (ruling 13) |
| 14 | Empty | One text for every cause → "No knowledge entry yet: entries are written when an investigation closes." without filters; "No entry matches these filters." with Clear filters when filtered (ruling 14) |
| 15 | Lessons from other plants | Boxes, red caution, "shared 10 Oct 2026" → a divided list, lesson badges from the shared map, "Shared 10 Oct 2026" (ruling 15) |
| 16 | Foot strip | None → "Next: From other plants →" on Entries (ruling 16) |
| 17 | Operators | "No access" → the page and its entries open, read and vote only (Ask A3, ruling 17) |

## What stays

- Every filter, its options, its URL parameter (`q`, `unitId`, `reasonCodeId`, `published`) and the server query; nothing filtered in the browser; debounced search; Back keeps the filters.
- The list: 20 a page from the server, newest written first, keyset pager, row click and Enter open the entry, the row's name "Open entry <title>", hover prefetch; the columns Entry (with its root cause), Record quality, State, Unit, Asset, Helpful, Closed and their values ("Whole plant", "Unknown unit", "—").
- "Clear filters" on a filtered empty list; loading and error with Retry.
- Export CSV for every role: what it reads (every match, up to 2,000), its columns, ISO / UTC dates, "Exporting…", the cut note, the error.
- From other plants: every field of a lesson, newest first, "Show more", its empty text, read-only.
- The no-plant text, the `?entry=` redirect, the page name "Knowledge base" (menu, h1, tab title).
- Sizes and density (D2-2); no business number in the browser (the score is the server's).
- Test ids the specs read: `rca-knowledge-v2`, `knowledge-filters`, `knowledge-list`, `quality-score`, `shared-lesson`; the field name "Search knowledge entries"; the row name "Open entry <title>".

## Asks for the owner (Recommended answers marked)

- **Ask A1 (owner): Should the list show each entry's lesson status (Verified practice / Caution: not effective / Not verified)?** — Options: (a) a "Lesson" column with the status badge, plus a "Lesson" column in the CSV; (b) the badge inside the Entry cell, under the title; (c) no, it stays on the entry page only (today). — **Recommended: (a).** — Why: a reader choosing a lesson to reuse must see whether its fix was proven before opening it. SME CA9 and rca-sme invariant 2: an unverified lesson is never styled as proven practice. Today the only coloured mark in a row is the completeness score, which reads as trust. The server already sends `lessonStatus` on every row. — Cost if wrong: one column (and one CSV column) to take out again; the CSV is a file, not an API contract.
- **Ask A2 (owner): Should the band offer the asset filter the server already supports (`assetId`: the entry's asset or an asset of an event linked to its investigation)?** — Options: (a) yes, "All assets" after Unit, listing the plant's active assets (those of the chosen unit when one is chosen); (b) not now. — **Recommended: (a).** — Why: "has this equipment failed like this before?" is the knowledge base's first question for a reliability engineer (farid) and for a team starting an investigation. Search finds only words in titles and texts, and many titles name the asset differently or not at all. No backend change. — Cost if wrong: one more band control, removed in one place.
- **Ask A3 (owner): Should operators open the knowledge base?** Today the menu leaves it out for operators and the route answers "No access" (role-omid captures). Yet the event page shows operators "Similar past investigations" with links to entries, which end on that refusal. — Options: (a) open the knowledge base read-only to operators: menu entry, list and entries, with votes as for every member; no publish or share (server rules unchanged); (b) open only the entry page, so the event page's links work, and keep the menu analysis-only; (c) keep it closed, and page 30 shows similar investigations without links for roles that cannot open them. — **Recommended: (a).** — Why: lessons learned are meant for the people who run the equipment (SME CA9: communicate findings to affected personnel; OSHA 1910.119(m) as context). Nothing on either page is money (`canViewMoney` is the operators' gate, DECISIONS 2026-10-19), and the server already lets every member read. Operators already see these lessons' titles on the event page. — Cost if wrong: one menu entry for operators, reversible in one capability. With (c), the event page loses a working link for operators.

## Rulings

1. **Ruling: header = eyebrow "Asset reliability" (the sidebar section) + title "Knowledge base"; no description; Export CSV leaves the header.** — Owner header rule; the PLA and Downtime pages use their section as the eyebrow. The tab title reads "Asset reliability · Knowledge base". — Cost if wrong: one word, if pages 18–23 settle another eyebrow (follow theirs).
2. **Ruling: the two cards become a views row, "Entries · From other plants" (`ViewRow param="view"`, `view=shared` for the second; label "Knowledge base views"). The band shows on Entries only.** — Two distinct questions: what this plant has learned (searchable, filtered, published by its own people), and what other plants shared (read-only, redacted, unfiltered). The band must not offer filters a list ignores (defect 5). Today's closed disclosure is just as hidden as a second view; a view is named on screen and lives in the URL. — Cost if wrong: one more click than an open card; switching back is one component.
3. **Ruling: the band is `PageBand` with a second line. Line 1: Search (`DebouncedSearchInput`, name "Search knowledge entries", placeholder "Search title, root cause or problem", fixed width), Unit (`BandSelect` "All units"), Asset (Ask A2); Export CSV at the far end. Line 2: Reason code ("All reason codes", "CODE · Name"), State ("Published and unpublished" · "Published only" · "Unpublished only"). No visible labels; each field has its accessible name. Below 640 px the band folds into one button that reads the unit and the state, plus the asset, reason code and search text when set ("All units · Published and unpublished"). It opens the sheet with every control and the export.** — Owner band rule (unlabelled fields named by their options, actions at the far end); the PLA and Downtime bands (two lines, X2 phone sheet). Search leads, because finding a lesson by its words is the page's main tool. — Cost if wrong: field order only.
4. **Ruling (follows Ask A2): the Asset select lists the plant's active assets by name (`useAssetOptions`), those of the chosen unit when a unit is chosen. Changing the unit clears an asset that does not belong to it. URL `assetId`.** — Server filter as built (entry asset or linked event asset); the help says so. — Cost if wrong: none beyond Ask A2.
5. **Ruling: Export CSV sits at the band's far end (outline, the export glyph). "Exporting…", the cut note and the error show on the band's last line (`second.note`).** — Owner band rule (actions at the far end); a note under a header button pushed the header's height. — Cost if wrong: none.
6. **Ruling: band selects take fixed widths (`widthClass`) that hold their longest option ("Published and unpublished"), left-aligned like the others.** — Defect 1; page 13 F2 (fixed widths keep one line). — Cost if wrong: none.
7. **Ruling: each view is one framed card (`Section framed`). Its title is for screen readers only ("Knowledge entries", "Lessons from other plants"), because the views row names the view (pages 3, 14, 15). One help button per card ("About this card: Knowledge entries"), titled "About knowledge entries" / "About lessons from other plants". Parts: What it shows (the ⓘ text word for word, then the order and page size) · Columns · Lesson status · Filters · When the list is empty · Export (Entries); What it shows (the ⓘ text word for word) · What is shared · Lesson status (From other plants).** — D10, X7, X20; owner text rule (no explanatory paragraphs on the page). The other RCA pages keep `RcaCard` until their own phase; this page does not change it. — Cost if wrong: long dialogs; nothing else moves.
8. **Ruling (follows Ask A1): a "Lesson" column after Entry shows the lesson badge (tone, glyph, word): Verified practice success, Caution: not effective warning, Not verified neutral. An entry with no status (older rows) shows "Not verified", as the server's sharing rule treats it. The CSV gains "Lesson" after "Root cause".** — Rca-sme page notes 24–25, invariants 1–2 (success only for a recorded verified outcome); design system §4 (success = recorded verified outcome only). — Cost if wrong: see Ask A1.
9. **Ruling: Record quality is a plain right-aligned figure, "90 / 100", tabular, with no tone and no badge. The browser's 70 / 40 colouring goes. The same neutral look applies wherever `QualityBadge` is used: the entry (page 25) and "Similar past investigations" on the event page and New investigation (pages 30 and 20).** — Defect 2; design system §13.1 rules 4 and 6 (a value takes a colour only from a configured threshold; a score is a classification); QA L11 keeps the words "Record quality … / 100". Shared component, changed everywhere, said here. — Cost if wrong: high scores no longer stand out; the column still sorts nothing in the browser.
10. **Ruling: State badges come from one tone map: "Published" info with its glyph (as `RCA_CASE_STATUS_TONES.Published`), "Unpublished" neutral. Neither is green.** — Defect 3; a published "Not verified" lesson must not look proven next to its neutral lesson badge (rca-sme invariant 2); design system §13.1 rule 5 (one status, one word, one colour). — Cost if wrong: a tone change in one map.
11. **Ruling: Closed shows the plant day of `closedAt ?? createdAt` in the short form with the year ("18 Oct 2026", `formatShortDate`). A knowledge base spans years, so the year stays.** — Owner date rule; the time zone is named once in the header. — Cost if wrong: none.
12. **Ruling: the Unit column is left out while the band names one unit (every row is that unit, X6). The Asset column stays under an asset filter, because that filter also matches entries whose linked events carry the asset, so the column can differ by row. Neither drops just because one page of rows happens to agree.** — X6 (constant columns), checked against the filter that makes them constant; a register paged by the server cannot judge constancy from one page. — Cost if wrong: one column shown or hidden.
13. **Ruling: below 640 px each entry stacks (`StackedCell`): line 1 the title (strong) with the lesson badge; line 2 the root cause (muted, wraps); line 3 "Record quality 90 / 100 · Published · Helpful 1"; line 4 "HDPE Extruder 1 · Main drive and gearbox · Closed 18 Oct 2026". The row keeps its click, Enter and name.** — X16; defect 9; every fact of the wide row stays. — Cost if wrong: none.
14. **Ruling: the empty list says its cause once. With no filter set: "No knowledge entry yet: entries are written when an investigation closes." with no button. With a filter set: "No entry matches these filters." and "Clear filters". The title "No entries" goes. A failed request shows its error and Retry, never an empty text.** — Defect 6; design system §9 and §13.2 rule 12; owner text rule (each fact once). — Cost if wrong: one sentence.
15. **Ruling: From other plants lists its lessons as a divided list inside its one card (no inner frames). Each lesson: line 1 the title (strong) and the lesson badge from the shared map (caution is warning, never red); line 2 "Plant B · Shared 10 Oct 2026 · Failure mode: Seal leak · <equipment category>" (muted); then "Problem: …", "Root cause: …" and the recommendations, as today. "Show more" stays.** — Defects 4 and 8; design system §7 (no nested decorative frames); D17. The failure mode stays humanized, because it comes from the other plant's dictionary. — Cost if wrong: none.
16. **Ruling: the foot strip shows "Next: From other plants →" on Entries and nothing on From other plants (the last view; Knowledge base is the last RCA analysis page). It states no summary, because the band already states the filters.** — Owner tabs rule (foot strip in work order); page 17 (no "Next" on the last view). — Cost if wrong: none.
17. **Ruling (follows Ask A3): operators get the menu entry and both routes. On the list they read and export, like every member. On the entry they read and vote. Publish and share stay with the server's role sets.** — Ask A3. — Cost if wrong: see Ask A3.
18. **Ruling: no money is shown on this page, and nothing changes for money roles. Votes stay closed to read-only roles (`isReadOnly`), as today.** — Rca-sme invariant 15; server rule. — Cost if wrong: none.
19. **Ruling: the tooltip "How complete the investigation record is, scored by the server" becomes "How complete the investigation record is, 0–100"; the score's factors live in the entry's Record quality card and its help.** — Defect 10; no "server" on screen. — Cost if wrong: none.
20. **Ruling: a row click carries the list's filters to the entry (navigation state `knowledgeSearch`), so the entry's "Knowledge base ↗" returns to the same filtered list, and its steppers walk that list (page 25, Ask B1).** — Owner rule: Cancel and back keep the navigation context; rca-sme D5. — Cost if wrong: the entry's back link opens the unfiltered list, as today.
21. **Ruling: no date range, sort switch or "not helpful" column is added, though the server takes `from`, `to` and `sort`.** — Nothing added beyond the Asks; the list is newest first and searchable. — Cost if wrong: a reader asks for older entries first; the help says the order.
22. **Ruling: "Unpublished" entries stay visible to every member under the default "Published and unpublished", as today. Their badge and the help say they are not reviewed yet.** — Engineering default of 2026-10-12 ("publish marks reviewed learning, it does not hide drafts"). Hiding drafts would be a capability change, and none is proposed here; the SME check records it for the owner's attention. — Cost if wrong: readers may reuse a draft lesson; its badge says so.
