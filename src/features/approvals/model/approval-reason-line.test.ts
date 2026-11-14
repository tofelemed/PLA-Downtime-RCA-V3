import { describe, expect, it } from 'vitest';
import { APPROVAL_KINDS } from '../approval-kinds';
import { reasonLineOf } from './approval-reason-line';

const line = (kind: string, summary: string, state = 'open') => reasonLineOf({ kind, summary, state });

describe('reasonLineOf (page 42 ruling 7)', () => {
  it('a duplicate stop says why it was suggested, in the event page’s words', () => {
    expect(line('stop-merge', 'same_source', 'suggested')).toBe('Suggested because both from the same source');
  });

  it('a change proposal names its trigger; an unknown trigger reads as words', () => {
    expect(line('change-proposal', 'manual_correction')).toBe('Trigger: Correction proposed');
    expect(line('change-proposal', 'quality_recheck')).toBe('Trigger: Quality recheck');
  });

  it('a revision in review says what changed only when its inputs changed', () => {
    expect(line('period-review', 'Revision 2 · inputs changed after submission (loss_event_changed)', 'stale')).toBe('Inputs changed after submission: loss event changed');
    expect(line('period-review', 'Revision 2 · ', 'in_review')).toBeNull();
  });

  it('a rule activation reads its description', () => {
    expect(line('rule', 'Stops over 30 minutes need a coded cause')).toBe('Stops over 30 minutes need a coded cause');
  });

  it('every other workflow shows no summary (its facts are in What changes)', () => {
    const own = new Set(['stop-merge', 'change-proposal', 'period-review', 'rule']);
    for (const [kind] of APPROVAL_KINDS.filter(([value]) => !own.has(value))) expect(line(kind, 'To unit 18d6b8a2 · yield 0.98000000')).toBeNull();
  });
});
