import Ajv2020, { ErrorObject, ValidateFunction } from 'ajv/dist/2020';
import { MessageViolation } from '../../contracts/mqtt-message-validator';
import { GatewayMessageTypeName } from '../message-types/message-type';
import { GATEWAY_COMMON_SCHEMA, GATEWAY_SCHEMAS } from './gateway-schemas';

let compiled: Map<GatewayMessageTypeName, ValidateFunction> | null = null;

/** One ajv validator per message type, compiled once per process, with the shared definitions registered. */
function validators(): Map<GatewayMessageTypeName, ValidateFunction> {
  if (compiled) return compiled;
  // `required` inside if/then names properties declared at the top level, hence strictRequired off;
  // the measurement `value` is a union (number | string | null), hence allowUnionTypes
  const ajv = new Ajv2020({
    allErrors: true,
    strict: true,
    strictRequired: false,
    allowUnionTypes: true,
  });
  ajv.addSchema(GATEWAY_COMMON_SCHEMA);
  compiled = new Map(
    (
      Object.entries(GATEWAY_SCHEMAS) as Array<[GatewayMessageTypeName, object]>
    ).map(([type, schema]) => [type, ajv.compile(schema)]),
  );
  return compiled;
}

/**
 * Violations of a parsed message against the contract 1.0 schema of its type (empty = conforms). The path names
 * the field: ajv's instance path, plus the unknown or missing property when ajv names one (`/plant`, `/status`).
 */
export function validateGatewayPayload(
  type: GatewayMessageTypeName,
  json: unknown,
): MessageViolation[] {
  const validate = validators().get(type);
  if (!validate) return [{ path: '/', message: `no contract for ${type}` }];
  if (validate(json)) return [];
  return (validate.errors ?? []).map(toViolation);
}

function toViolation(error: ErrorObject): MessageViolation {
  const params = error.params as {
    additionalProperty?: string;
    missingProperty?: string;
  };
  const property = params.additionalProperty ?? params.missingProperty;
  const path =
    property === undefined
      ? error.instancePath
      : `${error.instancePath}/${property}`;
  return { path: path || '/', message: error.message ?? error.keyword };
}
