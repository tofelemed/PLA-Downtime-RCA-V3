# Post-build UI review: page 20, New investigation (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `bc2c8b9d` on `redesign/rca-new` (implementer agent, own worktree, in parallel with page 19 B–G). Cherry-picked as `068c406e`, with no conflict. Controller fix `958be645`: the event line's spacing and the package's basis moved to its help. |
| Evidence | `evidence/pages/20-new-investigation/`:<br>- `after/`: standalone `/rca/new` at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440.<br>- `after-event/`: started from the HDPE-TRAIN gearbox stop, at 1440 / 1000 / 390, day and night.<br>- `after-event-existing/`: "Add to an existing investigation".<br>`evidence/pages-demo/20-new-investigation/`: `after-demo/`, `after-event-demo/`. |
| Answer to D15 | Nothing is congested. The standalone form is one Investigation card with three titled parts: Problem; Scope; Starting point (optional). From an event, a band states the event once, and the Evidence package and Similar past investigations sit beside the form at 1440 and below it at 1000 and 390. One primary button: "Create investigation" or "Create investigation and link". |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 20.1 | The event line read "Main drive and gearbox ·1 h": the flex line dropped the space before the duration. | after-event/1440-day.png | low | One text run inside the line, so it reads "gearbox · 1 h". | Fixed (`958be645`). |
| 20.2 | The Evidence package printed the whole value-basis paragraph under its approved impact. | after-event/1440-day.png | low | Each fact once: the rule is in the package help. | Fixed (`958be645`). |
| 20.3 | "Similar past investigations" finds nothing for the gearbox stop, though the stop has a closed investigation with a knowledge entry. | after-event/1440-day.png | low | The event page's own panel shows the same, so this is the backend's match rule, not this page. | Open (watch, page 30). |
| 20.4 | `event-header-card.tsx` has no caller left. | page 20 report | low | Deleting a file needs the owner's go. | Open (owner). |
| 20.5 | A same-day span reads "08:00–10:45" with a closed en dash; build-tasks wrote it spaced. | after-event/ | none | Kept: the shared `shortSpan` of page 19 (closed dash within a day, spaced across days). | Kept. |

## Checked and right

- **Header:** eyebrow "Asset reliability"; "New investigation", or "Investigate an event" from an event.
- **Ask 1:** an optional "Consequence class" select in Scope, defaulting to "Not classified", with its hint.
- **Ask 2:** "Similar past investigations" is an open card beside the form, loaded with the page, with page 24's neutral record-quality and lesson badges.
- **Disabled reasons:** Template ("No active template in this plant."), Create ("Enter a title to create the investigation.").
- **From an event:** title and problem statement prefilled in plant short dates; "New or existing" radios; the link note; Cancel back to the opener.
- **Roles:** sara gets "No access: Only reliability engineers and manager approvers open investigations." with "RCA analysis ↗"; farid gets the form (both seen on screen). leila, neda and omid pass through the same gate (role shots in `after/`).
- **Phones and theme:** no sideways scroll at 390 on either plant; night uses tokens only.
