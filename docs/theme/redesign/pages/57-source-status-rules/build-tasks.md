# Build tasks — page 57 (Source status rules, `/connectivity/source-status`)

**This list assumes the Recommended answer to every Ask** in `what-goes-what-stays.md`:
- Ask 57.1 (a): "Retire…" with a required reason (**backend**: endpoint and an additive migration).
- Ask 57.2 (a): the gates as today.

With those answers, rulings 1–18 and the SME check (`sme-check.md`) are the build.
- If Ask 57.1 is (b), B1 adds a `rejected` state (a migration of the state check) and "Reject…" for source owners only. If it is (c), drop B1, F5 and T1 `retire`, and change page 42's help sentence (F8) to "The author of a draft cannot approve it."
- If Ask 57.2 is (b), add `integration_admin` to `canReviewSourceStatusRules` and to the sidebar capability.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150 lines; functions ≤ 40 lines with ≤ 4 parameters.
- Tokens only.
- Nothing is added or removed beyond the rulings and the answered Asks.
- No business number in the browser; no clock comparison in the browser (states from `state`, `inForce`, `effectiveTo`).
- The list request and its query key, the create body (declared fields only) and the idempotency keys stay as they are.
- Run Vitest from `D:/` (uppercase), by folder.

## Depends on

- Page 56's C1 (`IntegrationCard` renders `Section framed` + `help`) and its eyebrow, gate eyebrow and route gate changes (C32).
- Page 38's `budgetStateOf` / `BUDGET_STATE_TONES`, generalised in F1 and shared with page 58.
- Shared pieces: `ApproveButton` + `approvalAccess`, `ReasonConfirm`, `StatusBadge` + `toneIcon`, `FormPart`, `PlantDateTimeField`, `useUnsavedChangesGuard`, `DisabledReason`, `useHighlightTarget`, `SelfDecisionBadge`, `EffectiveFromText`.

## Backend (B, with Ask 57.1 (a))

| # | File | Change |
|---|---|---|
| B1 | `server/pro-act-backend/src/database/migrations/<ts>-SourceStatusMappingRetire.ts` (new) | Additive nullable columns `retired_by uuid`, `retired_at timestamptz`, `retirement_reason text` on `source_status_mappings`; `down` drops them (conventions in `src/database/MIGRATIONS.md`) |
| B2 | `periods/entities/source-status-mapping.entity.ts`, `periods/source-status-mappings.service.ts` | `retire(ctx, id, reason)`: only a `draft` (409 `NOT_DRAFT` otherwise); the author or a source owner (403 `ROLE` otherwise; SuperAdmin allowed); sets `retired`, who, when and the reason in one transaction; audited by the global interceptor |
| B3 | `v2/close/source-status-mappings-v2.controller.ts` | `POST :id/retire` (`@Idempotent()`, `@Roles(...STATUS_MAPPING_AUTHORS, ...SOURCE_OWNERS)`, body `{ reason }` with `@IsNotEmpty() @MaxLength(1000)`); the view gains `retiredBy`, `retiredByName`, `retiredAt`, `retirementReason` |
| B4 | `v2/approvals/approval-workflows.ts` | A retired draft leaves the inbox (its query already selects `state = 'draft'`; verify with a spec) |
| B5 | OpenAPI | `npm run openapi:v2:update` → `openapi/v2.json`; `src/api/v2/schema.d.ts` regenerated |
| B6 | Jest | `source-status-mappings.service.spec.ts`: retire by the author, by another source owner, refused for a non-draft and for a reader; an integration spec on the throwaway test database (`npm run test:int`) |

## Files to change (frontend)

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| F1 | `src/features/ux-kit/labels/approval-version-state.ts` (new) | — → ~35 | `approvalVersionStateOf({ state, inForce, effectiveTo })` → `waiting` / `in_force` / `approved_future` / `ended` / `rejected` / `retired` (draft and proposed both read `waiting`); `APPROVAL_VERSION_TONES` (waiting info, in force success, approved future info, ended neutral, rejected neutral, retired unknown). Page 38's `budgetStateOf` calls it and keeps its own labels (no visible change there) |
| F2 | `src/features/measurement-uncertainty/model/budget-state.ts` | 23 → ~15 | Delegates to F1 (shared, said once; page 38's tests must stay green) |
| F3 | `status-mappings/status-mappings-page.tsx` | 99 → ~85 | `PageHeader eyebrow="Integration" title="Source status rules"` (no back, ⓘ or action); one `IntegrationCard` "Source status rules" with "New source" (primary, writers) and `help`; the empty state inside it; sources as parts (F4); the draft dialog with the guard |
| F4 | `status-mappings/source-part.tsx` (new) | — → ~45 | h3 with the source's title (`import` → "API and file imports (import)"), "New version" (outline, writers) at its right, the versions divided by rules (rulings 3, 6) |
| F5 | `status-mappings/mapping-version-card.tsx` | 72 → ~95 | No frame of its own; head "Version n" + one state `StatusBadge` (F1; `mapping-in-force` kept on the in-force badge); interval "From … · no end"; facts "Released: …" / "Not released: …" (mono statuses, "None"); decision line with the short date; `ApproveButton` + `approvalAccess` with the reason "You authored this: another approver must approve it (separation of duties)."; "Retire…" via `ReasonConfirm` (author or source owner, drafts); the retired line; highlight when the address names it (rulings 7–10, 15). Shared with page 42's inline decision |
| F6 | `status-mappings/mapping-draft-form.tsx` | 88 → ~110 | `FormPart`s Source · When it applies · Statuses · Notes; 40 px inputs; `PlantDateTimeField` for Effective from; the switch for Released; "Remove" disabled on the last row with "A version needs at least one status."; reports `dirty` to the page for the guard; the hint without backticks (ruling 11) |
| F7 | `src/api/v2/queries/status-mappings.ts`, `src/api/v2/types/status-mappings.ts` | 45 / ~45 → ~60 / ~52 | `useRetireStatusMapping()` (`POST /source-status-mappings/:id/retire`, idempotency key, entity change `source_status_mapping`); the view's retired fields |
| F8 | `src/features/approvals/model/detail-help.ts` | 1 line | With (a) unchanged ("may retire it" becomes true); with (c) the sentence of ruling 16 |
| F9 | `src/app/routes/integration.tsx` | — | `gateEyebrow: 'Integration'` (shared with page 56's C32) |

Every touched component stays under 150 lines.

## Tests to write first

T1 — `src/features/integration-console/status-mappings/page57-status-rules.test.tsx` (new; set up like `status-mappings-page.test.tsx`: `actAs`, stubbed fetch; fixtures `lims` v1 approved in force, v2 draft by `author-1`, `import` v1 approved ended at `2026-10-01T00:00:00Z` and `import` v2 in force)
- `header`: the eyebrow "Integration" and the h1 "Source status rules"; no link "Connectivity"; no button "New source" outside the card; exactly one `/^About this card: /` button.
- `one card`: one region "Source status rules" holding two h3 parts, "API and file imports (import)" and "lims", in the server's order; no element with the old per-source card test id in its own `section`.
- `states`: lims v1 shows one badge "In force" (success, glyph, `data-testid="mapping-in-force"`); v2 "Waiting for the source owner" (info); import v1 "Ended" (neutral); no version shows both "Approved" and "In force".
- `rules facts`: lims v1 reads "Released: AUTHORIZED" and "Not released: COMPLETED"; no "→".
- `dates`: "From 1 Jan 03:30" (current plant year, Asia/Tehran fixture) · "no end"; the decision line "· 2 Jan 03:30".
- `approve and its reason`: as `production_accountant` (another user), "Approve version 2" is enabled and posts to `/approve`. As the author, it is disabled and described by "You authored this: another approver must approve it (separation of duties).". As SuperAdmin author, it is enabled.
- `retire`: as the author, "Retire…" opens a dialog titled "Retire version 2 of lims?" whose confirm stays disabled until a reason is typed, then posts `{ reason }` to `/retire` with an `Idempotency-Key`. A retired fixture reads "Retired" (unknown) and "Retired by … · 14 Nov 10:20: <reason>". A reader without the roles sees no "Retire…".
- `highlight`: with `#status-mapping-m2` the v2 block carries the highlight attribute and is announced.
- `empty`: no items → "No source status rules yet" / "Without an approved version a source releases nothing." inside the card, with "New source" in its head for a writer.
- `draft form`: "New source" opens the dialog with parts Source · When it applies · Statuses · Notes; the inputs are 40 px; "Remove" on the only row is disabled with its reason; a typed status, then Cancel, opens the unsaved-changes confirmation; the create body is unchanged (`sourceSystem`, `effectiveFrom`, `statuses`, optional `notes`).
- `phone`: with `(min-width: 640px)` false, the facts are one column and nothing is wider than the viewport.

T2 — `src/features/ux-kit/labels/approval-version-state.test.ts` (new)
- The table of inputs → states (draft, proposed, approved in force, approved future, approved ended, rejected, retired) and their tones.

T3 — `src/features/measurement-uncertainty/model/budget-state.test.ts` (existing): unchanged expectations, run it.

T4 — `src/app/routes/route-gates.test.tsx` (extend)
- reza at `/connectivity/source-status` gets the gate with the eyebrow "Integration", one heading "Source status rules", no breadcrumb.

## Existing tests and e2e specs to update

| Test | Change |
|---|---|
| `status-mappings/status-mappings-page.test.tsx` | "shows the versions … which one is in force" → one badge per version; "the author of a draft cannot approve it" → the disabled button and its reason instead of the sentence; "cleanup: … behind ⓘ; each source is a card" → one card, sources as parts, help button; "New source opens a dialog …" → the parts and 40 px fields; "no source yet is a centred empty state" → the empty state inside the card |
| `status-mappings/status-mapping-form.test.ts` | Unchanged; run it |
| `src/features/approvals/inline/*.test.tsx` that render `SourceStatusDecision` | The version block's new head and the approve reason |
| `src/features/approvals/model/detail-help.test.ts` (if present) | Unchanged with (a) |
| `e2e/personas/hdpe-governance.spec.ts`, `hdpe-operational-governance.spec.ts`, `hdpe-settings-operations.spec.ts` | Any assertion on the back link or on "Draft — waiting for the source owner". Run only with the owner's go on the shared plant |

## Shared pieces reused (no copies)

`IntegrationCard` (page 56 C1), `ApproveButton`, `approvalAccess`, `ReasonConfirm`, `StatusBadge`, `toneIcon`, `SelfDecisionBadge`, `EffectiveFromText`, `PlantDateTimeField`, `FormPart`, `AddDialog`, `useUnsavedChangesGuard`, `DisabledReason`, `useHighlightTarget`, `ConsoleRefusal`.

Shared changes, said once:
- F1 / F2: page 38's state helper is shared; page 38 shows no change.
- F5: `MappingVersionCard` is also page 42's inline decision of source status rules.
- F8: page 42's help sentence (only with Ask 57.1 (c)).

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **B1–B6** are inside Ask 57.1 (a); nothing else on the server changes.
- **A "What changes" view of a draft against the version in force**: it exists on the approvals page (page 42) and is not added here.
- **Replacing the seeded `import` version** on a plant: data for the source owner, not a build task.
- **A pick list of known source systems** instead of free text: not proposed (no server list exists).
- **Records** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order-rest.md` tick.
- **Live captures**: HDPE-TRAIN has no rule; the populated states are shown by tests. Creating a version on a plant needs the owner's go for test data.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `integration-console/status-mappings`, `ux-kit/labels`, `measurement-uncertainty/model`, `approvals/inline`, `app/routes`. Backend Jest and `npm run test:int` (throwaway database) for B1–B6.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN:
  - admin at 1440 / 1000 / 390, day and night (the empty card);
  - sara at 1440;
  - reza, leila, farid, neda and omid at 1440 (the refusal with the eyebrow);
  - the draft dialog and the help dialog.
- [ ] No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "‹ Connectivity", "Source status rules" ⓘ, "New source" | eyebrow "Integration", title; "New source" in the card head |
  | State | "Draft — waiting for the source owner" + "In force" | one badge: "Waiting for the source owner" / "In force" / "Approved, not yet in force" / "Ended" / "Retired" |
  | Rules | "AUTHORIZED → released" | "Released: AUTHORIZED" |
  | Source title | "import (API and file imports)" | "API and file imports (import)" |
  | Author's draft | "You drafted this version; another source owner approves it." | "Approve version 2" disabled, "You authored this: another approver must approve it (separation of duties)." beside it |
  | Draft | — | "Retire…" (Ask 57.1) |

- [ ] A `changes-tracker.md` entry (backend: endpoint, migration, OpenAPI); a local commit on `feat/forge-redesign`.
