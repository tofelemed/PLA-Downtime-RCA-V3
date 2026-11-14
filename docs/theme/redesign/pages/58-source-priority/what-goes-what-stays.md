# Page 58 — Source priority (`/connectivity/source-authority`): what goes, what stays

Proposal, 14 Nov 2026. **Propose and STOP** (owner D23). Every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`. Parameters: `?w=390` (phone width), `&role=admin` (default) / `sara` (production accountant, not the author) / `author` (sara, author of the draft) / `reader`, `&draft=0` (no waiting draft: HDPE-TRAIN as captured), `&sheet=new` (the draft editor), `&help=1`, `&state=error`, `&theme=night`.
- SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

**Weight.** The version in force decides which measured source counts as a unit's output in the period actuals (measurement hierarchy, substitution flags). Changes to it, and to who may draft or approve it, are Asks.

Figures: the unit's version 1 and the plant-wide default are HDPE-TRAIN's as the before capture shows them (`evidence/pages/58-source-priority/before/1440-day.png`, admin):
- version 1 of HDPE Extruder 1: in force from 17 Oct 05:30; ranked source "MQTT · EXT1-Throughput (calibrated primary)"; drafted by Mina on 18 Oct 15:59, approved by Sara; commissioning backdate to 17 Oct 05:30 "Commissioning of HDPE-TRAIN before the first calculated period"; note "MQTT tonne counter EXT1-Throughput at the extruder outlet is the authoritative output of Extruder1";
- plant-wide version 1: "Built-in default (from the start)", "Primary PI output events, fallback PI counter", drafted by System.

The waiting version 2 (a redundant PI counter as rank 2), the approval time, the boundary name and the step-down conditions are illustrative, from the test fixture of `source-authority-page.test.tsx` (`FT-101.TOT`, `FT-102.TOT`, `reactor_outlet`). No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/integration-console/source-authority/source-authority-page.tsx` (`SourceAuthorityPage`, `SourceAuthorityScreen`, `InForce`, `UnitVersions`, `NoVersions`, `useChosenUnit`, `pageInfo`);
- `version-card.tsx` (`VersionCard`, `PolicySources`, `Decision`), `version-actions.tsx` (`VersionActions`: `ApproveButton` + `approvalAccess`, `ReasonConfirm` "Reject…");
- `hierarchy-editor.tsx` (`HierarchyEditor`, `EditorForm`, `Conditions`), `hierarchy-entry-fields.tsx`, `hierarchy-form.ts` (`SOURCE_CLASS_OPTIONS`, `SOURCE_OPTIONS`, `FALLBACK_CONDITIONS`, `initialHierarchyForm`, `validateHierarchyForm`, `hierarchyDraftBody`);
- shared: `components/integration-card.tsx`, `native-select.tsx`, `filter-field.tsx`, `plant-instant.tsx`, `ux-kit/editor-sheet.tsx`, `policy-backdate/*` (commissioning backdate fields and overlap list), `ux-kit/format/self-approval-note.ts`, `plan-dashboard/model/actuals-labels.ts`;
- route: `src/app/routes/integration.tsx` (`requires: 'canReviewSourcePriority'` = SuperAdmin or `canApproveSourceAuthority`, i.e. production accountants). Sidebar entry under Integration for SuperAdmin only. The approvals inbox links here as `/connectivity/source-authority?unitId=<unit>#source-authority-version-<id>`, and approvers can also decide in the inbox. The MQTT connection's Setup readiness links here.

Server: `server/pro-act-backend/src/v2/source-authority/`:
- `GET /source-authority?unitId=`: the version in force for a unit, its own or the plant-wide one;
- `GET /source-authority/versions?unitId=&includeTenantWide=true&limit=100`;
- `POST /versions` stores a draft (`SOURCE_AUTHORITY_WRITERS` = `integration_admin`, `production_accountant`; 409 `STALE_DRAFT` for a draft prepared from a version no longer in force);
- `POST /versions/:id/approve` and `/reject` (`SOURCE_AUTHORITY_APPROVERS` = `production_accountant`, never the author, SuperAdmin excepted; a rejection needs a reason);
- approval puts the version in force from the approval instant, unless a commissioning backdate was requested (allowed only while no calculated period overlaps, with a reason);
- calculated periods keep their version until recalculated.

| Region | Controls and content |
|---|---|
| Header | Back link "‹ Connectivity" (admin only); h1 "Source priority" + ⓘ ("Which measurement source counts for a unit's output, best first. A new version is a draft by the integration owner or production accounting; it applies only once production accounting approves it. [As SuperAdmin you may approve your own version.] Periods already calculated keep their version until they are recalculated."); right: "New version" (primary; `canWriteSourceAuthority`, a unit chosen) |
| Unit filter | Labelled native select "Unit" (`w-72`), the plant's units by name; `?unitId=` (first unit by default); choosing closes the editor |
| Card "In force now" | "Version 1 of this unit · since 17 Oct 05:30" (or "(plant-wide)"; "since Built-in default (from the start)"), then the ranked sources ("1. MQTT · EXT1-Throughput (calibrated primary)") or "Primary PI output events, fallback PI counter" |
| Card "Versions of this unit and of the whole plant" | Bordered blocks, newest first. Head: "Version 1", `Badge` "This unit" / "Whole plant" (secondary), a second `Badge` "In force" (solid primary) or the state ("Waiting for production accounting", "Approved", "Rejected", outline), "From 17 Oct 05:30 [until …]" for approved versions. Body: ranked sources; "Drafted by Mina on 18 Oct 15:59 · approved by Sara [: rejection reason]" + self-decision badge; "Commissioning backdate to 17 Oct 05:30: <reason>"; the note; for a proposed version, "Approve version 2" (`ApproveButton`: hidden / own disabled with its reason / allowed) and "Reject…" (reason required; "The author sees your reason; the version in force stays as it is."). Empty: "No version yet" / "The plant default applies." |
| Draft editor (`EditorSheet`, from the right) | Title "New source priority version", description "Saved as a draft; it applies once production accounting approves it." Fields: Applies to ("This unit" / "The whole plant"; the form restarts from that scope's version in force); Measurement boundary (hint "The slice boundary the ranked sources stand for, e.g. reactor_outlet"); "A lower rank replaces a better one when that one is": Missing · Stale · Incomplete / bad quality · In conflict with another source; "Sources, best first": per rank a bordered fieldset "Rank 1" (Kind · Source · Signal (optional) · Boundary of this source; "Measured at another boundary …" opens Lag (seconds) and Evidence, and "The record already includes the stock change …"; Move up · Move down · Remove), "Add source" (at most 10); Notes; commissioning backdate fields; refusal and overlap list; Cancel / "Save draft". Closing drops the draft without asking |
| Loading, error | `DataState` with Retry per card |
| No plant chosen | "Choose a plant to see its source priority." |

Seen in the before captures (HDPE-TRAIN):
- admin at 1440 / 1000 / 390, day and night: the two cards above. The ranked source of version 1 shows twice (In force now, and the version block). Both version blocks wear "In force", although only the unit's version applies to HDPE Extruder 1. At 390 everything stacks; nothing scrolls sideways.
- sara: the same page without the back link, with "New version".
- reza, leila, farid, neda, omid: "No access · Your roles in this plant do not include Source priority.", no eyebrow.
- Demo plant: the manager persona is refused at 1440 and 390.

### By role (code read; the captures confirm the six personas)

- **admin (SuperAdmin):** reads, drafts, approves or rejects, its own drafts included (self-decision badge).
- **sara (production_accountant):** reaches the page by address, from the approvals inbox, or from a connection's Setup readiness link (not in her sidebar). She drafts, and approves or rejects drafts she did not write; on her own draft Approve is disabled with its reason.
- **mina (integration_admin, not captured):** drafts on the server (she drafted HDPE-TRAIN's version 1), but the page refuses her (Ask 58.2).
- **reza (manager_approver), leila, farid, neda, omid:** refused.
- No money on the page.
- Plants: HDPE-TRAIN's Extruder1 is declared (day grain). Its period actual is the OT-declared figure; this priority supplies the measured good production only when the declared actual is missing (`declared_actual_missing`, DECISIONS 2026-10-27 ruling b). The demo plant computes its actuals from this priority directly.

### Items hidden today

- **The measurement boundary and the step-down conditions** of each version: sent in `policy.measurementHierarchy`, never shown. The ranked list does not say when a lower rank stands in (Ask 58.1).
- **Cross-boundary adjustments** of a rank (lag, evidence, stock change accounted): sent, never shown (Ask 58.1).
- **When a version was approved or rejected** (`approvedAt`, `rejectedAt`), and which version a draft was prepared from (`basedOnId`): sent, never shown (Ask 58.1).
- **Which version applies to the chosen unit** when both the unit's and the plant-wide versions read "In force".
- **What a declared unit uses this for**: not said anywhere.
- **Older versions beyond the first 100**: not listed and not said.

### Repetitive text

- The version in force is shown twice: in "In force now" and in its version block.
- "This unit" / "Whole plant" badge, plus "of this unit" in the in-force line.
- Two badges per approved version ("Approved" is replaced by "In force", but scope and state are two pills of one look).
- "New version" in the header and "New source priority version" as the sheet title, with the sheet's description repeating the ⓘ.

### Defects found while reading

1. Header: back link, ⓘ and action (owner header rule).
2. The unit is a labelled native select of every unit, without search (owner band rule).
3. Two cards repeat the version in force.
4. Two "In force" badges for one unit; "In force" is a solid primary badge, not a status; the waiting state is an outline badge; an ended approved version reads "Approved" (page 38 ruling 6).
5. Ranked source classes read as enum words ("calibrated primary"), not the editor's labels ("Calibrated primary totalizer").
6. Nested frames: version blocks and rank fieldsets inside cards.
7. Dates without the short plant rule for the current year ("2026-10-17 05:30" in the before capture).
8. The editor: 36 px selects, rank fieldsets with borders, Move up / Move down / Remove disabled without reasons, no titled parts, closing drops a typed draft without asking.
9. The refusal page has no eyebrow.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Back link "‹ Connectivity" | "Connectivity ↗" at the band end, for SuperAdmin (ruling 2) |
| 1 | ⓘ beside the title | The card help, word for word (ruling 6) |
| 3 | Card "In force now" | The versions card's first line names the version that applies; its sources are in that version's block (ruling 4) |
| 4 | The second, solid "In force" badge | One state badge per version (ruling 7) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | Back link, h1, ⓘ, "New version" → eyebrow "Integration" + "Source priority" (ruling 1) |
| 2 | Unit | Labelled native select → the band's unit search field, page 38's `UnitBand` (ruling 2) |
| 3 | Declared unit | Nothing → one info note under the band (ruling 3) |
| 4 | Cards | Two cards with boxed blocks → one report card "Versions"; first line "Applies to …"; versions divided by rules (rulings 4, 5) |
| 5 | "New version" | Header → the card head, the one primary (ruling 5) |
| 6 | State | Scope pill + state pill → scope as a neutral badge + one `StatusBadge` (ruling 7) |
| 7 | Plant-wide version in force under a unit override | "In force" twice → "In force" + "Not used for HDPE Extruder 1: this unit has its own version." (ruling 8) |
| 8 | Hidden facts | Boundary, conditions, adjustments, decision time, "from version n" not shown → shown in each block (**Ask 58.1**, ruling 9) |
| 9 | Source classes | "calibrated primary" → "Calibrated primary totalizer" (ruling 10) |
| 10 | Dates | Full form → short plant form (ruling 11) |
| 11 | Editor | Bordered fieldsets, 36 px → titled parts, 40 px, disabled reasons, the guard (ruling 12) |
| 12 | Refusal | Title only → eyebrow + title (ruling 15) |
| 13 | Own draft | Approve disabled with a tooltip, Reject… with no reason → the shared reason beside both (ruling 18) |

## What stays

- The route, the gates (`canReviewSourcePriority`; the sidebar entry for SuperAdmin), the page width (wide), `?unitId=`, the anchors `source-authority-version-<id>` the approvals inbox links to.
- Both requests and their query keys (`includeTenantWide`, `limit` 100), the server's order (newest first), every version, scope, state, interval, ranked source, signal key, author, decider, rejection reason, self-decision badge, commissioning backdate with its reason, note, "Built-in default (from the start)", "Primary PI output events, fallback PI counter".
- Approve and Reject… with `approvalAccess` (hidden, own disabled with its reason, allowed), their words, the required rejection reason, the refusals (`FriendlyErrorAlert` "The decision was not saved").
- The editor in the side sheet: every field, option, check (`validateHierarchyForm`), default (starts from the scope's version in force; the scope change restarts it), the backdate fields and overlap list, the body (`hierarchyDraftBody`), the 10-source limit, "Save draft" and Cancel, its title and description.
- The empty state "No version yet" / "The plant default applies.".
- Test ids: `source-authority`, `authority-new`, `authority-unit` (on the band field), `authority-in-force` (on the "Applies to" line), `authority-versions`, `authority-version`, `authority-scope-badge`, `authority-sources`, `authority-backdate`, `authority-approve`, `authority-reject`, `authority-empty`, `authority-draft-form`, `authority-scope`, `authority-editor`, `authority-boundary`, `authority-conditions`, `authority-entry`, `authority-entry-*`, `authority-add-entry`, `authority-save`.

## Asks for the owner (Recommended answers marked)

1. **Ask 58.1 (owner): Each version's audit facts are sent but not shown: its measurement boundary, the conditions under which a lower rank stands in, each cross-boundary rank's lag, evidence and stock-change statement, when it was approved or rejected, and which version a draft was prepared from. Show them?** — Options: (a) yes. Under the ranked sources: "Boundary: reactor_outlet · A lower rank stands in when the better one is missing or stale". A cross-boundary rank adds "measured at packing_outlet · lag 1 h · stock change accounted · evidence: <ref>". The decision line reads "Drafted by Mina · 18 Oct 15:59 · approved by Sara · 18 Oct 16:20 · from version 1". Nothing new is requested. (b) The decision times only. (c) No, as today. — **Recommended: (a).** — Why: the approver decides on exactly these facts (pla-sme invariant: one source per boundary, every substitution flagged, SME E7). The separation-of-duties record needs the decision time. "From version n" shows that a draft is not stale. Page 34 Ask 34.2 and page 38 Ask 1 showed the same kind of hidden author and decision facts. — Cost if wrong: two muted lines per version.
2. **Ask 58.2 (owner): The server lets integration administrators (mina) draft source priority versions (she drafted HDPE-TRAIN's version 1), but only SuperAdmin and production accountants can open this page. Should integration administrators open it to draft (never to approve)?** — Options: (a) no, as today: they draft through the API (owner 18 Oct 2026: API rights kept "e.g. for automation"); (b) yes: the page and its menu entry for `integration_admin`, read and draft only; the server keeps them out of approval. — **Recommended: (a).** — Why: the owner decided the Integration section's reach on 18 Oct 2026; the maker-checker split already works with production accounting drafting and a second accountant or a SuperAdmin approving; who may change what counts as a unit's output is an audit matter. — Cost if wrong: on a plant with one production accountant, her drafts need a SuperAdmin to approve; (b) is a gate change in two places.

## Rulings

1. **Ruling: the header is the eyebrow "Integration" and the title "Source priority"; no back link, description, ⓘ or action.** — Owner header rule. — Cost if wrong: one heading.
2. **Ruling: an object band (`PageBand label="Source priority scope"`): the unit search field first, page 38's `UnitBand` (`ObjectSearchSelect` single, accessible name "Unit", `sm:w-80`, test id `authority-unit`), `?unitId=` as today (the first unit when none is asked for; the editor sheet is modal, so the unit cannot change under a draft). At its far end, "Connectivity ↗" (flat) for SuperAdmin, today's back link moved; approvers see no exit, as today. One control, so it does not fold below 640 px.** — Owner band rule (selector first, a search field, exits at the far end); page 38 ruling 2; defect 2. — Cost if wrong: the native select comes back.
3. **Ruling: on a declared accounting unit (`useLossAccountingMode(unitId).isDeclared`), one info note under the band: "Declared unit: period accounting takes the actual the OT system declares. This priority gives the measured output only when that actual is missing, and the period is then flagged." There is no note on a computed unit.** — pla-sme invariant 1 and M4 (a figure on another basis says so); DECISIONS 2026-10-27 ruling b; page 34 ruling 15 (the declared note under the band). — Cost if wrong: one line.
4. **Ruling: one report card "Versions" (X20). Its first line is the version that applies to the chosen unit, from the in-force read: "Applies to HDPE Extruder 1: version 1 of this unit, since 17 Oct 05:30" (or "the plant-wide version 1, Built-in default (from the start)"), with `authority-in-force` on it. The ranked sources are not repeated there. The version blocks follow newest first, divided by rules, with no frames of their own. Empty: "No version yet" / "The plant default applies."** — Each fact once (defect 3); X20 (no nested frames); page 38 ruling ("Tolerance in force" as the card's first line). — Cost if wrong: the "In force now" card comes back.
5. **Ruling: the card head holds "New version" (primary, `canWriteSourceAuthority`) and the help button last. It opens the same side sheet.** — X20; one primary per panel; page 27 ruling 5. — Cost if wrong: the button moves.
6. **Ruling: one help "About source priority":**
   - What it shows: today's ⓘ word for word, with the self-approval sentence for SuperAdmin.
   - How a version is used:
     - the best-ranked source with usable samples counts;
     - a lower rank stands in only under the stated conditions, and the period's actuals carry a substitution flag;
     - a source at another boundary stands in only when its record already includes the stock change;
     - approval puts it in force from the approval instant, unless a commissioning backdate was approved;
     - calculated periods keep their version until recalculated.
   - Scope: a unit's own version overrides the plant-wide version for that unit.
   - The states: each word below.
   - Declared units: the note's rule.
   - Who does what: integration administrators and production accountants draft; production accounting approves or rejects, never the author.
   - No "server", "slice" or code names. The editor's "slice boundary" hint becomes "the boundary the ranked sources stand for".
   - Rationale: D10; pla-sme M4; hidden items. — Cost if wrong: a long dialog.
7. **Ruling: each version's head reads "Version 2", the scope as a neutral badge ("This unit" / "Whole plant", `authority-scope-badge`), and one state `StatusBadge` from the shared helper (page 57 F1):**
   - Waiting for production accounting (proposed, info);
   - In force (success, glyph);
   - Approved, not yet in force (info);
   - Ended (neutral);
   - Rejected (neutral).
   - "From 17 Oct 05:30 · no end" follows for approved versions.
   - Rationale: §13 rules 5 and 6 (scope is classification); page 38 ruling 6; defect 4. — Cost if wrong: one tone map.
8. **Ruling: when the plant-wide version is in force for the plant but the chosen unit has its own version in force (the in-force read's `policyId` is not this version's id), its block keeps "In force" and adds the muted line "Not used for HDPE Extruder 1: this unit has its own version."** — Two server facts, compared for display only; defect 4 (two "In force" for one unit). — Cost if wrong: one line.
9. **Ruling (with Ask 58.1 (a)): each block reads, in order:**
   - the ranked sources ("1. MQTT · EXT1-Throughput — Calibrated primary totalizer"; a cross-boundary rank adds its boundary, lag through `DurationText`, "stock change accounted" or "stock change not accounted", and the evidence);
   - "Boundary: reactor_outlet · A lower rank stands in when the better one is missing or stale";
   - "Drafted by Mina · 18 Oct 15:59 · approved by Sara · 18 Oct 16:20 · from version 1" with the self-decision badge (a rejection adds ": <reason>");
   - "Commissioning backdate to 17 Oct 05:30: <reason>";
   - the note;
   - the actions.
   - A version without a hierarchy reads "Primary PI output events, fallback PI counter (when the primary is missing, stale or of bad quality)".
   - Rationale: see Ask 58.1. — Cost if wrong: see Ask 58.1.
10. **Ruling: source classes read with the editor's labels (`SOURCE_CLASS_OPTIONS`: "Calibrated primary totalizer", "Redundant measurement", "Reconciled production / inventory record", "Approved estimate (manual)"), sources with `ACTUALS_SOURCE_LABELS`, signal keys in mono.** — Names, not code words; one label set for the editor and the list; defect 5. — Cost if wrong: words only.
11. **Ruling: dates read in the short plant form ("17 Oct 05:30", the year only outside the current plant year); "Built-in default (from the start)" stays for a seeded start; the zone is named once, in the shell.** — Owner date rule; UI review 38.2; defect 7. — Cost if wrong: none.
12. **Ruling: the draft editor stays in the side sheet with titled parts:**
    - Applies to.
    - Boundary and step-down: Measurement boundary; the four conditions as switches.
    - Sources, best first: each rank a titled part "Rank 1" without a frame; Kind, Source, Signal and Boundary in two columns; the cross-boundary switch and its three fields indented under it.
    - Commissioning backdate.
    - Notes.
    - Controls are 40 px (`NativeSelect size="form"`).
    - Move up, Move down and Remove are ghost buttons; disabled ones say why: "Already first.", "Already last.", "A version needs at least one source."; "Add source" at ten sources says "At most 10 sources.".
    - "Save draft" is the one primary.
    - Closing the sheet (Cancel, Esc, the close button, a click outside) or leaving the page with a typed draft asks first (the shared guard; page 38 ruling 15).
    - Every field, option, check and the body stay. Invalid fields get the danger border (X24).
    - Rationale: shared form rules; defect 8. — Cost if wrong: layout only.
13. **Ruling: the block named by the address (`#source-authority-version-<id>`, from the approvals inbox) is highlighted and announced (the app's highlight target), and its unit comes from `?unitId=` as today.** — Page 34 ruling 14; the inbox link keeps its anchor. — Cost if wrong: none.
14. **Ruling: when the versions list holds its 100-version limit and the server says more exist, the card's last line reads "The 100 newest versions are listed." Paging is not added.** — §13 rule 15 (say every truncation); nothing added. — Cost if wrong: one line.
15. **Ruling: the refusal (reza, leila, farid, neda, omid) shows the eyebrow "Integration" and the title, with words unchanged (route `gateEyebrow`, page 56 ruling 15).** — UI review 9.17; defect 9. — Cost if wrong: none.
16. **Ruling: below 640 px the band's unit field takes the full width; each version block stacks: head, sources, boundary line, decision line, backdate, note, then the actions on their own line, Approve first. The sheet takes the full width. Nothing scrolls sideways at 390.** — X16. — Cost if wrong: none.
17. **Ruling: role gates stay: SuperAdmin and production accountants open the page; writers see "New version"; approvers see Approve and Reject… on others' drafts; everyone else gets the refusal (Ask 58.2 (a)).** — Server role sets; pla-sme R3. — Cost if wrong: see Ask 58.2.
18. **Ruling: on the author's own draft, "Approve version 2" and "Reject…" are disabled with the shared reason visible beside them, not only in a tooltip: "You authored this: another approver must approve it (separation of duties)." (`ApproveButton reasonId` + `DisabledReason`, page 38 ruling 12). A SuperAdmin author sees both enabled.** — Owner rule (disabled buttons say why, beside them); the same sentence as page 57 ruling 9. — Cost if wrong: one line.
19. **Ruling: no tabs, no views row, no foot strip.** — One question: which source counts for this unit's output, and what is waiting to change it. — Cost if wrong: none.
20. **Ruling: shared pieces change by opt-in, said once:**
    - page 38's `UnitBand` gains `label` and `testId` props and moves to `ux-kit/band` (page 38 passes its own);
    - page 57's state helper (F1) is reused;
    - `EditorSheet` gains an opt-in `confirmClose`, so the guard covers every way of closing the sheet; no other caller passes it;
    - `ApproveButton`, `ReasonConfirm`, `CommissioningBackdateFields`, `BackdateOverlapList`, `SelfDecisionBadge` and `EffectiveFromText` are reused unchanged.
    - Rationale: owner rule "change everywhere and say so". — Cost if wrong: none.
