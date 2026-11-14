# Build tasks — page 61 (Approval delegations, `/delegations`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 61.1 (a) each row shows who recorded it and, when revoked, who revoked it, when and why; Ask 61.2 (a) the list stays plant-wide, and the help says reasons are visible to every holder. With those answers, rulings 1–17 and `sme-check.md` are the build. If an Ask is answered otherwise: Ask 61.1 (b) drops D6's recorder and revoke lines (and the test `recorded and revoked`); Ask 61.2 (b) adds the backend filter B2 and a test that a holder sees only the delegations they give or receive.

Build in the same branch as page 60, after it: page 60's Delegations tab renders this component, and both pages share the `Section framed` move and the gate eyebrow.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No delegation rule moves to the browser as a decision: the client checks (dates, roles held) only mirror the server's refusals, which still show as they come.
- Requests and commands keep their bodies and idempotency keys; `POST /role-delegations` keeps exactly the declared fields (forbidNonWhitelisted).
- Run Vitest from `D:/` (uppercase), by folder.

## Depends on

- Page 60: route tabs on User management; `Section framed` replacing `AdminCard`; the route `gateEyebrow` mechanism.
- Shared pieces already built: `PageHeader eyebrow`, `PageBand`, `Section framed` + `help`, `CardHelp`, `StackedCell`, `StatusBadge` + `toneIcon`, `PlantTimeRange short` (page 33), `PlantDateTimeField` (X25, page 35), `NativeSelect size="form"` (page 35), `FormPart`, `ConfirmDialog`, `useV2List` + the shared pager, `useUnitNames`, `useUserNames`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| D1 | `src/api/v2/queries/role-delegations.ts` | 42 → ~45 | `useRoleDelegations(state)` → `useV2List` keyset pages of 20 with the shared pager (ruling 11); query key unchanged in shape (`filters: { kind, state }`); create and revoke unchanged |
| D2 | `src/features/delegations/delegations-page.tsx` | 146 → ~110 | `PageHeader eyebrow="Administration" title="Approval delegations"` on the holder's page (not when embedded); `DelegationsBand` (D3); `Section framed title="Delegation list" actions={New delegation} help={delegationsHelp(isSuperAdmin)}`, no count; `show` from the URL (`?show=all`); columns per width (D5); `RevokeButton` moves to D4 |
| D3 | `src/features/delegations/components/delegations-band.tsx` (new) | — → ~40 | `PageBand label="Delegations scope"` with a segmented control (group "Show": "In force", "All"; `aria-pressed`; selected = `bg-surface-selected text-action-primary`, design system §13 rule 7) bound to `?show=` |
| D4 | `src/features/delegations/components/revoke-delegation.tsx` (new) | — → ~45 | `RevokeButton` moved unchanged in words and behaviour (reason required, "Enter the reason.", first-field focus), field `h-10`; an opt-in `variant="stacked"` for the phone row (small outline "Revoke…") |
| D5 | `src/features/delegations/components/delegation-columns.tsx` (new) | — → ~95 | `delegationColumns({ timezone, mayRevoke, wide, names })`: Role · Hands over · Delegate · Where (`unitName(scopeId)` for a unit, "Whole plant", "One site") · When (`PlantTimeRange short`) · Reason (with D6's lines) · Status (`DelegationStatusBadge`) · Revoke…; narrow = one `StackedCell` column (ruling 7) |
| D6 | `src/features/delegations/components/delegation-status.tsx` (new) | — → ~45 | `delegationState(d, now)` (moved from `statusOf`, same rule) → `DelegationStatusBadge` (`StatusBadge`: In force `info` + glyph; Planned, Ended, Revoked `neutral`); `DelegationRecordLines({ d, names, short })`: "Recorded by <name> · <short date>"; revoked: "Revoked by <name> · <short date>: <reason>" (Ask 61.1) |
| D7 | `src/features/delegations/delegation-form.tsx` | 123 → ~140 | Titled parts "Who" · "What" · "When" · "Why" (`FormPart`); `NativeSelect size="form"`; `PlantDateTimeField` for From and Until in the plant zone and calendar; `DelegatorField` lists active members holding a delegable role (administrators); Role options from D8 with the disabled reason "Choose who hands over first."; field errors from D8 with the danger border; the disabled "Delegate" says why beside it; one help button (`delegationFormHelp()`); test ids unchanged. Split `DelegationWhoFields` into its own file if the form passes 150 |
| D8 | `src/features/delegations/model/delegation-draft.ts` (new) | — → ~70 | `DELEGABLE_ROLES` (moved); `rolesHeldBy(roles)` → the delegable roles in a role list (holder: session roles in the plant; administrator: the chosen person's `plantRoles`); `draftErrors(draft, now)` → `{ validUntil?: 'A delegation lasts at most 90 days.' | 'Until must be after From.' | 'The delegation would already be over.' }` (the server's `delegationRefusal` rules, 90 × 86,400,000 ms); `missingReason(draft)` ("Fill in every field first."); `toInput` (moved, unchanged) |
| D9 | `src/features/delegations/model/delegations-help.ts` (new; replaces `delegations-description.ts`' role) | — → ~70 | `delegationsHelp(isSuperAdmin)` and `delegationFormHelp()` → `CardHelpContent` with the parts of ruling 12, eyebrow "Approval delegations"; `delegationsDescription` stays exported and is the "What it shows" text word for word |
| D10 | `src/app/routes/administration.tsx` | (page 60's U16) | `gateEyebrow: 'Administration'` on `/delegations` (ruling 14) |

`delegations-page.tsx` ends near 110 lines and `delegation-form.tsx` near 140; every new file stays under 100.

## Tests to write first

T1 — `src/features/delegations/page61-delegations.test.tsx` (new; `DelegationsPage` at `/delegations` as `manager_approver` (reza); fixtures: the demo plant's delegation in force (Jonas Weber → Fatima Haddad, Manager (approver), unit "unit100", 2026-11-12 02:30Z – 2026-11-26 02:30Z, "Demo: planned shutdown leave cover for unit100", `createdBy` Jonas Weber), a planned one, an ended one, a revoked one (`revokedBy` reza, `revokeReason` "Back early"); plant zone UTC and Asia/Tehran)
- `header`: eyebrow "Administration" above h1 "Approval delegations"; embedded (as page 60's tab) no h1.
- `band`: a group "Delegations scope" holds a group "Show" with buttons "In force" (`aria-pressed="true"`) and "All"; no element with the text "Show" as a visible label; "All" sets `?show=all`; opening `/delegations?show=all` requests `state=all`.
- `card`: heading "Delegation list"; no count beside it; "New delegation" (primary) and "About this card: Delegation list" in its head; the dialog contains `delegationsDescription(false)` word for word, "at most 90 days", "as delegate of"; as SuperAdmin it also contains "As SuperAdmin you may complete every stage personally."
- `wide row`: Where reads "unit100"; When reads "12 Nov 02:30 – 26 Nov 02:30"; the In force badge has `data-tone="info"` and an svg; Planned, Ended and Revoked `data-tone="neutral"`.
- `recorded and revoked` (Ask 61.1): the in-force row contains "Recorded by Jonas Weber"; the revoked row contains "Revoked by Reza" and "Back early".
- `phone rows`: narrow → one column; the in-force row's `StackedCell` reads "Jonas Weber → Fatima Haddad", "unit100 · 12 Nov 02:30 – 26 Nov 02:30", the reason, and a "Revoke…" button.
- `revoke`: kept behaviour (confirm, required reason, disabled reason "Enter the reason.", POST body `{ reason }`); offered to the delegator, the delegate and an administrator only; never on an ended or revoked row.
- `pager`: a `nextCursor` in the first page shows the shared pager; the next page requests `cursor=`.
- `refusal`: as `production_engineer` the route refuses with eyebrow "Administration" and title "Approval delegations".

T2 — `src/features/delegations/page61-delegation-form.test.tsx` (new)
- `parts`: fieldsets "Who", "What", "When", "Why"; selects and inputs `h-10`; From and Until are plant-format date-time fields (`PlantDateTimeField`).
- `holder roles`: as `production_accountant` the Role select offers only "Production accountant" and starts on it; as `manager_approver` only "Manager (approver)".
- `administrator roles`: as SuperAdmin, Role is disabled with "Choose who hands over first." beside it; choosing Reza (plantRoles `['manager_approver']`) offers "Manager (approver)"; "Hands over" lists no member without a delegable role.
- `interval checks`: Until − From of 91 days marks Until with `aria-invalid` and "A delegation lasts at most 90 days."; Until before From → "Until must be after From."; "Delegate" is disabled with the reason beside it; a valid draft sends one POST whose body has exactly the declared fields.
- `refusal`: a 422 `DELEGATOR_LACKS_ROLE` shows the refusal alert, the dialog stays open.

T3 — `src/features/delegations/model/delegation-draft.test.ts` (new)
- `rolesHeldBy` keeps the five delegable roles in order and drops the rest; `draftErrors` at exactly 90 days → none, 90 days + 1 ms → the 90-day message; `toInput` unchanged (whole plant → `scopeKind: 'tenant'`, a unit → `'unit'`).

## Shared pieces to reuse (never copies)

`PageHeader`, `PageBand`, `Section framed`, `CardHelp`, `StackedCell`, `StatusBadge` + `toneIcon`, `PlantTimeRange short`, `PlantDateTimeField`, `NativeSelect size="form"`, `FormPart`, `ConfirmDialog`, `DataTable`, `useV2List`, `useUnitNames`, `useUserNames` (or the view's names), `resolvedActorText`, `roleLabel`, `useMediaQuery`, `FriendlyErrorAlert`.

## Existing tests and e2e specs to update

- `src/features/delegations/delegations-page.test.tsx`: "the description sits behind ⓘ; the list is a card with its count, the Show filter and times without a zone" → the help button, no count, the band, short times; "X23 ruling A" (the date entry is now `PlantDateTimeField`; keep the one-click send once the last date is complete); the role default (Manager (approver) → the held role).
- `src/features/users/user-management-page.test.tsx`: "an administrator opening /delegations lands on the Delegations tab" (route tab link).
- e2e `e2e/personas/hdpe-governance.spec.ts` ("manager sees the scoped delegation and both status filters work": the row's text now reads "unit100" and short dates; the filters are the segmented control); `e2e/personas/hdpe-operational-governance.spec.ts` (the metrology delegation: the date entries and the Role select's options); `e2e/a11y.spec.ts` (Delegations).

## Backend and data items flagged out of scope

- **B1:** a `state` field on the delegation view (`in_force | planned | ended | revoked`), so "Planned" and "Ended" are the server's (ruling 15); additive, OpenAPI snapshot.
- **B2 (only with Ask 61.2 (b)):** the list filtered by the reader (administrators and manager approvers see all; other holders their own).
- The site's name for a "One site" delegation (the view sends `scopeId` only; the app never creates site delegations).
- Test data for a planned and a revoked delegation on HDPE-TRAIN or the demo plant, for the post-build screenshots: only with the owner's go (CLAUDE.md: seeding is asked first).
