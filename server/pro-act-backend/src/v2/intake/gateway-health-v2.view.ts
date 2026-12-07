import { ApiProperty } from '@nestjs/swagger';
import { GATEWAY_STATES } from '../../intake/adapters/mqtt/gateway/message-types/gateway-status';
import { FEED_ALERT_KINDS } from '../../intake/adapters/mqtt/gateway/entities/gateway-feed-alert.entity';
import { POINT_ISSUE_KINDS } from '../../intake/adapters/mqtt/gateway/entities/gateway-point-issue.entity';

/** The last known state of one gateway of the connection (06 §3.4). */
export class GatewayHealthGatewayV2View {
  @ApiProperty()
  gatewayId: string;

  @ApiProperty()
  bootId: string;

  @ApiProperty({ enum: GATEWAY_STATES })
  state: string;

  @ApiProperty({
    format: 'date-time',
    description: "The last heartbeat's published_at.",
  })
  publishedAt: string;

  @ApiProperty({
    format: 'date-time',
    description: "The last heartbeat's receive time.",
  })
  receivedAt: string;

  @ApiProperty()
  heartbeatIntervalS: number;

  @ApiProperty({ nullable: true, type: Boolean })
  piConnected: boolean | null;

  @ApiProperty({ nullable: true, type: Number })
  bufferedMessages: number | null;

  @ApiProperty({
    description:
      'OFFLINE, or no heartbeat received for more than 3 × heartbeatIntervalS (06 §4.3), at the time of the read.',
  })
  offline: boolean;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  offlineSince: string | null;
}

/** The newest arrival of one message type and unit. */
export class GatewayHealthArrivalV2View {
  @ApiProperty({
    enum: ['pla_declared', 'downtime_stop', 'measurement', 'gateway_status'],
  })
  messageType: string;

  @ApiProperty({ description: "'' for gateway_status." })
  unitCode: string;

  @ApiProperty({ format: 'date-time' })
  lastReceivedAt: string;

  @ApiProperty({ format: 'date-time' })
  lastPublishedAt: string;

  @ApiProperty({
    description:
      'The event_id of the newest message (gateway_status: the gateway id).',
  })
  lastEventId: string;

  @ApiProperty({
    description: 'Accepted messages of this type and unit so far.',
  })
  messages: number;
}

/** A measurement point that needs a person (06 §3.3). */
export class GatewayHealthPointIssueV2View {
  @ApiProperty()
  point: string;

  @ApiProperty()
  unitCode: string;

  @ApiProperty({ enum: POINT_ISSUE_KINDS })
  issue: string;

  @ApiProperty({ nullable: true, type: String })
  deliveredUom: string | null;

  @ApiProperty({ format: 'date-time' })
  lastSeen: string;

  @ApiProperty()
  samples: number;
}

/** An open feed alert (I15). */
export class GatewayHealthAlertV2View {
  @ApiProperty({ enum: FEED_ALERT_KINDS })
  kind: string;

  @ApiProperty({ description: "'' for a gateway alert." })
  unitCode: string;

  @ApiProperty({
    format: 'date',
    nullable: true,
    type: String,
    description: 'Plant date of the shift.',
  })
  productionDate: string | null;

  @ApiProperty({ nullable: true, type: String })
  shiftName: string | null;

  @ApiProperty({ format: 'date-time' })
  dueAt: string;

  @ApiProperty({ format: 'date-time' })
  raisedAt: string;
}

/** `GET /v2/connections/:id/gateway-health`: the gateway feed of one MQTT connection at a glance (P3 3.7). */
export class GatewayHealthV2View {
  @ApiProperty({ type: [GatewayHealthGatewayV2View] })
  gateways: GatewayHealthGatewayV2View[];

  @ApiProperty({ type: [GatewayHealthArrivalV2View] })
  arrivals: GatewayHealthArrivalV2View[];

  @ApiProperty({ type: [GatewayHealthPointIssueV2View] })
  pointIssues: GatewayHealthPointIssueV2View[];

  @ApiProperty({
    type: [GatewayHealthAlertV2View],
    description:
      'The first page of open feed alerts, newest raised first; alertsNextCursor continues in GET …/gateway-health/alerts.',
  })
  alerts: GatewayHealthAlertV2View[];

  @ApiProperty({
    nullable: true,
    type: String,
    description:
      'Cursor of the next page of open alerts; null when all are shown.',
  })
  alertsNextCursor: string | null;
}

/** `GET /v2/connections/:id/gateway-health/alerts`: one page of open feed alerts, newest raised first. */
export class GatewayHealthAlertPageV2View {
  @ApiProperty({ type: [GatewayHealthAlertV2View] })
  items: GatewayHealthAlertV2View[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor: string | null;
}
