/**
 * 4.11b: the integration setup of a plant that already exists is superseded, never reset (P4 review #2). An older
 * active MQTT connection that reads the gateway's topics would store every message a second time, so it is switched
 * off; a next source-authority version starts after the version in force (`mappingEffectiveFrom`).
 */

/** The gateway's topic root (`proact/marun/hdpe/#`). */
const GATEWAY_ROOT = 'proact/marun/hdpe/';
const MINUTE_MS = 60_000;

export interface ConnectionListRow {
  id: string;
  displayName: string;
  isActive: boolean;
  rowVersion: number;
  endpointConfig: Record<string, unknown> | null;
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {};

const strings = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];

/** The subscription topic filters of a connection (a stored contract-v1 feeds connection is parked, P8 8.1c). */
function topicsOf(endpointConfig: Record<string, unknown> | null): string[] {
  return strings(asRecord(asRecord(endpointConfig).mqtt).topics);
}

/** A filter that matches some gateway topic: inside the root, or a wildcard above it. */
function readsGateway(filter: string): boolean {
  if (filter.startsWith(GATEWAY_ROOT)) return true;
  const wildcard = filter.indexOf('#');
  return wildcard >= 0 && GATEWAY_ROOT.startsWith(filter.slice(0, wildcard));
}

/** Active connections other than the gateway's own that read a gateway topic. */
export function overlappingConnections<T extends ConnectionListRow>(
  rows: readonly T[],
  gatewayName: string,
): T[] {
  return rows.filter(
    (row) =>
      row.isActive &&
      row.displayName !== gatewayName &&
      topicsOf(row.endpointConfig).some(readsGateway),
  );
}

/** Commissioning, or a minute after the latest stored version when that starts at or after commissioning. */
export function mappingEffectiveFrom(
  versions: ReadonlyArray<{ effectiveFrom: string }>,
  commissioningFrom: string,
): string {
  const latest = Math.max(
    ...versions.map((v) => Date.parse(v.effectiveFrom)),
    Number.NEGATIVE_INFINITY,
  );
  const start = Date.parse(commissioningFrom);
  return latest < start
    ? commissioningFrom
    : new Date(latest + MINUTE_MS).toISOString();
}
