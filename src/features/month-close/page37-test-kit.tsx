import { vi } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import type { ReconciliationExceptionView } from '@/api/v2/types/reconciliation-exceptions';
import { MonthClosePage } from './month-close-page';
import { LocationProbe } from './page37-location-probe';

/** Isolated component-test plumbing for page 37; never sent to a running backend. */
export interface Call { path: string; method: string }

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
export function viewport(width: number) {
  return (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
}

export const UNITS = [{ id: 'u1', code: 'EX1', name: 'Extruder 1', siteId: null }, { id: 'u2', code: 'BM1', name: 'Blow moulding', siteId: null }];

/** Answers the month view (with the asked month's key), the units and the exceptions; records every call. */
export function stubMonthClose(view: () => MonthCloseView, calls: Call[], exceptions: () => ReconciliationExceptionView[] = () => []) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const path = new URL(url).pathname;
    const method = init.method ?? 'GET';
    calls.push({ path, method });
    if (path.endsWith('/units')) return json({ items: UNITS, nextCursor: null });
    if (path.endsWith('/reconciliation/exceptions')) return json({ items: exceptions(), nextCursor: null, asOf: '2026-10-25T08:00:00Z', scope: { tenantId: 'tenant-a' } });
    const month = path.split('/').at(-1) ?? 'current';
    return json(method === 'GET' && month !== 'current' ? { ...view(), monthKey: month } : view());
  }));
  return configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
}

export function renderClose(search = '?month=1405-07') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/month-close${search}`]}>
        <MonthClosePage />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
