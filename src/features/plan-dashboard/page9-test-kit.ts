import { createElement, Fragment, type ReactElement } from 'react';
import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';
import { Page9Probe } from './page9-probe';

/** Isolated component-test data for page 9 (plan dashboard); never sent to a running backend. */
export type Json = Record<string, unknown>;

const versionOf = (planId: string, unitId: string, validFrom: string, validTo: string): Json => ({
  id: `v-${planId}`, planId, version: 1, unitId, validFrom, validTo, basis: 'quantity', headerTarget: '224', approvalState: 'approved',
  periodsGeneratedAt: '2026-10-16T10:00:00.000Z', slices: [],
});
export const planOf = (id: string, name: string, unitId: string, [validFrom, validTo]: [string, string]): Json => ({ id, name, currentVersion: 1, version: versionOf(id, unitId, validFrom, validTo) });

export const PLAN1 = planOf('plan1', 'Extruder1 HD5502 — 17 Oct 2026', 'u1', ['2026-10-17T02:30:00.000Z', '2026-10-18T02:30:00.000Z']);
const PLAN0 = planOf('plan0', 'Extruder1 HD5502 — 16 Oct 2026', 'u1', ['2026-10-16T02:30:00.000Z', '2026-10-17T02:30:00.000Z']);
const PLAN2 = planOf('plan2', 'Extruder1 HD5502 — 18 Oct 2026', 'u1', ['2026-10-18T02:30:00.000Z', '2026-10-19T02:30:00.000Z']);
const PLANX = planOf('planX', 'Extruder2 — 17 Oct 2026', 'u2', ['2026-10-17T02:30:00.000Z', '2026-10-18T02:30:00.000Z']);
const PLANS: Record<string, Json> = { plan1: PLAN1, plan0: PLAN0, plan2: PLAN2, planX: PLANX };
export const U1 = { id: 'u1', name: 'HDPE Extruder 1' };
export const U2 = { id: 'u2', name: 'EXT-Line2' };

export const DONE_SLA = {
  stage: 'done', submitDueAt: '2026-10-18T14:30:00.000Z', approveDueAt: '2026-10-19T02:30:00.000Z', dueAt: null, overdue: false, ageSeconds: 0, pausedSeconds: 0,
  onHold: false, escalationLevel: 0, escalatedTo: null, rejections: 0, rejectionEscalated: false, dayEnd: '2026-10-18T02:30:00.000Z', policyVersion: 1,
};
export const figures = (actual: string, gap: string, patch: Json = {}): Json => ({
  uom: 't', target: '224', actual, gap, attributed: gap, toleranceAdjustment: '0', residual: '0', overAccounted: '0', overproduction: '0', tolerance: '0', residualState: 'balanced', flags: [], ...patch,
});
export const row = ([periodId, shiftName, utcStart]: [string, string, string], plan: Json, patch: Json = {}): Json => ({
  periodId, unitId: 'u1', utcStart, utcEnd: utcStart, localDate: '2026-10-17', shiftName, isDayGrain: false, lossBasis: 'computed', isExcluded: false, exclusionKind: null,
  stateReadiness: 'reconciled', workflowState: 'approved', revision: null, publishedRevision: 1,
  run: { id: `run-${periodId}`, status: 'completed', startedAt: '2026-10-18T16:00:00.000Z', completedAt: '2026-10-18T16:09:00.000Z' },
  plan, coverageRatio: '1', qualityStates: ['complete'], productIds: [], sla: DONE_SLA, ...patch,
});
export const ROW_A = row(['pA', 'A', '2026-10-17T02:30:00.000Z'], figures('189', '35'));
export const ROW_B = row(['pB', 'B', '2026-10-17T10:30:00.000Z'], figures('223', '1'));
export const ROW_C = row(['pC', 'C', '2026-10-17T18:30:00.000Z'], figures('209', '15'));

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** What the stubbed server answers; a test changes it before rendering. */
export interface Page9Server {
  rows: Json[];
  units: Json[];
  planReply: (id: string) => Response;
  calls: URL[];
}

/** Stubs `fetch` with the page 9 server (plans, periods, units) and signs in as SuperAdmin; call in `beforeEach`. */
export function installPage9Server(): Page9Server {
  const server: Page9Server = {
    rows: [ROW_A, ROW_B, ROW_C],
    units: [U1],
    calls: [],
    planReply: (id) => (PLANS[id] ? json(PLANS[id]) : json({ code: 'NOT_FOUND', message: 'not found', correlationId: null, retryable: false }, 404)),
  };
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const parsed = new URL(String(url));
    server.calls.push(parsed);
    const one = /\/production-plans\/([^/]+)$/.exec(parsed.pathname);
    if (one) return server.planReply(one[1]);
    if (parsed.pathname.endsWith('/production-plans')) return json({ items: [PLAN1, PLAN0, PLAN2, PLANX], nextCursor: null });
    if (parsed.pathname.endsWith('/period-summaries')) return json({ items: server.rows, nextCursor: null });
    if (parsed.pathname.endsWith('/units')) return json({ items: server.units, nextCursor: null });
    return json({ items: [], nextCursor: null });
  }));
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  actAs('SuperAdmin');
  return server;
}

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
export function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
}

/** Renders `page` at `/plans/:planId` (a row opens `/plans/:planId/periods/:periodId`), with the address in `location`. */
export function renderPage9(page: ReactElement, path: string) {
  const routes = createElement(
    Routes,
    null,
    createElement(Route, { path: '/plans/:planId', element: createElement(Fragment, null, page, createElement(Page9Probe)) }),
    createElement(Route, { path: '/plans/:planId/periods/:periodId', element: createElement(Page9Probe) }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [path] }, routes)));
}

export const location = () => screen.getByTestId('location');
export const bodyRows = () => screen.getAllByTestId('period-row').map((marker) => marker.closest('tr') as HTMLElement);
export const toneOf = (element: Element | null) => element?.closest('[data-tone]');

/** Each element comes after the one before it in the document. */
export function inDocumentOrder(elements: Element[]): boolean {
  return elements.slice(1).every((element, index) => Boolean(elements[index].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING));
}
