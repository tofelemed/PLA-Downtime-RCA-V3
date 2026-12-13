import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { QueueItemView } from '@/api/v2/types/period-sla';
import { LocationProbe } from '@/features/rca/pages/page18-location-probe';
import { ACTIONS, USERS } from '@/features/rca/pages/page18-test-fixtures';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { MyQueuePage } from './my-queue-page';

/**
 * The page 36 harness: the queue rows of `sample.html` (plant zone Asia/Tehran, "today" 13 Nov), page 18's actions and
 * one task. Mock the auth and plant contexts and the plant zone in the test file.
 */
export const NOW = '2026-11-13T07:12:00.000Z';

const baseRow: QueueItemView = {
  periodId: 'per-0', unitId: 'u2', unitName: 'unit200', planId: 'plan-1', localDate: '2026-10-13', shiftName: 'Morning',
  utcStart: '2026-10-13T02:30:00.000Z', utcEnd: '2026-10-13T10:30:00.000Z', workflowState: 'draft', revision: 1,
  task: 'prepare', dueAt: '2026-10-14T11:00:00.000Z', overdue: false, escalationLevel: 0, escalatedTo: null,
  onHold: false, rejections: 0, rejectionEscalated: false,
};

const row = (fields: Partial<QueueItemView>): QueueItemView => ({ ...baseRow, ...fields });
const escalated = { task: 'escalated', overdue: true, escalationLevel: 2, escalatedTo: 'manager_approver' } as const;

export const QUEUE: readonly QueueItemView[] = [
  row({ periodId: 'per-1', ...escalated }),
  row({ periodId: 'per-2', ...escalated, shiftName: 'Night', workflowState: 'in_review' }),
  row({
    periodId: 'per-3', unitName: 'unit100', localDate: '2026-10-14', shiftName: 'Afternoon', workflowState: 'in_review', task: 'review',
    dueAt: '2026-10-15T11:00:00.000Z', overdue: true, escalationLevel: 1, escalatedTo: 'production_accountant',
  }),
  row({ periodId: 'per-4', unitName: 'unit100', localDate: '2026-11-12', shiftName: 'Night', dueAt: '2026-11-13T14:30:00.000Z' }),
  row({
    periodId: 'per-5', localDate: '2026-11-12', workflowState: 'in_review', task: 'review', dueAt: '2026-11-13T17:00:00.000Z',
    rejections: 3, rejectionEscalated: true,
  }),
  row({ periodId: 'per-6', unitName: 'unit100', localDate: '2026-11-12', shiftName: 'Afternoon', dueAt: '2026-11-14T14:30:00.000Z', onHold: true }),
  row({ periodId: 'per-7', localDate: '2026-11-13', workflowState: 'none', planId: null, dueAt: '2026-11-14T14:30:00.000Z' }),
];

export const TASK = {
  id: 'task-1', title: 'Replace seal', description: null, assigneeId: 'user-1', assigneeName: 'Test user', assignedById: 'user-2', assignedByName: null,
  priority: 'High', status: 'Open', dueDate: '2026-11-20', completedAt: null, overdue: false, linkType: null, linkId: null,
  createdAt: '2026-10-01T00:00:00.000Z', updatedAt: '2026-10-01T00:00:00.000Z',
};

export interface MyWorkWorld {
  /** the caller's decidable approvals count (header badge read); default 0 */
  approvalCount?: number;
  queue?: readonly QueueItemView[];
  failQueue?: boolean;
  /** the queue has a next page */
  queueNext?: boolean;
  actions?: readonly unknown[];
  tasks?: readonly unknown[];
  /** the To approve list (owner 13 Dec 2026) */
  approvals?: readonly unknown[];
}

const pageOf = (items: readonly unknown[], nextCursor: string | null = null) => ({ items, nextCursor, asOf: NOW, scope: { tenantId: 'tenant-a' } });

function queueReply(world: MyWorkWorld): Response {
  return world.failQueue ? jsonResponse(500, errorBody('INTERNAL', 'Failed')) : jsonResponse(200, pageOf(world.queue ?? QUEUE, world.queueNext ? 'next' : null));
}

/** To approve's reads: the decidable count (header badge) and the list. */
function approvalsReply(path: string, world: MyWorkWorld) {
  if (path.endsWith('/count')) return jsonResponse(200, { count: world.approvalCount ?? 0 });
  return jsonResponse(200, pageOf(world.approvals ?? []));
}

export function stubMyWork(world: MyWorkWorld = {}): V2Call[] {
  return stubV2Fetch((call) => {
    const path = call.url.pathname;
    if (path.endsWith('/reconciliation-queue')) return queueReply(world);
    if (path.endsWith('/rca-actions')) return jsonResponse(200, pageOf(world.actions ?? ACTIONS));
    if (path.endsWith('/tasks')) return jsonResponse(200, pageOf(world.tasks ?? [TASK]));
    if (path.includes('/approval-inbox')) return approvalsReply(path, world);
    if (path.endsWith('/users/directory')) return jsonResponse(200, USERS);
    return undefined;
  });
}

/** The address the app is at (path and search), updated on every navigation. */
export const where = { current: '' };

export function renderMyWork(entry = '/my-queue') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <LocationProbe onChange={(address) => (where.current = address)} />
        <MyQueuePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The table row of a queue period (wide or stacked). */
export function queueRowOf(periodId: string): HTMLElement {
  const cell = document.querySelector(`[data-testid="queue-row"][data-period-id="${periodId}"]`);
  const tr = cell?.closest('tr');
  if (!tr) throw new Error(`no queue row ${periodId}`);
  return tr as HTMLElement;
}
