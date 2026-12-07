import { AppConfig } from '../../../../config/app-config';
import { instantValuesOf } from './contract/gateway-instants';
import { GatewayMessageTypeName } from './message-types/message-type';

/**
 * The time rules of the gateway decoder (06 §4.1, §4.4, P3-4), checked after the schema and prefix stages on a
 * message whose every instant is real:
 * - every instant more than `maxFutureSkewSeconds` ahead of the receive time → `FUTURE_TIMESTAMP`;
 * - `published_at` older than `maxPublishedAgeDays` → `STALE_TIMESTAMP` (not `gateway_status`: a retained last will
 *   may be days old and is still the gateway's current state);
 * - the start of the window or stop (`period_start`, `start_time`) older than `maxPastDays` → `STALE_TIMESTAMP`, so a
 *   late correction of an old stop still applies while it is published now.
 * A sample `timestamp` is never refused for its age: one old sample must not refuse a 500-sample batch; it is
 * flagged stale (`sampleStaleDays`) by `sampleRowOf` instead.
 */
export interface GatewayTimeRules {
  maxFutureSkewSeconds: number;
  maxPublishedAgeDays: number;
  maxPastDays: number;
  sampleStaleDays: number;
}

export type GatewayTimeCheck =
  | { ok: true }
  | {
      ok: false;
      code: 'FUTURE_TIMESTAMP' | 'STALE_TIMESTAMP';
      path: string;
      detail: string;
    };

const DAY_MS = 86_400_000;

/** The start of the window or stop of each type: bounded by `maxPastDays` (P3-4). */
const START_FIELD: Partial<Record<GatewayMessageTypeName, string>> = {
  pla_declared: 'period_start',
  downtime_stop: 'start_time',
};

export function gatewayTimeRulesOf(
  config: Pick<
    AppConfig,
    | 'MQTT_MAX_FUTURE_SKEW_SECONDS'
    | 'MQTT_MAX_PUBLISHED_AGE_DAYS'
    | 'MQTT_MAX_PAST_DAYS'
    | 'MQTT_SAMPLE_STALE_DAYS'
  >,
): GatewayTimeRules {
  return {
    maxFutureSkewSeconds: config.MQTT_MAX_FUTURE_SKEW_SECONDS,
    maxPublishedAgeDays: config.MQTT_MAX_PUBLISHED_AGE_DAYS,
    maxPastDays: config.MQTT_MAX_PAST_DAYS,
    sampleStaleDays: config.MQTT_SAMPLE_STALE_DAYS,
  };
}

export function checkGatewayTimes(
  type: GatewayMessageTypeName,
  message: Record<string, unknown>,
  receivedAt: Date,
  rules: GatewayTimeRules,
): GatewayTimeCheck {
  const future = futureInstant(type, message, receivedAt, rules);
  if (future) return future;
  if (type !== 'gateway_status') {
    const published = staleField(message, 'published_at', receivedAt, {
      days: rules.maxPublishedAgeDays,
      setting: 'MQTT_MAX_PUBLISHED_AGE_DAYS',
    });
    if (published) return published;
  }
  const start = START_FIELD[type];
  if (!start) return { ok: true };
  const stale = staleField(message, start, receivedAt, {
    days: rules.maxPastDays,
    setting: 'MQTT_MAX_PAST_DAYS',
  });
  return stale ?? { ok: true };
}

function futureInstant(
  type: GatewayMessageTypeName,
  message: Record<string, unknown>,
  receivedAt: Date,
  rules: GatewayTimeRules,
): GatewayTimeCheck | null {
  const limitMs = rules.maxFutureSkewSeconds * 1000;
  for (const { path, value } of instantValuesOf(type, message)) {
    if (typeof value !== 'string') continue;
    const aheadMs = Date.parse(value) - receivedAt.getTime();
    if (aheadMs <= limitMs) continue;
    return {
      ok: false,
      code: 'FUTURE_TIMESTAMP',
      path,
      detail: `${path} ${value} is ${Math.round(aheadMs / 1000)} s ahead of the receive time ${receivedAt.toISOString()} (limit ${rules.maxFutureSkewSeconds} s, MQTT_MAX_FUTURE_SKEW_SECONDS)`,
    };
  }
  return null;
}

function staleField(
  message: Record<string, unknown>,
  field: string,
  receivedAt: Date,
  limit: { days: number; setting: string },
): GatewayTimeCheck | null {
  const value = message[field];
  if (typeof value !== 'string') return null;
  const ageMs = receivedAt.getTime() - Date.parse(value);
  if (ageMs <= limit.days * DAY_MS) return null;
  const path = `/${field}`;
  return {
    ok: false,
    code: 'STALE_TIMESTAMP',
    path,
    detail: `${path} ${value} is ${(ageMs / DAY_MS).toFixed(1)} days older than the receive time ${receivedAt.toISOString()} (limit ${limit.days} days, ${limit.setting})`,
  };
}
