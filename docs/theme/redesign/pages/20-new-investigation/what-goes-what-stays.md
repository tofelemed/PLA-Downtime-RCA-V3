# Page 20 — New investigation (`/rca/new`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP**: the RCA section is not under standing approval D12. Choices only the owner can make are **Asks**, each with a Recommended answer. My own layout and wording calls under the standing rules are **Rulings**. Nothing is built.

Sample: `sample.html`. Parameters:
- `?mode=event` for an investigation started from an event; the default is a new investigation from the list.
- `&kind=loss` for an event that is a production loss rather than a stop.
- `&link=existing` for "Add to an existing investigation".
- `&ongoing=1` for an ongoing stop.
- `&from=loss` for a start from a loss line.
- `&role=reader` for sara, leila, neda or omid: the refusal.
- `&state=sending | refused | linkfailed | loading | error` for the states.
- `&help=case | evidence | similar` opens a help dialog.
- `&narrow=1` shows the 390 px view.
- `&theme=night` shows Night.

SME & functional check: `sme-check.md`. Build list: `build-tasks.md`, which assumes the Recommended answer of every Ask.

**Figures.**
- From the before captures (`docs/theme/redesign/evidence/pages/20-new-investigation/before/`, HDPE-TRAIN, 13 Nov 2026): the standalone form as admin at 1440, 1000 and 390 in day and night.
  - Empty title and problem statement with their placeholders; Priority "Medium"; Target close date empty ("YYYY-MM-DD"); Unit "Whole plant"; Template "No template (empty logic tree)" with "No active template in this plant."
  - "Create investigation" disabled with "Enter a title to create the investigation."
- reza and farid see the form; sara, leila, neda and omid see "No access" with "Only reliability engineers and manager approvers open investigations."
- The event mode was not captured. It is read from the code (`pages/event-case-section.tsx`).
- Illustrative, and marked in the sample:
  - Every event figure: the 17 Oct 08:00 stop on HDPE Extruder 1 · EXT1-Main, taken from the title of HDPE-TRAIN's investigation "Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)", with its end, duration, reason code, failure mode and revisions.
  - The trend window, the recurrence counts, the approved impact and its value, the similar entries and their scores, the existing investigations' priorities, and the error texts.

No figure was read from the app or the API for this proposal.

## Shared with other pages (said once)

| Piece | File | Effect elsewhere |
|---|---|---|
| Eyebrow "Asset reliability" | `PageHeader eyebrow` | All RCA pages (see page 18) |
| `FormPart` (built on page 11) | `ux-kit/form-part.tsx` | Reused as is |
| `priorityLabel` ("Not set"), short RCA dates | `rca/model/rca-labels.ts`, `rca/use-rca-format.ts` (page 18) | Built once with page 18. Whichever page builds first adds them |
| `EvidenceView` dates in the short plant form | `rca/components/evidence-view.tsx` | Page 19's Links & outcome shows the same package rows. One change, both pages |
| `SimilarKnowledgePanel` opt-in `headingHidden` and own empty text | `rca-knowledge/similar-knowledge-panel.tsx` | The event page's RCA panel keeps its heading until page 30 |
| `linkedEventKind` for the event's words | `rca/model/rca-labels.ts` (exists) | Already used by the workspace's links |

## What is there today (code)

Code:
- Route: `app/routes/reliability.tsx` line 21 (`/rca/new`, lazy `NewCasePage`; it ranks before `/rca/:caseId/*`).
- Page: `rca/pages/new-case-page.tsx` (111 lines):
  - `NewCasePage`: no plant gives the no-permission state; not an RCA writer gives `NoAccess`; `eventId` gives `EventCaseSection`, otherwise `StandaloneCase`.
  - `DESCRIPTIONS`: three header sentences.
- `pages/new-case-form.tsx`: `NewCaseFields`, the fields grid.
- `cases/status-fields.tsx`: `PrioritySelect` and `ConsequenceSelect` (the latter used on the Overview only).
- `cases/unit-select.tsx`: "Whole plant" + units.
- `pages/template-select.tsx`: active templates, every page loaded.
- `pages/event-case-section.tsx` (154 lines):
  - `EventFacts`: "Stop being investigated" and "Evidence package".
  - `ModeChoice`, `useLinkSubmit`, `usePrefill`.
  - `CaseSearch`, from `link-dialog/case-search.tsx`.
  - "Why this link (optional)".
  - `SimilarKnowledgePanel`, collapsible.
- `pages/event-header-card.tsx` (bordered `dl`), `pages/use-event-case-facts.ts`, `model/event-case-prefill.ts` (`eventCaseTitle`, `eventCaseProblem`).
- `components/evidence-view.tsx`, `components/approved-impact.tsx`, `model/evidence-summary.ts`.
- `pages/use-new-case-guard.ts` (`useUnsavedChangesGuard`, `TITLE_REQUIRED_REASON`).
- `pages/use-loss-line-follow-up.ts`, `pages/loss-line-follow-up-error.tsx`.
- `model/rca-form.ts`: `emptyCaseForm` (Draft, Medium, consequence null), `buildCreateBody` with the exact DTO fields.
- `model/start-rca.ts`: `readStartRca` reads `eventId`, `lossLineId`, `unitId`, `title`, `description`.
- `rca-knowledge/similar-knowledge-panel.tsx`, `rca-knowledge/components/quality-score.tsx`.

Entry points:
- The list's "New investigation".
- The event page's "Create or link investigation" (`/rca/new?eventId=`).
- The Recommended tab's "Create investigation" and "Link to existing" (`&mode=existing`).
- `StartRcaLink` beside period loss candidates, PLA loss events, downtime Pareto reasons, downtime asset bad actors and reliability bad actors. It carries `eventId`, `lossLineId`, `unitId`, `title` and `description`.
- The legacy `/rca?eventId=`.

Server:
- `POST /v2/rcas`, with an idempotency key; RCA writers. A unit-limited writer must name a unit (403 `TENANT_SCOPE_REQUIRED` for a whole-plant case).
- `POST /v2/production-events/:id/rca-link`: create or link with the evidence package; linking twice keeps the link.
- `POST /v2/rcas/:id/links` for the loss line.
- `GET /v2/production-events/:id/rca-evidence`: the package preview.
- `GET /v2/rcas?assetId=&reasonCodeId=&from=&to=&q=`: the existing-investigation search.
- `GET` similar knowledge for an event.
- `GET /v2/rca-templates?status=active`.

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "RCA Analysis › New investigation" (automatic trail from `back`).<br>h1 "New investigation", or "Investigate an event" with `eventId`.<br>Description:<ul><li>standalone: "The investigation starts as Draft. Link events, approved loss lines or work orders from it afterwards."</li><li>loss line: "The new investigation is linked to the loss line, with its approved impact in the evidence package."</li><li>event: "Add the event to an existing investigation or open a new one. The link stores the evidence package; it never codes the event or changes its loss."</li></ul>Back: "RCA Analysis", or "Back to the stop" (the event page) |
| Standalone: `Section` "Investigation" (unframed, large title) | Two-column grid:<ul><li>Title * (placeholder "Brief description of the issue", 255 characters)</li><li>Problem statement (textarea, "What happened, where and when")</li><li>Priority (Low · Medium · High · Critical, default Medium)</li><li>Target close date (plant date field with calendar button, "YYYY-MM-DD")</li><li>Unit (Whole plant · units; prefilled from `unitId`)</li><li>Template ("No template (empty logic tree)" · "Name (n nodes)"; "Loading templates…"; hint "No active template in this plant.")</li></ul>Then the refusal alert and the loss-line follow-up error.<br>Buttons: "Create investigation", or "Create investigation and link the loss line" (primary, disabled until a title and while sending) · "Cancel" (outline; the guard asks; then `/rca`).<br>Under them: "Enter a title to create the investigation." |
| Event: `Section` "Stop being investigated" | Bordered `dl`: Unit · Asset ("No asset recorded") · Time ("start → end", "Ongoing") · Duration (`DurationText`; "—" / "Ongoing") · Reason ("Not coded yet") |
| Event: `Section` "Evidence package" + description "Stored with the link: revisions, cause codes, trend window, recurrence and approved impact." | Loading skeleton; error with Retry.<br>`dl`:<ul><li>Event revisions (n)</li><li>Cause ("CODE Name · failure mode", "Not coded")</li><li>Trend window ("from – to (n signals)")</li><li>Recurrence (90 d) ("same asset n · same reason n", "—" when the event has none)</li><li>Approved impact: quantity per kind and unit; for money roles "Value basis: … (at link time)", the amount per currency, "Not valued (n of m lines without a value)" and "(provisional exchange rate; revalued when the final rate is approved)"; a footer "n approved lines. <basis sentence>"; none: "No approved loss yet (no approved period carries a line of this cause)."</li></ul> |
| Event: `Section` "Investigation" + description "Linking twice is harmless: an existing link is kept." | Radios "Open a new investigation" · "Add to an existing investigation" (`?mode=existing` preselects).<br>New: the fields above without Unit (the event's unit is used). Title and problem statement are prefilled once from the event facts.<br>Existing: checkboxes "Same asset" (on when the event has an asset, disabled without), "Same reason" (disabled when not coded), "Within ±7 days"; search "Search investigation titles"; listbox "Existing investigations" of "title · status · priority" (`?? 'Medium'`); "Show more investigations"; "No investigation matches."<br>Then "Why this link (optional)" (textarea, 2,000 characters), the errors, and the buttons "Create investigation and link" or "Link to investigation" · "Cancel" (a link to the event page).<br>Under them: "Enter a title …" or "Choose the investigation to link to." |
| Event: `Section` "Similar past investigations" (collapsible, closed) | Inside, an h4 "Similar past investigations" again.<br>Rows: entry title (link to `/rca-knowledge-base/:id`), match badges ("same failure mode", "same asset", "same reason", "same unit", "similar words"), "Record quality 80 / 100" (primary fill at ≥ 70).<br>Empty: the generic "No data · Nothing matches the current scope and filters."; error with Retry |
| No access | Breadcrumb, h1 "New investigation", "No access · Only reliability engineers and manager approvers open investigations." |
| No plant | "Choose a plant to open an investigation." |
| After saving | The workspace `/rca/:id` (replace). With `lossLineId` the loss line is linked first ("Started from the loss line"). A refused loss-line link stays on the page with the error and "The investigation was saved, but the loss line could not be linked. Open the investigation and link it from Links." |

By role (server role set `RCA_WRITERS`, checked against the captures):
- **admin**, **reza** (manager_approver), **farid** (reliability_engineer), maryam: the form (captures `role-reza.png`, `role-farid.png` as admin's). Writers all see money, so the approved impact shows its value.
- **sara**, **leila**, **neda**, **omid**, and every other role: "No access" with the writers named (captures). None of them is offered a way here: the entry points are writer-only.

Declared or computed plant: no difference in the form. On a declared plant (HDPE-TRAIN) the events offered for investigation are often production-loss events, and today's words call them "stop" (defect 1).

### Items hidden today

- Similar past investigations: collapsed, and not even requested until opened.
- Why "Same asset" or "Same reason" is disabled.
- That a closed investigation in the search cannot take a new link (the server answers 409 `CASE_CLOSED`).
- The failure mode, the trend signals' names and the revision kinds: only counts and the Cause row show.
- What the recurrence counts count: stops and failure work orders on the same asset or reason in the 90 days before, one per occurrence.

### Repetitive text

- "Similar past investigations" twice: the section title and the panel's own h4.
- "Investigation" as a section title under the h1 "New investigation".
- The reason twice in event mode: "Reason" in the stop card and "Cause" in the evidence package.
- Two ways back to one address: the header's back link and Cancel both go to the event page (event mode) or to `/rca` (standalone).
- The loss-line link said twice: the header description and the button "Create investigation and link the loss line".

### Defects found while reading

1. Every event is called a "stop": "Stop being investigated", "Back to the stop", the prefilled problem "Stop on …" and the title fallback "Stop". The event may be a production loss, slowdown or quality loss, as many are on a declared plant. The package carries `physicalType` (glossary M1).
2. The existing-investigation search lists closed investigations as choosable. Linking to one is refused (409 `CASE_CLOSED`, DECISIONS 2026-10-19 H1).
3. "Same asset" and "Same reason" are disabled without saying why (§13 rule 15).
4. An empty priority reads "Medium" in the search's rows (rca-sme K2).
5. Cancel always lands on `/rca` (standalone), even when the page was opened from a Pareto reason, a bad actor or a period loss. In event mode it lands on the event page even when opened from the Recommended tab. The list's filters are lost.
6. While sending, the primary is only disabled, with no "Creating…" word.
7. With no active template, Template is an enabled select with one option and a hint below.
8. Dates in ISO form ("2026-10-15 22:39") in the stop facts, the trend window and the prefills.
9. Three block looks on one page: large unframed section titles, a bordered box inside a section (a nested frame), and a collapsible. X20 gives one framed card.
10. The header holds a sentence and a back link (owner header rule).
11. The no-access state's only way out is the breadcrumb.
12. "Similar past investigations" empty shows the generic "No data · Nothing matches the current scope and filters.", not why.
13. "Record quality 80 / 100" is a primary-filled badge for a score. This is the knowledge base's component (pages 24–25).
14. Event mode at 1440: the form starts under two sections (about 420 px of facts), so the buttons fall below the first screen (code read: the sections' heights).

## What goes

The "#" column is the numbered badge in `sample.html`.

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb, back link, header description | Header = eyebrow + title (ruling 1). The way back is Cancel (ruling 3). The three sentences go into the Investigation help word for word (ruling 5) |
| 2 | "Stop being investigated" section and its bordered box | The band states the event once (ruling 2). Its Reason is said once, by the package's Cause (ruling 10) |
| 14 | The evidence package's section description | Its card's help, word for word (ruling 10) |
| 5 | "Linking twice is harmless: an existing link is kept." | The Investigation help, word for word (ruling 5) |
| 8 | The similar panel's inner h4 | Gone. The card title says it once (ruling 11) |
| 13 | Template's hint line "No active template in this plant." | The reason of the disabled select (ruling 13) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 + description + back → eyebrow "Asset reliability" + "New investigation" / "Investigate an event" (ruling 1) |
| 2 | The event | A bordered card → the band: "Stop · 17 Oct 08:00 – 10:45" as a read-only field, then "HDPE Extruder 1 · EXT1-Main · 2 h 45 min" (ruling 2) |
| 3 | Way back | Back link + Cancel → Cancel only, returning to the opener. The band end holds the exit only when the form is not shown (ruling 3) |
| 4 | Event layout | Three stacked sections → two columns from 1280 px: the Investigation card left, Evidence package and Similar past investigations right; one column below (ruling 4) |
| 5, 6 | Form | Bare grid under a large title → one framed card "Investigation" with one help button and titled parts: "Problem", "Scope", "Starting point (optional)"; event mode adds "New or existing", "Find the investigation" and "Link note (optional)" (rulings 5, 6) |
| 7 | Consequence class | Not on the form → optional select in "Scope", default "Not classified" (Ask 1) |
| 8 | Similar past investigations | Collapsed at the end → an open card in the right column (Ask 2) |
| 9 | Event words | "Stop" for every event → the event's kind: "Stop" for a downtime event, "Production loss", "Slowdown" … for the others (ruling 8) |
| 10 | Dates | ISO → short plant form on screen; in prefills, the short form with the year (rulings 9, 19) |
| 11 | Existing search | Closed investigations choosable, mute disabled toggles, "Medium" → closed ones disabled with their reason, toggles with reasons, "Not set" (ruling 12) |
| 12 | Busy state | Silent → "Creating…" / "Linking…" (ruling 7) |
| 13 | Template without templates | Enabled single option → disabled with "No active template in this plant." (ruling 13) |
| 14 | Evidence package | Unframed section with a description → one framed card with one help button; rows unchanged (ruling 10) |
| 15 | No access | Breadcrumb only → the band's exit "RCA analysis ↗" or "Back to the event ↗" (ruling 14) |
| 16 | Phone | One column, the band wraps, no sideways scroll (ruling 18) |

## What stays

**Frame**
- Route and lazy load, the no-plant and no-access states (words kept), `Page`.
- The three paths: standalone, loss line, event; new or existing.
- Query parameters `eventId`, `mode`, `lossLineId`, `unitId`, `title`, `description` (`readStartRca`, clipped as today).
- The landing on the workspace after saving (replace).

**Fields and values** (ids, defaults, order of the DTO)
- Title (`case-title`, required marker, `aria-required`, 255 characters, its placeholder).
- Problem statement (`case-description`, its placeholder).
- Priority (`case-priority`, default Medium).
- Target close date (`case-target`, plant day field).
- Unit (`case-unit`: standalone only, "Whole plant" default or the prefilled unit; event mode uses the event's unit).
- Template (`case-template`).
- Mode radios (`mode-new`, `mode-existing`).
- The search's three checkboxes (`by-asset` on when the event has an asset), its search, listbox and "Show more investigations".
- "Why this link (optional)" (`link-reason`, 2,000 characters).
- The prefills, once, unless typed.

**Validation and payload**
- The title rule and `TITLE_REQUIRED_REASON`; "Choose the investigation to link to.".
- `buildCreateBody`: exact DTO fields, Draft status; the event's unit on a create-and-link.
- The idempotency keys; the loss-line follow-up and its error with "Open the investigation".
- The server's checks: scope, closed, role.

**Actions**
- "Create investigation", "Create investigation and link the loss line", "Create investigation and link", "Link to investigation", "Cancel" (words, order, primary or outline).
- The unsaved-changes guard on every in-app link, on Back and on reload; Cancel asks first.
- `FriendlyErrorAlert` for refusals.

**Evidence package**
- Every row and word: Event revisions, Cause, Trend window, Recurrence (90 d), Approved impact with its quantities, value view "(at link time)", currencies, "Not valued (…)", the provisional exchange-rate note, the basis sentence, "No approved loss yet (…)".
- Money only for `canViewMoney`.

**Similar past investigations**
- The server's ranking, the entry links, the match words, the Record quality score.

**Roles**
- `canWriteRca` (server `RCA_WRITERS`) for the page; the refusal text for everyone else.

**Test ids**
- `new-case-fields`, `create-case`, `create-case-reason` / `link-rca-reason`, `link-rca-form`, `link-rca-submit`, `case-search`.
- `event-header-card` (moves to the band), `event-header-time`, `evidence-package`, `evidence-recurrence`, `approved-impact`, `approved-impact-none`, `approved-impact-view`, `approved-impact-provisional`.
- `similar-knowledge`, `quality-score`, `loss-line-link-failed`.

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): should the form ask for the consequence class?** Today it is set later, on the Overview. A new investigation starts "Not classified".
   - Options:
     - A: add an optional "Consequence class" select (Not classified · Minor · Significant · Major · Critical, default Not classified) in the "Scope" part, with the Overview's hint "Actual or potential consequence; sets the methods and team the investigation needs.".
     - B: keep it on the Overview only.
   - **Recommended: A.**
   - Why:
     - Risk-based RCA practice sets the investigation level when it is started: the class decides the methods, team size, charter and coded root cause the investigation will need (CA7, D-T4). The facilitator then forms the right team from the first day.
     - The create body already sends `consequenceClass` (null), so no backend change is needed.
     - The select is the Overview's own `ConsequenceSelect`, reused.
     - Nothing is required: "Not classified" stays valid until the accept gate.
   - Cost if wrong: one optional field on the form.

2. **Ask (owner): Similar past investigations, open or collapsed?**
   - Options:
     - A: an open card in the right column beside the form (below the evidence package; below the form under 1280 px), loaded with the page.
     - B: keep it collapsed at the end, loaded only when opened.
   - **Recommended: A.**
   - Why: RCA practice checks earlier lessons before opening a new investigation. The list helps choose "new or existing" and word the problem statement, and it is short. It costs one request per visit, and only on the event path.
   - Cost if wrong: one request per visit, and a card that takes the right column's space.

## Rulings

1. **Ruling: the header is the eyebrow "Asset reliability" and the title "New investigation", or "Investigate an event" with `eventId`, as today. No breadcrumb, back link or description (`breadcrumbs={false}`). The tab title is "Asset reliability · New investigation" or "Asset reliability · Investigate an event".**
   - The event title stays generic. The event's kind is known only after the package loads, so a kind-specific title would change under the reader. The band names the kind (ruling 2).
   - Why: owner header rule; page 11 ruling 1.
   - Cost if wrong: none.

2. **Ruling: in event mode a band (`PageBand label="<Kind> being investigated"`, e.g. "Stop being investigated", today's words) states the event once.**
   - A read-only field: "Stop · 17 Oct 08:00 – 10:45" (kind, start – end; "– ongoing" while open).
   - Then the facts: "HDPE Extruder 1 · EXT1-Main · 2 h 45 min" (unit, asset or "No asset recorded", `DurationText` or "Ongoing").
   - `event-header-card` and `event-header-time` stay on these elements.
   - The reason is not repeated: the evidence package's Cause row states it with its code and failure mode, and the prefilled title states it too.
   - While the package loads, a labelled skeleton field. When it fails, "Not available" in the band; the evidence card holds the error and Retry.
   - The standalone path has no band: it has no object.
   - Why: owner object rule, the object first and once (page 11 ruling 2); each fact once (repetitive text); no nested frame (X20).
   - Cost if wrong: the reason sits in the evidence card rather than beside the time.

3. **Ruling: while the form is shown, Cancel is the one way back, and the band end stays empty.**
   - Cancel goes back one step when the page was opened from inside the app (`location.key !== 'default'`). Otherwise it goes to the event page (event mode) or `/rca`.
   - Cancel keeps its words, its look, and the guard's question when anything was typed. The guard follows the held navigation (page 11 fix 11.1).
   - When the form is not shown (no access), the band holds only its exit: "Back to the event ↗" (outlined, with `eventId`) or "RCA analysis ↗".
   - Why: shared rule "Cancel keeps the navigation context"; page 11 ruling 3 (no duplicate way out); defect 5. The many entry points (list, event page, queue, Pareto, bad actors, period candidates) need no state passed to them.
   - Cost if wrong: a page opened in a new browser tab falls back to the default target.

4. **Ruling: in event mode, from 1280 px, two columns.**
   - Left (main): the Investigation card.
   - Right (`w-96`, the design system's 320–400 px inspector width): Evidence package, then Similar past investigations.
   - Below 1280 px one column in the same order: Investigation, Evidence package, Similar past investigations. The screen order equals the reading and focus order, and nothing is reordered by CSS.
   - Standalone keeps one full-width card.
   - Why: design system §7 (an inspector beside the main content on wide layouts, stacked below 1280); the buttons come into the first screen at 1440 (defect 14); G07 context continuity (the evidence stays in view while typing). Sizes and density unchanged (D2-2).
   - Cost if wrong: the evidence moves below the form at 1000 px.

5. **Ruling: one framed card "Investigation" (`Section framed title="Investigation" help`) holds the form, with one help button "About this card: Investigation". The title stays because it names what the help explains (page 11, 11.5).**
   - The help, "About new investigations", has these parts:
     - What it does: today's standalone sentence word for word; the status moves only through the workflow.
     - Fields: Title; Problem statement (facts only: what happened, where and when, no names or blame); Priority (chosen by the team); Target close date (a plant day); Unit (the whole plant needs a whole-plant grant); Consequence class (Ask 1: sets methods and team; can be set later); Template (its logic tree is copied).
     - Starting from an event: today's event sentence word for word; "Linking twice is harmless: an existing link is kept."; the link note is kept with the link.
     - Starting from a loss line: today's loss-line sentence word for word, and what happens when that link is refused.
     - Who may open: reliability engineers and manager approvers. Whoever opens an investigation cannot later approve its closure: the approver must be independent (rca-sme invariant 13).
   - Why: D10 (all help in one place); owner header and text rules; X20.
   - Cost if wrong: none.

6. **Ruling: titled parts through the shared `FormPart`, with aligned columns:**
   - **Problem**: Title (both columns), Problem statement (both columns).
   - **Scope**:
     - standalone: Unit · Priority, then Target close date · Consequence class (Ask 1);
     - event mode, where the band holds the unit: Priority · Target close date, then Consequence class.
   - **Starting point (optional)**: Template.
   - Event mode adds:
     - first, **New or existing**: the radios, named by the part's legend;
     - **Find the investigation**, in place of the three parts above when "Add to an existing investigation" is chosen: the checkboxes, the search, the list, "Show more investigations";
     - last, **Link note (optional)**: "Why this link". "(optional)" moves to the part title, once.
   - Controls are 40 px; labels and controls are level.
   - Why: owner dialog rule (titled parts, aligned columns); page 11 rulings 6 and 7; required part first, optional parts last.
   - Cost if wrong: test regex `/Why this link/` still matches.

7. **Ruling: the buttons keep their words, order and looks.**
   - While the request runs the primary reads "Creating…" (create) or "Linking…" (link, or create-and-link).
   - The disabled reasons stay as they are, wired by `aria-describedby`: "Enter a title to create the investigation." and "Choose the investigation to link to.".
   - Why: owner rule (disabled says why); page 11 ruling 10 (the neighbour pattern for a running save); defect 6.
   - Cost if wrong: none.

8. **Ruling: the event is named by its kind through `linkedEventKind(physicalType)`:**
   - "Stop" for a downtime event, "Production loss", "Slowdown", "Quality loss" … for the others. It applies to the band's name and field, the exit "Back to the stop ↗" / "Back to the event ↗" (by `eventNoun`), and the prefills.
   - The problem prefill becomes "Production loss on HDPE Extruder 1 from 29 Oct 2026 00:00 to 30 Oct 2026 00:00, 24 h. Reason recorded: …". The title prefill falls back to the kind when the event is not coded.
   - Why: glossary (a downtime event is a "Stop"; the others keep their label; DECISIONS 2026-10-19 L1 words); defect 1.
   - Cost if wrong: the prefill text of non-downtime events changes; tests that pin the downtime prefill stay the same.

9. **Ruling: prefilled text that is stored (title, problem statement) uses the short plant form with the year: "17 Oct 2026 08:00". On-screen facts use the short form without the year inside the current plant year: "17 Oct 08:00".**
   - Why: owner date rule for the screen. A stored title is read long after, so its date keeps the year.
   - Cost if wrong: the prefill drops "2026-" and keeps the year at the end.

10. **Ruling: the evidence package is one framed card (`Section framed title="Evidence package" help`).**
    - The description goes into the help word for word.
    - The help adds:
      - that the package is frozen when the link is made, values "at link time";
      - the Recurrence rule: stops and failure work orders with the same asset or reason in the 90 days before the event's start, one per occurrence;
      - that money shows only for roles that see money;
      - where the approved loss lines are: the event page's accounting link.
    - Rows and words stay. The trend window uses the short form.
    - The recurrence counts are not linked: no Event Hub filter reproduces the snapshot's rule (occurrences, failure work orders).
    - Why: D10; X20 (no nested frame); rca-sme invariant 11 (traceable evidence).
    - Cost if wrong: two links can be added later if the owner wants them.

11. **Ruling: Similar past investigations is one framed card (`Section framed title help`), open per Ask 2.**
    - The panel's inner h4 is left out (opt-in `headingHidden`; the event page keeps it until page 30).
    - The empty state says "No similar past investigation found." instead of the generic text.
    - The help says what the server matches on, in its weights: failure mode, asset, reason, words, unit. It says Record quality is the server's score of how complete the record is, and that the list is rule-based, not AI.
    - Match badges stay neutral. `QualityBadge` stays as it is: its look belongs to pages 24–25.
    - Why: each fact once; design system §13 rule 12 (empty gives its reason); rca-sme invariant 3 (rule-based, no violet); defects 12–13.
    - Cost if wrong: none.

12. **Ruling: the existing-investigation search.**
    - A closed investigation stays in the list as a disabled option that reads "… · Closed — reopen it before linking". The server refuses a link to it, and seeing it tells the facilitator a closed investigation of the same problem exists.
    - "Same asset" and "Same reason", when disabled, say why ("This event has no asset.", "This event is not coded.") through `title` and `aria-describedby`.
    - The chosen option takes the selected look (`surface.selected`, check glyph, `aria-selected`).
    - An empty priority reads "Not set" (`priorityLabel`).
    - Why: owner rule (disabled says why); DECISIONS H1 (closed is read-only); rca-sme invariant 16; defects 2–4.
    - Cost if wrong: one disabled row per closed match.

13. **Ruling: when the plant has no active template, Template is disabled with the reason "No active template in this plant." (today's hint, now its accessible description and tooltip). While templates load it stays as today ("Loading templates…").**
    - Why: §13 rule 15; defect 7.
    - Cost if wrong: none.

14. **Ruling: no access keeps the header, today's refusal words and the no-permission look, plus a band holding only the exit at its end (ruling 3). The no-plant state is unchanged.**
    - Why: page 11 ruling 3 (a page without its form still offers a way back); defect 11.
    - Cost if wrong: one link.

15. **Ruling: refusals and the loss-line follow-up keep their components and words (`FriendlyErrorAlert`, `LossLineFollowUpError` with "Open the investigation"), under the last part and above the buttons.**
    - Why: nothing to regroup; the follow-up is the right recovery.
    - Cost if wrong: none.

16. **Ruling: no tabs, no views row, no foot strip.**
    - Why: one question; the forward step is the submit, which opens the workspace (page 11 ruling 16).
    - Cost if wrong: none.

17. **Ruling: every field, id, default (Priority Medium, Draft, Whole plant or the prefilled unit, No template, "by asset" on when the event has an asset) and validation stays. The payload (exact DTO fields), the idempotency keys, the unsaved-changes guard, the role gate, the route and its query parameters stay too.**
    - Priority's preselected "Medium" is the form's default value, not a display of a missing one, so it is not a K2 case.
    - Why: owner form rule; the API refuses any undeclared field.
    - Cost if wrong: none.

18. **Ruling: on a phone (390) everything is one column.**
    - The band wraps (field, then facts).
    - Parts stack to one column (`FormPart` below 640 px).
    - The search's list is full width.
    - The buttons wrap.
    - The evidence package's `dl` keeps its two columns (9 rem label).
    - Nothing scrolls sideways.
    - Why: X16, G12.
    - Cost if wrong: none.

19. **Ruling: on-screen dates use the short plant form: the band, the trend window ("17 Oct 07:00 – 11:45 (12 signals)"), the search's window (unchanged: ±7 days of the event).**
    - Why: owner date rule (defect 8). Shared with page 19 through `EvidenceView`.
    - Cost if wrong: none.

20. **Ruling: the unit choice is not changed for unit-limited writers.** "Whole plant" stays offered; the server answers 403 `TENANT_SCOPE_REQUIRED` in words. Flagged as a data item: the browser does not know the writer's grants.
    - Why: no capability added or removed; the refusal is explicit.
    - Cost if wrong: a unit-limited writer meets the refusal once.
