/**
 * Checked copies of `contracts/mqtt/1.0/common.schema.json` and `measurement.schema.json` (contract 1.0,
 * `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` §2.4 and §3.3, JSON Schema 2020-12) so the backend reads no file
 * outside its build context at runtime. Only `measurement` is still read by schema: `pla` and `downtime` are the flat
 * OT messages of `docs/MQTT_PAYLOADS_FOR_OT.md`, read by their own tolerant parsers (12 Dec 2026).
 * `contract-parity.spec.ts` fails when a copy and its published file drift apart.
 */
const DRAFT = 'https://json-schema.org/draft/2020-12/schema';
const BASE = 'https://schemas.traverse-forge.local/mqtt/1.0';
const TIME_OFFSET = '(Z|[+-][0-9]{2}:[0-9]{2})$';

/** `{ $ref }` to a definition of `common.schema.json`. */
const common = (name: string) => ({
  $ref: `common.schema.json#/$defs/${name}`,
});

export const GATEWAY_COMMON_SCHEMA = {
  $schema: DRAFT,
  $id: `${BASE}/common.schema.json`,
  $defs: {
    schema_version: { const: '1.0' },
    event_id: {
      type: 'string',
      maxLength: 96,
      pattern: '^[A-Z0-9]+(-[A-Z0-9]+){4,7}$',
    },
    revision: { type: 'integer', minimum: 1 },
    instant: {
      type: 'string',
      pattern: `^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\\.[0-9]{1,3})?${TIME_OFFSET}`,
    },
    boundary: {
      type: 'string',
      pattern: `^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:00${TIME_OFFSET}`,
    },
    date: {
      type: 'string',
      pattern: '^(19|20)[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$',
    },
    code: { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$' },
    uom: { type: 'string', pattern: '^[A-Za-z0-9/%°._-]{1,16}$' },
    quantity: {
      type: 'object',
      additionalProperties: false,
      required: ['value', 'uom'],
      properties: { value: { type: 'number' }, uom: { $ref: '#/$defs/uom' } },
    },
    pi_source: {
      type: 'object',
      additionalProperties: false,
      properties: {
        data_archive: { type: 'string', maxLength: 64 },
        af_server: { type: 'string', maxLength: 64 },
        af_database: { type: 'string', maxLength: 64 },
        element_path: { type: 'string', maxLength: 512 },
        event_frame_template: { type: 'string', maxLength: 128 },
        event_frame_id: {
          type: 'string',
          pattern: '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$',
        },
        points: {
          type: 'array',
          maxItems: 20,
          items: { type: 'string', maxLength: 256 },
        },
      },
    },
  },
} as const;

const MEASUREMENT_SAMPLE = {
  type: 'object',
  additionalProperties: false,
  required: ['point', 'value', 'uom', 'timestamp', 'quality'],
  properties: {
    point: { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$' },
    value: { type: ['number', 'string', 'null'], maxLength: 64 },
    uom: { anyOf: [common('uom'), { type: 'null' }] },
    timestamp: common('instant'),
    quality: {
      type: 'object',
      additionalProperties: false,
      required: ['good'],
      properties: {
        good: { type: 'boolean' },
        questionable: { type: 'boolean' },
        substituted: { type: 'boolean' },
        annotated: { type: 'boolean' },
      },
    },
    system_state: { type: 'string', maxLength: 64 },
  },
  if: { properties: { value: { type: 'null' } } },
  then: { required: ['system_state'] },
};

/** The envelope fields of a measurement message (06 §2). */
const ENVELOPE = {
  schema_version: common('schema_version'),
  event_id: common('event_id'),
  published_at: common('instant'),
  unit_code: common('code'),
};

const MEASUREMENT_SCHEMA = {
  $schema: DRAFT,
  $id: `${BASE}/measurement.schema.json`,
  type: 'object',
  additionalProperties: false,
  required: [
    'schema_version',
    'message_type',
    'event_id',
    'event_revision',
    'published_at',
    'unit_code',
    'samples',
  ],
  properties: {
    schema_version: ENVELOPE.schema_version,
    message_type: { const: 'measurement' },
    event_id: ENVELOPE.event_id,
    event_revision: { const: 1 },
    published_at: ENVELOPE.published_at,
    unit_code: ENVELOPE.unit_code,
    samples: {
      type: 'array',
      minItems: 1,
      maxItems: 500,
      items: MEASUREMENT_SAMPLE,
    },
  },
} as const;

/** The schema of each message type still read by schema; each `$ref`s `GATEWAY_COMMON_SCHEMA`. */
export const GATEWAY_SCHEMAS = {
  measurement: MEASUREMENT_SCHEMA,
} as const;

/** A message type read by its contract 1.0 schema. */
export type SchemaMessageType = keyof typeof GATEWAY_SCHEMAS;
