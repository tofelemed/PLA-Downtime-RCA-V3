import { describe, expect, it } from 'vitest';
import type { EventCodingView, EventRevisionView } from '@/api/v2/types/events';
import { conflictValues, latestCoding } from './source-facts';

const coding = (revision: number, authorId: string | null, authorSource: string | null = null) =>
  ({ id: `c${revision}`, revision, authorId, authorSource, createdAt: `2026-10-17T08:${String(revision).padStart(2, '0')}:00.000Z` }) as EventCodingView;
const revision = (number: number, effectiveFacts: Record<string, unknown>, sourceFacts: Record<string, unknown> | null) =>
  ({ id: `r${number}`, revision: number, effectiveFacts, sourceFacts }) as EventRevisionView;

describe('source facts for the event page (page 30 Asks 3, 4)', () => {
  it('latestCoding picks the newest entry; null when never coded', () => {
    expect(latestCoding([coding(1, 'u-omid'), coding(3, null, 'mqtt'), coding(2, 'u-leila')])).toEqual({ authorId: null, authorSource: 'mqtt', createdAt: '2026-10-17T08:03:00.000Z' });
    expect(latestCoding([])).toBeNull();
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
