# Post-build UI review: page 29, Event Hub (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-14 |
| Build | `fa215338` on `redesign/do-events` (implementer agent, own worktree, page 29 first, then page 30). Merged as `fb4aee6a`, with no backend change: the v2 list already takes `physicalTypes`. Test follow-up `00bd3b7e`: page 29's role test follows page 32 Ask 1, so the band's "RCA trigger settings ↗" now shows for every role (D21; page 32 `aa754f8f` changed the gate in `rca-trigger-settings-link.tsx`). Fix round (14 Nov): `d98aeed5` (built as `8cd2e357` on `redesign/fr-events`; frontend only). |
| Evidence | `evidence/pages/29-event-hub/`:<br>- `after/`: HDPE-TRAIN (declared) as admin at 1000 and 390, day and night, and at 1440 night; farid, leila, neda, omid and sara at 1440, day. `1440-day.png` and `role-reza.png` show the sign-in error page, not the Event Hub (finding 29.1).<br>- `before/`: the same widths, themes and roles.<br>`evidence/pages-demo/29-event-hub/`: `after-demo/` and `before-demo/`, the demo plant (computed, two open stops) at 1440 and 390, as a manager approver.<br>`after-fix/` (fix round): the same set again. Admin's 1440 day shot and reza's shot now show the Event Hub; `after-fix/role-leila.png` (18 KB) shows the sign-in error page instead. `pages-demo/29-event-hub/after-fix-demo/`: the demo plant at 1440 and 390. |
| Answer to D15 | Nothing is congested at 1440. The header is the eyebrow and the title. The band holds the scope on line 1 (units, window, Custom range…, with Export CSV and "RCA trigger settings ↗" at the far end) and the filters on line 2. Then come three framed cards:<br>- "Window figures": two tiles, the Provisional badge and one note;<br>- "Current stops": one quiet line when nothing is open, two stop cards on the demo plant;<br>- "Events": the selection toolbar with its reason, New event or "Read only", and one help.<br>At 390 the band is one summary button and every event is a stacked row. One question, so no tab, view or sub-page is needed (ruling 21). Four small fixes are open: the Provisional glyph, the table at 1000, the sort headers' case, and a recapture. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 29.1 | Two after shots show "Unable to load your session" (Retry session, Sign out) instead of the page: the admin's 1440 day shot and reza's shot. So admin in day at 1440 was read from the farid, sara and omid day shots and the admin night shot, and reza's view was not seen at all. Also not captured: the three helps, the open More filters row, the To code preset, the phone band sheet, and the Downtime overview after the shared Current stops change. | after/1440-day.png, after/role-reza.png | low | Recapture these, with no code change. Until then the following rest on tests only:<br>- reza's band end: `rca-trigger-settings-link.test.tsx` and `00bd3b7e`;<br>- the helps: `model/event-hub-help.test.tsx`;<br>- the band states: `page29-event-hub.test.tsx`.<br>Build concern 3, the help's "Approved" sentence, can only be read once the help is captured. | Still open (recapture, in part). `after-fix/1440-day.png` now shows the page in day at 1440, and `after-fix/role-reza.png` shows reza's Event Hub: identical to admin's below the header, with Export CSV and "RCA trigger settings ↗" at the band's end. `after-fix/role-leila.png` failed this time (sign-in error page); leila was seen in `after/`. Still not captured: the three helps, More filters open, the To code preset, the phone band sheet, and page 13 after the shared Current stops change. |
| 29.2 | The "Provisional" badge on Window figures uses the warning triangle. The app's shared "Provisional" uses the pending glyph: page 13's `FigureStatus`, the statement marker and the statement rows. `window-figures-card.tsx` defines its own local `FigureStatus`, a copy rather than reuse (C-2). On page 30 the same word therefore shows two glyphs (30.3). | after/1440-night.png, role-farid.png; source read | low | Reuse `downtime-analysis/components/figure-status.tsx` (`FigureStatus`, `StatusIcon.pending`) in `src/features/event-hub/components/window-figures-card.tsx`, and drop the local copy. Fix together with 30.3. | Fixed (`d98aeed5`) — seen on screen: the Window figures badge reads "Provisional" with the dashed-circle pending glyph (after-fix/1440-day.png, cropped; after-fix-demo/1440-day.png). |
| 29.3 | At 1000 the Events table is wider than its card. The States chips are cut mid-word ("Accountin…"), and Source is out of view, with no cue that the table scrolls. The page itself does not scroll. Before had the same problem, with three declared columns. | after/1000-day.png; before/1000-day.png | low | Below 1280 px:<br>- fold Source into the Kind cell's muted line, as the phone row already reads it ("Downtime · Unplanned · MQTT");<br>- wrap the declared line under the shortfall ("Planned 240.00" over "Actual 215.00").<br>Then check that the table fits at 1000. Nothing is removed, only regrouped. Files: `event-columns.tsx`, `declared-columns.tsx`. | Still open. The fold is on screen (`d98aeed5`, after-fix/1000-day.png): no Source column, Kind reads "Downtime / Unplanned · MQTT", the declared parts read "25.00 / Planned 240.00 / Actual 215.00". But the table still does not fit its card at 1000: the States chips are still cut at the card's edge ("Accounting: appr…", cropped), and Reason now wraps codes across three lines ("MECH- / GEARBOX · / Gearbox failure"). Next step (fix round 2): let "Unit · asset" wrap and keep the reason code on one line, or stack the accounting chip over "View accounting ↗" in a narrower States column; then re-shoot at 1000. 1440 keeps the Source column (after-fix/1440-day.png). |
| 29.4 | At 1000 the band's line 2 wraps, leaving "To code" and "Reset filters" alone on a third row. | after/1000-day.png | low | The fixed widths of ruling 3 need about 1,090 px. The break falls before the two actions, which stay together, and at 1440 the band has two lines. | Accepted. |
| 29.5 | "Accounting: approved" plus "View accounting ↗" repeat on 19 of the 20 HDPE-TRAIN rows, and on every phone row. | after/1440-night.png, after/390-day.png | low | Ruling 14 keeps the accounting chip once a period is past draft. It changes from row to row: the 30 Oct production-loss day and the demo rows show none. So it is not a constant column. | Kept. |
| 29.6 | On the demo plant the two current stops also head the Events list, with the same unit, start, "Ongoing …" and "Not coded". | pages-demo after-demo/1440-day.png | low | Ruling 9: the panel is live, not limited to the window, and carries Close stop and Code. The list is the window's record. | Kept. |
| 29.7 | At 390 the Events head stacks four rows before the first event: Merge and Bulk code; the reason line; "Code all matching…"; New event. | after/390-day.png | low | Rulings 10 and 12: each command keeps its place, and a disabled button shows its reason beside it. The band above is already folded. | Accepted. |
| 29.8 | The Downtime overview (page 13) changes with the shared `CurrentStopsPanel`: framed card, help, "Not coded", stops only. It is not in this evidence. | build report, Shared parts | low | Intended and named in the report (ruling 24). It is covered by `downtime-analysis/page13-overview.test.tsx` F4. Look at it on page 13's next screen check. | Accepted. |
| 29.9 | The Events table has two header looks. "Start ↓" and "Duration ↕" are sentence case, while every other heading is the uppercase head band ("UNIT · ASSET", "KIND", "DECLARED LOSS (t)"). The sort headers are buttons, and the base styles reset `text-transform` on buttons, so the band's upper case never reaches them. The before shot had the same mix, so the build did not cause it, but the rule is one table-header look. | role-farid.png (header row, cropped); before/role-farid.png | low | Add `uppercase` to the `SortHeader` button in `src/features/event-hub/components/event-sort-headers.tsx`, so the labels read "START ↓" and "DURATION ↕". The size and tracking already inherit. `stop-list-columns.tsx` uses the same headers, so the stop list changes too; name it in the commit. The aria-labels keep their words. | Fixed (`d98aeed5`) — seen on screen: the header row reads "START ↓ · DURATION ↕ · UNIT · ASSET · KIND …" in one upper-case band (after-fix/1440-day.png, cropped). Page 14's stop list, which shares the header, was not captured. |

## Checked and right

- **Header:** eyebrow "Daily operations" and the title "Event Hub". Export CSV, RCA trigger settings and New event have left the header (before: three header buttons).
- **Band:**
  - Line 1: "All units" (shared search field), "Last 30 days", "Custom range…"; at the far end, Export CSV (outline) and "RCA trigger settings ↗" (flat).
  - Line 2: "All kinds", "All reasons", "Ongoing and ended", "Search events", More filters, To code, Reset filters. No visible labels, no ⓘ.
  - The link shows for farid, sara and omid (page 32 Ask 1, D21), so build concern 1 is settled.
  - Band controls keep the 36 px density (D2-2).
- **Window figures:**
  - Framed card, "Provisional" badge beside the title, one help.
  - "Total downtime 7 d 16 h · Stops ↓" and "Production loss days to code 6 · List ↓".
  - One warning note: "Total downtime is incomplete: only calculated periods are counted."
  - The demo plant shows "Stops to code 7 · List ↓" (Ask 3).
- **Current stops:**
  - "Current stops: none open." on HDPE-TRAIN: one line, no "(0)".
  - On the demo plant, a framed card with its help. Each stop card shows:
    - the unit;
    - "Ongoing 45 h 17 min" with the live glyph;
    - "Since 12 Nov 07:27";
    - the reason or the warning badge "Not coded";
    - Open, Close stop and Code.
  - Ask 1's stops-only query is proven by tests. Both open demo events are stops.
- **Events card:**
  - Writers (farid, omid, admin) see Merge and Bulk code disabled, with "Tick events to merge or code them." beside them, then "Code all matching…", New event (primary) and the help. "0 selected" is gone.
  - sara and neda see one neutral "Read only" chip with the eye glyph and no tick boxes.
- **Columns:**
  - Start, Duration, Unit · asset, Kind with the class under it, Reason, "Declared loss (t)", States, Source.
  - The declared loss reads "25.00 / Planned 240.00 · Actual 215.00" (two decimals).
  - A production-loss day's Duration reads "Production day", not "2026-10-30".
  - The "Ended" and "Coded" chips are gone.
- **Ask 2:** "Not coded" is the warning badge with its glyph, plus Code for writers and no Code for sara. Demo production-output rows read "No reason" beside a "Reviewed" success badge, never "—".
- **Dates:** "30 Oct 00:00", "Since 12 Nov 07:27"; the demo plant keeps its "times in UTC" warning in the shell. The pager shows only "1–20" and Rows per page: no "Showing … of n".
- **Phones:** at 390, on both plants:
  - the band is one summary button ("All units · Last 30 days");
  - the cards stack and the tiles sit two across;
  - every event is one stacked row: start · duration · unit; kind · class · asset · source; reason; declared loss; chips;
  - writers keep the tick box;
  - no sideways scroll.
- **Night:** tokens only. The warning badge and note, the success chips and the cyan primary all read well at 1440.
