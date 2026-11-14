import { describe, expect, it } from 'vitest';
import { parseScope } from './analytics-scope';
import { COVERED_PARAM, parsePeriodListFilter, periodListQuery, withPeriodList } from './period-list';

const SCOPE = parseScope(new URLSearchParams('from=2026-10-01T00:00:00.000Z&to=2026-10-08T00:00:00.000Z&window=W&approved=1'), 0);

/**
 * UI review 39.2 (owner D22): a Dashboard reconciliation tile counts the periods the month close counts (D21), so its
 * drill opens the period list with `covered=1` and the list asks the server for those periods only. Page 6's own counts
 * keep opening every period of the state.
 */
describe('the covered period list of a Dashboard drill (UI review 39.2)', () => {
  it('reads covered=1 on a workflow list and asks the server for the covered periods only', () => {
    const filter = parsePeriodListFilter(new URLSearchParams(`periods=draft&${COVERED_PARAM}=1`));
    expect(filter).toEqual({ kind: 'workflow', state: 'draft', coveredOnly: true });
    expect(filter && periodListQuery(SCOPE, filter)).toMatchObject({ workflowState: ['draft'], coveredOnly: true });
  });

  it('without covered=1 the list keeps every period of the state', () => {
    const filter = parsePeriodListFilter(new URLSearchParams('periods=draft'));
    expect(filter).toEqual({ kind: 'workflow', state: 'draft' });
    expect(filter && periodListQuery(SCOPE, filter)).not.toHaveProperty('coveredOnly');
  });

  it('page 6’s own links drop covered=1, so its counts open their full lists', () => {
    const search = new URLSearchParams(`periods=draft&${COVERED_PARAM}=1&window=W`);
    expect(withPeriodList(search, 'in_review')).toBe('?periods=in_review&window=W');
    expect(withPeriodList(search, '')).toBe('?window=W');
  });
});
