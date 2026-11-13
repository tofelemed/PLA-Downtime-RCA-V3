# Page-by-page SME notes for downtime screens

What each downtime screen answers, what it holds today (read in code on 12 Nov 2026), its drill paths and
the SME points to check in its redesign phase. Phase numbers: `docs/theme/redesign/page-order.md`.
Regions are from code, not screenshots: confirm on screen at 1440 before a proposal.
Paths are under `src/features/` unless stated.

## Shared by the five Downtime analysis pages (phases 13–17)

Shell: `downtime-analysis/downtime-page.tsx`. Header `components/downtime-header.tsx`. Tabs `analysis-navigation/analysis-page-nav.tsx` (shared with PLA). Filters `components/downtime-filters-bar.tsx`. Page registry `analysis-navigation/analysis-pages.ts` (`DOWNTIME_PAGES`).

- **Header:** "Downtime analysis · <page>", one Provisional / Approved status with "Summary, trend and breakdowns use the same N calculation runs · as of …" behind its ⓘ (bundle pages only), and "Export period summary" (money roles only; disabled with a reason: approved-only needed, or product / shift / crew filters set).
- **Filter scopes** (`model/page-settings.ts`):

| Scope | Pages | Filters offered |
|---|---|---|
| `period` | Overview, Causes › Downtime reasons / Assets, Trends | Units, mode, Products / Shifts / Crews, Schedule class, window, Period dates, Trend by, Micro-stops, Revision |
| `output` | Causes › Lost production | Units, mode, window, Period dates, Revision |
| `operational` | Stops & timeline | Units, mode, Schedule class (not on the timeline), window, Period dates |
| `reliability` | Reliability | Units, window, Period dates, Revision |

- Window presets 24 h / 7 d / 30 d / 90 d, rolling, kept in the URL as `window=30d`; default **30 days** (`model/downtime-filters.ts`). "Chosen dates" pick whole production days (`model/production-day-range.ts`).
- Mode selects ("Show", "Rank by", "Compare") live in the URL (`model/page-modes.ts`).
- Filters are hidden where they do not apply. A redesign keeps that rule: the band must not offer a filter the figures ignore.
- **SME points for the shared band:**
  - The micro-stop toggle says "Include micro-stops in the figures" but no threshold. Threshold is per unit and asset class in `oee_policy` (default 60 s). Ask the owner before adding the value; until then the `?` should say where it comes from.
  - Switching page keeps the filters (`analysisHref`). A filter that one page ignores must not silently apply on the next.
  - Schedule class "Not classified" is an option; keep it.

## 13. Downtime overview (`/downtime`)

**Question:** how much did we stop in this window, is it coded, and what is down right now?

Today (`pages/overview-page.tsx`):
- **Downtime summary** (`components/kpi-summary.tsx`): four headline tiles (Total downtime, Stops, Scheduled availability, Stop time coded), "More downtime figures" disclosure with the other eleven tiles, "Show controllable view" switch, coverage note ("Data covers X % …", "N periods … No approved plan covers this period"), the unclassified-time note, and the **Calendar basis** section when some units / days have no calculated period.
- **Current stops** (`event-hub/components/current-stops-panel.tsx`): live, **not windowed**, every open event of the chosen units; "Ongoing <elapsed>", "Since 19:05", reason, Open / Close stop / Code (writers).
- **Trend** (`components/trend-panel.tsx`): stacked bars per schedule class.

Drill paths today: tiles none; current stop card → event page; trend bars none. Owner rule "every KPI drills down" → each missing drill is an **ask** (adding a link adds a capability).

SME points:
- The headline four mix duration, count and two ratios. Each tile's basis lives behind its `?`; keep the definitions from `kpi-display.ts` word for word.
- Total downtime includes micro-stop time; the trend excludes micro-stops unless ticked. If both sit together, say so once.
- Current stops is live while the tiles are windowed: label it as now, not as part of the window.
- "Current stops" lists every open event (no physical-type filter in `currentStopsQuery`). Confirm on screen whether open slowdowns appear; if they do, the noun "stops" is wrong (glossary) → ask.
- Calendar-basis tiles stay in their own section with their badge, never merged into the headline.
- Stop time coded: the pilot targets (95 % shift end, 99 % daily approval) are in its `?`; keep them.

Likely drill targets for the asks (all exist today, no new API): Total downtime / Stops / class tiles → Stops & timeline with the same filters and class; Stop time coded → Event Hub "To code" for the same units and window; Scheduled availability → Stops & timeline (stops inside the schedule) plus the coverage note; Micro-stops → Stop records is not filtered by micro-stops today (gap: say so).

## 14. Stops & timeline (`/downtime/stops`)

**Question:** which stops make up the figures, and when did they happen?

Today (`pages/stops-page.tsx`):
- Show = **Stop records**: `event-hub/components/event-list-card.tsx` titled "Stop records"; downtime events, ongoing and ended, of the units, window and schedule class; all coding states.
- Show = **State timeline** (`components/state-timeline.tsx`): one row per unit, **stop events** clipped to the window, coloured by schedule class, "Not classified" hatched, ongoing stops drawn to the server's as-of; a bar opens the event page; paged.

SME points:
- "State timeline" draws stops, not unit states (running / starved / blocked / standby). The unit-state timeline from the state engine lives in master data (`master-data/reliability/unit-state/state-timeline.tsx`). Do not caption it as equipment states.
- The list shows events **overlapping** the window; the summary sums periods **starting** in it. State which, once.
- The list does not apply products, shifts, crews or micro-stops. If this page is reached from a tile filtered by them, the list must say what it does not carry.
- A window control that only selects must never be called "zoom" (design-system acceptance, Downtime).
- Ongoing rows: "Ongoing <elapsed>", never 0 or blank (`event-columns.tsx` `durationCell`).

## 15. Causes & Pareto (`/downtime/causes`)

**Question:** which reasons or assets cost the most?

Today (`pages/causes-page.tsx`, `hooks/use-causes-mode.ts`):
- Rank by = **Lost production** (default on computed plants): `components/lost-production-pareto.tsx`, availability loss lines by stop reason, quantity or value, cumulative share; values without an approved price stay empty, never 0. On a declared plant: the declared availability loss lines by reason (from the production loss events the OT system declares; stops add none); when the window holds none, "No declared availability loss in this window. On this declared plant stops carry no lost production; Downtime reasons shows stopped time and stop count." (corrected 2026-11-13, page 15 UI review).
- Rank by = **Downtime reasons** (default on declared plants, e.g. HDPE-TRAIN): `components/reason-pareto.tsx`, Duration / Frequency toggle; level 1 = root reason; a bar with child codes drills one level (breadcrumb); a leaf, a bar coded at the parent's level or **"Not coded"** opens `components/drill-events.tsx` "Stops · <reason>" with the bar's figure and a `?`: "Stops of the same units, window and schedule class coded in this reason. Frequency counts stop occurrences starting in the window; durations are allocated, so an overlapping stop shares its time with the other causes."
- Rank by = **Assets / bad actors** (`components/bad-actors.tsx`): the allocated asset breakdown (says so); "Start investigation" link per asset (RCA writers).

SME points:
- SME D14: lost good tonnes first; duration, count and value as alternatives. Keep that order on computed plants.
- "Not coded" bar stays, opens the uncoded stops; it gets no Start investigation link.
- The drill list carries units, window and schedule class only (`model/reason-drill.ts` `drillEventQuery`), not products / shifts / crews / micro-stops, while the Pareto applies them. The `?` must keep saying which filters the list carries.
- Pareto by duration excludes micro-stops by default; its total is not Total downtime.
- Assets: allocated time, not each asset's own outage time. Keep "allocated" in the wording. Asset rows have no drill to their stops on this page (the Reliability › Bad actors report has one) → ask.
- Value view is for money roles only; operators see quantities.

## 16. Trends & comparisons (`/downtime/trends`)

**Question:** is downtime rising or falling, and does a crew or the previous window differ?

Today (`pages/trends-page.tsx`):
- Compare = **Time trend**: stacked bars per site-local bucket (shift / day / week / month) and schedule class (`components/charts/trend-chart.tsx`).
- Compare = **Crew comparison** (`components/crew-comparison.tsx`).
- Compare = **Previous-period comparison** (`components/calendar-comparison.tsx`): previous window of the same length, side by side, no difference computed; each side states its own approval, so the header shows no single status.

SME points:
- **Gap shown as zero:** `trend-chart.tsx` draws a missing class value as 0 (`?? 0`). Absence is not health (design system §13.2; plan.md §13 item 7). Ask: draw nothing or hatch, with a note.
- Planned / unplanned / external / not classified stay separate series; the stack total is labelled as total downtime of the shown classes.
- Week buckets start on the plant week start (Saturday on Iranian plants).
- No trend bar drills today → ask.

## 17. Reliability (MTBF/MTTR) (`/downtime/reliability`)

**Question:** how often do units fail, and how long does it take to restore and to repair?

Today (`pages/reliability-page.tsx`, `components/reliability-card.tsx`): card "Reliability", failure definition behind the card ⓘ, coverage note, table by unit: Unit, **MTBF** (or "No failures in the window · exposure <duration>"), **Failures**, **Mean active repair time (MTTR)** (or the reason, e.g. "No repair evidence"), **Mean time to restore production**. No scope total (per unit only).

SME points:
- MTBF basis: unit run time ÷ confirmed functional failures starting in the window; repeat incidents once; unknown state time out of the exposure. Keep the definition one tap away.
- Never compute a plant MTBF by averaging unit rows. There is no scope total on purpose.
- MTTR is repair time from work-order evidence; restoration is the full outage. Never fill one with the other.
- Failure count and MTBF have no drill to the failures today. The closest list (unplanned stops of the unit) is not the failure list (needs failure severity or mode) → ask; never link it as "failures".
- "Data covers X % of the window" appears when state data is missing; keep it beside the table.

## 29–32. Event Hub (`/events`, `/events/:eventId`, form, RCA triggers)

**List (`event-hub/event-hub-page.tsx`).** Current stops strip (live, not windowed), quick stats "Downtime" (`components/quick-stats.tsx`: server downtime of the calculated periods starting in the window, with Provisional / Approved; partial text "Only calculated periods are counted."), declared "To code" stat on declared plants, filters (units, window 8 h / 24 h / 7 d / 30 d, ≥ 24 h on day-grain plants; ongoing / ended; search; More filters; **To code**; Reset; "Possible duplicate stops only", "Possible repeat stops only"), table (select, Start ↕, Duration ↕ "Ongoing <elapsed>", Unit · asset, Type with schedule class under it, Reason with inline **Code** for uncoded rows, state chips, Source). Bulk code, merge, split, close, retract for writers.

SME points (list):
- The quick-stat downtime is a **period** figure over a list of **events overlapping** the window; they can disagree. Keep its label and partial text.
- The noun is "event" for the list, "stop" only in downtime-only parts (glossary).
- An uncoded stop's Reason cell reads "—" plus the Uncoded chip and Code button; Downtime analysis and exports say "Not coded". Pick one word per screen; flag the mix to the owner.

**Event page (`event-hub/event-detail-page.tsx`).** Sections Summary, Details, Coding verification (Verify coding / Validate failure detail, "Verified by <name>"), Attributed losses ("Open the day's accounting statement"), Day accounting (production loss events), View accounting, investigation recommendation. Tabs: Values, History, Source conflicts (n), Evidence, Repair (stops), Duplicates & repeats (stops), Periods.

SME points (event page):
- Source-owned fields read "From MQTT" with "Override…"; never make them look editable.
- Coding, verification, investigation and accounting are four facts; never merge them into one status.
- Attributed loss comes from loss lines; on a declared plant a stop has none (cross-check only).
- "Source conflicts (n)" carries a count in a tab label (owner rule: plain tab labels) → design fix.

**Form.** End after start checked while typing; impacted-periods preview; impact basis stated; OEE component field (empty = the reason's default).

## Where downtime shows up outside the Downtime section

- **PLA › Loss breakdown › Loss events** (`pla-analytics/tabs/loss-events.tsx`): Duration "Ongoing" for open events, Reason "Not coded", "Lost quantity (attributed)", column header "RCA" (glossary says "Investigation" on screen) → wording fix to propose.
- **Dashboard** downtime card: two availabilities with scope captions; "Stops to code" count from the To-code query ("20+" past one page); controllable switch (DECISIONS 2026-10-19).
- **Reliability › Bad actors** (`/reliability/bad-actors`): asset row opens its unplanned stops in the Event Hub; periods no plan covers named apart.
- **Period page**: coding gate, verification counts, stops cross-check (declared).

## Persona check per page (on screen, CLAUDE.md rule)

| Page | Check as | What differs |
|---|---|---|
| Overview, Stops | omid, leila, reza, sara, farid, admin | Close stop / Code only for writers; export only for money roles (not omid) |
| Causes | omid, reza, farid | Value view and Start investigation (RCA writers); omid no value |
| Trends | reza, leila | Crew comparison content |
| Reliability | farid, leila, reza | Repair evidence columns |
| Event Hub list | omid, sara, reza | sara read-only ("Events: read-only for your role") |
| Event page | omid (code), shirin or reza (verify someone else's coding), farid (validate failure detail), sara (read-only) | Verify coding shows on coded, unverified stops; own coding is refused after the click ("Not recorded: you entered its current coding …", `event-verification-panel.tsx`), not disabled beforehand (owner rule "disabled buttons say why" → ask); admin bypasses independence, so never prove separation of duties with admin |
