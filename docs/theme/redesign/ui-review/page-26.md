# Post-build UI review: page 26, Work-order operations (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `6a3b6e55` on `redesign/rca-wo` (implementer agent, own worktree, in parallel with pages 19A and 27–28). Cherry-picked as `702e0ff1`, with no conflict. |
| Evidence | `evidence/pages/26-work-order-operations/`:<br>- `after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440.<br>- `before-repair/`, `after-repair/`: a stop's Repair tab, which shares the table.<br>`evidence/pages-demo/26-work-order-operations/`:<br>- `after-demo/`: 39 operations, at 1440 and 390;<br>- `before-repair-demo/`, `after-repair-demo/`. |
| Answer to D15 | Nothing is congested. A band with the asset select, the Operations card (one help button, the CMMS description as a muted second line, stacked rows below 640 px) and the Import card. The read-only list and the import never mix. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 26.1 | The stop page's Repair tab changes with the shared table: the description line, "17 Oct 08:10" dates, waiting as "30 min · reason", stacked phone rows, and the empty text "No operations linked to this stop.". | before-repair/, after-repair/ | low | Intended: Ask 1 puts the description on the Repair tab too. The tab's own facts, its help and its link are unchanged. Its title-case table header was already there before (it is page 30's to redesign). | Accepted. |
| 26.2 | A legacy TenantAdmin counts as a manager approver in the code, so it sees the import card; the proposal treated it as read-only. | build report concern 1 | low | Existing role rule, not changed by the redesign. | Open (note). |
| 26.3 | Operators reach the page because they write the standby log, so omid sees the page's own "No access" refusal, under the "Asset reliability" eyebrow. The route's new gate eyebrow reaches only a user with no master-data reach at all. | after/role-omid.png | low | Harmless, and a test covers both refusals. | Kept. |
| 26.4 | The page runs at the master-data page width (176 px margin at 1440), not the wide width of the other RCA pages. | after/1440-day.png | low | It sits in the master-data layout, with its sibling pages. | Kept. |

## Checked and right

- **Header:** eyebrow "Asset reliability" and the title only.
- **Ask 1:** each operation's CMMS description sits under its work-order number, here and on the Repair tab.
- **Ask 2:** the help says the list runs oldest first; newest-first is a backend item.
- **Words:** no "server" or "upsert" in the import text; disabled Check and Import say "Paste the rows first.".
- **Dates and durations:** short plant form; waiting through `DurationText`, with its reason.
- **Phones and theme:** no sideways scroll at 390 on either plant; night uses tokens only.
