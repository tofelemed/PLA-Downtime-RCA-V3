import { computePeriodAccounting } from '../../src/domain/accounting/period-accounting';
import {
  flagsOf,
  gradeChange,
  hdpeShift,
  residualOf,
  sumKind,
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
