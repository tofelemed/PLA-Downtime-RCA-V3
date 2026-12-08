import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { MqttSubscriberHost } from '../../src/intake/adapters/mqtt/host/mqtt-subscriber-host';
import { MqttAdapterModule } from '../../src/intake/adapters/mqtt/mqtt-adapter.module';
import { exampleMqttConfig } from '../../src/intake/adapters/mqtt/mqtt-config.example';
import { HDPE_GATEWAY_PROFILE } from '../fixtures/mqtt/gateway';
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

/**
 * P3 3.2: with `LEGACY_INTAKE_ENABLED` left at its default (off), external reports, attribute mappings and the
 * legacy MQTT profile kinds are switched off; the MQTT gateway path stays. The flag-on cases live in the legacy
 * suites (each sets the flag in its first lines), so this file holds only the off cases. PI went in P8 8.1a
 * (`legacy-intake-removed.int-spec.ts`).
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

  it('external reports are 404 LEGACY_INTAKE_OFF', async () => {
    const reports = await env.get('external-production-reports').expect(404);
    expect((reports.body as Refusal).code).toBe('LEGACY_INTAKE_OFF');
    expect(
      (await env.get('intake/capabilities').expect(200)).body,
    ).toMatchObject({ legacyIntakeEnabled: false });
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
    expect(response.body).toMatchObject({
      legacyIntakeEnabled: false,
      gateway: {
        schemaVersion: '1.0',
        messageTypes: [
          {
            messageType: 'pla_declared',
            topic: '<prefix>/pla',
            retained: false,
          },
          { messageType: 'downtime_stop', topic: '<prefix>/downtime' },
          {
            messageType: 'measurement',
            topic: '<prefix>/measurement/{unit_code}',
          },
          {
            messageType: 'gateway_status',
            topic: '<prefix>/status',
            retained: true,
          },
        ],
      },
    });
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

  it('a stored legacy-kind connection is no duplicate-feed peer: a gateway connection on its broker and topics saves (P3 3.3a)', async () => {
    const broker = 'mqtts://broker.test:8883';
    await harness.dataSource.query(
      `INSERT INTO integration_connections (id, tenant_id, source_type, display_name, endpoint_config, config_version, is_active, row_version)
       VALUES ($1, $2, 'mqtt', 'Legacy HDPE feed', $3::jsonb, 1, true, 1)`,
      [
        randomUUID(),
        tenantId,
        JSON.stringify(
          exampleMqttConfig({
            mqtt: { brokerUrl: broker, topics: ['proact/marun/hdpe/#'] },
          }),
        ),
      ],
    );
    const gateway = {
      sourceType: 'mqtt',
      displayName: 'HDPE gateway',
      endpointConfig: {
        mqtt: { brokerUrl: broker, topics: ['proact/marun/hdpe/#'] },
        payloadProfile: HDPE_GATEWAY_PROFILE,
      },
    };
    const saved = await env.post('connections', gateway).expect(201);
    // a gateway peer still counts, here through its default topic filter proact/marun/hdpe/#
    const copy = await env
      .post('connections', {
        ...gateway,
        displayName: 'HDPE gateway copy',
        endpointConfig: {
          ...gateway.endpointConfig,
          mqtt: { brokerUrl: broker },
        },
      })
      .expect(422);
    expect((copy.body as Refusal).code).toBe('DUPLICATE_FEED');
    // this test tenant has no time zone: the gateway subscription refuses to start and says why
    const host = app.get(MqttSubscriberHost);
    await host.reconcile();
    await host.heartbeat();
    expect(host.healthOf((saved.body as { id: string }).id)).toMatchObject({
      connected: false,
      connectionError: 'plant time zone missing',
    });
    await host.beforeApplicationShutdown();
  });
});
