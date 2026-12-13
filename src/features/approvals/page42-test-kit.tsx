import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ApprovalChanges, ApprovalItem } from '@/api/v2/types/approvals';
import { Toaster } from '@/components/ui/toaster';
import { LocationProbe } from '@/features/rca/pages/page18-location-probe';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { ApprovalDetailPage } from './approval-detail-page';
import { DIFF, FULL } from './page42-fixtures';

export interface DetailWorld {
  item: ApprovalItem | null;
  /** the record read of the stale guard */
  record?: Record<string, unknown>;
  /** What changes as the server answers it (default: the rate's diff, else the flow route's full content) */
  changes?: ApprovalChanges;
}

function reply(world: DetailWorld, call: V2Call): Response | undefined {
  const path = call.url.pathname;
  if (call.method === 'POST') return jsonResponse(200, { state: 'approved' });
  if (path.endsWith('/changes')) return jsonResponse(200, world.changes ?? (world.item?.kind === 'rate' ? DIFF : FULL));
  if (path.includes('/approval-inbox/')) return world.item ? jsonResponse(200, world.item) : jsonResponse(404, errorBody('NOT_FOUND', 'This record is not pending your approval'));
  if (path.endsWith('/approval-inbox')) return undefined;
  // a period review's period (P02: its Approve / Reject in the header read it): not part of these records
  if (path.endsWith('/reconciliation')) return jsonResponse(404, errorBody('NOT_FOUND', 'No reconciliation for this period'));
  return jsonResponse(200, world.record ?? { rowVersion: 3, version: { rowVersion: 3 } });
}

export function stubDetail(world: DetailWorld): V2Call[] {
  return stubV2Fetch((call) => reply(world, call));
}

/** The address the app is at (path and search), updated on every navigation. */
export const where = { current: '' };

/** The page 42 harness: the approval page at an address, over a stubbed record, its changes and its decisions. */
export function renderDetail(entry: string, client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/approvals" element={<p>Inbox page</p>} />
          <Route path="/my-queue" element={<p>Inbox page</p>} />
          <Route path="/approvals/:kind/:id" element={<ApprovalDetailPage />} />
        </Routes>
        <LocationProbe onChange={(address) => (where.current = address)} />
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

export const addressOf = (item: ApprovalItem, back?: string) => `/approvals/${item.kind}/${item.id}${back ? `?back=${encodeURIComponent(back)}` : ''}`;
