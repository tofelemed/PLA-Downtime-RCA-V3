import {
  LossEvent,
  PeriodAccountingInput,
  SliceInput,
} from '../../../src/domain/accounting/accounting.types';
import { computePeriodAccounting } from '../../../src/domain/accounting/period-accounting';
import { Dec } from '../../../src/domain/actuals/decimal';
import { OccurrenceSpan } from '../../../src/domain/kpi/downtime-measures';
import { KpiDraft, KpiMetric } from '../../../src/domain/kpi/kpi.types';
import { computePeriodKpis } from '../../../src/domain/kpi/period-kpis';
import { FailureSpan } from '../../../src/domain/kpi/reliability';

/**
 * The period KPI specs' world (split from period-kpis.spec.ts, fix wave 12): an 8 h shift from 2027-03-03 02:30Z
 * with one product slice at 100 t/h, loss events at second offsets, and the KPIs of a run over it.
 */
export const T0 = Date.parse('2027-03-03T02:30:00Z');
export const at = (seconds: number) => new Date(T0 + seconds * 1000);
export const HOUR = 3600;

export function event(
  id: string,
  from: number,
  to: number | null,
  extra: Partial<LossEvent> = {},
): LossEvent {
  return {
    eventId: id,
    revisionId: null,
    revision: null,
    occurrenceId: extra.occurrenceId ?? id,
    physicalType: 'downtime',
    start: at(from),
    end: to === null ? null : at(to),
    scheduleClass: 'unplanned',
    oeeComponent: 'availability',
    impactMode: 'full_stop',
    impactFraction: null,
    quantity: null,
    reasonCodeId: null,
    impactCodeId: null,
    failureMode: null,
    ...extra,
  };
}

export function input(
  extra: Partial<PeriodAccountingInput> = {},
  slice: Partial<SliceInput> = {},
): PeriodAccountingInput {
  const window = { start: at(0), end: at(8 * HOUR) };
  return {
    window,
    periodExcluded: false,
    periodExclusionKind: null,
    schedule: [],
    events: [],
    asOf: window.end,
    policy: {
      microStopSeconds: 60,
      derateComponent: 'performance',
      plannedStopsInsideScheduleReduceAvailability: true,
      epsilon: '0.000001',
    },
    ...extra,
    slices: [
      {
        sliceId: 'S1',
        productId: 'P1',
        window,
        uom: 't',
        sustainedRates: [
          { id: 'r', rate: '100', timebase: 'h', from: at(-HOUR), to: null },
        ],
        planningRates: [],
        target: null,
        actuals: {
          gross: '600',
          good: '570',
          uom: 't',
          qualityState: 'complete',
          coverageRatio: '1',
        },
        concurrent: false,
        ...slice,
      },
    ],
  };
}

/** Occurrence spans as the loader derives them (min start, max end over the events). */
export function spans(events: readonly LossEvent[]): OccurrenceSpan[] {
  const byId = new Map<string, OccurrenceSpan>();
  for (const e of events) {
    const seen = byId.get(e.occurrenceId);
    if (!seen) {
      byId.set(e.occurrenceId, {
        occurrenceId: e.occurrenceId,
        start: e.start,
        end: e.end,
      });
      continue;
    }
    seen.start = e.start < seen.start ? e.start : seen.start;
    seen.end =
      seen.end === null || e.end === null
        ? null
        : e.end > seen.end
          ? e.end
          : seen.end;
  }
  return [...byId.values()];
}

export function run(
  source: PeriodAccountingInput,
  failures: FailureSpan[] = [],
  occurrences?: OccurrenceSpan[],
): KpiDraft[] {
  return computePeriodKpis({
    accounting: source,
    totals: computePeriodAccounting(source).totals,
    occurrences: occurrences ?? spans(source.events),
    failures,
  });
}

export const period = (all: KpiDraft[], metric: KpiMetric) =>
  all.find((k) => k.metric === metric && k.scope.level === 'period')!;
export const str = (value: Dec | null) =>
  value === null ? null : value.toFixed();
