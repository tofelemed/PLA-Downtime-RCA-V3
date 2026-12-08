import {
  LossEvent,
  PeriodAccountingInput,
} from '../../src/domain/accounting/accounting.types';
import { readStopsCrossCheck } from '../../src/domain/accounting/declared-lines';
import {
  computePeriodAccounting,
  withStarvation,
} from '../../src/domain/accounting/period-accounting';
import { formatDec } from '../../src/domain/actuals/decimal';
import { KpiDraft, KpiMetric } from '../../src/domain/kpi/kpi.types';
import { computePeriodKpis } from '../../src/domain/kpi/period-kpis';
import {
  DAY_WIN,
  hdpeShift,
  kpiInput,
  kpiValue,
  ShiftOptions,
  stop,
  tehran,
} from './support/hdpe-engine';
import { DRY1, flowInput, POLY1, upstream } from './support/hdpe-flow';

/**
 * D-P7-9 (7.7d, ends O5): derived starvation is stopped time of the unit in the downtime analysis — durations,
 * stop count, scheduled / controllable availability, MTBF exposure — shown as an "upstream starvation" origin row in
 * the breakdowns (never "Not coded") and left out of the coded ratio. Extruder1 Day shift of 3 Nov (43 200 s,
 * 28 t/h, first-out); the run's KPI input carries the derived stops (`withStarvation`), as the calculation run does.
 */
const FIRST_OUT = { overlapAllocation: 'first_out' as const };

const shift = (over: ShiftOptions = {}) =>
  hdpeShift({ policy: FIRST_OUT, ...over });
const kpis = (input: PeriodAccountingInput) =>
  computePeriodKpis(kpiInput(withStarvation(input)));
/** as the calculation run: the loader gives the recorded stops' occurrence spans */
const kpisWithSpans = (input: PeriodAccountingInput) =>
  computePeriodKpis({
    ...kpiInput(withStarvation(input)),
    occurrences: input.events.map((e) => ({
      occurrenceId: e.occurrenceId,
      start: e.start,
      end: e.end,
    })),
  });
const poly1 = (from = '08:00', to: string | null = '10:00') =>
  flowInput({ stops: [upstream(POLY1, 'A', from, to)] });

const values = (drafts: readonly KpiDraft[], metrics: string[]) =>
  metrics.map((m) => kpiValue(drafts, m as KpiMetric));

/** downtime_total breakdown cells of one dimension as [key, origin unit, ongoing, seconds] */
const cells = (drafts: readonly KpiDraft[], dimension: string) =>
  drafts
    .filter(
      (d) =>
        d.metric === 'downtime_total' &&
        d.scope.level === 'breakdown' &&
        d.scope.dimension === dimension,
    )
    .map((d) => [
      d.scope.key ?? null,
      d.scope.origin?.unitId ?? null,
      d.scope.origin?.ongoing ?? null,
      formatDec(d.value!),
    ]);

describe('derived starvation in the downtime analysis (7.7d, D-P7-9, ends O5)', () => {
  it('DA counts the derived 2 h: downtime_total 7 200 s, external 7 200 s, stop_count 1, scheduled availability 0.83333333 (today 0 s / 1.0, O5)', () => {
    const drafts = kpis(shift({ flow: poly1() }));
    expect(
      values(drafts, [
        'downtime_total',
        'downtime_external',
        'stop_count',
        'scheduled_availability',
        'controllable_availability',
      ]),
    ).toEqual([
      '7200.00000000',
      '7200.00000000',
      '1.00000000',
      '0.83333333',
      '1.00000000',
    ]);
  });

  it('the reason breakdown has one origin row POLY1 7 200 s and no "Not coded" row; the none cell keeps 7 200 s without origin; Pareto Σ = total downtime excluding micro-stops', () => {
    const drafts = kpis(shift({ flow: poly1() }));
    expect(cells(drafts, 'reason')).toEqual([[null, POLY1, false, '7200']]);
    expect(cells(drafts, 'none')).toEqual([[null, null, null, '7200']]);
    expect(cells(drafts, 'oee_component')).toEqual([
      ['availability', null, null, '7200'],
    ]);
    expect(cells(drafts, 'asset')).toEqual([[null, POLY1, false, '7200']]);
    const counts = drafts.filter(
      (d) =>
        d.metric === 'stop_count' &&
        d.scope.dimension === 'reason' &&
        d.scope.origin?.unitId === POLY1,
    );
    expect(counts.map((d) => formatDec(d.value!))).toEqual(['1']);
  });

  it('controllable availability with an own unplanned Extruder1 stop 12:00–13:00: scheduled 32 400 / 43 200 = 0.75, controllable 32 400 / 36 000 = 0.9 (O5: 39 600 / 43 200 = 0.91666667) (T7d.1)', () => {
    const drafts = kpis(
      shift({ events: [stop('OWN', '12:00', '13:00')], flow: poly1() }),
    );
    expect(
      values(drafts, ['scheduled_availability', 'controllable_availability']),
    ).toEqual(['0.75000000', '0.90000000']);
  });

  it('review part 2 I2: POLY1 08:00–12:00 starves Extruder1, an own screen change 09:00–10:00 inside it: first-out gives all 4 h to the starvation, so external 14 400 s and controllable 28 800 / 28 800 = 1.0', () => {
    const drafts = kpis(
      shift({
        events: [stop('SCREEN', '09:00', '10:00')],
        flow: poly1('08:00', '12:00'),
      }),
    );
    expect(
      values(drafts, [
        'downtime_external',
        'downtime_unplanned',
        'controllable_availability',
      ]),
    ).toEqual(['14400.00000000', '0.00000000', '1.00000000']);
  });

  it('review part 2 I2, internal first: own stop 07:00–09:00 then POLY1 08:00–12:00: external 3 h either way, controllable 25 200 / 32 400 = 0.77777778', () => {
    const drafts = kpis(
      shift({
        events: [stop('OWN', '07:00', '09:00')],
        flow: poly1('08:00', '12:00'),
      }),
    );
    expect(
      values(drafts, ['downtime_external', 'controllable_availability']),
    ).toEqual(['10800.00000000', '0.77777778']);
  });

  it('a POLY1 slowdown at 0.4 for 2 h is never a stop: stop_count 0, downtime_total 0, downtime_equivalent 0.4 × 7 200 = 2 880 s (T7d.3)', () => {
    const slowdown = upstream(POLY1, 'D', '08:00', '10:00', {
      physicalType: 'slowdown',
      oeeComponent: 'performance',
      impactMode: 'fractional',
      impactFraction: '0.4',
    });
    const drafts = kpis(
      shift({ good: '313.6', flow: flowInput({ stops: [slowdown] }) }),
    );
    expect(
      values(drafts, ['stop_count', 'downtime_total', 'downtime_equivalent']),
    ).toEqual(['0.00000000', '0.00000000', '2880.00000000']);
  });

  it('final wave 9 (OD9 for equivalent downtime): the 2 880 s of a POLY1 slowdown at Extruder1 are also an origin cell (reason, origin POLY1), so a scope holding POLY1 counts it once; the period figure is unchanged', () => {
    const slowdown = upstream(POLY1, 'D', '08:00', '10:00', {
      physicalType: 'slowdown',
      oeeComponent: 'performance',
      impactMode: 'fractional',
      impactFraction: '0.4',
    });
    const drafts = kpis(
      shift({ good: '313.6', flow: flowInput({ stops: [slowdown] }) }),
    );
    expect(kpiValue(drafts, 'downtime_equivalent')).toBe('2880.00000000');
    const origin = drafts.filter(
      (d) =>
        d.metric === 'downtime_equivalent' && d.scope.level === 'breakdown',
    );
    expect(origin.map((d) => [d.scope, formatDec(d.value!)])).toEqual([
      [
        {
          level: 'breakdown',
          dimension: 'reason',
          key: null,
          origin: {
            kind: 'upstream_starvation',
            unitId: POLY1,
            ongoing: false,
          },
        },
        '2880',
      ],
    ]);
  });

  it('final wave 9: an own derate of the unit is no origin cell (its equivalent downtime is its own)', () => {
    const own = stop('SLOW', '08:00', '10:00', {
      physicalType: 'slowdown',
      oeeComponent: 'performance',
      impactMode: 'fractional',
      impactFraction: '0.4',
    });
    const drafts = kpis(shift({ good: '313.6', events: [own] }));
    expect(kpiValue(drafts, 'downtime_equivalent')).toBe('2880.00000000');
    expect(
      drafts.filter(
        (d) =>
          d.metric === 'downtime_equivalent' && d.scope.level === 'breakdown',
      ),
    ).toEqual([]);
  });

  it('review focus 2: POLY1 open since 08:00, asOf 11:00 → origin row POLY1 10 800 s with ongoing true; closed at 10:30 → 9 000 s, ongoing false', () => {
    const open = kpis({
      ...shift({ flow: poly1('08:00', null) }),
      asOf: tehran('11:00'),
    });
    expect(cells(open, 'reason')).toEqual([[null, POLY1, true, '10800']]);
    const closed = kpis({
      ...shift({ flow: poly1('08:00', '10:30') }),
      asOf: tehran('11:00'),
    });
    expect(cells(closed, 'reason')).toEqual([[null, POLY1, false, '9000']]);
  });

  it('guard, passes in Step 2: the coded ratio leaves derived time out; no recorded stop → null with reason no_downtime', () => {
    const coded = kpis(shift({ flow: poly1() })).find(
      (d) => d.metric === 'coded_downtime_ratio' && d.scope.level === 'period',
    );
    expect(coded?.value).toBeNull();
    expect(coded?.reason).toBe('no_downtime');
  });

  it('F06 case: origin rows POLY1 3 600 s and DRY1 7 200 s; total 10 800 s', () => {
    const drafts = kpis(
      shift({
        flow: flowInput({
          stops: [
            upstream(POLY1, 'A', '10:00', '11:00'),
            upstream(DRY1, 'B', '10:30', '13:00'),
          ],
        }),
      }),
    );
    const rows = cells(drafts, 'reason');
    expect(rows).toHaveLength(2);
    expect(rows).toEqual(
      expect.arrayContaining([
        [null, DRY1, false, '7200'],
        [null, POLY1, false, '3600'],
      ]),
    );
    expect(kpiValue(drafts, 'downtime_total')).toBe('10800.00000000');
  });

  it('final wave 1: a twin of the starvation recorded on Extruder1 08:00–10:00 is the same stop: stop_count 1, mean 7 200 s, the POLY1 origin row counts none (run A counted 2)', () => {
    const twin = stop('TWIN', '08:00', '10:00', { scheduleClass: 'external' });
    const drafts = kpisWithSpans(shift({ events: [twin], flow: poly1() }));
    expect(values(drafts, ['stop_count', 'mean_stop_duration'])).toEqual([
      '1.00000000',
      '7200.00000000',
    ]);
    const originCounts = drafts.filter(
      (d) => d.metric === 'stop_count' && d.scope.origin?.unitId === POLY1,
    );
    expect(originCounts).toEqual([]);
  });

  it('final wave 1: an own stop 08:00–10:30 holding the derived 08:00–10:00 counts once, mean 9 000 s; an own stop 07:00–09:00 only overlapping POLY1 08:00–12:00 stays two stops', () => {
    const holding = kpisWithSpans(
      shift({ events: [stop('OWN', '08:00', '10:30')], flow: poly1() }),
    );
    expect(values(holding, ['stop_count', 'mean_stop_duration'])).toEqual([
      '1.00000000',
      '9000.00000000',
    ]);
    const overlapping = kpisWithSpans(
      shift({
        events: [stop('OWN', '07:00', '09:00')],
        flow: poly1('08:00', '12:00'),
      }),
    );
    expect(kpiValue(overlapping, 'stop_count')).toBe('2.00000000');
  });

  it('MTBF exposure 36 000 s, failures 0 (derived time is stopped time, never a failure)', () => {
    const mtbf = kpis(shift({ flow: poly1() })).find(
      (d) => d.metric === 'mtbf' && d.scope.level === 'period',
    );
    expect(formatDec(mtbf!.numerator!)).toBe('36000');
    expect(formatDec(mtbf!.denominator!)).toBe('0');
  });
});

describe('the declared stops cross-check counts derived starvation once (7.7d, D-P7-9)', () => {
  /** Extruder1 declared with the stops cross-check on (planning 28 t/h), POLY1 08:00–10:00 upstream */
  const declared = (events: LossEvent[] = []): PeriodAccountingInput => ({
    ...hdpeShift({
      events,
      flow: poly1(),
      policy: {
        lossBasis: 'declared',
        targetSource: 'plan',
        stopsCrossCheck: true,
        identityTolerance: 0,
      },
    }),
    period: {
      localDate: '2026-11-03',
      shiftName: 'Day',
      grain: 'shift',
      dateWindows: [DAY_WIN],
    },
  });
  const crossCheckOf = (input: PeriodAccountingInput) =>
    readStopsCrossCheck(computePeriodAccounting(input).totals[0].flags);

  it('the reconciled PLA OEE of a declared unit names the declared basis, not a missing capacity ledger (fix wave 9, owner OEE decision 2026-12-08)', () => {
    const reconciled = kpis(declared()).filter(
      (d) => d.metric === 'reconciled_oee',
    );
    expect(reconciled.length).toBeGreaterThan(0);
    expect(reconciled.every((d) => d.value === null)).toBe(true);
    expect(new Set(reconciled.map((d) => d.reason))).toEqual(
      new Set(['declared_basis']),
    );
  });

  it("POLY1's 2 h priced once: 56 t; with an as-is twin of the starvation recorded on Extruder1 still 56 t (today: 0 t without the twin)", () => {
    expect(crossCheckOf(declared())).toEqual({
      stops_cross_check: { quantity: '56', uom: 't' },
    });
    const twin = stop('TWIN', '08:00', '10:00', { scheduleClass: 'external' });
    expect(crossCheckOf(declared([twin]))).toEqual({
      stops_cross_check: { quantity: '56', uom: 't' },
    });
  });
});
