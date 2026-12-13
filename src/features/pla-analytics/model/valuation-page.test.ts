import { describe, expect, it } from 'vitest';
import type { CurrencyValueView } from '@/api/v2/types/period-overview';
import { approvedPeriodsLink, nothingValued, unvaluedEntries, valuationBars, type ValuationRow } from './valuation-page';
import type { AnalyticsScope } from './analytics-scope';

const value = (amount: string | null, status: CurrencyValueView['status'] = 'valued'): CurrencyValueView => ({ currency: 'USD', amount, status, reasons: [] });
const row = (key: string, amount: string | null): ValuationRow => ({ key, label: key, value: value(amount), to: null });

describe('Loss valuation page model', () => {
  it('draws positive server amounts only, largest first, at most ten (no figure computed)', () => {
    const rows = [row('a', '10'), row('b', null), row('c', '-5'), row('d', '0'), row('e', '300.5'), ...Array.from({ length: 12 }, (_, i) => row(`x${i}`, String(i + 1)))];
    const bars = valuationBars(rows);
    expect(bars).toHaveLength(10);
    expect(bars[0]).toMatchObject({ key: 'e', size: 300.5 });
    expect(bars.map((bar) => bar.key)).not.toContain('b');
    expect(bars.map((bar) => bar.key)).not.toContain('c');
    expect(bars.map((bar) => bar.key)).not.toContain('d');
  });

  it('the approved-periods drill is the reconciliation period list of the same scope', () => {
    const scope = { from: '2026-11-01T00:00:00.000Z', to: '2026-12-01T00:00:00.000Z', unitIds: ['u1'], productIds: [], approvedOnly: false, ledger: 'plan' } as unknown as AnalyticsScope;
    const to = approvedPeriodsLink(scope);
    expect(typeof to === 'string' ? to : `${to.pathname}${to.search}`).toMatch(/^\/pla-analytics\/reconciliation\?.*periods=approved/);
  });

  it('unvalued quantities drop zero entries unless every entry is zero', () => {
    expect(unvaluedEntries({ unvalued: [{ uom: 't', quantity: '0', seconds: '0' }, { uom: 'kg', quantity: '4', seconds: '0' }] })).toEqual([{ uom: 'kg', quantity: '4', seconds: '0' }]);
    expect(unvaluedEntries({ unvalued: [{ uom: 't', quantity: '0', seconds: '0' }] })).toEqual([{ uom: 't', quantity: '0', seconds: '0' }]);
    expect(unvaluedEntries({ unvalued: [] })).toEqual([]);
  });

  it('on the operational cost view the unvalued figure is lost time, per entry, never summed', () => {
    const unvalued = [{ uom: 't', quantity: '0', seconds: '32000' }, { uom: 'kg', quantity: '3', seconds: '0' }];
    expect(unvaluedEntries({ unvalued }, 'seconds')).toEqual([{ uom: 't', quantity: '0', seconds: '32000' }]);
  });

  it('"Not valued" only when every entry of the total is unvalued', () => {
    expect(nothingValued({ total: { key: 'total', currencies: [value(null, 'unvalued')], unvalued: [] } })).toBe(true);
    expect(nothingValued({ total: { key: 'total', currencies: [value('5', 'mixed')], unvalued: [] } })).toBe(false);
    expect(nothingValued(undefined)).toBe(false);
  });
});
