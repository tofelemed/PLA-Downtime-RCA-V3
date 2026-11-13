# Page 25 — Knowledge entry (`/rca-knowledge-base/:entryId`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP**: the RCA section is outside standing approval D12, so every owner-level choice is an Ask with a Recommended answer (below), and nothing is built until the owner answers. Sample: `sample.html` with `?role=reza | farid | leila | viewer | operator`, `&state=draft` (unpublished, not shared), `&state=unlinked` (the investigation no longer linked), `&state=missing` (an entry outside the plant), `&plant=demo` (several entries, so the steppers move), `&select=open` (the entry list open), `&help=lesson | publication | quality | votes`, `&w=390` (phone frame), `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md` (assumes every Recommended answer).

Entry shown: HDPE-TRAIN's "Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)" (`a4e122c0-43d9-4315-bd0b-c5252af01f10`). Figures and words from the before captures (`evidence/pages/25-knowledge-entry/before/`, admin and roles):
- Record quality 90 / 100, Published, Not verified, Shared with other plants.
- Failure mode Gearbox functional failure, HDPE Extruder 1, Main drive and gearbox, written 2026-10-18, actions 2 done of 2, source investigation Closed.
- The problem, root cause and two recommendations as captured; Helpful 1, Not helpful 0 (admin voted helpful).

The quality factors (30, 15, 10, 10, 0, 10, 5, 10) are derived from the server's rules (`domain/rca/knowledge-quality.ts`) and the captured facts; they add up to the captured 90, but they were not read from the API. Illustrative and marked: who closed, published and shared it, and when (Ask B2); the demo plant's entries in the selector; the draft, unlinked and missing states. No figure was read from the app or the API for this proposal.

## Shared: what this page takes from earlier pages (not redefined here)

From page 24 (built with it): `LessonStatusBadge`, `PublicationBadge`, `RCA_LESSON_STATUS_TONES`, `KNOWLEDGE_PUBLISH_TONES`, the neutral `QualityBadge`, and the `knowledgeSearch` navigation state a list row carries. From earlier pages: the object band (`PageBand`, `ObjectSearchSelect` in single mode, `BandStepper`, pages 9 and 10), `ExitGlyph`, the framed `Section` with `help` (X20), `CardHelp` (D10, X7), `StatusBadge` with `RCA_CASE_STATUS_TONES`, `DisabledReason` (X9), the selected look of toggles (X12), `formatShortDate`.

## What is there today (code)

Code:
- `knowledge-entry-page.tsx` (`KnowledgeEntryPage`: no-plant state, redirect when there is no id, `Page` default width);
- `components/knowledge-detail.tsx` (`KnowledgeDetail`, `EntryBody`, `Facts`): `PageHeader` with the entry title, back link and breadcrumb, actions and a meta line; the source-investigation sentence; `Section`s Problem, Root cause, Recommendations, Quality (collapsible, closed, with a `KpiInfo` ⓘ), Was this helpful?;
- `components/knowledge-actions.tsx` (`PublishControl`, `ShareControl` with "Publish it first.", `VoteButtons`);
- `components/quality-score.tsx` (`QualityBadge`, `QualityBreakdown`); `use-knowledge-permissions.ts` (`canPublish` for RCA writers and global admins, `canShare` for manager approvers and global admins, `canVote` unless read-only);
- `features/rca/use-failure-mode-label.ts` (dictionary name, else humanized).

Server: `GET /v2/rca-knowledge/:id` (ETag = row version; a foreign or out-of-unit id is 404); `POST …/votes` (any member who may write; one vote per user, a repeat replaces it); `POST …/publish` and `…/unpublish` (RCA writers, If-Match; unpublishing also stops sharing); `POST …/share` and `…/unshare` (manager approvers, If-Match; 409 `NOT_PUBLISHED` for a draft). The view carries `author` (the person who closed the investigation), `publishedAt`, `publishedBy`, `sharedAt`, `closedAt`, `createdAt`, `caseStatus`, `caseEffectiveness`; the page shows none of the people and only `createdAt` of the dates.

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Knowledge base › <title>"; h1 = the entry title. Right: "Publish" (primary) / "Unpublish" (outline) for RCA writers; "Share with other plants" / "Stop sharing with other plants" (outline) for manager approvers, disabled on a draft with "Publish it first." under it; each with its error alert |
| Meta line | Badges "Record quality 90 / 100" (primary fill), "Published" (primary fill), lesson status ("Caution: not effective" red, others grey), "Shared with other plants" (outline); texts "Failure mode: …", "Unit: …", "Asset: …" (only when named), "Written 2026-10-18", "Actions: 2 done of 2" (+ "(n cancelled)") |
| Source | "Source investigation: <investigation title> (Closed)" as a link, only when the entry is still linked; the status is the raw word in brackets |
| Problem | Problem statement, else the description, else "Not written down." |
| Root cause | Text, else "Not written down." |
| Recommendations | Bullets, else "None recorded." |
| Quality | Collapsible, closed; ⓘ "How the server scored the completeness of this investigation record."; open: factor and "points / max" per line |
| Was this helpful? | Every role that is not read-only: "Helpful (1)" / "Not helpful (0)", the chosen one in primary fill, `aria-pressed`; error alert |
| States | No plant: "Choose a plant to see its RCA knowledge base."; loading; any error (404 included) with Retry |

Seen in the before captures:
- 1440 (admin, reza): two header buttons, a meta line of nine items over two lines. The source sentence repeats the title. Below the 712 px of text, the page is empty to the right.
- 390: the title wraps to three lines and both buttons stack above the badges. The page reads top to bottom, but its facts run together.
- farid: Unpublish only, with no word on who shares. leila: no buttons. omid: "No access".
- Night: tokens hold.

By role (code read, checked against the role captures):
- admin (SuperAdmin) and reza (manager_approver): Publish / Unpublish, Share / Stop sharing, vote.
- farid (reliability_engineer): Publish / Unpublish, vote; no share, and nothing says who shares.
- leila (production_engineer), sara (production_accountant), neda (quality_approver): vote only; nothing says who publishes.
- omid (operator): "No access" (the menu gate; page 24, Ask A3), although the event page shows him "Similar past investigations" with links here.
- viewer: reads; no votes and no buttons.
- No money on the page.

### Items hidden today

- Who closed the investigation (`author`), who published the entry and when (`publishedBy`, `publishedAt`), when it was shared (`sharedAt`): in the response, never on screen.
- When the investigation closed (`closedAt`): the list shows it as "Closed"; the entry shows only "Written" (`createdAt`).
- The quality breakdown: behind a closed disclosure.
- What the lesson status means, why a closed investigation with every action done can still be "Not verified", what publishing and sharing do (unpublishing also stops sharing): nowhere on the page.
- The actions behind "2 done of 2": no link to them.
- Who may publish or share, for those who cannot.

### Repetitive text

- The investigation's title twice: the h1 and the source link (an entry takes its investigation's title at closure).
- "Record quality 90 / 100" as a badge, then a section titled "Quality" with the same factors.
- Labels inside the meta line ("Failure mode:", "Unit:", "Asset:", "Actions:") run together with badges on one line.

### Defects found while reading

1. "Caution: not effective" is red (`destructive`), an alarm colour for a caution (D17).
2. Record quality and Published use the primary (action) fill, while "Not verified" is a quiet grey. The entry reads as proven at a glance (rca-sme invariant 2; design system §13.1 rules 4–6).
3. The source investigation's status is a raw word in brackets ("(Closed)"); a reopened investigation would read "(Analysis)" with no tone.
4. An entry no longer linked to its investigation shows nothing: the absence is not named (invariant 16).
5. An entry with no asset drops the Asset fact instead of saying so.
6. The section is titled "Quality" (QA L11: never a bare "Quality").
7. Its ⓘ says "server"; the quality badge's tooltip says "scored by the server".
8. A 404 (an entry of another plant or unit) shows a generic error with a Retry that cannot help.
9. "Publish it first." under a disabled button: the reason is visible, but not tied to the button for screen readers (X9).
10. Farid and the readers are given no hint of who may publish or share (rca-sme R2, R4).
11. The chosen vote is a primary-filled button: a pressed toggle drawn as the page's main action (X12).
12. The page is `Page` default width with one column: at 1440 the right half is empty while the facts are crammed into one line.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb, back link and the title as h1 | Eyebrow + "Knowledge entry"; the title in the band's entry field and the tab title; the back link at the band's end (ruling 1) |
| 6 | The sentence "Source investigation: <title> (Closed)" | The band's "Source investigation ↗" and the Investigation fact with its status badge (ruling 6) |
| 10 | The disclosure around Quality and its ⓘ | An open "Record quality" card with one help button (ruling 10) |
| 5 | The run-on meta line | The Lesson card's facts list (ruling 5) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | Breadcrumb + entry title → eyebrow "Asset reliability" + "Knowledge entry" (ruling 1) |
| 2 | Moving between entries | Back to the list → the entry field and ‹ newer / › older in the band, through the list's filtered order (Ask B1, ruling 2) |
| 2 | Exits | Back link / source sentence → "Source investigation ↗" (outlined) and "Knowledge base ↗" (flat, with the list's filters) at the band's end (ruling 2) |
| 3 | Not found | Error + Retry → "This knowledge entry is not in this plant, or not in your units." with no Retry (ruling 3) |
| 4 | Layout | One narrow column → two columns at ≥ 1024 px: Lesson on the left; Publication, Record quality, Was this helpful? on the right (ruling 4) |
| 5 | Facts | Meta line → a facts list in the Lesson card: Failure mode, Unit, Asset, Investigation, Closed, Actions (ruling 5) |
| 5 | Lesson status | Grey or red badge in the meta line → the Lesson card's status badge from the shared map (Verified practice success, Caution warning, Not verified neutral) (ruling 5) |
| 6 | Investigation status | "(Closed)" → a status badge (ruling 6) |
| 7 | No investigation | Nothing → "No longer linked to an investigation" (ruling 7) |
| 8 | No asset | Fact dropped → "No asset named" (ruling 8) |
| 9 | Dates | "Written 2026-10-18" → "Closed 18 Oct 2026" (the list's field and word); "Written" only when it is another day (ruling 9) |
| 9 | People | Not shown → "Closed 18 Oct 2026 by Maryam", "Published 18 Oct 2026 by Reza", "Shared 18 Oct 2026" (Ask B2, rulings 9, 11) |
| 10 | Record quality | Badge + closed "Quality" section → one card: "Record quality 90 / 100" in the head, the factors listed (ruling 10) |
| 11 | Publication | Header buttons + meta badges → one "Publication" card: each state beside its action (ruling 11) |
| 11 | Share on a draft | "Publish it first." → "Publish the entry first: only published entries can be shared.", tied to the button (ruling 11) |
| 12 | Who may act | Nothing → a one-line hint for those who cannot (ruling 12) |
| 13 | Chosen vote | Primary fill → the selected look (ruling 13) |
| 14 | Actions count | Text → "2 done of 2" opens the investigation's actions (Ask B3, ruling 14) |

## What stays

- The route, the no-plant text, the redirect without an id, the server read and its cache key; nothing computed in the browser except the "done of" pair, as today (ruling 19).
- Every fact: lesson status, record quality and its eight factors, published, shared, failure mode (dictionary name), unit ("Whole plant", "Unknown unit"), asset, the dates, actions done (and cancelled), the source investigation and its status.
- Problem (statement, else description), root cause and recommendations, with "Not written down." and "None recorded."
- Publish / Unpublish for RCA writers (If-Match, 412 when stale); Share / Stop sharing for manager approvers (If-Match; disabled on a draft); votes for every role that is not read-only (one per person, Idempotency-Key); each error alert under its control.
- Words of the buttons: "Publish", "Unpublish", "Share with other plants", "Stop sharing with other plants", "Helpful (n)", "Not helpful (n)".
- Sizes and density (D2-2); no money.
- Test ids the specs read: `knowledge-detail`, `knowledge-publish`, `knowledge-share`, `knowledge-lesson-status`, `quality-score`, `quality-breakdown`; the vote buttons' names `/^Helpful/`, `/^Not helpful/`.

## Asks for the owner (Recommended answers marked)

- **Ask B1 (owner): Should the entry page get the object band: an entry field (search with a list) and ‹ newer / › older steppers through the list's filtered order?** — Options: (a) field and steppers. The steppers follow the filters the list was opened with ("Unpublished only" → one draft after another). From the event page or a shared link, they follow the whole list; (b) the field only; (c) neither: the band holds only the two exits, and the h1 stays the entry title. — **Recommended: (a).** — Why: it is the owner's object-page rule (selector first, ‹ › steppers; pages 9 and 10). It also serves the publishers' real task: farid and reza review the unpublished entries one after another, deciding each one, without going back to the list. It uses the existing list endpoint (older: `to=<written>`; newer: `from=<written + 1 ms>&sort=createdAt`; `limit=1`, with the list's filters); no backend change. — Cost if wrong: two small reads per entry and one band component. With (c), the entry keeps its title as h1 and only the exits move.
- **Ask B2 (owner): Should the entry say who closed the investigation, who published the entry and when, and when it was shared?** The response already carries `author` (the person who closed it), `publishedBy`, `publishedAt` and `sharedAt`; the page shows none of them. — Options: (a) all three, names never ids: "Closed 18 Oct 2026 by Maryam" in the facts, "Published 18 Oct 2026 by Reza" and "Shared 18 Oct 2026" in the Publication card; (b) published only; (c) none (today). — **Recommended: (a).** — Why: publishing is the review that turns a closure record into "reviewed learning" (DECISIONS 2026-10-12). A reader deciding whether to reuse a lesson, and an auditor, need to see who reviewed it and when. Rca-sme invariant 13 asks that decisions show who made them. The closer is the entry's author by design. — Cost if wrong: three facts; names come from the plant's member directory, and "Unknown user" shows when a name cannot be read.
- **Ask B3 (owner): Should "Actions 2 done of 2" open the source investigation's actions?** — Options: (a) yes, a link to `/rca/<investigation>/actions` while the entry is linked; (b) no, only the band's "Source investigation ↗". — **Recommended: (a).** — Why: rca-sme invariant 19 (every count drills down) and D3 (case ↔ actions). A reader judging a "Not verified" lesson needs to see which actions were done and how they were verified. The route exists. — Cost if wrong: one link, removed in one place.
- Operators' access to this page is page 24's **Ask A3** (Recommended: open, read and vote). The event page's "Similar past investigations" links end here.

## Rulings

1. **Ruling: header = eyebrow "Asset reliability" + title "Knowledge entry". The breadcrumb and back link go: the back target is the band's "Knowledge base ↗". The entry's title is said once, in the band's entry field, and the browser tab reads "<entry title> · Knowledge entry".** — Owner header rule; object pages name the object in the band (pages 9, 10). The tab title keeps open tabs apart (page 9 ruling 1). — Cost if wrong: with Ask B1 (c) the h1 is the entry title again.
2. **Ruling (follows Ask B1): the band is `PageBand label="Knowledge entry"`.**
   - **Entry field:** `ObjectSearchSelect mode="single" label="Knowledge entry"`, showing the entry title (`selectedLabel`; a long title ends in "…" with the whole title as its tooltip). It gets a new opt-in width for single mode, `widthClass="sm:w-[32rem]"`. Its options are the 100 newest entries of the list's filters, loaded on first focus and read "<title> · <closed day>"; typing filters them.
   - **Steppers:** `BandStepper` "Newer entry: <title>" / "Older entry: <title>", disabled with "No newer entry in this list" / "No older entry in this list".
   - **Far end:** "Source investigation ↗" (outline, the main exit, while linked; its tooltip names the investigation) and "Knowledge base ↗" (flat), back to `/rca-knowledge-base<knowledgeSearch>`. The field, the steppers and the back link carry `knowledgeSearch` on.
   - **Why:** owner object-band rule; pages 9–10; Cancel and back keep the navigation context. Options with the closed day tell entries of similar titles apart (page 9 adds the unit for the same reason).
   - **Cost if wrong:** the field's width on one page; the plan selector is unchanged.
3. **Ruling: the band renders while the entry loads and when it fails. A 404 reads "This knowledge entry is not in this plant, or not in your units." with "Knowledge base ↗" still in the band and no Retry; any other error shows its message and Retry.** — Page 9 ruling 5 and page 10 ruling 7; design system §13.2 rule 12 (an error is never an empty result, and a retry must be able to help). — Cost if wrong: none.
4. **Ruling: `Page width="wide"`. From 1024 px two columns (2 : 1): the Lesson card on the left; Publication, Record quality and Was this helpful? stacked on the right. Below 1024 px one column in that order.** — Defect 12; design system §7 (stacked content in task order below 1024 px). The reader reads the lesson; the cards on the right say whether to trust it and what to do with it. Sizes and density unchanged. — Cost if wrong: one grid.
5. **Ruling: the Lesson card (`Section framed title="Lesson"`) carries the lesson badge beside its title (`LessonStatusBadge`: Verified practice success with its glyph, Caution: not effective warning with its glyph, Not verified neutral) and one help button.** Its body has two parts:
   - **Facts:** a two-column list from 640 px (one column below): Failure mode · Unit · Asset · Investigation · Closed · Actions.
   - **Texts:** the three titled parts Problem · Root cause · Recommendations (h3, no frames), with "Not written down." and "None recorded." kept.
   - **Why:** each fact once, in reading order. The lesson status is the verdict on the lesson itself, so it sits on the lesson's card. Design system §4: success only for a recorded verified outcome; rca-sme invariants 1–2; D17 (caution is not an alarm).
   - **Cost if wrong:** none.
6. **Ruling: the source sentence goes. The band holds the link ("Source investigation ↗"); the Investigation fact holds its status as a status badge (`statusLabel`, `RCA_CASE_STATUS_TONES`): "Closed" success, a reopened "Analysis" info, and so on.** — The link's text repeated the entry's own title (an entry takes its investigation's title at closure); defect 3; one status vocabulary. — Cost if wrong: the investigation's title appears only as the link's tooltip, which matters only after a rename on reopening.
7. **Ruling: an entry no longer linked to its investigation shows "No longer linked to an investigation" as the Investigation fact, and the band has no investigation link. The Actions fact reads "Not available without the investigation", never "0 done of 0" (the server counts actions through the link). The Record quality factors "Actions tracked 0 / 10" and "Linked investigation 0 / 5" agree.** — Defect 4; invariant 16; rca-sme page notes ("link back to the source case when it still exists"). — Cost if wrong: one line.
8. **Ruling: an absent asset reads "No asset named"; the unit keeps "Whole plant" / "Unknown unit"; an absent failure mode reads "No failure mode recorded".** — Defect 5; absence is named, never dropped or zero. — Cost if wrong: words.
9. **Ruling: the Closed fact shows the plant day of `closedAt ?? createdAt` ("18 Oct 2026"), the list's field and word. "Written <day>" (`createdAt`) follows only when it is another plant day (the investigation was closed again later). With Ask B2 the fact reads "18 Oct 2026 by Maryam".** — Each fact once; the list and the entry say the same date the same way; owner date rule. — Cost if wrong: one more date when the days agree.
10. **Ruling: the Record quality card (`Section framed title="Record quality"`) shows the score beside its title, "90 / 100" in plain text (no tone), and lists the eight factors as an always-open two-column table, Factor · Points ("Root cause written · 30 / 30", …, "Verified effective · 0 / 10"). Factor labels are unchanged. One help button: the rule of each factor with its points, that the score is their sum, that "Verified effective" earns points while done actions alone do not, and that helpful votes count as helpful ÷ all votes × 10, 0 until someone votes. The ⓘ goes, and so does the word "server".** — Defects 6–7; QA L11 ("Record quality"); a short list does not need a disclosure; D10. The test id `quality-breakdown` stays on the table. — Cost if wrong: eight lines visible at once.
11. **Ruling: one "Publication" card (`Section framed`, help) holds two rows, each a state beside its action.**
    - **Published row:** `PublicationBadge` (Published info / Unpublished neutral), with "18 Oct 2026 by Reza" under Ask B2, and Publish (primary, the card's one primary) / Unpublish (outline).
    - **Shared row:** "Shared with other plants" (neutral badge, "18 Oct 2026" under Ask B2) or "Not shared with other plants", and Share with other plants / Stop sharing with other plants (outline).
    - **Disabled Share:** focusable, with "Publish the entry first: only published entries can be shared." shown and tied by `aria-describedby` (`DisabledReason`).
    - **Unpublish on a shared entry:** its description reads "Unpublishing also stops sharing with other plants."
    - **Errors** (412 when someone changed the entry meanwhile, 409) stay under their button.
    - **Why:** rca-sme O3 (the move beside the state it changes) and U3; X9; design system §13.1 rule 7 (one primary per panel). The server's unpublish rule was said nowhere.
    - **Cost if wrong:** the header loses its buttons; the actions are one card lower at 390 px.
12. **Ruling: those who cannot act see one line in the Publication card. Non-writers see "Reliability engineers and manager approvers publish entries; manager approvers share them with other plants." Writers who cannot share (farid) see "Manager approvers share entries with other plants." Read-only roles see the shared `ReadOnlyHint`.** — Rca-sme R2 and R4 (others see who can); defect 10. Words only; no capability changes. — Cost if wrong: one line.
13. **Ruling: "Was this helpful?" is a framed card with one help button (one vote per person, a second replaces the first, the votes feed Record quality's helpful factor). The chosen vote takes the selected look (`surface.selected` background, `action.primary` text) instead of the primary fill. `aria-pressed`, the counts and the words stay; the card stays hidden for read-only roles, as today.** — Defect 11; X12 (selected segments), design system §13.1 rule 7. — Cost if wrong: none.
14. **Ruling (follows Ask B3): "2 done of 2" links to `/rca/<investigation>/actions` while the entry is linked (link look, no exit glyph: it is an in-app drill). With no investigation it is plain text. "(1 cancelled)" is kept.** — Ask B3. — Cost if wrong: see Ask B3.
15. **Ruling: help titles in sentence case, eyebrow "Knowledge entry": "About the lesson", "About publication", "About record quality", "About helpful votes".** — X7 (b, c); batch B2 (no capital mid-phrase). — Cost if wrong: words.
16. **Ruling: no foot strip. The page has no tabs, and the band's steppers are its forward path.** — Owner rule (a foot strip goes with tabs or views); page 17 (none on the last view). — Cost if wrong: one strip to add.
17. **Ruling: below 640 px the band's entry field takes the full width, with the steppers beside it; the two exits wrap onto their own line. Cards stack; the facts list is one column; the vote buttons wrap.** — X2 and X18 (an object band keeps line 1 on phones); no sideways scroll at 390. — Cost if wrong: none.
18. **Ruling: the failure mode keeps the plant dictionary's name (else the humanized code), and the unit and asset keep the server's names.** — QA L7; names, not ids. — Cost if wrong: none.
19. **Ruling: "2 done of 2" keeps today's display: done, and actions less cancelled, from the server's counts. The pair stays as built; a server-side "counted" total is flagged for the backend.** — Rca-sme invariant 20 holds for figures; this is a count shown as sent, with one subtraction for display. — Cost if wrong: none on screen.
20. **Ruling: tones on this page: lesson status from `RCA_LESSON_STATUS_TONES`, publication from `KNOWLEDGE_PUBLISH_TONES`, investigation status from `RCA_CASE_STATUS_TONES`; "Shared with other plants" and Record quality are neutral. Green appears only for "Verified practice" and a closed investigation.** — Defects 1–2; design system §4 and §13.1 rules 5–6; rca-sme invariants 1–2. — Cost if wrong: a tone change in one map.
21. **Ruling: `ObjectSearchSelect` gets an opt-in `widthClass` in single mode (today it is fixed at `w-80`); the plan and period selectors pass nothing and stay as they are.** — Shared component, opt-in, said here (owner rule "change everywhere and say so"). — Cost if wrong: none for other callers.
22. **Ruling: operators' access follows page 24's Ask A3. With (a) they read and vote here; Publish and Share stay with the server's role sets.** — Ask A3. — Cost if wrong: see Ask A3.
