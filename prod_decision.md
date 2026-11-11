# Production decisions — Traverse Forge

Decisions that change how the production system looks or behaves for its users, with the owner's words and the date. Details of each change are in `docs/theme/redesign/changes-tracker.md`.

| ID | Date | Decision | Owner's words | Effect in production |
|---|---|---|---|---|
| PD-001 | 2026-11-11 | All colours, branding included, come from the Traverse design system | "all colors branding should be according to traverse design system" | The admin's stored primary (`#2262e2`) and secondary (`#ec4899`) colours are no longer applied; the app uses the Traverse teal and surfaces. The values stay in the database. Admin › Branding shows the three colour settings disabled with "Colours come from the Traverse design system." App name, initials, logo and browser icon still apply |
| PD-002 | 2026-11-11 | Themes are Traverse Day and Night; Day is the default | "use the attached design system in .claude skills" | Every page changes colour at once; sizes and layout stay (D2-2: "use smaller one - keep the current"). A user's stored "dark" becomes "night" and "light" becomes "day" on the next load; printing uses Day |
| PD-003 | 2026-11-11 | Chart and unit-state colours stay as they were | "C - yes recommended" | Charts and state timelines keep their series colours; a chart changes colour only when the owner asks |
| PD-004 | 2026-11-11 | The icon rail lists every page, PLA and Downtime included | "B- recommnedation" | 12 pages that had no rail icon now have one |
| PD-006 | 2026-11-11 | The Revision choice reads "Approved only" / "Include drafts" | "approved with recommendations" (page 1, recommendation 1) | On Reports, the PLA pages and Downtime the second option no longer says "Provisional"; "Provisional" appears once on a screen, as a warning badge with its glyph. Same URL (`approved=0`) and same figures |
| PD-007 | 2026-11-11 | Every PLA overview KPI drills down to its rows | "approved with recommendations" (page 1, recommendation 2) | Plan target and Actual good output open the Accounting statement's per-day rows for the same units and dates ("Per day ↗"); the capacity ledger's Sustained capacity opens the Capacity gap rates ("Rates ↗") |
| PD-008 | 2026-11-11 | Explanations open from a "?" toggletip | "approved with recommendations" (page 1, recommendation 3) | Every ⓘ in the app becomes a thin-ring "?"; same texts, same keyboard and hover behaviour |
| PD-005 | 2026-11-11 | A raw colour fails the build | (follows PD-001; Traverse skill §13 rule 25) | `npm run build` runs the token gate first; a palette class, hex or colour literal outside the token file stops the image build |
