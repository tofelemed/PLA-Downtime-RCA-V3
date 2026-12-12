import { Type } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { InboxOutcome } from '../../../src/common/outbox/inbox.service';
import { DecodeInput } from '../../../src/intake/adapters/mqtt/decode-result';
import { plantTimeZoneOf } from '../../../src/intake/adapters/mqtt/gateway/gateway-profile';
import { GatewayArrivals } from '../../../src/intake/adapters/mqtt/gateway/monitoring/gateway-arrivals';
import { rejectedDeliveryOf } from '../../../src/intake/adapters/mqtt/host/decode-quarantine';
import { MqttAdapterModule } from '../../../src/intake/adapters/mqtt/mqtt-adapter.module';
import { parseMqttConfig } from '../../../src/intake/adapters/mqtt/mqtt-config';
import { decodeMqttMessage } from '../../../src/intake/adapters/mqtt/profiles';
import { IntakeService } from '../../../src/intake/intake.service';
import { AcceptResult } from '../../../src/intake/intake.types';
import { NormalizationResult } from '../../../src/intake/normalization/normalization-handler';
import { NormalizationService } from '../../../src/intake/normalization/normalization.service';
import { ReasonCode } from '../../../src/reason-code/reason-code.entity';
import {
  contractSample,
  gatewayPacket,
  HDPE_GATEWAY_PROFILE,
  withPublishedAt,
} from '../../fixtures/mqtt/gateway';
import { GatewayWorldReads } from './gateway-world-reads';

export interface DeliverOptions {
  /** the packet's receive time (default `WORLD_NOW + 1 s`) */
  receivedAt?: string;
  /** the delivering connection (default connection A) */
  connectionId?: string;
  /** the packet's retain flag (default: only status topics are retained, 06 §1.2) */
  retained?: boolean;
}

export interface Delivery {
  accepted: AcceptResult;
  /** the inline normalisation; null when nothing was requested (decode failure, duplicate, stale …) */
  outcome: InboxOutcome<NormalizationResult> | null;
}

/** Further reason codes of the gateway samples, created as copies of R1 (`MECH-VIBRATION`). */
const REASON_COPIES = ['SPEED-LOSS', 'FEED-STARVED', 'PROC-SCREEN'] as const;

/**
 * World of the MQTT gateway integration specs (P3): the accounting world with tenant A as the HDPE-TRAIN plant of
 * the gateway samples — zone Asia/Tehran, unit A1 `Extruder1` (profile uom t), unit A2 `POLY1`, asset A1 `EXT1-GP`, reason
 * R1 `MECH-VIBRATION` plus `SPEED-LOSS`, `FEED-STARVED`, `PROC-SCREEN`, product P1 `HD5502` — and two gateway
 * connections with `HDPE_GATEWAY_PROFILE`: A on `mqtts://broker.test:8883` and B, a second site's gateway, on
 * `mqtts://broker-b.test:8883` (the same broker and topics would be refused 422 `DUPLICATE_FEED`). `deliver` runs a
 * packet the way the subscriber does (decode → accept, or quarantine a decode failure → `GatewayArrivals`) and
 * normalises inline. The
 * clock is fixed (`WORLD_NOW`), so no spec ages into a time rule. Test data only.
 */
export class GatewayWorld extends GatewayWorldReads {
  static readonly WORLD_NOW = new Date('2026-11-06T00:00:00Z');
  connection = '';
  connectionB = '';
  extruder1 = '';
  poly1 = '';
  /** reason code → id */
  reasons: Record<string, string> = {};

  protected extraModules(): Array<Type<unknown>> {
    return [MqttAdapterModule];
  }

  async start(): Promise<void> {
    await super.start();
    await this.seedHdpePlant();
    this.connection = await this.gatewayConnection(
      'HDPE gateway',
      'mqtts://broker.test:8883',
    );
    this.connectionB = await this.gatewayConnection(
      'HDPE gateway, site B',
      'mqtts://broker-b.test:8883',
    );
  }

  /**
   * Sample `n` with `change` applied. A measurement sample is published at `WORLD_NOW`; a `pla` / `downtime` sample
   * has no `published_at` (`docs/MQTT_PAYLOADS_FOR_OT.md`).
   */
  fresh(
    n: number,
    change: Record<string, unknown> = {},
  ): Record<string, unknown> {
    const message = { ...contractSample(n), ...change };
    return message.message_type === 'measurement'
      ? withPublishedAt(message, GatewayWorld.WORLD_NOW)
      : message;
  }

  async deliver(
    topic: string,
    payload: unknown,
    opts: DeliverOptions = {},
  ): Promise<Delivery> {
    const connectionId = opts.connectionId ?? this.connection;
    const input = await this.packetOf(topic, payload, connectionId, opts);
    const decoded = decodeMqttMessage(input);
    const binding = { tenantId: this.world.tenantA, connectionId };
    const intake = this.app.get(IntakeService);
    const arrivals = this.app.get(GatewayArrivals);
    if (!decoded.ok) {
      const rejected = rejectedDeliveryOf(input, decoded);
      const accepted = await intake.quarantineDelivery(binding, rejected);
      await arrivals.afterPersist(input, decoded, accepted);
      return { accepted, outcome: null };
    }
    const accepted = await intake.accept(binding, decoded.envelope);
    await arrivals.afterPersist(input, decoded, accepted);
    const outcome = accepted.ticket
      ? await this.app.get(NormalizationService).normalize(accepted.ticket)
      : null;
    return { accepted, outcome };
  }

  /** The packet as the subscriber builds it: the stored configuration and version, the plant zone. */
  async packetOf(
    topic: string,
    payload: unknown,
    connectionId: string,
    opts: DeliverOptions,
  ): Promise<DecodeInput> {
    const [row] = await this.rows<{
      endpoint_config: Record<string, unknown>;
      config_version: number;
    }>(
      `SELECT "endpoint_config", "config_version" FROM "integration_connections" WHERE "id" = $1`,
      [connectionId],
    );
    const receivedAt =
      opts.receivedAt ??
      new Date(GatewayWorld.WORLD_NOW.getTime() + 1000).toISOString();
    const packet = gatewayPacket(topic, payload, receivedAt, {
      tenantId: this.world.tenantA,
      connectionId,
      configVersion: row.config_version,
      plantTimeZone: await plantTimeZoneOf(
        this.harness.dataSource.manager,
        this.world.tenantA,
      ),
      config: parseMqttConfig(row.endpoint_config),
    });
    return { ...packet, retained: opts.retained ?? packet.retained };
  }

  /** The current actuals run's result row of the period's slice (3.8b). */
  async currentSliceActuals(
    periodId: string,
  ): Promise<{ gross: string | null; method: string | null }> {
    const [row] = await this.rows<{
      gross: string | null;
      method: string | null;
    }>(
      `SELECT r."gross"::text AS "gross", r."method"
         FROM "actuals_results" r
         JOIN "production_periods" p ON p."current_actuals_run_id" = r."actuals_run_id"
        WHERE p."id" = $1`,
      [periodId],
    );
    if (!row) throw new Error(`no current actuals of period ${periodId}`);
    return row;
  }

  /**
   * Drops the `raw_observations` partitions whose upper bound is at or before `at`, as raw retention does
   * (3.8b). Changes the file's cloned database for good: single-test files only.
   */
  dropRawPartitionsBefore(at: Date): Promise<void> {
    return this.dropPartitionsBefore('raw_observations', at);
  }

  /** Drops the `measurement_samples` partitions whose upper bound is at or before `at`, as sample retention does. */
  dropSamplePartitionsBefore(at: Date): Promise<void> {
    return this.dropPartitionsBefore('measurement_samples', at);
  }

  private async dropPartitionsBefore(
    parent: 'raw_observations' | 'measurement_samples',
    at: Date,
  ): Promise<void> {
    const old = await this.rows<{ name: string }>(
      `SELECT "name" FROM (
         SELECT c."relname" AS "name",
                (regexp_match(pg_get_expr(c."relpartbound", c."oid"), 'TO \\(''([^'']+)''\\)'))[1]::timestamptz AS "upper"
           FROM pg_inherits i JOIN pg_class c ON c."oid" = i."inhrelid"
          WHERE i."inhparent" = $2::regclass) p
        WHERE p."upper" <= $1`,
      [at, parent],
    );
    for (const { name } of old) await this.rows(`DROP TABLE "${name}"`);
  }

  private async gatewayConnection(
    displayName: string,
    brokerUrl: string,
  ): Promise<string> {
    const response = await this.post('connections', {
      sourceType: 'mqtt',
      displayName,
      endpointConfig: {
        mqtt: { brokerUrl },
        payloadProfile: HDPE_GATEWAY_PROFILE,
      },
    }).expect(201);
    return (response.body as { id: string }).id;
  }

  private async seedHdpePlant(): Promise<void> {
    const { tenantA, unitA1, unitA2, assetA1, reasonR1 } = this.world;
    this.extruder1 = unitA1;
    this.poly1 = unitA2;
    const updates: Array<[string, string, string]> = [
      [
        `UPDATE "tenants" SET "timezone" = $2 WHERE "id" = $1`,
        tenantA,
        'Asia/Tehran',
      ],
      [`UPDATE "units" SET "code" = $2 WHERE "id" = $1`, unitA1, 'Extruder1'],
      [`UPDATE "units" SET "code" = $2 WHERE "id" = $1`, unitA2, 'POLY1'],
      [`UPDATE "assets" SET "code" = $2 WHERE "id" = $1`, assetA1, 'EXT1-GP'],
      [
        `UPDATE "reason_codes" SET "code" = $2 WHERE "id" = $1`,
        reasonR1,
        'MECH-VIBRATION',
      ],
      [
        `UPDATE "products" SET "code" = $2 WHERE "id" = $1`,
        this.products.p1,
        'HD5502',
      ],
    ];
    for (const [sql, id, value] of updates) await this.rows(sql, [id, value]);
    this.reasons = { 'MECH-VIBRATION': reasonR1 };
    for (const code of REASON_COPIES) {
      const id = randomUUID();
      await this.harness.dataSource.getRepository(ReasonCode).insert({
        id,
        code,
        name: code,
        isActive: true,
        tenantId: tenantA,
      });
      this.reasons[code] = id;
    }
  }
}
