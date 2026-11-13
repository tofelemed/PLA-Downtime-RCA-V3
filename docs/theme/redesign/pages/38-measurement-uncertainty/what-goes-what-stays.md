# Page 38 — Measurement uncertainty (`/measurement-uncertainty`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP:** Daily operations is outside the standing approval D12 (owner, 13 Nov 2026: "Propose Daily ops 29–38 (Recommended)"), so every owner-level choice is an **Ask** with a Recommended answer (list at the end), and my layout and wording calls are **Rulings**. A budget becomes the unit's reconciliation tolerance, which decides how much of a shortfall may close as a tolerance adjustment; anything that changes an approval, an adoption or what the record shows for audit is an Ask. Nothing is built.

Sample: `sample.html`, with `?state=empty` (HDPE-TRAIN as captured: no budget), `&budgets=three` (a budget waiting for approval, one in force, one ended), `&form=new` (the new budget form), `&role=reza | sara | leila | arman | farid | author`, `&overdue=1` (review date passed), `&dialog=adopt` (the adoption confirmation), `&help=list | form`, `&error=list`, `&w=390`, `&theme=night`. The default shows the demo plant's one budget. SME & functional check: `sme-check.md` (pla-sme). Build list: `build-tasks.md`.

Figures:
- **Demo plant** (the default), read from `evidence/pages-demo/38-measurement-uncertainty/before-demo/` (1440 and 390): unit100, budget "pellet_outlet", In force from 2026-10-13 02:30 (UTC), u_c 0.500 t, k 2.00, U 1.000 t; components "Demo: pellet transfer totalizer, standard uncertainty" (Meter / totalizer, |c·u| 0.300, 36.0 %) and "Demo: packaging scale, standard uncertainty" (Scale, 0.400, 64.0 %); calibration "Demo: CAL-HDPE-2026-09 (synthetic certificate reference)", review due 2027-02-10 02:30; proposed by Sara Nouri, approved by Kaveh Ahmadi; "Use as tolerance…" for the demo manager.
- **HDPE-TRAIN** (`&state=empty`), from `evidence/pages/38-measurement-uncertainty/before/` (admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid at 1440): unit "HDPE Extruder 1", no budget.
- Each component's u and c, the correlation, the proposal and decision times, the waiting and ended budgets and the form's typed values are **illustrative**, from the code and the test fixtures (`uncertainty-page.test.tsx`: "reactor_outlet", FT-101 and Packing scale, 3 t each, u_c 4.243 t, U 8.485 t), marked in the sample.
- No figure was read from the app or the API for this proposal; nobody signed in.

## What is there today (code)

Code (frontend under `src/features/measurement-uncertainty/`):
- `uncertainty-page.tsx` (`UncertaintyPage`, `UncertaintyScreen`, `UnitBudgets`, `INFO`);
- `components/`: `budget-card.tsx` (`STATE_LABELS`), `budget-result.tsx`, `budget-actions.tsx`, `budget-form.tsx`, `components-editor.tsx`, `correlations-editor.tsx`;
- `model/budget-form.ts` (`COMPONENT_KINDS`, `COMPONENT_KIND_LABELS`, `emptyBudget`, `validateBudget`, `previewBody`, `budgetBody`);
- shared: `ReportCard` (pla-analytics, with its `info` ⓘ), `NativeSelect` (integration console), `ApproveButton` + `approvalAccess`, `ReasonConfirm`, `ConfirmDialog`, `DateTimeInput`, `DecimalInput`, `FormField`, `Quantity`, `PlantTime`, `SelfDecisionBadge`, `useUserNames`, `useNumberFormat`, `usePlantTimezone`.
- Related, not changed here: the period page's tolerance badge and its justification (`plan-dashboard/components/tolerance-badge.tsx`, page 10) and the bridge review panel's limit justification read the adopted budget; the approvals inbox lists budgets waiting for approval and links to `/measurement-uncertainty?unitId=<unit>#uncertainty-budget-<id>`.

Server (`server/pro-act-backend/src/v2/uncertainty/`, `src/uncertainty/`): `GET /v2/uncertainty-budgets?unitId=` (newest effective first, 200 per unit), `GET /:id`, `POST /preview` (writers; nothing stored), `POST /` (propose; writers: production engineer, integration admin, production accountant, manager approver, metrology approver), `POST /:id/approve` and `/reject` (metrology approver, never the author; a reason on reject), `POST /:id/adopt-as-tolerance` (production accountant or manager approver, never the author; the budget approved, in force and not past its review; writes the unit's next `reconciliation_tolerance` version, absolute, value = U, effective now; takes an optional note the screen never sends). Every plant member who reaches analysis pages reads.

| Region | Controls and content |
|---|---|
| Header | h1 "Measurement uncertainty"; right: "New budget" (primary, small; writers, once a unit is chosen) |
| Unit field | Label "Unit" over a native select (max 24 rem, 36 px), the first unit by default; `?unitId=` read once (the approvals link), not written back on change |
| New budget form (while drafting) | A bordered box above the list: Measurement boundary (placeholder "reactor_outlet"; letters, digits, _ . -), Unit ("t"), Coverage factor k ("2"); fieldset "Components (standard uncertainty, one standard deviation, in t)": rows of Kind (native, 36 px), Name ("e.g. FT-101 totalizer"), Standard uncertainty ("u"), Sensitivity ("c = 1"), Remove (disabled on the last row, no reason); "Add component"; fieldset "Correlations (optional; components are independent unless stated)": First component, Second component, coefficient ("r"), Remove; "Add correlation" (disabled under two components, no reason); "Compute" (outline) → the result or "The budget cannot be computed"; Calibration evidence ("Calibration certificates, test reports"), Further evidence (optional), Takes effect, Next review (date-time fields), Note (optional); "The budget was not saved"; "Propose budget" (primary), Cancel. Changing the unit closes the form without asking |
| Card "Uncertainty budgets" | `ReportCard` title, ⓘ ("One budget per measurement boundary … The server combines the standard uncertainties … Unaccounted figures are always published.") and a count ("0", "1"); loading and error with Retry; empty "No uncertainty budget for this unit" / "Its reconciliation tolerance stays at zero until a budget is approved and adopted." |
| A budget | A bordered box inside the card: h3 boundary ("pellet_outlet"); badge "In force" (primary fill) or the state word (outline: "Waiting for approval", "Approved", "Rejected"); "Review overdue" (warning, glyph); "From 2026-10-13 02:30 until …". Result: "Combined standard uncertainty u_c 0.500 t", "Coverage factor k 2.00", "Expanded uncertainty U = k·u_c 1.000 t" (bold), "Covariance term" when not 0. Table Component (name + kind in brackets) · \|c·u\| · Share of variance ("—" when not available), its own small header look. "Calibration: … · evidence · review due 2027-02-10 02:30". "Proposed by Sara Nouri · approved by Kaveh Ahmadi: reason" + self-decision badge. The note. Actions: "Approve" (metrology approver; the author gets it disabled with a tooltip), "Reject…" (reason required), "Use as tolerance…" (outline; adopters, in force, not past its review, not the author — otherwise not shown) with "Make the expanded uncertainty the unit's tolerance?" ("A new reconciliation tolerance version for this unit takes effect now: absolute, 1.000 t. Unaccounted figures are still published; periods already calculated keep their version."); refusals; "Tolerance version 3 is in force for the unit." after adopting |
| Foot strip | None |

Seen in the before captures: HDPE-TRAIN has one unit and no budget; every persona but omid sees the empty card, with "New budget" for admin, reza, sara and leila and without it for farid and neda. The demo plant (manager) shows one in-force budget with "Use as tolerance…". At 390 "New budget" wraps under the title, the result rows and the table fit, the calibration line wraps to four lines. No sideways scroll.

### By role (code read; the before captures confirm the personas shown)

- **admin** (SuperAdmin): New budget, Approve and Reject (SuperAdmin may decide its own), Use as tolerance.
- **arman** (metrology_approver; not in the captures): New budget; Approve and Reject on budgets he did not write; no adoption.
- **sara** (production_accountant), **reza** (manager_approver): New budget; "Use as tolerance…" on an in-force budget they did not write; on a waiting budget a disabled "Reject…" with no reason and no Approve.
- **leila** (production_engineer), **mina** (integration_admin): New budget; the same disabled "Reject…".
- **farid**, **neda**, **darya**, **kamran** and read-only roles: read; the same disabled "Reject…" on a waiting budget.
- **omid** (operator): "No access: Your roles in this plant do not include Measurement uncertainty." (route gate `canViewAnalysis`).
- No money on the page.
- Plants: the budget and tolerance rules do not depend on the accounting mode; HDPE-TRAIN (declared) has no budget, the demo plant (computed) has one.

### Items hidden today

- **Each component's own inputs**: its standard uncertainty u and sensitivity c (only the product |c·u| shows), and the **correlations** with their coefficients r (only the covariance term, when not 0). A metrology approver checks a budget from these (Ask 1).
- **When** the budget was proposed and when it was approved or rejected (both stored; Ask 1).
- **Whether a budget is the unit's tolerance**, and the unit's tolerance in force at all: neither is in this page's data; the period page shows the tolerance of each revision (Ask 2).
- **The note** that the adopt command accepts and stores with the new tolerance version: the confirmation has no field for it (Ask 3).
- Why "Use as tolerance…" is missing on an in-force budget (its author, or its review date has passed) and why "Reject…" is disabled.
- The list order (newest effective first) and the limit (200 per unit).
- The chosen unit is not kept in the address after a change.

### Repetitive text

- The count beside "Uncertainty budgets", then "No uncertainty budget for this unit" under it.
- Label "Unit" over a select whose value names the unit; the form's "Unit" means the unit of measure — one word, two meanings on one screen.
- The ⓘ paragraph and the empty text both say how a budget becomes the tolerance.

### Defects found while reading

1. "New budget" in the header (owner header rule: eyebrow and title only).
2. The unit is a labelled 36 px native select outside a band, and not in the address after a change.
3. Three frame looks and nested frames: the card, a bordered box per budget inside it, the form's own box; an ⓘ toggletip instead of one help button (D10, X20, §7).
4. "The server combines …" in the ⓘ (no "server" on screen or in help).
5. "In force" is a primary-filled badge (not a status look, X13); the other states are outline badges with no tone or glyph; an approved budget that a later one has ended still reads "Approved".
6. The components table has its own header look (§13 rule 1), the contribution has no unit (M2), and an unavailable share reads "—".
7. Dates and times in the entry form ("2026-10-13 02:30", "review due 2027-02-10 02:30").
8. Disabled buttons that do not say why: "Reject…" for every role that cannot decide (read-only roles included); "Approve" for the author only in a tooltip; "Use as tolerance…" disappears for the author and after the review date.
9. Changing the unit while drafting throws the typed budget away without asking (shared unsaved-changes guard).
10. The form mixes 36 px native selects with 40 px inputs, has no titled parts, and says nothing when "Remove" or "Add correlation" is disabled; component and correlation errors have no danger border (X24).
11. The empty text claims "Its reconciliation tolerance stays at zero until a budget is approved and adopted." The page does not read the unit's tolerance; a tolerance version can carry another value without a budget (pla-sme check M6: a statement must be the figure it names).
12. At 390, with Ask 1's columns, the components table would scroll sideways (X16).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 3 | The ⓘ beside "Uncertainty budgets" | The card's help, reworded without "server" (ruling 18) |
| — | The count beside the title | Nowhere: the list is the count (ruling 4) |
| — | Label "Unit" above the select | The band's unit field, named "Unit" for screen readers (ruling 2) |
| 11 | "Its reconciliation tolerance stays at zero until a budget is approved and adopted." | "An approved budget becomes the unit's absolute tolerance only when someone adopts it." (ruling 17) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 + "New budget" → eyebrow "Daily operations" + "Measurement uncertainty" (ruling 1) |
| 2 | Unit | Labelled native select → the band's unit field, kept in the address (`?unitId=`) (ruling 2) |
| 1 | "New budget" | Header → the head of the "Uncertainty budgets" card, primary, writers (ruling 4) |
| 3 | Budgets | Bordered boxes inside the card → blocks separated by a rule (ruling 5) |
| 5 | State badge | Primary fill / outline → one status badge with tone, glyph and word; "Ended" for an approved budget a later one ended (ruling 6) |
| 6 | Components table | Own header, no unit → the shared table look, units in the headings, "Not available" (ruling 8) |
| — | Inputs and times | Hidden → u and c per component, the correlations, proposed and decided times (**Ask 1**, rulings 8, 10) |
| 7 | Dates | "2026-10-13 02:30" → "13 Oct 02:30"; "10 Feb 2027" (ruling 19) |
| 8 | Approve / Reject / Use as tolerance | Disabled or missing without a word → one access rule for Approve and Reject (hidden when the role cannot decide; the author's reason beside them), "Use as tolerance…" disabled with its reason (ruling 12) |
| — | Adoption note | None → an optional note in the "Use as tolerance…" confirmation (**Ask 3**, ruling 25) |
| — | Tolerance in force | Not shown → a line per unit and an "Adopted as tolerance" badge, once the server sends them (**Ask 2**, backend; ruling 24) |
| 10 | New budget form | A bordered box → the card "New uncertainty budget" with titled parts, 40 px controls, disabled reasons, danger borders (ruling 14) |
| 9 | Unsaved draft | Dropped on a unit change → the shared guard asks first (ruling 15) |
| — | Form "Unit" | "Unit" → "Unit of measure" (ruling 16) |
| 12 | Phones | Components table → stacked rows below 640 px (ruling 20) |

## What stays

- The route, the gate (`canViewAnalysis`; omid's "No access"), "Choose a plant to see its measurement uncertainty." with no plant, the page width (wide).
- The unit list (`useUnits`), the first unit by default, `?unitId=` as the deep link; the anchor `uncertainty-budget-<id>` and its highlight label "the uncertainty budget", which the approvals inbox links to.
- One `GET /v2/uncertainty-budgets?unitId=` per unit, the server's order; preview, propose, approve, reject and adopt commands with their bodies and idempotency.
- Every figure of a budget (u_c, k, U, the covariance term when not 0, each contribution and share), at 3 decimals with the budget's unit; the boundary as stored; the effective span; "Review overdue" (warning with its glyph, D17); calibration, further evidence, review date; proposer, decider, the decision reason and the self-decision badge; the note.
- Approve, Reject… (with its required reason and "The author sees your reason; the budget in force stays as it is."), Use as tolerance… with its confirmation text, the refusals ("The decision was not saved", "The tolerance was not changed"), "Tolerance version 3 is in force for the unit.".
- Every form field, default (boundary empty, unit of measure "t", meter and scale components with c = −1 on the scale, k = 2, takes effect now), placeholder, validation message, Compute and its refusal, "Propose budget" and Cancel.
- Sizes and density (D2-2).
- Names read by tests and e2e: `measurement-uncertainty`, `budget-unit` (now on the band field), `budget-new`, `budget-section`, `budget-empty`, `budget-list`, `budget-card` (`data-state`, `data-in-force`), `budget-review-overdue`, `budget-result`, `budget-combined`, `budget-expanded`, `budget-approve`, `budget-reject`, `budget-adopt`, `budget-adopted`, `budget-form`, `budget-components`, `budget-component`, `budget-add-component`, `budget-correlations`, `budget-compute`, `budget-save`; the field labels "Name", "Standard uncertainty", "Sensitivity", "Kind"; the heading "Uncertainty budgets" (h2); "About Uncertainty budgets" becomes "About this card: Uncertainty budgets".

## Asks for the owner (Recommended answers marked)

1. **Ask (owner, audit): Show the budget record in full — each component's standard uncertainty u and sensitivity c, the correlations with their coefficient r, and when the budget was proposed and decided — all stored, hidden today?** — Options: (a) yes: two columns before the contribution ("Standard uncertainty u (t)", "Sensitivity c"), one line under the table per correlation ("Correlated: FT-101 and Packing scale, r = 0.50"), and the times on the decision line ("Proposed by Sara Nouri · 13 Oct 09:10 · approved by Kaveh Ahmadi · 13 Oct 11:02"); (b) only the inputs, no times; (c) keep as today. — **Recommended: (a).** — Why: an uncertainty budget is checked from its inputs: GUM practice (JCGM 100:2008 §8, NIST TN 1297) tabulates each input's standard uncertainty, sensitivity coefficient and contribution, and the metrology approver (arman) approves what he cannot check today; the maker–checker record (owner 15 Oct 2026, ISO/IEC 17025 ownership) is complete only with when each step happened. It adds figures, so it is the owner's. — Cost if wrong: two columns and one line per budget.
2. **Ask (owner): Show the unit's tolerance in force on this page, and which budget (if any) it was adopted from?** — Options: (a) yes, as a backend follow-up: the page reads the unit's tolerance in force (mode, value, version, since when, the budget it came from) and shows one line above the budgets ("Tolerance in force: absolute 1.000 t, from pellet_outlet, version 3 since 14 Oct" / "Tolerance in force: none (zero)") and an "Adopted as tolerance" badge on that budget; until it ships, the help says where the tolerance shows today (each period's Reconciliation tab); (b) no: the period page stays the only place. — **Recommended: (a).** — Why: "approved" and "in force" do not mean "used": only an explicit adoption makes a budget the tolerance (E4), and today a reader cannot tell from this page whether the unit's tolerance is justified, which is the page's question (pla-sme personas: arman, sara); the page holds no such data, so it is an additive read on the server (OpenAPI snapshot). It adds a figure, so it is the owner's. — Cost if wrong: one backend read and one line; under (b) readers open a period to learn the tolerance.
3. **Ask (owner, audit): Add an optional note to the "Use as tolerance…" confirmation (the command already takes and stores it with the new tolerance version)?** — Options: (a) yes, one optional "Note" field in the dialog, sent only when filled; (b) no. — **Recommended: (a).** — Why: a change of the unit's tolerance changes how every later period closes; the reason for it belongs in the record (pla-sme invariant 19, audit), and the server already keeps it. It adds an input, so it is the owner's. — Cost if wrong: one optional field.

## Rulings

1. **Ruling: the header is the eyebrow "Daily operations" (the sidebar section) and the title "Measurement uncertainty"; "New budget" leaves it (ruling 4).** — Owner header rule. — Cost if wrong: none.
2. **Ruling: the band (`PageBand label="Measurement uncertainty scope"`) holds the unit field: `ObjectSearchSelect mode="single"` named "Unit", `widthClass="sm:w-80"`, the first unit by default, `testId="budget-unit"`; a change writes `?unitId=` (replace) and the address is read on load, so the approvals link still opens its unit. One control, so the band does not fold below 640 px (the field is its own summary); no far-end link (none today).** — Owner band rule (object selector first, unlabelled); X2 needs a fold only where several controls would wrap. — Cost if wrong: a summary button on phones.
3. **Ruling: no tabs, no views row, no foot strip.** — One question: which budgets justify this unit's tolerance, and what waits for a decision. — Cost if wrong: none.
4. **Ruling: the list is the report card "Uncertainty budgets" (`Section framed`) with "New budget" (primary, add glyph, writers, once a unit is chosen) and the help button last in its head; the count goes.** — X20, D10; each fact once; the button sits with the list it adds to and stays on screen at 390. — Cost if wrong: one button moves.
5. **Ruling: each budget is a block inside the card, separated from the next by a rule, with no frame of its own; `id="uncertainty-budget-<id>"` and the highlight label stay on the block.** — §7 (no nested decorative frames). — Cost if wrong: none.
6. **Ruling: the budget head is the boundary as stored (h3), then one status badge from a shared `BUDGET_STATE_TONES` with its glyph: "Waiting for approval" (info, like a submitted version), "In force" (success), "Approved, not yet in force" (info: approved, not in force, no end), "Ended" (neutral: approved and ended by a later budget), "Rejected" (neutral); "Review overdue" stays a warning badge beside an approved one; then the span in the short form ("From 13 Oct 02:30", "13 Oct 02:30 – 2 Nov 10:00").** — X13, §13 rule 5 (one status, one word, one colour; the app's submitted versions are info); "Approved" for an ended budget misstates it. The state comes from the server's `state`, `inForce` and `effectiveTo`; nothing is compared with the clock. — Cost if wrong: words and tones of one map.
7. **Ruling: the result keeps its rows at ≥ 1024 px in a left column beside the components table: "Combined standard uncertainty (u_c)", "Coverage factor (k)", "Expanded uncertainty (U = k·u_c)" (bold), "Covariance term" when not 0; values at 3 decimals with the unit; one column below 1024 px.** — Owner rule (keep figures, regroup); metrology needs the third decimal (D16's two decimals apply to tonnes of loss, not to uncertainties). — Cost if wrong: none.
8. **Ruling: the components table takes the shared table look: Component · Kind · (Ask 1: Standard uncertainty u (t) · Sensitivity c) · Contribution \|c·u\| (t) · Share of variance; units in the headings; a negative c with a true minus (U+2212); an unavailable share reads "Not available"; (Ask 1) one line per correlation under it.** — §13 rule 1; M2; absence words; X8 (minus sign). — Cost if wrong: none.
9. **Ruling: the evidence line reads "Calibration: CAL-… · Further evidence: … · Review due 10 Feb 2027" (the year when not the current plant year); "Further evidence" only when stated.** — Short plant form; names its facts. — Cost if wrong: none.
10. **Ruling: the decision line reads "Proposed by Sara Nouri · approved by Kaveh Ahmadi: <reason>" (rejected: "rejected by …"), with the self-decision badge; with Ask 1, each name followed by its time ("· 13 Oct 09:10"). "Waiting for approval" budgets read "Proposed by …" only.** — Names, not ids (already); sentence case. — Cost if wrong: none.
11. **Ruling: the note keeps its line under the decision.** — Nothing removed. — Cost if wrong: none.
12. **Ruling: actions follow one access rule each, and a disabled one says why beside it: Approve (outline, approve glyph) and Reject… (outline) both hidden when the role cannot decide, both disabled for the author with "You authored this: another approver must approve it (separation of duties)." beside them (today's tooltip text, now visible); "Use as tolerance…" (outline) on an in-force budget for adopters, disabled with "You wrote this budget: someone else adopts it as the tolerance." for its author or "The review date has passed: review the budget before using it as the tolerance." after the review date; not shown on a budget that is not in force. Dialogs, reasons and refusals unchanged (Ask 3 adds the note).** — Owner rule "disabled buttons say why"; the brief "beside them"; page 19's lesson (read-only rows get no disabled control). — Cost if wrong: test ids stay; e2e of a read-only role sees no Reject.
13. **Ruling: one primary in the card: "New budget"; a budget's Approve, Reject… and Use as tolerance… are outline.** — §13 rule 7 (one primary per panel); a card can hold several waiting budgets. — Cost if wrong: Approve reads less loud for arman.
14. **Ruling: "New budget" opens the card "New uncertainty budget" (`Section framed`, its own help) above the list, in titled parts (`FormPart`): Boundary (Measurement boundary, Unit of measure, Coverage factor k); Components (rows of Kind, Name, Standard uncertainty u, Sensitivity c, Remove; "Add component"); Correlations (optional) (First component, Second component, Coefficient r, Remove; "Add correlation"); Result ("Compute" and the result or its refusal); Evidence and dates (Calibration evidence, Further evidence (optional), Takes effect, Next review, Note (optional)). Controls 40 px (`FORM_SELECT_CLASS` for the native selects); component and correlation errors give their fields the danger border (X24); "Remove" on the last component is disabled with "A budget needs at least one component."; "Add correlation" with "Add a second component first."; "Propose budget" (primary) and Cancel. Every field, default, placeholder and validation kept.** — Forms rule (titled parts, aligned columns, 40 px, one primary, every field kept); X24; disabled reasons. — Cost if wrong: none.
15. **Ruling: the shared unsaved-changes guard covers the draft: leaving the page, or choosing another unit, with typed values asks first; Cancel closes the form (asking when it has changes) and keeps the unit.** — Shared form rule; defect 9. — Cost if wrong: one prompt.
16. **Ruling: the form's "Unit" reads "Unit of measure" (field id unchanged); the components legend moves into the part's hint: "Standard uncertainty is one standard deviation, in t".** — The band's "Unit" is the production unit; one word, one meaning. — Cost if wrong: one label.
17. **Ruling: the empty state reads "No uncertainty budget for this unit" / "An approved budget becomes the unit's absolute tolerance only when someone adopts it."; a failed request shows its error and Retry, never the empty text.** — The page states only what it knows (defect 11); §13 rule 12. — Cost if wrong: one sentence.
18. **Ruling: one help per card, eyebrow "Measurement uncertainty": "About uncertainty budgets" (what it shows; how the figures fit together: u_c = √(Σ(c·u)² + 2·Σ r·(c·u)ᵢ·(c·u)ⱼ), U = k·u_c, share of variance = (c·u)² ÷ u_c², with correlations the shares do not add to 100 %; each figure; the states; from budget to tolerance: adoption is explicit, the tolerance becomes absolute and equal to U in the budget's unit of measure — not converted, so it must match the unit's production quantity —, a new tolerance version takes effect at once, periods already calculated keep theirs until recalculated, a residual within the tolerance shows as the statement's tolerance adjustment, Unaccounted loss is still published, the period's tolerance badge warns when the review date passes and turns red when the budget is missing or no longer equals U; who does what; data basis) and "About a new budget" (the parts, Compute, k = 2 for about 95 %, c = 1 by default and −1 for a reading subtracted, r between −1 and 1, who approves next). No "server".** — D10; pla-sme §4 (tolerance), standards.md (GUM, no universal percentage). — Cost if wrong: long dialogs.
19. **Ruling: dates in the short plant form ("13 Oct 02:30", "10 Feb 2027"); the zone is named once in the shell.** — Owner date rule. — Cost if wrong: none.
20. **Ruling: below 640 px the band field takes the width, the result rows one column, the components table stacked rows (`StackedCell`: name · kind; "u 0.300 t · c 1 · \|c·u\| 0.300 t"; "36.0 % of the variance"), the form parts one column. No sideways page scroll at 390.** — X16. — Cost if wrong: none.
21. **Ruling: role gates stay: writers propose; the metrology approver approves or rejects, never the author; production accounting or plant management adopt, never the author; the SuperAdmin exception; every analysis role reads; omid keeps "No access".** — pla-sme R3, invariant 19; owner 15 Oct 2026. — Cost if wrong: none.
22. **Ruling: shared changes said once: `ApproveButton` gets an opt-in visible reason (`reasonId`), used here only; `BUDGET_STATE_TONES` joins the shared tone map; `ReportCard` and `NativeSelect` are no longer used by this page (unchanged for their other callers).** — Owner rule "change everywhere and say so". — Cost if wrong: none.
23. **Ruling (with Ask 1 (a)): the inputs and times show as rulings 8 and 10 say; `budget-card` keeps its attributes; the stacked phone row carries u and c.** — See Ask 1. — Cost if wrong: see Ask 1.
24. **Ruling (with Ask 2 (a)): nothing on screen changes until the server sends the tolerance in force; the help says "The unit's tolerance in force shows on each period's Reconciliation tab." Once it does: one line at the top of the card, "Tolerance in force: absolute 1.000 t · from pellet_outlet · version 3 since 14 Oct" (or "none (zero)", or "5 % · not from a budget"), and a neutral "Adopted as tolerance" badge on that budget.** — See Ask 2. — Cost if wrong: see Ask 2.
25. **Ruling (with Ask 3 (a)): the "Use as tolerance…" confirmation keeps its text and gains "Note (optional)", sent as the command's `notes` only when filled; the period page's tolerance justification is unchanged.** — See Ask 3. — Cost if wrong: see Ask 3.
