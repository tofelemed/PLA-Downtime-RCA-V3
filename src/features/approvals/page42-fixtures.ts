import type { ApprovalChanges, ApprovalItem } from '@/api/v2/types/approvals';
import { approvalItem } from '@/test/approval-item';

/** The page 42 harness: the demo plant's records (plant zone UTC), "now" 13 Nov 07:12. */
export const NOW = '2026-11-13T07:12:00.000Z';
export const AUTHOR = '7a1c3e52-1b7d-4c55-9a3e-2f0c6a9d4b11';
export const ADMIN = '0f9e8d7c-6b5a-4f3e-8d2c-1b0a9f8e7d6c';

export const FLOW_ROUTE = approvalItem({
  id: 'fr-1', commandId: 'fr-1', kind: 'flow-route', kindLabel: 'Plant flow route', title: 'alternate route', state: 'draft', resource: 'flow-routes',
  unitName: 'unit100', createdAt: '2026-11-12T07:54:00.000000Z', reviewHref: '/master-data/plant-flow#flow-route-fr-1', authorId: AUTHOR,
  authorName: 'Charlotte Evans', summary: 'To unit 18d6b8a2-ff3c-4096-98db-e7610211d752 · yield 0.98000000', version: 1,
});
export const RATE = approvalItem({ id: 'rate-2', commandId: 'rate-2', kind: 'rate', kindLabel: 'Production rate', title: 'planning rate', resource: 'rates', reviewHref: '/planning/profiles/profile-1#rate-rate-2' });
export const PLAN = approvalItem({
  id: 'pv-1', kind: 'plan', kindLabel: 'Production plan', title: 'October plan', resource: 'production-plans', commandId: 'plan-1', version: 7, supersede: false,
  actions: [{ action: 'approve', disabledReason: null }, { action: 'return', disabledReason: null }],
});
export const RULE = approvalItem({
  id: 'rule-1', commandId: 'rule-1', kind: 'rule', kindLabel: 'Rule activation', title: 'Long stops need a cause', resource: 'rules', supersede: false,
  summary: 'Stops over 30 minutes need a coded cause', actions: [{ action: 'activate', disabledReason: null }, { action: 'retire', disabledReason: null }],
});
const workflow = (extra: Partial<ApprovalItem>): ApprovalItem =>
  approvalItem({ resource: null, version: null, supersede: false, actions: [], target: { periodId: 'p1', planId: 'plan-1', revision: 2, monthKey: null, eventId: null, profileId: null }, ...extra });
export const PERIOD = workflow({
  id: 'rev-2', kind: 'period-review', kindLabel: 'Period reconciliation', title: '2026-10-29 · ', state: 'stale', version: 2,
  summary: 'Revision 2 · inputs changed after submission (loss_event_changed)', reviewHref: '/plans/plan-1/periods/p1/review#period-review',
});
export const PROPOSAL = workflow({ id: 'cp-1', kind: 'change-proposal', kindLabel: 'Period change proposal', title: 'Approved-period change', state: 'open', summary: 'manual_correction', reviewHref: '/plans/plan-1/periods/p1/history#change-proposal-cp-1' });
export const STOP_MERGE = workflow({
  id: 'sm-1', kind: 'stop-merge', kindLabel: 'Duplicate stop review', title: 'Suggested duplicate stop', state: 'suggested', summary: 'same_source', authorId: null, authorName: null,
  requiredRoles: ['event_writer'], reviewHref: '/events/ev-1?tab=related#stop-merge-sm-1', target: { periodId: null, planId: null, revision: null, monthKey: null, eventId: 'ev-1', profileId: null },
});
export const MONTH_LOCK = workflow({ id: 'mc-1', kind: 'month-lock', kindLabel: 'Month lock', title: '2026-10 lock', state: 'finance_signed_off', reviewHref: '/month-close?month=2026-10#close-step-lock', requiredRoles: ['finance_approver'] });
export const LOSS_ACCOUNTING = approvalItem({
  id: 'la-1', commandId: 'la-1', kind: 'loss-accounting', kindLabel: 'Loss accounting', title: 'Loss accounting', state: 'proposed', resource: 'loss-accounting/versions',
  unitName: null, reviewHref: '/approvals/loss-accounting/la-1', supersede: false, version: null,
  actions: [{ action: 'approve', disabledReason: null }, { action: 'reject', disabledReason: null }],
});

const field = (key: string, label: string, [before, after]: [string | null, string | null], extra: Partial<ApprovalChanges['fields'][number]> = {}) =>
  ({ key, label, before, after, unit: null, currency: null, format: 'text' as const, group: null, changed: before !== after, ...extra });
export const FULL: ApprovalChanges = {
  kind: 'flow-route', id: 'fr-1', mode: 'full', beforeLabel: null, afterLabel: 'Pending',
  fields: [
    field('yieldFactor', 'Yield factor', [null, '0.98000000'], { format: 'number' }),
    field('routeRole', 'Route role', [null, 'alternate']),
    field('toUnitId', 'To unit', [null, 'unit200']),
    field('notes', 'Notes', [null, null]),
    field('effectiveFrom', 'Effective from', [null, '2026-11-26T02:30:00Z'], { format: 'instant' }),
  ],
};
export const DIFF: ApprovalChanges = {
  kind: 'rate', id: 'rate-2', mode: 'diff', beforeLabel: 'Approved version', afterLabel: 'Pending',
  fields: [field('rate', 'Rate', ['28', '29'], { unit: 't/h', format: 'quantity' }), field('rateKind', 'Rate kind', ['planning', 'planning'], { changed: false }), field('notes', 'Notes', [null, 'Trial run'], { changed: true })],
};
