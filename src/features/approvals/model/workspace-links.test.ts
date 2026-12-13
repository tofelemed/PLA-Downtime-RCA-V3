import { describe, expect, it } from 'vitest';
import { APPROVAL_KINDS } from '../approval-kinds';
import { WORKSPACE_LABELS, workspaceLinkOf } from './workspace-links';

const OPEN = { canOpenUnits: true };

describe('workspaceLinkOf (page 41 ruling 11)', () => {
  it('names the record’s own page for each of the 33 workflows but source priority (USD only: no exchange rates; plant total setting, P5 I7; no source status rules, P8 8.1b)', () => {
    expect(APPROVAL_KINDS).toHaveLength(33);
    expect(APPROVAL_KINDS.map(([kind]) => kind)).not.toContain('fx-rate');
    for (const [kind] of APPROVAL_KINDS.filter(([k]) => k !== 'source-authority')) {
      expect(WORKSPACE_LABELS[kind], kind).toBeTruthy();
      const link = workspaceLinkOf({ kind, reviewHref: `/somewhere/${kind}#anchor` }, OPEN);
      expect(link).toEqual({ label: WORKSPACE_LABELS[kind], href: `/somewhere/${kind}#anchor` });
    }
  });

  it('passes the server’s address through, anchor included', () => {
    expect(workspaceLinkOf({ kind: 'period-review', reviewHref: '/plans/p/periods/x/review#period-review' }, OPEN)).toEqual({
      label: 'Period accounting',
      href: '/plans/p/periods/x/review#period-review',
    });
  });

  it('has no link when the server’s link is the approval page itself', () => {
    expect(workspaceLinkOf({ kind: 'loss-accounting', reviewHref: '/approvals/loss-accounting/x' }, OPEN)).toBeNull();
    // page 62 Ask 62.2 (owner D24): the server now links the Loss accounting card of Plant settings
    expect(workspaceLinkOf({ kind: 'loss-accounting', reviewHref: '/admin?tab=settings#loss-accounting' }, OPEN)).toEqual({ label: 'Loss accounting rules', href: '/admin?tab=settings#loss-accounting' });
  });

  it('has no link for a source priority version: its page was removed (owner 12 Dec 2026)', () => {
    expect(workspaceLinkOf({ kind: 'source-authority', reviewHref: '/connectivity/source-authority?unitId=u1#version-v1' }, OPEN)).toBeNull();
  });

  it('names My work for a period without its plan', () => {
    expect(workspaceLinkOf({ kind: 'change-proposal', reviewHref: '/my-queue' }, OPEN)).toEqual({ label: 'My work', href: '/my-queue' });
  });

  it('names the unit in plain text when the reader may not open the Production unit page (P5 follow-up)', () => {
    const unitTotal = { kind: 'unit-plant-total', reviewHref: '/master-data/units/unit-1', unitName: 'EX-01' };
    expect(workspaceLinkOf(unitTotal, { canOpenUnits: false })).toEqual({ label: 'EX-01', href: null });
    expect(workspaceLinkOf(unitTotal, OPEN)).toEqual({ label: 'Unit', href: '/master-data/units/unit-1' });
    expect(workspaceLinkOf({ kind: 'profile', reviewHref: '/planning/profiles/p-1' }, { canOpenUnits: false })).toEqual({ label: 'Profile', href: '/planning/profiles/p-1' });
  });
});
