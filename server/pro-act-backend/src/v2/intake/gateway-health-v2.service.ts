import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectLiteral, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { RequestContext } from '../../common/context/request-context';
import { scopedQuery } from '../../common/query/scoped-query';
import { GatewayFeedAlert } from '../../intake/adapters/mqtt/gateway/entities/gateway-feed-alert.entity';
import { GatewayFeedArrival } from '../../intake/adapters/mqtt/gateway/entities/gateway-feed-arrival.entity';
import { GatewayPointIssue } from '../../intake/adapters/mqtt/gateway/entities/gateway-point-issue.entity';
import { GatewayStatus } from '../../intake/adapters/mqtt/gateway/entities/gateway-status.entity';
import { IntegrationConnectionService } from '../../intake/connections/integration-connection.service';
import {
  GatewayHealthAlertV2View,
  GatewayHealthArrivalV2View,
  GatewayHealthGatewayV2View,
  GatewayHealthPointIssueV2View,
  GatewayHealthV2View,
} from './gateway-health-v2.view';

/** The adapter tables this service reads (registered in the v2 module's `forFeature`). */
export const GATEWAY_HEALTH_ENTITIES = [
  GatewayStatus,
  GatewayFeedArrival,
  GatewayPointIssue,
  GatewayFeedAlert,
];

/** A connection has a handful of gateways, types and units; the cap only bounds a runaway list. */
const LIST_CAP = 200;
/** 06 §4.3: offline after 3 × `heartbeat_interval_s` without a heartbeat */
const MISSED_HEARTBEATS = 3;

/**
 * The gateway health of one MQTT connection (P3 3.7): its gateways (with "offline" judged at the time of the read),
 * the newest arrival per message type and unit, the point issues and the open feed alerts. Tenant-scoped reads; a
 * foreign connection is 404.
 */
@Injectable()
export class GatewayHealthV2Service {
  constructor(
    @InjectRepository(GatewayStatus)
    private readonly statuses: Repository<GatewayStatus>,
    @InjectRepository(GatewayFeedArrival)
    private readonly arrivals: Repository<GatewayFeedArrival>,
    @InjectRepository(GatewayPointIssue)
    private readonly issues: Repository<GatewayPointIssue>,
    @InjectRepository(GatewayFeedAlert)
    private readonly alerts: Repository<GatewayFeedAlert>,
    private readonly connections: IntegrationConnectionService,
    private readonly clock: Clock,
  ) {}

  async health(
    context: RequestContext,
    connectionId: string,
  ): Promise<GatewayHealthV2View> {
    await this.connections.get(context, connectionId);
    const scope = { context };
    const of = <T extends ObjectLiteral>(repo: Repository<T>, alias: string) =>
      scopedQuery(repo, alias, scope)
        .andWhere(`${alias}.connectionId = :connectionId`, { connectionId })
        .take(LIST_CAP);
    const [gateways, arrivals, issues, alerts] = await Promise.all([
      of(this.statuses, 's').orderBy('s.gatewayId', 'ASC').getMany(),
      of(this.arrivals, 'a')
        .orderBy('a.messageType', 'ASC')
        .addOrderBy('a.unitCode', 'ASC')
        .getMany(),
      of(this.issues, 'p')
        .orderBy('p.point', 'ASC')
        .addOrderBy('p.issue', 'ASC')
        .getMany(),
      of(this.alerts, 'f')
        .andWhere('f.clearedAt IS NULL')
        .orderBy('f.dueAt', 'ASC')
        .addOrderBy('f.id', 'ASC')
        .getMany(),
    ]);
    const now = this.clock.now().getTime();
    return {
      gateways: gateways.map((gateway) => gatewayView(gateway, now)),
      arrivals: arrivals.map(arrivalView),
      pointIssues: issues.map(pointIssueView),
      alerts: alerts.map(alertView),
    };
  }
}

function gatewayView(
  row: GatewayStatus,
  now: number,
): GatewayHealthGatewayV2View {
  const timeoutAt =
    row.receivedAt.getTime() +
    MISSED_HEARTBEATS * row.heartbeatIntervalS * 1000;
  return {
    gatewayId: row.gatewayId,
    bootId: row.bootId,
    state: row.state,
    publishedAt: row.publishedAt.toISOString(),
    receivedAt: row.receivedAt.toISOString(),
    heartbeatIntervalS: row.heartbeatIntervalS,
    piConnected: row.piConnected,
    bufferedMessages: row.bufferedMessages,
    offline: row.state === 'OFFLINE' || now > timeoutAt,
    offlineSince: row.offlineSince?.toISOString() ?? null,
  };
}

function arrivalView(row: GatewayFeedArrival): GatewayHealthArrivalV2View {
  return {
    messageType: row.messageType,
    unitCode: row.unitCode,
    lastReceivedAt: row.lastReceivedAt.toISOString(),
    lastPublishedAt: row.lastPublishedAt.toISOString(),
    lastEventId: row.lastEventId,
    messages: Number(row.messages),
  };
}

function pointIssueView(row: GatewayPointIssue): GatewayHealthPointIssueV2View {
  return {
    point: row.point,
    unitCode: row.unitCode,
    issue: row.issue,
    deliveredUom: row.deliveredUom,
    lastSeen: row.lastSeen.toISOString(),
    samples: Number(row.samples),
  };
}

function alertView(row: GatewayFeedAlert): GatewayHealthAlertV2View {
  return {
    kind: row.kind,
    unitCode: row.unitCode,
    productionDate: row.productionDate,
    shiftName: row.shiftName,
    dueAt: row.dueAt.toISOString(),
    raisedAt: row.raisedAt.toISOString(),
  };
}
