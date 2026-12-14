import { describe, expect, it } from 'vitest';
import { detailText, entryDetailsOf, fieldLabel } from './audit-details';

describe('audit entry details (owner 14 Dec 2026: the change shown whole)', () => {
  it('reads a settings change as one row per field, before and after as recorded', () => {
    const details = JSON.stringify({ message: 'Changed', changes: { weekStart: { from: 'monday', to: 'saturday' }, digits: { from: null, to: 'persian' } } });
    expect(entryDetailsOf(details).changes).toEqual([
      { field: 'weekStart', label: 'Week start', before: 'monday', after: 'saturday' },
      { field: 'digits', label: 'Digits', before: null, after: 'persian' },
    ]);
  });

  it('reads before / after objects over every field either side names', () => {
    const { changes } = entryDetailsOf(JSON.stringify({ before: { name: 'A', code: 'X' }, after: { name: 'B', unit: 'u' } }));
    expect(changes.map((change) => [change.field, change.before, change.after])).toEqual([
      ['name', 'A', 'B'],
      ['code', 'X', null],
      ['unit', null, 'u'],
    ]);
  });

  it('keeps every other recorded fact; the recorded user name only where it differs from the actor shown', () => {
    const details = JSON.stringify({ message: 'Signed in', userName: 'Reza', ipAddress: '10.0.0.7', userAgent: 'Chrome' });
    expect(entryDetailsOf(details, 'Reza').facts.map((fact) => fact.label)).toEqual(['IP address', 'Browser']);
    expect(entryDetailsOf(details, null).facts.map((fact) => fact.label)).toEqual(['Recorded user name', 'IP address', 'Browser']);
  });

  it('free text, unreadable or empty details give no rows (the summary shows their words)', () => {
    expect(entryDetailsOf('CREATE Task "x" via API POST /api/v2/tasks')).toEqual({ changes: [], facts: [] });
    expect(entryDetailsOf(null)).toEqual({ changes: [], facts: [] });
    expect(entryDetailsOf('[1,2]')).toEqual({ changes: [], facts: [] });
  });

  it('names fields in words and writes values as text', () => {
    expect(fieldLabel('logo_url')).toBe('Logo url');
    expect(fieldLabel('logoContainerSize')).toBe('Logo container size');
    expect(detailText(null)).toBe('');
    expect(detailText(false)).toBe('false');
    expect(detailText({ a: 1 })).toBe('{"a":1}');
  });
});
