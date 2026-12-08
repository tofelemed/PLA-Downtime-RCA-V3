import { IANAZone } from 'luxon';
import { EntityManager } from 'typeorm';
import { topicFiltersOverlap } from '../topic-filter';
import { GATEWAY_SCHEMA_VERSION } from './message-types/message-type';

/**
 * The payload profile of a gateway connection (`payloadProfile.kind = 'gateway'`, contract 1.0): where its
 * topics live, the namespace of its event ids and the feed-monitoring settings (P3-5: plant data, so versioned
 * and audited with the connection, never env).
 */
export interface GatewayMonitoring {
  /** the units that declare PLA (HDPE-TRAIN: Extruder1) */
  plaUnits: string[];
  /** minutes after a window end before a missing PLA message is alerted */
  plaDueMinutes: number;
  /** minutes after a window end before a DETECTED declaration without CONFIRMED is alerted */
  confirmDueMinutes: number;
}

export interface GatewayProfile {
  kind: 'gateway';
  schemaVersion: typeof GATEWAY_SCHEMA_VERSION;
  /** `proact/<site>/<plant>` */
  topicPrefix: string;
  /** e.g. `MRN-HDPE-`: every `event_id` must start with it */
  eventIdPrefix: string;
  monitoring: GatewayMonitoring;
}

export const TOPIC_PREFIX_PATTERN = /^proact\/[a-z0-9_-]+\/[a-z0-9_-]+$/;
export const EVENT_ID_PREFIX_PATTERN = /^[A-Z0-9]+(-[A-Z0-9]+)*-$/;
const UNIT_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const MAX_PLA_UNITS = 20;
const PROFILE_KEYS: ReadonlySet<string> = new Set([
  'kind',
  'schemaVersion',
  'topicPrefix',
  'eventIdPrefix',
  'monitoring',
]);
const MONITORING_LIMITS = {
  plaDueMinutes: { min: 1, max: 1440, default: 30 },
  confirmDueMinutes: { min: 1, max: 10_080, default: 120 },
} as const;

/** The refusal of a gateway connection that runs without the plant time zone. */
export const PLANT_ZONE_MISSING = 'plant time zone missing';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIntIn(value: unknown, min: number, max: number): boolean {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

function plaUnitsProblems(units: unknown): string[] {
  const path = 'payloadProfile.monitoring.plaUnits';
  if (!Array.isArray(units)) return [`${path}: must be an array of unit codes`];
  const problems: string[] = [];
  if (units.length > MAX_PLA_UNITS) {
    problems.push(`${path}: at most ${MAX_PLA_UNITS} unit codes`);
  }
  units.forEach((unit: unknown, index) => {
    if (typeof unit !== 'string' || !UNIT_CODE_PATTERN.test(unit)) {
      problems.push(`${path}[${index}]: must be a unit code`);
    } else if (units.indexOf(unit) !== index) {
      problems.push(`${path}[${index}]: duplicate of an earlier unit code`);
    }
  });
  return problems;
}

function monitoringProblems(monitoring: unknown): string[] {
  if (monitoring === undefined) return [];
  if (!isRecord(monitoring))
    return ['payloadProfile.monitoring: must be an object'];
  const problems = Object.keys(monitoring)
    .filter((key) => key !== 'plaUnits' && !(key in MONITORING_LIMITS))
    .map((key) => `payloadProfile.monitoring.${key}: unknown setting`);
  if (monitoring.plaUnits !== undefined) {
    problems.push(...plaUnitsProblems(monitoring.plaUnits));
  }
  for (const [key, limit] of Object.entries(MONITORING_LIMITS)) {
    const value = monitoring[key];
    if (value !== undefined && !isIntIn(value, limit.min, limit.max)) {
      problems.push(
        `payloadProfile.monitoring.${key}: must be an integer between ${limit.min} and ${limit.max}`,
      );
    }
  }
  return problems;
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
  problems.push(
    ...identityProblems(profile),
    ...monitoringProblems(profile.monitoring),
  );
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

/** The gateway profile of a parsed (valid) payload profile, with the monitoring defaults applied. */
export function gatewayProfileOf(profile: {
  topicPrefix?: string;
  eventIdPrefix?: string;
  monitoring?: Partial<GatewayMonitoring>;
}): GatewayProfile {
  const monitoring = profile.monitoring ?? {};
  return {
    kind: 'gateway',
    schemaVersion: GATEWAY_SCHEMA_VERSION,
    topicPrefix: profile.topicPrefix ?? '',
    eventIdPrefix: profile.eventIdPrefix ?? '',
    monitoring: {
      plaUnits: [...(monitoring.plaUnits ?? [])],
      plaDueMinutes:
        monitoring.plaDueMinutes ?? MONITORING_LIMITS.plaDueMinutes.default,
      confirmDueMinutes:
        monitoring.confirmDueMinutes ??
        MONITORING_LIMITS.confirmDueMinutes.default,
    },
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
