import { describe, expect, it } from 'vitest';
import { APPROVAL_KINDS } from '../approval-kinds';
import { WORKSPACE_LABELS, workspaceLinkOf } from './workspace-links';

describe('workspaceLinkOf (page 41 ruling 11)', () => {
  it('names the record’s own page for each of the 33 workflows (USD only: no exchange rates; plant total setting, P5 I7; no source status rules, P8 8.1b)', () => {
    expect(APPROVAL_KINDS).toHaveLength(33);
    expect(APPROVAL_KINDS.map(([kind]) => kind)).not.toContain('fx-rate');
    for (const [kind] of APPROVAL_KINDS) {
      expect(WORKSPACE_LABELS[kind], kind).toBeTruthy();
      const link = workspaceLinkOf({ kind, reviewHref: `/somewhere/${kind}#anchor` });
      expect(link).toEqual({ label: WORKSPACE_LABELS[kind], href: `/somewhere/${kind}#anchor` });
    }
  });

  it('passes the server’s address through, anchor included', () => {
    expect(workspaceLinkOf({ kind: 'period-review', reviewHref: '/plans/p/periods/x/review#period-review' })).toEqual({
      label: 'Review & close',
      href: '/plans/p/periods/x/review#period-review',
    });
  });

  it('has no link when the server’s link is the approval page itself', () => {
    expect(workspaceLinkOf({ kind: 'loss-accounting', reviewHref: '/approvals/loss-accounting/x' })).toBeNull();
    // page 62 Ask 62.2 (owner D24): the server now links the Loss accounting card of Plant settings
    expect(workspaceLinkOf({ kind: 'loss-accounting', reviewHref: '/admin?tab=settings#loss-accounting' })).toEqual({ label: 'Plant settings', href: '/admin?tab=settings#loss-accounting' });
  });

  it('names My work for a period without its plan', () => {
    expect(workspaceLinkOf({ kind: 'change-proposal', reviewHref: '/my-queue' })).toEqual({ label: 'My work', href: '/my-queue' });
  });
});
