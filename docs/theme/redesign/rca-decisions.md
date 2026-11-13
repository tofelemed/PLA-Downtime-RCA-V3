# RCA section (pages 18–28): decisions for the owner

Date: 13 Nov 2026. Mode: propose and stop. The standing approval D12 covered only PLA and Downtime. Nothing is built.

**Proposals:** each page folder under `docs/theme/redesign/pages/` holds:
- `what-goes-what-stays.md`: the map, the Asks and the Rulings;
- `sme-check.md`: the rca-sme check, plus downtime-sme and pla-sme where the page crosses into them;
- `sample.html`;
- `build-tasks.md`: assumes the Recommended answers.

**Evidence:**
- before shots: `evidence/pages/NN-…/before/` (HDPE-TRAIN, every role, three widths, day and night);
- sample renders: `evidence/rca-samples/NN-…-1440.png` and `-390.png`.

Every rule learned on pages 1–17 is already in the proposals and is not asked again. That covers:
- card look and one help button per card;
- the band with the phone sheet;
- tables that stack on phones;
- plant-format date entries;
- `DurationText`, status badges, absence words, and no "server".

## Cross-page rulings (controller)

- **C-1 Eyebrow:** "Asset reliability", the sidebar section name, on every page 18–28. The page 19 sample shows "RCA analysis"; its build follows "Asset reliability".
- **C-2 Shared pieces:**
  - Pages 18 and 19 share the tab-row look (`tabLinkClass`, from page 10's tab row).
  - Pages 21–23 share one frame (tab row, band, foot strip), so page 21 is built first.
  - Pages 27 and 28 are built on one branch, 27 first.
  - Pages 24 and 25 own the record-quality badge, which page 20's "Similar past investigations" reuses.
- **C-3 Build order once approved:**
  - first, 18 (list) and the page 19 shell (Phase A), in sequence;
  - then in parallel worktrees: 19's tabs B–G, 20, 21 → 22 / 23, 24 → 25, 26, and 27 → 28. Each pair is sequential where noted.

## Asks: one answer covers several pages

| # | Question | Recommended | Pages |
|---|---|---|---|
| R-1 | Status and classification tones | "Closure review" becomes **warning**. Priority and every severity badge become **one neutral badge** (classification is not state). An empty priority reads "Not set", never "Medium". | 18 (Ask 3), 19 (Ask 2), 27 (27.1), 28 |

## Asks per page

### 18 RCA Analysis list (`/rca`)
1. Page name "RCA Analysis" → **"RCA analysis"** (sentence case).
2. Tab order and default → **keep** Investigations · Actions · Recommended, with Investigations the default.
3. *(see R-1)*
4. Should the action progress cell ("3/5 done · 1 overdue") open the investigation's actions? → **Yes**.

### 19 Investigation workspace (`/rca/:caseId`)
1. Six tabs as they are, merge to five, or split to seven? → **Keep the six** with the same labels, order and paths, and add a "Next: …" foot strip.
2. *(see R-1)*
3. Unverified causes → an unticked logic-tree cause reads **"Cause (not verified)"** (neutral) and a ticked one "Confirmed root cause" (success). A typed cause without evidence says "No supporting evidence linked".
4. Absence words → "Not set" / "Priority not set"; "Not recorded", "No request", "Verified" / "Not verified"; "Not named" / "Not stated".
5. Drills → "Approved loss" opens the Outcome card. Loss-line rows name the line and open its cause stop (or say why not). Occurrence rows name their stops, and evidence names open the items. The period-page link is a backend item.
6. The Progress checklist is worked out in the browser and can disagree with the server's gate → **keep it**, with a visible neutral "Guide" badge; its rules move into the help.
7. A recommendation's estimated cost has no currency → **keep it as typed** and say so in the help. A currency field is a backend follow-up.

### 20 New investigation (`/rca/new`)
1. Ask for the consequence class? → **Yes**, an optional select in "Scope", default "Not classified". The create body already has the field.
2. "Similar past investigations": open or collapsed? → **An open card** beside the form, loaded with the page.

### 21–23 Bad actors · Recurring causes · Cause portfolio
- **S1:** One page with views, or three pages? → **Three pages**, with routes, sidebar entries and links unchanged, joined by a shared tab row, band and foot strip.
- **S2:** Downtime › Causes & Pareto's "Assets / bad actors" (page 15, already built) and page 21's "Bad actors" show different figures for one asset under one name. → **Rename page 15's view "Assets"** and add one line to each help on how they differ.
- **21-1:** The "Stops" column counts unplanned stops and failure work orders → rename it **"Incidents"** (heading, rank toggle, Start investigation prefill), defined in the help.
- **21-2:** "Investigation recommended" leads nowhere → make the chip **a link to RCA analysis › Recommended**, with Start investigation kept beside it.
- **22-1:** Recurring causes and Cause portfolio overlap → **keep both**: all investigations to date versus those opened in a window. Each help names the other.
- **23-1:** Portfolio counts drill? → **status counts open that code's investigations with that status**. Action and verdict counts stay plain, and the help says why.

### 24 Knowledge base (`/rca-knowledge-base`)
1. Show each entry's lesson status? → **Yes**, a "Lesson" column with its badge, and in the CSV. "Caution: not effective" is warning; only "Verified practice" is success.
2. Offer the asset filter the server already supports? → **Yes**, "All assets" after Unit.
3. Should operators open the knowledge base? Today omid gets "No access", yet his event page links "Similar past investigations" to entries. → **Yes, read-only**: menu entry, list and entries, votes as any member. Publish and share stay as they are.

### 25 Knowledge entry (`/rca-knowledge-base/:entryId`)
1. Object band (entry search, ‹ newer / › older following the list's filters)? → **Yes, both**, from the existing list endpoint.
2. Show who closed the investigation, who published the entry and when, and when it was shared (already in the response)? → **Yes, all three, by name**.
3. Should "Actions 2 done of 2" open the source investigation's actions? → **Yes**.

### 26 Work-order operations (`/master-data/work-orders`)
1. Show each operation's CMMS description under its work-order number? → **Yes**, as a muted second line (also on the stop's Repair tab).
2. The list runs oldest first with no window → **not now**. The help says "oldest first"; newest-first is a backend item.

### 27 Tasks (`/tasks`)
1. *(see R-1)*
2. Should each count tile list its tasks ("List ↓" sets the list's filter)? → **Yes**.
3. Add a "Cancelled" tile so the tiles add up to All tasks? → **Yes**.
4. Tasks created from an RCA recommendation copy "Estimated cost: …" into a description operators can read → **stop copying it for new tasks**, a one-line change. Existing tasks keep their text; a clean-up needs its own go.

### 28 Task form (`/tasks/new`, `/tasks/:taskId`)
1. Add the shared "unsaved changes" prompt the other forms have? → **Yes**.
2. Show the Overdue badge and the completion time on the task page (both already sent)? → **Yes**.

## Defects the proposals fix (no decision needed)

- Reza's "Reopen the investigation" on a closed case is disabled with no reason.
- Read-only action rows show a disabled status select instead of a badge.
- Unverified logic-tree causes show a red "Root cause".
- At 390 px, four workspace tables scroll sideways.
- A read-only viewer at `/tasks/new` gets an editable form the server refuses.
- The Assignee error has no red border.
- "Mark complete" while editing drops the typed changes.
- Import text says "server" and "upsert".
- The portfolio prints "3600 s downtime" and non-app verdict words.
- On HDPE-TRAIN the bad-actor badge is red while its own figure is under its threshold. A read-only data check comes before the help wording.

## Out of scope: backend, data or product (flagged, not built)

- Any non-read-only member can complete, delete or unlink any task, including RCA-linked ones.
- Task links don't name their investigation, and work-order rows don't name their stop (both need server fields).
- Recurring-causes and portfolio drills lack unit, window and cause kind.
- The bad-actor basis sentence says "cause stop" on declared plants.
- Every member sees unpublished knowledge entries (a 2026-10-12 engineering default the owner never reviewed).
- Unused files after the build, `select-field.tsx` and `unit-field.tsx`: deleted only with your go.
