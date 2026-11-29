# 03 · Target: configurable PLA & DA for any site

Goal: **a new plant anywhere is onboarded by configuration only — no code, no pilot values.**
Previous: [01_PLA_DA_PHILOSOPHY.md](01_PLA_DA_PHILOSOPHY.md) · [02_CURRENT_STATE.md](02_CURRENT_STATE.md) (fault IDs referenced below).

---

## 0. Design rules

| # | Rule | Fixes |
|---|---|---|
| R1 | Every business setting is **data**: versioned, effective-dated, maker-checker, audit-logged | C01, C02, C05 |
| R2 | **Scope chain with per-field inheritance**: deployment → industry template → organization → site → area → unit → asset class. A child overrides a field, never copies the whole body | C06, C08 |
| R3 | **One owner per setting.** Day start, time zone, week start, fiscal calendar live once, on the site | T05, T12, T13 |
| R4 | Pilot values are **template defaults**, never code (no `Asia/Tehran`, `06:00`, `'t'`, IRR/USD in logic) | 02 §9 |
| R5 | Loss is measured once at **accounting points**; equipment and product are **dimensions** | F01, F11 |
| R6 | Any OT cadence accepted; grain per accounting point ≥ data cadence; estimates flagged | I08, I10, 02 §5.2 |
| R7 | One definition per concept (stop, failure, availability, month) used by ledger, KPI, gate, reminder, RCA | D04, D06, D08–D10, D14 |
| R8 | Configuration changes show their **recalculation impact** before approval | F03, T07 |
| R9 | Readiness is a **gate**, not advice: a unit cannot go live with a failing check | C03, 02 §8 |
| R10 | Every number reproducible: same inputs + same config versions = same result | already true for runs; extend to config |

---

## 1. Target configuration model

```mermaid
flowchart TB
  subgraph Org[Organization]
    LIB["Standard libraries<br/>reason tree · failure dictionary · product catalogue · UoM · templates"]
  end
  Org --> SITE["Site<br/>tz · day start · week start · fiscal calendar · locale · base currency · UoM system"]
  SITE --> AREA[Area]
  AREA --> UNIT["Unit / line<br/>role: process · constraint · finishing · utility · not accounted"]
  UNIT --> EQ["Equipment tree<br/>class per ISO 14224"]
  UNIT --> AP["Accounting point<br/>meter · grain · loss basis · boundary flag"]
  AP --> FLOW["Flow graph<br/>feed share · buffer · yield · UoM factor"]
  SITE --> CAL["Calendar profile<br/>shift pattern · crews · holiday calendar · shutdown windows"]
  UNIT --> RATE["Rate book<br/>AP × product/family × mode × rate kind"]
  UNIT --> TRANS["Transition matrix<br/>family default + pair override"]
  SITE --> SRC["Data bindings<br/>item · source · cadence · SLO · UoM · tz"]
  SITE --> POL["Policies (inherit per field)"]
```

| Object | New / change | Scope | Notes |
|---|---|---|---|
| Site | owns tz, day start, week start, fiscal calendar, weekend, locale, base currency, UoM system | site | single source (R3); editable before data, versioned after |
| Area / line | **new** level | site | ISA-95 order: enterprise → site → area → unit → equipment |
| Unit role | **new** field | unit | `process · constraint · finishing · utility · not_accounted` |
| Accounting point | **new** explicit object | unit (or area / site for plant-end) | meter binding, grain, loss basis, `boundary` flag (consolidation) |
| Equipment tree | parent asset, class from catalogue | unit | FK enforced (F12) |
| Product catalogue | family → grade → SKU, attributes, UoM, density | org, site eligibility | org products plannable |
| UoM catalogue | units + conversion factors (+ per-product density) | org | every quantity stored with UoM, converted at boundaries |
| Rate book | rate kinds per AP × product **or family** × mode; carry-forward on new version | unit | policy picks which kind is plan / capacity / OEE ideal (P07) |
| Transition matrix | family default + pair override; UoM-safe | unit | P04 |
| Calendar profile | shift-pattern template, crews (editable), shared holiday calendar (recurring), shutdown windows (own entity) | site / area / unit | T01–T10 |
| Data binding | per data item: source, transport, cadence, SLO, UoM, payload tz, id namespace | AP / unit | I03, I10, I15 |
| Policy | every kind writable; per-field inheritance; impact preview | chain R2 | C01, C06 |

---

## 2. Accounting level — configurable, one rule

**Rule:** quantity loss is booked **only** at accounting points. Every stop anywhere is a **cause** with an origin (unit / equipment). Site total = Σ accounting points flagged `boundary`.

| Site says | Configure | Ledger(s) | Equipment | Product |
|---|---|---|---|---|
| "We only meter the end of the plant" | 1 AP at site/area level, `boundary` | 1 | origin of every cause | slices by running grade |
| "Each extruder is a line" (parallel) | 1 AP per line, all `boundary` | N | origin within line | slices per line |
| "Reactor feeds extruder via silo" (series) | AP on the constraint (`boundary`); upstream unit = `process`, not boundary | 1 (or N for analysis, never summed) | upstream stop counts while buffer empty | slices at constraint |
| "We want loss per equipment" | no extra ledger — report = Σ lines by origin equipment | — | dimension | — |
| "We want loss per product" | always on — report = Σ lines by slice product | — | — | dimension |

```mermaid
flowchart LR
  subgraph A["Site A: plant-end"]
    a1[Unit 1] --> a2[Unit 2] --> aAP(("AP ★ boundary"))
  end
  subgraph B["Site B: parallel lines"]
    b0[Feed] --> b1(("Line 1 AP ★"))
    b0 --> b2(("Line 2 AP ★"))
  end
  subgraph C["Site C: series + buffer"]
    c1["Reactor (process)"] --> cb[(Silo)] --> c2(("Extruder AP ★ constraint"))
  end
```

| Consolidation requirement | Target |
|---|---|
| Statement, loss tree, trends, bad actors, valuation | all use the `boundary` rule — no blind Σ units (F01) |
| Flow propagation | feed shares, fractional upstream, **blocked** downstream, buffer draw-down and refill, first-out across upstream stops (F04–F06) |
| Recalc | full downstream closure, one depth limit (F03) |
| Org roll-up | Σ site totals in a common UoM / currency |

---

## 3. Time

| Setting | Target | Fixes |
|---|---|---|
| Day start | one value on the site; calendar versions inherit; validator: day start must be a shift boundary | T05, T06 |
| Shift patterns | template library: 3×8, 2×12, 4-crew DuPont, 2-2-3 Panama, Continental, 5-shift; per site / area / unit | — |
| Crews | editable, overlap-checked, matched by shift **slot**, not name | T02, T10 |
| Holidays | shared calendar per country/region, recurring rules, inherited | — |
| Planned shutdowns | own entity (window, unit scope, reason, approval); no calendar republish | T01 |
| Calendar change | regenerates instances **and** periods not yet approved; `is_excluded` recomputed | T04, T07 |
| Unit override | endable (`effective_to` settable on a new version) | T09 |
| Grain | per AP: `shift · day` (+ `hour` optional); switch **both ways** at a production-day boundary; keeps holidays, shutdowns, crews; regenerates plan leaves | T01, T03, T08 |
| Daily period | identified by grain on the period, not by `≥ 23 h` | T03 |
| Fiscal calendar | site: Gregorian, Persian, Hijri; fiscal year start; 4-4-5 / 13-period; weekend days explicit | T11, T12, 02 §9 |

```mermaid
flowchart LR
  TPL[Pattern template] --> CAL[Calendar profile] --> SI[Shift instances]
  HOL[Holiday calendar] --> CAL
  SD[Shutdown windows] --> SI
  SI --> PER["Periods per AP (grain)"]
  PER -->|"change? → impact preview → regenerate unapproved"| PER
```

---

## 4. Products, grades, plans, rates

| Topic | Target | Fixes |
|---|---|---|
| Running product | from evidence in priority order: grade signal → MES order → `grade_transition` event → plan → default. Evidence splits slices | P03 |
| Plan input | manual, CSV, ERP/APS API; any granularity (month / week / day / shift) distributed by rule | — |
| Plan overlap | per AP and stream mode (single-stream = per AP) | P02 |
| Transition in plan | generator subtracts standard transition time when policy = `planned` (or default `loss`) — generator and ledger agree | P01 |
| Rates | rate book with family defaults; carried forward on profile supersede; plan approval requires approved rates | P07, setup |
| UoM | every quantity typed; conversion via catalogue; case-insensitive codes; no `'t'` default | P04, P05 |
| Quality classes | template per industry (polymer, food, cement, discrete), editable | 02 §9 |
| Valuation | price per product × market; site base currency; any ISO 4217 with correct minor units; FX triangulation via base | P09, P10, 02 §9 |
| Product-level PLA | loss tree, statement, valuation group by product / family | F11 |

---

## 5. OT data

### 5.1 Data bindings (one per data item per AP)

| Field | Values |
|---|---|
| Item | good qty · gross qty · scrap · state · stop · declared loss · quality result · plan · inventory |
| Transport | MQTT · PI · OPC UA · REST push · file drop · SQL pull |
| Shape | counter · rate · total over window · event |
| Cadence | continuous · hour · shift · day · event |
| Expected arrival (SLO) | e.g. "day total by 07:30 plant time" |
| UoM, payload time zone, id namespace | per binding (I03, I10) |
| Status vocabulary | mapped to `reported / confirmed / revised` (I18) |

### 5.2 Cadence × grain rules

| Data cadence vs AP grain | Behaviour |
|---|---|
| Finer | aggregate (no sample cap — server-side summarisation, I08) |
| Equal | use directly; window matched by production date + plant day, not exact UTC equality (I10) |
| Coarser | prorate by scheduled time minus stops, mark `estimated`; or refuse per policy |
| Late within open revision | recompute |
| Late after approval | change proposal / restatement — at any age (I12) |

### 5.3 Ingestion correctness and SRE

```mermaid
flowchart LR
  SRC[OT] --> IN["Intake<br/>id = namespace + event_id<br/>order = revision, then time"] --> NORM["Normalise<br/>retry with backoff → DLQ"] --> STORE[(Raw + events + samples)]
  STORE --> ACT[Actuals] --> RUN[Engine]
  MON["Monitors<br/>freshness · completeness · lag · quarantine rate · DLQ"] -.alerts.-> OPS[On-call / plant]
  IN -.metrics.-> MON
  NORM -.metrics.-> MON
```

| Requirement | Target | Fixes |
|---|---|---|
| Ordering | revision first, time as tie-break; same revision + different content → `conflict`, never dropped | I01, I02 |
| Identity | event id scoped by binding / connection | I03 |
| Source authority | ranks event sources too (PI vs MQTT vs manual); `manual` produces a candidate | I04, I06 |
| Field semantics | catalog maps `GoodQty` → good, not gross | I05 |
| Time rules | skew / max-age on every profile | I09 |
| Failures | transient handler errors retried; PI jobs auto-resume | I11, I14 |
| Retention | samples kept ≥ restatement horizon, or summarised per period before purge | I13 |
| Observability | SLO per binding, silence alerts, Prometheus metrics, health checks per feed | I15 |
| Growth | partition/prune identity tables; batch samples; broker session ≥ outage budget | I16 |

---

## 6. Downtime

| Topic | Target | Fixes |
|---|---|---|
| Reason library | org standard → site extension; applicability by unit / asset class; import / export; library release version | D12, 02 §6 |
| Leaf attributes | schedule class, A/P/Q/none component, impact mode, controllable, counts-as-failure — the **version in force at event time** used by **both** bases | D02, D03 |
| Write validation | leaf, active, effective codes only | D11 |
| Stop definition | per unit / asset class template: state tags, thresholds, debounce, micro-stop | — |
| State model | configurable state list and state → class (standby / no demand excludable) | 02 §6 |
| Planned windows | stop inside a shutdown window auto-classed planned; overrun handled identically by ledger and KPI | D04 |
| Allocation | first-out by occurrence start everywhere (ledger, KPI, flow) | D01, D06 |
| Derates | capped at capacity | D07 |
| Unknown state time | one rule for OEE and reports | D08 |
| Unmapped template | quarantined, never an automatic loss | D13 |
| One "stop", one "failure" | definitions in policy, used by gate, reminders, MTBF, RCA | D05, D10, D14 |
| Reminders, coding gates | site policy, writable | C01, C08 |

---

## 7. Policies, settings, localisation

| Item | Target |
|---|---|
| Policy kinds | all writable (incl. `month_close`, `reconciliation_sla`, `coverage_gate`, oee core, tolerance modes) |
| Sign-off | every policy that changes figures needs a second person |
| Inheritance | per-field override along R2; diff view "inherited vs overridden" |
| Impact preview | "approving this recalculates N periods on units …" |
| Seeding | from the chosen template at onboarding; never auto-approved; never on GET |
| Locale | site + user: language (i18n, RTL), date / time / number format, 12/24 h |
| Currency | site base currency; reporting currencies any ISO 4217; user display switch |
| UoM | site UoM system; display conversion |

---

## 8. Target onboarding (configuration → go-live)

```mermaid
flowchart TB
  T0["0 Pick template<br/>industry pack: polymer · refinery · cement · food · discrete"] --> T1
  T1["1 Site<br/>tz · day start · week · fiscal · locale · currency · UoM"] --> T2
  T2["2 Plant model<br/>areas · units + roles · equipment tree · flow graph"] --> T3
  T3["3 Accounting points<br/>meter · grain · basis · boundary"] --> T4
  T4["4 Calendar<br/>pattern · crews · holidays · shutdowns"] --> T5
  T5["5 Products + UoM<br/>catalogue · eligibility"] --> T6
  T6["6 Rates + transitions"] --> T7
  T7["7 Codes<br/>import standard library · applicability"] --> T8
  T8["8 Stop definitions + policies"] --> T9
  T9["9 Data bindings<br/>source · cadence · SLO · mapping"] --> T10
  T10["10 Source authority"] --> T11["11 Plan"] --> T12["12 Finance<br/>valuation · FX"] --> T13
  T13["13 Dry run<br/>replay 30 days history"] --> G{"Go-live gate"}
  G -->|pass| LIVE[Live]
  G -->|fail| T2
```

| Gate (blocks go-live) | Pass condition |
|---|---|
| Model | every accounting point has meter binding, grain, basis; boundary set consistent with flow graph |
| Calendar | day start on shift boundary; 90 days generated; holidays loaded |
| Rates | approved rate for every AP × product in the plan window |
| Codes | every leaf has class, component, impact |
| Data | every binding received data within its SLO for 7 days; quarantine < threshold |
| Dry run | coverage ≥ policy; unaccounted ≤ target on replayed days; no S1 flags |
| Finance | policy approved, FX present, no `not valued` on dry-run lines |

Also: **export / import / clone** of a site's configuration (JSON bundle, versioned) and **template diff** ("what this site changed from the industry pack").

---

## 9. Runtime end to end (target)

```mermaid
sequenceDiagram
  autonumber
  participant OT
  participant IN as Intake
  participant EV as Events / actuals
  participant EN as Engine
  participant WF as Workflow
  participant AN as Analytics / RCA
  OT->>IN: data per binding (any cadence)
  IN->>IN: order, dedupe, validate, quarantine
  IN->>EV: stops, outputs, declared, quality
  EV->>EN: period inputs (AP × shift/day × product slice)
  EN->>EN: shortfall → causes → unaccounted (plan + capacity ledgers)
  EN->>WF: draft revision + flags
  WF->>WF: shift submit → day certify → month close (gates from policy)
  WF->>AN: approved figures
  AN->>AN: Pareto, OEE, MTBF, RCA triggers (one definition each)
  OT-->>IN: late correction
  IN-->>EN: recompute open revision / restatement proposal
```

---

## 10. Roadmap

| Phase | Scope | Fault IDs | Exit criterion |
|---|---|---|---|
| **P0 — wrong numbers** | Fix S1 defects that hit the pilot today and any second site | P01, P02, P03, I01, I02, I05, D02, D03, D13, T01, T04, F01 (hide plant Σ until P3) | Replay of pilot month gives identical or explained deltas; new fixture per fault |
| **P1 — config completeness** | All policy kinds writable, 2-person sign-off, single day start, editable crews/overrides, readiness = gate, no writes on GET, no auto-approved seeds | C01–C05, C07, T05, T09, T10, D11 | Every setting in 02 §6–7 editable from UI with audit |
| **P2 — global basics** | UoM catalogue + conversion, ISO 4217 currencies + base currency, locale formats, i18n + RTL, remove Tehran heuristics | 02 §9, P04, P05, P09, P10, I18, D12, C06, C08 | Onboard a fictional EU plant (EUR, kg, `1.234,5`, Mon week, German) with no code change |
| **P3 — accounting model** | Area level, unit role, explicit accounting points + boundary, consolidation in every report, flow v2 (shares, blocked, buffer draw-down), product / equipment dimensions | F01–F11, D01, D06–D09 | Series + parallel test plants: site total = Σ boundary APs, no double count |
| **P4 — time v2** | Pattern templates, holiday calendars, shutdown entity, two-way grain switch, fiscal calendars, regenerate unapproved periods | T01–T08, T11, T12 | Grain round-trip on a test unit with holidays and crews intact |
| **P5 — OT breadth + SRE** | Data bindings with cadence/SLO, id namespaces, authority across event sources, retries, monitoring, retention, extra adapters (OPC UA, REST, file) | I03–I18 | SLO dashboard; silence alert within 1 SLO window; chaos test (broker down 2 h) loses nothing |
| **P6 — onboarding** | Industry packs, wizard with gates, dry-run replay, config export / import / clone | 02 §8 | New site live in < 2 weeks by a configurator, no developer |

---

## 11. Acceptance scenarios (must work without code changes)

| Scenario | Exercises |
|---|---|
| Iran HDPE (pilot): day grain, declared, Sat week, Jalali, IRR/USD, t | current behaviour preserved |
| EU food plant: 2 × 12 h, 4 crews, EUR, kg, `1.234,5`, German UI, PI hourly totals, plant-end accounting | locale, currency, UoM, plant-end AP, hourly cadence |
| Gulf refinery: Fri–Sat weekend, Hijri display, USD + SAR, bbl and m³, 3 parallel trains, DCS counters, shift grain | weekend, fiscal, UoM conversion, parallel APs |
| Cement plant: kiln = constraint, raw mill upstream with silo, t, monthly fiscal 4-4-5 | constraint AP, buffer draw-down, fiscal calendar |
| Discrete line: units (pcs), cycle-time rates, micro-stops 30 s, OPC UA state tags | count UoM, cycle-time rate basis, stop definition template |
