import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { MqttSubscriberHost } from '../../src/intake/adapters/mqtt/host/mqtt-subscriber-host';
import { MqttAdapterModule } from '../../src/intake/adapters/mqtt/mqtt-adapter.module';
import { exampleMqttConfig } from '../../src/intake/adapters/mqtt/mqtt-config.example';
import { V2Module } from '../../src/v2/v2.module';
import { IntegrationHarness } from './harness';
import { bearer, createIntegrationApp, signToken } from './support/test-app';

interface Refusal {
  code: string;
  message: string;
  fieldErrors?: Array<{ field: string; message: string }>;
}

interface FeedItem {
  id: string;
  feed: { status: string; label: string } | null;
}

function piConnectionBody(): Record<string, unknown> {
  return {
    sourceType: 'pi_web_api',
    displayName: `PI ${randomUUID().slice(0, 8)}`,
    endpointConfig: {
      piWebApiUrl: 'https://pi.example.test/piwebapi',
      username: 'svc',
    },
    secret: 'pi-secret',
  };
}

/**
 * P3 3.2: with `LEGACY_INTAKE_ENABLED` left at its default (off), PI connections, external reports, attribute
 * mappings and the legacy MQTT profile kinds are switched off; the MQTT gateway path stays. The flag-on cases live
 * in the legacy suites (each sets the flag in its first lines), so this file holds only the off cases.
 */
describe('legacy intake switched off (LEGACY_INTAKE_ENABLED default, P3 3.2)', () => {
  const harness = new IntegrationHarness();
  const tenantId = randomUUID();
  let app: INestApplication;
  let admin: string;

  const env = {
    http: () => request(app.getHttpServer() as Parameters<typeof request>[0]),
    get: (path: string, token = admin) =>
      env.http().get(`/api/v2/${path}`).set(bearer(token)),
    post: (path: string, body: object) =>
      env
        .http()
        .post(`/api/v2/${path}`)
        .set(bearer(admin))
        .set('Idempotency-Key', randomUUID())
        .send(body),
  };

  beforeAll(async () => {
    await harness.start();
    app = await createIntegrationApp(harness, {
      modules: [MqttAdapterModule, V2Module],
    });
    admin = signToken(app, {
      userId: randomUUID(),
      tenantId,
      role: 'TenantAdmin',
    });
  });

  afterAll(async () => {
    await app?.close();
    await harness.stop();
  });

  it('a PI connection is 422 SOURCE_TYPE_SWITCHED_OFF and external reports are 404 LEGACY_INTAKE_OFF', async () => {
    const pi = await env.post('connections', piConnectionBody()).expect(422);
    expect((pi.body as Refusal).code).toBe('SOURCE_TYPE_SWITCHED_OFF');
    const reports = await env.get('external-production-reports').expect(404);
    expect((reports.body as Refusal).code).toBe('LEGACY_INTAKE_OFF');
    expect(
      (await env.get('intake/capabilities').expect(200)).body,
    ).toMatchObject({ legacyIntakeEnabled: false });
  });

  it('stores no PI connection', async () => {
    const rows = await harness.dataSource.query<unknown[]>(
      `SELECT id FROM integration_connections WHERE tenant_id = $1 AND source_type = 'pi_web_api'`,
      [tenantId],
    );
    expect(rows).toEqual([]);
  });

  it('attribute mappings, the field catalog and the external-report import are 404 LEGACY_INTAKE_OFF', async () => {
    for (const path of ['attribute-mappings', 'field-catalog']) {
      const response = await env.get(path).expect(404);
      expect(response.body).toMatchObject({
        code: 'LEGACY_INTAKE_OFF',
        message: 'This intake path is switched off (LEGACY_INTAKE_ENABLED)',
      });
    }
    const imported = await env
      .post('external-production-reports/import', {})
      .expect(404);
    expect((imported.body as Refusal).code).toBe('LEGACY_INTAKE_OFF');
  });

  it('an MQTT connection with a legacy profile kind is 422 with the PROFILE_KIND_SWITCHED_OFF problem', async () => {
    const response = await env
      .post('connections', {
        sourceType: 'mqtt',
        displayName: 'Legacy events',
        endpointConfig: exampleMqttConfig(),
      })
      .expect(422);
    const body = response.body as Refusal;
    expect(body.code).toBe('INVALID_ENDPOINT_CONFIG');
    expect(body.message).toBe(
      'payloadProfile.kind: PROFILE_KIND_SWITCHED_OFF (interval_event_json; LEGACY_INTAKE_ENABLED is off)',
    );
    expect(body.fieldErrors).toEqual([
      {
        field: 'endpointConfig.payloadProfile.kind',
        message:
          'PROFILE_KIND_SWITCHED_OFF (interval_event_json; LEGACY_INTAKE_ENABLED is off)',
      },
    ]);
  });

  it('any plant member reads the capabilities (no role restriction)', async () => {
    const viewer = signToken(app, {
      userId: randomUUID(),
      tenantId,
      role: 'viewer',
    });
    const response = await env.get('intake/capabilities', viewer).expect(200);
    expect(response.body).toEqual({ legacyIntakeEnabled: false });
  });

  it('a stored legacy-kind MQTT connection is parked by the subscriber host, and the feed says so', async () => {
    const id = randomUUID();
    await harness.dataSource.query(
      `INSERT INTO integration_connections (id, tenant_id, source_type, display_name, endpoint_config, config_version, is_active, row_version)
       VALUES ($1, $2, 'mqtt', 'Legacy feed', $3::jsonb, 1, true, 1)`,
      [id, tenantId, JSON.stringify(exampleMqttConfig())],
    );
    const host = app.get(MqttSubscriberHost);
    await host.reconcile();
    await host.heartbeat();
    expect(host.healthOf(id)).toMatchObject({
      connected: false,
      parkedReason: 'legacy_profile_switched_off',
    });
    const [job] = await harness.dataSource.query<
      Array<{ health: Record<string, unknown> }>
    >(
      `SELECT health FROM ingestion_jobs WHERE connection_id = $1 AND scope->>'mode' = 'subscribe'`,
      [id],
    );
    expect(job.health).toMatchObject({
      parkedReason: 'legacy_profile_switched_off',
    });
    const list = await env.get('connections').expect(200);
    const item = (list.body as { items: FeedItem[] }).items.find(
      (candidate) => candidate.id === id,
    );
    expect(item?.feed).toMatchObject({
      status: 'parked',
      label: 'Parked: legacy profile switched off',
    });
    await host.beforeApplicationShutdown();
  });
});
