# Configuration, Integration and Administration (pages 43–63): decisions for the owner

Date: 14 Nov 2026. Mode: propose all three, then stop (owner, plan.md D23).

**Owner answers, 14 Nov 2026 (plan.md D24):**
- "Approve all recommended (Recommended)";
- 63.3 "Append-only";
- 52.3 and 53.2 "Second person for both";
- 60.4 **"Keep delete, warn"**: Delete stays, and its confirmation warns that the user's audit entries will read "Unknown user". No `deletable` field.

**Proposals:** each page folder under `docs/theme/redesign/pages/` holds:
- `what-goes-what-stays.md`: the map, the Asks and the Rulings;
- `sme-check.md`;
- `sample.html`;
- `build-tasks.md`: assumes the Recommended answers.

**Evidence:**
- before shots: `evidence/pages/NN-…/before/` (HDPE-TRAIN, every role, three widths, day and night) and `evidence/pages-demo/NN-…/before-demo/`;
- sample renders: `evidence/rest-samples/NN-…-1440.png` and `-390.png`.

Every rule learned on pages 1–42 is already in the proposals and is not asked again.

## Cross-page rulings (controller)

- **C-1 Eyebrows:** "Configuration" on 43–55, "Integration" on 56–59, "Administration" on 60–63. A refusal page carries its section's eyebrow; one shared default serves every `/master-data` route without its own (work orders keep "Asset reliability").
- **C-2 Shared pieces,** each built once by the first page that needs it:
  - **Tab row:** the Setup tab row takes the shared tab look (`tabLinkClass`), with an optional link at its end.
  - **Filter toolbar:** the list filter toolbar becomes a band.
  - **"Active" badge:** the info tone, with its glyph (design system §13 rule 5); a version "In force" stays success.
  - **Absence:** read-only empty fields read "Not set".
  - **Form controls:** forms and dialogs drop the compact fields, so controls are 40 px.
  - **Shared form pieces:**
    - the CSV import form gets framed cards and Check's disabled reason;
    - `ObjectSearchSelect` gets its 40 px form size;
    - `VersionActions` gets an opt-in "Review and decide" link.
- **C-3 Build order once approved:** parallel worktrees, each sequential inside:
  - 43, 44, 45 → 46;
  - 47, 48, 49;
  - 50, 51, 54;
  - 52, 53, 55;
  - 56 → 59;
  - 60 → 63.
- **Backend work inside the Recommended answers** is marked **backend**. "Approve all recommended" approves it too, each change with its own tests, and migrations where needed.

## Asks that cover several pages (one answer each)

| # | Question | Recommended | Pages |
|---|---|---|---|
| X-1 | A sidebar entry opens one fixed page, and a role refused there gets no way on: manager approvers on Plant & equipment; farid and omid on Production rules. | The entry opens **the first page of its area the reader may open**, and a refusal page keeps the area's tab row. Who may open what is unchanged. | 45.2, 47.4, 51.1 |
| X-2 | The server already lets some roles read or write pages the screen refuses them. Examples: manager approvers on assets, products and hierarchy; analysis readers on production rules; RCA writers on the RCA library; master-data admins on custom attributes; buffer recorders on plant flow; loss accounting drafters on Plant settings. | **The screen follows the server's existing rights,** page by page, read or write as the server allows. Integration stays SuperAdmin only (owner, 18 Oct). | 47.2, 48.3, 51.2, 54.1, 62.1, 62.5 |
| X-3 | Organizations & plants and the Admin panel both reach organizations and plants. | **Two pages** (owner, 22 Oct: different readers). Page 44 owns every organization and plant route; `/admin/organizations/*` and `/admin/plants/*` stay as redirects. Plant settings stay in the Admin panel, linked both ways. | 44.1, 62.4 |
| X-4 | Versioned records (codes, rules, impact rules, calendars, profiles, rates, valuation, delegations) are sent with who drafted, approved and when, but the screens hide it. | **Show who and when** on each version ("Drafted by · Approved by"), with an "in force" mark from the server where missing (**backend**). | 50.2, 51.3, 52.1, 53.1, 55.1, 61.1 |

## Asks per page

### Configuration
- **43.1** `/master-data` has no entry and repeats the sidebar → **redirect to the Setup guide**, with its record counts as a "Plant records" card for master-data administrators.
- **44.2** Should a site's time zone and day start be editable after it is added (today a rename only)? → **Not now**; the help says how (a new site, then move the units).
- **45.1** Show each unit's site (it sets the time zone and day start)? → **Yes**, as a column shown only when the plant has more than one site.
- **46.1** A unit's code is editable while rate import files name units by code → **keep it editable**, with the hint "Rate import files name the unit by this code.".
- **46.2** Should the Site field show what the site sets? → **Yes**, as its hint ("Asia/Tehran · production day starts 06:00").
- **47.1** Criticality offers only High / Medium / Low and starts at Medium, so no asset made in the app counts as critical for RCA triggers → **add "Critical", start at "Not set"**.
- **47.3** The standby measures open nothing, and log entries hide their stop → **"Log ↓" per measures row, and a Stop column**.
- **48.1** A route's yield, operating levels and notes are stored but hidden → **show all four**; the help says no calculation uses the yield yet.
- **48.2** Draft routes are approved in two places → **decide on the approval detail page** ("Review and decide ↗"); Retire stays here. The approval rules are unchanged.
- **49.1** The legacy "Standard cost (unconfirmed)" has no currency and no use → **read-only and folded**, no longer asked on Create.
- **49.2** A new product starts as "All plants of the organization", which profiles and plans cannot use, and the choice is permanent → **no preselection**.
- **50.1** Failure-dictionary writers: the server allows reliability engineers, the screen allows none and refuses reza → **master-data writers only, on both sides** (**backend**; DECISIONS 2026-10-19).
- **50.3** Ask for the reason when a rule draft is activated or a version restored (the server stores it)? → **Yes, an optional "Why"**, kept in the history.
- **50.4** Two rule kinds (Status label, Validation flag) are stored but applied nowhere → **say so** with a neutral "Not applied yet" badge; nothing is removed.
- **50.5** Restoring a rule version or retiring a rule takes one manager's word → **keep**, with who and why recorded.
- **50.6** Reason-code defaults and mappings take effect on one save → **not now**; recorded as a product item.
- **51.4** Should a stop-policy version need a second approval? → **No**, as today (one manager approver); the help says so.
- **51.5** Show what the policy in force was recorded with, and its history → **the commissioning backdate and reason now**; the history stays a backend item.
- **51.6** Show the hidden mapping and preview values (signal, analog bands, staleness, class, slowdown share) → **yes**, in the existing cells.
- **51.7** Pick trip reasons from the code tree instead of typing codes → **yes, the shared reason-code picker**, codes still stored.
- **52.2** Name the units that run on their own calendar → **yes**, a line from a new read (**backend**).
- **52.3** The person who drafts a calendar can publish it alone → **the drafter cannot publish** (server check, SuperAdmin excepted; **backend**), as for every other baseline input.
- **53.2** Imported rates are stored approved in the importer's name → **another manager approver approves or returns the whole import** (new workflow and inbox kind, **backend**). Until then, a visible note says imports are approved at once.
- **53.3** The Add valuation rate dialog preselects IRR → **no preselection**, a required "Choose a currency".
- **53.4** Show valuation rates as recorded or with a USD / IRR equivalent → **as recorded**, currency named. The display switch applies to valued losses.
- **54.2** Templates name checklists that no investigation reads → **keep the pages**; the helps say checklists are not used yet.
- **54.3** Checklists store a raw-hex "Badge colour" (against D3) → **no dot**; the field is disabled with "Colors come from the Traverse design system.", and the form stops sending a color.
- **54.4** Show logic-tree node descriptions and notes in the library → **yes, read-only**, a muted line.
- **55.2** The policy version page hides four settings the approver signs off → **show every setting**, grouped.
- **55.3** An exchange rate can be approved with no source → **source required on new drafts** (contract change, **backend**); existing rates read "Not stated".
- **55.4** Move valuation rates to a Valuation tab? → **No**, keep them on the profile pages, linked from the Valuation tab row.

### Integration
- **56.1** Who opens Connectivity (SuperAdmin only, while four texts name other roles)? → **SuperAdmin only**, as decided on 18 Oct, with the texts corrected.
- **56.2** Show whether each MQTT feed is receiving → **yes, a "Feed" column** (additive field, **backend**).
- **57.1** A status-rules draft can only be approved → **"Retire…" with a required reason** for its author and the source owners (endpoint and additive migration, **backend**).
- **57.2** Should integration administrators open Source status rules to draft? → **No**, as today (owner, 18 Oct).
- **58.1** Show each version's boundary, step-down conditions, adjustments, decision time and source version (all sent) → **yes**.
- **58.2** Should integration administrators open Source priority to draft? → **No**, as today (owner, 18 Oct).
- **59.1** Who opens the historian → **SuperAdmin only**, as today, with the page's own gate and texts corrected.
- **59.2** The step line runs flat across missing samples, so an outage looks steady → **break the line at long gaps** (display only).

### Administration
- **60.1** The Permissions tab repeats the user list → **a read-only "Pages reached" card on the user page**; old links open that user.
- **60.2** The "Role" filter filters the sign-in type, not plant roles → **filter on plant roles** (**backend**); until then it reads "All sign-in types".
- **60.3** Changing a user's sign-in type also replaces their home-plant role, saved silently → **Save asks first** when the sign-in type changed.
- **60.4** Deleting a user is permanent and leaves their audit entries as "Unknown user" → **Delete only for users who never acted** (**backend**: a `deletable` field and a 409); until then the confirmation warns.
- **61.2** Every holder of a delegable role sees every delegation and its reason → **keep it plant-wide** (approvers check against it); the help asks for short, factual reasons.
- **62.2** A loss accounting approval has no record link on pages 41 and 42 → **link it to Plant settings** (**backend** `reviewHref`).
- **62.3** The Status automation tab holds no setting → **remove it**; its address opens Codes & failures › Rules.
- **63.1** Audit entries name their record type but link nowhere → **link the record's page** where one exists; still no ids on screen.
- **63.2** On HDPE-TRAIN the first pages of the last 30 days are all sign-ins → **open on changes**, with sign-ins and views behind a switch.
- **63.3** A SuperAdmin can edit and delete audit entries through two old routes no screen uses → **make the log append-only**: retire both routes (**backend**); e2e ADM-06b changes.

## Defects the proposals fix (no decision needed)

- **Enhanced historian:** scrolls sideways at 390.
- **Delegation form:** offers all five roles and defaults to Manager (approver), even for a production accountant, and the server then refuses.
- **Plant settings:** unreachable for everyone without Admin panel access; the read-only view never shows (X-2 / 62.1).
- **Calendar note:** says reduced-hours holidays do not shorten shifts, which the generator now does.
- **Valuation alert:** says "manager approver" where it is a finance approver.
- **Checklists:** an empty color is saved as `#3B82F6`.

## Found while proposing, outside these pages (backend, flagged)

- Valuation policy versions never reach the Pending approvals inbox (page 41's area; the same kind of fault as the RCA closure one, fixed 14 Nov).
- The server can correct the text of approved finance records and re-publish a calendar with a reason, but no screen offers either.
- Unused files after the build (named in each `build-tasks.md`), each deleted only with your go.
