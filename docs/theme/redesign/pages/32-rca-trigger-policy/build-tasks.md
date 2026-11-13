# Build tasks — page 32 (RCA trigger policy, `/events/rca-triggers`)

**This list assumes the Recommended answer to every Ask** in `what-goes-what-stays.md`:
- Ask 1 (b): the Event Hub's link for every role;
- Ask 2 (a): the 5-Why minimum, the zero-repeat classes and the FMEA priority rules shown;
- Ask 3 (a): a history row opens its version in full;
- Ask 4 (a): method groups picked by name.

With those answers, rulings 1–20 and the SME check (`sme-check.md`) are the build; ruling 21 is a cross-page flag. If an Ask is answered otherwise:
- Ask 1 (a) adds the "RCA policy v<n>" link to the recommendation line on pages 18 and 30 (`recommendationText`, `event-rca-panel.tsx`, `recommended-tab.tsx`), opening `?view=history&version=<n>`; (c) drops F12.
- Ask 2 (b) drops the priority table from F3 / F4; (c) drops all three values.
- Ask 3 (b) drops F6's row selection and the `version` parameter.
- Ask 4 (b) keeps the textareas, and F8 / F9 move the key list into F10's help as a table.

Build after page 29 (its band carries the Event Hub link, F12) and in the same branch as page 21's help words if ruling 21's flag is taken.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150 lines; functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only.
- Nothing is added or removed beyond the rulings and the answered Asks. No file is deleted.
- These stay as they are: the requests, the payload (`RcaPolicyInput`, exact DTO fields), the idempotency key, the carried consequence markers and FMEA priority rules, the role rule (`canManageRcaPolicies`) and every check and its words.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Shared pieces reused (no copies)

- Page and band: `PageHeader` (`eyebrow`, `breadcrumbs={false}`), `PageBand` (`summary`), `ObjectSearchSelect` or `BandSelect` with `widthClass`, `ExitGlyph`, `ViewRow` (`param="view"`), `PageFootStrip`.
- Cards and forms: `Section framed` + `help` + `titleAside` + `description` + `titleHidden` (X20), `CardHelp`, `FormPart`, `FORM_SELECT_CLASS`, `FormField`.
- Tables and states: `DataTable` + `StackedCell`, `DataState`, `DisabledReason`, `ReadOnlyHint`, `RcaErrorAlert`.
- Leaving: `useUnsavedChangesGuard` / `hasUnsavedChanges` (`confirmLeave`).
- Labels and formats: `useUserNames`, `formatShortDateTime`, `effectiveFromText`, `TRIGGER_LABELS` (`features/rca/model/trigger-detail.ts`), `ANALYSIS_METHOD_LABELS`, `RCA_CONSEQUENCE_LABELS`, `useCapabilities` (`canManageRcaPolicies`, `canViewMoney`, `isReadOnly`).

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| F1 | `src/features/event-hub/rca-policy/rca-policy-page.tsx` | 132 → ~95 | `PageHeader eyebrow="Daily operations" title="RCA trigger settings" breadcrumbs={false}`, no description (ruling 1). `PageBand label="RCA trigger scope" summary=<scope name> end=<Event Hub ↗>` with the scope select (ruling 2); changing the scope awaits the form's `confirmLeave()` (ruling 14). `ViewRow param="view"` with the options of F11 (ruling 3). The view switch renders F2, F5 or F6; then `PageFootStrip next` (ruling 3). `CurrentPolicy`, `RuleFact` and `VersionHistory` move out |
| F2 | `src/features/event-hub/rca-policy/rca-policy-in-force.tsx` (new) | — → ~120 | `InForceView({ policy, unitScoped, status })`: the Triggers card (head line "Version 2 · in force since …", or the plant-wide line; the `Plant-wide` neutral badge; the read-only line with `rca-policy-read-only` for non-writers) and the Investigation rules card, each `Section framed` with its help (rulings 4–9, 19). The rows come from F3. The methods table and the priority table are `DataTable`s that stack below 640 px. The saved status line (ruling 15). `PolicyReadout({ policy })` is exported for F6's version view |
| F3 | `src/features/event-hub/rca-policy/rca-policy-text.ts` | 76 → ~150 | `triggerRows(policy, format, { money })` → `{ key, label, value, sub? }[]` with the recommendation names (`TRIGGER_LABELS`) and "Bad-actor trigger" + its sub-line; "Off" for switched-off rules; the money row only with `money` (rulings 5, 6). `ruleRows(policy, format)` → Effectiveness / FMEA / 5-Why / Methods by consequence, with the Ask 2 values (`minLevels`, `zeroRepeatClasses`) (ruling 7). `methodRows(policy)` → class, groups joined "A + (B or C)", team. `priorityRows(policy)` (Ask 2). `triggerText`, `overrideText` and `ruleFacts` stay exported for their callers and tests (`ruleFacts`' labels unchanged). If it passes 150 lines, `rule-rows.ts` takes the rule half |
| F4 | `src/features/event-hub/rca-policy/rca-policy-history.tsx` (new) | — → ~110 | `HistoryView({ unitId, openVersion })`: one titleless `Section framed` with help (ruling 16). The `DataTable` keeps its columns: the Triggers cell lists `triggerRows` as lines (money-gated); From / Until in the short plant form via `effectiveFromText` / `formatShortDateTime`; "In force", "Default", "Built-in default"; an empty Why reads "Not stated"; `StackedCell` below 640 px. Ask 3: a row (`rowLabel` "Open version <n>") sets `&version=<n>`, and the chosen version renders under the table as a card headed "Version 1 · built-in default – 18 Oct 19:48" with `PolicyReadout` (F2) |
| F5 | `src/features/event-hub/rca-policy/rca-policy-form.tsx` | 110 → ~125 | `Section framed titleHidden title="New version" help description=<scope line>` (rulings 8, 10). `FormPart`s Triggers · Critical assets and money limit · (F7's parts) · Why this change. `FORM_SELECT_CLASS`. "Critical asset criticalities" becomes a text input (no `inputMode`) (ruling 11). The bad-actor label and hints of ruling 12. Every field's message from F8 (`FormField error`) (ruling 13). Save disabled with `DisabledReason` "Correct the marked fields first.". `useUnsavedChangesGuard(hasUnsavedChanges(draft+rules, start, [create.isPending, saved]))` exposing `confirmLeave` to F1 (ruling 14). After success, `onSaved(version)`; F1 opens In force with the status (ruling 15). `ProductionFields` / `OverrideFields` move to `rca-policy-trigger-fields.tsx` if the file passes 150 lines |
| F6 | `src/features/event-hub/rca-policy/rca-policy-rules-fields.tsx` | 119 → ~95 | The three framed fieldsets become `FormPart`s with test ids kept. The four team hints become the methods part's hint (ruling 11). `TierFields` uses F7 instead of the textarea. Labels read by tests unchanged |
| F7 | `src/features/event-hub/rca-policy/method-groups-field.tsx` (new) | — → ~90 | Ask 4. `MethodGroupsField({ cls, groups, onChange })`: for each group a row "Group n" of eight toggle buttons (`aria-pressed`, names from `ANALYSIS_METHOD_LABELS`), "Remove group" (disabled with "A class needs at least one group." on its last group, unless the tier is optional); "Add a group". An empty group is dropped on send. The optional Critical tier with no groups and no team keeps "not set — the default applies" |
| F8 | `src/features/event-hub/rca-policy/rca-policy-draft.ts` | 101 → ~135 | `draftErrors(draft)` → per-field messages from the same checks as `inputOf`: "Enter a whole number of minutes, 0 or more"; "Enter a whole number of 1 or more"; "Enter a share above 0, up to 100 %"; "Enter hours above 0 and whole days of 1 or more, or leave both empty"; "Enter a factor above 0, up to 1"; "Choose the money limit's currency". `inputOf` unchanged |
| F9 | `src/features/event-hub/rca-policy/rca-policy-rules-draft.ts` | 171 → ~190 | `methodGroups: Record<ConsequenceClass, AnalysisMethod[][]>` instead of text (Ask 4); `rulesDraftOf` / `rulesInputOf` map it (same request). `rulesErrors(draft)` for the whole-number fields, keeping `percentError`'s words. `ANALYSIS_METHOD_KEYS` / labels stay |
| F10 | `src/features/event-hub/rca-policy/rca-policy-help.ts` (new) | — → ~120 | `triggersHelp(policy)`, `rulesHelp()`, `newVersionHelp(unitScoped)`, `historyHelp()`: eyebrow "Daily operations", titles "About RCA triggers", "About investigation rules", "About a new version", "About version history", the parts of `sample.html` (ruling 17). The bad-actor sentence follows page 21's `TRIGGER` section |
| F11 | `src/features/event-hub/rca-policy/rca-policy-views.ts` (new) | — → ~25 | `policyViews(canWrite)` → `[In force, New version?, Version history]`; `nextOf(view, canWrite)` for the foot strip (ruling 3) |
| F12 | `src/features/event-hub/components/rca-trigger-settings-link.tsx` | 18 → ~18 | Ask 1 (b): shown to every role with `canViewOperations`, same name and target. Page 29 places it at its band's far end (flat, `ExitGlyph`) |

Every touched component stays under 150 lines.

## Tests to write first

**T1 — `src/features/event-hub/rca-policy/page32-rca-trigger-policy.test.tsx`** (new).
- Setup: `RcaPolicyPage` under `/events/rca-triggers`, set up like `event-hub-round3.test.tsx`.
- Fixtures:
  - HDPE-TRAIN version 2: durations 7,200 s; share 0.01; repeat 3 / 30 / `asset_and_mode`; cumulative 28,800 s / 90 days; no cost; criticalities `['critical']` × 0.5; consequence Safety, Critical; effectiveness 90 / 600 / 0.5 / 90 / `['major']` / 0.95; FMEA rpn 100 / 9 with three priority rules; 5-Why 5 / 1 / true; the four tiers as captured; `effectiveFrom` 2026-10-18T16:18Z;
  - version 1, the built-in default (epoch);
  - a demo copy with cost 3000 USD and criticalities `['critical','high']`;
  - personas reza (manager_approver), farid, omid (no money: cost fields absent).

Tests:
- `header and band`:
  - eyebrow "Daily operations", h1 "RCA trigger settings", no breadcrumb, no description text;
  - a group "RCA trigger scope" holding a select named "Applies to" with "Whole plant" first, and a link "Event Hub" to `/events` with `[data-exit-glyph]`;
  - with `matchMedia` false, one summary button "Whole plant".
- `views`:
  - reza → links "In force", "New version", "Version history" (`aria-current` on In force), and the foot strip "Next: New version →";
  - farid → no "New version" link and "Next: Version history →";
  - `?view=new` for farid shows In force.
- `trigger rows`:
  - a card headed "Triggers", with "Version 2 · in force since 18 Oct 19:48" in its head and the button "About this card: Triggers";
  - rows in order: Long unplanned stop "An unplanned stop of 2 h or longer"; Large lost quantity "… from 1.0 % of the unit's daily plan"; Same failure repeating "3 incidents of the same asset and failure mode within 30 days"; Bad-actor trigger "8 h of same-mode unplanned downtime on one asset within 90 days" with "Recommendations name it "Downtime adding up on one asset""; High valued loss "Off"; Safety or critical consequence; Critical assets "… × 0.50"; When a trigger fires "Recommend an investigation";
  - no "no duration trigger"-style words.
- `money gate`: omid on the demo copy → no "High valued loss" row and no "no money limit" text; reza → "Approved value from 3,000.00 USD".
- `investigation rules` (Ask 2):
  - a card "Investigation rules" with Effectiveness containing "Any repeat is not effective for: Major", and 5-Why containing "at least 1";
  - an FMEA priority table with three rows;
  - a methods table whose Significant row reads "Timeline + (Fishbone or Logic tree) + (5-Why or Fault tree)" with team 2;
  - no `five_why` or `logic_tree` anywhere.
- `plant-wide unit`: `?unit=u1` with the plant version returned → the badge "Plant-wide" and "Version 2 of the whole plant · this unit has no own version".
- `read-only line`: farid → `rca-policy-read-only` reads "Manager approvers change these settings."; a read-only role also shows the shared Read-only badge.
- `new version form`:
  - reza at `?view=new` → a framed card named "New version" with the scope line "A version for the whole plant. …";
  - fieldsets Triggers, Critical assets and money limit, Effectiveness, FMEA and 5-Why, Methods per consequence class, Why this change;
  - every `select` has `h-10`; "Critical asset criticalities" has no `inputmode`;
  - the label "Bad-actor trigger: same-mode unplanned downtime (hours)" and the hint "Unplanned downtime of one asset and failure mode, summed back over the window from each stop; empty = off.".
- `field messages`:
  - set "…within (days)" (repeat) to "0" → that input has `aria-invalid="true"`, is described by "Enter a whole number of 1 or more", and "Save as new version" is `aria-disabled` and described by "Correct the marked fields first.";
  - a money limit without currency → "Choose the money limit's currency".
- `method picker` (Ask 4):
  - Significant shows three group rows with "Timeline" pressed in group 1;
  - toggling "FMEA" in group 2 and saving sends `investigation.significant.methodGroups[1]` containing `fmea`;
  - "Add a group" adds an empty row that is not sent;
  - no text input holds method keys.
- `leave guard`: type in "Long unplanned stop (minutes)", then click "Version history" → the shared dialog "Leave this page?"; "Stay on this page" keeps the typing. Changing the band's scope asks the same. No change → no dialog.
- `after save`: a successful POST returning version 3 → the In force view with "Version 3 saved; it applies from now." and the head "Version 3 · in force since …".
- `history` (Ask 3):
  - `?view=history` → a titleless framed card (caption "RCA trigger policy versions");
  - row 2: Triggers cell lines in the In force words, From "18 Oct 19:48", Until "In force", Why "Not stated";
  - row 1: From "Built-in default", Set by "Default";
  - clicking row 1 → URL `version=1` and a card "Version 1 · built-in default – 18 Oct 19:48" with the trigger rows;
  - omid → no money line in any row.
- `phone`: `matchMedia('(min-width: 640px)')` false → the history rows stack (line 1 "Version 2 · in force since 18 Oct 19:48"), the methods table stacks, and the definition rows are one column.

**T2 — `src/features/event-hub/rca-policy/rca-policy-text.test.ts`** (new).
- `triggerRows`:
  - "Off" for duration 0, quantity null, cumulative null, cost null;
  - the money row absent without `money`;
  - the bad-actor sub-line;
  - the critical row with two criticalities.
- `ruleRows` / `methodRows`: groups joined "A + (B or C)", a single-method group without brackets; `priorityRows` in stored order.

**T3 — `src/features/event-hub/rca-policy/rca-policy-draft.test.ts`** (new) and `rca-policy-rules-draft.test.ts` (extend).
- `draftErrors` per field, with the messages above; empty optional pairs are valid.
- `methodGroups` as arrays round-trip to the same request as today (the existing round-trip test keeps passing); an empty group is dropped.

**T4 — `src/features/event-hub/rca-policy/rca-policy-help.test.ts`** (new).
- Titles and eyebrow.
- The bad-actor part contains "cumulative same-mode downtime rule" and "counted back over its window from the stop it fires on" (page 21's words).
- "Open an investigation automatically" → "Draft".
- The new-version help names the carried consequence markers and FMEA priority rules.
- No "server", no method keys.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/event-hub/event-hub-round3.test.tsx` lines 110–116 (L7) | `queryByRole('heading', { name: 'New version' })` → also no link "New version" in the views row; `rca-policy-read-only` kept |
| `src/features/event-hub/components/rca-trigger-settings-link.test.tsx` | Ask 1 (b): shown to an operator too (line 23's "not shown" case becomes a role without `canViewOperations`) |
| `src/features/event-hub/rca-policy/rca-policy-rules-fields.test.tsx` | Labels unchanged. The D-T4 test reads the Critical tier through the picker ("not set — the default applies" kept) |
| `src/features/event-hub/rca-policy/rca-policy-rules-draft.test.ts` | `methodGroups` arrays instead of text in the fixtures; request assertions unchanged |
| `src/features/rca/rca-qa-audit-model.test.ts` lines 151–171 | Unchanged (`ruleFacts` and `percentError` keep their words); run it |
| `e2e/personas/reliability-trigger-policy.spec.ts` | No UI dependence on this page; unchanged. Not run on the shared plant without the owner's go |

## Out of scope: backend, another page or the owner (flagged, not built)

- **A dismissed recommendation still shows "Triggered" on Bad actors** (page 21 review 21.3; DECISIONS 2026-11-13). The bad-actor report's firings ignore the recommendation's state. Backend.
- **Page 21's help words** (ruling 21): "never opens one" and "halved for a critical asset" are right only under today's settings. Page 21's own change, with the owner's go.
- **One name for the bad-actor rule** across recommendations (pages 18, 21, 30): a wording decision, flagged.
- **Consequence markers and FMEA priority rules are not editable** from the screen; they carry over from the version in force (server `policyBody`). A field for them is a new capability.
- **A plant-wide version needs a plant-wide grant**, but the screen cannot tell a unit-scoped manager approver apart; the server answers 403. An API field for the grant scope would let the form say so first.
- **Four-eyes on a policy change:** a new version is in force when its writer saves it, with no second approver. A product rule with an audit effect, flagged.
- **The active "RCA trigger hint" rules** are not listed here; the help names Codes & rules.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, and `plans/DECISIONS.md` (Asks 1–4).
- **Live captures:** saving a version on HDPE-TRAIN changes its triggers. Screenshots of the form's saved state and of a third version need test data on the demo plant after the owner's go (CLAUDE.md, D13).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `event-hub/rca-policy`, `event-hub` (round3, components), `rca` (qa-audit model), `ux-kit` (band, use-unsaved-changes-guard).
- [ ] Screenshots on the :8071 preview:
  - In force: admin at 1440 / 1000 / 390, day and night; reza, farid, leila, sara, neda, omid at 1440;
  - New version and Version history: admin at 1440 / 390;
  - a version opened; field errors; the leave prompt; each help;
  - the demo plant at 1440 / 390, as its manager and as an operator (no money row).
  - No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | breadcrumb, two-sentence description | eyebrow "Daily operations" + "RCA trigger settings" |
  | Scope | "Applies to" label + select | band select named by its options, "Event Hub ↗" |
  | Layout | In force now · New version · collapsed Version history | views In force · New version · Version history + foot strip |
  | Triggers | one run-on sentence | one row per trigger, recommendation names, "Off" |
  | Bad-actor rule | "Bad actor: same-mode downtime (hours)", "Summed small stops of one asset and mode" | "Bad-actor trigger: same-mode unplanned downtime (hours)", "Unplanned downtime of one asset and failure mode, summed back over the window from each stop" |
  | Money | "no money limit" for every role | the row for money roles only |
  | Inherited | "2 (plant-wide; this unit has no own version)" | "Plant-wide" badge, "Version 2 of the whole plant · this unit has no own version" |
  | Rules | run-on sentences; minimum levels, zero-repeat classes and priority rules not shown | rows, a methods table, the three values and the priority table |
  | Methods | typed keys, "Type each method as its key …" | method names picked per group |
  | Validation | two messages; Save disabled silently | a message per field; "Correct the marked fields first." |
  | Saved | "Saved: the new version applies from now." | In force with "Version 3 saved; it applies from now." |
  | History | "2026-10-18 19:48", "—" | "18 Oct 19:48", "Not stated"; a row opens the version |
  | Link | manager approvers only | every role (page 29's band) |

  - A `changes-tracker.md` entry; the `page-order.md` tick for page 32.
  - A local commit on `feat/forge-redesign`.
