# Phase 3 (MQTT gateway intake) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the PI-to-MQTT gateway the only OT source of Traverse Forge: four message types (`pla_declared`, `downtime_stop`, `measurement`, `gateway_status`) decoded against the closed JSON Schemas of contract 1.0, ordered revision-first, scoped by connection, mapped by code with one alias table, monitored, retained 30 days raw, and configured from a slim Connectivity UI.

**Architecture:** One new payload-profile kind `gateway` with a message-type registry under `src/intake/adapters/mqtt/gateway/` (topic → type → ajv 2020-12 schema → typed message → envelope). Each decoded packet is still ONE canonical envelope through the existing `IntakeService` (raw row, source object, outbox) and is normalised by one gateway handler per type, which writes events through a source-neutral `EventIngestService` moved to `src/intake/events/` (no PI module needed). PI, external reports, CSV import, attribute mappings and the five legacy MQTT profile kinds stay in the code behind `LEGACY_INTAKE_ENABLED` (default off) until Phase 8 deletes them.

**Tech Stack:** NestJS 11, TypeORM 0.3, PostgreSQL 15, ajv 8 (`ajv/dist/2020`) + ajv-formats, prom-client, luxon, mqtt.js (all already dependencies), Jest; React 18, TanStack Query, Vitest. No new dependency.

**Spec:** `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` (the contract; schemas §2.4, §3.1–3.4; samples 1–11; rules §4; mapping §5) · `docs/foundation/04_FIX_PLAN.md` Phase 3 (tasks 3.1–3.10, R3, R4) · `docs/foundation/02_CURRENT_STATE.md` §5.3 (I01–I18) and §6.2 (D13) · `plans/DECISIONS.md` 2026-11-29 (decisions 12–15, 27; F2, F7, F8, F9).

## Owner decisions this plan implements

- **K1/K2, 12, 14, F9:** the gateway is the only OT source; four message types; closed schemas (`schema_version "1.0"`); signed shortfall; PLA statuses `DETECTED / CONFIRMED / CORRECTED / CANCELLED`; `published_at` on every message; the gateway publishes tags (`measurement`).
- **13:** PI, external reports, CSV import, contract-v1 profiles and attribute mappings switched off in Phase 3 (env flag), deleted in Phase 8.
- **15:** a reason split in a PLA message prefills the coding; people's edits are overrides.
- **27 / F2:** raw MQTT 30 days in daily partitions; `raw_identities` and `source_objects` pruned at the same 30 days; parsed events permanent; samples 90 days; per-period actuals summaries permanent.
- **F7:** operational values in `.env` through `src/config/app-config.ts` (Phase 0); plant rules in the database.
- **F8:** HDPE-TRAIN runs Day 06:00–18:00 (02:30Z–14:30Z) and Night 18:00–06:00 Tehran (14:30Z–02:30Z); HD5502 28 t/h = 336 t per shift, 672 t per day.

## Decisions taken in this plan (owner confirms before Task 3.1)

| # | Decision | Why |
|---|---|---|
| P3-1 | A gateway packet stays one envelope; a `measurement` batch is one envelope with a new `values.samples[]` (≤ 500) in the canonical schema | one raw row and one transaction per packet instead of 500 (I16 per-sample cost) |
| P3-2 | `production_events` gains `source_connection_id`, `source_event_revision`, `source_content_hash` | `current_source_revision` is the internal `event_revisions` counter, not the gateway's `event_revision`; ordering must survive the 30-day pruning of `source_objects` (06 §4.6) |
| P3-3 | Message id = `<type>:<event_id>:<revision>:<content hash>`; content hash excludes `published_at` | same revision + different content gets a fresh id and becomes `order_conflict` (I01); a restart resend stays a duplicate (06 §4.3) |
| P3-4 | Contract "age of the window or stop: none" is bounded by `MQTT_MAX_PAST_DAYS=400` (Phase 0 key) | Phase 0 already defines the key; 400 d > any open month. Task 3.11 adds one sentence to 06 §4.4 |
| P3-5 | Feed-monitoring settings (`plaUnits`, `plaDueMinutes` 30, `confirmDueMinutes` 120) live in the connection's `endpoint_config` (versioned, audited); expected cadence = shift until Phase 4 | plant data, not env (F7); contract §1.1 (30 min) and open point 2 (2 h) |
| P3-6 | A reason split is applied as coding only when complete (Σ quantity = shortfall or Σ share = 1, every code known); a partial split (sample 2) is stored as the source's split and the event stays uncoded | today's reason weights must sum to 1; partial coding is an accounting question for Phase 5 |
| P3-7 | Negative shortfall: event stored with `quantity` 0, `declaredFigures.shortfall` signed | "stored, never a loss" (06 §4.2); the declared ledger already books no line for ≤ 0 |
| P3-8 | `primary_stale` removed from source authority (stored versions read it as `primary_missing`, which is how it behaved); `manual` gets a candidate from people-entered output events | I07 "real or removed": `cadenceSeconds` is deleted in 6.4, so a real stale rule has nothing to measure |
| P3-9 | Unknown equipment / product / reason and split / uom problems are linked quarantine rows (Connectivity → Quarantine) next to the applied event, as `unknown_code` is today | one place for code problems; review-item kinds stay for people's decisions |

## Global Constraints

- Executes in its own worktree branched from `fix/foundation` **after Phase 0 has landed**; merged back into `fix/foundation` (lane C, `07_BUILD_CHECKLIST.md`). Phase 1 runs in parallel on another branch: never import Phase 1 code (`PlantClock`, `@IsInstant`, `GET /v2/plant-clock`).
- Do **not** build Phase 4: no `unit_period_grains`, no `production_events.production_date` / `shift_name` columns, no date + shift matching. Store the parsed values where the "Phase 4 hand-off" section says.
- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited; class `<Name><timestamp>`, file `<timestamp>-<Name>.ts`; new tenant tables extend `TenantScopedEntity` with RLS (rule 4a). P3 timestamps start at `1795000000000`.
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update` (backend) and `npm run api:types` (root). `openapi/v2.json` and `src/api/v2/schema.d.ts` are regenerated after every merge, never hand-merged.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: a changed DTO and its frontend payload change in the same task. New P3 DTOs carry no instant fields (Phase 1 owns the instant validator).
- Every operational value through `appConfig()` (Phase 0): existing keys `RAW_RETENTION_DAYS=30`, `SAMPLE_RETENTION_DAYS=90`, `MQTT_MAX_FUTURE_SKEW_SECONDS=300`, `MQTT_MAX_PAST_DAYS=400`, `MQTT_SESSION_EXPIRY_SECONDS=86400`, `MQTT_KEEPALIVE_SECONDS=60`; new keys (schema class + `.env.example` + compose pass-through, as 0.5a): `LEGACY_INTAKE_ENABLED=false`, `NORMALIZATION_RETRY_ATTEMPTS=3` (`intake.config.ts`), `MQTT_MAX_PUBLISHED_AGE_DAYS=30`, `MQTT_SAMPLE_STALE_DAYS=7`, `FEED_MONITOR_LOOKBACK_HOURS=48` (`mqtt.config.ts`). No `process.env` outside `src/config` (0.5b hygiene spec stays green).
- Contract 1.0 values are verbatim: topic `proact/<site>/<plant>/<message_type>[/<unit_code>]` with suffixes `pla`, `downtime`, `measurement/<unit_code>`, `status`; payload ≤ 64 KiB (65 536 bytes); QoS 1; only `gateway_status` retained; event-id prefix `MRN-HDPE-` for HDPE-TRAIN; heartbeat offline after 3 × `heartbeat_interval_s`.
- Approved revisions are immutable; a source change to an approved period goes through the existing restatement path (decision 3).
- Integration tests only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`) with `TEST_DB_NAME=proact_p3_test` (the Phase 1 lane uses the same container). Unit tests never need a broker: decoder and handler fixtures only. No broker publishing, seeding, dev-DB writes or full-plant e2e without the owner's go-ahead.
- Files ≤ 400 lines, functions ≤ 40 lines and ≤ 4 parameters, no `any`, no `console.log`, named exports, kebab-case files, Nest `Logger`.
- Tests per task; lint + typecheck + the touched suites before a task is done; run tests in chunks; Vitest from `D:\` (uppercase drive). Backend lint check: `npx eslint "{src,test,scripts}/**/*.ts"`.
- Refer to the product as Traverse Forge. Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Gateway restart resend:** after a restart the gateway re-publishes every open stop (and sample 6) at its current revision with a new `published_at` → `accept()` returns `duplicate`, no raw revision, no event revision. Pinned: Task 3.5 (`mqtt-gateway-ordering.int-spec.ts`).
2. **Night-shift stop after local midnight:** `start_time 2026-11-03T20:45:00Z` (00:15 Tehran on 4 Nov) with `production_date 2026-11-03` is accepted (± 1 day rule), never quarantined. Pinned: Task 3.5 (`gateway-semantics.spec.ts`).
3. **Same-revision correction after pruning:** raw rows, identity and source object of a stop are gone (> 30 days); a message with the same `event_revision` and different content still becomes `order_conflict` (event-level guard), a higher revision applies, a lower one is ignored. Pinned: Task 3.8a (`raw-retention.int-spec.ts`).
4. **Retained Last Will on our reconnect:** sample 11 delivered twice (retained redelivery) → second is `duplicate`; `offline_since` keeps the first receive time; open stops are never closed. Pinned: Task 3.3c (`mqtt-gateway-status.int-spec.ts`).
5. **Future-skew boundary:** an instant exactly 300 s ahead of the receive time is accepted, 301 s is `future_timestamp` naming the field. Pinned: Task 3.5 (`gateway-time-rules.spec.ts`).

## Contract changes (OpenAPI) and payloads that ship together

| Task | Route / DTO / view | Change | Frontend in the same task |
|---|---|---|---|
| 3.2 | **new** `GET /v2/intake/capabilities` | `IntakeCapabilitiesV2View { legacyIntakeEnabled: boolean }` | `useIntakeCapabilities`; PI source type and Mappings tab hidden when false |
| 3.2 | `external-production-reports*`, `attribute-mappings*`, `field-catalog`; `POST /v2/connections` | 404 `LEGACY_INTAKE_OFF` when the flag is off; `sourceType pi_web_api` → 422 `SOURCE_TYPE_SWITCHED_OFF`; legacy MQTT profile kinds → 422 problem `PROFILE_KIND_SWITCHED_OFF` | as above |
| 3.3a | `endpointConfig.payloadProfile` of MQTT connections; capabilities view | kind `gateway` (`topicPrefix`, `eventIdPrefix`, `monitoring`); view + `gateway: { schemaVersion: '1.0'; messageTypes: GatewayMessageTypeV2View[] }` | none (wizard in 3.10) |
| 3.3a | `POST /v2/connections/:id/mqtt-preview` response | + `messageType: string \| null`, + `gateway: { eventId, revision, contentHash } \| null` | none (3.10) |
| 3.4 | **new** `GET/POST /v2/connections/:id/code-aliases`, `DELETE /v2/connections/:id/code-aliases/:aliasId`; ingestion error-code enum | + `unknown_equipment`, `unknown_product`, `reason_split_invalid`, `uom_mismatch` | labels in `integration-labels.ts`, `exception-flow.ts` |
| 3.7 | **new** `GET /v2/connections/:id/gateway-health`; notification kinds | + `feed_gateway_offline`, `feed_pla_missing`, `feed_pla_unconfirmed` | notification text |
| 3.9 | source-authority version DTO `fallback.conditions`, measurement hierarchy `conditions` | `primary_stale` refused (400) | source-authority condition options |

## Merge points with Phase 1 (both branches touch; resolve at merge)

`openapi/v2.json`, `src/api/v2/schema.d.ts` (regenerate) · `src/v2/v2.module.ts` (controller lists) · `src/v2/intake/mqtt-preview-v2.dto.ts` (P1 swaps `@IsISO8601`; P3 leaves the DTO alone) · `src/v2/source-authority/source-authority-v2.dto.ts` (P1 instants, P3 conditions) · `src/api/v2/queries/invalidation.ts`, `query-keys.ts` · `docs/foundation/07_BUILD_CHECKLIST.md`, `08_PHASE_LOG.md`. Migrations never conflict (P1 `17948…`, P3 `17950…`; TypeORM runs every pending one).

## Phase 4 hand-off (where P3 stores what P4 needs)

| Value | P3 stores it in | Phase 4 picks it up |
|---|---|---|
| `production_date`, `shift_name` (canonical after alias), `cadence`, `product_code` | `event_revisions.source_facts` keys `productionDate`, `shiftName`, `cadence`, `productCode` (new `SOURCE_ATTRIBUTE_FACTS`) | 4.1 backfill: latest source revision's facts for events with `source_connection_id IS NOT NULL`, else `operationalDateAt(start)`; 4.6 matching; 5.3 product slice |
| expected cadence | `payloadProfile.monitoring.plaUnits` + "shift" | 4.2 `unit_period_grains` replaces the fixed "shift"; `plaUnits` stays as "which units declare" |
| arrival matching for alerts | PLA event window contains the shift-instance midpoint (`feed-conditions.ts`) | 4.6 replaces it with `production_date` + `shift_name` |
| flags `declared_grain_mismatch`, `declared_unknown_shift`, `declared_date_window_mismatch`, `declared_actual_estimated`, `production_date_mismatch` | not raised; the facts above + `declaredFigures.measurementQuality` / `weigherFault` are stored | 4.7 |

## Shared fixtures (created in Task 3.3a, used by later tasks)

- `server/pro-act-backend/test/fixtures/mqtt/1.0/sample-01-pla-day-shift.json` … `sample-11-status-last-will.json`: the eleven JSON samples of 06 §3, byte-for-byte content (names: 01 `pla-day-shift`, 02 `pla-daily-weigher-fault`, 03 `pla-day-shift-rev2`, 04 `stop-open`, 05 `stop-closed`, 06 `stop-end-corrected`, 07 `stop-unknown-reason`, 08 `measurement-ext1`, 09 `measurement-dry1`, 10 `status-heartbeat`, 11 `status-last-will`).
- `server/pro-act-backend/test/fixtures/mqtt/gateway.ts`:

```ts
/** F8 / 06 §2.1: HDPE-TRAIN gateway, Day 06:00–18:00 = 02:30Z–14:30Z, Night 14:30Z–02:30Z, HD5502 28 t/h. */
export const HDPE_GATEWAY_PROFILE = { kind: 'gateway', schemaVersion: '1.0', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-',
  monitoring: { plaUnits: ['Extruder1'], plaDueMinutes: 30, confirmDueMinutes: 120 } } as const;
export const TOPIC = { pla: 'proact/marun/hdpe/pla', downtime: 'proact/marun/hdpe/downtime', status: 'proact/marun/hdpe/status',
  measurement: (unit: string) => `proact/marun/hdpe/measurement/${unit}` };
export const HDPE_PLANNED_PER_SHIFT_T = 336;
export const HDPE_PLANNED_PER_DAY_T = 672;
export function contractSample(n: number): Record<string, unknown>;             // reads sample-NN-*.json (fresh copy)
export function withPublishedAt(sample: Record<string, unknown>, at: Date): Record<string, unknown>;
export function gatewayPacket(topic: string, payload: unknown, receivedAt: string, connection?: Partial<DecodeConnection>): DecodeInput;
// connection defaults: tenantId/connectionId fixed uuids, configVersion 1, plantTimeZone 'Asia/Tehran', config = parseMqttConfig({ mqtt: { brokerUrl: 'mqtts://broker.test:8883', topics: ['proact/marun/hdpe/#'] }, payloadProfile: HDPE_GATEWAY_PROFILE })
```

---

### Task 3.0: Worktree and start check

**Files:** Modify `docs/foundation/08_PHASE_LOG.md`.

- [ ] **Step 1: Worktree** (superpowers:using-git-worktrees): confirm Phase 0 landed — `git log --oneline fix/foundation | grep "(0.5b)"` prints the 0.5b commit — then `git worktree add D:/HMI_Project_Usama/worktrees/p3-mqtt-gateway -b fix/foundation-p3 fix/foundation`.
- [ ] **Step 2: Phase 0 present:** `grep -c "RAW_RETENTION_DAYS\|MQTT_MAX_PAST_DAYS\|MQTT_SESSION_EXPIRY_SECONDS" server/pro-act-backend/src/config/schema/*.ts` → ≥ 3 in total; `npx jest src/config` → PASS.
- [ ] **Step 3:** `npm ci --legacy-peer-deps` at the root and in `server/pro-act-backend`; export `TEST_DB_NAME=proact_p3_test` for every `npm run test:int` of this lane.
- [ ] **Step 4: Start delta:** `npx jest src/intake src/integration src/signals src/periods src/domain/actuals` (chunks) and `npx vitest run src/features/integration-console` (from `D:\`); record under "P3 start" in `08_PHASE_LOG.md` every failure not already in the green-start list, verbatim.
- [ ] **Step 5: Commit** `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p3): lane C start delta (3.0)"`.

### Task 3.1: Shared event-ingest path moves to `src/intake/events/`

**Files:**
- Create: `server/pro-act-backend/src/intake/events/frame-types.ts` (`PiEventFrame`, `FrameContext`, `FrameOutcome`, `FrameResult` moved verbatim), `source-event.ts`, `event-ingest.service.ts` (`EventIngestService`: store, code defaults, rule defaults, plan id), `frame-ingest.service.ts` (`FrameIngestService`: attribute mapping, code resolution, placement → `EventIngestService.storeEvent`), `intake-events.module.ts`
- Move (git mv, imports fixed): `src/integration/master-data-code-resolver.service.ts`, `source-coding.ts`, `unresolved-reason.ts` (+ spec) → `src/intake/events/`; `src/integration/pi-frame-ingest.service.spec.ts` → `src/intake/events/frame-ingest.service.spec.ts`
- Delete: `src/integration/pi-frame-ingest.service.ts`
- Modify: `src/integration/integration.module.ts` (imports `IntakeEventsModule`; moved providers/exports removed), `src/integration/pi-interval.handler.ts`, `src/intake/adapters/mqtt/handlers/mqtt-downtime-feed.handler.ts`, `mqtt-interval-event.handler.ts`, `src/intake/adapters/mqtt/mqtt-adapter.module.ts` (`IntegrationModule` → `IntakeEventsModule`), every importer listed by `grep -rln "pi-frame-ingest.service\|master-data-code-resolver.service\|integration/source-coding\|integration/unresolved-reason" src test`
- Test: `test/integration/mqtt-feeds.int-spec.ts` (extend)

**Interfaces:**
- Produces: `interface SourceEventContext { tenantId: string; organizationId?: string; sourceSystem: 'PI' | 'MQTT'; connectionId: string | null }`; `interface SourceEventVersion { end: Date | null; sourceRevision: string | null }`; `interface StoredSourceEvent { outcome: 'created' | 'updated' | 'unchanged'; eventId: string }`; `EventIngestService.storeEvent(context: SourceEventContext, dto: Record<string, unknown>, facts: EventFacts, version: SourceEventVersion): Promise<StoredSourceEvent>` (body = today's private `store` + `withCodeDefaults` + `withRuleDefaults`, unchanged behaviour); `EventIngestService.planIdFor(tenantId: string, unitId: string, eventType: string, start: Date): Promise<string | undefined>`; `FrameIngestService.ingest(context: FrameContext, frame: PiEventFrame, attributes: Readonly<Record<string, unknown>>): Promise<FrameResult>` (was `PiFrameIngestService.ingest`); `unresolvedReason(diagnostics: readonly MappingDiagnostic[], delivered: unknown): LinkedQuarantine | null` (no longer imports a PI type); `IntakeEventsModule` exports `EventIngestService`, `FrameIngestService`, `MasterDataCodeResolverService`.

- [ ] **Step 1: Write the failing test** (`mqtt-feeds.int-spec.ts`, its `FeedWorld` loads only `MqttAdapterModule`)

```ts
it('runs the downtime feed with no PI module loaded (3.1)', async () => {
  expect(() => env.app.get(PiWebApiAdapter, { strict: false })).toThrow();
  const opened = await deliver('marun/hdpe/downtime', stop({ event_id: 'EXT1-0700' }));
  expect(opened.outcome).toMatchObject({ status: 'processed', result: { status: 'applied', outcome: 'created' } });
});
```

- [ ] **Step 2: Run** `npm run test:int -- test/integration/mqtt-feeds.int-spec.ts` → FAIL (`PiWebApiAdapter` resolves through `IntegrationModule`).
- [ ] **Step 3: Implement** the move and split (each file ≤ 400 lines); `FrameIngestService` calls `EventIngestService.storeEvent` and `planIdFor`; `IntegrationModule` imports `IntakeEventsModule`.
- [ ] **Step 4: Run** the int spec → PASS; `npm run test:int -- test/integration/intake-pi-pipeline.int-spec.ts test/integration/pi-certified-frames.int-spec.ts` → PASS; `npx jest src/intake src/integration` → green; `npx tsc --noEmit -p tsconfig.json`.
- [ ] **Step 5: Commit** `git commit -m "refactor(foundation/p3): event ingest path in src/intake/events; MQTT no longer loads PI modules (3.1)"`.

### Task 3.2: Non-MQTT paths behind `LEGACY_INTAKE_ENABLED` (default off)

**Files:**
- Modify: `server/pro-act-backend/src/config/schema/intake.config.ts` (`LEGACY_INTAKE_ENABLED: boolean = false`), `.env.example`, `docker-compose.yml` (pass-through)
- Create: `src/intake/legacy-intake.ts`, `src/intake/legacy-intake.guard.ts`, `src/intake/legacy-intake.spec.ts`
- Modify: `src/app.module.ts`, `src/worker.module.ts` (`IntegrationModule`, `PISyncJobModule` → `...legacyIntakeModules()`)
- Modify: `src/v2/periods/external-reports-v2.controller.ts`, `src/v2/attribute-mappings/attribute-mappings-v2.controller.ts` (`@UseGuards(LegacyIntakeGuard)` on the class)
- Modify: `src/intake/connections/integration-connection.service.ts` (create/update: `pi_web_api` refused when off), `src/intake/adapters/mqtt/payload-profile.ts` (`LEGACY_PROFILE_KINDS`; validation problem when off), `src/intake/adapters/mqtt/host/mqtt-subscriber-host.ts` (a legacy-kind connection parks with `parkedReason 'legacy_profile_switched_off'`; extend the `parkedReason` union in `subscription-health.ts`; `feed-status.ts` labels it "Parked: legacy profile switched off", + spec row)
- Create: `src/v2/intake/intake-capabilities-v2.controller.ts`, `intake-capabilities-v2.view.ts`; register in `src/v2/v2.module.ts`
- Modify (frontend, same task): create `src/api/v2/queries/intake-capabilities.ts` (`useIntakeCapabilities`), `src/api/v2/types/intake-capabilities.ts`; `src/features/integration-console/connections/source-type-picker.tsx` (PI hidden when off), `console/console-tabs.ts` (Mappings tab hidden when off); tests in `integration-console-flows.test.tsx`
- Modify: every int spec that drives PI, external reports, attribute mappings or a legacy MQTT kind — first line `process.env.LEGACY_INTAKE_ENABLED = 'true';` (list: `grep -ln "pi_web_api\|external-production-reports\|attribute-mappings\|kind: 'feeds'\|_json'" test/integration`)
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces: `legacyIntakeEnabled(): boolean` (= `appConfig().LEGACY_INTAKE_ENABLED`); `legacyIntakeModules(): Array<Type<unknown>>` (`[IntegrationModule, PISyncJobModule]` when on, else `[]`); `class LegacyIntakeGuard implements CanActivate` (off → `NotFoundException({ code: 'LEGACY_INTAKE_OFF', message: 'This intake path is switched off (LEGACY_INTAKE_ENABLED)' })`); `LEGACY_PROFILE_KINDS = ['interval_event_json', 'measurement_json', 'state_json', 'availability', 'feeds']`; `GET /v2/intake/capabilities` → `IntakeCapabilitiesV2View { legacyIntakeEnabled: boolean }` (any plant member, no `@Roles`).

- [ ] **Step 1: Write the failing tests**

```ts
// legacy-intake.spec.ts
it('loads no PI module and refuses legacy kinds when the flag is off', () => {
  expect(legacyIntakeModules()).toEqual([]);
  expect(validatePayloadProfile({ kind: 'feeds', feeds: [] }, [])).toContain('payloadProfile.kind: PROFILE_KIND_SWITCHED_OFF (feeds; LEGACY_INTAKE_ENABLED is off)');
});
// connections-feed.int-spec.ts (flag left off in a new describe)
it('a PI connection is 422 SOURCE_TYPE_SWITCHED_OFF and external reports are 404 LEGACY_INTAKE_OFF', async () => {
  expect((await env.post('connections', piConnectionBody()).expect(422)).body.code).toBe('SOURCE_TYPE_SWITCHED_OFF');
  expect((await env.get('external-production-reports').expect(404)).body.code).toBe('LEGACY_INTAKE_OFF');
  expect((await env.get('intake/capabilities').expect(200)).body).toMatchObject({ legacyIntakeEnabled: false });
});
```

Frontend: the source-type picker offers only MQTT and the console shows no Mappings tab when `GET /v2/intake/capabilities` answers `{ legacyIntakeEnabled: false }`.

- [ ] **Step 2: Run** `npx jest src/intake/legacy-intake.spec.ts` and `npm run test:int -- test/integration/connections-feed.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement** config key, helpers, guard, module wiring, validation, host parking, capabilities route, frontend.
- [ ] **Step 4: Run** → PASS; the legacy int specs (with the flag line) → green; the app boots with the flag off: `cross-env PORT=4014 npm run start` reaches "Nest application successfully started" (stop it); `npm run test:int -- test/integration/api-contract.int-spec.ts` → green (update `test/integration/support/route-allowlists.ts` only for routes that disappear); `npx vitest run src/features/integration-console` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** `git commit -m "feat(foundation/p3): PI, external reports, attribute mappings and legacy MQTT kinds behind LEGACY_INTAKE_ENABLED (3.2) — contract change"`.

The MQTT wizard cannot save a legacy kind from here until Task 3.10; expected inside the lane.

### Task 3.3a: Contract schemas, message-type registry and gateway decoder

**Files:**
- Create: `contracts/mqtt/1.0/{common,pla_declared,downtime_stop,measurement,gateway_status}.schema.json` (the five JSON blocks of 06 §2.4 / §3, verbatim)
- Create: `server/pro-act-backend/src/intake/adapters/mqtt/gateway/contract/gateway-schemas.ts` (checked TS copies), `contract/gateway-validator.ts`, `contract/contract-parity.spec.ts`
- Create: `.../gateway/message-types/message-type.ts`, `pla-declared.ts`, `downtime-stop.ts`, `measurement.ts`, `gateway-status.ts`, `registry.ts`
- Create: `.../gateway/gateway-topic.ts`, `gateway-ids.ts`, `gateway-profile.ts`, `gateway.decoder.ts`, `gateway.decoder.spec.ts`
- Create: the shared fixtures (section above)
- Modify: `src/intake/adapters/mqtt/payload-profile.ts` (kind `gateway`, delegates to `validateGatewayProfile`), `mqtt-config.ts` (gateway: `topics` default `[<topicPrefix>/#]`, `qos` 1, `cleanStart` false, `maxMessageBytes` 65 536), `decode-result.ts` (`DecodeConnection.plantTimeZone: string`), `profiles/index.ts` (`gateway: gatewayDecoder`), `host/mqtt-subscription.ts` + `src/v2/intake/mqtt-preview-v2.service.ts` + `mqtt-decode.example.ts` (load `tenants.timezone` into `plantTimeZone`; missing → subscription `connectionError 'plant time zone missing'`)
- Modify: `src/intake/envelope/canonical-envelope.ts`, `canonical-event-values.schema.ts`, `contracts/canonical-event.schema.json` (`values.samples`, measurement requires `sample` or `samples`); `canonical-event.schema.spec.ts` stays green
- Modify: `src/signals/measurement.handler.ts`, `intake/adapters/mqtt/handlers/mqtt-interval-event.handler.ts`, `mqtt-state.handler.ts` (`supports` false when `sourceControls.mqtt.messageType` is set; measurement handler also requires `values.sample`)
- Modify: `src/v2/intake/mqtt-preview-v2.service.ts` (gateway facts), `intake-capabilities-v2.view.ts`; `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces:
  - `type GatewayMessageTypeName = 'pla_declared' | 'downtime_stop' | 'measurement' | 'gateway_status'`
  - `interface GatewayMessageType<T> { name: GatewayMessageTypeName; topicSuffix: 'pla' | 'downtime' | 'measurement' | 'status'; unitLevel: boolean; retained: boolean; schemaId: string; parse(json: Record<string, unknown>): T; envelopeParts(message: T, context: GatewayEnvelopeContext): EnvelopeParts }` (`EnvelopeParts` from `envelope-base.ts`; `GatewayEnvelopeContext { topic: string; receivedAt: Date; contentHash: string }`)
  - typed messages `PlaDeclaredMessage`, `DowntimeStopMessage`, `MeasurementMessage`, `GatewayStatusMessage` (camelCase fields of the schemas; quantities `{ value: number; uom: string }`)
  - `interface EnvelopeSample { signalRef: string; observedAt: string; value: number | string | null; unit: string | null; quality: EnvelopeQuality; systemState?: string }` in `canonical-envelope.ts`; `EnvelopeValues.samples?: EnvelopeSample[]` (schema `maxItems` 500)
  - `GATEWAY_MESSAGE_TYPES: Readonly<Record<GatewayMessageTypeName, GatewayMessageType<unknown>>>`; `gatewayTypeOfTopic(topic: string, prefix: string): { type: GatewayMessageTypeName; unitCode: string | null } | string` (string = problem)
  - `validateGatewayPayload(type: GatewayMessageTypeName, json: unknown): MessageViolation[]` (ajv 2020 with `addSchema(COMMON)`, options as `mqtt-message-validator.ts`; `path` = `instancePath` + `/<additionalProperty>` or `/<missingProperty>` when ajv names one)
  - `gatewayContentHash(json: Record<string, unknown>): string` (= `payloadHash` of the object without `published_at`); `gatewayMessageId(type, eventId: string, revision: number | string, contentHash: string): string` = `` `${prefix}:${eventId}:${revision}:${contentHash.slice(7, 39)}` `` with prefix `pla` / `downtime` / `measurement`; status id `status:<gateway_id>:<boot_id>:<published_at>:<hash32>`
  - `gatewayDecoder: ProfileDecoder` (kind `gateway`); stage order: allowed topic / size / JSON (`parsePacket`) → `schema_version` "1.0" (`UNSUPPORTED_VERSION`) → topic type (`TOPIC_SHAPE`) → payload `message_type` / `unit_code` agree with the topic (`TOPIC_SHAPE`) → schema (`SCHEMA_INVALID`, detail = `describeViolations`) → `event_id` starts with `eventIdPrefix` (`IDENTITY_MISMATCH`) → envelope. Time and semantic stages are added in 3.5.
  - Envelopes: `pla_declared` / `downtime_stop` → `kind 'interval_event'`, `operation 'observe'` (CANCELLED handled by the handler), `sourceObjectId 'pla:<event_id>'` / `'downtime:<event_id>'`, `sourceRevision String(event_revision)`, `observedAt = published_at`, `startTime/endTime` from the window / stop (`end_time` absent → `null`), `values { templateName: <type> }`; `measurement` → `kind 'measurement'`, `sourceObjectId 'measurement:<event_id>'`, revision `'1'`, `values.samples[] { signalRef: point, observedAt: timestamp, value, unit: uom, quality, systemState? }` with quality `good:false → bad`, `questionable → uncertain`, else `good`, flags `substituted` / `annotated`; `gateway_status` → `kind 'state'`, `sourceObjectId 'status:<gateway_id>'`, `values.state { stateRef: 'status:<gateway_id>', value: state }`, revision = `String(Date.parse(published_at))`, or the receive time in ms for `OFFLINE`. Every envelope: `sourceControls.mqtt.{ messageType, eventId | gatewayId, unitCode, publishedAt, contentHash }`; handlers read the typed message with `GATEWAY_MESSAGE_TYPES[type].parse(envelope.provenance.rawPayload)`.
  - `GatewayProfile { kind: 'gateway'; schemaVersion: '1.0'; topicPrefix: string; eventIdPrefix: string; monitoring: { plaUnits: string[]; plaDueMinutes: number; confirmDueMinutes: number } }`; `validateGatewayProfile(profile: unknown): string[]` (`topicPrefix ^proact/[a-z0-9_-]+/[a-z0-9_-]+$`; `eventIdPrefix ^[A-Z0-9]+(-[A-Z0-9]+)*-$`; `plaUnits` ≤ 20 codes; `plaDueMinutes` 1–1440 default 30; `confirmDueMinutes` 1–10080 default 120)
  - Capabilities: `GatewayMessageTypeV2View { messageType; topic: string /* '<prefix>/pla' or '<prefix>/measurement/{unit_code}' */; retained: boolean; schemaId: string }`.

- [ ] **Step 1: Write the failing tests**

```ts
// contract-parity.spec.ts
it('schemas and samples equal the 06 contract document', () => {
  const doc = jsonBlocks(readFileSync(DOC_06, 'utf8'));          // fenced ```json blocks in order
  expect(doc.schemas.map((s) => s.$id.split('/').pop())).toEqual(['common.schema.json', 'pla_declared.schema.json', 'downtime_stop.schema.json', 'measurement.schema.json', 'gateway_status.schema.json']);
  doc.schemas.forEach((schema) => expect(readContract(schema.$id)).toEqual(schema));
  doc.samples.forEach((sample, i) => expect(contractSample(i + 1)).toEqual(sample));
  expect(GATEWAY_SCHEMAS.pla_declared).toEqual(readContract('pla_declared.schema.json'));
});
// gateway.decoder.spec.ts
const ok = (topic: string, n: number, receivedAt: string) => decoded(gatewayDecoder.decode(gatewayPacket(topic, contractSample(n), receivedAt)));
it('sample 1 → one interval envelope for the Day shift of 3 Nov (02:30Z–14:30Z)', () => {
  const e = ok(TOPIC.pla, 1, '2026-11-03T14:42:11Z');
  expect(e).toMatchObject({ kind: 'interval_event', sourceObjectId: 'pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY', sourceRevision: '1',
    startTime: '2026-11-03T02:30:00.000Z', endTime: '2026-11-03T14:30:00.000Z', sourceControls: { mqtt: { messageType: 'pla_declared', unitCode: 'Extruder1' } } });
  expect(e.messageId).toMatch(/^pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY:1:[0-9a-f]{32}$/);
});
it('sample 2 is the whole day 4 Nov, 02:30Z → 02:30Z, planned 672 t', () => {
  const e = ok(TOPIC.pla, 2, '2026-11-05T03:20:01Z');
  expect([e.startTime, e.endTime]).toEqual(['2026-11-04T02:30:00.000Z', '2026-11-05T02:30:00.000Z']);
  expect((e.provenance.rawPayload as { planned: { value: number } }).planned.value).toBe(HDPE_PLANNED_PER_DAY_T);
});
it('published_at is not content: sample 1 restamped keeps its message id; sample 3 (rev 2) gets another', () => {
  const a = ok(TOPIC.pla, 1, '2026-11-03T14:42:11Z');
  const b = decoded(gatewayDecoder.decode(gatewayPacket(TOPIC.pla, withPublishedAt(contractSample(1), new Date('2026-11-03T15:00:00Z')), '2026-11-03T15:00:01Z')));
  expect(b.messageId).toBe(a.messageId);
  expect(ok(TOPIC.pla, 3, '2026-11-04T07:15:01Z').messageId).toMatch(/^pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY:2:/);
});
it('sample 4 opens a stop, sample 9 keeps a PI system state as a bad null sample', () => {
  expect(ok(TOPIC.downtime, 4, '2026-11-03T12:05:22Z')).toMatchObject({ startTime: '2026-11-03T12:05:03.000Z', endTime: null });
  const batch = ok(TOPIC.measurement('DRY1'), 9, '2026-11-04T08:13:02Z').values?.samples ?? [];
  expect(batch[0]).toMatchObject({ signalRef: 'MRN.HDPE.DRY1.FI3001.PV', value: null, systemState: 'I/O Timeout', quality: { status: 'bad' } });
  expect(batch[1]).toMatchObject({ value: 96211.4, quality: { status: 'uncertain', sourceFlags: ['substituted'] } });
});
it('status: heartbeat revision is published_at, a Last Will takes the receive time', () => {
  expect(ok(TOPIC.status, 10, '2026-11-03T12:06:01Z').sourceRevision).toBe(String(Date.parse('2026-11-03T12:06:00Z')));
  expect(ok(TOPIC.status, 11, '2026-11-03T12:10:00Z').sourceRevision).toBe(String(Date.parse('2026-11-03T12:10:00Z')));
});
it.each([
  ['proact/marun/hdpe/alarm', 1, {}, 'TOPIC_SHAPE', 'alarm'],
  [TOPIC.downtime, 1, {}, 'TOPIC_SHAPE', 'pla_declared'],
  [TOPIC.measurement('DRY1'), 8, {}, 'TOPIC_SHAPE', 'unit_code'],
  [TOPIC.pla, 1, { schema_version: '1.1' }, 'UNSUPPORTED_VERSION', '1.1'],
  [TOPIC.pla, 1, { plant: 'MARUN' }, 'SCHEMA_INVALID', '/plant'],
  [TOPIC.pla, 1, { period_end: '2026-11-03T14:29:59Z' }, 'SCHEMA_INVALID', '/period_end'],
  [TOPIC.downtime, 4, { start_time: '2026-11-03T12:05:03' }, 'SCHEMA_INVALID', '/start_time'],
  [TOPIC.downtime, 4, { start_time: '2026-11-03T15:35:03+0330' }, 'SCHEMA_INVALID', '/start_time'],
  [TOPIC.downtime, 4, { end_time: '2026-11-03T12:30:03Z' }, 'SCHEMA_INVALID', '/end_time'],   // OPEN with an end
  [TOPIC.pla, 1, { event_id: 'ABC-HDPE-EXT1-PLA-20261103-SHIFT-DAY' }, 'IDENTITY_MISMATCH', 'MRN-HDPE-'],
])('%s sample %d %j → %s naming %s', (topic, n, change, code, named) => {
  const failure = gatewayDecoder.decode(gatewayPacket(topic, { ...contractSample(n), ...change }, '2026-11-04T08:13:02Z'));
  expect(failure).toMatchObject({ ok: false, code });
  expect((failure as DecodeFailure).detail).toContain(named);
});
it('a 65 537-byte payload is TOO_LARGE', () => { /* pad description of sample 4 */ });
```

- [ ] **Step 2: Run** `npx jest src/intake/adapters/mqtt/gateway` → FAIL.
- [ ] **Step 3: Implement** contracts, registry, validator, topic, ids, profile, decoder, canonical `values.samples`, `plantTimeZone`, the three `supports` changes, preview gateway facts, capabilities `gateway` block.
- [ ] **Step 4: Run** `npx jest src/intake src/signals` → green; `npm run test:int -- test/integration/intake-core.int-spec.ts test/integration/mqtt-state-signal.int-spec.ts` → green.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** `git commit -m "feat(foundation/p3): MQTT contract 1.0 registry and gateway decoder (3.3a) — contract change"`.

### Task 3.3b: Gateway event handlers (`pla_declared`, `downtime_stop`)

**Files:**
- Create: `src/database/migrations/1795000000000-ProductionEventSourceIdentity.ts`
- Modify: `src/production-event/production-event.entity.ts` (`sourceConnectionId: string | null`, `sourceEventRevision: number | null`, `sourceContentHash: string | null`)
- Create: `src/intake/events/event-revision-guard.ts` + `.spec.ts`
- Modify: `src/intake/events/event-ingest.service.ts` (`findSourceEvent`, `markSourceIdentity`, `retractEvent`)
- Create: `src/intake/adapters/mqtt/gateway/handlers/gateway-message.ts`, `pla-declared.handler.ts`, `downtime-stop.handler.ts`, `pla-figures.ts` + `pla-figures.spec.ts`; register both handlers in `mqtt-adapter.module.ts`
- Modify: `src/production-event/revisions/event-facts.ts` (`SOURCE_ATTRIBUTE_FACTS` + `productionDate`, `shiftName`, `cadence`, `productCode`, `reasonSplit`, `piSource`; the last two in `STRUCTURED_FIELDS`)
- Modify: `src/domain/events/declared-figures.ts` (`DECLARED_CONFIRMED_STATUSES = ['CONFIRMED', 'CORRECTED']`; `weigherFault: boolean | null`, `qualityNote: string | null` parsed tolerantly), `src/domain/reconciliation/declared-confirmation.ts` (I18), `src/production-event/production-loss.ts` (negative shortfall only with `quantity` 0, P3-7)
- Create: `test/integration/support/gateway-world.ts`, `test/integration/mqtt-gateway-events.int-spec.ts`

**Interfaces:**
- Consumes: `EventIngestService.storeEvent` (3.1); decoder envelopes and `GATEWAY_MESSAGE_TYPES[..].parse` (3.3a).
- Produces:
  - Migration `ProductionEventSourceIdentity1795000000000` up: `ADD COLUMN "source_connection_id" uuid NULL REFERENCES "integration_connections"("id") ON DELETE SET NULL` (FK `FK_production_events_source_connection`), `"source_event_revision" integer NULL CHECK ("source_event_revision" >= 1)` (`CHK_production_events_source_event_revision`), `"source_content_hash" text NULL`; index `IDX_production_events_source_identity ("tenant_id", "source_connection_id", "event_id") WHERE "source_connection_id" IS NOT NULL`; backfill `UPDATE production_events e SET source_connection_id = so.connection_id FROM source_objects so WHERE so.canonical_event_id = e.id AND e.source_connection_id IS NULL`. Down: drop index, constraints, columns.
  - `interface SourceEventRef { id: string; sourceEventRevision: number | null; sourceContentHash: string | null }`; `EventIngestService.findSourceEvent(context: SourceEventContext, eventId: string): Promise<SourceEventRef | null>` (MQTT with `connectionId` → by `(tenant_id, source_connection_id, event_id)`; otherwise tenant-wide as today; oldest `created_at` first); `markSourceIdentity(eventId: string, identity: { connectionId: string; revision: number; contentHash: string }): Promise<void>`; `retractEvent(eventId: string, reason: string, sourceRevision: string): Promise<void>` (`EventRevisionService.retract` with `CONNECTOR_ACTOR`).
  - `decideEventRevision(stored: SourceEventRef | null, incoming: { revision: number; contentHash: string }): 'create' | 'apply' | 'duplicate' | 'out_of_order' | 'conflict'` (null → create; stored revision null → apply; higher → apply; lower → out_of_order; equal → duplicate when hashes equal, else conflict).
  - `plaDeclaredFigures(message: PlaDeclaredMessage): DeclaredFigures` (planned / actual / shortfall values signed, `uom` = shortfall uom, `measurementQuality` = flag, `weigherFault`, `qualityNote`, `sourceStatus` = status, `plan` null, `piSource { actualTag: points[0] ?? null, eventFrameId }`).
  - `GatewayWorld extends AccountingWorld` (`extraModules` `[MqttAdapterModule]`; tenant A zone `Asia/Tehran`; unit A1 code `Extruder1`, A2 `POLY1`, asset A1 `EXT1-GP`, reason R1 `MECH-VIBRATION` plus copies `SPEED-LOSS`, `FEED-STARVED`, `PROC-SCREEN`, product p1 `HD5502`, Extruder1 profile uom `t`; MQTT connection A and a copy B with `HDPE_GATEWAY_PROFILE`): `deliver(topic, payload, opts?: { receivedAt?: string; connectionId?: string; retained?: boolean }): Promise<{ accepted: AcceptResult; outcome: InboxOutcome<NormalizationResult> | null }>` (decode → `accept` + inline `normalize`; a decode failure → `quarantineDelivery(rejectedDeliveryOf(…))`, `outcome` null; `receivedAt` defaults to now); `fresh(n, change?)`; `events(eventId)` (rows ordered by `created_at`); `latestSourceFacts(eventRowId)`; `openExceptions(code)`; `rawOutcomes(sourceObjectId)`; `samples(point)`; `pointIssues()`; `gatewayStatus(gatewayId)`; `alerts(keyPrefix)`; `replayException(id)`; `partitionExists(name)`; fields `connection`, `connectionB`, `extruder1`, `poly1`. Later tasks add to it.
  - `PlaDeclaredHandler` (`name 'gateway-pla-declared'`) and `DowntimeStopHandler` (`'gateway-downtime-stop'`), both `supports` = mqtt + `messageType` match. Flow: unit by `units.code` (case-insensitive; 3.4 adds aliases) — unknown → quarantine `unknown_unit` `{ field: 'unit_code', delivered }`; `decideEventRevision` → `out_of_order` / `duplicate` applied with outcome of that name (no change), `conflict` → quarantine `order_conflict`; `CANCELLED` → `retractEvent`; else `storeEvent` then `markSourceIdentity`. PLA dto: `eventType 'ProductionLoss'`, `classification { physicalType: 'production_loss' }`, `quantity max(shortfall, 0)`, `quantityUom`, `declaredFigures`, description `'Production loss declared by the plant (gateway)'`. Downtime dto: `eventType 'ProductionLoss'`, on create `classification { physicalType: 'downtime', scheduleClass: schedule_class ?? 'unknown', oeeComponent: 'availability', impactMode: impact === 'partial' ? 'fractional' : 'full_stop' }`, `impactFraction` = `capacity_loss_fraction`, `assetId` from `equipment_code` under the unit (`assets.code`, case-insensitive), facts `reason` = `reason_code` (resolved by `MasterDataCodeResolverService` at `start_time`), `description`; a resolved reason's defaults win over `schedule_class` (existing `withCodeDefaults`).

- [ ] **Step 1: Write the failing tests**

```ts
// event-revision-guard.spec.ts
it.each([
  [null, 1, 'h1', 'create'], [{ rev: 2, hash: 'h2' }, 3, 'h3', 'apply'], [{ rev: 3, hash: 'h3' }, 2, 'h2', 'out_of_order'],
  [{ rev: 2, hash: 'h2' }, 2, 'h2', 'duplicate'], [{ rev: 2, hash: 'h2' }, 2, 'hX', 'conflict'],
])('%j ← rev %d → %s', (stored, revision, contentHash, expected) => {
  const ref = stored && { id: 'e', sourceEventRevision: stored.rev, sourceContentHash: stored.hash };
  expect(decideEventRevision(ref, { revision, contentHash })).toBe(expected);
});
// declared-confirmation.spec.ts (I18)
it('CORRECTED counts as confirmed; DETECTED and REPORTED do not', () => {
  expect(['CONFIRMED', 'CORRECTED', 'DETECTED', 'REPORTED'].map((s) => isDeclaredConfirmed('connector', s))).toEqual([true, true, false, false]);
});
// mqtt-gateway-events.int-spec.ts (GatewayWorld: Extruder1, POLY1, EXT1-GP, MECH-VIBRATION, HD5502, tenant zone Asia/Tehran)
it('sample 1 becomes one declared loss of 14.6 t on Extruder1 for the Day shift', async () => {
  await env.deliver(TOPIC.pla, env.fresh(1));
  const [e] = await env.events('pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY');
  expect(e).toMatchObject({ unit_id: env.extruder1, physical_type: 'production_loss', quantity: 14.6, quantity_uom: 't', source_event_revision: 1,
    start_time: new Date('2026-11-03T02:30:00Z'), end_time: new Date('2026-11-03T14:30:00Z'),
    declared_figures: expect.objectContaining({ planned: 336, actual: 321.4, shortfall: 14.6, sourceStatus: 'DETECTED', measurementQuality: 'GOOD' }) });
  expect(await env.latestSourceFacts(e.id)).toMatchObject({ productionDate: '2026-11-03', shiftName: 'Day', cadence: 'shift', productCode: 'HD5502' });
});
it('sample 3 revises it to 12.8 t CONFIRMED (revision 2)', async () => { /* quantity 12.8, sourceStatus CONFIRMED, source_event_revision 2 */ });
it('sample 2 is a 672 t day plan with the weigher fault kept', async () => { /* window 2026-11-04T02:30Z–2026-11-05T02:30Z, quantity 54, measurementQuality SUBSTITUTED, weigherFault true, facts cadence 'day', shiftName null */ });
it('a CANCELLED revision retracts the event; a negative shortfall is stored as quantity 0', async () => {
  await env.deliver(TOPIC.pla, env.fresh(1, { event_revision: 4, status: 'CANCELLED' }));
  expect((await env.events('pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY'))[0].retracted_at).not.toBeNull();
  await env.deliver(TOPIC.pla, env.fresh(1, { event_id: 'MRN-HDPE-EXT1-PLA-20261105-SHIFT-DAY', production_date: '2026-11-05',
    period_start: '2026-11-05T02:30:00Z', period_end: '2026-11-05T14:30:00Z', actual_good: { value: 340, uom: 't' }, shortfall: { value: -4, uom: 't' }, reasons: undefined }));
  expect((await env.events('pla:MRN-HDPE-EXT1-PLA-20261105-SHIFT-DAY'))[0]).toMatchObject({ quantity: 0, declared_figures: expect.objectContaining({ shortfall: -4 }) });
});
it('samples 4 and 7: an open coded stop on EXT1-GP and an open uncoded stop on POLY1', async () => {
  /* event downtime:MRN-HDPE-EXT1-DT-20261103T1205Z: physical_type downtime, asset EXT1-GP, reason MECH-VIBRATION, impact_mode full_stop, end_time null;
     event downtime:MRN-HDPE-POLY1-DT-20261104T0550Z: unit POLY1, asset null, reason null, coding_state uncoded */
});
it('an unknown unit code is quarantined unknown_unit and creates nothing', async () => { /* unit_code 'EXT9' on topic + payload → open exception unknown_unit, 0 events */ });
```

`env.fresh(n, change?)` = `withPublishedAt({ ...contractSample(n), ...change }, new Date())`, so the 30-day `published_at` rule of 3.5 never trips these specs.

- [ ] **Step 2: Run** `npx jest src/intake/events src/domain/reconciliation src/intake/adapters/mqtt/gateway` and `npm run test:int -- test/integration/mqtt-gateway-events.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement** migration + entity, guard, service methods, facts, figures, I18, production-loss rule, handlers, world.
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/migrations.int-spec.ts test/integration/declared-accounting.int-spec.ts test/integration/declared-reconciliation.int-spec.ts` → green; `npx jest src/production-event src/domain/events src/domain/accounting` → green.
- [ ] **Step 5: Commit** `git commit -m "feat(foundation/p3): gateway PLA and downtime handlers, connection-scoped source identity, CORRECTED confirms (3.3b, I18)"`.

### Task 3.3c: Measurement batches and gateway status

**Files:**
- Create: `src/database/migrations/1795000100000-GatewayStatusAndPointIssues.ts`; entities `src/intake/adapters/mqtt/gateway/entities/gateway-status.entity.ts`, `gateway-point-issue.entity.ts` (register in `intake.module.ts` `forFeature`)
- Create: `.../gateway/handlers/measurement-batch.handler.ts`, `sample-rows.ts` + `sample-rows.spec.ts`, `gateway-status.handler.ts`; register in `mqtt-adapter.module.ts` (imports `SignalsModule`)
- Modify: `src/signals/sample-store.ts` (`insertSamples(manager: EntityManager, rows: NewSample[]): Promise<number>`, one `INSERT … SELECT FROM unnest(…) ON CONFLICT DO NOTHING`, returns rows inserted)
- Create: `test/integration/mqtt-gateway-status.int-spec.ts`, `test/integration/mqtt-gateway-measurement.int-spec.ts`

**Interfaces:**
- Produces:
  - `gateway_status` (`TenantScopedEntity` + `connection_id uuid NOT NULL`, `gateway_id varchar(64)`, `boot_id varchar(64)`, `state varchar(8) CHECK IN ('ONLINE','OFFLINE')`, `published_at timestamptz`, `received_at timestamptz`, `heartbeat_interval_s int CHECK 10–300`, `pi_connected boolean NULL`, `buffered_messages int NULL`, `offline_since timestamptz NULL`; `UQ_gateway_status_connection_gateway (connection_id, gateway_id)`; index `IDX_gateway_status_tenant_connection (tenant_id, connection_id)`; RLS).
  - `gateway_point_issues` (`connection_id`, `point varchar(128)`, `unit_code varchar(64)`, `issue varchar(16) CHECK IN ('unmapped','uom_mismatch')`, `delivered_uom varchar(16) NULL`, `first_seen`, `last_seen`, `samples bigint DEFAULT 0`; `UQ_gateway_point_issues (connection_id, point, issue)`; RLS). Down drops both tables.
  - `sampleRowOf(sample: EnvelopeSample, signal: Signal | null, context: { receivedAt: Date; staleDays: number }): { row: NewSample | null; issue: 'unmapped' | 'uom_mismatch' | null }` — no signal → `unmapped`; numeric with `unit` ≠ `signal.canonicalUom` (case-insensitive) → `uom_mismatch` (row still stored with `quality 'bad'` and flag `'uom_mismatch'`, never converted); `systemState` → `state_name = systemState`, `quality 'bad'`, flag `'system_state'`; text value on a state signal → `state_name`; older than `staleDays` → flag `'stale'`; `source_revision` = first 16 hex of the sample's content hash.
  - `MeasurementBatchHandler` (`'gateway-measurement'`): unit code must resolve (else `unknown_unit`); one query for every point's signal version at its timestamp (`connection_id`, `source_key = ANY($points)`); `insertSamples`; upsert `gateway_point_issues`; outcome `'samples_stored'`, detail `{ stored, unchanged, unmapped, uomMismatch }`.
  - `GatewayStatusHandler` (`'gateway-status'`): upsert by `(connection_id, gateway_id)`; `ONLINE` → state, boot, `published_at`, `received_at = envelope.receivedAt` (the packet's receive time, not the raw commit time), interval, `pi_connected`, `buffered_messages`, `offline_since NULL`; `OFFLINE` → `state 'OFFLINE'`, `offline_since = envelope.receivedAt`; never touches events. `sampleRowOf` also measures staleness from `envelope.receivedAt`.

- [ ] **Step 1: Write the failing tests**

```ts
// mqtt-gateway-measurement.int-spec.ts (signals: FQ1001.TOT counter 't', YS1001.ST state, created with POST /v2/signals on the gateway connection)
it('sample 8 stores the bound totaliser and run-state samples and lists the unbound rate point', async () => {
  const { outcome } = await env.deliver(TOPIC.measurement('Extruder1'), env.fresh(8));
  expect(outcome?.status === 'processed' && outcome.result).toMatchObject({ status: 'applied', detail: { stored: 3, unmapped: 2 } });
  expect((await env.samples('MRN.HDPE.EXT1.FQ1001.TOT')).map((s) => [s.observed_at.toISOString(), Number(s.value), s.quality])).toEqual([
    ['2026-11-03T12:05:00.000Z', 182734.62, 'good'], ['2026-11-03T12:06:00.000Z', 182734.65, 'good']]);
  expect((await env.samples('MRN.HDPE.EXT1.YS1001.ST'))[0]).toMatchObject({ state_name: 'STOP' });
  expect((await env.pointIssues()).map((p) => [p.point, p.issue, Number(p.samples)])).toEqual([['MRN.HDPE.EXT1.FI1001.PV', 'unmapped', 2]]);
});
it('the same batch again stores nothing; an edited value for the same point and time replaces it', async () => { /* stored 0; then 182734.70 at 12:06:00Z → latest value 182734.70 */ });
// mqtt-gateway-status.int-spec.ts
it('heartbeat then Last Will: online, then offline from the receive time; open stops stay open', async () => {
  await env.deliver(TOPIC.downtime, env.fresh(4));
  await env.deliver(TOPIC.status, contractSample(10), { receivedAt: '2026-11-03T12:06:01Z' });
  await env.deliver(TOPIC.status, contractSample(11), { receivedAt: '2026-11-03T12:10:00Z', retained: true });
  expect(await env.gatewayStatus('mrn-hdpe-pi2mqtt-gw01')).toMatchObject({ state: 'OFFLINE', offline_since: new Date('2026-11-03T12:10:00Z'), boot_id: '20261101T043512Z' });
  expect((await env.events('downtime:MRN-HDPE-EXT1-DT-20261103T1205Z'))[0].end_time).toBeNull();
});
it('a retained Last Will redelivered on our reconnect is a duplicate and keeps offline_since (review focus 4)', async () => {
  const again = await env.deliver(TOPIC.status, contractSample(11), { receivedAt: '2026-11-03T12:20:00Z', retained: true });
  expect(again.accepted.status).toBe('duplicate');
  expect((await env.gatewayStatus('mrn-hdpe-pi2mqtt-gw01')).offline_since).toEqual(new Date('2026-11-03T12:10:00Z'));
});
```

(`env.deliver` with an explicit `receivedAt` passes it to the decoder; status messages are exempt from the 30-day `published_at` rule of 3.5.)

- [ ] **Step 2: Run** `npx jest src/intake/adapters/mqtt/gateway/handlers` and the two int specs → FAIL.
- [ ] **Step 3: Implement** migration, entities, `insertSamples`, `sampleRowOf`, both handlers.
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/migrations.int-spec.ts test/integration/pi-signals.int-spec.ts` → green.
- [ ] **Step 5: Commit** `git commit -m "feat(foundation/p3): measurement batches and gateway status (3.3c)"`.

### Task 3.4: Code mapping and the alias table

**Files:**
- Create: `src/database/migrations/1795000200000-GatewayIngestionErrorCodes.ts` (`ALTER TYPE "public"."ingestion_error_code" ADD VALUE IF NOT EXISTS` × `unknown_equipment`, `unknown_product`, `reason_split_invalid`, `uom_mismatch`; `down` intentionally empty, as `SourceReasonChangedReviewKind`), `1795000300000-MqttCodeAliases.ts`
- Modify: `src/intake/entities/ingestion-exception.entity.ts` (four codes)
- Create: `.../gateway/codes/code-alias.entity.ts`, `code-aliases.service.ts`, `alias-map.ts` + `alias-map.spec.ts`, `gateway-code-resolver.service.ts`
- Create: `.../gateway/handlers/reason-split.ts` + `reason-split.spec.ts`
- Modify: `pla-declared.handler.ts`, `downtime-stop.handler.ts`, `measurement-batch.handler.ts` (resolver; linked quarantines; PLA uom vs the unit's production profile `quantity_uom`)
- Modify: `src/intake/normalization/normalization-handler.ts` (`quarantines?: LinkedQuarantine[]` replaces `quarantine?`), `normalization.service.ts`, `src/intake/exceptions/exception-store.ts` (`resolveOpenExceptions` keeps a list of codes open), legacy callers of `quarantine:`
- Create: `src/v2/intake/code-aliases-v2.controller.ts`, `code-alias-v2.dto.ts`, `code-alias-v2.view.ts`; register in `v2.module.ts`
- Modify (frontend labels): `src/features/ux-kit/labels/integration-labels.ts`, `src/features/integration-console/model/exception-flow.ts` (+ tests)
- Test: `test/integration/mqtt-gateway-codes.int-spec.ts`; `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces:
  - `mqtt_code_aliases` (`TenantScopedEntity` + `connection_id uuid NOT NULL REFERENCES integration_connections ON DELETE CASCADE`, `field varchar(16) CHECK IN ('unit','equipment','reason','shift','product')`, `source_code varchar(64)`, `target_code varchar(64)`; unique index `UQ_mqtt_code_aliases_source (connection_id, field, lower(source_code))`; index `IDX_mqtt_code_aliases_tenant_connection (tenant_id, connection_id)`; RLS). Down drops it.
  - `type CodeField = 'unit' | 'equipment' | 'reason' | 'shift' | 'product'`; `applyAlias(map: AliasMap, field: CodeField, code: string): string` (case-insensitive; no alias → `code`); `CodeAliasesService.aliasesOf(scope: { tenantId: string; connectionId: string }): Promise<AliasMap>` (cache TTL 60 s, key `${tenantId}:${connectionId}`, dropped on every write in this process; the worker sees writes within 60 s), `list(context, connectionId)`, `create(context, connectionId, dto)`, `remove(context, connectionId, aliasId)`.
  - `type CodeLookup = { status: 'resolved'; id: string; code: string } | { status: 'unknown'; delivered: string }`; `GatewayCodeResolver.unit(scope, code)`, `.equipment(scope, unitId, code)`, `.reason(scope, code, at: Date)`, `.product(scope, code)`: `Promise<CodeLookup>`; `.shift(scope, name): Promise<string>` (canonical name; checked against the calendar in 4.7).
  - `reasonWeightsOf(split: readonly ReasonSplitItem[], shortfall: number, resolved: ReadonlyMap<string, string | null>): { kind: 'weights'; weights: ReasonWeight[] } | { kind: 'partial' } | { kind: 'invalid'; reason: string }` — mixed quantity/share, Σ quantity > shortfall or Σ share > 1 → invalid; any code unresolved or Σ below the whole → partial; else weights (8 places, last takes the remainder, `MAX_REASON_WEIGHTS` 10).
  - Handler effects: unknown unit → quarantine `unknown_unit` (bind with a `unit` alias, then replay); unknown equipment → stop on the unit, linked `unknown_equipment`; unknown reason → uncoded, linked `unknown_code`; unknown product → linked `unknown_product` (`productCode` fact keeps the delivered code); `reasons` invalid → linked `reason_split_invalid`, event uncoded; complete split → created coded (`reasonWeights`, `reasonCodeId` = largest weight); PLA uom ≠ the unit's profile `quantity_uom` (case-insensitive) → linked `uom_mismatch`, figures stored unconverted (the declared ledger already holds other units out).
  - Routes (roles `INTEGRATION_WRITERS` for writes, any member for `GET`): `GET /v2/connections/:id/code-aliases` → `{ items: CodeAliasV2View[] }`; `POST` body `CreateCodeAliasV2Dto { field: CodeField; sourceCode: string; targetCode: string }` (both `^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$`) → 201 view; 422 `ALIAS_TARGET_UNKNOWN` when the target is not a unit / asset / reason / product code of the plant (shift not checked); 409 `ALIAS_EXISTS`; `DELETE …/:aliasId` → 204. `CodeAliasV2View { id; field; sourceCode; targetCode; createdAt; createdBy }`.

- [ ] **Step 1: Write the failing tests**

```ts
// alias-map.spec.ts
it('matches aliases ignoring case and passes other codes through', () => {
  const map = aliasMapOf([{ field: 'unit', sourceCode: 'EXT1', targetCode: 'Extruder1' }]);
  expect([applyAlias(map, 'unit', 'ext1'), applyAlias(map, 'unit', 'POLY1'), applyAlias(map, 'reason', 'EXT1')]).toEqual(['Extruder1', 'POLY1', 'EXT1']);
});
// reason-split.spec.ts (contract samples)
it('sample 1: 11.7 t + 2.9 t of 14.6 t → weights 0.80136986 / 0.19863014', () => {
  expect(reasonWeightsOf([q('MECH-VIBRATION', 11.7), q('SPEED-LOSS', 2.9)], 14.6, known)).toEqual({ kind: 'weights',
    weights: [{ reasonCodeId: 'r-mech', weight: '0.80136986' }, { reasonCodeId: 'r-speed', weight: '0.19863014' }] });
});
it('sample 2: shares 0.5 + 0.35 leave 0.15 uncoded → partial (P3-6)', () => {
  expect(reasonWeightsOf([s('FEED-STARVED', 0.5), s('PROC-SCREEN', 0.35)], 54, known)).toEqual({ kind: 'partial' });
});
it('mixed kinds or a sum above the shortfall is invalid', () => {
  expect(reasonWeightsOf([q('MECH-VIBRATION', 11.7), s('SPEED-LOSS', 0.2)], 14.6, known).kind).toBe('invalid');
  expect(reasonWeightsOf([q('MECH-VIBRATION', 15)], 14.6, known).kind).toBe('invalid');
});
// mqtt-gateway-codes.int-spec.ts
it('an unknown reason (PROC-KILL) creates the POLY1 stop uncoded with an open unknown_code item', async () => {
  await env.deliver(TOPIC.downtime, env.fresh(7, { reason_code: 'PROC-KILL' }));
  expect((await env.events('downtime:MRN-HDPE-POLY1-DT-20261104T0550Z'))[0]).toMatchObject({ reason_code_id: null, coding_state: 'uncoded' });
  expect(await env.openExceptions('unknown_code')).toEqual([expect.objectContaining({ detail: expect.objectContaining({ delivered: 'PROC-KILL' }) })]);
});
it('an unknown equipment keeps the stop on the unit with an open unknown_equipment item', async () => {
  /* sample 4 with equipment_code 'EXT1-XX' → event on Extruder1, asset_id null; open unknown_equipment, detail.delivered 'EXT1-XX' */
});
it('unit EXT1 is quarantined unknown_unit; after alias EXT1 → Extruder1 a replay creates the stop', async () => {
  await env.deliver(TOPIC.downtime, env.fresh(4, { unit_code: 'EXT1' }));
  const [exception] = await env.openExceptions('unknown_unit');
  await env.post(`connections/${env.connection}/code-aliases`, { field: 'unit', sourceCode: 'EXT1', targetCode: 'Extruder1' }).expect(201);
  await env.replayException(exception.id);
  expect((await env.events('downtime:MRN-HDPE-EXT1-DT-20261103T1205Z'))[0].unit_id).toBe(env.extruder1);
});
it('sample 1 is created coded with the split; sample 2 is created uncoded with its split kept as a source fact', async () => {
  /* sample 1 → reason_code_id = MECH-VIBRATION, reason_weights [{ weight '0.80136986' }, { weight '0.19863014' }];
     sample 2 → reason_code_id null, latestSourceFacts.reasonSplit = [{ reasonCode: 'FEED-STARVED', share: 0.5 }, { reasonCode: 'PROC-SCREEN', share: 0.35 }] */
});
it('an alias to a code the plant does not have is 422 ALIAS_TARGET_UNKNOWN', async () => {
  const res = await env.post(`connections/${env.connection}/code-aliases`, { field: 'unit', sourceCode: 'EXT2', targetCode: 'Extruder2' }).expect(422);
  expect(res.body.code).toBe('ALIAS_TARGET_UNKNOWN');
});
```

- [ ] **Step 2: Run** `npx jest src/intake/adapters/mqtt/gateway src/intake/normalization` and `npm run test:int -- test/integration/mqtt-gateway-codes.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement** migrations, entity, alias map and service, resolver, split, handler changes, linked-quarantine list, routes, labels.
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/migrations.int-spec.ts test/integration/mqtt-feeds.int-spec.ts test/integration/intake-replay.int-spec.ts` → green; `npx vitest run src/features/integration-console src/features/ux-kit/labels` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** `git commit -m "feat(foundation/p3): gateway code mapping, one alias table, unknown codes uncoded with review (3.4) — contract change"`.

### Task 3.5: Ingestion correctness (I01, I02, I03, I09, I11, R3, R4)

**Files:**
- Modify: `src/intake/source-object-ordering.ts` (revision first), `source-object-ordering.spec.ts`; `src/intake/intake.service.ts` (`recordConflict` reason text)
- Create: `.../gateway/gateway-time-rules.ts` + `.spec.ts`, `.../gateway/gateway-semantics.ts` + `.spec.ts`; Modify `gateway.decoder.ts` (two stages after the prefix stage)
- Modify: `src/config/schema/mqtt.config.ts` (`MQTT_MAX_PUBLISHED_AGE_DAYS=30`, `MQTT_SAMPLE_STALE_DAYS=7`), `src/config/schema/intake.config.ts` (`NORMALIZATION_RETRY_ATTEMPTS=3`), `.env.example`, `docker-compose.yml`
- Create: `src/intake/normalization/transient-error.ts` + `.spec.ts`; Modify `normalization.service.ts` (`run` retries), `normalization.service.spec.ts` (create or extend)
- Test: `test/integration/mqtt-gateway-ordering.int-spec.ts`

**Interfaces:**
- Produces:
  - `decideOrdering(stored, incoming)`: both revisions match `^\d+$` → higher `revision`, lower `stale`, equal → same hash `duplicate_content`, else `conflict`; otherwise today's time-first rule (PI end-time revisions, legacy kinds). Conflict detail reason: `'Same source revision <n> with different content; the stored version was kept'`.
  - `interface GatewayTimeRules { maxFutureSkewSeconds: number; maxPublishedAgeDays: number; maxPastDays: number; sampleStaleDays: number }`; `gatewayTimeRulesOf(config: AppConfig): GatewayTimeRules`; `checkGatewayTimes(type: GatewayMessageTypeName, message: Record<string, unknown>, receivedAt: Date, rules: GatewayTimeRules): { ok: true } | { ok: false; code: 'FUTURE_TIMESTAMP' | 'STALE_TIMESTAMP'; path: string; detail: string }` — every instant > receive + skew → future; `published_at` older than `maxPublishedAgeDays` (not `gateway_status`) → stale; `period_start`, `start_time`, sample `timestamp` older than `maxPastDays` → stale (P3-4). Sample staleness (`sampleStaleDays`) is a flag set by `sampleRowOf` (3.3c), never a rejection.
  - `checkGatewaySemantics(type, message, plantTimeZone: string): { path: string; detail: string } | null` → `SCHEMA_INVALID`: a date or instant that does not exist (`2026-11-31`); end ≤ start (`/period_end`, `/end_time`); `|production_date − plant-local date of the start| > 1` day (luxon, `plantTimeZone`); `planned` or `actual_good` negative; `planned` / `actual_good` / `shortfall` uom differ; PLA `period_end` after `published_at`.
  - `isTransientError(error: unknown): boolean` (pg codes `40001`, `40P01`, `55P03`, `57014`, `53300`, `57P01`, `08000`, `08003`, `08006`; Node codes `ECONNRESET`, `ECONNREFUSED`, `ETIMEDOUT`; message `/Connection terminated/`); `NormalizationService.run`: transient → retry after `backoffSeconds(attempt, 0.25, 4)` up to `NORMALIZATION_RETRY_ATTEMPTS` attempts, then quarantine `processing_failed` with `detail { attempts, transient: true }`; non-transient → quarantine at once (`attempts: 1`). A thrown connection loss outside the handler still propagates to the outbox relay retry.

- [ ] **Step 1: Write the failing tests**

```ts
// source-object-ordering.spec.ts (add rows)
['higher revision, older observation (I02)', version('a', 5, '3'), version('b', 0, '4'), 'revision'],
['lower revision, newer observation', version('a', 0, '3'), version('b', 5, '2'), 'stale'],
['same revision, different content (I01)', version('a', 0, '2'), version('b', 5, '2'), 'conflict'],
['same revision, same content', version('a', 0, '2'), version('a', 5, '2'), 'duplicate_content'],
// gateway-time-rules.spec.ts (sample 1 published 2026-11-03T14:42:10Z)
it('300 s ahead is accepted, 301 s is future_timestamp on /published_at (review focus 5)', () => {
  expect(checkGatewayTimes('pla_declared', contractSample(1), new Date('2026-11-03T14:37:10Z'), RULES)).toEqual({ ok: true });
  expect(checkGatewayTimes('pla_declared', contractSample(1), new Date('2026-11-03T14:37:09Z'), RULES)).toMatchObject({ ok: false, code: 'FUTURE_TIMESTAMP', path: '/published_at' });
});
it('published_at 31 days old is stale for PLA, not for a status message', () => {
  expect(checkGatewayTimes('pla_declared', contractSample(1), new Date('2026-12-04T14:42:11Z'), RULES)).toMatchObject({ code: 'STALE_TIMESTAMP', path: '/published_at' });
  expect(checkGatewayTimes('gateway_status', contractSample(11), new Date('2026-12-04T14:42:11Z'), RULES)).toEqual({ ok: true });
});
it('a stop start 401 days old is stale; a correction of a 40-day-old stop published now is not', () => {
  const now = new Date('2026-12-03T00:00:01Z');
  const late = (start: string) => ({ ...contractSample(6), start_time: start, published_at: '2026-12-03T00:00:00Z' });
  expect(checkGatewayTimes('downtime_stop', late('2025-10-28T12:05:03Z'), now, RULES)).toMatchObject({ code: 'STALE_TIMESTAMP', path: '/start_time' });
  expect(checkGatewayTimes('downtime_stop', late('2026-10-24T12:05:03Z'), now, RULES)).toEqual({ ok: true });
});
// gateway-semantics.spec.ts
it('a Night-shift stop at 00:15 Tehran on 4 Nov keeps production_date 2026-11-03 (review focus 2)', () => {
  expect(checkGatewaySemantics('downtime_stop', { ...contractSample(4), start_time: '2026-11-03T20:45:00Z', production_date: '2026-11-03' }, 'Asia/Tehran')).toBeNull();
});
it.each([
  ['production_date two days off', 'pla_declared', 1, { production_date: '2026-11-05' }, '/production_date'],
  ['a date that does not exist', 'pla_declared', 1, { production_date: '2026-11-31' }, '/production_date'],
  ['end before start', 'downtime_stop', 5, { end_time: '2026-11-03T12:05:03Z' }, '/end_time'],
  ['negative planned', 'pla_declared', 1, { planned: { value: -1, uom: 't' } }, '/planned/value'],
  ['units differ', 'pla_declared', 1, { actual_good: { value: 321.4, uom: 'kg' } }, '/actual_good/uom'],
  ['a forecast window', 'pla_declared', 1, { published_at: '2026-11-03T14:20:00Z' }, '/period_end'],
])('%s → %s', (_l, type, n, change, path) => {
  expect(checkGatewaySemantics(type, { ...contractSample(n), ...change }, 'Asia/Tehran')).toMatchObject({ path });
});
// normalization.service.spec.ts (I11)
it('retries a deadlock twice and applies; quarantines after three transient failures', async () => {
  const flaky = handlerFailing([pgError('40P01'), pgError('40P01')]);
  expect(await run(flaky)).toMatchObject({ status: 'applied' });
  expect(await run(handlerFailing([pgError('40001'), pgError('40001'), pgError('40001')]))).toMatchObject({ status: 'quarantined', errorCode: 'processing_failed', detail: { attempts: 3, transient: true } });
  expect(await run(handlerFailing([new Error('bad mapping')]))).toMatchObject({ status: 'quarantined', detail: { attempts: 1 } });
});
// mqtt-gateway-ordering.int-spec.ts
it('R3: samples 4 → 6 → 5 end the stop at 12:30:03Z (1500 s); the late revision 2 is out of order', async () => {
  for (const n of [4, 6, 5]) await env.deliver(TOPIC.downtime, env.fresh(n));
  const [stop] = await env.events('downtime:MRN-HDPE-EXT1-DT-20261103T1205Z');
  expect([stop.end_time, stop.duration_seconds]).toEqual([new Date('2026-11-03T12:30:03Z'), 1500]);
  expect(await env.rawOutcomes('downtime:MRN-HDPE-EXT1-DT-20261103T1205Z')).toEqual(['accepted', 'revision', 'stale']);
});
it('I01: on a second stop, revision 2 again with end 12:31:03Z is order_conflict and changes nothing', async () => {
  const second = { event_id: 'MRN-HDPE-EXT1-DT-20261103T1205Z-2' };              // stored revision must be 2, not 3
  await env.deliver(TOPIC.downtime, env.fresh(4, second));
  await env.deliver(TOPIC.downtime, env.fresh(5, second));
  await env.deliver(TOPIC.downtime, env.fresh(5, { ...second, end_time: '2026-11-03T12:31:03Z' }));
  expect(await env.openExceptions('order_conflict')).toEqual([expect.objectContaining({ detail: expect.objectContaining({ sourceRevision: '2' }) })]);
  expect((await env.events('downtime:MRN-HDPE-EXT1-DT-20261103T1205Z-2'))[0].end_time).toEqual(new Date('2026-11-03T12:32:03Z'));
});
it('a gateway restart re-sends sample 6 with a new published_at: duplicate (review focus 1)', async () => {
  expect((await env.deliver(TOPIC.downtime, env.fresh(6))).accepted.status).toBe('duplicate');
});
it('I03: the same event_id on two connections of one plant makes two stops', async () => {
  await env.deliver(TOPIC.downtime, env.fresh(4), { connectionId: env.connectionB });
  expect((await env.events('downtime:MRN-HDPE-EXT1-DT-20261103T1205Z')).map((e) => e.source_connection_id).sort()).toEqual([env.connection, env.connectionB].sort());
});
it('R4: a start_time without offset is quarantined schema_invalid naming /start_time; nothing is created', async () => {
  const sent = await env.deliver(TOPIC.downtime, env.fresh(7, { start_time: '2026-11-04T09:20:12' }));
  expect([sent.accepted.status, sent.outcome]).toEqual(['invalid', null]);
  expect((await env.openExceptions('schema_invalid'))[0].detail.reason).toContain('/start_time');
  expect(await env.events('downtime:MRN-HDPE-POLY1-DT-20261104T0550Z')).toEqual([]);
});
```

- [ ] **Step 2: Run** `npx jest src/intake/source-object-ordering.spec.ts src/intake/adapters/mqtt/gateway src/intake/normalization` and the int spec → FAIL.
- [ ] **Step 3: Implement** ordering, time rules, semantics, decoder stages, config keys, transient retry.
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/intake-core.int-spec.ts test/integration/intake-pi-pipeline.int-spec.ts test/integration/mqtt-subscriber-redelivery.int-spec.ts` → green (PI end-time revisions still order by time).
- [ ] **Step 5: Commit** `git commit -m "fix(foundation/p3): revision-first ordering, same-revision conflicts, time rules on every type, transient retries (3.5, I01 I02 I03 I09 I11)"`.

### Task 3.6: An unmapped message never becomes a loss (D13)

**Files:**
- Modify: `src/integration/pi-event-mapper.ts` (`resolveEventType(...): string | null`, no `'ProductionLoss'` fallback), `src/attribute-mapping/attribute-mapping.service.ts` (`eventTypeOf(): string | null`), `src/intake/events/frame-ingest.service.ts` (null → `FrameResult { outcome: 'unmapped', reason: 'unknown_template' }`), the three callers (`pi-interval.handler.ts`, `mqtt-interval-event.handler.ts`, `mqtt-downtime-feed.handler.ts`) → quarantine `unknown_template`
- Test: `src/integration/pi-event-mapper.spec.ts` (create or extend), `src/intake/events/frame-ingest.service.spec.ts`, `src/intake/adapters/mqtt/gateway/gateway.decoder.spec.ts`

**Interfaces:** Consumes `FrameIngestService` (3.1), gateway decoder (3.3a). Produces `FrameResult.reason?: 'unknown_template'`.

- [ ] **Step 1: Write the failing tests**

```ts
it('a template no mapping names resolves to no event type', () => {
  expect(resolveEventType('Vibration Alarm', parseTenantMappingRules(null))).toBeNull();
});
it('a frame of an unknown template is unmapped unknown_template and creates no event', async () => {
  const result = await ingest.ingest(context, { ...frame, TemplateName: 'Vibration Alarm' }, {});
  expect(result).toMatchObject({ outcome: 'unmapped', reason: 'unknown_template' });
  expect(lifecycle.create).not.toHaveBeenCalled();
});
it('gateway: an unknown message type topic is quarantined, never decoded into an event', () => {
  expect(gatewayDecoder.decode(gatewayPacket('proact/marun/hdpe/alarm', { ...contractSample(4), message_type: 'alarm' }, '2026-11-03T12:05:22Z'))).toMatchObject({ ok: false, code: 'TOPIC_SHAPE' });
});
```

- [ ] **Step 2: Run** `npx jest src/integration/pi-event-mapper.spec.ts src/intake/events src/intake/adapters/mqtt/gateway/gateway.decoder.spec.ts` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/intake-pi-pipeline.int-spec.ts` → green.
- [ ] **Step 5: Commit** `git commit -m "fix(foundation/p3): an unmapped template or message type is quarantined, never a full-stop loss (3.6, D13)"`.

### Task 3.7: Gateway health, feed monitoring and metrics (I15)

**Files:**
- Create: `src/database/migrations/1795000400000-GatewayFeedMonitoring.ts`, `1795000500000-FeedAlertNotificationKinds.ts`
- Create: `.../gateway/entities/gateway-feed-arrival.entity.ts`, `gateway-feed-alert.entity.ts`
- Create: `.../gateway/monitoring/feed-conditions.ts` + `.spec.ts`, `feed-monitor.service.ts`, `feed-monitor.job.ts` (provider of `MqttAdapterModule`; `@Cron(CronExpression.EVERY_MINUTE)`, skipped while shutting down), `gateway-arrivals.ts`, `gateway-metrics.ts` + `.spec.ts`
- Modify: `src/intake/adapters/mqtt/host/message-persister.ts` (after a gateway accept: `recordArrival` + `recordGatewayPersist`), `src/health/worker-health.server.ts` (`GET /metrics` serves `metricsRegistry`), `src/intake/adapters/mqtt/handlers/mqtt-state.handler.ts` (drop the unconsumed `SourceHealthChanged` enqueue) + its spec
- Modify: `src/config/schema/mqtt.config.ts` (`FEED_MONITOR_LOOKBACK_HOURS=48`), `.env.example`, `docker-compose.yml`
- Modify: `src/notifications/entities/user-notification.entity.ts` (`NOTIFICATION_KINDS` + 3, CHECK text); frontend `src/features/notifications/work-reminder-text.ts` (+ test)
- Create: `src/v2/intake/gateway-health-v2.controller.ts`, `gateway-health-v2.service.ts`, `gateway-health-v2.view.ts`; register in `v2.module.ts`
- Test: `test/integration/mqtt-feed-monitor.int-spec.ts`; `test/integration/support/gateway-world.ts` + `publishHdpeCalendar()` (site calendar Day 06:00–18:00 / Night 18:00–06:00, `Asia/Tehran`, `operationalDayStart '06:00'`, effective 2026-11-01, drafted and published through `calendar-versions` as `CalendarWorld.publish` does); `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces:
  - `gateway_feed_arrivals` (`connection_id`, `message_type varchar(32)`, `unit_code varchar(64)` (`''` for status), `last_received_at`, `last_published_at`, `last_event_id varchar(96)`, `messages bigint`; `UQ_gateway_feed_arrivals (connection_id, message_type, unit_code)`; RLS) and `gateway_feed_alerts` (`connection_id`, `kind varchar(24) CHECK IN ('gateway_offline','pla_missing','pla_unconfirmed')`, `dedupe_key varchar(200)`, `unit_code`, `production_date date NULL`, `shift_name varchar(64) NULL`, `event_id uuid NULL`, `gateway_id varchar(64) NULL`, `due_at`, `raised_at`, `cleared_at NULL`, `detail jsonb`; `UQ_gateway_feed_alerts_key (connection_id, dedupe_key)`; index `IDX_gateway_feed_alerts_open (tenant_id, connection_id) WHERE cleared_at IS NULL`; RLS). `FeedAlertNotificationKinds` recreates `CHK_user_notifications_kind` with `feed_gateway_offline`, `feed_pla_missing`, `feed_pla_unconfirmed`; down deletes rows of those kinds, then restores the old CHECK.
  - `feedConditions(input: FeedMonitorInput, now: Date): FeedCondition[]` (pure). `FeedMonitorInput { connectionId; monitoring: GatewayProfile['monitoring']; gateways: Array<Pick<GatewayStatus, 'gatewayId' | 'state' | 'receivedAt' | 'heartbeatIntervalS' | 'offlineSince'>>; shifts: Array<{ unitCode: string; localDate: string; shiftName: string; utcStart: Date; utcEnd: Date }>; plaEvents: Array<{ id: string; unitCode: string; start: Date; end: Date; sourceStatus: string | null; retracted: boolean }> }`; `FeedCondition { kind; dedupeKey; unitCode?; productionDate?; shiftName?; eventId?; gatewayId?; dueAt: Date }`. Rules: gateway offline when `state = 'OFFLINE'` or `now − received_at > 3 × heartbeat_interval_s` (key `feed:gateway_offline:<conn>:<gateway>:<offline_since or received_at ISO>`); `pla_missing` for a shift of a `plaUnits` unit with `utcEnd + plaDueMinutes ≤ now` and no non-retracted PLA event of that unit whose window contains the shift midpoint (key `feed:pla_missing:<conn>:<unit>:<date>:<shift>`); `pla_unconfirmed` for a PLA event with `sourceStatus 'DETECTED'` and `end + confirmDueMinutes ≤ now` (key `feed:pla_unconfirmed:<conn>:<eventId>`).
  - `FeedMonitorService.runOnce(now: Date): Promise<{ raised: number; cleared: number }>`: per active gateway connection, loads input (non-excluded `shift_instances` of `plaUnits` with `utc_end` in `[now − FEED_MONITOR_LOOKBACK_HOURS, now]`; MQTT PLA events of those units in the same span); inserts alerts `ON CONFLICT (connection_id, dedupe_key) DO NOTHING RETURNING id`; for new rows `insertNotifications` to `roleHoldersOf` `integration_admin` and `production_engineer` on the unit (gateway offline: `integration_admin` on every `plaUnits` unit); sets `cleared_at = now` on open alerts whose condition is gone.
  - `recordArrival(manager, arrival: { tenantId; connectionId; messageType; unitCode: string; eventId: string; publishedAt: Date; receivedAt: Date }): Promise<void>` (upsert, `messages + 1`).
  - Metrics on `metricsRegistry`: counters `mqtt_messages_received_total{connection_id,message_type}`, `mqtt_messages_quarantined_total{connection_id,code}`, `mqtt_order_conflicts_total{connection_id}`, `mqtt_out_of_order_total{connection_id}`, `mqtt_duplicates_total{connection_id}`; histogram `mqtt_delivery_lag_seconds{message_type}` (receive − `published_at`; buckets 1, 5, 15, 60, 300, 1800, 3600, 86400); `recordGatewayPersist(input: { connectionId: string; messageType: string | null; status: AcceptStatus | 'quarantined'; code?: string; publishedAt?: Date; receivedAt: Date }): void` (`stale` counts as out_of_order, `conflict` as order conflict).
  - `GET /v2/connections/:id/gateway-health` → `GatewayHealthV2View { gateways: Array<{ gatewayId; bootId; state; publishedAt; receivedAt; heartbeatIntervalS; piConnected; bufferedMessages; offline: boolean; offlineSince: string | null }>; arrivals: Array<{ messageType; unitCode; lastReceivedAt; lastPublishedAt; lastEventId; messages: number }>; pointIssues: Array<{ point; unitCode; issue; deliveredUom; lastSeen; samples: number }>; alerts: Array<{ kind; unitCode; productionDate; shiftName; dueAt; raisedAt }> }` (open alerts; any plant member).

- [ ] **Step 1: Write the failing tests**

```ts
// feed-conditions.spec.ts — Extruder1 Day 3 Nov 02:30Z–14:30Z, Night 14:30Z–02:30Z, plaDueMinutes 30, confirmDueMinutes 120
it('no PLA for the Day shift of 3 Nov fires at 15:00Z, not at 14:59:59Z', () => {
  expect(feedConditions(input({ plaEvents: [] }), new Date('2026-11-03T14:59:59Z')).filter(dayShift)).toEqual([]);
  expect(feedConditions(input({ plaEvents: [] }), new Date('2026-11-03T15:00:00Z')).filter(dayShift)).toEqual([
    expect.objectContaining({ kind: 'pla_missing', dedupeKey: 'feed:pla_missing:c1:Extruder1:2026-11-03:Day', dueAt: new Date('2026-11-03T15:00:00Z') })]);
});
it('a day message for 3 Nov covers both shifts; an unconfirmed PLA alerts at end + 120 min', () => {
  const day = pla({ start: '2026-11-03T02:30:00Z', end: '2026-11-04T02:30:00Z', sourceStatus: 'DETECTED' });
  const conditions = feedConditions(input({ plaEvents: [day] }), new Date('2026-11-04T04:30:00Z'));
  expect(conditions.map((c) => c.kind)).toEqual(['pla_unconfirmed']);
});
it('heartbeat 12:06:00Z every 60 s: offline after 12:09:00Z', () => {
  expect(feedConditions(input({ gateways: [online('2026-11-03T12:06:00Z', 60)] }), new Date('2026-11-03T12:09:00Z'))).toEqual([]);
  expect(feedConditions(input({ gateways: [online('2026-11-03T12:06:00Z', 60)] }), new Date('2026-11-03T12:09:01Z'))[0].kind).toBe('gateway_offline');
});
// gateway-metrics.spec.ts
it('counts receipts, quarantines and delivery lag per message type', async () => {
  recordGatewayPersist({ connectionId: 'c1', messageType: 'pla_declared', status: 'accepted', publishedAt: new Date('2026-11-03T14:42:10Z'), receivedAt: new Date('2026-11-03T14:42:12Z') });
  expect(await metricsRegistry.getSingleMetricAsString('mqtt_messages_received_total')).toContain('mqtt_messages_received_total{connection_id="c1",message_type="pla_declared"} 1');
  expect(await metricsRegistry.getSingleMetricAsString('mqtt_delivery_lag_seconds')).toContain('le="5",message_type="pla_declared"} 1');
});
// mqtt-feed-monitor.int-spec.ts (GatewayWorld + published HDPE calendar Day/Night from 2026-11-01)
it('the Day-shift alert of 3 Nov is raised once over two runs and cleared after sample 1 arrives', async () => {
  await monitor.runOnce(new Date('2026-11-03T15:01:00Z'));
  await monitor.runOnce(new Date('2026-11-03T15:02:00Z'));
  expect(await env.alerts('feed:pla_missing')).toContainEqual(expect.objectContaining({ dedupe_key: `feed:pla_missing:${env.connection}:Extruder1:2026-11-03:Day`, cleared_at: null }));
  expect((await env.alerts(`feed:pla_missing:${env.connection}:Extruder1:2026-11-03:Day`)).length).toBe(1);
  await env.deliver(TOPIC.pla, env.fresh(1));
  await monitor.runOnce(new Date('2026-11-03T15:03:00Z'));
  expect((await env.alerts(`feed:pla_missing:${env.connection}:Extruder1:2026-11-03:Day`))[0].cleared_at).not.toBeNull();
});
it('GET gateway-health shows the gateway, the last PLA arrival per unit and the open alerts', async () => {
  /* after sample 10 (receivedAt 12:06:01Z) and sample 1: gateways[0] { gatewayId 'mrn-hdpe-pi2mqtt-gw01', state 'ONLINE', heartbeatIntervalS 60, piConnected true };
     arrivals contains { messageType 'pla_declared', unitCode 'Extruder1', lastEventId 'MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY', messages 1 };
     alerts lists only open ones (the cleared Day-shift alert of 3 Nov is absent) */
});
```

- [ ] **Step 2: Run** `npx jest src/intake/adapters/mqtt/gateway/monitoring` and the int spec → FAIL.
- [ ] **Step 3: Implement** migrations, entities, conditions, service, job, arrivals, metrics, worker `/metrics`, state-handler clean-up, notification kinds and text, health route.
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/migrations.int-spec.ts test/integration/mqtt-subscriber-e2e.int-spec.ts` → green; `npx jest src/notifications src/health src/intake/adapters/mqtt` → green; `npx vitest run src/features/notifications` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 6: Commit** `git commit -m "feat(foundation/p3): gateway health, PLA feed alerts once per shift, intake metrics (3.7, I15) — contract change"`.

### Task 3.8a: Raw MQTT 30 days, daily partitions, identities and objects pruned (I16)

**Files:**
- Create: `src/database/migrations/1795000600000-RawObservationsDailyPartitions.ts`
- Modify: `src/intake/partitions/raw-partitions.service.ts` (day keys; `maintain` = today … today + 7 days), `src/common/retention/data-retention.service.ts` (family regex, `pruneRawIdentities`, `pruneSourceObjects`), `data-retention.job.ts` (log line), their specs; `src/intake/adapters/mqtt/mqtt-config.ts` + `mqtt-config.spec.ts` (broker session covers the outage budget: a gateway connection's `sessionExpirySeconds` defaults to and must be ≥ `MQTT_SESSION_EXPIRY_SECONDS`)
- Test: `test/integration/raw-retention.int-spec.ts`, `test/integration/data-retention.int-spec.ts` (extend)

**Interfaces:**
- Produces:
  - Migration up: `CREATE OR REPLACE FUNCTION "raw_observations_ensure_partition"(p_at timestamptz) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp` — returns the existing monthly partition `raw_observations_yYYYYmMM` when one covers `p_at`, else creates/returns the UTC-day partition `raw_observations_dYYYYMMDD` `[day, day + 1)`; drops the **empty** monthly partitions whose lower bound is after `now()`; `CREATE INDEX "IDX_raw_identities_received_at" ON "raw_identities" ("received_at")`, `"IDX_source_objects_last_seen" ON "source_objects" ("last_seen")`. Down: drops the two indexes and the empty future daily partitions; restores a monthly function that first returns an existing daily partition of the day, creates the missing daily partition when the month already has daily ones, else creates the monthly one (no overlap error on rollback).
  - `RetentionResult` + `rawIdentities: number`, `sourceObjects: number`; with `rawDays` set, `apply` drops raw partitions whose upper bound ≤ cutoff (regex `/^raw_observations_(y\d{4}m\d{2}|d\d{8})$/`), then calls `pruneRawIdentities(before: Date, batchSize: number): Promise<number>` (`received_at < before`) and `pruneSourceObjects(before: Date, batchSize: number): Promise<number>` (`last_seen < before`), both public, batched, oldest first.
  - `validateMqttConfig` problem for a gateway profile: `mqtt.sessionExpirySeconds: must be at least 86400 (MQTT_SESSION_EXPIRY_SECONDS) for a gateway connection`.

- [ ] **Step 1: Write the failing tests** (`raw-retention.int-spec.ts`, GatewayWorld, `RAW_RETENTION_DAYS=30`; `base` = today 01:00Z + 200 days, so no monthly partition covers it)

```ts
it('a correction after identity and source object are pruned still follows revision first (review focus 3)', async () => {
  for (const n of [4, 5]) await env.deliver(TOPIC.downtime, env.fresh(n));
  const later = addDays(new Date(), 1);                                    // raw rows are never read for ordering
  await retention.pruneRawIdentities(later, 1000);
  await retention.pruneSourceObjects(later, 1000);
  expect(await env.rows('SELECT 1 FROM source_objects WHERE source_object_id = $1', ['downtime:MRN-HDPE-EXT1-DT-20261103T1205Z'])).toEqual([]);
  await env.deliver(TOPIC.downtime, env.fresh(5, { end_time: '2026-11-03T12:31:03Z' }));   // same revision 2, other content
  expect(await env.openExceptions('order_conflict')).toHaveLength(1);
  await env.deliver(TOPIC.downtime, env.fresh(6));                                         // revision 3
  expect((await env.events('downtime:MRN-HDPE-EXT1-DT-20261103T1205Z'))[0].end_time).toEqual(new Date('2026-11-03T12:30:03Z'));
  await env.deliver(TOPIC.downtime, env.fresh(4));                                         // revision 1, late
  expect((await env.events('downtime:MRN-HDPE-EXT1-DT-20261103T1205Z'))[0].end_time).toEqual(new Date('2026-11-03T12:30:03Z'));
});
// last test of the file: apply() also drops today's partition, which the in-process partition cache still believes exists
it('keeps raw rows exactly 30 days: the day-31 partition goes, day 29 stays', async () => {
  await partitions.ensureFor(addDays(base, -31));
  await partitions.ensureFor(addDays(base, -29));
  const result = await retention.apply(base, { ...policy, rawDays: 30 });
  expect(result.rawPartitions).toContain(dayPartition(addDays(base, -31)));      // `raw_observations_dYYYYMMDD`
  expect(result.rawPartitions).not.toContain(dayPartition(addDays(base, -29)));
  expect(await env.partitionExists(dayPartition(addDays(base, -29)))).toBe(true);
});
// mqtt-config.spec.ts
it('a gateway connection keeps its broker session at least MQTT_SESSION_EXPIRY_SECONDS', () => {
  expect(parseMqttConfig(gatewayConfig({})).mqtt.sessionExpirySeconds).toBe(86400);
  expect(() => parseMqttConfig(gatewayConfig({ sessionExpirySeconds: 3600 }))).toThrow(/sessionExpirySeconds: must be at least 86400/);
});
```

Unit (`data-retention.service.spec.ts` or the job spec): `apply` reports `rawIdentities` and `sourceObjects` counts; the job log line names both.

- [ ] **Step 2: Run** `npm run test:int -- test/integration/raw-retention.int-spec.ts` and `npx jest src/intake/adapters/mqtt/mqtt-config.spec.ts` → FAIL.
- [ ] **Step 3: Implement** migration, partition service, retention steps.
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/migrations.int-spec.ts test/integration/data-retention.int-spec.ts test/integration/intake-core.int-spec.ts test/integration/intake-replay.int-spec.ts` → green; `npx jest src/common/retention src/intake/partitions` → green.
- [ ] **Step 5: Commit** `git commit -m "feat(foundation/p3): raw MQTT kept 30 days in daily partitions; identities and source objects pruned at the same window (3.8a, I16)"`.

### Task 3.8b: Period actuals survive expired samples (I13, F2)

**Files:**
- Create: `src/database/migrations/1795000700000-PeriodSignalSummaries.ts`; `src/periods/entities/period-signal-summary.entity.ts` (register in `periods.module.ts`)
- Create: `src/periods/period-signal-summaries.ts` + `.spec.ts`
- Modify: `src/periods/period-actuals.compute.ts` (export `signalCandidateOf`; a `SignalInput` with `summary` becomes a candidate from it), `src/periods/actuals-inputs.loader.ts` (`load(manager, period, lagSeconds = 0, now = new Date())`; past the sample horizon → summaries instead of samples), `src/periods/actuals-runner.service.ts` (`runIn(manager, periodId, trigger, now = new Date())`, passes `now` to the loader; upserts summaries after a sample-based compute)
- Test: `test/integration/actuals-sample-horizon.int-spec.ts`; `test/integration/support/gateway-world.ts` + `currentSliceActuals(periodId)` (the current run's slice row) and `dropRawPartitionsBefore(at: Date)` (DROP of raw partitions whose upper bound ≤ `at`; single-test file)

**Interfaces:**
- Produces:
  - `period_signal_summaries` (`TenantScopedEntity` + `period_id uuid REFERENCES production_periods ON DELETE CASCADE`, `slice_id uuid`, `signal_id uuid`, `source varchar(32)`, `method varchar(32)`, `quantity numeric NULL`, `uom varchar(32) NULL`, `observed jsonb` (intervals), `findings jsonb`, `computed_from_samples int`, `computed_at timestamptz`; `UQ_period_signal_summaries_slice_signal (slice_id, signal_id)`; index `IDX_period_signal_summaries_period (period_id)`; RLS). Down drops it.
  - `interface StoredSignalSummary { signalId: string; sliceId: string; candidate: SourceCandidate }`; `signalSummariesOf(slices: readonly PeriodProductSlice[], inputs: PeriodInputs): PeriodSignalSummaryRow[]` (pure; one row per slice × authoritative signal, from `signalCandidateOf` on the slice window); `sampleHorizon(now: Date, sampleRetentionDays: number): Date` = `now − (SAMPLE_RETENTION_DAYS − 1) days`; `SignalInput.summary?: StoredSignalSummary` (samples `[]` then).
  - Runner: when no input came from summaries, upsert the summaries in the run's transaction; a period whose `utc_end ≤ sampleHorizon` is computed from summaries only.

- [ ] **Step 1: Write the failing test** (`actuals-sample-horizon.int-spec.ts`, built with the `actuals-world.ts` helpers the existing actuals specs use: Extruder1 period = Day shift 2026-11-03 02:30Z–14:30Z, product HD5502; an approved `source_authority` version for Extruder1 with `primarySource 'mqtt'`, `fallback null`; MQTT counter signal FQ1001.TOT, canonical uom `t`, samples 182400.00 at 02:30Z and 182721.40 at 14:30Z → 321.4 t)

```ts
it('recomputing after raw expiry (60 days) and after sample expiry (100 days) gives the same actuals', async () => {
  const actual = async () => { const a = await env.currentSliceActuals(periodId); return [Number(a.gross), a.method]; };
  await runner.runIn(manager, periodId, trigger, new Date('2026-11-04T00:00:00Z'));
  expect(await actual()).toEqual([321.4, 'counter_delta']);
  expect(await env.rows('SELECT signal_id FROM period_signal_summaries WHERE period_id = $1', [periodId])).toHaveLength(1);
  await env.dropRawPartitionsBefore(new Date('2026-12-04T00:00:00Z'));                 // raw gone, samples kept
  await runner.runIn(manager, periodId, trigger, new Date('2027-01-02T00:00:00Z'));
  expect(await actual()).toEqual([321.4, 'counter_delta']);
  await env.rows('DELETE FROM measurement_samples WHERE signal_id = $1', [signalId]);   // samples expired
  await runner.runIn(manager, periodId, trigger, new Date('2027-02-11T00:00:00Z'));      // past the 90-day horizon → summaries
  expect(await actual()).toEqual([321.4, 'counter_delta']);
});
```

Unit (`period-signal-summaries.spec.ts`): `sampleHorizon(new Date('2027-02-11T00:00:00Z'), 90)` = `2026-11-14T00:00:00Z`; a summary candidate round-trips through JSON with the same quantity and observed intervals.

- [ ] **Step 2: Run** `npx jest src/periods/period-signal-summaries.spec.ts` and the int spec → FAIL.
- [ ] **Step 3: Implement** (the input hash covers summaries too, so a run from summaries is a new run with the same figures).
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/migrations.int-spec.ts` and every `actuals*.int-spec.ts` → green; `npx jest src/periods src/domain/actuals` → green.
- [ ] **Step 5: Commit** `git commit -m "feat(foundation/p3): per-period signal summaries so restatements never need expired samples (3.8b, I13)"`.

### Task 3.9: Source authority simplified (I06, I07)

**Files:**
- Modify: `src/periods/policy-bodies.ts` (`SOURCE_AUTHORITY_DEFAULT { primarySource: 'mqtt', fallback: null, … }`; parse maps stored `primary_stale` → `primary_missing`, de-duplicated), `contracts/policies/defaults/source_authority.default.json`, `contracts/policies/source_authority.schema.json` (condition enum without `primary_stale`), `src/periods/measurement-hierarchy-body.ts` (same mapping)
- Modify: `src/domain/actuals/period/period-actuals.types.ts` (`FallbackCondition` without `primary_stale`), `authority.ts` (`stepReason` stale branch removed)
- Create: `src/domain/actuals/period/manual-candidate.ts` + `.spec.ts`
- Modify: `src/periods/actuals-inputs.loader.ts` (`OUTPUT_EVENTS_SQL` + `"source_kind"::text`), `src/domain/actuals/period/output-distribution.ts` (`PeriodOutputEvent.sourceKind`), `src/periods/period-actuals.compute.ts` (`candidates.manual`)
- Modify: `src/v2/source-authority/source-authority-v2.dto.ts` (conditions enum), frontend `src/features/integration-console/source-authority/hierarchy-form.ts`, `source-words.ts`, `policy-sources.tsx` (+ tests)
- Test: `src/periods/policy-bodies.spec.ts`, `src/domain/actuals/period/authority.spec.ts`; `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces: `manualCandidate(events: readonly PeriodOutputEvent[], window: Window, allowEstimate: boolean, stops: readonly StoppedSpan[]): SourceCandidate` (events with `sourceKind === 'manual'` through `distributeOutputEvents`; `source 'manual'`, `label 'manual'`, `method 'output_events'`; none → `available: false`). `pi_output_ef` keeps every output event (I04 de-duplication is Phase 5.10).

- [ ] **Step 1: Write the failing tests**

```ts
it('a manual primary uses people-entered output: 321.4 t over the Day shift (I06)', () => {
  const selection = selectAuthority({ ...SOURCE_AUTHORITY_DEFAULT, primarySource: 'manual' }, { candidates: { manual: manualCandidate([manualOutput('2026-11-03T02:30:00Z', '2026-11-03T14:30:00Z', '321.4')], DAY_SHIFT, true, []) }, ambiguous: [] }, DAY_SHIFT);
  expect(selection).toMatchObject({ role: 'primary', selected: { source: 'manual', method: 'output_events' } });
  expect(selection.selected?.quantity?.toString()).toBe('321.4');
});
it('the default is one MQTT source and no fallback', () => {
  expect(SOURCE_AUTHORITY_DEFAULT).toMatchObject({ primarySource: 'mqtt', fallback: null });
});
it('a stored version listing primary_stale reads as primary_missing; a new one is refused (I07)', async () => {
  expect(parseSourceAuthority({ ...stored, fallback: { conditions: ['primary_stale'], source: 'pi_counter' } }).fallback?.conditions).toEqual(['primary_missing']);
  expect(await rejectedFields(SourceAuthorityVersionV2Dto, { ...validBody, fallback: { conditions: ['primary_stale'], source: 'manual' } })).toContain('fallback');
});
```

Frontend: the condition options are "No data" (`primary_missing`), "Bad quality", "Conflict"; no "Stale".

- [ ] **Step 2: Run** `npx jest src/periods/policy-bodies.spec.ts src/domain/actuals/period` → FAIL.
- [ ] **Step 3: Implement** backend, then frontend.
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/source-authority-maker-checker.int-spec.ts` → green; `npx vitest run src/features/integration-console/source-authority` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/api/v2/payload-contract.test.ts` → PASS.
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p3): one MQTT source per unit, manual as an explicit override with a candidate, stale rule removed (3.9, I06 I07) — contract change"`.

### Task 3.10: Connectivity UI slimmed

All paths under `src/features/integration-console/mqtt/` unless stated.

**Files:**
- Delete: `feeds/` (6 files), `hooks/use-feeds-draft.ts`, `hooks/use-profile-draft.ts`, `model/{feed-examples,feed-server-errors,feed-templates,feeds,profile-draft,profile-field-errors,profile-help,profile-labels,value-map-classify,preview-figures,coverage-text}.ts`, `{profile-editor,profile-fields-editor,profile-save-bar,profile-section,profile-settings-fields,value-map-editor,value-map-probe,preview-figures-list,production-loss-events-tab}.tsx`, `steps/{profile-step,advanced-step}.tsx`, tests `feeds-flows.test.tsx`, `profile-layout.test.tsx`, `model/feeds.test.ts`, `model/profile-field-errors.test.ts`
- Create: `model/gateway-form.ts` + `gateway-form.test.ts`, `gateway/gateway-step.tsx`, `gateway/message-types-panel.tsx`, `gateway/code-aliases-panel.tsx`, `gateway/code-alias-form.tsx`, `gateway/gateway-health-panel.tsx`, tests `gateway/code-aliases-panel.test.tsx`, `gateway/gateway-health-panel.test.tsx`
- Create: `src/api/v2/queries/gateway.ts` (`useCodeAliases`, `useCreateCodeAlias`, `useDeleteCodeAlias`, `useGatewayHealth` — `refetchInterval` 30 s, keys with the acting tenant `plantSelection?.tenant?.id || session?.tenant?.id`), `src/api/v2/types/gateway.ts` (aliases of the `schema.d.ts` views)
- Modify: `model/mqtt-form.ts` (gateway + transport only; legacy kinds, presets, identity, time, quality removed), `model/mqtt-steps.ts` (steps `gateway` → `basics` → `connection`), `model/mqtt-validation.ts`, `mqtt-wizard-body.tsx`, `hooks/use-mqtt-wizard.ts`, `mqtt-connection-panel.tsx`, `mqtt-setup-panel.tsx` + `mqtt-sample-preview.tsx` (no `feeds` prop; the preview shows `messageType` and `gateway` facts), `../connections/connection-tabs.ts` (`MQTT_TAB_DEFS`: Subscription, Gateway health, Message types, Code aliases, Quarantine, Signals, Setup readiness), `../integration-console-hygiene.test.ts`, `mqtt-model.test.ts`, `mqtt-flows.test.tsx`, `mqtt-setup.test.tsx`

**Interfaces:**
- Consumes: `GET /v2/intake/capabilities` (3.2, 3.3a), code-alias routes (3.4), `GET /v2/connections/:id/gateway-health` (3.7), `POST …/mqtt-preview` (3.3a).
- Produces: `emptyGatewayForm(): GatewayConnectionForm` (prefix and event-id prefix blank, `plaUnits []`, due minutes 30 / 120, transport defaults of today's `emptyMqttForm`), `gatewayEndpointConfig(form: GatewayConnectionForm): Record<string, unknown>` and `gatewayFormFromConnection(connection: ConnectionView): GatewayConnectionForm` (form fields: `topicPrefix`, `eventIdPrefix`, `plaUnits: string[]`, `plaDueMinutes`, `confirmDueMinutes` + the transport fields kept from `MqttConnectionForm`).

- [ ] **Step 1: Write the failing tests**

```ts
// gateway-form.test.ts
it('builds the gateway endpoint config the server validates', () => {
  expect(gatewayEndpointConfig({ ...emptyGatewayForm(), brokerUrl: 'mqtts://broker.marun.local:8883', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-', plaUnits: ['Extruder1'] }))
    .toEqual({ mqtt: expect.objectContaining({ topics: ['proact/marun/hdpe/#'], qos: 1, cleanStart: false }),
      payloadProfile: { kind: 'gateway', schemaVersion: '1.0', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-', monitoring: { plaUnits: ['Extruder1'], plaDueMinutes: 30, confirmDueMinutes: 120 } } });
});
// code-aliases-panel.test.tsx
it('binds gateway unit EXT1 to Extruder1', async () => {
  await user.selectOptions(screen.getByLabelText('Field'), 'unit');
  await user.type(screen.getByLabelText('Gateway code'), 'EXT1');
  await user.selectOptions(screen.getByLabelText('Traverse Forge code'), 'Extruder1');
  await user.click(screen.getByRole('button', { name: 'Add alias' }));
  expect(lastRequest('POST', '/v2/connections/c1/code-aliases').body).toEqual({ field: 'unit', sourceCode: 'EXT1', targetCode: 'Extruder1' });
});
// gateway-health-panel.test.tsx
it('shows the offline gateway and the missing Day-shift PLA in plant time', async () => {
  serve('/v2/connections/c1/gateway-health', healthWith({ gateway: offline('2026-11-03T12:10:00Z'), alert: { kind: 'pla_missing', unitCode: 'Extruder1', productionDate: '2026-11-03', shiftName: 'Day' } }));
  expect(await screen.findByText(/Offline since/)).toBeInTheDocument();
  expect(screen.getByText(/No PLA for Extruder1, 3 Nov .* Day shift/)).toBeInTheDocument();
});
// integration-console-hygiene.test.ts
it('no deleted MQTT profile module is imported', () => {
  expect(offenders([/mqtt\/feeds\//, /use-feeds-draft/, /profile-draft/, /value-map-/, /feed-templates/, /PROFILE_PRESETS/])).toEqual([]);
});
```

- [ ] **Step 2: Run** (from `D:\HMI_Project_Usama\ProAct` or the worktree on `D:`) `npx vitest run src/features/integration-console/mqtt` → FAIL.
- [ ] **Step 3: Implement** — components ≤ 150 lines; Traverse tokens and existing `ux-kit` parts only (`traverse-design-system` skill); dates through the plant date format helper; status colours per the design system.
- [ ] **Step 4: Run** `npx vitest run src/features/integration-console src/api/v2` → PASS; `npm run typecheck`; `npm run lint` → green.
- [ ] **Step 5: Commit** `git commit -m "feat(foundation/p3): Connectivity for the gateway — connection, message types, code aliases, health; profile wizard removed (3.10)"`.

### Task 3.11: Phase 3 exit

**Files:** Modify `docs/foundation/08_PHASE_LOG.md`, `docs/foundation/07_BUILD_CHECKLIST.md` (P3 rows), `plans/DECISIONS.md` (one entry "2026-11-29 — Phase 3 implementation choices" restating P3-1 … P3-9 as ruled by the controller on 29 Nov; P3-6 partial splits follow up in Phase 5 task 5.14), `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` §4.4 row "Age of the window or stop" (append "bounded at 400 days, `MQTT_MAX_PAST_DAYS`").

- [ ] **Step 1: Full checks in chunks** (as Task 0.4) → no failure beyond the green-start list and the 3.0 delta; `npx jest src/config/config-hygiene.spec.ts` → PASS.
- [ ] **Step 2: STOP — owner go-ahead** for the snapshot restore. Then Task 0.3 Step 8 from the same dump (with `LEGACY_INTAKE_ENABLED=false`), export `test/baseline/hdpe-2026-11-asis.p3.json`, compare with `hdpe-2026-11-asis.json`. Expected: `0 differences` (P3 changes intake, not stored figures); every diff must map to I01–I18 / D13 or is a defect.
- [ ] **Step 3: STOP — owner go-ahead** for the dev stack (rebuild with `docker-compose.devdb.yml`) and for re-saving the HDPE-TRAIN MQTT connection as a `gateway` profile (prefix `proact/marun/hdpe`, `MRN-HDPE-`, PLA unit Extruder1) — a dev-DB write. Then check Connectivity (connection, Gateway health, Message types, Code aliases, Quarantine), Source priority and the notification list as admin, mina, reza, omid, sara, leila, farid (`<name>@hdpe-train.mpc`); record what each role saw (writers vs read-only).
- [ ] **Step 4: Merge readiness:** rebase on `fix/foundation`; regenerate `openapi/v2.json` (`npm run openapi:v2:update`) and `src/api/v2/schema.d.ts` (`npm run api:types`) instead of merging them; rerun Step 1's typecheck and the touched suites.
- [ ] **Step 5: Commit** `git add docs/foundation plans/DECISIONS.md && git commit -m "docs(foundation/p3): phase 3 exit — baseline compared, roles checked, decisions recorded"`; hand over with superpowers:finishing-a-development-branch.
