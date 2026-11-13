import { describe, expect, it } from 'vitest';
import { REALIZED_SCALING, realizedDirection, realizedWords } from './realized-difference';

/**
 * One rule for the realised difference everywhere (controller ruling F3b): the server's figure is expected − observed,
 * the word carries the direction, and the number shown is its magnitude as sent (no arithmetic).
 */
describe('realizedDirection', () => {
  it('a positive figure is better than expected, its text kept as sent', () => {
    expect(realizedDirection('0.0111')).toEqual({ direction: 'better', magnitude: '0.0111' });
    expect(realizedDirection('+3')).toEqual({ direction: 'better', magnitude: '3' });
  });

  it('a leading minus is worse than expected, and the minus is dropped from the magnitude', () => {
    expect(realizedDirection('-0.5')).toEqual({ direction: 'worse', magnitude: '0.5' });
    expect(realizedDirection(' -3900 ')).toEqual({ direction: 'worse', magnitude: '3900' });
  });

  it('an all-zero figure, signed or not, is as expected', () => {
    for (const zero of ['0', '0.00000000', '-0', '.0']) expect(realizedDirection(zero).direction).toBe('same');
  });
});

describe('realizedWords', () => {
  it('recurrences read fewer or more; downtime reads less or more', () => {
    expect(realizedWords('recurrences', 'better')).toBe('fewer recurrences than expected');
    expect(realizedWords('recurrences', 'worse')).toBe('more recurrences than expected');
    expect(realizedWords('downtime_seconds', 'better')).toBe('less downtime than expected');
    expect(realizedWords('downtime_seconds', 'worse')).toBe('more downtime than expected');
  });

  it('an unknown metric still names the direction without a code name', () => {
    expect(realizedWords('mystery_metric', 'better')).toBe('better than expected');
    expect(realizedWords('mystery_metric', 'worse')).toBe('worse than expected');
  });
});

describe('REALIZED_SCALING (owner and controller, 13 Nov 2026)', () => {
  it('names run hours, the same as the verdict, a window that did not run, the calendar-day fallback and partial coverage, in plain words', () => {
    expect(REALIZED_SCALING).toContain('by run hours, the same run hours as the effectiveness verdict');
    expect(REALIZED_SCALING).toContain('when nothing ran in the window, nothing was expected');
    expect(REALIZED_SCALING).toContain('Calendar days are used instead when the baseline has no run hours or the window’s run time is not known (no state data)');
    expect(REALIZED_SCALING).toContain('When state data covers only part of the window, the figure is less certain; the verdict says so.');
    for (const word of ['server', 'exposure', 'basis', 'run_hours', 'calendar_days', 'its days', 'coverage']) expect(REALIZED_SCALING).not.toContain(word);
  });

  it('names the approved corrected baseline, as in the verdict (owner, 13 Nov 2026)', () => {
    expect(REALIZED_SCALING).toContain('An approved baseline correction replaces the counted baseline, as in the verdict.');
    for (const word of ['correctedBaseline', 'baselineSource', 'approvedCorrection']) expect(REALIZED_SCALING).not.toContain(word);
  });
});
