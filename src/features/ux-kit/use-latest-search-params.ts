import { useCallback, useContext } from 'react';
// UNSAFE_NavigationContext + navigator.location checked against react-router 7.18.4; guarded by use-latest-search-params.test.tsx ("Back pressed before a push shows")
import {
  createSearchParams,
  UNSAFE_NavigationContext,
  useLocation,
  useSearchParams,
  type NavigateOptions,
  type URLSearchParamsInit,
} from 'react-router-dom';

/** The next address from the latest one, or a whole new address. */
export type LatestParamsInit = URLSearchParamsInit | ((latest: URLSearchParams) => URLSearchParamsInit);

/** A filter setter's argument: the whole next state, or a change of the latest state (resets then see the latest). */
export type FilterUpdate<S> = S | ((current: S) => S);

/** The path and query of an address. */
export interface AddressParts {
  pathname: string;
  search: string;
}

/**
 * The address the router's history holds now. BrowserRouter and MemoryRouter navigate on a history object whose
 * `location` changes at once, on a push and on Back, while the rendered location follows in a transition. A router
 * without one reads null.
 */
function historyAddressOf(navigator: unknown): AddressParts | null {
  if (typeof navigator !== 'object' || navigator === null || !('location' in navigator)) return null;
  const { location } = navigator;
  if (typeof location !== 'object' || location === null || !('pathname' in location) || !('search' in location)) return null;
  const { pathname, search } = location;
  return typeof pathname === 'string' && typeof search === 'string' ? { pathname, search } : null;
}

/**
 * The address as it is now, not as last rendered: what a write or a link must start from (filter race). Falls back to
 * the rendered location when the history cannot be read.
 */
export function useLatestLocation(): () => AddressParts {
  const { navigator } = useContext(UNSAFE_NavigationContext);
  const { pathname, search } = useLocation();
  return useCallback(() => historyAddressOf(navigator) ?? { pathname, search }, [navigator, pathname, search]);
}

/**
 * `useSearchParams` whose writes start from the address the history holds now. react-router changes the location in a
 * transition and hands its functional updater the address of the last render, so a second control used before the new
 * address shows (a unit picked, then a window) rebuilt the address from before and dropped the first change (Event Hub
 * final wave 5). Reading the history itself also follows Back pressed before a write shows. Every writer of a page's
 * address should use this hook.
 */
export function useLatestSearchParams() {
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const latestLocation = useLatestLocation();

  const setLatest = useCallback(
    (nextInit: LatestParamsInit, options?: NavigateOptions) => {
      const shown = latestLocation();
      const latest = new URLSearchParams(shown.pathname === pathname ? shown.search : params);
      setParams(createSearchParams(typeof nextInit === 'function' ? nextInit(latest) : nextInit), options);
    },
    [latestLocation, pathname, params, setParams],
  );
  return [params, setLatest] as const;
}

const valuesOf = (params: URLSearchParams, name: string) => params.getAll(name).join('\u0000');

/**
 * One control's change laid onto the latest address: only the keys `before` and `after` differ in are taken (set,
 * replaced or removed); every other key keeps the latest address's value. Build `before` from the latest address
 * itself (`parse(latest)`), so a reset the change makes is not skipped when an earlier write is still on its way.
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

const isUpdater = <S,>(next: FilterUpdate<S>): next is (current: S) => S => typeof next === 'function';

/**
 * A filter state's change laid onto the latest address: the state is read from that address (`read`), the change is
 * applied to it (a whole next state, or an updater of the latest state) and only the keys `write` gives differently are
 * taken (`applyParamChange`).
 */
export function applyFilterUpdate<S>(
  latest: URLSearchParams,
  read: (params: URLSearchParams) => S,
  write: (state: S) => Record<string, string> | URLSearchParams,
  next: FilterUpdate<S>,
): URLSearchParams {
  const base = read(latest);
  const after = isUpdater(next) ? next(base) : next;
  return applyParamChange(latest, new URLSearchParams(write(base)), new URLSearchParams(write(after)));
}
