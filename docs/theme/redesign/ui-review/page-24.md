# Post-build UI review: page 24, Knowledge base (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `6874a278` on `redesign/rca-kb` (implementer agent, own worktree, built in parallel with pages 18 and 21–23). Cherry-picked as `7828a9d1`, with no conflict. |
| Evidence | `evidence/pages/24-knowledge-base/after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440.<br>`evidence/pages-demo/24-knowledge-base/after-demo/`: the demo plant at 1440 and 390 (no entries yet). |
| Answer to D15 | Nothing is congested. Two views, Entries and From other plants, sit in the shared views row. Entries has a two-line band, one titleless card with one help button, and the foot strip "Next: From other plants". At 390 the band is one summary button and the table stacks. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 24.1 | Export CSV stays active over an empty list and downloads a file with headers only. | pages-demo/24-knowledge-base/after-demo/1440-day.png | low | With no matching entry the export writes no file and says why in the band's note line: "No entry matches these filters, so there is nothing to export." The button stays enabled, because the band does not know what the list holds. Test: page24-knowledge-base "UI review 24.1". | Fixed (controller). |
| 24.2 | The views row is a boxed segmented control, while pages 10, 18 and 19 use the plain tab row. | after/1440-day.png | low | Kept: page 24 uses the shared `ViewRow`, the same in-page views control as PLA and Downtime (pages 3, 14, 15). Route tabs and in-page views are two controls by design. | Kept. |
| 24.3 | Operators (omid) now open the knowledge base and see unpublished drafts, the same as every member. | after/role-omid.png | medium | Ask 3 approved read-only access. Drafts for every member is ruling 22, a 2026-10-12 engineering default the owner never reviewed, flagged in `rca-decisions.md`. | Open (owner). |
| 24.4 | `QualityBadge` is neutral everywhere, including "Similar past investigations" on the event page and New investigation. | build report, shared parts | low | Intended: record quality is a classification, not a state (R-1, rule 6). Page 20 reuses it. | Accepted. |
| 24.5 | Older entries read "Not verified" in the Lesson column, because the field was added after they closed. | after/1440-day.png | low | Backfill is out of scope (`build-tasks.md`); the help says when the status is set. | Open (backend). |

## Checked and right

- **Header:** eyebrow "Asset reliability" and the title only.
- **Lesson column (Ask 1):** each entry's badge, and in the CSV. "Caution: not effective" is warning; only "Verified practice" is success.
- **Asset filter (Ask 2):** "All assets" after Unit, with only named, active assets.
- **Roles:** omid gets the menu entry, the list and entries, and votes; publish and share stay with the roles that had them.
- **Absence:** the empty state gives its reason ("entries are written when an investigation closes"); an error shows Retry.
- **Phones and theme:** no sideways scroll at 390 on either plant; night uses tokens only.
