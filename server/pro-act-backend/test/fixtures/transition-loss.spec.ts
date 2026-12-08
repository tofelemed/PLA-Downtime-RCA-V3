import {
  LossEvent,
  PeriodAccountingInput,
} from '../../src/domain/accounting/accounting.types';
import { computePeriodAccounting } from '../../src/domain/accounting/period-accounting';
import {
  DAY_WIN,
  flagsOf,
  gradeChange,
  hdpeShift,
  residualOf,
  sumKind,
  tehran,
  TRAIN_B,
} from './support/hdpe-engine';

/**
 * Decision 20 / F5 (P01): grade changes follow market demand, so the plan carries no grade-change time and
 * transition time is a loss against the plan, split within / over the approved standard. Day shift 3 Nov,
 * HD5502 28 t/h, plan 336 t, standard HD5502 → TRAIN-B 7200 s.
 */
describe('transition time is a loss against the plan (5.1, P01)', () => {
  it('decision 20: a 2 h grade change within standard is 56 t transition loss and 0 unaccounted (loss is the default)', () => {
    const r = computePeriodAccounting(
      hdpeShift({ good: '280', events: [gradeChange('GC', '08:00', '10:00')] }),
    );
    expect(sumKind(r, 'plan', 'transition_allowance')).toBe('56.00000000');
    expect(sumKind(r, 'plan', 'transition_excess')).toBe('0.00000000');
    expect(residualOf(r, 'plan')).toBe('0.00000000');
  });

  it('a 2.5 h change against a 2 h standard: 56 t within, 14 t over, 0 unaccounted', () => {
    const r = computePeriodAccounting(
      hdpeShift({ good: '266', events: [gradeChange('GC', '08:00', '10:30')] }),
    );
    expect([
      sumKind(r, 'plan', 'transition_allowance'),
      sumKind(r, 'plan', 'transition_excess'),
    ]).toEqual(['56.00000000', '14.00000000']);
    expect(residualOf(r, 'plan')).toBe('0.00000000');
  });

  it('guard: a stored planned version keeps the old numbers and says so (review focus 1)', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        good: '280',
        events: [gradeChange('GC', '08:00', '10:00')],
        policy: { transitionAllowanceInPlan: 'planned' },
      }),
    );
    expect(residualOf(r, 'plan')).toBe('56.00000000');
    expect(flagsOf(r, 'plan')).toContain('transition_allowance_planned');
  });
});

/**
 * 5.3b (T3b.4, D-P5-4): the slices are cut at the transition start, so a grade change sits in the to-grade slice:
 * HD5502 02:30Z–06:30Z (target 112 t, 28 t/h); TRAIN-B 06:30Z–14:30Z on the displaced HD5502 leaf (target 224 t over
 * 8 h; TRAIN-B planning 24 t/h scaled by k = 224 / 192 to 28 t/h; sustained 24 t/h). Good output 112 t + 168 t.
 */
function splitAtTen(over: { events: LossEvent[] }): PeriodAccountingInput {
  const base = hdpeShift({ events: over.events });
  const [hd] = base.slices;
  const cut = tehran('10:00');
  const rate = (id: string, perHour: string) => [
    { id, rate: perHour, timebase: 'h' as const, from: LONG_AGO, to: null },
  ];
  return {
    ...base,
    slices: [
      {
        ...hd,
        window: { start: DAY_WIN.start, end: cut },
        target: '112',
        actuals: { gross: '112', good: '112', uom: 't' },
      },
      {
        ...hd,
        sliceId: 'slice-train-b',
        productId: TRAIN_B,
        window: { start: cut, end: DAY_WIN.end },
        sustainedRates: rate('sus-train-b', '24'),
        planningRates: rate('plan-train-b', '24'),
        target: '224',
        actuals: { gross: '168', good: '168', uom: 't' },
      },
    ],
  };
}

const LONG_AGO = new Date('2026-01-01T00:00:00Z');

describe('a grade change in the to-grade slice (5.3b, T3b.4)', () => {
  it('a 2 h HD5502→TRAIN-B change sits in the TRAIN-B slice: plan 56 t (2 h × 28), capacity 48 t (2 h × 24) (D-P5-4)', () => {
    const r = computePeriodAccounting(
      splitAtTen({ events: [gradeChange('GC', '10:00', '12:00')] }),
    );
    expect([
      sumKind(r, 'plan', 'transition_allowance'),
      sumKind(r, 'capacity', 'transition_allowance'),
    ]).toEqual(['56.00000000', '48.00000000']);
    expect(flagsOf(r, 'plan')).toContain('planned_rate_scaled');
  });
});
