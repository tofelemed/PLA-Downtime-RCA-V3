# Build tasks — page 55 (Valuation: `/finance`, `/finance/policies/new`, `/finance/policies/:policyId`, `/finance/fx/:fxId`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 55.1 (a): "In force" badges from an optional server field `inForce` on policy, exchange-rate and demand-status views; the drafter and approver names (`createdBy`, `approvedBy`, sent today). The frontend shows "In force" only when the field is present; until then the help states the rule.
- Ask 55.2 (a): the policy version card shows every stored setting (`body`), with the impact codes by code and name.
- Ask 55.3 (a): the exchange-rate source is required in the form; the server's DTO change is a backend item below (the form refuses an empty source before the server does).
- Ask 55.4 (a): valuation rates stay on the profile pages; the link moves to the tab row's end.

With those answers, rulings 1–21 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise: Ask 55.1 (b) drops the "In force" badges (F6) and keeps the names; (c) drops both. Ask 55.2 (b) drops F12's extra settings and adds the help sentence. Ask 55.3 (b) keeps the source optional, "Not stated" when missing. Ask 55.4 (b) needs its own proposal (a new tab and a plant-wide read).

Build after page 53 on the same branch: it uses page 53's `AreaTabs` change (tab look and `end`) and page 52's `FormDialog`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted (`RecalculationNotice`, `ApprovedInfo`, `TableCard`, `InfoMark` lose their callers; deletion needs the owner's go).
- No business figure in the browser: in force, revaluation scope and rates are the server's; the rate string is shown as typed, never a JS number; nothing is converted.
- Every request body stays its DTO; the approve, retire and supersede requests are unchanged.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Page 53: `AreaTabs` with `tabLinkClass`, `TAB_ROW_CLASSES` and the opt-in `end`; page 52: `FormDialog` at 40 px with the description line.
- Shared pieces already built: `PageHeader eyebrow`, `PageBand` (`summary`), `BandSelect`, `BandReadOnlyField`, `ObjectSearchSelect` (`mode="single"`), `PageFootStrip`, `Section framed` + `help` + `titleHidden`, `CardHelp`, `StackedCell`, `StatusBadge`, `VersionStateBadge`, `SelfDecisionBadge`, `ApproveButton` / `approvalAccess` / `SEPARATION_OF_DUTIES_HINT`, `ConfirmDialog`, `DisabledReason`, `ExitGlyph`, `ReadOnlyHint`, `FormPart` (`FORM_SELECT_CLASS`), `DateTimeInput`, `DecimalInput`, `PersonName`, `BackdateOverlapList`, `formatShortDateTime`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| F1 | `src/features/finance/finance-page.tsx` | 50 → ~60 | `PageHeader eyebrow="Configuration" title="Valuation"`, no `titleAside`, no `actions`; `FinanceAreaTabs` (F2); the tab; `PageFootStrip` ("Exchange rates" on policies, "Demand" on exchange rates) |
| F2 | `src/features/finance/components/finance-area-tabs.tsx` | 19 → ~25 | `AreaTabs end={<ValuationRatesLink />}` |
| F3 | `src/features/finance/components/valuation-rates-link.tsx` | 21 → ~20 | A flat link "Profile valuation rates" with `ExitGlyph` (no button, no eye icon), same gate (`canViewAnalysis`), same `data-testid` and `title` |
| F4 | `src/features/finance/finance-header-actions.tsx` | 38 → ~40 | Renamed role: `FinanceCardActions({ tab })` rendered in each card head (Read-only hint or the add button for finance maintainers); file name kept |
| F5 | `src/features/finance/policies/policies-tab.tsx` | 45 → ~50 | `NotApprovedBanner` words of ruling 3 (finance approver); `Section framed title="Policy versions" titleHidden actions={<FinanceCardActions tab="policies"/>} help={policiesHelp(…)}`; `ApprovedInfo` leaves |
| F6 | `src/features/finance/policies/policy-table.tsx` | 60 → ~85 | Columns Version (`PolicyVersionCell`: "Version n" + `PolicyStatusBadge` (F7) + "In force") · Valid (`formatShortDateTime` range; "From the start" for the seeded start; full instants in `title`) · Default valuation view · Reporting currencies (`currenciesLabel` → "IRR and USD" / "None") · Author (`PolicyPerson`); narrow: one `StackedCell` column; `policy-row`, `policy-status` kept |
| F7 | `src/features/finance/components/policy-status-badge.tsx` (new) | — → ~25 | `StatusBadge` from `POLICY_STATUS_TONES` (approved success with glyph; unapproved, placeholder neutral); words `POLICY_STATUS_LABELS`; `data-testid="policy-status"`, `data-status` |
| F8 | `src/features/finance/model/policy-status.ts` | 28 → ~30 | `currenciesLabel` joins with " and " |
| F9 | `src/features/finance/fx/fx-rates-tab.tsx` | 56 → ~60 | `PageBand label="Exchange rates scope" summary`: `BandSelect id="fxPairFilter" label="Currencies"` ("All currency pairs"), `id="fxStateFilter" label="State"` ("All states"), `sm:w-56`; `Section framed title="Exchange rates" titleHidden actions help` |
| F10 | `src/features/finance/fx/fx-rate-table.tsx` | 64 → ~80 | Columns Currencies · Version ("Version n" + `VersionStateBadge` + `ProvisionalRateBadge` as a warning `StatusBadge` + "In force") · Rate (tabular, no `font-mono`) · Valid (short) · Rate table · Source ("Not stated"); narrow stacked; `fx-row`, `fx-type`, `fx-rate` kept |
| F11 | `src/features/finance/demand/demand-statuses-tab.tsx`, `demand-actions.tsx` | 53, 68 → ~70, ~80 | `Section framed title="Demand statuses" titleHidden actions help`; columns Product · Demand · Version ("Version n" + badges) · Valid · Evidence · Actions (only with `canApproveValuation`); "Approve" → "Approve…" with `ConfirmDialog` (ruling 9; `demand-approve` on the opening button); the author's disabled reason beside it; stacked narrow |
| F12 | `src/features/finance/policies/policy-detail-page.tsx` | 132 → split | Header (eyebrow, title "Valuation policy", `breadcrumbs={false}`, no `back`); `FinanceAreaTabs`; `PolicyBand` (F13); `PolicyVersionCard` (F14). Error / loading keep the band |
| F13 | `src/features/finance/policies/policy-band.tsx` (new) | — → ~55 | `PageBand label="Valuation policy" summary`: `BandSelect id="policyVersion" label="Version"` over `useValuationPolicies` rows ("Version 2 · Approved"), navigates to `/finance/policies/:id`; end "All policy versions ↗" (`/finance?tab=policies`) |
| F14 | `src/features/finance/policies/policy-version-card.tsx` (new; from `PolicyView` / `PolicyFacts`) | — → ~120 | `Section framed title="Version n"`: `titleAside` `PolicyStatusBadge` + "In force"; actions `PolicyApprove` (primary) and "New version from this" (outline, `policy-copy`); help; `RevaluationQueued`; four `FactGroup`s of ruling 11; with Ask 55.2 the hidden settings (`policySettingsOf(body)`, F15) in their groups; dates with the year; `policy-detail` kept |
| F15 | `src/features/finance/model/policy-settings.ts` (new) | — → ~90 | `policySettingsOf(body, impactCodes)` → ordered groups of `{ label, text }`: every stored setting in words (labels maps), "Not stated: valuation uses <default>" for an absent `fxRateType` / `fxDateRule`, impact codes "Q-SCR · Off-spec scrap" (`IndependentCodes`' lookup), "None" when empty; no business rule beyond the labels |
| F16 | `src/features/finance/policies/policy-approve.tsx` | 62 → ~65 | The author's state shows `SEPARATION_OF_DUTIES_HINT` beside the disabled button (`DisabledReason`), not only on hover; dialog words unchanged |
| F17 | `src/features/finance/policies/policy-new-page.tsx`, `policy-form.tsx`, `economic-fields.tsx` | 52, 131, 87 → ~60, ~130, ~90 | Header (eyebrow, "New policy version", no ⓘ, no `back`); with `?from=` a `BandReadOnlyField` "From version 2" + status; `Section framed title="Details" help`; `FormPart`s Valuation view · Currencies · Exchange rates · Economic view · Start · Notes in two columns; the economic `fieldset` frame removed; 40 px selects (`FORM_SELECT_CLASS`); labels "Default valuation view"; buttons unchanged; `policy-form`, `economic-fields`, `policy-save` kept |
| F18 | `src/features/finance/fx/fx-rate-detail-page.tsx` | 81 → ~70 | Header (eyebrow, "Exchange rate", no breadcrumb, no `back`); `FinanceAreaTabs current="fx"`; `FxRateBand` (F19); `FxRateCard` (F20) |
| F19 | `src/features/finance/fx/fx-rate-band.tsx` (new) | — → ~55 | `PageBand label="Exchange rate" summary`: `ObjectSearchSelect mode="single" label="Exchange rate"` over the exchange-rate pages ("USD → IRR · Version 1 · Economic"); end "All exchange rates ↗" (`/finance?tab=fx`) |
| F20 | `src/features/finance/fx/fx-rate-card.tsx` (new) | — → ~90 | `Section framed title="Version n"`: badges; action "Approve…" (from `FxVersionActions`, the author's reason beside it); help (the provisional note, approval, supersede); facts Rate · Valid · Rate table · Source · Drafted by (`PersonName`, when `createdBy`) · Approved (with the year, self badge); "Retire…" (destructive look) apart at the foot; `RevaluationQueued`; `fx-detail` kept |
| F21 | `src/features/finance/fx/fx-version-actions.tsx` | 86 → ~90 | Split into `FxApproveAction` (head) and `FxRetireAction` (foot); confirmations, supersede choice and refusals unchanged; `fx-actions`, `fx-approve`, `fx-retire`, `fx-supersede` kept |
| F22 | `src/features/finance/fx/add-fx-rate.tsx`, `fx-rate-form.tsx`, `model/fx-form.ts` | 37, 88, 66 → ~37, ~92, ~70 | `info` as the description line (ruling 14); `compact` removed; "From" with hint "1 unit of this currency"; "Valid until" hint; "Source" required (`validateFxForm`: "Name the source of this rate.") with its hint (Ask 55.3) |
| F23 | `src/features/finance/demand/add-demand-status.tsx`, `demand-status-form.tsx` | 40, 91 → same | `info` as the description line; `compact` removed |
| F24 | `src/features/ux-kit/labels/planning-labels.ts` | — | `DEMAND_STATUS_LABELS`: "Sold out: lost output is a lost sale", "Not sold out: stock covers demand". The column and field label "Default valuation view" is set in F6, F14 and F17 (the `DEFAULT_BASIS_LABELS` values stay) |
| F25 | `src/features/finance/model/finance-help.ts` (new) | — → ~110 | `policiesHelp`, `fxRatesHelp`, `demandHelp`, `policyVersionHelp`, `policyFormHelp`, `fxRateHelp` → `CardHelpContent`; one shared "What approval does" part (the old `RecalculationNotice` text); eyebrows "Valuation", "Valuation policy", "Exchange rate"; no "server", "worker", "engine" |
| F26 | `src/api/v2/types/valuation.ts` | +3 | `inForce?: boolean` on `ValuationPolicyView`, `FxRateView`, `DemandStatusView` |
| F27 | `src/app/routes/administration.tsx` | 132 → ~136 | `gateEyebrow: 'Configuration'` on `/finance` and its three sub-routes |

Every touched component stays under 150 lines.

## Tests to write first

T1 — `src/features/finance/page55-valuation-list.test.tsx` (new; `FinancePage` at `/finance`; fixtures: HDPE-TRAIN's policy versions 2 (approved, `inForce: true`, Darya, from 2026-10-17T02:30Z) and 1 (approved, `createdBy: null`); the USD → IRR rate; two demand statuses (one approved, one draft by darya))
- `header`: eyebrow "Configuration" above "Valuation"; no `recalculation-notice`, `valuation-rates-link` or `policy-new` inside the `header` element.
- `tab row`: links "Valuation policy" (current, selected-surface class), "Exchange rates", "Demand"; `valuation-rates-link` at the row's end with `[data-exit-glyph]` and href `/setup/profiles`; foot strips "Next: Exchange rates" / "Next: Demand" / none.
- `policy card`: `policy-new` and "About this card: Policy versions" in its head for darya (finance maintainer), the Read-only hint for a viewer, neither for reza; the help contains "Approving revalues the periods it covers".
- `policy columns`: Version · Valid · Default valuation view · Reporting currencies · Author; version 2 reads "Version 2" with `policy-status` `data-status="approved"` as a status badge (glyph, not a filled primary) and "In force"; Valid reads "17 Oct 06:00 – open-ended"; version 1 reads "From the start – open-ended" and "System"; currencies "IRR and USD".
- `no approved version`: the alert `policy-banner` `data-approved="false"` reads "a finance approver who did not write the version" and not "manager approver".
- `exchange rates`: group "Exchange rates scope" with comboboxes "Currencies" ("All currency pairs") and "State" ("All states"); choosing a pair writes `pair`; the row reads "USD → IRR", "Version 1" with "Approved" and "In force", "1 USD = 600,000 IRR" (no `font-mono`), "1 Oct 00:00 – open-ended", a missing source "Not stated".
- `demand`: "Sold out: lost output is a lost sale"; Version column; kamran sees "Approve…" on the draft and the confirmation "Approve the demand status of HDPE grade B?"; confirming posts `{ action: 'approve' }` and shows the revaluation line; darya on her own draft sees no Actions (not an approver); admin on a draft by darya: enabled; reza: no Actions column.
- `phone`: narrow → the band is one button; each table one stacked column.

T2 — `src/features/finance/page55-policy-version.test.tsx` (new; `PolicyDetailPage` for version 2 with a v3 body: `fxDateRule: 'period_average'`, `fxAverageMaxDeviation: '0.05'`, `qualityDispositions` for two codes, `defaultQualityDisposition: 'none'`, `manualLineHours: true`; and an older body without `fxRateType`)
- `header and band`: eyebrow, h1 "Valuation policy"; no breadcrumb, no "Back to Valuation policy"; combobox "Version" reading "Version 2 · Approved"; choosing version 1 navigates; "All policy versions" with `[data-exit-glyph]` → `/finance?tab=policies`.
- `card`: heading "Version 2" with the status badge and "In force"; groups "Views and currencies", "Exchange rates", "Economic view", "Record" in order; "Default valuation view" reads "Contribution margin"; "Approved" reads "18 Oct 2026 15:40 · Kamran".
- `every setting` (Ask 55.2): "Refuse the average beyond" "0.05"; "Quality losses without a mapped code" "None: unmapped quality losses stay unvalued"; "Quality codes by disposition" lists "Scrap: Q-SCR · Off-spec scrap"; "Manual downtime lines" "Get an hourly cost for the hours of their evidenced events"; the older body reads "Not stated: valuation uses Economic (treasury conversion basis)".
- `approve`: kamran on a not-approved version opens "Approve version 3?" (words unchanged); darya on her own sees the button disabled and "You authored this: another approver must approve it (separation of duties)." beside it; admin allowed.

T3 — `src/features/finance/page55-fx-rate.test.tsx` (new; `FxRateDetailPage`)
- `header and band`: eyebrow, h1 "Exchange rate"; combobox "Exchange rate" reading "USD → IRR · Version 1 · Economic"; "All exchange rates" → `/finance?tab=fx`.
- `card`: "Version 1" with "Approved", "In force"; facts "1 USD = 600,000 IRR", "1 Oct 2026 00:00 – open-ended", "Economic (treasury conversion basis)", the source, "Drafted by Darya", "18 Oct 2026 15:59 · Kamran"; "Retire…" below the facts, not in the head; a provisional rate shows the warning badge "Provisional" and its text in the help.
- `retire and approve`: unchanged requests and confirmations (`fx-approve`, `fx-retire`, `fx-supersede`).

T4 — `src/features/finance/page55-forms.test.tsx` (new)
- `policy form`: h1 "New policy version"; parts Valuation view · Currencies · Exchange rates · Economic view · Start · Notes; no `fieldset` with a border class; every select `h-10`; `?from=` shows "From version 2" in a read-only band; the POST body keys unchanged.
- `exchange-rate draft` (Ask 55.3): "Source" required; saving without it shows "Name the source of this rate." and posts nothing; with it posts `source`; inputs `h-10`; the description line "A finance approver other than you approves it before valuation uses it.".
- `demand draft`: inputs `h-10`; the description line.

T5 — `src/features/finance/model/policy-settings.test.ts`, `model/finance-help.test.ts` (new)
- groups and words for v1 (placeholder), v2 (no v3 fields) and v3 bodies; help parts in order without the banned words.

T6 — `src/app/routes/route-gates.test.tsx` (extend)
- `/finance`, `/finance/policies/new`, `/finance/policies/:policyId`, `/finance/fx/:fxId` carry `gateEyebrow: 'Configuration'`.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/finance/finance-cleanup.test.tsx` (lines 61–142) | ⓘ beside the title → the cards' helps; the link "beside it" → the tab row's end; "stacked h-9 filters" → band selects by accessible name; dialogs `h-9` → `h-10`, the ⓘ → the description line; "Retire asks first" kept; the empty texts kept |
| `src/features/finance/finance-area-tabs.test.tsx` | Tab classes (`tabLinkClass`); "a visible Back to Valuation policy" → "All policy versions" in the band |
| `src/features/finance/finance-flows.test.tsx`, `finance-save-feedback.test.tsx` | Demand approve needs the confirm click; the exchange-rate form needs a source; run all |
| `src/features/finance/finance-qa-fixes.test.tsx`, `finance-model.test.ts` | M2, L19, L20, L21 unchanged; `currenciesLabel` "IRR and USD" (L-test if any) |
| `src/features/ux-kit/errors/field-vocabulary.test.ts` | Unchanged policy field names; run |
| `src/app/routes/route-gates.test.tsx` | T6 |
| `e2e/finance-valuation.spec.ts`, `e2e/test-utils/finance-world.ts`, `e2e/personas/manager-4-finance-flags.spec.ts`, `masterdata-4-finance-refusals.spec.ts`, `viewer-2-refusals.spec.ts`, `operator-scope-and-roles.spec.ts`, `hdpe-governance.spec.ts`, `e2e/a11y.spec.ts` | Test ids stay; demand approve and the exchange-rate source need their new steps; label lookups by accessible name. Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageHeader`, `PageBand`, `BandSelect`, `BandReadOnlyField`, `ObjectSearchSelect`, `PageFootStrip`, `Section framed`, `CardHelp`, `DataTable`, `StackedCell`, `StatusBadge`, `VersionStateBadge`, `SelfDecisionBadge`, `ApproveButton`, `ConfirmDialog`, `DisabledReason`, `ExitGlyph`, `ReadOnlyHint`, `FormPart`, `DateTimeInput`, `DecimalInput`, `PersonName`, `PolicyPerson`, `RevaluationQueued`, `FinanceRefusalAlert`, `BackdateOverlapList`, `CommissioningBackdateFields`, `ImpactCodePicker`, `AreaTabs` (page 53), `FormDialog` (page 52).

Shared changes, said once (owner rule "change everywhere and say so"):
- `DEMAND_STATUS_LABELS`: plain words; used only by this page's demand tab and dialog.
- `AreaTabs` and `FormDialog`: changed on pages 53 and 52; this page only opts into `end`.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Ask 55.1 (a):** `inForce` on the policy, exchange-rate and demand-status views (`v2/valuation/valuation-v2.view.ts`): the newest approved policy covering now; per currency pair and rate table; per product; additive; OpenAPI snapshot (`npm run openapi:v2:update`).
- **Ask 55.3 (a):** `FxRateCreateDto.source` from `@IsOptional` to `@IsNotEmpty` (`v2/valuation/valuation-v2.dto.ts`); a contract change, OpenAPI snapshot; existing rows untouched (they read "Not stated"; the existing text-correction endpoint can add a source, audited).
- **Policy versions in the Pending approvals inbox:** a not-approved policy version never reaches it, while exchange rates and demand statuses do (`approval-catalog.ts`). For page 41 or the owner.
- **Text corrections on screen:** the server corrects an approved record's source, evidence, notes or backdate reason (`finance-text-corrections-v2.controller.ts`); offering it is a capability for the owner, not proposed here.
- **Valuation rates on the Valuation page:** Ask 55.4 (b), not built under the Recommended answer.
- **Records outside this folder** at the records step: `word-changes.md` (ruling 15), `changes-tracker.md`, the `page-order-rest.md` tick, `plans/DECISIONS.md` (Asks 55.1–55.4).
- **Live captures and plant e2e:** on the :8071 preview, after the owner's go for any seeding (a not-approved policy version, a draft exchange rate, demand statuses; CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `finance` (page55-*, finance-*), `ux-kit/labels`, `ux-kit/errors`, `app/routes` (route-gates).
- [ ] Screenshots on the :8071 preview: HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night, the three tabs, policy version 2, the new-version form and the USD → IRR rate; reza, sara, leila, farid, neda, omid at 1440, and darya and kamran (money roles, pla-sme R1); the demo plant at 1440 and 390; one help dialog; the demand approve confirmation; the phone sheet. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Valuation" + ⓘ + "Profile valuation rates" + add button | eyebrow "Configuration", title "Valuation"; the link at the tab row's end; add buttons in the cards |
  | Alert | "… until a manager approver with access to the whole plant …" | "… until a finance approver who did not write the version …" |
  | Policy list | Version · Status · Reporting currencies · Default basis · From · Author | Version (with status, in force) · Valid · Default valuation view · Reporting currencies · Author |
  | Settings | "Default management view" | "Default valuation view" |
  | Validity | "2026-10-01 00:00 – ongoing" | "1 Oct 00:00 – open-ended" |
  | Demand | "Sold out (demand constrained)" · "Not constrained (inventory covers demand)" | "Sold out: lost output is a lost sale" · "Not sold out: stock covers demand" |
  | Source | "—" · optional | "Not stated" · required on new drafts |
  - A `changes-tracker.md` entry; the `page-order-rest.md` tick for page 55.
  - A local commit on `feat/forge-redesign`.
