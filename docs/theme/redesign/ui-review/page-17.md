# Post-build UI review: page 17, Reliability (MTBF/MTTR) (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `89da924e` on `redesign/p17` (implementer agent, own worktree, built in parallel with page 16), cherry-picked as `84f4441f`; controller word fixes |
| Evidence | `evidence/pages/17-reliability/`:<br>- `after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440; the help.<br>- `after-demo/`: the demo plant at 1440 / 390. |
| Answer to D15 | Nothing is congested. One card answers one question (how often each unit fails, and how long repair and restoring production take), with one note and one help button. No tab, sub-page or dialog is needed. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 17.1 | Help title "About Reliability by unit" (capital mid-phrase). | after/help-1440-day.png | low | "About reliability by unit", set in the help content, not by changing `CardHelp`'s default (acronyms). | Fixed by the controller (tests first). |
| 17.2 | Page 13's summary help still said "Reliability (MTBF/MTTR) shows MTBF by unit" for calendar-basis units, which have no row here (page 17 ruling 25). | `model/summary-help.ts` | low | "Calendar MTBF: there is no list of failures yet." | Fixed by the controller. |
| 17.3 | downtime-sme invariant 7 still placed the exposure inside the MTBF cell. | `.claude/Skills/downtime-sme/SKILL.md` | low | "No failures in the window" with the exposure beside it in its own column. | Skill corrected. |
| 17.4 | The failure definition in the help is the server's sentence, word for word (older rule). | after/help-1440-day.png | low | Backend item B1 in the build report. | Deferred (backend). |

## Checked and right

- **Header and band:** "Downtime analysis" eyebrow; one-line band (Units, window, Revision); no "Next" in the foot strip (last view).
- **Rows:** a unit row reads MTBF · Failures · Exposure · MTTR · Mean time to restore production. The help works the identity on the shown row ("HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min").
- **Badge:** no Provisional / Approved badge while nothing is calculated.
- **Phones:** at 390 each unit stacks into lines; no sideways scroll on either plant.
