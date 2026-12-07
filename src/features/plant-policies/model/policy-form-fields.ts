import type { Body } from './policy-body';

/** The typed values of a draft form: a number as typed (text), a switch (boolean) or a choice (text). */
export type FieldValues = Readonly<Record<string, string | boolean>>;
/** A field's problem by field name; null or absent = fine. */
export type FormErrors = Readonly<Record<string, string | null>>;

/** One kind's form: from a stored body, to the create body, and the client checks of its DTO. */
export interface KindForm {
  init(base: Body): FieldValues;
  body(fields: FieldValues, base: Body): Record<string, unknown>;
  errors(fields: FieldValues): FormErrors;
}

/** A typed number; NaN when blank or not a number (every check refuses NaN). */
export function numberIn(fields: FieldValues, key: string): number {
  const value = fields[key];
  if (typeof value !== 'string' || value.trim() === '') return Number.NaN;
  return Number(value.trim());
}

/** A typed number that may be left blank: null when blank ("no limit", "no target"). */
export function optionalNumberIn(fields: FieldValues, key: string): number | null {
  const value = fields[key];
  return typeof value === 'string' && value.trim() === '' ? null : numberIn(fields, key);
}

export function textIn(fields: FieldValues, key: string): string {
  const value = fields[key];
  return typeof value === 'string' ? value.trim() : '';
}

export const percentProblem = (value: number) => (value >= 0 && value <= 100 ? null : 'Enter a percent from 0 to 100');
export const nonNegativeProblem = (value: number) => (value >= 0 ? null : 'Enter 0 or more');
