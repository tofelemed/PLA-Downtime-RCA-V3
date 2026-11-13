# Build tasks — page 31 (Event form, `/events/new` and `/events/:eventId/edit`)

**This list assumes the Recommended answer to every Ask** in `what-goes-what-stays.md`:
- Ask 1 (a): the shared leave prompt, worded for a draft;
- Ask 2 (a): one warning note when an approved or in-review period is listed;
- Ask 3 (a): the verification and validation lines.

With those answers, rulings 1–31 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise:
- Ask 1 (b) drops F22, F23 and the test "leave with edits"; Ask 1 (c) needs a new plan (drafts dropped).
- Ask 2 (b) moves the note's words into the help (F24) and drops the test "approved period note".
- Ask 3 (b) moves the line into the help and drops the test "verification line".

Build after page 30 if possible: the help eyebrow ("Event") and the event page's "Edit" link follow page 30. Page 29 decides the chip word for uncoded and the tonnes decimals (F17 follows it).

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150 lines; functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing is added or removed beyond the rulings and the answered Asks. No file is deleted.
- These stay as they are, and `model/event-form.ts` is not changed:
  - every field id, option value, default and validation message;
  - the payloads (`toCreateBody`, `toPatchBody`: exact DTO fields), the idempotency key, `If-Match`;
  - the draft store (`event-draft.ts`), the gates and the routes.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Shared pieces reused (no copies)

- Page and card: `PageHeader` (`eyebrow`, `breadcrumbs={false}`), `Section framed` + `help` + `titleAside` + `description` (X20), `CardHelp` / `CardHelpContent`, `FormPart`, `FORM_SELECT_CLASS`, `FormField` / `fieldDescribedBy`.
- Fields: `DateTimeInput` (with `error`), `DurationText`, `formatShortDateTime`, `ReasonCodePicker`.
- Messages and states: `StatusBadge` / `toneOf`, `DisabledReason`, `FriendlyErrorAlert` (`context`, `fields`), `ConfirmDialog`, `DataState`, `PeriodLink`, `NoPlanLink`.
- Leaving: `useUnsavedChangesGuard`, `UnsavedChangesDialogHost`, `requestLeave`.
- Data: `useUserNames`, `usePlantFormat`.
- Route: `RouteCapabilityGate` (`gateEyebrow`, `gateBack`).

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| F1 | `src/features/event-hub/event-form-page.tsx` | 131 → ~95 | `PageHeader eyebrow="Daily operations" title={…} breadcrumbs={false}`, no `back` or `description` (ruling 1). `back.to` is still worked out for "Keep draft and close". The body moves to F2 |
| F2 | `src/features/event-hub/components/event-form-card.tsx` (new; from `EventFormBody`) | — → ~130 | `Section framed title="Details" help={eventFormHelp(…)} titleAside={sourceBadge} description={sourceLine}` (rulings 4, 6). Inside: the notices (F3), `EventFormFields`, the Impacted periods part (F16), the refusal `FriendlyErrorAlert context={EVENT_MESSAGES} fields={EVENT_FORM_FIELDS}` (ruling 19), the "nothing to save" note (ruling 20), and the foot: Save (primary, "Saving…"), "Keep draft and close" (outline), "Discard" (`ConfirmDialog`, unchanged words) at the far end (ruling 21). The conflict dialog stays mounted here |
| F3 | `src/features/event-hub/components/event-form-notices.tsx` (new) | — → ~55 | The draft-restored (info), draft-offer (info; `DraftOfferAlert` content moved, test ids kept) and changed-since (warning) lines. Words: "This event changed since you started; saving asks you to review the differences." (ruling 7). `draft-offer-alert.tsx` becomes a re-export of the moved piece, or is left unused (no deletion) |
| F4 | `src/features/event-hub/components/event-form-fields.tsx` | 120 → ~140 | Parts through `FormPart`: Coding · Event (Unit, Type, Asset) · Time · Classification and impact · Origin · Failure detail · quantity / declared · Description (+ Reason for the change on edit). The order rule stays: Coding first for downtime, after the quantity part otherwise (ruling 5). `SELECT_CLASS` → `FORM_SELECT_CLASS` (ruling 11). Schedule class's empty option reads "— from the reason code —", is offered on edit only while `initial.scheduleClass` is empty, and its hint goes (rulings 12, 13). If it passes 150 lines, `ClassificationPart` moves to its own file |
| F5 | `src/features/event-hub/components/interval-fields.tsx` | 121 → ~115 | The Time part's content. "Stored duration: 1 h" / "Stored duration: Ongoing <DurationText>" (`server-duration` test id kept; ruling 9). `SourceInterval` becomes read-only `dl` rows in the short plant form, no border, with the one line of ruling 10 |
| F6 | `src/features/event-hub/components/plant-time-field.tsx` | 43 → ~40 | `error` passed to `DateTimeInput` (danger border, `aria-describedby`); `TimeMessages` and the per-field zone hint go; "Now" rendered at the end of the field's line (flex wrapper, `now-<field>` kept) (ruling 8). The part hint "Plant clock (<zone>)" is set by F4 |
| F7 | `src/features/event-hub/components/source-owned-field.tsx` | 46 → ~52 | The hint drops the field name when one field is owned. "Already overridden · source <source>" when the field is in `overrides.overridden`. "Override…" kept (ruling 6) |
| F8 | `src/features/event-hub/model/source-ownership.ts` + `hooks/use-source-overrides.ts` | 67 / 31 → ~72 / ~34 | `SourceOwnership.overridden: ReadonlySet<string>` from `event.overriddenFields` |
| F9 | `src/features/event-hub/components/source-override-banner.tsx` | 24 → ~30 | Kept as the card head's source: `SourceHead` returns the neutral badge (the source name, R-1) and the line "Changes to source fields are recorded as overrides of the source value."; nothing for a manual event. The "Already overridden" list moves to F7 |
| F10 | `src/features/event-hub/components/impact-fields.tsx` | 52 → ~62 | `FormField` wiring for both fields; `FORM_SELECT_CLASS`. The option "— not stated (counts as stopping the unit) —" is listed first only while `values.impactMode` is empty, and the select shows it instead of "Stops the unit" (ruling 14) |
| F11 | `src/features/event-hub/components/oee-component-field.tsx` | 28 → ~32 | Empty option "— from the reason code —", offered on edit only while the stored value is empty; hint goes; `FORM_SELECT_CLASS` (rulings 12, 13). Takes `initialEmpty` from F4 |
| F12 | `src/features/event-hub/components/origin-fields.tsx` | 53 → ~48 | `FormField` wiring, `FORM_SELECT_CLASS`; the part "Origin" (ruling 15) |
| F13 | `src/features/event-hub/components/failure-fields.tsx` | 103 → ~100 | `FormPart title="Failure detail (maintenance)" hint={equipment class}` instead of the bordered fieldset; `FormField` wiring; `FORM_SELECT_CLASS`. The Ask 3 validation line comes from F18 (ruling 25) |
| F14 | `src/features/event-hub/model/failure-dictionary-options.ts` | 54 → ~56 | Label `${code} · ${name}`; " (pending)" only when the name lacks "pending" (ruling 16) |
| F15 | `src/features/event-hub/components/quality-fields.tsx` + `declared-fields.tsx` | 53 / 48 → ~55 / ~50 | `FormPart` with today's titles; "Quantity unit" (ruling 17); `FormField` wiring (ruling 18); declared identity hint kept as a warning line |
| F16 | `src/features/event-hub/components/impacted-periods-preview.tsx` | 77 → ~95 | The card's last part "Impacted periods". Before a unit and a start: "Choose the unit and the start to see the periods this event touches." (ruling 24). Label `formatShortDateTime`-style "17 Oct · Shift A", "06:00–14:00"; "Excluded" as the neutral classification badge (ruling 23). The Ask 2 note (warning) when any listed period's `workflowState` is approved, in review or stale (ruling 24). Test ids kept |
| F17 | `src/features/event-hub/components/reason-split-section.tsx` (shared: code dialog, bulk coding) | 107 → ~112 | `DisabledReason` "A split needs at least two reasons." beside a disabled Remove; tonnes hint `numbers.number(shortfall, 2)` (ruling 27; follows page 29) |
| F18 | `src/features/event-hub/components/verification-line.tsx` (new) | — → ~40 | Ask 3. `CodingVerifiedLine({ event })`: "Coding verified by <name>, 17 Oct 10:05 · changing the coding, class, impact, origin or times clears the verification". `FailureValidatedLine({ event })`: "Failure detail validated by <name>, <time> · changing it clears the validation". Nothing when not set (ruling 25) |
| F19 | `src/features/event-hub/components/reason-fields.tsx` + `reason-code-select.tsx` | 55 / 17 → ~60 / ~17 | The Coding part ends with F18's line on edit. `ReasonCodeSelect` passes `emptyLabel="— not coded —"` (ruling 12); the shared picker's default is not changed |
| F20 | `src/features/event-hub/components/conflict-dialog.tsx` | 118 → ~118 | Words: "You started from revision n; it is now at revision m. Review before saving.". Columns Field · Stored now · Yours. An empty value reads "Not stated" (today "—") (ruling 23) |
| F21 | `src/features/event-hub/hooks/use-event-form-submit.ts` | 83 → ~90 | Keeps the raw refusal (`refusal: unknown`) for F2's alert beside today's field mapping. `'unchanged'` sets `nothingToSave` (rulings 19, 20) |
| F22 | `src/features/event-hub/hooks/use-event-form-leave.ts` (new) | — → ~35 | Ask 1. `useUnsavedChangesGuard(hasUnsavedChanges(draft.values, draft.initial, [pending, finished]), DRAFT_LEAVE_MESSAGE, { confirmLabel: 'Leave, keep the draft', destructive: false })`. Message: "This event is not saved yet. Your changes stay as a draft in this browser until you save or discard them." "Keep draft and close", Discard and Save navigate in code, so they pass through (ruling 26) |
| F23 | `src/features/ux-kit/leave-confirmation.ts`, `unsaved-changes-dialog-host.tsx`, `use-unsaved-changes-guard.ts` (shared) | 58 / 25 / 201 → +8 each | Opt-in `LeaveWords { confirmLabel?, destructive? }` per request, carried through `requestLeave(message, words)`. The host shows them; the default stays "Leave and discard" (destructive). **Shared change, said once:** no other caller changes |
| F24 | `src/features/event-hub/model/event-form-help.ts` (new) | — → ~110 | `eventFormHelp({ zone, mode })`: eyebrow "Event", title "About recording an event", the parts of `sample.html` (ruling 29) |
| F25 | `src/features/event-hub/model/edit-title.ts` | 16 → ~18 | Takes the short plant date ("17 Oct 08:00"; the year outside the current plant year) (ruling 2). F1 passes `formatShortDateTime` with the plant options |
| F26 | `src/app/routes/production.tsx` | 26 → ~28 | `/events/new` and `/events/:eventId/edit`: `gateEyebrow: 'Daily operations'`, `gateBack: { to: '/events', label: 'Event Hub' }` (ruling 22) |

Every touched component stays under 150 lines.

## Tests to write first

**T1 — `src/features/event-hub/page31-event-form.test.tsx`** (new).
- Setup: `EventFormPage` under `/events/new` and `/events/:eventId/edit`, set up like `event-hub-u2b.test.tsx`.
- Fixtures:
  - the gearbox stop: State engine; `sourceOwnedFields` with the interval, physicalType, scheduleClass, assetId, impactMode, failureMode, description; `overriddenFields` assetId, description, failureMode;
  - reason MECH-GEARBOX; `verification` `{ verifiedBy: reza, verifiedAt: 2026-10-17T06:35Z, validatedBy: farid, validatedAt: 2026-10-17T07:50Z }`;
  - the plant zone Asia/Tehran; one impacted period, approved, 17 Oct Shift A.

Tests:
- `header`: new → eyebrow "Daily operations", h1 "New event", no breadcrumb navigation, no description. Edit → h1 "HDPE Extruder 1 · Stop from 17 Oct 08:00".
- `one card, parts`: a framed section headed "Details" whose head ends with the button "About this card: Details" (dialog "About recording an event", eyebrow "Event").
  - Fieldsets for a stop, in order: Coding, Event, Time, Classification and impact, Origin, Failure detail (maintenance), Description, Impacted periods.
  - Quality loss: Event, Time, Classification and impact, Off-spec product, Coding, Description, Impacted periods.
  - No element with a nested `rounded-md border` inside the card body.
- `asset beside unit`: in the Event fieldset, `#unitId`, `#physicalType` and `#assetId` in that order.
- `time part`:
  - the hint "Plant clock (Asia/Tehran)" once, and no "Plant time (" text;
  - `now-startLocal` inside the Start line;
  - Save with an empty start → the Start date input has `aria-invalid="true"` and is described by "Enter the start time".
- `stored duration`: edit → `server-duration` reads "Stored duration: 1 h"; an open stop → "Stored duration: Ongoing 2 h 15 min"; no "server" anywhere in the card's text.
- `source`:
  - edit → the neutral badge "State engine" in the head, and the line "Changes to source fields are recorded as overrides of the source value.";
  - no `source-override-banner`;
  - the Asset hint reads "Already overridden · source State engine" with "Override…";
  - the Type hint reads "From State engine" (no "(Type)");
  - a manual event shows none of these.
- `40 px`: every `select` in the card has the class `h-10`.
- `empty choices`:
  - the reason picker's empty choice reads "— not coded —";
  - new → `#scheduleClass` and `#oeeComponent` first options read "— from the reason code —", and no "Empty = the reason code's default" text;
  - edit with a stored class → no such option;
  - `#impactMode` with an empty impact → the selected option reads "— not stated (counts as stopping the unit) —", and the create body has no `impactMode`.
- `failure options`: dictionary entries `GEARBOX_FAILURE` "Gearbox functional failure" and a pending `MECHANISM_PENDING` "Investigation pending" → options "GEARBOX_FAILURE · Gearbox functional failure", "MECHANISM_PENDING · Investigation pending".
- `quantity unit`: a production output form has a field labelled "Quantity unit" and one labelled "Unit" (the event's).
- `invalid wiring`: fractional impact with an empty % → `#impactPercent` `aria-invalid="true"` and described by "Enter the share of output lost (above 0, up to 100 %)"; the same for quantity and declared shortfall.
- `verification line` (Ask 3): edit → "Coding verified by Reza, 17 Oct 10:05 · changing the coding, class, impact, origin or times clears the verification" in the Coding fieldset, and "Failure detail validated by Farid, 17 Oct 11:20 · changing it clears the validation" in Failure detail. A stop with no verification shows neither.
- `impacted periods`:
  - new with no unit → "Choose the unit and the start to see the periods this event touches.";
  - edit → `impacted-period` "17 Oct · Shift A" "06:00–14:00" with `impacted-period-workflow` "Approved";
  - an excluded period → the neutral badge "Excluded".
- `approved period note` (Ask 2): with an approved or in-review period → the warning note "Saving can change approved or in-review accounting: …"; with draft-only periods → no note.
- `refusal`: a 422 `IN_FUTURE` on endTime → an alert titled "The time is in the future" above the foot, the End field's message kept, no plain `form-error` string.
- `nothing to save`: edit, Save with no change → "Nothing has changed, so there is nothing to save. A reason for the change is saved only with a change.", no PATCH, still on the page.
- `foot`: DOM order Save (primary), "Keep draft and close", Discard. Discard → the confirm "Discard your changes?" with "Discard changes".
- `leave with edits` (Ask 1): type in Description, click an in-app link → a dialog with "This event is not saved yet. …", buttons "Stay on this page" and "Leave, keep the draft". Leaving keeps the stored draft (`draftStore.read` not null). "Keep draft and close" leaves without the dialog. No typed change → no dialog.
- `conflict words`: a 412 → the dialog "Someone changed this stop", "it is now at revision", columns "Field", "Stored now", "Yours"; no "server".
- `gate`: `actAs('production_accountant')` at `/events/new` → eyebrow "Daily operations", "Your roles in this plant do not include New event." and a link "Event Hub" to `/events`.
- `phone`: with `matchMedia('(min-width: 640px)')` false → the foot's DOM order is still Save, Keep draft and close, Discard; no fixed widths over 390 px in the card.

**T2 — `src/features/event-hub/model/event-form-help.test.ts`** (new).
- Parts in order: What this form records, Times, Coding, Classification and impact, Origin, Failure detail, Source fields, Drafts and leaving, Impacted periods, Saving.
- The zone named; "change proposal"; "equivalent downtime"; no "server"; no code names.

**T3 — `src/features/ux-kit/use-unsaved-changes-guard.test.tsx`** (extend).
- `requestLeave(message, { confirmLabel: 'Leave, keep the draft', destructive: false })` → the host shows that button, not destructive.
- Without words → "Leave and discard", destructive (unchanged).

**T4 — `src/features/event-hub/model/edit-title.test.ts`** (new, or extend `event-header.test.ts`).
- "HDPE Extruder 1 · Stop from 17 Oct 08:00"; a quality loss → "… · Quality loss from …"; a date in an earlier plant year carries the year.

**T5 — failure options** (extend `components/failure-fields.test.tsx`).
- The "CODE · Name" labels and the "(pending)" rule; "(not in the dictionary)" for a stored value outside the list.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/event-hub/event-hub-u2b.test.tsx` line 126 | `'Current duration (server): 2 h'` → `'Stored duration: 2 h'` |
| `src/features/event-hub/event-hub-u2b.test.tsx` lines 246–252 (E-5 banner) | Reads the card head's source badge and line, and "Already overridden" on the field (F7, F9), instead of `source-override-banner` / `overridden-fields` |
| `src/features/event-hub/event-hub-u2b.test.tsx` lines 100–132 | Unchanged names (`reason-fields` before `#unitId` for a stop, `form-investigation-pending`, `interval-mode-*`, `field-endLocal`); run them |
| `src/features/event-hub/event-hub-u3.test.tsx` lines 119–123, 344–371 | Impacted periods: the label in the short form ("17 Oct · Night" style); `server-duration` still present; `source-owned-hint` text without the field name |
| `src/features/event-hub/event-hub-round3.test.tsx` lines 98–107 | Period label "· Shift A" kept, date short form |
| `src/features/event-hub/manual-quantity.test.tsx` line 9 | `getByLabelText('Unit')` → `getByLabelText('Quantity unit')` |
| `src/features/event-hub/edit-reason-split.test.tsx`, `reason-split.test.tsx`, `bulk-reason-split.test.tsx` | The disabled Remove's reason; the tonnes hint to 2 decimals where asserted |
| `src/features/event-hub/event-hub-ux-remediation.test.tsx` line 81 (E-L7) | "Now" still fills the start on click; position only |
| `src/features/event-hub/components/interval-fields.test.tsx`, `impact-fields.test.tsx` | The source rows; the not-stated option |
| `src/features/ux-kit/reason-code-picker/reason-code-picker.test.tsx` line 58 | Unchanged: the shared default stays "— none —" |
| `src/app/routes/route-gates.test.tsx` | The two routes carry `gateEyebrow` and `gateBack` |
| `e2e/production.spec.ts`, `e2e/event-hub-v2-ux04.spec.ts`, `e2e/personas/operator-event-hub.spec.ts`, `engineer-events-analytics.spec.ts` | Names kept ("Save", "Keep draft and close", `#unitId`, "Start", "End (empty = still ongoing)", `#description`, `draft-restored`, `server-changed`, `conflict-dialog`, "Apply my changes to the latest"). `ux04` line 186 reads "theirs" in the conflict table: check it against "Stored now". Not run on the shared plant without the owner's go |

## Out of scope: backend, another page or the owner (flagged, not built)

- **"Back to the reason's default" on edit.** The PATCH cannot clear a stored schedule class or OEE component to re-derive it from the reason code; the choice is no longer offered (ruling 13). A "reset to default" needs an API field.
- **A consequence per period from the server.** Ask 2's note is worded from the period's accounting state ("if they change"). The server decides at recalculation whether the figures moved (same input hash → nothing). An exact "will open a change proposal" needs a preview from the API.
- **The demo plant's zone** is UTC (D16: `TIMEZONE_LOCKED`); its plant-format fields show UTC, and its header warning is correct.
- **Who may edit a verified stop.** Any event writer may, which clears the verification; narrowing it is a product rule with an audit effect.
- **Pages 29 and 30:** the "Uncoded" chip word (G7), production-loss tonnes decimals, the Event Hub's "New event" and the event page's "Edit" links (they keep their `listSearch` state).
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, and `plans/DECISIONS.md` (Asks 1–3).
- **Live captures and plant e2e.** Needed: an ongoing stop, a split stop and a period in review on HDPE-TRAIN, or test data after the owner's go (CLAUDE.md, D13). No full-plant e2e without the owner's go.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `event-hub` (in chunks: page31, u2b, u3, round3, reason-split, manual-quantity, components), `ux-kit` (use-unsaved-changes-guard, form-part, form-field, date-inputs), `app/routes`.
- [ ] Screenshots on the :8071 preview:
  - new: admin at 1440 / 1000 / 390, day and night; reza, leila, farid, omid at 1440; sara and neda (the gate);
  - edit (the gearbox stop): admin at 1440 / 390, day and night;
  - states: errors, refusal, nothing to save, the leave prompt, the help;
  - the demo plant: a new event at 1440 and 390.
  - No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | breadcrumb, description "Times on the plant clock; the server validates …" | eyebrow "Daily operations" + title |
  | Edit title | "… Stop from 2026-10-17 08:00" | "… Stop from 17 Oct 08:00" |
  | Frame | bare grid, three framed fieldsets | report card "Details" with titled parts and "About this card: Details" |
  | Source | banner "This stop comes from … Already overridden: …" | badge "State engine", head line; "Already overridden · source …" on the field |
  | Duration | "Current duration (server): 1 h" | "Stored duration: 1 h" |
  | Zone | "Plant time (Asia/Tehran)" under each time | "Plant clock (Asia/Tehran)" once |
  | Empty choices | "— none —", "— default —" + hint, "Stops the unit" for empty | "— not coded —", "— from the reason code —", "— not stated (counts as stopping the unit) —" |
  | Failure options | "GEARBOX — Gearbox", "… (pending)" twice | "GEARBOX · Gearbox" |
  | Quantity | "Unit" | "Quantity unit" |
  | Notices | "The event changed on the server since you started …" | "This event changed since you started …" |
  | Conflict | "the server now holds revision", "Server now", "Mine" | "it is now at revision", "Stored now", "Yours" |
  | Save, nothing changed | silent | "Nothing has changed, so there is nothing to save. …" |
  | Leave | silent | "This event is not saved yet. …" / "Leave, keep the draft" |
  | Verified stop | not shown | "Coding verified by …" / "Failure detail validated by …" |
  | Impacted periods | "2026-10-17 · Shift A" | "17 Oct · Shift A" + the approved / in-review note |
  | Split Remove | disabled, no reason | "A split needs at least two reasons." |
  | Gate | no eyebrow, no way back | eyebrow "Daily operations", "Event Hub" |

  - A `changes-tracker.md` entry; the `page-order.md` tick for page 31.
  - A local commit on `feat/forge-redesign`.
