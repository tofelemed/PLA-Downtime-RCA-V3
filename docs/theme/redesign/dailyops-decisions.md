# Daily operations section (pages 29–38): decisions for the owner

Date: 13 Nov 2026. Mode: propose and stop (owner, 13 Nov 2026: "Propose Daily ops 29–38").

**Owner answer, 13 Nov 2026 (plan.md D21): "Approve all recommended (Recommended)"**, the backend changes included. Month close: "Count declared periods (Recommended)".

**Proposals:** each page folder under `docs/theme/redesign/pages/` holds:
- `what-goes-what-stays.md`: the map, the Asks and the Rulings;
- `sme-check.md`;
- `sample.html`;
- `build-tasks.md`: assumes the Recommended answers.

**Evidence:**
- before shots: `evidence/pages/NN-…/before/` (HDPE-TRAIN, every role, three widths, day and night) and `evidence/pages-demo/NN-…/before-demo/`;
- sample renders: `evidence/dailyops-samples/NN-…-1440.png` and `-390.png`.

Every rule learned on pages 1–28 is already in the proposals and is not asked again. That covers:
- the card look and one help button per card;
- the band with the phone sheet;
- tables that stack on phones;
- plant-format date entries;
- `DurationText`;
- status badges and neutral classification;
- absence words;
- 40 px form controls;
- one primary button;
- no "server" on screen.

## Cross-page rulings (controller)

- **C-1 Eyebrow:** "Daily operations", the sidebar section name, on every page 29–38. Each page's card helps share one eyebrow: the page's own name on object pages ("Event", "Plan", "Month close").
- **C-2 Shared words and pieces:**
  - **Page 29** owns the Event Hub's one coding word, "Not coded" (Ask 29.2), and the "Current stops" panel; pages 30 and 31 use them.
  - **Page 30** takes page 20's event band look.
  - **Tonnes** read with the app's quantity digits on the list, the page and the form.
  - **Pages 18 and 27's shared tables** stay as built inside My work (page 36).
- **C-3 Build order once approved:** parallel worktrees, each sequential inside:
  - 29 → 30 → 31;
  - 32;
  - 33 → 34 → 35;
  - 36;
  - 37 → 38.
- **Backend work inside the Recommended answers:** several answers below need a server change (marked **backend**). "Approve all recommended" approves those too. Each would get its own tested change, with a migration where marked, and the OpenAPI snapshot where a response changes.

## Asks per page

### 29 Event Hub list (`/events`)
1. "Current stops" asks for every open event and offers "Close stop" on each. List stops only? → **Yes**: a downtime-only filter on the panel's query (Event Hub and the Downtime overview that shares it). Today the demo plant's two open events are stops, so nothing changes on screen.
2. One word for an event without a reason? → **"Not coded"** everywhere on the Event Hub: list, filters, chips, the event page and the bulk preview, replacing "—" and "Uncoded".
3. Should computed plants get a "Stops to code" tile, as declared plants have "Production loss days to code"? → **Yes**, reusing the To code query and drilling to the To code list.

### 30 Event page (`/events/:eventId`)
1. What should the band hold? → **The event stated once** (page 20's band look) with "View accounting ↗" and "Event Hub ↗". Newer/older steps need a neighbour read: **backend** follow-up, not now.
2. Periods leaves the views and becomes a card beside Attributed losses? → **Yes**: six views, and old `?tab=periods` links scroll to the card.
3. Show who coded the stop, so a verifier knows before clicking "Verify coding"? → **Yes, a line**: "Coded by Omid, 17 Oct 08:20". The server's refusal stays.
4. Show each source conflict's value in use and the source value? → **Yes**, from the revision history already loaded (closes the 28 Oct item).
5. Delete the unused `src/features/rca/pages/event-header-card.tsx` with this page? → **Yes**.

### 31 Event form (`/events/new`, `/events/:eventId/edit`)
1. The shared leave prompt on a form that keeps a browser draft? → **The shared prompt, worded for a draft**: "Leave, keep the draft" (small opt-in on the shared dialog).
2. Say what saving does to approved or in-review periods? → **Yes, one warning note** under Impacted periods: an approved period gets a change proposal, one in review goes back to review.
3. On a verified or validated stop, show who checked it and that saving a change clears it? → **Yes**, one line each in Coding and Failure detail.

### 32 RCA trigger policy (`/events/rca-triggers`)
1. Who reaches it, from where? → **Every role, from the Event Hub's band link** (page 29); no link from recommendations for now.
2. Show the three rule values the page receives but hides (5-Why minimum levels, "any repeat is not effective" classes, FMEA priority rules)? → **Yes, all three**, the priority rules as a table.
3. Open a version from the history in full? → **Yes**: a row opens its whole read-out (`&version=n`).
4. Pick analysis methods by name instead of typing keys like "five_why"? → **Yes**, a picker per class.

### 33 Plans list (`/planning`)
1. Profiles & rates and Calendars & crews share the page component but moved to Setup. Leave them until the Configuration pass? → **Yes**: page 33 changes the plans view only.
2. A plan whose latest version is open reads "Draft" while version 1 is still in force. Name the version in force? → **Yes**: "Version 1 in force" as a second line, from a new optional field (**backend**). Until then the help says the column shows the latest version.
3. The list runs oldest first. Newest first? → **Yes** (**backend**, list order).

### 34 Plan page (`/planning/plans/:planId`)
1. An approval reason overwrites the author's change reason, so the author's reason is lost from the audit trail. Keep both? → **Yes**: a separate field (**backend, migration**) and its own history column. Until then the approval dialog says the reason replaces the change reason.
2. Show who drafted the version and when, its scenario, and which approved version stays in force while a newer one is open (all already sent)? → **Yes**, one muted line under the card title.
3. Open an earlier version read-only? → **Yes**: a version select in the band (`?version=n`) and "Open" on each history row.
4. On a declared unit the period preview shows "Sustained capacity", which declared accounting never uses (pla-sme invariant 14). Keep it? → **Keep it**, and the Periods help explains it.

### 35 Plan form (new plan, new version, edit version)
1. Three addresses open a form the server refuses on save: editing a submitted, approved or superseded version, and a new version while one is open. What should they show? → **A notice in place with the right link**, not a redirect (as D17).
2. "Start from an existing plan" lists only the 200 oldest plans while its hint says "most recent". Replace it? → **Yes**, with page 9's plan search.
3. Keep the change reason required when a draft of version 2 or later is edited (QA P-3)? → **Yes**, prefilled with the stored reason.

### 36 My work (`/my-queue`)
1. Which tab opens first for a reader who neither prepares nor approves periods (farid, neda, a viewer)? → **RCA actions**; an explicit `?tab=` still wins.
2. Where does a queue row open? → A submitted period opens **Review & close** (as Pending approvals does); one still to prepare opens Reconciliation, as today.
3. How do My work and Pending approvals meet? → **A flat "Pending approvals ↗" link** in the Periods card head, for readers who can reach it.
4. Also list stops to code or verify, or evidence requests? → **Not now**; the Periods help says where that work lives.

### 37 Month close (`/month-close`)
1. **Audit weight.** On a declared plant the close checks nothing. On HDPE-TRAIN all 30 days of Aban 1405 count as "no approved plan", every count reads 0 and the page says "Prerequisites met". After 22 Nov the month could be closed, signed off and locked, though the 29 Oct period is approved. What should the close do? → **(b)** Change the coverage rule so a declared unit's periods count as covered by their declared target (**backend**; also changes page 36). Until then the page and the Close quantities and Lock confirmations name the days the close leaves out.
2. Add a month field to the band (24 months of the plant's close calendar) beside ‹ newer / › older? → **Yes**.
3. Show the month's adjustment totals, which materiality is checked against? → **Yes, in the Materiality card only**.

### 38 Measurement uncertainty (`/measurement-uncertainty`)
1. Show the whole budget record: each component's u and c, the correlations and r, when it was proposed and decided (all stored)? → **Yes**.
2. Show the unit's tolerance in force and which budget it came from? → **Yes**, as a **backend** follow-up (a new read); until then the help points to each period's Reconciliation tab.
3. An optional note on the "Use as tolerance…" confirmation (the API already stores it)? → **Yes**.

## Defects the proposals fix (no decision needed)

- My work's empty RCA actions and Tasks lists show "No data for these dates · Try other dates or units" (the Reports page's text).
- My work: "Overdue" 21 times on one page and the escalation twice per row; "(+00:00 UTC)" on every due time; the queue table scrolls sideways at 390.
- The plan form erases a draft's stored change reason on save, and saving a draft silently clears its generated periods.
- The plan page offers "Edit draft" on a submitted version and "Approve" before periods exist; the server refuses both.
- Non-writers (sara, farid, neda) get an enabled plan form the server refuses.
- "slice" on screen becomes "product"; "Header target" becomes "Plan target".
- Event Hub production-loss rows show the production day as "2026-10-30" and tonnes with three decimals.

## Flags (controller, not asked)

- Page 21's help says the bad-actor trigger "never opens" an investigation and is "halved for a critical asset". Both hold only under today's policy settings, so the help will follow the policy (page 32's words).
- The bad-actor rule has three names across the app; one name, the policy page's, will be used everywhere.
- Correction: the 13 Nov entry "Current stops lists open events that are not stops" was wrong; see `plans/DECISIONS.md`.

## Out of scope: backend, data or product (flagged, not built)

- Event page newer/older steps (needs a neighbour read).
- My work queue totals across pages (needs a server field) and evidence requests by person (needs a new list).
- A dismissed RCA recommendation still shows "Triggered" on Bad actors.
- Unused files after the build (named in each `build-tasks.md`), each deleted only with your go.
