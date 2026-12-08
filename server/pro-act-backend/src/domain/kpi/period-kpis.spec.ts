import {
  at,
  event,
  HOUR,
  input,
  period,
  run,
  str,
} from '../../../test/fixtures/support/period-kpi-world';

describe('DT-07: downtime within the schedule and external downtime', () => {
  it('in-schedule downtime reconciles with scheduled availability; calendar total and external stay apart', () => {
    const all = run(
      input({
        schedule: [
          {
            start: at(0),
            end: at(6 * HOUR),
            excluded: false,
            exclusionKind: null,
          },
          {
            start: at(6 * HOUR),
            end: at(8 * HOUR),
            excluded: true,
            exclusionKind: 'no_demand',
          },
        ],
        events: [
          event('u', HOUR, 2 * HOUR),
          event('e', 3 * HOUR, 3.5 * HOUR, { scheduleClass: 'external' }),
          event('x', 6.5 * HOUR, 7.5 * HOUR),
        ],
      }),
    );
    expect(str(period(all, 'downtime_total').value)).toBe(String(2.5 * HOUR));
    expect(str(period(all, 'downtime_in_schedule').value)).toBe(
      String(1.5 * HOUR),
    );
    expect(str(period(all, 'downtime_external').value)).toBe(
      String(0.5 * HOUR),
    );
    const scheduled = period(all, 'scheduled_availability');
    expect(
      str(
        scheduled.denominator!.minus(
          period(all, 'downtime_in_schedule').value!,
        ),
      ),
    ).toBe(str(scheduled.numerator));
  });
});

describe('D15: controllable availability (external stops leave the base, own name; 01 §19 run ÷ (S − external))', () => {
  it('8 h shift losing 2 h to grid power: availability 75 %, controllable 6 h / 6 h = 100 %', () => {
    const kpis = run(
      input({
        events: [event('grid', HOUR, 3 * HOUR, { scheduleClass: 'external' })],
      }),
    );
    expect(str(period(kpis, 'scheduled_availability').value)).toBe('0.75');
    const controllable = period(kpis, 'controllable_availability');
    expect(str(controllable.value)).toBe('1');
    expect(str(controllable.denominator)).toBe(String(6 * HOUR));
    expect(controllable.cohort).toMatchObject({
      excludes: 'stops classed external',
    });
  });

  it('internal stops still reduce it: 4 h run ÷ (8 h − 2 h external) (7.7d, T7d.1)', () => {
    const kpis = run(
      input({
        events: [
          event('u', 0, 2 * HOUR),
          event('e', 4 * HOUR, 6 * HOUR, { scheduleClass: 'external' }),
        ],
      }),
    );
    expect(str(period(kpis, 'scheduled_availability').value)).toBe('0.5');
    const controllable = period(kpis, 'controllable_availability');
    expect(str(controllable.numerator)).toBe(String(4 * HOUR));
    expect(str(controllable.denominator)).toBe(String(6 * HOUR));
  });
});

describe('KPI02 time model', () => {
  it('a 45 s micro-stop stays in R (performance), a 90 s stop is availability time', () => {
    const micro = run(input({ events: [event('m', 600, 645)] }));
    expect(str(period(micro, 'availability').numerator)).toBe(String(8 * HOUR));
    expect(str(period(micro, 'microstop_time').value)).toBe('45');
    expect(str(period(micro, 'stop_count').value)).toBe('0');
    const stop = run(input({ events: [event('s', 600, 690)] }));
    expect(str(period(stop, 'availability').numerator)).toBe(
      String(8 * HOUR - 90),
    );
    expect(str(period(stop, 'stop_count').value)).toBe('1');
  });

  it('a planned stop inside S reduces availability (D04 default)', () => {
    const all = run(
      input({ events: [event('p', 0, HOUR, { scheduleClass: 'planned' })] }),
    );
    expect(str(period(all, 'availability').value)).toBe('0.875');
    expect(str(period(all, 'downtime_planned').value)).toBe(String(HOUR));
  });

  it('an exclusion leaves A untouched; a stop inside it affects only the onstream factor', () => {
    const excluded = {
      schedule: [
        {
          start: at(0),
          end: at(HOUR),
          excluded: true,
          exclusionKind: 'no_demand',
        },
        {
          start: at(HOUR),
          end: at(8 * HOUR),
          excluded: false,
          exclusionKind: null,
        },
      ],
      events: [event('x', 0, HOUR)],
    };
    const all = run(input(excluded));
    expect(str(period(all, 'availability').value)).toBe('1');
    expect(str(period(all, 'availability').denominator)).toBe(String(7 * HOUR));
    expect(str(period(all, 'onstream_factor').value)).toBe('0.875');
    expect(period(all, 'onstream_factor').cohort?.denominator).toBe(
      'calendar_time',
    );
  });

  it('a running period: open stops are measured to the run instant over the whole window', () => {
    const all = run(
      input({ asOf: at(4 * HOUR), events: [event('o', 3 * HOUR, null)] }),
    );
    expect(str(period(all, 'availability').denominator)).toBe(String(8 * HOUR));
    expect(str(period(all, 'downtime_total').value)).toBe(String(HOUR));
    expect(str(period(all, 'mean_stop_duration').denominator)).toBe('0');
  });

  it('incomplete actuals make P, Q and OEE provisional, A stays ok', () => {
    const all = run(
      input(
        {},
        {
          actuals: {
            gross: '600',
            good: '570',
            uom: 't',
            qualityState: 'partial',
            coverageRatio: '0.5',
          },
        },
      ),
    );
    expect(period(all, 'oee').quality).toBe('provisional');
    expect(period(all, 'availability').quality).toBe('ok');
    expect(period(all, 'coverage')).toMatchObject({ quality: 'provisional' });
    expect(str(period(all, 'coverage').value)).toBe('0.5');
  });

  it('concurrent product streams are reported per product, not combined', () => {
    const all = run(input({}, { concurrent: true }));
    expect(period(all, 'oee')).toMatchObject({
      value: null,
      reason: 'concurrent_streams',
    });
    expect(
      all.find((k) => k.metric === 'oee' && k.scope.level === 'slice')?.value,
    ).not.toBeNull();
  });
});
