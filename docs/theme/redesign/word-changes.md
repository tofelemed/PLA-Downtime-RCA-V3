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
