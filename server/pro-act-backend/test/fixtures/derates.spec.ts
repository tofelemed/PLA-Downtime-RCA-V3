import { computePeriodAccounting } from '../../src/domain/accounting/period-accounting';
import { PeriodAccounting } from '../../src/domain/accounting/accounting.types';
import { Dec } from '../../src/domain/actuals/decimal';
import { computePeriodKpis } from '../../src/domain/kpi/period-kpis';
import {
  derate,
  eightDp,
  flagsOf,
  hdpeShift,
  kpiInput,
  kpiValue,
  stop,
  sumKind,
} from './support/hdpe-engine';

function performanceByEvent(result: PeriodAccounting): Record<string, string> {
  const totals = new Map<string, Dec>();
  for (const line of result.lines) {
    if (
      line.ledger !== 'capacity' ||
      line.kind !== 'performance' ||
      !line.cause
    )
      continue;
    const id = line.cause.eventId;
    totals.set(id, (totals.get(id) ?? new Dec(0)).plus(line.quantity));
  }
  return Object.fromEntries([...totals].map(([id, q]) => [id, eightDp(q)]));
}

/** P5 5.11 (D06, D07): overlapping derates never claim more than 100 %; ledger and KPI use one rule. */
describe('derates capped and treated alike (5.11)', () => {
  // good 308 = 336 − 28: the measured performance loss the two derates explain
  const twoDerates = [
    derate('D1', '09:00', '10:00', '0.6'),
    derate('D2', '09:00', '10:00', '0.6'),
  ];

  it('two 0.6 derates never claim more than 100 %: first_out 16.8 t + 11.2 t, flagged (D07)', () => {
    // equal occurrence starts: the occurrence id breaks the tie, so D1 ranks first
    const r = computePeriodAccounting(
      hdpeShift({
        good: '308',
        events: twoDerates,
        policy: { overlapAllocation: 'first_out' },
      }),
    );
    expect(performanceByEvent(r)).toEqual({
      D1: '16.80000000',
      D2: '11.20000000',
    });
    expect(flagsOf(r, 'capacity')).toContain('derate_capped');
  });

  it('equal_share scales both to 14 t', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        good: '308',
        events: twoDerates,
        policy: { overlapAllocation: 'equal_share' },
      }),
    );
    expect(performanceByEvent(r)).toEqual({
      D1: '14.00000000',
      D2: '14.00000000',
    });
    expect(flagsOf(r, 'capacity')).toContain('derate_capped');
  });

  it('derateComponent availability: a 0.5 fractional stop for 2 h is 28 t availability in the ledger and 3600 s stopped in the KPI (D06)', () => {
    const input = hdpeShift({
      events: [
        stop('F', '08:00', '10:00', {
          impactMode: 'fractional',
          impactFraction: '0.5',
        }),
      ],
      policy: { derateComponent: 'availability' },
    });
    expect(
      sumKind(computePeriodAccounting(input), 'capacity', 'availability'),
    ).toBe('28.00000000');
    expect(kpiValue(computePeriodKpis(kpiInput(input)), 'availability')).toBe(
      '0.91666667',
    );
  });
});
