import type { GatewayAlertView, GatewayStateView } from '@/api/v2/types/gateway';
import { formatShortDate, formatShortDateTime, type CalendarPreference } from '@/lib/dates';
import { ALERT_KIND_LABELS } from './gateway-labels';

/** How the health screen writes dates: plant dates and instants on the plant clock (`@/lib/dates`). */
export interface HealthClock {
  timeZone: string;
  preference: CalendarPreference;
}

export const dateTimeOf = (iso: string | null, clock: HealthClock): string =>
  formatShortDateTime(iso, { timeZone: clock.timeZone, ...clock.preference });

/** "3 Nov 2026, Day shift", or the whole plant day when the alert names no shift. */
function shiftText(alert: GatewayAlertView, clock: HealthClock): string {
  const day = formatShortDate(alert.productionDate, clock.preference);
  return alert.shiftName ? `${day}, ${alert.shiftName} shift` : `${day}, whole day`;
}

/** One open feed alert as a sentence (I15): "No PLA for Extruder1, 3 Nov 2026, Day shift". */
export function alertText(alert: GatewayAlertView, clock: HealthClock): string {
  if (alert.kind === 'pla_missing') return `No PLA for ${alert.unitCode}, ${shiftText(alert, clock)}`;
  if (alert.kind === 'pla_unconfirmed') return `PLA for ${alert.unitCode}, ${shiftText(alert, clock)} is still DETECTED, not confirmed`;
  return `${ALERT_KIND_LABELS[alert.kind]} since ${dateTimeOf(alert.raisedAt, clock)}`;
}

/** The state of one gateway in words: never "Online" for a gateway silent beyond 3 heartbeats (06 §4.3). */
export function gatewayStateText(gateway: GatewayStateView, clock: HealthClock): string {
  if (!gateway.offline) return 'Online';
  return `Offline since ${dateTimeOf(gateway.offlineSince ?? gateway.receivedAt, clock)}`;
}
