import { describe, expect, it } from 'vitest';
import {
  eventLossQuery,
  lossTreeQuery,
  lossValueComponentsQuery,
  lossValueQuery,
  oeeQuery,
  parseScope,
  repeatQuery,
  SCOPE_PARAMS,
  scopeToParams,
  waterfallQuery,
} from './model/analytics-scope';

const BASE = 'from=2026-10-01T00:00:00.000Z&to=2026-10-08T00:00:00.000Z&window=W&units=u1';
const scopeOf = (extra = '') => parseScope(new URLSearchParams(`${BASE}${extra}`), 0);

describe('PLA product filter (5.8, F11)', () => {
  it('reads products from the URL, sorted, and writes them back only when chosen', () => {
    const chosen = scopeOf('&products=p2,p1');
    expect(chosen.productIds).toEqual(['p1', 'p2']);
    expect(scopeToParams(chosen).get('products')).toBe('p1,p2');
    const plain = scopeOf();
    expect(plain.productIds).toEqual([]);
    expect(scopeToParams(plain).has('products')).toBe(false);
    expect(SCOPE_PARAMS.has('products')).toBe(true);
  });

  it('sends the products to the line reports only when some are chosen', () => {
    const chosen = scopeOf('&products=p1');
    expect(lossTreeQuery(chosen)).toMatchObject({ productIds: ['p1'] });
    expect(eventLossQuery(chosen)).toMatchObject({ productIds: ['p1'] });
    expect(lossValueQuery(chosen)).toMatchObject({ productIds: ['p1'] });
    expect(lossValueComponentsQuery(chosen)).toMatchObject({ productIds: ['p1'] });
    expect(lossTreeQuery(scopeOf())).not.toHaveProperty('productIds');
    expect(lossValueQuery(scopeOf())).not.toHaveProperty('productIds');
  });

  it('never sends products to reports that do not filter lines by product', () => {
    const chosen = scopeOf('&products=p1');
    expect(waterfallQuery(chosen)).not.toHaveProperty('productIds');
    expect(oeeQuery(chosen, 'unit')).not.toHaveProperty('productIds');
    expect(repeatQuery(chosen, 'reason')).not.toHaveProperty('productIds');
  });
});
