import fc from 'fast-check';
import { Dec } from '../actuals/decimal';
import { unionSeconds } from '../time/interval-algebra';
import {
  at,
  event,
  HOUR,
  input,
  period,
  run,
  str,
  T0,
} from '../../../test/fixtures/support/period-kpi-world';

describe('SME Q5: stopped time versus equivalent downtime', () => {
  it('only full stops are stopped time; partial impact is equivalent downtime; no impact is neither', () => {
    const kpis = run(
      input({
        events: [
          event('s', 600, 600 + HOUR),
          event('f', 2 * HOUR, 4 * HOUR, {
            impactMode: 'fractional',
            impactFraction: '0.5',
          }),
          event('n', 5 * HOUR, 6 * HOUR, { impactMode: 'none' }),
        ],
      }),
    );
    expect(str(period(kpis, 'stop_count').value)).toBe('1');
    expect(str(period(kpis, 'downtime_total').value)).toBe(String(HOUR));
    expect(str(period(kpis, 'downtime_equivalent').value)).toBe(String(HOUR));
    expect(str(period(kpis, 'availability').numerator)).toBe(String(7 * HOUR));
  });
});

describe('SME D4: maintenance running past its approved window', () => {
  it('time after the planned end is unplanned overrun of the same stop, not a new stop', () => {
    // approved 1 h–4 h, finished at 5 h: 3 h planned + 1 h overrun
    const all = run(
      input({
        events: [
          event('m', HOUR, 5 * HOUR, {
            scheduleClass: 'planned',
            plannedEnd: at(4 * HOUR),
          }),
        ],
      }),
    );
    expect(str(period(all, 'downtime_total').value)).toBe(String(4 * HOUR));
    expect(str(period(all, 'downtime_planned').value)).toBe(String(3 * HOUR));
    expect(str(period(all, 'downtime_unplanned').value)).toBe(String(HOUR));
    expect(str(period(all, 'downtime_maintenance_overrun').value)).toBe(
      String(HOUR),
    );
    expect(str(period(all, 'stop_count').value)).toBe('1');
  });

  it('a planned stop that ends within its window has no overrun', () => {
    const all = run(
      input({
        events: [
          event('m', HOUR, 3 * HOUR, {
            scheduleClass: 'planned',
            plannedEnd: at(4 * HOUR),
          }),
        ],
      }),
    );
    expect(str(period(all, 'downtime_maintenance_overrun').value)).toBe('0');
    expect(str(period(all, 'downtime_planned').value)).toBe(String(2 * HOUR));
  });
});

describe('SME D12: share of stopped time coded with a reason', () => {
  it('coded stop seconds over all stop seconds; no stop → no ratio', () => {
    const all = run(
      input({
        events: [
          event('c', HOUR, 2 * HOUR, { reasonCodeId: 'r1' }),
          event('u', 3 * HOUR, 4 * HOUR),
        ],
      }),
    );
    const coded = period(all, 'coded_downtime_ratio');
    expect(str(coded.numerator)).toBe(String(HOUR));
    expect(str(coded.denominator)).toBe(String(2 * HOUR));
    expect(str(coded.value)).toBe('0.5');
    const none = period(run(input()), 'coded_downtime_ratio');
    expect(none.value).toBeNull();
    expect(none.reason).toBe('no_downtime');
  });
});

describe('KPI06 stop counting', () => {
  it('a stop split into two events counts once; time is the union', () => {
    const parts = [
      event('a', 600, 900, { occurrenceId: 'o1' }),
      event('b', 900, 1200, { occurrenceId: 'o1' }),
    ];
    const all = run(input({ events: parts }));
    expect(str(period(all, 'stop_count').value)).toBe('1');
    expect(str(period(all, 'downtime_total').value)).toBe('600');
    expect(str(period(all, 'mean_stop_duration').value)).toBe('600');
  });

  it('a carry-in stop is counted separately; open stops are censored from the mean', () => {
    const events = [
      event('c', -600, 300),
      event('d', 1000, 1300),
      event('e', 5000, null),
    ];
    const all = run(input({ events, asOf: at(8 * HOUR) }));
    expect(str(period(all, 'carry_in_count').value)).toBe('1');
    expect(str(period(all, 'stop_count').value)).toBe('2');
    const mean = period(all, 'mean_stop_duration');
    expect(str(mean.denominator)).toBe('2');
    expect(str(mean.numerator)).toBe(String(900 + 300));
    expect(mean.cohort).toMatchObject({
      cohort: 'completed_stops_ending_in_window',
      openCensored: 1,
    });
  });

  it('breakdowns add up to the period total in every dimension (fast-check)', () => {
    const stopArb = fc.record({
      from: fc.integer({ min: -1800, max: 28000 }),
      len: fc.integer({ min: 1, max: 4000 }),
      reason: fc.constantFrom('r1', 'r2', null),
    });
    fc.assert(
      fc.property(
        fc.array(stopArb, { minLength: 1, maxLength: 6 }),
        (stops) => {
          const events = stops.map((s, i) =>
            event(`e${i}`, s.from, s.from + s.len, { reasonCodeId: s.reason }),
          );
          const all = run(input({ events }));
          const total = period(all, 'downtime_total').value!;
          const union = unionSeconds(
            events
              .map((e) => ({
                start: new Date(Math.max(e.start.getTime(), T0)),
                end: new Date(Math.min(e.end!.getTime(), T0 + 8 * HOUR * 1000)),
              }))
              .filter((p) => p.end > p.start),
          );
          expect(total.minus(union).abs().lt('0.0001')).toBe(true);
          for (const dimension of ['none', 'reason', 'asset']) {
            const cells = all.filter(
              (k) =>
                k.metric === 'downtime_total' &&
                k.scope.dimension === dimension,
            );
            const sum = cells.reduce((s, k) => s.plus(k.value!), new Dec(0));
            expect(sum.minus(total).abs().lt('0.0001')).toBe(true);
          }
        },
      ),
    );
  });
});
