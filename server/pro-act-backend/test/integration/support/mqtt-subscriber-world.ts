import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as mqtt from 'mqtt';
import * as request from 'supertest';
import { OutboxRelayService } from '../../../src/common/outbox/outbox-relay.service';
import { MqttSubscriberHost } from '../../../src/intake/adapters/mqtt/host/mqtt-subscriber-host';
import { SubscriptionHealth } from '../../../src/intake/adapters/mqtt/host/subscription-health';
import { MqttAdapterModule } from '../../../src/intake/adapters/mqtt/mqtt-adapter.module';
import { ProductionEventModule } from '../../../src/production-event/production-event.module';
import { V2Module } from '../../../src/v2/v2.module';
import { exampleMqttConfig } from '../../fixtures/mqtt/gateway';
import { IntegrationHarness } from '../harness';
import { EventWorld, seedEventWorld } from './seed-event-world';
import { bearer, createIntegrationApp, signToken } from './test-app';

/** The Compose `mqtt` service (anonymous dev broker); `MQTT_TEST_URL` overrides it. */
export const BROKER_URL = process.env.MQTT_TEST_URL ?? 'mqtt://localhost:1884';

export interface SubscribeJobRow {
  id: string;
  state: string;
  lease_owner: string | null;
  next_run_at: Date | null;
  health: Record<string, unknown>;
  last_observation_at: Date | null;
}

type ConfigOverrides = NonNullable<Parameters<typeof exampleMqttConfig>[0]>;

export interface StopInput {
  eventId: string;
  revision: number;
  start: string;
  end?: string;
  status?: 'OPEN' | 'CLOSED' | 'CANCELLED';
  reasonCode?: string;
  description?: string;
  unitCode?: string;
  publishedAt?: string;
}

export function waitFor(
  predicate: () => Promise<boolean> | boolean,
  what: string,
  timeoutMs = 15_000,
): Promise<void> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = async (): Promise<void> => {
      if (await predicate()) return resolve();
      if (Date.now() - started > timeoutMs) {
        return reject(new Error(`timed out waiting for ${what}`));
      }
      setTimeout(() => void tick(), 50);
    };
    void tick();
  });
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Plan 1.8 step 3 test world: the event world (tenant, units, reason codes), an app with the intake
 * core, signals, the v2 API and the MQTT host (role `all`, timers inert: the tests drive `reconcile()` /
 * `heartbeat()` / the outbox relay themselves), and a QoS 1 publisher on the Compose broker. Since P8 8.1c
 * every connection is a contract 1.0 gateway connection under a per-run topic prefix, so retained messages
 * of earlier runs and a live API's `proact/marun/hdpe/#` connection never interfere.
 */
export class MqttSubscriberWorld {
  readonly harness = new IntegrationHarness();
  readonly site = `s${randomUUID().slice(0, 8)}`;
  /** the gateway topic prefix of this run, `proact/<site>/hdpe` (06 §1.1) */
  readonly prefix = `proact/${this.site}/hdpe`;
  app!: INestApplication;
  world!: EventWorld;
  host!: MqttSubscriberHost;
  admin!: string;
  /** the code of unit A1, the `unit_code` of the messages this world builds */
  unitCode = '';
  /** unset when `start()` failed before the publisher connected (no broker) */
  private publisher?: mqtt.MqttClient;
  private readonly retainedTopics = new Set<string>();

  async start(): Promise<void> {
    await this.harness.start();
    this.world = await seedEventWorld(this.harness.dataSource);
    const [unit] = await this.rows<{ code: string }>(
      `SELECT code FROM units WHERE id = $1`,
      [this.world.unitA1],
    );
    this.unitCode = unit.code;
    this.app = await createIntegrationApp(this.harness, {
      modules: [ProductionEventModule, MqttAdapterModule, V2Module],
    });
    this.host = this.app.get(MqttSubscriberHost);
    this.admin = signToken(this.app, {
      userId: randomUUID(),
      tenantId: this.world.tenantA,
      role: 'TenantAdmin',
    });
    this.publisher = await connectPublisher();
  }

  /** Clears the retained topics and ends the publisher when it connected; the app and harness always close. */
  async stop(): Promise<void> {
    try {
      await this.stopPublisher();
    } finally {
      try {
        await this.app?.close();
      } finally {
        await this.harness.stop();
      }
    }
  }

  private async stopPublisher(): Promise<void> {
    const publisher = this.publisher;
    if (!publisher) return;
    for (const topic of this.retainedTopics) {
      await publisher.publishAsync(topic, '', { qos: 1, retain: true });
    }
    await publisher.endAsync();
  }

  rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    return this.harness.dataSource.query<T[]>(sql, params);
  }

  http(): request.Agent {
    return request(this.app.getHttpServer() as Parameters<typeof request>[0]);
  }

  post(path: string, body: object = {}, token = this.admin): request.Test {
    return this.http()
      .post(`/api/v2/${path}`)
      .set(bearer(token))
      .set('Idempotency-Key', randomUUID())
      .send(body);
  }

  get(path: string, token = this.admin): request.Test {
    return this.http().get(`/api/v2/${path}`).set(bearer(token));
  }

  /** The topic of a message type under this run's prefix (`downtime`, `pla`, `status`, `measurement/<unit>`). */
  topic(suffix: string): string {
    return `${this.prefix}/${suffix}`;
  }

  /** The reference gateway configuration on the Compose broker, scoped to this run's prefix. */
  gatewayConfig(overrides: ConfigOverrides = {}): Record<string, unknown> {
    return exampleMqttConfig({
      mqtt: {
        brokerUrl: BROKER_URL,
        tls: undefined,
        username: 'lab',
        // the floor for a gateway connection (MQTT_SESSION_EXPIRY_SECONDS default)
        sessionExpirySeconds: 86_400,
        topics: [`${this.prefix}/#`],
        ...overrides.mqtt,
      },
      payloadProfile: { topicPrefix: this.prefix, ...overrides.payloadProfile },
    });
  }

  /** A contract 1.0 `downtime_stop` of unit A1 (06 §3.2): OPEN while `end` is absent, else CLOSED. */
  stopMessage(input: StopInput): Record<string, unknown> {
    return {
      schema_version: '1.0',
      message_type: 'downtime_stop',
      event_id: input.eventId,
      event_revision: input.revision,
      published_at: input.publishedAt ?? new Date().toISOString(),
      unit_code: input.unitCode ?? this.unitCode,
      production_date: input.start.slice(0, 10),
      status: input.status ?? (input.end ? 'CLOSED' : 'OPEN'),
      start_time: input.start,
      ...(input.end ? { end_time: input.end } : {}),
      ...(input.reasonCode ? { reason_code: input.reasonCode } : {}),
      description: input.description ?? 'Conveyor belt tripped on overload',
    };
  }

  async createConnection(
    displayName: string,
    endpointConfig: Record<string, unknown>,
    secret?: string,
  ): Promise<string> {
    const response = await this.post('connections', {
      sourceType: 'mqtt',
      displayName,
      endpointConfig,
      ...(secret === undefined ? {} : { secret }),
    });
    // the refusal body names the field: a bare status says nothing when a config stops validating
    expect({
      status: response.status,
      body: response.status === 201 ? null : (response.body as unknown),
    }).toEqual({ status: 201, body: null });
    return (response.body as { id: string }).id;
  }

  /** `PATCH /v2/connections/{id}` under the current `If-Match` (a secret or configuration change bumps the version). */
  async patchConnection(
    connectionId: string,
    body: Record<string, unknown>,
  ): Promise<{ configVersion: number }> {
    const current = await this.get(`connections/${connectionId}`).expect(200);
    const { rowVersion } = current.body as { rowVersion: number };
    const response = await this.http()
      .patch(`/api/v2/connections/${connectionId}`)
      .set(bearer(this.admin))
      .set('If-Match', `"${rowVersion}"`)
      .send(body)
      .expect(200);
    return response.body as { configVersion: number };
  }

  /** The audited actions of a job, oldest first. */
  async jobActions(jobId: string): Promise<string[]> {
    const rows = await this.rows<{ action: string }>(
      `SELECT action FROM ingestion_job_transitions WHERE job_id = $1 ORDER BY created_at, id`,
      [jobId],
    );
    return rows.map((row) => row.action);
  }

  /** Reconciles and waits for the connection's client to be connected and subscribed. */
  async startSubscription(connectionId: string): Promise<SubscribeJobRow> {
    await this.host.reconcile();
    await waitFor(() => {
      const health = this.health(connectionId);
      return health?.connected === true && health.subscribedTopics.length > 0;
    }, `connection ${connectionId} connected and subscribed`);
    await this.host.heartbeat();
    return this.job(connectionId);
  }

  health(connectionId: string): SubscriptionHealth | null {
    return this.host.healthOf(connectionId);
  }

  async job(connectionId: string): Promise<SubscribeJobRow> {
    const [row] = await this.rows<SubscribeJobRow>(
      `SELECT id, state, lease_owner, next_run_at, health, last_observation_at FROM ingestion_jobs
        WHERE connection_id = $1 AND scope->>'mode' = 'subscribe' ORDER BY created_at DESC LIMIT 1`,
      [connectionId],
    );
    return row;
  }

  async publish(
    topic: string,
    payload: unknown,
    options: { retain?: boolean } = {},
  ): Promise<void> {
    const body =
      typeof payload === 'string' || Buffer.isBuffer(payload)
        ? payload
        : JSON.stringify(payload);
    if (!this.publisher) throw new Error('the publisher is not connected');
    if (options.retain) this.retainedTopics.add(topic);
    await this.publisher.publishAsync(topic, body, {
      qos: 1,
      retain: options.retain ?? false,
    });
  }

  /** Publishes every pending outbox message (normalisation runs in-process). */
  async relay(): Promise<void> {
    const relay = this.app.get(OutboxRelayService);
    while ((await relay.relayBatch()).published > 0);
  }

  /** A rate signal in tonnes bound to `sourceKey` on the connection. */
  async registerSignal(
    connectionId: string,
    sourceKey: string,
    unitId: string,
  ): Promise<string> {
    const id = randomUUID();
    await this.rows(
      `INSERT INTO signals (id, tenant_id, row_version, connection_id, name, source_key, source_binding, unit_id,
              semantic_type, canonical_uom, rate_timebase, interpolation, max_gap_seconds, reset_policy,
              quality_policy, is_authority, effective_from, version)
       VALUES ($1, $2, 1, $3, $4::text, $4::text, '{}', $5, 'rate', 't', 'h', 'step', 3600, 'none', '{}', false, '2026-01-01T00:00:00Z', 1)`,
      [id, this.world.tenantA, connectionId, sourceKey, unitId],
    );
    return id;
  }

  async rawOutcomes(sourceObjectId: string): Promise<string[]> {
    const rows = await this.rows<{ outcome: string }>(
      `SELECT outcome FROM raw_observations WHERE source_object_id = $1 ORDER BY received_at, id`,
      [sourceObjectId],
    );
    return rows.map((row) => row.outcome);
  }

  async openExceptions(connectionId: string): Promise<
    Array<{
      error_code: string;
      source_object_id: string;
      occurrences: number;
      detail: Record<string, unknown>;
    }>
  > {
    return this.rows(
      `SELECT error_code, source_object_id, occurrences, detail FROM ingestion_exceptions
        WHERE connection_id = $1 AND state = 'open' ORDER BY first_seen`,
      [connectionId],
    );
  }
}

/** A fresh gateway stop id under the profile's `MRN-HDPE-` prefix (06 §2.2). */
export function stopEventId(): string {
  return `MRN-HDPE-EXT1-DT-${randomUUID().slice(0, 8).toUpperCase()}`;
}

/** The raw and event key of a gateway stop: `downtime:<event_id>`. */
export function stopKey(eventId: string): string {
  return `downtime:${eventId}`;
}

/** A timestamp shortly before "now" (the gateway refuses a stop older than its time rules or in the future). */
export function recentIso(minutesAgo: number): string {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

function connectPublisher(): Promise<mqtt.MqttClient> {
  const client = mqtt.connect(BROKER_URL, {
    clientId: `test-pub-${randomUUID().slice(0, 8)}`,
    clean: true,
    protocolVersion: 5,
    reconnectPeriod: 0,
    connectTimeout: 5_000,
    manualConnect: true,
  });
  return new Promise((resolve, reject) => {
    client.once('connect', () => resolve(client));
    client.once('error', reject);
    client.connect();
  });
}
