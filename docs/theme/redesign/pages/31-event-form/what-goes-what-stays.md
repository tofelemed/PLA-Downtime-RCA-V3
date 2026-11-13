# Page 31 — Event form (`/events/new`, `/events/:eventId/edit`): what goes, what stays

Proposal, 13 Nov 2026. **Propose and STOP:** Daily operations is outside the standing approval D12 and was put back to propose-and-stop by the owner ("Propose Daily ops 29–38 (Recommended)"). Every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`. Parameters:
  - `?mode=edit` (the HDPE-TRAIN gearbox stop; `new` by default);
  - `&w=390` (phone width);
  - `&state=errors | refused | unchanged | restored | offer | changed | leave | conflict` (`leave` draws the prompt of Ask 1);
  - `&role=operator` (no split) or `&role=reader` (sara, neda: the gate);
  - `&help=open`, `&theme=night`.
- SME & functional check: `sme-check.md` (downtime-sme, with a pla-sme note for the impacted periods and the declared figures).
- Build list: `build-tasks.md`.
- The event page (`/events/:eventId`) is page 30; the list is page 29.

**Figures.** Labels and values come from the code and the before captures:
- the new form is HDPE-TRAIN's as captured (`evidence/pages/31-event-form/new/before/1440-day.png`);
- the edit view is the HDPE Extruder 1 gearbox stop of 17 Oct 08:00–09:00 (`…/edit/before/1440-day.png`). It is a State engine stop, with Asset, Description and Failure mode already overridden; its reason is MECH-GEARBOX; its one impacted period is 17 Oct Shift A, Approved.

The verifier's name and time in Ask 3, the refusal text and the conflict's revision numbers are illustrative, built from the code (`messages-events.ts`, `conflict-dialog.tsx`). No figure was read from the app or the API for this proposal. The demo plant has no before capture for this page; it renders the same form (computed plant, no declared production loss there).

## What is there today (code)

Code:
- `src/features/event-hub/event-form-page.tsx`: `EventFormPage`, `EventFormScreen`, `EventFormBody`, `useEditTitle`.
- Components:
  - `components/event-form-fields.tsx`;
  - `interval-fields.tsx`, `plant-time-field.tsx`;
  - `reason-fields.tsx`, `reason-choice.tsx`, `reason-code-select.tsx`, `reason-split-section.tsx` (shared with the code dialog and bulk coding);
  - `asset-field.tsx`, `impact-section.tsx`, `impact-fields.tsx`, `oee-component-field.tsx`, `origin-fields.tsx`;
  - `failure-fields.tsx`, `quality-fields.tsx`, `declared-fields.tsx`;
  - `source-owned-field.tsx`, `source-override-banner.tsx`, `draft-offer-alert.tsx`;
  - `impacted-periods-preview.tsx`, `conflict-dialog.tsx`.
- Hooks: `hooks/use-event-form.ts` (draft store), `use-event-form-submit.ts`, `use-source-overrides.ts`, `use-back-target.ts`.
- Model: `model/event-form.ts` (values, validation, create / PATCH bodies, server field map), `event-draft.ts`, `source-ownership.ts`, `failure-dictionary-options.ts`, `edit-title.ts`.
- Route: `src/app/routes/production.tsx` (`requires: 'canWriteEvents'`, `gateTitle` "New event" / "Edit event").

Server:
- `POST /v2/production-events` (idempotent; 422 field errors such as `IN_FUTURE`, `END_BEFORE_START`, `DURATION_CONFLICT`);
- `PATCH /v2/production-events/:id` (`If-Match` = the draft's base revision; 412 `STALE_REVISION`; 409 `SOURCE_OWNED` on a source interval; 403 `REASON_SPLIT_ROLE`).

A change to the coding, schedule class, OEE component, impact, origin or times clears the stop's coding verification; a change to the failure detail clears its validation (`domain/events/coding-verification.ts` `verificationReset`).

A changed event asks for a recalculation of the overlapping periods (`periods/period-recalc.consumer.ts`). What happens then depends on the period's revision (`reconciliation/workflow-revision-hooks.ts`):
- a draft is recalculated;
- a revision in review is marked "inputs changed";
- an approved revision is never touched: a change proposal opens if its figures change.

| Region | Controls and content |
|---|---|
| Header, new | Breadcrumb "Event Hub › New event"; h1 "New event"; the description "Times on the plant clock; the server validates the interval and the codes." |
| Header, edit | Breadcrumb "Event Hub › Downtime · HDPE Extruder 1 › HDPE Extruder 1 · Stop from 2026-10-17 08:00"; h1 the same last crumb (entry date format); the same description. While loading: "Edit event", a skeleton, then the error with Retry |
| Notices above the fields | Draft restored: "Unsaved changes restored from your last visit."<br>Draft offer: "You have an unsaved new event for <unit>. Resume that draft or start a new event?" with "Resume draft" / "Start new".<br>Source banner: "This stop comes from State engine; changes to source fields are recorded as overrides of the source value. Already overridden: Asset, Description, Failure mode."<br>Changed since: "The event changed on the server since you started; saving asks you to review the differences." |
| Fields: one two-column grid, no parts; for a stop the reason comes first | **Reason code**: the searchable leaf picker, empty choice "— none —". On edit, for the splitting roles: "Split across several reasons" (Percent, Minutes once the stop has ended, or Tonnes with Recovery; rows; Add reason; Remove; the balance line). An operator sees a stored split closed, with "A production engineer, reliability engineer or manager changes its reasons."<br>**Coding note (optional, in your own words)** with its hint; **Investigation pending (no specific reason known yet)**.<br>**Unit*** (new; "— choose —"); **Type** (Downtime, Slowdown, Quality loss, Production output, Advisory, Production loss).<br>**Start*** (plant-format date, calendar button, HH:MM), with "Now" on a line of its own on a new event and "Plant time (Asia/Tehran)".<br>**End given as** End time · Duration; **End (empty = still ongoing)** with "Plant time (Asia/Tehran)", or **Duration** ("2h 30m, 2:30 or 150 (minutes)…").<br>Edit: "Current duration (server): 1 h" or "Ongoing …". A source stop: a framed box with Start / End and "From State engine: start, end and duration belong to the source and cannot be changed here. Correct them in the source system."<br>**Asset** ("— not recorded —"; hint "Choose the unit first" / "Equipment of this unit that stopped").<br>**Schedule class** and **OEE component** ("— default —", each with the hint "Empty = the reason code's default").<br>**Impact on production** (Stops the unit / Reduces output (unit keeps running) / No production impact (e.g. standby took over)) with its basis line; **Output lost (%)**; **Approved planned end (time after it is overrun)** for planned stops.<br>**Caused by unit** ("This unit"), **Caused by asset** ("— not known —").<br>Framed fieldset "Failure detail (maintenance)": "Equipment class EXTRUDER"; Severity (Pending investigation / Critical — function lost (counts in MTBF) / Degraded … / Incipient … (not a failure)); Maintainable item, Failure mode, Mechanism, Cause, Detection method (dictionary selects "CODE — Name (pending)", or free text).<br>Framed fieldset for quantities, titled "Off-spec product", "Production output" or "Slowdown loss": Quantity, **Unit**, Disposition.<br>Framed fieldset "Production loss (tonnes)": Planned (t), Actual (t), Shortfall (t)*, OT status, the identity hint.<br>For the other kinds, the reason fields sit here.<br>**Description**; on edit, **Reason for the change (optional)** "Kept in the event history with this revision".<br>Source-owned fields are locked, with "From State engine (Type)" and "Override…"; the impact reads "From the approved impact rule for Main drive and gearbox (EXT1-Main) (Impact on production)" with "Override…" |
| Impacted periods | h3 "Impacted periods". Per overlapping period: "2026-10-17 · Shift A" (link to the period page), "06:00 – 14:00", the accounting badge ("Approved", "In review" …) or the link "No approved plan covers this period", and "Excluded". Empty: "No production period overlaps this interval (no accounting is affected)."; "Show more periods"; loading and error. Hidden until a unit and a start are typed |
| Refusal | One destructive alert, "Title. Message · Field: message …"; field messages under their inputs |
| Buttons (right) | "Discard" (outline; confirm "Discard your changes?" / "The unsaved changes of this form are removed from this browser." / "Discard changes", destructive) · "Keep draft and close" (ghost) · "Save" (primary; "Saving…") |
| Conflict review (412) | Dialog "Someone changed this stop" / "You started from revision 3; the server now holds revision 5. Review before saving."; table Field · Server now · Mine; "Discard my changes", "Apply my changes to the latest" |
| Gate | `canWriteEvents`: "No access / Your roles in this plant do not include New event." (or "Edit event"), under the breadcrumb |

What the before captures show (HDPE-TRAIN):
- **1440:** the fields run full width at the centred page width; the reason picker is about 1150 px wide; the three framed fieldsets sit inside the form.
- **390:** one column with no sideways scroll; the failure selects cut their labels ("GEARBOX_FAILURE — Gearbox functional failur"). The edit page at 390 is about 2,660 px long.

### By role (code read; the before captures confirm the personas)

- **admin (SuperAdmin), reza (manager_approver), leila (production_engineer), farid (reliability_engineer):** the form. On edit they get "Split across several reasons" (`canSplitReasons`, D-T5).
- **omid (operator):** the same form, one reason only (`role-omid.png` = admin's). On a stored split he sees it closed with its reason and may still write the note.
- **sara (production_accountant), neda (quality / lab approver):** the gate "No access" on both routes (`role-sara.png`, `role-neda.png`); events are read-only for them (owner 2026-10-19).
- **Money:** none on the form.
- **Plants:**
  - HDPE-TRAIN is declared: Extruder1's stops add no loss line, and the manual "Production loss" kind with its tonnes is used there.
  - The demo plant (Demo Org › HDPE) is computed. Its zone is UTC (D16) and the plant-format fields show UTC.

### Items hidden today

- **Who verified or validated the stop**, and that saving a change to its coding, class, impact, origin or times clears the verification, and a change to its failure detail the validation. The server does it silently (Ask 3).
- **What saving does to the listed periods:** a draft is recalculated; one in review is marked "inputs changed"; an approved one keeps its figures and gets a change proposal if they change (Ask 2).
- **The draft rules:** kept in this browser until saved or discarded; a new-event draft lasts 12 h; a draft for another unit is offered, not restored. Only the button names hint at it.
- **"Save" with nothing changed** does nothing and says nothing.
- **An empty stored impact** is shown as "Stops the unit", the value the server assumes, as if someone chose it.

### Repetitive text

- **The zone:** the shell names "Asia/Tehran · UTC+03:30"; Start and End each repeat "Plant time (Asia/Tehran)"; the description says "Times on the plant clock".
- **The edit title** shows twice, as the last crumb and as the h1.
- **"Empty = the reason code's default"** sits under two selects whose first option already reads "— default —".
- **The source:** the banner names it and lists the overridden fields; each owned field names the source again, with its own label ("From State engine (Asset)").

### Defects found while reading

1. The header holds a breadcrumb trail and a description (owner header rule: eyebrow and title only).
2. No card and no titled parts: one long grid, with three framed fieldsets and a framed source-interval box inside the form (X20: no nested frames; owner form rule: titled parts).
3. Selects are 36 px (`h-9`) beside 40 px date fields, inputs and textareas (40 px controls throughout).
4. Invalid fields:
   - Start / End errors do not mark the date and time controls (`PlantTimeField` does not pass `error` to `DateTimeInput`; X24);
   - impact %, origin, quantity, declared and failure fields wire their messages by hand, some without `aria-describedby` or a danger border.
5. "server" on screen:
   - the description;
   - "Current duration (server)";
   - "The event changed on the server since you started";
   - "the server now holds revision"; the column "Server now".
6. Two fields are labelled "Unit" on an output, quality or slowdown event: the event's unit and the quantity unit.
7. Absence shown as a value: an empty impact reads "Stops the unit".
8. On edit, choosing "— default —" for Schedule class or OEE component is silently ignored on save (`toPatchBody` sends only a set value).
9. "Save" with nothing changed does nothing and says nothing (`'unchanged'` is not handled).
10. An already overridden field still says "From State engine (Asset)", although its value is the user's override.
11. Failure options read "MECHANISM_PENDING — Investigation pending (pending)": "pending" twice, and "—" where the app writes "CODE · Name".
12. Dates are in the entry format in the edit title, the source box and the impacted periods ("2026-10-17 · Shift A").
13. The split's "Remove" is disabled with two rows and says nothing (disabled buttons say why).
14. After the breadcrumb goes, the gate (sara, neda) has no eyebrow and no way back.
15. Leaving with typed changes is silent: the draft is kept, but an operator may believe the stop is recorded (Ask 1).
16. No help (D10: one help button per card).
17. A refusal is one long string in a plain alert. Pages 11, 12 and 28 use `FriendlyErrorAlert`: a title, the text, then the fields.
18. The split's tonnes hint uses three decimals ("… shortfall (2.300 t)"); D16 sets two-decimal tonnes, and page 29 decides the same for production-loss rows.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb trail and back link | "Keep draft and close" returns to where the form was opened from: the list as left, or the event (unchanged). The gate gets the link "Event Hub" (ruling 22) |
| 1 | Description "Times on the plant clock; the server validates the interval and the codes." | The Time part's hint "Plant clock (Asia/Tehran)"; the rest in the help, without "server" (rulings 8, 29) |
| — | "Plant time (Asia/Tehran)" under Start and under End | The Time part's hint, once (ruling 8) |
| — | "Empty = the reason code's default" under Schedule class and OEE component | The first option's words, "— from the reason code —" (ruling 12) |
| — | The source banner | The card head: the source badge and one line. "Already overridden" moves onto each field's own hint (ruling 6) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | Breadcrumb, h1, description → eyebrow "Daily operations" + title ("New event", or "HDPE Extruder 1 · Stop from 17 Oct 08:00") (rulings 1, 2) |
| 2 | Form frame | Bare grid → one report card "Details" with its help button (ruling 4) |
| 3 | Fields | One grid → titled parts (ruling 5):<br>- Coding · Event · Time · Classification and impact · Origin · Failure detail (maintenance) · the kind's quantity part · Description · Impacted periods;<br>- for a stop, Coding comes first (UX audit E-3); for the other kinds, after their quantity part, as today |
| 4 | Asset | After the times → in the Event part, beside Unit (ruling 5) |
| 5 | Framed fieldsets and source box | Nested frames → parts of the one card; the source interval becomes read-only rows (rulings 4, 10) |
| 6 | Notices | Alerts stacked above the fields → one line each at the top of the card, without "server" (ruling 7) |
| 7 | Zone and "Now" | Zone under each time, "Now" on its own line → zone once in the Time part's hint, "Now" at the end of Start's line (ruling 8) |
| 8 | Duration | "Current duration (server): 1 h" → "Stored duration: 1 h" (ruling 9) |
| 9 | Controls | 36 px selects → 40 px (`FORM_SELECT_CLASS`) (ruling 11) |
| 10 | Invalid fields | Message only on several fields → danger border and described by the message on every field (ruling 18) |
| 11 | Empty choices | "— none —" → "— not coded —"; "— default —" → "— from the reason code —" (offered on edit only while the stored value is empty); empty impact → "— not stated (counts as stopping the unit) —" (rulings 12–14) |
| 12 | Failure options | "GEARBOX_FAILURE — Gearbox functional failure", "… (pending)" twice → "GEARBOX_FAILURE · Gearbox functional failure", "(pending)" only when the name does not already say it (ruling 16) |
| 13 | Quantity unit label | "Unit" → "Quantity unit" (ruling 17) |
| 14 | Verification | Not shown → one line in the Coding part on a verified or validated stop (**Ask 3**, ruling 25) |
| 15 | Impacted periods | h3 under the fields, entry dates, shown once typed → the last part of the card, short plant dates, neutral "Excluded", with one warning note when an approved or in-review period is listed (**Ask 2**, rulings 23, 24) |
| 16 | Refusal | Long string → `FriendlyErrorAlert` above the foot; field messages stay on their inputs (ruling 19) |
| 17 | Save with no change | Silent → "Nothing has changed, so there is nothing to save." above the foot (ruling 20) |
| 18 | Buttons | Discard · Keep draft and close · Save, right-aligned → Save (primary) · Keep draft and close (outline), with Discard at the far end (ruling 21) |
| 19 | Leaving with typed changes | Silent → the shared prompt, worded for a draft (**Ask 1**, ruling 26) |
| 20 | Conflict review | "server" words → "Stored now" / "Yours", the shared table header (ruling 23) |
| 21 | Split section (shared) | "Remove" disabled silently, tonnes to 3 decimals → "A split needs at least two reasons." beside it, tonnes to 2 decimals (ruling 27) |
| 22 | Gate | No eyebrow, breadcrumb only → eyebrow "Daily operations", the link "Event Hub" (ruling 22) |

## What stays

- Both routes, `?unitId=` on a new event, the `canWriteEvents` gate and its words, the edit page's wait for the live event, and the load error with Retry.
- Every field, id, label (except "Unit" → "Quantity unit"), option, default, required marker, validation message and hint not listed above:
  - "End (empty = still ongoing)" and the duration hint;
  - "Now" (never a silent default, E-L7);
  - the impact basis words, the planned-end field, the dictionary or free-text failure fields, the declared identity hint.
- The rules that decide what shows:
  - the reason first for a stop and last for the other kinds;
  - the asset list of the chosen unit, cleared when the unit changes;
  - the kind-dependent parts;
  - "Investigation pending" on stops only;
  - the split on edit only, for the splitting roles, closed to others with its reason;
  - the coding note for every writer.
- Source ownership: locked fields with "Override…" (the change is recorded as an override); the source interval read only; nothing of a source interval sent (`withoutSourceInterval`).
- The draft model: stored per user, plant and event; restored on return; a new-event draft kept 12 h; another unit's draft offered with "Resume draft" / "Start new"; "Discard" with its confirm dialog and words; "Keep draft and close".
- The requests:
  - create with an idempotency key, then the event page (replace);
  - PATCH with only the changed fields and `If-Match`; the 412 review with "Discard my changes" / "Apply my changes to the latest";
  - 422 field errors on their inputs;
  - exact DTO fields.
- The impacted-periods query, its 20-at-a-time pages and "Show more periods", the period links (Back there returns here), "No approved plan covers this period", and its empty text.
- The page width, and the 40 px sizes of the inputs and date fields (D2-2).
- Names read by tests and e2e: h1 "New event"; `event-form`; `#unitId`, `#description`; "Start", "End (empty = still ongoing)", "Asset"; `reason-fields`; `form-investigation-pending`; `interval-mode-*`; `now-startLocal`; `server-duration` (test id; its words change); `draft-restored`, `server-changed`, `draft-offer`, `draft-resume`, `draft-start-new`; `source-owned-hint`, `source-override`; `impacted-period`, `impacted-period-workflow`; `conflict-dialog`; buttons "Save", "Keep draft and close", "Discard", "Apply my changes to the latest".

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): How does the shared "unsaved changes" prompt apply to the event form, which keeps a browser draft instead of losing the typing?**
   - Options:
     - (a) the shared prompt, worded for a draft: "This event is not saved yet. Your changes stay as a draft in this browser until you save or discard them." with "Stay on this page" / "Leave, keep the draft". It asks on in-app links and Back; reloading gets the browser's own prompt. "Keep draft and close", "Discard" and "Save" pass through. It needs the shared dialog to take its button words from the caller (opt-in);
     - (b) no prompt: the draft keeps everything, as today;
     - (c) the shared prompt as it is ("Leave and discard"), and drafts are dropped.
   - **Recommended: (a).**
   - Why:
     - the standing form rule is the shared prompt (pages 11, 12, 28, every RCA form);
     - but its "Leave and discard" would be false here, because the draft stays. (c) would lose the reload and crash recovery that UX04 asked for;
     - downtime-sme: a stop that is typed but not saved is not recorded, so neither the coding gate nor the accounting sees it. An operator who clicks away should know.
   - Cost if wrong: one prompt when someone leaves on purpose, and one opt-in on the shared dialog.
2. **Ask (owner): Should the form say what saving does to approved and in-review periods?**
   - Options:
     - (a) one warning note under the impacted periods, only when the list holds an approved or in-review period: "Saving can change approved or in-review accounting: an approved period keeps its figures and gets a change proposal if they change; a period in review goes back to review.";
     - (b) the help only;
     - (c) nothing, as today.
   - **Recommended: (a).**
   - Why:
     - the server never touches an approved revision; it opens a change proposal that someone must decide (`workflow-revision-hooks.ts`, guide §6.4), and marks a submitted one "inputs changed";
     - editing a stop of an approved day therefore has an audit effect that the "Approved" badge alone does not say (pla-sme C2: warnings stay visible).
   - Cost if wrong: one line on the forms that touch approved days.
3. **Ask (owner): On a stop whose coding was verified (or whose failure detail was validated), should the form say so, and that saving a change clears it?**
   - Options:
     - (a) one line in the Coding part: "Coding verified by Reza, 17 Oct 10:05 · changing the coding, class, impact, origin or times clears the verification". The Failure detail part gets the same for a validation;
     - (b) the help only;
     - (c) nothing, as today.
   - **Recommended: (a).**
   - Why:
     - downtime-sme invariant 17 and checks R3 / R5: coding and verification are separate facts, the verifier must not be the coder, and the server clears the label silently (`verificationReset`);
     - the person editing should know they are undoing someone else's check;
     - the names and times already come with the event (`verification`).
   - Cost if wrong: one line on verified stops.

## Rulings

1. **Ruling: the header is the eyebrow "Daily operations" (the sidebar section of the Event Hub) and the title. There is no breadcrumb, back link or description.**
   - Why: owner header rule; pages 11, 12 and 28 (`breadcrumbs={false}`).
   - Cost if wrong: one line.
2. **Ruling: the edit title keeps naming the stop and its start (UX audit E-3), with the date in the short plant form: "HDPE Extruder 1 · Stop from 17 Oct 08:00". The year shows only outside the current plant year. It stays "Edit event" while loading; a new event keeps "New event".**
   - Why: owner date rule; defect 12.
   - Cost if wrong: none.
3. **Ruling: no band.**
   - Why: the form has no selector and no scope. A new event has nothing to choose before its fields; the edited event is named by the title. This matches page 28 (a task is its own object).
   - Cost if wrong: an empty frame later.
4. **Ruling: one report card "Details" (X20, `Section framed`). The head holds the title, the source badge (ruling 6) and the one help button last, "About this card: Details", whose dialog is "About recording an event" under the eyebrow "Event" (follows page 30's choice). The failure, quantity and declared fieldsets and the source-interval box lose their frames and become parts of the card.**
   - Why: X20, D10; no nested decorative frames; defect 2.
   - Cost if wrong: none.
5. **Ruling: titled parts (shared `FormPart`), aligned in two columns at 640 px and wider:**
   - **Coding:** Reason code (or the split), Coding note, Investigation pending;
   - **Event:** Unit* (new only), Type, Asset;
   - **Time:** Start* and Now, End given as, End or Duration, Stored duration;
   - **Classification and impact:** Schedule class, OEE component, Impact on production, Output lost (%), Approved planned end;
   - **Origin:** Caused by unit, Caused by asset;
   - **Failure detail (maintenance):** stops only; the equipment class is the part's hint;
   - **the kind's quantity part:** "Off-spec product", "Production output", "Slowdown loss" or "Production loss (tonnes)";
   - **Description:** Description; on edit, Reason for the change (optional);
   - **Impacted periods.**

   For a stop, Coding is first (E-3, and the existing test "a stop shows its reason first"). For the other kinds it sits after their quantity part, as today. Asset moves up beside Unit, the only field that moves between rows. Parts that do not apply to the kind are not drawn (as their fields today). Ids and labels stay.
   - Why: owner form rule (titled parts, aligned columns); page 11 ruling 6.
   - Cost if wrong: part names only.
6. **Ruling: an event from a source shows a neutral classification badge with the source ("State engine", "MQTT", "PI") beside the card title (R-1), and one head line: "Changes to source fields are recorded as overrides of the source value." The banner goes.**
   - Each owned field's hint drops its own label when it wraps a single field: "From State engine · Override…". A group keeps the name of the owned field ("From State engine (Failure mode) · Override…").
   - A field listed in `overriddenFields` reads "Already overridden · source State engine · Override…".
   - Why: each fact once; defect 10 (the value of an overridden field is the user's, not the source's).
   - Cost if wrong: wording only.
7. **Ruling: the four notices sit at the top of the card body, one line each:**
   - "Unsaved changes restored from your last visit." (info);
   - the draft offer with "Resume draft" / "Start new" (info, wording kept);
   - "This event changed since you started; saving asks you to review the differences." (warning).

   The source rule moves to the head (ruling 6). Test ids stay.
   - Why: no "server" (defect 5); one notice per fact.
   - Cost if wrong: none.
8. **Ruling: the Time part carries the hint "Plant clock (Asia/Tehran)" once. The two "Plant time (…)" lines go. "Now" sits at the end of Start's line (40 px outline button, `now-startLocal` kept). An invalid Start or End passes its message to the shared `DateTimeInput`, which gives the date and time controls the danger border and describes them (X24). The date and time entries stay the shared plant-format fields (X23, X25).**
   - Why: zone named once; defect 4.
   - Cost if wrong: none.
9. **Ruling: on edit, "Current duration (server): 1 h" reads "Stored duration: 1 h", or "Stored duration: Ongoing 2 h 15 min" for an open stop, through `DurationText`. The test id `server-duration` stays.**
   - Why: no "server"; downtime-sme invariants 2 and 5.
   - Cost if wrong: two words.
10. **Ruling: a source-owned interval shows as read-only rows in the Time part, not as a framed box: "Start 17 Oct 08:00", "End 17 Oct 09:00" ("Ongoing" while open), "Stored duration 1 h", then one line: "From State engine: start, end and duration belong to the source; correct them in the source system."**
    - Why: X20; defect 12.
    - Cost if wrong: none.
11. **Ruling: every select uses the shared `FORM_SELECT_CLASS` (40 px). Inputs, textareas and date fields are 40 px already; nothing is `compact`.**
    - Why: D2-2 forms, page 19 review 19.6; defect 3.
    - Cost if wrong: none.
12. **Ruling: the empty choices keep the em-dash words of pages 11–12, with three changes:**
    - the reason picker's empty choice reads "— not coded —", the word of the Downtime pages 13–17 (`ReasonCodeSelect` `emptyLabel`; the code dialog uses the same picker and changes too);
    - Schedule class and OEE component read "— from the reason code —", and their hint "Empty = the reason code's default" goes.
    - Why: each fact once; downtime-sme G7 (one word for uncoded per screen).
    - Cost if wrong: words only.
13. **Ruling: on edit, "— from the reason code —" is offered for Schedule class and OEE component only while the stored value is empty.**
    - Why: choosing it on a stored value was silently ignored on save (defect 8). The PATCH has no "back to the reason's default".
    - Cost if wrong: a choice that did nothing is no longer offered.
14. **Ruling: an empty stored impact reads "— not stated (counts as stopping the unit) —", listed first only while it is empty. Picking a value sets it; nothing new is saved while it stays.**
    - Why: absence is not a value (defect 7); the server treats it as a full stop (`EventFormValues.impactMode`).
    - Cost if wrong: one option.
15. **Ruling: Caused by unit and Caused by asset form the part "Origin". Labels, the "This unit" option and the asset list stay.**
    - Why: the glossary term (Origin = the unit or asset that caused a starved or blocked stop; never Source).
    - Cost if wrong: one part name.
16. **Ruling: failure options read "CODE · Name", the app's separator for reason codes. "(pending)" is added only when the name does not already say "pending"; pending choices stay first. "(not in the dictionary)" stays.**
    - Why: defect 11.
    - Cost if wrong: wording only.
17. **Ruling: the quantity unit's label reads "Quantity unit" (the source-ownership list already calls it so).**
    - Why: defect 6; two fields named "Unit" on one form.
    - Cost if wrong: the test `manual-quantity` reads the new label.
18. **Ruling: every field takes its message through the shared `FormField` wiring: danger border, `aria-invalid` and `aria-describedby`. That covers impact %, origin, failure, quantity and declared fields. Every message stays word for word.**
    - Why: X24; defect 4.
    - Cost if wrong: none.
19. **Ruling: a refusal without a matching input shows above the foot in the shared `FriendlyErrorAlert`, with the events message map (`messages-events.ts`: `IN_FUTURE`, `END_BEFORE_START` …) and the form's labels for the refused fields. Field messages stay on their inputs. The 412 review stays a dialog.**
    - Why: pages 11, 12 and 28; defect 17.
    - Cost if wrong: wording only.
20. **Ruling: "Save" with nothing changed shows "Nothing has changed, so there is nothing to save." above the foot and stays on the page. A reason for the change typed alone is not sent (as today), and the line says so: "… A reason for the change is saved only with a change."**
    - Why: defect 9; a typed reason is never lost without a word.
    - Cost if wrong: one line.
21. **Ruling: the foot reads "Save" (primary, "Saving…" while busy), then "Keep draft and close" (outline), with "Discard" at the far end (outline; its confirm dialog stays destructive and keeps its words).**
    - Why: one primary per panel; the destructive one apart (design system §8, §13 rule 7); page 28 ruling 9.
    - Cost if wrong: the buttons change places.
22. **Ruling: the two routes' gate gets the eyebrow "Daily operations" and the flat link "Event Hub" (`gateEyebrow`, `gateBack`). The denied words stay ("Your roles in this plant do not include New event.").**
    - Why: defect 14; owner D16 (the denied page's one way onward).
    - Cost if wrong: none.
23. **Ruling: the conflict review keeps its buttons. Its words lose "server": "Someone changed this stop" / "You started from revision 3; it is now at revision 5. Review before saving." The columns read Field · Stored now · Yours, under the shared table header band. The impacted periods read "17 Oct · Shift A 06:00–14:00" in the short plant form, the "Excluded" badge is the neutral classification badge, and the accounting badge and its link stay.**
    - Why: defect 5; owner date rule; R-1.
    - Cost if wrong: wording only.
24. **Ruling (with Ask 2 (a)): Impacted periods is the card's last part, above the foot. Before a unit and a start are typed it reads "Choose the unit and the start to see the periods this event touches." The warning note of Ask 2 sits under the list.**
    - Why: the preview is part of the decision to save; today it appears and disappears.
    - Cost if wrong: one line on an empty form.
25. **Ruling (with Ask 3 (a)): a verified stop's Coding part ends with the muted line "Coding verified by Reza, 17 Oct 10:05 · changing the coding, class, impact, origin or times clears the verification". A validated stop's Failure detail part ends with "Failure detail validated by Farid, 17 Oct 11:20 · changing it clears the validation". Names come from `useUserNames`; nothing shows on a stop that is not verified.**
    - Why: see Ask 3.
    - Cost if wrong: see Ask 3.
26. **Ruling (with Ask 1 (a)): the form uses the shared guard, through a small hook `useEventFormLeave`.**
    - The guard is active while the draft's values differ from its start and nothing is saving or discarding.
    - The message and button words are those of Ask 1.
    - The shared dialog host gets an opt-in `confirmLabel` / `destructive` per request; every other form keeps "Leave and discard".
    - Why: see Ask 1.
    - Cost if wrong: see Ask 1.
27. **Ruling: in the shared split section (code dialog, bulk coding, edit page):**
    - a disabled "Remove" says "A split needs at least two reasons." beside it (`DisabledReason`);
    - the tonnes hint uses two decimals (D16), following page 29's answer for production-loss tonnes.
    - Why: defects 13, 18; owner rule "change everywhere and say so".
    - Cost if wrong: the code dialog changes before page 29.
28. **Ruling: below 640 px the parts are one column:**
    - the head wraps (title, badge, help);
    - Start's "Now" drops under the time when the line is full;
    - the foot is Save · Keep draft and close on one line, with Discard under them;
    - long failure options cut inside their select, the full text in the open list;
    - no sideways scroll at 390.
    - Why: X16 spirit for forms; pages 11, 12 and 28.
    - Cost if wrong: none.
29. **Ruling: one help, "About recording an event", in parts:**
    - What this form records;
    - Times: the plant clock; end time or duration; empty end = still ongoing; not in the future; a source's times;
    - Coding: the leaf reason code; Investigation pending; the note never replaces the code; the split, on edit, by production engineers, reliability engineers and manager approvers; verification (Ask 3);
    - Classification and impact: from the reason code unless chosen; "Reduces output" is a rate loss shown as equivalent downtime, never stopped time; "No production impact";
    - Origin: the stop stays in this unit's availability; code it External;
    - Failure detail: severity decides whether it is a failure in MTBF; Incipient is not one;
    - Source fields and Override…;
    - Drafts and leaving (Ask 1);
    - Impacted periods: what saving does by accounting state (Ask 2);
    - Saving: create opens the event page; edit sends only what changed; someone else's change opens the review.

    Sentence case, no "server" or code names.
    - Why: D10; downtime-sme invariants 2, 17, 18; the hidden items above.
    - Cost if wrong: a long dialog.
30. **Ruling: no tabs, no views row, no foot strip.**
    - Why: one object, one form.
    - Cost if wrong: none.
31. **Ruling: everything listed under "What stays" stays as it is: the payloads (exact DTO fields), the idempotency key, `If-Match`, the draft store, every validation, the gates and the routes.**
    - Why: owner rule (forms keep every field and validation); the API refuses any undeclared field.
    - Cost if wrong: none.
