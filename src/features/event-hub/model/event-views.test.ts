import { describe, expect, it } from 'vitest';
import { viewOf, viewsOf } from './event-views';

describe('event views (page 30 rulings 24, Ask 2)', () => {
  it('order per kind', () => {
    expect(viewsOf(true).map((view) => view.label)).toEqual(['Values', 'Source conflicts', 'Evidence', 'History', 'Repair', 'Duplicates & repeats']);
    expect(viewsOf(false).map((view) => view.value)).toEqual(['details', 'conflicts', 'evidence', 'history']);
  });

  it('aliases: review opens Source conflicts, periods opens Values', () => {
    expect(viewOf('review', true)).toBe('conflicts');
    expect(viewOf('periods', true)).toBe('details');
    expect(viewOf(null, false)).toBe('details');
    expect(viewOf('nonsense', true)).toBe('details');
  });

  it('stop-only views fall back to Values on other events', () => {
    expect(viewOf('repair', false)).toBe('details');
    expect(viewOf('related', true)).toBe('related');
  });
});
