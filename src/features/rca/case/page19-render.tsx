import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { errorBody, jsonResponse, listPage } from '@/test/v2-fetch';
import { CaseWorkspacePage } from './case-workspace-page';
import { WhereProbe } from './page19-where-probe';
import { CASE_ROWS, CASES, LINKS, OUTCOMES, readinessOf, REEVALUATE_REC, UNITS, USERS } from './page19-fixtures';

/**
 * The page 19 harness: `fetch` answers per path from the page 19 world and the workspace renders at
 * `/rca/:caseId/*`, with a probe that records where the app navigated (path, query, hash and state). Mock the auth
 * and plant contexts and the plant zone in the test file.
 */
export interface WorkspaceWorld {
  /** the investigation's own read never answers (it stays loading) */
  pendingCase?: boolean;
  /** the investigation's own read answers 500 */
  failCase?: boolean;
  /**
   * a tab's own answers (path pattern → JSON body), asked before the shell's: a tab phase adds its records here (an
   * Analysis-state case, evidence, actions, history) instead of editing this harness
   */
  answers?: readonly [RegExp, Answer][];
}

const EMPTY_ANALYSES = { fiveWhy: null, fishbone: null, fmea: null, faultTree: null, barrier: null, change: null };

export type Answer = (match: RegExpExecArray, url: URL) => unknown;

/** Path pattern → answer, first match wins; anything else is an empty list page. */
const answers: readonly [RegExp, Answer][] = [
  [/\/rcas\/([^/]+)\/links$/, (m) => LINKS[m[1]] ?? []],
  [/\/rcas\/([^/]+)\/outcome$/, (m) => OUTCOMES[m[1]]],
  [/\/rcas\/([^/]+)\/readiness$/, (m) => readinessOf(CASES[m[1]])],
  [/\/rcas\/([^/]+)\/analyses$/, () => EMPTY_ANALYSES],
  [/\/rcas\/([^/]+)\/(actions|causes)$/, () => []],
  [/\/rcas$/, (_m, url) => listPage(CASE_ROWS.filter((row) => row.title.toLowerCase().includes((url.searchParams.get('q') ?? '').toLowerCase())))],
  [/\/rca-recommendations$/, (_m, url) => listPage(url.searchParams.get('rcaId') === REEVALUATE_REC.rcaId ? [REEVALUATE_REC] : [])],
  [/\/rca-policies\/current$/, () => ({ version: 2, effectiveness: { minExposureHours: 600 } })],
  [/\/units$/, () => listPage(UNITS)],
  [/\/users\/directory$/, () => listPage(USERS)],
];

/** The first of `table` that matches the path, as a 200 JSON response; null when none does. */
function firstMatch(table: readonly [RegExp, Answer][], url: URL): Response | null {
  for (const [pattern, reply] of table) {
    const match = pattern.exec(url.pathname);
    if (match) return jsonResponse(200, reply(match, url));
  }
  return null;
}

function answer(url: URL, world: WorkspaceWorld): Response | Promise<Response> {
  const own = firstMatch(world.answers ?? [], url);
  if (own) return own;
  const detail = /\/rcas\/([^/]+)$/.exec(url.pathname);
  if (detail) {
    if (world.pendingCase) return new Promise<Response>(() => undefined);
    if (world.failCase) return jsonResponse(500, errorBody('INTERNAL', 'The investigation could not be read'));
    return CASES[detail[1]] ? jsonResponse(200, CASES[detail[1]]) : jsonResponse(404, errorBody('NOT_FOUND', 'Not found'));
  }
  return firstMatch(answers, url) ?? jsonResponse(200, listPage([]));
}

/** Stubs `fetch` with the page 19 world; returns the URLs asked for. Undo with `vi.unstubAllGlobals()`. */
export function stubWorkspace(world: WorkspaceWorld = {}): URL[] {
  const urls: URL[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input, 'http://localhost');
    urls.push(url);
    return answer(url, world);
  }));
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  return urls;
}

/** Where the app is: path with query and hash, and the navigation state. */
export const where: { current: string; state: unknown } = { current: '', state: null };

/** Records the probe's report in `where`. */
export const recordWhere = (address: string, state: unknown) => {
  where.current = address;
  where.state = state;
};

export function renderWorkspace(entry: string, state?: unknown) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname: entry.split('#')[0], hash: entry.includes('#') ? `#${entry.split('#')[1]}` : '', state }]}>
        <WhereProbe onChange={recordWhere} />
        <Routes>
          <Route path="/rca/:caseId/*" element={<CaseWorkspacePage />} />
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
