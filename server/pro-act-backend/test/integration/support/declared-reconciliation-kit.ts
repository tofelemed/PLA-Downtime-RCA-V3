import { ensureShiftCadence } from './cadence-world';
import { ReconciliationWorld } from './reconciliation-world';

/** The unit `loss_accounting` body of the declared reconciliation specs. Test data only. */
export const DECLARED_POLICY = {
  grain: 'shift',
  dayStart: '06:00',
  lossBasis: 'declared',
  targetSource: 'declared',
  accountingUnitId: null,
  stopsCrossCheck: true,
  identityTolerance: 0,
};

export const DECLARED_FIGURES = {
  planned: 1000,
  actual: 850,
  shortfall: 150,
  uom: 't',
};

export interface CodingGateBody {
  mode: string;
  passes: boolean;
  issues: Array<{ code: string }>;
}

/** A production loss event on unit A1 (or `extra.unitId`), settled; returns its id. */
export async function declareLoss(
  env: ReconciliationWorld,
  from: string,
  to: string,
  extra: Record<string, unknown>,
): Promise<string> {
  const created = await env
    .post('production-events', {
      unitId: env.world.unitA1,
      startTime: from,
      endTime: to,
      physicalType: 'production_loss',
      ...extra,
    })
    .expect(201);
  await env.settle();
  return (created.body as { id: string }).id;
}

export interface UnitLossPolicy {
  unit: string;
  version: number;
  body: object;
  /** in force from 2026 when absent */
  window?: [string, string | null];
}

/**
 * A unit `loss_accounting` version (idempotent per version), in force from 2026 or over `window`, and the unit's
 * shift cadence row (P4 4.2b: declared needs one).
 */
export async function unitLossPolicy(
  env: ReconciliationWorld,
  policy: UnitLossPolicy,
): Promise<void> {
  const window = policy.window ?? ['2026-01-01T00:00:00Z', null];
  await env.rows(
    `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
            effective_from, effective_to, approved_at)
     VALUES ($1, 1, 'loss_accounting', $2::uuid, $2, $3, $4::jsonb, $5, $6, now())
     ON CONFLICT ON CONSTRAINT "UQ_accounting_policies_kind_scope_version" DO NOTHING`,
    [
      env.world.tenantA,
      policy.unit,
      policy.version,
      JSON.stringify(policy.body),
      ...window,
    ],
  );
  await ensureShiftCadence(env, policy.unit);
}

/** D02: the reason's version with the availability default is in force before the worlds' periods (1 Mar 2027). */
const CODE_FROM = '2027-01-01T00:00:00Z';

/** The FEED reason code, read as an availability loss (a code version, D02). */
export async function feedReason(env: ReconciliationWorld): Promise<string> {
  const reason = await env.reasonCode('FEED');
  await env.newCodeVersion(reason, { oeeComponent: 'availability' }, CODE_FROM);
  return reason;
}
