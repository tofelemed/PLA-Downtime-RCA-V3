import { MessageViolation } from '../../contracts/mqtt-message-validator';
import {
  GATEWAY_MESSAGE_TYPE_NAMES,
  GatewayMessageTypeName,
} from '../message-types/message-type';
import { GATEWAY_SCHEMAS } from './gateway-schemas';

/**
 * Instants that pass the contract pattern but do not exist (06 §4.1 "a date or instant that does not exist" →
 * `schema_invalid`). The 1.0 patterns check digits only, so month 13, hour 25, second 60 (a leap second) or an
 * offset of +25:00 reach the decoder; reading one would throw and the message would never be acknowledged. The rule
 * is Phase 1's `isInstant` (`domain/time/instant.ts`, not on this branch): a real calendar date, a clock within one
 * day (no 24:00, no leap second), an offset within ±23:59. At the Phase 1 merge `isRealInstant` becomes `isInstant`.
 */
const WIRE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,9})?(Z|[+-](\d{2}):(\d{2}))$/;

/** Where the instants of a message are, from its schema: `["samples", "*", "timestamp"]`, … */
type Pointer = readonly string[];

const INSTANT_REFS: ReadonlySet<string> = new Set([
  'common.schema.json#/$defs/instant',
  'common.schema.json#/$defs/boundary',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRealDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** A contract instant that exists: real date, clock and offset (`2026-11-03T12:05:60Z` does not). */
export function isRealInstant(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = WIRE.exec(value);
  if (!match) return false;
  const [year, month, day, hour, minute, second] = match
    .slice(1, 7)
    .map(Number);
  const offsetHour = Number(match[9] ?? 0);
  const offsetMinute = Number(match[10] ?? 0);
  return (
    isRealDate(year, month, day) &&
    hour <= 23 &&
    minute <= 59 &&
    second <= 59 &&
    offsetHour <= 23 &&
    offsetMinute <= 59 &&
    !Number.isNaN(Date.parse(value))
  );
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
    .filter(({ value }) => typeof value === 'string' && !isRealInstant(value))
    .map(({ path, value }) => ({
      path,
      message: `${String(value)} is not a real instant (no such date, time or offset)`,
    }));
}
