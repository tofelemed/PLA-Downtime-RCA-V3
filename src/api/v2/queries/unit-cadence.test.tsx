import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { V2RequestOptions } from '../client';
import { useDecideCadence, useRequestCadence, useUnitPeriodGrains } from './unit-cadence';

const auth = vi.hoisted(() => ({ session: { user: { id: 'u1' }, tenant: { id: 'tenant-a' } } }));
const requests = vi.hoisted(() => ({ calls: [] as Array<Record<string, unknown>> }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null, loading: false }) }));
vi.mock('../client', () => ({
  v2Request: vi.fn(async (request: V2RequestOptions) => {
    requests.calls.push({ method: request.method, path: request.path, query: request.query, body: request.body });
    return { status: 200, data: { items: [], nextCursor: null } };
  }),
}));

describe('unit cadence queries (P4 4.2a)', () => {
  let client: QueryClient;
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    requests.calls = [];
  });

  it('lists a unit’s rows keyed by tenant and unit; no unit, no read', async () => {
    renderHook(() => useUnitPeriodGrains('u-1'), { wrapper });
    renderHook(() => useUnitPeriodGrains(null), { wrapper });
    await waitFor(() => expect(requests.calls.length).toBe(1));
    expect(requests.calls[0]).toMatchObject({ method: 'GET', path: '/unit-period-grains', query: { unitId: 'u-1', limit: 100 } });
    expect(client.getQueryCache().getAll()[0].queryKey.slice(0, 4)).toEqual(['v2', 'tenant-a', 'unit-period-grains', 'list']);
  });

  it('posts the request body as given', async () => {
    const request = renderHook(() => useRequestCadence(), { wrapper });
    const body = { unitId: 'u-1', fromDate: '2026-11-04', grain: 'day' as const, reason: 'Weigher faulty', untilDate: '2026-11-05' };
    await request.result.current.submit(body);
    expect(requests.calls[0]).toMatchObject({ method: 'POST', path: '/unit-period-grains', body });
  });

  it('decides by request id: approve with an optional reason, reject with its reason', async () => {
    const decide = renderHook(() => useDecideCadence(), { wrapper });
    await decide.result.current.submit({ requestId: 'r-1', action: 'approve' });
    await decide.result.current.submit({ requestId: 'r-1', action: 'reject', reason: ' not needed ' });
    expect(requests.calls).toEqual([
      { method: 'POST', path: '/unit-period-grains/requests/r-1/approve', query: undefined, body: {} },
      { method: 'POST', path: '/unit-period-grains/requests/r-1/reject', query: undefined, body: { reason: 'not needed' } },
    ]);
  });
});
