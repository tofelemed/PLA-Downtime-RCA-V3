import { IANAZone } from 'luxon';
import { EntityManager } from 'typeorm';
import { topicFiltersOverlap } from '../topic-filter';
import { GATEWAY_SCHEMA_VERSION } from './message-types/message-type';

/**
 * The payload profile of a gateway connection (`payloadProfile.kind = 'gateway'`, contract 1.0): where its
 * topics live and the namespace of its event ids (P3-5: plant data, so versioned and audited with the connection,
 * never env). A stored or sent `monitoring` block (PLA units and due minutes of the feed monitor, removed with the
 * feed alerts on 12 Dec 2026) is accepted unchecked and ignored: existing connections carry one.
 */
export interface GatewayProfile {
  kind: 'gateway';
  schemaVersion: typeof GATEWAY_SCHEMA_VERSION;
  /** `proact/<site>/<plant>` */
  topicPrefix: string;
  /** e.g. `MRN-HDPE-`: every `event_id` must start with it */
  eventIdPrefix: string;
}

export const TOPIC_PREFIX_PATTERN = /^proact\/[a-z0-9_-]+\/[a-z0-9_-]+$/;
export const EVENT_ID_PREFIX_PATTERN = /^[A-Z0-9]+(-[A-Z0-9]+)*-$/;
const PROFILE_KEYS: ReadonlySet<string> = new Set([
  'kind',
  'schemaVersion',
  'topicPrefix',
  'eventIdPrefix',
  // legacy, ignored (see GatewayProfile)
  'monitoring',
]);

/** The refusal of a gateway connection that runs without the plant time zone. */
export const PLANT_ZONE_MISSING = 'plant time zone missing';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function identityProblems(profile: Record<string, unknown>): string[] {
  const problems: string[] = [];
  if (profile.schemaVersion !== GATEWAY_SCHEMA_VERSION) {
    problems.push(
      `payloadProfile.schemaVersion: must be "${GATEWAY_SCHEMA_VERSION}"`,
    );
  }
  const prefix = profile.topicPrefix;
  if (typeof prefix !== 'string' || !TOPIC_PREFIX_PATTERN.test(prefix)) {
    problems.push(
      'payloadProfile.topicPrefix: must be proact/<site>/<plant> (lower case letters, digits, - and _)',
    );
  }
  const eventIdPrefix = profile.eventIdPrefix;
  if (
    typeof eventIdPrefix !== 'string' ||
    !EVENT_ID_PREFIX_PATTERN.test(eventIdPrefix)
  ) {
    problems.push(
      'payloadProfile.eventIdPrefix: must be upper-case letters and digits in groups ending with -, e.g. MRN-HDPE-',
    );
  }
  return problems;
}

/**
 * Problems of a gateway profile (`<path>: <message>`; empty = valid). `topics` are the connection's topic filters
 * (defaulted to `<topicPrefix>/#`): at least one must reach the prefix, or nothing would arrive.
 */
export function validateGatewayProfile(
  profile: unknown,
  topics: readonly string[] = [],
): string[] {
  if (!isRecord(profile)) return ['payloadProfile: required object'];
  const problems = Object.keys(profile)
    .filter((key) => !PROFILE_KEYS.has(key))
    .map((key) => `payloadProfile.${key}: not used by a gateway profile`);
  problems.push(...identityProblems(profile));
  const prefix = profile.topicPrefix;
  if (
    typeof prefix === 'string' &&
    TOPIC_PREFIX_PATTERN.test(prefix) &&
    topics.length > 0 &&
    !topics.some((filter) => topicFiltersOverlap(filter, `${prefix}/#`))
  ) {
    problems.push(
      `payloadProfile.topicPrefix: no topic filter of mqtt.topics reaches ${prefix}/#`,
    );
  }
  return problems;
}

/** The gateway profile of a parsed (valid) payload profile; a legacy `monitoring` block is dropped. */
export function gatewayProfileOf(profile: {
  topicPrefix?: string;
  eventIdPrefix?: string;
}): GatewayProfile {
  return {
    kind: 'gateway',
    schemaVersion: GATEWAY_SCHEMA_VERSION,
    topicPrefix: profile.topicPrefix ?? '',
    eventIdPrefix: profile.eventIdPrefix ?? '',
  };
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
