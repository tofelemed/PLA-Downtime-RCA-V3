# Post-build UI review: page 30, Event page (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-14 |
| Build | `9cb57fa8` on `redesign/do-events`: the same implementer and worktree as page 29, built right after it. Merged as `785f1a84`, with no backend change. |
| Evidence | `evidence/pages/30-event-page/`:<br>- `after/`: HDPE-TRAIN's gearbox stop (17 Oct, closed, derived, investigation completed) as admin at 1440 / 1000 / 390, day and night; reza, leila, farid, sara and neda at 1440. `role-omid.png` caught the page while loading (finding 30.5).<br>- `repair/after/`: the Repair view at 1440 and 390. The 1440 shot is also a loading state.<br>- `before/`, `repair/before/`: the same states before the build.<br>`evidence/pages-demo/30-event-page/`: `after-demo/` and `before-demo/`, a manual demo stop (28 Oct, unit200: Not verified, investigation linked, accounting draft) at 1440 and 390, as a manager approver. |
| Answer to D15 | Nothing is congested. The page states the event once:<br>- the header;<br>- a band with the event and its two exits;<br>- the state strip;<br>- the Event card beside a side column (Coding verification, Investigation);<br>- the accounting row: Attributed losses with Periods on the left, Day accounting on the right;<br>- the view row of six views, each a titleless framed card with one help;<br>- the foot strip "Revision 6 · Next: …".<br>The Periods tab became a card (Ask 2), so no further tab, dialog or sub-page is needed. Two fixes matter: the coder line can name the wrong person, and the Values table loses its source column on phones. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 30.1 | Coding verification reads "Coded by Maryam, 18 Oct 18:11" above "Coding verified by Shirin, 18 Oct 16:42". So the stop appears coded after it was verified, yet it is still Verified, although a later coding change clears the verification (`verificationReset`). Values credits Omid with every change. 18 Oct 18:11 is when Maryam closed the investigation (UI review 19.2). `latestCoding` takes the newest coding entry by revision, whatever that entry changed. | after/1440-day.png, 390-day.png, role-sara.png; `model/source-facts.ts` | medium | Open History first (not captured) and check the 18:11 entry.<br>- If it changed no coded field: "Coded by" names the author of the coding in force, the newest entry whose reason, reason weights, impact, OEE code, schedule class, OEE component or impact mode differs from the entry before it. Change `latestCoding` in `src/features/event-hub/model/source-facts.ts`, with a test.<br>- If it did change the coding: the verification should have been cleared, and that is a backend item. | Open (fix round). |
| 30.2 | At 390 the Values table's third column, "From the source", is out of view: its header is cut at "FR". "Differs from the source" therefore cannot be compared on a phone, and the table scrolls inside its card with no cue. The badges sit beside the field name, which widens the Field column. The manual demo event has no source column and fits. | after/390-day.png; pages-demo after-demo/390-day.png | medium | Keep three columns (ruling 33). Below 640 px, stack the badges under the field name and give the columns fixed shares (about 40 / 30 / 30), so all three fit at 390. File: `src/features/event-hub/components/source-effective-table.tsx`. | Open (fix round). |
| 30.3 | "Provisional" shows two glyphs on one page. On the demo stop, Attributed losses "Provisional · revision 1" has the warning triangle, while the Day accounting marker "Provisional" has the pending glyph, the app's shared form (statement marker, statement rows, page 13 `FigureStatus`). | pages-demo after-demo/1440-day.png | low | `PeriodStatus` in `src/features/event-hub/components/attributed-losses-card.tsx` takes `StatusIcon.pending` for Provisional, as `StatementMarker` does. Fix together with 29.2. | Open (fix round). |
| 30.4 | The empty "No similar past investigation found." is a full empty-state block: icon, larger semibold text. It makes the side column taller than the Event card, which leaves about 250 px of blank framed space in the Event card at 1440, and adds a block of about 150 px at 1000 and 390. "No investigation linked." elsewhere is one quiet line. | after/1440-day.png, 1000-day.png, 390-day.png; pages-demo after-demo/1440-day.png | low | One muted line in the part, through an opt-in on `SimilarKnowledgePanel` (`src/features/rca-knowledge/similar-knowledge-panel.tsx`), passed from `src/features/rca/event-rca-panel.tsx`. Page 20's similar card keeps its look unless both change and the change is named. | Open (fix round). |
| 30.5 | Two shots caught the page while loading (band skeleton with only "Event Hub ↗"): `repair/after/1440-day.png` and `role-omid.png`. So the Repair view's operations table was seen only at 390, and omid's view without money was not seen. Also not captured:<br>- the Source conflicts, Evidence, History and Duplicates & repeats views;<br>- the six helps;<br>- a production-loss day;<br>- an ongoing stop;<br>- the replaced note;<br>- the strip's conflict link;<br>- the "Stops & timeline ↗" exit. | repair/after/1440-day.png, after/role-omid.png | low | Recapture these, with no code change. Until then they rest on tests only (`page30-event-page.test.tsx`, `work-orders-page.test.tsx`). The loading state itself is right: header, band skeleton and the kept exit (ruling 32). | Open (fix round): recapture. |
| 30.6 | Build concern 1: the strip is `sm:sticky`, and may slide under the shell header while scrolling. Full-page stills cannot show this. | build report | low | Check on the live preview at 1440 by scrolling past the Event card. Change the code only if the strip hides under the header. | Open (fix round): live check. |
| 30.7 | Demo stop: Attributed losses values 18.04 t at "0.00 USD", on the basis "Economic impact (lost sales + incremental costs)". | pages-demo after-demo/1440-day.png | low | The card only formats the server's figure. If no price applies, the server should send the not-valued state, so the card reads "Not valued" (those words exist in the card). | Open (backend). |
| 30.8 | In the 22 rem side column, "Create or link investigation" wraps below the Investigation title, while "Verify coding" fits in its card head. | pages-demo after-demo/1440-day.png, 390-day.png | low | It is the same head: the button stays above the body and the help stays top right. | Accepted. |
| 30.9 | The Values view repeats the Event card's facts in its "In use" column: reason, OEE component, failure severity, description, kind and event family. | after/1440-day.png | low | Values is the field-by-field record against the source (ruling 26), and the card is the reading view. | Kept. |
| 30.10 | Event severity reads "Not set" on the Event card and also appears in the Values "Not recorded:" line. | after/1440-day.png | low | Each says the field is empty. "Not set" is ruling 12's word for a field a person sets, and the line is ruling 26's single list of fields empty on both sides. | Accepted. |
| 30.11 | The "Not recorded:" line names about 30 fields, nine lines at 390, including fields a stop never uses ("Breach duration", "Safe operating limit type", "Lot code"). This is build concern 2. | after/390-day.png; pages-demo after-demo/390-day.png | low | Ruling 26 (approved) names every empty field. Listing only the fields of the event's kind would be a new owner decision. | Kept. |
| 30.12 | Repair at 390: "Repair work 17 Oct 08:10–08:40" and the single operation's "17 Oct 08:10 – 08:40" state the same span. | repair/after/390-day.png | low | The facts cover all operations, and with one operation the two coincide. The operation cell is page 26's. | Kept. |
| 30.13 | Page 20's watch item (20.3): Similar past investigations finds nothing for the gearbox stop. | after/1440-day.png | low | Ruling 18's help says the event's own investigation is left out, so an empty result is expected unless another case matches. The match rule stays a backend matter. | Accepted. |

## Checked and right

- **Header:** eyebrow "Daily operations" and the title "Event". Before showed a breadcrumb, "Downtime · HDPE Extruder 1", "Derived · revision 6" and three header buttons.
- **Band (Ask 1):**
  - HDPE-TRAIN: the read-only field "Stop · 17 Oct 08:00–09:00", then "HDPE Extruder 1 · Main drive and gearbox · 1 h", then "View accounting ↗" (flat) and "Event Hub ↗" (outlined).
  - Demo: "Stop · 28 Oct 12:30–13:15", then "unit200 · Extruder2 underwater pelletizer · 45 min".
  - The two older statement links are gone, so there is one accounting link.
- **Strip:**
  - HDPE-TRAIN: Coded, Verified, Investigation completed and "Accounting: approved", each success with its glyph.
  - Demo: Coded (success), "Not verified" (unknown, dashed glyph), "Investigation linked" (info) and "Accounting: draft" (neutral).
  - "Ended" is gone.
- **Event card:**
  - Head: Edit / code (primary), Split and the help.
  - Facts: "Event severity Not set"; Source "State engine · Derived · start, end and asset come from it", where before showed three "From State engine" marks.
  - Demo: "Entered manually", "Failure severity Not recorded", and "Retract this stop" as a destructive outline at the card's foot.
  - sara and neda see a neutral "Read only" chip with the eye glyph and no commands.
- **Coding verification:**
  - Names with short dates; before read "verified by Shirin, 2026-10-18 16:42".
  - Demo: "Verify coding" in the head, "Coding not verified yet", "Failure detail not validated by maintenance yet".
- **Investigation:** the linked case by its title ↗, then the part "Similar past investigations".
- **Attributed losses:** "17 Oct · Shift A", "Approved · revision 3", "Availability 28.00 t", "4,200.00 USD", "Value basis: Contribution margin".
- **Periods (Ask 2):** the card "Periods this event touches", with "17 Oct · Shift A 06:00–14:00" and "Approved" (success). Demo: "Draft" (neutral).
- **Day accounting:** one title, the Approved marker, one help, and the compact list with "t" in its head.
- **Views:**
  - Values, Source conflicts, Evidence, History, Repair, Duplicates & repeats: plain labels, no counts.
  - At 390 the row scrolls inside itself with the current view in view, as the Repair shot shows.
  - Values has neutral "Changed by Omid" badges and warning "Differs from the source" badges with their glyph, muted "Not recorded" and one "Not recorded:" line. The manual demo stop has no source column.
- **Repair view, at 390** (the 1440 shot is a loading state):
  - "Active repair 30 min", "Waiting (parts, permit, crew) None recorded", "Repair work 17 Oct 08:10–08:40", "Operations 1 of 1 counted as active repair";
  - the ⓘ is gone;
  - the operations table inside the framed card has the shared uppercase header band ("WORK ORDER") over the stacked operation, where before the header row was plain white;
  - "Work-order operations ↗" is a flat link.
- **Foot strip:** "Revision 6 · Next: Source conflicts →"; demo "Revision 2".
- **Layout:**
  - At 1440, the Event card with the side column, then the accounting row, at the wide width.
  - At 1000, one column.
  - At 390, the band is one summary button reading the event, the strip wraps, the cards stack and the Event card's facts sit in one column.
  - No sideways page scroll at 390 on either plant; the Values overflow in 30.2 stays inside its card.
- **Roles:** reza, leila and farid match admin apart from the header user. The investigation is completed, so no role sees Create or link here, and farid sees the money lines.
- **Night:** tokens only. The cyan primary, the success chips and the warning badges read well at 1440.
- **Ask 5:** the unused `event-header-card.tsx` is deleted. This rests on typecheck only, as nothing shows on screen.
