# Build tasks — page 58 (Source priority, `/connectivity/source-authority`)

**This list assumes the Recommended answer to every Ask** in `what-goes-what-stays.md`:
- Ask 58.1 (a): show each version's boundary, step-down conditions, cross-boundary adjustments, decision time and the version it was drafted from.
- Ask 58.2 (a): the gates as today.

With those answers, rulings 1–20 and the SME check (`sme-check.md`) are the build. There is no backend change: every fact shown is already in the responses.
- If Ask 58.1 is (b), F4 shows only the decision times; drop T1 `audit facts` except its time assertions. If it is (c), drop F4's added lines.
- If Ask 58.2 is (b), add `integration_admin` to `canReviewSourcePriority` (read and draft) and to the sidebar capability.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150 lines; functions ≤ 40 lines with ≤ 4 parameters.
- Tokens only.
- Nothing is added or removed beyond the rulings and the answered Asks.
- No business number in the browser. States come from the server's `state`, `inForce` and `effectiveTo`. The "not used for this unit" line compares two ids for display only.
- Both requests and their query keys, the draft body (`hierarchyDraftBody` + backdate fields), the decision bodies and the idempotency keys stay as they are.
- Run Vitest from `D:/` (uppercase), by folder.

## Depends on

- Page 56: C1 (`IntegrationCard` → `Section framed` + `help`) and C32 (gate eyebrows).
- Page 57: F1 (`approvalVersionStateOf`, `APPROVAL_VERSION_TONES` in `ux-kit/labels`).
- Page 38: `UnitBand` (moved by F1 below) and its guard pattern.
- Shared: `PageBand`, `ObjectSearchSelect`, `ApproveButton` + `approvalAccess`, `ReasonConfirm`, `EditorSheet`, `FormPart`, `NativeSelect size="form"`, `DisabledReason`, `useUnsavedChangesGuard` / `hasUnsavedChanges`, `useHighlightTarget`, `useLossAccountingMode`, `DurationText`, `ExitGlyph`, `StatusBadge` + `toneIcon`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| F1 | `src/features/measurement-uncertainty/components/unit-band.tsx` → `src/features/ux-kit/band/unit-band.tsx` | 28 → ~38 | Moved; opt-in `label` (band name), `testId`, `end` (band end). Page 38 passes its own band label and test id; no visible change there |
| F2 | `source-authority/source-authority-page.tsx` | 126 → ~110 | `PageHeader eyebrow="Integration" title="Source priority"`; `UnitBand label="Source priority scope" testId="authority-unit" end={SuperAdmin && "Connectivity ↗"}`; the declared note (F6); one `IntegrationCard` "Versions" with "New version" (primary) and `help`; the draft sheet with the guard (F7). `InForce` card and `FilterField` go |
| F3 | `source-authority/applies-to-line.tsx` (new) | — → ~40 | "Applies to <unit>: version n of this unit, since …" or "the plant-wide version n, …", from `useSourceAuthorityInForce`; `authority-in-force`; its own error + Retry |
| F4 | `source-authority/version-card.tsx` | 97 → ~120 (split `PolicySources` and `HierarchyFacts` to F5 if over 150 in a component) | No frame; head: "Version n", scope neutral badge, one state `StatusBadge` (page 57 F1, waiting word "Waiting for production accounting"), interval "From … · no end"; the "Not used for <unit>: this unit has its own version." line (ruling 8); the decision line with `approvedAt` / `rejectedAt` and "from version n" (`basedOnId` → the listed version's number, else left out); backdate; note; highlight by anchor (rulings 7–9, 13) |
| F5 | `source-authority/policy-sources.tsx` (new, from `version-card.tsx`) | — → ~70 | Ranked sources with `SOURCE_CLASS_OPTIONS` labels, mono signal keys, cross-boundary facts (boundary, lag via `DurationText`, stock change, evidence); the "Boundary: … · A lower rank stands in when the better one is …" line from `measurementHierarchy`; primary / fallback with its conditions for a version without a hierarchy (rulings 9, 10) |
| F6 | `source-authority/declared-unit-note.tsx` (new) | — → ~20 | `useLossAccountingMode(unitId).isDeclared` → the info note of ruling 3; nothing otherwise |
| F7 | `source-authority/hierarchy-editor.tsx` | 122 → ~130 | `FormPart`s Applies to · Boundary and step-down · Sources, best first · Commissioning backdate · Notes; conditions as switches; 40 px selects; reports `dirty` (`hasUnsavedChanges`) to the page; "slice boundary" hint → "the boundary the ranked sources stand for" |
| F8 | `source-authority/hierarchy-entry-fields.tsx` | 77 → ~90 | Rank as a titled part without a border; two columns; Move up / Move down / Remove as ghost buttons with `DisabledReason` ("Already first.", "Already last.", "A version needs at least one source."); the cross-boundary fields indented |
| F9 | `src/features/ux-kit/editor-sheet.tsx` | 45 → ~55 | Opt-in `confirmClose?: () => Promise<boolean>`: when given, every close path (Esc, outside click, the close button, `onOpenChange(false)`) awaits it. No other caller passes it |
| F10 | `source-authority/version-actions.tsx` | 42 → ~50 | Approve stays the primary of the block, "Reject…" outline; on the author's own draft both are disabled with `SEPARATION_OF_DUTIES_HINT` visible beside them (`ApproveButton reasonId` + `DisabledReason`, ruling 18); the actions on their own line below 640 px |
| F11 | `src/app/routes/integration.tsx` | — | `gateEyebrow: 'Integration'` (page 56 C32) |

## Tests to write first

T1 — `src/features/integration-console/source-authority/page58-source-priority.test.tsx` (new; set up like `source-authority-page.test.tsx`; fixtures: HDPE-TRAIN's unit version 1 — `mqtt` `EXT1-Throughput` `calibrated_primary`, effective 17 Oct 05:30, `createdBy` mina, `approvedBy` sara, `approvedAt` 18 Oct 16:20, backdate and note; the plant-wide built-in default in force; the fixture's proposed version 2 with two ranks, boundary `reactor_outlet`, conditions `primary_missing`, `primary_stale`, `basedOnId` = version 1; one rejected version with a reason)
- `header and band`: the eyebrow "Integration", the h1 "Source priority", no link "Connectivity" in the header; a group "Source priority scope" holding a combobox named "Unit" (`authority-unit`) reading "HDPE Extruder 1"; for SuperAdmin "Connectivity ↗" at its end; for a production accountant no end link.
- `one card`: exactly one region "Versions" with "New version" (primary) and one `/^About this card: /` button; no heading "In force now"; the first line reads "Applies to HDPE Extruder 1: version 1 of this unit, since 17 Oct 05:30" (`authority-in-force`) and lists no source.
- `states`: version 1 (unit) shows one badge "In force" (success, glyph) and the scope badge "This unit" (neutral). Version 2 shows "Waiting for production accounting" (info). The rejected one shows "Rejected" (neutral) with its reason in the decision line. The plant-wide version shows "In force" and "Not used for HDPE Extruder 1: this unit has its own version.".
- `audit facts` (Ask 58.1): version 2 reads "Boundary: reactor_outlet · A lower rank stands in when the better one is missing or stale", "1. PI counter · FT-101.TOT — Calibrated primary totalizer", "2. PI counter · FT-102.TOT — Redundant measurement" and "· from version 1". Version 1's decision line reads "Drafted by Mina · 18 Oct 15:59 · approved by Sara · 18 Oct 16:20". No "calibrated primary" in lower-case enum form.
- `declared note`: with `useLossAccountingMode` mocked declared, the note under the band reads "Declared unit: period accounting takes the actual the OT system declares. …"; with computed, there is no note.
- `highlight`: with `#source-authority-version-v2` the block is highlighted and announced.
- `decisions unchanged`: as another production accountant, "Approve version 2" posts to `/approve`; "Reject…" needs a reason and posts it; as the author, Approve and Reject… are disabled and described by "You authored this: another approver must approve it (separation of duties)." shown beside them (not only a tooltip).
- `editor`: "New version" opens the sheet with parts Applies to · Boundary and step-down · Sources, best first · Commissioning backdate · Notes; selects are 40 px; on one rank, "Remove" is disabled and described by "A version needs at least one source.", and "Move up" by "Already first."; a typed boundary, then Esc, opens the unsaved-changes confirmation; the draft body equals `hierarchyDraftBody` (unchanged).
- `truncation`: a list response with `nextCursor` shows "The 100 newest versions are listed.".
- `phone`: with `(min-width: 640px)` false, the band does not fold and the actions sit on their own line.

T2 — `src/features/ux-kit/band/unit-band.test.tsx` (new, or extend page 38's tests)
- With `label`, `testId` and `end` the band renders them; page 38's call renders exactly as before (its test ids and band name).

T3 — `src/features/ux-kit/editor-sheet.test.tsx` (extend)
- With `confirmClose` resolving false, Esc and the close button keep the sheet open; resolving true closes it; without the prop, the behaviour is unchanged.

T4 — `src/app/routes/route-gates.test.tsx` (extend)
- leila at `/connectivity/source-authority` gets the gate with the eyebrow "Integration", one heading "Source priority", no breadcrumb. The existing "a production accountant reaches Source priority but not the Connectivity console" stays green.

## Existing tests and e2e specs to update

| Test | Change |
|---|---|
| `source-authority/source-authority-page.test.tsx` | "shows the version in force and the draft …" → the "Applies to" line instead of the "In force now" card; "cleanup: … Unit labelled above an h-9 select; In force now and versions as cards …" → the band's unit search field and one card; "New version opens the editor in a side panel: Applies to focused first …" → unchanged focus, parts added; "Reject… asks for a required reason …" unchanged; "the author sees approval disabled" unchanged |
| `source-authority/hierarchy-form.test.ts` | Unchanged; run it |
| `src/features/measurement-uncertainty/*` (page 38) | `UnitBand` import path; expectations unchanged |
| `src/features/approvals/*` tests that link to `/connectivity/source-authority` | Unchanged (anchor and `unitId` kept); run them |
| `src/features/equipment-setup/*` (setup step "Source priority") | Unchanged; run it |
| `e2e/personas/hdpe-governance.spec.ts`, `hdpe-operational-governance.spec.ts`, `integration-01-access.spec.ts`, `masterdata-4-finance-refusals.spec.ts` | Any assertion on "In force now" or the labelled Unit select. Run only with the owner's go on the shared plant |

## Shared pieces reused (no copies)

`UnitBand` (moved, F1), `PageBand`, `ObjectSearchSelect`, `IntegrationCard` (page 56 C1), `approvalVersionStateOf` (page 57 F1), `StatusBadge`, `toneIcon`, `ApproveButton`, `approvalAccess`, `ReasonConfirm`, `FriendlyErrorAlert`, `EditorSheet` (opt-in F9), `FormPart`, `NativeSelect size="form"`, `DisabledReason`, `CommissioningBackdateFields`, `BackdateOverlapList`, `SelfDecisionBadge`, `EffectiveFromText`, `DurationText`, `ExitGlyph`, `useHighlightTarget`, `useLossAccountingMode`, `useUnsavedChangesGuard`.

Shared changes, said once:
- `UnitBand` moves to `ux-kit/band` with opt-in props (page 38 unchanged on screen).
- `EditorSheet` gains the opt-in `confirmClose`. Its other callers (valuation, profiles and similar) are unchanged until their own phases opt in.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **No backend change.** Every fact of Ask 58.1 is already in `SourceAuthorityVersionView`.
- **Paging past 100 versions**: not added (ruling 14 says so when it applies).
- **A "What changes" comparison of a draft with the version in force**: on the approvals page (page 42), not added here.
- **HDPE-TRAIN's plant-wide default names PI sources on an MQTT plant** (`sme-check.md` data note): a version for the owner to draft and approve, not a build task.
- **DECISIONS 2026-10-15 text on a single-step hierarchy API** disagrees with the code's maker-checker: a records correction for the owner, not built.
- **Records** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order-rest.md` tick.
- **Live captures** of a waiting or rejected version need a draft on a plant: test data needs the owner's go. Tests prove those states.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `integration-console/source-authority`, `ux-kit/band`, `ux-kit` (editor-sheet), `measurement-uncertainty`, `approvals`, `app/routes`.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN:
  - admin at 1440 / 1000 / 390, day and night;
  - sara at 1440;
  - reza, leila, farid, neda and omid at 1440 (the refusal with the eyebrow);
  - the editor sheet and the help dialog.
- [ ] On HDPE-TRAIN, check that the declared note shows for HDPE Extruder 1. On the demo plant, it needs a production accountant or a SuperAdmin login (no shot exists yet).
- [ ] No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "‹ Connectivity", "Source priority" ⓘ, "New version" | eyebrow "Integration", title; "New version" in the card head |
  | Unit | label "Unit" over a select | the band's unit search field |
  | Cards | "In force now" + "Versions of this unit and of the whole plant" | one card "Versions" with "Applies to HDPE Extruder 1: version 1 of this unit, since 17 Oct 05:30" |
  | Badge | solid "In force" beside the scope pill | one "In force" status badge; scope neutral |
  | Plant-wide in force | "In force" | "In force" + "Not used for HDPE Extruder 1: this unit has its own version." |
  | Source class | "(calibrated primary)" | "— Calibrated primary totalizer" |
  | Declared unit | — | "Declared unit: period accounting takes the actual the OT system declares. …" |

- [ ] A `changes-tracker.md` entry; a local commit on `feat/forge-redesign`.
