import { describe, expect, it } from 'vitest';
import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import { planRegisterHref } from './register-links';
import { parseRegisterParams, registerRowHref, withHeaderUnits, withRegisterParam } from './register-params';
import { registerRegime } from './register-regime';
import { registerStatementHref } from './register-statement-link';
import { totalsNotices } from './totals-notices';

const params = (query: string) => parseRegisterParams(new URLSearchParams(query));

describe('Period register address (owner P02 D1)', () => {
  it('reads units, state, Unaccounted, revision and plan; unknown values fall back', () => {
    expect(params('units=u2,u1&state=stale&residual=above&view=approved&plan=p-1')).toEqual({ units: ['u1', 'u2'], workflow: 'stale', residual: 'above', view: 'approved', planId: 'p-1' });
    expect(params('state=bogus&residual=x&view=all&plan=../x')).toEqual({ units: [], workflow: '', residual: '', view: 'current', planId: '' });
  });

  it('one filter changes, the others stay; choosing units drops the plan chip', () => {
    const next = withRegisterParam(new URLSearchParams('plan=p1&state=draft'), 'residual', 'unaccounted');
    expect(next.toString()).toBe('plan=p1&state=draft&residual=unaccounted');
    expect(withRegisterParam(next, 'units', 'u1').toString()).toBe('state=draft&residual=unaccounted&units=u1');
    expect(withRegisterParam(next, 'state', '').toString()).toBe('plan=p1&residual=unaccounted');
  });

  it('the header unit settling after arrival keeps the plan chip; choosing a header unit drops it', () => {
    const search = new URLSearchParams('plan=p1&state=draft');
    expect(withHeaderUnits(search, [])).toBe(search);
    expect(withHeaderUnits(search, ['u1']).toString()).toBe('state=draft&units=u1');
  });

  it('/plans/:planId becomes the register filtered to the plan, its filters and hash kept, its typed date dropped', () => {
    expect(planRegisterHref('p1')).toBe('/period-accounting?plan=p1');
    expect(planRegisterHref('p1', '?state=draft&date=2026-10-17&view=approved&residual=above', '#x')).toBe('/period-accounting?plan=p1&state=draft&residual=above&view=approved#x');
  });

  it('a row opens its period at its one address, on the register revision', () => {
    expect(registerRowHref({ planId: null, periodId: 'per-1' }, 'current')).toBe('/periods/per-1');
    expect(registerRowHref({ planId: 'p1', periodId: 'per-1' }, 'approved')).toBe('/plans/p1/periods/per-1?view=approved');
  });

  it('SME D2: the KPI drill keeps units, revision and the plan dates', () => {
    expect(registerStatementHref({ unitIds: [], view: 'current' })).toBe('/pla-analytics/statement');
    expect(registerStatementHref({ unitIds: ['u2', 'u1'], view: 'approved' })).toBe('/pla-analytics/statement?units=u1%2Cu2&approved=1');
    expect(registerStatementHref({ unitIds: ['u1'], view: 'current', planWindow: { from: 'A', to: 'B' } })).toBe('/pla-analytics/statement?from=A&to=B&window=dates&units=u1');
  });
});

describe('register grain and basis (SME S7)', () => {
  it('shared once, a column when the rows differ, nothing said before any calculation', () => {
    expect(registerRegime([{ isDayGrain: false, lossBasis: 'declared' }, { isDayGrain: false, lossBasis: 'declared' }])).toEqual({ grain: 'Shift', basis: 'Declared' });
    expect(registerRegime([{ isDayGrain: true, lossBasis: 'declared' }, { isDayGrain: false, lossBasis: 'computed' }])).toEqual({ grain: null, basis: null });
    expect(registerRegime([{ isDayGrain: true, lossBasis: null }])).toEqual({ grain: 'Day', basis: '' });
    expect(registerRegime([{ isDayGrain: false, lossBasis: null }, { isDayGrain: false, lossBasis: 'declared' }])).toEqual({ grain: 'Shift', basis: 'Declared' });
  });
});

describe('totals notices (invariant 4: what the totals leave out is said)', () => {
  const page = (incomplete: number | null, notes: string[] = []): LossStatementPage =>
    ({ data: { total: { uom: 't' }, incomplete, items: [], nextCursor: null }, dataQuality: { notes } } as unknown as LossStatementPage);

  it('counts the periods left out; nothing when the total is whole; says when it failed', () => {
    expect(totalsNotices(page(12), false)).toEqual(['12 periods are not in the totals: no approved revision in this selection, or no calculation, target or actuals yet.']);
    expect(totalsNotices(page(0), false)).toEqual([]);
    expect(totalsNotices(page(0, ['uom_mixed']), false)).toEqual(['No totals: the units report in different units of measure.']);
    expect(totalsNotices(undefined, false)).toEqual([]);
    expect(totalsNotices(undefined, true)).toEqual(['The totals could not be read: the figures above show "—".']);
  });
});
