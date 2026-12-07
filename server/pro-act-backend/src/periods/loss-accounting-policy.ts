import { PolicyBodyError } from './policy-body-error';

export type LossBasis = 'computed' | 'declared';
export type LossTargetSource = 'plan' | 'declared';

/**
 * `loss_accounting` body: the basis, target and tolerances of the plant's production loss accounting. No grain and no
 * accounting unit (P4 4.2b, F07): the per-unit PLA cadence says which units are declared and how their periods are cut.
 * Stored versions 1–3 may still carry `grain` / `dayStart` (dropped) and `accountingUnitId`, read into
 * `legacyAccountingUnitId` for runs calculated before P4 only; a new version never stores it (`newPolicyBody`).
 */
export interface LossAccountingPolicy {
  lossBasis: LossBasis;
  targetSource: LossTargetSource;
  /** declared mode: product the figures are booked to when several run and no plan covers the day */
  accountingProductId: string | null;
  stopsCrossCheck: boolean;
  /** ≥ 0, in the event's uom */
  identityTolerance: number;
  /** a stored body's `accountingUnitId`: only to read runs calculated before P4 (no recorded basis) */
  legacyAccountingUnitId: string | null;
}

export const LOSS_ACCOUNTING_DEFAULT: LossAccountingPolicy = {
  lossBasis: 'computed',
  targetSource: 'plan',
  accountingProductId: null,
  stopsCrossCheck: true,
  identityTolerance: 0,
  legacyAccountingUnitId: null,
};

/** The body keys a version stores. */
const FIELDS = [
  'lossBasis',
  'targetSource',
  'accountingProductId',
  'stopsCrossCheck',
  'identityTolerance',
];
/** Fields stored bodies may still carry and the parser drops: `dayStart` (Task 1.5) and `grain` (P4 4.2b). */
const LEGACY_FIELDS = ['dayStart', 'grain'];
/** The stored legacy field read into `legacyAccountingUnitId`. */
const LEGACY_UNIT = 'accountingUnitId';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string,
): T {
  if (!(allowed as readonly unknown[]).includes(value)) {
    throw new PolicyBodyError(`${field} must be one of ${allowed.join(', ')}`);
  }
  return value as T;
}

function uuidOrNull(value: unknown, field: string): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new PolicyBodyError(`${field} must be a uuid or null`);
  }
  return value;
}

function tolerance(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new PolicyBodyError('identityTolerance must be a number ≥ 0');
  }
  return value;
}

/**
 * The body over the defaults; refuses a non-object and unknown fields. A legacy `dayStart` (stored versions
 * 1–3, approved and immutable) is dropped silently: the calendar version in force owns the day start.
 */
function withDefaults(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new PolicyBodyError('policy body must be an object');
  }
  const current = Object.fromEntries(
    Object.entries(body).filter(([key]) => !LEGACY_FIELDS.includes(key)),
  );
  const extra = Object.keys(current).filter(
    (key) => !FIELDS.includes(key) && key !== LEGACY_UNIT,
  );
  if (extra.length > 0) {
    throw new PolicyBodyError(`unknown field(s): ${extra.join(', ')}`);
  }
  return { ...newPolicyBody(LOSS_ACCOUNTING_DEFAULT), ...current };
}

/**
 * Parses a `loss_accounting` body. Unknown fields are refused; a missing field takes the default.
 * `targetSource` only matters in declared mode, so it is normalised to `plan` when the basis is computed.
 */
export function parseLossAccounting(body: unknown): LossAccountingPolicy {
  const value = withDefaults(body);
  const lossBasis = oneOf(
    value.lossBasis,
    ['computed', 'declared'],
    'lossBasis',
  );
  const targetSource = oneOf(
    value.targetSource,
    ['plan', 'declared'],
    'targetSource',
  );
  if (typeof value.stopsCrossCheck !== 'boolean') {
    throw new PolicyBodyError('stopsCrossCheck must be a boolean');
  }
  return {
    lossBasis,
    targetSource: lossBasis === 'computed' ? 'plan' : targetSource,
    accountingProductId: uuidOrNull(
      value.accountingProductId,
      'accountingProductId',
    ),
    stopsCrossCheck: value.stopsCrossCheck,
    identityTolerance: tolerance(value.identityTolerance),
    legacyAccountingUnitId: uuidOrNull(value[LEGACY_UNIT] ?? null, LEGACY_UNIT),
  };
}

/** The body a new version stores: the policy's fields, never the legacy accounting unit. */
export function newPolicyBody(
  policy: LossAccountingPolicy,
): Record<string, unknown> {
  return {
    lossBasis: policy.lossBasis,
    targetSource: policy.targetSource,
    accountingProductId: policy.accountingProductId,
    stopsCrossCheck: policy.stopsCrossCheck,
    identityTolerance: policy.identityTolerance,
  };
}

/** The basis of a unit on a date (D-P4-2): declared when the version in force says so and a cadence row applies. */
export function unitLossBasis(
  policy: Pick<LossAccountingPolicy, 'lossBasis'>,
  cadence: { id: string } | null,
): LossBasis {
  return policy.lossBasis === 'declared' && cadence !== null
    ? 'declared'
    : 'computed';
}

/**
 * The pre-P4 rule, for runs calculated without a recorded basis: declared only on the stored accounting unit (null =
 * every unit the version applies to); any other unit computed.
 */
export function legacyLossBasis(
  policy: Pick<LossAccountingPolicy, 'lossBasis' | 'legacyAccountingUnitId'>,
  unitId: string,
): LossBasis {
  if (policy.lossBasis !== 'declared') return 'computed';
  const accounting = policy.legacyAccountingUnitId?.toLowerCase() ?? null;
  return accounting === null || accounting === unitId.toLowerCase()
    ? 'declared'
    : 'computed';
}

/** The basis a calculation run was made with: its recorded basis (R10), else the legacy rule. */
export function runLossBasis(
  run: { lossBasis: LossBasis | null },
  policy: LossAccountingPolicy,
  unitId: string,
): LossBasis {
  return run.lossBasis ?? legacyLossBasis(policy, unitId);
}

/** The policy as applied with `basis`: a computed basis reads the plan target. */
export function policyForBasis(
  policy: LossAccountingPolicy,
  basis: LossBasis,
): LossAccountingPolicy {
  return basis === policy.lossBasis
    ? policy
    : { ...policy, lossBasis: 'computed', targetSource: 'plan' };
}
