import { describe, expect, it } from 'vitest';
import type { QueueItemView } from '@/api/v2/types/period-sla';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { isStaleSubmission, namesEscalationRole, periodReviewPath, queuePeriodHref, queuePeriodText, queueTaskText, recomputesStale, staleTaskText } from './queue-links';

const row: QueueItemView = {
  periodId: 'per-1', unitId: 'u1', unitName: 'unit200', planId: 'plan-1', localDate: '2026-10-13', shiftName: 'Morning',
  utcStart: '2026-10-13T02:30:00.000Z', utcEnd: '2026-10-13T10:30:00.000Z', workflowState: 'draft', revision: 1,
  task: 'prepare', dueAt: '2026-10-14T11:00:00.000Z', overdue: false, escalationLevel: 0, escalatedTo: null,
  onHold: false, rejections: 0, rejectionEscalated: false,
};

const dateOpts = { timeZone: 'Asia/Tehran', calendar: 'gregorian', digits: 'latin' } as const;
const withYear = withYearOutside(dateOpts, '2026-11-13T07:12:00Z');

describe('queue links (page 36 Ask 2, rulings 7, 8, 9)', () => {
  it('queuePeriodHref (owner 13 Dec 2026, decision 2): every period opens Review & close, /periods/:id/review without a plan', () => {
    for (const workflowState of ['none', 'draft', 'in_review', 'stale'] as const) {
      const period: QueueItemView = { ...row, workflowState };
      expect(queuePeriodHref(period)).toBe('/plans/plan-1/periods/per-1/review');
    }
    expect(queuePeriodHref({ ...row, planId: null })).toBe('/periods/per-1/review');
  });

  it('periodReviewPath: the Review & close page of any period, for the other period lists', () => {
    expect(periodReviewPath({ planId: 'plan-2', periodId: 'per-9' })).toBe('/plans/plan-2/periods/per-9/review');
    expect(periodReviewPath({ planId: null, periodId: 'per-9' })).toBe('/periods/per-9/review');
    expect(periodReviewPath({ periodId: 'per-9' })).toBe('/periods/per-9/review');
  });

  it('queuePeriodText (owner P02 D14): unit · the shared period name; a whole day is its date; the year outside this plant year', () => {
    expect(queuePeriodText(row, dateOpts, withYear)).toBe('unit200 · 13 Oct · Morning shift');
    expect(queuePeriodText({ ...row, shiftName: 'Day' }, dateOpts, withYear)).toBe('unit200 · 13 Oct · Day shift');
    expect(queuePeriodText({ ...row, shiftName: 'A' }, dateOpts, withYear)).toBe('unit200 · 13 Oct · Shift A');
    expect(queuePeriodText({ ...row, unitName: 'HDPE Extruder 1', localDate: '2026-10-29', shiftName: null }, dateOpts, withYear)).toBe('HDPE Extruder 1 · 29 Oct');
    expect(queuePeriodText({ ...row, localDate: '2025-10-13' }, dateOpts, withYear)).toBe('unit200 · 13 Oct 2025 · Morning shift');
    expect(queuePeriodText({ ...row, unitName: null }, dateOpts, withYear)).toBe('Unit · 13 Oct · Morning shift');
  });

  it('staleTaskText (owner P02 D11): a stale submission is "Recompute" for a writer, "Waiting for recompute" for anyone else', () => {
    const stale: QueueItemView = { ...row, workflowState: 'stale', task: 'review' };
    expect(isStaleSubmission(stale)).toBe(true);
    expect(staleTaskText(stale, true)).toBe('Recompute');
    expect(staleTaskText(stale, false)).toBe('Waiting for recompute');
    for (const workflowState of ['none', 'draft', 'in_review']) expect(staleTaskText({ ...row, workflowState }, true)).toBeNull();
  });

  it('owner 13 Dec 2026 (P02 D11 follow-up): the server’s recompute task is the reader’s to recompute, whatever the client roles', () => {
    const recompute: QueueItemView = { ...row, workflowState: 'stale', task: 'recompute' };
    expect(recomputesStale(recompute, false)).toBe(true);
    expect(staleTaskText(recompute, false)).toBe('Recompute');
    expect(recomputesStale({ ...recompute, task: 'review' }, false)).toBe(false);
    expect(recomputesStale({ ...recompute, task: 'review' }, true)).toBe(true);
    expect(queueTaskText(recompute, ['production_engineer'])).toBe('Recompute');
  });

  it('queueTaskText: the work, or the role an escalation reached; a rejection escalation names no level', () => {
    const manager = ['manager_approver'];
    expect(queueTaskText(row, manager)).toBe('Prepare and submit');
    expect(queueTaskText({ ...row, task: 'review' }, manager)).toBe('Review and approve');
    expect(queueTaskText({ ...row, task: 'escalated', escalationLevel: 2, escalatedTo: 'manager_approver' }, manager)).toBe('Escalated to Manager (approver)');
    const rejected: QueueItemView = { ...row, task: 'escalated', rejections: 3, rejectionEscalated: true };
    expect(queueTaskText(rejected, manager)).toBe('Escalated to you');
  });

  it('UI review 36.2: the role is named only for a reader who holds it; a reader reached by an earlier level reads "Escalated to you"', () => {
    const toManager: QueueItemView = { ...row, task: 'escalated', escalationLevel: 2, escalatedTo: 'manager_approver' };
    expect(queueTaskText(toManager, ['production_accountant'])).toBe('Escalated to you');
    expect(namesEscalationRole(toManager, ['production_accountant'])).toBe(false);
    expect(queueTaskText(toManager, ['SuperAdmin'])).toBe('Escalated to Manager (approver)');
    expect(namesEscalationRole(toManager, ['manager_approver'])).toBe(true);
    expect(namesEscalationRole({ ...toManager, task: 'review' }, ['manager_approver'])).toBe(false);
    expect(namesEscalationRole({ ...toManager, escalationLevel: 0, escalatedTo: null }, ['SuperAdmin'])).toBe(false);
  });
});
