import { describe, expect, it } from 'vitest';
import {
  ALL,
  bandSummary,
  EMPTY_FILTERS,
  filtersFromParams,
  hasAnyFilter,
  KNOWLEDGE_VIEWS,
  paramsFromFilters,
  toKnowledgeQuery,
  withHeaderUnit,
  withUnit,
  type KnowledgeFilterState,
} from './knowledge-filters';

const NAMES = {
  unit: (id: string) => ({ u1: 'HDPE Extruder 1', u2: 'HDPE Reactor' })[id] ?? 'Unknown unit',
  asset: (id: string) => ({ a1: 'Main drive and gearbox' })[id] ?? 'Unknown asset',
  reason: (id: string) => ({ r1: 'GBX · Gearbox trip' })[id] ?? 'Unknown reason code',
};

describe('page 24: knowledge filters', () => {
  it('Ask A2: assetId round-trips URL ↔ state ↔ query, and "all" is left out; the URL holds no unit (the header does)', () => {
    const state = filtersFromParams(new URLSearchParams('assetId=a1&unitId=u1'));
    expect(state.assetId).toBe('a1');
    expect(state.unitId).toBe(ALL);
    expect(paramsFromFilters({ ...state, unitId: 'u1' })).toEqual({ assetId: 'a1' });
    expect(toKnowledgeQuery(state, '').assetId).toBe('a1');
    expect(filtersFromParams(new URLSearchParams('assetId=all')).assetId).toBe(ALL);
    expect(toKnowledgeQuery(EMPTY_FILTERS, '').assetId).toBeUndefined();
    expect(paramsFromFilters(EMPTY_FILTERS)).toEqual({});
  });

  it('bandSummary: the defaults read "All units · Published and unpublished"', () => {
    expect(bandSummary(EMPTY_FILTERS, NAMES)).toBe('All units · Published and unpublished');
  });

  it('bandSummary: every field set reads unit, asset, reason "CODE · Name", state words and “text”, in that order', () => {
    const state: KnowledgeFilterState = { text: ' gearbox ', unitId: 'u1', assetId: 'a1', reasonCodeId: 'r1', published: 'unpublished' };
    expect(bandSummary(state, NAMES)).toBe('HDPE Extruder 1 · Main drive and gearbox · GBX · Gearbox trip · Unpublished only · “gearbox”');
    expect(bandSummary({ ...EMPTY_FILTERS, published: 'published' }, NAMES)).toBe('All units · Published only');
  });

  it('hasAnyFilter: false for the empty filters, true for any one field', () => {
    expect(hasAnyFilter(EMPTY_FILTERS)).toBe(false);
    expect(hasAnyFilter({ ...EMPTY_FILTERS, text: '   ' })).toBe(false);
    expect(hasAnyFilter({ ...EMPTY_FILTERS, text: 'seal' })).toBe(true);
    expect(hasAnyFilter({ ...EMPTY_FILTERS, unitId: 'u1' })).toBe(true);
    expect(hasAnyFilter({ ...EMPTY_FILTERS, assetId: 'a1' })).toBe(true);
    expect(hasAnyFilter({ ...EMPTY_FILTERS, reasonCodeId: 'r1' })).toBe(true);
    expect(hasAnyFilter({ ...EMPTY_FILTERS, published: 'published' })).toBe(true);
  });

  it('withUnit: keeps an asset of the new unit, clears one of another unit, keeps it when every unit is chosen', () => {
    const unitOf = (assetId: string) => ({ a1: 'u1', a2: 'u2' })[assetId];
    const state = { ...EMPTY_FILTERS, unitId: 'u1', assetId: 'a1' };
    expect(withUnit({ ...EMPTY_FILTERS, assetId: 'a1' }, 'u1', unitOf)).toEqual(state);
    expect(withUnit(state, 'u2', unitOf)).toEqual({ ...EMPTY_FILTERS, unitId: 'u2' });
    expect(withUnit(state, ALL, unitOf)).toEqual({ ...state, unitId: ALL });
  });

  it('withHeaderUnit: lays the header unit on; drops an asset known to be of another unit, keeps one not known yet', () => {
    const unitOf = (assetId: string) => ({ a1: 'u1', a2: 'u2' })[assetId];
    const state = { ...EMPTY_FILTERS, assetId: 'a1' };
    expect(withHeaderUnit(state, null, unitOf)).toEqual(state);
    expect(withHeaderUnit(state, 'u1', unitOf)).toEqual({ ...state, unitId: 'u1' });
    expect(withHeaderUnit(state, 'u2', unitOf)).toEqual({ ...EMPTY_FILTERS, unitId: 'u2' });
    expect(withHeaderUnit({ ...EMPTY_FILTERS, assetId: 'a9' }, 'u2', unitOf)).toEqual({ ...EMPTY_FILTERS, unitId: 'u2', assetId: 'a9' });
  });

  it('ruling 2: two views, Entries first (no parameter), From other plants as view=shared', () => {
    expect(KNOWLEDGE_VIEWS).toEqual([
      { value: 'entries', label: 'Entries' },
      { value: 'shared', label: 'From other plants' },
    ]);
  });
});
