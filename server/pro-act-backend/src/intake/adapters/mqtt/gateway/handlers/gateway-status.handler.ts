import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CanonicalEnvelope } from '../../../../envelope/canonical-envelope';
import {
  NormalizationHandler,
  NormalizationHandlerRegistry,
  NormalizationInput,
  NormalizationResult,
} from '../../../../normalization/normalization-handler';
import { GatewayStatus } from '../entities/gateway-status.entity';
import { GatewayStatusMessage } from '../message-types/gateway-status';
import { gatewayMessageOf, isGatewayEnvelope } from './gateway-message';

const COLUMNS = `"tenant_id", "row_version", "connection_id", "gateway_id", "boot_id", "state", "published_at",
  "received_at", "heartbeat_interval_s", "pi_connected", "buffered_messages", "offline_since"`;
const CONFLICT = `ON CONFLICT ("tenant_id", "connection_id", "gateway_id") DO UPDATE SET`;
const TOUCH = `"row_version" = s."row_version" + 1, "updated_at" = now()`;

/**
 * A heartbeat: everything it says, received now, no longer offline — unless it was published before the stored row,
 * whatever its boot (a late copy, a replay, or a delayed heartbeat of an older boot never moves the health back; P3
 * 3.7, "health must not lie"; across boots since the P3 fix wave). Intake orders status messages by `published_at`
 * as well; this guard also holds after identity pruning and on a replay.
 */
const UPSERT_ONLINE = `INSERT INTO "gateway_status" AS s (${COLUMNS})
  VALUES ($1, 1, $2, $3, $4, 'ONLINE', $5, $6, $7, $8, $9, NULL)
  ${CONFLICT} "state" = 'ONLINE', "boot_id" = EXCLUDED."boot_id", "published_at" = EXCLUDED."published_at",
    "received_at" = EXCLUDED."received_at", "heartbeat_interval_s" = EXCLUDED."heartbeat_interval_s",
    "pi_connected" = EXCLUDED."pi_connected", "buffered_messages" = EXCLUDED."buffered_messages",
    "offline_since" = NULL, ${TOUCH}
  WHERE EXCLUDED."published_at" >= s."published_at"`;

/**
 * A Last Will: offline since its receive time, unless this boot is already offline (a later copy keeps the first
 * time). The last heartbeat's times, interval and PI facts stay: the Will's `published_at` is its connect time. A
 * first row from a Will (no heartbeat stored yet) takes the Will's own times. The Will of another boot that connected
 * before the stored heartbeat was published belongs to an older boot and changes nothing.
 */
const UPSERT_OFFLINE = `INSERT INTO "gateway_status" AS s (${COLUMNS})
  VALUES ($1, 1, $2, $3, $4, 'OFFLINE', $5, $6, $7, $8, $9, $6)
  ${CONFLICT} "state" = 'OFFLINE', "boot_id" = EXCLUDED."boot_id",
    "offline_since" = CASE WHEN s."state" = 'OFFLINE' AND s."boot_id" = EXCLUDED."boot_id"
      THEN s."offline_since" ELSE EXCLUDED."offline_since" END, ${TOUCH}
  WHERE NOT (s."boot_id" <> EXCLUDED."boot_id" AND EXCLUDED."published_at" < s."published_at")`;

/**
 * Normaliser of `gateway_status` (06 §3.4): one row per gateway and connection (`gateway_status`), the feed's
 * health — never a stop, so it touches no event (T11). `ONLINE` records the heartbeat with the packet's receive
 * time; `OFFLINE` (the Last Will) marks the gateway offline from the packet's receive time and leaves the last
 * heartbeat's `received_at`, from which the feed monitor (3.7) counts 3 × `heartbeat_interval_s`.
 */
@Injectable()
export class GatewayStatusHandler
  implements NormalizationHandler, OnModuleInit
{
  readonly name = 'gateway-status';

  constructor(
    private readonly registry: NormalizationHandlerRegistry,
    @InjectRepository(GatewayStatus)
    private readonly statuses: Repository<GatewayStatus>,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  supports(envelope: CanonicalEnvelope): boolean {
    return isGatewayEnvelope(envelope, 'gateway_status');
  }

  async handle(input: NormalizationInput): Promise<NormalizationResult> {
    const { envelope } = input;
    const message = gatewayMessageOf<GatewayStatusMessage>(
      envelope,
      'gateway_status',
    );
    const online = message.state === 'ONLINE';
    await this.statuses.query(online ? UPSERT_ONLINE : UPSERT_OFFLINE, [
      envelope.tenantId,
      envelope.connectionId,
      message.gatewayId,
      message.bootId,
      new Date(message.publishedAt),
      new Date(envelope.receivedAt),
      message.heartbeatIntervalS,
      message.piConnected,
      message.bufferedMessages,
    ]);
    return {
      status: 'applied',
      outcome: online ? 'gateway_online' : 'gateway_offline',
      canonicalEventId: null,
      detail: { gatewayId: message.gatewayId, bootId: message.bootId },
    };
  }
}
