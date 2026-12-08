import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { gatewayDecoder } from '../../src/intake/adapters/mqtt/gateway/gateway.decoder';
import { MqttSubscriberHost } from '../../src/intake/adapters/mqtt/host/mqtt-subscriber-host';
import { MqttAdapterModule } from '../../src/intake/adapters/mqtt/mqtt-adapter.module';
import { IntakeService } from '../../src/intake/intake.service';
import { NormalizationService } from '../../src/intake/normalization/normalization.service';
import { ProductionEventModule } from '../../src/production-event/production-event.module';
import { V2Module } from '../../src/v2/v2.module';
import {
  contractSample,
  gatewayPacket,
  HDPE_GATEWAY_PROFILE,
  TOPIC,
} from '../fixtures/mqtt/gateway';
import { IntegrationHarness } from './harness';
import { revertThrough } from './support/migration-steps';
import { schemaProbe } from './support/schema-probe';
import { EventWorld, seedEventWorld } from './support/seed-event-world';
import { bearer, createIntegrationApp, signToken } from './support/test-app';

/** A contract-v1 `feeds` profile as a pre-P8 release stored it (8.1c: the kind is removed, the row stays). */
const STORED_FEEDS_CONFIG = {
  mqtt: { brokerUrl: 'mqtts://broker.removed.test:8883', topics: [] },
  payloadProfile: {
    kind: 'feeds',
    feeds: [{ id: 'pla', purpose: 'pla', topic: 'proact/marun/hdpe/pla' }],
  },
};
const PARKED_LABEL = 'Parked: message profile no longer supported';

/** `pi_sync_jobs` columns as DropPiTables' down recreates them (captured before P8). */
const PI_SYNC_JOBS_COLUMNS = [
  'id',
  'created_at',
  'updated_at',
  'tenant_id',
  'organization_id',
  'job_name',
  'job_type',
  'schedule',
  'last_run_time',
  'next_run_time',
  'status',
  'error_message',
  'job_config',
  'is_active',
];

/**
 * Phase 8 deletions on real Postgres (owner decision 13): the removed routes answer 404, a new row naming a removed
 * source is refused, stored rows of a removed kind stay readable, and each drop migration's down restores the empty
 * structure. The migration cases run last (they revert and re-apply the schema).
 */
describe('legacy intake removed (P8)', () => {
  const harness = new IntegrationHarness();
  let app: INestApplication;
  let world: EventWorld;
  let admin: string;
  const probe = schemaProbe(harness);

  const http = () =>
    request(app.getHttpServer() as Parameters<typeof request>[0]);
  const get = (path: string) =>
    http().get(`/api/v2/${path}`).set(bearer(admin));
  const post = (path: string, body: object) =>
    http()
      .post(`/api/v2/${path}`)
      .set(bearer(admin))
      .set('Idempotency-Key', randomUUID())
      .send(body);

  /** A connection row as a pre-P8 release stored it (raw INSERT, no API). */
  async function insertStoredConnection(input: {
    sourceType: string;
    isActive: boolean;
    endpointConfig?: Record<string, unknown>;
  }): Promise<string> {
    const id = randomUUID();
    await probe.query(
      `INSERT INTO integration_connections (id, tenant_id, source_type, display_name, endpoint_config, is_active, row_version)
       VALUES ($1, $2, $3, 'Stored before P8', $4::jsonb, $5, 1)`,
      [
        id,
        world.tenantA,
        input.sourceType,
        JSON.stringify(input.endpointConfig ?? {}),
        input.isActive,
      ],
    );
    return id;
  }

  async function columnsOf(table: string): Promise<string[]> {
    const rows = await probe.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
      [table],
    );
    return rows.map((row) => row.column_name);
  }

  beforeAll(async () => {
    await harness.start();
    // seedEventWorld also gives both plants their approved plant rules (approvedPlantRules, Task 6.3a)
    world = await seedEventWorld(harness.dataSource);
    app = await createIntegrationApp(harness, {
      modules: [ProductionEventModule, MqttAdapterModule, V2Module],
    });
    admin = signToken(app, {
      userId: randomUUID(),
      tenantId: world.tenantA,
      role: 'TenantAdmin',
    });
  });

  afterAll(async () => {
    await app?.close();
    await harness.stop();
  });

  describe('8.1a: the PI connector', () => {
    it('PI is gone: 422 VALIDATION_FAILED on create (a v2 DTO refusal), a stored PI row still lists and reads, /sample is 404', async () => {
      const refused = await post('connections', {
        sourceType: 'pi_web_api',
        displayName: 'Marun PI',
        endpointConfig: {},
      }).expect(422);
      expect(refused.body).toMatchObject({
        code: 'VALIDATION_FAILED',
        fieldErrors: expect.arrayContaining([
          expect.objectContaining({ field: 'sourceType' }),
        ]) as unknown,
      });
      const id = await insertStoredConnection({
        sourceType: 'pi_web_api',
        isActive: false,
      });
      const list = await get('connections?includeInactive=true').expect(200);
      expect(
        (list.body as { items: Array<{ id: string }> }).items.map((c) => c.id),
      ).toContain(id);
      await get(`connections/${id}`).expect(200);
      await get(`connections/${id}/sample`).expect(404);
    });

    it('a stored PI row is never activated again (422 SOURCE_TYPE_REMOVED); deactivating one passes', async () => {
      const patch = (id: string, body: object) =>
        http()
          .patch(`/api/v2/connections/${id}`)
          .set(bearer(admin))
          .set('If-Match', '"1"')
          .send(body);
      const inactive = await insertStoredConnection({
        sourceType: 'pi_web_api',
        isActive: false,
      });
      const refused = await patch(inactive, { isActive: true }).expect(422);
      expect((refused.body as { code: string }).code).toBe(
        'SOURCE_TYPE_REMOVED',
      );
      const active = await insertStoredConnection({
        sourceType: 'pi_web_api',
        isActive: true,
      });
      const done = await patch(active, { isActive: false }).expect(200);
      expect((done.body as { isActive: boolean }).isActive).toBe(false);
    });

    it('a new source-authority version naming pi_counter is 422 VALIDATION_FAILED on its source', async () => {
      const integrationAdmin = signToken(app, {
        userId: randomUUID(),
        tenantId: world.tenantA,
        role: 'integration_admin',
      });
      const body = {
        unitId: world.unitA1,
        measurementHierarchy: {
          boundary: 'reactor_outlet',
          conditions: ['primary_missing'],
          entries: [
            {
              rank: 1,
              sourceClass: 'calibrated_primary',
              source: 'pi_counter',
              signalSourceKey: 'FT-101.TOT',
              boundary: 'reactor_outlet',
            },
          ],
        },
      };
      const response = await http()
        .post('/api/v2/source-authority/versions')
        .set(bearer(integrationAdmin))
        .set('Idempotency-Key', randomUUID())
        .send(body)
        .expect(422);
      expect((response.body as { code: string }).code).toBe(
        'VALIDATION_FAILED',
      );
      expect(JSON.stringify(response.body)).toContain('source');
    });
  });

  describe('8.1b: external reports, their import and source status rules', () => {
    it('external reports, their import and source status rules are gone', async () => {
      await get('external-production-reports').expect(404);
      await post('external-production-reports/import', {
        csv: 'externalReportId,externalRevision\n',
      }).expect(404);
      await get('source-status-mappings').expect(404);
      await get('approval-inbox?kind=source-status').expect(400);
    });
  });

  describe('8.1c: the contract-v1 MQTT profile kinds', () => {
    it('a new connection with a removed profile kind is 422 PROFILE_KIND_REMOVED', async () => {
      const response = await post('connections', {
        sourceType: 'mqtt',
        displayName: 'Removed feeds',
        endpointConfig: STORED_FEEDS_CONFIG,
      }).expect(422);
      // a stored feeds profile also names no subscription topic (its feeds carried them): both are reported
      expect(response.body).toMatchObject({
        code: 'INVALID_ENDPOINT_CONFIG',
        fieldErrors: expect.arrayContaining([
          {
            field: 'endpointConfig.payloadProfile.kind',
            message: 'PROFILE_KIND_REMOVED (feeds)',
          },
        ]) as unknown,
      });
    });

    it('a stored feeds-profile connection is parked profile_kind_removed; list and page answer 200', async () => {
      const id = await insertStoredConnection({
        sourceType: 'mqtt',
        isActive: true,
        endpointConfig: STORED_FEEDS_CONFIG,
      });
      const host = app.get(MqttSubscriberHost);
      try {
        await host.reconcile();
        await host.heartbeat();
        expect(host.healthOf(id)).toMatchObject({
          connected: false,
          reconnects: 0,
          parkedReason: 'profile_kind_removed',
        });
        await get(`connections/${id}`).expect(200);
        const list = await get('connections').expect(200);
        const item = (
          list.body as {
            items: Array<{
              id: string;
              feed: { status: string; label: string } | null;
            }>;
          }
        ).items.find((candidate) => candidate.id === id);
        expect(item?.feed).toMatchObject({
          status: 'parked',
          label: PARKED_LABEL,
        });
        // no duplicate-feed peer: a gateway connection on its broker saves
        await post('connections', {
          sourceType: 'mqtt',
          displayName: 'Gateway on the stored broker',
          endpointConfig: {
            mqtt: {
              brokerUrl: STORED_FEEDS_CONFIG.mqtt.brokerUrl,
              topics: ['proact/marun/hdpe/#'],
            },
            payloadProfile: HDPE_GATEWAY_PROFILE,
          },
        }).expect(201);
      } finally {
        await host.beforeApplicationShutdown();
      }
    });

    it('a raw row that only a removed handler read is quarantined once as no_handler', async () => {
      const connectionId = await insertStoredConnection({
        sourceType: 'mqtt',
        isActive: false,
        endpointConfig: {
          mqtt: {
            brokerUrl: 'mqtts://broker.replay.test:8883',
            topics: ['proact/marun/hdpe/#'],
          },
          payloadProfile: HDPE_GATEWAY_PROFILE,
        },
      });
      const decoded = gatewayDecoder.decode(
        gatewayPacket(
          TOPIC.downtime,
          contractSample(4),
          // just after the sample's published_at (12:05:21Z): inside MQTT_MAX_FUTURE_SKEW_SECONDS
          '2026-11-03T12:05:30Z',
          {
            tenantId: world.tenantA,
            connectionId,
          },
        ),
      );
      if (!decoded.ok) throw new Error(`${decoded.code}: ${decoded.detail}`);
      // an interval event without sourceControls.mqtt.messageType: only the deleted contract-v1 handler read it
      const controls = { ...decoded.envelope.sourceControls?.mqtt };
      delete controls.messageType;
      const legacy = {
        ...decoded.envelope,
        sourceControls: { mqtt: controls },
      };
      const eventCount = async () =>
        (
          await probe.query<{ n: number }>(
            `SELECT count(*)::int AS n FROM production_events WHERE tenant_id = $1`,
            [world.tenantA],
          )
        )[0].n;
      const before = await eventCount();
      const accepted = await app
        .get(IntakeService)
        .accept({ tenantId: world.tenantA, connectionId }, legacy);
      const normalization = app.get(NormalizationService);
      expect(await normalization.normalize(accepted.ticket!)).toMatchObject({
        result: { status: 'quarantined', errorCode: 'no_handler' },
      });
      expect(await normalization.normalize(accepted.ticket!)).toEqual({
        status: 'duplicate',
      });
      const exceptions = await probe.query<{ error_code: string }>(
        `SELECT error_code FROM ingestion_exceptions WHERE connection_id = $1`,
        [connectionId],
      );
      expect(exceptions).toEqual([{ error_code: 'no_handler' }]);
      expect(await eventCount()).toBe(before);
    });
  });

  describe('8.1d: attribute, source and hierarchy mappings and the legacy-intake flag', () => {
    it('mapping routes are gone and capabilities carry no legacy flag', async () => {
      for (const path of [
        'attribute-mappings',
        'field-catalog',
        'source-mappings',
      ]) {
        await get(path).expect(404);
      }
      await http()
        .get('/api/hierarchy-mappings')
        .set(bearer(admin))
        .expect(404);
      const capabilities = await get('intake/capabilities').expect(200);
      expect(capabilities.body).not.toHaveProperty('legacyIntakeEnabled');
      expect(capabilities.body).toHaveProperty('gateway.schemaVersion', '1.0');
    });
  });

  describe('drop migrations (run last)', () => {
    it('DropPiTables: the tables are gone; down recreates them empty with their columns', async () => {
      expect(await probe.tableExists('pi_sync_jobs')).toBe(false);
      await revertThrough(harness, 'DropPiTables1795800000000');
      expect(await columnsOf('pi_sync_jobs')).toEqual(PI_SYNC_JOBS_COLUMNS);
      for (const table of [
        'pi_sync_job_links',
        'pi_page_manifests',
        'pi_open_frames',
        'pi_sync_watermarks',
        'pi_connections',
      ]) {
        expect(await probe.tableExists(table)).toBe(true);
      }
      const [{ n }] = await probe.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM pi_sync_jobs`,
      );
      expect(n).toBe(0);
      await harness.runMigrations();
      expect(await probe.tableExists('pi_connections')).toBe(false);
    });

    it('DropExternalReports fails a queued report import; down recreates both tables empty', async () => {
      await revertThrough(harness, 'DropExternalReports1795800100000');
      expect(await probe.tableExists('external_production_reports')).toBe(true);
      expect(await probe.tableExists('source_status_mappings')).toBe(true);
      const [job] = await probe.query<{ id: string }>(
        `INSERT INTO actuals_jobs (tenant_id, row_version, kind, state, request)
         VALUES ($1, 1, 'report_import', 'queued', '{"trigger":"report_import","scopeUnitIds":null}'::jsonb)
         RETURNING id`,
        [world.tenantA],
      );
      await harness.runMigrations();
      const [row] = await probe.query<{ state: string; error_code: string }>(
        `SELECT state, error_code FROM actuals_jobs WHERE id = $1`,
        [job.id],
      );
      expect(row).toEqual({
        state: 'failed',
        error_code: 'REPORT_IMPORT_REMOVED',
      });
      expect([
        await probe.tableExists('external_production_reports'),
        await probe.tableExists('source_status_mappings'),
      ]).toEqual([false, false]);
    });

    it('DropMappingTables: the five tables are gone; down recreates them empty', async () => {
      const tables = [
        'attribute_mapping_versions',
        'source_mappings',
        'source_hierarchy_mappings',
        'pi_mappings',
        'af_bindings',
      ];
      for (const table of tables) {
        expect(await probe.tableExists(table)).toBe(false);
      }
      await revertThrough(harness, 'DropMappingTables1795800200000');
      for (const table of tables) {
        expect(await probe.tableExists(table)).toBe(true);
        const [{ n }] = await probe.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM ${table}`,
        );
        expect(n).toBe(0);
      }
      await harness.runMigrations();
      for (const table of tables) {
        expect(await probe.tableExists(table)).toBe(false);
      }
    });
  });
});
