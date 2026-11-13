import { describe, expect, it } from 'vitest';
import type { QueueItemView } from '@/api/v2/types/period-sla';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { queuePeriodHref, queuePeriodText, queueTaskText } from './queue-links';

const row: QueueItemView = {
  periodId: 'per-1', unitId: 'u1', unitName: 'unit200', planId: 'plan-1', localDate: '2026-10-13', shiftName: 'Morning',
  utcStart: '2026-10-13T02:30:00.000Z', utcEnd: '2026-10-13T10:30:00.000Z', workflowState: 'draft', revision: 1,
  task: 'prepare', dueAt: '2026-10-14T11:00:00.000Z', overdue: false, escalationLevel: 0, escalatedTo: null,
  onHold: false, rejections: 0, rejectionEscalated: false,
};

const dateOpts = { timeZone: 'Asia/Tehran', calendar: 'gregorian', digits: 'latin' } as const;
const withYear = withYearOutside(dateOpts, '2026-11-13T07:12:00Z');

describe('queue links (page 36 Ask 2, rulings 7, 8, 9)', () => {
  it('queuePeriodHref: a submitted period opens Review & close, the others Reconciliation, none without a plan', () => {
    expect(queuePeriodHref({ ...row, workflowState: 'none' })).toBe('/plans/plan-1/periods/per-1');
    expect(queuePeriodHref({ ...row, workflowState: 'draft' })).toBe('/plans/plan-1/periods/per-1');
    expect(queuePeriodHref({ ...row, workflowState: 'in_review' })).toBe('/plans/plan-1/periods/per-1/review');
    expect(queuePeriodHref({ ...row, workflowState: 'stale' })).toBe('/plans/plan-1/periods/per-1/review');
    expect(queuePeriodHref({ ...row, planId: null })).toBeNull();
  });

  it('queuePeriodText: unit · short plant day · shift; no shift on a day period; the year outside this plant year', () => {
    expect(queuePeriodText(row, dateOpts, withYear)).toBe('unit200 · 13 Oct · Morning');
    expect(queuePeriodText({ ...row, unitName: 'HDPE Extruder 1', localDate: '2026-10-29', shiftName: null }, dateOpts, withYear)).toBe('HDPE Extruder 1 · 29 Oct');
    expect(queuePeriodText({ ...row, localDate: '2025-10-13' }, dateOpts, withYear)).toBe('unit200 · 13 Oct 2025 · Morning');
    expect(queuePeriodText({ ...row, unitName: null }, dateOpts, withYear)).toBe('Unit · 13 Oct · Morning');
  });

  it('queueTaskText: the work, or the role an escalation reached; a rejection escalation names no level', () => {
    expect(queueTaskText(row)).toBe('Prepare and submit');
    expect(queueTaskText({ ...row, task: 'review' })).toBe('Review and approve');
    expect(queueTaskText({ ...row, task: 'escalated', escalationLevel: 2, escalatedTo: 'manager_approver' })).toBe('Escalated to Manager (approver)');
    const rejected: QueueItemView = { ...row, task: 'escalated', rejections: 3, rejectionEscalated: true };
    expect(queueTaskText(rejected)).toBe('Escalated to you');
  });
});
