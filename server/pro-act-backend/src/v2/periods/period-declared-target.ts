import { EntityManager } from 'typeorm';
import { CalculationRun } from '../../accounting/entities/calculation-run.entity';
import type { PeriodGrain } from '../../domain/cadence/period-grain';
import { formatDec, toDec } from '../../domain/actuals/decimal';
import { parseDeclaredFigures } from '../../domain/events/declared-figures';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { ProductionPeriod } from '../../periods/entities/production-period.entity';
import {
  parseLossAccounting,
  policyForBasis,
  runLossBasis,
} from '../../periods/loss-accounting-policy';
import {
  DatePeriod,
  firstMatchedPeriod,
  periodsOfDate,
} from '../../periods/date-periods';
import { latestRevision } from '../../reconciliation/revision-access';

/**
 * The planned figure of a period without a plan, as the OT feed declared it (owner, 8 Dec 2026: the period page of
 * such a day says where its target comes from). Facts only: the declared planned quantity and unit, the instant the
 * source declared it for (the PI event frame start, UTC) and the event.
 */
export interface DeclaredTargetV2View {
  /** the OT planned figure, decimal string; null when the source declared no planned figure */
  value: string | null;
  uom: string | null;
  /** the declared event's start (the PI event frame start the source gives), UTC */
  sourceTime: string;
  eventId: string;
  /** the period's grain: a day or a shift */
  grain: PeriodGrain;
}

/** A live declared production loss of the unit and date, as stored. */
export interface DeclaredEventRow {
  id: string;
  productionDate: string | null;
  shiftName: string | null;
  startTime: Date;
  endTime: Date | null;
  declaredFigures: unknown;
}

/**
 * The period's declared event (I10, the engine's rule): of the events matched to the period by date and shift, the
 * first in the engine's order (earliest start, then earliest recorded, then lowest id — the rows come sorted so).
 */
export function periodDeclaredEvent(
  periodId: string,
  events: readonly DeclaredEventRow[],
  datePeriods: readonly DatePeriod[],
): DeclaredEventRow | null {
  return (
    events.find(
      (event) =>
        firstMatchedPeriod(
          {
            productionDate: event.productionDate,
            shiftName: event.shiftName,
            start: new Date(event.startTime),
            end: event.endTime ? new Date(event.endTime) : null,
          },
          datePeriods,
        )?.id === periodId,
    ) ?? null
  );
}

/** The view of a declared event's planned figure for a period of `grain`. */
export function declaredTargetView(
  event: DeclaredEventRow,
  grain: PeriodGrain,
): DeclaredTargetV2View {
  const figures = parseDeclaredFigures(event.declaredFigures);
  const planned = toDec(figures?.planned ?? null);
  return {
    value: planned ? formatDec(planned) : null,
    uom: figures?.uom ?? null,
    sourceTime: new Date(event.startTime).toISOString(),
    eventId: event.id,
    grain,
  };
}

/** Whether the period's latest run took its target from the OT feed (`targetSource: declared` on a declared basis). */
async function runTargetIsDeclared(
  manager: EntityManager,
  period: ProductionPeriod,
): Promise<boolean> {
  const revision = await latestRevision(manager, period.id);
  const run = revision?.currentRunId
    ? await manager.findOneBy(CalculationRun, { id: revision.currentRunId })
    : null;
  const ref = run?.policyVersions.find((p) => p.kind === 'loss_accounting');
  if (!run || !ref) return false;
  const stored = await manager.findOneBy(AccountingPolicy, { id: ref.id });
  if (!stored) return false;
  const policy = parseLossAccounting(stored.body);
  const basis = runLossBasis(run, policy, period.unitId);
  return policyForBasis(policy, basis).targetSource === 'declared';
}

/** Live declared production losses of the unit and date, in the engine's order. Uses IDX_production_events_declared_day. */
const EVENTS_SQL = `SELECT "id", to_char("production_date", 'YYYY-MM-DD') AS "productionDate", "shift_name" AS "shiftName",
       "start_time" AS "startTime", "end_time" AS "endTime", "declared_figures" AS "declaredFigures"
  FROM "production_events"
 WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "production_date" = $3::date
   AND "declared_figures" IS NOT NULL AND "retracted_at" IS NULL AND "physical_type" = 'production_loss'
 ORDER BY "start_time", "created_at", "id"`;

/**
 * The declared target of a period without a plan whose latest run takes its target from the OT feed; null for a
 * period with a plan, one whose target is the plan's, or one the source declared nothing for.
 */
export async function periodDeclaredTarget(
  manager: EntityManager,
  period: ProductionPeriod,
): Promise<DeclaredTargetV2View | null> {
  if (period.selectedPlanVersionId) return null;
  if (!(await runTargetIsDeclared(manager, period))) return null;
  const events = await manager.query<DeclaredEventRow[]>(EVENTS_SQL, [
    period.tenantId,
    period.unitId,
    period.localDate,
  ]);
  if (events.length === 0) return null;
  const datePeriods = await periodsOfDate(manager, {
    tenantId: period.tenantId,
    unitId: period.unitId,
    localDate: period.localDate,
  });
  const event = periodDeclaredEvent(period.id, events, datePeriods);
  return event ? declaredTargetView(event, period.grain) : null;
}
