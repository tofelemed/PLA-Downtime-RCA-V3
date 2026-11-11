# Page 0 — Shell (header and sidebar): what goes, what stays

Proposal, 2026-11-11. Nothing built. Sample: `sample.html` (open with `?theme=night`, `?rail=1`, `?brand=1`). Screenshots: `docs/theme/redesign/evidence/pages/00-shell/before/` and `…/after/`.

## What is there today (read from code and screenshots)

Code: `src/components/Layout.tsx`, `src/features/shell/*` (app-header, app-sidebar, sidebar-group, sidebar-link, sidebar-collapse-button, navigation-drawer, header-brand, brand-mark, theme-provider, theme-storage, theme-toggle, header-approvals, plant-timezone-readout, user-badge, use-brand-appearance, use-shell-mode), `src/features/plant-selector/*`, `src/features/notifications/notification-bell.tsx`, `src/features/auth/navigation-items.ts`.

### Regions and controls

| Region | Controls |
|---|---|
| Header (56 px, sticky) | Brand tile "TF" and app name "Traverse Forge" (link to Dashboard; name hidden on the rail and below 640 px) · plant selector "Marun › HDPE plant" (popover tree: organizations › plants › units) · time zone "Asia/Tehran · UTC+03:30" (hidden below 768 px) · theme switch (moon / sun) · Pending approvals icon with count "10" · notifications bell (popover: All / Unread, list) · user icon, "HDPE-TRAIN administrator", "Super administrator" (hidden below 1024 px), Read-only pill for read-only roles · Sign out |
| Sidebar (208 px expanded, 64 px rail, sticky) | 8 section headings (accordion: opening a page opens its section and closes the others; any heading opens or closes by hand) · menu items (labels when expanded, icons with a name-and-description tooltip on the rail) · "Pending approvals" item with count "10" · collapse / expand toggle at the bottom |
| Drawer (below 1024 px) | "Open navigation" button in the header · sheet titled "Menu" with a close button and the expanded menu |
| Content | skip link "Skip to content" · page area (padding 24 px) |

Menus by role (expanded, all sections open): admin 45 items, reza 39, farid 35, sara 34, leila 33, omid 20 (`before/roles/*.png`).

### Items hidden today

- On the rail, Production loss analysis shows 1 of its 9 items and Downtime analysis 1 of its 5 (the current page's, else the first): 12 pages have no rail icon.
- User name and roles: tooltip only below 1024 px. Time zone: gone below 768 px. Organization crumb "Marun": gone at 390 px, plant name cut to "HDP…".

### Repetitive text and doubled signals

- The pending-approvals count "10" shows twice with the sidebar expanded: header icon and sidebar item.
- The current page is marked twice: the selected item and a tint on its section heading.
- ~~Two focus indicators on menu links and header buttons.~~ Corrected on 11 Nov by measurement: one visible ring (the outline was transparent).

### Measured

- Sidebar on a 1440 × 640 screen: the menu list scrolls (2153 px of menu in a 535 px box), the toggle stays on screen, expanded and rail. **Owner rule already met.**
- No sideways scroll at 1440, 1000, 768 or 390 px.
- Branding is applied after the page loads: at 1000 and 390 px the brand tile and the selected period still showed the built-in navy when captured. The stored secondary colour (`#ec4899`) tints the header's bottom edge.
- On the rail, after a resize the menu stays scrolled down, so the current page's icon can be off screen.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Built-in blue and navy palette (light / dark) | Design-system tokens, day / night (skill `tokens.css`, copied byte-identical). Every page changes colour in the same step |
| 2 | Theme names "light" / "dark", switch label "Switch to dark theme" | "day" / "night", "Switch to night mode" / "Switch to day mode". A stored "dark" becomes "night" once, before the first frame |
| 3 | Blue tint on the selected item | `surface.selected` with `action.primary` text and the 3 px bar |
| 4 | Tint on the section heading while it is open | The selected item already shows the page. A closed heading that holds the current page keeps a cue (`action.primary` text) |
| 5 | Count "10" on the sidebar's Pending approvals item | Stays on the header icon only (warning tone); the item's accessible name keeps "10 pending" |
| 6, 7 | Stored brand colours: primary blue `#2262e2` (buttons, links, focus, brand tile, selected period) and secondary pink `#ec4899` (header edge) | Design-system tokens: `action.primary` teal, `border.subtle`. Owner D3, 11 Nov: "all colors branding should be according to traverse design system". The stored values stay in the database untouched |
| 10 | The shell's own focus ring (2 px box-shadow ring in the brand blue) | The design-system outline: 2 px, 3 px gap, `focus` token. Correction after measuring on 11 Nov: the old links showed one ring, not two (their outline was transparent) |

## What moves or appears

| # | Thing | From → to |
|---|---|---|
| 8 | 12 PLA and Downtime pages | Hidden on the rail → listed on the rail like every other item (it scrolls; the toggle stays pinned). Decision B |
| 6 | Brand tile colour | Raw stored hex in an inline style → `action.primary` with `action.on` initials. Logo image, initials and app name unchanged |
| 9 | Read-only pill (tone and word) | Warning badge with a lock glyph and the word |
| — | Navy-to-blue flash after load | Gone: no colour is applied after load any more |
| — | Rail scroll position | Brings the current page's icon into view when the rail opens (ruling) |

## What stays

Every menu item, section, order and name; who sees what (capability gates); the accordion behaviour; the rail / drawer breakpoints (1024 / 1280 px); all sizes (header 56 px, sidebar 208 / 64 px, item and heading spacing, root 16 px, system font) by decision D2-2; the plant selector and its tree; time zone readout; theme switch position and icons; approvals link; notifications popover; user name, role and Sign out; rail tooltips (name and description); skip link; sticky header; the pinned toggle and scrolling menu; the drawer and its "Menu" title.

## Build outline (after approval, test first)

1. `src/styles/traverse/tokens.css`: byte-identical copy; `.gitattributes` keeps it LF so `cmp` holds.
2. Forge-local Tailwind 3 bridge mirroring `shadcn-bridge.css`: every shadcn and app colour variable points at a Traverse token; opacity modifiers (`bg-warning/10`) keep working. Temporary alias file for old names (removed in the final sweep).
3. Themes: next-themes `attribute="data-theme"`, `themes={["day","night"]}`, `defaultTheme="day"`, no value map; blocking `public/theme-init.js` in `<head>` rewrites "dark" → "night", "light" → "day" once.
4. Branding: `use-brand-appearance` stops writing `--primary`, `--ring`, `--primary-foreground` and `--brand-secondary`; the browser icon still follows the stored favicon / logo. `brand-mark` draws the tile on tokens.
5. Shell components: changes 3 to 10 above, tokens only.
6. Gates: token lint (no palette classes, hex, `rgb()`, `hsl()` literals, `dark:` outside `src/components/ui`) in `prebuild`, contrast check of the token pairs.

Shared effect: steps 1–4 recolour every page at once (sizes unchanged). Chart colours and the unit-state palette stay as they are until decision C says otherwise.

Knock-on outside this page: Admin panel › Branding still offers "primary colour", "secondary colour" and the logo background opacity, which would no longer change anything. That page is in the later Administration pass; see the open question in the page 0 report.
