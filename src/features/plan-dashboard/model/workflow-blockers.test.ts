import { describe, expect, it } from 'vitest';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import type { CodingGateView } from '@/api/v2/types/stop-coding';
import { approvalCommandsOf, stickyPlacement, submitBlockers } from './workflow-blockers';

const view = (patch: Partial<ReconciliationView>, lifecycle: ReconciliationView['revision']['lifecycle'] = 'draft') =>
  ({ baseRunId: 'run-1', revision: { lifecycle }, ...patch }) as unknown as ReconciliationView;
const gate = (patch: Partial<CodingGateView>) => ({ mode: 'block', passes: false, uncoded: 3, ...patch }) as CodingGateView;

describe('what blocks Submit (UX audit D-10)', () => {
  it('nothing for a calculated draft without unsaved edits', () => {
    expect(submitBlockers(view({}), false)).toEqual([]);
  });

  it('lists a missing run, a failing blocking coding gate and unsaved edits from the server flags', () => {
    const codes = submitBlockers(view({ baseRunId: null, codingGate: gate({}) }), true).map((b) => b.code);
    expect(codes).toEqual(['NOT_CALCULATED', 'CODING_GATE', 'UNSAVED_LINES']);
  });

  it('a warning-only or passing gate does not block', () => {
    expect(submitBlockers(view({ codingGate: gate({ mode: 'warn' }) }), false)).toEqual([]);
    expect(submitBlockers(view({ codingGate: gate({ passes: true }) }), false)).toEqual([]);
  });

  it('only a draft is submitted, so other lifecycles have no blockers', () => {
    expect(submitBlockers(view({ baseRunId: null }, 'in_review'), true)).toEqual([]);
  });
});

describe('sticky workflow strip placement', () => {
  it('is compact on Review & close (the full workflow is there) or on the approved view; it links nowhere (page 10 ruling 8)', () => {
    expect(stickyPlacement('actuals', 'current')).toEqual({ compact: false });
    expect(stickyPlacement('review', 'current')).toEqual({ compact: true });
    expect(stickyPlacement('', 'approved')).toEqual({ compact: true });
  });
});

describe('the Approval card’s commands per lifecycle and role (UI review 10.2)', () => {
  const writer = { canWritePeriods: true, canApproveRevisions: false };
  const approver = { canWritePeriods: false, canApproveRevisions: true };
  const both = { canWritePeriods: true, canApproveRevisions: true };
  const neither = { canWritePeriods: false, canApproveRevisions: false };
  const open = { correctionPath: 'direct' } as const;
  const locked = { correctionPath: 'proposal' } as const;

  it('a draft: recompute (current revision shown), submit and cancel for writers; nothing for others', () => {
    expect(approvalCommandsOf('draft', writer, open)).toEqual(['recompute', 'submit', 'cancel']);
    expect(approvalCommandsOf('draft', writer, open, 'approved')).toEqual(['submit', 'cancel']);
    expect(approvalCommandsOf('draft', approver, open)).toEqual([]);
  });

  it('in review: recompute for writers, approve and reject for approvers', () => {
    expect(approvalCommandsOf('in_review', writer, open)).toEqual(['recompute']);
    expect(approvalCommandsOf('in_review', approver, open)).toEqual(['approve', 'reject']);
    expect(approvalCommandsOf('in_review', both, open)).toEqual(['recompute', 'approve', 'reject']);
  });

  it('approved: reopen for approvers while the month allows a direct correction; nothing for writers or others', () => {
    expect(approvalCommandsOf('approved', approver, open)).toEqual(['revise']);
    expect(approvalCommandsOf('approved', approver, undefined)).toEqual(['revise']);
    expect(approvalCommandsOf('approved', approver, locked)).toEqual([]);
    expect(approvalCommandsOf('approved', writer, open)).toEqual([]);
    expect(approvalCommandsOf('approved', neither, open)).toEqual([]);
  });
});
