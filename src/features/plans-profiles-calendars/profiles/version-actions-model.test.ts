import { describe, expect, it } from 'vitest';
import { approvedToast, lacksPlanningOrSustainedRate, NO_RATE_WARNING } from './version-actions-model';

describe('profile approval toast (7.3a, P07)', () => {
  it('lists the kinds the server carried over on a supersede', () => {
    const saved = { carriedRates: [{ kind: 'contribution_margin', rateId: 'v1' }, { kind: 'sustained', rateId: 'r2' }, { kind: 'planning', rateId: 'r1' }] };
    expect(approvedToast('profiles', saved)).toBe('Profile version approved. Carried over: planning rate, sustained rate, contribution margin');
  });

  it('only the kinds actually carried', () => {
    expect(approvedToast('profiles', { carriedRates: [{ kind: 'sustained', rateId: 'r2' }] })).toBe('Profile version approved. Carried over: sustained rate');
  });

  it('nothing carried, or another record: the plain toast', () => {
    expect(approvedToast('profiles', { carriedRates: [] })).toBe('Profile version approved');
    expect(approvedToast('rates', { id: 'r1' })).toBe('Rate version approved');
  });
});

// B6 (owner 10 Dec 2026): approving a profile version with no planning or sustained rate is refused; the dialog warns first
describe('profile approval: the missing-rate warning', () => {
  it('warns when no planning or sustained rate is drafted or approved; a retired one or another kind does not count', () => {
    expect(lacksPlanningOrSustainedRate([])).toBe(true);
    expect(lacksPlanningOrSustainedRate([{ rateKind: 'planning', state: 'retired' }, { rateKind: 'nameplate', state: 'approved' }])).toBe(true);
    expect(lacksPlanningOrSustainedRate([{ rateKind: 'sustained', state: 'draft' }])).toBe(false);
    expect(lacksPlanningOrSustainedRate([{ rateKind: 'planning', state: 'approved' }])).toBe(false);
  });

  it('says what to do', () => {
    expect(NO_RATE_WARNING).toMatch(/planning or sustained rate/);
  });
});
