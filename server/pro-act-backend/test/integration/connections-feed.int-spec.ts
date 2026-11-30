import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { PostgresQueryRunner } from 'typeorm/driver/postgres/PostgresQueryRunner';
import { IntakeModule } from '../../src/intake/intake.module';
import { V2Module } from '../../src/v2/v2.module';
import { IntegrationHarness } from './harness';
import { insertConnection } from './support/intake-fixtures';
import {
  bearer,
  createIntegrationApp,
  signToken,
  TEST_NOW,
} from './support/test-app';
import { resetAppConfigForTests } from '../../src/config/app-config';

// P3 3.2: this suite drives a legacy intake path (switched off by default); before the world starts
process.env.LEGACY_INTAKE_ENABLED = 'true';
resetAppConfigForTests();

interface FeedItem {
  id: string;
  sourceType: string;
  feed: { status: string; label: string; since: string | null } | null;
}

const LIVE_LEASE = new Date(TEST_NOW.getTime() + 60_000);
const STORED_AT = '2029-12-14T07:07:29.000Z';
const REPLAYED_AT = '2029-12-20T09:00:00.000Z';

/** Page 56 B1: the connection list says whether each MQTT feed is receiving, from one jobs query per page. */
describe('v2 connections list: feed status (page 56 B1)', () => {
  const harness = new IntegrationHarness();
  let app: INestApplication;
  let admin: string;
  const tenantId = randomUUID();
  let connected: string;
  let parked: string;
  let noJob: string;
  let pi: string;
  const http = () =>
    request(app.getHttpServer() as Parameters<typeof request>[0]);

  async function insertSubscribeJob(
    connectionId: string,
    state: string,
    health: object,
  ): Promise<void> {
    await harness.dataSource.query(
      `INSERT INTO ingestion_jobs (id, tenant_id, connection_id, scope, scope_hash, state, lease_expiry, health, row_version)
       VALUES ($1, $2, $3, '{"mode":"subscribe"}', $4, $5, $6, $7, 1)`,
      [
        randomUUID(),
        tenantId,
        connectionId,
        randomUUID().replace(/-/g, '').padEnd(64, '0'),
        state,
        LIVE_LEASE,
        JSON.stringify(health),
      ],
    );
  }

  /** One stored delivery (UI review 56.5); a replay row carries a replay run id. */
  async function insertRawObservation(
    connectionId: string,
    receivedAt: string,
    replayRunId: string | null = null,
  ): Promise<void> {
    await harness.dataSource.query(
      `SELECT raw_observations_ensure_partition($1::timestamptz)`,
      [receivedAt],
    );
    await harness.dataSource.query(
      `INSERT INTO raw_observations (id, received_at, tenant_id, connection_id, message_id, source_object_id,
         content_hash, payload_size, outcome, replay_run_id)
       VALUES ($1, $2, $3, $4, $5, 'obj-1', 'hash', 10, 'accepted', $6)`,
      [
        randomUUID(),
        receivedAt,
        tenantId,
        connectionId,
        randomUUID(),
        replayRunId,
      ],
    );
  }

  beforeAll(async () => {
    await harness.start();
    app = await createIntegrationApp(harness, {
      modules: [IntakeModule, V2Module],
    });
    admin = signToken(app, {
      userId: randomUUID(),
      tenantId,
      role: 'TenantAdmin',
    });
    connected = await insertConnection(harness.dataSource, tenantId, 'mqtt');
    parked = await insertConnection(harness.dataSource, tenantId, 'mqtt');
    noJob = await insertConnection(harness.dataSource, tenantId, 'mqtt');
    pi = await insertConnection(harness.dataSource, tenantId, 'pi_web_api');
    await insertSubscribeJob(connected, 'running', { connected: true });
    await insertSubscribeJob(parked, 'running', {
      connected: true,
      parkedReason: 'duplicate_feed',
    });
    await insertRawObservation(parked, STORED_AT);
    await insertRawObservation(parked, REPLAYED_AT, randomUUID());
  });

  afterAll(async () => {
    await app?.close();
    await harness.stop();
  });

  it('adds feed { status, label, since } to MQTT rows and null to the PI row', async () => {
    const response = await http()
      .get('/api/v2/connections')
      .set(bearer(admin))
      .expect(200);
    const items = (response.body as { items: FeedItem[] }).items;
    const byId = new Map(items.map((item) => [item.id, item.feed]));
    expect(byId.get(connected)).toEqual({
      status: 'connected',
      label: 'Connected',
      since: null,
    });
    expect(byId.get(parked)).toEqual({
      status: 'parked',
      label: 'Parked: duplicate feed',
      since: STORED_AT,
    });
    expect(byId.get(noJob)).toEqual({
      status: 'no_job',
      label: 'No subscription yet',
      since: null,
    });
    expect(byId.get(pi)).toBeNull();
  });

  it('reads the jobs of a page in one query, however many connections it lists', async () => {
    const spy = jest.spyOn(PostgresQueryRunner.prototype, 'query');
    try {
      await http().get('/api/v2/connections').set(bearer(admin)).expect(200);
      const statements = spy.mock.calls.map((call) => String(call[0]));
      expect(
        statements.filter((sql) => /FROM "ingestion_jobs"/.test(sql)),
      ).toHaveLength(1);
      expect(
        statements.filter((sql) => /FROM "raw_observations"/.test(sql)),
      ).toHaveLength(1);
    } finally {
      spy.mockRestore();
    }
  });
});
