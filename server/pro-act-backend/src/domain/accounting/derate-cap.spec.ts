import { formatDec } from '../actuals/decimal';
import type { LossEvent } from './accounting.types';
import { cappedDerates } from './derate-cap';

function derate(id: string, fraction: string, start = '09:00'): LossEvent {
  return {
    eventId: id,
    revisionId: null,
    revision: null,
    occurrenceId: id,
    physicalType: 'slowdown',
    start: new Date(`2026-11-03T${start}:00Z`),
    end: null,
    scheduleClass: 'unplanned',
    oeeComponent: 'performance',
    impactMode: 'fractional',
    impactFraction: fraction,
    quantity: null,
    reasonCodeId: null,
    impactCodeId: null,
    failureMode: null,
  };
}

const view = (rows: ReturnType<typeof cappedDerates>) =>
  rows.map((r) => [r.event.eventId, formatDec(r.fraction), r.capped]);

describe('cappedDerates (5.11, D07)', () => {
  it('first_out: each takes min(fraction, 1 − Σ earlier), by occurrence start', () => {
    const starts = new Map([['c', new Date('2026-11-03T08:00:00Z')]]);
    const rows = cappedDerates(
      [derate('a', '0.6'), derate('b', '0.6'), derate('c', '0.6', '09:30')],
      'first_out',
      starts,
    );
    expect(view(rows)).toEqual([
      ['c', '0.6', false],
      ['a', '0.4', true],
      ['b', '0', true],
    ]);
  });

  it('equal_share scales by 1 / Σ only above 1', () => {
    expect(
      view(
        cappedDerates(
          [derate('a', '0.6'), derate('b', '0.6')],
          'equal_share',
          new Map(),
        ),
      ),
    ).toEqual([
      ['a', '0.5', true],
      ['b', '0.5', true],
    ]);
    expect(
      view(
        cappedDerates(
          [derate('a', '0.3'), derate('b', '0.6')],
          'equal_share',
          new Map(),
        ),
      ),
    ).toEqual([
      ['a', '0.3', false],
      ['b', '0.6', false],
    ]);
  });
});
