import { LossEvent } from '../../src/domain/accounting/accounting.types';
import { Dec, formatDec } from '../../src/domain/actuals/decimal';
import { calendarBasisTerms } from '../../src/domain/kpi/calendar-basis';
import { computePeriodKpis } from '../../src/domain/kpi/period-kpis';
import { FailureSpan } from '../../src/domain/kpi/reliability';
import {
  isFunctionalFailure,
  isStopOccurrence,
  isUnplannedStop,
  mtbfExposure,
} from '../../src/domain/reliability/stop-definition';
import {
  AS_OF,
  hdpeShift,
  kpiInput,
  kpiValue,
  stop,
  tehran,
} from './support/hdpe-engine';

/**
 * D-P7-4 (7.5, D10 / D14): Extruder1, Day shift of 3 Nov (43 200 s), micro-stop threshold 60 s (the shipped
 * `oee_policy`). S1 unplanned 08:00–10:00 coded, overheating, critical · S2 unknown 11:00–11:30 uncoded ·
 * S3 planned 12:00–13:00 coded · S4 14:00:00–14:00:40 uncoded (micro) · S5 fractional 0.3 15:00–16:00 ·
 * S6 unknown 16:00–16:10 uncoded, electrical, degraded. Stop time 7 200 + 1 800 + 3 600 + 600 = 13 200 s.
 */
const S4_END = new Date(tehran('14:00').getTime() + 40_000);
const STOPS: LossEvent[] = [
  stop('S1', '08:00', '10:00', {
    reasonCodeId: 'rc-1',
    failureMode: 'overheating',
    failureSeverity: 'critical',
  }),
  stop('S2', '11:00', '11:30', { scheduleClass: 'unknown' }),
  stop('S3', '12:00', '13:00', {
    scheduleClass: 'planned',
    reasonCodeId: 'rc-3',
  }),
  { ...stop('S4', '14:00', '14:01'), end: S4_END },
  stop('S5', '15:00', '16:00', {
    impactMode: 'fractional',
    impactFraction: '0.3',
  }),
  stop('S6', '16:00', '16:10', {
    scheduleClass: 'unknown',
    failureMode: 'electrical',
    failureSeverity: 'degraded',
  }),
];
const SHIFT = hdpeShift({ events: STOPS });
const POLICY = { microStopSeconds: 60 };

const ids = (keep: (e: LossEvent) => boolean) =>
  STOPS.filter((e) => isStopOccurrence([e], POLICY, AS_OF) && keep(e)).map(
    (e) => e.eventId,
  );

function failureSpan(id: string): FailureSpan {
  const event = STOPS.find((e) => e.eventId === id) as LossEvent;
  return {
    occurrenceId: id,
    assetId: null,
    start: event.start,
    end: event.end,
    source: 'unplanned_stop_with_failure_code',
    repairStart: null,
    repairEnd: null,
  };
}

describe('one stop, one failure, one exposure (D-P7-4)', () => {
  it('stops 4 (S1 S2 S3 S6), unplanned stops 3 (S1 S2 S6), failures 2 (S1 S6) (D14)', () => {
    expect(ids(() => true)).toEqual(['S1', 'S2', 'S3', 'S6']);
    expect(ids(isUnplannedStop)).toEqual(['S1', 'S2', 'S6']);
    expect(ids((e) => isFunctionalFailure({ ...e, eventType: null }))).toEqual([
      'S1',
      'S6',
    ]);
  });

  it('coded ratio over stops only: 10 800 / 13 200 = 0.81818182 (before: 10 800 / 13 240 = 0.81570997)', () => {
    expect(
      kpiValue(computePeriodKpis(kpiInput(SHIFT)), 'coded_downtime_ratio'),
    ).toBe('0.81818182');
  });

  it('one MTBF exposure: 43 200 − 13 200 = 30 000 s; MTBF 15 000 s with 2 failures; derates stay operating time (D10)', () => {
    expect(
      mtbfExposure({
        scheduledSeconds: new Dec(43_200),
        stopSeconds: new Dec(13_200),
      }).toString(),
    ).toBe('30000');
    // with derateComponent 'availability' the run's stopped time also holds S5's 0.3 × 3 600 = 1 080 s (before: 28 920)
    const input = kpiInput(
      hdpeShift({ events: STOPS, policy: { derateComponent: 'availability' } }),
    );
    const mtbf = computePeriodKpis({
      ...input,
      failures: [failureSpan('S1'), failureSpan('S6')],
    }).find((d) => d.metric === 'mtbf' && d.scope.level === 'period');
    expect(
      [mtbf?.numerator, mtbf?.denominator].map((v) => v && formatDec(v)),
    ).toEqual(['30000', '2']);
    expect(mtbf?.value?.toString()).toBe('15000');
  });

  it('calendar basis of 3 Nov with the same stops: exposure 86 400 − 13 200 = 73 200 s (before: 73 160)', () => {
    const day = { start: tehran('06:00'), end: tehran('06:00', '2026-11-04') };
    const stopping = STOPS.filter((e) => e.impactMode !== 'fractional');
    const terms = calendarBasisTerms({
      days: [day],
      asOf: AS_OF,
      events: stopping,
      occurrences: stopping.map((e) => ({
        occurrenceId: e.occurrenceId,
        start: e.start,
        end: e.end,
      })),
      failures: [],
      policy: { ...POLICY, overlapAllocation: 'first_out' },
    });
    expect(terms.exposureSeconds.toString()).toBe('73200');
    // unplanned through isUnplannedClass: S1 + S2 + S6 (S4 is micro)
    expect(terms.unplannedSeconds.toString()).toBe('9600');
  });
});
