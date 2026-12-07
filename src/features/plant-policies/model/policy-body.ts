/**
 * Narrowing readers of a stored plant-rule body (`PolicyVersionView.body` is the stored JSON). A version written before
 * an option existed has no field for it; the caller states what the engine reads then (its parser's "behaves like").
 */
export type Body = Readonly<Record<string, unknown>>;

export const isRecord = (value: unknown): value is Body => typeof value === 'object' && value !== null && !Array.isArray(value);

export const objectAt = (body: Body, key: string): Body => {
  const value = body[key];
  return isRecord(value) ? value : {};
};

export function numberAt(body: Body, key: string): number | null {
  const value = body[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function booleanAt(body: Body, key: string, absent: boolean): boolean {
  const value = body[key];
  return typeof value === 'boolean' ? value : absent;
}

export function stringAt(body: Body, key: string): string | null {
  const value = body[key];
  return typeof value === 'string' ? value : null;
}

export function oneOfAt<T extends string>(body: Body, key: string, allowed: readonly T[], absent: T): T {
  const value = body[key];
  return allowed.find((option) => option === value) ?? absent;
}

export interface EscalationStep {
  afterHours: number;
  role: string;
}

export function escalationsAt(body: Body): EscalationStep[] {
  const value = body.escalations;
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).flatMap((step) => {
    const afterHours = numberAt(step, 'afterHours');
    const role = stringAt(step, 'role');
    return afterHours !== null && role ? [{ afterHours, role }] : [];
  });
}

export interface Materiality {
  enabled: boolean;
  thresholds: Record<string, number>;
  reviewerRoles: string[];
}

/** The month close's materiality routing, carried over as stored (not edited on this card). */
export function materialityAt(body: Body): Materiality {
  const raw = objectAt(body, 'materiality');
  const thresholds = Object.fromEntries(Object.entries(objectAt(raw, 'thresholds')).filter((entry): entry is [string, number] => typeof entry[1] === 'number'));
  const roles = Array.isArray(raw.reviewerRoles) ? raw.reviewerRoles.filter((role): role is string => typeof role === 'string') : [];
  return { enabled: booleanAt(raw, 'enabled', false), thresholds, reviewerRoles: roles };
}

/** `value` rounded to `places` decimals, as a number (float noise removed; display text is the caller's formatter's). */
export const roundTo = (value: number, places: number): number => Math.round(value * 10 ** places) / 10 ** places;
/** A 0–1 share as a percent figure without float noise (0.07 → 7). */
export const percentOf = (share: number): number => roundTo(share * 100, 6);
/** A percent figure as the 0–1 share the server stores (98 → 0.98). */
export const shareOf = (percent: number): number => roundTo(percent / 100, 8);
