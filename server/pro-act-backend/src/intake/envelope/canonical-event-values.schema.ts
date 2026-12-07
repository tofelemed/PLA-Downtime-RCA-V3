import { QUALITY_SCHEMA } from './canonical-event-context.schema';

/** `values` of the canonical envelope (spec §5.1); part of `canonical-event.schema.ts`. */
export const VALUES_SCHEMA = {
  type: 'object',
  description:
    'Typed values. For interval events: template name and attributes; for measurements: a single sample or a batch of samples.',
  additionalProperties: false,
  properties: {
    templateName: { type: ['string', 'null'] },
    attributes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'type'],
        additionalProperties: false,
        properties: {
          name: { type: 'string' },
          type: {
            type: 'string',
            enum: [
              'number',
              'string',
              'boolean',
              'digital',
              'duration',
              'timestamp',
            ],
          },
          value: {},
          digital: {
            type: 'object',
            required: ['name', 'value'],
            properties: {
              name: { type: 'string' },
              value: { type: 'integer' },
              isSystem: { type: 'boolean' },
            },
          },
          unit: { type: ['string', 'null'] },
          semanticType: {
            type: ['string', 'null'],
            enum: [
              'rate',
              'counter',
              'state',
              'quality',
              'level',
              'output_increment',
              'other',
              null,
            ],
          },
        },
      },
    },
    sample: {
      type: 'object',
      required: ['signalRef', 'value'],
      properties: {
        signalRef: { type: 'string' },
        value: {},
        unit: { type: ['string', 'null'] },
        semanticType: {
          type: 'string',
          enum: [
            'rate',
            'counter',
            'state',
            'quality',
            'level',
            'output_increment',
            'other',
          ],
        },
        sequence: { type: ['integer', 'null'] },
        digital: {
          type: 'object',
          description:
            'Enumeration-set (digital state) value as the source delivered it (PI: Name, Value, IsSystem); value is then null. Added in plan 1.7.',
          required: ['name', 'value'],
          additionalProperties: false,
          properties: {
            name: { type: 'string' },
            value: { type: 'integer' },
            isSystem: { type: 'boolean' },
          },
        },
        summary: {
          type: 'object',
          description:
            'Set when the sample is a source summary over [startTime, endTime) instead of a point value (PI Total of a rate signal, PI09). Added in plan 1.7.',
          required: ['summaryType', 'calculationBasis', 'timebase'],
          additionalProperties: false,
          properties: {
            summaryType: { type: 'string', enum: ['Total'] },
            calculationBasis: { type: 'string', enum: ['TimeWeighted'] },
            timebase: { type: 'string', enum: ['s', 'min', 'h', 'd'] },
          },
        },
      },
      additionalProperties: false,
    },
    samples: {
      type: 'array',
      description:
        'A batch of samples of one source message, each with its own time, value and quality (MQTT gateway measurement, P3-1); at most 500. Added in Phase 3.',
      minItems: 1,
      maxItems: 500,
      items: {
        type: 'object',
        required: ['signalRef', 'observedAt', 'value', 'unit', 'quality'],
        additionalProperties: false,
        properties: {
          signalRef: { type: 'string', minLength: 1 },
          observedAt: { type: 'string', format: 'date-time' },
          value: {
            type: ['number', 'string', 'null'],
            description:
              'A number, a digital state name, or null with systemState.',
          },
          unit: { type: ['string', 'null'] },
          quality: QUALITY_SCHEMA,
          systemState: {
            type: 'string',
            description:
              "The source's system state name (PI I/O Timeout, Bad Input, ...) when value is null.",
          },
        },
      },
    },
    state: {
      type: 'object',
      required: ['stateRef', 'value'],
      additionalProperties: false,
      description: 'State observations (kind state, plan 1.10).',
      properties: {
        stateRef: { type: 'string', minLength: 1 },
        value: { type: ['string', 'number', 'boolean'] },
        previousValue: { type: ['string', 'number', 'boolean', 'null'] },
        sequence: { type: ['integer', 'null'] },
      },
    },
    output: {
      type: 'object',
      required: ['quantity'],
      additionalProperties: false,
      description: 'Production output of an output_event (plan 1.7).',
      properties: {
        quantity: { type: 'number' },
        unit: { type: ['string', 'null'] },
        productRef: { type: ['string', 'null'] },
        good: { type: ['boolean', 'null'] },
      },
    },
  },
} as const;
