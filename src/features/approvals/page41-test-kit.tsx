import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ApprovalChangeField, ApprovalItem } from '@/api/v2/types/approvals';
import { LocationProbe } from '@/features/rca/pages/page18-location-probe';
import { approvalItem } from '@/test/approval-item';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { ApprovalInboxPage } from './approval-inbox-page';

/** The page 41 harness: the rows of `sample.html` (HDPE-TRAIN on Asia/Tehran, "now" 13 Nov 10:42 plant time). */
export const NOW = '2026-11-13T07:12:00.000Z';

const quantity = (label: string, before: string, after: string): ApprovalChangeField => ({ key: label, label, before, after, unit: 't', currency: null, format: 'quantity', group: null, changed: true });
const posting = (n: number, title: string): ApprovalItem =>
  approvalItem({
    id: `post-${n}`, commandId: `post-${n}`, kind: 'finance-posting', kindLabel: 'Restatement posting', title, state: 'awaiting_posting', resource: null, actions: [],
    unitName: 'HDPE Extruder 1', createdAt: '2026-10-18T16:09:00.000000Z', version: 2, supersede: false, requiredRoles: ['finance_approver'],
    reviewHref: `/plans/plan-1/periods/per-${n}/review#restatement`,
  });
const proposal = (n: number, before: string, after: string): ApprovalItem =>
  approvalItem({
    id: `cp-${n}`, commandId: `cp-${n}`, kind: 'change-proposal', kindLabel: 'Period change proposal', title: '2026-10-17 · Shift A', state: 'open', resource: null,
    actions: [], unitName: 'HDPE Extruder 1', createdAt: '2026-10-19T16:28:00.000000Z', version: null, headline: quantity('Attributed', before, after),
    reviewHref: `/plans/plan-1/periods/per-1/history#change-proposal-cp-${n}`,
  });
const duplicate = (n: number, start: string): ApprovalItem =>
  approvalItem({
    id: `sm-${n}`, commandId: `sm-${n}`, kind: 'stop-merge', kindLabel: 'Duplicate stop review', title: 'Main drive and gearbox stop', state: 'suggested', resource: null,
    actions: [], unitName: 'HDPE Extruder 1', createdAt: '2026-10-26T12:03:00.000000Z', version: null, authorId: null, authorName: null,
    headline: { key: 'start', label: 'Start', before: null, after: start, unit: null, currency: null, format: 'instant', group: null, changed: false },
    reviewHref: `/events/ev-${n}?tab=related#stop-merge-sm-${n}`,
  });

export const FLOW_ROUTE = approvalItem({
  id: 'fr-1', commandId: 'fr-1', kind: 'flow-route', kindLabel: 'Plant flow route', title: 'alternate route', state: 'draft', resource: 'flow-routes',
  unitName: 'unit100', createdAt: '2026-11-12T04:24:00.000000Z', reviewHref: '/master-data/plant-flow#flow-route-fr-1', authorId: 'author-2', authorName: 'Charlotte Evans',
  headline: { key: 'yieldFactor', label: 'Yield factor', before: null, after: '0.98000000', unit: null, currency: null, format: 'number', group: null, changed: false },
});
export const OWN_RATE = approvalItem({
  id: 'rate-1', commandId: 'rate-1', kind: 'rate', kindLabel: 'Production rate', title: 'sustained rate', state: 'draft', resource: 'rates', unitName: 'unit100',
  createdAt: '2026-11-12T05:00:00.000000Z', authorId: 'reza', reviewHref: '/planning/profiles/profile-1#rate-rate-1',
  actions: [{ action: 'approve', disabledReason: 'A different approver must decide your own request.' }, { action: 'retire', disabledReason: null }],
});
const review = (id: string, title: string, state: string): ApprovalItem =>
  approvalItem({
    id, commandId: id, kind: 'period-review', kindLabel: 'Period reconciliation', title, state, resource: null, actions: [], unitName: 'HDPE Extruder 1',
    createdAt: '2026-10-30T08:00:00.000000Z', version: 2, reviewHref: `/plans/plan-1/periods/${id}/review#period-review`,
  });

export const ROWS: readonly ApprovalItem[] = [
  posting(1, '2026-10-17 · restatement 2'), posting(2, '2026-10-17 · restatement 3'), posting(3, '2026-10-17 · restatement 4'),
  posting(4, '2026-10-28 · restatement 2'), posting(5, '2026-10-29 · restatement 2'),
  proposal(1, '35.00', '63.00'), proposal(2, '1.00', '16.40'), proposal(3, '15.00', '56.0667'),
  duplicate(1, '2026-10-25T02:42:00Z'), duplicate(2, '2026-10-25T06:00:00Z'),
  FLOW_ROUTE,
  review('rev-1', '2026-10-29 · ', 'in_review'), review('rev-2', '2026-10-30 · Morning', 'stale'),
];

export const LOSS_ACCOUNTING = approvalItem({
  id: 'la-1', commandId: 'la-1', kind: 'loss-accounting', kindLabel: 'Loss accounting', title: 'Loss accounting · version 2', state: 'proposed', resource: 'loss-accounting/versions',
  unitName: null, reviewHref: '/approvals/loss-accounting/la-1', supersede: false, version: null,
  actions: [{ action: 'approve', disabledReason: null }, { action: 'reject', disabledReason: null }],
});

const FLOW_CHANGES = {
  kind: 'flow-route', id: 'fr-1', mode: 'full', beforeLabel: null, afterLabel: 'Pending',
  fields: [{ key: 'yieldFactor', label: 'Yield factor', before: null, after: '0.98000000', unit: null, currency: null, format: 'number', group: null, changed: true }],
};

export interface InboxWorld {
  rows: ApprovalItem[];
  fail?: boolean;
  /** a later inbox read waits for this promise (Refresh) */
  hold?: Promise<Response> | null;
}

const pageOf = (items: readonly ApprovalItem[]) => ({ items, nextCursor: null, asOf: NOW, scope: { tenantId: 'tenant-a' } });

function inboxReply(world: InboxWorld, calls: V2Call[]): Response | Promise<Response> {
  if (world.fail) return jsonResponse(500, errorBody('INTERNAL', 'Failed'));
  const reads = calls.filter((call) => call.url.pathname.endsWith('/approval-inbox')).length;
  if (world.hold && reads > 1) return world.hold;
  return jsonResponse(200, pageOf(world.rows));
}

/** Stubs the inbox, the record reads of the stale guard, the change reads and the decisions. */
export function stubInbox(world: InboxWorld): V2Call[] {
  const calls: V2Call[] = stubV2Fetch((call) => {
    const path = call.url.pathname;
    if (call.method === 'POST') {
      world.rows = world.rows.filter((row) => !path.includes(`/${row.commandId}/`));
      return jsonResponse(200, { state: 'approved' });
    }
    if (path.endsWith('/approval-inbox')) return inboxReply(world, calls) as Response;
    if (path.endsWith('/changes')) return jsonResponse(200, FLOW_CHANGES);
    const row = world.rows.find((entry) => path.endsWith(`/${entry.commandId}`));
    return jsonResponse(200, { state: row?.state ?? 'draft', rowVersion: row?.rowVersion ?? 3, version: 1 });
  });
  return calls;
}

/** The address the app is at (path and search), updated on every navigation. */
export const where = { current: '' };

export function renderInbox(entry = '/approvals') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <ApprovalInboxPage />
        <LocationProbe onChange={(address) => (where.current = address)} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
