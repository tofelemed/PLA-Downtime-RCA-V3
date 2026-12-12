import { AppConfig } from '../../../../config/app-config';
import { MessageInstant } from './message-types/message-type';

/**
 * The time rules of the gateway decoder, checked on a message whose every instant is real:
 * - every instant more than `maxFutureSkewSeconds` ahead of the receive time → `FUTURE_TIMESTAMP` (a PLA
 *   `period_end` included: a period is declared once it has closed);
 * - a contract 1.0 `measurement` only: `published_at` older than `maxPublishedAgeDays` → `STALE_TIMESTAMP`.
 * The flat `pla` and `downtime` messages carry no `published_at` and are never refused for their age, so a late
 * correction of an old stop or period still applies (12 Dec 2026). A sample `timestamp` is never refused for its age
 * either: it is flagged stale (`MQTT_SAMPLE_STALE_DAYS`) by `sampleRowOf` instead.
 */
export interface GatewayTimeRules {
  maxFutureSkewSeconds: number;
  maxPublishedAgeDays: number;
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

export function gatewayTimeRulesOf(
  config: Pick<
    AppConfig,
    'MQTT_MAX_FUTURE_SKEW_SECONDS' | 'MQTT_MAX_PUBLISHED_AGE_DAYS'
  >,
): GatewayTimeRules {
  return {
    maxFutureSkewSeconds: config.MQTT_MAX_FUTURE_SKEW_SECONDS,
    maxPublishedAgeDays: config.MQTT_MAX_PUBLISHED_AGE_DAYS,
  };
}

/** `FUTURE_TIMESTAMP` for the first instant too far ahead of the receive time, else ok. */
export function checkFutureInstants(
  instants: readonly MessageInstant[],
  receivedAt: Date,
  rules: Pick<GatewayTimeRules, 'maxFutureSkewSeconds'>,
): GatewayTimeCheck {
  const limitMs = rules.maxFutureSkewSeconds * 1000;
  for (const { path, value } of instants) {
    const aheadMs = Date.parse(value) - receivedAt.getTime();
    if (aheadMs <= limitMs) continue;
    return {
      ok: false,
      code: 'FUTURE_TIMESTAMP',
      path,
      detail: `${path} ${value} is ${Math.round(aheadMs / 1000)} s ahead of the receive time ${receivedAt.toISOString()} (limit ${rules.maxFutureSkewSeconds} s, MQTT_MAX_FUTURE_SKEW_SECONDS)`,
    };
  }
  return { ok: true };
}

/** `STALE_TIMESTAMP` for a measurement whose `published_at` is older than `maxPublishedAgeDays`, else ok. */
export function checkPublishedAge(
  message: Record<string, unknown>,
  receivedAt: Date,
  rules: Pick<GatewayTimeRules, 'maxPublishedAgeDays'>,
): GatewayTimeCheck {
  const value = message.published_at;
  if (typeof value !== 'string') return { ok: true };
  const ageMs = receivedAt.getTime() - Date.parse(value);
  if (ageMs <= rules.maxPublishedAgeDays * DAY_MS) return { ok: true };
  return {
    ok: false,
    code: 'STALE_TIMESTAMP',
    path: '/published_at',
    detail: `/published_at ${value} is ${(ageMs / DAY_MS).toFixed(1)} days older than the receive time ${receivedAt.toISOString()} (limit ${rules.maxPublishedAgeDays} days, MQTT_MAX_PUBLISHED_AGE_DAYS)`,
  };
}
