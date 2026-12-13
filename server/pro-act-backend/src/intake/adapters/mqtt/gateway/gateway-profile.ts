import { IANAZone } from 'luxon';
import { EntityManager } from 'typeorm';

/**
 * The payload profile of a gateway connection (`payloadProfile.kind = 'gateway'`): where its topics live (P3-5:
 * plant data, so versioned and audited with the connection, never env). Legacy keys are accepted unchecked and
 * ignored, because existing connections carry them: `schemaVersion`, `eventIdPrefix` (the event id namespace, not
 * checked since 12 Dec 2026) and `monitoring` (the removed feed monitor's settings).
 */
export interface GatewayProfile {
  kind: 'gateway';
  /** `proact/<site>/<plant>` */
  topicPrefix: string;
}

export const TOPIC_PREFIX_PATTERN = /^proact\/[a-z0-9_-]+\/[a-z0-9_-]+$/;
const PROFILE_KEYS: ReadonlySet<string> = new Set([
  'kind',
  'topicPrefix',
  // legacy, ignored (see GatewayProfile)
  'schemaVersion',
  'eventIdPrefix',
  'monitoring',
]);

/** The refusal of a gateway connection that runs without the plant time zone. */
export const PLANT_ZONE_MISSING = 'plant time zone missing';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Problems of a gateway profile (`<path>: <message>`; empty = valid). */
export function validateGatewayProfile(profile: unknown): string[] {
  if (!isRecord(profile)) return ['payloadProfile: required object'];
  const problems = Object.keys(profile)
    .filter((key) => !PROFILE_KEYS.has(key))
    .map((key) => `payloadProfile.${key}: not used by a gateway profile`);
  const prefix = profile.topicPrefix;
  if (typeof prefix !== 'string' || !TOPIC_PREFIX_PATTERN.test(prefix)) {
    problems.push(
      'payloadProfile.topicPrefix: must be proact/<site>/<plant> (lower case letters, digits, - and _)',
    );
  }
  return problems;
}

/** The gateway profile of a parsed (valid) payload profile; legacy keys are dropped. */
export function gatewayProfileOf(profile: {
  topicPrefix?: string;
}): GatewayProfile {
  return { kind: 'gateway', topicPrefix: profile.topicPrefix ?? '' };
}

/**
 * The plant time zone the gateway decoder dates messages in: the tenant's IANA zone (the plant owns the zone, P1
 * Task 1.4; sites and calendars follow it), or null when it has none (or an unknown one). Null, not P1's 422
 * refusal (`loadPlantClock`), because a gateway connection reports `PLANT_ZONE_MISSING` instead of starting.
 * One query, shared by the subscription, the preview and the examples.
 */
export async function plantTimeZoneOf(
  manager: EntityManager,
  tenantId: string,
): Promise<string | null> {
  const rows = await manager.query<Array<{ timezone: string | null }>>(
    `SELECT "timezone" FROM "tenants" WHERE "id" = $1`,
    [tenantId],
  );
  const zone = rows[0]?.timezone?.trim() ?? '';
  return zone.length > 0 && IANAZone.isValidZone(zone) ? zone : null;
}

/**
 * Why a connection may not start, read from its stored endpoint configuration (so it is known before any secret is
 * revealed): a gateway profile needs the plant time zone (a stored removed kind never starts, P8 8.1c).
 */
export function plantZoneProblem(
  endpointConfig: Readonly<Record<string, unknown>>,
  plantTimeZone: string | null,
): string | null {
  const profile = endpointConfig.payloadProfile;
  const isGateway = isRecord(profile) && profile.kind === 'gateway';
  return isGateway && plantTimeZone === null ? PLANT_ZONE_MISSING : null;
}
