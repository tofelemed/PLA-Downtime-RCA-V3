import { UnprocessableEntityException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { isPolicyNotApproved } from '../policies/policy-errors';
import { PeriodMaterializerService } from './period-materializer.service';

export interface SweepWindow {
  tenantId: string;
  from: Date;
  to: Date;
}

export interface SweepResult {
  created: number;
  /** the refusals met on the way, one sentence per cause */
  refusals: string[];
}

interface Deps {
  dataSource: DataSource;
  materializer: PeriodMaterializerService;
}

/**
 * The periods of one plant for the sweep. A rule that does not cover some period start (422 POLICY_NOT_APPROVED) refuses
 * that period only: the plant is then read unit by unit, and a unit again from the instant its rule applies from, so one
 * refused period never holds back the plant's other units or its later periods. The refused starts are tried again by
 * the next sweep. Any other failure is thrown.
 */
export async function materializeForSweep(
  deps: Deps,
  window: SweepWindow,
): Promise<SweepResult> {
  try {
    return { created: await create(deps, window, null), refusals: [] };
  } catch (error: unknown) {
    if (!isPolicyNotApproved(error)) throw error;
  }
  const refusals = new Set<string>();
  let created = 0;
  for (const unitId of await profiledUnits(deps.dataSource, window.tenantId)) {
    created += await createFromRuleStart(deps, window, unitId, refusals);
  }
  return { created, refusals: [...refusals] };
}

/** One unit's periods, each time again from where the refusing rule starts; the start only moves forward. */
async function createFromRuleStart(
  deps: Deps,
  window: SweepWindow,
  unitId: string,
  refusals: Set<string>,
): Promise<number> {
  let from = window.from;
  while (from < window.to) {
    try {
      return await create(deps, { ...window, from }, unitId);
    } catch (error: unknown) {
      if (!isPolicyNotApproved(error)) throw error;
      refusals.add((error as Error).message);
      const next = appliesFromOf(error as UnprocessableEntityException);
      if (!next || next <= from) return 0;
      from = next;
    }
  }
  return 0;
}

async function create(
  { dataSource, materializer }: Deps,
  { tenantId, from, to }: SweepWindow,
  unitId: string | null,
): Promise<number> {
  const result = await dataSource.transaction((manager) =>
    materializer.materialize(manager, {
      tenantId,
      unitIds: unitId === null ? null : [unitId],
      from,
      to,
    }),
  );
  return result.created;
}

async function profiledUnits(
  dataSource: DataSource,
  tenantId: string,
): Promise<string[]> {
  const rows = await dataSource.query<Array<{ unit_id: string }>>(
    `SELECT DISTINCT "unit_id" FROM "production_profiles" WHERE "tenant_id" = $1 AND "state" = 'approved' ORDER BY 1`,
    [tenantId],
  );
  return rows.map((row) => row.unit_id);
}

/** From when the rule of the refusal applies (`details.appliesFrom`); null when no later version exists. */
function appliesFromOf(error: UnprocessableEntityException): Date | null {
  const body = error.getResponse() as { details?: { appliesFrom?: unknown } };
  const at = body.details?.appliesFrom;
  return typeof at === 'string' ? new Date(at) : null;
}
