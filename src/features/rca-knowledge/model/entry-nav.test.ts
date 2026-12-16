import { describe, expect, it } from 'vitest';
import { backHref, entryLink, listFiltersOf, neighbourQuery } from './entry-nav';

const ENTRY = { createdAt: '2026-10-18T05:30:00.000Z' };

describe('page 25: moving between entries through the list the entry was opened from', () => {
  it('listFiltersOf reads the list filters of the search the row carried; unknown keys, the unit and "all" are dropped', () => {
    // the unit comes from the header, never from the address (P03 D3)
    expect(listFiltersOf('?published=unpublished&q=gear&unitId=u1')).toEqual({ published: false, q: 'gear' });
    expect(listFiltersOf('?view=shared&unitId=all&cursor=abc&assetId=a1')).toEqual({ assetId: 'a1' });
    expect(listFiltersOf(undefined)).toEqual({});
  });

  it('neighbourQuery: older is written before the entry, newer after it (oldest first), one each', () => {
    const filters = { published: false };
    expect(neighbourQuery(ENTRY, filters, 'older')).toEqual({ published: false, to: '2026-10-18T05:30:00.000Z', limit: 1 });
    expect(neighbourQuery(ENTRY, filters, 'newer')).toEqual({ published: false, from: '2026-10-18T05:30:00.001Z', sort: 'createdAt', limit: 1 });
  });

  it('backHref returns to the list with its filters; entryLink carries them on', () => {
    expect(backHref(undefined)).toBe('/rca-knowledge-base');
    expect(backHref('?published=unpublished')).toBe('/rca-knowledge-base?published=unpublished');
    expect(entryLink('k2', '?q=x')).toEqual({ to: '/rca-knowledge-base/k2', state: { knowledgeSearch: '?q=x' } });
    expect(entryLink('k2', undefined)).toEqual({ to: '/rca-knowledge-base/k2', state: undefined });
  });
});
