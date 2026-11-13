import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { ACTIONS, CASES, CAUSE, CAUSE_ID, DURATION_REC, page, REEVALUATE_REC, SUMMARY, UNITS, USERS } from './page18-test-fixtures';
import { LocationProbe } from './page18-location-probe';
import { RcaListPage } from './rca-list-page';

/**
 * The page 18 harness: `fetch` answers per path from the page 18 world, and the page renders at `/rca` with a probe
 * that records where the app navigated. Mock the auth and plant contexts and the plant zone in the test file.
 */
export interface ListWorld {
  /** the `/rcas` rows (default: the three investigations of the world) */
  cases?: readonly unknown[];
  /** `/rcas` answers 500 */
  failCases?: boolean;
}

type Responder = (call: V2Call, world: ListWorld) => Response;

const recommendations: Responder = (call) =>
  jsonResponse(200, page(call.url.searchParams.get('trigger') === 'reevaluate' ? [REEVALUATE_REC] : [DURATION_REC, REEVALUATE_REC]));

const cases: Responder = (_call, world) => (world.failCases ? jsonResponse(500, errorBody('INTERNAL', 'Failed')) : jsonResponse(200, page(world.cases ?? CASES)));

/** Path suffix → answer; the first suffix that matches wins (the summary before the list). */
const routes: readonly [string, Responder][] = [
  ['/rcas/summary', () => jsonResponse(200, SUMMARY)],
  ['/rcas', cases],
  ['/rca-actions', () => jsonResponse(200, page(ACTIONS))],
  ['/rca-recommendations', recommendations],
  ['/units', () => jsonResponse(200, UNITS)],
  ['/users/directory', () => jsonResponse(200, USERS)],
  [`/rca-causes/${CAUSE_ID}`, () => jsonResponse(200, CAUSE)],
];

export function stubList(world: ListWorld = {}): V2Call[] {
  return stubV2Fetch((call) => routes.find(([suffix]) => call.url.pathname.endsWith(suffix))?.[1](call, world));
}

/** The address the app is at (path and search), updated on every navigation. */
export const where = { current: '' };

export function renderList(entry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <LocationProbe onChange={(address) => (where.current = address)} />
        <Routes>
          <Route path="/rca" element={<RcaListPage />} />
          <Route path="*" element={<p>Another page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
export function viewportMatcher(width: number) {
  return (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
}

/** Unprefixed width classes wider than a 390 px phone's content (390 − 2 × 16 px gutter). */
export function tooWide(root: HTMLElement): string[] {
  const tokens = [...root.querySelectorAll('[class]')].flatMap((node) => (node.getAttribute('class') ?? '').split(/\s+/));
  return tokens.filter((token) => {
    const match = /^(?:min-)?w-(?:\[(\d+(?:\.\d+)?)rem\]|\[(\d+)px\]|(\d+))$/.exec(token);
    if (!match) return false;
    const px = match[1] ? Number(match[1]) * 16 : match[2] ? Number(match[2]) : Number(match[3]) * 4;
    return px > 358;
  });
}
