import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useInfiniteQuery, type InfiniteData } from '@tanstack/react-query';
import type { ListResponse } from '../types/envelopes';
import { useLoadAllPages } from './use-load-all-pages';

const page = (items: number[], nextCursor: string | null): ListResponse<number> => ({ items, nextCursor, asOf: 'now', scope: { tenantId: 'plant-a' } });
const PAGES: Record<string, ListResponse<number>> = { first: page([1, 2], 'second'), second: page([3, 4], 'third'), third: page([5], null) };

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function useThreePages(queryFn: (cursor: string | null) => Promise<ListResponse<number>>) {
  const query = useInfiniteQuery<ListResponse<number>, Error, InfiniteData<ListResponse<number>, string | null>, string[], string | null>({
    queryKey: ['three-pages'],
    initialPageParam: null,
    queryFn: ({ pageParam }) => queryFn(pageParam),
    getNextPageParam: (last) => last.nextCursor ?? null,
  });
  return { query, loadAll: useLoadAllPages(query) };
}

const slowly = (cursor: string | null) => new Promise<ListResponse<number>>((resolve) => setTimeout(() => resolve(PAGES[cursor ?? 'first']), 5));

describe('useLoadAllPages', () => {
  it('overlapping calls (list focus and pointer down together) fetch each page once and finish with every item', async () => {
    const queryFn = vi.fn(slowly);
    const { result } = renderHook(() => useThreePages(queryFn), { wrapper });
    await waitFor(() => expect(result.current.query.data?.pages).toHaveLength(1));
    let items: number[][] = [];
    await act(async () => {
      items = await Promise.all([result.current.loadAll(), result.current.loadAll()]);
    });
    expect(items).toEqual([[1, 2, 3, 4, 5], [1, 2, 3, 4, 5]]);
    expect(queryFn.mock.calls.map(([cursor]) => cursor)).toEqual([null, 'second', 'third']);
  });

  it('a call after everything is loaded fetches nothing and resolves with the loaded items', async () => {
    const queryFn = vi.fn(slowly);
    const { result } = renderHook(() => useThreePages(queryFn), { wrapper });
    await waitFor(() => expect(result.current.query.data?.pages).toHaveLength(1));
    await act(async () => {
      await result.current.loadAll();
    });
    await waitFor(() => expect(result.current.query.hasNextPage).toBe(false));
    let again: number[] = [];
    await act(async () => {
      again = await result.current.loadAll();
    });
    expect(again).toEqual([1, 2, 3, 4, 5]);
    expect(queryFn).toHaveBeenCalledTimes(3);
  });

  it('stops on a failed page and keeps what was loaded', async () => {
    const queryFn = vi.fn((cursor: string | null) => (cursor === 'second' ? Promise.reject(new Error('refused')) : slowly(cursor)));
    const { result } = renderHook(() => useThreePages(queryFn), { wrapper });
    await waitFor(() => expect(result.current.query.data?.pages).toHaveLength(1));
    let items: number[] = [];
    await act(async () => {
      items = await result.current.loadAll();
    });
    expect(items).toEqual([1, 2]);
    expect(queryFn).toHaveBeenCalledTimes(2);
  });
});
