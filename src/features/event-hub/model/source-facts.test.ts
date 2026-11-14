import { describe, expect, it } from 'vitest';
import type { EventCodingView, EventRevisionView } from '@/api/v2/types/events';
import { conflictValues, latestCoding } from './source-facts';

const coding = (revision: number, authorId: string | null, authorSource: string | null = null, patch: Partial<EventCodingView> = {}) =>
  ({
    id: `c${revision}`, revision, authorId, authorSource, createdAt: `2026-10-17T08:${String(revision).padStart(2, '0')}:00.000Z`,
    reasonCodeId: `r-${revision}`, impactCodeId: null, oeeCodeId: null, scheduleClass: 'unplanned', oeeComponent: 'availability', impactMode: 'full_stop', impactFraction: null,
    ...patch,
  }) as EventCodingView;
const revision = (number: number, effectiveFacts: Record<string, unknown>, sourceFacts: Record<string, unknown> | null) =>
  ({ id: `r${number}`, revision: number, effectiveFacts, sourceFacts }) as EventRevisionView;

describe('source facts for the event page (page 30 Asks 3, 4)', () => {
  it('latestCoding picks the newest entry that changed the coding; null when never coded', () => {
    expect(latestCoding([coding(1, 'u-omid'), coding(3, null, 'mqtt'), coding(2, 'u-leila')])).toEqual({ authorId: null, authorSource: 'mqtt', createdAt: '2026-10-17T08:03:00.000Z' });
    expect(latestCoding([])).toBeNull();
  });

  it('latestCoding skips entries that changed no coding field (fix round 30.1: an investigation linked or closed)', () => {
    const gear = { reasonCodeId: 'r-gear' };
    const history = [
      coding(1, null, 'State engine', { reasonCodeId: null }),
      coding(2, 'u-omid', null, gear),
      coding(3, 'u-farid', null, { ...gear, reason: 'RCA case linked' }),
      coding(4, 'u-maryam', null, { ...gear, reason: 'RCA case closed' }),
    ];
    expect(latestCoding(history)).toEqual({ authorId: 'u-omid', authorSource: null, createdAt: '2026-10-17T08:02:00.000Z' });
    expect(latestCoding([coding(1, null, 'State engine', { reasonCodeId: null })])).toEqual({ authorId: null, authorSource: 'State engine', createdAt: '2026-10-17T08:01:00.000Z' });
  });

  it.each([
    ['impact code', { impactCodeId: 'i-2' }],
    ['impact fraction', { impactFraction: '0.50000000' }],
    ['OEE code', { oeeCodeId: 'o-2' }],
    ['schedule class', { scheduleClass: 'planned' }],
    ['OEE component', { oeeComponent: 'performance' }],
    ['impact mode', { impactMode: 'partial' }],
  ] as Array<[string, Partial<EventCodingView>]>)('latestCoding counts a changed %s as a coding change', (_name, patch) => {
    const gear = { reasonCodeId: 'r-gear' };
    expect(latestCoding([coding(1, 'u-omid', null, gear), coding(2, 'u-leila', null, { ...gear, ...patch })])?.authorId).toBe('u-leila');
  });

  it('latestCoding counts a changed split of reasons (the entry’s own old and new values)', () => {
    const gear = { reasonCodeId: 'r-gear' };
    const split = { ...gear, oldValues: { reasonWeights: null }, newValues: { reasonWeights: [{ reasonCodeId: 'r-gear', weight: 0.5 }] } };
    const unchanged = { ...gear, oldValues: { rcaState: 'none' }, newValues: { rcaState: 'linked' } };
    expect(latestCoding([coding(1, 'u-omid', null, gear), coding(2, 'u-leila', null, split)])?.authorId).toBe('u-leila');
    expect(latestCoding([coding(1, 'u-omid', null, gear), coding(2, 'u-leila', null, unchanged)])?.authorId).toBe('u-omid');
  });

  it('conflictValues reads the field’s latest value in use and from the source; null without a field', () => {
    const revisions = [revision(1, { reasonCodeId: 'r-a' }, { reasonCodeId: 'r-a' }), revision(2, { reasonCodeId: 'r-gear' }, { reasonCodeId: 'r-trip' }), revision(3, { reasonCodeId: 'r-gear' }, null)];
    expect(conflictValues({ field: 'reasonCodeId' }, revisions)).toEqual({ inUse: 'r-gear', source: 'r-trip' });
    expect(conflictValues({ field: null }, revisions)).toBeNull();
    expect(conflictValues({ field: 'assetId' }, revisions)).toEqual({ inUse: null, source: null });
  });
});

describe('ownedFieldsPhrase (page 30 ruling 11)', () => {
  it('names the source-owned start, end and asset in one phrase; null when none', async () => {
    const { ownedFieldsPhrase } = await import('./source-ownership');
    expect(ownedFieldsPhrase({ sourceOwnedFields: ['assetId', 'durationSeconds', 'endTime', 'startTime', 'description'] })).toBe('start, end and asset come from it');
    expect(ownedFieldsPhrase({ sourceOwnedFields: ['startTime', 'endTime'] })).toBe('start and end come from it');
    expect(ownedFieldsPhrase({ sourceOwnedFields: ['assetId'] })).toBe('asset comes from it');
    expect(ownedFieldsPhrase({ sourceOwnedFields: [] })).toBeNull();
    expect(ownedFieldsPhrase({})).toBeNull();
  });
});
