# Word changes — Traverse Forge redesign

One table per page phase. "Was" and "Now" are the exact on-screen or accessible text.

## Page 0 — Shell (11 Nov 2026)

| Where | Was | Now |
|---|---|---|
| Header › theme switch (accessible name and tooltip), in Day | Switch to dark theme | Switch to night mode |
| Header › theme switch (accessible name and tooltip), in Night | Switch to light theme | Switch to day mode |
| Sidebar › Pending approvals (visible text) | Pending approvals 10 | Pending approvals (the number shows once, on the header's approvals icon; the link's accessible name still reads "Pending approvals, 10 pending") |
| Header › user › read-only marker | READ-ONLY | 🔒 READ-ONLY (lock icon added; same word, warning tone) |
| Admin panel › Branding › ⓘ | Name, logo and colors shown in the header of every plant. Initials show when there is no logo (up to 4 letters; empty = the first letters of the name). The primary color is used by buttons, links and the logo frame; the header shows the frame at most 48 px. | Name, logo and browser icon shown in every plant. Initials show when there is no logo (up to 4 letters; empty = the first letters of the name). The header shows the logo frame at most 48 px. Colours come from the Traverse design system. |
| Admin panel › Branding › Primary color (hint) | Low contrast (n:1): text on this colour is hard to read; choose a darker or lighter shade. (only when low) | Colours come from the Traverse design system. (field disabled) |
| Admin panel › Branding › Secondary color (hint) | — | Colours come from the Traverse design system. (field disabled) |
| Admin panel › Branding › Frame background opacity (0–1) (hint) | — | Colours come from the Traverse design system. (field disabled) |

Not on screen: the stored theme preference (`proact.theme`) changes from `light` / `dark` to `day` / `night`; old values are rewritten once on the next load.

## Page 1 — PLA overview, with the shared PLA header, tabs, band and foot strip (11 Nov 2026)

| Where | Was | Now |
|---|---|---|
| PLA header (every PLA page) | Production loss analysis · Overview (one h1; likewise "· Accounting statement" …) | Eyebrow "PRODUCTION LOSS ANALYSIS", h1 "Overview" (likewise "Accounting statement" …); tab title unchanged |
| PLA overview header | Incomplete data: only calculated periods are counted (98 % of periods calculated). · Details | — (merged into the card note below) |
| Waterfall card | Totals are incomplete — 8 slices are left out because the figure is unknown: Capacity not applicable, No calculation run. | Totals are incomplete: 98 % of periods calculated; 8 slices left out (capacity not applicable, no calculation run). |
| Waterfall card title `?` (was "Details" in the header) | 42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 2026-11-11 13:25 | 42 calculation runs · OEE policy v2 · as of 11 Nov 13:25 |
| PLA band (every PLA page) | Visible labels: Site, Window, From, To, Ledger, Revision | Screen-reader names only (the same words) |
| PLA band › units | Units: All (button) | Search field showing "All units" / the unit's name / "2 units"; list filter, "No match" when nothing matches |
| Revision option (PLA, Reports, Downtime) | Provisional | Include drafts |
| PLA band far end (pages other than the overview) | Reports & exports (in the header) | Reports & exports ↗ |
| Overview tiles | — | Per day ↗ (Plan target, Actual good output); Rates ↗ (Sustained capacity, capacity ledger) |
| Waterfall tooltip (PLA overview and the plan dashboard) | range : -15.00 t | Quality loss: -15.00 t |
| PLA foot strip (new, every banded PLA page) | — | 12 Oct – 11 Nov 2026 · Next: Accounting statement → (the next tab's name) |
| Explanations (every ⓘ in the app) | ⓘ icon | "?" in a thin ring; same accessible name "About …" and the same texts |
