import { MessageViolation } from '../../contracts/mqtt-message-validator';
import {
  GATEWAY_MESSAGE_TYPE_NAMES,
  GatewayMessageTypeName,
} from '../message-types/message-type';
import { GATEWAY_SCHEMAS } from './gateway-schemas';
import { isInstant } from '../../../../../domain/time/instant';

/**
 * Instants that pass the contract pattern but do not exist (06 §4.1 "a date or instant that does not exist" →
 * `schema_invalid`). The 1.0 patterns check digits only, so month 13, hour 25, second 60 (a leap second) or an
 * offset of +25:00 reach the decoder; reading one would throw and the message would never be acknowledged. The rule
 * is Phase 1's `isInstant` (`domain/time/instant.ts`): a real calendar date, a clock within one day (no 24:00, no
 * leap second), an offset within ±23:59.
 */

/** Where the instants of a message are, from its schema: `["samples", "*", "timestamp"]`, … */
type Pointer = readonly string[];

const INSTANT_REFS: ReadonlySet<string> = new Set([
  'common.schema.json#/$defs/instant',
  'common.schema.json#/$defs/boundary',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The pointers of every `instant` / `boundary` field of a schema (properties, `anyOf`, array items). */
export function instantPointersOf(
  schema: unknown,
  at: Pointer = [],
): Pointer[] {
  if (!isRecord(schema)) return [];
  if (typeof schema.$ref === 'string' && INSTANT_REFS.has(schema.$ref)) {
    return [at];
  }
  const anyOf = Array.isArray(schema.anyOf) ? schema.anyOf : [];
  const properties = isRecord(schema.properties) ? schema.properties : {};
  return [
    ...anyOf.flatMap((branch) => instantPointersOf(branch, at)),
    ...Object.entries(properties).flatMap(([key, property]) =>
      instantPointersOf(property, [...at, key]),
    ),
    ...instantPointersOf(schema.items, [...at, '*']),
  ];
}

const INSTANT_POINTERS = Object.fromEntries(
  GATEWAY_MESSAGE_TYPE_NAMES.map((type) => [
    type,
    instantPointersOf(GATEWAY_SCHEMAS[type]),
  ]),
) as Readonly<Record<GatewayMessageTypeName, Pointer[]>>;

/** The values at a pointer with their JSON paths (`*` walks every array item). */
function valuesAt(
  json: unknown,
  pointer: Pointer,
  path = '',
): Array<{ path: string; value: unknown }> {
  if (pointer.length === 0) return [{ path, value: json }];
  const [head, ...rest] = pointer;
  if (head === '*') {
    return Array.isArray(json)
      ? json.flatMap((item, index) => valuesAt(item, rest, `${path}/${index}`))
      : [];
  }
  if (!isRecord(json) || json[head] === undefined) return [];
  return valuesAt(json[head], rest, `${path}/${head}`);
}

/** Every instant field of a message with its JSON path (`/samples/2/timestamp`), in schema order; absent ones skipped. */
export function instantValuesOf(
  type: GatewayMessageTypeName,
  json: unknown,
): Array<{ path: string; value: unknown }> {
  return INSTANT_POINTERS[type].flatMap((pointer) => valuesAt(json, pointer));
}

/** The instants of a schema-valid message that do not exist, by JSON path (empty = every instant is real). */
export function instantViolations(
  type: GatewayMessageTypeName,
  json: unknown,
): MessageViolation[] {
  return instantValuesOf(type, json)
    .filter(({ value }) => typeof value === 'string' && !isInstant(value))
    .map(({ path, value }) => ({
      path,
      message: `${String(value)} is not a real instant (no such date, time or offset)`,
    }));
}
