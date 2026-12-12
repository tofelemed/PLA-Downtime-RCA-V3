import { instantViolations } from './contract/gateway-instants';
import { validateGatewayPayload } from './contract/gateway-validator';
import { describeViolations } from './contract/violations';
import { GatewayTopicRoute } from './gateway-topic';
import { GATEWAY_SCHEMA_VERSION } from './message-types/message-type';

/** A contract 1.0 check a `measurement` message failed, with its quarantine code. */
export interface MeasurementProblem {
  code: 'UNSUPPORTED_VERSION' | 'TOPIC_SHAPE' | 'SCHEMA_INVALID';
  detail: string;
}

/**
 * The contract 1.0 stages a `measurement` message still passes (06 §4.1), unchanged until the type is removed:
 * `schema_version` "1.0" (`UNSUPPORTED_VERSION`) → `message_type` and `unit_code` agree with the topic
 * (`TOPIC_SHAPE`) → the closed schema, then every instant real (`SCHEMA_INVALID`). Null = the message passes.
 */
export function measurementProblem(
  json: Record<string, unknown>,
  route: GatewayTopicRoute,
): MeasurementProblem | null {
  const version = versionProblem(json.schema_version);
  if (version) return { code: 'UNSUPPORTED_VERSION', detail: version };
  const disagreement = topicDisagreement(json, route);
  if (disagreement) return { code: 'TOPIC_SHAPE', detail: disagreement };
  const schema = validateGatewayPayload('measurement', json);
  const violations = schema.length > 0 ? schema : instantViolations(json);
  if (violations.length === 0) return null;
  return { code: 'SCHEMA_INVALID', detail: describeViolations(violations) };
}

function versionProblem(version: unknown): string | null {
  if (version === undefined) return 'schema_version is missing';
  return version === GATEWAY_SCHEMA_VERSION
    ? null
    : `schema_version ${JSON.stringify(version)} is not supported (${GATEWAY_SCHEMA_VERSION})`;
}

/** A missing or non-string field is left to the schema stage, which names it. */
function topicDisagreement(
  json: Record<string, unknown>,
  route: GatewayTopicRoute,
): string | null {
  const { message_type: messageType, unit_code: unitCode } = json;
  if (typeof messageType === 'string' && messageType !== route.type) {
    return `message_type "${messageType}" differs from the topic's ${route.type}`;
  }
  if (
    route.unitCode !== null &&
    typeof unitCode === 'string' &&
    unitCode !== route.unitCode
  ) {
    return `unit_code "${unitCode}" differs from the topic's unit level "${route.unitCode}"`;
  }
  return null;
}
