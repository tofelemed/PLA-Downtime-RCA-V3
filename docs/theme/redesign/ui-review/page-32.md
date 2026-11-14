# Post-build UI review: page 32, RCA trigger policy (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-14 |
| Build | On `feat/forge-redesign`:<br>- `aa754f8f`, the page (built as `83f905ca` on `redesign/do-triggers`; no backend change, no shared ux-kit change);<br>- `c1cd3592`, the page 21 follow-up (built as `74c32fb1`): page 21's help follows the policy; its trigger cell reads "(critical-asset limit)", not "(critical asset: limit halved)"; `TRIGGER_LABELS.cumulative` reads "Bad-actor trigger" on every recommendation badge, in the Recommended list and in the dismiss dialog (pages 18, 21, 30);<br>- test follow-up `00bd3b7e`: page 29's role test follows Ask 1, so the trigger settings link is offered to every role. |
| Evidence | `evidence/pages/32-rca-trigger-policy/`:<br>- `after/`: the In force view on HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440;<br>- `before/`: the same set (the old single page: read-out, form and history).<br>`evidence/pages-demo/32-rca-trigger-policy/after-demo/`: the demo plant's In force view at 1440 and 390, as its manager approver (Jonas Weber).<br>Role shots compared with admin's by pixel difference: reza differs only in the header's user chip. farid, leila, sara and neda are identical to one another below the header. Compared with admin, they lose "New version" from the views row, their head line ends with the read-only sentence, and their foot strip reads "Next: Version history →". omid also loses the money row. |
| Answer to D15 | Nothing is congested. The page has:<br>- a header;<br>- a band with the scope and "Event Hub ↗";<br>- a views row: In force, New version, Version history;<br>- In force: two framed cards, Triggers and Investigation rules, each with one help button;<br>- a foot strip "Next: … →".<br>The Investigation rules card is the tallest part because the nine FMEA priority rules are now a table (Ask 2 (a), approved). That is the price of showing them; no further view or dialog is needed. At 390 the band is one summary button, the rows stack label over value, and both tables stack. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 32.1 | Only the In force view was captured. Never seen on screen:<br>- **New version** (`?view=new`): the titled parts, the 40 px selects, the method picker of Ask 4 (a new control), the per-field messages, "Correct the marked fields first." beside Save, and the leave prompt;<br>- **Version history** (`?view=history`): short dates, "Not stated", the stacked rows, and a row opening its version under the table (Ask 3);<br>- the "Plant-wide" badge under a unit;<br>- the four helps;<br>- "Version n saved";<br>- the demo plant as an operator.<br>All of these are proven by T1 to T4 only. | after/ and after-demo/ folder listings; build report, screenshot states | medium | Capture before the page is called done:<br>- `?view=new` as admin at 1440 and 390, with 0 typed in a "…within (days)" field for the messages and the Save reason;<br>- `?view=history&version=1` at 1440 and 390;<br>- `?unit=<HDPE Extruder 1>` at 1440;<br>- one help open;<br>- the demo operator at 1440.<br>Saving a version needs the owner's go (D13), so "Version n saved" stays test-only unless he allows it. | Open (fix round) |
| 32.2 | At 390 the stacked methods table reads "Minor · team 0", "Significant · team 2". It drops the column's word "minimum", and "team 0" reads as a team of nobody. | after/390-day.png | low | "Minor · minimum team 0", matching the 1440 column "Minimum team". The cell is in `src/features/event-hub/rca-policy/rca-policy-in-force.tsx`, line 72. | Open (fix round) |
| 32.3 | An opened version's history row has no highlight, because `DataTable` has no selected-row option. | build report, items not built (not captured) | low | Accepted: the card opened under the table names the version ("Version 1 · built-in default – 18 Oct 19:48"). A selected-row style is a shared `DataTable` addition, to be made when a second page needs it. | Accepted |
| 32.4 | `&version=n` for a version beyond the loaded history page opens nothing until that page is loaded. | build report, items not built | low | Accepted: only a row click sets `&version=`. Nothing else links to a version yet, because Ask 1 (a) was not chosen. | Accepted |
| 32.5 | The new name "Bad-actor trigger" (from "Downtime adding up on one asset") also reaches pages 18 and 30: the recommendation badges, RCA analysis › Recommended and the dismiss dialog. | build report, shared parts changed | low | Intended: ruling 21 and D21, one name for one rule across pages 18, 21, 30 and 32. No captured shot shows a cumulative recommendation; `rca-model.test.ts` proves the words. | Accepted |
| 32.6 | Several states were not captured. The viewer's "Read-only" badge was not seen, because none of the six personas is a viewer. neda is not read-only, so she gets the readers' page without the badge. The report said "neda/viewer also shows the Read-only badge", but neda's shot does not show it, and the shared `ReadOnlyHint` is for viewers only. | after/role-neda.png vs role-farid.png (identical below the header) | low | Accepted: the shot matches the rule. The badge is proven by round3 L7. | Accepted |

## Checked and right

- **Header:** eyebrow "Daily operations" and "RCA trigger settings" only. The crumb and the description are gone (before: "Event Hub › RCA trigger settings" and "When a stop or failure calls for …").
- **Band:**
  - "Whole plant" first, with no label beside it.
  - The outlined "Event Hub ↗" sits at the far end.
  - Both controls are the shared band sizes (select 36 px, link 34 px, measured), as on the band pages 1–28.
  - At 390 the band is one summary button, "Whole plant", with the filter glyph.
- **Views and foot strip:** admin and the demo manager get In force, New version and Version history. farid, leila, sara, neda and omid get In force and Version history. The foot strip reads "Next: New version →" for admin and "Next: Version history →" for readers.
- **Triggers card:**
  - Head: "Version 2 · in force since 18 Oct 19:48" (demo: "12 Nov 07:54").
  - One rule per row under its recommendation name: Long unplanned stop, Large lost quantity, Same failure repeating, Bad-actor trigger, High valued loss, Safety or critical consequence, Critical assets, When a trigger fires.
  - HDPE-TRAIN's money rule reads "Off". The demo manager reads "Approved value from 3,000.00 USD".
  - omid has no High valued loss row and no empty slot (ruling 6; before: "no money limit" for everyone).
  - Readers' head line ends "· Manager approvers change these settings."
- **Investigation rules card (Ask 2):**
  - Effectiveness ends with "Any repeat is not effective for: Major".
  - FMEA reads "RPN · an action from RPN 100 or severity 9+", then the table Priority · Severity from · Occurrence from · Detection from (nine rules).
  - 5-Why reads "5 levels as guidance, at least 1 · …".
  - Methods by consequence is a table Class · Methods needed · Minimum team, with method names ("Timeline + (Fishbone or Logic tree) + (5-Why or Fault tree)") and no keys.
- **Words:** no "server", no method keys, no "Downtime adding up". One help button per card. The dates are short. Classification is plain text or neutral; no status badge was added (ruling 19).
- **Phones and theme:**
  - At 390 the rows stack label over value.
  - The FMEA table stacks as "High / severity from 9 · occurrence from 4 · detection from 1"; the methods table stacks as "Major · team 3 / Timeline + …" (wording, 32.2).
  - No sideways scroll on either plant.
  - Night uses tokens only.
- **Ask 1:** the trigger settings link for every role is on page 29's band, so it is page 29's evidence. `00bd3b7e` aligns page 29's role test with it.
- **Page 21 follow-up:** no shot here shows it. It is proven by `bad-actor-help.test.ts` (the new help words, no "never opens one", no "halved"), `page21-bad-actors.test.tsx` ("(critical-asset limit)") and `rca-model.test.ts` ("Bad-actor trigger · RCA policy v2").
