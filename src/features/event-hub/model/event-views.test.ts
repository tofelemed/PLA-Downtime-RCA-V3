import { describe, expect, it } from 'vitest';
import { viewOf, viewsOf } from './event-views';

const stop = { isStop: true };
const other = { isStop: false };

describe('event views (page 30 rulings 24, Ask 2)', () => {
  it('order per kind', () => {
    expect(viewsOf(stop).map((view) => view.label)).toEqual(['Values', 'Source conflicts', 'Evidence', 'History', 'Repair', 'Duplicates & repeats']);
    expect(viewsOf(other).map((view) => view.value)).toEqual(['details', 'conflicts', 'evidence', 'history']);
  });

  it('owner 13 Dec 2026: Evidence and History for audit readers only; their links fall back to Values', () => {
    expect(viewsOf({ isStop: true, audit: false }).map((view) => view.label)).toEqual(['Values', 'Source conflicts', 'Repair', 'Duplicates & repeats']);
    expect(viewsOf({ isStop: false, audit: false }).map((view) => view.value)).toEqual(['details', 'conflicts']);
    expect(viewOf('history', { isStop: true, audit: false })).toBe('details');
    expect(viewOf('evidence', { isStop: false, audit: false })).toBe('details');
    expect(viewOf('history', stop)).toBe('history');
  });

  it('aliases: review opens Source conflicts, periods opens Values', () => {
    expect(viewOf('review', stop)).toBe('conflicts');
    expect(viewOf('periods', stop)).toBe('details');
    expect(viewOf(null, other)).toBe('details');
    expect(viewOf('nonsense', stop)).toBe('details');
  });

  it('stop-only views fall back to Values on other events', () => {
    expect(viewOf('repair', other)).toBe('details');
    expect(viewOf('related', stop)).toBe('related');
  });
});
