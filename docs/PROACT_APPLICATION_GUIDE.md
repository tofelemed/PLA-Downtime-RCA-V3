# Traverse Forge — Application Guide

What the application does, how each business process works, where the numbers come from, and how the system is built. It describes the v2 application on branch `fix/foundation` as of 8 December 2026: the foundation fix phases P0–P6 are in; paragraphs that describe Phase 7 or Phase 8 work still in its lane carry a "pending" marker.

**Name.** The product is called **Traverse Forge**. It was formerly called ProAct / Pro-Act. Code identifiers, packages, the database (`proact`) and service names still use the old name (owner decision, 14 Oct 2026).

Sources of truth behind this guide: `plans/README.md` (phase status), `plans/DECISIONS.md` (dated decisions), `plans/EXPERT_REVIEW.md` (SME findings and answers), `plans/SPEC_ANALYSIS.md`, and the foundation fix in `docs/foundation/` (domain rules `01_PLA_DA_PHILOSOPHY.md`, fault IDs and their status `02_CURRENT_STATE.md` §12, gateway contract `06_MQTT_PAYLOAD_CONTRACT.md`).

## 1. What Traverse Forge is

Traverse Forge is a **production loss accounting, downtime analytics and Root Cause Analysis (RCA)** platform for process plants. The pilot is the HDPE-TRAIN plant (Marun, Iran; units POLY1 → DRY1 → Extruder1 → BAG1; time zone Asia/Tehran; production day from 06:00 in two 12-hour shifts).

```mermaid
flowchart LR
    A[Plan<br/>calendars, rates, plan versions] --> B[Capture<br/>events from the MQTT gateway and operators]
    B --> C[Account<br/>periods, actuals, two ledgers, loss lines]
    C --> D[Reconcile and approve<br/>shift, day, month]
    D --> E[Analyse<br/>OEE, downtime, value]
    E --> F[Investigate and act<br/>RCA, actions, verification]
    F --> G[Learn<br/>knowledge base]
    G --> A
```

Per period (one shift, or one production day for a unit on day cadence), the server computes what was planned, what the unit could have made, what it made, and which losses explain the gap. People review and approve those results; reports, KPIs and RCA triggers read the approved results.

**Every business number is computed on the server.** The browser only displays results and never derives KPIs, money or losses.

### Who uses it

Users have a legacy role on their account and may hold **scope roles** on a plant or unit. A legacy role maps to a scope role (D06): TenantAdmin and Manager → `manager_approver`, Analyst and Engineer → `production_engineer`, Operator → `operator`.

| Role | Typical job |
|---|---|
| SuperAdmin, OrgAdmin | Everything; hold every scope role |
| TenantAdmin / `manager_approver` | Plant management: approve periods, certify days, close months (quantities), approve RCA closure |
| `production_accountant` | Prepare reconciliations, bridge lines, change proposals |
| `production_engineer` | Plans, profiles, loss review, RCA investigation |
| `reliability_engineer` | Reliability data, RCA |
| `quality_approver` | Decide product dispositions (off-grade, scrap, rework) |
| `finance_maintainer` / `finance_approver` | Author / approve valuation policies and valuation rates; sign off and lock the month |
| `integration_admin` | Gateway connections, code aliases, quarantine |
| `master_data_admin` | Code libraries, units, assets, products |
| `operator` | Log and code events |
| `viewer` | Read only |

**Separation of duties:** nobody approves their own work. Authors of loss lines, the submitter and the revise initiator cannot approve a period, and the author of a plant-rule draft cannot approve it (§6.1). This also applies to users with two roles. A **SuperAdmin** is the exception: it may set up and approve alone, and the record shows it as a SuperAdmin self-approval (owner, 30 Nov 2026).

## 2. Core concepts

### 2.1 Plant hierarchy

```
Organization (company)
 └─ Plant (= tenant; time zone, month calendar, digits, week start, weekend days)
     └─ Unit (production unit, e.g. Extruder1; profiles, rates, PLA cadence, calendar)
         └─ Asset (equipment; criticality, standby, failure data)
```

The header has a plant selector (organization → plant → unit). The frontend resolves the plant as `plantSelection?.tenant?.id || session?.tenant?.id`. Changing plant clears the query cache.

### 2.2 Security and scope

Scope comes from the caller's identity, never from a query parameter.

- **Global guards** run on every route: throttling → `JwtAuthGuard` → `RolesGuard` → `ScopeGuard` → `WriteAccessGuard` → tenant binding. A route is protected unless marked `@Public()` and listed in the route-guard allowlist test.
- **Public routes:** login, token refresh, logout, token validation, health and the app root. There is **no public self-registration**: `POST /auth/register` needs an admin role, a caller cannot grant a role above its own, and it is public only when `AUTH_ALLOW_PUBLIC_REGISTRATION=true` (local dev and e2e). The first SuperAdmin of an empty database comes from `npm run db:bootstrap-admin`.
- **Request context:** the server builds a `RequestContext` (tenant, units, roles) from the token and the user's scopes. v2 queries start from `scopedQuery()`, so they only see the caller's plant and units.
- **Row-level security:** Postgres policies `tenant_isolation` on every tenant table. Each request runs as `proact_rls_user` bound to its tenant, so a query bug cannot read another plant's rows.
- **Tokens and channels:** 15-minute access token; 7-day refresh token, single-use and rotated, with reuse detection. The Socket.IO channel needs a JWT and sends to tenant and unit rooms only. Upload downloads need a token.
- **Audit:** a global interceptor logs every mutating request. Audit records are kept 30 days.

### 2.3 Plant settings (`/settings`)

Every setting has one owner (decisions 4–8). The server computes production days, weeks and months in the plant zone; the browser reads them from the plant clock (`GET /v2/plant-clock`) and never derives them.

| Setting | Values | Notes |
|---|---|---|
| Time zone | IANA zone, e.g. Asia/Tehran | The plant owns it. Sites and calendar versions follow it; another zone is refused (422 `TIMEZONE_NOT_PLANT_ZONE`). Locked once the plant has data (409 `TIMEZONE_LOCKED`). |
| Week start | Any weekday | Required when the plant is created (the form pre-selects Saturday); editable. There is no default and no rule from the time zone or the calendar. |
| Weekend days | Any set of weekdays, at least one working day | Required when the plant is created (the form pre-selects Thursday and Friday); editable. Month-close deadlines count working days past them. |
| Month calendar | Gregorian / Persian (Jalali) | One month for reports and month close. A change is refused while a month close of the plant is not locked (409 `MONTH_CLOSE_OPEN`). |
| Digits | Latin / Persian | Every displayed number follows it; the percent sign stays `%` |
| Loss accounting | Loss basis (computed / declared), target (Traverse Forge plan / OT planned figure), accounting product, stops cross-check, identity tolerance | A versioned plant rule that needs approval (see below). Default: computed basis |
| PLA cadence | Per unit: shift or day, from a date | Card on Plant settings (see below) |
| Plant rules | Month close, reconciliation deadlines, coverage gate, reconciliation tolerance, coding gates, bridge limits, OEE core rules, reminder timings | Section "Plant rules"; every change is a draft that a second person approves (§6.1) |

The production day starts at the day start of the calendar version in force (§3.1). There is no date, time or number format setting: formats are fixed.

**Loss accounting policy (Admin → Plant settings).** It sets the loss basis, the target, the accounting product, the stops cross-check and the identity tolerance. It is drafted by `integration_admin`, `production_accountant` or a tenant admin, and approved by a `production_accountant` or `manager_approver` who is not the drafter (a SuperAdmin may approve alone, recorded). It takes effect at approval, or from a past commissioning date when a reason is given. A future start date is not supported. If an approved period lies on or after the effective date, the approval is refused (`EFFECTIVE_DATE_TOO_EARLY`). The policy holds no grain, day start or accounting unit (Phase 4): a unit is accounted on the **declared** basis on a date when the version in force says declared **and** the unit has a PLA cadence row on that date; every other unit stays on computed shift accounting. The **accounting product** is the product the declared figures are booked to when the unit runs several products and no plan covers the period (the period's slice then shows the source "profile default"). Stored versions 1–3 may still name a grain, a day start or an accounting unit; they are read only for runs calculated before Phase 4. The loss basis is explained in §5.7.

**PLA cadence (per unit).** Each unit that receives declared figures has a dated cadence: **shift** (one period per shift instance) or **day** (one period per production day: the union of that day's shifts, gaps between shifts unscheduled). A request names the unit, the start date, an optional end date and a reason; a second person approves it (`unit_period_grains`, decision 16). Approving it retires the unit's unapproved periods from that date and builds the new ones in the same transaction; a day already approved refuses it (`CADENCE_DAY_APPROVED`). The switch works both ways, and calendars are never rewritten. Day cadence applies only on the declared basis (decision 18). Mode labels are per unit, never plant-wide; shift and crew views on a day accounted per day show "This day was recorded as one daily total, so there are no separate shift or crew figures. Open the day to see its totals."

A large backdated cadence approval runs as a worker job and answers 202.

A change applies on every screen at once. Server buckets, API values, CSV exports and identifiers stay ISO, Gregorian, UTC and Latin. Which hours are worked, holidays and exclusions belong to the shift calendar.

**Money is USD only** (decision 9). Rates, costs, claims and values are stored and shown in USD; there are no exchange rates and no currency switch. IRR values stored before Phase 2 were deleted (lab environment, follow-up F3).

### 2.4 Master data and code libraries

| Library | Purpose |
|---|---|
| Units, assets, products | Hierarchy and what each unit makes (`/master-data`) |
| Reason codes | Why a stop happened: a tree; operators pick a leaf with a searchable picker |
| Cost codes | A cost per hour for valuation (renamed from "impact code", decision 23). The OEE component of a stop comes from its reason code's default; OEE codes, loss categories and failure code groups were deleted (Phase 6) |
| Failure dictionary | ISO 14224-style fields: equipment class, maintainable item, failure mode, mechanism, cause, detection |
| RCA causes, templates, verification checklists | RCA taxonomy and starting structures |

Codes are versioned and tenant-wide (`/codes-admin`). A retired code keeps its name and shows "(retired)". Default code mappings and declarative rules (for example `coding_default` on event create) are built and test-run against past data, then activated by a second person, with version diff and rollback.

## 3. Planning

### 3.1 Calendars and shifts

A calendar version defines the production-day start, shifts (including across midnight), holidays, working intervals and exclusions, always in the plant's zone. **The version in force owns the day start** (decision 5): it must equal a shift start, a start inside a spring-forward gap is refused (`DAY_START_IN_DST_GAP`), and a unit override or another site's calendar must keep the day start of the plant's published site calendar (422 `NO_PUBLISHED_CALENDAR` before one exists). A preview shows DST warnings. Publishing makes the version immutable and materialises shift instances (90 days ahead). A republish with new shift times rebuilds the unapproved periods it changes; a day start moved earlier shortens the day before it. Crews are attached to shifts.

A unit calendar override can be ended; the site calendar then applies again. Crew rotations can be edited before they start, ended and deleted; overlapping rotations are refused.

### 3.2 Production profiles and rates

A profile holds effective-dated rates per unit and product:
- **sustained (capacity) rate:** the approved sustainable capability, used by the capacity ledger.
- **planning rate:** used by the plan ledger.
- **valuation rates:** price per unit, in USD.

Every quantity carries its unit of measure; units are compared case-insensitively and a mismatch is flagged, never converted or defaulted to `t`. Rates are approved, superseded at a boundary and retired. A superseding profile version keeps the rates in force, also the predecessor's approved rate changes that start later within its validity. Approved versions cannot overlap. Budget, forecast and MPC imports arrive as corrections. A back-dated rate or calendar change recomputes open periods and raises a change proposal for approved ones.

### 3.3 Plans, versions and periods

- A plan belongs to a **scenario**; one scenario is the accounting baseline.
- A plan has **versions** with sequential product slices (campaigns). Whether a unit may run concurrent products comes from its profiles (Phase 6), not from a deployment flag.
- Plans of a single-stream unit may not overlap: two approved baseline plans for one unit in the same window are refused, whatever their products (P02).
- Period generation splits the target exactly over shift instances × approved rates. The remainder lands on the last eligible period. A plan with no eligible time is refused (422 `NO_ELIGIBLE_TIME`).
- Approval is server-gated. Superseded periods are frozen.
- There is no default rate anywhere; a missing profile is reported as `no_profile`. The default product comes from any approved profile mode of the unit.

The planning screens are at `/planning` (plans, profiles, calendars).

## 4. Events

### 4.1 The event model

Every stop, slowdown, quality loss, grade transition, output record and advisory is a **production event** on a unit (optionally an asset).

- Times are UTC `timestamptz`, **half-open** `[start, end)`. An open event has no end; the server reports its elapsed time.
- `durationSeconds` is derived by the database, in seconds. There are no other duration units.
- Future start or end times are refused (422 `IN_FUTURE`, allowing 120 s clock skew).

### 4.2 Classification axes

Each event is classified on independent axes:

| Axis | Values |
|---|---|
| Physical type | downtime, slowdown, quality_loss, production_output, advisory, grade_transition |
| Schedule class | planned, unplanned, external, unknown |
| OEE component | availability, performance, quality, idle, none |
| Impact mode | full_stop, fractional, measured, none |

Only a `full_stop` counts as stopped time. A `fractional` stop is a rate loss and is also reported as **equivalent downtime**. `none` is an equipment event without production loss (for example a standby took over).

States are separate too: physical state (open, closed, superseded, retracted), coding state (uncoded, coded, reviewed) and RCA state (none, required, linked, completed). An event can carry an origin unit / asset (for starved or blocked stops), a planned end (maintenance overrun) and failure severity.

### 4.2a Production loss event

A **production loss event** (physical type `production_loss`) is the plant's own statement of one shift's or one day's loss on a unit. It carries the figures OT declared: planned, actual and shortfall (planned − actual), the unit of measure, the measurement quality, OT's status, the OT plan it was measured against (source, id, revision, approved) and the PI source of the actual. Its quantity is the shortfall.

- There is one per unit per shift or per day, as the unit's PLA cadence says. It is matched to its period by unit, production date and, on shift cadence, shift name, never by its window (§5.7). It is always closed.
- It comes from the gateway's `pla_declared` message (§9) or is created by hand by an event writer. A message may carry a reason split; it prefills the coding (decision 15).
- In the Event Hub it is coded with one reason, marked "investigation pending", or has its reason share divided across several reasons by percent or by **tonnes** (the parts must add up to the shortfall). That is coding. The Event Hub operations Close stop, Split (cutting an event in time) and Merge are not available for this kind of event.
- **Review items** are raised automatically: `declared_identity_mismatch` (planned − actual differs from the shortfall by more than the plant tolerance), the cadence flags `declared_grain_mismatch`, `declared_unknown_shift` and `declared_date_window_mismatch` (§5.7), and `duplicate_declared_loss` (a second event for the same period, raised on both events). They are checked again whenever OT revises the event or a user changes it. An engineer can dismiss them; a revision from OT clears the identity one.

### 4.3 Sources, source layer and user layer

Events come from the **MQTT gateway**, the only OT source (owner, 29 Nov 2026), or from manual entry. Each event keeps two layers:
- the **source layer:** facts as the source sent them, with every revision;
- the **user layer:** coding and corrections by people.

The effective value is the source overlaid by the current coding. A higher gateway revision keeps people's work. It may replace coding the gateway itself set (reason, reason split, schedule class) only while no person has coded, recoded, split or verified the event (N1); otherwise a different source reason raises the review item `source_reason_changed` and the person's coding stays. When the source changes a field that a user overrode, a review item is raised and the override stays. Events are retracted, never hard-deleted.

**Code mapping.** Gateway codes resolve by exact match: unit code → unit, equipment → asset code, reason → leaf reason code, shift → calendar shift name, product or grade → product code. Where the gateway's code differs, the connection's alias table maps it (Connectivity → Code aliases). An unknown reason leaves the event uncoded with a review item; an unknown unit quarantines the message until the unit is bound and the message replayed.

PI event frames, external reports, CSV import and the contract-v1 MQTT profiles were switched off in Phase 3 and deleted in Phase 8, together with the `LEGACY_INTAKE_ENABLED` flag.

### 4.4 Event Hub (`/events`)

Server filters with keyset paging and a virtualised list; current stops with elapsed time; a detail page with source vs effective values, revisions, review items and impacted periods. Operations: create, edit (end or duration), **split, merge, bulk code** (preview, then a job) and **close** ("Code and close"). Quick filters include "To code", "Possible duplicate stops" and repeat stops within 2 minutes. Edits use optimistic concurrency: a conflict (412) shows a review and keeps the draft.

## 5. Loss accounting

This answers **"We planned 10,000 t and made 8,700 t — where did the 1,300 t go?"** The engine runs on the server with exact decimals.

### 5.1 Production periods and actuals

A production period is one shift instance of one unit, or one production day of a unit on day cadence (§2.3). A cadence switch or a calendar republish **retires** the unapproved periods it replaces (`retired_at`) and builds new ones; retired periods are hidden from every view and never deleted. A period's exclusion follows the calendar: removing a wrong holiday recomputes the unapproved period and proposes a change for an approved one (T04).

Actuals are computed per period from the unit's source (`source_authority`): one source per unit, MQTT by default for a new plant; `manual` is an explicit override that produces its own candidate; there is no stale-source rule (Phase 3). Output from several sources counts once, by the unit's authority. Signal samples are read in keyset pages with no sample cap, and each computed period stores its signal summaries, so a recompute after the 90-day sample window gives the same actuals. A sample that arrives late recomputes the period inside the source authority's late-data window (default 45 days); an approved period gets a change proposal. An output record that spans periods is split by counter readings, then rate integration, then running-time proration (stops excluded); the method is shown. Missing data stays null, never zero. Adjustments need an independent approver.

**Running product** (decision 21): the message's product or grade, else grade-transition events, else the plan, else the unit's default product. A grade transition splits the period's product slices at its start, also when it is entered after the periods exist; evidence of another product is flagged, never dropped.

Retired units get no new shifts or periods.

Stored source-authority versions may still name a PI or external-report source; those sources receive no new input, and new versions cannot choose them.

**Product dispositions** keep first-pass good, wide-spec, downgrade, transition off-grade, scrap and rework apart. Accepted rework is not good output. Dispositions are decided by `quality_approver`.

### 5.2 Calculation runs

Each recalculation creates an immutable **calculation run** with an input fingerprint and content hash. A run is created only when the inputs change. If validation fails, the previous run stays current. Recalculation is a background job (202).

### 5.3 The two ledgers

| Ledger | Baseline | Question it answers |
|---|---|---|
| **Plan ledger** | The plan target, priced at the planned rate of each plan interval | Why did we miss the plan? |
| **Capacity ledger** | Approved sustained rate over scheduled time | How much could the unit have made, and what took it away? |

The two ledgers are two views of one event and are never added together. Each is segmented at schedule, stop and rate boundaries.

- Losses stay gross. Recovery above the planned rate is a separate **gain** line.
- Residuals are signed and never clamped. Overproduction, over-accounted and conflict cases are flagged.
- Loss without a cause stays **unaccounted** (plan ledger) or **unexplained** (capacity ledger). It is not reported as slow running unless a rate measurement supports it.
- Stops inside the schedule, planned or external, reduce availability. Only time outside the approved schedule is excluded.
- Overlapping causes are allocated once by a policy rule (`first_out` default, or equal share).
- Grade changes follow demand, so the plan carries no grade-change time (decision 20): every grade change is **transition loss against the plan**, split by the approved transition standard into "within standard" and "over standard" (`transitionAllowanceInPlan = loss`, the default; HDPE-TRAIN since 8 Dec 2026). A plant whose approved OEE policy still says `planned` keeps the old rule: only the overrun is a loss.
- A stop coded idle (no demand) books as plan time excluded ("Idle — no demand"), not as an equipment loss; a stop coded performance books as performance (D03).
- First-out ranks overlapping causes by the start of their occurrence, so a split stop keeps its allocation (D01); overlapping derates are capped at capacity (D07); the derate component applies the same way in ledgers and KPIs (D06).
- Planned-stop overrun, unknown state time and starvation follow one rule in ledgers and KPIs (D04, D08, D09).
- Plant totals add only the units flagged **counts in plant total** (an effective-dated setting a second person approves); site loss ignores `alternate` routes (F01, F02).
- A claim larger than the measurements support is flagged `claim_exceeds_component`. The run still completes, but approval is blocked until it is fixed.

**Starved by upstream (derived).** A stop of an upstream unit on the flow map starves the unit it feeds once the route's buffer cover is used up (no buffer: from the first second). The cover is drawn down over back-to-back stops and refills at the route's refill rate; a recorded buffer level resets it (F05). Parallel feeders starve the unit by their feed share, and an upstream slowdown starves it by the same fraction (F04). The starvation is charged to the upstream stop as its cause, first-out across upstream stops, and counted once in plant totals (decision 30, F6). A route or buffer change recalculates every unit downstream (F03); stream time without a recorded run is flagged `stream_time_without_run`, capacity unchanged (F09). The DRY1 → Extruder1 route has no buffer until the silo level tag and capacity arrive. Blocked downstream is not built (OD1).

### 5.4 Loss lines

Each run produces **loss line candidates** with kind (exclusion, availability, performance, quality, bridge, unaccounted), quantity, reason, evidence and a deterministic key. The reconciliation editor accepts, adjusts, replaces or rejects them and adds manual lines (§6). A candidate nobody decided reads "Proposed" and counts as calculated; once its revision is approved it reads "Approved as calculated", because the approval settled it (the stored decision state stays "proposed", so approved content and its hash never move).

### 5.5 Valuation

Valuation runs inside the calculation run from a frozen, hashed context:
- the approved `valuation_basis` policy (version 4: USD only). Its default view is the plant's choice; new plants get a draft whose default is economic impact. Contribution margin, standard cost, operational cost and economic impact (scrap, downgrade, rework) are separate views, never summed;
- approved valuation rates, in USD (the database refuses another currency).

Every valued loss is in **USD**; there are no exchange rates (decision 9, Phase 2). A missing price gives an unvalued quantity, never zero ("Not valued (<reason>)"). Nothing is valued before finance approves the policy. Demand-constrained lost sales are supported; idle time with no demand carries no value. Approved history is read in USD only. Finance screens are at `/finance`.

Phase 8 dropped the frozen FX fields (`fxRateIds`, `fxMissingLines`, `native`, `fxProvisional`) from the responses (D-P2-2); the reviewed content stored with older approvals keeps its FX keys, so its hash never moves (D-P8-6).

### 5.6 Loss accounting statement

Wherever a period's figures are shown, the accounting reads as one ten-row **statement** (owner requirement, 27 Oct 2026). Every figure is a server sum of the period's reconciled revision; the browser only renders it. Example (a declared day):

| Accounting result | t |
|---|---|
| Planned production | 240 |
| Actual good production | 208 |
| Production shortfall | 32 |
| Equipment downtime loss (availability) | 23 |
| Reduced throughput loss (performance) | 11 |
| Quality loss | 6 |
| Gross attributed loss | 40 |
| Verified recovery | −8 |
| Net accounted loss | 32 |
| Unaccounted loss | 0 |

Identities:
- **Gross attributed loss** = Σ the loss kinds (availability + performance + quality, plus transition loss within and over standard, idle with no demand and loss classified as Unaccounted when there is any; each of those rows shows only when it is not zero).
- **Net accounted loss** = Gross attributed − Verified recovery.
- **Unaccounted loss** = Shortfall − Net accounted (− the tolerance adjustment, when one was booked at submission). It is the same figure as the reconciliation residual of the period (§6).

The recovery row reads **"Recovery (unverified)"** until a supervisor verifies the event's coding (Verify coding); the figures do not change, only the label. The statement carries a Provisional or Approved marker (the approved revision when one exists).

Where it is shown:
- the **period page**, above the loss lines (the Checks row and the stops cross-check line stay under it; in a declared period the Checks row also shows "Recovery −8.000 t", the recovery the reconciliation took off);
- the **day panel** (Review & close / day certification) for the whole day;
- the production-loss **event page**, card "Day accounting", with a link to the period;
- the PLA page **Accounting statement** (`/pla-analytics/statement`): the statement of the selected units and window on top, then one row per day (per shift on shift grain) that expands to the full statement and links to the period page; CSV export (approved only).

**View accounting from the event:** every event page (production losses and stops) has a "View accounting" button that opens `/pla-analytics/statement` on the event's period, with that row expanded and a link back to the event. It is disabled with "No accounting period covers this event yet" when no period covers the event. The Event Hub list row, the "Attributed losses" card ("Open the day's accounting statement") and the toast after saving a reason offer the same link.

### 5.7 Declared basis (OT production loss event)

A plant can account its loss **top-down from what OT declares** instead of working it up from stops. This is a plant setting (§2.3); the computed model described above stays the default. Under the declared basis:

- It applies **per unit**: a unit is declared on a date when the loss-accounting version in force says declared and the unit has a PLA cadence row on that date (§2.3); the plant's other units keep the computed model (their stops still produce loss lines). Each period shows the basis its own calculation used (`calculation_runs.loss_basis`), so periods calculated per shift before a switch keep their shift names and computed wording.
- **Target** is OT's planned figure (or the Traverse Forge plan, as the policy says), **actual** is OT's actual, and **gap = target − actual**. With the Traverse Forge plan as target, a day period carries the sum of that day's plan leaves for its product (P06).
- **Matching:** a production loss event matches the period of its unit and production date (and shift name on shift cadence), never by its window. A day figure for a unit on shift cadence, or the reverse, raises `declared_grain_mismatch`; an unknown shift name raises `declared_unknown_shift`; an OT window that differs from the plant's production day (for example 00:00–24:00 against a 06:00 day) raises `declared_date_window_mismatch`. The review action **Account this day per day** drafts a day-cadence request for that day, which a second person approves; the cadence never switches by itself (decision 16).
- **Loss lines** are the shortfall times each reason's share, with basis "Declared". The kind is the OEE component of the reason code version in force at the event's start (D02); a reason without one books as "Unaccounted classified". The part not yet coded stays **Unaccounted**; a partial reason split from the gateway (shares below 1) leaves its remainder uncoded.
- **Recovery shares:** a split entry can be marked "Recovery" (any reason code). Loss shares − recovery shares must equal the shortfall (percent mode: loss percents − recovery percents = 100). Each recovery share books as a `gain` line, so the statement shows Gross attributed = Σ loss shares, Verified recovery = Σ recovery shares and Net = the shortfall; the reconciliation takes the recovery off the attributed loss, so a split such as 23 + 11 + 6 − 8 on a 32 t shortfall leaves no residual and is not over-accounted.
- **Stops produce no loss lines.** The **stops cross-check** (stop time times the planned rate) is shown beside the shortfall as a figure to compare. It never becomes a line.
- **OEE from meter readings** (owner, 8 Dec 2026). A declared unit with measurement readings shows operational OEE labelled "from meter readings"; its losses stay declared. A declared unit without readings has no OEE figure (null with its reason). The Capacity gap view and the capacity columns stay out ("Not available: this plant accounts declared losses"), and reconciled PLA OEE reads "Not available".
- If OT's actual is missing, the measured good production is used and the period is flagged "OT actual missing — measured good used".
- Flags shown on the period: "OT has not sent this day's production loss"; "Planned − actual ≠ shortfall (review)"; "Capacity figures not available (declared basis)"; "Two production loss events cover this period"; "Several product slices — the declared figure is booked to the first".
- **Two events for one period:** the figures come from one of them, chosen the same way every time (earliest start, then the one recorded first, then the lowest id); the period names it in the data flag `declared_loss_chosen:<event id>`, and submission is refused (`DECLARED_DUPLICATE`) until the duplicate is retracted or corrected.
- A declared shortfall cannot be negative: such an event is refused (422 `VALIDATION_FAILED`; a feed message with one is quarantined).

## 6. Reconciliation and approval

### 6.1 Period workflow

```
draft ──submit──► in_review ──approve──► approved ──revise / change proposal──► new draft revision
                     └──reject (reason, failed lines, new due time)──► draft
```

Whatever the loss basis, **submitting is refused with `NO_COMPUTABLE_SLICE`** when the period's validated calculation produced no computable slice (fix the period setup, see its warnings, and recompute), and **certifying a day is refused with `DAY_NOT_READY`** (pending reason `NO_COMPUTABLE_SLICE`) when an approved period of the day has no active slice or its run has no plan-ledger total. A recompute re-resolves the product slices of a period that has none (for instance one reopened with `revise`), so it runs on the current setup, such as a newly approved `accountingProductId`. An open review item on an evidence event refuses the submission with `OPEN_REVIEW_ITEMS`, except a "Source now reports a different reason" item (`source_reason_changed`): it is advisory, the operator's code stays the record, and it never blocks submission.

Under the declared basis the submit step has its own checks: it is refused with `DECLARED_LOSS_MISSING` when OT has not sent the day's production loss, with `DECLARED_DUPLICATE` while two production loss events declare the period, and with `DECLARED_IDENTITY_MISMATCH` until an OT revision or a tolerance line clears the difference. The coding gate counts production loss events (`LOSS_EVENT_UNCODED`, measured as the coded share of the shortfall, with the same warn or block modes). `ACTUALS_INCOMPLETE` does not apply. **Approval is refused with `DECLARED_NOT_CONFIRMED` until OT's status is `CONFIRMED` or `CORRECTED`** (a manual event with no status counts as confirmed). **Day certification** follows the basis of the day's calculations: when a period of the day was calculated declared, the day's coding gate counts the production loss events of the day (coded share of their shortfall, with their real verification counts) instead of the stops; and an empty period is never certifiable (see above). Month close is unchanged by the declared basis.

Each period has numbered **accounting revisions**. At most one is open (draft or in review); a draft can also be cancelled. An in-review revision whose inputs changed is marked **stale**.

- The period page (`/plans/:planId/periods/:periodId`) shows the plan and capacity ledgers, actuals provenance and the loss-line editor. Saves are atomic, with If-Match; a newer run shows a diff to rebase on.
- Manual lines need a reason and evidence of the right type (event, work order, rate or totaliser evidence, lot disposition, inventory movement). A bridge line is only for `production_accountant`, needs a category (inventory, timing, measurement) and cannot be negative. One event's allocations never exceed its loss.
- Tolerance is a plant rule; the default is zero.
- Approval writes an approval snapshot and content hash. Approved revisions are immutable.
- **Reconciliation deadlines** (a plant rule; pilot values): submit within 12 h and approve within 24 h after the production day ends; escalate at 48 h to production accounting and 72 h to plant management (in-app notifications). "Waiting for data" holds (lab, source, other) pause the clocks. The third rejection of a period escalates.
- **My queue** (`/my-queue`) lists each user's due and overdue work.

**Plant rules and two-person sign-off** (decisions 24–26, Phase 6). Month close (close days, materiality), reconciliation deadlines, the coverage gate, reconciliation tolerance (modes, gates, bridge limits), coding gates (warn below 95 % on shift submission and below 99 % on day certification by default; each plant can switch to block), OEE core rules (overlap rule, planned stops reduce availability, derate component, transition allowance, micro-stops), the RCA trigger policy and reminder timings are versioned plant rules (Plant settings → Plant rules). Each change is a draft that a second person approves; the author approving it gets 403 `SEPARATION_OF_DUTIES`, except a SuperAdmin, who may approve alone and is recorded as a SuperAdmin self-approval (N3 revised). A new plant gets drafts, never approved defaults. Reads never seed a rule and never fall back to a code default: a rule with no approved version answers 422 `POLICY_NOT_APPROVED`, and readiness shows the missing sign-off (N4).

### 6.2 Day certification

A `manager_approver` who did not submit any of its shifts certifies each **production day** of a unit. Certification rolls up the approved shift revisions; each quantity stays on its shift. Revising a shift reopens the day.

### 6.3 Month close (`/month-close`)

One close per plant and financial month: **open → quantities closed → finance signed off → locked**.
- Plant management (`manager_approver`) closes quantities, by working day 3 (a plant rule).
- Finance (`finance_approver`) signs off and locks, by working day 5 (a plant rule). It is never the same person.
- Working days come from the site calendar's holidays and the plant's weekend days; a month close keeps the weekend it was created under. Months follow the plant's month calendar, the same months as reports (Persian plants use Solar Hijri months). The current month is the month of the current production day.
- Prerequisites: every period approved, every production day certified, no open change proposal.
- A locked month refuses direct revision (409 `MONTH_LOCKED`).

### 6.4 Change proposals and restatement

Late data, a back-dated rate or a correction to an approved period creates a **change proposal**. It can also be raised by hand for a closing or locked month by production accounting or plant management, with reason and evidence; the proposer never decides it. An accepted proposal produces a new revision. The restatement view shows old vs new totals. The operational date stays the period date; finance sets the financial posting date and treatment.

Per-source status mappings were part of the external-report path and were deleted with it in Phase 8; OT's status on a production loss event decides release (`CONFIRMED` and `CORRECTED` confirm).

## 7. KPIs

KPIs are computed inside the calculation run and stored in `kpi_results` with explicit numerator and denominator. A missing value is null with a reason and is shown as "Not available: <reason>". Multi-period values sum the stored terms, so A × P × Q = OEE across periods.

### 7.1 OEE

| View | Definition | Label |
|---|---|---|
| **Operational OEE** (ISO 22400-style) | A, P, Q with ideal-time weighting; good at the sustained rate as time ÷ scheduled time | Shown with its policy label and denominator |
| **Reconciled PLA OEE** | Capacity-ledger good ÷ capacity | Labelled separately; never mixed with operational OEE |

Quality is first-pass conforming output.

### 7.2 Downtime and availability

| KPI | Meaning |
|---|---|
| `downtime_total`, `_planned`, `_unplanned` | Stopped time by schedule class (calendar window) |
| `downtime_in_schedule` | Stopped time inside scheduled time; reconciles with scheduled availability |
| `downtime_external` | Stops classed external (feed, utilities, blocked) |
| `downtime_equivalent` | Lost quantity ÷ reference rate for fractional stops |
| `downtime_maintenance_overrun` | Time beyond a planned maintenance end |
| `coded_downtime_ratio` | Share of stopped time with a reason |
| `stop_count`, `mean_stop_duration`, `microstop_time` | Occurrences; micro-stop thresholds per asset class |
| `scheduled_availability` | Headline availability; external stops count against it (SME D15) |
| `controllable_availability` | Supplemental view with stops classed external excluded, under its own name (SME D15). Shown by the "Show controllable view" switch on the Downtime summary and dashboard. |
| `coverage`, `state_coverage`, availability bounds | How much of the time the data explains |

Unknown state time leaves both terms of availability and is never counted as run time; with no known time there is no value (`no_known_time`), never 0 %. Ledgers and KPIs apply the same rule to unknown time, planned-stop overrun and starvation (D04, D08, D09).

**One stop and one failure definition.** A stop is a downtime event that stops the unit (not standby, not a derate) and lasts at least the micro-stop threshold of the approved OEE policy; an unplanned stop is classed unplanned or not yet classified (the MQTT default); a failure is a confirmed functional failure (ISO 14224: severity critical or degraded, or a failure mode with no severity yet). The coding gate, the coded ratio, reminders, MTBF and the RCA triggers use these definitions, and MTBF has one exposure: scheduled time minus allocated stop time, net of unknown time. Derived starvation (§5.3) shows in downtime analysis as "Starved by upstream (derived)" with its origin unit: its full stops count as stops, its fractional pieces only as equivalent downtime, and the coded ratio leaves it out.

### 7.3 Reliability

MTBF counts confirmed functional failures inside the equipment boundary; with zero failures the exposure is shown, not an infinite MTBF. Without repair evidence, the measure is labelled **mean downtime to restore**. MTTR (mean active repair time) needs CMMS repair timestamps. Standby equipment has its own demand, failed-start and test counts. A monthly **bad-actor report** is at `/reliability/bad-actors`.

## 8. Root Cause Analysis

### 8.1 The case

An RCA case (`/rca`) links to events, approved loss lines, work orders and occurrences. Each link stores an **evidence package** (event facts, revisions, signal trend window, codes, recurrence, approved impact). A case holds its team, evidence, logic tree, analysis tools and actions.

### 8.2 Workflow

```
Draft ⇄ In Progress ⇄ Analysis ──investigation accepted──► Monitoring ──closure request──► Closure Review ──► Closed
                                                               ▲                              │
                                                               └────── rejected (note) ───────┘
```

All transitions are enforced by the server (422 `INVALID_TRANSITION` otherwise).
- **Analysis → Monitoring** needs the root cause, the required method, a 5-Why with evidence per level, and complete FMEA scores.
- From Monitoring the team is locked.
- **Monitoring → Closure Review** needs every action done with evidence or cancelled, effectiveness verified, and residual risk written.
- **Closure Review → Closed** needs an **independent approver**: a `manager_approver` who was never an investigator on the case. A closed case can be reopened with a note.

### 8.3 Analysis tools

5-Why, Fishbone (6M), FMEA (detection per cause, RPN and policy action priority; a missing score is incomplete), Fault Tree (top-event probability from AND/OR gates), Barrier Analysis, Change Analysis, plus the logic tree. Rules are checked on the server.

### 8.4 Actions and effectiveness

Each action has an owner, due date, evidence and a **verification window**. The server computes the baseline and counts unplanned, same-mode recurrences normalised by run time. The verdict is **effective**, **not effective** or **insufficient evidence**. Approved, claimed and realised benefits are kept apart.

### 8.5 Triggers (SME D17)

The `rca_policy` uses any-of triggers. Pilot values: stop ≥ 2 h, OR ≥ 1 % of daily planned tonnes, OR 3 same-mode incidents in 30 days, OR a bad-actor or cost limit (USD; off until finance sets it). Limits are halved for critical assets, and safety markers override. A repeat does not fire again while a case is open on that asset and mode. By default a trigger **recommends** a case; the policy can switch to create. A policy change is a draft that a second person approves (§6.1). Triggers are configured at `/events/rca-triggers`.

The duration trigger measures the whole stop occurrence (the parts of a split stop together), and stops not yet classified (the MQTT default) are evaluated (D05).

### 8.6 Knowledge base (`/rca-knowledge-base`)

Closing a case creates a knowledge entry. Similar past cases are suggested by the server on failure mode and text. The quality score rewards actions verified effective. Lessons are shared across the organisation.

## 9. Integration

Traverse Forge reads plant data from one source, the **MQTT gateway** (owner, 29 Nov 2026). The data engineering team owns the gateway and its PI → MQTT publishing; Traverse Forge only subscribes and never writes to PI or publishes to MQTT. The payloads are fixed by `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` (schema version 1.0).

```mermaid
flowchart LR
    MQ[(MQTT broker<br/>gateway owned by data engineering)] --> H[Subscriber host<br/>worker]
    H --> RAW[Raw observations<br/>persisted before ack, 30 days]
    RAW --> DEC[Gateway decoder<br/>schema, time rules, ordering]
    DEC --> MAP[Code mapping<br/>units, assets, reasons, shifts, products, aliases]
    MAP -->|ok| EV[Events, samples, gateway status]
    DEC -->|fails| Q[Quarantine<br/>dry run, replay]
    MAP -->|unknown unit| Q
    EV --> ACC[Period recalculation]
```

- **Message types** (topic `proact/<site>/<plant>/<message_type>[/<unit_code>]`): `pla_declared` (declared production loss per shift or day → production loss event `pla:<event_id>`, §4.2a), `downtime_stop` (one stop → downtime event), `measurement` (tag samples such as a totaliser, a rate or the run state → signal samples), `gateway_status` (online, offline, heartbeat). Topic and payload must agree. A topic or message type outside the contract is quarantined, never turned into a loss (D13).
- **Ordering and corrections:** event ids are scoped to the connection. A higher `event_revision` wins; time only breaks ties. The same revision with other content raises `order_conflict`; a lower revision is `out_of_order`. `CANCELLED` retracts the event; `CORRECTED` counts as confirmed.
- **Time rules** on every message type: instants need an offset; a timestamp more than `MQTT_MAX_FUTURE_SKEW_SECONDS` (300 s) ahead, or older than its message type allows, is quarantined; `production_date` is Gregorian and must lie within a day of the window.
- **Retries:** a transient handler error is retried with backoff before the message is quarantined.
- **Code mapping and aliases:** see §4.3.
- **Health** (the connection page in `/connectivity`): the gateway status, the last message per type and unit, open quarantine, and a PLA feed alert once per shift or day the unit's cadence expects (look-back `FEED_MONITOR_LOOKBACK_HOURS`). Intake counters (received, quarantined, conflicts, lag) are on the worker's metrics port inside the Compose network only.
- **Retention:** raw messages 30 days in daily partitions, with identities and source objects pruned at the same window (decision 27); parsed events kept permanently; signal samples 90 days; per-period signal summaries kept permanently (F2).
- **Quarantine:** records that fail wait in an inbox; a dry run shows the result before replay, or they are marked irrecoverable. Replay and backfill are bounded.
- **Unit state:** a state mapping per unit (running, internal stop, planned maintenance, starved, blocked, standby, not scheduled) gives coverage and availability bounds.

The integration console is at `/connectivity`: connections, message types (topic and schema version, read-only), code aliases and health. The profile wizard, field-path overrides and pilot templates were removed in Phase 3.

**Removed:** the PI Web API connector and its jobs, external reports with their CSV import and source status rules, the contract-v1 MQTT profile kinds, and attribute, source and hierarchy mappings. They were switched off in Phase 3 and deleted in Phase 8, together with the `LEGACY_INTAKE_ENABLED` flag. A stored PI connection still lists and reads but cannot be activated again; a stored contract-v1 connection is parked (`profile_kind_removed`).

## 10. Screens

| Screen | Route | What it shows |
|---|---|---|
| Dashboard | `/dashboard` | Tiles: operational and reconciled OEE with labels; downtime (with the controllable view switch); periods by reconciliation state; RCA counts (open cases, overdue actions, effectiveness pending); latest events |
| Event Hub | `/events` | §4.4 |
| Downtime Analysis | `/downtime` | §10.1 |
| PLA Analytics | `/pla-analytics` | Window waterfall on both ledgers, loss tree (reason, impact, OEE, kind, unit × quantity or value view), trends, unaccounted / over-accounted trend, reconciliation status and age, actuals quality, repeat causes, top valued opportunities, OEE; site filter |
| Reports | `/reports` | §10.2 |
| Planning | `/planning` | Plans, profiles, calendars |
| Plan dashboard | `/plans/:planId` | Period grid with server figures, residual and workflow state; waterfall; value tiles |
| Month close, My queue | `/month-close`, `/my-queue` | §6 |
| RCA, Knowledge base, Bad actors | `/rca`, `/rca-knowledge-base`, `/reliability/bad-actors` | §8, §7.3 |
| Codes, Finance, Master data | `/codes-admin`, `/finance`, `/master-data` | §2.4, §5.5 |
| Integration console | `/connectivity` | §9 |
| Users, Permissions, Audit, Tasks, Admin | `/users`, `/permissions`, `/audit`, `/tasks`, `/admin` | Administration |
| Plant settings | `/settings` | §2.3 |

### 10.1 Downtime Analysis filters

Filters live in the URL so a view can be shared:
- **Units** and **window** (last 24 h, 7, 30 or 90 days, or a custom range);
- **Schedule class** (all, planned, unplanned, external, unknown);
- **Products, shifts and crews** (applied by the server to the periods);
- micro-stops on or off; approved only; metric (duration or count); trend grouping (shift, day, week, month).

The page shows the KPI summary, reliability per unit, a reason Pareto with drill-down to child codes and events, lost production by stop reason (quantity or value), trends stacked by schedule class, asset bad actors, crew and window comparisons and a stop timeline.

### 10.2 Reports and exports

The Reports page defaults to **approved** content; provisional content is an explicit option. Exports are asynchronous jobs (`POST /v2/exports` → job → download):

| Format | Content |
|---|---|
| **CSV** | Every column, ISO UTC times, one value column in USD (decision 11); injection-safe cells; RFC 4180, UTF-8 BOM |
| **PDF** | Rendered on the server; plant clock, calendar and digits; money in USD; up to 500 period revisions |

Both contain **approved content only**: the latest approved revision of each period in the window, or named approved revisions. Draft or in-review content is never exported. Revisions are pinned when the export is requested, so re-rendering gives the same sha256. Downloads are re-authorised and unit-scoped. Report types: `period_summary` and `loss_lines`.

## 11. Known limits

- **PDF fonts:** Persian names and digits need a TrueType font with Persian glyphs set in `EXPORT_PDF_FONT` (and optionally `EXPORT_PDF_FONT_BOLD`). Without it the PDF uses Helvetica: Persian digits fall back to Latin and other Persian characters print as `?`.
- **Plant values still to supply** (EXPERT_REVIEW): grade-specific planned and sustained rates, calendars, the grade transition matrix, measurement boundaries, reconciliation tolerances, the role matrix and materiality bands, the close calendar, lab turnaround, micro-stop thresholds, state mapping and heartbeat semantics, standby logs, CMMS timestamps, the failure dictionary, critical assets and the RCA money limit (USD), the DRY1 → Extruder1 silo level tag and capacity (F6). Demo values are seeded where noted.
- **Gateway tag list:** the real PI tag names behind the gateway wait for the data engineering team (06 §6); the contract samples use illustrative names.
- **Not built:** Kafka source adapter (1.9); e-mail and SMS notifications (in-app only); webhook and CMMS delivery (D12); blocked downstream (OD1).
- **Out of scope for now** (decision 28): multi-language and right-to-left layout; a unit-of-measure conversion catalogue; sites in another time zone than their plant; an area level; onboarding templates; OPC UA, REST, file and database sources, Modbus and other field protocols; a scope chain beyond plant and unit (02 C06: a unit version copies the whole body). Also outside the fix: CMMS enrichment, Weibull studies (Phase R2).
- **Calendar display:** month buckets on Persian plants are labelled as date ranges, not Jalali month names; there is no right-to-left layout.

## 12. Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser — React SPA (Vite, :8070)"]
        Pages[Lazy routes: src/app/routes/*<br/>features/&lt;area&gt;/]
        Q[TanStack Query + typed v2 client<br/>If-Match, idempotency keys]
        WS[Socket.IO client<br/>tenant / unit rooms]
        Pages --> Q
        Pages --> WS
    end

    subgraph Backend["NestJS (:4004, prefix /api)"]
        API[API process<br/>guards, DTO validation, v2 controllers]
        W[Worker process<br/>jobs, schedulers, connectors]
        D[Domain: accounting, KPI, valuation,<br/>reconciliation, RCA, rules]
        API --> D
        W --> D
    end

    DB[(PostgreSQL 15 'proact'<br/>RLS tenant_isolation)]
    MQ[(MQTT broker<br/>gateway)]

    Q -- REST /api/v2 --> API
    WS -- websocket --> API
    D --> DB
    W --> MQ
```

### 12.1 Frontend (repo root, `src/`)

- React 18, TypeScript, Vite, Tailwind, shadcn/ui, TanStack Query, Recharts.
- Routes in `src/app/routes/*.tsx`; features in `src/features/<area>/`. Routes and heavy components are lazy-loaded; long lists are virtualised.
- A typed v2 client generated from the OpenAPI snapshot. The browser holds no business logic.
- All date, time and number rendering goes through the plant clock (`usePlantClock`, from `GET /v2/plant-clock`: zone, day start, week start, weekend days, month calendar) and the plant preference helpers (digits). Business windows come from the server; money is always USD.

### 12.2 Backend (`server/pro-act-backend/src/`)

- NestJS 11, TypeORM 0.3, class-validator; Swagger at `/api`.
- One process image, two roles: `PROCESS_ROLE=api|worker|all` (default `all` outside Compose). The worker runs jobs, schedulers and the MQTT subscriber host and has health and metrics probes on `:4005`.
- One validated configuration (`src/config/`), read once at start-up from the environment; the process refuses to start and names every invalid key. Node and the Postgres pool run in UTC.
- Layering: controller → service → repository. Pure domain modules in `src/domain/` (accounting, actuals, cadence, KPI, valuation, reconciliation, RCA, events, time).
- Intake: `src/intake/` (connections, the MQTT subscriber host, raw partitions, quarantine, the event ingest path in `intake/events/`; the gateway decoder, message types, handlers, code aliases and monitoring in `intake/adapters/mqtt/gateway/`).
- Deleted in Phase 8: `src/integration/` and the `pi-*` modules (PI connector), external reports, `src/attribute-mapping/`, `src/source-mapping/`, `src/hierarchy-mapping/`, the contract-v1 MQTT profiles and `LEGACY_INTAKE_ENABLED`.
- v2 API under `src/v2/`. The UI calls v2 only; `/api/auth/*` stays unversioned. Unused v1 endpoints are being retired.
- The global `ValidationPipe` uses `whitelist + forbidNonWhitelisted`: an undeclared field returns 400.
- Slow work runs as a job and returns 202. Domain events go through an outbox (`PeriodSubmitted`, `PeriodApproved`, `PeriodRestated`).

### 12.3 Database

- PostgreSQL 15, database `proact`. Schema from migrations in `src/database/migrations` (each with `down`); `synchronize` is off; the API applies pending migrations on boot.
- UTC `timestamptz`, durations in seconds, money and quantities in `numeric`. Row-level security on every tenant table.
- Retention: raw MQTT observations 30 days (daily partitions), signal samples 90 days, per-period signal summaries and parsed events permanent, audit 30 days; approved ledgers are never deleted.

## 13. Running it locally

**Docker** (see `docs/DOCKER.md`):

```bash
cp .env.example .env          # set POSTGRES_PASSWORD, JWT_SECRET and JWT_REFRESH_SECRET
docker compose up -d --build
docker compose exec backend node dist/scripts/seed-demo-users.js
```

**Dev servers:**

```bash
cd server/pro-act-backend && npm ci --legacy-peer-deps && npm run start:dev   # API + worker on :4004 (PORT=4004 in .env)
npm ci --legacy-peer-deps && npm run dev                                       # UI on http://localhost:8070 (repo root)
```

`npm run start:worker:dev` runs the worker alone. `npm run ci` runs lint, typecheck, unit and integration tests (add `-- --e2e` for the e2e smoke run). The app is at http://localhost:8070, Swagger at http://localhost:4004/api, health at http://localhost:4004/api/health.

**Demo accounts** (org "Demo Org", plant "Demo Plant"; reset with `npm run db:seed-demo-users` in `server/pro-act-backend`):

| Email | Password | Role |
|---|---|---|
| admin@acme.com | demo123 | SuperAdmin |
| test@example.com | Test123!@# | SuperAdmin (used by the e2e tests) |
| manager@acme.com | demo123 | TenantAdmin (`manager_approver`) |
| engineer@acme.com | demo123 | Engineer (`production_engineer`) |
| operator@acme.com | demo123 | Operator |

Select the plant in the header after logging in. Demo data comes only from isolated seeders, never from product code.
