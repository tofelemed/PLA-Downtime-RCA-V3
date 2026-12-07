import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { AcceptResult, AcceptStatus } from '../../../../intake.types';
import { DecodeInput, DecodeResult } from '../../decode-result';
import { recordGatewayPersist } from './gateway-metrics';

/** One accepted gateway delivery of a connection, message type and unit. */
export interface FeedArrival {
  tenantId: string;
  connectionId: string;
  messageType: string;
  /** '' for `gateway_status` */
  unitCode: string;
  /** the message's `event_id` (status: the gateway id) */
  eventId: string;
  publishedAt: Date;
  receivedAt: Date;
}

/** Statuses under which a delivery brought new content (an arrival of the feed). */
const ARRIVED: ReadonlySet<AcceptStatus> = new Set(['accepted', 'revision']);

/**
 * Upsert of the connection's newest arrival per message type and unit (`gateway_feed_arrivals`): the count always
 * grows; the last times and event id move only for a delivery received no earlier than the stored one.
 */
const UPSERT_ARRIVAL = `INSERT INTO "gateway_feed_arrivals" AS a ("tenant_id", "row_version", "connection_id",
    "message_type", "unit_code", "last_received_at", "last_published_at", "last_event_id", "messages")
  VALUES ($1, 1, $2, $3, $4, $5, $6, $7, 1)
  ON CONFLICT ("tenant_id", "connection_id", "message_type", "unit_code") DO UPDATE SET
    "last_published_at" = CASE WHEN EXCLUDED."last_received_at" >= a."last_received_at"
      THEN EXCLUDED."last_published_at" ELSE a."last_published_at" END,
    "last_event_id" = CASE WHEN EXCLUDED."last_received_at" >= a."last_received_at"
      THEN EXCLUDED."last_event_id" ELSE a."last_event_id" END,
    "last_received_at" = GREATEST(a."last_received_at", EXCLUDED."last_received_at"),
    "messages" = a."messages" + 1, "row_version" = a."row_version" + 1, "updated_at" = now()`;

export async function recordArrival(
  manager: EntityManager,
  arrival: FeedArrival,
): Promise<void> {
  await manager.query(UPSERT_ARRIVAL, [
    arrival.tenantId,
    arrival.connectionId,
    arrival.messageType,
    arrival.unitCode,
    arrival.receivedAt,
    arrival.publishedAt,
    arrival.eventId,
  ]);
}

/** The gateway facts of a decoded envelope (`sourceControls.mqtt`, set by the gateway decoder), or null. */
function gatewayFactsOf(decoded: DecodeResult): {
  messageType: string;
  unitCode: string;
  eventId: string;
  publishedAt: Date | null;
} | null {
  if (!decoded.ok) return null;
  const controls = decoded.envelope.sourceControls?.mqtt;
  const messageType = controls?.messageType;
  if (typeof messageType !== 'string') return null;
  const eventId = controls?.eventId ?? controls?.gatewayId;
  const publishedAt = controls?.publishedAt;
  return {
    messageType,
    unitCode: typeof controls?.unitCode === 'string' ? controls.unitCode : '',
    eventId: typeof eventId === 'string' ? eventId : '',
    publishedAt: typeof publishedAt === 'string' ? new Date(publishedAt) : null,
  };
}

/**
 * What the subscriber records after each persist of a gateway connection (I15): the arrival of an accepted gateway
 * envelope (`recordArrival`), then the intake metrics (`recordGatewayPersist`), a decode quarantine included.
 * Nothing for the legacy profile kinds. The persister and the integration world both call it, so the specs run
 * the production path; the persister logs a failure and acknowledges anyway.
 */
@Injectable()
export class GatewayArrivals {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async afterPersist(
    input: DecodeInput,
    decoded: DecodeResult,
    result: AcceptResult,
  ): Promise<void> {
    const { connection, receivedAt } = input;
    if (connection.config.payloadProfile.kind !== 'gateway') return;
    if (!decoded.ok) {
      recordGatewayPersist({
        connectionId: connection.connectionId,
        messageType: null,
        status: 'quarantined',
        code: decoded.code,
        receivedAt,
      });
      return;
    }
    const facts = gatewayFactsOf(decoded);
    if (!facts) return;
    if (ARRIVED.has(result.status) && facts.publishedAt) {
      await recordArrival(this.dataSource.manager, {
        tenantId: connection.tenantId,
        connectionId: connection.connectionId,
        messageType: facts.messageType,
        unitCode: facts.unitCode,
        eventId: facts.eventId,
        publishedAt: facts.publishedAt,
        receivedAt,
      });
    }
    recordGatewayPersist({
      connectionId: connection.connectionId,
      messageType: facts.messageType,
      status: result.status,
      ...(facts.publishedAt ? { publishedAt: facts.publishedAt } : {}),
      receivedAt,
    });
  }
}
