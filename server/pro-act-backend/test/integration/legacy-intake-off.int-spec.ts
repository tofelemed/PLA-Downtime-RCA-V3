import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { MqttAdapterModule } from '../../src/intake/adapters/mqtt/mqtt-adapter.module';
import { V2Module } from '../../src/v2/v2.module';
import { IntegrationHarness } from './harness';
import { bearer, createIntegrationApp, signToken } from './support/test-app';

/**
 * P3 3.2: with `LEGACY_INTAKE_ENABLED` left at its default (off), attribute mappings are switched off; the MQTT
 * gateway path stays. PI (8.1a), external reports (8.1b) and the contract-v1 MQTT profile kinds (8.1c) are deleted:
 * their cases live in `legacy-intake-removed.int-spec.ts`.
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

  it('the intake capabilities say legacy intake is off', async () => {
    expect(
      (await env.get('intake/capabilities').expect(200)).body,
    ).toMatchObject({ legacyIntakeEnabled: false });
  });

  it('attribute mappings and the field catalog are 404 LEGACY_INTAKE_OFF', async () => {
    for (const path of ['attribute-mappings', 'field-catalog']) {
      const response = await env.get(path).expect(404);
      expect(response.body).toMatchObject({
        code: 'LEGACY_INTAKE_OFF',
        message: 'This intake path is switched off (LEGACY_INTAKE_ENABLED)',
      });
    }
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
});
