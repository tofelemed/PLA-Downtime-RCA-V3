import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { enqueueOutbox } from '../../../../../common/outbox/outbox-writer';
import { appConfig } from '../../../../../config/app-config';
import {
  HolderCache,
  insertNotifications,
  NotificationRow,
} from '../../../../../notifications/notification-rows';
import { roleHoldersOf } from '../../../../../notifications/role-holders';
import { NOTIFICATIONS_CREATED } from '../../../../../notifications/sla-escalation-notifier';
import { IntegrationConnection } from '../../../../entities/integration-connection.entity';
import { parseMqttConfig } from '../../mqtt-config';
import { gatewayProfileOf } from '../gateway-profile';
import { clearAlerts, RaisedAlert, raiseAlerts } from './feed-alert-rows';
import { feedConditions } from './feed-conditions';
import {
  FeedSpan,
  feedSpanOf,
  loadFeedInput,
  MonitoredConnection,
  unitIdsByCode,
} from './feed-monitor-input';

/** Who is told of a feed alert on a unit: the integration admins and production engineers of the unit. */
const PLA_ROLES = ['integration_admin', 'production_engineer'] as const;
/**
 * Who is told a gateway is offline: the integration admins of every PLA unit of the connection; a connection with
 * no PLA units tells the plant's integration admins (a grant on the whole plant).
 */
const GATEWAY_ROLES = ['integration_admin'] as const;

export interface FeedMonitorRun {
  raised: number;
  /** cleared because the condition is gone, or because the alert aged out of the look-back */
  cleared: number;
}

/**
 * The gateway feed monitor (I15): per active gateway connection it reads the gateways, the slots of its PLA units
 * (shift or day periods, as the PLA cadence says) that ended within FEED_MONITOR_LOOKBACK_HOURS and its PLA
 * events, raises each feed condition once
 * (`gateway_feed_alerts`, keyed), tells the role holders of the unit in-app (one notification per alert and user)
 * and clears the open alerts whose condition is gone or that aged out of the look-back (their notifications are
 * resolved; a recurring condition re-opens its alert). A connection that fails is logged and retried next run.
 */
@Injectable()
export class FeedMonitorService {
  private readonly logger = new Logger(FeedMonitorService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async runOnce(now: Date): Promise<FeedMonitorRun> {
    const span = feedSpanOf(now, appConfig().FEED_MONITOR_LOOKBACK_HOURS);
    const total: FeedMonitorRun = { raised: 0, cleared: 0 };
    for (const connection of await this.monitoredConnections()) {
      try {
        const run = await this.dataSource.transaction((manager) =>
          this.runConnection(manager, connection, span),
        );
        total.raised += run.raised;
        total.cleared += run.cleared;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Feed monitor of connection ${connection.connectionId} failed: ${reason}`,
        );
      }
    }
    return total;
  }

  private async runConnection(
    manager: EntityManager,
    connection: MonitoredConnection,
    span: FeedSpan,
  ): Promise<FeedMonitorRun> {
    const input = await loadFeedInput(manager, connection, span);
    const conditions = feedConditions(input, span.to);
    const raised = await raiseAlerts(manager, connection, conditions, span.to);
    await this.notify(manager, connection, raised);
    const cleared = await clearAlerts(manager, connection, conditions, span);
    return {
      raised: raised.length,
      cleared: cleared.conditionGone + cleared.agedOut,
    };
  }

  /** Active MQTT connections with a valid gateway profile (an invalid configuration is skipped). */
  private async monitoredConnections(): Promise<MonitoredConnection[]> {
    const connections = await this.dataSource.manager.find(
      IntegrationConnection,
      { where: { sourceType: 'mqtt' }, order: { createdAt: 'ASC', id: 'ASC' } },
    );
    return connections
      .filter((connection) => connection.isActive)
      .flatMap((connection) => {
        const monitored = monitoredOf(connection);
        return monitored ? [monitored] : [];
      });
  }

  private async notify(
    manager: EntityManager,
    connection: MonitoredConnection,
    raised: readonly RaisedAlert[],
  ): Promise<void> {
    if (raised.length === 0) return;
    const { tenantId } = connection;
    const holders = new HolderCache((role, unitId) =>
      roleHoldersOf(manager, { tenantId, role, unitId }),
    );
    const units = await unitIdsByCode(
      manager,
      tenantId,
      connection.monitoring.plaUnits,
    );
    const rows: NotificationRow[] = [];
    for (const alert of raised) {
      const users = await recipientsOf(holders, alert, units);
      rows.push(
        ...users.map((user) => notificationOf(connection, alert, user)),
      );
    }
    const created = await insertNotifications(manager, tenantId, rows);
    if (created === 0) return;
    await enqueueOutbox(manager, [
      {
        tenantId,
        aggregateType: 'user_notification',
        aggregateId: tenantId,
        type: NOTIFICATIONS_CREATED,
        payload: { tenantId, created },
      },
    ]);
  }
}

function monitoredOf(
  connection: IntegrationConnection,
): MonitoredConnection | null {
  try {
    const profile = parseMqttConfig(connection.endpointConfig).payloadProfile;
    if (profile.kind !== 'gateway') return null;
    return {
      tenantId: connection.tenantId,
      connectionId: connection.id,
      monitoring: gatewayProfileOf(profile).monitoring,
    };
  } catch {
    return null;
  }
}

/**
 * The users told of an alert: PLA alerts on its unit; a gateway alert on every PLA unit of the connection, or on
 * the plant (null: plant-wide grants only) when the connection has no PLA unit.
 */
export async function recipientsOf(
  holders: HolderCache,
  alert: RaisedAlert,
  units: ReadonlyMap<string, string>,
): Promise<string[]> {
  const gateway = alert.kind === 'gateway_offline';
  const unitIds: Array<string | null> = gateway
    ? units.size > 0
      ? [...units.values()]
      : [null]
    : [units.get(alert.unitCode)].filter((id): id is string => !!id);
  const roles = gateway ? GATEWAY_ROLES : PLA_ROLES;
  const users = new Set<string>();
  for (const unitId of unitIds) {
    for (const role of roles) {
      for (const user of await holders.of(role, unitId)) users.add(user);
    }
  }
  return [...users];
}

function notificationOf(
  connection: MonitoredConnection,
  alert: RaisedAlert,
  userId: string,
): NotificationRow {
  return {
    user_id: userId,
    kind: `feed_${alert.kind}`,
    dedupe_key: alert.dedupeKey,
    entity_type: 'gateway_feed_alert',
    entity_id: alert.id,
    detail: {
      connectionId: connection.connectionId,
      unitCode: alert.unitCode === '' ? null : alert.unitCode,
      productionDate: alert.productionDate,
      shiftName: alert.shiftName,
      gatewayId: alert.gatewayId,
      eventId: alert.eventId,
      dueAt: new Date(alert.dueAt).toISOString(),
    },
  };
}
