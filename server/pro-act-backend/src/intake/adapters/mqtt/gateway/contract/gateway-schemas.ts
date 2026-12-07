import { GatewayMessageTypeName } from '../message-types/message-type';

/**
 * Checked copies of `contracts/mqtt/1.0/*.schema.json` (contract 1.0, `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`
 * §2.4 and §3, JSON Schema 2020-12) so the backend reads no file outside its build context at runtime.
 * `contract-parity.spec.ts` fails when a copy, its published file and the 06 document drift apart.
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

/** The envelope fields of PLA, downtime and measurement messages (06 §2). */
const ENVELOPE = {
  schema_version: common('schema_version'),
  event_id: common('event_id'),
  event_revision: common('revision'),
  published_at: common('instant'),
  unit_code: common('code'),
};

const PLA_REASONS = {
  type: 'array',
  minItems: 1,
  maxItems: 20,
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['reason_code'],
    properties: {
      reason_code: common('code'),
      quantity: common('quantity'),
      share: { type: 'number', exclusiveMinimum: 0, maximum: 1 },
    },
    oneOf: [{ required: ['quantity'] }, { required: ['share'] }],
  },
};

const PLA_DECLARED_SCHEMA = {
  $schema: DRAFT,
  $id: `${BASE}/pla_declared.schema.json`,
  type: 'object',
  additionalProperties: false,
  required: [
    'schema_version',
    'message_type',
    'event_id',
    'event_revision',
    'published_at',
    'unit_code',
    'production_date',
    'cadence',
    'period_start',
    'period_end',
    'product_code',
    'planned',
    'actual_good',
    'shortfall',
    'status',
  ],
  properties: {
    schema_version: ENVELOPE.schema_version,
    message_type: { const: 'pla_declared' },
    event_id: ENVELOPE.event_id,
    event_revision: ENVELOPE.event_revision,
    published_at: ENVELOPE.published_at,
    unit_code: ENVELOPE.unit_code,
    production_date: common('date'),
    cadence: { enum: ['shift', 'day'] },
    shift_name: { ...common('code'), examples: ['Day', 'Night'] },
    period_start: common('boundary'),
    period_end: common('boundary'),
    product_code: common('code'),
    planned: common('quantity'),
    actual_good: common('quantity'),
    shortfall: common('quantity'),
    status: { enum: ['DETECTED', 'CONFIRMED', 'CORRECTED', 'CANCELLED'] },
    reasons: PLA_REASONS,
    measurement_quality: {
      type: 'object',
      additionalProperties: false,
      required: ['flag', 'weigher_fault'],
      properties: {
        flag: { enum: ['GOOD', 'QUESTIONABLE', 'SUBSTITUTED', 'BAD'] },
        weigher_fault: { type: 'boolean' },
        note: { type: 'string', maxLength: 500 },
      },
    },
    pi_source: common('pi_source'),
  },
  if: { properties: { cadence: { const: 'shift' } } },
  then: { required: ['shift_name'] },
  else: { not: { required: ['shift_name'] } },
} as const;

const DOWNTIME_STOP_SCHEMA = {
  $schema: DRAFT,
  $id: `${BASE}/downtime_stop.schema.json`,
  type: 'object',
  additionalProperties: false,
  required: [
    'schema_version',
    'message_type',
    'event_id',
    'event_revision',
    'published_at',
    'unit_code',
    'production_date',
    'status',
    'start_time',
  ],
  properties: {
    schema_version: ENVELOPE.schema_version,
    message_type: { const: 'downtime_stop' },
    event_id: ENVELOPE.event_id,
    event_revision: ENVELOPE.event_revision,
    published_at: ENVELOPE.published_at,
    unit_code: ENVELOPE.unit_code,
    production_date: common('date'),
    status: { enum: ['OPEN', 'CLOSED', 'CANCELLED'] },
    start_time: common('instant'),
    end_time: { anyOf: [common('instant'), { type: 'null' }] },
    equipment_code: common('code'),
    reason_code: common('code'),
    schedule_class: { enum: ['planned', 'unplanned', 'external'] },
    impact: { enum: ['full_stop', 'partial'] },
    capacity_loss_fraction: {
      type: 'number',
      exclusiveMinimum: 0,
      maximum: 1,
    },
    description: { type: 'string', maxLength: 500 },
    pi_source: common('pi_source'),
  },
  allOf: [
    {
      if: { properties: { status: { const: 'OPEN' } } },
      then: { properties: { end_time: { type: 'null' } } },
    },
    {
      if: { properties: { status: { const: 'CLOSED' } } },
      then: {
        required: ['end_time'],
        properties: { end_time: { type: 'string' } },
      },
    },
    {
      if: { required: ['capacity_loss_fraction'] },
      then: {
        required: ['impact'],
        properties: { impact: { const: 'partial' } },
      },
    },
  ],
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

const GATEWAY_STATUS_SCHEMA = {
  $schema: DRAFT,
  $id: `${BASE}/gateway_status.schema.json`,
  type: 'object',
  additionalProperties: false,
  required: [
    'schema_version',
    'message_type',
    'gateway_id',
    'boot_id',
    'state',
    'published_at',
    'heartbeat_interval_s',
  ],
  properties: {
    schema_version: common('schema_version'),
    message_type: { const: 'gateway_status' },
    gateway_id: { type: 'string', pattern: '^[a-z0-9][a-z0-9_-]{0,63}$' },
    boot_id: { type: 'string', minLength: 1, maxLength: 64 },
    state: { enum: ['ONLINE', 'OFFLINE'] },
    published_at: common('instant'),
    heartbeat_interval_s: { type: 'integer', minimum: 10, maximum: 300 },
    pi_connected: { type: 'boolean' },
    buffered_messages: { type: 'integer', minimum: 0, maximum: 2147483647 },
  },
} as const;

/** The schema of each message type; each `$ref`s `GATEWAY_COMMON_SCHEMA`. */
export const GATEWAY_SCHEMAS = {
  pla_declared: PLA_DECLARED_SCHEMA,
  downtime_stop: DOWNTIME_STOP_SCHEMA,
  measurement: MEASUREMENT_SCHEMA,
  gateway_status: GATEWAY_STATUS_SCHEMA,
} as const satisfies Record<GatewayMessageTypeName, object>;
