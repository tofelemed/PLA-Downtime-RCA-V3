# Page 57 — Source status rules (`/connectivity/source-status`): what goes, what stays

Proposal, 14 Nov 2026. **Propose and STOP** (owner D23). Every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`. Parameters: `?w=390` (phone width), `&state=empty` (HDPE-TRAIN as captured) or `&state=error`, `&role=sara` (source owner, not the author) / `&role=author` (sara, author of the draft) / `&role=admin` (default), `&dialog=new | version` (the draft form), `&help=1`, `&theme=night`.
- SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

**Weight.** These rules decide which external production records count as released, so they decide whether an imported daily report can become a period actual. Changes to them, and to who may edit them, are Asks.

Figures: HDPE-TRAIN has no rule. The before captures show "No source status rules yet" (`evidence/pages/57-source-status-rules/before/1440-day.png`, admin, and `role-sara.png`), and `&state=empty` draws it. The default sample is illustrative. It uses the test fixture of `status-mappings-page.test.tsx` (source `lims`: version 1 approved and in force with `AUTHORIZED` released and `COMPLETED` not released; version 2 a draft) and the seeded `import` source (`EXTERNAL_REPORT_CERTIFIED_STATUSES`: COMPLETED and RELEASED released, DECISIONS 2026-10-15 R13). Names are HDPE-TRAIN personas. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/integration-console/status-mappings/status-mappings-page.tsx` (`StatusMappingsPage`, `StatusMappingsScreen`, `SourceGroup`, `NoSources`, `PAGE_INFO`);
- `mapping-version-card.tsx` (`MappingVersionCard`, `Approve`; **also rendered by the approvals page**, `features/approvals/inline/source-status-decision.tsx`, page 42);
- `mapping-draft-form.tsx` (`MappingDraftForm`, `StatusRows`), `status-mapping-form.ts` (`initialMappingForm`, `validateMappingForm`, `mappingCreateBody`, `groupBySource`);
- shared: `components/integration-card.tsx`, `plant-instant.tsx` (`EffectiveFromText`), `ux-kit/add-dialog`, `self-decision-badge.tsx`, `labels/actor-labels.ts`, `format/built-in-default.ts`;
- route: `src/app/routes/integration.tsx` (`requires: 'canReviewSourceStatusRules'` = SuperAdmin or `production_accountant`); sidebar entry under Integration for `canReachIntegration` only (SuperAdmin). The approvals inbox links here as `/connectivity/source-status#status-mapping-<id>`.

Server: `server/pro-act-backend/src/v2/close/source-status-mappings-v2.controller.ts`:
- `GET /v2/source-status-mappings` returns every version, newest first per source, with `inForce`;
- `POST /` drafts a version (`STATUS_MAPPING_AUTHORS` = `integration_admin`, `production_accountant`);
- `POST /:id/approve` (`SOURCE_OWNERS` = `production_accountant`; 403 `SEPARATION_OF_DUTIES` for the author, SuperAdmin excepted; 422 `VERSION_OVERLAP`);
- there is **no reject, retire or withdraw endpoint**, although the entity's states are `draft`, `approved`, `retired`;
- eligibility is decided at import with the version in force then; a later version never re-evaluates stored records.

| Region | Controls and content |
|---|---|
| Header | Back link "‹ Connectivity" (admin only; sara does not see it); h1 "Source status rules" + ⓘ ("Which status of each source system marks its released (authorised final) record. Imports use the approved version in force when the record arrives; a later version never re-evaluates stored records. Production accounting approves as the source owner, never the author."); right: "New source" (primary; `canWriteStatusMappings`) |
| One card per source | `IntegrationCard` titled with the source system ("import (API and file imports)", "lims"); "New version" (outline; writers) in its head, starting from the source's newest version |
| Version (nested bordered box) | "Version 2"; `Badge` state ("Draft — waiting for the source owner" outline, "Approved", "Retired"); a second solid `Badge` "In force"; "From 1 Jan 2026 03:30 (open-ended)" or "From … until …" ("Built-in default (from the start)" for a seeded epoch); the rules as a two-column list (`AUTHORIZED` → released, `COMPLETED` → not released); "Drafted by Demo author · approved by Demo owner on 2 Jan 03:30" + self-approval badge; notes; for a source owner on a draft "Approve version 2" (primary), or for its author "You drafted this version; another source owner approves it." (text, no button); refusal |
| Empty | Centred "No source status rules yet" / "Without an approved version a source releases nothing." |
| Loading, error | `DataState` with Retry |
| Draft dialog (`AddDialog`) | Title "New source" / "New version of lims". Fields: Source system (new source: text, hint "`import` = API and file imports of production reports", pattern check "Letters, digits, dot, dash or underscore (up to 64), e.g. lims"; new version: read-only), Effective from (compact plant date-time, required "Choose when the version applies from"), Status rules (rows: status text 36 px + checkbox "Released (authorised final record)" + "Remove"; "Add status"; at least 1, at most 100), Notes (optional, hint "The source workflow documentation this follows"); Cancel / "Save draft"; refusal; no unsaved-changes guard |
| No plant chosen | "Choose a plant to see its source status rules." |

Seen in the before captures (HDPE-TRAIN):
- admin at 1440 / 1000 / 390, day and night: "‹ Connectivity", the title with ⓘ, "New source", the empty state; nothing scrolls sideways at 390.
- sara: the same page without the back link.
- reza, leila, farid, neda, omid: "No access · Your roles in this plant do not include Source status rules.", no eyebrow.
- Demo plant: the manager persona is refused at 1440 and 390; no source owner or SuperAdmin shot.

### By role (code read; the captures confirm the six personas)

- **admin (SuperAdmin):** reads, drafts, approves; may approve its own draft (self-approval badge).
- **sara (production_accountant, source owner):** reaches the page only by address or from the approvals inbox (not in her sidebar). She reads, drafts and approves drafts she did not write.
- **mina (integration_admin, not captured):** a drafter on the server, but refused by the page gate.
- **reza (manager_approver), leila, farid, neda, omid:** refused.
- No money on the page.
- Plants: the rules matter for imported external reports. HDPE-TRAIN's PLA feed creates production loss events and writes no external report (DECISIONS 2026-10-27 D9), so an empty page changes nothing there today. A plant that imports daily reports releases nothing until its rules are approved.

### Items hidden today

- That a draft can never be rejected, retired or withdrawn. It waits until approved, and it stays in every source owner's approvals inbox. The approvals help even says "The author of a draft cannot approve it, but may retire it", and no control does so (Ask 57.1).
- Whether a pending draft changes anything: the draft's statuses are listed in full and are not compared with the version in force (the approvals page shows "What changes").
- That the seeded `import` version should be replaced by the source owner (DECISIONS 2026-10-15 R13: COMPLETED may not mean released).
- Who may draft: the help names only who approves.
- When a draft was written: the server sends no drafting time for these versions.

### Repetitive text

- Two badges per version ("Approved" and "In force").
- "→ released" / "→ not released" on every status line.
- The source name in each card title and again in "New version of lims".
- "New source" in the header and "New version" in each card.

### Defects found while reading

1. Header: back link, ⓘ and action (owner header rule).
2. One card per source, each with its own head; versions are bordered boxes inside the cards (no nested decorative frames). With D10, every source card would need its own identical help.
3. State as plain `Badge` variants plus a solid primary "In force" badge. An ended approved version reads "Approved", like the one in force (page 38 ruling 6: "Approved" alone misstates an ended version).
4. The author's draft shows a sentence instead of the disabled button with its reason (owner rule: disabled buttons say why); Source priority does this with `ApproveButton`.
5. The source title shows the code word `import` ("import (API and file imports)").
6. The draft form uses 36 px inputs and a compact date field; there is no titled part and no unsaved-changes guard.
7. The refusal page has no eyebrow.
8. Dates: approval time "2 Jan 03:30" is short, but the effective-from date shows the full date and time without the short plant rule for the current year.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Back link "‹ Connectivity" | Nothing: admin has Connectivity in the sidebar; sara cannot open it (ruling 2) |
| 1 | ⓘ beside the title | The card's help, word for word (ruling 5) |
| 3 | The second "In force" badge | One state badge per version (ruling 7) |
| 4 | "→ released" on each line | Two facts: "Released: …" and "Not released: …" (ruling 8) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | Back link, h1, ⓘ, "New source" → eyebrow "Integration" + "Source status rules" (ruling 1) |
| 2 | Cards | One card per source with boxed versions → one report card "Source status rules"; each source a titled part; versions divided by rules, no frames (rulings 3, 4) |
| 3 | "New source" | Header → the card head, the card's one primary (ruling 3) |
| 4 | State | Two badges → one `StatusBadge`: Waiting for the source owner · In force · Approved, not yet in force · Ended · Retired (ruling 7) |
| 5 | Author's draft | Sentence → "Approve version 2" disabled with its reason (ruling 9) |
| 6 | Retire a draft | Not possible → "Retire…" with a required reason (**Ask 57.1**, ruling 10) |
| 7 | Source title | "import (API and file imports)" → "API and file imports (import)" (ruling 6) |
| 8 | Draft form | One column, 36 px → titled parts, 40 px, the guard (ruling 11) |
| 9 | Dates | Full form → short plant form (ruling 12) |
| 10 | Phones | Two-column rules list → one column; dialog full width (ruling 13) |
| 11 | Refusal | Title only → eyebrow + title (ruling 14) |

## What stays

- The route, the gates (`canReviewSourceStatusRules`; the sidebar entry for SuperAdmin), the page width (wide), the anchors `status-mapping-<id>` the approvals inbox links to.
- The request and its query key; the server's order (newest version first per source); every version, state, interval, status rule, author, approver, approval time, self-approval badge and note; "Built-in default (from the start)" for a seeded start.
- Approve for source owners on drafts, its separation-of-duties rule, its refusals (403, 422 `VERSION_OVERLAP`) through `ConsoleRefusal`.
- The draft form's fields, defaults (a new version starts from the newest version's statuses), checks and body (only declared fields), the dialog titles' meaning, Cancel and "Save draft".
- The empty state's words; the no-plant line.
- Test ids: `status-mappings`, `mapping-new-source`, `mapping-new-version-<source>`, `mapping-source-group`, `mapping-version`, `mapping-in-force`, `mapping-rules`, `mapping-approve`, `mapping-empty`, `mapping-draft-dialog`, `mapping-draft-form`, `mapping-source`, `mapping-status-rows`, `mapping-status`, `mapping-released`, `mapping-add-status`, `mapping-save`, `inline-source-status` (page 42).

## Asks for the owner (Recommended answers marked)

1. **Ask 57.1 (owner): A draft of status rules can only be approved. A wrong draft waits forever in every source owner's approvals inbox, and the approvals page already tells approvers that its author "may retire it", which no control allows. Add a way to close a draft?** — Options: (a) yes, "Retire…" with a required reason, for the draft's author and for source owners (SuperAdmin as always). It needs a new endpoint `POST /v2/source-status-mappings/:id/retire` that sets the existing `retired` state, audited and idempotent, plus three nullable columns `retired_by`, `retired_at`, `retirement_reason` (an additive migration with `down`) and the same fields on the view, with OpenAPI (**backend**). The version then reads "Retired" and leaves the inbox. (b) "Reject…" with a reason for source owners only, like Source priority; this needs a new `rejected` state (a migration of the state check) and the same three columns. (c) Not now: correct the approvals help sentence and say on this page that a draft stays until approved. — **Recommended: (a).** — Why: maker-checker practice lets a checker decline and an author withdraw, with the reason recorded (SME R13; pla-sme R3). The state already exists, and the shipped approvals help already promises it. Without it, the inbox count never clears for a draft nobody should approve. — Cost if wrong: one endpoint, one additive migration, one button and one dialog; with (c), the stale draft stays and the inbox help changes instead.
2. **Ask 57.2 (owner): The server lets integration administrators (mina) draft status rules, but only SuperAdmin and production accountants can open this page. Should integration administrators open it to draft?** — Options: (a) no, as today (owner 18 Oct 2026: least privilege, API rights kept for automation); (b) yes, read and draft (never approve), with the menu entry for them. — **Recommended: (a).** — Why: the owner decided the Integration section's reach on 18 Oct 2026, and the source owner (production accounting) already drafts here. Who may change rules that decide released records is an audit matter. — Cost if wrong: on a plant with a single production accountant, each of her drafts needs a SuperAdmin to approve it; (b) is a gate change in two places.

## Rulings

1. **Ruling: the header is the eyebrow "Integration" and the title "Source status rules"; no back link, description, ⓘ or action.** — Owner header rule; the sidebar section name. — Cost if wrong: one heading.
2. **Ruling: no band and no exit links. The page has no object to choose and no filter. The back link goes: admin reaches Connectivity from the sidebar, and sara could not open it anyway.** — Owner band rule (object and analysis pages); nothing to scope. — Cost if wrong: a "Connectivity ↗" link for SuperAdmin.
3. **Ruling: one report card "Source status rules" (X20) with "New source" (primary, writers) and the help button in its head. Each source is a titled part (h3 with the source's name) with "New version" (outline, writers) at its right. The versions follow newest first, divided by rules, with no frames of their own.** — X20 (one card look, no nested frames); D10 (one help, not one per source); defect 2. — Cost if wrong: the cards per source come back.
4. **Ruling: the empty state sits inside the card: "No source status rules yet" / "Without an approved version a source releases nothing.", with "New source" still in the head for writers.** — Owner rule (one note instead of empty panels); words kept. — Cost if wrong: none.
5. **Ruling: one help "About source status rules":**
   - What it shows: today's ⓘ word for word.
   - How it is used: when a record is imported, its source's version in force decides whether the record is released; only released records can become period actuals; a new version applies to records imported after it, never to stored ones.
   - The states: each word below.
   - Who does what: integration administrators and production accountants draft; production accounting approves, never the author; a SuperAdmin may approve its own draft, marked "Self-approved (SuperAdmin)"; with Ask 57.1 (a), the author or a source owner retires a draft with a reason.
   - The seeded `import` version: "Plants got a first version for API and file imports (COMPLETED and RELEASED released); the source owner should replace it if the source's own workflow says otherwise."
   - No "server" or code names. — D10; hidden items. — Cost if wrong: a long dialog.
6. **Ruling: a source part is titled with its name; the seeded `import` source reads "API and file imports (import)"; other sources show the name the author typed (`lims`).** — Brief word rule (no code word as a title); the typed name is the record's own name (UI review 38.5). — Cost if wrong: one title.
7. **Ruling: each version shows one `StatusBadge` from the server's `state`, `inForce` and `effectiveTo`, as page 38 does.**
   - Waiting for the source owner (draft, info).
   - In force (success, glyph).
   - Approved, not yet in force (info).
   - Ended (an approved version with an end that is not in force, neutral).
   - Retired (unknown).
   - Nothing is compared with the clock in the browser. The state logic is page 38's `budgetStateOf`, moved to a shared helper (build-tasks). The `mapping-in-force` test id stays on the badge when in force.
   - Rationale: §13 rule 5 and plan §11; page 38 ruling 6 and UI review 38 ("In force" success with glyph); defect 3. — Cost if wrong: one tone map.
8. **Ruling: the version reads, in order:**
   - head: "Version 2" and its badge;
   - "From 1 Jan 2026 03:30 · no end" (or "· until 1 Nov 2026 03:30"; "Built-in default (from the start)" kept);
   - the rules as two facts, "Released: AUTHORIZED" and "Not released: COMPLETED" ("None" when a side has none), statuses in mono;
   - the decision line "Drafted by Sara · approved by Reza · 2 Jan 03:30" with the self-approval badge;
   - the note;
   - the actions.
   - Rationale: each fact once (the arrow word per line); owner text rules; page 38 decision line. — Cost if wrong: the list comes back.
9. **Ruling: "Approve version 2" is the shared `ApproveButton` with `approvalAccess`, as on Source priority. The author sees it disabled, with the reason beside it: "You authored this: another approver must approve it (separation of duties)." A SuperAdmin author sees it enabled, and the help explains the self-approval badge.** — Owner rule (disabled buttons say why); one control for one rule across 57 and 58; defect 4. — Cost if wrong: the sentence comes back.
10. **Ruling (with Ask 57.1 (a)): a draft shows "Retire…" (outline) after Approve, for its author and for source owners. It opens the shared reason confirmation: title "Retire version 2 of lims?", text "It never applies. The version in force stays as it is. Your reason is kept with the version.", a required "Reason", and "Retire version" in the danger tone. A retired version shows "Retired by Sara · 14 Nov 10:20: <reason>".** — See Ask 57.1; Source priority's "Reject…" pattern (`ReasonConfirm`). — Cost if wrong: see Ask 57.1.
11. **Ruling: the draft form keeps its dialog (`AddDialog`) with titled parts: Source (Source system, or the read-only source name on a new version) · When it applies (Effective from, the shared plant-format date and time field, 40 px) · Statuses (each row: status 40 px, the switch "Released (authorised final record)", "Remove" ghost; "Add status"; "Remove" is disabled on the last row with "A version needs at least one status.") · Notes. "Save draft" is the one primary and Cancel is outline. Closing with typed values asks first (the shared guard). The hint shows `import` as words: "Use import for API and file imports of production reports."** — Shared form rules (X23, X25, 40 px, the guard, disabled reasons); defect 6. — Cost if wrong: layout only.
12. **Ruling: dates read in the short plant form ("2 Jan 03:30", the year only outside the current plant year: "1 Jan 2026 03:30"); the zone is named once, in the shell.** — Owner date rule; defect 8. — Cost if wrong: none.
13. **Ruling: below 640 px the rules facts are one column, the decision line wraps, and the actions sit on their own line, Approve first. The dialog takes the full width. Nothing scrolls sideways at 390.** — X16. — Cost if wrong: none.
14. **Ruling: the refusal (reza, leila, farid, neda, omid) shows the eyebrow "Integration" and the title, with words unchanged, through the route's `gateEyebrow` (page 56 ruling 15).** — UI review 9.17; defect 7. — Cost if wrong: none.
15. **Ruling: the version named by the address (`#status-mapping-<id>`, from the approvals inbox) is highlighted and announced with the app's highlight target, as page 34's history rows.** — Page 34 ruling 14; the inbox's deep link keeps its anchor. — Cost if wrong: none.
16. **Ruling: `MappingVersionCard` is shared with the approvals page (page 42's inline decision), so rulings 7–10 reach it there too, said once. Page 42's help sentence "but may retire it" becomes true with Ask 57.1 (a). With (c), it changes to "The author of a draft cannot approve it."** — Owner rule "change everywhere and say so". — Cost if wrong: page 42 changes before its next review.
17. **Ruling: role gates stay: SuperAdmin and source owners open the page; writers (`canWriteStatusMappings`) see "New source" and "New version"; source owners see Approve; everyone else gets the refusal (Ask 57.2 (a)).** — The server is authoritative. — Cost if wrong: see Ask 57.2.
18. **Ruling: no tabs, no views row, no foot strip.** — One question: which status releases each source's records. — Cost if wrong: none.
