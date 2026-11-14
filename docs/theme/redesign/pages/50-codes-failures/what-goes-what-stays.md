# Page 50 — Codes & failures: what goes, what stays

Proposal, 14 Nov 2026. **Propose and STOP** (owner D23: "Propose all three, then stop"). Every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. These pages decide how every stop is coded and classified, so any change to a code's or a rule's effect, to its precedence, or to who drafts and approves it is an Ask (controller convention C-5). Nothing is built.

Routes (the sidebar entry "Codes & failures"):
- `/master-data/codes-rules` (tab "Code libraries") and `/master-data/codes-rules?tab=rules` (tab "Rules");
- `/master-data/codes-rules/:library/:codeId` (code page);
- `/master-data/codes-rules/rules/:ruleId` (rule page) and `/master-data/codes-rules/rules/new`;
- `/master-data/failure-dictionary` (tab "Failure dictionary") and `/master-data/failure-dictionary/import`.

Sample: `sample.html`. Parameters:
- `?page=codes` (default) `| rules | dictionary | code | rule | import`;
- `&w=390` (phone width);
- `&role=reza | bahram | farid | reader | omid` (admin by default; `reader` = sara, leila, neda);
- `&state=empty | error`;
- `&help=list | code | rule`, `&confirm=activate` (rule page);
- `&theme=night`.

SME & functional check: `sme-check.md` (downtime-sme, with short pla-sme and rca-sme tables). Build list: `build-tasks.md`.

**Figures.** HDPE-TRAIN's six top-level reason codes and its eleven failure-dictionary entries are as the before captures show them (`evidence/pages/50-codes-failures/before/1440-day.png`, `failure-dictionary/before/1440-day.png`). The demo plant's top-level codes (ELEC-01, EXT, MATL, MECH-01, PLAN, PROC) are from `pages-demo/50-codes-failures/before-demo/1440-day.png`. Everything else is illustrative and marked in the sample:
- the code page's version, defaults and history;
- the rules (two from the showcase seeder `server/pro-act-backend/scripts/demo-showcase/seed-rules.ts`, two invented);
- the dictionary descriptions;
- the simulation counts.

The Rules tab, the code page and the rule page were not captured. No figure was read from the app, the API or the database for this proposal.

## What is there today (code)

Code:
- `src/features/codes-admin/codes-admin-page.tsx`: `CodesAdminPage`, title "Codes & rules", `?tab=codes | rules`, admits every role with a grant (`alsoAllowed={canViewOperations}`).
- `codes-header-actions.tsx`: "New code" (code writers) or "New rule" (rule authors) in the header.
- `codes/`:
  - library: `code-library-browser.tsx`, `code-tree.tsx`, `code-tree-node.tsx`, `code-flat-table.tsx`, `code-search-results.tsx`, `code-status-badge.tsx`;
  - code page: `code-detail-page.tsx`, `code-header-actions.tsx`, `code-editor.tsx`, `code-facts.tsx`, `code-move-form.tsx`, `code-versions.tsx`, `code-retire-action.tsx`, `valuation-link.tsx`;
  - default mappings: `code-mappings-tab.tsx`, `mapping-rules-table.tsx`, `mapping-rule-form.tsx`, `mapping-preview.tsx`;
  - `code-create-dialog.tsx`.
- `rules/`: `rules-panel.tsx`, `rule-page.tsx`, `rule-new-page.tsx`, `rule-detail.tsx`, `rule-actions.tsx`, `rule-editor.tsx`, `conditions-section.tsx`, `condition-row.tsx`, `action-row.tsx`, `value-input.tsx`, `validation-summary.tsx`, `simulation-panel.tsx`, `simulation-result.tsx`, `rule-versions.tsx`, `rule-rollback-action.tsx`.
- `model/` (`code-fields.ts`, `code-tree.ts`, `rule-form.ts`, `rule-describe.ts`, `version-diff.ts`, `codes-save-result.ts`) and `hooks/` (`use-plant-dates.ts`, `use-reference-options.ts`, `use-rule-save.ts` …).
- `src/features/master-data/reliability/failure-dictionary-page.tsx`, `dictionary-filters.tsx`, `dictionary-entry-form.tsx`, `dictionary-entry-name.ts`, `use-dictionary-filters.ts`; the import `dictionary-import-page.tsx`, `dictionary-import-model.ts`, `use-dictionary-importer.ts` on the shared `ux-kit/csv-import/csv-import-form.tsx` (also used by the standby import, page 47).
- Shared: `master-data/components/master-data-layout.tsx`, `master-data-gate.tsx`, `master-data-nav.tsx`, `master-data-sections.ts`, `master-data-tabs.ts` (the codes page is two tabs of the area row), `ux-kit/page-layout/area-tabs.tsx`, `rca/components/rca-card.tsx` (card with an ⓘ).
- Routes: `src/app/routes/administration.tsx` (every `/master-data` route takes `canReachMasterData`); sidebar `features/auth/navigation-items.ts` ("Codes & failures", `canReachCodesSetup`, every role with a grant).

Server:
- Code libraries (`server/pro-act-backend/src/v2/code-libraries/`): writers `master_data_admin`, `manager_approver` (`CODE_WRITERS`). Every save is the next version, **live at once, one person**. Retire is refused while active sub-codes exist (409 `CODE_HAS_CHILDREN`).
- Default mappings (`code-mapping-rules-v2.controller.ts`): append-only versions per reason code, same writers, live at once. The version in force wins over the value set on the code (`code-library/code-defaults.service.ts`).
- Rules (`v2/rules/rules-v2.controller.ts`):
  - draft and simulate: `master_data_admin`, `manager_approver` (`RULE_AUTHORS`);
  - activate, restore (rollback) and retire: `manager_approver` (`RULE_APPROVERS`);
  - the draft's author may not activate it (403 `SEPARATION_OF_DUTIES`; SuperAdmin bypasses);
  - restore and retire need no second person;
  - activate and restore take an optional `reason` (≤ 500 characters);
  - each version records `authoredBy` and `approvedBy`.
- Rule kinds (`rules/grammar/rule-catalog.ts`, `appliedBy`):
  - Coding default: fills schedule class, OEE component and impact code on new events where the person and the reason code left them open;
  - RCA trigger hint: read by the RCA trigger service; an active hint recommends an investigation;
  - Status label (display) and Validation flag: "stored, validated and simulated"; **nothing applies them yet** (no consumer in the code).
- Failure dictionary (`v2/reliability/failure-dictionary-v2.controller.ts`):
  - writers `master_data_admin`, `reliability_engineer`, `manager_approver` (`DICTIONARY_WRITERS`);
  - add, change (PATCH, not offered on screen), import (all or nothing, dry run) and retire.

Precedence when a new event is coded (`DECISIONS` 2026-10-18 item 8, `rules/rule-defaults.ts`): a value someone states > the reason code's default (a default-mapping version in force, else the value set on the code) > active Coding default rules > the event type's default.

### Regions and controls

| Region | Controls and content |
|---|---|
| Header (all) | Breadcrumb "Codes & failures › Codes & rules" (or "› Failure dictionary"); h1 "Codes & rules", "Failure dictionary", "Import failure dictionary", "<CODE> — <Name>", "<rule name>", "New rule"; header actions: "New code" or "New rule" (by tab), "Import CSV" + "Add entry" (dictionary writers); code page: valuation badge (impact codes, money roles), "New sub-code", "Retire…"; rule page: "Activate draft…", "Retire…"; the shared Read-only hint |
| Tab row | "Code libraries · Rules · Failure dictionary" (`AreaTabs`, its own grey look); the dictionary tab only for master-data administrators and reliability engineers |
| Code libraries filters | Labelled native select "Library" (Reason codes, Impact codes, OEE codes, Failure code groups, Loss categories; `?library=`), labelled search "Search codes" ("Search by code or name", `?q=`), checkbox "Show retired" (`?show=all`) |
| Library card | Title = library name + ⓘ "Root causes for investigations are kept in RCA library › Cause library."; hierarchical libraries: a tree, top-level codes 20 per page, sub-codes loaded on opening ("No sub-codes.", "Show more sub-codes"), each row `CODE` (mono) + name, a failure-level outline badge, a grey "Retired" badge; flat libraries: table Code · Name · Category · Cost per hour (impact codes, money roles) · Status; search: table Code · Name · Under ("Top level") · Status. Empty "No codes yet / Create the first code of this library." |
| Rules filters | Labelled selects "State" ("All states", Draft, Active, Retired) and "Kind" ("All kinds", Default coding, Status derivation, RCA recommendation, Validation) |
| Rules card | Title "Rules" + ⓘ "A rule is saved as a draft and applies only after a second person activates it. Every change is kept as a version."; table Name · Kind · State (outline / grey badge) · In force ("Version 2", "—") · Draft waiting ("Yes", "—") · Priority; 20 per page; empty "No rules yet / No rules yet." or "No rule matches these filters." |
| Code page | Description line: Active / Retired badge · "<Library singular> · version 3 · valid until …"; shadcn tabs Details · Default mappings (reason codes) · Versions (`?tab=`); Details: the editor (Name, Description, Category; Default OEE component, Default schedule class, Default impact code with "(none)"; Cost per hour (plant currency) with hint "Used only where no approved valuation rate exists"; Order in reports) with "Cancel" and "Save as version 4", or facts as text for readers and retired codes; section "Position in the tree" with "Move under" ("Choose a new parent…", "(top level)") and "Move"; Default mappings: card with ⓘ and "Add mapping" (dialog: Mapping, Default, "Save as next version"), history table Mapping · Version · Default · Valid; collapsed card "Effect on the last 30 days" ("n events in your scope were coded with this reason in the last 30 days", table Classification · Default in force now · Today's classification · Would differ, "Stored events keep their classification; defaults apply to new codings."); Versions: Version · Valid · What changed |
| New code dialog | Title "New reason code" + ⓘ "Codes are live as soon as they are created. Every later change is a new version."; Code (hint "Unique in this library; letters, digits and . _ : -"), Name, Level (failure groups), Parent ("(top level)"); 36 px compact fields; "Create" disabled with its reason; result dialog View code · Add another · Back to Code libraries · Next |
| Retire code | Confirmation "Retire ELEC-TRIP?" with the server's counts: active sub-codes (" — retire or move them first"), events coded with it ("they keep their coding"), default mapping versions naming it |
| Rule page | Description: state badge, kind, "Version 2 in force", "Draft waiting (yours)"; tabs Builder · Simulation · Versions; Builder: Name, Kind (locked after creation), Priority (lower runs first), Description; "When all of these hold" / "and at least one of these holds" condition rows (Field · Operator · Value; "record id" for assets); "Then" rows (set <field> to <value> / flag <code>); live check "Checking with the server…", "Valid: 3 of at most 20 conditions.", "Not valid yet — see the marked rows."; "Save draft" / "Create draft", "Cancel"; readers: the same builder disabled; Simulation: Window (24 h, 7 d, 30 d), Unit, Definition (Draft / Version n), "Run simulation", the recorded result (counts, before / after per field, flags, sample events), readers "Simulations are run by rule authors (master-data admins and manager approvers)."; Versions: Version (" (restores 1)") · In force from · Reason · Definition (line diff) · Status ("In force", or "Roll back to this version…" for approvers) |
| Dictionary filters | Labelled search "Search code or name", selects "List" ("All lists" + six lists) and "Equipment class" ("Every class" + class codes); `?q=&kind=&class=` |
| Dictionary card | Title "Entries in force" + ⓘ "Failure codes (ISO 14224) that maintenance uses to describe a stop's technical failure. A retired entry is no longer offered; recorded stops keep it."; table List · Equipment class ("Every class", "—") · Code · Name ("(pending)") · Asset types / category ("—") · In force since ("2026-10-17") · "Retire" (writers); 20 per page; empty "No dictionary yet" / "No matching entries" |
| Add entry dialog | List, Equipment class (items and modes), Asset types (separated by ;) (classes), Code, Name, "Pending / unknown choice"; compact 36 px; Cancel · Save and add another · Add entry |
| Import page | Back link "Failure dictionary"; section "Expected columns" (description "The first line of the file names the columns exactly as below; their order does not matter.", the header line, a paragraph on each column, "Download template"); section "Rows to import" (CSV file, "Or paste the rows", Check, Import, Cancel); readers "Only master-data administrators import the failure dictionary." |

Seen in the before captures:
- **HDPE-TRAIN, 1440:** admin, reza and the demo manager (jonas.weber) see "New code" in the header; sara, leila, neda, farid, omid see no add action. The tab row reads "Code libraries · Rules · Failure dictionary" for admin and farid, "Code libraries · Rules" for everyone else, reza and the demo manager included.
- **390:** the filters stack under one another (Library, Search, Show retired), the tree fits. The dictionary table scrolls sideways inside its card: Code is cut at the right edge and Name, Asset types, In force since and Retire are off screen. The page itself does not scroll sideways.
- **Night:** tokens only; the tab row's selected tab is a grey fill, not the app's selected look.

### By role (code read; the captures confirm the six personas and the demo manager)

- **admin (SuperAdmin):** everything: codes and mappings, rules (author, activate even his own draft, restore, retire), dictionary (write, import, retire).
- **reza (manager_approver), and jonas.weber on the demo plant:**
  - codes: New code, edit, New sub-code, Move, Retire, Add mapping;
  - rules: New rule, Save draft, Run simulation, Activate (not his own draft, disabled with the separation-of-duties reason), Retire, Restore;
  - **failure dictionary: refused.** He is not a master-data administrator nor a failure validator, so the tab is missing and the address shows "No access". Yet the server, and the page's own write rule (`useMasterDataWriter` = `canWriteCodes`), make him a writer (Ask 50.1).
- **bahram (master_data_admin):**
  - codes: write;
  - rules: author and simulate; no Activate, Retire or Restore;
  - dictionary: write and import.
- **farid (reliability_engineer):** codes and rules read; dictionary read only, though the server lets him add, import and retire (Ask 50.1). The import page tells him "Only master-data administrators import the failure dictionary."
- **sara, leila, neda (and mina):** codes and rules read; no dictionary tab; the dictionary address shows "No access · Your roles in this plant do not include Failure dictionary." (no eyebrow).
- **omid (operator):** as sara; on impact codes the Cost per hour column, field and the valuation badge are withheld (`canViewMoney`).
- **Readers on the code page** see the facts as text, **but also the "Move under" picker and its "Move" button** (`CodeTabs` renders it for every role); the server refuses the move.
- **Readers on the rule page** see the builder's inputs disabled, not text.
- **Plants:** nothing here depends on the accounting mode; HDPE-TRAIN (declared) and the demo plant (computed) read alike. On a declared plant the reason codes still classify stops (schedule class, OEE component), and the declared production loss events are coded with them.

### Items hidden today

- **Who made each version:** codes send `createdBy`, rule versions `authoredBy` and `approvedBy`, the rule's draft `authorId` and `updatedAt`. None is shown, so separation of duties cannot be read off the history (Ask 50.2).
- **Why a rule version is in force:** activation and restore accept a reason; the screens never ask for one, so the Versions "Reason" column always reads "—" (Ask 50.3).
- **Whether a rule kind does anything:** the server sends `appliedBy` per kind; two kinds are applied by nothing yet, and the screen does not say so (Ask 50.4).
- **Which default wins:** a default-mapping version in force replaces the value set on the code. The Details view shows the code's own values without saying a mapping may replace them; only the collapsed "Effect" card names the source.
- **A dictionary entry's description** (sent with every row, never shown); its category shows only when the entry has no asset types.
- **A code's place in the tree** on its own page: the Move picker shows the new parents, not the current one.
- **The "Effect on the last 30 days" card** is collapsed; its event count opens nothing.
- **The rule kinds' two names:** the list says "Default coding", "Status derivation", "RCA recommendation", "Validation"; the builder says "Coding default", "Status label (display)", "RCA trigger hint", "Validation flag".
- **Server facts not offered as capabilities** (not proposed): changing a dictionary entry (PATCH), the description and category fields when adding one entry, a code's sub-codes listed on its page.

### Repetitive text

- The breadcrumb's "Codes & rules" under the title "Codes & rules"; "Rules" as the tab and the card title.
- The library name in the Library select and as the card title (kept, ruling 8).
- The label "Library" over a select whose value already reads "Reason codes"; "Search codes" over "Search by code or name"; "List" over "All lists"; "Equipment class" over "Every class".
- The Status column reading "Active" on every row while retired codes are hidden.
- "Draft waiting: Yes / —" beside a State column.
- "No rules yet / No rules yet." (title and text the same).
- "Save as version 4" and "Saved as version 4" with the version also in the description line (kept: the button says what a save does).

### Defects found while reading

1. Readers get the "Move under" picker and an enabled "Move" button the server refuses (dead control).
2. Two words for one class: the code screens say "Unknown", "Idle (not counted)", "Not an OEE loss" (`codes-finance-labels.ts`) where the Event Hub and Downtime say "Not classified", "Idle", "No OEE impact" (`event-labels.ts`; downtime-sme invariant 4, G8).
3. Two names for every rule kind (list and filter vs builder).
4. "Checking with the server…" on screen (shared word rule); "record id" as the asset value hint (names, not ids).
5. Dates in the entry form "2026-10-17", "2026-10-12 06:30 – ongoing" instead of the short plant form.
6. Five ⓘ toggletips (three cards, two dialog titles) and an ⓘ in the New rule title (D10).
7. The dictionary table scrolls sideways at 390 (X16); so would the flat code tables, the rules table and every version table.
8. Compact 36 px fields and buttons in the New code, Add mapping and Add entry dialogs (40 px rule).
9. Readers see a disabled builder, not the rule in words.
10. Refusal pages carry no eyebrow; the code and rule pages bypass `MasterDataLayout` (no eyebrow, no Read-only hint slot).
11. The tab row's selected tab is a grey fill (design system §13 rule 7).
12. "No rules yet / No rules yet."; the codes empty text "Create the first code of this library." is shown to readers who cannot.
13. Check on the import page is disabled with no reason while the box is empty.
14. Status badges are hand-picked `Badge` variants on the rule list and rule header (not `StatusBadge`).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumbs, the back links of the code, rule and import pages, the code page's description line | Eyebrow + title; the object goes into the band; exits at the band's end; Cancel keeps the way back (rulings 1, 16, 25) |
| 2 | Field labels over band selects ("Library", "State", "Kind", "List", "Equipment class") | Unlabelled fields named by their options and accessible names (rulings 4–6) |
| 3 | The six ⓘ | One help button per card; each sentence moves into its help word for word (ruling 9) |
| 4 | "Draft waiting" column | A "Draft waiting" badge in the State cell (ruling 11) |
| 5 | Status column of the flat code tables while retired codes are hidden | Shown only with "Show retired" (ruling 10) |
| 6 | "Checking with the server…", "record id" | "Checking…"; assets picked by name (rulings 27, 28) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | Breadcrumb + title + actions → eyebrow "Configuration" + title (ruling 1) |
| 2 | Tab row | Grey fill → the shared selected look (ruling 2) |
| 3 | Filters | Labelled row above the card → the page band; one summary button below 640 px (rulings 4–6) |
| 4 | Add actions | Header → the head of the list card (ruling 7) |
| 5 | Cards | `RcaCard` with ⓘ → the framed report card with one help button; "Rules" card → "Rule list" (rulings 7, 8) |
| 6 | Code page | h1 "ELEC-TRIP — Electrical trip" → title "Reason code", the code in the band's search field with its status and version, "Code libraries ↗" at the end (ruling 16) |
| 7 | Code and rule views | shadcn tabs → the shared view row and a foot strip (rulings 17, 26) |
| 8 | Details | One grid → titled parts, the position in the tree for everyone, Move for writers only, Retire apart (ruling 18) |
| 9 | Effect on the last 30 days | Collapsed → open, the count opens the events (ruling 21) |
| 10 | Rule page | h1 = rule name, actions in the header → title "Rule", the rule in a read-only band, Activate in the Definition card head, Retire apart (rulings 25, 27) |
| 11 | Dictionary | Header actions → card head; description under the name; short dates; stacked rows at 390 (rulings 7, 13, 33) |
| 12 | Dialogs | 36 px, ⓘ in titles → 40 px fields, no ⓘ (rulings 23, 31) |
| 13 | Import page | Back link, unframed sections → two framed cards, Check says why it is disabled (ruling 32) |
| 14 | Refusals | Title only → eyebrow + title (ruling 35) |

## What stays

- Every route, both tabs of the codes page (`?tab=rules`), the dictionary tab and its import sub-page, the sidebar entry, the area tab row and who sees each tab (apart from Ask 50.1).
- Every URL key: `library`, `q`, `show`, `tab`, `state`, `kind`, the dictionary's `q`, `kind`, `class`; Back keeps them.
- Every request, its page size (20), the tree's lazy sub-code loading and "Show more sub-codes", search at any depth, the dictionary's server filters.
- Every field, column and value: the five libraries, code and name, failure level, Retired, Category, Cost per hour (money roles only), Order in reports, the three defaults, the mapping kinds, "Under / Top level", the rule's name, kind, priority, description, condition and action rows with the server's allowlist and limits, flags, the dictionary's six lists, Equipment class, Code, Name, "(pending)", Asset types / category, In force since.
- Every write and its rule:
  - codes live at once;
  - a code save is the next version (If-Match, 412);
  - retire with the server's reference counts and the 409 kept in the dialog;
  - Move refused on cycles;
  - mapping versions append-only;
  - a rule draft needs a second person to activate it (403 `SEPARATION_OF_DUTIES`, the author's disabled Activate with its reason; SuperAdmin bypass);
  - restore adds a version;
  - retired rules cannot be reactivated;
  - the dictionary import is all or nothing with a dry run;
  - retiring an entry keeps recorded stops.
- The result dialogs (View code · Add another · Back to Code libraries · Next; View rule …; the import's counts) and the toasts.
- The words of the confirmations: "Retire ELEC-TRIP?", "Retiring ends the code's validity now. Its versions, past events and mapping history are kept.", "Activate the draft of “…”?", "Restore version 1?", "Retire “…”?", "Retire GEARBOX — Gearbox?".
- The live check and its field errors on their rows; the nested-group warning; the simulation's counts, sample limit and complexity notes as the server sends them.
- Sizes and density (D2-2): 36 px band controls, compact tables, 40 px controls in forms and dialogs.
- Test ids read by tests: `codes-admin`, `code-library`, `code-tree`, `code-row`, `code-select`, `code-new`, `rule-new`, `rules-panel`, `rules-card`, `rule-item`, `rule-detail`, `rule-activate`, `rule-retire`, `rule-rollback`, `sim-run`, `mapping-new`, `mapping-preview`, `retire-impact`, `dictionary-card`, `dictionary-entry-new`, `dictionary-import-open`, `dictionary-import`, `tab-codes`, `tab-rules`.

## Asks for the owner (Recommended answers marked)

1. **Ask 50.1 (owner): Who may add, import and retire failure-dictionary entries?**
   - Today:
     - the server lets master-data administrators, manager approvers and reliability engineers write;
     - the screen lets only master-data administrators and manager approvers write;
     - the page refuses manager approvers altogether, so reza, a writer by both rules, cannot open it.
   - DECISIONS 2026-10-19 says "writing stays with master-data roles" and left the server as an open item.
   - Options:
     - (a) the screen follows the server: reza and farid write;
     - (b) master-data writers only, on both sides: the page and its import admit manager approvers (reza writes), and the server drops reliability engineers (backend, seeders moved to a master-data identity); farid keeps reading;
     - (c) as today.
   - **Recommended: (b).**
   - Why:
     - it is the rule DECISIONS already records;
     - it ends a state where a writer is refused the page while a reader can write through the API;
     - farid validates failure detail on stops, he does not curate the vocabulary (downtime-sme D11; separation between maintaining a code set and using it).
   - Cost if wrong:
     - with (b), farid asks a master-data administrator or reza for a new failure mode;
     - with (c), reza keeps his "No access" and farid keeps a write path the screen hides.
2. **Ask 50.2 (owner): Should the version histories say who made each version?**
   - The server already sends it:
     - codes: who saved the version;
     - rules: who drafted and who activated or restored it;
     - the waiting draft: its author and last change.
   - Options:
     - (a) yes: a "By" column in the code and default-mapping histories ("Bahram"); "Drafted by · Activated by" in the rule history ("Bahram · Reza"); and on the rule band "Draft waiting · Bahram, 12 Nov 09:40". Names come from the plant directory, "Former user" when gone;
     - (b) no, as today.
   - **Recommended: (a).**
   - Why:
     - a rule needs two people, and today nobody can see who the two were;
     - a code default changes how stops are classified, and the history cannot say who changed it;
     - rca-sme invariant 13 and page 34 Ask 34.2 (approved, D21) put the author on the page.
   - No new request: `useUserNames`.
   - Cost if wrong: one column per history and one line on the band.
3. **Ask 50.3 (owner): Activating a rule draft and restoring a version accept a reason, but the screens never ask for one, so every version's "Reason" reads "—". Ask for it?**
   - Options:
     - (a) an optional "Why" field (≤ 500 characters) in both confirmations, kept in the history;
     - (b) a required "Why" (a screen rule only; the server keeps it optional);
     - (c) no field, and the empty Reason column goes.
   - **Recommended: (a).**
   - Why:
     - the activation is the approver's decision on what the server applies to every new stop, and the audit trail should carry why;
     - the field is stored already;
     - page 38 Ask 3 took the same answer for an optional note the API stores (D21).
   - Cost if wrong: one optional field in two dialogs.
4. **Ask 50.4 (owner): Two rule kinds, Status label (display) and Validation flag, are stored, checked and simulated, but nothing applies them yet (the server's own catalog says so). What should the page do?**
   - Options:
     - (a) say it: a neutral "Not applied yet" badge after the kind in the list and on the rule band, and one line per kind in the help;
     - (b) leave them out of New rule's kind list until something applies them (existing rules stay readable);
     - (c) as today.
   - **Recommended: (a).**
   - Why:
     - an approver activating a Validation flag rule believes stops will be flagged, and none will;
     - (a) states the server's fact without removing a capability; (b) removes one.
   - Cost if wrong: one badge on the rows of these two kinds (none on HDPE-TRAIN as far as the code shows; illustrative in the sample).
5. **Ask 50.5 (owner): Restoring an earlier rule version and retiring a rule take effect at once on one manager approver's word, while a new draft needs a second person. Keep that?**
   - Options:
     - (a) keep, and record who did it and why (Asks 50.2 and 50.3);
     - (b) a restore becomes a draft that another approver activates, and a retirement waits for a second approver (backend workflow change).
   - **Recommended: (a).**
   - Why:
     - a restored definition was approved by two people when it was first activated;
     - retiring is the safe direction (the rule stops filling values, people still code);
     - (b) changes the approval workflow and the API, which this pass does not do.
   - Cost if wrong: one approver can switch a coding-default rule off or back to an older version alone, with his name and reason in the history.
6. **Ask 50.6 (owner): A reason code's defaults and its default-mapping versions decide the schedule class, OEE component and impact of every new stop coded with it, as a Coding default rule does. Yet they take effect at once on one master-data writer's save, while a rule needs a second person. Change that?**
   - Options:
     - (a) not now: as today; the Details help says the change applies to new codings at once, and the open "Effect on the last 30 days" card shows what the default in force does;
     - (b) a second person approves default changes (maker-checker for code versions and mapping versions; backend and a new workflow).
   - **Recommended: (a).**
   - Why:
     - this pass moves and regroups;
     - stored stops keep their classification;
     - every version is kept;
     - with Ask 50.2 the history names who changed it.
   - Recorded as a product item.
   - Cost if wrong: a single writer can still re-class a reason's new stops (for example from Unplanned to Planned) without review.

## Rulings

1. **Ruling: headers are the eyebrow "Configuration" and a title only (C-1, C-4):**
   - titles: "Codes & rules", "Failure dictionary", "Import failure dictionary", "New rule";
   - on the code page, the library's singular as the title ("Reason code", "Impact code", "OEE code", "Failure code group", "Loss category"); on the rule page, "Rule";
   - no breadcrumb, description or header action; the Read-only hint slot stays;
   - browser tabs: "ELEC-TRIP · Reason code", "<rule name> · Rule".

   Why: owner header rule; on an object page the band names the object (page 34 ruling 1, page 25 ruling 1). Cost if wrong: one heading per page.
2. **Ruling: the area tab row "Code libraries · Rules · Failure dictionary" keeps its links and who sees which tab, and takes `tabLinkClass` / `TAB_ROW_CLASSES` (C-2).** The shared `AreaTabs` change reaches every Setup area, made once by whichever Configuration page builds first. Why: design system §13 rule 7; defect 11. Cost if wrong: none.
3. **Ruling: the code page, the rule page and New rule render through `MasterDataLayout` with the codes page's own admission (`alsoAllowed={canViewOperations}`), so they get the eyebrow, the gate's eyebrow and the Read-only hint slot; nobody gains or loses a page.** Why: C-1; defect 10. Cost if wrong: none.
4. **Ruling: the Code libraries band (`PageBand label="Code library"`):**
   - the library select first, unlabelled, named by its options ("Reason codes" …), accessible name "Library", `w-56`;
   - the search field "Search codes" (`w-72`);
   - the switch "Show retired";
   - the URL keys are unchanged;
   - below 640 px one summary button ("Reason codes", plus " · retired shown" and the search text when set) opens the band in a sheet.

   Why: owner band rule; X2; repetitive text. Cost if wrong: labels come back.
5. **Ruling: the Rules band: "All states" (`w-44`) and "All kinds" (`w-52`), unlabelled, accessible names "State" and "Kind"; phone summary "All states · All kinds".** Why: as ruling 4. Cost if wrong: none.
6. **Ruling: the dictionary band: "Search code or name" (`w-72`), "All lists" (`w-48`), "Every class" (`w-44`); phone summary "All lists · Every class" plus the search text.** Why: as ruling 4. Cost if wrong: none.
7. **Ruling: one framed report card per list (X20).** Each card holds its add action in the head, before its one help button:
   - "New code", for code writers, in the library card;
   - "New rule", for rule authors, in the rule list;
   - "Add entry" (primary) and "Import CSV" (outline, opens the sub-page), for dictionary writers, in "Entries in force".

   Why: header rule; page 27 ruling ("New task" in the list card); one primary per card. Cost if wrong: none.
8. **Ruling: card titles: the library's name (kept: its help is per library), "Rule list" (was "Rules", which repeats the tab; page 33's "Plan list"), "Entries in force" (kept).** Why: each fact once; help buttons named by their cards. Cost if wrong: one heading.
9. **Ruling: one help per card (D10); every ⓘ sentence moves in word for word; titles "About …" in sentence case; card helps carry the eyebrow "Configuration" on the list pages and the page's name ("Reason code", "Rule") on the object pages (C-1).**
   - **Library card,** "About reason codes" (and per library). Parts:
     - What it shows: tree or table; 20 top-level codes per page; sub-codes on opening; search at any depth; retired codes only with Show retired.
     - What a code does. Reason codes: a stop is coded with a leaf. The code's defaults are proposed for new codings: schedule class, OEE component, impact code. Precedence: a stated value wins; then the reason code's default (a default-mapping version in force, else the value set on the code); then active Coding default rules; then the event type's default. Impact codes: the cost per hour is used only where no approved valuation rate exists. Failure code groups: class → problem → cause → remedy; not the failure dictionary that a stop's failure detail uses. Loss categories: order in reports.
     - Changes: live at once, every save a new version; retire ends validity now, coded events keep their code.
     - Root causes: today's ⓘ sentence.
   - **Rule list,** "About the rule list":
     - today's activation sentence;
     - one line per kind, in the server's words made plain (Ask 50.4);
     - priority: lower runs first;
     - states;
     - where rules sit in the precedence above.
   - **Entries in force,** "About the failure dictionary":
     - today's ⓘ sentence;
     - the six lists, and which are bound to an equipment class;
     - pending entries;
     - an empty dictionary leaves failure fields free text;
     - import and retire.
   - **Code page:** "About this code", "About default mappings" (today's ⓘ sentence + precedence), "About the effect on the last 30 days", "About the version history".
   - **Rule page:** "About this rule" (with New rule's ⓘ sentence), "About the simulation" (the result's closing sentence), "About the version history".
   - **Import:** "About the import".
   - No "server", "payload", "upsert" or code names.

   Why: D10; defect 6; downtime-sme O3. Cost if wrong: longer dialogs.
10. **Ruling: the library views:**
    - tree rows keep `CODE` (mono) + name and the link;
    - the failure level is one neutral badge; "Retired" is the neutral `StatusBadge`;
    - flat tables (Code · Name · Category · Cost per hour · Status) and search results (Code · Name · Under · Status) show Status only with "Show retired" on (a column constant across rows goes);
    - "—" becomes "Not set";
    - Cost per hour keeps its money gate, with plant digits.

    Why: owner rule (constant columns); absence words; R-1. Cost if wrong: one column.
11. **Ruling: the rule list:**
    - columns: Name · Kind (+ "Not applied yet", Ask 50.4) · State · In force ("Version 2"; "Not activated") · Priority;
    - the State cell holds the `StatusBadge` (Active info, Draft neutral, Retired neutral; "Active" reads info on every Configuration page, as page 54's record badge, design system §13 rule 5; a version "In force" stays success) and, when a draft waits for a second person, an info badge "Draft waiting";
    - the "Draft waiting" column goes;
    - a row opens the rule (today).

    Why: each fact once; one tone source (§13 rule 5: waiting for approval is like submitted, info). Cost if wrong: a column back.
12. **Ruling: one name per rule kind on every surface (list, filter, band, builder, help): the server's own labels "Coding default", "Status label (display)", "RCA trigger hint", "Validation flag"; `RULE_KIND_LABELS` changes to them.** Why: defect 3; they say what the rule does. "RCA trigger hint" matches page 32's link from the trigger settings. Cost if wrong: four words.
13. **Ruling: the dictionary table:**
    - Code in the monospace identifier style;
    - Name with the entry's description as a muted second line when the server sends one, "(pending)" kept;
    - Equipment class: "Every class", or "Not applicable" on a class entry;
    - Asset types / category: "Not set" when empty;
    - In force since in the short plant date "17 Oct" (year outside the current plant year);
    - "Retire" stays a ghost button per row, named "Retire GEARBOX — Gearbox".

    Why: names, not ids (page 26 Ask 1, approved D20, same case); absence words; date rule; §8 identifiers. Cost if wrong: one line per row.
14. **Ruling: empty texts follow the reader and the filter, and a failed request shows its error and Retry, never the empty text:**
    - codes: writers "No codes yet / Create the first code of this library."; readers "No codes in this library yet."; search "No code matches the search.";
    - rules: authors "No rules yet / Draft a rule with New rule; it applies after a second person activates it."; readers "No rules in this plant yet."; filtered "No rule matches these filters.";
    - dictionary: as today.

    Why: defect 12; §13 rule 12. Cost if wrong: wording.
15. **Ruling: foot strips on the list tabs, in work order:**
    - Code libraries: "Next: Rules →";
    - Rules: "Next: Failure dictionary →" for readers of the dictionary, none for others;
    - Failure dictionary: none.

    Why: route tabs are distinct questions (codes → the rules that use them → the failure vocabulary); C-2. Cost if wrong: one strip.
16. **Ruling: the code page's object band (`PageBand label="Code"`):**
    - the code search field first: `ObjectSearchSelect` single over the library's active codes, from the lookup the page already loads, "ELEC-TRIP — Electrical trip";
    - then the status badge, "Version 3", and "Valid until 2 Nov 09:15" on a retired code;
    - at the far end "Code libraries ↗" (flat, back to the list with `?library=`);
    - phone summary "ELEC-TRIP — Electrical trip · Active".

    Why: owner object-page rule (selector first, exits at the end; page 34 ruling 2); no new request. Cost if wrong: the field duplicates the list one click away.
17. **Ruling: the code page's views become the shared `ViewRow`:**
    - views: Details · Default mappings (reason codes only) · Versions, `?tab=` unchanged;
    - foot strip "Next: Default mappings →" / "Next: Versions →".

    Why: tabs and views rule. Cost if wrong: none.
18. **Ruling: the Details view is one framed card "Details" with titled parts (`FormPart`), 40 px fields, every field and check kept.** Parts:
    - **Code:** Name, Description, Category.
    - **Classification defaults** (reason codes): the three defaults, "(none)" read as "Not set", and under them one muted line: "A default mapping in force replaces a value set here: see Default mappings."
    - **Valuation** (impact codes, money roles): Cost per hour, with ruling 20's status.
    - **Reports** (loss categories): Order in reports.
    - **Position in the tree** (hierarchical, active): "Under Mechanical" or "Top level" for everyone, from `ancestorsLabel`; "Move under" and "Move" for code writers only.

    Buttons:
    - "Save as version 4" (primary) and "Cancel" keep the list's address;
    - "New sub-code" (outline) in the card head;
    - "Retire code…" (destructive) apart at the foot's right.

    Readers and retired codes read the same parts as text.

    Why: form rules; defect 1 (dead Move for readers); hidden items (position, which default wins). Cost if wrong: none.
19. **Ruling: one word per class on every code surface: "Not classified", "Idle", "No OEE impact" (`event-labels.ts`). The help says idle time is not counted in OEE. The two duplicate maps in `codes-finance-labels.ts` go; finance keeps the file.** Why: defect 2; downtime-sme invariant 4 and M8. Cost if wrong: two words.
20. **Ruling: the impact code's valuation reads as one line in the Valuation part:**
    - "Valued by 2 valuation rate versions" (neutral badge);
    - "Cost on the code only: 120.00 per hour (no valuation rate)" (neutral);
    - "Not valued" (warning badge with its glyph);
    - money roles only, as today.

    Why: a loss on an unvalued impact code carries no value (pla-sme C2: "not valued" stays visible as a warning); the badge leaves the header. Cost if wrong: one tone.
21. **Ruling: the Default mappings view:**
    - the framed card "Default mappings": history table Mapping · Version · Default · Valid (+ "By", Ask 50.2), "Add mapping" in the head for writers on active codes; the dialog loses its ⓘ (the sentence is in the card help) and takes 40 px fields;
    - the card "Effect on the last 30 days" becomes framed and open;
    - its count "34 events in your units were coded with this reason in the last 30 days" gets "Open these events ↗" (`eventsByReasonLink`, your units, the last 30 days); the help says the list shows events overlapping the window, so it can differ slightly from the count;
    - every figure stays the server's.

    Why: drills rule (every count opens its rows, existing builder); downtime-sme D1, D2; hidden item (collapsed). Cost if wrong: one link.
22. **Ruling: the version histories (code, default mapping, rule) take:**
    - the short plant form: "Since 12 Oct 06:00", "12 Oct 06:00 – 2 Nov 09:15", "Built-in default" for the seeded start, the year only outside the current plant year;
    - the neutral header band;
    - stacked rows below 640 px.

    `usePlantDates` in `codes-admin` gets a short mode; finance (page 55) keeps its own call. Why: date rule (page 32 history took short dates); X16. Cost if wrong: dates read longer.
23. **Ruling: the New code dialog:**
    - the ⓘ goes; its sentence "Codes are live as soon as they are created. Every later change is a new version." becomes the dialog's one-line description, because it warns that the act takes effect without review;
    - fields are 40 px;
    - Parent becomes the shared search select ("Top level" when empty, the form height of page 35 review 35.1);
    - the Code hint, the checks and the disabled reason stay;
    - the same search select serves "Move under".

    Why: D10; 40 px rule; long code lists. Cost if wrong: none.
24. **Ruling: the retire confirmation keeps its words and the server's three counts, as a list.** Why: C2 warnings stay. Cost if wrong: none.
25. **Ruling: the rule page's read-only band (`PageBand label="Rule"`):**
    - the rule's name (strong);
    - the kind as a neutral badge (+ "Not applied yet", Ask 50.4);
    - the state `StatusBadge`;
    - "Version 2 in force" or "Not activated";
    - the info badge "Draft waiting" with "· Bahram, 12 Nov 09:40" (Ask 50.2) and "(yours)" for its author;
    - at the far end "Rules ↗" (the list with its filters);
    - phone summary "<name> · Active".

    No rule selector: the list has no text search and 20 per page. Why: object rule (page 35 ruling: a read-only band when nothing is chosen). Cost if wrong: none.
26. **Ruling: the rule page's views become the shared `ViewRow`: Builder · Simulation · Versions (`?tab=`), with foot strips "Next: Simulation →" and "Next: Versions →".** Why: as ruling 17; work order (define → try → history). Cost if wrong: none.
27. **Ruling: the Builder view is one framed card titled by what it shows: "Draft (not in force)" when a draft waits, "Version 2 (in force)" otherwise, "Retired" read-only.**
    - **Authors** keep the builder:
      - 40 px controls; every field, row, allowlist, limit and field error kept;
      - asset values are picked by name ("CODE — Name", `useAssetLookup`) instead of a typed "record id", with the payload unchanged.
    - **Readers and retired rules** read the definition as lines (`describeDefinition`: "When all of: Kind is Downtime · Duration under 300 s", "Then set OEE component = Performance"), not disabled pickers.
    - **Buttons:**
      - "Save draft" / "Create draft" (primary) and "Cancel" at the foot;
      - "Activate draft…" (outline) in the card head for rule approvers when a draft waits; for its author, disabled with the separation-of-duties reason beside it;
      - "Retire rule…" (destructive) apart at the foot's right.

    Why: owner rules (one primary; destructive apart; readers read text, page 28 / code facts precedent); defects 4, 9; header rule. Cost if wrong: Activate one row lower than today.
28. **Ruling: the live check reads as a `StatusBadge` line: "Valid · 3 of at most 20 conditions" (success), "Not valid yet: see the marked rows" (danger), "Checking…" (neutral, no "server"); general errors stay under it.** Why: one status source; word rule. Cost if wrong: none.
29. **Ruling: the Simulation view:**
    - a framed card "Simulation" with Window, Unit and Definition (labelled 40 px selects; they are a form, not a band) and "Run simulation" (primary);
    - the recorded result in a second framed card "Result": the summary line, Field · Before · After, flags, sample events;
    - "Event start" opens the event page ↗;
    - readers keep the one sentence.

    Why: drills (a sample is an event; existing route); X20. Cost if wrong: none.
30. **Ruling: New rule: title "New rule", no band (nothing exists yet), the builder card as ruling 27; its ⓘ moves into the card help; Cancel returns to the list as left.** Why: header rule. Cost if wrong: none.
31. **Ruling: the Add entry dialog takes:**
    - 40 px controls in two columns, every field and check kept;
    - "Pending / unknown choice" reads "Pending (failure not known yet)";
    - "Add entry" disabled with "Enter the code and the name first." while either is empty;
    - Cancel · Save and add another · Add entry.

    Why: 40 px rule; disabled reasons. Cost if wrong: wording.
32. **Ruling: the import page:**
    - eyebrow + title; the back link goes (the tab row and Cancel lead back);
    - two framed cards:
      - "Expected columns": the header line, the column paragraph (the file's own words) and "Download template"; its description sentence moves into the help;
      - "Rows to import": file, paste box, Check, Import, Cancel;
    - Check is disabled with "Paste the rows or choose a file first." while empty;
    - the refusal title "The rows were refused; nothing was stored" stays;
    - readers' refusal text follows Ask 50.1: "Master-data administrators and manager approvers import the failure dictionary.";
    - `CsvImportForm` is shared with the standby import (page 47), which gets the same cards and disabled reason (said there).

    Why: page 26's import card look; disabled reasons; the sub-page stays because the file upload, template and column text need room. Cost if wrong: none.
33. **Ruling: below 640 px every table of more than three columns stacks (`StackedCell`), every fact kept:**
    - dictionary: "GEARBOX · Maintainable item", Name, "EXTRUDER · since 17 Oct", Retire;
    - flat codes, search results, rules, version histories, simulation tables;
    - the tree stays a tree;
    - no sideways scroll at 390.

    Why: X16; defect 7. Cost if wrong: none.
34. **Ruling: role gates stay as they are, apart from Ask 50.1:**
    - codes and rules are read by every role;
    - codes and mappings are written by code writers;
    - rules are drafted by rule authors and activated, restored and retired by rule approvers;
    - the dictionary is read by master-data administrators and reliability engineers;
    - omid loses no more than money.

    Why: who may read and write is a product rule. Cost if wrong: none.
35. **Ruling: refusal pages show the eyebrow "Configuration" and the title, with the words "Your roles in this plant do not include Failure dictionary." (C-1), through one shared default in `ADMINISTRATION_ROUTES` (every `/master-data` route without its own eyebrow; work orders keep "Asset reliability"; page 54 W19).** Why: UI review 9.17 pattern. Cost if wrong: none.
36. **Ruling: no capability is added beyond the Asks:**
    - no entry editing (the server's PATCH);
    - no description or category fields on Add entry;
    - no sub-code list on the code page;
    - Failure code groups stay in the library picker;
    - the valuation rate count does not link to Valuation (page 55 owns the rates).

    Why: move and regroup only. Cost if wrong: flagged in `build-tasks.md`.
