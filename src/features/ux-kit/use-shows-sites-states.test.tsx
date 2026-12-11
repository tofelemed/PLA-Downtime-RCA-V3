import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { resetSessionBootstrap } from '@/api/v2/queries/session-bootstrap';
import { errorBody, jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

const { useShowsSites, useSitesStatus } = await import('./use-shows-sites');

const TWO = [{ id: 's1', isDefault: true }, { id: 's2', isDefault: false }];

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
  return renderHook(() => ({ shows: useShowsSites(), status: useSitesStatus() }), { wrapper }).result;
}

// the real sites query: what the hook says while the request runs, and after it failed
describe('the Site level while the sites are unknown', () => {
  let reply: () => Response;
  beforeEach(() => {
    resetSessionBootstrap();
    stubV2Fetch((call) => (call.url.pathname === '/api/v2/sites' ? reply() : undefined));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('hidden and loading until the two sites arrive, then shown', async () => {
    reply = () => jsonResponse(200, listPage(TWO));
    const result = show();
    expect(result.current).toMatchObject({ shows: false, status: { isLoading: true, isError: false } });
    await waitFor(() => expect(result.current).toMatchObject({ shows: true, status: { isLoading: false, isError: false } }));
  });

  it('hidden with an error after the request failed; Retry loads them', async () => {
    reply = () => jsonResponse(403, errorBody('FORBIDDEN', 'no'));
    const result = show();
    await waitFor(() => expect(result.current.status.isError).toBe(true));
    expect(result.current.shows).toBe(false);
    reply = () => jsonResponse(200, listPage(TWO));
    act(() => result.current.status.onRetry());
    await waitFor(() => expect(result.current).toMatchObject({ shows: true, status: { isError: false } }));
  });
});
