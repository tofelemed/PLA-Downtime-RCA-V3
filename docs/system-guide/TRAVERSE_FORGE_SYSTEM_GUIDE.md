# Traverse Forge — PLA & DA System Guide

How the production loss accounting (PLA) and downtime analysis (DA) application works, from an MQTT message to an approved, valued period. The guide also shows how to set up a new plant and how to run the whole chain by hand.

| | |
|---|---|
| Code baseline | `main` at 1c3fd4e6 (9 Dec 2026) |
| Engines | ACCOUNTING 2.16.2 · KPI 2.14.7 · ACTUALS 2.8.0 · VAL 2.10.0 |
| Conventions | Times stored in UTC, shown in the plant time zone · intervals half-open `[start, end)` · durations in seconds · money in USD only · week start and weekend days are plant settings (default Saturday; Thursday + Friday) |
| Examples | Each part has its own worked example: part 3 uses 400 USD/t and 12.5 t/h; parts 5 and 6 use the invented PLANT-X at 300 USD/t and 10.5 t/h. The numbers are not meant to carry over between parts. |
| Sources | Every formula and rule cites `path:line`. Backend paths are under `server/pro-act-backend/src/`, frontend paths under `src/`. If this guide and the code disagree, the code wins. |
| Recent additions | Two API processes behind nginx (sign-in rate limit shared in Postgres), and the `/periods/:id` page for a period without a plan. Parts 1–6 describe the code before these two; the citations still hold. |

## Contents

1. [Architecture](#1-architecture): processes, modules, request path, data model, jobs, configuration
2. [MQTT intake pipeline](#2-mqtt-intake-pipeline): topics, payloads, validation, quarantine, events and samples, recalculation
3. [PLA calculations](#3-pla-calculations): plan, actual, shortfall, attribution, OEE, valuation, revisions, approval, with a worked day
4. [DA calculations](#4-da-calculations): stop lifecycle, coding, availability, MTBF/MTTR, Pareto, equivalent downtime, RCA triggers, with a worked day
5. [New plant setup](#5-new-plant-setup): configure a plant from zero, step by step, with example inputs
6. [Manual run-down](#6-manual-run-down): publish one day of payloads by hand and check every screen and number
- [Appendix A. Code gaps found while writing this guide](#appendix-a-code-gaps-found-while-writing-this-guide)

## The system on one page

```mermaid
flowchart LR
  PI["PI historian"] --> GW["PI to MQTT gateway (data engineering)"]
  GW --> BR["MQTT broker"]
  BR -->|subscribe| IN["Intake: validate, dedup, map tags to units"]
  IN -->|reject| Q["Quarantine and ingestion exceptions"]
  IN --> EV["Production events: stops, losses, declared figures"]
  IN --> SM["Signal samples: rates, totals"]
  EV --> OB["Outbox"]
  SM --> OB
  OB --> JOB["Worker: recalculate the affected periods"]
  JOB --> ACT["ACTUALS: actual production, coverage"]
  ACT --> ACC["ACCOUNTING: shortfall, attribution, unaccounted"]
  ACC --> KPI["KPI: OEE, availability, MTBF"]
  KPI --> VAL["VAL: USD valuation"]
  VAL --> REV["Period revision"]
  REV --> APR["Review and approval"]
  APR --> MC["Month close"]
  EV --> DA["DA: coding, verification, Pareto, bad actors"]
  DA --> RCA["RCA triggers and investigations"]
  ACC --> RCA
  OB --> RT["Realtime push to the browser"]
```

| Stage | Input | Output | Where in this guide |
|---|---|---|---|
| Configure | Plant, units, grades, rates, shifts, policies, prices, MQTT connection | A plant ready for intake | [5](#5-new-plant-setup) |
| Intake | MQTT messages | Events, samples, quarantine rows | [2](#2-mqtt-intake-pipeline) |
| Calculate | Events, samples, plan or declared target | Period revision with statement, KPIs and USD value | [3](#3-pla-calculations), [4](#4-da-calculations) |
| Decide | Revision | Coded and verified stops, an approved period, month close, RCA | [3](#3-pla-calculations), [4](#4-da-calculations), [6](#6-manual-run-down) |


---

# 1. Architecture

Runtime picture of Traverse Forge as it is on `main` (7559046c): the processes, the stores, how a request is checked, the core tables, the background jobs and the configuration.

How to read the sources: backend paths are relative to `server/pro-act-backend/src/`, `web:` paths are under the frontend repo root, and `/` paths are repo-root files. `file:line` points at the declaration.

## 1.1 Containers and processes

```mermaid
flowchart LR
  subgraph Browser
    UI["React SPA (TanStack Query)"]
  end
  subgraph Frontend["frontend container: nginx :8080 (host 8070)"]
    NG["nginx: static build, proxy /api and /socket.io"]
  end
  subgraph Backend["proact-backend image"]
    API["API process: PROCESS_ROLE=api, HTTP :4004"]
    WRK["Worker process: PROCESS_ROLE=worker, probes :4005"]
  end
  PG[("PostgreSQL: tenants, events, periods, runs, outbox")]
  BR["MQTT broker (owned by data engineering)"]
  PI["PI to MQTT gateway (data engineering)"]

  UI -- "HTTPS /api/v1, /api/v2" --> NG
  UI -- "Socket.IO /realtime" --> NG
  NG --> API
  API -- "SQL, row-level security" --> PG
  WRK -- "SQL: jobs, intake, outbox relay" --> PG
  PI -- publish --> BR
  WRK -- "subscribe (MQTT 5, QoS 1)" --> BR
  API -- "tails outbox rows" --> PG
```

| Container / process | Role | What runs there | Source |
|---|---|---|---|
| `frontend` | nginx serving the Vite build; proxies `/api` and `/socket.io` to the backend, so the browser stays same-origin | static files only | `/docker-compose.yml:245`, `/docker/nginx/default.conf.template:38`, `:53` |
| `backend` | API process, `PROCESS_ROLE=api` | HTTP controllers, guards, Swagger, Socket.IO gateways, realtime feed. Applies pending migrations on boot (`DB_MIGRATIONS_RUN=true` in compose). No cron jobs | `/docker-compose.yml:194-221`, `bootstrap-api.ts:22`, `common/scheduling/scheduler.module.ts:16` |
| `worker` | Worker process, `PROCESS_ROLE=worker` | Every cron / interval job, the MQTT subscriber host, the outbox relay and all its consumers (normalisation, recalculation, stop events, RCA triggers, notifications). No HTTP API except the probes. Never migrates | `/docker-compose.yml:223-243`, `worker.module.ts:36`, `bootstrap-worker.ts:14` |
| `postgres` | the one database | all state, the raw message store and the outbox | `/docker-compose.yml:142` |
| `mqtt` | dev Mosquitto broker (the plant broker in production) | Traverse Forge only subscribes; publishing from PI is the data engineering team's | `/docker-compose.yml:310` |
| `kafka` | present in compose, not used: the outbox is bound to the in-process bus (see 1.3) | — | `/docker-compose.yml:259`, `common/outbox/outbox.module.ts:24` |

`PROCESS_ROLE` (`config/schema/jobs.config.ts:10`, default `all`):

| Value | HTTP API | Schedulers, MQTT host, outbox relay | Typical use |
|---|---|---|---|
| `api` | yes | no (ScheduleModule not loaded) | compose `backend` |
| `worker` | no (Nest application context, entry `worker.ts`) | yes | compose `worker` |
| `all` | yes | yes | `npm run start:dev` on a laptop |

Pending: an unmerged branch runs two API processes behind nginx. It is not on `main` and not described here.

## 1.2 Backend module map

Each feature is one folder under `src/` (`*.module.ts`, controller, service, entity, `dto/`). `/api/v2` controllers live in `v2/<area>/` and call the feature services. Pure maths lives in `domain/<area>/`, with no Nest and no DB.

| Module (folder) | Responsibility |
|---|---|
| `auth`, `auth/access`, `users`, `roles`, `organization`, `tenant` | Sign-in (JWT access + refresh), roles and user scopes, the guard chain, organisations and tenants (one tenant = one plant) |
| `unit`, `asset`, `plant-model`, `product` | Units, equipment (assets under a unit), plant flow map and buffers, products |
| `calendar`, `cadence` | Sites, calendar versions, shift instances (90 days ahead), crews; the PLA cadence (shift or day per unit) |
| `profiles`, `plans`, `production-plan` | Versioned production profiles and rates; plan versions and plan periods; the v1 plan header |
| `intake` (+ `intake/adapters/mqtt`) | Connections, MQTT subscriber, decoder, raw store, ordering, quarantine, replay, normalisation into events and samples ([2. MQTT intake pipeline](#2-mqtt-intake-pipeline)) |
| `signals` | Signal definitions (versioned, bound to a connection point) and `measurement_samples` |
| `production-event`, `event-operations` | Production events (loss, downtime, slowdown, quality, output, grade change) with an immutable revision history; split, merge, close, bulk coding |
| `stop-events`, `reliability` | State-derived stops and slowdowns, duplicate merge, stop incidents, unit impact; failure dictionary, standby |
| `periods` | Production periods per unit and shift/day, actuals jobs and runs, recalculation triggers, period sweep |
| `accounting` | Calculation runs: loss ledgers, KPIs and valuation of a period ([3. PLA calculations](#3-pla-calculations), [4. DA calculations](#4-da-calculations)) |
| `valuation` | `valuation_basis` policy versions and rates, USD only |
| `reconciliation`, `close` | Accounting revisions, reconciliation lines, two-person approval, change proposals and restatements; day certification and month close |
| `rca`, `rca-case`, `rca-*` | Investigations, triggers, causes, actions, knowledge base |
| `notifications`, `task`, `shift-notes` | Work-item notifications, SLA escalation, reminders; tasks; shift notes |
| `exports`, `audit-log`, `health`, `app-settings`, `realtime` | Export jobs, audit trail and request log, probes, settings, Socket.IO gateways and the outbox feed |
| `common` | Request context, idempotency, outbox / inbox, scoped queries, error filter, throttling, retention, scheduler wrapper, metrics |
| `database` | TypeORM data source, migrations, row-level security binding, numeric parsers |

Module imports: API `app.module.ts:49-90`; worker `worker.module.ts:37-77`.

## 1.3 Request path

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant N as nginx
  participant M as Middleware
  participant G as Guard chain
  participant I as Interceptors
  participant C as Controller
  participant S as Service
  participant DB as PostgreSQL
  B->>N: "POST /api/v2/... (Bearer, X-Tenant-Id, Idempotency-Key)"
  N->>M: proxy
  M->>M: "CorrelationId, RequestContext (anonymous), RequestLogger"
  M->>G: next
  G->>G: "Throttler, JwtAuthGuard, RolesGuard, ScopeGuard, WriteAccessGuard, TenantBindingGuard"
  G->>I: allowed
  I->>I: "Idempotency (replay or lock key), audit, money redaction"
  I->>C: "DTO validated (whitelist, forbidNonWhitelisted)"
  C->>S: "@Ctx() RequestContext"
  S->>DB: "scopedQuery(): tenant_id = ctx.tenantId, RLS app.tenant_ids"
  S->>DB: "domain write + outbox row, one transaction"
  S-->>B: "response (errors shaped by ApiExceptionFilter)"
```

| Step | What it does | Source |
|---|---|---|
| Middleware | `CorrelationIdMiddleware` → `RequestContextMiddleware` (opens an anonymous context; the JWT strategy fills in identity and tenant later) → `RequestLoggerMiddleware` | `app.module.ts:108-116`, `common/context/request-context.middleware.ts` |
| 1 `UserIpThrottlerGuard` | rate limit, 429 + `Retry-After`; per user when signed in, per IP otherwise (`THROTTLE_LIMIT` 300 per `THROTTLE_TTL_MS` 60 000) | `app.module.ts:94`, `config/schema/http.config.ts:59-67` |
| 2 `JwtAuthGuard` | validates the Bearer token; `@Public()` / `@PublicIf()` routes skip it. Every route is protected unless it opts out | `app.module.ts:95`, `auth/jwt-auth.guard.ts` |
| 3 `RolesGuard` | `@Roles(...)`; SuperAdmin passes everything, OrgAdmin everything but SuperAdmin; denials audited, 403 | `auth/guards/roles.guard.ts:17` |
| 4 `ScopeGuard` | `@ScopeParam()`: the tenant / site / unit id must be in the caller's scopes; a foreign id answers 404 so tenants cannot probe | `auth/guards/scope.guard.ts:19` |
| 5 `WriteAccessGuard` | read-only roles (`viewer`) get 403 `READ_ONLY_ROLE` on POST/PUT/PATCH/DELETE | `auth/guards/write-access.guard.ts:24-32` |
| 6 `TenantBindingGuard` | `@TenantBound()` v1 routes: a `tenantId` in body or query must be the acting tenant, else 403 `TENANT_MISMATCH` | `auth/guards/tenant-binding.guard.ts:37` |
| Acting tenant | `X-Tenant-Id` when selected and allowed, else the token tenant; never a query parameter | `auth/context/request-context.factory.ts:42` |
| Tenant scope in SQL | every v2 read starts with `scopedQuery()` (`tenant_id = :scopeTenantId`, plus unit limits); each pooled connection is bound to the caller's tenants for row-level security (`DB_RLS_TENANT_BINDING`, default on) | `common/query/scoped-query.ts`, `database/rls/tenant-session-binding.ts`, `config/schema/database.config.ts:88` |
| Idempotency | `@Idempotent()` commands: missing key 428; same key + same request returns the stored response with `Idempotent-Replayed: true`; same key + other request 409 `IDEMPOTENCY_MISMATCH`; concurrent 409 `IDEMPOTENCY_IN_PROGRESS`; keys kept 24 h | `common/idempotency/idempotency.interceptor.ts`, `common/idempotency/idempotency.service.ts:8` |
| Audit | global `AuditAutoLogInterceptor` logs every mutating request; `X-Client-Audited: true` is honoured only on `@ClientAudited()` routes | `audit-log/audit-log.module.ts:14`, `audit-log/audit-auto-log.interceptor.ts:81-106` |
| Money redaction | money fields are withheld for callers without the money capability | `app.module.ts:102` |
| Validation and errors | global `ValidationPipe` (whitelist + forbidNonWhitelisted: an undeclared field is 400); `ApiExceptionFilter` shapes errors, no stack traces | `common/http/configure-http-app.ts`, `common/filters/api-exception.filter.ts` |

Approval rule: normal users go through two-person approval; a super admin can set up everything without approval (owner rule). The approval maths is in [3. PLA calculations](#3-pla-calculations).

## 1.4 Realtime

```mermaid
flowchart LR
  W["Any writer (API or worker)"] -- "same transaction" --> OB[("outbox")]
  OB -- "poll id > floor, every REALTIME_POLL_MS" --> RF["RealtimeFeedService (API process)"]
  RF -- "route by tenant and unit" --> GW["ScopedRealtimeGateway /realtime"]
  GW -- "rooms tenant:id or tenant:id:unit:id" --> BR["Browser socket"]
  BR -- "invalidate TanStack Query keys" --> Q["Refetch over /api"]
```

| Fact | Value | Source |
|---|---|---|
| Feed | the API process tails committed `outbox` rows by id, whatever their relay state, so worker-written changes reach browsers too | `realtime/realtime-feed.service.ts:20-27` |
| Gaps | an id not yet visible is waited for `REALTIME_GAP_GRACE_MS` (10 s), then skipped | `realtime/outbox-tail.ts:1-10`, `config/schema/realtime.config.ts:28` |
| Namespace | `/realtime`; handshake `auth: { token, tenantId? }`; socket disconnected when the token expires | `realtime/scoped-realtime.gateway.ts:55-63` |
| Rooms | `tenant:<id>` for tenant-wide grants; `tenant:<id>:unit:<id>` for unit-limited grants | `realtime/realtime-rooms.ts:13-28` |
| Resume | `realtime.subscribe { sinceSeq }` replays what the room buffer holds (`REALTIME_REPLAY_SIZE` 500), else names the rooms to refetch | `realtime/scoped-realtime.gateway.ts:58`, `web: src/realtime/scoped-socket.ts:92` |
| Legacy | `/socket.io` namespace (`RealtimeGateway`) for v1 screens; in the worker its broadcasts are no-ops | `realtime.gateway.ts:35`, `worker.module.ts:39-42` |
| Switch | `REALTIME_FEED_ENABLED` (default true), `REALTIME_POLL_MS` 1000 | `config/schema/realtime.config.ts:8-13` |

## 1.5 Core data model

There is no `areas` table. The hierarchy is organisation → tenant (= plant; owns time zone, calendar system, digits, week start and weekend days) → site (one default site per tenant) → unit → asset (equipment).

```mermaid
erDiagram
  organizations ||--o{ tenants : owns
  tenants ||--o{ sites : has
  sites ||--o{ units : groups
  units ||--o{ assets : "equipment of"
  tenants ||--o{ products : sells
  units ||--o{ production_profiles : "rates per product"
  sites ||--o{ calendar_versions : publishes
  calendar_versions ||--o{ shift_instances : generates
  production_plans ||--o{ plan_versions : versions
  plan_versions ||--o{ plan_periods : "targets per shift"
  units ||--o{ production_periods : "one per shift or day"
  shift_instances ||--o{ production_periods : frames
  production_periods ||--o{ actuals_runs : "measured output"
  production_periods ||--o{ accounting_revisions : "draft, submitted, approved"
  accounting_revisions ||--o{ calculation_runs : "current run"
  actuals_runs ||--o{ calculation_runs : input
  calculation_runs ||--o{ loss_lines : produces
  calculation_runs ||--o{ kpi_results : produces
  accounting_revisions ||--o{ approval_actions : "maker, checker"
  accounting_revisions ||--o{ approved_loss_lines : "frozen on approval"
  units ||--o{ production_events : "losses and stops"
  production_events ||--o{ event_revisions : history
  integration_connections ||--o{ raw_observations : receives
  integration_connections ||--o{ source_objects : "latest version per id"
  integration_connections ||--o{ ingestion_exceptions : quarantine
  integration_connections ||--o{ signals : "points bound"
  signals ||--o{ measurement_samples : samples
  tenants ||--o{ outbox : "domain messages"

  tenants {
    uuid id PK
    varchar timezone
    varchar week_start
    smallint_array weekend_days
  }
  units {
    uuid id PK
    uuid tenant_id FK
    uuid site_id FK
    varchar code
  }
  production_periods {
    uuid id PK
    uuid unit_id FK
    uuid shift_instance_id FK
    timestamptz utc_start
    timestamptz utc_end
    varchar grain
    uuid current_actuals_run_id
  }
  calculation_runs {
    uuid id PK
    uuid period_id FK
    uuid revision_id FK
    uuid actuals_run_id FK
    varchar engine_version
    varchar status
  }
  production_events {
    uuid id PK
    uuid unit_id FK
    varchar event_id
    varchar physical_type
    timestamptz start_time
    timestamptz end_time
    jsonb declared_figures
    int source_event_revision
  }
  measurement_samples {
    uuid signal_id FK
    timestamptz observed_at
    numeric value
    uuid raw_id
  }
  outbox {
    bigint id PK
    uuid tenant_id
    varchar aggregate_id
    varchar type
    varchar state
  }
```

| Table | Holds | Source |
|---|---|---|
| `tenants` | the plant: `timezone`, `calendar_system`, `digits`, `week_start`, `weekend_days` (chosen at creation) | `tenant/tenant.entity.ts:83-112` |
| `sites`, `units`, `assets` | hierarchy; `units.code` unique per tenant; `units.counts_in_plant_total` | `calendar/entities/site.entity.ts:10`, `unit/unit.entity.ts:29-80`, `asset/asset.entity.ts` |
| `production_plans` → `plan_versions` → `plan_periods` | v1 header, approved versions per scenario and unit, per-shift targets with the rate versions used | `production-plan/production-plan.entity.ts`, `plans/entities/plan-version.entity.ts:72`, `plans/entities/plan-period.entity.ts` |
| `production_periods` | one row per unit and shift (or day under day cadence), UTC half-open `[utc_start, utc_end)` | `periods/entities/production-period.entity.ts` |
| `actuals_runs` / `actuals_results` | immutable measured output per period and slice, reused while the input hash is unchanged | `periods/entities/actuals-run.entity.ts`, `periods/actuals-runner.service.ts:85` |
| `accounting_revisions` | revision of a period's accounting: current run, line set, submitted run, approval snapshot | `accounting/entities/accounting-revision.entity.ts` |
| `calculation_runs` → `loss_lines`, `kpi_results`, valuations | one immutable run per input hash; supersedes the previous run | `accounting/entities/calculation-run.entity.ts`, `accounting/accounting-run.service.ts:69` |
| `approval_actions`, `approved_loss_lines`, `period_change_proposals` | two-person approval trail, frozen approved figures, restatement proposals | `reconciliation/entities/` |
| `production_events` / `event_revisions` | every loss / stop / output event; each change is a new revision row | `production-event/production-event.entity.ts`, `production-event/revisions/event-revision.entity.ts:25` |
| `integration_connections`, `raw_observations`, `raw_identities`, `source_objects`, `ingestion_exceptions` | intake: connection config, immutable raw rows (monthly partitions), delivery dedup, latest version per source object, quarantine | `intake/entities/` |
| `signals` / `measurement_samples` | point bindings (versioned, effective intervals) and samples (monthly partitions) | `signals/entities/` |
| `outbox` / `inbox` | domain messages written in the writer's transaction; consumer once-only keys | `common/outbox/outbox-message.entity.ts`, `common/outbox/inbox-entry.entity.ts` |

All instants are `timestamptz` in UTC; display converts to the plant time zone.

## 1.6 Jobs, worker pipeline and engine versions

```mermaid
flowchart TB
  OB[("outbox")] -->|"OutboxRelayJob every 1 s"| BUS["In-process bus"]
  BUS --> NORM["NormalizationService: RawAccepted"]
  BUS --> PRC["PeriodRecalcConsumer: EventChanged, EventRetracted, PlanVersionApproved, PeriodRecalculateRequested"]
  BUS --> STP["StopEventsConsumer, UnitImpactConsumer"]
  BUS --> RCA["RcaTriggerConsumer"]
  BUS --> NTF["WorkItemResolutionConsumer"]
  PRC -->|"queue"| AJ[("actuals_jobs")]
  SWEEP["PeriodSweepJob every 5 min"] -->|"materialise periods, queue late or unsettled"| AJ
  AJ -->|"ActualsProcessor every 5 s"| ACT["ActualsRunner ACTUALS 2.8.0"]
  ACT --> RUN["AccountingRunService: ledgers ACCOUNTING 2.16.2, KPIs KPI 2.14.7, valuation VAL 2.10.0"]
  RUN -->|"EventChanged etc. back to"| OB
```

| Mechanism | Rule | Source |
|---|---|---|
| Outbox write | domain writes call `enqueueOutbox(manager, …)` inside their own transaction | `common/outbox/outbox-writer.ts:20` |
| Relay | claims due `pending` rows `FOR UPDATE SKIP LOCKED` in id order; per-aggregate order kept; backoff 2 s × 2ⁿ capped at 600 s; dead letter after `OUTBOX_MAX_ATTEMPTS` (12); payload contract checked (`SCHEMA_INVALID`) | `common/outbox/outbox-relay.service.ts:38-67`, `common/outbox/outbox-relay.job.ts:19` |
| Transport | `InProcessOutboxTransport` (the Kafka transport is not bound) | `common/outbox/outbox.module.ts:24` |
| Once-only consumers | each consumer runs under an inbox key (`<consumer>:<outbox id>`) | `common/outbox/inbox.service.ts`, `periods/period-recalc.consumer.ts:116` |
| Leased jobs | `actuals_jobs`, `bulk_jobs`, `export_jobs`, `plan_generation_jobs`, `cadence_rebuild_jobs`, `rate_imports`, `replay_runs`: claimed `FOR UPDATE SKIP LOCKED` under a lease (`*_LEASE_SECONDS`) | `periods/actuals-jobs.service.ts:39`, `config/schema/jobs.config.ts:40-59` |
| Slow API work | runs as a worker job and the API answers 202 (e.g. cadence rebuilds above `CADENCE_REBUILD_SYNC_MAX_DAYS` 31) | `config/schema/calendar.config.ts:24-34` |
| Shutdown | SIGTERM lets in-flight jobs finish up to `SHUTDOWN_DRAIN_TIMEOUT_MS` (30 s) | `common/scheduling/shutdown-coordinator.service.ts`, `config/schema/jobs.config.ts:23` |

Scheduled jobs (worker or `all` only):

| Every | Job | Source |
|---|---|---|
| 1 s | outbox relay | `common/outbox/outbox-relay.job.ts:19` |
| 5 s | actuals jobs, bulk jobs, export jobs, plan generation, rate imports, cadence rebuilds, replay runs | `periods/actuals.processor.ts:16` and neighbours |
| 10 s / 20 s | MQTT subscription reconcile / heartbeat (`MQTT_RECONCILE_INTERVAL_MS`, `MQTT_HEARTBEAT_INTERVAL_MS`) | `intake/adapters/mqtt/host/mqtt-subscriber-host.job.ts:17-29` |
| 1 min | state engine (derived stops), feed monitor, work-item resolution | `stop-events/state-engine.job.ts`, `intake/adapters/mqtt/gateway/monitoring/feed-monitor.job.ts:19` |
| 5 min | period sweep, RCA trigger sweep | `periods/period-sweep.job.ts:61` |
| 10 min | SLA escalation, reminders | `notifications/` |
| hourly / daily | calendar materialisation, token and idempotency cleanup, raw partitions (01:00), outbox retention (03:00), data retention (04:00) | `@Cron` sites |

Engine versions (stored on each run row as `engine_version`):

| Engine | Version | Source |
|---|---|---|
| ACTUALS | 2.8.0 | `periods/actuals-runner.service.ts:60` |
| ACCOUNTING | 2.16.2 | `domain/accounting/period-accounting.ts:64` |
| KPI | 2.14.7 | `domain/kpi/period-kpis.ts:68` |
| VAL | 2.10.0 | `domain/valuation/valuation.types.ts:45` |

## 1.7 Ports, configuration and health

All configuration comes from the environment, validated at start-up by class-validator schemas. One invalid key makes the process log a `Config` error naming every bad key and exit with code 78 (`main.ts:5-11`, `config/load-config-or-exit.ts`).

| Port | Process | Source |
|---|---|---|
| 8070 → 8080 | frontend nginx | `/docker-compose.yml:256` |
| 4004 | API (`PORT`) | `config/schema/http.config.ts:27` |
| 4005 | worker probes (`WORKER_PORT`) | `config/schema/jobs.config.ts:17` |
| `METRICS_PORT` | Prometheus metrics, off unless set | `config/schema/http.config.ts:57` |
| 5432 | PostgreSQL in the container (host port `POSTGRES_PORT`) | `/docker-compose.yml:184-186` |
| 1883 / 1885 / 8883 | dev broker: anonymous / password / TLS (host 1884 / 1885 / 8885) | `/docker-compose.yml:323-331` |

| Group | Main keys (default) | Source |
|---|---|---|
| HTTP | `NODE_ENV` (development), `PORT` (4004), `CORS_ORIGIN`, `TRUST_PROXY`, `FORGE_SWAGGER` (on outside production), `THROTTLE_*` | `config/schema/http.config.ts` |
| Database | `DB_HOST`, `DB_PORT` (5432), `DB_USERNAME`/`DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SCHEMA`, `DB_SSL`, `DB_POOL_MAX` (10), `DB_STATEMENT_TIMEOUT_MS` (30 000), `DB_MIGRATIONS_RUN` (false; compose API sets true), `DB_RLS_TENANT_BINDING` (true) | `config/schema/database.config.ts` |
| Auth | `JWT_SECRET` (≥ 32 chars in production; the dev fallback is refused there), `JWT_ACCESS_TTL` (15m), `JWT_REFRESH_EXPIRATION` (7d), `CREDENTIAL_ENCRYPTION_KEY(S)`, `CONNECTOR_EGRESS_ALLOWLIST` | `config/schema/auth.config.ts` |
| Jobs | `PROCESS_ROLE` (all), `WORKER_PORT` (4005), `OUTBOX_*`, `*_LEASE_SECONDS`, `NOTIFY_LOOKBACK_DAYS` (62) | `config/schema/jobs.config.ts` |
| Calendar and periods | `CALENDAR_HORIZON_DAYS` (90), `PERIOD_MATERIALIZE_LOOKBACK_HOURS` (48), `ACTUALS_SETTLE_SECONDS` (900), `PERIOD_SAMPLE_PAGE_SIZE` (10 000), `PERIOD_SAMPLE_MAX_TOTAL` (2 000 000) | `config/schema/calendar.config.ts` |
| MQTT and intake | see [2.7 Cadence and freshness](#27-cadence-and-freshness) | `config/schema/mqtt.config.ts`, `config/schema/intake.config.ts` |
| Realtime | `REALTIME_*` (see 1.4) | `config/schema/realtime.config.ts` |
| Retention | `RAW_RETENTION_DAYS` (30), `SAMPLE_RETENTION_DAYS` (90), `OUTBOX_RETENTION_DAYS` (90), audit logs 30 days | `config/schema/retention.config.ts` |

Secrets are never in code or docs: set them in the deployment's `.env`. Logins: use a super admin account from the deployment's login sheet.

| Health check | Auth | Answers | Source |
|---|---|---|---|
| `GET /api/health` | public | 200 `healthy` when `SELECT 1` works, else 503 with the same body | `health/health.controller.ts:23-34` |
| `GET /api/health/ready` | public | 200 `ready` / 503; used by the container HEALTHCHECK | `health/health.controller.ts:37-45` |
| `GET /api/health/detailed` | SuperAdmin | host, database, memory, runtime | `health/health.controller.ts:48-56` |
| `GET :4005/health/live`, `/health/ready`, `/metrics` | worker, none | ready = database answers and no shutdown started | `health/worker-health.server.ts:17-80` |
| Swagger | — | v1 at `/api`, v2 at `/api/docs/v2` | `bootstrap-api.ts:118-136` |

## 1.8 Doc drift (architecture)

| Doc says | Code says |
|---|---|
| CLAUDE.md: PostgreSQL 15 | `/docker-compose.yml:143` uses `postgres:16-alpine` |
| CLAUDE.md: guard chain `JwtAuthGuard → RolesGuard → ScopeGuard` | six global guards: throttler first, then those three, then `WriteAccessGuard` and `TenantBindingGuard` (`app.module.ts:94-99`) |
| `/docker-compose.yml` header: Kafka in the stack | the outbox publishes through the in-process bus; no Kafka transport is bound (`common/outbox/outbox.module.ts:24`) |
| `app.module.ts:61` comment: migrations are applied by `main.ts` | they run from `bootstrap-api.ts:22` (`runMigrationsOnBoot`), only when `DB_MIGRATIONS_RUN=true`; the schema default is false (`config/schema/database.config.ts:78`) |
| Brief: tenant / plant / site / area / unit hierarchy | there is no area level; units hang directly under the site (`unit/unit.entity.ts:54`) |

---

# 2. MQTT intake pipeline

How a message published from PI becomes events, samples, recalculated periods and a refreshed screen. The PI to MQTT gateway and the broker belong to the data engineering team; Traverse Forge only subscribes. Contract version 1.0.

How to read the sources: backend paths are relative to `server/pro-act-backend/src/`, and `web:` paths are frontend paths. Shorthands: `mqtt/` = `intake/adapters/mqtt/`, `gw/` = `intake/adapters/mqtt/gateway/`.

## 2.1 End to end

```mermaid
sequenceDiagram
  autonumber
  participant PI as PI AF (data engineering)
  participant BR as MQTT broker
  participant SUB as Subscriber host (worker)
  participant DEC as Gateway decoder
  participant IN as IntakeService
  participant DB as PostgreSQL
  participant REL as Outbox relay (1 s)
  participant NOR as Normalisation handlers
  participant REC as PeriodRecalcConsumer
  participant JOB as Actuals + calculation run
  participant API as API realtime feed
  participant UI as Browser
  PI->>BR: "publish proact/site/plant/pla|downtime|measurement/unit|status (QoS 1)"
  BR->>SUB: deliver
  SUB->>DEC: "topic allowlist, size, JSON, version, topic shape, schema, id prefix, time rules, meaning"
  alt rejected
    DEC->>IN: quarantineDelivery
    IN->>DB: "raw row + ingestion_exceptions (typed code)"
  else valid
    DEC->>IN: accept(canonical envelope)
    IN->>DB: "raw_identities dedup, raw_observations, source_objects ordering, outbox RawAccepted"
  end
  SUB-->>BR: "PUBACK only after commit"
  REL->>NOR: RawAccepted
  NOR->>DB: "resolve unit / codes via aliases, then production_events + event_revisions, or measurement_samples"
  NOR->>DB: "outbox EventChanged / EventRetracted"
  REL->>REC: "EventChanged / EventRetracted"
  REC->>DB: "PeriodRecalculateRequested, actuals_jobs per period"
  JOB->>DB: "actuals run, calculation run (ledgers, KPIs, valuation)"
  API->>DB: "tail outbox ids"
  API->>UI: "Socket.IO /realtime message, UI refetches"
```

| # | Stage | What happens | Source |
|---|---|---|---|
| 1 | Subscribe | the worker hosts one MQTT client per active MQTT connection under a job lease; reconcile every 10 s; QoS 1, `cleanStart` false, session expiry 24 h | `mqtt/host/mqtt-subscription.ts:50-60`, `mqtt/mqtt-config.ts:63-68`, `config/schema/mqtt.config.ts:9,49` |
| 2 | Persist before ack | decode → `accept` or `quarantineDelivery` in one transaction → PUBACK only after commit. A DB error or a timeout (0.5 × keepalive) means no ack: the session is dropped on purpose and the broker redelivers | `mqtt/host/message-persister.ts:22-96` |
| 3 | Decode | stages listed in 2.4; a decode never throws (a poison message would be redelivered for ever) | `gw/gateway.decoder.ts:27-52` |
| 4 | Accept | validate envelope → register the delivery id (`raw_identities`) → append the immutable raw row → decide against `source_objects` → write `RawAccepted` to the outbox when the outcome is `accepted`, `revision` or `replayed` | `intake/intake.service.ts:45-68`, `:232-251` |
| 5 | Relay | the outbox relay publishes `RawAccepted` per source object in id order, so revisions of one event apply in order | `common/outbox/outbox-relay.service.ts:38-67` |
| 6 | Normalise | `NormalizationService` (inbox key `normalize:<outbox id>`) routes to the handler of the message type; transient DB errors retry `NORMALIZATION_RETRY_ATTEMPTS` (3) times, then quarantine | `intake/normalization/normalization.service.ts:66-77`, `config/schema/intake.config.ts:35` |
| 7 | Write | PLA / downtime → `production_events` (+ `event_revisions`, outbox `EventChanged` / `EventRetracted`); measurement → `measurement_samples`; status → `gateway_status` | 2.3 |
| 8 | Recalculate | see [2.6 From event to recalculation](#26-from-event-to-recalculation) | `periods/period-recalc.consumer.ts:96` |
| 9 | Push | the API process tails the outbox and pushes to the tenant and unit rooms; the browser invalidates its queries ([1. Architecture](#1-architecture), 1.4) | `realtime/realtime-feed.service.ts:20-27` |

## 2.2 Topics and connection profile

Topic scheme `<topicPrefix>/<suffix>[/<unit_code>]`; levels are ASCII letters, digits, `-`, `_` (`gw/gateway-topic.ts:4-46`).

| Message type | Topic | Retained | Identity (`messageId`) | Source object |
|---|---|---|---|---|
| `pla_declared` | `<prefix>/pla` | no | `pla:<event_id>:<revision>:<32 hex content hash>` | `pla:<event_id>` |
| `downtime_stop` | `<prefix>/downtime` | no | `downtime:<event_id>:<revision>:<32 hex>` | `downtime:<event_id>` |
| `measurement` | `<prefix>/measurement/<unit_code>` | no | `measurement:<event_id>:1:<32 hex>` | `measurement:<event_id>:<16 hex>` (one object per batch content) |
| `gateway_status` | `<prefix>/status` | yes (and the Last Will) | `status:<gateway_id>:<boot_id>:<published_at>:<32 hex>` | `status:<gateway_id>` |

Sources: `gw/message-types/registry.ts:69-76`, `gw/gateway-ids.ts:18-44`, `gw/message-types/pla-declared.ts:99-124`, `gw/message-types/downtime-stop.ts:55-80`, `gw/message-types/measurement.ts:116-142`, `gw/message-types/gateway-status.ts:56-88`. The content hash is SHA-256 of the message without `published_at`, so a resend after a gateway restart has the same id.

Connection `payloadProfile` (kind `gateway`; `gw/gateway-profile.ts:20-44`, `:129-175`):

| Field | Rule | Example |
|---|---|---|
| `schemaVersion` | `"1.0"` | `1.0` |
| `topicPrefix` | `proact/<site>/<plant>`, lower case; one of `mqtt.topics` must reach `<prefix>/#` | `proact/marun/hdpe` |
| `eventIdPrefix` | upper-case groups ending in `-`; every `event_id` must start with it | `MRN-HDPE-` |
| `monitoring.plaUnits` | up to 20 unit codes that must declare PLA | `["Extruder1"]` |
| `monitoring.plaDueMinutes` | 1–1440, default 30 | 30 |
| `monitoring.confirmDueMinutes` | 1–10080, default 120 | 120 |
| `mqtt.qos`, `mqtt.cleanStart`, `mqtt.maxMessageBytes` | defaults 1, false, 65 536 | — |

A gateway connection does not start until the plant (tenant) has a valid IANA time zone (`PLANT_ZONE_MISSING`, `gw/gateway-profile.ts:47`, `:184-207`).

## 2.3 Payload types

Each schema is closed (`additionalProperties: false`): an unknown field is `schema_invalid`. Shared definitions (`gw/contract/gateway-schemas.ts:17-69`):

| Definition | Rule |
|---|---|
| `schema_version` | const `"1.0"` |
| `event_id` | `^[A-Z0-9]+(-[A-Z0-9]+){4,7}$`, ≤ 96 chars |
| `revision` | integer ≥ 1 |
| `instant` | `YYYY-MM-DDTHH:MM:SS[.fff]` + `Z` or `±HH:MM` (no offset-less or epoch times) |
| `boundary` | an instant with `:00` seconds and no fraction (PLA window ends) |
| `date` | `YYYY-MM-DD` |
| `code` | `^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$` |
| `quantity` | `{ value: number, uom: string(1–16) }` |
| `pi_source` | optional provenance: `data_archive`, `af_server`, `af_database`, `element_path`, `event_frame_template`, `event_frame_id` (UUID), `points` (≤ 20); stored as a source fact, never used in maths |

### pla_declared — declared production loss per shift or day

Schema `gw/contract/gateway-schemas.ts:97-152`; handler `gw/handlers/pla-declared.handler.ts:54-165`.

| Field | Req | Type / rule | Becomes |
|---|---|---|---|
| `schema_version`, `message_type` | yes | `"1.0"`, `"pla_declared"` | — |
| `event_id`, `event_revision` | yes | see above | identity; revision order |
| `published_at` | yes | instant; ≥ `period_end` | `observedAt` |
| `unit_code` | yes | code, resolved via alias then `units.code` | `production_events.unit_id` |
| `production_date` | yes | date, ≤ 1 day from the plant-local date of `period_start` | event `production_date` |
| `cadence` | yes | `shift` or `day` | source fact |
| `shift_name` | if `shift`; forbidden if `day` | code, resolved via `shift` alias | event shift name |
| `period_start`, `period_end` | yes | boundary, end > start | event `start_time`, `end_time` |
| `product_code` | yes | code; unknown → `unknown_product` (linked) | product |
| `planned`, `actual_good` | yes | quantity, value ≥ 0 | `declared_figures.planned`, `.actual` |
| `shortfall` | yes | quantity, signed; same uom as `planned` | `declared_figures.shortfall`; event `quantity = max(shortfall, 0)` |
| `status` | yes | `DETECTED`, `CONFIRMED`, `CORRECTED`, `CANCELLED` | `declared_figures.sourceStatus`; `CANCELLED` retracts |
| `reasons[]` | no | 1–20 items: `reason_code` + (`quantity` xor `share` in (0, 1]) | coding (2.5) and the `reasonSplit` fact |
| `measurement_quality` | no | `flag` (`GOOD`, `QUESTIONABLE`, `SUBSTITUTED`, `BAD`) and `weigher_fault` (both required inside the object), `note` ≤ 500 | `declared_figures.measurementQuality`, `.weigherFault`, `.qualityNote` |
| `pi_source` | no | provenance | fact; first point = `declared_figures.piSource.actualTag` |

Figures mapping: `gw/handlers/pla-figures.ts:14-33`; quantity: `production-event/production-loss.ts:38`.

```json
{
  "schema_version": "1.0", "message_type": "pla_declared",
  "event_id": "MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY", "event_revision": 1,
  "published_at": "2026-11-03T14:42:10Z", "unit_code": "Extruder1",
  "production_date": "2026-11-03", "cadence": "shift", "shift_name": "Day",
  "period_start": "2026-11-03T02:30:00Z", "period_end": "2026-11-03T14:30:00Z",
  "product_code": "HD5502",
  "planned": { "value": 120.0, "uom": "t" },
  "actual_good": { "value": 105.4, "uom": "t" },
  "shortfall": { "value": 14.6, "uom": "t" },
  "status": "DETECTED",
  "reasons": [
    { "reason_code": "MECH-VIBRATION", "quantity": { "value": 11.7, "uom": "t" } },
    { "reason_code": "SPEED-LOSS", "quantity": { "value": 2.9, "uom": "t" } }
  ],
  "measurement_quality": { "flag": "GOOD", "weigher_fault": false }
}
```

(Day shift of a 240 t/day plan = 120 t. 02:30Z is 06:00 in Tehran, so `production_date` matches.)

### downtime_stop — one stop

Schema `gw/contract/gateway-schemas.ts:154-213`; handler `gw/handlers/downtime-stop.handler.ts:50-177`.

| Field | Req | Type / rule | Becomes |
|---|---|---|---|
| envelope (`schema_version` … `unit_code`) | yes | as above, `message_type` `"downtime_stop"` | identity, unit |
| `production_date` | yes | date, ≤ 1 day from the local date of `start_time` | compared with the plant's own date; a difference opens review item `production_date_mismatch` (the plant's date is used) |
| `status` | yes | `OPEN` (end must be null), `CLOSED` (end required), `CANCELLED` | open / closed event; `CANCELLED` retracts |
| `start_time` | yes | instant | `start_time` |
| `end_time` | no | instant or null, > start | `end_time` (null = ongoing) |
| `equipment_code` | no | code under the unit (alias first) | `asset_id`; unknown → stop kept on the unit, `unknown_equipment` (linked) |
| `reason_code` | no | leaf reason in force at the start (alias first) | `reason_code_id`; unknown → uncoded, `unknown_code` (linked) |
| `schedule_class` | no | `planned`, `unplanned`, `external` | `classification.scheduleClass` (default `unknown`); the reason's own defaults win |
| `impact` | no | `full_stop`, `partial` | `classification.impactMode` (`full_stop` / `fractional`) |
| `capacity_loss_fraction` | no | (0, 1]; requires `impact: partial` | `impact_fraction` |
| `description` | no | ≤ 500 chars | `description` |
| `pi_source` | no | provenance | fact |

Every stop is written with `eventType ProductionLoss`, `physicalType downtime`, `oeeComponent availability` (`gw/handlers/downtime-stop.handler.ts:165-177`). Source facts: `gw/handlers/downtime-stop.handler.ts:154-162`.

```json
{
  "schema_version": "1.0", "message_type": "downtime_stop",
  "event_id": "MRN-HDPE-EXT1-DT-20261103T1205Z", "event_revision": 2,
  "published_at": "2026-11-03T12:32:20Z", "unit_code": "Extruder1",
  "production_date": "2026-11-03",
  "status": "CLOSED", "start_time": "2026-11-03T12:05:03Z", "end_time": "2026-11-03T12:32:03Z",
  "equipment_code": "EXT1-GP", "reason_code": "MECH-VIBRATION",
  "schedule_class": "unplanned", "impact": "full_stop",
  "description": "Melt gear pump trip, high vibration"
}
```

### measurement — one batch of PI samples for one unit

Schema `gw/contract/gateway-schemas.ts:215-269`; handler `gw/handlers/measurement-batch.handler.ts:51-130`, rows `gw/handlers/sample-rows.ts:62-109`.

| Field | Req | Type / rule | Becomes |
|---|---|---|---|
| envelope | yes | `event_revision` must be `1`; `unit_code` must equal the topic level | — |
| `samples[]` | yes | 1–500 items | one `measurement_samples` row per bound sample |
| `samples[].point` | yes | `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$` (PI point) | bound to the connection's signal whose `source_key` = point, effective at the sample time; none → not stored, listed in `gateway_point_issues` as unmapped |
| `samples[].value` | yes | number, string ≤ 64, or null | numeric value or state name |
| `samples[].uom` | yes | uom or null | must equal the signal's canonical uom (case-insensitive); else stored as sent, quality `bad`, flag `uom_mismatch`, listed; never converted |
| `samples[].timestamp` | yes | instant | `observed_at`; older than `MQTT_SAMPLE_STALE_DAYS` (7) at receipt → flag `stale`, never refused |
| `samples[].quality` | yes | `good` required; `questionable`, `substituted`, `annotated` optional | sample quality |
| `samples[].system_state` | if `value` null | ≤ 64 chars | state name, quality `bad`, flag `system_state` |

```json
{
  "schema_version": "1.0", "message_type": "measurement",
  "event_id": "MRN-HDPE-EXT1-MEAS-20261103T120600Z", "event_revision": 1,
  "published_at": "2026-11-03T12:06:02Z", "unit_code": "Extruder1",
  "samples": [
    { "point": "MRN.HDPE.EXT1.FQ1001.TOT", "value": 48213.6, "uom": "t",
      "timestamp": "2026-11-03T12:06:00Z", "quality": { "good": true } },
    { "point": "MRN.HDPE.EXT1.YS1001.ST", "value": "STOPPED", "uom": null,
      "timestamp": "2026-11-03T12:05:03Z", "quality": { "good": true } }
  ]
}
```

Topic: `proact/marun/hdpe/measurement/Extruder1`.

### gateway_status — heartbeat and Last Will

Schema `gw/contract/gateway-schemas.ts:271-296`; handler `gw/handlers/gateway-status.handler.ts:26-60`.

| Field | Req | Type / rule | Becomes |
|---|---|---|---|
| `schema_version`, `message_type` | yes | `"1.0"`, `"gateway_status"` | — |
| `gateway_id` | yes | `^[a-z0-9][a-z0-9_-]{0,63}$` | `gateway_status` row key |
| `boot_id` | yes | 1–64 chars | boot |
| `state` | yes | `ONLINE` or `OFFLINE` | state; `OFFLINE` takes its receive time as `offline_since` |
| `published_at` | yes | instant (exempt from the 30-day age rule) | a row only moves forward in `published_at` |
| `heartbeat_interval_s` | yes | integer 10–300 | offline after 3 × interval without a heartbeat |
| `pi_connected` | no | boolean | shown in Gateway health |
| `buffered_messages` | no | integer ≥ 0 | shown in Gateway health |

```json
{ "schema_version": "1.0", "message_type": "gateway_status", "gateway_id": "mrn-hdpe-pi2mqtt-gw01",
  "boot_id": "20261101T043512Z", "state": "ONLINE", "published_at": "2026-11-03T12:06:00Z",
  "heartbeat_interval_s": 60, "pi_connected": true, "buffered_messages": 0 }
```

## 2.4 Validation, quarantine and where to see it

Decoder stages, in order; the first failure wins and the delivery is still acknowledged (`gw/gateway.decoder.ts:64-112`, `mqtt/decode-stages.ts:22-56`, `gw/gateway-time-rules.ts:35-79`, `gw/gateway-semantics.ts:123-157`):

| # | Check | Error code (`ingestion_exceptions.error_code`) |
|---|---|---|
| 1 | topic matches a configured filter | `topic_not_allowed` |
| 2 | payload ≤ `maxMessageBytes` (64 KiB) | `too_large` |
| 3 | UTF-8 JSON object | `not_json` |
| 4 | `schema_version` = `"1.0"` | `unsupported_version` |
| 5 | topic suffix and depth; `message_type` / `unit_code` agree with the topic | `topic_shape` |
| 6 | closed JSON Schema, then every instant is a real date-time | `schema_invalid` |
| 7 | `event_id` starts with `eventIdPrefix` | `identity_mismatch` |
| 8 | any instant > `MQTT_MAX_FUTURE_SKEW_SECONDS` (300) ahead | `future_timestamp` |
| 9 | `published_at` older than `MQTT_MAX_PUBLISHED_AGE_DAYS` (30), status exempt; `period_start` / `start_time` older than `MQTT_MAX_PAST_DAYS` (400) | `stale_timestamp` |
| 10 | meaning: date exists; end > start; `production_date` within 1 day of the local start date; `planned`, `actual_good` ≥ 0; one uom for the three PLA figures; PLA window closed before `published_at` | `schema_invalid` |

Rejected deliveries keep the topic, size, hash, the parsed body (if ≤ 16 KiB) and the reason; their id is `invalid:<sha256 of the bytes>`, so a redelivered poison message bumps `occurrences` instead of adding rows (`mqtt/host/decode-quarantine.ts:11-75`).

After decoding, intake and the handlers can still quarantine:

| Code | Raised when | Effect | Source |
|---|---|---|---|
| `order_conflict` | same revision, other content; a higher revision after `CANCELLED` (`after_cancel`) or after a person retracted the event (`after_retraction`) | nothing changes; stored version kept | `intake/intake.service.ts:259-273`, `gw/handlers/gateway-message.ts:218-261` |
| `unknown_unit` | unit code unknown after aliases | nothing stored; bind a `unit` alias, then replay | `gw/handlers/gateway-message.ts:205-216` |
| `unknown_equipment` | stop equipment unknown | stop stored on the unit; row stays open (linked) | `gw/handlers/linked-quarantines.ts:14` |
| `unknown_code` | stop reason or split reason unknown, retired or not a leaf | event stored uncoded; row open (linked) | `gw/handlers/linked-quarantines.ts:29-58` |
| `unknown_product` | PLA product unknown | event stored without product; row open (linked) | `gw/handlers/linked-quarantines.ts:89` |
| `reason_split_invalid` | mixed quantity / share, Σ above the whole, duplicates, > 20 | split not applied; event uncoded | `gw/handlers/reason-split.ts:35-80` |
| `uom_mismatch` | PLA uom differs from the unit's approved production profile uom | figures stored unconverted; row open | `gw/handlers/pla-declared.handler.ts:168-180`, `gw/handlers/pla-coding.ts:129` |
| `processing_failed` | a handler failed after its retries | event not written; replayable | `intake/normalization/normalization.service.ts` |

Exception states: `open`, `resolved`, `irrecoverable` (`intake/entities/ingestion-exception.entity.ts:36-38`). Resolving a code problem: add a code alias on the connection, then replay; raw messages are replayable for `RAW_RETENTION_DAYS` (30).

Where to see it (Connectivity is SuperAdmin only):

| What | Screen | Source |
|---|---|---|
| All quarantine rows, filter by code, open a row, resolve with a reason | Connectivity → Quarantine tab; row page `/connectivity/quarantine/:exceptionId` | `web: src/features/integration-console/console/console-tabs.ts:11`, `web: src/app/routes/integration.tsx:49` |
| One connection's quarantine, aliases, gateway health, signals | `/connectivity/connections/:connectionId` → tabs Quarantine, Code aliases, Gateway health, Signals | `web: src/features/integration-console/connections/connection-tabs.ts:17-22` |
| Unmapped / mis-unit measurement points | Gateway health → "Measurement points that need a signal" | `web: src/features/integration-console/mqtt/gateway/gateway-health-panel.tsx:62` |
| Event review items (`production_date_mismatch`, `declared_unknown_shift`, `declared_grain_mismatch`, `late_correction`, `retraction`, …) | Event Hub → event page `/events/:eventId` | `web: src/features/event-hub/components/review-items-list.tsx`, `web: src/app/routes/production.tsx:21` |
| API | `GET /api/v2/ingestion-exceptions`, `POST /api/v2/ingestion-exceptions/:id/resolve`, `POST /api/v2/connections/:id/replays`, `GET /api/v2/connections/:id/gateway-health[/alerts]` | `v2/intake/*-v2.controller.ts` |

## 2.5 Idempotency, order, late, retracted, supersede and split

Dedup happens at five layers; each survives the one before it being pruned.

| Layer | Key | Repeat → | Source |
|---|---|---|---|
| Delivery | `raw_identities (tenant, connection, messageId)` | `duplicate`: counted, no raw row (if the first copy never normalised, it is retried) | `intake/intake.service.ts:207-230` |
| Source object | `source_objects` latest hash / revision | ordering decision below | `intake/source-object-ordering.ts:41-60` |
| Normalisation | inbox key `normalize:<outbox id>` | takes effect once | `intake/intake.service.ts:332` |
| Event | revision + content hash stored on `production_events` (kept after the 30-day raw pruning) | event decision below | `intake/events/event-revision-guard.ts:5-28` |
| Sample | sample revision = 16 hex of the sample's own content hash | re-sent sample skipped; an edited value is a new row | `gw/handlers/sample-rows.ts:59-60` |

Source-object ordering for gateway messages is revision first (`intake/source-object-ordering.ts:34-60`):

| Incoming vs stored | Outcome | Normalised? |
|---|---|---|
| first version | `accepted` | yes |
| higher `event_revision` | `revision` | yes |
| lower revision | `stale` (raw kept) | no |
| same revision, same content | `duplicate_content` | no |
| same revision, other content | `conflict` → `order_conflict` | no |

Event revision guard (`gw/handlers/gateway-message.ts:122-157`, `intake/events/event-revision-guard.ts:5-13`):

| Decision | When | Effect |
|---|---|---|
| `create` | no event of this connection and id | event created |
| `apply` | higher revision | new source revision: figures / times replaced; only coding the source itself set is re-coded, people's coding kept |
| `duplicate` | same revision, same content | nothing |
| `out_of_order` | lower revision | ignored, counted |
| `conflict` | same revision, other content | `order_conflict` |
| `after_cancel` | higher revision after `CANCELLED` | stays retracted, `order_conflict` |

Late and retracted messages:

| Case | Rule | Source |
|---|---|---|
| Late correction | applied whatever the window age up to `MQTT_MAX_PAST_DAYS` (400), provided `published_at` is fresh (≤ 30 days). An approved period gets a change proposal, never a silent change ([3. PLA calculations](#3-pla-calculations)) | `gw/gateway-time-rules.ts:1-14`, `periods/period-recalc.consumer.ts:80-90` |
| Out of order burst | `open → close → update → cancel` in one second ends exactly like the same messages spaced out (per-object id order in the relay) | `intake/normalization/normalization.service.ts:55-63` |
| `CANCELLED` | retracts the event (reason "Cancelled by the plant (gateway)") and records the identity; terminal per `event_id`. Unknown event → `cancelled_unknown`, nothing written | `gw/handlers/gateway-message.ts:160-173` |
| Person retracted | a later source revision stays out (`after_retraction`) | `gw/handlers/gateway-message.ts:250-261` |
| Gateway restart | resent messages keep their id (content hash excludes `published_at`) → duplicates | `gw/gateway-ids.ts:4-22` |
| Broker outage | the broker session holds 24 h (`MQTT_SESSION_EXPIRY_SECONDS`); beyond that the gateway must republish | `config/schema/mqtt.config.ts:49` |

Supersede and split:

| Term | Meaning in code | Source |
|---|---|---|
| Superseded sample / state | for snapshot kinds (measurement, state) an older raw version is skipped as `superseded` once a newer one exists | `intake/normalization/normalization.service.ts:43-47`, `:120-130` |
| Day message over shift messages | the plant cancels the shift messages (`CANCELLED`) and sends one `cadence: day` message; a cadence that differs from the unit's cadence on that date opens `declared_grain_mismatch` | `intake/events/event-revision-guard.ts:25-26` |
| PLA reason split | quantities must sum to the shortfall (or shares to 1) within 1e-8 to code the loss (`reasonWeights`, primary = largest); a smaller sum prefills the resolved weights and leaves the loss uncoded (the rest is Unaccounted); an invalid split leaves it uncoded with `reason_split_invalid`. The split as sent is always kept as the `reasonSplit` fact | `gw/handlers/reason-split.ts:16-167`, `gw/handlers/pla-coding.ts:55-61` |
| Event split / merge | done by people (Event operations), not by intake; derived stops that duplicate a gateway stop are merged by the stop-events consumer | `event-operations/`, `stop-events/stop-events.consumer.ts:30-37` |

## 2.6 From event to recalculation

```mermaid
flowchart TB
  EV["EventChanged / EventRetracted (outbox)"] --> CHK{"physical_type in production_output, downtime, slowdown, quality_loss, production_loss, grade_transition?"}
  CHK -- no --> STOP["nothing to recalculate"]
  CHK -- yes --> WF{"workflow-only change?"}
  WF -- yes --> STOP
  WF -- no --> ST{"downtime or slowdown?"}
  ST -- yes --> DS["add downstream starved units, extend end through buffers"]
  ST -- no --> RQ
  DS --> RQ["PeriodRecalculateRequested: units, from, to"]
  RQ --> AJ["one recompute actuals_job per overlapping period"]
  SW["PeriodSweepJob every 5 min"] --> AJ
  AJ --> AR["Actuals run (reused if input hash unchanged)"]
  AR --> CR["Calculation run: ledgers, KPIs, valuation (new run only if input hash changed)"]
  CR --> OB["outbox, realtime push"]
```

| Trigger | Rule | Source |
|---|---|---|
| Event change | types that recalculate: `production_output`, `downtime`, `slowdown`, `quality_loss`, `production_loss`, `grade_transition`; verification-label-only changes skipped | `periods/period-recalc.consumer.ts:61-68`, `:129-170` |
| Starvation | `downtime` / `slowdown` also recalculate units downstream in the flow map, the end extended by the buffer horizon | `periods/period-recalc.consumer.ts:29-58`, `domain/accounting/flow-supply.ts:7` |
| Samples | no outbox message per sample: the 5-minute sweep queues ended periods (settled `ACTUALS_SETTLE_SECONDS` 900, within the unit's late-data window, default 45 days) that have no run, received samples after their inputs were read, or received state samples after their last recompute | `periods/period-sweep.job.ts:19-61`, `periods/policy-bodies.ts:38` |
| Run reuse | actuals and calculation runs are created only when their input hash changes | `periods/actuals-runner.service.ts:85-90`, `accounting/accounting-run.service.ts:69-73` |

## 2.7 Cadence and freshness

| Rule | Value (env / profile) | Source |
|---|---|---|
| PLA message expected | within `plaDueMinutes` (30) after each shift end, or day end under day cadence, for each unit in `plaUnits`; matched by unit + production date (+ shift), never by window | `gw/monitoring/feed-conditions.ts:113-140` |
| Confirmation | a `DETECTED` declaration not `CONFIRMED` within `confirmDueMinutes` (120) after its end → alert `pla_unconfirmed` | `gw/monitoring/feed-conditions.ts:142-160` |
| Gateway offline | `OFFLINE` state, or no heartbeat for 3 × `heartbeat_interval_s` → alert `gateway_offline` | `gw/monitoring/feed-conditions.ts:7`, `:92-111` |
| Feed monitor | every minute, looks back `FEED_MONITOR_LOOKBACK_HOURS` (48); alerts are kept in `gateway_feed_alerts` and shown in Gateway health | `gw/monitoring/feed-monitor.job.ts:19`, `config/schema/mqtt.config.ts:44` |
| Future skew | `MQTT_MAX_FUTURE_SKEW_SECONDS` 300 | `config/schema/mqtt.config.ts:20` |
| Published age | `MQTT_MAX_PUBLISHED_AGE_DAYS` 30 | `config/schema/mqtt.config.ts:32` |
| Window / stop age | `MQTT_MAX_PAST_DAYS` 400 | `config/schema/mqtt.config.ts:26` |
| Sample stale flag | `MQTT_SAMPLE_STALE_DAYS` 7 | `config/schema/mqtt.config.ts:38` |
| Keepalive | `MQTT_KEEPALIVE_SECONDS` 60 (persist timeout 0.5 × keepalive) | `config/schema/mqtt.config.ts:54` |
| Subscription | lease `INTAKE_LEASE_SECONDS` 60; reconcile 10 s; heartbeat 20 s | `config/schema/intake.config.ts:9`, `config/schema/mqtt.config.ts:9,14` |
| State engine | `STATE_ENGINE_LOOKBACK_HOURS` 24; late samples up to `STATE_ENGINE_LATE_SAMPLE_HOURS` 168 | `config/schema/intake.config.ts:24-29` |
| Retention | raw 30 days, samples 90 days | `config/schema/retention.config.ts:22,28` |

Gateway publishing cadence (data engineering's side, from the contract): PLA within 30 min of a window end and on every change; downtime on open, close and every change, open stops again after a restart; measurement at most one batch per unit every 60 s; status on connect and every 60 s.

## 2.8 PLA input versus DA input

```mermaid
flowchart LR
  M["MQTT message"] --> T{"message_type"}
  T -- pla_declared --> P1["production_events: physical_type production_loss, declared_figures, quantity = max(shortfall, 0)"]
  T -- downtime_stop --> D1["production_events: physical_type downtime, scheduleClass, impactMode, availability"]
  T -- measurement --> S1["measurement_samples on bound signals"]
  T -- gateway_status --> H["gateway_status: feed health only"]
  S1 --> S2{"signal role"}
  S2 -- "output totaliser / rate" --> A1["actuals run (computed actual output)"]
  S2 -- "unit state mapping" --> SE["state engine: derived stops and slowdowns"]
  P1 --> PLA["PLA: declared ledger of the period"]
  A1 --> PLA
  D1 --> SEC["stop-events consumer: unit impact, duplicate merge, incidents"]
  SE --> SEC
  SEC --> DA["DA: stop ledger, availability, MTBF / MTTR"]
  D1 --> PLA2["PLA: loss explanation of the period"]
```

| Input | Feeds | Detail |
|---|---|---|
| `pla_declared` | PLA | declared figures and the reason split, used where the unit is on declared basis for that date: [3. PLA calculations](#3-pla-calculations) |
| `measurement` on output signals | PLA | measured actual output per period slice (ACTUALS 2.8.0): [3. PLA calculations](#3-pla-calculations) |
| `downtime_stop` | DA, and PLA as a loss explanation | stop timeline, coding, availability: [4. DA calculations](#4-da-calculations) |
| `measurement` on state signals | DA | derived stops / slowdowns (`stop-events/state-engine.job.ts`, `stop-events/derived-stop-engine.service.ts`) |
| `gateway_status` | neither | feed health and alerts only |

## 2.9 Doc drift (MQTT)

| Doc says (`docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`) | Code says |
|---|---|
| §4.4: the age of a window or stop has no limit | `period_start` / `start_time` older than `MQTT_MAX_PAST_DAYS` (400 days) is `stale_timestamp` (`gw/gateway-time-rules.ts:35`, `config/schema/mqtt.config.ts:26`) |
| §4.5: unknown equipment, reason or product raise a "review item" | they open linked rows in `ingestion_exceptions` (Connectivity → Quarantine), not `event_review_items` (`gw/handlers/linked-quarantines.ts`) |
| §4.1: the quarantine list | the code also has `topic_not_allowed`, `processing_failed` and the linked codes above (`intake/entities/ingestion-exception.entity.ts:5-31`) |
| §4.3: a different value for the same sample replaces the earlier one | it is stored as a new sample revision row (revision = content hash), not updated in place (`gw/handlers/sample-rows.ts:59-60`) |

---

# 3. PLA calculations

How Traverse Forge turns a plan, rates, measured or declared output and loss events into a production-loss statement, KPIs and USD values, and how a period moves from calculation to month close.

- Engines: **ACTUALS 2.8.0** (`periods/actuals-runner.service.ts:60`), **ACCOUNTING 2.16.2** (`domain/accounting/period-accounting.ts:64`), **KPI 2.14.7** (`domain/kpi/period-kpis.ts:68`), **VAL 2.10.0** (`domain/valuation/valuation.types.ts:45`). A calculation run records `2.16.2+kpi.2.14.7+val.2.10.0` (`accounting/run-input-hash.ts:12`).
- Every path below is relative to `server/pro-act-backend/src/`. All quantities are decimals (decimal.js); times are UTC half-open intervals `[start, end)` in seconds; the plant time zone is used only to cut days and shifts.
- How events and signals arrive is in [2. MQTT intake pipeline](#2-mqtt-intake-pipeline); stop durations, MTBF and Pareto are in [4. DA calculations](#4-da-calculations).

## 3.1 Calculation pipeline

```mermaid
flowchart LR
  subgraph IN["Inputs"]
    P["Plan target or OT declared planned"]
    R["Approved rates: sustained, planning"]
    A["Output: MQTT signals, output events, manual"]
    E["Loss events: stops, slowdowns, quality, transitions, production loss"]
    POL["Approved policies: oee, tolerance, coverage, loss accounting, valuation"]
  end
  PB["Period build: periods and product slices"]
  ACT["ACTUALS 2.8.0: gross, good, coverage, provenance"]
  ACC["ACCOUNTING 2.16.2: capacity ledger, plan ledger or declared ledger"]
  VAL["VAL 2.10.0: USD per line and view"]
  KPI["KPI 2.14.7: OEE, reconciled OEE, downtime"]
  REV["Revision: draft, decisions, tolerance"]
  APP["Approval: in review to approved"]
  MC["Month close: quantities, finance, lock"]
  P --> PB
  R --> PB
  A --> ACT
  PB --> ACT
  E --> ACC
  POL --> ACC
  ACT --> ACC
  ACC --> VAL
  ACC --> KPI
  VAL --> REV
  KPI --> REV
  REV --> APP
  APP --> MC
```

| Step | What happens | Source |
|---|---|---|
| 1. Trigger | An event, signal, plan, rate or policy change queues a recompute of each affected period (outbox, see [2](#2-mqtt-intake-pipeline)) | `accounting/accounting-run.service.ts:86-92` |
| 2. Lock | One run per period at a time: `pg_advisory_xact_lock('calculation_run:<period>')` | `accounting/accounting-run.service.ts:101-104` |
| 3. Actuals | ACTUALS run per slice (reused when its input hash is unchanged) | `accounting/accounting-run.service.ts:106` |
| 4. Freeze inputs | Inputs fingerprinted; same hash as the current run → `unchanged`, no new run | `accounting/accounting-run.service.ts:137-138` |
| 5. Locked revision | Latest revision not a draft → no new run, only the late-correction hook (§3.9) → `revision_locked` | `accounting/accounting-run.service.ts:125-136` |
| 6. Ledgers | `computePeriodAccounting`; any validation issue → run `failed`, previous run stays current | `accounting/accounting-run.service.ts:156-160` |
| 7. Value, KPIs | Lines valued and stored, KPIs written, draft pointer switched to the new run, old run `superseded` | `accounting/accounting-run.service.ts:167-176` |

## 3.2 Period build

| Item | Rule | Source |
|---|---|---|
| Period | One per unit and production date (day grain) or shift instance (shift grain); window `[utcStart, utcEnd)` | `periods/entities/production-period.entity.ts` |
| Production date | Local date of `instant + tzOffset − operationalDayStart`; a shift starting before the day start belongs to the previous date | `domain/calendar/schedule-metrics.ts:91-98`, `domain/calendar/shift-generator.ts:45-52` |
| Slice | Part of the period window with one running product. Cut at a grade transition or at the PLA payload's product | `periods/product-evidence.ts:84-90` |
| Running product carry-in | The to-product of the latest grade transition with `at ≤ instant`, looked back at most **31 days** (`CARRY_IN_HORIZON_DAYS`); older → the plan / default product | `periods/product-evidence.ts:24-30` |
| Slice target | `sliceTarget = target × overlap(planPeriod, slice) / length(planPeriod)`; a slice spanning several plan periods sums their shares | `domain/accounting/slice-target.ts:20-47` |
| Exclusion | Only the calendar's excluded schedule spans exclude time; an idle-coded stop excludes as `idle_stop`; a planned stop is excluded up to its approved end when `plannedStopsInsideScheduleReduceAvailability = false` | `domain/accounting/segmentation.ts:188-206`, `:97-101` |
| Atomic segment | No schedule, stop, rate or claim boundary inside it | `domain/accounting/accounting.types.ts:193-216` |

## 3.3 Actuals engine (ACTUALS 2.8.0)

### 3.3.1 Quantity methods

| Method | Formula | Source |
|---|---|---|
| Counter / totaliser delta | `Q = Σ max(0, b − a)` over consecutive usable readings from the boundary value at `from` to `to`; a known reset adds 0; a rollover with modulus `M` adds `M − a + b` when the implied rate ≤ `expectedMax`; else window unresolved (`reset_unresolved` / `rate_implausible`); a step longer than `maxGapSeconds` is a gap (not counted) | `domain/actuals/counter-delta.ts:36-45` |
| Rate integration | `Q = Σ value × Δt / timebaseSeconds`, step or linear (trapezoid) | `domain/actuals/rate-integration.ts:22-29` |
| Output events | `Q = Σ quantity` of records with `from ≤ at < to`, not retracted, not negative | `domain/actuals/output-events.ts:36-55` |
| Good on a gross basis | `good = gross − reject + Σ approved good adjustments` (rework accepted is not first-pass good); `gross = source + Σ gross adjustments − reprocessed input` | `domain/actuals/period/slice-actuals.ts:237-266` |

### 3.3.2 Coverage, measured vs estimated

| Term | Definition | Source |
|---|---|---|
| Observed | Segments `delta`, `reset`, `rollover`, `integral` | `domain/actuals/coverage.ts:11-16` |
| Measured / estimated | Observed segment with both ends real readings = measured; an end interpolated at the window boundary = estimated | `domain/actuals/actuals.types.ts:78-79`, `domain/actuals/coverage.ts:30-37` |
| Excluded | `excluded` (bad quality, out of range) and `unresolved` segments | `domain/actuals/coverage.ts:35-36` |
| Missing | `max(0, window − observed − excluded)` | `domain/actuals/coverage.ts:55` |
| Slice coverage ratio | `accepted / windowSeconds`, `accepted = |union(observed ∪ approved gross/good substitution windows)|`; substitutions count only with `countApprovedSubstitutionsAsAccepted` | `domain/actuals/period/slice-actuals.ts:268-300` |
| Measured / estimated quantity | Source's measured and estimated parts, plus approved adjustments of the slice basis by their own basis | `domain/actuals/period/slice-actuals.ts:306-321` |
| Quality state | `conflict` if `source_conflict`; `missing` if no quantity and no source data or adjustment; `partial` if no quantity, a `problem` finding, ratio < 1 or a negative quantity; else `complete` | `domain/actuals/period/slice-actuals.ts:334-351` |
| Readiness | `complete_inputs` when the period has ended and every slice is `complete` with ratio ≥ `requiredCoverageRatio` (seed 1) | `periods/actuals-runner.service.ts:379-394`, `periods/policy-bodies.ts:21-25` |
| Submit gate | Plan slice with ratio < required → `ACTUALS_INCOMPLETE`; `conflict` → `SOURCE_CONFLICT` (not applied on the declared basis) | `reconciliation/submission-environment.ts:74-95` |

### 3.3.3 Exceptions and provenance

| Code | Meaning |
|---|---|
| `gap` | Readings further apart than `maxGapSeconds`: missing time |
| `bad_quality`, `out_of_range` | Sample excluded (negative rates are out of range by default) |
| `reset_unresolved`, `rate_implausible` | Counter drop not explainable: quantity null |
| `no_data`, `invalid_window`, `wrong_semantic_type`, `missing_timebase`, `rate_uom_timebase_mismatch` | Configuration or window refused before reading samples |
| `negative_output`, `spanning_event` | Output-event problems |
| `too_many_samples` | A signal past `PERIOD_SAMPLE_MAX_TOTAL` (2 000 000) is not quantified; separately, stored provenance lists keep at most 50 000 entries (info only, figures unaffected) |

Provenance is run-length: touching segments of one kind and basis are one entry (`domain/actuals/provenance-runs.ts:11`, `config/schema/calendar.config.ts:63`, `periods/actuals-runner.service.ts:56-59`).

## 3.4 Accounting engine (ACCOUNTING 2.16.2)

`computePeriodAccounting` (`domain/accounting/period-accounting.ts:114-136`): declared basis → the declared engine (§3.5); otherwise derived upstream starvation is added, then per slice a **capacity ledger** and a **plan ledger** are built and checked.

### 3.4.1 Variables

| Symbol | Meaning | Source |
|---|---|---|
| `r_s`, `r_p` | Sustained / planning rate per second = stored rate ÷ timebase seconds | `domain/profiles/rate-math.ts:28-30` |
| `t_g` | Seconds of segment `g`; `c_g` = stream capacity share (1 without streams) | `domain/accounting/time-lines.ts:47-55` |
| `share_{g,e}` | Share of segment `g` given to stop occurrence `e` (Σ = 1 per segment) | `domain/accounting/cause-allocator.ts:33-45` |
| `T` | Plan target of the slice | `domain/accounting/plan-ledger.ts:258` |
| `gross`, `good` | Slice actuals in the slice unit (unit mismatch → both unknown, never converted) | `domain/accounting/ledger-common.ts:207-222` |
| `ε` | Policy epsilon, seed 0.000001 | `periods/engine-policy-bodies.ts:76-84` |

### 3.4.2 Event classes and overlap

| Rule | Formula / behaviour | Source |
|---|---|---|
| Stop | Downtime with impact not `none` / `fractional`, occurrence length ≥ micro-stop threshold (per asset class, else `microStopSeconds`, seed 60 s); trips never micro | `domain/accounting/segmentation.ts:64-110` |
| Micro-stop | Shorter stop: performance claim, stays in run time | `domain/accounting/segmentation.ts:94-105` |
| Derate | Slowdown or fractional downtime: claims `fraction × capacity`; overlapping derates capped at 100 % | `domain/accounting/segmentation.ts:69-75`, `domain/accounting/derate-cap.ts` |
| Overlap | `first_out` (seed): whole segment to the occurrence that started first (ties: recorded stop before derived starvation); `equal_share`: `1/n` each, 8 dp, remainder on the last | `domain/accounting/cause-allocator.ts:20-45` |
| Weighted reasons | A stop's share split by reason weight, first reason takes the remainder | `domain/accounting/reason-split.ts:25-54` |
| Upstream starvation | Upstream outage drains the route buffer first (e.g. 100 t at 20 t/h = 5 h cover), then starves this unit as an external stop charged to the upstream event | `domain/accounting/flow-propagation.ts:73-113` |

### 3.4.3 Capacity ledger (baseline: sustained rate)

```
capacity      = Σ_g r_s,g × t_g × c_g
exclusion     = Σ_{g excluded} r_s,g × t_g × c_g
availability  = Σ_{g running} Σ_e r_s,g × t_g × c_g × share_{g,e}   (+ derates when derateComponent = availability)
effective     = capacity − exclusion − availability
performance   = max(0, effective − gross)       → claims (micro-stops, derates), remainder line "unexplained"
gain          = max(0, gross − effective)
quality       = gross − good                    → quality events, remainder line basis measured
residual      = capacity − (exclusion + availability + performance + quality + overClaim) − good + gain
```

Source: `domain/accounting/capacity-ledger.ts:81-143`, `:159-196`, `:216-261`; `domain/accounting/component-lines.ts:119-138`. Without a sustained rate over the whole slice: `no_profile` / `no_sustained_rate`, no capacity ledger.

### 3.4.4 Plan ledger (baseline: planned rate) — shortfall, attribution, recovery, unaccounted

| Term | Formula | Source |
|---|---|---|
| Eligible segments | Not excluded, or excluded as `idle_stop` (idle time stays plan time) | `domain/accounting/plan-ledger.ts:220-222` |
| Planned-rate factor | `k = T ÷ (Σ_eligible r_p × t × c − deductedTransition)`; planned rate = `r_p × k`; flag `planned_rate_scaled` when `k ≠ 1` | `domain/accounting/plan-ledger.ts:84-109` |
| Availability line | `r_p × k × t_g × share_{g,e}` per stop, merged over contiguous segments of one cause | `domain/accounting/time-lines.ts:61-126` |
| Running capacity | `Σ planned capacity − availability − idle schedule_exclusion` | `domain/accounting/plan-ledger.ts:145-147` |
| Performance | `max(0, running − gross)`; only claimed parts become lines; the unclaimed rest is **not** attributed (stays in the residual) | `domain/accounting/plan-ledger.ts:53-75` |
| Recovery (gain) | `max(0, gross − running)` as a signed line, quantity `−gain` | `domain/accounting/plan-ledger.ts:67-70` |
| Quality | `gross − good`: quality-event claims plus the measured remainder | `domain/accounting/plan-ledger.ts:115-134` |
| Shortfall (gap) | `gap = T − good` | `domain/accounting/plan-totals.ts:39` |
| Attributed | `Σ` active plan lines (gain negative) | `domain/accounting/plan-ledger.ts:268` |
| Unaccounted (residual) | `residual = gap − attributed`, signed, never clamped; flag `unaccounted` if `> ε` | `domain/accounting/plan-totals.ts:40-43` |
| Over-accounted | `−residual` when not overproducing and `residual < −ε` (flag `over_accounted`, `bridge_required` if lines exist) | `domain/accounting/plan-totals.ts:46-48`, `domain/accounting/plan-ledger.ts:182-183` |
| Overproduction | `−gap` when `gap < −ε`; attributed loss on such a slice → `conflict` | `domain/accounting/plan-totals.ts:41-45` |
| No plan | `T` null → no lines, flag `no_plan_target` | `domain/accounting/plan-ledger.ts:258-265` |
| No planning rate | No automatic lines, `residual = gap`, flag `plan_allocation_required` | `domain/accounting/plan-ledger.ts:224-225` |
| Transitions | `transitionAllowanceInPlan = loss` (seed): allowance and excess are plan lines; `planned`: allowance leaves the plan ledger, reported as `plannedTransition` | `domain/accounting/plan-ledger.ts:156-173` |

### 3.4.5 Conservation checks (a failing check fails the run)

| Code | Check | Source |
|---|---|---|
| `SHARES_NOT_CONSERVED` | Shares of each segment's stops / micro-stops add up to exactly 1 | `domain/accounting/conservation.ts:20-34` |
| `CAPACITY_NOT_CONSERVED` | `Σ stored capacity lines (gain negative) + good = capacity`, within `ε + 0.000000005 × lines` | `domain/accounting/conservation.ts:40-62` |
| `PLAN_NOT_CONSERVED` | `|attributed + residual − gap| ≤ ε` | `domain/accounting/conservation.ts:65-85` |
| `PLAN_UNFLAGGED_EXCESS` | `attributed > gap + ε` without `over_accounted`, `overproduction`, `conflict` or `bridge_required` | `domain/accounting/conservation.ts:86-99` |
| `NEGATIVE_LOSS`, `DUPLICATE_AUTO_KEY` | No negative quantity except `residual`, `gain`, `bridge`, `reversal`; unique automatic keys | `domain/accounting/conservation.ts:104-124`, `domain/accounting/accounting.types.ts:54-59` |

### 3.4.6 Reconciliation and tolerance (decisions on the draft)

| Term | Formula | Source |
|---|---|---|
| Candidate effective quantity | `accept` / no decision → candidate quantity; `adjust` → decided quantity; `replace` / `reject` → 0 | `domain/reconciliation/reconcile.ts:41-55` |
| Attributed after decisions | `Σ effective + Σ manual and replacement quantities − declaredGain` (reversals add 0) | `domain/reconciliation/reconcile.ts:72-84`, `:123-136` |
| Unadjusted residual | `gap − attributed` | `domain/reconciliation/reconcile.ts:114` |
| Tolerance | `zero` → 0; `absolute` → value (slice unit); `percent` → `T × value / 100` (0 when `T ≤ 0`); seed `zero` | `domain/reconciliation/tolerance.ts:13-19`, `periods/engine-policy-bodies.ts:76-84` |
| Tolerance adjustment | At submit, when `gap ≥ −ε` and `ε < |unadjusted residual| ≤ tolerance`: a labelled `tolerance_adjustment` line equal to the signed residual | `domain/reconciliation/tolerance.ts:26-50`, `reconciliation/submission.service.ts:195-218` |
| Final residual | `gap − (attributed + toleranceAdjustment)` | `domain/reconciliation/reconcile.ts:97-120` |

### 3.4.7 Waterfall and loss tree

| View | Rule | Source |
|---|---|---|
| Plan waterfall | Opening = target; steps in order availability, performance, quality, transition_allowance, transition_excess, schedule_exclusion, bridge, unaccounted_classified, gain, tolerance_adjustment, unaccounted, over_accounted, overproduction, conflict_offset; closing = actual good; `closes` = opening + Σ steps = closing exactly | `domain/reconciliation/waterfall.ts:37-110` |
| Plan steps | Each kind `−quantity`; declared recovery `+declaredGain`; residual > 0 → `unaccounted`, < 0 → `over_accounted`; overproducing → `overproduction = −gap`, `conflict_offset = −(residual − gap)` | `domain/reconciliation/waterfall.ts:143-164` |
| Capacity waterfall | `capacity − exclusion − A − P − Q + gain − residual = good` | `domain/reconciliation/waterfall.ts:176-187` |
| Loss tree | `GET /api/v2/reports/loss-tree`: loss lines grouped by reason, impact, OEE component, kind or unit; quantity per unit or one valuation view per currency; largest first with cumulative share; unvalued lines never count as 0; money needs money visibility | `v2/pla-reports/pla-reports-v2.controller.ts:60-74` |
| Waterfall endpoints | `GET /api/v2/reports/waterfall` (one period), `GET /api/v2/reports/scope-waterfall` (window × units; mixed units → 422 `UOM_MIXED`) | `v2/period-overview/period-overview-v2.controller.ts:58`, `v2/pla-reports/pla-reports-v2.controller.ts:47-58` |

### 3.4.8 Capacity gap

```
gap(upper, lower) = rate_upper − rate_lower        ratio = gap / rate_upper
steps: nameplate→demonstrated, demonstrated→sustained, sustained→planning
utilisation: sustained / nameplate, planning / sustained
```

Approved rates in force at `at`; different unit or timebase → null with `uom_mismatch` / `timebase_mismatch`; missing kind → `not_set`; zero base → `zero_base`. Endpoint `GET /api/v2/reports/capacity-gap`. Source: `domain/profiles/capacity-gap.ts:13-115`, `v2/reports/capacity-gap-v2.controller.ts:18`. A declared-basis unit shows no capacity figures.

## 3.5 Declared mode (OT production loss, no Traverse Forge plan needed)

Used when the approved `loss_accounting` version says `lossBasis = declared` and the unit has a PLA cadence row on that date. Policy fields and seed: `lossBasis computed`, `targetSource plan`, `stopsCrossCheck true`, `identityTolerance 0` (`periods/loss-accounting-policy.ts:12-31`).

| Term | Formula | Source |
|---|---|---|
| Matching | Event of the unit with `productionDate = period.localDate`; day grain: event without shift or spanning exactly the window; shift grain: event of that shift, or without shift spanning exactly the window. Never by window overlap | `domain/accounting/declared-match.ts:58-73` |
| Several matches | Earliest start, then earliest recorded, then lowest id; flags `duplicate_declared_loss`, `declared_loss_chosen:<id>` | `domain/accounting/declared-ledger.ts:90-105` |
| Target | `targetSource = declared` → OT `planned` (missing → `declared_target_missing`); `plan` → slice target (missing → `no_plan_target`) | `domain/accounting/declared-ledger.ts:113-124` |
| Actual | OT `actual`; missing → measured good, flag `declared_actual_missing` | `domain/accounting/declared-ledger.ts:127-133` |
| Identity check | `planned − actual − shortfall` (8 dp); `|·| > identityTolerance` → `declared_identity_mismatch` | `domain/events/declared-figures.ts:112-119`, `domain/accounting/declared-ledger.ts:154-156` |
| Estimated actual | `weigherFault = true` or `measurementQuality ≠ GOOD` → `declared_actual_estimated` | `domain/accounting/declared-ledger.ts:162-165` |
| Share lines | `q_i = round8(shortfall × w_i)` (half-even); when `Σw = 1` the last share takes `shortfall − Σ others`; when `Σw < 1` the rest stays in the residual; shortfall ≤ 0 → no lines; uncoded → no lines | `domain/accounting/declared-lines.ts:61-71`, `:144-159` |
| Line kind | OEE component of the reason in force at the event start; none or not the plant's code → `unaccounted_classified` | `domain/accounting/declared-lines.ts:74-83` |
| Recovery share | Negative weight → `gain` line with negative quantity | `domain/accounting/declared-lines.ts:96-117` |
| Gap, residual | `gap = target − actual`; `residual = gap − Σ lines` (same `planTotals` as §3.4.4) | `domain/accounting/declared-ledger.ts:183-219` |
| Units | Figures used only in the slice unit: missing → `uom_missing`, different → `uom_mismatch` (no lines) | `domain/accounting/declared-ledger.ts:171-176` |
| Capacity | Not computed: flag `capacity_not_applicable`; more than one slice → `declared_single_slice` (booked to the first) | `domain/accounting/declared-ledger.ts:140-141`, `:280-285` |
| Stops cross-check | Information only: `Σ full-stop seconds × planning rate` (recorded and derived stops, each second once), flag `stops_cross_check:<qty>:<uom>` | `domain/accounting/declared-lines.ts:166-189` |
| Approval gates | 422 `DECLARED_LOSS_MISSING`; OT status must be `CONFIRMED` or `CORRECTED` (manual events count as confirmed) | `reconciliation/approval.service.ts:324-333`, `domain/events/declared-figures.ts:32-40` |

## 3.6 KPI engine (KPI 2.14.7)

### 3.6.1 Operational OEE (ISO 22400 time model)

| Symbol | Definition | Source |
|---|---|---|
| `S` | Scheduled seconds: segments not excluded, net of unknown state time | `domain/kpi/ideal-time.ts:28-42`, `domain/kpi/operational-oee.ts:6-24` |
| `D` | Seconds of non-excluded segments with a stop (union; with `derateComponent = availability` plus `t × capped fraction` of derates) | `domain/kpi/ideal-time.ts:17-42` |
| `R` | `S − D` (run time; micro-stops and slowdowns stay in it) | `domain/kpi/operational-oee.ts:43-44` |
| `U` | Ideal time for gross: `gross × Σt_run ÷ Σ(r_s × t_run)` over running segments (scheduled segments if it never ran) | `domain/kpi/ideal-time.ts:99-136` |
| `V` | Ideal time for good: same with `good` | `domain/kpi/ideal-time.ts:126-133` |

```
Availability = R / S      Performance = U / R      Quality = V / U      OEE = V / S
A × P × Q = OEE whenever all four exist
```

Rules (`domain/kpi/kpi-values.ts:25-75`, `domain/kpi/operational-oee.ts:42-102`): ratios kept to 10 dp; zero or missing denominator → null with reason (`no_scheduled_time`, `no_run_time`, `no_production`, `quality_evidence_missing`, `no_profile`), never 0 or 100 %; a ratio above 1 is kept as `exception` (`above_100_percent`); incomplete actuals → `provisional`. On the declared basis operational OEE comes from the meter readings (the ACTUALS slice output), not from the OT figures. Availability variants (scheduled, controllable, planned-stop flag) are in [4. DA calculations](#4-da-calculations).

### 3.6.2 Reconciled PLA OEE (capacity-ledger quantities)

```
T = G + LA + LP + LQ
A = (G + LP + LQ) / T     P = (G + LQ) / (G + LP + LQ)     Q = G / (G + LQ)     OEE = G / T
```

`G` = good, `LA/LP/LQ` = capacity-ledger availability / performance / quality losses (sustained rate). Available only when the capacity residual is within `ε`; otherwise every factor is null with `loss_basis_incomplete`; on the declared basis the reason is `declared_basis`; exclusion is disclosed apart, never in the ratios. Source: `domain/kpi/reconciled-oee.ts:32-79`, `domain/kpi/reconciled-terms.ts:31-83`.

### 3.6.3 Equivalent downtime and count-once-at-origin (OD9)

| Rule | Behaviour | Source |
|---|---|---|
| Equivalent downtime | Partial-impact events as time: formula in [4. DA calculations](#4-da-calculations); kept apart from `downtime_total` | `domain/kpi/downtime-measures.ts:302-329` |
| Origin rows | The derived-starvation part of `downtime_equivalent` and `downtime_total` is stored per origin unit as a breakdown row with `origin.unitId` | `domain/kpi/downtime-measures.ts:336-368` |
| OD9 | A single-unit view keeps derived starvation as its own downtime. A multi-unit scope that also holds the origin unit takes those seconds off `downtime_total`, `downtime_external`, `microstop_time` and `downtime_equivalent`, so each second is counted once, at its origin | `v2/reports/starvation-origin.ts:84-135` |
| Recorded twin | A derived stop inside one of the unit's own recorded stops counts once, as the recorded stop | `domain/kpi/period-kpis.ts:64-65` |

## 3.7 Valuation engine (VAL 2.10.0, USD only)

| Item | Rule | Source |
|---|---|---|
| Lines valued | Every loss line of the run, both ledgers (including residual and gain; totals never net kinds) | `valuation/run-valuation.ts:53-79`, `domain/valuation/valuation-totals.ts:170-202` |
| Views | `contribution_margin`, `standard_cost`, `cost_per_hour` (only lines with lost seconds), `economic_impact` (policy v3 on, not schedule time). The seeded valuation policy v4 sets `defaultBasis: economic_impact` ([5](#5-new-plant-setup) step 8; `domain/valuation/valuation-policy.ts:41-42`); the older code comment that calls contribution margin the default view predates it. Views are never added together | `domain/valuation/valuation.types.ts:12-32`, `domain/valuation/value-line.ts:83-98` |
| Margin / standard cost | `amount = quantity × unitValue` of the slice profile's approved rate (USD per uom), split at rate edges for availability and exclusion lines | `domain/valuation/value-line.ts:30-53` |
| Cost per hour | `amount = seconds / 3600 × unitValue` of the cause's impact (cost) code; `seconds = (segmentEnd − segmentStart) × evidence share`, availability lines with a cause only | `domain/valuation/value-line.ts:38-41`, `valuation/run-valuation.ts:31-36` |
| Economic impact | Never-made output = lost contribution only if demand was constrained (or policy `all_lost_output`); scrap = lost contribution + variable cost − salvage + disposal; downgrade = price difference + disposal; rework = rework cost + yield loss + displaced contribution | `domain/valuation/economic-view.ts:24-45`, `:102-108` |
| Unvalued | Amount null with a reason, never 0: `policy_unapproved`, `no_profile`, `impact_code_missing`, `uom_missing`, `rate_missing`, `uom_mismatch`, `currency_not_usd` | `domain/valuation/value-line.ts:56-81`, `domain/valuation/valuation.types.ts:35-45` |
| Rounding | None in the engine; 8 dp at storage; currency minor units only on screen | `domain/valuation/value-line.ts:112-120` |

## 3.8 Worked example (computed basis, then the same day declared)

HDPE line, plant day `W = [D 00:00, D+1 00:00)` = 86 400 s, one product, no exclusion, no state timeline, seed `oee_policy` (`first_out`, micro-stop 60 s, derates to performance), seed tolerance `zero`. All figures in t.

| Input | Value |
|---|---|
| Plan | 240 t/day (declared plan) |
| Rates | nameplate 20, demonstrated 15.625, sustained 12.5, planning 10 t/h |
| Actuals (MQTT counter, coverage 1, `complete`) | gross 200 t, reject 4 t → good 196 t |
| Loss event E1 | Full stop 09:00–11:00, "Extruder trip", availability, cost code 1 500 USD/h |
| Loss event E2 | Full stop 10:30–12:00, "Pelletiser blockage", availability, cost code 1 500 USD/h |
| Valuation | Approved policy; contribution margin 400 USD/t |

**Step 1 — overlap.** Segments 09:00–10:30 (E1), 10:30–11:00 (E1 and E2 → `first_out` gives E1, started first), 11:00–12:00 (E2). E1 = 2 h, E2 = 1 h, stopped union `D` = 3 h = 10 800 s.

**Step 2 — plan ledger.**

| Formula | Arithmetic | Result |
|---|---|---|
| Planned capacity | 10 × 24 | 240 |
| `k` | 240 / 240 | 1 (no scaling) |
| Availability E1 | 10 × 2 × 1 | 20 |
| Availability E2 | 10 × 1 × 1 | 10 |
| Running capacity | 240 − 30 | 210 |
| Performance total | max(0, 210 − 200) | 10, no claim → 0 attributed |
| Gain | max(0, 200 − 210) | 0 |
| Quality | 200 − 196 | 4 (remainder, basis measured) |
| Attributed | 20 + 10 + 4 | 34 |
| Gap (shortfall) | 240 − 196 | 44 |
| Residual (unaccounted) | 44 − 34 | 10, flag `unaccounted` |
| Check | 34 + 10 = 44 | `PLAN_NOT_CONSERVED` passes |

**Step 3 — capacity ledger.**

| Formula | Arithmetic | Result |
|---|---|---|
| Capacity | 12.5 × 24 | 300 |
| Availability | 12.5 × 2 + 12.5 × 1 | 37.5 |
| Effective | 300 − 37.5 | 262.5 |
| Performance | max(0, 262.5 − 200) | 62.5 (unexplained) |
| Quality | 200 − 196 | 4 |
| Residual | 300 − (0 + 37.5 + 62.5 + 4) − 196 + 0 | 0 |

**Step 4 — operational OEE.**

| Term | Arithmetic | Result |
|---|---|---|
| `S` | 24 h | 86 400 s |
| `R` | 86 400 − 10 800 | 75 600 s (21 h) |
| `U` | 200 × 21 h / (12.5 × 21) = 200 / 12.5 | 16 h = 57 600 s |
| `V` | 196 / 12.5 | 15.68 h = 56 448 s |
| Availability | 21 / 24 | 0.875 |
| Performance | 16 / 21 | 0.7619047619 |
| Quality | 15.68 / 16 | 0.98 |
| OEE | 15.68 / 24 | 0.6533333333 |
| Check | 0.875 × 0.98 × 16/21 = 13.72 / 21 | 0.6533333333 |

**Step 5 — reconciled PLA OEE** (`G` 196, `LA` 37.5, `LP` 62.5, `LQ` 4, `T` 300): A = 262.5 / 300 = 0.875; P = 200 / 262.5 = 0.7619047619; Q = 196 / 200 = 0.98; OEE = 196 / 300 = 0.6533333333. Equal to step 4 here because the sustained rate is constant.

**Step 6 — capacity gap.** nameplate→demonstrated 4.375 (ratio 0.21875); demonstrated→sustained 3.125 (0.2); sustained→planning 2.5 (0.2); utilisation sustained/nameplate 0.625, planning/sustained 0.8.

**Step 7 — valuation (plan ledger).**

| Line | Margin view | Cost-per-hour view |
|---|---|---|
| Availability E1, 20 t, 7 200 s | 20 × 400 = 8 000 | 7 200 / 3 600 × 1 500 = 3 000 |
| Availability E2, 10 t, 3 600 s | 10 × 400 = 4 000 | 3 600 / 3 600 × 1 500 = 1 500 |
| Quality, 4 t | 4 × 400 = 1 600 | — (no seconds) |
| Residual, 10 t | 10 × 400 = 4 000 | — |
| Totals per view (never added across views) | attributed 13 600, residual 4 000 | 4 500 |

**Step 8 — statement and waterfall.**

| Statement row | t | USD (margin) |
|---|---|---|
| Plan target | 240 | |
| Actual good production | 196 | |
| Production shortfall | 44 | |
| Equipment downtime loss (availability) | 30 | 12 000 |
| Reduced throughput loss (performance) | 0 | 0 |
| Quality loss | 4 | 1 600 |
| Gross attributed loss | 34 | 13 600 |
| Recovery | 0 | 0 |
| Net accounted loss | 34 | 13 600 |
| Unaccounted loss | 10 | 4 000 |

Waterfall: 240 → availability −30 → 210 → quality −4 → 206 → unaccounted −10 → 196 = closing (`closes = true`).

Tolerance variant: with `percent 5`, tolerance = 240 × 5 / 100 = 12; |10| ≤ 12, so submit writes a `tolerance_adjustment` line of 10 and the final residual is 0. With the seed `zero`, the 10 t stays unaccounted until someone codes it (e.g. a slowdown event claiming the performance loss).

Coverage variant: a 1 h MQTT gap gives ratio 23 / 24 = 0.9583333333 → `partial`, readiness `open`, submit refused `ACTUALS_INCOMPLETE`.

**Declared variant of the same day.** The PLA message declares planned 240, actual 196, shortfall 44, reasons "Extruder trip" (availability) weight 0.6 and "Off-spec pellets" (quality) weight 0.3 (Σ 0.9, partial split).

| Formula | Arithmetic | Result |
|---|---|---|
| Identity gap | 240 − 196 − 44 | 0 (no flag) |
| Line 1 (availability) | 44 × 0.6 | 26.4 |
| Line 2 (quality) | 44 × 0.3 | 13.2 |
| Attributed | 26.4 + 13.2 | 39.6 |
| Residual (unaccounted) | 44 − 39.6 | 4.4 |
| Stops cross-check (information) | 3 h × 10 t/h | `stops_cross_check:30:t` |
| Capacity ledger, reconciled OEE | — | `capacity_not_applicable`, `declared_basis` |
| Margin value | 26.4 × 400; 13.2 × 400; 4.4 × 400 | 10 560; 5 280; 1 760 |

## 3.9 Period and revision lifecycle

```mermaid
stateDiagram-v2
  [*] --> Draft: first calculation run
  Draft --> Draft: recalculated (new run, decisions kept)
  Draft --> InReview: submit
  Draft --> Cancelled: cancel
  InReview --> Draft: reject
  InReview --> Cancelled: cancel or calendar rebuild
  InReview --> InReview: inputs changed, figures differ (stale)
  InReview --> Approved: approve
  Approved --> Approved: inputs changed (change proposal, no run)
  Approved --> NextDraft: revise (revision n+1)
  NextDraft --> InReview: submit
  Approved --> MonthOpen: month close starts
  MonthOpen --> QuantitiesClosed: close quantities
  QuantitiesClosed --> FinanceSignedOff: finance sign-off
  QuantitiesClosed --> MonthOpen: reopen
  FinanceSignedOff --> MonthOpen: reopen
  FinanceSignedOff --> Locked: lock
  Locked --> [*]
```

| State / action | Rule | Source |
|---|---|---|
| Revision lifecycles | `draft`, `in_review`, `approved`, `cancelled` | `accounting/entities/accounting-revision.entity.ts:5-11` |
| Period readiness label | `open` → `complete_inputs` (ended, inputs complete) → `reconciled` (approved) | `periods/entities/production-period.entity.ts:17-22` |
| Submit | Editor must have seen the current run and content hash; stores `submittedHash`; tolerance lines written | `reconciliation/submission.service.ts:154-191`, `:218-225` |
| Approve | Revision in review, not stale, same submitted and content hash (else 409 `STALE_SUBMISSION`); stores the approval snapshot; revision immutable | `reconciliation/approval.service.ts:62-119` |
| Reject | Back to draft with the reason | `reconciliation/approval.service.ts:121-173` |
| Revise | New draft n+1 carrying decisions and manual lines; the approved revision stays published until n+1 is approved | `reconciliation/revise.ts:160-205` |
| Revision-locked | A period whose latest revision is not a draft is never recalculated: the run returns `revision_locked` | `accounting/accounting-run.service.ts:125-136` |
| `sameFigures` | After approval or submission, a new input hash is a restatement only if ledger totals, reconciled slices or valued USD amounts (every view) change, or an approved line is re-coded. Same figures → in review stays fresh, no proposal, an open system proposal is dismissed | `reconciliation/proposal-figures.ts:56-70`, `reconciliation/workflow-revision-hooks.ts:51-75` |
| Change proposal | Different figures on an approved revision → proposal with before / after preview; accepting it opens a revision (after close when the month is locked) | `reconciliation/workflow-revision-hooks.ts:36-47`, `reconciliation/revise.ts:103-108` |
| Late data window | Late or corrected data recomputes a period up to `lateDataWindowDays` after its end (default 45) | `domain/actuals/period/period-actuals.types.ts:48-52` |
| Month close | `open` → `quantities_closed` → `finance_signed_off` → `locked`; close, finance sign-off and lock need every period approved / certified and no open proposal (`CLOSE_PREREQUISITES`); after lock, approved periods change only through a proposal accepted "after close" | `domain/close/month-close-machine.ts:5-112` |

**Two-person rule and super admin.**

| Decision | Normal user | Super admin | Source |
|---|---|---|---|
| Approve / reject a period | Not the submitter, not a line author, not the reviser (403 `SEPARATION_OF_DUTIES`) | May decide alone; stored as a self-decision for auditors | `reconciliation/approval.service.ts:92`, `:106`, `:134`; `domain/reconciliation/separation-of-duties.ts`; `domain/approvals/self-decision.ts:1-14` |
| Materiality review, finance sign-off | Different person from the quantity closer and the materiality reviewer | May sign alone | `domain/close/month-close-machine.ts:69-90` |
| Policy versions (oee, tolerance, loss accounting, valuation) | Drafter cannot approve | May approve alone (recorded) | see [5. New plant setup](#5-new-plant-setup) |

## 3.10 Edge cases

| Case | Behaviour | Source |
|---|---|---|
| No plan (computed) | Plan ledger empty, flag `no_plan_target`; capacity ledger and OEE still computed | `domain/accounting/plan-ledger.ts:258-265` |
| No plan (declared, `targetSource = declared`) | Target = OT `planned`; OT omits it → `declared_target_missing`, no gap or residual | `domain/accounting/declared-ledger.ts:113-124`, `:203` |
| No production loss event (declared) | `declared_loss_missing`; a date event of the other grain → `declared_grain_mismatch`; approval refused | `domain/accounting/declared-ledger.ts:149-153`, `reconciliation/approval.service.ts:324-333` |
| Missing signals | Coverage < 1 → `partial`; no data → `missing`; actuals null → `actuals_missing`, gap and residual null, OEE P/Q/OEE null with reason; submit `ACTUALS_INCOMPLETE` | `domain/actuals/period/slice-actuals.ts:334-351`, `domain/accounting/plan-totals.ts:29-38` |
| Gross unknown, good known | Quality and performance not computed (`gross_unknown`); Q null `quality_evidence_missing` | `domain/accounting/ledger-common.ts:212-221`, `domain/kpi/operational-oee.ts:80-96` |
| Overlapping events | Each second once: `first_out` (seed) or `equal_share`; derates capped at 100 % (`derate_capped`) | `domain/accounting/cause-allocator.ts:33-45` |
| Causes claim more than the component | Kept unscaled, `claim_exceeds_component` / `bridge_required`, excess in the residual | `domain/accounting/capacity-ledger.ts:208-215`, `domain/accounting/plan-ledger.ts:243-251` |
| Shift crossing midnight (plant tz) | Belongs to the production date of its start relative to the operational day start; the stop is split at the period edge pro rata (each segment) | `domain/calendar/schedule-metrics.ts:87-98`, `domain/accounting/reason-split.ts:36-41` |
| OT day 00:00–24:00 against a 06:00 plant day | Matched by production date, flagged `declared_date_window_mismatch` | `domain/accounting/declared-ledger.ts:148` |
| Retracted or superseded events | Not loaded (`physical_state IN ('open','closed')`); the retraction recomputes the period; approved → `sameFigures` decides on a proposal | `accounting/loss-event-rows.ts:72`, `:84`, `:106` |
| Running (open) stop | Measured to `asOf` (≤ period end) | `domain/accounting/accounting.types.ts:155-156`, `domain/accounting/segmentation.ts:36-42` |
| Overproduction | `overproduction = −gap`, no unaccounted; attributed loss → `conflict` | `domain/accounting/plan-totals.ts:41-53` |
| Negative declared shortfall | Stored with quantity 0; no lines | `production-event/production-loss.ts:34-40`, `domain/accounting/declared-lines.ts:150` |
| Grade transition older than 31 days | No carry-in; plan or default product | `periods/product-evidence.ts:24-30` |
| Unit mismatch | Never converted: `uom_mismatch` / `uom_missing`, figures null | `domain/accounting/ledger-common.ts:209-211`, `domain/accounting/declared-ledger.ts:171-176` |

## 3.11 Doc drift

| Item | Doc says | Code says (wins) |
|---|---|---|
| Negative declared shortfall | `docs/PROACT_APPLICATION_GUIDE.md` §5.7: refused with 422 `VALIDATION_FAILED` | Accepted and stored with quantity 0 (overproduction, P3-7): `production-event/production-loss.ts:34-40`, `:64-93` |
| Grade carry-in horizon | `plans/DECISIONS.md` M8: 31 days confirmed by the owner (8 Dec) | Value 31 matches, but the code comment still reads "to confirm with the owner": `periods/product-evidence.ts:20-24` |
| Overlap default | Guide §5: `first_out` default | Seeded policy versions say `first_out` (`periods/engine-policy-bodies.ts:68-75`); a stored version without the field still falls back to `equal_share` (`domain/accounting/cause-allocator.ts:35`, `domain/accounting/segmentation.ts:218`) |

---

# 4. DA calculations

Downtime analysis (DA) in Traverse Forge: how a stop arrives, how it is coded and verified, and how every downtime and reliability figure is computed. All downtime and reliability formulas are part of **KPI engine 2.14.7** (`server/pro-act-backend/src/domain/kpi/period-kpis.ts:68`), unless the row says otherwise. Tonnes lost belong to **ACCOUNTING 2.16.2** (`domain/accounting/period-accounting.ts:64`); see [3. PLA calculations](#3-pla-calculations).

Paths below are relative to `server/pro-act-backend/src/` unless they start with `src/` (frontend). Durations are seconds, stored times are UTC `timestamptz`, and every interval is half-open `[start, end)`. Screens show plant time.

## 4.1 Pipeline

```mermaid
flowchart LR
  MQTT["MQTT topic prefix/downtime (downtime_stop)"] --> INT["Intake + normaliser (see section 2)"]
  INT --> EV["Stop event: open (end null)"]
  EV -->|"higher revision with end_time"| CL["Stop event: closed"]
  EV -->|"CANCELLED"| RT["Retracted"]
  STATE["Unit state timeline"] -->|"state engine"| EV
  CL --> COD["Coding: reason, schedule class, equipment, failure detail"]
  EV --> COD
  COD --> VER["Verification (supervisor) + validation (maintenance)"]
  COD --> RUN["Calculation run per period"]
  VER --> RUN
  RUN --> KPI["kpi_results: downtime, availability, MTBF, breakdown cells"]
  RUN --> LED["Loss ledgers: stop seconds x rate = tonnes (section 3)"]
  KPI --> REP["Reports: /downtime pages, Pareto, reliability, bad actors"]
  LED --> APP["Period approval"]
  EV --> TRG["RCA triggers: duration, repeat, cumulative, consequence, rules"]
  APP --> TRG2["RCA triggers on approved impact: cost, quantity"]
```

| Step | What happens | Source |
|---|---|---|
| Topic | `<prefix>/downtime`, no unit level; message type `downtime_stop`, not retained | `intake/adapters/mqtt/gateway/message-types/downtime-stop.ts:55-60`, `gateway-topic.ts:24-46` |
| Payload | `status` OPEN / CLOSED / CANCELLED; `start_time`, `end_time` (null while OPEN, required when CLOSED); `equipment_code`, `reason_code`, `schedule_class` planned / unplanned / external, `impact` full_stop / partial, `capacity_loss_fraction` (0, 1] | `intake/adapters/mqtt/gateway/contract/gateway-schemas.ts:178-211` |
| One stop | Source object `downtime:<event_id>`; each `event_revision` corrects it; CANCELLED retracts it | `downtime-stop.ts:69-70`, `handlers/downtime-stop.handler.ts:74-83` |
| Classification on create | `physicalType = downtime`, `oeeComponent = availability`, `scheduleClass = schedule_class ?? unknown`, `impactMode = partial ? fractional : full_stop`, `impactFraction = capacity_loss_fraction` | `handlers/downtime-stop.handler.ts:165-177` |
| Codes | Equipment and reason resolved through the connection aliases at the stop start; unknown equipment keeps the stop on its unit (`unknown_equipment`), unknown reason leaves it uncoded (`unknown_code`) | `handlers/downtime-stop.handler.ts:121-150` |
| Derived stops | The state engine turns state pieces into stops: `internal_stop` → unplanned, `planned_stop` / `standby` → planned, `starved` / `blocked` → external; 5 s debounce, 10 s restart confirmation | `domain/reliability/derived-stops.ts:19-25`, `:40-43`, `:178` |
| Calculation | One run per period (grain `shift` or `day`) computes ledgers and KPIs together | `domain/cadence/period-grain.ts:2`, `domain/kpi/period-kpis.ts:243-266` |
| Reports | `GET /api/v2/reports/downtime`, `/downtime-bundle`, `/reliability`, `/bad-actors`; pages `/downtime`, `/downtime/stops`, `/downtime/causes`, `/downtime/trends`, `/downtime/reliability`, `/reliability/bad-actors` | `v2/reports/kpi-reports-v2.controller.ts:83-134`, `v2/reports/bad-actor-v2.controller.ts:30`, `src/features/analysis-navigation/analysis-pages.ts:4-9` |

Topic routing, outbox and recalculation are in [2. MQTT intake pipeline](#2-mqtt-intake-pipeline).

## 4.2 Event lifecycle

An event has three independent state fields: physical state, coding state and RCA state (`domain/events/event-classification.ts:43-55`, `:72-76`). Verification and validation are separate columns (`verifiedAt`, `validatedAt`), not a state value (`domain/events/coding-verification.ts:34-39`).

```mermaid
stateDiagram-v2
  [*] --> open: OPEN message, manual create, state engine
  open --> closed: end time set (CLOSED revision or close)
  open --> retracted: CANCELLED or retract
  closed --> retracted: CANCELLED or retract
  open --> superseded: split or merge
  closed --> superseded: split or merge
  superseded --> [*]
  retracted --> [*]
  state closed {
    [*] --> uncoded
    uncoded --> coded: reason set
    coded --> uncoded: reason cleared
    coded --> verified: supervisor verifies
    verified --> coded: a verified field changes
    verified --> validated: maintenance validates failure detail
  }
```

| Step | Rule | Who (role) | Source |
|---|---|---|---|
| Create, edit / code, split, merge, bulk code, close, retract | Any of the writer roles; production accountant and viewer are read-only | `operator`, `production_engineer`, `reliability_engineer`, `manager_approver` (SuperAdmin / OrgAdmin satisfy every role) | `v2/production-events/event-write-roles.ts:9-14`; routes `v2/production-events/production-events-v2.controller.ts:159-186`, `production-event-operations-v2.controller.ts:61-152` |
| Coded | A reason makes the stop `coded`; a stop without a reason is `uncoded` unless "investigation pending" | system on every write | `production-event/event-write-model.ts:278-290` |
| Verify (`POST /api/v2/production-events/verification`) | Stop or declared loss event; coded or investigation pending; not verified yet; not by the author of the current coding (maker–checker) | `manager_approver`, `production_engineer` of the unit | `domain/events/coding-verification.ts:99-109`, `v2/production-events/verification-roles.ts:7-10`, `stop-verification-v2.controller.ts:72-73` |
| Validate failure detail (`POST .../:id/validate-failure`) | Stop with failure detail, already verified, not validated, not by the coder | `reliability_engineer` | `coding-verification.ts:122-133`, `verification-roles.ts:12`, `stop-verification-v2.controller.ts:93-94` |
| Verification cleared | A change to reason, reason weights, investigation pending, impact code, schedule class, OEE component, impact mode / fraction, origin unit / asset, start or end clears `verifiedAt`; failure-detail changes clear `validatedAt`; becoming uncoded clears verification | system | `coding-verification.ts:8-22`, `:42-68` |
| Split | `start < splitAt < end` (before now while open) → children `[start, splitAt)` and `[splitAt, end)`; parent `superseded` | writers | `domain/events/event-operations.ts:32-51`, `event-operations/split-command.ts:71-89` |
| Merge | Same unit, compatible classification, gaps ≤ policy `maxGapSeconds`; result spans the union; contributors `superseded` by it | writers | `event-operations.ts:90-126`, `:173-190`; `event-operations/merge-command.ts:112-133` |
| Retract | Physical state `retracted`; v1 status `Cancelled` | writers, or source `CANCELLED` | `event-operations/retract-command.ts`, `domain/events/legacy-status.ts:32-39` |
| No change after the end | Superseded or retracted events answer 409 `INVALID_STATE` | — | `event-operations/operation-support.ts:75-89` |
| SuperAdmin | Bypasses maker–checker on verify and validate; data and state rules still apply | SuperAdmin | `coding-verification.ts:102-107`, `:125-131` |

## 4.3 Definitions used by every formula

| Term | Definition | Source |
|---|---|---|
| Stop event | `physicalType = downtime` and `impactMode` not `none` / `fractional` | `domain/reliability/stop-definition.ts:36-40`, `domain/accounting/segmentation.ts:64-66` |
| Partial-impact event (derate / slowdown) | `physicalType` slowdown or downtime, `impactMode = fractional`, `impactFraction` not null | `segmentation.ts:69-75` |
| Unplanned stop | Stop with schedule class `unplanned` or `unknown` (MQTT default when `schedule_class` is absent) | `stop-definition.ts:25-28`, `:42-55` |
| Functional failure | `FailureWO` event, or unplanned / unknown downtime with severity `critical` / `degraded`, or with a failure mode and no severity (`incipient` is not a failure) | `stop-definition.ts:63-77` |
| Micro-stop | Occurrence (union of its stopping events, open ones to `asOf`) shorter than its threshold: 0 for a trip reason or a functional failure, else the asset-class threshold, else `microStopSeconds` | `domain/accounting/micro-stop-threshold.ts:30-47`, `segmentation.ts:78-96` |
| Treatment | `idle` component → out of the schedule; `performance` component or micro → micro-stop (running time, performance loss); otherwise availability stop | `domain/accounting/stop-treatment.ts:19-25` |
| Occurrence | One physical stop across its events (split children share it); counted once | `domain/kpi/downtime-measures.ts:10-16` |
| Repeat incident (SME D5) | Stops of the same unit, asset and reason starting ≤ `incidentWindowSeconds` (default 120) after the previous one ended; counted once in failure counts, each stop keeps its own duration; uncoded stops are never grouped | `domain/events/stop-incidents.ts:70-90`, `periods/stop-event-options.ts:22-29` |

`oee_policy` seed body: `plannedStopsInsideScheduleReduceAvailability = true`, `derateComponent = performance`, `microStopSeconds = 60`, `overlapAllocation = first_out`, `transitionAllowanceInPlan = loss` (`periods/engine-policy-bodies.ts:68-75`). A plant reads only its approved version; how a plant gets one is in [5. New plant setup](#5-new-plant-setup).

## 4.4 Formulas

### 4.4.1 Downtime duration, clipping and overlap

```
bounded(e)  = [e.start, e.end ?? asOf)                                 (empty if end ≤ start)
cuts        = {W.start, W.end} ∪ {every bounded edge and plannedEnd strictly inside W}
for each piece p = [cut_i, cut_i+1) with active stops:
    seconds(p) = cut_i+1 − cut_i
    first_out  : whole piece → occurrence with the earliest start
    equal_share: piece / n active occurrences (8-place shares, Σ = 1)
downtime_total = Σ allocated seconds = |union of stops ∩ W|
```

| Variable | Meaning | Source |
|---|---|---|
| `W` | Period window (shift or plant day), half-open | `domain/kpi/downtime-measures.ts:18-22` |
| `asOf` | Run instant; an open stop is measured to it (≤ period end) | `segmentation.ts:36-42` |
| `plannedEnd` | Approved end of a planned stop; seconds after it are `unplanned` with `overrun = true` (SME D4) | `domain/kpi/downtime-allocation.ts:19-21`, `:77-83` |
| cut points | Every stop edge inside `W`; this is the clipping to the period | `downtime-allocation.ts:23-42` |
| allocation | One cause per occurrence (its earliest active event); `first_out` or `equal_share` by policy | `downtime-allocation.ts:58-88`, `domain/accounting/cause-allocator.ts:33-45` |

Duration KPIs (`downtime-measures.ts:77-135`), all over allocated seconds inside `W`:

| Metric | Formula |
|---|---|
| `downtime_total` | Σ allocated seconds (micro-stops included) |
| `downtime_planned` / `downtime_unplanned` / `downtime_external` | Σ availability-stop seconds with that class (overrun pieces are unplanned) |
| `unknown_time` | Σ availability-stop seconds with class `unknown` (not in `downtime_unplanned`) |
| `downtime_maintenance_overrun` | Σ seconds after a planned stop's `plannedEnd` |
| `microstop_time` | Σ micro-stop seconds |
| `downtime_in_schedule` | Stopped seconds inside scheduled time, before unknown state time is taken off |

### 4.4.2 Availability

ISO 22400 time model (`domain/kpi/operational-oee.ts:6-24`, `:42-77`; `domain/kpi/ideal-time.ts:28-42`):

```
S = Σ seconds of segments not excluded                     (excluded = calendar exclusion, idle stop,
                                                            planned stop when the policy flag is false)
D = Σ seconds of non-excluded segments with an availability stop
    (+ capped derate fractions when derateComponent = availability)
R = S − D
availability (OEE A)        = R / S
scheduled_availability      = (S' − D') / S'   with every stop inside the schedule, flag forced true
controllable_availability   = (S' − D') / (S' − external)
onstream_factor             = max(0, (calendar − U) − downtime_total) / (calendar − U)
```

| Variable | Meaning | Source |
|---|---|---|
| `S`, `D` | Scheduled and stopped seconds of the period, net of unknown state time `U` (D08) | `period-kpis.ts:314-323`, `domain/kpi/known-time.ts` |
| `S'`, `D'` | Same, but planned stops always count (policy flag forced `true`) | `domain/kpi/downtime-inputs.ts:38-73` |
| `external` | Stopped seconds the first-out allocation gives to class `external` (feed, utilities, blocking, derived starvation) | `ideal-time.ts:51-67`, `downtime-inputs.ts:66-71` |
| `calendar` | `W.end − W.start` | `downtime-measures.ts:216-246` |
| `U` | Unknown state seconds (only with a state timeline) | `downtime-measures.ts:218-223` |
| zero `S` | Value null with reason `no_scheduled_time` (or `no_known_time`) | `operational-oee.ts:49-58` |

Controllable availability: `downtime-measures.ts:195-213`. Performance, quality and OEE use the same `S` and `R`; see [3. PLA calculations](#3-pla-calculations).

### 4.4.3 Planned vs unplanned in OEE

| Case | OEE availability (`availability`) | `scheduled_availability` | Source |
|---|---|---|---|
| Planned stop inside the schedule, flag `true` (seed) | In `D`, lowers A | In `D'` | `segmentation.ts:97-100` |
| Planned stop, flag `false` | Out of `S` (exclusion `planned_stop`), does not touch A | Still in `D'` | `segmentation.ts:97-100`, `:188-203`, `downtime-inputs.ts:42-49` |
| Planned stop past `plannedEnd` | The overrun is an unplanned stop in `D` either way | Same | `segmentation.ts:120-123`, `:225-229` |
| Calendar exclusion (not scheduled) | Out of `S` | Out of `S'` | `segmentation.ts:193-196` |
| Stop coded `idle` | Out of `S` (exclusion `idle_stop`) | Out of `S'` too (the forced flag covers planned stops only) | `segmentation.ts:97-99`, `:201-202` |
| External / unknown class | In `D` | In `D'`; excluded only from the controllable base | `downtime-measures.ts:195-213` |
| Micro-stop, derate | Stay in `R`; show in performance | Same | `operational-oee.ts:37-41` |

### 4.4.4 Stop count, mean stop duration, coded ratio

Over availability-stop occurrences only (micro-stops out), and without a derived stop that lies wholly inside one of the unit's own recorded stops (a "twin") (`downtime-measures.ts:141-187`, `downtime-inputs.ts:112-124`):

```
stop_count          = #occurrences with W.start ≤ start < W.end
carry_in_count      = #occurrences with start < W.start and (end null or end > W.start)
mean_stop_duration  = Σ (end − start) / #occurrences with W.start < end ≤ W.end   (full extent; open ones censored)
coded_downtime_ratio= Σ allocated seconds with a reason / Σ allocated seconds      (micro-stops and derived starvation out)
```

Coded ratio: `downtime-measures.ts:254-278`.

### 4.4.5 MTBF, mean downtime to restore, MTTR

```
exposure  = max(0, S − D)       S, D net of unknown time; D = stop seconds of every class, each second once;
                                micro-stops and derates are operating time
eligible  = unplanned stops with a failure code and duration ≥ threshold
          + failure work orders not overlapping such a stop on the same asset
counted   = eligible, repeat-incident stops once (at the incident start)
MTBF      = exposure / #counted with W.start ≤ start < W.end
MDTR      = Σ (end − start) / #eligible stops restored in W   ("mean downtime to restore")
MTTR      = Σ active repair seconds / #restored failures with CMMS repair evidence
```

| Variable | Meaning | Source |
|---|---|---|
| exposure | `mtbfExposure`, computed with `derateComponent = performance` | `domain/reliability/stop-definition.ts:106-116`, `period-kpis.ts:282-290` |
| threshold | Micro-stop threshold of the occurrence (0 for a critical / degraded failure) | `domain/kpi/reliability.ts:49-69` |
| restored in W | `W.start < end ≤ W.end`; open failures are censored and counted in the cohort | `reliability.ts:71-75`, `:126-149` |
| active repair | `activeRepairSeconds`, else `repairEnd − repairStart` of the CMMS operations | `reliability.ts:152-188` |
| no failures | MTBF null with reason `no_failures`, exposure still stored | `reliability.ts:100-124` |
| no evidence | MTTR `unavailable`, reason `repair_evidence_missing`; partial evidence → provisional `repair_evidence_partial` | `reliability.ts:163-171` |
| per asset | Same three measures per asset with a failure; a standby asset uses its own running time | `reliability.ts:190-235`, `domain/kpi/standby-mtbf.ts` |

### 4.4.6 Pareto ranking

```
cells   = kpi_results breakdown rows (metric downtime_total or stop_count, dimension
          reason / impact / oee_component / asset) of the shown runs, availability stops only by default
group   = Σ numerator per key, ORDER BY Σ DESC, key
share_i = amount_i / total          cumulativeShare_i = Σ_{j ≤ i} amount_j / total   (10 decimals)
```

| Item | Rule | Source |
|---|---|---|
| Breakdown cells | Allocated seconds per dimension × schedule class × stop kind; a weighted multi-reason stop splits its seconds by weight under `reason` | `domain/kpi/downtime-breakdown.ts:100-108`, `:139-171` |
| Frequency | One count per occurrence starting in `W`, under its first event's codes | `downtime-breakdown.ts:110-130` |
| Not coded | Null key = not coded / not assigned; derived starvation has a null key with its origin unit | `downtime-breakdown.ts:33-47`, `v2/reports/downtime-report.ts:180` |
| Order | `ORDER BY sum(k."numerator") DESC, 1, 2` | `v2/reports/report-sql.ts:328` |
| Share | Running total over the SQL order | `v2/reports/downtime-report.ts:130-162` |
| Filters | `metric` duration / frequency, `scheduleClass`, `includeMicroStops` (default false), `parentReasonId` drill-down | `downtime-report.ts:165-192` |

### 4.4.7 Bad actors

| Item | Rule | Source |
|---|---|---|
| Group | `asset` or `asset` + `failure_mode` | `domain/rca/bad-actor.ts:8-9` |
| Rank by | `quantity` (approved lost quantity, default), `value` (approved USD value), `stops` (unplanned stops and failure work orders) | `bad-actor.ts:5-27`, `v2/reports/bad-actor-v2.controller.ts:30-44` |
| Order | Largest first; unknown values (nothing approved, not valued) after every known one; ties by stops, then key; top `limit` ≤ 50 | `bad-actor.ts:33-47` |
| Window | RCA policy cumulative window (seed 90 days) ending at the end of the month, plant time zone | `bad-actor-v2.controller.ts:35-40` |
| Trigger state | `fired`, `over_threshold` (same-mode unplanned seconds ≥ threshold, halved for critical assets), `below`, `off` | `bad-actor.ts:65-96` |

### 4.4.8 Slowdowns, equivalent downtime and tonnes lost

Slowdowns exist two ways: an MQTT `downtime_stop` with `impact = partial` and `capacity_loss_fraction` (downtime, `fractional`), or a state-engine `reduced_rate` span (physical type slowdown, `fraction = 1 − mean / rated`) (`domain/reliability/derived-slowdowns.ts:6-19`). Neither is stopped time.

```
downtime_equivalent = Σ_e  |[max(e.start, W.start), min(e.end ?? asOf, W.end))| × e.impactFraction
tonnes (stop)       = Σ segments  ratePerSecond × seconds × cause share          (× stream capacity share)
tonnes (derate)     = Σ segments  ratePerSecond × seconds × capped fraction     (no stop or micro-stop active)
                     → at a constant rate: tonnes = equivalent seconds × rate
```

| Variable | Meaning | Source |
|---|---|---|
| `impactFraction` | Raw fraction of the event (not capped) | `domain/kpi/downtime-measures.ts:302-329` |
| derated origin rows | Derived starvation part per origin unit, so a multi-unit scope counts it once | `downtime-measures.ts:336-368` |
| rate | Planning rate (plan ledger, scaled by `k = target / capacity`) or sustained rate (capacity ledger) | `domain/accounting/time-lines.ts:20-21`, `:47-55`, `domain/accounting/plan-ledger.ts:84-109` |
| stop line | `availability` line, quantity = capacity × share; overrun flagged `planned_overrun` | `time-lines.ts:84-92` |
| derate line | Capacity × fraction where no micro-stop is active; overlapping derates capped at Σ ≤ 1 (`derate_capped`) | `domain/accounting/claims.ts:58-93`, `domain/accounting/derate-cap.ts:33-47` |

How these candidate lines are reconciled and approved is in [3. PLA calculations](#3-pla-calculations).

## 4.5 RCA triggers

Seed `rca_policy` (`domain/rca/rca-policy.ts:90-103`); critical-asset threshold = value × `thresholdFactor` (`rca-policy.ts:234-240`).

| Trigger | Fires when | Seed | Source |
|---|---|---|---|
| duration | Unplanned stop: max(event seconds, occurrence seconds) ≥ threshold; open stops on elapsed time, provisional | 7 200 s (3 600 s critical) | `domain/rca/rca-triggers.ts:133-160` |
| repeat | Same-problem incidents of the asset in the window ≥ count (`asset_and_mode`; `asset` = functional failures only) | 3 in 30 days | `rca-triggers.ts:162-188` |
| cumulative (bad actor) | Same asset + mode unplanned seconds in the window ≥ threshold | 28 800 s in 90 days (14 400 s critical) | `rca-triggers.ts:190-212` |
| consequence | `sol_type` or `severity` in the policy lists; never linked to an open case | Safety / Critical | `rca-triggers.ts:215-237` |
| rule | An active `rca_trigger_hint` rule matches the event facts | — | `rca-triggers.ts:239-262` |
| quantity | On period approval: approved lost quantity ≥ share × the unit's daily plan (same UoM) | 1 % (0.5 % critical) | `domain/rca/approved-triggers.ts:76-105` |
| cost | On period approval: approved USD value ≥ limit | off (finance sets it) | `approved-triggers.ts:55-73` |
| Live only | Retracted and superseded events never fire | — | `rca-triggers.ts:92`, `:277` |
| Outcome | Link to the open same-problem case, else `case_created` when `autoCreate = create` (never advisory), else `recommended` (seed) | recommend | `rca-triggers.ts:316-339` |
| Withdrawal (D15) | An open provisional recommendation whose key the latest evaluation no longer produces is dismissed by `trigger-reevaluation`; a retraction dismisses every open recommendation of the event; a withdrawn one that fires again is reopened | — | `domain/rca/trigger-withdrawal.ts:33-79`, `rca-triggers.ts:323-324` |

## 4.6 Worked example

HDPE line, one plant day `W = [D 00:00, D+1 00:00)` plant time = 86 400 s; no calendar exclusion, no state timeline (U = 0); seed `oee_policy`; planning rate 10 t/h, so the 240 t/day declared plan gives `k = 1`.

| Event | Interval (plant time) | Class | Coding | Seconds |
|---|---|---|---|---|
| A | 02:00–04:00, `plannedEnd` 04:00 | planned | "Planned screen change" | 7 200 |
| B | 09:00–10:30, asset EXT-01 (not critical) | unplanned | "Extruder gearbox trip", failure mode set, severity critical; CMMS repair 09:15–10:15 | 5 400 |
| C | 15:00–15:45 | unplanned | not coded | 2 700 |
| Slowdown | 18:00–22:00, `impact = partial`, `capacity_loss_fraction = 0.25` | unplanned | — | 14 400 |

All three stops are ≥ 60 s, so none is a micro-stop; nothing overlaps, so `first_out` and `equal_share` give the same allocation.

**Durations**

| Metric | Arithmetic | Value |
|---|---|---|
| `downtime_total` | 7 200 + 5 400 + 2 700 | 15 300 s (4 h 15 min) |
| `downtime_planned` | A | 7 200 s |
| `downtime_unplanned` | 5 400 + 2 700 | 8 100 s |
| `downtime_external`, `unknown_time`, `microstop_time`, overrun | — | 0 |
| `downtime_equivalent` | 14 400 × 0.25 | 3 600 s |
| `stop_count` / `carry_in_count` | A, B, C start in W | 3 / 0 |
| `mean_stop_duration` | 15 300 / 3 | 5 100 s (85 min) |
| `coded_downtime_ratio` | (7 200 + 5 400) / 15 300 = 12 600 / 15 300 | 0.823529 (82.35 %) |

**Availability**

| Metric | Arithmetic | Value |
|---|---|---|
| OEE `availability` (flag `true`) | (86 400 − 15 300) / 86 400 = 71 100 / 86 400 | 0.822917 (82.29 %) |
| OEE `availability` if flag `false` | S = 86 400 − 7 200 = 79 200; (79 200 − 8 100) / 79 200 = 71 100 / 79 200 | 0.897727 (89.77 %) |
| `scheduled_availability` | 71 100 / 86 400 (flag ignored) | 0.822917 |
| `controllable_availability` | 71 100 / (86 400 − 0) | 0.822917 |
| `onstream_factor` | (86 400 − 15 300) / 86 400 | 0.822917 |

The slowdown stays in `R`: it lowers performance, not availability.

**Reliability**

| Metric | Arithmetic | Value |
|---|---|---|
| Eligible failures | B only (C has no failure code, A is planned) | 1 |
| exposure | 86 400 − 15 300 (the slowdown is operating time; with flag `false`: 79 200 − 8 100, the same) | 71 100 s |
| MTBF | 71 100 / 1 | 71 100 s = 19.75 h |
| Mean downtime to restore | 5 400 / 1 | 5 400 s = 1.50 h |
| MTTR | (10:15 − 09:15) / 1 | 3 600 s = 1.00 h |

**Pareto by reason (duration)**

| Rank | Reason | Seconds | Share | Cumulative |
|---|---|---|---|---|
| 1 | Planned screen change | 7 200 | 0.470588 | 0.470588 |
| 2 | Extruder gearbox trip | 5 400 | 0.352941 | 0.823529 |
| 3 | Not coded | 2 700 | 0.176471 | 1.000000 |
| | Total | 15 300 | 1.000000 | |

With `scheduleClass = unplanned`: gearbox trip 5 400 (0.666667), not coded 2 700 (0.333333, cumulative 1.000000). By frequency each reason has 1 stop (one third each).

**Tonnes lost at 10 t/h (= 1/360 t per second)**

| Cause | Arithmetic | Tonnes |
|---|---|---|
| A (availability line, class planned) | 7 200 / 360 | 20.0 |
| B | 5 400 / 360 | 15.0 |
| C (uncoded: line without a reason) | 2 700 / 360 | 7.5 |
| Slowdown via equivalent downtime | 3 600 / 360 (= 14 400 × 10/3 600 × 0.25) | 10.0 |
| Total candidate loss | 20 + 15 + 7.5 + 10 | 52.5 |

Output at plan rate over the run time would be 71 100 / 360 = 197.5 t; 240 − 197.5 = 42.5 t = stops (20 + 15 + 7.5); the slowdown's 10 t is on top, so expected output is 187.5 t. Conservation against measured output is in [3. PLA calculations](#3-pla-calculations).

**RCA triggers (seed policy)**

| Trigger | Result |
|---|---|
| duration on B | 5 400 < 7 200 → does not fire (it would at 3 600 s if EXT-01 were critical) |
| repeat / cumulative | One incident, 5 400 s < 28 800 s → no |
| quantity on approval | Threshold 1 % × 240 = 2.4 t. If the approved lines keep the figures above, A (20 t), B (15 t), C (7.5 t) and the slowdown (10 t) each fire per occurrence, as `recommended`; the approved-impact path does not filter by schedule class (`rca-case/triggers/approved-trigger-inputs.ts:6-21`) |

## 4.7 Edge cases

| Case | Behaviour | Source |
|---|---|---|
| Stop crossing midnight or the period end | Clipped at the cut points: each period gets only its own seconds; `stop_count` only in the period where it starts, `carry_in_count` in the next; `mean_stop_duration` uses the full extent in the period where it ends | `downtime-allocation.ts:23-42`, `downtime-measures.ts:154-187` |
| Still-open stop | Measured to `asOf`; counted in `stop_count`; censored from `mean_stop_duration` and MDTR (`openCensored`); triggers fire on elapsed time as provisional; the run's revision stays draft and provisional | `segmentation.ts:36-42`, `reliability.ts:126-149`, `rca-triggers.ts:145-152`, `period-kpis.ts:237-242` |
| Open stop and the micro-stop test | Its length so far decides stop vs micro-stop at each run; it can move from micro to stop as it grows | `segmentation.ts:45-67`, `:93-96` |
| Retracted stop | Out of every KPI and ledger; v1 status `Cancelled`; open RCA recommendations withdrawn (`event-retraction`) | `legacy-status.ts:32-39`, `trigger-withdrawal.ts:54-60` |
| Superseded stop (split / merge) | Only the children or the merged event count; split children share one occurrence, so `stop_count` does not double; 409 on any further change | `downtime-measures.ts:148-153`, `cause-allocator.ts:8-18`, `operation-support.ts:75-89` |
| Overlapping stops on one unit | Every second once: `first_out` gives each piece to the earliest occurrence (10:00–10:30 + 10:05–10:45 → 30 min + 15 min); `equal_share` halves the overlap. Both still count as two stops | `cause-allocator.ts:20-45` |
| Overlapping derates | Ledger caps Σ fractions at 1 (`derate_capped`); `downtime_equivalent` uses the raw fractions, so it can exceed ledger tonnes ÷ rate | `derate-cap.ts:33-47`, `downtime-measures.ts:302-311` |
| Planned stop running past `plannedEnd` | Overrun seconds are unplanned (`downtime_maintenance_overrun`, ledger flag `planned_overrun`) | `downtime-allocation.ts:77-83`, `time-lines.ts:17-18` |
| No `schedule_class` from MQTT | Class `unknown`: an unplanned stop for triggers and MTBF, but reported under `unknown_time`, not `downtime_unplanned` | `downtime-stop.handler.ts:170`, `stop-definition.ts:25-28`, `downtime-measures.ts:127-129` |
| `impact = partial` without `capacity_loss_fraction` | `impactFraction` null: not a stop and not a derate, so it adds no time and no tonnes | `downtime-stop.handler.ts:172-174`, `segmentation.ts:69-75` |
| Derived stop inside a recorded stop | Counted once, as the recorded stop | `downtime-inputs.ts:107-124` |
| Unknown reason or equipment code | Stop kept; uncoded or unit-level, with a linked quarantine row to resolve | `downtime-stop.handler.ts:121-150` |

## 4.8 Doc drift

| Doc | Says | Code |
|---|---|---|
| `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md:339` | `capacity_loss_fraction` is given "with `partial`" | The schema only forces `impact = partial` when a fraction is present (`gateway-schemas.ts:205-210`); `partial` with no fraction is accepted and books nothing |
| `docs/PROACT_APPLICATION_GUIDE.md:223` | "Stops inside the schedule, planned or external, reduce availability" as a fixed rule | True only while `plannedStopsInsideScheduleReduceAvailability = true`; `false` moves planned stops out of `S` (`segmentation.ts:97-100`) |
| `docs/PROACT_APPLICATION_GUIDE.md:369` | An unplanned stop is "classed unplanned or not yet classified" | Holds for triggers and MTBF, but `downtime_unplanned` counts class `unplanned` only; `unknown` goes to `unknown_time` (`downtime-measures.ts:97`, `:127`) |

---

# 5. New plant setup

How to configure a plant from nothing until its first unit can go live. Every field, default and rule below was checked against the frontend forms and the backend DTOs on `fix/foundation` (= `main` at 7559046c).

**Example used throughout (invented):** organization `EXAMPLE-ORG`, plant `PLANT-X`, one HDPE extrusion line "Line 1" with one accounting unit `EXT1`, product `HD-X1`, planning rate 10 t/h, declared plan 240 t/day, time zone `Asia/Tehran`. Run-down of this plant: [6. Manual run-down](#6-manual-run-down). The maths behind the settings: [3. PLA calculations](#3-pla-calculations), [4. DA calculations](#4-da-calculations). The intake pipeline: [2. MQTT intake pipeline](#2-mqtt-intake-pipeline).

**Source paths:** `B/` = `server/pro-act-backend/src/`, `F/` = `src/` (frontend). API routes are under `/api` (for example `POST /api/v2/tenants`).

## Setup order

One sequence, kept in the code as `SETUP_STEPS` (`F/features/equipment-setup/setup-steps.ts`, owner decision 10 Dec 2026): the sidebar's Configuration entries and the tabs inside each entry follow it, the Setup guide `/equipment-setup` lists it, and every save dialog's "Next:" link opens the following step (on an entry's last tab, the next entry's first tab). The step sections below keep their numbers; the column "Step" names the section that explains each screen.

| # | Sidebar entry → tab | Address | Step |
|---|---|---|---|
| 1 | Plant setup → Organizations & plants | `/setup/plants` | 1 |
| 2 | Plant setup → Plant settings (time zone, calendar type, digits, week start, weekend) | `/setup/plant-settings` | 1 |
| 3 | Plant setup → Plant hierarchy (read-only tree) | `/setup/hierarchy` | 2 |
| 4 | Administration → User management (a "Next:" link only; not in the guide) | `/users` | 3 |
| 5 | Plant & equipment → Production units | `/master-data/units` | 2 |
| 6 | Plant & equipment → Assets | `/master-data/assets` | 2 |
| 7 | Plant & equipment → Products | `/master-data/products` | 4 |
| 8 | Plant & equipment → Plant flow (optional) | `/master-data/plant-flow` | 2 |
| 9 | Codes & failures → Codes & rules | `/master-data/codes-rules` | 6 |
| 10 | Codes & failures → Failure dictionary (optional) | `/master-data/failure-dictionary` | 6 |
| 11 | Production rules → Stop and plan policy | `/master-data/stop-policy` | 7c |
| 12 | Production rules → Unit impact rules (optional) | `/master-data/unit-impact-rules` | 7c |
| 13 | Production rules → Standby equipment (optional) | `/master-data/standby-equipment` | 7c |
| 14 | Shifts & rates → Calendars & crews | `/setup/calendars` | 5 |
| 15 | Shifts & rates → Profiles & rates | `/setup/profiles` | 4 |
| 16 | Loss accounting & valuation → Loss accounting rules (loss accounting, PLA cadence, tolerance, deadlines, coverage gate and the other plant rules, each with its sign-off) | `/setup/loss-accounting` | 7, 12 |
| 17 | Loss accounting & valuation → Valuation (USD) | `/finance` | 8 |
| 18 | RCA library → Templates, Cause library, Verification checklists (optional) | `/master-data/rca/templates`, `…/causes`, `…/checklists` | 13 |
| 19 | Integration → Connectivity (connection, then its signals) | `/connectivity` | 10, 11 |
| 20 | Integration → Unit state | `/master-data/unit-state` | 11 |
| 21 | Integration → Source priority | `/connectivity/source-authority` | 11 |
| 22 | Setup guide → validate telemetry, then Go live | `/equipment-setup` | Go-live checklist |
| 23 | Daily operations → Plans (plan, generated periods, first period) | `/planning` | 9 |

Old addresses still work: `/admin?tab=settings` and `/settings` open Plant settings, or Loss accounting rules when the anchor is `#loss-accounting`, `#pla-cadence` or `#plant-rule-<kind>` (the anchor travels along); `/master-data/hierarchy` opens Plant hierarchy. The Integration entries are in the sidebar for SuperAdmin; other integration roles reach them from the guide.

| Dependency | Why (code) |
|---|---|
| Plant before everything | Every row is tenant-scoped; the plant zone dates every message (`B/intake/adapters/mqtt/gateway/gateway-profile.ts` `plantZoneProblem`: a gateway connection does not start without it) |
| Unit + product before profile | `ProfileCreateDto` needs `unitId` and `productId` (`B/v2/profiles/profile-v2.dto.ts:90`) |
| Calendar + approved profile before periods | Periods are cut from published calendar shift instances, only for units with an approved profile (`B/periods/period-materializer.service.ts:29`) |
| Cadence row before declared basis | A unit is declared only when the loss-accounting version says `declared` **and** a PLA cadence row applies (`B/periods/loss-accounting-policy.ts:139` `unitLossBasis`); without a row the unit gets shift periods and the computed basis (`B/periods/period-grain-lookup.ts:33`) |
| Reason codes before the feed | An unknown code opens a linked quarantine row `unknown_code` (the event is stored uncoded); open rows fail the go-live check `code_mapping` (`B/intake/adapters/mqtt/gateway/handlers/linked-quarantines.ts`, `B/v2/equipment-setup/readiness-intake-checks.ts:81`) |
| Approved drafts before figures | A new plant gets draft v1 of every rule; until approved, readers answer `422 POLICY_NOT_APPROVED` and valuation values nothing (`B/policies/plant-policy-seeds.ts:49`) |

## Who approves what

Normal users follow two-person approval: the author of a draft never decides it (`403 SEPARATION_OF_DUTIES`). An authenticated **SuperAdmin** may draft and approve the same record alone and holds every scope role (`B/domain/approvals/self-decision.ts`, `B/profiles/profile-errors.ts:14`, `B/calendar/calendar-publish-duties.ts:16`). A stored self-decision is shown to auditors.

| Record | Drafts (writer) | Approves (other person) | Source |
|---|---|---|---|
| Plant, organization | SuperAdmin (org), SuperAdmin / OrgAdmin (plant) | none | `B/v2/administration/hierarchy/plants-v2.controller.ts:103` |
| Users, scopes | SuperAdmin, OrgAdmin, TenantAdmin | none | `B/v2/administration/administration-roles.ts` |
| Units, assets, products, reason codes | `master_data_admin`, `manager_approver` | none (direct) | `B/v2/code-libraries/code-library-v2.controller.ts:35` |
| Profiles and rates | `master_data_admin`, `manager_approver` | `manager_approver` | `B/v2/profiles/profile-roles.ts` |
| Calendar version | `master_data_admin`, `manager_approver` | another calendar writer publishes | `B/v2/calendars/calendar-roles.ts` |
| PLA cadence, loss accounting | `integration_admin`, `production_accountant`, `TenantAdmin` | `production_accountant`, `manager_approver` | `B/v2/loss-accounting/loss-accounting-roles.ts` |
| Source authority | `integration_admin`, `production_accountant` | `production_accountant` | `B/v2/source-authority/source-authority-roles.ts` |
| Month close, SLA, coverage gate, tolerance | `production_accountant`, `manager_approver` | same roles | `B/policies/plant-policy-roles.ts` |
| OEE rules, RCA triggers | `manager_approver` | `manager_approver` | same |
| Work reminders | `TenantAdmin`, `manager_approver` | `manager_approver` | same |
| Valuation rates, demand status, valuation policy | `finance_maintainer` | `finance_approver` | `B/v2/valuation/valuation-roles.ts` |
| Production plan | `production_engineer`, `manager_approver` | `manager_approver` | `B/v2/plans/plan-roles.ts` |
| Connection, signals, aliases | `integration_admin`, `manager_approver` | none | `B/v2/intake/intake-roles.ts` |

Every pending decision appears in the approval inbox `/approvals` (Daily operations → Approvals), detail at `/approvals/:kind/:id`.

## Step 1. Organization and plant

**Screen:** Configuration → Plant setup → Organizations & plants, `/setup/plants` → "Add organization" (`/setup/plants/organizations/new`), then "Add plant" (`/setup/plants/new`). **Who:** SuperAdmin creates the organization; SuperAdmin or the organization's OrgAdmin creates the plant. **API:** `POST /api/v2/organizations`, then `POST /api/v2/tenants`, both with `Idempotency-Key`.

| Field (`CreatePlantV2Dto`) | Example | Rule / default | Source |
|---|---|---|---|
| `code` | `PLANT-X` | Required; `^[A-Za-z0-9][A-Za-z0-9_.-]*$`, ≤ 50; unique (`409 CODE_EXISTS`); immutable afterwards | `B/v2/administration/hierarchy/hierarchy-v2.dto.ts:35` |
| `name` | `Plant X` | Required, ≤ 255 | same |
| `description` | `Example HDPE plant` | Optional, ≤ 2000 | same |
| `organizationId` | id of `EXAMPLE-ORG` | Required UUID; immutable | `hierarchy-v2.dto.ts:58` |
| `timezone` | `Asia/Tehran` | Required IANA zone, ≤ 64; invalid → `422 INVALID_TIMEZONE`; locked once the plant has events, samples or calculated periods (`409 TIMEZONE_LOCKED`) | `hierarchy-v2.dto.ts:63`, `hierarchy-v2.service.ts:211` |
| `weekStart` | `saturday` | Required on the API (no server default); the form pre-selects Saturday | `hierarchy-v2.dto.ts:86`, `F/features/admin/plants/hierarchy-form-model.ts:7` |
| `weekendDays` | `[4, 5]` (Thursday, Friday) | Required; ISO 1 = Monday … 7 = Sunday, unique, ≤ 6 days; form pre-selects `[4, 5]` | `B/tenant/weekend-days-validation.ts`, `hierarchy-form-model.ts:8` |
| `calendarSystem` | `persian` | Optional, `gregorian` \| `persian`, default `gregorian`. **Not on the create form**: set it in Plant settings | `hierarchy-v2.dto.ts:72` |
| `digits` | `latin` | Optional, `latin` \| `persian`, default `latin`. Not on the create form | same |

Week start and weekend are explicit choices; nothing derives them from the time zone or calendar. Any other field returns 400 (whitelist).

**What creation does** (one transaction, `B/tenant/plant-provisioning.ts`): creates the default site named after the plant, and a draft v1 of each plant rule (month close, reconciliation SLA, coverage gate, tolerance, OEE rules, RCA triggers, work reminders), loss accounting, source authority and the valuation policy. All drafts are unapproved (step 12).

**Plant settings afterwards:** Configuration → Plant setup → Plant settings, `/setup/plant-settings` (the old `/admin?tab=settings` redirects there). Date display (`calendarSystem`, `digits`) and reporting week (`weekStart`, `weekendDays`) go through `PATCH /api/v2/tenants/:id/display-settings` (SuperAdmin, or a plant administrator / manager approver in the plant). A calendar change is refused with `409 MONTH_CLOSE_OPEN` while a month close is not locked. The v1 `PUT /api/tenants/:id` refuses `timezone`, `calendarSystem`, `digits` (`422 PLANT_SETTING_V2_ONLY`, `B/tenant/tenant.controller.ts`).

**Check:** the plant appears in `/setup/plants`; switch to it (switch-plant dialog). `/setup/plant-settings` shows the zone, "First day of the week: Saturday", weekend Thursday + Friday; Loss accounting rules `/setup/loss-accounting` lists every plant rule as "Draft".

## Step 2. Sites, units and equipment

**Screens:** sites on `/setup/plants` (site dialog); Configuration → Plant & equipment → Production units `/master-data/units/new`, Assets `/master-data/assets/new`; tree view Plant setup → Plant hierarchy `/setup/hierarchy`; the setup guide `/equipment-setup`. **Who:** `master_data_admin` or `manager_approver` (units, assets); site writers on the plants page. **Hierarchy in code:** organization → plant → site → unit → asset. There is no "area" level.

| Record / field | Example | Rule | Source |
|---|---|---|---|
| Site `name` | `PLANT-X Main` (default site, created with the plant) | Required, ≤ 255; only field of `SiteV2CreateDto` | `B/v2/sites/site-v2.dto.ts:34` |
| Unit `code` | `EXT1` | Required, ≤ 50. **Must equal the `unit_code` the gateway sends** (matching ignores case; else alias, step 11) | `B/v2/units/unit-v2.dto.ts:18` |
| Unit `name` | `Line 1 Extruder` | Required, ≤ 255 | same |
| Unit `siteId` | omit | Null or absent = the plant's default site; foreign site `422 SITE_NOT_IN_PLANT` | `unit-v2.dto.ts:33` |
| Unit `description` | `Accounting unit of Line 1` | ≤ 2000 | same |
| Unit `countsInPlantTotal` | `true` | Absent = true; false for a unit whose losses a counted unit downstream already shows; later changes are approved, effective-dated versions (`POST /api/v2/unit-plant-total-versions`) | `unit-v2.dto.ts:50` |
| Asset `code` / `name` / `unitId` | `EXT1-GP` / `Melt gear pump` / EXT1 | Code ≤ 50, required; **must equal the gateway `equipment_code`** | `B/v2/assets/asset-v2.dto.ts:83` |
| Asset `criticality` | `High` | `High` \| `Medium` \| `Low` | `asset-v2.dto.ts:17` |
| Asset optional fields | `assetType`, `manufacturer`, `model`, `serialNumber`, `status`, `location`, `description` | Strings, ≤ 50 / 255 / 2000 | `asset-v2.dto.ts:34` |
| Second asset | `EXT1-SC` / `Screen changer` / `Medium` | as above | |

**Check:** `/setup/hierarchy` shows PLANT-X Main → EXT1 → EXT1-GP, EXT1-SC; `/equipment-setup` marks "Active production unit" and "Equipment records" ready.

## Step 3. Users, roles and scopes

**Screens:** Administration → User management `/users`, `/users/new`, `/users/:userId` (scopes); delegations `/delegations`. **Who:** SuperAdmin, OrgAdmin, TenantAdmin (a grant never above your own rank). **API:** `POST /api/v2/users`, `POST /api/v2/user-scopes`.

| Field | Example | Rule | Source |
|---|---|---|---|
| `name`, `email` | `Line 1 supervisor`, a work e-mail | Required, ≤ 255, valid e-mail | `B/v2/administration/users/users-v2.dto.ts:136` |
| `password` | (from the deployment's login sheet) | 8–128 characters | same |
| `role` (legacy) | `Engineer` | `SuperAdmin`, `OrgAdmin`, `TenantAdmin`, `Manager`, `Analyst`, `Engineer`, `Operator` | `B/auth/roles/role-model.ts:8` |
| `tenantId` / `organizationId` | PLANT-X id | Optional UUIDs | `users-v2.dto.ts:162` |
| Scope `role` | `production_engineer` | One of the scope roles below | `B/v2/administration/user-scopes/user-scopes-v2.dto.ts:33` |
| Scope `userId` or `email` | the user | Exactly one of the two | same |
| Scope `unitId` | omit (whole plant) or EXT1 | Limits the grant to one unit | same |

Legacy roles map to scope roles: TenantAdmin and Manager → `manager_approver`, Analyst and Engineer → `production_engineer`, Operator → `operator` (`role-model.ts:37`).

Minimum cast for two-person work on PLANT-X (one person per row, so no one decides their own record):

| Scope role | Does in the run-down | Needed for |
|---|---|---|
| `operator` | Codes stops in Event Hub | coding |
| `production_engineer` | Verifies coding, submits the period, drafts the plan | verification, submit |
| `manager_approver` | Approves the period, certifies the day, closes quantities, approves profiles, plans, OEE and RCA rules | approvals |
| `production_accountant` | Drafts / approves loss accounting, cadence, tolerance, source authority | accounting policy |
| `integration_admin` | Connection, signals, aliases, replays | intake |
| `master_data_admin` | Units, assets, products, codes, profiles, calendars | master data |
| `finance_maintainer` / `finance_approver` | Valuation rates, demand status, valuation policy / approves them, signs the month off | valuation, month close |
| `reliability_engineer` | Validates failures, RCA work | RCA |
| `viewer` | Read only | |

A super admin account can stand in for every row (no approval needed). For logins use a super admin account from the deployment's login sheet.

**Check:** `/users` lists each user with the plant role; the role-specific pages (for example `/approvals` for the manager) open for that user.

## Step 4. Products, profiles and rates (capacity)

**Screens:** Configuration → Plant & equipment → Products `/master-data/products/new`; Configuration → Shifts & rates → Profiles & rates `/setup/profiles`, new profile `/planning/profiles/new`, bulk `/planning/profiles/import`. **Who:** drafts `master_data_admin` / `manager_approver`; approve `manager_approver` (another person, or SuperAdmin).

| Field | Example | Rule | Source |
|---|---|---|---|
| Product `code` / `name` | `HD-X1` / `HDPE film grade X1` | Code ≤ 50 required; **must equal the gateway `product_code`** (else a linked `unknown_product` quarantine row) | `B/v2/products/product-v2.dto.ts:70` |
| Product `availability` | `plant` | `organization` \| `plant` | `product-v2.dto.ts:15` |
| Product `family`, `spec`, `description` | `HDPE film` | ≤ 64 / 4000 / 2000 | same |
| Profile `unitId`, `productId` | EXT1, HD-X1 | Required UUIDs | `B/v2/profiles/profile-v2.dto.ts:90` |
| Profile `quantityUom` | `t` | Required, ≤ 50. The declared figures must use the same unit, else `uom_mismatch` (never converted) | `profile-v2.dto.ts:57`, `B/domain/accounting/declared-ledger.ts` `uomProblem` |
| Profile `rateTimebase` | `h` | `s` \| `min` \| `h` \| `d` | `B/domain/profiles/profile.types.ts:9` |
| Profile `capacityModel` | `single_stream` | `single_stream` \| `shared_capacity` \| `independent_streams` | same, line 11 |
| Profile `operatingMode` | omit (`normal`) | Pattern-checked code | `profile-v2.dto.ts:101` |
| Profile `effectiveFrom` / `effectiveTo` | `2026-11-01T02:30:00Z` / null | Instants with offset | `profile-v2.dto.ts:32` |
| Rate `rateKind` / `rate` / `timebase` | `nameplate` 12, `demonstrated` 11, `sustained` 10.5, `planning` 10, all `h` | Kinds `nameplate`, `demonstrated`, `sustained`, `planning`, `budget`, `forecast`; `rate` is a decimal string | `B/v2/profiles/rate-v2.dto.ts:39` |

Approve the profile (`POST /api/v2/profiles/:id/approve`) and each rate (`POST /api/v2/rates/:id/approve`). The go-live gate needs an approved profile, an approved **planning** rate and an approved **sustained** rate.

**Check:** the profile page `/planning/profiles/:id` shows state "approved" with four approved rates; `/pla-analytics/capacity-gap` lists 12 → 11 → 10.5 → 10 t/h.

## Step 5. Calendar and shifts

**Screens:** Configuration → Shifts & rates → Calendars & crews `/setup/calendars`, new version `/planning/calendars/new`, edit `/planning/calendars/:versionId/edit`. **Who:** `master_data_admin` / `manager_approver` drafts; a different calendar writer publishes (SuperAdmin may publish its own). **API:** `POST /api/v2/calendar-versions`, `POST /api/v2/calendar-versions/:id/publish`.

| Field (`CalendarVersionCreateDto`) | Example | Rule | Source |
|---|---|---|---|
| `operationalDayStart` | `06:00` | `HH:mm`; required for the plant's first calendar; must be a shift start; owns the production-day boundary | `B/v2/calendars/calendar-version-v2.dto.ts:157` |
| `shiftTemplates[]` | `{name:"Day", startLocal:"06:00", endLocal:"18:00"}`, `{name:"Night", startLocal:"18:00", endLocal:"06:00"}` | 1–48 templates; name ≤ 64; `daysOfWeek` ISO 1–7, omit = every day. Shift names are what a shift-cadence PLA message sends in `shift_name` | `calendar-version-v2.dto.ts:36` |
| `workingIntervals[]` | omit | Optional, ≤ 48 | same, line 69 |
| `holidays[]` | omit | `date`, `name`, `treatment`, optional `workingIntervals` | same, line 88 |
| `exclusions[]` | omit | `from`, `to` (instants), `reason`, `kind` (`planned_shutdown`, `turnaround`, `no_demand`, …) | same, line 125; `B/domain/calendar/calendar.types.ts:7` |
| `effectiveFrom` / `effectiveTo` | `2026-11-01` / null | Operational dates | same, line 202 |
| `siteId` / `unitId` | omit / omit | Default = the plant default site; `unitId` for a unit override | same, line 225 |

All local times are in the plant zone. With 06:00 Asia/Tehran (UTC+03:30) the production day of 1 Dec runs `2026-12-01T02:30:00Z` → `2026-12-02T02:30:00Z` (half-open).

**Check:** the version page shows "published"; `/equipment-setup` marks "Published calendar coverage" ready. Periods appear only after step 7's cadence and an approved profile.

## Step 6. Loss categories and the reason tree

**Screen:** Configuration → Codes & failures → Codes & rules `/master-data/codes-rules` (reason library), code page `/master-data/codes-rules/:library/:codeId`. **Who:** `master_data_admin`, `manager_approver` (no approval; each change is a new code version). **API:** `POST /api/v2/reason-codes`.

| Field (`CodeV2CreateDto`) | Example | Rule | Source |
|---|---|---|---|
| `code` | `MECH-GP-TRIP` | `^[A-Za-z0-9][A-Za-z0-9_.:-]{0,49}$`; **leaf** codes are what the gateway and coders use | `B/v2/code-libraries/code-v2.dto.ts:99` |
| `name` | `Gear pump trip` | Required, ≤ 255 | same |
| `parentId` | id of `MECH` | Builds the tree; null = root | same, line 46 |
| `category` | `mechanical` | ≤ 50 | same |
| `defaultOeeComponent` | `availability` | `availability`, `performance`, `quality`, `idle`, `none`. In declared mode this decides the loss-line kind of a reason share | `B/domain/events/event-classification.ts:26` |
| `defaultScheduleClass` | `unplanned` | `planned`, `unplanned`, `external`, `unknown`; once a stop is coded, the reason's class wins over the payload's | same, line 18 |
| `defaultImpactCodeId` | omit | Optional cost code | `code-v2.dto.ts:86` |
| `effectiveFrom` | omit (now) | Instant | same |

Example tree for PLANT-X:

| Code | Parent | OEE component | Schedule class |
|---|---|---|---|
| `MECH` | — | — | — |
| `MECH-GP-TRIP` | `MECH` | `availability` | `unplanned` |
| `PROC` | — | — | — |
| `PROC-SCREEN` | `PROC` | `availability` | `unplanned` |
| `PROC-SPEED-LOSS` | `PROC` | `performance` | `unplanned` |
| `PLAN-PM` | — | `availability` | `planned` |

**Check:** `/equipment-setup` marks "Active leaf reason codes" ready.

## Step 7. Accounting policy, PLA cadence and tolerances

**Screen:** Configuration → Loss accounting & valuation → Loss accounting rules `/setup/loss-accounting`: cards "Loss accounting", "PLA cadence", and the plant rules section (each rule anchored `#plant-rule-<kind>`). OEE rules live on Configuration → Production rules → Stop and plan policy `/master-data/stop-policy`.

### 7a. Loss accounting (basis and target)

**Who:** draft `integration_admin`, `production_accountant` or `TenantAdmin`; approve `production_accountant` or `manager_approver`, never the author. **API:** `POST /api/v2/loss-accounting/versions`, `POST /api/v2/loss-accounting/versions/:id/approve` (or approve the seeded draft).

| Field (`LossAccountingVersionDto`) | Example | Default (seeded draft) | Rule | Source |
|---|---|---|---|---|
| `lossBasis` | `declared` | `computed` | `computed` (lines from plan and stops) \| `declared` (OT shortfall split by reason) | `B/periods/loss-accounting-policy.ts:24` |
| `targetSource` | `declared` | `plan` | Declared mode only: `plan` (plan target) \| `declared` (OT `planned`); forced to `plan` when computed | same |
| `accountingProductId` | HD-X1 id | null | Product the figures are booked to when no plan or PLA product decides | same |
| `stopsCrossCheck` | `true` | `true` | Prices recorded stops at the planning rate as an information flag | same |
| `identityTolerance` | `0.1` | `0` | ≥ 0 in the event unit; \|planned − actual − shortfall\| above it flags `declared_identity_mismatch` | same |
| `unitId` | omit | — | Unit override | `B/v2/loss-accounting/loss-accounting-v2.dto.ts:35` |
| `effectiveFrom` + `backdateReason` | omit | — | Commissioning backdate; both or neither (`422 BACKDATE_REASON_REQUIRED`) | `B/v2/common/commissioning-backdate.dto.ts` |
| `notes` | `Declared basis from go-live` | — | string | |

### 7b. PLA cadence (period grain per unit)

**Who:** same writers / approvers as 7a. **API:** `POST /api/v2/unit-period-grains` (Idempotency-Key), `POST /api/v2/unit-period-grains/requests/:requestId/approve`.

| Field (`CreateUnitCadenceV2Dto`) | Example | Rule | Source |
|---|---|---|---|
| `unitId` | EXT1 | Required | `B/v2/cadence/unit-period-grains-v2.dto.ts:19` |
| `fromDate` | `2026-11-01` | First operational date of the grain | same |
| `grain` | `day` | `shift` \| `day` (`B/domain/cadence/period-grain.ts:2`) | |
| `reason` | `OT declares one figure per production day` | Required | |
| `untilDate` | omit | Optional end; the earlier grain returns there | |

A PLA message whose `cadence` differs from the unit's grain on that date is flagged `declared_grain_mismatch`; the cadence is never switched automatically.

### 7c. Tolerance, coding gates and other plant rules

Approve each seeded draft (`POST /api/v2/policy-versions/:id/approve`), or draft a new version with the kind's route and approve that. Defaults are the seeded templates:

| Rule (kind) | Defaults | Draft route | Source |
|---|---|---|---|
| Tolerance and coding gates (`reconciliation_tolerance`) | `mode: zero`, `value: 0`, `epsilon: 0.000001`, `allowUnaccountedClassification: false`, `unaccountedTargetOfShortfall: 0.02`, `submitGate {warn, 0.95}`, `dayGate {warn, 0.99}`, bridge limits none | `POST /api/v2/reconciliation-tolerance-policies` | `B/periods/engine-policy-bodies.ts:77`, `B/periods/reconciliation-options.ts:55` |
| OEE rules (`oee_policy`) | `plannedStopsInsideScheduleReduceAvailability: true`, `derateComponent: performance`, `microStopSeconds: 60`, `overlapAllocation: first_out` | `POST /api/v2/oee-core-policies` | `engine-policy-bodies.ts:68` |
| Coverage gate (`coverage_gate`) | `requiredCoverageRatio: 1`, `allowProportionalEstimate: true`, `countApprovedSubstitutionsAsAccepted: true` (not applied on the declared basis) | `POST /api/v2/coverage-gate-policies` | `B/periods/policy-bodies.ts:21` |
| Month close (`month_close`) | quantities by working day 3, finance sign-off by working day 5, `blockOnOpenProposals: true`, `requireCertifiedDays: true`, materiality off | `POST /api/v2/month-close-policies` | `B/domain/close/month-close-policy.ts:53` |
| Source authority (`source_authority`) | `measurement: output`, `primarySource: mqtt`, `conflictTolerance: 0`, `lateDataWindowDays: 45` | `/connectivity/source-authority` | `policy-bodies.ts:27` |

Example change for PLANT-X: keep the tolerance at `zero` and set `submitGate.mode` to `block` so a period with less than 95 % coded stop time cannot be submitted (`422 CODING_INCOMPLETE`).

**Check:** `/setup/loss-accounting` shows "Declared" with target "OT planned", the cadence row "day from 1 Nov 2026" approved, and each plant rule "Approved". `/equipment-setup` marks "PLA cadence" and "Stop derivation policy" ready ("Declared basis: stops come from the PLA feed and coding").

## Step 8. Prices and valuation (USD only)

**Screen:** Configuration → Loss accounting & valuation → Valuation `/finance`, policy versions `/finance/policies/new`, `/finance/policies/:policyId`. **Who:** `finance_maintainer` drafts, `finance_approver` approves.

| Record / field | Example | Rule | Source |
|---|---|---|---|
| Valuation policy (seeded draft v1) | approve as is | `defaultBasis: economic_impact`, `reportingCurrencies: ["USD"]`, `demandRule: demand_constrained_only`, `manualLineHours: true`; any currency other than USD → `422 INVALID_POLICY` | `B/domain/valuation/valuation-policy.ts:41` |
| Valuation rate `profileId` | the EXT1 / HD-X1 profile | Optional UUID | `B/v2/profiles/rate-v2.dto.ts:73` |
| `basis` | `contribution_margin` | `contribution_margin`, `standard_cost`, `cost_per_hour`, `variable_cost`, `salvage_value`, `disposal_cost`, `downgrade_price_difference`, `rework_cost`, … | `B/domain/profiles/profile.types.ts:39` |
| `value` | `300` | Decimal string | `rate-v2.dto.ts:95` |
| `currency` | `USD` | USD only, else `422 VALIDATION_FAILED`; omitted for `rework_yield` | `rate-v2.dto.ts:105` |
| `perUom` | `t` | Defaults to the profile `quantityUom` (must match it) | `rate-v2.dto.ts:117` |
| `effectiveFrom` | `2026-11-01T02:30:00Z` | Instant | |
| Demand status `productId` / `status` / `evidence` | HD-X1 / `demand_constrained` / `Sold out for Q4` | Without an approved demand status lost output stays unvalued; `not_constrained` gives a valued zero | `B/v2/valuation/demand-status-v2.dto.ts:23`, `B/domain/valuation/economic-view.ts` |

Routes: `POST /api/v2/valuation-rates` + `/:id/approve`, `POST /api/v2/demand-statuses` + `/:id/approve`, `POST /api/v2/valuation-policies/:id/approve`.

**Check:** `/equipment-setup` marks "Approved valuation policy" and "Approved rates of the valuation view" ready.

## Step 9. Production plan versus declared mode

| Basis (step 7a) | Accounting target | Plan needed? |
|---|---|---|
| `computed` | The plan slice target | Yes: the plan target is the statement target |
| `declared` + `targetSource: plan` | The plan slice target; actual and shortfall from OT | Yes |
| `declared` + `targetSource: declared` (PLANT-X) | The OT `planned` figure of the PLA message | Not for the figures; still recommended: the period page is reached through a plan (`/plans/:planId/periods/:periodId`), and the plan page shows the note "period accounting takes the planned figure the OT system declares, not this plan's target" (`F/features/plans-profiles-calendars/plans/declared-target-note.tsx`) |

**Screen:** Daily operations → Plans `/planning`, new `/planning/plans/new`. **Who:** `production_engineer` / `manager_approver` drafts and submits; `manager_approver` approves (another person, or SuperAdmin). **API:** `POST /api/v2/production-plans`, `POST /api/v2/production-plans/:id/generate-periods`, `.../submit`, `.../approve`.

| Field (`PlanCreateDto`) | Example | Rule | Source |
|---|---|---|---|
| `unitId` | EXT1 | Required | `B/v2/plans/plan-v2.dto.ts:152` |
| `validFrom` / `validTo` | `2026-11-01T02:30:00Z` / `2027-01-01T02:30:00Z` | Instants | same |
| `basis` | `time` | `time` \| `quantity` \| `manual` (`B/domain/plans/plan.types.ts:8`) | |
| `distribution` | `scheduled_capacity` (default) | `scheduled_capacity`, `explicit_weights`, `equal` | |
| `name` | `EXT1 Nov–Dec 2026` | Required, ≤ 255 | `plan-v2.dto.ts:218` |
| `scenarioId` | omit | Optional UUID; default = the accounting-baseline scenario | same |
| `slices[]` | `{productId: HD-X1, profileId: the approved profile}` | 1–20 slices; optional `target`, `weight`, campaign bounds, `stream` | `plan-v2.dto.ts:65` |
| `headerTarget`, `manualTargets`, `changeReason` | omit | Decimal / list / string | |

With the time basis and the 10 t/h planning rate over a 24 h scheduled day, the generated day target should be 10 × 24 = 240 t, equal to the declared plan in the example. Confirm it with the preview (`generate-periods` with `preview=true` returns every period with its target and stores nothing) before generating.

**Check:** the plan shows "approved"; `/plans/:planId` lists the plan's days.

## Step 10. MQTT gateway connection

**Screen:** Integration → Connectivity `/connectivity`, new `/connectivity/connections/new`, page `/connectivity/connections/:id`. **Who:** `integration_admin` or `manager_approver` (owner rule: the Integration menu is shown to SuperAdmin only). **API:** `POST /api/v2/connections`.

| Field | Example | Rule | Source |
|---|---|---|---|
| `sourceType` | `mqtt` | Only MQTT can be created | `B/v2/intake/connection-v2.dto.ts:24` |
| `displayName` | `PLANT-X gateway` | Required, ≤ 255 | same |
| `secret` | broker password | Stored encrypted, never returned; credential-like keys in `endpointConfig` → `422 SECRET_IN_CONFIG` | same |
| `isActive` | `true` | default true | same |
| `endpointConfig.mqtt.brokerUrl` | `mqtts://<broker-host>:8883` | `mqtt://` or `mqtts://host[:port]` | `B/intake/adapters/mqtt/mqtt-config.ts` |
| `mqtt.username` | `<subscriber-user>` | ≤ 256 | same |
| `mqtt.topics` | `["proact/plantx/line1/#"]` | 1–64 filters; one must reach `<topicPrefix>/#` | same |
| `mqtt.protocolVersion` / `qos` / `cleanStart` | 5 / 1 / false | Defaults; gateway: QoS 1, persistent session | `mqtt-config.ts:61`, `gateway/gateway-transport.ts` |
| `mqtt.sessionExpirySeconds` | `86400` | Gateway: ≥ `MQTT_SESSION_EXPIRY_SECONDS` | `gateway-transport.ts:64` |
| `mqtt.clientId` | blank | Blank = `proact-<connectionId>`; never reuse the gateway's id | `mqtt-config.ts` |
| `mqtt.tls.mode` | `system` | `system`, `caPem`, `caRef`, `insecure`; non-`system` needs `mqtts://` | same |
| `mqtt.availabilityTopic` | — | Not allowed on a gateway connection | `gateway-transport.ts` |
| `endpointConfig.payloadProfile.kind` / `schemaVersion` | `gateway` / `1.0` | The only kind | `B/intake/adapters/mqtt/payload-profile.ts` |
| `payloadProfile.topicPrefix` | `proact/plantx/line1` | `^proact/[a-z0-9_-]+/[a-z0-9_-]+$` | `gateway/gateway-profile.ts` |
| `payloadProfile.eventIdPrefix` | `PLX-L1-` | Upper-case groups ending with `-`; every `event_id` must start with it (else `identity_mismatch`) | same |
| `monitoring.plaUnits` | `["EXT1"]` | ≤ 20 unit codes; **a declared unit must be listed** (go-live check "MQTT message types for the unit") | same; `B/v2/equipment-setup/readiness-intake-checks.ts` |
| `monitoring.plaDueMinutes` | `30` | 1–1440, default 30: alert when no PLA arrives after the window end | `gateway-profile.ts:41` |
| `monitoring.confirmDueMinutes` | `120` | 1–10080, default 120: alert when a declaration stays `DETECTED` | same |

Topics under this prefix: `proact/plantx/line1/pla`, `/downtime`, `/measurement/EXT1`, `/status`. Payload rules: [2. MQTT intake pipeline](#2-mqtt-intake-pipeline).

Use `POST /api/v2/connections/:id/test` to probe the broker and `POST /api/v2/connections/:id/mqtt-preview` (`topic`, `payload` string, `receivedAt`) to decode a sample without writing.

**Check:** the connection page shows "connected"; after the gateway's first retained `status` message, gateway health (`GET /api/v2/connections/:id/gateway-health`) shows the gateway online.

## Step 11. Signals, tag mapping, aliases and cadence of samples

Signals are needed for measured actuals and stop derivation. On a declared unit they are optional for go-live (`signals` and `state_mapping` gate only computed units, `B/v2/equipment-setup/go-live-gate.ts:27`).

**Screen:** `/connectivity/connections/:id/signals/new`. **Who:** `integration_admin`, `manager_approver`. **API:** `POST /api/v2/signals`.

| Field (`SignalV2WriteDto`) | Example (totaliser) | Rule | Source |
|---|---|---|---|
| `connectionId` | the gateway connection | Required | `B/v2/signals/signal-v2.dto.ts:43` |
| `name` | `EXT1 output totaliser` | Required | |
| `sourceKey` | `PLX.L1.EXT1.FQ1001.TOT` | The `samples[].point` of the measurement message, ≤ 1000 | |
| `unitId` / `productId` | EXT1 / omit | | |
| `semanticType` | `counter` | `rate`, `counter`, `state`, `quality`, `level`, `output_increment`, `other` | `B/signals/entities/signal.entity.ts:7` |
| `canonicalUom` / `rateTimebase` | `t` / omit | Rate signals: timebase `s` \| `min` \| `h` \| `d` | |
| `interpolation` | `step` (default) | `step` \| `linear` | |
| `maxGapSeconds` | `900` (default) | 1–604800; a longer step between samples counts as missing coverage | |
| `resetPolicy` | `none` (default) | `none`, `known_instant`, `detect_drop` (+ `rolloverModulus`) | |
| `expectedMin` / `expectedMax`, `qualityPolicy.acceptUncertain`, `isAuthority`, `effectiveFrom` | omit | | |

Map a rate point (`PLX.L1.EXT1.FI1001.PV`, `rate`, `t/h`, timebase `h`) and a run-state point (`PLX.L1.EXT1.YS1001.ST`, `state`) the same way. Unmapped points are counted and listed on the connection page for binding.

**Code aliases** (when the gateway's codes differ): `POST /api/v2/connections/:id/code-aliases` with `field` (`unit`, `equipment`, `reason`, `shift`, `product`), `sourceCode`, `targetCode` (`B/intake/adapters/mqtt/gateway/codes/alias-map.ts:2`). Then replay quarantined messages within 30 days (`POST /api/v2/connections/:id/replays`, roles `integration_admin`, `manager_approver`).

**Cadence of samples:** one measurement batch per unit at most every 60 s, ≤ 500 samples, every run-state change sent (contract, see [2. MQTT intake pipeline](#2-mqtt-intake-pipeline)).

**Check:** gateway health lists no "points that need a person"; `/equipment-setup` marks "Gateway codes mapped" ready.

## Step 12. Approval workflows: sign off every draft

The plant only calculates once its drafts are approved. Work through `/approvals` (or each page) as the second person, or as SuperAdmin.

| Draft | Approve route | Approver |
|---|---|---|
| 7 plant rules (month close, reconciliation SLA, coverage gate, tolerance, OEE, RCA, work reminders) | `POST /api/v2/policy-versions/:id/approve` | per rule, see "Who approves what" |
| Loss accounting | `POST /api/v2/loss-accounting/versions/:id/approve` | `production_accountant`, `manager_approver` |
| PLA cadence request | `POST /api/v2/unit-period-grains/requests/:requestId/approve` | same |
| Source authority | approve on `/connectivity/source-authority` | `production_accountant` |
| Valuation policy, rates, demand status | `/finance` | `finance_approver` |
| Profile, rates, plan | profile / plan pages | `manager_approver` |
| Calendar version | publish by a second writer | calendar writer |

**Check:** the plant rules on `/setup/loss-accounting` shows no "Draft"; `/equipment-setup` marks "Plant rules signed off" ready.

## Step 13. RCA policy

**Screen:** Event Hub → RCA triggers `/events/rca-triggers`. **Who:** `manager_approver` drafts and another `manager_approver` approves (SuperAdmin alone). **API:** `POST /api/v2/rca-policies` (`RcaPolicyCreateDto`), approve through `/api/v2/policy-versions/:id/approve`.

| Field | Default (template) | Example for PLANT-X | Source |
|---|---|---|---|
| `durationThresholdSeconds` | 7200 (2 h unplanned stop) | 7200 | `B/domain/rca/rca-policy.ts:90` |
| `lostQuantityShareOfDailyPlan` | 0.01 (1 % of the day's planned quantity, on approval) | 0.01 → 2.4 t of 240 t | same |
| `repeatCount` / `repeatWindowDays` / `repeatMatch` | 3 / 30 / `asset_and_mode` | same | |
| `cumulative` | 90 days, 28 800 s | same | |
| `criticalAssets` | `criticalities: ["critical"]`, `thresholdFactor: 0.5` | **`["high"]`**, 0.5 | `rca-policy.ts:136`, `:223` |
| `consequence` | `solTypes: ["Safety"]`, `severities: ["Critical"]` | same | |
| `costThreshold` / `costCurrency` | null / null (off) | `5000` / `USD` | `RcaPolicyCreateDto` |
| `autoCreate` | `recommend` | `recommend` (`recommend` \| `create`) | `B/v2/rca-policies/rca-policies-v2.dto.ts:25` |

Asset criticality is `High`/`Medium`/`Low` (step 2), while the template names `critical`. Matching lower-cases both, so the template's critical-asset factor never applies until the policy lists `high`.

**Check:** `/events/rca-triggers` shows the approved version with the thresholds above.

## Step 14. Notifications and SLA

Both are plant rules on Loss accounting rules `/setup/loss-accounting` (approve or redraft as in step 12). Users read notifications at `GET /api/v2/notifications` (bell in the header).

| Rule | Field | Default | Source |
|---|---|---|---|
| Reconciliation deadlines (`reconciliation_sla`) | `submitWithinHours` / `approveWithinHours` / `resubmitWithinHours` | 12 / 24 / 12 | `B/domain/close/sla-policy.ts:37` |
| | `escalations` | 48 h → `production_accountant`, 72 h → `manager_approver` | same |
| | `rejectionEscalationCount` / `Role` | 3 / `production_accountant` | same |
| Work reminders (`work_reminders`) | `dueLeadDays` / `overdueEscalateDays` | 2 / 7 | `B/domain/notifications/work-reminder-policy.ts:23` |
| | `uncodedAgeHours` / `uncodedEscalateHours` | 4 / 24 (escalation must be later than the first reminder) | same |
| | `longStopHours` / `longStopEscalateHours` | 2 / 8 | same |
| Gateway feed alerts | `plaDueMinutes` / `confirmDueMinutes` | 30 / 120 (step 10) | `gateway-profile.ts:41` |

**Check:** an uncoded stop older than 4 h gives the operator a reminder; gateway health lists the open feed alerts.

## Go-live checklist

`GET /api/v2/equipment-setup/go-live` evaluates these checks per unit; a check that is `missing` or `needs_attention` blocks `POST /api/v2/units/:id/go-live` (`B/v2/equipment-setup/go-live-gate.ts:9`, `:37`). The setup guide `/equipment-setup` shows the same list.

| # | Check id | Label on screen | PLANT-X proof | Step |
|---|---|---|---|---|
| 1 | `unit` | Active production unit | EXT1 active | 2 |
| 2 | `assets` | Equipment records | EXT1-GP, EXT1-SC | 2 |
| 3 | `codes` | Active leaf reason codes | MECH-GP-TRIP, PROC-SCREEN, PROC-SPEED-LOSS | 6 |
| 4 | `stop_policy` | Stop derivation policy | Approved OEE rules covering the window | 7c |
| 5 | `calendar` | Published calendar coverage | Day / Night from 1 Nov | 5 |
| 6 | `profile` | Approved profile coverage | EXT1 × HD-X1 approved | 4 |
| 7 | `planning_rate` | Approved planning rate | 10 t/h | 4 |
| 8 | `sustained_rate` | Approved sustained rate | 10.5 t/h | 4 |
| 9 | `connection` | Saved MQTT connection | PLANT-X gateway | 10 |
| 10 | `authority` | Approved primary output source | `mqtt` | 7c |
| 11 | `valuation_policy` | Approved valuation policy | v1 economic impact, USD | 8 |
| 12 | `margin` | Approved rates of the valuation view | 300 USD/t contribution margin | 8 |
| 13 | `policy_signoff` | Plant rules signed off | no draft left | 12 |
| 14 | `cadence` | PLA cadence | `day` from 1 Nov | 7b |
| 15 | `message_types` | MQTT message types for the unit | EXT1 in `plaUnits` | 10 |
| 16 | `code_mapping` | Gateway codes mapped | no open unknown codes, equipment or products | 11 |
| 17 | `signals`, `state_mapping` | Effective signal definitions, State mapping coverage | computed units only | 11 |

Advisory (never blocking): selected product, asset impact rules, state and output coverage, plan, period, day certification, events, analysis review.

## Doc drift (section 5)

| Lead document says | Code says |
|---|---|
| Plant setup covers a "site / area / unit" hierarchy | No area entity: organization → plant → site → unit → asset |
| Plant creation sets time zone, calendar and digits | The create form sends zone, week start and weekend only; `calendarSystem` / `digits` default to `gregorian` / `latin` and are changed in Plant settings (the API accepts them at creation) |
| RCA policy template names critical assets `critical` | Asset criticality values are `High` / `Medium` / `Low`; the template's critical-asset factor matches nothing until the policy lists `high` |

---

# 6. Manual run-down

Run Traverse Forge by hand for one production day of the example plant from [5. New plant setup](#5-new-plant-setup) (PLANT-X, unit `EXT1`, product `HD-X1`, declared basis, day cadence, target from the OT `planned` figure, planning rate 10 t/h, 300 USD/t contribution margin, zone Asia/Tehran). Every expected number is derived from the engine code; the arithmetic is shown so it can be checked against [3. PLA calculations](#3-pla-calculations) and [4. DA calculations](#4-da-calculations).

Engine versions: ACCOUNTING 2.16.2, KPI 2.14.7, ACTUALS 2.8.0, VAL 2.10.0. **Source paths:** `B/` = `server/pro-act-backend/src/`, `F/` = `src/`.

**Example day:** production date `2026-12-01` (a Tuesday), day window `2026-12-01T02:30:00Z` → `2026-12-02T02:30:00Z` (06:00 → 06:00 Tehran). Replace the date with a recent day of your own: a PLA window must end before its `published_at`, every instant must be at most 300 s ahead of receipt, and `published_at` must be under 30 days old (`stale_timestamp` otherwise).

## Sequence

```mermaid
sequenceDiagram
  participant P as Publisher
  participant BR as MQTT broker
  participant W as Worker intake
  participant DB as Events and samples
  participant EN as Period engine
  participant OP as Operator
  participant EG as Engineer
  participant MG as Manager
  P->>BR: status, 2 stops, PLA rev 1, PLA rev 2
  BR->>W: subscribe to every topic under the prefix at QoS 1
  W->>DB: validate, store events, revisions
  W->>EN: queue recalculation of the day
  EN->>DB: ledger, KPIs, valuation (draft)
  OP->>DB: code both stops in Event Hub
  EG->>DB: verify coding of the period
  EN->>DB: recalculate after the coding
  EG->>DB: submit the period
  MG->>DB: approve the period, certify the day
  DB->>MG: RCA recommendation on approved impact
  MG->>DB: month close after the month ends
```

## Step 1. Publish the example payloads

### What is published

| Requirement | Message | Topic |
|---|---|---|
| Feed alive | `gateway_status` ONLINE, **retained** | `proact/plantx/line1/status` |
| Stop 1 (gear pump, 72 min) | `downtime_stop` rev 1 OPEN, rev 2 CLOSED | `proact/plantx/line1/downtime` |
| Stop 2 (screen change, 36 min) | `downtime_stop` rev 1 OPEN, rev 2 CLOSED | `proact/plantx/line1/downtime` |
| Production figure, declared target, loss event | `pla_declared` rev 1 DETECTED: `actual_good` 216 t, `planned` 240 t, `shortfall` 24 t split by reason | `proact/plantx/line1/pla` |
| OT confirmation | `pla_declared` rev 2 CONFIRMED (same figures) | `proact/plantx/line1/pla` |
| Optional measured figure | `measurement` batch of the totaliser and run state | `proact/plantx/line1/measurement/EXT1` |

Stops carry no `reason_code`, so they arrive uncoded and are coded by a person (step 4). Schemas and rules: [2. MQTT intake pipeline](#2-mqtt-intake-pipeline).

### Publish tools

| Tool | Command |
|---|---|
| Repo script `server/pro-act-backend/scripts/mqtt/publish-gateway.ts` (QoS 1, MQTT 5; one JSON file holding `[{ "topic", "payload", "retain" }]`, published in order) | `MQTT_SIM_PASSWORD=<password> npx ts-node -T scripts/mqtt/publish-gateway.ts plantx-day.json --url mqtts://<broker-host>:8883 --username <publisher-user>` (from `server/pro-act-backend`; the script's default URL is `mqtt://localhost:1885`) |
| `mosquitto_pub`, one message per call | `mosquitto_pub -V mqttv5 -h <broker-host> -p 8883 --cafile <ca.pem> -u <publisher-user> -P <password> -q 1 -t proact/plantx/line1/pla -f pla-rev1.json` (add `-r` for the status message only) |

Never use the gateway's client id or the subscriber's `proact-<connectionId>` from a test tool: the broker evicts the live session.

### Payloads (exact JSON, in publishing order)

**1. Gateway status** (retained)

```json
{ "schema_version": "1.0", "message_type": "gateway_status", "gateway_id": "plx-l1-gw-test",
  "boot_id": "20261201T020000Z", "state": "ONLINE", "published_at": "2026-12-01T02:00:00Z",
  "heartbeat_interval_s": 60, "pi_connected": true, "buffered_messages": 0 }
```

**2. Stop 1 opens** (08:00 Tehran, gear pump)

```json
{ "schema_version": "1.0", "message_type": "downtime_stop",
  "event_id": "PLX-L1-EXT1-DT-20261201T0430Z", "event_revision": 1,
  "published_at": "2026-12-01T04:30:05Z", "unit_code": "EXT1", "production_date": "2026-12-01",
  "status": "OPEN", "start_time": "2026-12-01T04:30:00Z",
  "equipment_code": "EXT1-GP", "schedule_class": "unplanned", "impact": "full_stop",
  "description": "Melt gear pump trip" }
```

**3. Stop 1 closes** (09:12 Tehran, 72 min)

```json
{ "schema_version": "1.0", "message_type": "downtime_stop",
  "event_id": "PLX-L1-EXT1-DT-20261201T0430Z", "event_revision": 2,
  "published_at": "2026-12-01T05:42:05Z", "unit_code": "EXT1", "production_date": "2026-12-01",
  "status": "CLOSED", "start_time": "2026-12-01T04:30:00Z", "end_time": "2026-12-01T05:42:00Z",
  "equipment_code": "EXT1-GP", "schedule_class": "unplanned", "impact": "full_stop",
  "description": "Melt gear pump trip" }
```

**4. Stop 2 opens** (14:00 Tehran, screen changer)

```json
{ "schema_version": "1.0", "message_type": "downtime_stop",
  "event_id": "PLX-L1-EXT1-DT-20261201T1030Z", "event_revision": 1,
  "published_at": "2026-12-01T10:30:05Z", "unit_code": "EXT1", "production_date": "2026-12-01",
  "status": "OPEN", "start_time": "2026-12-01T10:30:00Z",
  "equipment_code": "EXT1-SC", "schedule_class": "unplanned", "impact": "full_stop",
  "description": "Screen pack change, high melt pressure" }
```

**5. Stop 2 closes** (14:36 Tehran, 36 min)

```json
{ "schema_version": "1.0", "message_type": "downtime_stop",
  "event_id": "PLX-L1-EXT1-DT-20261201T1030Z", "event_revision": 2,
  "published_at": "2026-12-01T11:06:05Z", "unit_code": "EXT1", "production_date": "2026-12-01",
  "status": "CLOSED", "start_time": "2026-12-01T10:30:00Z", "end_time": "2026-12-01T11:06:00Z",
  "equipment_code": "EXT1-SC", "schedule_class": "unplanned", "impact": "full_stop",
  "description": "Screen pack change, high melt pressure" }
```

**6. PLA declaration, revision 1** (after the day ends)

```json
{ "schema_version": "1.0", "message_type": "pla_declared",
  "event_id": "PLX-L1-EXT1-PLA-20261201-DAILY", "event_revision": 1,
  "published_at": "2026-12-02T03:00:00Z", "unit_code": "EXT1",
  "production_date": "2026-12-01", "cadence": "day",
  "period_start": "2026-12-01T02:30:00Z", "period_end": "2026-12-02T02:30:00Z",
  "product_code": "HD-X1",
  "planned": { "value": 240.0, "uom": "t" },
  "actual_good": { "value": 216.0, "uom": "t" },
  "shortfall": { "value": 24.0, "uom": "t" },
  "status": "DETECTED",
  "reasons": [
    { "reason_code": "MECH-GP-TRIP", "quantity": { "value": 12.0, "uom": "t" } },
    { "reason_code": "PROC-SCREEN", "quantity": { "value": 6.0, "uom": "t" } },
    { "reason_code": "PROC-SPEED-LOSS", "quantity": { "value": 6.0, "uom": "t" } }
  ],
  "measurement_quality": { "flag": "GOOD", "weigher_fault": false } }
```

**7. PLA declaration, revision 2** (supervisor confirmed in OT): identical to message 6 except `"event_revision": 2`, `"published_at": "2026-12-02T04:15:00Z"`, `"status": "CONFIRMED"`.

**8. Optional measurement batch** (only if the signals of [5. New plant setup](#5-new-plant-setup) step 11 exist)

```json
{ "schema_version": "1.0", "message_type": "measurement",
  "event_id": "PLX-L1-EXT1-MEAS-20261201T054200Z", "event_revision": 1,
  "published_at": "2026-12-01T05:42:02Z", "unit_code": "EXT1",
  "samples": [
    { "point": "PLX.L1.EXT1.YS1001.ST", "value": "STOP", "uom": null, "timestamp": "2026-12-01T04:30:00Z", "quality": { "good": true } },
    { "point": "PLX.L1.EXT1.FQ1001.TOT", "value": 50020.0, "uom": "t", "timestamp": "2026-12-01T04:30:00Z", "quality": { "good": true } },
    { "point": "PLX.L1.EXT1.YS1001.ST", "value": "RUN", "uom": null, "timestamp": "2026-12-01T05:42:00Z", "quality": { "good": true } }
  ] }
```

The measurement batch never changes a declared statement (step 6); with hand-sent samples further apart than `maxGapSeconds` (900 s) the measured actual shows missing coverage.

How the reason quantities become weights (`B/intake/adapters/mqtt/gateway/handlers/reason-split.ts:80`, `:110`): each weight is quantity ÷ shortfall at 8 places, the last takes the remainder: 12/24 = 0.5, 6/24 = 0.25, last = 1 − 0.75 = 0.25.

## Step 2. Intake check

| Where | Expected |
|---|---|
| Connection page `/connectivity/connections/:id` (gateway health, `GET /api/v2/connections/:id/gateway-health`) | Gateway `plx-l1-gw-test` online, last heartbeat 02:00Z (goes offline after 3 × 60 s without another heartbeat; that never closes stops). Newest arrival per type and unit: `downtime_stop` EXT1, `pla_declared` EXT1, `measurement` EXT1 if sent |
| Feed alerts (`GET /api/v2/connections/:id/gateway-health/alerts`) | After rev 1 only: "PLA left DETECTED" once 120 min (`confirmDueMinutes`) pass after the window end. None after rev 2 |
| Quarantine (`GET /api/v2/ingestion-exceptions?connectionId=…`, `/connectivity/quarantine/:exceptionId`) | Empty. Any entry names the failing JSON path and a code (troubleshooting below) |
| Gateway codes | No `unknown_code`, `unknown_equipment`, `unknown_product`, `uom_mismatch`, `reason_split_invalid` items |

Revision handling: rev 2 of each stop replaces rev 1; PLA rev 2 replaces rev 1 (only `status` changed, so the figures stay). A re-sent identical message is a counted duplicate, not a new event.

## Step 3. The events in Event Hub

**Screen:** Daily operations → Event Hub `/events`, filter unit EXT1 and 1 Dec 2026; detail `/events/:eventId`. Times shown in Asia/Tehran.

| Event | Type | Window (Tehran) | Duration | Asset | Coding | Source state |
|---|---|---|---|---|---|---|
| PLX-L1-EXT1-DT-20261201T0430Z | Stop (downtime, full stop, unplanned) | 01 Dec 08:00 → 09:12 | 72 min = 4 320 s | EXT1-GP | Uncoded | rev 2, closed |
| PLX-L1-EXT1-DT-20261201T1030Z | Stop (downtime, full stop, unplanned) | 01 Dec 14:00 → 14:36 | 36 min = 2 160 s | EXT1-SC | Uncoded | rev 2, closed |
| PLX-L1-EXT1-PLA-20261201-DAILY | Production loss (declared) | 01 Dec 06:00 → 02 Dec 06:00 | 24 h | — | Split 0.5 / 0.25 / 0.25 (MECH-GP-TRIP, PROC-SCREEN, PROC-SPEED-LOSS) | rev 2, confirmed |

The PLA event shows declared figures planned 240 t, actual 216 t, shortfall 24 t. Times of a source-owned event cannot be edited (`409 SOURCE_OWNED`); coding fields can.

## Step 4. Code the stops

**Who:** an `operator` (or any `EVENT_WRITERS` role: `operator`, `production_engineer`, `reliability_engineer`, `manager_approver`; `B/v2/production-events/event-write-roles.ts:9`). **Screen:** event detail → Edit `/events/:eventId/edit`, or bulk code from the Event Hub list. **API:** `PATCH /api/v2/production-events/:id`.

| Stop | Fields set | Why |
|---|---|---|
| Stop 1 | `reasonCodeId` = MECH-GP-TRIP, `failureMode` = `Bearing seizure`, `failureSeverity` = `critical` | The failure fields make it a functional failure for MTBF (`B/domain/reliability/stop-definition.ts`, D13) |
| Stop 2 | `reasonCodeId` = PROC-SCREEN | Process stop, not a failure |

A source message never overwrites a person's code; a different later source reason only raises the advisory item "Source now reports a different reason". The edit queues a recalculation of the day (if it does not show within a few minutes, use the call in step 6).

**Expected:** both stops show "Coded"; the coded downtime ratio of the day goes from 0 to 1 after recalculation (step 6).

## Step 5. Verification

**Who:** a supervisor, `manager_approver` or `production_engineer` of the unit, who did **not** enter the coding (`OWN_CODING` is skipped; SuperAdmin may verify its own coding). **API:** `POST /api/v2/production-events/verification` with `{ "periodId": "<day period id>" }` (exactly one of `eventIds` / `periodId`, else `422 SELECTION_REQUIRED`; `B/v2/production-events/stop-verification-v2.controller.ts:72`). Also from the period page.

**Expected response:** `doneByKind: { stops: 2, lossEvents: 1 }` (on the declared basis the matched production-loss event is verified with the stops), `skipped: []`. A later coding change clears the verification. Verification is counted in the period's coding gate; it does not block submission.

## Step 6. The period calculated

### When it runs

| Trigger | Rule |
|---|---|
| Period creation | Worker sweep every 5 min creates periods for shift instances started in the last 48 h, for units with an approved profile (`B/periods/period-sweep.job.ts`) |
| Recalculation | Queued once the period has ended at least 900 s ago (`ACTUALS_SETTLE_SECONDS`), and again on event changes and late samples, within the 45-day late-data window |
| By hand | the call below |

```http
POST /api/v2/production-periods/recalculate
Authorization: Bearer <token>
X-Tenant-Id: <PLANT-X tenant id>
Idempotency-Key: <new uuid>
Content-Type: application/json

{ "from": "2026-12-01T02:30:00Z", "to": "2026-12-02T02:30:00Z", "unitIds": ["<EXT1 unit id>"] }
```

Response `202 { "queued": 1 }`. Rules (`B/v2/accounting/period-accounting-v2.controller.ts:50`, `period-accounting-v2.dto.ts:45`): roles `production_engineer`, `production_accountant`, `manager_approver`; periods overlapping `[from, to)`; `to` at most 92 days after `from`; `unitIds` optional (without it every unit, which needs a tenant-wide grant: `403 TENANT_SCOPE_REQUIRED`); an unchanged input set creates no new run.

### Expected statement (declared basis, ACCOUNTING 2.16.2)

**Screens:** Production loss analysis → Accounting statement `/pla-analytics/statement` (EXT1, 1 Dec); period page `/plans/:planId/periods/:periodId` (Reconciliation tab). API: `GET /api/v2/production-periods/:id/accounting`.

| Figure | Value | Arithmetic | Source |
|---|---|---|---|
| Target | 240 t | `targetSource: declared` → OT `planned` | `B/domain/accounting/declared-ledger.ts:113` |
| Actual (good) | 216 t | OT `actual_good` (a declared actual wins over any measured one) | `declared-ledger.ts:127` |
| Gap | 24 t | target − actual = 240 − 216 | `B/domain/accounting/plan-totals.ts:39` |
| Line MECH-GP-TRIP | 12 t, kind `availability` | 24 × 0.5 | `B/domain/accounting/declared-lines.ts:61`, `:144` |
| Line PROC-SCREEN | 6 t, kind `availability` | 24 × 0.25 | same |
| Line PROC-SPEED-LOSS | 6 t, kind `performance` | last share takes the remainder: 24 − (12 + 6) | same |
| Availability loss | 18 t | 12 + 6 | |
| Performance loss | 6 t | | |
| Quality loss, recovery (gain) | 0 t, 0 t | no quality reason, no recovery share | |
| Attributed | 24 t | Σ lines | |
| Residual (unaccounted) | 0 t | gap − attributed = 24 − 24; flag `unaccounted` only above epsilon 0.000001 | `plan-totals.ts:40-43` |
| Overproduction, over-accounted | 0 t, 0 t | gap > 0, residual = 0 | same |
| Identity check | passes | \|240 − 216 − 24\| = 0 ≤ `identityTolerance` 0.1 | `declared-ledger.ts:154-156` |
| Capacity ledger | not computed | flag `capacity_not_applicable` | `declared-ledger.ts:140` |
| Stops cross-check (information only) | 18 t | full-stop seconds × planning rate = (4 320 + 2 160) s × 10 t/h ÷ 3 600 = 18 t; flag `stops_cross_check:18:t` | `declared-lines.ts:166` |

The cross-check equals the availability lines here because the declared reason quantities were chosen to match the stops at 10 t/h. A difference would only be shown, never booked.

### Expected KPIs of the day (KPI 2.14.7)

Scheduled time S = 86 400 s (both shifts scheduled, no exclusion). Stop time D = 4 320 + 2 160 = 6 480 s.

| KPI | Value | Arithmetic | Source |
|---|---|---|---|
| `availability` (operational) | 0.925 | (S − D) ÷ S = 79 920 ÷ 86 400 | `B/domain/kpi/operational-oee.ts:42`, `B/domain/kpi/ideal-time.ts:28` |
| `scheduled_availability` | 0.925 | same terms | `B/domain/kpi/downtime-measures.ts:216` |
| `controllable_availability` | 0.925 | (S − D) ÷ (S − external 0) | same |
| `onstream_factor` | 0.925 | (calendar 86 400 − downtime 6 480) ÷ 86 400 | same |
| `downtime_total` / `downtime_unplanned` | 6 480 s / 6 480 s | both stops unplanned | `downtime-measures.ts:77` |
| `downtime_planned` / `downtime_external` / `microstop_time` | 0 / 0 / 0 | both stops > 60 s micro-stop threshold | same |
| `stop_count` / `carry_in_count` | 2 / 0 | both start inside the window | `downtime-measures.ts:154` |
| `mean_stop_duration` | 3 240 s (54 min) | (4 320 + 2 160) ÷ 2 completed stops | same |
| `coded_downtime_ratio` | 0 before step 4, 1.0 after | coded stop seconds ÷ stop seconds = 6 480 ÷ 6 480 | `downtime-measures.ts:254` |
| Breakdown by reason | MECH-GP-TRIP 4 320 s, PROC-SCREEN 2 160 s | allocated seconds per cause | |
| `mtbf` | 79 920 s (22.2 h) | exposure (S − stop seconds) ÷ 1 failure (stop 1 only) | `B/domain/kpi/period-kpis.ts` `mtbfExposureOf` |
| `mean_downtime_to_restore` | 4 320 s | the one completed failure | `B/domain/kpi/reliability.ts` |
| `mttr` | not available | needs CMMS repair evidence | same |
| Performance, quality, OEE | not available unless measured actuals exist | ideal times need a measured quantity; the reconciled PLA OEE gives the reason `declared_basis` | `operational-oee.ts`; `declared_basis` since KPI 2.14.5 (`B/domain/kpi/period-kpis.ts:62`) |

**DA screens:** `/downtime` (key figures), `/downtime/stops` (timeline with two stops), `/downtime/causes` (Pareto: MECH-GP-TRIP first), `/downtime/reliability` (MTBF).

### Expected value (VAL 2.10.0)

Screen `/pla-analytics/valuation` or the period's Value tab. Economic-impact view: unproduced output is lost contribution, charged only with an approved `demand_constrained` status (`B/domain/valuation/economic-view.ts`).

| Line | Value |
|---|---|
| MECH-GP-TRIP | 12 t × 300 = 3 600 USD |
| PROC-SCREEN | 6 t × 300 = 1 800 USD |
| PROC-SPEED-LOSS | 6 t × 300 = 1 800 USD |
| **Total** | **24 t × 300 = 7 200 USD** (availability 5 400, performance 1 800) |

The run is a draft revision: every figure is shown as provisional until approval.

## Step 7. Review and submit

**Who:** `production_engineer`, `production_accountant` or `manager_approver` (`PERIOD_WRITERS`). **Screen:** period page → Review & close tab `/plans/:planId/periods/:periodId/review`. **API:** `POST /api/v2/production-periods/:id/submit` with `Idempotency-Key` and `{ "revision", "runId", "contentHash", "comment"? }` from the current reconciliation view.

| Gate | Expected |
|---|---|
| Residual within tolerance (`mode: zero`) | Passes: residual 0 |
| Declared checks (`DECLARED_LOSS_MISSING`, `DECLARED_DUPLICATE`, `DECLARED_IDENTITY_MISMATCH`) | Pass: one matched event, identity 0 |
| Coding gate (`submitGate`, 95 %) | Passes: coded ratio 1.0, PLA event coded |
| Open review items on evidence events | None |
| Recalculation pending | None (else `422 RECALCULATION_PENDING`) |

**Expected:** status "Submitted", submitted hash stored.

## Step 8. Approval by a second person

**Who:** `manager_approver` or `production_accountant` other than the submitter (`403 SEPARATION_OF_DUTIES`), or a SuperAdmin (may approve its own submission). **Screen:** `/approvals` or the period's Review & close tab. **API:** `POST /api/v2/production-periods/:id/approve` with `{ "revision", "submittedHash", "comment"? }`.

| Precondition | Error when missing |
|---|---|
| OT confirmed the declaration (PLA rev 2 CONFIRMED) | `409 DECLARED_NOT_CONFIRMED` |
| Inputs unchanged since submission | `409 STALE_SUBMISSION` |

**Expected:** status "Approved"; the approved snapshot is immutable (later changes go through a change proposal). Then certify the day: `POST /api/v2/production-days/<EXT1 unit id>/2026-12-01/certify` (`Idempotency-Key`, optional `comment`) (`manager_approver`, not a submitter of the day; SuperAdmin alone). The day gate (99 %) passes with ratio 1.0.

## Step 9. RCA recommendation

With the RCA policy of [5. New plant setup](#5-new-plant-setup) step 13 approved (`autoCreate: recommend`, critical assets `["high"]`):

| Trigger | When | Arithmetic | Fires? | Source |
|---|---|---|---|---|
| Duration, stop 1 (EXT1-GP, criticality High) | Stop closes | threshold 7 200 s × factor 0.5 = 3 600 s; 4 320 s ≥ 3 600 s | Yes, recommendation | `B/domain/rca/rca-triggers.ts` `durationCandidate` |
| Duration, stop 2 (EXT1-SC, Medium) | Stop closes | 2 160 s < 7 200 s | No | same |
| Lost quantity, PLA event | Period approval | approved lost 24 t ≥ 1 % × daily plan 240 t = 2.4 t | Yes, recommendation | `B/domain/rca/approved-triggers.ts:76`, `B/rca-case/triggers/approved-trigger-inputs.ts:66` |
| Cost, PLA event | Period approval | 7 200 USD ≥ limit 5 000 USD (only if the USD limit is set) | Yes | `approved-triggers.ts` |
| Repeat | — | 1 stop per asset < 3 in 30 days | No | |

With the template's `criticalities: ["critical"]` left unchanged, the stop 1 duration trigger does not fire (4 320 s < 7 200 s).

**Screen:** RCA → Recommended `/rca?tab=recommended`; the event page shows the RCA chip. A person starts the investigation (`/rca/new`) or dismisses the recommendation.

## Step 10. Month close

**Screen:** `/month-close`. **API:** `POST /api/v2/month-closes/2026-12/close-quantities` → `materiality-review` (only when required) → `finance-sign-off` → `lock`, each with `Idempotency-Key` and an optional `comment`.

| Stage | Who | Expected in this one-day exercise |
|---|---|---|
| Close quantities | `manager_approver` | `422 MONTH_NOT_ENDED` before the month's last shift ends in the plant zone; afterwards `422 CLOSE_PREREQUISITES` listing every other day of December without an approved period (the policy requires certified days) |
| Materiality review | `production_accountant`, `manager_approver`, `finance_approver` | Not required (materiality off) |
| Finance sign-off | `finance_approver`, not the quantity signer | After quantities are closed |
| Lock | `finance_approver` | Approved periods then change only through change proposals |

A full close needs every scheduled day of the month approved and certified.

## Troubleshooting

| Symptom | Cause | Where to look |
|---|---|---|
| Nothing arrives; connection not running | Plant has no valid time zone (`plant time zone missing`), connection inactive, wrong broker credentials | Connection page; `POST /api/v2/connections/:id/test` |
| Quarantine `topic_shape` | Topic outside `proact/plantx/line1`, wrong depth, or `message_type` / `unit_code` differ from the topic | Quarantine entry, topic |
| Quarantine `identity_mismatch` | `event_id` does not start with `PLX-L1-` | Connection `eventIdPrefix` |
| Quarantine `schema_invalid` | Unknown field, time without offset, PLA boundary not on `:00`, window ending after `published_at`, OPEN with an end, `production_date` more than 1 day from the start | JSON path in the entry |
| Quarantine `future_timestamp` / `stale_timestamp` | Instant > 300 s ahead / `published_at` > 30 days old | Publisher clock; resend as a new revision |
| Quarantine `unknown_unit` | `unit_code` not a unit code | Add an alias (`field: unit`) and replay |
| Quarantine `order_conflict` | Same `event_id` + revision with different content | Raise `event_revision` |
| Stop uncoded although a reason was sent | Reason code unknown or not a leaf (`unknown_code` item) | Codes & rules, aliases |
| No period for the day | No published calendar, no approved profile, or the sweep has not run | `/equipment-setup`, plan page |
| Period computed instead of declared, shift periods | No approved cadence row, or loss accounting not approved as `declared` | Plant settings, PLA cadence |
| `declared_grain_mismatch` | Message `cadence` differs from the unit grain | Cadence row vs payload |
| Statement held, `uom_mismatch` | Declared unit differs from the profile `quantityUom` | Profile, payload `uom` |
| `422 POLICY_NOT_APPROVED` | A seeded draft is still unapproved | Plant settings, `/approvals` |
| Submit `422 OPEN_REVIEW_ITEMS` | An open event review item (late correction, conflict, …) on an evidence event; unknown codes, equipment and products are quarantine rows, not review items | Event page review items |
| Submit `422 CODING_INCOMPLETE` | Coding gate set to `block` and stops uncoded | Event Hub |
| Approve `409 DECLARED_NOT_CONFIRMED` | PLA still `DETECTED` | Publish the CONFIRMED revision |
| `403 SEPARATION_OF_DUTIES` | Same person submitted and approved (or verified own coding) | Use a second person or a SuperAdmin |
| Value shows "unvalued" | Valuation policy, rate or demand status not approved | `/finance`, `/equipment-setup` |
| No RCA recommendation | RCA policy unapproved, criticalities not matching asset criticality, or period not approved yet | `/events/rca-triggers` |
| Gateway shown offline | No heartbeat for 3 × `heartbeat_interval_s` | Re-publish the status message |

## Doc drift (section 6)

| Lead document says | Code says |
|---|---|
| Contract 06 §4.3 calls a status message's ordering "latest `published_at` wins" and §3.4 marks the feed offline after 3 × the heartbeat interval | Same in code (gateway health computes offline at read time); no drift found for the payloads used here. The run-down's publish tool is the repo script `server/pro-act-backend/scripts/mqtt/publish-gateway.ts`, which no lead document names |

---

# Appendix A. Code gaps found while writing this guide

These are behaviours in the code, not wording problems in the docs. Each part's own "Doc drift" section lists the places where older docs disagree with the code. Nothing in this table has been changed; each row needs an owner decision.

| # | Area | What the code does | Why it matters | Suggested fix |
|---|---|---|---|---|
| A1 | DA → PLA | `downtime_equivalent` converts a slowdown with the raw derate fraction, not the capped fraction the ledger uses ([4](#4-da-calculations)) | Equivalent downtime can show more time than the accounting books | Use the ledger's capped fraction |
| A2 | RCA | The quantity and cost triggers do not filter by schedule class ([4](#4-da-calculations)) | A planned stop can open an investigation | Count unplanned stops only, or make it a policy switch |
| A3 | RCA policy | The template names critical assets `critical`, but asset criticality is only High, Medium or Low ([6](#6-manual-run-down)) | The critical-asset factor never applies until someone lists `high` in the policy | Map the template to `high`, or validate the policy's values against the criticality list |
| A4 | PLA | A stored OEE policy without `overlapAllocation` falls back to `equal_share`. Seeded policies use `first_out` ([3](#3-pla-calculations)) | Overlapping stops split differently depending on the policy's age | Default the missing field to `first_out` or migrate the old policy versions |
| A5 | PLA | A negative declared shortfall is stored as 0, not refused ([3](#3-pla-calculations)) | Over-production on a declared day is silent | Keep it, but add an info marker on the period |
| A6 | Setup | The plant-create form sends only the time zone, week start and weekend. The calendar and digits default to gregorian / latin and are changed later in Plant settings ([5](#5-new-plant-setup)) | Extra step at setup | Add the calendar and digits to the create form (the API already accepts them) |
