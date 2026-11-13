import { useCallback, useRef } from 'react';
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import type { ListResponse } from '../types/envelopes';
import { flattenPages } from './use-v2-list';

type PagedQuery<TItem> = Pick<UseInfiniteQueryResult<InfiniteData<ListResponse<TItem>, string | null>, Error>, 'data' | 'hasNextPage' | 'fetchNextPage'>;

/**
 * Fetches the pages after the loaded ones, one at a time, without cancelling a fetch in flight. It stops on the last
 * page, on a failed page, or when a fetch adds no page, so it always ends.
 */
async function fetchRemainingPages<TItem>(query: PagedQuery<TItem>): Promise<ReadonlyArray<ListResponse<TItem>>> {
  let pages = query.data?.pages ?? [];
  let more = query.hasNextPage;
  while (more) {
    const result = await query.fetchNextPage({ cancelRefetch: false });
    const next = result.data?.pages ?? pages;
    if (result.isError || next.length <= pages.length) break;
    pages = next;
    more = result.hasNextPage;
  }
  return pages;
}

/**
 * `loadAll` for a keyset-paged list: fetches every remaining page and resolves with all items in server order.
 * Overlapping calls (a list opened by focus and pointer at once) share one run: two runs would cancel each other's
 * fetch, and each cancelled call resolves at once with more pages still to come, which starves the page.
 */
export function useLoadAllPages<TItem>(query: PagedQuery<TItem>): () => Promise<TItem[]> {
  const { data, hasNextPage, fetchNextPage } = query;
  const running = useRef<Promise<TItem[]> | null>(null);
  return useCallback(() => {
    running.current ??= fetchRemainingPages({ data, hasNextPage, fetchNextPage })
      .then((pages) => flattenPages(pages))
      .finally(() => {
        running.current = null;
      });
    return running.current;
  }, [data, hasNextPage, fetchNextPage]);
}
