import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Clock } from '../common/clock/clock';
import {
  LossEvent,
  RateVersion,
  ScheduleSpan,
  SliceActualsInput,
  FlowInput,
  SliceInput,
  StreamRun,
  StreamWindow,
  TransitionStandard,
} from '../domain/accounting/accounting.types';
import {
  DeclaredPeriodInput,
  ReasonComponents,
} from '../domain/accounting/declared.types';
import { periodsOfDate } from '../periods/date-periods';
import { loadFlowInputs } from '../plant-model/flow-inputs.loader';
import { loadStreamRuns } from '../plant-model/stream-inputs.loader';
import { RateTimebase } from '../domain/actuals/actuals.types';
import { QualityClasses } from '../domain/actuals/period/quality-classes';
import { PeriodProductSlice } from '../periods/entities/period-product-slice.entity';
import { ProductionPeriod } from '../periods/entities/production-period.entity';
import { InputFingerprint } from './entities/calculation-run.entity';
import { KpiInputs, loadKpiInputs } from './kpi-inputs.loader';
import {
  byStartThenId,
  DECLARED_EVENTS_SQL,
  EVENTS_SQL,
  EventRow,
  toEvent,
} from './loss-event-rows';
import {
  loadSliceTargets,
  PlanPeriodTarget,
  targetOfSlice,
} from './plan-targets.loader';
import { loadReasonComponents } from './reason-components.loader';
import {
  loadContextModes,
  loadTransitionStandards,
} from './transition-standards.loader';

export { EVENTS_SQL } from './loss-event-rows';

/** Everything a calculation run reads, frozen once per run (plan 2.5 step 1). */
export interface AccountingInputs {
  schedule: ScheduleSpan[];
  events: LossEvent[];
  slices: SliceInput[];
  asOf: Date;
  /** approved transition standards of the unit (LA-08) */
  transitionStandards: TransitionStandard[];
  /** SME E6: the unit's stream runs over the period (empty = no streams) */
  streamRuns: StreamRun[];
  /** F09 (7.7c): the unit's approved stream versions in force over the period */
  streams: StreamWindow[];
  /** SME E2: the material-flow map upstream of the unit; null = no route into it */
  flow: FlowInput | null;
  /** SME E2: ids and versions of the routes, levels and upstream stops read (run hash) */
  flowMaterial: string[];
  fingerprint: InputFingerprint;
  /** declared mode (D02): OEE component of every (event, reason) pair as of the event start */
  reasonComponents: ReasonComponents;
  /** declared mode (D02): pairs whose code is not the plant's */
  notPlantCodes: string[];
  /** declared mode (I10): the period's date, shift and grain and the windows of the date's periods */
  period: DeclaredPeriodInput;
  /** occurrence extents and failure candidates of the KPI engine (plan 2.7) */
  kpi: KpiInputs;
}

interface RateRow {
  id: string;
  profile_id: string;
  rate_kind: 'sustained' | 'planning';
  rate: string;
  timebase: RateTimebase;
  effective_from: Date;
  effective_to: Date | null;
}

interface InstanceRow {
  utc_start: Date;
  utc_end: Date;
  is_excluded: boolean;
  exclusion_kind: string | null;
  calendar_version_id: string | null;
}

const RATES_SQL = `SELECT "id", "profile_id", "rate_kind", "rate"::text AS "rate", "timebase", "effective_from", "effective_to"
  FROM "unit_product_rates"
 WHERE "profile_id" = ANY($1::uuid[]) AND "state" = 'approved' AND "rate_kind" IN ('sustained', 'planning')
   AND "effective_from" < $3 AND ("effective_to" IS NULL OR "effective_to" > $2)
 ORDER BY "effective_from", "id"`;

const INSTANCES_SQL = `SELECT "utc_start", "utc_end", "is_excluded", "exclusion_kind", "calendar_version_id"
  FROM "shift_instances" WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "utc_start" < $4 AND "utc_end" > $3
 ORDER BY "utc_start"`;

function toSpan(row: InstanceRow): ScheduleSpan {
  return {
    start: new Date(row.utc_start),
    end: new Date(row.utc_end),
    excluded: row.is_excluded,
    exclusionKind: row.exclusion_kind,
  };
}

function toRate(row: RateRow): RateVersion {
  return {
    id: row.id,
    rate: row.rate,
    timebase: row.timebase,
    from: new Date(row.effective_from),
    to: row.effective_to ? new Date(row.effective_to) : null,
  };
}

const sorted = (values: Iterable<string>) => [...new Set(values)].sort();

/** The period's loss events and (declared mode) its date's production loss events, in one (start, id) order. */
async function loadEventRows(
  manager: EntityManager,
  period: ProductionPeriod,
): Promise<EventRow[]> {
  const events: EventRow[] = await manager.query(
    EVENTS_SQL,
    windowParams(period),
  );
  const declared: EventRow[] = await manager.query(DECLARED_EVENTS_SQL, [
    period.tenantId,
    period.unitId,
    period.localDate,
  ]);
  return declared.length
    ? [...events, ...declared].sort(byStartThenId)
    : events;
}

/** The period's date, shift and grain, and the windows of the unit's current periods of that date (A26). */
async function declaredPeriodOf(
  manager: EntityManager,
  period: ProductionPeriod,
): Promise<DeclaredPeriodInput> {
  const periods = await periodsOfDate(manager, period);
  return {
    localDate: period.localDate,
    shiftName: period.shiftName,
    grain: period.grain,
    dateWindows: periods.map((p) => p.window),
  };
}

/** $1 tenant, $2 unit, $3 period start, $4 period end. */
const windowParams = (period: ProductionPeriod) => [
  period.tenantId,
  period.unitId,
  period.utcStart,
  period.utcEnd,
];

interface FingerprintSource {
  period: ProductionPeriod;
  slices: readonly PeriodProductSlice[];
  events: readonly EventRow[];
  instances: readonly InstanceRow[];
  rateIds: string[];
  standardIds: string[];
  streamRunIds: string[];
  actualsRunId: string | null;
  /** every plan period whose target a slice carries */
  planPeriodIds: string[];
  /** set while the period is running and an open event is measured to it */
  asOf: Date | null;
}

function fingerprintOf(source: FingerprintSource): InputFingerprint {
  const { period, slices, events, instances } = source;
  return {
    periodId: period.id,
    window: {
      start: period.utcStart.toISOString(),
      end: period.utcEnd.toISOString(),
    },
    sliceIds: slices.map((s) => s.id),
    eventRevisions: events.map((e) => ({
      eventId: e.id,
      revisionId: e.revision_id,
      rowVersion: e.row_version,
    })),
    occurrenceIds: sorted(events.map((e) => e.occurrence_id)),
    actualsRunId: source.actualsRunId,
    planVersionId: period.selectedPlanVersionId,
    planPeriodIds: sorted([
      ...slices.flatMap((s) => (s.planPeriodId ? [s.planPeriodId] : [])),
      ...source.planPeriodIds,
    ]),
    rateVersionIds: source.rateIds,
    calendarVersionIds: sorted(
      [
        period.calendarVersionId,
        ...instances.map((i) => i.calendar_version_id),
      ].flatMap((v) => (v ? [v] : [])),
    ),
    transitionStandardIds: source.standardIds,
    ...(source.streamRunIds.length > 0
      ? { streamRunIds: source.streamRunIds }
      : {}),
    asOf: source.asOf ? source.asOf.toISOString() : null,
  };
}

interface SliceLookups {
  slices: readonly PeriodProductSlice[];
  rates: readonly RateRow[];
  /** slice id → the plan periods whose targets it carries */
  targets: Map<string, PlanPeriodTarget[]>;
  actuals: Map<string, SliceActualsInput>;
}

function toSliceInput(
  slice: PeriodProductSlice,
  lookups: SliceLookups,
): SliceInput {
  const own = lookups.rates.filter((r) => r.profile_id === slice.profileId);
  return {
    sliceId: slice.id,
    productId: slice.productId,
    window: { start: slice.windowFrom, end: slice.windowTo },
    uom: slice.quantityUom,
    sustainedRates: slice.profileId
      ? own.filter((r) => r.rate_kind === 'sustained').map(toRate)
      : null,
    planningRates: own.filter((r) => r.rate_kind === 'planning').map(toRate),
    target: targetOfSlice(slice, lookups.targets),
    actuals: lookups.actuals.get(slice.id) ?? null,
    concurrent: lookups.slices.some(
      (other) =>
        other.id !== slice.id &&
        other.windowFrom < slice.windowTo &&
        other.windowTo > slice.windowFrom,
    ),
  };
}

/**
 * Loads a period's accounting inputs in the run's transaction: stored shift instances (exclusions),
 * downtime / slowdown / quality / grade-transition events effective now with their latest revision, the
 * approved sustained and planning rate versions of each slice's profile, the unit's approved transition
 * standards, the slices' plan targets and the actuals of the actuals run — and the fingerprint naming each of them by id and version (FND03).
 */
@Injectable()
export class AccountingInputsLoader {
  constructor(private readonly clock: Clock) {}

  async load(
    manager: EntityManager,
    period: ProductionPeriod,
    slices: readonly PeriodProductSlice[],
    actualsRunId: string | null,
  ): Promise<AccountingInputs> {
    // DT-09: "now" from the injected clock, so a period's running state and asOf follow it (tests fix it)
    const now = new Date(Math.floor(this.clock.now().getTime() / 1000) * 1000);
    const running = period.utcEnd > now;
    const asOf = running ? now : period.utcEnd;
    const params = windowParams(period);
    const instances: InstanceRow[] = await manager.query(INSTANCES_SQL, params);
    const events = await loadEventRows(manager, period);
    const sliceInputs = await this.sliceInputs(
      manager,
      period,
      slices,
      actualsRunId,
    );
    const openMeasured = running && events.some((e) => e.end_time === null);
    const standards = await loadTransitionStandards(manager, period, events);
    const modes = await loadContextModes(manager, slices, events);
    const streams = await loadStreamRuns(manager, {
      tenantId: period.tenantId,
      unitId: period.unitId,
      from: period.utcStart,
      to: period.utcEnd,
    });
    const flow = await loadFlowInputs(manager, period);
    const lossEvents = events.map((row) => toEvent(row, modes));
    return {
      schedule: instances.map(toSpan),
      events: lossEvents,
      period: await declaredPeriodOf(manager, period),
      ...(await loadReasonComponents(manager, period.tenantId, lossEvents)),
      slices: sliceInputs.inputs,
      asOf,
      transitionStandards: standards,
      streamRuns: streams.runs,
      streams: streams.streams,
      flow: flow.flow,
      flowMaterial: flow.material,
      kpi: await loadKpiInputs(manager, period),
      fingerprint: fingerprintOf({
        period,
        slices,
        events,
        instances,
        rateIds: sliceInputs.rateIds,
        standardIds: sorted(standards.map((s) => s.id)),
        streamRunIds: streams.ids,
        actualsRunId,
        planPeriodIds: sliceInputs.planPeriodIds,
        asOf: openMeasured ? asOf : null,
      }),
    };
  }

  private async sliceInputs(
    manager: EntityManager,
    period: ProductionPeriod,
    slices: readonly PeriodProductSlice[],
    actualsRunId: string | null,
  ): Promise<{
    inputs: SliceInput[];
    rateIds: string[];
    planPeriodIds: string[];
  }> {
    const profileIds = sorted(
      slices.flatMap((s) => (s.profileId ? [s.profileId] : [])),
    );
    const rates: RateRow[] = profileIds.length
      ? await manager.query(RATES_SQL, [
          profileIds,
          period.utcStart,
          period.utcEnd,
        ])
      : [];
    const lookups: SliceLookups = {
      slices,
      rates,
      targets: await loadSliceTargets(manager, slices),
      actuals: await this.actuals(manager, actualsRunId),
    };
    return {
      inputs: slices.map((slice) => toSliceInput(slice, lookups)),
      rateIds: sorted(rates.map((r) => r.id)),
      planPeriodIds: sorted(
        [...lookups.targets.values()].flatMap((t) => t.map((p) => p.id)),
      ),
    };
  }

  private async actuals(
    manager: EntityManager,
    actualsRunId: string | null,
  ): Promise<Map<string, SliceActualsInput>> {
    if (!actualsRunId) return new Map();
    const rows: Array<{
      slice_id: string;
      gross: string | null;
      good: string | null;
      uom: string | null;
      quality_state: string;
      coverage_ratio: string | null;
      quality_classes: QualityClasses | null;
    }> = await manager.query(
      `SELECT "slice_id", "gross"::text AS "gross", "good"::text AS "good", "uom", "quality_state",
              "coverage_ratio"::text AS "coverage_ratio", "quality_classes"
         FROM "actuals_results" WHERE "actuals_run_id" = $1`,
      [actualsRunId],
    );
    return new Map(
      rows.map((r) => [
        r.slice_id,
        {
          gross: r.gross,
          good: r.good,
          uom: r.uom,
          qualityState: r.quality_state,
          coverageRatio: r.coverage_ratio,
          // SME E3: absent on results of actuals runs before 2.4.2 (no classes, old behaviour)
          ...(r.quality_classes ? { classes: r.quality_classes } : {}),
        },
      ]),
    );
  }
}
