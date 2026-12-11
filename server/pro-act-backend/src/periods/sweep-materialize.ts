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
  /** units that failed for any other reason; the rest of the plant was swept all the same */
  failures: Array<{ unitId: string; error: unknown }>;
}

interface Deps {
  dataSource: DataSource;
  materializer: PeriodMaterializerService;
}

type UnitWindow = SweepWindow & { unitId: string };

/**
 * The periods of one plant for the sweep, in one read while nothing goes wrong. Otherwise the plant is read unit by
 * unit, so one unit never holds back the others: a unit that fails is reported in `failures`, and a unit a rule does
 * not cover throughout (422 POLICY_NOT_APPROVED) is read shift by shift, so a refusal costs only the periods that begin
 * where no rule applies, whether before, between or after covered ones. They are tried again by the next sweep.
 */
export async function materializeForSweep(
  deps: Deps,
  window: SweepWindow,
): Promise<SweepResult> {
  try {
    const created = await create(deps, window, null);
    return { created, refusals: [], failures: [] };
  } catch {
    // whatever failed is met again, and reported, by the unit it belongs to
  }
  const refusals = new Set<string>();
  const failures: SweepResult['failures'] = [];
  let created = 0;
  for (const unitId of await profiledUnits(deps.dataSource, window.tenantId)) {
    try {
      created += await unitPeriods(deps, { ...window, unitId }, refusals);
    } catch (error: unknown) {
      failures.push({ unitId, error });
    }
  }
  return { created, refusals: [...refusals], failures };
}

/** One unit's periods: the window at once, else one read per shift start of it. */
async function unitPeriods(
  deps: Deps,
  window: UnitWindow,
  refusals: Set<string>,
): Promise<number> {
  const whole = await createUnlessRefused(deps, window, refusals);
  if (whole.refusal === null) return whole.created;
  // no approved version at all: no shift of the window can be covered
  if (!isDateGap(whole.refusal)) return 0;
  let created = 0;
  for (const [from, to] of await shiftWindows(deps.dataSource, window)) {
    const shift = { ...window, from, to };
    created += (await createUnlessRefused(deps, shift, refusals)).created;
  }
  return created;
}

async function createUnlessRefused(
  deps: Deps,
  window: UnitWindow,
  refusals: Set<string>,
): Promise<{ created: number; refusal: UnprocessableEntityException | null }> {
  try {
    const created = await create(deps, window, window.unitId);
    return { created, refusal: null };
  } catch (error: unknown) {
    if (!isPolicyNotApproved(error)) throw error;
    const refusal = error as UnprocessableEntityException;
    refusals.add(refusal.message);
    return { created: 0, refusal };
  }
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

/** The window cut at the unit's shift starts: each part runs from one start to the next. */
async function shiftWindows(
  dataSource: DataSource,
  { tenantId, unitId, from, to }: UnitWindow,
): Promise<Array<[Date, Date]>> {
  const rows = await dataSource.query<Array<{ utc_start: Date }>>(
    `SELECT DISTINCT "utc_start" FROM "shift_instances"
      WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "utc_start" >= $3 AND "utc_start" < $4 ORDER BY 1`,
    [tenantId, unitId, from, to],
  );
  const starts = rows.map((row) => new Date(row.utc_start));
  return starts.map((start, i) => [start, starts[i + 1] ?? to]);
}

/** The refusing rule has approved versions, only not at that instant (`details.requestedAt`). */
function isDateGap(error: UnprocessableEntityException): boolean {
  const body = error.getResponse() as { details?: { requestedAt?: unknown } };
  return body.details?.requestedAt !== undefined;
}
