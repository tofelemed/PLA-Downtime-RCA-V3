import { GatewayMessageTypeName } from './message-types/message-type';
import { GATEWAY_MESSAGE_TYPES } from './message-types/registry';

/**
 * Topics of contract 1.0 (06 §1.1): `<prefix>/<suffix>[/<unit_code>]` with the suffixes `pla`, `downtime` and
 * `measurement/<unit_code>` (`status` was dropped on 12 Dec 2026 and is refused like any unknown suffix). The depth is fixed per type; levels are ASCII letters, digits, `-`, `_`.
 */
const LEVEL = /^[A-Za-z0-9_-]+$/;

export interface GatewayTopicRoute {
  type: GatewayMessageTypeName;
  /** the `<unit_code>` level (`measurement` only), else null */
  unitCode: string | null;
}

function typeOfSuffix(suffix: string): GatewayMessageTypeName | null {
  const match = Object.values(GATEWAY_MESSAGE_TYPES).find(
    (type) => type.topicSuffix === suffix,
  );
  return match?.name ?? null;
}

/** The message type (and unit level) of a topic under the connection's prefix, or the problem with it. */
export function gatewayTypeOfTopic(
  topic: string,
  prefix: string,
): GatewayTopicRoute | string {
  if (!topic.startsWith(`${prefix}/`)) {
    return `topic ${topic} is not under the gateway prefix ${prefix}`;
  }
  const levels = topic.slice(prefix.length + 1).split('/');
  const type = typeOfSuffix(levels[0]);
  if (!type) {
    return `topic ${topic} matches no message type ("${levels[0]}" is not pla, downtime or measurement)`;
  }
  const depth = GATEWAY_MESSAGE_TYPES[type].unitLevel ? 2 : 1;
  if (levels.length !== depth) {
    return depth === 2
      ? `topic ${topic}: ${levels[0]} takes exactly one <unit_code> level`
      : `topic ${topic}: ${levels[0]} takes no further level`;
  }
  if (depth === 2 && !LEVEL.test(levels[1])) {
    return `topic ${topic}: the unit level may hold only ASCII letters, digits, - and _`;
  }
  return { type, unitCode: depth === 2 ? levels[1] : null };
}

/** The topic a type is published on, e.g. `<prefix>/pla` or `<prefix>/measurement/{unit_code}`. */
export function gatewayTopicOf(
  type: GatewayMessageTypeName,
  prefix: string,
): string {
  const { topicSuffix, unitLevel } = GATEWAY_MESSAGE_TYPES[type];
  return unitLevel
    ? `${prefix}/${topicSuffix}/{unit_code}`
    : `${prefix}/${topicSuffix}`;
}
