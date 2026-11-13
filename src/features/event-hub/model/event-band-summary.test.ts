import { describe, expect, it } from 'vitest';
import { eventBandSummary } from './event-band-summary';
import { defaultFilters, toCodeFilters, type EventFilterState } from './event-filters';

const window = { from: '2026-10-14T00:00:00.000Z', to: '2026-11-13T01:00:00.000Z', label: 'Last 30 days', relative: '30d' as const };
const filters = (patch: Partial<EventFilterState> = {}): EventFilterState => ({ ...defaultFilters(window), ...patch });
const names = { unitName: (id: string) => (id === 'u1' ? 'HDPE Extruder 1' : 'EXT-Line2'), reasonName: (id: string) => (id === 'r1' ? 'Seal leak' : 'Die change') };
const summary = (patch: Partial<EventFilterState> = {}) => eventBandSummary(filters(patch), names);

describe('page 29: the band summary in its controls\' words (ruling 2)', () => {
  it('default words: all units and the window', () => {
    expect(summary()).toBe('All units · Last 30 days');
  });

  it('units: one name, else a count', () => {
    expect(summary({ unitIds: ['u1'] })).toBe('HDPE Extruder 1 · Last 30 days');
    expect(summary({ unitIds: ['u1', 'u2'] })).toBe('2 units · Last 30 days');
  });

  it('each narrowing in its options\' words', () => {
    expect(summary({ physicalTypes: ['downtime'] })).toBe('All units · Last 30 days · Downtime');
    expect(summary({ physicalTypes: ['downtime', 'slowdown'] })).toBe('All units · Last 30 days · 2 kinds');
    expect(summary({ reasonIds: ['r1'] })).toBe('All units · Last 30 days · Seal leak');
    expect(summary({ reasonIds: ['r1', 'r2'] })).toBe('All units · Last 30 days · 2 reasons');
    expect(summary({ isOpen: 'open' })).toBe('All units · Last 30 days · Ongoing only');
    expect(summary({ isOpen: 'closed' })).toBe('All units · Last 30 days · Ended only');
    expect(summary({ codingStates: ['uncoded'] })).toBe('All units · Last 30 days · Not coded');
    expect(summary({ codingStates: ['uncoded', 'coded'] })).toBe('All units · Last 30 days · 2 coding states');
  });

  it('search in quotes, only once the list searches (two characters)', () => {
    expect(summary({ q: ' seal ' })).toBe('All units · Last 30 days · "seal"');
    expect(summary({ q: 's' })).toBe('All units · Last 30 days');
  });

  it('the other More filters as a count; the default State is not one', () => {
    expect(summary({ assetIds: ['a1'] })).toBe('All units · Last 30 days · 1 more filter');
    expect(summary({ assetIds: ['a1'], severities: ['High'], possibleRepeat: true })).toBe('All units · Last 30 days · 3 more filters');
    expect(summary({ physicalStates: [] })).toBe('All units · Last 30 days · 1 more filter');
    expect(summary({ physicalStates: ['closed', 'open'] })).toBe('All units · Last 30 days');
  });

  it('To code words per basis', () => {
    expect(eventBandSummary(toCodeFilters(filters(), true), names)).toBe('All units · Last 30 days · Production loss · Not coded');
    expect(eventBandSummary(toCodeFilters(filters()), names)).toBe('All units · Last 30 days · Downtime · Not coded');
  });
});
