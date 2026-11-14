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

interface FeedItem {
  id: string;
  sourceType: string;
  feed: { status: string; label: string } | null;
}

const LIVE_LEASE = new Date(TEST_NOW.getTime() + 60_000);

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
  });

  afterAll(async () => {
    await app?.close();
    await harness.stop();
  });

  it('adds feed { status, label } to MQTT rows and null to the PI row', async () => {
    const response = await http()
      .get('/api/v2/connections')
      .set(bearer(admin))
      .expect(200);
    const items = (response.body as { items: FeedItem[] }).items;
    const byId = new Map(items.map((item) => [item.id, item.feed]));
    expect(byId.get(connected)).toEqual({
      status: 'connected',
      label: 'Connected',
    });
    expect(byId.get(parked)).toEqual({
      status: 'parked',
      label: 'Parked: duplicate feed',
    });
    expect(byId.get(noJob)).toEqual({
      status: 'no_job',
      label: 'No subscription yet',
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
    } finally {
      spy.mockRestore();
    }
  });
});
