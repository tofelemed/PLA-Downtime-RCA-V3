import { describe, expect, it } from 'vitest';
import type { RcaPostAction } from '@/api/v2/types/rca';
import type { RcaActionBaseline, RcaBaselineCorrection } from '@/api/v2/types/rca-workflow';
import { hasCorrection, keptCorrectionOf, resultsBaselineText } from './baseline-in-force';

const correction = (value: string, status: RcaBaselineCorrection['status']): RcaBaselineCorrection => ({
  value,
  reason: 'one stop was recorded twice',
  status,
  proposedBy: 'farid',
  proposedAt: '2026-11-10T08:00:00Z',
  decidedBy: status === 'pending' ? null : 'reza',
  decidedAt: status === 'pending' ? null : '2026-11-10T09:00:00Z',
  note: null,
});

const baseline = (patch: Partial<RcaActionBaseline>): RcaActionBaseline => ({ metric: 'recurrences', windowDays: 90, value: '6', declared: false, ...patch });

const post = (patch: Partial<RcaPostAction>): RcaPostAction =>
  ({ realized: { metric: 'recurrences', expected: '2', observed: '1', difference: '1' }, ...patch }) as RcaPostAction;

describe('baseline in force (owner, 14 Nov 2026)', () => {
  it('lists the approved correction apart while a newer one waits or after it was rejected', () => {
    const four = correction('4', 'approved');
    expect(keptCorrectionOf(baseline({ approvedCorrection: four, correction: correction('3', 'pending') }))).toEqual(four);
    expect(keptCorrectionOf(baseline({ approvedCorrection: four, correction: correction('3', 'rejected') }))).toEqual(four);
  });

  it('shows the approved correction once when it is the latest, and nothing apart for rows stored before', () => {
    const four = correction('4', 'approved');
    expect(keptCorrectionOf(baseline({ approvedCorrection: four, correction: four }))).toBeNull();
    expect(keptCorrectionOf(baseline({ correction: four }))).toBeNull();
    expect(keptCorrectionOf(baseline({ approvedCorrection: null, correction: correction('3', 'pending') }))).toBeNull();
  });

  it('knows when the baseline carries a correction', () => {
    expect(hasCorrection(baseline({}))).toBe(false);
    expect(hasCorrection(baseline({ correction: null, approvedCorrection: null }))).toBe(false);
    expect(hasCorrection(baseline({ correction: correction('3', 'pending') }))).toBe(true);
  });

  it('names the baseline the results recorded, in plain words', () => {
    const used = { source: 'corrected' as const, value: '4', correctionApprovedAt: '2026-11-10T09:00:00Z' };
    const realized = { metric: 'recurrences', expected: '2', observed: '1', difference: '1', baselineUsed: used };
    expect(resultsBaselineText(post({ realized, effectiveness: { baselineUsed: used } as RcaPostAction['effectiveness'] }))).toBe(
      'The verdict and the realized difference were worked out from the approved baseline correction.',
    );
    expect(resultsBaselineText(post({ realized: { ...realized, baselineUsed: { source: 'counted', value: '6', correctionApprovedAt: null } } }))).toBe(
      'The realized difference was worked out from the counted baseline.',
    );
  });

  it('says nothing for results stored before they recorded their baseline, or before any result', () => {
    expect(resultsBaselineText(post({}))).toBeNull();
    expect(resultsBaselineText(null)).toBeNull();
  });
});
