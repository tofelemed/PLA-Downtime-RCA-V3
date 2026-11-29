# 05 · Decisions needed before fixing

Fill the **Your answer** column: "OK" accepts the proposal; anything else replaces it. Answers go into `plans/DECISIONS.md` (task 0.1) and unblock the phases in [04_FIX_PLAN.md](04_FIX_PLAN.md).

| # | Phase | Question | Proposed decision | Your answer |
|---|---|---|---|---|
| 1 | P0 | How do we branch? | Commit and merge the current redesign work first; then one branch per phase (`fix/p1-time`, `fix/p2-usd`, …), each merged after review | |
| 2 | P0 | May I start `proact-postgres` and take a **read-only** baseline of HDPE-TRAIN 1–14 Nov figures to compare every phase against? | Yes — read-only export, no seeding | |
| 3 | P0 | A fix changes figures of days already approved. What happens? | Approved days stay unchanged; the app lists a restatement proposal per day with the delta; you approve restatements month by month | |
| 4 | P1 | Who owns the time zone? | The plant. Sites and calendars inherit it; a different zone is refused. Sites in other zones: later | |
| 5 | P1 | Who owns the production-day start? | The calendar version in force (dated). Removed from the loss-accounting policy and the site. The day start must equal a shift start | |
| 6 | P1 | Week start | Explicit plant setting, chosen at plant creation (Saturday pre-selected), editable later; the automatic Tehran rule is removed | |
| 7 | P1 | Weekend days and the month calendar for reports **and** month close | Both become editable plant settings, one value used everywhere. HDPE-TRAIN: weekend Thu + Fri; month calendar = its current setting (tell me if Persian or Gregorian months) | |
| 8 | P1 | Time handling (UTC) | Database and API in UTC (ISO 8601 with `Z`); every incoming time must carry an offset or is refused. Production day, shift, week and month are computed **only on the server** in the plant zone. The frontend shows times in the **plant** zone (never the browser's) and converts typed plant times to UTC with one helper. Server processes pinned to UTC | |
| 9 | P2 | Currency | USD only. All rates and costs entered in USD (anything else refused); FX rates, the currency switch and every IRR option removed | |
| 10 | P2 | Existing IRR values in approved history | Keep them in the database (approved records are immutable) but never show them; drop the FX table in the final clean-up | |
| 11 | P2 | CSV exports today have two currency/value column pairs | Single `currency` / `value` pair | |
| 12 | P3 | Besides PLA events and stops, will the gateway publish **tags** (throughput counter, unit run/stop state)? | If yes: one `measurement` message type (needed for automatic stop detection and measured actuals). If no: remove signals and state mapping from setup | |
| 13 | P3 | PI, external reports, CSV import, contract-v1 profiles, attribute mappings | Switched off in P3, deleted in P8 | |
| 14 | P3 | Gateway payload contract (you send the schemas; these fields are what our app needs) | Every message: `event_id` unique across sites · `event_revision` that increases on each correction · `unit_code` · times RFC 3339 with offset, end exclusive · Gregorian `production_date`. PLA: `shift_name` when per shift · product/grade code · planned / actual / shortfall with unit of measure · status. Stops: `equipment_code` optional · reason code · start/end (no end = ongoing) | |
| 15 | P3 | Will PLA messages carry the loss split by reason, or do users code reasons after arrival? | Accept both: reasons in the message prefill the coding; users can still edit (edits recorded as overrides) | |
| 16 | P4 | Shift or day PLA cadence | Per-unit setting with a start date; switchable both ways for days not yet approved; two-person approval. A message that does not fit the current cadence is **flagged** with a one-click "account this day per day" — never switched automatically | |
| 17 | P4 | On a day accounted per day, what do shift and crew reports show? | "Not available — accounted per day" (no invented shift figures) | |
| 18 | P4 | Day cadence for units on the computed (bottom-up) basis | Not allowed for now: day cadence only on the declared basis | |
| 19 | P5 | Plant totals double count when units feed each other | Each unit gets a "counts in plant total" flag (finishing units on); every plant total uses it. Full flow-based consolidation later | |
| 20 | P5 | Grade-change standard time: is it already removed from the plan? | Default "loss": standard transition time shows as a transition loss line. "Planned" only after the plan generator deducts planned grade changes | |
| 21 | P5 | Which product is running in a period? | From the MQTT message's product/grade; else from grade-change events; else from the plan; else the unit's default product | |
| 22 | P6 | Unused configuration objects (OEE codes, loss categories, failure code groups, never-applied rule kinds, never-read policy fields, unit capacity / ideal cycle time, product standard rate, v1 display-settings route, feature flags) | Delete, each with a reversible migration | |
| 23 | P6 | "Impact code" is really a cost per hour | Rename to "cost code"; cost per hour kept only in valuation rates | |
| 24 | P6 | Who approves changes to OEE / stop policy, RCA policy and coding gates? | Always a second person (as for loss accounting and valuation today) | |
| 25 | P6 | Coding-gate defaults once editable | Shift submit: warn below 95 %; day certification: warn below 99 %; each plant can switch to block | |
| 26 | P6 | Reminder timings (2 h / 8 h ongoing, 4 h / 24 h uncoded) | Per-plant setting instead of a server-wide value | |
| 27 | P3 | How long do we keep raw MQTT messages? | 400 days (covers the year plus month close and late corrections) | |
| 28 | — | Out of scope for now | Multi-language, unit-of-measure conversion catalogue, sites in different time zones, area level, onboarding templates, OPC UA / REST / file sources | |
| 29 | — | How do we execute and test? | One detailed plan per phase; a fresh sub-agent per task plus a reviewer; unit tests + typecheck per task; full-plant e2e only at the end after your go-ahead | |
| 30 | P5/P7 | Is the plant flow map (unit → unit routes, buffers) used at HDPE-TRAIN? | If not: flow fixes deferred and flow screens hidden; if yes: flow fixes in P7 | |

**Also needed from you:** the MQTT payload schemas (decision 14) — Phase 3 message mappers start when they arrive; everything else can start once the table is answered.
