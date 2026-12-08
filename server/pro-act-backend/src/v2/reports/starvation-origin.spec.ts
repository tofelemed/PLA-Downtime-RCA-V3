import { Dec } from '../../domain/actuals/decimal';
import {
  originView,
  withoutCountedAtOrigin,
  withoutEquivalentAtOrigin,
} from './starvation-origin';

const view = (metric: string, value: string | null) => ({
  metric: metric as 'downtime_total',
  numerator: value,
  value,
});

describe('derived starvation in the downtime reports (7.7d, D-P7-9, OD9)', () => {
  it('a group with an origin unit names it by code; an ordinary group has no origin', () => {
    const codes = new Map([['u-poly1', 'POLY1']]);
    expect(originView('u-poly1', true, codes)).toEqual({
      kind: 'upstream_starvation',
      unitId: 'u-poly1',
      unitCode: 'POLY1',
      ongoing: true,
    });
    expect(originView(null, false, codes)).toBeNull();
  });

  it('OD9: the summary durations leave out the seconds counted at the origin unit; other metrics keep theirs', () => {
    const summary = [
      view('downtime_total', '18000'),
      view('downtime_external', '7200'),
      view('stop_count', '3'),
      view('downtime_planned', null),
    ];
    const atOrigin = [
      {
        originUnitId: 'u-poly1',
        originUnitCode: 'POLY1',
        seconds: '7200',
        microSeconds: '0',
      },
    ];
    expect(withoutCountedAtOrigin(summary, atOrigin)).toEqual([
      view('downtime_total', '10800'),
      view('downtime_external', '0'),
      view('stop_count', '3'),
      view('downtime_planned', null),
    ]);
    expect(withoutCountedAtOrigin(summary, [])).toEqual(summary);
  });

  it('review part 2 M1: the micro-stop part of the derived seconds comes off downtime_total and microstop_time, never off downtime_external', () => {
    const summary = [
      view('downtime_total', '18045'),
      view('downtime_external', '7200'),
      view('microstop_time', '45'),
    ];
    const atOrigin = [
      {
        originUnitId: 'u-poly1',
        originUnitCode: 'POLY1',
        seconds: '7245',
        microSeconds: '45',
      },
    ];
    expect(withoutCountedAtOrigin(summary, atOrigin)).toEqual([
      view('downtime_total', '10800'),
      view('downtime_external', '0'),
      view('microstop_time', '0'),
    ]);
  });

  it('final wave 9 (OD9 for equivalent downtime): the derived equivalent seconds counted at the origin come off downtime_equivalent only; none or one unit keeps the figure', () => {
    const summary = [
      view('downtime_equivalent', '5760'),
      view('downtime_total', '18000'),
    ];
    expect(withoutEquivalentAtOrigin(summary, new Dec('2880'))).toEqual([
      view('downtime_equivalent', '2880'),
      view('downtime_total', '18000'),
    ]);
    expect(withoutEquivalentAtOrigin(summary, undefined)).toEqual(summary);
    expect(
      withoutEquivalentAtOrigin(
        [view('downtime_equivalent', null)],
        new Dec(1),
      ),
    ).toEqual([view('downtime_equivalent', null)]);
  });
});
