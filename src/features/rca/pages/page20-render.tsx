import { vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { EventEvidencePackageView } from '@/api/v2/types/rca';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { errorBody, jsonResponse, listPage, type V2Call } from '@/test/v2-fetch';
import { ASSETS, CLOSED_CASE, OPEN_CASE, SIMILAR, STOP_EVIDENCE, UNITS } from './page20-fixtures';
import { LocationProbe } from './page18-location-probe';
import { NewCasePage } from './new-case-page';

/**
 * The page 20 harness: `fetch` answers from the page 20 world, and `/rca/new` renders under its route with the app's
 * unsaved-changes dialog and a probe that records where the app navigated. Mock the auth and plant contexts and the
 * plant zone in the test file.
 */
export interface NewCaseWorld {
  /** the event's evidence package, or 'fail' for a 500 */
  evidence?: EventEvidencePackageView | 'fail';
  similar?: readonly unknown[];
  cases?: readonly unknown[];
  /** the answer to a write; a promise that never settles keeps the request running */
  write?: (call: V2Call) => Response | Promise<Response> | undefined;
}

const failed = () => jsonResponse(500, errorBody('INTERNAL', 'Failed'));

const evidenceOf = (world: NewCaseWorld) => (world.evidence === 'fail' ? failed() : jsonResponse(200, world.evidence ?? STOP_EVIDENCE));

/** Path suffix → answer of a read; the first that matches wins. */
const reads: readonly [string, (world: NewCaseWorld) => Response][] = [
  ['/rca-evidence', evidenceOf],
  ['/rca-knowledge/similar', (world) => jsonResponse(200, world.similar ?? [SIMILAR])],
  ['/rcas', (world) => jsonResponse(200, listPage([...(world.cases ?? [OPEN_CASE, CLOSED_CASE])]))],
  ['/units', () => jsonResponse(200, listPage(UNITS))],
  ['/assets', () => jsonResponse(200, listPage(ASSETS))],
];

function defaultWrite(call: V2Call): Response {
  if (call.url.pathname === '/api/v2/rcas') return jsonResponse(201, { id: 'c-new', title: String(call.body?.title ?? '') });
  return jsonResponse(201, { created: true, caseCreated: true, link: {}, rca: { id: 'c-new', title: 'New' } });
}

function answer(call: V2Call, world: NewCaseWorld): Response | Promise<Response> {
  if (call.method !== 'GET') return world.write?.(call) ?? defaultWrite(call);
  const read = reads.find(([suffix]) => call.url.pathname.endsWith(suffix));
  return read ? read[1](world) : jsonResponse(200, listPage([]));
}

export function stubNewCase(world: NewCaseWorld = {}): V2Call[] {
  const calls: V2Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      const call: V2Call = { method: init.method ?? 'GET', url: new URL(url, 'http://localhost'), body, headers: new Headers(init.headers) };
      calls.push(call);
      return answer(call, world);
    }),
  );
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  return calls;
}

/** The address the app is at (path and search), updated on every navigation. */
export const where = { current: '' };

/** Renders the app at the last of `entries` (the earlier ones are the history behind it). */
export function renderNewCase(entries: readonly string[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[...entries]} initialIndex={entries.length - 1}>
        <LocationProbe onChange={(address) => (where.current = address)} />
        <UnsavedChangesDialogHost />
        <Routes>
          <Route path="/rca/new" element={<NewCasePage />} />
          <Route path="/rca/:caseId" element={<p data-testid="case-opened" />} />
          <Route path="*" element={<p>Another page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
