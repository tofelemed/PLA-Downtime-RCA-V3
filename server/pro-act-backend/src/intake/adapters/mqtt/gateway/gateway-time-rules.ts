import { AppConfig } from '../../../../config/app-config';
import { MessageInstant } from './message-types/message-type';

/**
 * The time rule of the gateway decoder, checked on a message whose every instant is real: every instant more than
 * `maxFutureSkewSeconds` ahead of the receive time → `FUTURE_TIMESTAMP` (a PLA `period_end` included: a period is
 * declared once it has closed). The flat `pla` and `downtime` messages are never refused for their age, so a late
 * correction of an old stop or period still applies (12 Dec 2026).
 */
export interface GatewayTimeRules {
  maxFutureSkewSeconds: number;
}

export type GatewayTimeCheck =
  | { ok: true }
  | { ok: false; code: 'FUTURE_TIMESTAMP'; path: string; detail: string };

export function gatewayTimeRulesOf(
  config: Pick<AppConfig, 'MQTT_MAX_FUTURE_SKEW_SECONDS'>,
): GatewayTimeRules {
  return { maxFutureSkewSeconds: config.MQTT_MAX_FUTURE_SKEW_SECONDS };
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
