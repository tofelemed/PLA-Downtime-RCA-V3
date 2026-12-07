import { describe, expect, it } from 'vitest';
import { EXT_V2 } from '../page52-fixtures';
import { earliestEndDate, endOverrideDraft } from './end-override';
import { draftOf } from './calendar-draft';

describe('end this override (7.2a, T09)', () => {
  it('copies the unit version and its first day and ends it on the date given', () => {
    const version = { ...EXT_V2, holidays: [{ date: '2026-11-05', name: 'Holiday', treatment: 'excluded' as const }] };
    const draft = endOverrideDraft(version, '2026-11-12');
    expect(draft).toEqual({ ...draftOf(version), effectiveTo: '2026-11-12' });
    expect(draft.effectiveFrom).toBe(version.effectiveFrom);
    expect(draft.templates).toHaveLength(version.shiftTemplates.length);
    expect(draft.holidays).toEqual(version.holidays);
  });

  it('the earliest end is the next operational date', () => {
    expect(earliestEndDate('2026-11-30')).toBe('2026-12-01');
  });
});
