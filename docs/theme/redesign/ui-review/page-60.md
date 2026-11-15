# Post-build UI review: page 60, User management (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-15 |
| Build | Built on `redesign/rest-admin` as `9d6012b7` (backend B1: `GET /v2/users?plantRoles=`, the Role filter on plant roles), `3652c1b6` (the three pages) and `5678aa45` (OpenAPI snapshot). Merged on `feat/forge-redesign` as `236de1f2` (backend) and `73917bad` (page), per `changes-tracker.md`. Owner D24: Asks 60.1–60.3 as recommended; Ask 60.4 "Keep delete, warn" (no `deletable` field, no 409). |
| Evidence | `evidence/pages/60-user-management/after/`: admin on `/users` at 1440, 1000 and 390, day and night; `role-reza.png` and `role-sara.png` (both sent to Approval delegations); `role-leila.png`, `role-farid.png`, `role-omid.png` (refusal).<br>`user/after/`: Reza's page as admin, `1440-day.png` and `390-day.png`.<br>`evidence/pages-demo/60-user-management/after-demo/`: the demo manager approver (Jonas Weber) at 1440 and 390, sent to Approval delegations (page 61's content).<br>Before shots: `before/`, `user/before/`, `before-demo/`. |
| Answer to D15 | Nothing is congested, and nothing needs a new tab, sub-page or dialog. The Permissions tab is gone into the user page's "Pages reached" card (Ask 60.1), where the reader asks "what can Reza do?". The list's first screen at 1440 holds all 14 HDPE-TRAIN users with name, e-mail, plant role and status. The band holds the three filters, unlabelled, and the "User list" card's head holds Grant access by e-mail, Add user (the one primary) and the help. The user page reads top-down in work order: the band (search, Active badge, "User management ↗"), Details in two titled parts at 40 px, Access with short dates and "Given by the sign-in type", Pages reached, then Status with Delete apart. At 390 both tables stack and nothing scrolls sideways. The refinements are small: a Status column that reads "Active" on every row under the default filter (60.2), a cut-off search placeholder (60.3), the phone card head on three lines (60.4), and page names and dates broken across lines (60.5). The section also has two refusal wordings (60.6). Most states were not captured, including the owner's Delete warning (Ask 60.4) (60.1). |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 60.1 | Only these were captured: the list (admin, three widths, both themes), Reza's page (1440 and 390, day), and the role redirects and refusals. Never seen:<br>- the owner's Delete confirmation, "Their entries in the audit log will then read “Unknown user”." (Ask 60.4, D24);<br>- Ask 60.3's "Change the sign-in type of Reza?" confirmation;<br>- Add user, and both grant dialogs at 40 px;<br>- a deactivated user with Activate, the read-only note, the "From <home plant>" badge;<br>- the Role filter in use, "Active and deactivated", and the empty filter result;<br>- the six help dialogs, and the user page at 1000 and in night;<br>- the old `/permissions?user=` link, and reza and sara on `/users/<id>`. | after/, user/after/ (two user-page shots only) | medium | Today these states are proven only by tests: `page60-user-list.test.tsx`, `page60-user-page.test.tsx`, `page60-new-user.test.tsx`, `user-management-cleanup.test.tsx`, and the backend `admin-users-v2.int-spec.ts`. Recapture on HDPE-TRAIN as admin; no new data is needed:<br>- Reza's page at 1000 and in night;<br>- Save after changing the sign-in type, then Delete user (each confirmation opened, then cancelled);<br>- Grant access and Grant access by e-mail (opened, then cancelled);<br>- `/users/new`, `/users?role=manager_approver`, `/users?status=all`, and each help;<br>- `/permissions?user=<reza id>`;<br>- reza and sara on `/users/<reza id>`. | Open (fix round): recapture. |
| 60.2 | Under the default "Active users" filter, all 14 rows' Status badges read "Active". The band already says "Active users", and at 390 the badge adds a fourth line to every stacked row. | after/1440-day.png, after/390-day.png | low | Drop a column that is the same on every row (owner text rule; the Revision column precedent, D11). Show Status only when the band reads "Active and deactivated". With "Active users" or "Deactivated users" selected, the band states the status once. Files: `src/features/users/components/user-columns.tsx` (a `showStatus` option), `users-page.tsx`. Tests: `user-columns.test.ts`; `page60-user-list.test.tsx` "wide rows" and "phone rows", run under both filters. | Open (fix round). |
| 60.3 | The band's search reads "Search users by name or e-m". The placeholder, which is also the field's name, is cut at the `sm:w-64` width at 1440 and 1000 in both themes. The before shot had a label above an empty field. The audit log's search is cut the same way (63.10). | after/1440-day.png, after/1000-day.png | low | Use a placeholder that fits, "Search name or e-mail", and keep the accessible name "Search users by name or e-mail". Alternatively, widen the band search to `sm:w-72` on both pages. Decide once for 60.3 and 63.10. Files: `src/features/users/users-page.tsx` (`UsersBand`); `src/features/ux-kit/debounced-search-input.tsx` if the placeholder needs its own prop. Test: `page60-user-list.test.tsx` "band first" (name and placeholder). | Open (fix round). |
| 60.4 | At 390 the "User list" head takes three lines: the title and help, then "Grant access by e-mail", then "Add user". Ruling 4 put both buttons on line 2, and they fit there (about 310 px in a 326 px card). | after/390-day.png, after/390-night.png | low | Put the two buttons in one wrapping group (`flex flex-wrap gap-2`) in `ListActions` (`users-page.tsx`). The shared `Section` head does not change. Proven by the 390 recapture. | Open (fix round). |
| 60.5 | Names and dates break across lines:<br>- "Pages reached" splits "Period / accounting" at 1440, and "Stops & / timeline" and "Calendars & / crews" at 390;<br>- the stacked Access row splits "18 Oct / 15:59". | user/after/1440-day.png, user/after/390-day.png | low | Keep each page name and each date whole:<br>- `whitespace-nowrap` on each page name in `user-pages-reached.tsx` (the " · " separators still wrap);<br>- `keepWhole` on the date part of the stacked grant row in `user-access-section.tsx`, as the audit log's stacked rows do.<br>Tests: `page60-user-page.test.tsx` "pages reached" and "access on a phone". | Open (fix round). |
| 60.6 | The section uses two refusal wordings. `/users` reads "You do not have permission to manage users or approval delegations.", while `/delegations`, `/admin` and `/audit` read "Your roles in this plant do not include …". | after/role-leila.png; pages/61 after/role-leila.png; pages/62 after/role-leila.png | low | Use one refusal sentence: "Your roles in this plant do not include User management." Files: `src/features/users/user-management-page.tsx` (`deniedText`); `word-changes.md`; e2e `admin-03-users-permissions.spec.ts` lines 87–88. Test: `page60-user-list.test.tsx` "an engineer is refused…". | Open (fix round). |
| 60.7 | In the Status card, "Delete user" is a filled red button, the heaviest control on the page. "Deactivate user", the act the help recommends, is outlined. Delete stays because the owner chose it (D24 60.4, against the recommended answer). | user/after/1440-day.png, user/after/390-day.png | low | Keep it as it is. Every Delete in the app uses the filled destructive button ("Delete attribute", the record deletes), and the shared button has no outline destructive variant, so changing this one Delete would break one look. The safeguard is the confirmation's "Unknown user" warning, which stays apart at the far end. | Kept. |

## Checked and right

- **Header (ruling 1):** eyebrow "Administration" and the title "User management". The user page's title is "Reza". No breadcrumb, description or ⓘ.
- **Tabs (ruling 2, Ask 60.1):** route tabs "Users · Delegations" in the shared tab look, and the foot strip "Next: Delegations →". The Permissions tab is gone.
- **Band (ruling 3, Ask 60.2):** the search, "All plant roles" (plant roles, not sign-in types) and "Active users", with no labels. At 390 the band folds into one summary button, "All plant roles · Active users".
- **List card (rulings 4, 6, 7):** "User list", with Grant access by e-mail (outline), Add user (primary, the only one) and the help as the head's last child. The table has the uppercase head band. Active is the info badge with its glyph, in day and night.
- **Phones (ruling 6):** each user is one stacked row under "USER": name, e-mail, plant role, badge. The full-page shots at 390 are 390 px wide, so nothing scrolls sideways.
- **User page (rulings 11–16):**
  - the band holds "Choose a user" showing Reza, the Active badge, and "User management ↗" (outlined) at its far end;
  - Details has two titled parts, "Profile" and "Sign-in": 40 px controls, the one-line sign-in hint, then Save changes (primary) and Cancel;
  - Access reads "18 Oct 15:59" and "Given by the sign-in type";
  - Pages reached has one "Section: page · page" row per section;
  - Status puts Deactivate user at the start and Delete user apart at the far end.
- **Roles (X-1):**
  - reza, sara and the demo manager approver (holders of a delegable role) land on Approval delegations, with the "Administration" eyebrow;
  - leila, farid and omid are refused with the eyebrow, at page width, with no tab row (they may open neither tab);
  - Reza's "Pages reached" lists "Administration: Approval delegations · Admin panel · Audit log", which matches the role shots of pages 61–63.
- **Night:** the tab, the badges, the primary button and the links are legible.
- **15 Nov (demo data D26):** `pages-demo/60-user-management/after-demo-d26/` adds two readers, and neither shows anything new to fix:
  - helena.fischer (SuperAdmin) on `/users` sees the demo plant's members 20 to a page. Two states not captured before are now on screen and right:
    - the keyset pager under the table: "Rows per page 20", then «, ‹, "1–20" and ›, with no total (D11);
    - "From Demo Plant 2" as a neutral badge beside "Grace Whitfield" on the name line, with her plant role "Viewer".
    Header, tabs "Users · Delegations", band, "User list" head and "Next: Delegations →" read as they do on HDPE-TRAIN.
  - sara.nouri (production accountant) is sent to Approval delegations with the "Administration" eyebrow and no tab row (X-1). Page 61 records what she sees.
  - Two open rows still show in helena's shot, and both are in fix round 4, so no new row: every Status badge reads "Active" (60.2), and the search reads "Search users by name or e-m" (60.3).

## Not captured

- The Delete user and sign-in type confirmations (Asks 60.4, 60.3).
- Add user (with and without the Plant field), Grant access, Grant access by e-mail with its lookup result.
- A deactivated user, Activate, and the read-only note (a user of higher rank, or from another plant).
- The "From <home plant>" badge, in the list and on the user band.
- The Role filter in use, "Deactivated users", "Active and deactivated", the empty result, the pager.
- The six help dialogs, the unsaved-changes guard.
- The user page at 1000, in night, and as a phone in night.
- `/permissions?user=<id>` and `/users?tab=permissions&user=<id>` opening the user page.
- reza and sara on `/users/<id>` and `/users/new` (refusal).
- **15 Nov (demo data D26):** four of the six shots in `pages-demo/60-user-management/after-demo-d26/` show the sign-in page with "Your session has expired. Please sign in again." These are capture failures (`finish-demo-results.json` records `h1: "Sign in"`):
  - `1440-day.png` and `390-day.png` (jonas.weber);
  - `role-aisha.bello.png` and `role-erik.johansson.png`.
  Still not seen on the demo plant: the list at 390 and in night (the stacked row with the "From …" badge, the pager on a phone), the second page of the list, the refusal for aisha.bello (production engineer), and every state in 60.1.
