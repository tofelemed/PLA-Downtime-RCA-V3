import { GatewayMessageTypeName } from './message-types/message-type';
import { GATEWAY_MESSAGE_TYPES } from './message-types/registry';

/**
 * Topics of a gateway connection: exactly `<prefix>/pla` and `<prefix>/downtime`. `status` and `measurement` were
 * dropped on 12 Dec 2026 and are refused like any unknown suffix; no type takes a further level.
 */
export interface GatewayTopicRoute {
  type: GatewayMessageTypeName;
}

function typeOfSuffix(suffix: string): GatewayMessageTypeName | null {
  const match = Object.values(GATEWAY_MESSAGE_TYPES).find(
    (type) => type.topicSuffix === suffix,
  );
  return match?.name ?? null;
}

/** The message type of a topic under the connection's prefix, or the problem with it. */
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
    return `topic ${topic} matches no message type ("${levels[0]}" is not pla or downtime)`;
  }
  if (levels.length !== 1) {
    return `topic ${topic}: ${levels[0]} takes no further level`;
  }
  return { type };
}

/** The topic a type is published on, e.g. `<prefix>/pla`. */
export function gatewayTopicOf(
  type: GatewayMessageTypeName,
  prefix: string,
): string {
  return `${prefix}/${GATEWAY_MESSAGE_TYPES[type].topicSuffix}`;
}
