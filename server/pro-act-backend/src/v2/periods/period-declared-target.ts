import { EntityManager } from 'typeorm';
import { CalculationRun } from '../../accounting/entities/calculation-run.entity';
import { PeriodLedgerTotal } from '../../accounting/entities/period-ledger-total.entity';
import { DECLARED_EVENTS_SQL } from '../../accounting/loss-event-rows';
import type { PeriodGrain } from '../../domain/cadence/period-grain';
import { Dec, formatDec, toDec } from '../../domain/actuals/decimal';
import { sumOf } from '../../domain/accounting/claims';
import { declaredOrder } from '../../domain/accounting/declared-ledger';
import { declaredMatch } from '../../domain/accounting/declared-match';
import { parseDeclaredFigures } from '../../domain/events/declared-figures';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { ProductionPeriod } from '../../periods/entities/production-period.entity';
import {
  parseLossAccounting,
  policyForBasis,
  runLossBasis,
} from '../../periods/loss-accounting-policy';
import { DatePeriod, periodsOfDate } from '../../periods/date-periods';

/** A planned figure and its unit (decimal string; null = none). */
export interface DeclaredFigureV2View {
  value: string | null;
  uom: string | null;
}

/**
 * The planned figure of a period without a plan as the shown revision's run took it from the OT feed (owner, 8 Dec
 * 2026; review ruling: the note shows the figure the shown revision used, so an approved statement and its note
 * agree). `value` / `uom` are the run's stored plan-ledger target; `sourceTime` / `eventId` name the declared event of
 * the run's input fingerprint; `live` is set only when the feed has since declared another figure.
 */
export interface DeclaredTargetV2View extends DeclaredFigureV2View {
  /** the declared event's start (the PI event frame start the source gives), UTC; null when the run read none */
  sourceTime: string | null;
  eventId: string | null;
  /** the period's grain: a day or a shift */
  grain: PeriodGrain;
  /** the feed's figure now, when it differs from the run's; null when they agree */
  live: DeclaredFigureV2View | null;
}

/** A declared production loss of the unit and date, as the engine's query returns it. */
export interface DeclaredEventRow {
  id: string;
  production_date: string | null;
  shift_name: string | null;
  start_time: Date;
  end_time: Date | null;
  created_at: Date | null;
  declared_figures: unknown;
}

/**
 * The period's declared event by the engine's rule (I10, `chooseDeclaredEvent`): of the events matched to the period
 * by date and shift (`declaredMatch`), the first in `declaredOrder` (earliest start, earliest recorded, lowest id).
 */
export function periodDeclaredEvent(
  periodId: string,
  events: readonly DeclaredEventRow[],
  datePeriods: readonly DatePeriod[],
): DeclaredEventRow | null {
  const period = datePeriods.find((p) => p.id === periodId);
  if (!period) return null;
  const windows = datePeriods.map((p) => p.window);
  const matched = events.filter(
    (e) =>
      declaredMatch(
        {
          productionDate: e.production_date,
          shiftName: e.shift_name,
          start: new Date(e.start_time),
          end: e.end_time ? new Date(e.end_time) : null,
        },
        period,
        windows,
      ) === 'match',
  );
  const keyed = matched.map((row) => ({
    row,
    start: new Date(row.start_time),
    createdAt: row.created_at ? new Date(row.created_at) : undefined,
    eventId: row.id,
  }));
  return keyed.sort(declaredOrder)[0]?.row ?? null;
}

/** The planned figure an event declares (null when it declares none) and its unit. */
export function declaredPlanned(event: DeclaredEventRow): DeclaredFigureV2View {
  const figures = parseDeclaredFigures(event.declared_figures);
  const planned = toDec(figures?.planned ?? null);
  return {
    value: planned ? formatDec(planned) : null,
    uom: figures?.uom ?? null,
  };
}

type TargetTotal = Pick<PeriodLedgerTotal, 'ledger' | 'targetQty' | 'uom'>;

/** The run's stored plan-ledger target: Σ of its slices (null when any slice lacks one) and their one unit. */
export function runTarget(
  totals: readonly TargetTotal[],
): DeclaredFigureV2View {
  const plan = totals.filter((t) => t.ledger === 'plan');
  const values = plan.map((t) => toDec(t.targetQty));
  const uoms = new Set(plan.map((t) => t.uom));
  const known = values.filter((v): v is Dec => v !== null);
  const complete = plan.length > 0 && known.length === values.length;
  return {
    value: complete ? formatDec(sumOf(known)) : null,
    uom: uoms.size === 1 ? [...uoms][0] : null,
  };
}

/** Whether the run took its target from the OT feed (`targetSource: declared` on the basis the run recorded). */
async function runTargetIsDeclared(
  manager: EntityManager,
  run: CalculationRun,
  unitId: string,
): Promise<boolean> {
  const ref = run.policyVersions.find((p) => p.kind === 'loss_accounting');
  if (!ref) return false;
  const stored = await manager.findOneBy(AccountingPolicy, { id: ref.id });
  if (!stored) return false;
  const policy = parseLossAccounting(stored.body);
  const basis = runLossBasis(run, policy, unitId);
  return policyForBasis(policy, basis).targetSource === 'declared';
}

/** The run's declared events of the date: the production losses its input fingerprint names, whatever their state now. */
export const RUN_DECLARED_EVENTS_SQL = `SELECT "id", to_char("production_date", 'YYYY-MM-DD') AS "production_date",
       "shift_name", "start_time", "end_time", "created_at", "declared_figures"
  FROM "production_events"
 WHERE "tenant_id" = $1 AND "id" = ANY($2::uuid[]) AND "production_date" = $3::date
   AND "declared_figures" IS NOT NULL AND "physical_type" = 'production_loss'`;

function sameFigure(a: DeclaredFigureV2View, b: DeclaredFigureV2View): boolean {
  const x = toDec(a.value);
  const y = toDec(b.value);
  if (!x || !y) return x === y;
  return x.eq(y) && a.uom === b.uom;
}

/** The shown revision's run and its stored ledger totals (`RevisionState`). */
export interface RevisionRun {
  run: CalculationRun | null;
  totals: readonly TargetTotal[];
}

/** The event the run read for the period (from its input fingerprint). */
async function runEvent(
  manager: EntityManager,
  period: ProductionPeriod,
  run: CalculationRun,
  datePeriods: readonly DatePeriod[],
): Promise<DeclaredEventRow | null> {
  const ids = run.inputFingerprint.eventRevisions.map((e) => e.eventId);
  if (ids.length === 0) return null;
  const rows = await manager.query<DeclaredEventRow[]>(
    RUN_DECLARED_EVENTS_SQL,
    [period.tenantId, ids, period.localDate],
  );
  return periodDeclaredEvent(period.id, rows, datePeriods);
}

/** The feed's figure now: the period's event by the engine's own query (live, not retracted or superseded). */
async function liveFigure(
  manager: EntityManager,
  period: ProductionPeriod,
  datePeriods: readonly DatePeriod[],
): Promise<DeclaredFigureV2View> {
  const rows = await manager.query<DeclaredEventRow[]>(DECLARED_EVENTS_SQL, [
    period.tenantId,
    period.unitId,
    period.localDate,
  ]);
  const event = periodDeclaredEvent(period.id, rows, datePeriods);
  return event ? declaredPlanned(event) : { value: null, uom: null };
}

/**
 * The declared target of the shown revision of a period without a plan whose run took its target from the OT feed;
 * null for a period with a plan, a revision without a run, or a run whose target is the plan's.
 */
export async function revisionDeclaredTarget(
  manager: EntityManager,
  period: ProductionPeriod,
  { run, totals }: RevisionRun,
): Promise<DeclaredTargetV2View | null> {
  if (period.selectedPlanVersionId || !run) return null;
  if (!(await runTargetIsDeclared(manager, run, period.unitId))) return null;
  const used = runTarget(totals);
  const datePeriods = await periodsOfDate(manager, period);
  const source = await runEvent(manager, period, run, datePeriods);
  const live = await liveFigure(manager, period, datePeriods);
  return {
    ...used,
    sourceTime: source ? new Date(source.start_time).toISOString() : null,
    eventId: source?.id ?? null,
    grain: period.grain,
    live: sameFigure(used, live) ? null : live,
  };
}
