import { describe, expect, it } from 'vitest';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { dueFactsOf } from './due-facts';
import { dueStageWord } from './sla-labels';

type Sla = NonNullable<PeriodSummaryView['sla']>;

const SLA: Sla = {
  stage: 'preparation', submitDueAt: '2026-11-02T11:00:00.000Z', approveDueAt: '2026-11-02T23:00:00.000Z', dueAt: '2026-11-02T11:00:00.000Z', overdue: false, ageSeconds: 0, pausedSeconds: 0,
  onHold: false, escalationLevel: 0, escalatedTo: null, rejections: 0, rejectionEscalated: false, dayEnd: '2026-11-02T02:30:00.000Z', policyVersion: 1,
};
const OPTS = { timeZone: 'Asia/Tehran', calendar: 'gregorian' as const, digits: 'latin' as const };

/** UI review 9.2 and 9.10: the Due cell says each fact once, at most two lines, and "—" when it has nothing to say. */
describe('Due cell facts', () => {
  it('drops the stage word the Workflow badge already says', () => {
    expect(dueStageWord({ stage: 'preparation', onHold: false }, 'draft')).toBeNull();
    expect(dueStageWord({ stage: 'review', onHold: false }, 'in_review')).toBeNull();
    expect(dueStageWord({ stage: 'review', onHold: false }, 'stale')).toBeNull();
    expect(dueStageWord({ stage: 'done', onHold: false }, 'approved')).toBeNull();
  });

  it('keeps it where it adds a fact: not calculated, the production day not ended, a stage the badge does not say', () => {
    expect(dueStageWord({ stage: 'preparation', onHold: false }, 'none')).toBe('To submit');
    expect(dueStageWord({ stage: 'not_due', onHold: false }, 'none')).toBe('Production day not ended');
    expect(dueStageWord({ stage: 'preparation', onHold: false }, 'stale')).toBe('To submit');
  });

  it('leaves the word out while waiting for data and once done', () => {
    expect(dueStageWord({ stage: 'waiting_for_data', onHold: true }, 'none')).toBeNull();
    expect(dueStageWord({ stage: 'done', onHold: false }, 'none')).toBeNull();
  });

  it('gives the due time on the plant clock and whether a second line of badges follows', () => {
    const facts = dueFactsOf({ sla: { ...SLA, overdue: true, escalationLevel: 1, escalatedTo: 'manager_approver' }, workflowState: 'draft' }, OPTS, false);
    expect(facts).toMatchObject({ word: null, due: '2 Nov 14:30', laterBadges: true });
    expect(dueFactsOf({ sla: SLA, workflowState: 'draft' }, OPTS, false)).toMatchObject({ laterBadges: false });
  });

  it('is null with nothing to say: no SLA, or an approved period without a badge', () => {
    expect(dueFactsOf({ sla: null, workflowState: 'none' }, OPTS, false)).toBeNull();
    expect(dueFactsOf({ sla: { ...SLA, stage: 'done', dueAt: null }, workflowState: 'approved' }, OPTS, false)).toBeNull();
    expect(dueFactsOf({ sla: { ...SLA, stage: 'done', dueAt: null, rejectionEscalated: true }, workflowState: 'approved' }, OPTS, false)).not.toBeNull();
  });
});
