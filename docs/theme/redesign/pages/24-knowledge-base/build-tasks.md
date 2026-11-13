# Build tasks — page 24 (Knowledge base, `/rca-knowledge-base`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: A1 (a) a "Lesson" column and a CSV "Lesson" column; A2 (a) the asset filter; A3 (a) operators open the knowledge base read-only. Rulings 1–22 apply as written. If the owner picks another option, the tasks marked **[A1]**, **[A2]** or **[A3]** change or drop; nothing else depends on them. SME check: `sme-check.md`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the Asks. No file is deleted.
- No business number in the browser: the score, the lesson status and every count are the server's, formatted only.
- Every request, query key and URL parameter stays (`q`, `unitId`, `reasonCodeId`, `published`); `assetId` and `view` are added **[A2]** / ruling 2.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Committed shared pieces: `PageBand` with `summary` and `second` (pages 13–17), `BandSelect` with `widthClass` (page 10), `ViewRow`, `resolveView`, `nextViewMode` (page 4), `PageFootStrip`, the framed `Section` with `help` and `titleHidden` (X20), `CardHelp` (D10, X7), `StatusBadge` + `toneIcon`, `StackedCell` + `useMediaQuery` (X16), `formatShortDate`, `useAssetOptions` (`features/rca`).
- Page 25 is built with or right after this page. It reuses `LessonStatusBadge`, the two tone maps, the neutral `QualityBadge` and the `knowledgeSearch` navigation state set here.
- Pages 18–23 (drafted in parallel) may change `RcaCard`. This page stops using it (ruling 7), so no conflict. If they settle an eyebrow other than "Asset reliability", take theirs (ruling 1).

## Files to change

| File | Lines now → est. | Change |
|---|---:|---|
| `src/features/rca-knowledge/rca-knowledge-page.tsx` | 88 → ~85 | `Page width="wide"`; `PageHeader eyebrow="Asset reliability" title="Knowledge base"` with no actions (ruling 1); `ViewRow param="view" options={KNOWLEDGE_VIEWS} label="Knowledge base views"` (ruling 2); on Entries `KnowledgeBand` + the entries card + `PageFootStrip next={{ to: view=shared, label: 'From other plants' }}` (ruling 16); on `view=shared` the shared card only. `ExportButton` moves out. The legacy `?entry=` redirect and the no-plant `DataState` stay |
| `src/features/rca-knowledge/components/knowledge-filters-bar.tsx` | 79 → ~110 | Becomes `KnowledgeBand` (same file; test id `knowledge-filters` on the band): `PageBand label="Knowledge base filters" summary={bandSummary(…)} end={<KnowledgeExport …/>} second={{ label: 'Filters', summary, content: reason + state, note: export note / error }}`. Line 1: `DebouncedSearchInput` (`label="Search knowledge entries"`, placeholder kept, fixed width), `BandSelect id="knowledge-unit" label="Unit"`, `BandSelect id="knowledge-asset" label="Asset"` **[A2]**. Line 2: `BandSelect id="knowledge-reason" label="Reason code"`, `BandSelect id="knowledge-published" label="State"`, each with a `widthClass` holding its longest option (rulings 3, 4, 6). The shadcn `Select`s, the visible labels and the fake "Search" caption go |
| `src/features/rca-knowledge/components/knowledge-export.tsx` (new) | — → ~50 | `useKnowledgeExport(filters)` → `{ run, busy, note, error }` and `KnowledgeExport` (outline button, export glyph, "Exporting…"). The note and error render through the band's `second.note` (ruling 5). Logic moved word for word from `ExportButton` |
| `src/features/rca-knowledge/model/knowledge-filters.ts` | 83 → ~120 | `assetId` in `KnowledgeFilterState`, `EMPTY_FILTERS`, `toKnowledgeQuery`, `filtersFromParams`, `paramsFromFilters` **[A2]**; `withUnit(state, unitId, assetUnitOf)` clears an asset outside the new unit (ruling 4); `hasAnyFilter(state)`; `bandSummary(state, names)` → "All units · Published and unpublished", plus the asset, reason code and `“text”` when set (ruling 3); `KNOWLEDGE_VIEWS` = Entries (`entries`) · From other plants (`shared`) (ruling 2). Role helpers and label maps unchanged |
| `src/features/rca-knowledge/components/knowledge-table.tsx` | 77 → ~75 | Columns from `knowledge-columns.tsx`; `wide = useMediaQuery('(min-width: 640px)', true)` picks wide or stacked (ruling 13); `empty` from `emptyOf(filters, clear)` (ruling 14); `onRowClick` navigates with `state: { knowledgeSearch: location.search }` (ruling 20). Paging, prefetch, `rowLabel`, caption and test id unchanged |
| `src/features/rca-knowledge/components/knowledge-columns.tsx` (new) | — → ~110 | `wideColumns({ date, prefetch, showUnit })`: Entry (title, root cause clamped with its full text in `title`), Lesson (`LessonStatusBadge`) **[A1]**, Record quality (`QualityScore`, right), State (`PublicationBadge`), Unit (only when `showUnit`, ruling 12), Asset, Helpful (right), Closed (`formatShortDate` of the plant day of `closedAt ?? createdAt`, ruling 11). `stackedColumns(…)`: one `StackedCell` (`testId="knowledge-stacked"`) with the four lines of ruling 13 |
| `src/features/rca-knowledge/components/lesson-status-badge.tsx` (new) | — → ~30 | `LessonStatusBadge({ status })`: `StatusBadge tone={toneOf(RCA_LESSON_STATUS_TONES, s)} icon={toneIcon(tone)}` with `RCA_LESSON_STATUS_LABELS`; `null` reads as `unverified` (ruling 8); `data-testid="knowledge-lesson-status"` kept. `PublicationBadge({ published })` with `KNOWLEDGE_PUBLISH_TONES` (ruling 10) |
| `src/features/rca-knowledge/components/quality-score.tsx` | 32 → ~40 | `QualityBadge` becomes a neutral `StatusBadge tone="neutral"` reading "Record quality 90 / 100"; its tooltip reads "How complete the investigation record is, 0–100" (rulings 9, 19). New `QualityScore({ score })`: plain tabular "90 / 100" (`data-testid="quality-score"`) for the table. `QualityBreakdown` is reshaped on page 25 |
| `src/features/rca-knowledge/components/shared-lessons.tsx` | 61 → ~70 | A divided `<ul>` (`divide-y`, no `rounded border` per item); line 1 title + `LessonStatusBadge`; line 2 "Plant B · Shared 10 Oct 2026 · Failure mode: Seal leak · <category>" with `formatShortDate`; Problem, Root cause and recommendations as today; "Show more" kept (ruling 15) |
| `src/features/rca-knowledge/components/knowledge-cards.tsx` (new) | — → ~45 | `EntriesCard` = `Section framed titleHidden title="Knowledge entries" help={entriesHelp()}`; `SharedCard` = `Section framed titleHidden title="Lessons from other plants" help={sharedHelp()}` (ruling 7). Keeps the page file small |
| `src/features/rca-knowledge/model/knowledge-help.ts` (new) | — → ~110 | `entriesHelp()` and `sharedHelp()` → `CardHelpContent` with `title` "About knowledge entries" / "About lessons from other plants", eyebrow "Knowledge base", and the parts of `sample.html`. Both old ⓘ texts appear word for word. No "server", no ids |
| `src/features/rca-knowledge/model/knowledge-export.ts` | 42 → ~45 | CSV header: "Quality" → "Record quality"; a "Lesson" column after "Root cause" from `RCA_LESSON_STATUS_LABELS` (null → "Not verified") **[A1]**. Limit, paging and UTC dates unchanged |
| `src/features/ux-kit/labels/status-tones.ts` | 167 → ~185 | `RCA_LESSON_STATUS_TONES` = `{ verified_practice: 'success', caution: 'warning', unverified: 'neutral' }`; `KNOWLEDGE_PUBLISH_TONES` = `{ published: 'info', unpublished: 'neutral' }` |
| `src/features/auth/navigation-items.ts` | unchanged count | "Knowledge base": `capability: 'canViewAnalysis'` → `'canViewOperations'`, so the menu and both routes (`withMenuGates`) open to operators **[A3]** |

The largest touched file stays under 200 lines. `similar-knowledge-panel.tsx` takes the neutral `QualityBadge` without a code change (shared change, see below).

## Tests to write first

G1 — `src/features/rca-knowledge/page24-knowledge-base.test.tsx` (new; `RcaKnowledgePage` in a `MemoryRouter` with `initialEntries`, fetch stubbed as in `rca-knowledge.test.tsx`; fixtures: the HDPE-TRAIN entry (`lessonStatus: 'unverified'`, `qualityScore: 90`, `isPublished: true`, `closedAt: '2026-10-18T05:30:00Z'`), a `verified_practice` entry, a `caution` entry, an unpublished one with `lessonStatus: null`)
- `header`: one h1 "Knowledge base", the eyebrow "Asset reliability" before it; no "Export CSV" inside the header.
- `views row`: nav "Knowledge base views" with links "Entries" (`aria-current="page"`) and "From other plants" (`view=shared`). On `?view=shared`: `shared-lesson` items, no `knowledge-filters`, no foot strip. On Entries the foot strip link reads "Next: From other plants →".
- `band`: group "Knowledge base filters" holds the searchbox "Search knowledge entries" and comboboxes named Unit, Asset, Reason code and State. No visible text "Unit", "Reason code", "State" or "Search" outside the controls. "Export CSV" is the band's last control on line 1. The State select's value is "Published and unpublished" with no ellipsis class.
- `phone band`: with `matchMedia('(min-width: 640px)')` false, one button reads "All units · Published and unpublished"; with `?q=gearbox&unitId=u1` it reads "HDPE Extruder 1 · Published and unpublished · “gearbox”". The search, the selects and Export CSV sit inside its sheet.
- `asset filter` **[A2]**: choosing "Main drive and gearbox" sends `assetId=a1` and writes `assetId=a1` to the URL; choosing another unit clears an asset of the first unit.
- `one help button per card`: Entries has exactly one `/^About this card: /` button ("About this card: Knowledge entries") and its dialog is titled "About knowledge entries", holding "Learning from closed investigations of this plant. Entries are written when an investigation closes; a reliability engineer or manager publishes them." word for word. The shared view's dialog holds the other ⓘ text word for word. No button named "About Entries".
- `columns`: headers Entry, Lesson, Record quality, State, Unit, Asset, Helpful, Closed in that order. `knowledge-lesson-status` reads "Not verified" (`data-tone="neutral"`), "Verified practice" (`success`), "Caution: not effective" (`warning`; never `danger`), and the `null` row "Not verified". `quality-score` reads "90 / 100" with no `data-tone`. State "Published" has `data-tone="info"`, "Unpublished" `neutral`. Closed reads "18 Oct 2026".
- `unit column`: with `?unitId=u1` there is no "Unit" column header; with `?assetId=a1` the Asset column stays.
- `stacked rows`: below 640 px each row's `knowledge-stacked` holds the title, the lesson word, "Record quality 90 / 100", "Published", "Helpful 1", "HDPE Extruder 1", "Main drive and gearbox" and "Closed 18 Oct 2026". Enter on the row opens the entry.
- `empty by cause`: no filters and no rows → "No knowledge entry yet: entries are written when an investigation closes." and no "Clear filters". `?q=coupling` and no rows → "No entry matches these filters." and "Clear filters", which empties the URL. Neither shows the text "No entries". A 500 → the error with Retry and neither empty text.
- `row carries the filters`: clicking a row with `?published=unpublished` navigates to `/rca-knowledge-base/k1` with `state.knowledgeSearch === '?published=unpublished'`.
- `export`: the CSV's header cells read, in order, Title, Problem, Root cause, Lesson, Recommendations, Unit, Asset, Record quality, Published, Helpful, Not helpful, Closed at (UTC) **[A1]**; the HDPE-TRAIN row's Lesson cell reads "Not verified". The cut note shows inside the band.

G2 — `src/features/rca-knowledge/model/knowledge-filters.test.ts` (new, or extend the `model` block)
- `assetId` round-trips URL ↔ state ↔ query; `all` is left out **[A2]**.
- `bandSummary`: defaults → "All units · Published and unpublished"; every field set → unit, asset, reason "CODE · Name", state words, `“text”`, in that order.
- `hasAnyFilter`: false for `EMPTY_FILTERS`, true for any one field.
- `withUnit`: keeps an asset of the new unit, clears one of another unit.

G3 — `src/features/rca-knowledge/model/knowledge-help.test.ts` (new)
- Parts in order: entries → What it shows, Columns, Lesson status, Filters, When the list is empty, Export; shared → What it shows, What is shared, Lesson status.
- Words: both ⓘ texts verbatim; "Reason code" term contains "links an event coded with that reason"; no "server", "payload" or "slice" anywhere.

G4 — `src/features/ux-kit/labels/labels.test.ts` (extend)
- `RCA_LESSON_STATUS_TONES` covers the three server values and never returns `danger`; `KNOWLEDGE_PUBLISH_TONES.published === 'info'`.

G5 — `src/features/auth/navigation-items.test.ts` (update) **[A3]**
- `'Knowledge base': ALL` (operators listed); `withMenuGates` gives `/rca-knowledge-base/:entryId` the `canViewOperations` gate.

## Existing tests and specs to update

| Test | Change |
|---|---|
| `src/features/rca-knowledge/rca-knowledge.test.tsx` | "cleanup" case: region "Entries" + "About Entries" + "From other plants" disclosure + labels with `h-9` → the band group, "About this card: Knowledge entries", the views row link "From other plants", comboboxes by name. The shared-lessons case opens `?view=shared` instead of clicking the disclosure. The "lists server pages" case is unchanged (`limit=20`, `q`, "Record quality" header, `quality-score` "77 / 100"). The detail cases follow page 25's tasks |
| `src/features/auth/navigation-items.test.ts` | `'Knowledge base': NOT_OPERATOR` → `ALL` **[A3]** |
| `src/features/auth/page-names.test.ts`, `src/features/shell/app-sidebar.test.tsx` | Unchanged; run them (page name and active link) |
| `src/app/routes/route-gates.test.tsx` | Unchanged unless it pins the knowledge gate; run it **[A3]** |
| `e2e/personas/reliability-knowledge-base.spec.ts` | J5b and J5c keep their locators (h1 "Knowledge base", `rca-knowledge-v2`, "Search knowledge entries", rows "Open entry …", `knowledge-filters`). The entry half follows page 25. Fixture world only; not run on the shared plant without the owner's go |
| `e2e/personas/support/viewer-world.ts` | Unchanged (the route list) |

## Shared pieces reused (no copies)

- `PageBand` (`summary`, `second`, `end`), `BandSelect`, `DebouncedSearchInput`, `ViewRow`, `PageFootStrip`, `Section` (`framed`, `titleHidden`, `help`), `CardHelp` / `CardHelpContent`, `StatusBadge`, `toneOf`, `toneIcon`, `DataTable` (`pager` from `usePagedQuery`, `onRowClick`, `rowLabel`), `StackedCell`, `useMediaQuery`, `formatShortDate`, `useRcaFormat`, `useAssetOptions`, `useUnitNames`, `useCodeLibrary`, `RCA_LESSON_STATUS_LABELS`, `GLOSSARY.wholePlant`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `QualityBadge` turns neutral, with the tooltip reworded. This also changes "Similar past investigations" on the event page (page 30) and on New investigation (page 20, drafted in parallel): tell its proposal.
- `RCA_LESSON_STATUS_TONES` and `KNOWLEDGE_PUBLISH_TONES` join the one tone map; "Caution: not effective" is warning wherever it shows.
- The menu's Knowledge base entry opens to operators **[A3]**.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **A lesson status for older rows**: entries written before CA9 carry `lesson_status` NULL; they read "Not verified" on screen (ruling 8). A backfill from the case verdict is a data task.
- **Lesson status after a reopen**: the entry keeps its status until the investigation closes again (closure rewrites it). Showing the reopened state is page 25's investigation badge; no backend change proposed.
- **The default State filter for readers** (drafts visible to every member): engineering default of 2026-10-12, never reviewed by the owner; kept (ruling 22).
- **Date range, oldest-first sort, a not-helpful column**: the server supports the first two; not added (ruling 21).
- **"Similar past investigations" links for roles that cannot open an entry**: needed only if the owner answers Ask A3 with (c); then page 30 shows titles without links (`canReachPath`).
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `.claude/Skills/rca-sme/references/page-checks.md` §24–25 (lesson status in the list, operator access), and a `plans/DECISIONS.md` entry for the owner's answers to A1–A3.
- **Live captures and plant e2e**: screenshots on the :8071 preview with the existing data; no seeding and no full-plant e2e without the owner's go (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `rca-knowledge`, `ux-kit/labels`, `auth` (navigation, page names), `shell` (sidebar), `app/routes` (gates), `event-hub` (the similar panel's host), `rca` (`event-case-section`).
- [ ] Screenshots on the :8071 preview: HDPE-TRAIN (one entry) and the demo plant (Demo Org › HDPE) for several entries and lesson statuses.
  - As admin, reza, omid, sara, leila, farid and neda; a viewer for votes.
  - Both views; a filtered empty and the no-entry text where a plant shows it; the phone sheet.
  - Widths 1440 / 1000 / 768 / 390, day and night; no sideways page scroll.
- [ ] Records:
  - `word-changes.md`:

    | Where | Was | Now |
    |---|---|---|
    | Header | "Knowledge base" with Export CSV | eyebrow "Asset reliability", title "Knowledge base"; Export CSV at the band end |
    | Filters | labels "Unit", "Reason code", "State", "Search" | no visible labels; the options name the fields |
    | Cards | "Entries" ⓘ, "From other plants" ⓘ (collapsed) | views row "Entries · From other plants"; one help button per card ("About knowledge entries", "About lessons from other plants") |
    | List | Record quality badge coloured; "Published" filled; Closed "2026-10-18" | "90 / 100" plain; Published info badge; "18 Oct 2026"; new column "Lesson" |
    | Empty | "No entries" · "No entry matches these filters." | "No knowledge entry yet: entries are written when an investigation closes." or "No entry matches these filters." |
    | Other plants | "shared 10 Oct 2026"; caution red | "Shared 10 Oct 2026"; caution in warning |
    | Quality tooltip | "…, scored by the server" | "How complete the investigation record is, 0–100" |
    | CSV | "Quality" | "Record quality"; new "Lesson" column |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 24.
  - A local commit on `feat/forge-redesign`.
