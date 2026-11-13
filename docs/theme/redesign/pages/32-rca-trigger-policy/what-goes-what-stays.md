# Page 32 — RCA trigger policy (`/events/rca-triggers`): what goes, what stays

Proposal, 13 Nov 2026. **Propose and STOP:** Daily operations is outside the standing approval D12 and was put back to propose-and-stop by the owner ("Propose Daily ops 29–38 (Recommended)"). Every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`. Parameters:
  - `?view=new | history` (In force by default);
  - `&w=390` (phone width);
  - `&role=reader` (farid, leila, sara, neda) or `&role=operator` (omid: no money);
  - `&plant=demo` (Demo Org › HDPE: a money limit, two criticalities, UTC);
  - `&unit=1` (a unit with no version of its own);
  - `&version=1` (a past version opened, Ask 3);
  - `&state=errors | saved | leave`;
  - `&help=triggers | rules | new | history`, `&theme=night`.
- SME & functional check: `sme-check.md` (rca-sme).
- Build list: `build-tasks.md`.

**Figures.** Labels and values come from the code and the before captures:
- HDPE-TRAIN: version 2, in force since 18 Oct 19:48 (`evidence/pages/32-rca-trigger-policy/before/1440-day.png`). Triggers: unplanned stops from 2 h; 1.0 % of the daily plan; 3 incidents of the same asset and failure mode in 30 days; 8 h same-mode downtime in 90 days; no money limit. Critical assets: criticality "critical", × 0.50; always on Safety, Critical. Effectiveness: baseline 90 days, 600 run hours, 50 % fewer, 95 % coverage, review after 90 days. FMEA: RPN, from RPN 100 or severity 9+, 9 priority rules. 5-Why: 5 guideline levels, minimum 1, evidence on every level, refused alone: operator error, human error, operator mistake. Methods per class as captured. "Recommend an investigation".
- Demo plant: version 2 of 12 Nov 07:54, criticalities "critical, high", money limit 3,000.00 USD, baseline 14 days, 120 run hours (`evidence/pages-demo/32-rca-trigger-policy/before-demo/1440-day.png`).

Who set version 2 and why, version 1's values and the FMEA priority rules' rows are illustrative. Version 1 is the built-in default ("Default" / "Built-in default"); its values follow the SME D17 pilot (`domain/rca/rca-policy.ts`). No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/event-hub/rca-policy/rca-policy-page.tsx`: `RcaPolicyPage`, `RcaPolicyScreen`, `CurrentPolicy`, `RuleFact`, `VersionHistory`, `AUTO_LABELS`.
- `rca-policy-form.tsx`: `RcaPolicyForm`, `ProductionFields`, `OverrideFields`, `NumberField`, `Choice`.
- `rca-policy-rules-fields.tsx`: Effectiveness, FMEA and 5-Why, Methods per consequence class.
- `rca-policy-text.ts`: `triggerText`, `overrideText`, `ruleFacts`, `REPEAT_MATCH_LABELS`.
- `rca-policy-draft.ts`, `rca-policy-rules-draft.ts`: drafts, checks, requests, method keys and labels.
- `rca-policy-api.ts`: `useCurrentRcaPolicy`, `useRcaPolicyVersions`, `useCreateRcaPolicy`.
- `components/rca-trigger-settings-link.tsx`: the Event Hub header link, manager approvers only.
- Route `src/app/routes/production.tsx`: no `requires`, so the Event Hub menu gate applies (`canViewOperations`).

Server: `server/pro-act-backend/src/v2/rca-policies/`.
- `GET /v2/rca-policies/current?unitId=`: the version in force for the plant or the unit; the plant-wide one when the unit has none.
- `GET /v2/rca-policies`: the scope's versions, newest first, 20 per page, each with its whole body.
- `POST /v2/rca-policies`:
  - written by `manager_approver` only; a plant-wide version needs a plant-wide grant;
  - 422 `INVALID_POLICY` / `INVALID_REFERENCE`;
  - fields left out keep the version in force, including the consequence markers and the FMEA priority rules, which the form never sends;
  - in force from now; the previous version closes.

Money: `costThreshold` and `costCurrency` are withheld from roles without money (`MoneyRedactionInterceptor` `MONEY_KEYS`).

What the triggers do (`domain/rca/rca-triggers.ts`, `rca-case/triggers/trigger-inputs.ts`):
- **Repeat:** counts incidents (unplanned stops and failure work orders, one per occurrence) of the same asset and failure mode, per the matching rule, in the window back from the event's start.
- **Cumulative ("bad actor"):** sums the unplanned downtime of one asset and failure mode that started in its window back from the stop, an open stop to now, against the limit times the critical-asset factor.
- **Firing:** a trigger recommends an investigation; under "Open an investigation automatically" it opens a Draft one (advisory events only recommend).
- **Names on a recommendation:** "Long unplanned stop", "Large lost quantity", "Same failure repeating", "Downtime adding up on one asset", "High valued loss", "Safety or critical consequence", "RCA trigger rule" (`features/rca/model/trigger-detail.ts`), each with "RCA policy v2".

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Event Hub › RCA trigger settings"; h1 "RCA trigger settings"; the description "When a stop or failure calls for a root cause analysis. Extra rule-based triggers are "RCA trigger hint" rules in Codes & rules." |
| Scope | Label "Applies to" and a select "Whole plant" / every unit (`?unit=`) |
| Section "In force now" (unframed h2) | A two-column list:<br>- **Version:** "2", or "2 (plant-wide; this unit has no own version)";<br>- **Triggers (any of):** one run-on sentence: "unplanned stops from 2 h · approved lost quantity from 1.0 % of the daily plan · 3 incidents of the same asset and failure mode in 30 days · 8 h same-mode downtime in 90 days · no money limit";<br>- **Critical assets and safety:** "assets with criticality critical: production thresholds × 0.50 · always triggers on Safety, Critical";<br>- **Effectiveness, FMEA, 5-Why, Methods by consequence:** run-on sentences;<br>- **When a trigger fires:** "Recommend an investigation";<br>- **In force since:** "2026-10-18 19:48", or "Built-in default".<br>Skeleton, then error with Retry |
| Section "New version" (manager approvers) | Description "Takes effect immediately for new and running events; earlier recommendations stay as they were."<br>A form of 36 px selects and 40 px inputs:<br>- Long unplanned stop (minutes); Lost quantity (% of the unit's daily plan); Repeated incidents; …within (days); Counted as the same problem when they share; **Bad actor: same-mode downtime (hours)** "Summed small stops of one asset and mode; empty = off."; …within (days);<br>- Critical asset criticalities (a decimal keypad for a text list); Thresholds of critical assets ×; Money limit (approved value, optional); Money limit currency; When a trigger fires; Why this change (optional);<br>- framed fieldsets: "Effectiveness" (5 fields; "Any repeat is not effective for" Minor / Significant / Major / Critical); "FMEA and 5-Why" (FMEA method, RPN needing action, Severity needing review (1–10), 5-Why guideline levels, 5-Why minimum levels, Evidence on every 5-Why level, Root causes refused on their own); "Methods per consequence class" (an instruction listing every method key, "Logic tree = logic_tree, …", then for each class a textarea of typed keys and Minimum team members).<br>"Save as new version" is disabled while any value is out of range; only the two percent fields say why. "Saved: the new version applies from now."; the RCA error alert |
| Read-only roles | No form; the line "Manager approvers change these settings; you can read them." (with the shared read-only badge for read-only roles) |
| Section "Version history" (collapsed) | Table: Version · Triggers (the run-on sentence) · When it fires · From · Until ("In force") · Set by ("Default") · Why ("Built-in default", "—"); 20 per page with the pager |

What the before captures show:
- **HDPE-TRAIN, 1440:** the In force list, the long form (about 2,800 px) and the collapsed history; every non-manager persona (farid, leila, sara, neda, omid) sees the list, the read-only line and the collapsed history.
- **390:** the 12 rem label column squeezes every value into a 6-word column; the page is about 5,500 px long.
- **Demo plant:** the same as a manager, with a money limit and a "Plant timezone unknown — times in UTC" warning in the shell.

### By role (code read; the before captures confirm the personas)

- **reza (manager_approver), admin (SuperAdmin):** In force, the New version form and the history. Reza reaches the page from the Event Hub link; admin too.
- **farid (reliability engineer), leila, sara, neda:** the read-out and the history. **There is no link to the page for them**: only the address reaches it.
- **omid (operator):** as farid. The money limit is withheld for him, yet the read-out prints "no money limit" whether or not a limit exists (demo plant: 3,000 USD).
- **Plants:** HDPE-TRAIN (declared) and the demo plant (computed) read alike; triggers do not depend on the loss basis. On a declared plant, the quantity trigger reads the declared production loss's approved loss lines.

### Items hidden today

- **Values sent but not shown in the read-out** (Ask 2): the 5-Why minimum levels (1); the classes where any repeat is "not effective" (Major); the FMEA priority rules (counted as "9 priority rules", never listed).
- **A past version's rules:** the history shows only its triggers and "When it fires"; its effectiveness, FMEA, 5-Why and method rules are read nowhere (Ask 3).
- **The page itself:** no link for anyone but manager approvers (Ask 1).
- **Words the screen leaves out:**
  - which name each trigger has on a recommendation ("Downtime adding up on one asset" for the bad-actor rule);
  - that the bad-actor rule sums all unplanned downtime of the asset and mode (the hint says "small stops");
  - that the consequence markers and FMEA priority rules carry over unchanged from the version in force;
  - that a plant-wide version needs a plant-wide grant.
- **What "Open an investigation automatically" does:** it opens a Draft investigation; advisory events only recommend.

### Repetitive text

- h1 and breadcrumb "RCA trigger settings"; the label "Applies to" over a select whose options say what they are.
- Every value twice for a manager: in the read-out and again, prefilled, in the form directly under it.
- "Triggers (any of)" and the history's "Triggers" column hold the same run-on sentence.
- "Accepting the investigation needs at least this many members." under each of the four team fields.

### Defects found while reading

1. The header holds a breadcrumb and a two-sentence description (owner header rule).
2. No cards: two unframed sections, a collapsed one, and three framed fieldsets inside the form (X20; no nested frames).
3. Run-on sentences: each read-out row joins up to five rules with " · " or ";", so a reader cannot find one value. At 390 they wrap in a narrow column.
4. Method keys on screen: "Type each method as its key: Logic tree = logic_tree, …", and the method textareas hold keys ("five_why, fishbone"). The owner's text rule and QA L9 say no code names on screen (Ask 4).
5. **Money for roles without it:** the withheld limit reads "no money limit". That is an absence shown as a value, wrong on any plant with a limit (rca-sme invariant 15, red flag "empty money slot").
6. **Wrong rule words:** the bad-actor hint says "Summed small stops of one asset and mode", but the rule sums every unplanned stop of that asset and mode in the window.
7. **Three names for one rule:** "Bad actor: same-mode downtime" (this form), "Downtime adding up on one asset" (recommendations), "Bad-actor trigger" (page 21).
8. Out-of-range values disable "Save as new version" with no word, except the two percents (disabled buttons say why).
9. Typing in the form, then changing "Applies to", drops the typed values without a word (the form is re-keyed by scope).
10. "Critical asset criticalities" opens a decimal keypad on phones for a comma-separated text list.
11. Selects are 36 px beside 40 px inputs.
12. Dates are in the entry format ("2026-10-18 19:48").
13. The history's empty "Why" reads "—" (absence words).
14. After the breadcrumb goes, no way back to the Event Hub.
15. No help on any section (D10); the rule explanations sit as long field hints.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb | The band's far end, "Event Hub ↗" (ruling 2) |
| 1 | The header description | The Triggers help, "What it shows" and "Trigger rules" (ruling 17) |
| — | The label "Applies to" | The select's accessible name; its options name it (ruling 2) |
| — | The method-key instruction "Type each method as its key …" | Not needed with the picker of Ask 4. With Ask 4 (b), it goes to the help as a two-column table (ruling 12) |
| — | The repeated team hint ×4 | Once, as the methods part's hint (ruling 11) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | Breadcrumb, h1, description → eyebrow "Daily operations" + "RCA trigger settings" (ruling 1) |
| 2 | Scope | Labelled select above the sections → the band's object selector, with "Event Hub ↗" at its far end; one summary button below 640 px (ruling 2) |
| 3 | Sections | In force · New version · collapsed history, one under the other → a views row: In force · New version (manager approvers) · Version history, in the URL, with a foot strip "Next: …" (ruling 3) |
| 4 | Read-out | One list of run-on sentences → two report cards, "Triggers" and "Investigation rules", one rule per row, each card with its help (rulings 4–7) |
| 5 | Trigger names | Generic labels → the names a recommendation carries; the bad-actor rule named "Bad-actor trigger" in page 21's words (ruling 5) |
| 6 | Off triggers | "no duration trigger", "no money limit" … → "Off" (ruling 5) |
| 7 | Money limit row | Shown as "no money limit" to every role → shown only to roles that see money (ruling 6) |
| 8 | Methods by consequence | Run-on sentence → a table Class · Methods needed · Minimum team (ruling 7) |
| 9 | Hidden rule values | Not shown → 5-Why minimum levels, "Any repeat is not effective for", the FMEA priority rules table (**Ask 2**, ruling 7) |
| 10 | Inherited version | "2 (plant-wide; this unit has no own version)" → the neutral badge "Plant-wide" and one head line (ruling 8) |
| 11 | Read-only line | Under the read-out → the Triggers card's head line (ruling 9) |
| 12 | Form | Unframed section with framed fieldsets → the "New version" card with titled parts; 40 px selects; a text field for criticalities (rulings 10, 11) |
| 13 | Bad-actor field | "Bad actor: same-mode downtime (hours)", "Summed small stops …" → "Bad-actor trigger: same-mode unplanned downtime (hours)", the right hint (ruling 12) |
| 14 | Method groups | Typed keys in textareas → method names picked per group (**Ask 4**, ruling 12) |
| 15 | Validation | Two messages, silent disable → a message and danger border on every out-of-range field; the disabled Save says why (ruling 13) |
| 16 | Leaving the form | Silent loss on scope change → the shared unsaved-changes prompt (ruling 14) |
| 17 | After saving | "Saved: …" under the form → the In force view of the new version, with "Version 3 saved; it applies from now." (ruling 15) |
| 18 | History | Collapsed section, run-on cell, entry dates, "—" → its own view; one line per trigger, short dates, "Not stated"; a row opens that version in full (**Ask 3**, rulings 16, 18) |
| 19 | Link to the page | Manager approvers only → every role, from the Event Hub's band (**Ask 1**) |

## What stays

- The route, its menu gate, `?unit=` and its options ("Whole plant" and every unit), the page name "RCA trigger settings" (the Event Hub link and tests read it).
- Every value of the read-out, in the same words where they are right:
  - "Recommend an investigation" / "Open an investigation", "In force", "Default", "Built-in default", "(plant-wide; this unit has no own version)" (now its badge and line);
  - units (h, %, days, run hours, ×);
  - the consequence markers.
- The form:
  - every field and its id, every default from the version in force, every check (`inputOf`, `rulesInputOf`, `percentError`) and its words;
  - "Why this change (optional)", "Save as new version", "Saving…";
  - the money limit needing its currency; the RCA error alert;
  - the optional Critical tier ("not set — the default applies");
  - the FMEA priority rules and consequence markers carried from the version in force.
- The requests and query keys, the idempotency key, the 20-row keyset pages of the history, and the role rule (manager approvers write; the server refuses others and a plant-wide write without a plant-wide grant).
- Sizes: 40 px inputs, compact table rows (D2-2).
- Names read by tests:
  - `rca-policy-read-only` (operators see no "New version": now no view link and no form);
  - `rca-policy-form`, `rca-policy-effectiveness`, `rca-policy-analysis-rules`, `rca-policy-methods`, `rca-tier-<class>`;
  - the field labels read by `rca-policy-rules-fields.test.tsx` ("Minimum state-data coverage for a verdict (%)", "Critical consequence");
  - `ruleFacts` labels ("Effectiveness", "Methods by consequence") read by `rca-qa-audit-model.test.ts`.

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): Who should reach this page, and from where?** Today only manager approvers see a link (the Event Hub header). Every member can open the address, and reliability engineers read it to see why a trigger fired.
   - Options:
     - (a) every role: the Event Hub's band link ("RCA trigger settings ↗", page 29), and each recommendation's "RCA policy v2" (event page, RCA analysis › Recommended) opens this page at that version;
     - (b) every role: the Event Hub's band link only;
     - (c) as today, manager approvers only.
   - **Recommended: (b).**
   - Why:
     - rca-sme page note: Farid reads why a trigger fired; invariant 4: a recommendation names its policy version;
     - the page already opens read-only for everyone; the link is all that is missing;
     - (a) also changes the recommendation line on pages 18 and 30, so it is better taken with Ask 3 later.
   - Cost if wrong: one link more for readers, on page 29's band.
2. **Ask (owner): Show the three rule values the page receives but does not show?** They are the 5-Why minimum levels, the consequence classes where any repeat is "not effective", and the FMEA priority rules (today only "9 priority rules").
   - Options:
     - (a) all three in the Investigation rules card, the priority rules as a small table (Priority · Severity from · Occurrence from · Detection from);
     - (b) only the two values; the priority rules stay a count;
     - (c) as today.
   - **Recommended: (a).**
   - Why:
     - rca-sme C1 and M5: rules and policy versions visible;
     - the minimum levels and the zero-repeat classes decide acceptance and verdicts, and a manager edits them in the form but cannot read them back;
     - the priority rules are illustrative values (`app-model.md`), and showing them is what makes that checkable;
     - nothing new is requested.
   - Cost if wrong: one table and two lines.
3. **Ask (owner): Should a version in the history open in full?** Today a past version shows only its triggers.
   - Options:
     - (a) a row opens that version's whole read-out under the table (the same two cards, headed "Version 1 · 17 Oct – 18 Oct 19:48"), in the URL (`&version=1`);
     - (b) as today.
   - **Recommended: (a).**
   - Why:
     - a recommendation or an action's baseline names the policy version it was made under ("RCA policy v1"); its effectiveness and method rules are otherwise unreadable after a change;
     - the list response already holds each version's whole body, so nothing new is requested.
   - Cost if wrong: one row click and one card below the table.
4. **Ask (owner): The method groups are typed as keys ("five_why, fishbone"). Pick methods by name instead?**
   - Options:
     - (a) a picker per class: each group is a row of the eight methods as toggle buttons by name, with "Add a group" and "Remove group". The same groups are stored, and an empty group is never sent;
     - (b) keep the typed keys, and move the key list from the form into the help as a table;
     - (c) as today.
   - **Recommended: (a).**
   - Why:
     - the owner's text rule (no code names on screen) and QA L9 ("never `five_why` / `logic_tree` on screen") hold everywhere else on the page;
     - typed keys invite a 422 `INVALID_POLICY`;
     - these rules decide how deep an investigation must go before acceptance (rca-sme gates), so a mistyped key is a governance error.
   - Cost if wrong: one new control (~90 lines) used only here.

## Rulings

1. **Ruling: the header is the eyebrow "Daily operations" (the Event Hub's sidebar section) and the title "RCA trigger settings". There is no breadcrumb and no description.**
   - The name stays: it is the Event Hub link's name and the tests' heading. The skill and page list call it "RCA trigger policy"; the version table's caption stays "RCA trigger policy versions".
   - Why: owner header rule; defect 1.
   - Cost if wrong: one heading.
2. **Ruling: an object band (`PageBand label="RCA trigger scope"`):**
   - the scope select first, unlabelled and named by its options ("Whole plant", the units), with the accessible name "Applies to" and a fixed width (`w-56`);
   - at the far end, the outlined main exit "Event Hub ↗" (`ExitGlyph`);
   - below 640 px, one summary button ("Whole plant", or the unit) opening the sheet.
   - Why: owner band rule; defect 14 (the way back).
   - Cost if wrong: none.
3. **Ruling: the page's three questions become a views row (shared `ViewRow`, `?view=`): "In force" (default) · "New version" (manager approvers only) · "Version history". `?unit=` is kept across views.**
   - The foot strip (`PageFootStrip`) reads "Next: New version →" (writers) or "Next: Version history →" (readers) on In force, "Next: Version history →" on New version, and nothing on the last view.
   - Why: three distinct questions in work order: what applies now, write a new version, what applied when. The long form no longer repeats every value under the read-out, and the history stops being a collapsed section. Tabs and views rule; defect 2.
   - Cost if wrong: a manager clicks once to reach the form.
4. **Ruling: In force holds two report cards (X20), "Triggers" and "Investigation rules", each with its one help button.**
   - The Triggers head line reads "Version 2 · in force since 18 Oct 19:48", or "Version 1 · built-in default".
   - Rows are a two-column definition list at 640 px and wider, label above value below.
   - Why: X20, D10; defects 2, 3.
   - Cost if wrong: none.
5. **Ruling: the Triggers card lists one rule per row, named as its recommendation is named, with its value in plain words; a switched-off rule reads "Off":**
   - Long unplanned stop: "An unplanned stop of 2 h or longer";
   - Large lost quantity: "Approved lost quantity of one stop from 1.0 % of the unit's daily plan";
   - Same failure repeating: "3 incidents of the same asset and failure mode within 30 days";
   - **Bad-actor trigger:** "8 h of same-mode unplanned downtime on one asset within 90 days", with the muted line "Recommendations name it "Downtime adding up on one asset"";
   - High valued loss: "Off" (ruling 6);
   - Safety or critical consequence: "Always, on an event marked Safety or Critical";
   - Critical assets: "Criticality critical: the stop, quantity and bad-actor limits × 0.50";
   - When a trigger fires: "Recommend an investigation".

   The bad-actor words are page 21's: "Bad-actor trigger", "same-mode unplanned downtime", "limit".
   - Why: rca-sme invariant 4 (what fired, named as it fired); the dispatch (match page 21's help); defects 3, 7.
   - Cost if wrong: words only.
6. **Ruling: the money-limit row (and its part of a history row) shows only to roles that see money (`canViewMoney`). Others get no row and no empty slot.**
   - Why: rca-sme invariant 15, red flag "empty money slot"; defect 5. The server withholds the value, so the screen must not word its absence as "no money limit".
   - Cost if wrong: an operator does not learn that a money trigger exists.
7. **Ruling: the Investigation rules card shows, one row each:**
   - **Effectiveness:** "Baseline 90 days before the action · at least 600 run hours after · 50 % fewer same-mode incidents per run hour · a verdict needs 95 % state-data coverage · review after 90 days", plus, with Ask 2, "Any repeat is not effective for: Major";
   - **FMEA:** "RPN · an action from RPN 100 or severity 9+", plus, with Ask 2, the priority rules table;
   - **5-Why:** "5 levels as guidance", plus, with Ask 2, "at least 1"; "evidence on every level"; "not accepted alone: operator error, human error, operator mistake";
   - **Methods by consequence class:** a table Class · Methods needed · Minimum team, groups joined "Timeline + (Fishbone or Logic tree) + (5-Why or Fault tree)", one line per class, stacked on phones.

   The labels "Effectiveness" and "Methods by consequence" stay (`ruleFacts` and its test).
   - Why: defect 3; each fact once; Ask 2.
   - Cost if wrong: none.
8. **Ruling: under a unit with no version of its own, the Triggers card carries the neutral badge "Plant-wide" (R-1) and the head line "Version 2 of the whole plant · this unit has no own version".** The New version card's head line then reads "A version for HDPE Extruder 1 only; the plant-wide version stays for the other units."
   - Why: each fact once; the scope of a save said where it is made.
   - Cost if wrong: wording only.
9. **Ruling: for roles that cannot write, the Triggers card's head line ends with "Manager approvers change these settings." (test id `rca-policy-read-only` kept, with the shared read-only badge for read-only roles), and no "New version" view is offered.**
   - Why: rca-sme R2; QA L7.
   - Cost if wrong: none.
10. **Ruling: New version is one report card under the views row (titleless: the view names it). Its head line reads "A version for the whole plant. It applies from the moment you save, to new and running events; earlier recommendations stay as they were." Parts (`FormPart`), in today's field order:**
    - **Triggers:** the seven trigger fields and "When a trigger fires";
    - **Critical assets and money limit:** four fields;
    - **Effectiveness**;
    - **FMEA and 5-Why**;
    - **Methods per consequence class**;
    - **Why this change:** "Why this change (optional)".

    Then "Save as new version" (primary). The framed fieldsets become parts, with test ids kept.
    - Why: X20; owner form rule; defects 2, 15.
    - Cost if wrong: part names only.
11. **Ruling: every select is 40 px (`FORM_SELECT_CLASS`). "Critical asset criticalities" becomes a text input. The four team hints become the methods part's one hint: "Accepting an investigation needs at least this many members; leave Critical's fields empty to use the default."**
    - Why: defects 10, 11; each fact once.
    - Cost if wrong: none.
12. **Ruling: the bad-actor field reads "Bad-actor trigger: same-mode unplanned downtime (hours)". Its hint reads "Unplanned downtime of one asset and failure mode, summed back over the window from each stop; empty = off." The next "…within (days)" hint reads "The bad-actor trigger's window, counted back from each stop."**
    - With Ask 4 (a), the method keys and their instruction leave the screen. With (b), they move into the help as a table.
    - Why: defects 4, 6; page 21's words.
    - Cost if wrong: wording only.
13. **Ruling: every check the form already makes shows its message under its field, with the danger border (X24).** For example: "Enter a whole number of minutes, 0 or more", "Enter a whole number of 1 or more", "Enter a factor above 0, up to 1", "Choose the money limit's currency". The two percent messages are kept word for word.
    - "Save as new version" stays disabled while a value is out of range, with `DisabledReason` "Correct the marked fields first."
    - Why: disabled buttons say why; defect 8. The checks are today's (`inputOf`, `rulesInputOf`), now said per field.
    - Cost if wrong: none (the server re-checks).
14. **Ruling: the form uses the shared unsaved-changes guard while its values differ from the version it started from. A link out, the views row, Back, and a change of the band's scope (through `confirmLeave()` before `setParams`) ask first. Saving passes through.**
    - Why: standing form rule; defect 9.
    - Cost if wrong: one prompt when someone leaves on purpose.
15. **Ruling: after saving, the page opens In force for the same scope, which shows the new version, with the status line "Version 3 saved; it applies from now." The words "Saved: the new version applies from now." go.**
    - Why: each fact once; the reader sees what is now in force.
    - Cost if wrong: one view change.
16. **Ruling: Version history is one titleless report card (the view names it) with its help.**
    - Columns stay (Version · Triggers · When it fires · From · Until · Set by · Why).
    - The Triggers cell lists one rule per line, in the In force words, with the money line for money roles.
    - Dates read "18 Oct 19:48" (the year outside the current plant year); "In force", "Default" and "Built-in default" stay; an empty "Why" reads "Not stated".
    - Below 640 px each version stacks (`StackedCell`): line 1 "Version 2 · In force since 18 Oct 19:48"; line 2 set by and why; then the trigger lines.
    - The pager stays.
    - Why: X16; defects 12, 13.
    - Cost if wrong: none.
17. **Ruling: one help per card, under the eyebrow "Daily operations":**
    - **About RCA triggers:**
      - What it shows (the header's sentence);
      - How triggers fire: any one is enough; a trigger recommends an investigation and never changes the event; under "Open an investigation automatically" it opens a Draft one; advisory events only recommend; a repeat on an open investigation about the same problem is added to it;
      - Each trigger: one line each. The bad-actor trigger in page 21's sentence: the cumulative same-mode downtime rule; it counts its own window back from the stop it fires on; Bad actors shows it per asset;
      - Critical assets;
      - Trigger rules: the extra "RCA trigger hint" rules in Codes & rules;
      - Plant and unit versions.
    - **About investigation rules:** effectiveness, FMEA, 5-Why and methods, each with what it decides (acceptance, verdicts).
    - **About a new version:** applies from now to new and running events; earlier recommendations stay; the consequence markers and FMEA priority rules carry over unchanged; a plant-wide version needs a plant-wide grant.
    - **About version history:** newest first; who set each and why; opening a version (Ask 3).

    Sentence case; no "server" or code names.
    - Why: D10; defect 15; the hidden items.
    - Cost if wrong: long dialogs.
18. **Ruling: below 640 px everything is one column:**
    - the band is its summary button; the views row scrolls sideways inside itself;
    - definition rows stack label over value; the methods and priority tables and the history stack;
    - the form's parts are one column, and the methods picker's toggles wrap;
    - no sideways page scroll at 390.
    - Why: X16; defect 3 at 390.
    - Cost if wrong: none.
19. **Ruling: no status badge is added. Classification badges stay neutral ("Plant-wide"); "In force" stays text; the version is text ("Version 2").**
    - Why: R-1; state lives only in labelled badges, and none is a state here.
    - Cost if wrong: none.
20. **Ruling: the requests, the payload (exact DTO fields), the idempotency key, the carried consequence markers and FMEA priority rules, the 20-row history pages and the role rules stay as they are.**
    - Why: owner rule (keep every field and validation); the API refuses undeclared fields.
    - Cost if wrong: none.
21. **Ruling (cross-page, flagged, not built here):**
    - Page 21's help says the bad-actor trigger "recommends an investigation and never opens one", which is true only while the policy says "Recommend an investigation". It also says "halved for a critical asset", where the policy's factor is 0.50 today and can be changed here.
    - Page 21 should read "recommends an investigation (or opens a Draft one when the RCA trigger settings say so)" and "times the critical-asset factor (0.50 today)".
    - Unifying "Downtime adding up on one asset" into "Bad-actor trigger" on recommendations is a wording change on pages 18, 21 and 30.
    - Why: the dispatch asks for matching words; the words must stay right when a manager changes the policy.
    - Cost if wrong: page 21's help stays right only under today's settings.
