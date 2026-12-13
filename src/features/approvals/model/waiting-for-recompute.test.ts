import { describe, expect, it } from 'vitest';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { byWorkflow, workflowGroupOf } from './by-workflow';
import { hasRowActions } from './row-actions';
import { isWaitingForRecompute } from './waiting-for-recompute';

const item = (id: string, kind: string, state: string, kindLabel = kind): ApprovalItem =>
  ({ id, kind, kindLabel, state, actions: [{ action: 'approve', disabledReason: null }], decisionBlockedReason: null } as unknown as ApprovalItem);

describe('To approve: a stale submission waits for recompute (owner P02 D11)', () => {
  const stale = item('r1', 'period-review', 'stale', 'Period reconciliation');
  const review = item('r2', 'period-review', 'in_review', 'Period reconciliation');
  const rate = item('x1', 'rate', 'draft', 'Production rate');

  it('only a period revision in the stale state is waiting', () => {
    expect(isWaitingForRecompute(stale)).toBe(true);
    expect(isWaitingForRecompute(review)).toBe(false);
    expect(isWaitingForRecompute({ kind: 'rate', state: 'stale' })).toBe(false);
  });

  it('has no quick decision and no blocked line: nothing to decide here', () => {
    expect(hasRowActions(stale)).toBe(false);
    expect(hasRowActions(review)).toBe(true);
  });

  it('sits last, under its own heading; the other rows keep their workflow order', () => {
    const rows = byWorkflow([stale, review, rate]);
    expect(rows.map((row) => row.id)).toEqual(['r2', 'x1', 'r1']);
    expect(rows.map(workflowGroupOf)).toEqual(['Period reconciliation', 'Production rate', 'Waiting for recompute']);
  });
});
