# Build tasks — page 25 (Knowledge entry, `/rca-knowledge-base/:entryId`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: B1 (a) entry field and ‹ › steppers; B2 (a) who closed, published and shared, and when; B3 (a) the actions count opens the investigation's actions; and page 24's A3 (a) operators open the page. Rulings 1–22 apply as written. If the owner picks another option, the tasks marked **[B1]**, **[B2]**, **[B3]** or **[A3]** change or drop; nothing else depends on them. With B1 (c) the h1 stays the entry title and only the exits move to the band. SME check: `sme-check.md`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the Asks. No file is deleted.
- No business number in the browser: score, factors, lesson status and counts are the server's. The "done of" pair keeps today's one subtraction (ruling 19).
- The entry read, its query key and every command stay as they are (`useRcaKnowledgeEntry`, `useVoteKnowledge`, `usePublishKnowledge`, `useShareKnowledge`; If-Match and Idempotency-Key).
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Page 24** (built first or together): `LessonStatusBadge`, `PublicationBadge`, `RCA_LESSON_STATUS_TONES`, `KNOWLEDGE_PUBLISH_TONES`, the neutral `QualityBadge`, `filtersFromParams` / `toKnowledgeQuery`, and the row click that carries `state.knowledgeSearch`.
- Committed shared pieces: `PageBand`, `ObjectSearchSelect` single mode (page 9), `BandStepper` (`plan-dashboard/components/band-stepper.tsx`, imported, not copied), `ExitGlyph`, `Section framed` with `help` (X20), `CardHelp`, `StatusBadge` + `RCA_CASE_STATUS_TONES` + `statusLabel`, `DisabledReason`, `ReadOnlyHint`, `useUserNames`, `useDocumentTitle`, `formatShortDate`, `useRcaFormat`, `DataTable` (`pager="none"`).
- Page 19 (investigation workspace, drafted in parallel) owns `/rca/:caseId/actions`; this page only links to it **[B3]**.

## Files to change

| File | Lines now → est. | Change |
|---|---:|---|
| `src/features/rca-knowledge/knowledge-entry-page.tsx` | 18 → ~45 | `Page width="wide"`; `PageHeader eyebrow="Asset reliability" title="Knowledge entry" breadcrumbs={false} documentTitle={false}`; `useDocumentTitle(entry ? `${entry.title} · Knowledge entry` : 'Knowledge entry')` (ruling 1); `EntryBand` always rendered, even while loading and on error (ruling 3); then `KnowledgeDetail`. No-plant state and the redirect without an id unchanged |
| `src/features/rca-knowledge/components/entry-band.tsx` (new) | — → ~95 | `PageBand label="Knowledge entry"`: `EntrySelect` + `EntrySteppers` **[B1]**; `end`: "Source investigation" (`Link` to `/rca/<rcaId>`, outline button look, `ExitGlyph`, `title` = the investigation's title) while `rcaId`, and "Knowledge base" (flat, `ExitGlyph`) to `backHref(knowledgeSearch)` (ruling 2) |
| `src/features/rca-knowledge/components/entry-select.tsx` (new) | — → ~70 | `ObjectSearchSelect mode="single" label="Knowledge entry" widthClass="sm:w-[32rem]" selectedLabel={title}`; options from `useEntryOptions` (loaded on first focus or pointer down, like `PlanSelect`); choosing navigates with `state: { knowledgeSearch }`. `EntrySteppers`: two `BandStepper`s with `action: { to, state }`, named "Newer entry: <title>" / "Older entry: <title>", reasons "No newer entry in this list" / "No older entry in this list" (ruling 2) **[B1]** |
| `src/features/rca-knowledge/hooks/use-entry-neighbours.ts` (new) | — → ~60 | Two `useQuery` reads of `GET /v2/rca-knowledge` with the list's filters and `limit=1`: older `to=<createdAt>`; newer `from=<createdAt + 1 ms>&sort=createdAt`. Keys under `v2Keys` (resource `rca-knowledge`), enabled once the entry is known **[B1]** |
| `src/features/rca-knowledge/hooks/use-entry-options.ts` (new) | — → ~40 | One `GET /v2/rca-knowledge?limit=100` with the list's filters, enabled on demand; options `{ value: id, label: "<title> · <closed day>" }` (ruling 2) **[B1]** |
| `src/features/rca-knowledge/model/entry-nav.ts` (new) | — → ~55 | `listFiltersOf(knowledgeSearch)` (through `filtersFromParams` + `toKnowledgeQuery`; anything else ignored), `neighbourQuery(entry, filters, 'newer' \| 'older')`, `entryLink(id, knowledgeSearch)` → `{ to, state }`, `backHref(knowledgeSearch)` → `/rca-knowledge-base<search>` |
| `src/features/rca-knowledge/components/knowledge-detail.tsx` | 108 → ~75 | `KnowledgeDetail`: 404 → "This knowledge entry is not in this plant, or not in your units." with no Retry; other errors → `DataState` with Retry (ruling 3). Body: `div data-testid="knowledge-detail"` as a grid `lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]`, left `LessonCard`, right `PublicationCard`, `QualityCard`, `VotesCard` (ruling 4). The header meta, `Facts`, the source sentence and the `Section`s go (moved) |
| `src/features/rca-knowledge/components/lesson-card.tsx` (new) | — → ~80 | `Section framed title="Lesson" titleAside={<LessonStatusBadge …/>} help={lessonHelp()}`; `EntryFacts`; then the three h3 parts Problem / Root cause / Recommendations with "Not written down." / "None recorded." (ruling 5) |
| `src/features/rca-knowledge/components/entry-facts.tsx` (new) | — → ~100 | A `dl` (`sm:grid-cols-2`): Failure mode (dictionary name, else "No failure mode recorded"), Unit ("Whole plant" / "Unknown unit"), Asset (else "No asset named"), Investigation (`StatusBadge` with `statusLabel` / `RCA_CASE_STATUS_TONES`, else "No longer linked to an investigation"), Closed (`formatShortDate` of the plant day of `closedAt ?? createdAt` + " by <author>" **[B2]**; "Written <day>" only when the plant days differ), Actions ("2 done of 2", "(n cancelled)", a `Link` to `/rca/<rcaId>/actions` **[B3]**; "Not available without the investigation" when unlinked) (rulings 5–9, 14, 18–19) |
| `src/features/rca-knowledge/components/publication-card.tsx` (new) | — → ~95 | `Section framed title="Publication" help={publicationHelp()}`. Row 1: `PublicationBadge` + "18 Oct 2026 by Reza" (`publishedAt`, `publishedBy`) **[B2]** + `PublishControl` (writers). Row 2: "Shared with other plants" (neutral) + `sharedAt` day **[B2]**, or "Not shared with other plants", + `ShareControl` (manager approvers). The hint line of ruling 12 (`ReadOnlyHint` for read-only roles) (rulings 11, 12) |
| `src/features/rca-knowledge/components/knowledge-actions.tsx` | 71 → ~90 | `ShareControl`: on a draft the button stays focusable with `aria-disabled` and `aria-describedby` → `DisabledReason` "Publish the entry first: only published entries can be shared." (was `disabled` + "Publish it first."). `PublishControl`: when shared, Unpublish carries the description "Unpublishing also stops sharing with other plants.". `VoteButtons`: the chosen vote takes the selected look (`variant="outline"` + `bg-surface-selected text-action-primary border-action-primary`), `aria-pressed` kept. Test ids, words, If-Match and errors unchanged (rulings 11, 13) |
| `src/features/rca-knowledge/components/quality-card.tsx` (new) | — → ~45 | `Section framed title="Record quality" titleAside={<QualityScore score />} help={qualityHelp(parts)}`; `QualityBreakdown` always shown (ruling 10) |
| `src/features/rca-knowledge/components/quality-score.tsx` | ~40 (after page 24) → ~55 | `QualityBreakdown` becomes `DataTable caption="Record quality by factor" pager="none" density="compact"` with columns Factor · Points ("30 / 30"), `data-testid="quality-breakdown"` kept, labels from `QUALITY_FACTOR_LABELS` |
| `src/features/rca-knowledge/components/votes-card.tsx` (new) | — → ~30 | `Section framed title="Was this helpful?" help={votesHelp()}` around `VoteButtons`; rendered only when `canVote` (ruling 13) |
| `src/features/rca-knowledge/model/entry-help.ts` (new) | — → ~120 | `lessonHelp()`, `publicationHelp()`, `qualityHelp(parts)` (live sum line "30 + 15 + … = 90" from the server's parts), `votesHelp()`: titles "About the lesson", "About publication", "About record quality", "About helpful votes", eyebrow "Knowledge entry", the parts of `sample.html` (ruling 15). No "server" |
| `src/features/ux-kit/band/object-search-select.tsx` | 140 → ~142 | `fieldWidth(single, widthClass)`: in single mode `widthClass ?? 'w-80'`, still `max-w-full`. The doc comment says the prop also serves single mode. `PlanSelect` and `PeriodSelect` pass nothing (ruling 21) |

All new files are under 150 lines and every touched file stays under 200.

## Tests to write first

G1 — `src/features/rca-knowledge/page25-knowledge-entry.test.tsx` (new; `KnowledgeEntryPage` under `MemoryRouter initialEntries={[{ pathname: '/rca-knowledge-base/k1', state: { knowledgeSearch: '?published=unpublished' } }]}` and a `Routes` element; fetch stubbed as in `rca-knowledge.test.tsx`; fixture = the HDPE-TRAIN entry: `title` "Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)", `lessonStatus: 'unverified'`, `qualityScore: 90` with the eight parts, `isPublished: true`, `shareScope: 'organization'`, `rcaId: 'c1'`, `caseStatus: 'Closed'`, `author: 'u-maryam'`, `publishedBy: 'u-reza'`, `publishedAt` and `closedAt` on 18 Oct in Asia/Tehran, `actionsSummary { actions: 2, done: 2, cancelled: 0 }`, a member directory naming u-maryam "Maryam" and u-reza "Reza")
- `header`: one h1 "Knowledge entry" after the eyebrow "Asset reliability"; no breadcrumb navigation; `document.title` starts with "Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main) · Knowledge entry".
- `band` **[B1]**: group "Knowledge entry" holds the combobox "Knowledge entry" showing the title, then "Newer entry" and "Older entry". With neighbours empty, both have `aria-disabled="true"` and the reasons "No newer entry in this list" / "No older entry in this list". With neighbours, they are named "Newer entry: <title>" and link to `/rca-knowledge-base/<id>`, keeping `state.knowledgeSearch`. The older read carries `to=<createdAt>`, `limit=1`, `published=false`; the newer read carries `from=<createdAt + 1 ms>`, `sort=createdAt`, `limit=1`, `published=false`.
- `exits`: "Source investigation" links to `/rca/c1` and holds the exit glyph; "Knowledge base" links to `/rca-knowledge-base?published=unpublished`. With `rcaId: null` there is no "Source investigation" link.
- `not found`: a 404 shows "This knowledge entry is not in this plant, or not in your units.", no button "Retry", and the band's "Knowledge base" link. A 500 shows Retry.
- `lesson card`: region "Lesson" holds `knowledge-lesson-status` "Not verified" (`data-tone="neutral"`); with `caution` it reads "Caution: not effective" with `data-tone="warning"`. Facts: "Gearbox functional failure", "HDPE Extruder 1", "Main drive and gearbox", the Investigation badge "Closed" (`data-tone="success"`), Closed "18 Oct 2026 by Maryam" **[B2]**, and the Actions link "2 done of 2" → `/rca/c1/actions` **[B3]**. Then Problem, Root cause and Recommendations. No text starts with "Source investigation:". Exactly one `/^About this card: /` button, and its dialog is titled "About the lesson".
- `absence`: `assetName: null, assetId: null` → "No asset named"; `failureMode: null` → "No failure mode recorded"; `rcaId: null` → "No longer linked to an investigation" and "Not available without the investigation" (no "0 done of 0"); `problemStatement` and `description` null → "Not written down.".
- `written another day`: `createdAt` on 17 Oct and `closedAt` on 18 Oct → "Written 17 Oct 2026" also shows; on the same day it does not.
- `record quality`: region "Record quality" shows "90 / 100" with no `data-tone`. `quality-breakdown` is visible without a click, with 8 rows from "Root cause written · 30 / 30" to "Helpful votes · 10 / 10". No button named "Quality". The dialog "About record quality" contains "done actions alone earn nothing" and "30 + 15 + 10 + 10 + 0 + 10 + 5 + 10 = 90", and never "server".
- `publication`: region "Publication" holds "Published" (`data-tone="info"`) and "18 Oct 2026 by Reza" **[B2]**. `knowledge-publish` "Unpublish" is described by "Unpublishing also stops sharing with other plants.". For a draft as `manager_approver`: "Publish" in the primary look, `knowledge-share` with `aria-disabled="true"`, described by "Publish the entry first: only published entries can be shared.", and a click sends nothing. Publish still sends If-Match `"3"`; share sends If-Match and an Idempotency-Key.
- `hints`: `actAs('production_engineer')` → no `knowledge-publish`, and the line "Reliability engineers and manager approvers publish entries; manager approvers share them with other plants.". `actAs('reliability_engineer')` → `knowledge-publish`, no `knowledge-share`, and "Manager approvers share entries with other plants.". `actAs('viewer')` → `read-only-hint`, no region "Was this helpful?". `actAs('operator')` → the vote buttons **[A3]**.
- `votes`: with `myVote: 'helpful'` the Helpful button has `aria-pressed="true"` and the selected classes, not `bg-primary`. A vote sends `{ helpful: true }` with an Idempotency-Key.

G2 — `src/features/rca-knowledge/model/entry-nav.test.ts` (new)
- `listFiltersOf('?published=unpublished&q=gear&unitId=u1')` → `{ published: false, q: 'gear', unitId: 'u1' }`; unknown keys and `all` are dropped; `undefined` → `{}`.
- `neighbourQuery` older → `{ …filters, to: createdAt, limit: 1 }`; newer → `{ …filters, from: createdAt + 1 ms, sort: 'createdAt', limit: 1 }`.
- `backHref(undefined)` → `/rca-knowledge-base`; `entryLink('k2', '?q=x')` → `{ to: '/rca-knowledge-base/k2', state: { knowledgeSearch: '?q=x' } }`.

G3 — `src/features/rca-knowledge/model/entry-help.test.ts` (new)
- Parts in order: lesson → What it shows, Lesson status, Facts; publication → What it shows, States, Who does what; quality → What it shows, How the figures fit together, Factors; votes → What it shows, Where the votes go.
- Words: "Done actions are not proof that the fix worked"; "unpublishing also stops sharing"; the eight factor rules with their points; no "server", "payload", "slice".

G4 — `src/features/ux-kit/band/object-search-select.test.tsx` (extend)
- Single mode with `widthClass="sm:w-[32rem]"` puts that class on the field and keeps `max-w-full`; without it the field keeps `w-80`. The plan selector's field is unchanged.

## Existing tests and specs to update

| Test | Change |
|---|---|
| `src/features/rca-knowledge/rca-knowledge.test.tsx` | "shows the server score breakdown…": no click on "Quality"; the breakdown is visible at once; "About Quality" → "About this card: Record quality". "CA9: an unpublished lesson cannot be shared yet": `toBeDisabled()` → `aria-disabled="true"`; "Publish it first." → "Publish the entry first: only published entries can be shared.". "hides publish for an engineer…": also expect the hint lines. Vote, publish (If-Match) and share (If-Match, Idempotency-Key) assertions stay. The similar-panel case is unchanged |
| `e2e/personas/reliability-knowledge-base.spec.ts` (J5b) | `detail.getByRole('heading', { name: caseTitle })` → the combobox "Knowledge entry" shows `caseTitle` (or `expect(page).toHaveTitle(new RegExp(caseTitle))`). Drop the click on "Quality"; `quality-breakdown` is visible. `knowledge-detail`, the `/^Helpful/` button and `knowledge-publish` keep their locators. Fixture world only; not run on the shared plant without the owner's go |
| `src/features/plan-dashboard/components/plan-select.test.tsx` and the period selector's tests (if any pin the field's width) | Unchanged; run them (ruling 21) |
| `src/features/rca-knowledge/rca-knowledge.test.tsx` (similar panel), `src/features/rca/pages/event-case-section` tests | Unchanged; run them (the neutral `QualityBadge` from page 24) |

## Shared pieces reused (no copies)

- `PageHeader`, `PageBand`, `ObjectSearchSelect` (single), `BandStepper`, `ExitGlyph`, `Section` (`framed`, `titleAside`, `help`), `CardHelp`, `StatusBadge`, `toneOf`, `toneIcon`, `statusLabel`, `RCA_CASE_STATUS_TONES`, `DisabledReason`, `ReadOnlyHint`, `DataTable`, `useUserNames`, `useDocumentTitle`, `useFailureModeLabel`, `useRcaFormat`, `formatShortDate`, `GLOSSARY.wholePlant`, `useKnowledgePermissions`.
- From page 24: `LessonStatusBadge`, `PublicationBadge`, `QualityScore`, `filtersFromParams`, `toKnowledgeQuery`.

Shared changes, said once:
- `ObjectSearchSelect`: an opt-in `widthClass` in single mode; the plan and period selectors are unchanged.
- `VoteButtons` and `ShareControl` exist only on this page; no other caller.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Exact neighbours**: the steppers read neighbours by the written time to the millisecond (`from` / `to` are ISO). Two entries written within the same millisecond would skip each other. A neighbour read by id on the server (`before=<id>` / `after=<id>`) would be exact; backend, not needed now **[B1]**.
- **A "counted actions" figure from the server**: the page subtracts cancelled from all actions for "done of" (ruling 19).
- **The investigation → its knowledge entry link**: not built anywhere; page 19's call.
- **Lesson status while an investigation is reopened**: rewritten only at the next closure; the investigation badge shows the live state (ruling 6).
- **The similar-ranking summary in the controller** ("asset 3 + reason 2 + unit 1") disagrees with the view's comment (failure mode 4 + asset 3 + reason 2 + text 1 + unit 1): a doc fix for page 30's phase.
- **Entries beyond the selector's 100**: the list page's search finds them; the field filters only what it loaded.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `.claude/Skills/rca-sme/references/page-checks.md` §24–25, a `plans/DECISIONS.md` entry for the owner's answers to B1–B3.
- **Live captures and plant e2e**: screenshots on the :8071 preview with the existing data; no seeding and no full-plant e2e without the owner's go (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `rca-knowledge`, `ux-kit/band`, `plan-dashboard` (selectors), `rca` (event case section), `event-hub` (similar panel host).
- [ ] Screenshots on the :8071 preview of HDPE-TRAIN's entry (`a4e122c0-43d9-4315-bd0b-c5252af01f10`), and the demo plant for neighbours and a draft.
  - As admin, reza, omid **[A3]**, sara, leila, farid and neda; a viewer.
  - The open entry field, a draft (Publish, disabled Share), the help dialogs.
  - Widths 1440 / 1000 / 768 / 390, day and night; two columns from 1024 px; no sideways page scroll.
- [ ] Records:
  - `word-changes.md`:

    | Where | Was | Now |
    |---|---|---|
    | Header | breadcrumb + "<entry title>" | eyebrow "Asset reliability", title "Knowledge entry"; the title in the band's entry field and the tab |
    | Source | "Source investigation: <title> (Closed)" | band "Source investigation ↗"; fact "Investigation" with a status badge |
    | Facts | "Written 2026-10-18", "Actions: 2 done of 2", "Asset: …" only when named | "Closed 18 Oct 2026 by Maryam", "2 done of 2" (link), "No asset named", "No failure mode recorded", "No longer linked to an investigation" |
    | Quality | "Quality" disclosure with ⓘ "How the server scored the completeness of this investigation record." | card "Record quality 90 / 100", factors listed, help "About record quality" |
    | Share | "Publish it first." | "Publish the entry first: only published entries can be shared." |
    | Unpublish | — | "Unpublishing also stops sharing with other plants." (description) |
    | Hints | — | "Reliability engineers and manager approvers publish entries; manager approvers share them with other plants." / "Manager approvers share entries with other plants." |
    | Not found | generic error + Retry | "This knowledge entry is not in this plant, or not in your units." |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 25.
  - A local commit on `feat/forge-redesign`.
