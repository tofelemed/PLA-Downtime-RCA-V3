import { computePeriodAccounting } from '../../src/domain/accounting/period-accounting';
import {
  flagsOf,
  hdpeShift,
  residualOf,
  stop,
  sumKind,
} from './support/hdpe-engine';

/** T4.1: a null-tolerant comparison site keeps today's figures when one side has no unit (guard, must stay green). */
describe('units of measure: null-tolerant sites (5.4)', () => {
  it('a slice without a unit and actuals in t: 56 t availability, 0 unaccounted, no uom flag', () => {
    const base = hdpeShift({
      good: '280',
      events: [stop('S', '08:00', '10:00')],
    });
    const r = computePeriodAccounting({
      ...base,
      slices: [{ ...base.slices[0], uom: null }],
    });
    expect([sumKind(r, 'plan', 'availability'), residualOf(r, 'plan')]).toEqual(
      ['56.00000000', '0.00000000'],
    );
    expect(flagsOf(r, 'plan')).not.toContain('uom_mismatch');
  });

  it('actuals in T against a slice in t count as the same unit', () => {
    const base = hdpeShift({
      good: '280',
      events: [stop('S', '08:00', '10:00')],
    });
    const r = computePeriodAccounting({
      ...base,
      slices: [
        {
          ...base.slices[0],
          actuals: { gross: '280', good: '280', uom: 'T' },
        },
      ],
    });
    expect(residualOf(r, 'plan')).toBe('0.00000000');
    expect(flagsOf(r, 'plan')).not.toContain('uom_mismatch');
  });
});
