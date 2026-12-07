import { FeedAlertKind } from '../entities/gateway-feed-alert.entity';
import { GatewayStatus } from '../entities/gateway-status.entity';
import { GatewayProfile } from '../gateway-profile';

const MINUTE_MS = 60_000;
/** 06 §4.3: a gateway is offline after 3 × `heartbeat_interval_s` without a heartbeat */
const MISSED_HEARTBEATS = 3;

/** A shift instance of a PLA unit, in the monitored span. */
export interface FeedShift {
  unitCode: string;
  /** the plant date `YYYY-MM-DD` */
  localDate: string;
  shiftName: string;
  utcStart: Date;
  utcEnd: Date;
}

/** A PLA event of the connection on a PLA unit, in the monitored span. */
export interface FeedPlaEvent {
  id: string;
  unitCode: string;
  start: Date;
  end: Date;
  /** `declared_figures.sourceStatus` (`DETECTED`, `CONFIRMED`, …) */
  sourceStatus: string | null;
  retracted: boolean;
  /** the plant's production date and shift of the newest source revision, when its facts carry them */
  productionDate?: string | null;
  shiftName?: string | null;
}

/** What the feed monitor reads for one gateway connection. */
export interface FeedMonitorInput {
  connectionId: string;
  monitoring: GatewayProfile['monitoring'];
  gateways: Array<
    Pick<
      GatewayStatus,
      | 'gatewayId'
      | 'state'
      | 'receivedAt'
      | 'heartbeatIntervalS'
      | 'offlineSince'
    >
  >;
  shifts: FeedShift[];
  plaEvents: FeedPlaEvent[];
}

/** One condition that holds now; `dedupeKey` names it so it is raised once. */
export interface FeedCondition {
  kind: FeedAlertKind;
  dedupeKey: string;
  unitCode?: string;
  productionDate?: string;
  shiftName?: string;
  eventId?: string;
  gatewayId?: string;
  dueAt: Date;
}

type FeedGateway = FeedMonitorInput['gateways'][number];

/**
 * The feed conditions of one gateway connection at `now` (I15). Pure.
 * - `gateway_offline`: state `OFFLINE`, or no heartbeat for more than 3 × `heartbeat_interval_s`. The key names the
 *   last `ONLINE` receive time, which a Last Will never changes, so a timeout followed by the Will is one alert.
 * - `pla_missing`: a shift of a PLA unit whose end + `plaDueMinutes` has passed, with no live PLA event of the unit
 *   whose window contains the shift midpoint (a day message covers both shifts).
 * - `pla_unconfirmed`: a live PLA event still `DETECTED` at its end + `confirmDueMinutes`.
 */
export function feedConditions(
  input: FeedMonitorInput,
  now: Date,
): FeedCondition[] {
  return [
    ...input.gateways.flatMap((gateway) =>
      offlineCondition(input, gateway, now),
    ),
    ...missingConditions(input, now),
    ...unconfirmedConditions(input, now),
  ];
}

function offlineCondition(
  input: FeedMonitorInput,
  gateway: FeedGateway,
  now: Date,
): FeedCondition[] {
  const timeoutAt =
    gateway.receivedAt.getTime() +
    MISSED_HEARTBEATS * gateway.heartbeatIntervalS * 1000;
  const offline = gateway.state === 'OFFLINE' || now.getTime() > timeoutAt;
  if (!offline) return [];
  const willAt = gateway.offlineSince?.getTime() ?? timeoutAt;
  return [
    {
      kind: 'gateway_offline',
      dedupeKey: `feed:gateway_offline:${input.connectionId}:${gateway.gatewayId}:${gateway.receivedAt.toISOString()}`,
      gatewayId: gateway.gatewayId,
      dueAt: new Date(Math.min(willAt, timeoutAt)),
    },
  ];
}

function missingConditions(
  input: FeedMonitorInput,
  now: Date,
): FeedCondition[] {
  const units = new Set(input.monitoring.plaUnits);
  const dueMs = input.monitoring.plaDueMinutes * MINUTE_MS;
  const live = input.plaEvents.filter((event) => !event.retracted);
  return input.shifts
    .filter((shift) => units.has(shift.unitCode))
    .filter((shift) => shift.utcEnd.getTime() + dueMs <= now.getTime())
    .filter((shift) => !live.some((event) => covers(event, shift)))
    .map((shift) => ({
      kind: 'pla_missing',
      dedupeKey: `feed:pla_missing:${input.connectionId}:${shift.unitCode}:${shift.localDate}:${shift.shiftName}`,
      unitCode: shift.unitCode,
      productionDate: shift.localDate,
      shiftName: shift.shiftName,
      dueAt: new Date(shift.utcEnd.getTime() + dueMs),
    }));
}

/** The event is of the shift's unit and its window `[start, end)` contains the shift midpoint. */
function covers(event: FeedPlaEvent, shift: FeedShift): boolean {
  if (event.unitCode !== shift.unitCode) return false;
  const midpoint = (shift.utcStart.getTime() + shift.utcEnd.getTime()) / 2;
  return event.start.getTime() <= midpoint && midpoint < event.end.getTime();
}

function unconfirmedConditions(
  input: FeedMonitorInput,
  now: Date,
): FeedCondition[] {
  const dueMs = input.monitoring.confirmDueMinutes * MINUTE_MS;
  return input.plaEvents
    .filter((event) => !event.retracted && event.sourceStatus === 'DETECTED')
    .filter((event) => event.end.getTime() + dueMs <= now.getTime())
    .map((event) => ({
      kind: 'pla_unconfirmed',
      dedupeKey: `feed:pla_unconfirmed:${input.connectionId}:${event.id}`,
      unitCode: event.unitCode,
      eventId: event.id,
      ...(event.productionDate ? { productionDate: event.productionDate } : {}),
      ...(event.shiftName ? { shiftName: event.shiftName } : {}),
      dueAt: new Date(event.end.getTime() + dueMs),
    }));
}
