import {
  computePeriodAccounting,
  withStarvation,
} from '../../src/domain/accounting/period-accounting';
import { PeriodAccountingInput } from '../../src/domain/accounting/accounting.types';
import { computePeriodKpis } from '../../src/domain/kpi/period-kpis';
import {
  hdpeShift,
  kpiInput,
  kpiValue,
  linesOf,
  stop,
  tehran,
} from './support/hdpe-engine';
import {
  DRY1,
  EXT1,
  flowInput,
  POLY1,
  quantityByCause,
  upstream,
} from './support/hdpe-flow';

/**
 * F06 (7.7a): Extruder1 computed fixture (Day shift of 3 Nov, 28 t/h), HDPE routes without a buffer. Starvation
 * is charged per upstream stop; overlapping causes (upstream stops and Extruder1's own stops alike) share time by
 * the policy's overlap rule, first-out ranking by the starvation onset at Extruder1, ties to the recorded stop
 * (D-P7-6). Every case states its overlap rule.
 */
/** the run's KPIs: the engine sees the derived starvation stops, as the calculation run passes them */
const kpisOf = (input: PeriodAccountingInput) =>
  computePeriodKpis(kpiInput(withStarvation(input)));

const FIRST_OUT = { overlapAllocation: 'first_out' as const };
const EQUAL_SHARE = { overlapAllocation: 'equal_share' as const };

const f06Stops = () => [
  upstream(POLY1, 'A', '10:00', '11:00'),
  upstream(DRY1, 'B', '10:30', '13:00'),
];

describe('starvation per upstream cause, first-out across causes (7.7a, F06)', () => {
  it('series: POLY1 08:00–10:00 starves Extruder1 2 h = 56 t, charged to the POLY1 stop', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        policy: FIRST_OUT,
        flow: flowInput({ stops: [upstream(POLY1, 'A', '08:00', '10:00')] }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({ A: '56.00000000' });
    expect(linesOf(r, 'capacity')[0].flags).toEqual(
      expect.arrayContaining(['upstream_starvation', `origin_unit:${POLY1}`]),
    );
  });

  it('F06: POLY1 A 10:00–11:00 and DRY1 B 10:30–13:00 → A 28 t, B 56 t, 84 t once', () => {
    const r = computePeriodAccounting(
      hdpeShift({ policy: FIRST_OUT, flow: flowInput({ stops: f06Stops() }) }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({
      A: '28.00000000',
      B: '56.00000000',
    });
  });

  it('equal_share splits the 10:30–11:00 overlap: A 21 t, B 63 t', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        policy: EQUAL_SHARE,
        flow: flowInput({ stops: f06Stops() }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({
      A: '21.00000000',
      B: '63.00000000',
    });
  });

  it('guard (passes before the change): an Extruder1 FEED-STARVED stop with the same start as POLY1 wins the tie; 56 t once, all to it', () => {
    // pins the tie rule once own stops compete: by occurrence id alone 'A' < 'TWIN' would rank A first
    const r = computePeriodAccounting(
      hdpeShift({
        policy: FIRST_OUT,
        events: [
          stop('TWIN', '08:00', '10:00', {
            reasonCodeId: 'r-feed-starved',
            scheduleClass: 'external',
          }),
        ],
        flow: flowInput({ stops: [upstream(POLY1, 'A', '08:00', '10:00')] }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({ TWIN: '56.00000000' });
  });

  it('an Extruder1 trip 09:00–09:30 inside a POLY1 stop 08:00–10:00: first-out keeps it with POLY1 (56 t to A)', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        policy: FIRST_OUT,
        events: [stop('TRIP', '09:00', '09:30')],
        flow: flowInput({ stops: [upstream(POLY1, 'A', '08:00', '10:00')] }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({ A: '56.00000000' });
  });

  it('POLY1 open since 08:00, asOf 11:00 → 84 t to A; OEE availability (43 200 − 10 800) / 43 200 = 0.75', () => {
    const input = {
      ...hdpeShift({
        policy: FIRST_OUT,
        flow: flowInput({ stops: [upstream(POLY1, 'A', '08:00', null)] }),
      }),
      asOf: tehran('11:00'),
    };
    expect(quantityByCause(computePeriodAccounting(input), 'capacity')).toEqual(
      { A: '84.00000000' },
    );
    expect(kpiValue(kpisOf(input), 'availability')).toBe('0.75000000');
  });

  describe('a supplier derate followed by its own trip (review part 2 I1: within one feed only full causes get full pieces)', () => {
    const derate = (id: string) =>
      upstream(POLY1, id, '06:00', '11:00', {
        physicalType: 'slowdown',
        oeeComponent: 'performance',
        impactMode: 'fractional',
        impactFraction: '0.3',
      });
    // the derate pieces claim the performance gap: the shift makes 336 − 33.6 − 28 = 274.4 t
    const shift = (unitId: string, trip: { unitId: string; id: string }) =>
      computePeriodAccounting(
        hdpeShift({
          good: '274.4',
          policy: FIRST_OUT,
          flow: flowInput({
            unitId,
            stops: [
              derate('D'),
              upstream(trip.unitId, trip.id, '10:00', '11:00'),
            ],
          }),
        }),
      );

    it('POLY1 derate 0.3 06:00–11:00 and POLY1 trip 10:00–11:00: 10:00–11:00 to the trip at DRY1 and Extruder1, 06:00–10:00 0.3 to the derate', () => {
      const expected = { D: '33.60000000', T: '28.00000000' };
      expect(
        quantityByCause(shift(DRY1, { unitId: POLY1, id: 'T' }), 'capacity'),
      ).toEqual(expected);
      expect(
        quantityByCause(shift(EXT1, { unitId: POLY1, id: 'T' }), 'capacity'),
      ).toEqual(expected);
    });

    it('DRY1 partly starved by the POLY1 derate, then its own trip 10:00–11:00: the trip takes Extruder1 10:00–11:00', () => {
      expect(
        quantityByCause(shift(EXT1, { unitId: DRY1, id: 'T2' }), 'capacity'),
      ).toEqual({ D: '33.60000000', T2: '28.00000000' });
    });
  });

  it('since 7.7d (O5 ended) the DA measures add the derived stop: stop_count +1, downtime_total +7 200 s', () => {
    const own = [stop('OWN', '12:00', '13:00')];
    const measures = (withFlow: boolean) => {
      const kpis = kpisOf(
        hdpeShift({
          policy: FIRST_OUT,
          events: own,
          flow: withFlow
            ? flowInput({ stops: [upstream(POLY1, 'A', '08:00', '10:00')] })
            : null,
        }),
      );
      return [kpiValue(kpis, 'stop_count'), kpiValue(kpis, 'downtime_total')];
    };
    // the fixture's KPI input carries no recorded occurrences (`kpiInput`), so the own stop adds no count here
    expect(measures(false)).toEqual(['0.00000000', '3600.00000000']);
    expect(measures(true)).toEqual(['1.00000000', '10800.00000000']);
  });
});
