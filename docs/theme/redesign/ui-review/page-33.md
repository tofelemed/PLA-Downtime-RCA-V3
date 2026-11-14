# Post-build UI review: page 33, Plans list (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-14 |
| Build | Built on `redesign/do-plans` (worktree `do-plans`) as `7a20c329` (backend) and `23efc9aa` (page). Merged on `feat/forge-redesign` as:<br>- `884d5307` (backend): the list newest first and the version in force (`inForceVersion`, additive; OpenAPI descriptions; no migration);<br>- `c6aef662`: header, band, Plan list card, one Current version column, short window, Periods ↗, stacked phone rows, empty texts, gate eyebrow.<br>Shared, opt-in: `PlantTimeRange short`. |
| Evidence | `evidence/pages/33-plans-list/`:<br>- `after/`: HDPE-TRAIN's one plan at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440;<br>- `before/`: the same set before the build.<br>`evidence/pages-demo/33-plans-list/after-demo/` and `before-demo/`: the demo plant's four plans at 1440 and 390.<br>Role shots compared with the admin shot pixel by pixel: reza and leila differ only in the user chip; sara, farid and neda lose "New plan" (rows 267–405); omid gets the gate. |
| Answer to D15 | Nothing is congested. The header is the eyebrow and "Plans"; the band holds the two unlabelled selects ("All units", "All version states"); the Plan list card holds "New plan" and one help button over six columns. At 390 the band is one summary button ("All units · All version states") and each plan stacks into five lines with "Periods ↗" last. No tab, view or dialog is needed: the page answers one question. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 33.1 | "Newest first" follows when each plan's latest version was made, not the plan's window. On the demo plant "unit200 – October 2026" sits above "unit200 – November 2026", and "unit100 – October 2026" above "unit100 – November 2026" (the seed made the October versions last). The help says "newest first", which a reader takes as the newest period. | pages-demo/after-demo/1440-day.png, 390-day.png | low | Ask 33.3 as built: the keyset runs on the current version's creation, descending. Recommended: order by window start, newest first (a backend keyset change), which is what Ask 33.3's reason asked for (the plan for the coming period on top). Until then, the help reads "the plan with the most recently created version first". | Open (owner). |
| 33.2 | At 1000 the row wraps in four cells: "Extruder1 HD5502 — 17 / Oct 2026", "HDPE / Extruder 1", "Quantity- / based", and the Approved badge under "Version 1". | after/1000-day.png, 1000-night.png | low | Kept: no sideways scroll, every cell stays readable, the window keeps one line; 1440 is one line and 390 stacks. | Kept. |
| 33.3 | The in-force line "Version n in force" (Ask 33.2) is not on screen: every plan on both plants has an approved latest version. | after/, after-demo/ | low | Proven by test (`page33-plans-list.test.tsx` `wide row`). A capture needs a plan with an open version 2, which needs the owner's go for test data: the same data as 34.6 and 35.9, so one go covers all three pages. | Open (owner). |
| 33.4 | The help dialog, the phone sheet opened, the filtered empty text ("No plan matches these filters."), the no-plan text and the error with Retry are not captured. | screenshot states in the build report | low | Proven by tests (`page33-plans-list.test.tsx` `card`, `phone band`, `empty texts…`; `plan-list-help.test.ts`). | Accepted (tests only). |
| 33.5 | Shell, not this page: at 390 on the demo plant the top bar's "TF" mark overlaps the plant name ("HDPE") and its divider, because the time-zone warning icon takes room. HDPE-TRAIN (no warning icon) truncates the name cleanly ("HDPE …"). The same overlap shows on page 34's demo phone shot. | pages-demo/after-demo/390-day.png (pages 33 and 34) | low | The shell top bar must keep the mark and the plant switcher apart at 390 when `plant-timezone-readout.tsx` shows its icon (truncate the plant name, not overlap it). One fix for every page. | Open (fix round). |

## Checked and right

- **Header:** eyebrow "Daily operations", title "Plans"; "New plan" moved from the header into the Plan list card's head, before the help button.
- **Band:** two unlabelled selects named by their options, 36 px band controls (kept size, D2-2); "Any state" is now "All version states" and "Superseded" is gone (ruling 12; the option list itself was not opened in a shot).
- **One column for the version:** "Version 1" and its badge in one cell under "Current version"; Approved is a success badge with its glyph.
- **Dates:** the window reads "17 Oct 06:00 – 18 Oct 06:00" (was "2026-10-17 06:00 → 2026-10-18 06:00"); the demo plant's UTC windows read "13 Oct 02:30 – 1 Nov 02:30", with the zone named once in the shell.
- **Periods:** "Periods ↗" with the shared exit glyph, no calendar icon, no underline.
- **Roles:** admin, reza and leila see "New plan"; sara, farid and neda see the same list with the help button only (no Read-only hint, their roles are not read-only); omid gets the gate "No access / Your roles in this plant do not include Plans." under the eyebrow "Daily operations" (was without an eyebrow).
- **Words:** "Plan list", no "versioned", no code word, no raw id.
- **Phones and theme:** at 390 the table stacks (the before shot cut it at Basis, with Window, State and Period accounting off-screen) and nothing scrolls sideways on either plant; night at 1440 and 1000 uses tokens only.
