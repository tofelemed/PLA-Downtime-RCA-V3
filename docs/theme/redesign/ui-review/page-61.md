# Post-build UI review: page 61, Approval delegations (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-15 |
| Build | Built on `redesign/rest-admin` as `5b0c114a` (frontend only: no backend or OpenAPI change; it uses page 60's `plantRoles` filter for an administrator's "Hands over"). Merged on `feat/forge-redesign` as `858b94db`, per `changes-tracker.md`. Owner D24: Asks 61.1 (show who recorded and who revoked) and 61.2 (the list stays plant-wide) as recommended.<br>Fix round 4 (15 Nov): `b7342066`.<br>Closing pass (15 Nov, D33): documents only, no code change. |
| Evidence | `evidence/pages/61-approval-delegations/after/`: admin on User management › Delegations at 1440, 1000 and 390, day and night; `role-reza.png`, `role-sara.png` (the holder's page); `role-leila.png`, `role-farid.png`, `role-omid.png` (refusal). HDPE-TRAIN has no delegation, so every HDPE shot is the empty state.<br>`evidence/pages-demo/61-approval-delegations/after-demo/`: the demo manager approver (Jonas Weber) at 1440 and 390, with the one delegation in force (unit100, 12 Nov 02:30 – 26 Nov 02:30).<br>Before shots: `before/`, `before-demo/`. |
| Answer to D15 | Nothing is congested. The page answers "who acts for whom, until when, and why" in one card:<br>- Role · Hands over · Delegate;<br>- Where, with the unit by name ("unit100");<br>- When ("12 Nov 02:30 – 26 Nov 02:30");<br>- Reason, with "Recorded by Jonas Weber · 12 Nov 07:54" under it;<br>- Status, then Revoke….<br>At 390 the row stacks, with Revoke on its own line. Nothing should become a tab or sub-page, and New delegation and Revoke stay dialogs. The band holds only the "In force · All" control: one small control in a full-width band, kept under the band rule (61.4). Two small points: the In force badge is success where ruling 5 said info (61.2, for the owner), and New delegation has no add glyph, unlike the section's other create buttons (61.3). The dialog, Revoke and the All view were not captured (61.1). |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 61.1 | Only the list was captured, empty on HDPE-TRAIN and with one row on the demo plant. Never seen:<br>- the New delegation dialog: titled parts Who · What · When · Why, 40 px controls, the plant-format date-time fields, and one help;<br>- the Role select offering only the delegator's own roles (for sara, "Production accountant" with "The only delegable role you hold here.");<br>- the administrator's Role, disabled with "Choose who hands over first.";<br>- the disabled Delegate with "Fill in every field first." and the interval messages, and the refusal alert;<br>- the Revoke… confirmation with its required reason;<br>- `?show=all` with planned, ended and revoked rows, and the "Revoked by … : reason" line;<br>- the pager, the help dialog, and the holder's page in night and at 1000. | after/ (empty state only); after-demo/ (one row) | medium | Today these states are proven only by tests: `page61-delegations.test.tsx`, `page61-delegation-form.test.tsx`, `model/delegation-draft.test.ts`, `delegations-page.test.tsx`. Recapture without new data:<br>- on the demo plant as Jonas Weber: New delegation and Revoke… (each opened, then cancelled), and `?show=all`;<br>- on HDPE-TRAIN: New delegation as sara and as admin (opened, then cancelled).<br>A planned and a revoked delegation need test data, only with the owner's go (CLAUDE.md; build report follow-up). | Recaptured in part — seen on screen: the Delegations tab on "All" with a Revoked, a Planned and an In force row (helena.fischer, demo, 1440 day); the New delegation dialog as sara (parts Who · What · When · Why, "Hands over" as text, Role "Production accountant" with "The only delegable role you hold here.", "Fill in every field first." beside the disabled Delegate) and as admin (Role empty with "Choose who hands over first."); the Revoke confirmation ("End this delegation now?" with its required Reason); the help; the holder's page at 1000 in night (`pages-demo/61-approval-delegations/all-final-demo/states/1440-day.png`, `pages/61-approval-delegations/close-clicks/61-new-delegation-sara/new-delegation-dialog-1440-day.png`, `61-new-delegation-admin/new-delegation-dialog-1440-day.png`, `pages-demo/61-approval-delegations/close-clicks/61-delegation-dialogs-demo/revoke-confirm-1440-day.png`, `holder-1000-night/close/1000-night.png`). The rest kept: proven by tests (`page61-delegation-form.test.tsx` › more than 90 days marks Until, Until before From is refused, a refusal shows its alert and the dialog stays open; `page61-delegations.test.tsx` › pager: a next cursor shows the shared pager) — not capturable: the interval messages and the refusal alert need typing and a blocked write, and neither plant has a second page of delegations. |
| 61.2 | "In force" shows as the success badge (green, check glyph). Ruling 5, approved under D24, said info. The build followed the controller's cross-page rule ("a version's In force stays success", the shared `InForceBadge`), and a delegation is not a version. | after-demo/1440-day.png, after-demo/390-day.png; page 61 report, adaptation 1 | low | The owner decides, because this changes an approved ruling. Recommended: keep success. The same word keeps one tone across the app: "In force" already reads success on every versioned page (codes, rules, calendars, profiles, valuation, loss accounting). A delegation in force is granted authority in effect, not a running state like a user's "Active". Record the change in `rest-decisions.md` and `word-changes.md`; no code change. If the owner wants info, the change goes in `src/features/delegations/components/delegation-status.tsx`, tested by `page61-delegations.test.tsx` "wide rows". | Decided (owner D26): "In force" stays green, as on every versioned page; the in-force delegation badge is green on the demo shot (`pages-demo/61-approval-delegations/final-demo/1440-day.png`). |
| 61.3 | "New delegation" has no add glyph. The other create buttons of the same section ("Add user", "Grant access by e-mail", "Grant access") all carry one. | after/1440-day.png; pages/60 after/1440-day.png, user/after/1440-day.png | low | Add `ActionIcon.add` (aria-hidden) before the word. File: `src/features/delegations/delegations-page.tsx` line 60. Test: `page61-delegations.test.tsx` "card…" (the accessible name is unchanged). | Fixed (`b7342066`) — seen on screen: "New delegation" carries the add glyph before the word (`61-approval-delegations/final/1440-day.png`). |
| 61.4 | The band is a full-width framed strip about 75 px tall that holds one two-option control, "In force · All". It reads thin, but it is not congested. | after/1440-day.png, role-reza.png | low | Keep it. The owner band rule puts a page's filters in the band, and the same band look runs on pages 1–60. Folding the control into the card head would make this the one list without a band. | Kept. |
| 61.5 | In the demo row "Jonas Weber" appears twice: under Hands over, and in "Recorded by Jonas Weber". | after-demo/1440-day.png | low | Keep it. Ask 61.1's line was approved as worded because an administrator may record a delegation for someone else, so the recorder is a fact of its own. The line is muted, under the reason. | Kept. |

## Checked and right

- **Header (rulings 1, 2, 16):** on the holder's page, eyebrow "Administration" and the title "Approval delegations", with no tab row (reza and sara may not open Users). Admin sees the same content as User management's Delegations tab: route tabs, and no foot strip on the last tab.
- **Band (ruling 3):** the segmented control "In force · All". The selected segment is the selected surface with primary text, not a filled button, so "New delegation" is the only primary in view.
- **Card (ruling 4):** "Delegation list", with no count and the help as the head's last child.
- **Cells (ruling 5, Ask 61.1):** "unit100" (not "One unit"); "12 Nov 02:30 – 26 Nov 02:30"; the reason, with "Recorded by Jonas Weber · 12 Nov 07:54" muted under it; "Revoke…" as the small outline button.
- **Phone (ruling 7):** the stacked row reads, in order:
  - the role with its In force badge;
  - "Jonas Weber → Fatima Haddad";
  - "unit100 · 12 Nov 02:30 – 26 Nov 02:30";
  - the reason;
  - the recorder line;
  - "Revoke…" on its own line.
  The 390 shots are 390 px wide, so nothing scrolls sideways.
- **Empty state (ruling 13):** "Nobody acts as a delegate right now." with its icon, inside the card.
- **Roles (X-1):**
  - reza and sara get the page with New delegation, and the sidebar's "Approval delegations" entry is selected;
  - for admin, the "User management" entry is selected;
  - leila, farid and omid read "Your roles in this plant do not include Approval delegations." with the eyebrow, at page width.
- **Demo plant:** times are in UTC under the shell's time-zone warning (D16).
- **Night:** the segment, the primary button and the empty state are legible at 1440, 1000 and 390.
- **15 Nov (demo data D26):** no shot in `planned-revoked-demo/` reached the page (see Not captured). sara.nouri's redirect from `/users` (`pages-demo/60-user-management/after-demo-d26/role-sara.nouri.png`) shows the page to a production accountant:
  - eyebrow and title, with no tab row;
  - "In force · All", with In force selected;
  - "New delegation";
  - one row: "Manager (approver) · Jonas Weber · Fatima Haddad · unit100 · 12 Nov 02:30 – 26 Nov 02:30", with the reason "Demo: planned shutdown leave cover for unit100" and "Recorded by Jonas Weber · 12 Nov 07:54".
  The green "In force" badge with its check glyph is what D26 decided for 61.2: "In force" stays success, and ruling 5 is updated. The two D26 delegations (planned, 1–15 Dec; revoked, 20–30 Nov) rightly stay out of the In force view. 61.3 (no add glyph on "New delegation") still shows; it is in fix round 4, so no new row.

## Not captured

- The New delegation dialog for a holder, a holder with several delegable roles, and an administrator.
- The interval rules before sending ("Until must be after From.", "A delegation lasts at most 90 days.", "The delegation would already be over."), and the disabled Delegate with its reason.
- The 422 refusal alert.
- The Revoke… confirmation and its disabled reason "Enter the reason.".
- `?show=all`; planned, ended and revoked rows; the "Revoked by" line; a "One site" delegation; the pager.
- The help dialogs "About approval delegations" and "About a new delegation".
- A delegate's view while a delegation is in force.
- The holder's page at 1000 and in night; the demo plant in night.
- **15 Nov (demo data D26):** all ten shots in `pages-demo/61-approval-delegations/planned-revoked-demo/` show the sign-in page with "Your session has expired. Please sign in again." (`finish-demo-results.json`: `h1: "Sign in"`). The set was 1440, 1000 and 390 in day and night as jonas.weber, plus aisha.bello, erik.johansson, helena.fischer and sara.nouri.
  - The planned and revoked delegations are still unseen:
    - the neutral "Planned" and "Revoked" badges;
    - the "Revoked by <name> · <time>: <reason>" line under the reason;
    - "Revoke…" on the planned row only (for erik.johansson, who recorded it, and for helena.fischer);
    - the All view at every width and in night.
  - The capture went to `/delegations?state=all`. `state` is the API's parameter, but the page reads `?show=all` (`delegations-page.tsx` line 25). Even with a live session, the shot would have opened on In force and shown neither delegation. A recapture must use `/delegations?show=all`.
- **Final round (15 Nov):** still not on screen: the planned and revoked delegations under "All", the New delegation dialog, the Revoke dialog and the help dialog.
- **After the targeted states (15 Nov):** the New delegation dialog, the Revoke… confirmation, the pager, the help, and the holder's page in night and at 1000.
- **Closing pass (15 Nov, D33):** still not on screen, each kept as proven by tests: the interval messages and the refusal alert (typing, blocked write) and the pager.
