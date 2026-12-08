import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { MqttAdapterModule } from '../../src/intake/adapters/mqtt/mqtt-adapter.module';
import { IntakeService } from '../../src/intake/intake.service';
import { ProductionEventModule } from '../../src/production-event/production-event.module';
import { V2Module } from '../../src/v2/v2.module';
import { HDPE_GATEWAY_PROFILE } from '../fixtures/mqtt/gateway';
import { IntegrationHarness } from './harness';
import { insertConnection } from './support/intake-fixtures';
import { EventWorld, seedEventWorld } from './support/seed-event-world';
import { bearer, createIntegrationApp, signToken } from './support/test-app';
import { resetAppConfigForTests } from '../../src/config/app-config';

// P3 3.2: this suite drives a legacy intake path (switched off by default); before the world starts
process.env.LEGACY_INTAKE_ENABLED = 'true';
resetAppConfigForTests();

/** A past day that can never be today (quarantined test frame). */
const PAST = (minute: number) => new Date(Date.UTC(2026, 2, 2, 6, minute));

const PASSWORD = 'console-test-only';
const BROKER = 'mqtts://console.test:8883';
/** A gateway connection's endpoint configuration on `brokerUrl` (P3 profile; the password is the secret). */
const gatewayConfig = (
  mqtt: Record<string, unknown> = {},
): Record<string, unknown> => ({
  mqtt: { brokerUrl: BROKER, username: 'console', ...mqtt },
  payloadProfile: HDPE_GATEWAY_PROFILE,
});

/**
 * Plan 3.7 backend additions for the integration console: PATCH /connections/{id} (write-only secret,
 * If-Match, configVersion), POST /attribute-mappings/preview (TimeSpan → 900 s, draft rules) and the
 * role-gated raw payload of an ingestion exception. On a gateway connection since P8 8.1a (PI and its
 * sample route are gone); a stored PI row is read-only.
 */
describe('integration console API (plan 3.7)', () => {
  const harness = new IntegrationHarness();
  let app: INestApplication;
  let world: EventWorld;
  let admin: string;
  let analyst: string;
  let foreign: string;
  let mqttConnection: string;
  const rows = <T>(sql: string, params: unknown[] = []): Promise<T[]> =>
    harness.dataSource.query<T[]>(sql, params);
  const http = () => request(app.getHttpServer());
  const post = (path: string, token: string, body: object) =>
    http()
      .post(`/api/v2/${path}`)
      .set(bearer(token))
      .set('Idempotency-Key', randomUUID())
      .send(body);

  beforeAll(async () => {
    await harness.start();
    world = await seedEventWorld(harness.dataSource);
    app = await createIntegrationApp(harness, {
      modules: [ProductionEventModule, MqttAdapterModule, V2Module],
    });
    admin = signToken(app, {
      userId: randomUUID(),
      tenantId: world.tenantA,
      role: 'TenantAdmin',
    });
    analyst = signToken(app, { userId: randomUUID(), tenantId: world.tenantA });
    foreign = signToken(app, {
      userId: randomUUID(),
      tenantId: world.tenantB,
      role: 'TenantAdmin',
    });
    const created = await post('connections', admin, {
      sourceType: 'mqtt',
      displayName: 'Console gateway',
      endpointConfig: gatewayConfig(),
      secret: PASSWORD,
      isActive: false,
    }).expect(201);
    mqttConnection = (created.body as { id: string }).id;
  });

  afterAll(async () => {
    await app?.close();
    await harness.stop();
  });

  const current = async (id: string) =>
    (
      await http()
        .get(`/api/v2/connections/${id}`)
        .set(bearer(admin))
        .expect(200)
    ).body as { rowVersion: number; configVersion: number; hasSecret: boolean };

  describe('PATCH /connections/{id}', () => {
    it('needs If-Match, rejects stale revisions, writers only, foreign ids 404', async () => {
      const patch = (token: string, ifMatch?: string) => {
        const call = http()
          .patch(`/api/v2/connections/${mqttConnection}`)
          .set(bearer(token));
        return (ifMatch ? call.set('If-Match', ifMatch) : call).send({
          displayName: 'renamed',
        });
      };
      await patch(admin).expect(428);
      const { rowVersion } = await current(mqttConnection);
      await patch(admin, `"${rowVersion + 5}"`).expect(412);
      await patch(analyst, `"${rowVersion}"`).expect(403);
      await patch(foreign, `"${rowVersion}"`).expect(404);
    });

    it('replaces the secret write-only, bumps configVersion, rejects credentials in the config', async () => {
      const before = await current(mqttConnection);
      const response = await http()
        .patch(`/api/v2/connections/${mqttConnection}`)
        .set(bearer(admin))
        .set('If-Match', `"${before.rowVersion}"`)
        .send({ displayName: 'Console gateway', secret: 'rotated-test-only' })
        .expect(200);
      const body = response.body as {
        configVersion: number;
        hasSecret: boolean;
        rowVersion: number;
      };
      expect(JSON.stringify(body)).not.toContain('rotated-test-only');
      expect(body).toMatchObject({
        hasSecret: true,
        configVersion: before.configVersion + 1,
      });
      const [secret] = await rows<{ ciphertext: string }>(
        `SELECT s.ciphertext FROM secrets s JOIN integration_connections c ON c.secret_ref = 'secrets:' || s.id WHERE c.id = $1`,
        [mqttConnection],
      );
      expect(secret.ciphertext).not.toContain('rotated-test-only');

      const leaked = await http()
        .patch(`/api/v2/connections/${mqttConnection}`)
        .set(bearer(admin))
        .set('If-Match', `"${body.rowVersion}"`)
        .send({ endpointConfig: { ...gatewayConfig(), token: 'x' } })
        .expect(422);
      expect((leaked.body as { code: string }).code).toBe('SECRET_IN_CONFIG');

      const restored = await http()
        .patch(`/api/v2/connections/${mqttConnection}`)
        .set(bearer(admin))
        .set('If-Match', `"${body.rowVersion}"`)
        .send({ secret: PASSWORD })
        .expect(200);
      expect((restored.body as { configVersion: number }).configVersion).toBe(
        before.configVersion + 2,
      );
    });
    it('requires the credential again when the endpoint target changes (422 SECRET_REQUIRED)', async () => {
      const before = await current(mqttConnection);
      const moved = await http()
        .patch(`/api/v2/connections/${mqttConnection}`)
        .set(bearer(admin))
        .set('If-Match', `"${before.rowVersion}"`)
        .send({
          endpointConfig: gatewayConfig({
            brokerUrl: 'mqtts://attacker.example:8883',
          }),
        })
        .expect(422);
      expect((moved.body as { code: string }).code).toBe('SECRET_REQUIRED');
      const otherUser = await http()
        .patch(`/api/v2/connections/${mqttConnection}`)
        .set(bearer(admin))
        .set('If-Match', `"${before.rowVersion}"`)
        .send({ endpointConfig: gatewayConfig({ username: 'someone-else' }) })
        .expect(422);
      expect((otherUser.body as { code: string }).code).toBe('SECRET_REQUIRED');
      expect(await current(mqttConnection)).toEqual(before);
    });
    it('refuses payloadProfilePatch on a non-MQTT connection (422 PROFILE_PATCH_UNSUPPORTED)', async () => {
      const rest = await insertConnection(harness.dataSource, world.tenantA);
      const { rowVersion, configVersion } = await current(rest);
      const refused = await http()
        .patch(`/api/v2/connections/${rest}`)
        .set(bearer(admin))
        .set('If-Match', `"${rowVersion}"`)
        .send({
          payloadProfilePatch: { valueMaps: { state: { RUN: 'running' } } },
        })
        .expect(422);
      expect(refused.body).toMatchObject({
        code: 'PROFILE_PATCH_UNSUPPORTED',
        fieldErrors: [{ field: 'payloadProfilePatch' }],
      });
      expect((await current(rest)).configVersion).toBe(configVersion);
    });

    it('a stored PI row is read-only: activating or reconfiguring it is 422 SOURCE_TYPE_REMOVED (P8 8.1a)', async () => {
      const stored = await insertConnection(
        harness.dataSource,
        world.tenantA,
        'pi_web_api',
      );
      await rows(
        `UPDATE integration_connections SET is_active = false WHERE id = $1`,
        [stored],
      );
      const patch = (body: object) =>
        http()
          .patch(`/api/v2/connections/${stored}`)
          .set(bearer(admin))
          .set('If-Match', '"1"')
          .send(body);
      for (const body of [
        { isActive: true },
        { endpointConfig: { piWebApiUrl: 'https://pi.plant.test/piwebapi' } },
      ]) {
        const refused = await patch(body).expect(422);
        expect((refused.body as { code: string }).code).toBe(
          'SOURCE_TYPE_REMOVED',
        );
      }
      expect((await current(stored)).rowVersion).toBe(1);
    });
  });

  describe('POST /attribute-mappings/preview', () => {
    const sample = {
      templateName: 'Production Loss',
      attributes: { Duration: '00:15:00', Quantity: '12.5', ReasonCode: 'X' },
      startTime: PAST(0).toISOString(),
      endTime: PAST(15).toISOString(),
    };

    it('shows the default rule problem, then 900 s with a TimeSpan draft; viewers may preview', async () => {
      const defaults = await post(
        'attribute-mappings/preview',
        analyst,
        sample,
      ).expect(200);
      const plain = defaults.body as {
        diagnostics: Array<{ code: string }>;
        columns: Record<string, unknown>;
        durationSeconds: number;
      };
      expect(plain.diagnostics.map((entry) => entry.code)).toContain(
        'DURATION_UNPARSEABLE',
      );
      expect(plain.columns.quantity).toBe(12.5);
      expect(plain.durationSeconds).toBe(900);

      const drafted = await post('attribute-mappings/preview', analyst, {
        ...sample,
        fieldRules: [
          {
            sourceAttr: 'Duration',
            targetField: 'suppliedDurationSeconds',
            type: 'duration',
            unit: 'timespan',
          },
        ],
      }).expect(200);
      const body = drafted.body as {
        facts: Record<string, unknown>;
        diagnostics: unknown[];
        draftFields: string[];
        eventType: string;
      };
      expect(body.facts.suppliedDurationSeconds).toBe(900);
      expect(body.diagnostics).toEqual([]);
      expect(body.draftFields).toEqual(['suppliedDurationSeconds']);
      expect(body.eventType).toBe('ProductionLoss');
      const stored = await rows<{ count: string }>(
        `SELECT count(*) FROM attribute_mapping_versions WHERE tenant_id = $1`,
        [world.tenantA],
      );
      expect(Number(stored[0].count)).toBe(0);
    });

    it('rejects draft rules the catalog does not accept (422 INVALID_FIELD_RULES)', async () => {
      const response = await post('attribute-mappings/preview', admin, {
        ...sample,
        fieldRules: [
          {
            sourceAttr: 'Duration',
            targetField: 'suppliedDurationSeconds',
            type: 'duration',
          },
        ],
      }).expect(422);
      expect((response.body as { code: string }).code).toBe(
        'INVALID_FIELD_RULES',
      );
    });
  });

  describe('ingestion exception raw payload', () => {
    it('is visible (redacted of credential keys) to integration writers only', async () => {
      const binding = { tenantId: world.tenantA, connectionId: mqttConnection };
      const objectId = `invalid:console-${randomUUID()}`;
      await app.get(IntakeService).quarantineDelivery(binding, {
        messageId: objectId,
        sourceObjectId: objectId,
        errorCode: 'schema_invalid',
        detail: { pointer: '/unit_code' },
        payload: {
          topic: 'proact/marun/hdpe/downtime',
          body: { event_id: objectId, apiToken: 'not-for-display' },
        },
        payloadHash: `sha256:${'0'.repeat(64)}`,
        mappingVersion: 1,
        correlationId: 'console-test',
        receivedAt: PAST(20),
      });
      const [exception] = await rows<{ id: string }>(
        `SELECT id FROM ingestion_exceptions WHERE source_object_id = $1`,
        [objectId],
      );
      const detail = (token: string) =>
        http()
          .get(`/api/v2/ingestion-exceptions/${exception.id}`)
          .set(bearer(token))
          .expect(200);

      const forAnalyst = (await detail(analyst)).body as {
        errorCode: string;
        raw: { payloadVisible: boolean; payload: unknown };
      };
      expect(forAnalyst.errorCode).toBe('schema_invalid');
      expect(forAnalyst.raw).toMatchObject({
        payloadVisible: false,
        payload: null,
      });
      const forAdmin = (await detail(admin)).body as {
        raw: { payloadVisible: boolean; payload: unknown };
      };
      expect(forAdmin.raw.payloadVisible).toBe(true);
      const text = JSON.stringify(forAdmin.raw.payload);
      expect(text).toContain(objectId);
      expect(text).toContain('[redacted]');
      expect(text).not.toContain('not-for-display');
    });
  });
});
