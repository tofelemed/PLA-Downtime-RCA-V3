import { EntityManager } from 'typeorm';
import { ValuationBasis } from '../domain/profiles/profile.types';
import {
  DemandStatusSnapshot,
  PlannedRateSnapshot,
  ReworkLotSnapshot,
  ReworkYieldSnapshot,
  VALUATION_ENGINE_VERSION,
  ValuationContext,
  ValuationPolicySnapshot,
  ValuationRateSnapshot,
} from '../domain/valuation/valuation.types';
import {
  parseValuationPolicy,
  VALUATION_POLICY_V4_BODY,
} from '../domain/valuation/valuation-policy';
import { PolicyVersionRef } from '../periods/entities/actuals-run.entity';
import { loadReworkInputs } from './rework-inputs.loader';
import { resolveValuationPolicy, snapshotOf } from './valuation-policy.store';

interface RateRow {
  id: string;
  version: number;
  owner_id: string;
  basis: ValuationBasis;
  value: string;
  /** null only for a ratio basis (`rework_yield`) */
  currency: string | null;
  per_uom: string;
  effective_from: Date;
  effective_to: Date | null;
}

interface DemandRow {
  id: string;
  version: number;
  product_id: string;
  status: string;
  effective_from: Date;
  effective_to: Date | null;
}

/** Bases a v1 / v2 policy reads (kept, so their contexts and run hashes are unchanged). */
const CLASSIC_BASES: ValuationBasis[] = [
  'contribution_margin',
  'standard_cost',
  'cost_per_hour',
];

const RATES_SQL = `SELECT "id", "version", COALESCE("profile_id", "impact_code_id") AS "owner_id", "basis",
       "value"::text AS "value", "currency", "per_uom", "effective_from", "effective_to"
  FROM "valuation_rates"
 WHERE "tenant_id" = $1 AND "state" = 'approved'
   AND ("profile_id" = ANY($2::uuid[]) OR "impact_code_id" = ANY($3::uuid[]))
   AND "effective_from" < $5 AND ("effective_to" IS NULL OR "effective_to" > $4)
   AND ($6::text[] IS NULL OR "basis"::text = ANY($6::text[]))
 ORDER BY "id"`;

const DEMAND_SQL = `SELECT "id", "version", "product_id", "status", "effective_from", "effective_to"
  FROM "demand_statuses"
 WHERE "tenant_id" = $1 AND "state" = 'approved' AND "product_id" = ANY($2::uuid[])
   AND "effective_from" < $4 AND ("effective_to" IS NULL OR "effective_to" > $3)
 ORDER BY "id"`;

const iso = (value: Date | null) =>
  value === null ? null : new Date(value).toISOString();

const RATIO_BASIS = 'rework_yield';

function toRate(row: RateRow): ValuationRateSnapshot {
  return {
    id: row.id,
    version: row.version,
    ownerId: row.owner_id,
    basis: row.basis,
    value: row.value,
    currency: row.currency ?? '',
    perUom: row.per_uom,
    from: new Date(row.effective_from).toISOString(),
    to: iso(row.effective_to),
  };
}

/** SME V2 (2.8.0): a rework yield is a ratio of a profile, kept out of the money rates. */
function toYield(row: RateRow): ReworkYieldSnapshot {
  return {
    id: row.id,
    version: row.version,
    profileId: row.owner_id,
    value: row.value,
    from: new Date(row.effective_from).toISOString(),
    to: iso(row.effective_to),
  };
}

function toDemand(row: DemandRow): DemandStatusSnapshot {
  return {
    id: row.id,
    version: row.version,
    productId: row.product_id,
    constrained: row.status === 'demand_constrained',
    from: new Date(row.effective_from).toISOString(),
    to: iso(row.effective_to),
  };
}

export interface LoadedValuation {
  context: ValuationContext;
  /** null when the plant has no valuation policy in force (nothing is valued, nothing is recorded) */
  ref: PolicyVersionRef | null;
}

export interface ValuationPeriod {
  id: string;
  tenantId: string;
  unitId: string;
  utcStart: Date;
  utcEnd: Date;
}

export interface ValuationOwners {
  profileIds: string[];
  impactCodeIds: string[];
  /** products of the slices (demand statuses, SME V3) */
  productIds?: string[];
}

/**
 * Freezes what a run's valuation reads (plan 2.6): the `valuation_basis` version in force at the period
 * start, and — only when it is approved — the approved valuation rates of the slices' profiles and the
 * causes' cost codes and, for the economic view (v3), the approved demand statuses of the period's
 * products, the profiles' rework yields and the unit's approved rework lots with their recovery movements
 * and planning rates (2.8.0). No FX rates (2.9.0, owner decision 9: USD only, nothing is converted). The
 * context is stored on the run and hashed, so an approval changes the next run.
 */
export async function loadValuationContext(
  manager: EntityManager,
  period: ValuationPeriod,
  owners: ValuationOwners,
): Promise<LoadedValuation> {
  const policy = await resolveValuationPolicy(manager, period, period.utcStart);
  if (!policy) {
    // no version in force (a read never seeds one, 6.3b): the version 4 template, unapproved, values nothing
    // with the reason `policy_unapproved`, as the former first-use row did
    return { context: contextOf(NO_POLICY, { rates: [] }), ref: null };
  }
  const snapshot = snapshotOf(policy);
  const ref = {
    id: policy.id,
    kind: 'valuation_basis',
    version: policy.version,
  };
  if (!snapshot.approved) {
    return { context: contextOf(snapshot, { rates: [] }), ref };
  }
  const loaded = await approvedInputs(manager, period, owners, snapshot);
  return { context: contextOf(snapshot, loaded), ref };
}

interface Inputs {
  rates: ValuationRateSnapshot[];
  demand?: DemandStatusSnapshot[];
  reworkLots?: ReworkLotSnapshot[];
  reworkYields?: ReworkYieldSnapshot[];
  plannedRates?: PlannedRateSnapshot[];
}

const NO_POLICY = parseValuationPolicy(VALUATION_POLICY_V4_BODY, {
  id: null,
  version: null,
  approved: false,
});

function contextOf(
  policy: ValuationPolicySnapshot,
  inputs: Inputs,
): ValuationContext {
  return { engineVersion: VALUATION_ENGINE_VERSION, policy, ...inputs };
}

/** Approved rates and — for the economic view — demand statuses and rework inputs the policy needs, with their values. */
async function approvedInputs(
  manager: EntityManager,
  period: ValuationPeriod,
  owners: ValuationOwners,
  policy: ValuationPolicySnapshot,
): Promise<Inputs> {
  const window = [period.utcStart, period.utcEnd];
  const productIds = [...new Set(owners.productIds ?? [])].sort();
  const profileIds = [...new Set(owners.profileIds)].sort();
  const [rates, demand, rework] = await Promise.all([
    manager.query<RateRow[]>(RATES_SQL, [
      period.tenantId,
      profileIds,
      [...new Set(owners.impactCodeIds)].sort(),
      ...window,
      policy.economic ? null : CLASSIC_BASES,
    ]),
    policy.economic
      ? manager.query<DemandRow[]>(DEMAND_SQL, [
          period.tenantId,
          productIds,
          ...window,
        ])
      : Promise.resolve([]),
    policy.economic
      ? loadReworkInputs(manager, period, profileIds)
      : Promise.resolve(null),
  ]);
  return {
    rates: rates.filter((r) => r.basis !== RATIO_BASIS).map(toRate),
    ...(policy.economic ? { demand: demand.map(toDemand) } : {}),
    ...(rework ? economicExtras(rework, rates) : {}),
  };
}

/** 2.8.0 economic inputs, each only when present (contexts without rework keep their shape). */
function economicExtras(
  rework: Awaited<ReturnType<typeof loadReworkInputs>>,
  rates: readonly RateRow[],
): Partial<Inputs> {
  const yields = rates.filter((r) => r.basis === RATIO_BASIS).map(toYield);
  // planning rates turn recorded reprocessing time into displaced output: needed only with rework lots
  const lots = rework.reworkLots.length > 0;
  return {
    ...(lots ? { reworkLots: rework.reworkLots } : {}),
    ...(yields.length ? { reworkYields: yields } : {}),
    ...(lots && rework.plannedRates.length
      ? { plannedRates: rework.plannedRates }
      : {}),
  };
}
