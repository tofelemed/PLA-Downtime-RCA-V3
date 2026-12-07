import { FeedAlertKind } from '../entities/gateway-feed-alert.entity';
import { GatewayStatus } from '../entities/gateway-status.entity';
import { GatewayProfile } from '../gateway-profile';

const MINUTE_MS = 60_000;
/** 06 §4.3: a gateway is offline after 3 × `heartbeat_interval_s` without a heartbeat */
const MISSED_HEARTBEATS = 3;

/** A production period of a PLA unit the cadence asks a PLA message for (P4 4.6b): a shift, or a whole day (null). */
export interface FeedSlot {
  unitCode: string;
  /** the plant date `YYYY-MM-DD` */
  localDate: string;
  /** null for a day period */
  shiftName: string | null;
  utcStart: Date;
  utcEnd: Date;
}

/** The dedupe-key part of a day slot; `DAY` would collide with a shift named `DAY` (A24). */
const DAY_SLOT_KEY = '__day';

/** A PLA event of the connection on a PLA unit, in the monitored span. */
export interface FeedPlaEvent {
  id: string;
  unitCode: string;
  start: Date;
  end: Date;
  /** `declared_figures.sourceStatus` (`DETECTED`, `CONFIRMED`, …) */
  sourceStatus: string | null;
  retracted: boolean;
  /** the event's production date and shift (`production_events`, I10); shift null for a day message */
  productionDate: string | null;
  shiftName: string | null;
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
  slots: FeedSlot[];
  plaEvents: FeedPlaEvent[];
}

/** One condition that holds now; `dedupeKey` names it so it is raised once. */
export interface FeedCondition {
  kind: FeedAlertKind;
  dedupeKey: string;
  unitCode?: string;
  productionDate?: string;
  /** null for a day slot */
  shiftName?: string | null;
  eventId?: string;
  gatewayId?: string;
  dueAt: Date;
}

type FeedGateway = FeedMonitorInput['gateways'][number];

/**
 * The feed conditions of one gateway connection at `now` (I15). Pure.
 * - `gateway_offline`: state `OFFLINE`, or no heartbeat for more than 3 × `heartbeat_interval_s`. The key names the
 *   last `ONLINE` receive time, which a Last Will never changes, so a timeout followed by the Will is one alert.
 * - `pla_missing`: a slot (shift or day period, as the cadence says) of a PLA unit whose end + `plaDueMinutes` has
 *   passed, with no live PLA event of the unit and production date that covers it (I10: matched by date and shift,
 *   never by window): a shift slot by an event of its shift or of no shift, a day slot by any event of the date.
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
  return input.slots
    .filter((slot) => units.has(slot.unitCode))
    .filter((slot) => slot.utcEnd.getTime() + dueMs <= now.getTime())
    .filter((slot) => !live.some((event) => covers(event, slot)))
    .map((slot) => ({
      kind: 'pla_missing',
      dedupeKey: `feed:pla_missing:${input.connectionId}:${slot.unitCode}:${slot.localDate}:${slot.shiftName ?? DAY_SLOT_KEY}`,
      unitCode: slot.unitCode,
      productionDate: slot.localDate,
      shiftName: slot.shiftName,
      dueAt: new Date(slot.utcEnd.getTime() + dueMs),
    }));
}

/** The event is of the slot's unit and production date, and of its shift or of none (a day slot takes any). */
function covers(event: FeedPlaEvent, slot: FeedSlot): boolean {
  if (event.unitCode !== slot.unitCode) return false;
  if (event.productionDate !== slot.localDate) return false;
  if (slot.shiftName === null || event.shiftName === null) return true;
  return event.shiftName === slot.shiftName;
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
