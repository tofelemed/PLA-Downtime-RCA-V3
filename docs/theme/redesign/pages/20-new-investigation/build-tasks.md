# Build tasks — page 20 (New investigation, `/rca/new`)

**This list assumes the Recommended answer of every Ask in `what-goes-what-stays.md`:**
- Ask 1: an optional Consequence class on the form.
- Ask 2: Similar past investigations as an open card beside the form.

If the owner answers otherwise, drop the tasks marked with that Ask. Rulings 1–20 apply as written. SME check: `sme-check.md`. Build nothing before the owner's go.

Rules:
- Test first.
- Sizes: files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only.
- Nothing added or removed beyond the rulings and Asks. No file is deleted.
- No business number in the browser: the evidence package, recurrence, approved impact, similar ranking and scores are the server's.
- Kept exactly:
  - the payload (`buildCreateBody`, exact DTO fields; `forbidNonWhitelisted`);
  - the idempotency keys;
  - the query parameters `eventId`, `mode`, `lossLineId`, `unitId`, `title`, `description`;
  - the guard;
  - the writer gate.
- Run Vitest from `D:/` (uppercase), by folder: `src/features/rca`, then `src/features/rca-knowledge`, then `src/features/ux-kit`.
- Tick each task when its tests pass.

## Depends on (built, reuse, never copy)

- `FormPart` (page 11), `FORM_SELECT_CLASS` where a native select is used.
- `Section framed help` (X20).
- `PageBand` (the read-only-field look of pages 11 and 12), `ExitGlyph`.
- `CardHelp`.
- `DisabledReason`.
- `useUnsavedChangesGuard` (follows the held navigation since page 11 fix 11.1).
- `DurationText`.
- `formatShortDateTime` (with year for stored text).
- Page 18's `priorityLabel` and the short RCA dates in `use-rca-format.ts`. Whichever page builds first adds them; never a second copy.
- `linkedEventKind` and `eventNoun` (exist).
- `ConsequenceSelect` (exists, `cases/status-fields.tsx`).

## Files to change

| File | Lines now → est. | Change |
|---|---:|---|
| `src/features/rca/pages/new-case-page.tsx` | 111 → ~95 | `PageHeader eyebrow="Asset reliability" title=… breadcrumbs={false}`, with no description or `back` (ruling 1). `DESCRIPTIONS` move into the help model. `NoAccess` gets `NewCaseExitBand` (ruling 14). `StandaloneCase` renders `Section framed title="Investigation" help={newCaseHelp(path)}`. The primary reads "Creating…" while busy (ruling 7). Cancel calls `leave()` from the new hook (ruling 3) |
| `src/features/rca/pages/use-leave-target.ts` (new) | — → ~30 | `useLeaveTarget(fallback: string)` → `leave()`: `navigate(-1)` when `location.key !== 'default'`, else `navigate(fallback)`. The guard's `confirmLeave` first (ruling 3) |
| `src/features/rca/pages/new-case-exit-band.tsx` (new) | — → ~30 | `PageBand` with only `end`: "Back to the event ↗" / "Back to the stop ↗" (`eventNoun` from the package when loaded, else "event") or "RCA analysis ↗" (`pageNameOf('/rca')`), outlined, with `ExitGlyph` (ruling 14) |
| `src/features/rca/pages/new-case-form.tsx` | 47 → ~75 | `NewCaseFields` becomes parts:<br>- `FormPart title="Problem"`: Title and Problem statement across both columns;<br>- `FormPart title="Scope"`: `UnitSelect` (when not `unitLocked`), `PrioritySelect`, `DateInput` Target close date, **Ask 1:** `ConsequenceSelect id="case-consequence"` (value `form.consequenceClass`);<br>- `FormPart title="Starting point (optional)"`: `TemplateSelect`.<br>Ids, labels, placeholders and the required marker unchanged; `new-case-fields` on the wrapper (ruling 6) |
| `src/features/rca/pages/template-select.tsx` | 54 → ~58 | No active template: the select is `disabled` with `aria-describedby` and `title` "No active template in this plant." (today's hint text, now its reason) (ruling 13). Loading unchanged |
| `src/features/rca/pages/event-case-section.tsx` | 154 → ~120 | Splits into the band, the two-column layout and the form:<br>- `EventBand` (new file below);<br>- `div` grid `xl:grid-cols-[minmax(0,1fr)_24rem]` (1280 px); main `Section framed title="Investigation" help` with `FormPart title="New or existing"` (`ModeChoice`), then `NewCaseFields unitLocked` or `FormPart title="Find the investigation"` (`CaseSearch`), then `FormPart title="Link note (optional)"` with label "Why this link" (`link-reason`);<br>- aside: `EvidenceCard`, then `SimilarCard` (Ask 2) (rulings 4–6).<br>Cancel → `leave()` with the event page as fallback (ruling 3). "Linking…" while busy (ruling 7). `link-rca-form` on the form |
| `src/features/rca/pages/event-band.tsx` (new; replaces the use of `event-header-card.tsx`) | — → ~55 | `PageBand label={`${kind} being investigated`}`:<br>- a read-only field "Stop · 17 Oct 08:00 – 10:45" (`event-header-time`; "– ongoing");<br>- the facts unit · asset ("No asset recorded") · `DurationText` / "Ongoing" (`event-header-card` on the band);<br>- loading: labelled skeleton; error: "Not available" (rulings 2, 8, 19).<br>`event-header-card.tsx` is left with no caller (not deleted: owner's go needed, as page 16's leftovers) |
| `src/features/rca/pages/evidence-card.tsx` (new) | — → ~35 | `Section framed title="Evidence package" help={evidencePackageHelp()}` around today's `DataState` and `EvidenceView`. The section description goes into the help (ruling 10) |
| `src/features/rca/pages/similar-card.tsx` (new) | — → ~25 | **Ask 2:** `Section framed title="Similar past investigations" help={similarHelp()}` (open) around `SimilarKnowledgePanel headingHidden emptyText="No similar past investigation found."` (ruling 11) |
| `src/features/rca-knowledge/similar-knowledge-panel.tsx` | 36 → ~42 | Opt-in `headingHidden` (no h4) and `emptyText` (passed as `DataState detail`). The event page's panel unchanged |
| `src/features/rca/pages/use-event-case-facts.ts` | 33 → ~45 | Adds `kind` (`linkedEventKind(event.physicalType)`) and `noun` (`eventNoun`). `start` and `end` on screen use `shortDateTime`; new `storedStart` and `storedEnd` use `formatShortDateTime(…, true)` for the prefills (rulings 8, 9) |
| `src/features/rca/model/event-case-prefill.ts` | 30 → ~34 | `EventCaseFacts` gains `kind`. `eventCaseTitle` = `[unit, reason ?? kind, storedStart]`. `eventCaseProblem` starts with `${kind} on …` and uses the stored dates (rulings 8, 9) |
| `src/features/rca/link-dialog/case-search.tsx` | 74 → ~100 | A closed row (`status === 'Closed'`) is `aria-disabled`, not selectable, and reads "· Closed — reopen it before linking". Priority via `priorityLabel`. The chosen option is `bg-surface-selected text-action-primary` with a check glyph. A disabled "Same asset" / "Same reason" carries `title` and `aria-describedby` with "This event has no asset." / "This event is not coded." (ruling 12) |
| `src/features/rca/components/evidence-view.tsx` | 55 → ~55 | Trend window via `shortDateTime` (ruling 19). **Shared** with page 19's Links & outcome: say so in the tracker |
| `src/features/rca/model/new-case-help.ts` (new) | — → ~110 | `newCaseHelp(path: 'standalone' \| 'lossLine' \| 'event')`, `evidencePackageHelp()`, `similarHelp()` → `CardHelpContent` with the parts of rulings 5, 10, 11 and `sample.html`. The three `DESCRIPTIONS` and "Linking twice is harmless: an existing link is kept." word for word. Titles in sentence case. No "server" on screen |

Every file stays far under 400 lines; the largest is `event-case-section.tsx` at ~120. Not changed: `rca-form.ts` (the create body already sends `consequenceClass`), `start-rca.ts`, `use-loss-line-follow-up.ts`, `loss-line-follow-up-error.tsx`, `approved-impact.tsx`, `evidence-summary.ts`, `QualityBadge`, `UnitSelect`, `PrioritySelect`, `ConsequenceSelect`.

## Tests to write first

**G1: `src/features/rca/pages/page20-new-investigation.test.tsx`** (new). `NewCasePage` in a `MemoryRouter` with `initialEntries`, set up like `start-rca.test.tsx` / `rca-flows.test.tsx`. Auth through `@/test/acting-user`. `fetch` stubbed per path:
- the evidence package of a downtime event and of a `production_loss` event with no asset or reason;
- `/rcas` search with an open and a `Closed` row, one with `priority: null`;
- similar knowledge with one entry and an empty variant;
- templates empty;
- units.

Cases:
- `header`: eyebrow "Asset reliability"; h1 "New investigation" at `/rca/new`, "Investigate an event" at `/rca/new?eventId=e1`. No breadcrumb nav, no description paragraph, no back link.
- `standalone parts`: fieldsets with legends "Problem", "Scope", "Starting point (optional)", in that order. "Title" is required; Unit, Priority, Target close date and (**Ask 1**) "Consequence class" sit in "Scope", the last defaulting to "Not classified".
- `consequence in the body` (**Ask 1**): choosing "Major" sends `consequenceClass: 'major'` in `POST /v2/rcas`; untouched it sends `null`; no other new key in the body.
- `template without templates`: `case-template` is disabled and described by "No active template in this plant.".
- `busy`: while `POST /v2/rcas` is pending, the button reads "Creating…" and is disabled; with `eventId`, "Linking…".
- `cancel returns to the opener`: entries `['/downtime/causes', '/rca/new?title=X']` → typing, then Cancel → the guard dialog → "Leave" → `/downtime/causes`. Opened directly (`['/rca/new']`) → `/rca`. With `eventId` opened directly → `/events/e1`.
- `event band`:
  - group "Stop being investigated" holds `event-header-time` "Stop · 17 Oct 08:00 – 10:45" and the facts "HDPE Extruder 1 · EXT1-Main" with the duration;
  - no "Reason" term in the band;
  - no element `event-header-card` with a border class inside a section.
- `event kind words`: with the production-loss package:
  - group "Production loss being investigated";
  - the title prefill "HDPE Extruder 1 · Production loss · 29 Oct 2026 00:00";
  - the problem prefill starts "Production loss on HDPE Extruder 1";
  - no text "Stop on".
- `stored dates keep the year`: the prefilled title ends "17 Oct 2026 08:00", while the band reads "17 Oct 08:00".
- `event parts`: legends "New or existing", "Problem", "Scope", "Starting point (optional)", "Link note (optional)"; with `mode=existing`, "New or existing", "Find the investigation", "Link note (optional)". Label "Why this link" (`link-reason`).
- `two columns`: the evidence and similar cards are inside one `aside`-like container after the Investigation card in DOM order. The grid class carries the 1280 px breakpoint (`xl:`).
- `evidence card`: region "Evidence package" with "About this card: Evidence package"; no paragraph "Stored with the link: …" outside the dialog; the dialog contains it word for word. The trend window reads "17 Oct 07:00 – 11:45 (12 signals)".
- `similar card` (**Ask 2**):
  - region "Similar past investigations" is open on load, and the similar request is sent without a click;
  - exactly one heading "Similar past investigations";
  - the empty variant reads "No similar past investigation found.".
- `existing search`:
  - the `Closed` row has `aria-disabled="true"`, contains "reopen it before linking", and clicking it leaves the submit disabled with "Choose the investigation to link to.";
  - the null-priority row reads "Not set" and no row reads "Medium" for it;
  - for the production-loss package, "Same asset" and "Same reason" are disabled and described by "This event has no asset." and "This event is not coded.".
- `no access`: `actAs('production_accountant')` → h1 "New investigation", "Only reliability engineers and manager approvers open investigations.", and a link "RCA analysis" with the exit glyph; with `eventId`, "Back to the event".
- `kept`: the create body equals today's keys; the loss-line follow-up error still shows "Open the investigation" when the link is refused; the guard asks on a typed form.

**G2: model tests** (new or extended)
- `model/event-case-prefill.test.ts` (extend): `eventCaseTitle` and `eventCaseProblem` with `kind` "Stop" and "Production loss", stored dates with year, no reason ("No reason recorded yet.").
- `model/new-case-help.test.ts`: section headings per path, the three sentences verbatim, sentence-case titles, no "server".
- `pages/use-leave-target.test.tsx`: back when `location.key` is not default, fallback otherwise, guard consulted first.
- `rca-knowledge/rca-knowledge.test.tsx` (extend): `headingHidden` removes the h4; `emptyText` shows; the default keeps today's heading.

## Existing tests and e2e specs to update

| File | Why |
|---|---|
| `src/features/rca/start-rca.test.tsx`, `rca-flows.test.tsx`, `rca-ux-flows.test.tsx`, `rca-qa-audit-flows.test.tsx`, `rca-u2b-flows.test.tsx` | Header without description or back link. The event card's texts move into the band ("Stop · …"). The prefill dates gain the short form with year. The "Investigation" section is a framed card with parts. Cancel's target. "Similar past investigations" open (Ask 2) |
| `src/features/rca/rca-workspace-model.test.ts` | Reads `event-case-prefill` outputs: dates and kind |
| `src/features/rca-knowledge/rca-knowledge.test.tsx` | The opt-in props only; default unchanged |
| e2e `personas/reliability-rca-case.spec.ts`, `rca-integration-rca01-03.spec.ts` | Read `evidence-package` ("Approved impact") and `link-rca-submit`. Both stay; run them. The URL `/rca/new?eventId=` is unchanged |
| e2e `personas/reliability-refusals.spec.ts`, `engineer-refusals.spec.ts` | The refusal stays; run them |
| Playwright capture plan for page 20 | Standalone and event mode (downtime and production-loss events, new and existing, ongoing) at 1440, 1000 and 390 in day and night; roles reza, farid, maryam (form), sara, leila, neda, omid (refusal); the three help dialogs; busy, refused and loss-line-failed states. The event mode needs an HDPE-TRAIN or demo-plant event id (read only, no seeding without the owner's go) |

## Backend or data items (out of scope, flagged)

1. **Unit-limited writers and "Whole plant"** (ruling 20): the browser does not know the writer's grants. A read of the caller's whole-plant grant (or a units list that says so) would let the form leave "Whole plant" out. Today the server's 403 `TENANT_SCOPE_REQUIRED` explains it.
2. **Recurrence drill** (ruling 10): an Event Hub filter matching the package's rule (occurrences of stops and failure work orders, by asset or reason, 90 days before) does not exist. Linking the counts would need it.
3. **`QualityBadge` look** (ruling 11): primary fill for a score. It belongs to pages 24–25 (knowledge base), which own the component.
4. **`event-header-card.tsx`** has no caller after the build. Deleting it needs the owner's go (listed for the clean-up after the RCA section).
