import {
  isInstant,
  isOperationalDate,
} from '../../../../../domain/time/instant';

/**
 * Tolerant reads of a flat OT message (`docs/MQTT_PAYLOADS_FOR_OT.md`): only the named fields are read, any other
 * field is ignored. A required field that is missing, a field of the wrong type or an impossible value throws a
 * `FieldProblem` naming the field; the parser turns it into a `SCHEMA_INVALID` rejection. An optional field that is
 * absent or `null` reads as null.
 */
export class FieldProblem extends Error {
  constructor(
    readonly path: string,
    readonly reason: string,
  ) {
    super(`${path} ${reason}`);
  }
}

/** A time with seconds and an offset (`Z` or `±HH:MM`), a fraction of up to 3 digits. */
const INSTANT =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;
/** A period boundary: a whole minute (seconds `00`, no fraction). */
const BOUNDARY = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00(Z|[+-]\d{2}:\d{2})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface NumberBounds {
  min?: number;
  /** the value must be above this */
  above?: number;
  max?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export class FieldReader {
  constructor(
    private readonly json: Readonly<Record<string, unknown>>,
    private readonly at = '',
  ) {}

  /** A required, non-empty string of at most `maxLength` characters. */
  text(key: string, maxLength?: number): string {
    return this.required(key, this.optionalText(key, maxLength));
  }

  /** A string, or null when absent, `null` or empty. */
  optionalText(key: string, maxLength?: number): string | null {
    const value = this.present(key);
    if (value === null) return null;
    if (typeof value !== 'string') throw this.problem(key, 'must be text');
    const trimmed = value.trim();
    if (maxLength !== undefined && value.length > maxLength) {
      throw this.problem(key, `is longer than ${maxLength} characters`);
    }
    return trimmed === '' ? null : value;
  }

  /** A required whole number from 1. */
  revision(key: string): number {
    const value = this.number(key, { min: 1 });
    if (!Number.isInteger(value)) {
      throw this.problem(key, 'must be a whole number');
    }
    return value;
  }

  number(key: string, bounds: NumberBounds = {}): number {
    return this.required(key, this.optionalNumber(key, bounds));
  }

  optionalNumber(key: string, bounds: NumberBounds = {}): number | null {
    const value = this.present(key);
    if (value === null) return null;
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw this.problem(key, 'must be a number');
    }
    const problem = boundsProblem(value, bounds);
    if (problem) throw this.problem(key, problem);
    return value;
  }

  optionalBoolean(key: string): boolean | null {
    const value = this.present(key);
    if (value === null || typeof value === 'boolean') return value;
    throw this.problem(key, 'must be true or false');
  }

  /** One of `values`, typed as their union. */
  oneOf<T extends string>(key: string, values: readonly T[]): T {
    const value = this.present(key);
    if (value === null) throw this.problem(key, 'is missing');
    if (!(values as readonly unknown[]).includes(value)) {
      throw this.problem(key, `must be one of ${values.join(', ')}`);
    }
    return value as T;
  }

  /** A time with an offset, as the canonical UTC form (`…T02:30:00.000Z`). `boundary`: a whole minute. */
  instant(key: string, boundary = false): string {
    return this.required(key, this.optionalInstant(key, boundary));
  }

  optionalInstant(key: string, boundary = false): string | null {
    const value = this.present(key);
    if (value === null) return null;
    if (typeof value !== 'string' || !INSTANT.test(value)) {
      throw this.problem(key, 'must be a time with a time zone');
    }
    const shown: string = value;
    if (!isInstant(value)) {
      throw this.problem(key, `${shown} is not a time that exists`);
    }
    if (boundary && !BOUNDARY.test(value)) {
      throw this.problem(key, `${value} must be a whole minute`);
    }
    return new Date(value).toISOString();
  }

  /** A required Gregorian `YYYY-MM-DD` date that exists. */
  date(key: string): string {
    const value = this.present(key);
    if (value === null) throw this.problem(key, 'is missing');
    if (typeof value !== 'string' || !DATE.test(value)) {
      throw this.problem(key, 'must be a date YYYY-MM-DD');
    }
    const shown: string = value;
    if (!isOperationalDate(value)) {
      throw this.problem(key, `${shown} is not a date that exists`);
    }
    return value;
  }

  /** The objects of a list of at most `maxItems`, or null when absent, `null` or empty. */
  optionalList(key: string, maxItems: number): FieldReader[] | null {
    const value = this.present(key);
    if (value === null) return null;
    if (!Array.isArray(value)) throw this.problem(key, 'must be a list');
    if (value.length > maxItems) {
      throw this.problem(key, `has more than ${maxItems} items`);
    }
    return value.length === 0
      ? null
      : value.map((item: unknown, index) => {
          if (!isRecord(item)) {
            throw new FieldProblem(
              this.pathOf(`${key}/${index}`),
              'must be an object',
            );
          }
          return new FieldReader(item, this.pathOf(`${key}/${index}`));
        });
  }

  /** A problem of `key` (its JSON path), for the parser's own cross-field checks. */
  problem(key: string, reason: string): FieldProblem {
    return new FieldProblem(this.pathOf(key), reason);
  }

  private pathOf(key: string): string {
    return `${this.at}/${key}`;
  }

  private present(key: string): unknown {
    const value = this.json[key];
    return value === undefined ? null : value;
  }

  private required<T>(key: string, value: T | null): T {
    if (value === null) throw this.problem(key, 'is missing');
    return value;
  }
}

function boundsProblem(value: number, bounds: NumberBounds): string | null {
  if (bounds.min !== undefined && value < bounds.min) {
    return `must be ${bounds.min} or more`;
  }
  if (bounds.above !== undefined && value <= bounds.above) {
    return `must be above ${bounds.above}`;
  }
  if (bounds.max !== undefined && value > bounds.max) {
    return `must be ${bounds.max} or less`;
  }
  return null;
}
