# Page 46 — Unit page and form (`/master-data/units/:unitId`, `/master-data/units/new`): what goes, what stays

Proposal, 2026-11-14. **Propose and STOP** (plan.md D23): every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built. Sample: `sample.html`, with `?w=390` (phone width), `&view=unit | new`, `&role=tenantadmin` (read-only; admin by default), `&retired=1`, `&extras=1` (custom attributes and source mappings present; by default both are empty and share one note), `&dirty=1` (an edited form), `&state=error`, `&help=details | assets | attributes | mappings`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: HDPE Extruder 1 as the before capture shows it (`evidence/pages/46-unit-page/before/1440-day.png`, admin): Plant Marun › HDPE plant, Name "HDPE Extruder 1", Code "Extruder1", Site "HDPE plant (default)", Description "Extruder production function; owns the production account (pellet output at the extruder outlet)", Unit of measure "t", status Active; its one asset "EXT1-Main · Main drive and gearbox · Equipment · High". The site's time zone and day start (Asia/Tehran, 06:00) are page 44's capture. The custom attribute, the source mapping and the error state are illustrative and marked. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/master-data/units/unit-detail-page.tsx` (`UnitDetailPage`, `UnitEditor`, `LIST`, `ORIGINS` = Plant hierarchy), `unit-form.tsx` (`UnitForm`), `unit-form-model.ts` (`unitDraftOf`, `validateUnit`, `unitBodyOf`), `unit-assets-section.tsx` (`UnitAssetsSection`), `site-select.tsx` (`SiteSelect`, `SITE_INFO`);
- shared: `master-data/components/master-data-layout.tsx`, `acting-plant-field.tsx` (create: plant select that switches the header plant after a confirmation; edit: "Plant: Marun › HDPE plant"), `legacy-values.tsx` (collapsible "Legacy values" + ⓘ), `form-actions.tsx` ("Create" / "Save changes", Cancel, "No changes to save."), `lifecycle-actions.tsx` (Retire / Restore with confirmation), `custom-attributes-section.tsx` (collapsible, closed), `attribute-value-dialog.tsx`, `source-mappings-section.tsx` (collapsible, closed, ⓘ, "Open integration console"), `record-list-card.tsx`, `record-status-badge.tsx`, `text-field.tsx`, `read-only-field.tsx`;
- hooks: `hooks/use-record-editor.ts` (save, refusal alert, save-result dialog with the setup guide's next step, unsaved-changes guard), `hooks/use-record-back.ts` (`?back=`: the list or Plant hierarchy), `hooks/use-master-data-writer.ts` (`canWriteCodes`);
- routes: `src/app/routes/administration.tsx` (`canReachMasterData`; the page gate `canManageMasterData`).

Server: `GET /v2/units/:id` (ETag, row version), `POST /v2/units`, `PATCH /v2/units/:id` (only changed fields, If-Match), `POST /v2/units/:id/retire` (refused while the unit has active assets) and `/restore` — writers `MASTER_DATA_WRITERS`; `GET /v2/sites`; `GET /v2/assets?unitIds=&status=active&sort=code` (keyset 20); custom attributes of `Unit`; `GET /v2/source-mappings?targetId=&includeInactive=true`.

| Region | Controls and content |
|---|---|
| Header (unit) | "Back to Production units" button (or "Plant hierarchy" when opened from it), breadcrumb "Plant & equipment › Production units › HDPE Extruder 1", h1 "HDPE Extruder 1" + "Active" / "Retired" badge; "Retire unit" (outline, writers, confirmation "Retire HDPE Extruder 1?" — "Events, plans and profiles keep this unit; it can no longer be chosen for new records. A unit with active assets cannot be retired.") or "Restore unit" at the right |
| Area tabs | "Production units" highlighted, with Assets, Products, Plant hierarchy, Plant flow |
| Section "Details" (unit) | Unframed h2. "Plant: Marun › HDPE plant"; Name* · Code* (hint "Unique in this plant, e.g. EXT-LINE-3."); Site (ⓘ "The site sets the unit's time zone and production day start. Sites are managed under Setup › Organizations & plants."; "HDPE plant (default)" first, other sites after); Description; Unit of measure (placeholder "e.g. t"); a collapsed "Legacy values" + ⓘ ("Kept from the previous version; calculations do not use them. Rates and ideal times come from production profiles.") holding Capacity and Ideal cycle time (seconds per unit); "Save changes" (disabled with "No changes to save." under it) · Cancel. Read-only users and retired units: the values as text, no buttons. Refusal alert above the form |
| Card "Assets of this unit" | `RecordListCard`; "Add asset" (outline, writers, active unit; opens `/master-data/assets/new?unitId=` returning here). Table: Code · Name (link back here) · Type ("—") · Criticality ("—"). Keyset pager; empty "No assets" / "This unit has no active assets." |
| "Custom attributes" | Collapsed section (closed by default). Table: Attribute · Value ("—", Yes / No, plant date) · edit icon (writers) → a value dialog. Empty "No custom attributes" / "No custom attribute is defined for units." |
| "Data source mappings" | Collapsed section + ⓘ ("Source ids and PI elements that resolve to this record. A SuperAdmin edits the rules in the integration console."); "Open integration console" (outline, SuperAdmin). Table: Source system · Matched by (Exact id, Exact path, Pattern, AF element binding) · Source value (monospace) · State ("Active" / "Inactive" plain badges). Pager; empty "No mappings" / "No data source rule points at this record." |
| `/master-data/units/new` | Back button, breadcrumb "… › Create production unit", h1 "Create production unit"; Plant select + ⓘ ("The record is created in this plant, the one selected in the header."; switching asks "Switch the selected plant to <plant>?"), then the same fields; "Create" · Cancel; after saving the save-result dialog with the setup guide's next step |
| Loading / error | h1 "Production unit" with a loading state or the error with Retry |

Seen in the before captures (HDPE-TRAIN, admin):
- 1440: the form runs at 848 px, half the page; the assets card below spans the full width; two closed sections at the end, the integration console button far right.
- 390: "Retire unit" sits under the title, before the area tabs; the asset table scrolls sideways ("Main / drive / and / gearbox", "CRITICAL" cut).
- `new/before`: the plant select with its ⓘ above the fields.
- reza, sara, leila, farid, neda, omid: breadcrumb "Plant & equipment › HDPE Extruder 1", h1 "HDPE Extruder 1" and "No access · Your roles in this plant do not include HDPE Extruder 1." (`role-reza.png` and the others): the record's name stands where the page's name belongs. The demo plant shot is a manager approver's refusal.

### By role (code read; the before captures confirm the six personas)

- admin (SuperAdmin), bahram (master_data_admin, not captured): edit, Retire / Restore, Add asset, custom attribute values; admin also "Open integration console".
- TenantAdmin, OrgAdmin (no persona): OrgAdmin as admin without the console link; TenantAdmin opens the page read-only (not a code writer): values as text, no Retire, no Add asset, no attribute edit.
- reza (manager_approver): refused by the page (`canManageMasterData`), although the server would accept his writes (`MASTER_DATA_WRITERS`); sara, leila, farid, neda, omid: refused.
- No money; the accounting mode changes nothing on this page (declared accounting is set per unit in Plant settings › Loss accounting, page 62).

### Items hidden today

- What the chosen site sets: the time zone and production day start (behind the Site ⓘ; the values themselves nowhere).
- The legacy values (folded), and that calculations do not use them (ⓘ).
- The custom attributes and the data source mappings (both folded).
- That the code names the unit in rate import files, so changing it breaks a saved file (said nowhere; Ask 46.1).
- Who may change the unit.

### Repetitive text

- The unit's name four times on the unit page: breadcrumb, h1, the Name field, the browser tab.
- "Back to Production units" button beside the breadcrumb "Production units".
- "Plant: Marun › HDPE plant" on the edit form repeats the shell's plant selector (a unit never moves plant).
- "Assets of this unit" with the table caption "Assets of this unit".

### Defects found while reading

1. No eyebrow; breadcrumb and back button (owner header rule).
2. Three ⓘ in the form (Plant, Site, Legacy values) and one on mappings (D10: one help per card).
3. Two collapsed sections hide content (owner rule: nothing hidden); when both are empty the page ends in two empty panels (owner rule: one note instead of several empty panels).
4. The form is an unframed section while the assets list is a card (X20: one card look).
5. "Retire unit" in the header, away from the object it acts on; at 390 it sits before the tabs.
6. At 390 the asset table scrolls sideways (X16).
7. "—" for missing type, criticality and attribute values (absence words); criticality as plain text (R-1: classification is a neutral badge).
8. "Open integration console" names no page of the menu (the page is "Connectivity").
9. The mappings ⓘ says "SuperAdmin" (a role code name) and "integration console".
10. The help words "Setup › Organizations & plants" (the section is "Configuration").
11. Controls are 40 px but the form has no titled parts; the create form's Plant select sits alone above the grid (owner form rule).
12. The refusal names the record ("do not include HDPE Extruder 1.") instead of the page, because the gate takes the record's name as its title.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb and "Back to Production units" | The band's "Production units ↗" (or "Plant hierarchy ↗") and Cancel (rulings 1, 2) |
| 2 | The four ⓘ | One help per card; the Plant and Site sentences become field hints (rulings 5, 6) |
| 3 | "Plant: Marun › HDPE plant" on the edit form | The shell names the plant; the help says a unit never moves plant (ruling 4) |
| 4 | "Open integration console" (words) | "Connectivity ↗", same destination (ruling 10) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header (unit) | Breadcrumb + h1 name + badge + Retire → eyebrow "Configuration" + "Production unit" (ruling 1) |
| 2 | Object | Title text → the band's unit selector, its status badge, "Retire unit" / "Restore unit" and "Production units ↗" at the far end (ruling 2) |
| 3 | Area tabs | Own look → the shared tab look (page 45 ruling 2) |
| 4 | Form | Unframed section, free grid, three ⓘ → framed card "Details" with titled parts, two aligned columns, hints, one help (rulings 4–7) |
| 5 | Site | Select with an ⓘ → select with what the site sets as its hint (**Ask 46.2**, ruling 6) |
| 6 | Code | Hint "Unique in this plant, e.g. EXT-LINE-3." → plus, on the edit form, "Rate import files name the unit by this code." (**Ask 46.1**, ruling 6) |
| 7 | Assets | `RecordListCard` → framed card, criticality as a neutral badge, "Not set", stacked at 390 (ruling 8) |
| 8 | Custom attributes, source mappings | Two collapsed sections → two framed cards, or one note when both are empty (rulings 9, 10) |
| 9 | Mapping state | Plain badges → `RecordStatusBadge`-style "Active" (success) / "Inactive" (neutral) (ruling 10) |
| 10 | New unit | Back button + breadcrumb + loose Plant select → eyebrow + "Create production unit", the Plant select in the form's first part (ruling 11) |
| 11 | Refusal | Breadcrumb + title → eyebrow + title (ruling 14) |

## What stays

- The routes, the route gate (`canReachMasterData`) and page gate (`canManageMasterData`), writing for code writers (`canWriteCodes`), read-only text for others and for retired units.
- Every field, id, required marker, hint word, validation (Name, Code required; Capacity and Ideal cycle time decimals) and maximum length; the default site sent as `null`; the PATCH of changed fields only with the row version; the create payload; the refusal alert; the save-result dialog with the setup guide's next step; the unsaved-changes guard; "Save changes" disabled with "No changes to save."; "Create"; Cancel to the opener (`useRecordBack`: the list as left, or Plant hierarchy).
- The create form's plant select and its switch confirmation (the record is created in the plant selected in the header).
- The legacy values folded (DECISIONS 3.4 "Legacy fields").
- Retire with its confirmation and refusal (active assets), Restore.
- The assets list (active only, by code, 20 per page), "Add asset" with the unit preset and the way back here; the custom attribute values and their dialog; the source mappings (inactive ones included) and the console link for super administrators.
- Sizes and density (D2-2); the master-data page width.
- Names the tests read: the form names "Create production unit" / "Edit production unit", `unit-assets-card`, the h1 "Create production unit", the field ids.

## Asks for the owner (Recommended answers marked)

1. **Ask 46.1 (owner): A unit's code can be changed on its page (the server allows it), while plant and organization codes are locked after creation ("referenced by history and integrations"). Rate import files (Profiles & rates import) name units by their code, so a changed code breaks a saved file. What should the unit page do?** — Options: (a) keep the code editable, and on the edit form add the hint "Rate import files name the unit by this code." under it; (b) lock the code after creation like plants (the form shows it read-only; a server rule as a backend item); (c) as today, no hint. — **Recommended: (a).** — Why: history, events and mappings refer to the unit by its identity, not its code, so a code fix is safe inside Forge; a mistyped code would otherwise need a new unit and split the history; the one outside use (rate import files) is then said where the code is changed. Locking would change who may change what. — Cost if wrong: one hint line; if the owner wants (b), a server rule and its tests.
2. **Ask 46.2 (owner): The site decides the unit's time zone and production day start, but the form shows neither (an ⓘ says that it does). Should the Site field show what the chosen site sets?** — Options: (a) yes, as the field's hint: "Asia/Tehran · production day starts 06:00" (the plant's when the site has none), from the sites already loaded for the select; (b) no, the help says it (as today's ⓘ). — **Recommended: (a).** — Why: moving a unit to another site moves the boundary of every future production day of the unit (pla-sme §3.3; downtime-sme invariant 12); the person choosing the site should see the boundary they choose. Nothing new is requested. Showing a fact the page hides is the owner's (page 26 Ask 1 precedent). — Cost if wrong: one hint line.

## Rulings

1. **Ruling: the unit page's header is the eyebrow "Configuration" and the title "Production unit"; no breadcrumb, no back button, no description, no action. The browser tab reads "HDPE Extruder 1 · Production unit". The new-unit page keeps the title "Create production unit" under the same eyebrow.** — Owner header rule; page 34 ruling 1 (an object page's title is its kind, the band's selector names the object); the e2e specs read "Create production unit". — Cost if wrong: one heading.
2. **Ruling: an object band (`PageBand label="Production unit"`): the unit selector first, the shared `ObjectSearchSelect` in single mode (options "Extruder1 — HDPE Extruder 1", the field showing the name, `selectedLabel`; the plant's active units plus the shown unit when retired; accessible name "Production unit"); choosing one opens its page and keeps `back`; then the status badge (Active success / Retired neutral); at the far end "Retire unit" / "Restore unit" (outline, writers; the confirmation unchanged) and "Production units ↗" (flat, the `back` address: the list as left; "Plant hierarchy ↗" when opened from it). No ‹ › steppers (units have no order in time). Below 640 px the band folds into one summary button ("HDPE Extruder 1 · Active").** — Owner band rule (object selector first, actions and exits at the far end); page 34 ruling 2; X2; defect 5. — Cost if wrong: the selector duplicates the list one click away.
3. **Ruling: the area tabs stay under the header with "Production units" current, in the shared tab look (page 45 ruling 2).** — One tab look; the record belongs to the list. — Cost if wrong: none.
4. **Ruling: the form is one framed report card "Details" (X20) with one help button; on the edit form the "Plant: Marun › HDPE plant" line goes (the shell's plant selector names the plant; a unit never moves plant, said in the help).** — X20; each fact once; defect 4. — Cost if wrong: one line back.
5. **Ruling: titled parts through `FormPart`, two aligned columns from 640 px, 40 px controls: new unit — part "Plant" (Plant, its sentence as the hint "The unit is created in this plant, the one selected in the header."); both — part "Unit" (Name* · Code*; Site · Unit of measure; Description across both columns); part "Legacy values", still folded (DECISIONS 3.4), its sentence as the part's hint inside ("Calculations do not use them; rates and ideal times come from production profiles."): Capacity · Ideal cycle time (seconds per unit). Field ids, labels, order inside each part and validation stay.** — Owner form rule; page 35 rulings 4–5 (explanations become hints); D10; defect 11. The "Plant" part has one field whose label differs from nothing else on the page; "Unit" names a group of five. — Cost if wrong: one regroup.
6. **Ruling: hints: Code keeps "Unique in this plant, e.g. EXT-LINE-3." and, on the edit form, adds "Rate import files name the unit by this code." (Ask 46.1 (a)); Site shows "Asia/Tehran · production day starts 06:00" for the chosen site, the plant's zone and day start when the site has none (Ask 46.2 (a)); the "Sites are managed under …" sentence goes to the help with the menu words fixed ("Configuration › Organizations & plants").** — Asks 46.1, 46.2; defect 10. — Cost if wrong: two hint lines.
7. **Ruling: the Details help (D10), "About this card: Details", dialog eyebrow "Production unit", title "About production units": What a unit is (the scope plans, profiles, periods, events, assets and mappings refer to; created in the plant selected in the header, never moved); Fields (Code: unique in the plant, the key of rate import files; Site: sets the time zone and production day start; Unit of measure: the quantity unit of the unit's production; Legacy values: not used by calculations — rates and ideal times come from production profiles); Retire and restore (today's confirmation sentence; a unit with active assets cannot be retired); Who changes units (master-data administrators; plant administrators read).** — D10; every ⓘ sentence kept. — Cost if wrong: a long dialog.
8. **Ruling: the assets card is a framed report card "Assets of this unit" (X20) with "Add asset" (outline, as today: the form's "Save changes" is the page's primary) and one help ("About the assets of this unit": active assets under the unit, 20 per page by code; retired assets are on the asset list with "Active and retired"; criticality is the plant's classification; "Add asset" opens a new asset preset to this unit and returns here); columns Code (monospace) · Name (link back here) · Type ("Not set") · Criticality (neutral badge, "Not set"); below 640 px each asset stacks (line 1 name, line 2 code · type, line 3 criticality badge). The table caption stays.** — X20; R-1 (classification neutral); X16; absence words; defects 6, 7. — Cost if wrong: none.
9. **Ruling: custom attributes and data source mappings are no longer folded. When both are empty (and both loaded without error), one note card under the assets card reads "No custom attributes are defined for units, and no data source rule points at this unit." with "Connectivity ↗" for super administrators. Otherwise each is a framed card with its own help: "Custom attributes" (Attribute · Value with "Not set" · edit for writers; the value dialog unchanged) and "Data source mappings" (ruling 10).** — Owner rules (nothing hidden; one note instead of several empty panels); X20; defect 3. — Cost if wrong: the two sections fold again.
10. **Ruling: the mappings card: head "Data source mappings", "Connectivity ↗" (flat, exit glyph, super administrators; the same `/connectivity` as "Open integration console"), help "About data source mappings" ("Source ids and PI elements that resolve to this record. A super administrator edits the rules on the Connectivity page."; Matched by: Exact id, Exact path, Pattern, AF element binding; inactive rules are listed too); columns Source system · Matched by · Source value (monospace) · State ("Active" success / "Inactive" neutral, the master-data record tones).** — Shared word rule (no role code names; page names); §13 rule 5 (one status, one colour: Active is success on every master-data badge); defects 8, 9. — Cost if wrong: two words.
11. **Ruling: the new-unit page has no band (no object yet), the header (ruling 1), the Details card with the parts of ruling 5 and "Create" · Cancel; no assets, attributes or mappings cards (as today).** — Page 35 ruling 2 (the new form has no band). — Cost if wrong: none.
12. **Ruling: buttons: "Save changes" / "Create" primary, Cancel outline, in the card's foot; "No changes to save." beside the disabled button (button, then reason, UI review 35.2); "Saving…" / "Creating…" while saving; Retire / Restore stay in the band, apart from the form.** — One primary per form; the destructive action apart; owner rule (disabled says why). — Cost if wrong: none.
13. **Ruling: loading shows the header and the band's frame with a labelled skeleton; a failed request shows the error with Retry under the band, whose far end keeps "Production units ↗"; never an empty form.** — Design system §9 (loading keeps context), §13 rule 12. — Cost if wrong: none.
14. **Ruling: the refusal (any role without `canManageMasterData`) shows the eyebrow "Configuration" and the title "Production unit", no breadcrumb, and reads "Your roles in this plant do not include Production unit." (the page's name, not the record's: the gate takes the page title of ruling 1).** — UI review 9.17; page 26 ruling 20; defect 12. — Cost if wrong: one word.
15. **Ruling: below 640 px: the band folds (ruling 2), parts one column, Save and Cancel on one line, the assets and mappings stack. No sideways scroll at 390.** — X16 spirit for forms (page 35 ruling 17). — Cost if wrong: none.
16. **Ruling: no tabs, no views row, no foot strip: one unit, its form and three short lists of what hangs off it.** — D15 answered: the lists are short and belong to the unit; tabs would hide its assets behind a click. — Cost if wrong: views later.
17. **Ruling: role gates stay: the route `canReachMasterData`, the page `canManageMasterData`, writing `canWriteCodes`, the console link `canReachIntegration`.** — Access is not a layout matter (the manager-approver gap is page 45 Ask 45.2's). — Cost if wrong: none.
