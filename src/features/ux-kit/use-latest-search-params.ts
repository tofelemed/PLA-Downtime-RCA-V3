import { useCallback, useEffect } from 'react';
import { createSearchParams, useLocation, useSearchParams, type NavigateOptions, type URLSearchParamsInit } from 'react-router-dom';

/** The next address from the latest one, or a whole new address. */
export type LatestParamsInit = URLSearchParamsInit | ((latest: URLSearchParams) => URLSearchParamsInit);

interface PendingAddress {
  /** the history entry on screen when the address was written */
  basis: string;
  search: string;
}

/** One app router: the address written last, until the router shows it (shared by every control of the page). */
const store: { pending: PendingAddress | null; mounted: number } = { pending: null, mounted: 0 };

/**
 * `useSearchParams` whose writes start from the address written last. react-router changes the location in a
 * transition and hands its functional updater the address of the last render, so a second control used before the new
 * address shows (a unit picked, then a window) rebuilt the address from before and dropped the first change (Event Hub
 * final wave 5). Every writer of a page's address should use this hook, so they see each other's pending writes.
 */
export function useLatestSearchParams() {
  const [params, setParams] = useSearchParams();
  const { key } = useLocation();

  useEffect(() => {
    store.mounted += 1;
    return () => {
      store.mounted -= 1;
      if (store.mounted === 0) store.pending = null;
    };
  }, []);
  useEffect(() => {
    if (store.pending && store.pending.basis !== key) store.pending = null;
  }, [key]);

  const setLatest = useCallback(
    (nextInit: LatestParamsInit, options?: NavigateOptions) => {
      const latest = store.pending?.basis === key ? new URLSearchParams(store.pending.search) : new URLSearchParams(params);
      const next = createSearchParams(typeof nextInit === 'function' ? nextInit(latest) : nextInit);
      store.pending = { basis: key, search: next.toString() };
      setParams(next, options);
    },
    [key, params, setParams],
  );
  return [params, setLatest] as const;
}

const valuesOf = (params: URLSearchParams, name: string) => params.getAll(name).join('\u0000');

/**
 * One control's change laid onto the latest address: only the keys `before` and `after` differ in are taken (set,
 * replaced or removed); every other key keeps the latest address's value.
 */
export function applyParamChange(latest: URLSearchParams, before: URLSearchParams, after: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(latest);
  for (const name of new Set([...before.keys(), ...after.keys()])) {
    if (valuesOf(before, name) === valuesOf(after, name)) continue;
    next.delete(name);
    for (const value of after.getAll(name)) next.append(name, value);
  }
  return next;
}
