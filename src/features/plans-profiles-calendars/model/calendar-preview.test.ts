import { describe, expect, it } from 'vitest';
import type { CalendarPreviewView, ShiftInstancePreview } from '@/api/v2/types/calendars';
import { offsetsDiffer, previewBlockedReason, previewChangesText, previewOffset } from './calendar-preview';

const at = (offset: number, end = offset) => ({ utcOffsetStart: offset, utcOffsetEnd: end }) as ShiftInstancePreview;
const diff = (added: number, removed: number, changed: number) =>
  ({ added: Array(added).fill(at(0)), removed: Array(removed).fill(at(0)), changed: Array(changed).fill({}), unchangedCount: 0 }) as CalendarPreviewView['diff'];

describe('calendar preview words (page 52 ruling 20)', () => {
  it('names only the non-zero differences, or no change', () => {
    expect(previewChangesText(diff(0, 0, 0), String)).toBe('No change from what is stored');
    expect(previewChangesText(diff(3, 0, 1), String)).toBe('3 added · 1 changed');
    expect(previewChangesText(diff(0, 2, 0), String)).toBe('2 removed');
  });

  it('says the offset once when it never changes, else shows the column', () => {
    expect(previewOffset({ instances: [at(210), at(210)] })).toBe('+03:30');
    expect(offsetsDiffer({ instances: [at(210), at(270)] })).toBe(true);
    expect(offsetsDiffer({ instances: [at(210, 270)] })).toBe(true);
    expect(previewOffset({ instances: [at(210), at(270)] })).toBeNull();
    expect(previewOffset({ instances: [] })).toBeNull();
  });

  it('one Preview button: the unit first, then the days', () => {
    expect(previewBlockedReason({ unitId: '', localFrom: '', localTo: '' })).toBe('Choose a unit first.');
    expect(previewBlockedReason({ unitId: 'u1', localFrom: '', localTo: '' })).toBe('Enter the first and last production days.');
  });
});
