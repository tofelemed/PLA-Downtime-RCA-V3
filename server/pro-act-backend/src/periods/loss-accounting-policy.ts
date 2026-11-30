import { PolicyBodyError } from './policy-body-error';

export type LossGrain = 'shift' | 'day';
export type LossBasis = 'computed' | 'declared';
export type LossTargetSource = 'plan' | 'declared';

/**
 * `loss_accounting` body: the basis, grain and tolerance of the plant's production loss accounting. No day
 * start (Task 1.5, owner #5): a daily period starts with the production day of the calendar version in force.
 */
export interface LossAccountingPolicy {
  grain: LossGrain;
  lossBasis: LossBasis;
  targetSource: LossTargetSource;
  accountingUnitId: string | null;
  /** declared mode: product the figures are booked to when several run and no plan covers the day */
  accountingProductId: string | null;
  stopsCrossCheck: boolean;
  /** ≥ 0, in the event's uom */
  identityTolerance: number;
}

export const LOSS_ACCOUNTING_DEFAULT: LossAccountingPolicy = {
  grain: 'shift',
  lossBasis: 'computed',
  targetSource: 'plan',
  accountingUnitId: null,
  accountingProductId: null,
  stopsCrossCheck: true,
  identityTolerance: 0,
};

const FIELDS = Object.keys(LOSS_ACCOUNTING_DEFAULT);
/** Fields stored bodies may still carry and the parser drops: `dayStart` of versions 1–3 (Task 1.5). */
const LEGACY_FIELDS = ['dayStart'];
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
  const extra = Object.keys(current).filter((key) => !FIELDS.includes(key));
  if (extra.length > 0) {
    throw new PolicyBodyError(`unknown field(s): ${extra.join(', ')}`);
  }
  return { ...LOSS_ACCOUNTING_DEFAULT, ...current };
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
    grain: oneOf(value.grain, ['shift', 'day'], 'grain'),
    lossBasis,
    targetSource: lossBasis === 'computed' ? 'plan' : targetSource,
    accountingUnitId: uuidOrNull(value.accountingUnitId, 'accountingUnitId'),
    accountingProductId: uuidOrNull(
      value.accountingProductId,
      'accountingProductId',
    ),
    stopsCrossCheck: value.stopsCrossCheck,
    identityTolerance: tolerance(value.identityTolerance),
  };
}

/**
 * The basis the policy gives a unit: declared only on the accounting unit (`accountingUnitId`, null = the
 * version's own unit or every unit of a tenant-wide version); any other unit is accounted computed.
 */
export function lossBasisForUnit(
  policy: Pick<LossAccountingPolicy, 'lossBasis' | 'accountingUnitId'>,
  unitId: string,
): LossBasis {
  if (policy.lossBasis !== 'declared') return 'computed';
  const accounting = policy.accountingUnitId?.toLowerCase() ?? null;
  return accounting === null || accounting === unitId.toLowerCase()
    ? 'declared'
    : 'computed';
}

/** The policy as it applies to one unit: a declared policy reads computed (plan target) off the accounting unit. */
export function policyForUnit(
  policy: LossAccountingPolicy,
  unitId: string,
): LossAccountingPolicy {
  return lossBasisForUnit(policy, unitId) === policy.lossBasis
    ? policy
    : { ...policy, lossBasis: 'computed', targetSource: 'plan' };
}
