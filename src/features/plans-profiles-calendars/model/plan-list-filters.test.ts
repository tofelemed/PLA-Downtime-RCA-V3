import { describe, expect, it } from 'vitest';
import { bandSummary, isFiltered, PLAN_STATE_OPTIONS, planListQuery } from './plan-list-filters';

describe('plan list filters (page 33 rulings 3, 4, 11, 12)', () => {
  it('offers the states the latest version can have, never "Superseded"', () => {
    expect(PLAN_STATE_OPTIONS).toEqual(['draft', 'submitted', 'approved']);
    expect(PLAN_STATE_OPTIONS).not.toContain('superseded');
  });

  it('maps the URL values to the list request, dropping a state the list cannot match', () => {
    expect(planListQuery({ unitId: 'u1', state: 'approved' })).toEqual({ unitId: 'u1', state: 'approved' });
    expect(planListQuery({ unitId: '', state: 'superseded' })).toEqual({ unitId: '', state: '' });
    expect(planListQuery({ unitId: '', state: 'junk' })).toEqual({ unitId: '', state: '' });
  });

  it('reads the band summary in the selects’ words', () => {
    expect(bandSummary({ unitId: '', state: '' }, null)).toBe('All units · All version states');
    expect(bandSummary({ unitId: 'u1', state: 'submitted' }, 'HDPE Extruder 1')).toBe('HDPE Extruder 1 · Submitted for approval');
    expect(bandSummary({ unitId: '', state: 'draft' }, null)).toBe('All units · Draft');
  });

  it('is filtered when either key is set', () => {
    expect(isFiltered({ unitId: '', state: '' })).toBe(false);
    expect(isFiltered({ unitId: 'u1', state: '' })).toBe(true);
    expect(isFiltered({ unitId: '', state: 'draft' })).toBe(true);
    expect(isFiltered({ unitId: '', state: 'superseded' })).toBe(false);
  });
});
