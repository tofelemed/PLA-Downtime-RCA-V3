import { computePeriodAccounting } from '../../src/domain/accounting/period-accounting';
import {
  flagsOf,
  hdpeShift,
  kpiTerms,
  linesOf,
  residualOf,
  stop,
  sumKind,
} from './support/hdpe-engine';

/**
 * P5 5.6 (D03, O2, O4): the computed basis honours a full stop's OEE component. HDPE-TRAIN Day shift of
 * 3 Nov 2026, HD5502 at 28 t/h, plan 336 t (k = 1).
 */
describe('stops by OEE component (5.6, D03)', () => {
  it('a 2 h stop coded idle: no availability; plan "Idle — no demand" 56 t, residual 0; capacity excludes it; KPI S = 36 000 s (O2)', () => {
    const input = hdpeShift({
      good: '280',
      events: [stop('S', '08:00', '10:00', { oeeComponent: 'idle' })],
    });
    const r = computePeriodAccounting(input);
    expect([
      sumKind(r, 'plan', 'availability'),
      sumKind(r, 'capacity', 'availability'),
    ]).toEqual(['0.00000000', '0.00000000']);
    expect(
      linesOf(r, 'plan')
        .filter((l) => l.kind === 'schedule_exclusion')
        .map((l) => [
          l.quantity.toFixed(8),
          l.cause?.eventId,
          l.flags.includes('exclusion:idle_stop'),
        ]),
    ).toEqual([['56.00000000', 'S', true]]);
    expect(residualOf(r, 'plan')).toBe('0.00000000');
    expect(flagsOf(r, 'plan')).not.toContain('planned_rate_scaled');
    expect(sumKind(r, 'capacity', 'schedule_exclusion')).toBe('56.00000000');
    expect(flagsOf(r, 'capacity')).toContain('exclusion:idle_stop');
    expect(kpiTerms(input, 'availability')).toEqual({
      numerator: '36000',
      denominator: '36000',
    });
  });

  it('a 30 min stop coded performance is a 14 t performance line and stays in run time', () => {
    // a performance claim needs measured output (no actuals = no performance lines): good 322 = 336 − 14
    const r = computePeriodAccounting(
      hdpeShift({
        good: '322',
        events: [stop('P', '08:00', '08:30', { oeeComponent: 'performance' })],
      }),
    );
    expect([
      sumKind(r, 'plan', 'availability'),
      sumKind(r, 'plan', 'performance'),
    ]).toEqual(['0.00000000', '14.00000000']);
  });

  it('guard (passes before 5.6): D-P5-6: an uncoded stop (component none) still books 56 t availability, no flag', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        events: [
          stop('U', '08:00', '10:00', {
            oeeComponent: 'none',
            reasonCodeId: null,
          }),
        ],
      }),
    );
    expect(sumKind(r, 'plan', 'availability')).toBe('56.00000000');
    expect(flagsOf(r, 'plan')).not.toContain('oee_component_ignored');
  });

  it('O4: a coded stop whose component is none keeps 56 t availability and is flagged oee_component_ignored', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        events: [
          stop('N', '08:00', '10:00', {
            oeeComponent: 'none',
            reasonCodeId: 'r-no-loss',
          }),
        ],
      }),
    );
    expect(sumKind(r, 'plan', 'availability')).toBe('56.00000000');
    expect(flagsOf(r, 'plan')).toContain('oee_component_ignored');
  });

  it('O4: a stop whose component none was set through its classification is flagged too', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        events: [
          stop('C', '08:00', '10:00', {
            oeeComponent: 'none',
            componentCoded: true,
          }),
        ],
      }),
    );
    expect(flagsOf(r, 'capacity')).toContain('oee_component_ignored');
  });

  it('a stop coded quality keeps availability and is flagged oee_component_ignored', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        events: [stop('Q', '08:00', '10:00', { oeeComponent: 'quality' })],
      }),
    );
    const line = linesOf(r, 'plan').find((l) => l.kind === 'availability');
    expect(line?.quantity.toFixed(8)).toBe('56.00000000');
    expect(line?.flags).toContain('oee_component_ignored');
  });
});
