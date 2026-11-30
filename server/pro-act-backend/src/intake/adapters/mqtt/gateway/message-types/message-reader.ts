import {
  GATEWAY_SCHEMA_VERSION,
  GatewayEventEnvelope,
  GatewayPiSource,
  GatewayQuantity,
} from './message-type';

/**
 * Typed reads of a message that passed its contract schema. A read that finds another shape throws: the reader and
 * the schema disagree, which is a defect of ours, not of the source. The throw never escapes: in the decoder the
 * backstop quarantines the message `SCHEMA_INVALID` and logs the error with its stack; when a handler reads a stored
 * message again, normalisation parks it as `processing_failed`.
 */
export class MessageReader {
  constructor(private readonly json: Readonly<Record<string, unknown>>) {}

  string(key: string): string {
    return this.required(key, this.optionalString(key));
  }

  optionalString(key: string): string | null {
    const value = this.present(key);
    if (value === null || typeof value === 'string') return value;
    throw mismatch(key, 'a string');
  }

  number(key: string): number {
    return this.required(key, this.optionalNumber(key));
  }

  optionalNumber(key: string): number | null {
    const value = this.present(key);
    if (value === null || typeof value === 'number') return value;
    throw mismatch(key, 'a number');
  }

  optionalBoolean(key: string): boolean | null {
    const value = this.present(key);
    if (value === null || typeof value === 'boolean') return value;
    throw mismatch(key, 'a boolean');
  }

  /** One of `values`, typed as their union. */
  oneOf<T extends string>(key: string, values: readonly T[]): T {
    const value = this.string(key);
    if (!(values as readonly string[]).includes(value)) {
      throw new Error(`gateway message: ${key} "${value}" is not allowed`);
    }
    return value as T;
  }

  optionalOneOf<T extends string>(key: string, values: readonly T[]): T | null {
    return this.json[key] === undefined || this.json[key] === null
      ? null
      : this.oneOf(key, values);
  }

  quantity(key: string): GatewayQuantity {
    return quantityOf(this.child(key), key);
  }

  /** A nested object, or null when absent. */
  optionalChild(key: string): MessageReader | null {
    const value = this.json[key];
    if (value === undefined || value === null) return null;
    return this.child(key);
  }

  child(key: string): MessageReader {
    const value = this.json[key];
    if (!isRecord(value)) {
      throw new Error(`gateway message: ${key} must be an object`);
    }
    return new MessageReader(value);
  }

  /** The objects of an array (absent → empty). */
  children(key: string): MessageReader[] {
    const value = this.json[key];
    if (value === undefined) return [];
    if (!Array.isArray(value) || !value.every(isRecord)) {
      throw new Error(`gateway message: ${key} must be an array of objects`);
    }
    return value.map((item) => new MessageReader(item));
  }

  /** The strings of an array (absent → empty). */
  strings(key: string): string[] {
    const value = this.json[key];
    if (value === undefined) return [];
    if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) {
      throw new Error(`gateway message: ${key} must be an array of strings`);
    }
    return value;
  }

  /** The raw value (for unions such as a measurement `value`). */
  raw(key: string): unknown {
    return this.json[key];
  }

  /** The value, or null when absent or null. */
  private present(key: string): unknown {
    const value = this.json[key];
    return value === undefined ? null : value;
  }

  private required<T>(key: string, value: T | null): T {
    if (value === null) throw new Error(`gateway message: ${key} is missing`);
    return value;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mismatch(key: string, expected: string): Error {
  return new Error(`gateway message: ${key} must be ${expected}`);
}

function quantityOf(reader: MessageReader, key: string): GatewayQuantity {
  try {
    return { value: reader.number('value'), uom: reader.string('uom') };
  } catch {
    throw new Error(`gateway message: ${key} must be a quantity`);
  }
}

/** The envelope fields of a PLA, downtime or measurement message (06 §2). */
export function eventEnvelopeOf(reader: MessageReader): GatewayEventEnvelope {
  return {
    schemaVersion: GATEWAY_SCHEMA_VERSION,
    eventId: reader.string('event_id'),
    eventRevision: reader.number('event_revision'),
    publishedAt: reader.string('published_at'),
    unitCode: reader.string('unit_code'),
  };
}

/** `pi_source` (06 §2.3), or null when absent. */
export function piSourceOf(reader: MessageReader): GatewayPiSource | null {
  const source = reader.optionalChild('pi_source');
  if (!source) return null;
  return {
    dataArchive: source.optionalString('data_archive'),
    afServer: source.optionalString('af_server'),
    afDatabase: source.optionalString('af_database'),
    elementPath: source.optionalString('element_path'),
    eventFrameTemplate: source.optionalString('event_frame_template'),
    eventFrameId: source.optionalString('event_frame_id'),
    points: source.strings('points'),
  };
}
