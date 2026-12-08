# 02 · Current state: configuration, faults and gaps

Audit of 22 Nov 2026 (branch `feat/forge-redesign`); status after the foundation fix in §12. **The code is the source; docs were not trusted.**
Paths: backend relative to `server/pro-act-backend/src/`; frontend start with `src/`. ✔ = re-verified by direct read for this document.
Previous: [01_PLA_DA_PHILOSOPHY.md](01_PLA_DA_PHILOSOPHY.md) · Next: [03_TARGET.md](03_TARGET.md)

Severity: **S1** wrong numbers · **S2** cannot configure / workflow blocks · **S3** blocks a non-pilot site (global readiness) · **S4** consistency / hygiene.

---

## 0. Verdict

| Area | State | One line |
|---|---|---|
| Accounting engine (balance, ledgers, revisions) | 🟢 | Sound: shortfall measured once, gross losses, signed unaccounted, immutable approvals |
| Accounting level | 🟡 | Unit only. Plant totals **double count** once a flow map exists (F01) |
| Shifts / calendars | 🟡 | Generator is strong (any shifts, overnight, DST). Day start in 3 places; day-grain switch drops holidays and crews |
| Products / grades / rates | 🟡 | Rates per unit × product × mode, versioned. No grade/family/UoM catalogue; the product actually running is never taken from evidence |
| OT ingestion | 🔴 | MQTT + PI only. Corrections can be silently lost; event-id collisions; no feed monitoring |
| Downtime configuration | 🟡 | Rich engine. Many settings stored but not writable or not read; "stop" has 3 definitions |
| Policies / setup | 🔴 | Versioned policy table, but scope is tenant/unit only, 4 kinds have no write path, setup guide is advisory only |
| Global readiness | 🔴 | English only, IRR/USD in the UI, fixed formats, Tehran heuristics, no UoM catalogue |

---

## 1. Direct answers

| Question | Answer from code |
|---|---|
| At which level is loss calculated? | **Unit.** Every unit with an approved profile gets one period per shift (or day) and its own ledger (`periods/period-materializer.service.ts:46-60`). |
| Product level? | **Dimension inside the unit period.** Periods are sliced by product (`periods/slice-resolver.service.ts`). Loss tree and statement cannot group by product (`v2/pla-reports/pla-reports.dto.ts:11-21`). |
| Equipment (asset) level? | **Attribution only.** A loss line carries `cause_event_id` → event `asset_id`. No asset ledger, no asset grouping in the loss tree (`accounting/entities/loss-line.entity.ts:60,63,203`). |
| Plant level? | **Not a choice.** Workaround: model the whole plant as one unit with the end meter. Plant totals = Σ units, double counting when units feed each other (F01). |
| Different number of shifts / hours? | **Yes.** Up to 48 templates, any length, overnight, by weekday, DST-correct in any IANA zone (`domain/calendar/shift-generator.ts:54-79`). |
| Different start of production day? | **Partly.** Configurable on calendar versions and the policy; the default site's copy is fixed at `06:00` and cannot be edited (T05). |
| OT every hour / shift / day? | Continuous counters and rates ✅. Hourly/shift totals ✅ as output events. Daily totals ✅ only when the window **exactly equals** the period, else flagged missing. See §5. |
| Is grade linked? | Rates, transitions and valuation rates are per unit × **product** (= grade). There is no grade/family entity; the running grade comes from the plan, not from evidence (P03). |
| Downtime configurable? | Reason tree, micro-stop (per asset class), debounce, duplicates, impact rules, RCA triggers ✅. Overlap rule, planned-stop flag, derate component, coding gates ❌ no write path (C01). |

---

## 2. Accounting level

### 2.1 Hierarchy as built

```mermaid
flowchart TB
  ORG[Organization] --> PL["Plant = tenant<br/>timezone · calendar system · digits · week start"]
  PL --> SITE["Site (inside the plant)<br/>timezone · day start 06:00 fixed for default site"]
  SITE --> U["Unit = accounting point<br/>no role / type flag"]
  U --> A["Asset (flat list)<br/>asset_type free text · unit_id has no FK"]
  PL -.->|"policies: tenant or unit only"| U
  U -.->|"flow routes feed/alternate + buffers"| U
```

| Level | Entity | Config attached | file |
|---|---|---|---|
| Organization | `organization` | products may be shared (not plannable) | `organization/organization.entity.ts:51` |
| Plant | `tenant` | timezone, calendar system, digits, week start | `tenant/tenant.entity.ts:79-107` |
| Site | `site` | timezone, operational day start, default flag | `calendar/entities/site.entity.ts:23-33` |
| Unit | `unit` | everything accounting: profiles, plans, periods, policy overrides | `unit/unit.entity.ts:30-64` |
| Asset | `asset` | impact rules, micro-stop class, failure dictionary class | `asset/asset.entity.ts:27,81` |
| — | no area / line / work centre; no asset tree | — | — |

### 2.2 Can a site choose its level?

| Option | Today | How |
|---|---|---|
| Plant end only | ⚠️ workaround | One unit = whole plant + end meter, or a `measurementHierarchy` boundary with lag (`domain/actuals/period/measurement-hierarchy.ts:43-44`) |
| Unit / line | ✅ native | Each unit is a ledger |
| Constraint (bottleneck) | ❌ | No constraint flag; boundary inferred from "no outgoing route" (`domain/accounting/site-consolidation.ts:57-69`) |
| Asset | ❌ ledger · ✅ attribution | Impact rules turn asset stops into unit impact (`domain/reliability/unit-impact.ts`) |
| Product dimension | ⚠️ | Slices exist; no product grouping in statement / loss tree; product filter keeps whole periods (F11) |
| Site roll-up without double count | ⚠️ API only | `GET /v2/reports/site-loss` ✔; **frontend never calls it** ✔ |

### 2.3 The double count (F01)

```mermaid
flowchart LR
  R["Reactor R<br/>stops 4 h → 4 h loss"] -->|feed, no buffer| E["Extruder E<br/>4 h starvation charged to R's event"]
  E --> S["Plant statement = R + E<br/>≈ 2 × the real loss"]
```

### 2.4 Faults — plant model

| ID | Sev | Fault | Scenario | file:line |
|---|---|---|---|---|
| F01 ✔ | S1 | Plant statement, loss tree, trends, bad actors sum every unit; no boundary rule | R feeds E: loss counted twice, plans summed twice | `v2/loss-statement/statement-sum.ts:47-61`; `v2/reports/bad-actor-sql.ts:26-42` |
| F02 ✔ | S1 | Site-loss marks any approved route (incl. `alternate`) as upstream | Unit selling most output but with a spare route vanishes from site total | `v2/plant-model/site-loss-v2.service.ts:31-34` |
| F03 | S1 | Route/buffer change recalculates only the direct downstream unit; depth 8 (engine) vs 32 (recalc) | A→B→C: approving A→B leaves C stale | `plant-model/plant-flow-routes.service.ts:160`; `domain/accounting/flow-propagation.ts:19` |
| F04 | S1 | Parallel feeders combined as a union; fractional upstream ignored; no "blocked" | Two reactors each half-feeding: one stop fully starves the extruder | `domain/accounting/flow-propagation.ts:151-152,189` |
| F05 | S1 | Buffer cover not drawn down | Back-to-back upstream stops each get full cover | `domain/accounting/flow-propagation.ts:80-106` |
| F06 | S1 | Starvation charged to the first upstream outage of a merge | A 10–11, B 10:30–13 → 3 h to A, 0 to B | `domain/accounting/flow-propagation.ts:35` |
| F07 | S2 | Unit-scoped `loss_accounting` may name another unit; tenant-wide with no `accountingUnitId` → declared on every unit, daily calendar only on default site | Wrong unit switched to day grain | `v2/loss-accounting/loss-accounting-v2.service.ts:143-162`; `periods/loss-accounting-policy.ts:120-129` |
| F08 | S4 | Retired units still get shift instances and periods | Phantom incomplete periods | `calendar/sites.service.ts:71-85`; `periods/period-materializer.service.ts:106-118` |
| F09 | S1 | With streams, time without a recorded run carries no capacity, no warning | Lost capacity disappears | `domain/accounting/streams.ts:54-61` |
| F10 | S4 | No unit selected → whole plant labelled declared / day | Mislabel | `src/features/accounting-mode/use-loss-accounting-mode.ts:23-25` |
| F11 | S1 | Product filter keeps other products' lines of the same period | Product report includes other grades | `v2/reports/report-sql.ts:36-39` |
| F12 | S4 | `assets.unit_id` no FK; `tenant_id` nullable | Orphan assets | `asset/asset.entity.ts:27,81` |

---

## 3. Time: calendars, shifts, periods

### 3.1 What is configurable

| Item | Configurable | Level | Note / file |
|---|---|---|---|
| Shifts per day, start/end, weekday sets, overnight | ✅ | site; unit override | ≤ 48 templates, overlaps refused (`v2/calendars/calendar-version-v2.dto.ts:167`) |
| DST, any IANA zone | ✅ | calendar version | warnings `dst_gap/repeat/split` (`domain/calendar/zone-timeline.ts:66-85`) |
| Holidays, working intervals, exclusions (planned shutdown, turnaround, no demand) | ✅ | calendar version | dates only, no recurrence; each change = new version + second-person publish |
| Crews and rotation | ⚠️ | site | create only — no edit/delete (T10) |
| Week start | ✅ | tenant | default Saturday only if `Asia/Tehran`/persian, else Monday (`domain/calendar/week-start.ts:32`) |
| Calendar system | ⚠️ | tenant | gregorian / persian only |
| Financial month, weekend | ❌ write | tenant policy `month_close` | seeded; no write path (C01) |
| Operational day start | ⚠️ | site (fixed 06:00 for default site) + calendar version + `loss_accounting.dayStart` | three copies, unchecked (T05) |
| Accounting grain | ⚠️ | policy | `shift` or `day` only; switch one-way (T08) |
| Report groupings | fixed | — | period, shift, day, week, month (`v2/reports/report-sql.ts:50-63`) |
| Horizon / backfill | fixed | — | 90 d ahead / 366 d back (`calendar/calendar-publish.service.ts:24-26`) |

### 3.2 Flow

```mermaid
flowchart LR
  CV["Calendar version<br/>draft → publish (2nd person)"] --> SI["Shift instances per unit<br/>UTC, local_date, crew"]
  SI -->|"sweep every 5 min<br/>units with approved profile"| PP["Production period<br/>= 1 shift instance"]
  PLAN[Approved baseline plan] --> SL
  PROF["Single 'normal' profile"] -.->|fallback| SL
  PP --> SL["Product slices"]
  SL --> RUN[Accounting run]
  POL["loss_accounting grain=day"] -->|"publishes daily calendar<br/>one 24 h 'Day' shift"| CV
```

### 3.3 Faults — time

| ID | Sev | Fault | Scenario | file:line |
|---|---|---|---|---|
| T01 ✔ | S1 | Day-grain switch creates a calendar with **no holidays, exclusions or working intervals** | After switch, shutdowns count as scheduled time; close deadlines lose holidays | `v2/loss-accounting/loss-accounting-calendar.service.ts:275-293` |
| T02 | S1 | Day grain loses crews (rotation matches shift name; daily shift is `Day`) | Crew reports blank | `domain/calendar/crew-rotation.ts:54`; `v2/loss-accounting/loss-accounting-switch.ts:22` |
| T03 | S1 | Partial exclusion splits a daily instance → 2–3 periods → day shown as shift grain (`≥ 23 h` rule) | 4 h shutdown breaks day accounting | `domain/calendar/schedule-windows.ts:59-66`; `periods/day-grain.ts:8-10` ✔ |
| T04 ✔ | S1 | `period.is_excluded` copied at creation, never updated | Removing a wrong holiday never un-excludes the period | `periods/period-materializer.service.ts:50-52`; `domain/accounting/segmentation.ts:162` |
| T05 | S2 | Day start in 3 places, not cross-checked; site copy fixed `06:00` | Version 07:00 vs site 06:00 → KPI days and periods cut differently | `calendar/default-site.ts:6`; `v2/sites/site-v2.dto.ts:87`; `periods/loss-accounting-policy.ts:24` |
| T06 | S1 | Day start need not sit on a shift boundary | Day 06:00, shift 00–08 → 2 h booked to previous date | `domain/calendar/calendar-definition.ts:216` |
| T07 | S1 | Republish with new shift times: old periods keep bounds, new instances skipped | Grain cannot follow a calendar change | `periods/period-materializer.service.ts:55-56,120-132` |
| T08 | S2 | Grain switch one-way (`GRAIN_CHANGE_UNSUPPORTED`); mid-month mixed grain; plan periods not regenerated | Cannot return to shift; daily period with N plan slices | `v2/loss-accounting/loss-accounting-grain-guard.ts:50-68` |
| T09 | S2 | Unit calendar override cannot be ended (`effective_to` immutable, highest version wins) | Unit stuck on override | migration `1792188800000-Calendars.ts:64-65,230-233` |
| T10 | S2 | Crew rotations: no edit/delete, no overlap check | Wrong rotation permanent | `calendar/crews.service.ts:125-146` |
| T11 | S1 | FX period-average month is Gregorian, local midnight; close month can be Jalali | Wrong FX rate on month values | `valuation/valuation-context.loader.ts:81-85` |
| T12 | S4 | Two month definitions: reports use tenant `calendar_system`, close uses `month_close.financialCalendar` | Report month ≠ close month | `v2/reports/report-sql.ts:45-47`; `close/month-context.ts:48` |
| T13 | S4 | Calendar version timezone not checked against site | "Today" in another zone | `calendar/calendar-versions.service.ts:187` |
| T14 | S4 | Alerts use local-midnight date; FE "current month" midnight; UI drops working intervals on copy | Off-by-day near midnight | `notifications/downtime-alerts.ts:50`; `src/lib/dates/plant-month.ts:19-23` |

---

## 4. Products, grades, plans, rates

### 4.1 Model

| Object | Key fields | Level | Versioned | file |
|---|---|---|---|---|
| Product | code, name, `uom` free text (display only) | plant or org | no | `product/product.entity.ts:15-62` |
| Product family / grade / SKU | **none** | — | — | — |
| Production profile | unit, product, operating mode, quantity UoM, rate timebase | unit × product × mode | ✅ maker-checker | `profiles/entities/production-profile.entity.ts:43-139` |
| Rate | nameplate, demonstrated, sustained, planning, budget, forecast | profile version | ✅ | `profiles/entities/unit-product-rate.entity.ts:32-86` |
| Transition standard | unit, from → to product, catalyst family, mode, ref seconds, ref off-grade qty | unit × pair | ✅ | `profiles/entities/transition-standard.entity.ts:27-147` |
| Plan version / campaign slice | unit, window, basis time/quantity/manual, distribution | unit × window × product | ✅ | `plans/entities/plan-version.entity.ts:49-166` |
| Lot disposition | wide_spec, downgrade, transition_off_grade, scrap, rework, recovered | unit × product × lot | supersede | `domain/actuals/period/quality-classes.ts:13-29` |
| Valuation rate / policy / FX | 9 bases, ISO currency; policy tenant-only | profile or impact code | ✅ | `profiles/entities/valuation-rate.entity.ts`; `domain/valuation/valuation-policy.ts` |

Engine uses **only sustained** (capacity ledger, OEE ideal) and **planning** (plan ledger) rates; others feed the capacity-gap report only (`accounting/accounting-inputs.loader.ts:81-83`).

### 4.2 Faults — products / plans

| ID | Sev | Fault | Scenario | file:line |
|---|---|---|---|---|
| P01 ✔ | S1 | Default `transitionAllowanceInPlan = planned`, but the plan generator never removes transition time | 8 h × 10 t/h = 80 t target; 2 h change within standard; 60 t good → 20 t shown as **unaccounted** | `periods/engine-policy-bodies.ts:78`; `domain/plans/target-rules.ts:33-35` |
| P02 ✔ | S1 | Plan overlap checked per **product**, not per unit | Plans for A and B on one single-stream unit same week → target and capacity doubled | `plans/plan-approval.service.ts:188-226` |
| P03 ✔ | S1 | Running product never from evidence; `grade_transition` does not split slices; product signals / report lines / dispositions of another product dropped silently | After A→B change, unit still judged on A's rate and target | `periods/slice-plan.ts:55-125`; `periods/period-actuals.compute.ts:62-64,83-84,93` |
| P04 | S1 | Transition `offgrade_uom` required on entry, never loaded | Standard in t vs event in kg → 1000× off | `accounting/transition-standards.loader.ts:7-13`; `domain/accounting/transition-split.ts:68-77` |
| P05 | S1 | Declared figures: missing UoM → `'t'`; strict case compare | `T` vs `t` → `uom_mismatch`, no ledger | `domain/events/declared-figures.ts:79`; `domain/accounting/declared-ledger.ts:121-124` |
| P06 | S1 | Declared day target sums all products of the plan version | Mixed products in one target | `accounting/plan-targets.loader.ts:27-30,65-72` |
| P07 | S2 | New profile version does not carry rates or valuation rates | `missing_planning_rate`, unvalued losses after supersede | `profiles/profiles.service.ts:55-84` |
| P08 | S2 | Default-product fallback only reads `normal` profiles | `no_profile` for other modes | `periods/slice-resolver.service.ts:196` |
| P09 | S3 | Minor units: IRR 0, USD 2, everything else 2 | JPY, KWD wrong | `domain/valuation/currency-minor-units.ts:11` |
| P10 | S3 | No FX triangulation | EUR plant needs every pair | `domain/valuation/fx.ts:124-147` |

---

## 5. OT data and cadence

### 5.1 Sources

| Source | Produces | Status | file |
|---|---|---|---|
| MQTT `feeds` → PLA | `production_loss` event with declared figures, fixed `unitId` per feed | ✅ | `intake/adapters/mqtt/handlers/mqtt-pla-feed.handler.ts:120-163` |
| MQTT `feeds` → downtime | stop event via mapping or unit/asset code | ✅ | `intake/adapters/mqtt/handlers/mqtt-downtime-feed.handler.ts` |
| MQTT interval event / measurement / state | events, samples, state | ✅ | `intake/adapters/mqtt/handlers/` |
| PI event frames, PI signals | events, samples | ✅ (PI `Total` summaries never used for actuals) | `integration/pi-web-api.adapter.ts` |
| External reports (JSON / CSV) | report lines | ✅ exact-window only | `periods/external-reports.service.ts` |
| Manual | events, adjustments | ✅ | `v2/production-events/` |
| OPC UA, Kafka, REST push, file, SQL | — | ❌ enum only | `intake/envelope/canonical-envelope.ts:5-14` |

### 5.2 Cadence matrix

| Data arrives as | Shift grain | Day grain |
|---|---|---|
| Continuous counter / rate | ✅ delta / integrate | ⚠️ 1 Hz exceeds 50 000-sample cap (I08) |
| Hourly totals (output events) | ✅ split across boundary, stop-aware estimate | ✅ |
| Shift totals | ✅ | ✅ summed |
| Daily totals — output event | ⚠️ prorated, flagged estimated | ✅ |
| Daily totals — external report | ❌ `external_report_grain_mismatch` | ✅ exact window only |
| Daily declared loss (PLA feed) | ❌ `declared_loss_missing` every shift, submit blocked | ✅ exact window only |
| `cadenceSeconds` on policy / signal | stored, **never read** | — |

### 5.3 Faults — ingestion and SRE

| ID | Sev | Fault | Scenario | file:line |
|---|---|---|---|---|
| I01 ✔ | S1 | Same-revision correction dropped as duplicate (messageId = id + revision, default `1`) | OT resends corrected tonnes without bumping revision → lost, no exception | `intake/adapters/mqtt/profiles/feeds.decoder.ts:79,91,172`; `intake/intake.service.ts:128-129` |
| I02 ✔ | S1 | Ordering by observed time before revision; stop observed time = end | Stop end corrected 10:30 → 10:20 (rev 3) discarded as `stale` | `intake/source-object-ordering.ts:39-43`; `feeds.decoder.ts:177` |
| I03 | S1 | Event ids matched tenant-wide, not per connection / site | Two sites reuse id → second overwrites first | `integration/pi-frame-ingest.service.ts:213`; `mqtt-pla-feed.handler.ts:135-138` |
| I04 | S1 | Output events from all sources summed into one candidate | PI + MQTT + manual for same hour → double count | `periods/actuals-inputs.loader.ts:37-43` |
| I05 ✔ | S1 | Default mapping `GoodQty` → `quantity`, which the engine treats as **gross** | Good understated by scrap | `attribute-mapping/event-field-catalog.ts:184-185`; `domain/actuals/period/output-distribution.ts:16` |
| I06 | S2 | `manual` selectable as authority but never a candidate | No actuals | `domain/actuals/period/period-actuals.types.ts:17-25` |
| I07 | S2 | `primary_stale` = `primary_missing` | No stale detection | `domain/actuals/period/authority.ts:189-192` |
| I08 | S1 | 50 000-sample cap per signal per period | 1 Hz tag at day grain → `too_many_samples`, no actuals | `periods/actuals-inputs.loader.ts:60,294-296` |
| I09 | S2 | `feeds` profile skips time rules (future skew, max age) | Skewed or months-old PLA accepted | `intake/adapters/mqtt/feeds/feed-reader.ts:79` |
| I10 | S2 | PLA `production_date` ignored; window must equal period exactly | OT day 00:00–24:00 vs plant 06:00 → missing | `feeds.decoder.ts:80`; `domain/accounting/declared-ledger.ts:57-69` |
| I11 | S2 | Handler exception → `processing_failed`, no retry (message already acked) | Transient DB error = manual replay | `intake/normalization/normalization.service.ts:147-160` |
| I12 | S2 | Samples > 7 d after period end never recompute; reconciled periods get no proposal | Late lab / meter data ignored | `periods/period-sweep.job.ts:98,104` |
| I13 | S1 | Sample retention 90 d < restatement horizon | Plan approval recomputes old period → actuals become missing | `docker-compose.yml:62-63`; `periods/period-recalc.consumer.ts:126-141` |
| I14 | S2 | PI job permanently failed after ~51 min | Manual restart | `intake/jobs/job-runner.service.ts:181-182` |
| I15 | S2 | No feed monitoring: health = `SELECT 1`; `SourceHealthChanged` unsubscribed; counters in memory | Silent feed goes unnoticed | `health/health.service.ts:61-68`; `mqtt-state.handler.ts:15` |
| I16 | S2 | `raw_identities`, `source_objects` never pruned; serial per-sample cost; broker session 24 h | Growth; outage > 24 h loses data | migration `1791929600000-IntakeCore.ts:200-241`; `mqtt-config.ts:57-67` |
| I17 | S4 | Only first external-report line per product used | Lines dropped | `periods/period-actuals.compute.ts:93` |
| I18 | S3 | Declared approval status fixed to `CONFIRMED` | Other OT vocabularies block approval | `domain/reconciliation/declared-confirmation.ts:8-16` |

---

## 6. Downtime

### 6.1 Configuration

| Object | Level | Writable | file |
|---|---|---|---|
| Reason code tree (default schedule class, OEE component, impact) | tenant only; no site/unit/asset-class applicability | ✅ | `reason-code/reason-code.entity.ts:25-97` |
| Code mapping rules | tenant | ✅ | `code-library/code-mapping-rule.entity.ts` |
| Impact code | tenant — **a cost per hour, not an impact mode** | ✅ | `impact-code/impact-code.entity.ts` |
| Impact mode full / fractional / none | (unit, asset) pair only, no class fallback | ✅ | `plant-model/entities/unit-impact-rule.entity.ts` |
| Failure dictionary (ISO 14224) | tenant, per equipment class | ✅ + CSV import | `v2/reliability/failure-dictionary-v2.controller.ts` |
| Unit state mapping | one signal per unit; 8 fixed states; state → class fixed | ✅ | `domain/reliability/unit-state.ts:13-22` |
| Micro-stop (per unit, per asset class, trip codes) | tenant / unit | ✅ | `periods/engine-policy-bodies.ts:71` |
| Debounce 5 s, restart 10 s, duplicate 120 s, incident 120 s | tenant / unit | ✅ | `periods/stop-event-options.ts:22-29` |
| Overlap rule, planned-stops-reduce-A, derate component | tenant / unit | ❌ no API | `periods/engine-policy-bodies.ts:68-79` |
| Coding gate 95 % / 99 % | tenant / unit | ❌ no API | `periods/reconciliation-options.ts:55-63` |
| RCA triggers 2 h, 1 % plan, 3 in 30 d | tenant / unit | ✅ (self-approved) | `domain/rca/rca-policy.ts:86-98` |
| Reminders 2 h / 8 h, 4 h / 24 h | **whole deployment** env | ❌ per plant | `notifications/work-reminder-config.ts:23-36` |

### 6.2 Faults — downtime

| ID | Sev | Fault | Scenario | file:line |
|---|---|---|---|---|
| D01 | S1 | First-out ranks by earliest *active* event, not occurrence start | Split stop loses allocation to an overlapping stop | `domain/accounting/cause-allocator.ts:8-17,35-40` |
| D02 ✔ | S1 | Declared basis reads reason's **current** `default_oee_component`; ignores mapping rules, versions, overrides; accepts tenant-null codes | Change a default, re-run an old day → reclassified | `accounting/reason-components.loader.ts:14-15` |
| D03 | S1 | Computed basis books all downtime as availability; OEE component (idle / performance / none) ignored | Stop coded "idle" still an availability loss | `domain/accounting/time-lines.ts:133`; `segmentation.ts:58-60` |
| D04 | S1 | Planned-stop overrun: KPI → unplanned; ledger excludes whole stop | KPI ≠ ledger | `domain/kpi/downtime-allocation.ts:19-21,74`; `segmentation.ts:91-93` |
| D05 | S2 | RCA duration trigger per event, not occurrence; `unknown` class never triggers (MQTT default) | 1.5 h + 1 h split never fires 2 h trigger | `domain/rca/rca-triggers.ts:84-97` |
| D06 | S1 | `derateComponent` applied in ledger only, not KPI; skips fractional | Ledger A ≠ KPI A | `domain/accounting/ledger-common.ts:286` |
| D07 | S1 | Overlapping derates summed without cap | Two 0.6 derates claim 120 % | `domain/accounting/claims.ts:75-82` |
| D08 | S1 | Unknown state time: OEE counts as run, reports remove it | Two availabilities for one plant | `domain/kpi/state-kpis.ts:34`; `v2/reports/unknown-time-sql.ts:4-31` |
| D09 | S1 | Starvation in ledger, not in KPIs | Ledger A ≠ KPI A with flow map | `domain/accounting/period-accounting.ts:72-73` |
| D10 | S4 | MTBF exposure: run basis `S − D` vs calendar basis incl. micro-stops | Two MTBFs | `domain/kpi/period-kpis.ts:287`; `calendar-basis.ts:164` |
| D11 | S2 | v2 writes accept retired, not-yet-effective, non-leaf reason codes | Bad coding | `v2/production-events/event-references.validator.ts:157-164` |
| D12 | S3 | Verification checklist `code` unique across **all tenants** | Second plant cannot reuse code | `verification-status-code/verification-status-code.entity.ts:17` |
| D13 ✔ | S1 | Unmapped PI/MQTT template → `ProductionLoss` → full-stop availability loss | New OT template creates false losses | `integration/pi-event-mapper.ts:58`; `domain/events/event-classification.ts:86-92` |
| D14 | S4 | "Stop" differs: coding gate (all incl. micro), reminders (unplanned + unknown), failures (unplanned) | Counts disagree across screens | `domain/reconciliation/coding-gate.loader.ts:22-31`; `notifications/downtime-alerts.ts:19-33` |
| D15 | S2 | RCA re-evaluation only acts on firings that still fire: a provisional recommendation that no longer meets the policy stays open, and a retraction is not consumed at all | Back-dated stop delivered open fires "40 d 22 h (limit 2 h)"; the revision that closes it at 35 min leaves the recommendation open (demo days, 8 Dec) | `rca-case/triggers/trigger-recorder.ts` (`recordCandidates`); `rca-case/triggers/rca-trigger.consumer.ts` |

---

## 7. Policies and settings

| Policy kind | Scope | Writable | Sign-off | file |
|---|---|---|---|---|
| `loss_accounting` (basis, grain, day start, target source, accounting unit) | tenant / unit | ✅ | 2 people | `periods/loss-accounting-policy.ts:8-31` |
| `source_authority` (+ measurement hierarchy) | tenant / unit | ✅ | 2 people | `periods/policy-bodies.ts:24-35` |
| `valuation_basis` | **tenant only** | ✅ | 2 people | `domain/valuation/valuation-policy.ts:16-35` |
| `oee_policy` | tenant / unit | ⚠️ 3 sub-routes only | **1 person** ✔ | `v2/reliability/oee-policy-versions.service.ts:97-114` |
| `rca_policy` | tenant / unit | ✅ | **1 person** | `v2/rca-policies/rca-policies-v2.service.ts:94-132` |
| `reconciliation_tolerance` | tenant / unit | ⚠️ only "adopt uncertainty budget" (absolute) | — | `uncertainty/tolerance-adoption.service.ts:75-80` |
| `month_close` | tenant | ❌ ✔ | seeded | `close/workflow-policies.service.ts` |
| `reconciliation_sla` | tenant | ❌ | seeded | `domain/close/sla-policy.ts` |
| `coverage_gate` | tenant | ❌ | seeded | `periods/policy-bodies.ts:18-22` |

| Setting | Exists | Level | Gap |
|---|---|---|---|
| Time zone | ✅ | plant, site, calendar version | locked once data exists; site zone not editable; UI uses default site only |
| Calendar system, digits, week start | ✅ | plant | gregorian / persian only |
| Date / time / number format | ❌ | — | fixed en-CA, 24 h, `,` `.`, 2 dp (`src/lib/dates/intl-cache.ts:9-28`) |
| Base / functional currency | ❌ | — | IRR + USD seeded; UI lists IRR/USD; display switch off ✔ |
| Language / RTL | ❌ | — | English only, `<html lang="en">` |
| Units of measure | ❌ catalogue | — | free text, no conversion |
| Feature flags | ⚠️ | plant | only v1/v2 screen switches; `CONCURRENT_PRODUCTS` is a deployment env var |

### 7.1 Faults — policies / setup

| ID | Sev | Fault | file:line |
|---|---|---|---|
| C01 ✔ | S2 | No write path: `month_close`, `reconciliation_sla`, `coverage_gate`, oee core fields, tolerance percent / gates / bridge limits | `close/workflow-policies.service.ts` (read + seed only) |
| C02 ✔ | S2 | `oee_policy` and `rca_policy` approved by their own author, though they change loss figures | `v2/reliability/oee-policy-versions.service.ts:107-108` |
| C03 | S2 | Readiness contradicts defaults: authority wants MQTT (default PI), margin check wants contribution margin (default economic impact), declared plants flagged on stop policy | `v2/equipment-setup/readiness-policies.service.ts:108-121`; `readiness-finance.service.ts:38` |
| C04 | S4 | First-use seeding writes on GET | `periods/accounting-policies.service.ts:189-201`; `valuation/valuation-policy.store.ts:84-86` |
| C05 | S2 | Pilot SME values seeded auto-approved, effective 1970 | `periods/accounting-policies.service.ts:231-245` |
| C06 | S3 | Scope only tenant / unit; a unit version copies the whole body → later tenant changes never reach it | `periods/entities/accounting-policy.entity.ts:77`; `oee-policy-versions.service.ts:39` |
| C07 | S2 | Stored, never read: `maxUnknownShare`, `idealTimeWeighting`, `reconciledOeeTileEnabled`, `streamCombinationRule`, route `yield_factor`; rule kinds `status_derivation` / `validation` never applied | `periods/engine-policy-bodies.ts`; `plant-model/entities/plant-flow-route.entity.ts:92` |
| C08 | S3 | Reminders and `CONCURRENT_PRODUCTS` deployment-wide | `notifications/work-reminder-config.ts:23-36`; `plans/plan-period-generator.service.ts:21-23` |

---

## 8. Setup workflow today

```mermaid
flowchart LR
  S1[1 Plant + sites] --> S2[2 Unit] --> S3[3 Assets] --> S4[4 Products] --> S5[5 Codes] --> S6[6 Stop policy]
  S6 --> S7[7 Impact rules] --> S8[8 Calendar] --> S9[9 Profiles + rates] --> S10[10-12 MQTT, signals, state map]
  S10 --> S13[13 Source authority] --> S14[14 Finance] --> S15[15 Telemetry] --> S16[16-18 Plan, events, certify] --> S19[19 Analysis]
```

| Fact | Evidence |
|---|---|
| Guide is `/equipment-setup`, one unit, ≤ 31-day window | `src/features/equipment-setup/setup-steps.ts:30-50` |
| Readiness is **advice only — blocks nothing** | `v2/equipment-setup/equipment-readiness-v2.controller.ts:15-33` |
| Loss basis / grain (declared vs computed) is not a step | `v2/equipment-setup/readiness-policies.service.ts:48` |
| No PI path in the guide, yet PI is the default authority | `periods/policy-bodies.ts:27` |
| Plan approval does not need approved rates (warnings only) | `plans/plan-approval.service.ts:148`; `domain/plans/period-generator.ts:94-101` |
| Users/scopes, RCA policy, tolerance, month close, SLA, status mappings not in the guide | — |
| No wizard, no industry template, no config export / import / clone | — |
| Codes are per plant; `reason_codes.organization_id` unused | — |

---

## 9. Hardcoded / pilot-specific (product code, not seeders)

| Value | file:line | Effect elsewhere | Phase |
|---|---|---|---|
| Saturday week start if `Asia/Tehran` / persian | `domain/calendar/week-start.ts:32`; `src/features/admin/plants/form-help.ts:5` | Wrong default outside Iran | P1 1.6 (`39921da7`): week start is a plant setting chosen at plant creation |
| Thu–Fri weekend + persian months if Tehran | `domain/close/month-close-policy.ts:56-71` | Gulf / EU close deadlines wrong, **not fixable** (C01) | P1 1.6 (`39921da7`): weekend days and month calendar are plant settings; P6 6.1a (`0daa82f7`): month close writable |
| tzdata check only `Asia/Tehran` | `domain/calendar/tzdata-check.ts:6-13` | Other zones unchecked | P1 1.6 (`39921da7`): every zone in use is checked |
| Day start `06:00`; A/B/C 06–14–22 draft | `calendar/default-site.ts:6`; `periods/loss-accounting-policy.ts:24`; `src/features/plans-profiles-calendars/model/calendar-draft.ts:44-58` | Site day start not editable | P1 1.5 (`33531f8f`): the calendar version owns the day start; the site copy is dropped in P8 8.2c (`a1dc6377`) |
| IRR + USD seeded; IRR/USD lists | `valuation/valuation-policy.store.ts:30`; `domain/rca/rca-policy.ts:30`; `exports/pdf/pdf-model.ts:8`; `src/features/display-currency/display-currency-store.ts:7` ✔ | EUR / SAR / INR plants refused | P2 2.2–2.8: USD only; one reporting-currency list since P8 8.2b (`be1af469`) |
| Currency decimals IRR 0 / USD 2 / else 2 | `domain/valuation/currency-minor-units.ts:6-11` | JPY, KWD wrong | P2: moot (USD only) |
| UoM `'t'` default; "Tonnes" labels | `domain/events/declared-figures.ts:26,79`; `feeds.decoder.ts:111`; `src/features/event-hub/components/reason-split-section.tsx:13` | kg / bbl / m³ plants mislabelled | P5 5.4 (`ae95093d`): a unit is required on every quantity and checked |
| PI as default primary source | `periods/policy-bodies.ts:24-35` | Non-PI plant starts misconfigured | P3 3.9 (`959e7b20`): MQTT for new plants; PI deleted in P8 8.1a (`be2dcd09`) |
| Disposition classes polymer-style (6) | `domain/actuals/period/quality-classes.ts:13-29` | Food / cement classes impossible | open: not in the fix plan |
| Transition context column `catalyst_family` | `profiles/entities/transition-standard.entity.ts:97-103` | Polymer wording | open: not in the fix plan |
| `marun/hdpe/...` MQTT templates; "extruder", "HDPE" in setup UI; `marun.png` PDF fallback | `src/features/integration-console/mqtt/model/feed-templates.ts:70-73`; `src/features/equipment-setup/setup-steps.ts:32-33`; `exports/pdf/report-pdf-kit.ts:117` | Pilot branding | P3 3.10 (`3868f1c9`): templates removed; setup wording and the `marun.png` fallback in P8 8.2e (`75ec8915`) |
| Fixed formats, English only | `src/lib/dates/intl-cache.ts:9-28`; `src/features/ux-kit/format/decimal.ts:44-46`; `index.html:3` | Non-English, 12 h, `1.234,5` locales | deferred by decision 28 (multi-language) |

---

## 10. Doc / code gaps that matter

| Doc says | Code does | Status |
|---|---|---|
| CLAUDE.md, guide §86: users can switch to IRR | Switch disabled ✔ (`display-currency-store.ts:17`) | corrected in 8.3b (CLAUDE.md change approved and applied by the owner, 8 Dec) |
| CLAUDE.md: week start defaults to Saturday | Monday unless Tehran / persian | corrected in 8.3b (CLAUDE.md change approved and applied by the owner, 8 Dec) |
| CLAUDE.md: plant date/time format setting | Does not exist | corrected in 8.3b (CLAUDE.md change approved and applied by the owner, 8 Dec) |
| CLAUDE.md: `DOWNTIME_AND_LOSS_ACCOUNTING_GAP_ANALYSIS.md` = verified gaps | Superseded v1; server now has classes, MTBF, KPIs | corrected in 8.3b (CLAUDE.md change approved and applied by the owner, 8 Dec) |
| Guide §5.5: contribution margin is default view | New plants seeded `economic_impact` | corrected in 8.3 |
| Guide: only transition overrun is a loss | Capacity ledger always books allowance; plan ledger drops it only under `planned` | corrected in 8.3 |
| Guide: impact / OEE codes set loss kind and component | Impact code = cost/h; OEE code not linked to engine | corrected in 8.3 |
| Guide §2.3: calendar system is display only | Drives report month buckets | corrected in 8.3 |
| `MQTT_FEEDS_PAYLOADS.md`: same revision, new numbers → `order_conflict` | Dropped as duplicate (I01) | corrected in 8.3 |
| `MQTT_OT_CONTRACT.md`: Forge alarms on missed cadence; rejects future timestamps | Neither exists for `feeds` (I09, I15) | corrected in 8.3 |
| `site.entity.ts:6`: one site per plant | Sites API creates more | corrected in P1 1.5 (`33531f8f`): the entity comment says one default site per plant |

---

## 11. Totals

| Severity | Count | IDs |
|---|---|---|
| S1 wrong numbers | 37 | F01–F06, F09, F11 · T01–T04, T06, T07, T11 · P01–P06 · I01–I05, I08, I13 · D01–D04, D06–D09, D13 |
| S2 cannot configure / blocks | 23 | F07 · T05, T08–T10 · P07, P08 · I06, I07, I09–I12, I14–I16 · D05, D11 · C01–C03, C05, C07 |
| S3 global readiness | 6 + §9 | P09, P10, I18, D12, C06, C08 + every row of §9 |
| S4 hygiene | 10 | F08, F10, F12 · T12–T14 · I17 · D10, D14 · C04 |

---

## 12. Status after the foundation fix

Status on `fix/foundation`: P0–P8 merged (P7 `d78ce39c`; 8.2d `cb81bcc1`, the last P8 lane); the combined P7 + P8 exit (8.4) closes the branch. Sources: [07_BUILD_CHECKLIST.md](07_BUILD_CHECKLIST.md), [08_PHASE_LOG.md](08_PHASE_LOG.md), `plans/DECISIONS.md`, `git log`. Test paths: backend relative to `server/pro-act-backend/`, frontend start with `src/features/`. Commits are the task commits on `fix/foundation`, review fixes included.

Status words: **fixed** (the code no longer has the fault and a test pins it) · **moot** (the feature that had the fault is gone) · **partly fixed** (part of the fault stays, by decision) · **deferred by decision 28** (out of scope for now).

| ID | Status | Phase task | Commit(s) | Test that pins it |
|---|---|---|---|---|
| F01 | fixed | P5 5.7a, 5.7b | `35f18ea8`, `45f92c69`, `a0f7be15`, `a12b7843` | `src/v2/reports/plant-total.spec.ts`; `test/integration/plant-total.int-spec.ts` |
| F02 | fixed | P5 5.7b | `a0f7be15` | `src/domain/accounting/site-consolidation.spec.ts`; `test/integration/plant-flow.int-spec.ts` |
| F03 | fixed | P7 7.7c | `f392822f` | `src/periods/baseline-recalc-scope.spec.ts`; `test/integration/flow-recalc.int-spec.ts` |
| F04 | partly fixed: starvation by feed share and by upstream slowdowns; blocked downstream deferred (OD1, owner 30 Nov) | P7 7.7b | `d52871f7`, `4d746574` | `test/fixtures/flow-shares-buffers.spec.ts`; `test/integration/plant-flow.int-spec.ts` |
| F05 | fixed | P7 7.7b | `d52871f7`, `860fd4e7`, `3c4f8367` | `test/fixtures/flow-shares-buffers.spec.ts`; `test/fixtures/flow-buffer-continuous.spec.ts` |
| F06 | fixed | P7 7.7a | `ba0ed1ec`, `4d746574` | `test/fixtures/flow-first-out.spec.ts`; `src/domain/accounting/flow-propagation.spec.ts` |
| F07 | fixed | P4 4.2a, 4.2b | `98c7f5ae`, `15f0e9ae` | `src/domain/cadence/unit-cadence.spec.ts`; `test/integration/declared-accounting-cadence.int-spec.ts` |
| F08 | fixed | P7 7.1 | `6324508b`, `84976181`, `f0236fb8` | `src/periods/retired-units.spec.ts`; `test/integration/unit-retirement.int-spec.ts` |
| F09 | fixed (flagged `stream_time_without_run`, capacity unchanged) | P7 7.7c | `f392822f` | `test/fixtures/streams-uncovered.spec.ts` |
| F10 | fixed | P4 4.10b | `bd319542`, `56cdb258` | `src/features/accounting-mode/use-loss-accounting-mode.test.tsx`; `src/features/settings/cadence/cadence-card.test.tsx` |
| F11 | fixed | P5 5.8 | `5fb4d715`, `9c78939a` | `src/v2/reports/product-lines-sql.spec.ts`; `test/integration/product-filter.int-spec.ts` |
| F12 | fixed | P7 7.1 | `6324508b` | `src/asset/asset-unit-uuid-hygiene.spec.ts`; `test/integration/asset-unit-fk.int-spec.ts` |
| T01 | fixed | P4 4.4 | `51f796e9` | `src/domain/periods/period-builder.spec.ts`; `test/integration/period-builder.int-spec.ts` |
| T02 | fixed | P4 4.4, 4.10a | `51f796e9`, `c12c859e` | `src/domain/periods/period-builder.spec.ts`; `test/integration/day-accounted.int-spec.ts` |
| T03 | fixed | P4 4.4 | `51f796e9` | `src/domain/periods/period-builder.spec.ts` |
| T04 | fixed | P5 5.9 | `90ffaa94` | `src/periods/exclusion-sync.spec.ts`; `src/domain/accounting/exclusion-spans.spec.ts` |
| T05 | fixed | P1 1.5 | `33531f8f`, `8dfc0db3`, `034b733c` | `src/domain/calendar/day-start-conflicts.spec.ts`; `test/integration/calendar-day-start-span.int-spec.ts` |
| T06 | fixed | P1 1.5 | `33531f8f` | `src/domain/calendar/calendar-write-rules.spec.ts` |
| T07 | fixed | P4 4.5 | `705b877b` | `src/domain/periods/rebuild-plan.spec.ts`; `test/integration/calendar-rebuild.int-spec.ts` |
| T08 | fixed | P4 4.5 | `705b877b` | `test/integration/cadence-switch.int-spec.ts` |
| T09 | fixed | P7 7.2a | `85813d95` | `src/domain/calendar/override-in-force.spec.ts`; `src/calendar/calendar-resolution.spec.ts` |
| T10 | fixed | P7 7.2b | `a2c0ad3d`, `a482c0d6`, `b1a485f5` | `src/domain/calendar/rotation-conflicts.spec.ts`; `test/integration/crew-rotations.int-spec.ts` |
| T11 | moot (USD only, no FX) | P2 2.4a, 2.4b | `48fb1ae9`, `5a3a5a9e` | `src/valuation/run-valuation-context.spec.ts` |
| T12 | fixed | P1 1.6 | `39921da7` | `src/close/month-context.spec.ts` |
| T13 | fixed (calendar versions carry no zone since P8 8.2c) | P1 1.4, P8 8.2c | `4d824264`, `fb7b953a`, `a1dc6377` | `src/v2/calendars/calendar-version-v2.dto.spec.ts`; `test/integration/calendars-plant-zone.int-spec.ts` |
| T14 | fixed | P1 1.7 | `9b6a150a` | `src/close/month-context.spec.ts`; `test/integration/work-reminder-notifications.int-spec.ts` |
| P01 | fixed (decision 20: transition time is a loss against plan) | P5 5.1 | `fc896992`, `cb0e60db` | `test/fixtures/transition-loss.spec.ts`; `test/integration/grade-transitions.int-spec.ts` |
| P02 | fixed | P5 5.2 | `b21c7992`, `08bc61c1` | `src/plans/plan-overlap.spec.ts`; `test/integration/plan-overlap-unit.int-spec.ts` |
| P03 | fixed | P5 5.3b | `4cd6f6cd`, `454efde9` | `src/periods/slice-plan-evidence.spec.ts`; `test/integration/grade-transitions.int-spec.ts` |
| P04 | fixed | P5 5.4 | `ae95093d` | `src/domain/accounting/grade-transition.spec.ts`; `src/domain/units/uom.spec.ts` |
| P05 | fixed | P5 5.4 | `ae95093d` | `src/domain/events/declared-figures.spec.ts`; `src/domain/accounting/declared-ledger.spec.ts` |
| P06 | fixed | P4 4.9 | `b425cc24` | `test/fixtures/declared-accounting.spec.ts`; `test/integration/declared-accounting.int-spec.ts` |
| P07 | fixed | P7 7.3a | `2d44f33a`, `35a2f33f`, `e08dbea1` | `src/profiles/carry-rates.spec.ts`; `test/integration/profiles-carry-rates.int-spec.ts` |
| P08 | fixed | P7 7.3b | `964cdd19` | `src/periods/slice-plan.spec.ts` |
| P09 | moot (USD only) | P2 2.2 | `62b32bdf` | `src/domain/valuation/reporting-currency.spec.ts` |
| P10 | moot (no FX) | P2 2.4a, 2.4b | `48fb1ae9`, `5a3a5a9e` | `src/v2/openapi-v2.spec.ts` (no `/v2/fx-rates` route); `src/valuation/run-valuation-context.spec.ts` |
| I01 | fixed | P3 3.5 | `f138dc6f` | `src/intake/adapters/mqtt/gateway/handlers/gateway-message.spec.ts` (same revision, other content → `order_conflict`) |
| I02 | fixed | P3 3.5 | `f138dc6f` | `src/intake/source-object-ordering.spec.ts`; `test/integration/mqtt-gateway-ordering.int-spec.ts` |
| I03 | fixed | P3 3.3b, 3.5 | `f7eccfd7`, `f138dc6f` | `src/intake/events/event-ingest.service.spec.ts` (lookup by tenant, connection and id) |
| I04 | fixed | P5 5.10 | `3286b66e` | `src/domain/actuals/period/output-origin.spec.ts`; `test/integration/periods-actuals.int-spec.ts` |
| I05 | moot: dropped at the P5 exit (D-P5-10, the field catalogue is legacy intake only); the catalogue went with P8 8.1d | P8 8.1d | `71b85348` | `src/intake/legacy-intake-removed.spec.ts` (no mapping module left); `test/integration/legacy-intake-removed.int-spec.ts` |
| I06 | fixed | P3 3.9 | `959e7b20` | `src/domain/actuals/period/manual-candidate.spec.ts` |
| I07 | fixed (the stale rule is removed) | P3 3.9 | `959e7b20` | `src/domain/actuals/period/authority.spec.ts` |
| I08 | fixed (5.13a-b, 8 Dec: paged quantification with run-length provenance, figures unchanged; ACTUALS 2.8.0; PERIOD_SAMPLE_MAX_TOTAL stays 2 000 000 (`too_many_samples`); stored provenance lists keep 50 000 entries each, figures never depend on that cap) | P5 5.13a, known-items 5.13a-b | `dccb8a77`, `0f045e50`, `d451cd66`, `51547595`, `8d87174a` | `src/periods/signal-inputs.loader.spec.ts` (page sizes 1, 2, 7, every size to the full count, property); `src/domain/actuals/provenance-equality.spec.ts` (equal to the per-step engine); `src/periods/stored-provenance.spec.ts` (cap leaves figures alone); `test/integration/actuals-sample-paging.int-spec.ts` (page-cut equality on proact_test) |
| I09 | fixed | P3 3.5 | `f138dc6f` | `src/intake/adapters/mqtt/gateway/gateway-time-rules.spec.ts` |
| I10 | fixed | P4 4.1, 4.6, 4.6b | `878377e2`, `9fb84764`, `dcc5254f` | `src/domain/accounting/declared-match.spec.ts`; `test/integration/declared-match.int-spec.ts` |
| I11 | fixed | P3 3.5 | `f138dc6f` | `src/intake/normalization/transient-error.spec.ts`; `src/intake/normalization/normalization.service.spec.ts` |
| I12 | fixed | P5 5.13b | `752de61a`, `65f39441` | `src/periods/late-windows.spec.ts` |
| I13 | fixed | P3 3.8b | `cbfbacf1` | `src/periods/period-signal-summaries.spec.ts`; `test/integration/actuals-sample-horizon.int-spec.ts` |
| I14 | moot: the PI pull runner and its jobs are deleted (P3 3.2 stopped claiming them, `87192446`) | P8 8.1a | `be2dcd09` | `src/intake/legacy-intake-removed.spec.ts` (no PI connector code left); `test/integration/legacy-intake-removed.int-spec.ts` |
| I15 | fixed | P3 3.7 | `dd15043d`, `dcc5254f` | `src/intake/adapters/mqtt/gateway/monitoring/feed-conditions.spec.ts`; `test/integration/mqtt-feed-monitor.int-spec.ts` |
| I16 | fixed | P3 3.8a | `2afb4cea` | `src/intake/partitions/raw-partitions.service.spec.ts`; `test/integration/raw-retention.int-spec.ts` |
| I17 | moot: external reports are deleted | P8 8.1b | `a6185dcd` | `src/intake/legacy-intake-removed.spec.ts` (no external-report code left); `test/integration/legacy-intake-removed.int-spec.ts` |
| I18 | fixed | P3 3.3b | `f7eccfd7` | `src/domain/reconciliation/declared-confirmation.spec.ts` (`CORRECTED` confirms) |
| D01 | fixed | P5 5.11 | `b5af175d` | `test/fixtures/first-out-occurrence.spec.ts` |
| D02 | fixed | P5 5.5 | `b2a1ab5d` | `src/accounting/reason-components-as-of.spec.ts`; `test/integration/declared-components.int-spec.ts` |
| D03 | fixed | P5 5.6 | `716b43d4` | `test/fixtures/oee-component-stops.spec.ts` |
| D04 | fixed | P5 5.12 | `cff6e83e` | `test/fixtures/ledger-kpi-parity.spec.ts`; `test/integration/maintenance-overrun.int-spec.ts` |
| D05 | fixed | P7 7.4 | `d07196f2` | `src/domain/rca/rca-triggers.spec.ts`; `test/integration/rca-trigger-occurrence.int-spec.ts` |
| D06 | fixed | P5 5.11 | `b5af175d` | `test/fixtures/derates.spec.ts` |
| D07 | fixed | P5 5.11 | `b5af175d` | `src/domain/accounting/derate-cap.spec.ts` |
| D08 | fixed | P5 5.12, 5.15 | `cff6e83e`, `bde945a7`, `822604a1`, `4db48bc5` | `src/domain/kpi/unknown-time.spec.ts`; `test/integration/downtime-unknown-time.int-spec.ts` |
| D09 | fixed | P5 5.12 | `cff6e83e` | `test/fixtures/ledger-kpi-parity.spec.ts` |
| D10 | fixed | P7 7.5 | `e9ca8c33` | `src/domain/kpi/calendar-basis.spec.ts`; `test/fixtures/stop-definition.spec.ts` |
| D11 | fixed | P7 7.6 | `4b074c6c` | `src/domain/codes/reason-code-usable.spec.ts`; `test/integration/reason-code-usable.int-spec.ts` |
| D12 | fixed | P7 7.6 | `4b074c6c` | `test/integration/verification-checklists.int-spec.ts` |
| D13 | fixed | P3 3.6 | `2e7e1ab4` | `src/intake/adapters/mqtt/gateway/gateway.decoder.spec.ts` (`TOPIC_NOT_ALLOWED`); the PI-frame pin went with P8 8.1d (`71b85348`) |
| D14 | fixed | P7 7.5 | `e9ca8c33`, `7836b855` | `src/domain/reliability/stop-definition.spec.ts`; `src/domain/reliability/stop-definition-hygiene.spec.ts` |
| D15 | fixed (withdrawn rows are system dismissals: `detail.dismissedBy` `trigger-reevaluation` / `event-retraction`) | demo days concern 1 | `48e19c9d`, `4ff6bf49` | `src/domain/rca/trigger-withdrawal.spec.ts`; `src/rca-case/triggers/rca-trigger.consumer.spec.ts`; `test/integration/rca-triggers.int-spec.ts` |
| C01 | fixed | P6 6.1a, 6.1b, 6.1c | `0daa82f7`, `af4f2c9d`, `6d327b60` | `src/v2/plant-policies/workflow-policies-v2.dto.spec.ts`; `test/integration/plant-policies-engine.int-spec.ts` |
| C02 | fixed (SuperAdmin may approve alone, recorded; N3 revised) | P6 6.2 | `c6b4c432` | `src/v2/approvals/approval-decision-rules.spec.ts`; `test/integration/super-admin-approval.int-spec.ts` |
| C03 | fixed | P6 6.3a, 6.3b | `bb37e993`, `60c28869` | `src/v2/equipment-setup/readiness-signoff.spec.ts`; `test/integration/equipment-readiness.int-spec.ts` |
| C04 | fixed | P6 6.3a, 6.3b | `bb37e993`, `60c28869` | `src/policies/no-first-use-seed.spec.ts` |
| C05 | fixed | P6 6.3a | `bb37e993` | `src/tenant/plant-provisioning.spec.ts` |
| C06 | deferred by decision 28 (scope chain: [03_TARGET.md](03_TARGET.md)) | — | — | — |
| C07 | fixed | P6 6.4a–6.4d | `7b58f516`, `0ddd5c4f`, `01b41c88`, `b869e8c1` | `src/policies/config-cleanup-hygiene.spec.ts`; `test/integration/config-cleanup-migrations.int-spec.ts` |
| C08 | fixed | P6 6.6 | `c923ab79` | `src/domain/notifications/work-reminder-policy.spec.ts`; `src/domain/plans/period-generator.spec.ts` |

| Status | Count | IDs |
|---|---|---|
| fixed | 69 | F01–F03, F05–F12 · T01–T10, T12–T14 · P01–P08 · I01–I04, I06–I13, I15, I16, I18 · D01–D15 · C01–C05, C07, C08 |
| moot | 6 | T11, P09, P10 · I05, I14, I17 (I05 dropped at the P5 exit; its catalogue, the PI runner and external reports deleted in 8.1d, 8.1a, 8.1b) |
| partly fixed | 1 | F04 (blocked downstream deferred, OD1) |
| deferred by decision 28 | 1 | C06 |

§9 rows carry their phase in its last column; §10 rows are corrected in 8.3 (CLAUDE.md lines in 8.3b, approved and applied by the owner on 8 Dec).
