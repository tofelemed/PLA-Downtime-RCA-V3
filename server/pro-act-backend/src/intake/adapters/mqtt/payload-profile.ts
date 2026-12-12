import { validateGatewayProfile } from './gateway/gateway-profile';

/**
 * Payload profile of an MQTT connection: the decoder that reads its messages. Only the contract 1.0 gateway
 * (`docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`) is left; the contract-v1 kinds went in P8 8.1c (owner decision
 * 13). A stored connection of a removed kind stays (D-P8-3): the subscriber host parks it `profile_kind_removed`.
 */
export const PAYLOAD_PROFILE_KINDS = ['gateway'] as const;
export type PayloadProfileKind = (typeof PAYLOAD_PROFILE_KINDS)[number];

/** The stored profile; `gatewayProfileOf` in `gateway/gateway-profile.ts` reads the gateway fields of it. */
export interface PayloadProfile {
  kind: PayloadProfileKind;
  schemaVersion?: string;
  topicPrefix?: string;
  eventIdPrefix?: string;
  /** legacy feed-monitor settings: accepted, never read (removed 12 Dec 2026) */
  monitoring?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The kind of a stored or sent profile that names any kind other than the gateway, else null. */
export function removedProfileKindOf(profile: unknown): string | null {
  if (!isRecord(profile) || typeof profile.kind !== 'string') return null;
  return profile.kind === 'gateway' ? null : profile.kind;
}

/**
 * Problems of a payload profile (`<path>: <message>` each; empty = valid): a removed kind is refused with that one
 * problem, a gateway profile is checked by `validateGatewayProfile`. `topics` are the connection's topic filters: at
 * least one must reach the profile's topic prefix.
 */
export function validatePayloadProfile(
  profile: unknown,
  topics: readonly string[],
): string[] {
  if (!isRecord(profile)) return ['payloadProfile: required object'];
  const removed = removedProfileKindOf(profile);
  if (removed)
    return [`payloadProfile.kind: PROFILE_KIND_REMOVED (${removed})`];
  if (profile.kind !== 'gateway')
    return ['payloadProfile.kind: must be gateway'];
  return validateGatewayProfile(profile, topics);
}
