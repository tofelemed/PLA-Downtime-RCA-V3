import { createElement, Fragment, type ReactElement } from 'react';
import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';
import { Page9Probe } from './page9-probe';

/** Isolated component-test data for page 10 (the period page); never sent to a running backend. */
export type Json = Record<string, unknown>;

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const failure = (status: number, code: string) => json({ code, message: code, correlationId: `c-${status}`, retryable: false }, status);
const list = (items: unknown[]) => json({ items, nextCursor: null });
const envelope = (data: unknown, asOf = '2026-11-10T10:41:00.000Z') => ({ data, calculationRunId: 'run29', policyVersion: null, dataQuality: { missingCount: 0, provisionalCount: 0 }, coverage: { from: '', to: '', ratio: 1 }, isProvisional: false, asOf, scope: { tenantId: 'tenant-a' } });

export const PLAN: Json = {
  id: 'plan1', name: 'Extruder1 HD5502 — 17 Oct 2026', currentVersion: 1,
  version: { id: 'v1', planId: 'plan1', version: 1, unitId: 'u1', validFrom: '2026-10-16T20:30:00.000Z', validTo: '2026-10-29T20:30:00.000Z', basis: 'quantity', headerTarget: '240', approvalState: 'approved', periodsGeneratedAt: '2026-10-16T10:00:00.000Z', slices: [] },
};

const period = (id: string, day: number): Json => ({
  periodId: id, unitId: 'u1', utcStart: `2026-10-${String(day - 1).padStart(2, '0')}T20:30:00.000Z`, utcEnd: `2026-10-${String(day).padStart(2, '0')}T20:30:00.000Z`,
  localDate: `2026-10-${String(day).padStart(2, '0')}`, shiftName: 'Day', isDayGrain: true, lossBasis: 'declared',
});
export const P29 = period('p29', 29);
export const P28 = period('p28', 28);
export const P27 = period('p27', 27);

export const DETAIL: Json = { id: 'p29', unitId: 'u1', utcStart: P29.utcStart, utcEnd: P29.utcEnd, localDate: '2026-10-29', shiftName: 'Day', isExcluded: false, slices: [{ id: 's1', productId: 'prod1', quantityUom: 't', actuals: null }], adjustments: [], warnings: [] };

const REVISION: Json = {
  id: 'rev2', revision: 2, lifecycle: 'approved', supersedesId: null, currentRunId: 'run29', currentLineSetId: null, isStale: false, staleReason: null,
  submittedBy: 'leila', submittedAt: '2026-10-29T07:11:00.000Z', submittedHash: 'h', submittedRunId: 'run29', approvedBy: 'sara', approvedAt: '2026-10-29T07:35:00.000Z',
  approvalSnapshotId: null, rejectedBy: null, rejectedAt: null, rejectReason: null, cancelledBy: null, cancelledAt: null, afterClose: false, comment: null,
};

export const STATEMENT: Json = {
  uom: 't', planned: '240', actual: '208', shortfall: '32', availability: '32', performance: '0', quality: '0', transitionWithinStandard: '0', transitionOverStandard: '0', transitionExcess: '0', idleNoDemand: '0', unaccountedClassified: '0',
  grossAttributed: '32', recovery: '0', recoveryVerified: true, netAccounted: '32', toleranceAdjustment: '0', unaccounted: '0', revisionState: 'approved',
};

export const slice = (flags: string[], patch: Json = {}): Json => ({
  sliceId: 's1', uom: 't', target: '240', actual: '208', gap: '32', attributed: '32', toleranceAdjustment: '0', unadjustedResidual: '0', residual: '0', overAccounted: '0', overproduction: '0', tolerance: '0', flags, ...patch,
});

/** The 29 Oct day period: declared, revision 2 approved, tolerance zero (HDPE-TRAIN baseline, page 10 sample). */
export const recon = (patch: Json = {}, revision: Json = {}): Json => ({
  periodId: 'p29', unitId: 'u1', utcStart: P29.utcStart, utcEnd: P29.utcEnd, isDayGrain: true, lossBasis: 'declared', rowVersion: 3,
  revision: { ...REVISION, ...revision }, publishedRevision: 2, baseRunId: 'run29', contentHash: 'h',
  tolerance: { policyId: null, version: 1, mode: 'zero', value: 0, epsilon: 0.000001, allowUnaccountedClassification: false },
  slices: [slice(['capacity_not_applicable', 'stops_cross_check:41.53:t'])], candidates: [], lines: [], openProposalId: null,
  monthClose: { state: 'open', monthKey: '2026-10', correctionPath: 'direct' }, statement: STATEMENT, ...patch,
});

export const WATERFALL: Json = {
  ledger: 'plan', view: 'current', uom: 't', periodIds: ['p29'], calculationRunIds: ['run29'], opening: '240', closing: '208', closes: true, isProvisional: false, excluded: [], plannedTransition: null,
  bars: [
    { key: 'target', label: 'Plan target', kind: 'total', delta: null, start: '0', end: '240' },
    { key: 'availability', label: 'Availability', kind: 'step', delta: '-32', start: '240', end: '208' },
    { key: 'actual', label: 'Actual (good)', kind: 'total', delta: null, start: '0', end: '208' },
  ],
};

export const SLA: Json = {
  periodId: 'p29', holds: [], lastRejection: null,
  sla: { stage: 'done', submitDueAt: '2026-10-30T02:30:00.000Z', approveDueAt: '2026-10-30T14:30:00.000Z', dueAt: null, overdue: false, ageSeconds: 0, pausedSeconds: 0, onHold: false, escalationLevel: 0, escalatedTo: null, rejections: 0, rejectionEscalated: false, dayEnd: '2026-10-30T02:30:00.000Z', policyVersion: 3 },
};

export const DAY: Json = {
  unitId: 'u1', localDate: '2026-10-29', state: 'certified', isDayGrain: true, lossBasis: 'declared', codingGate: null,
  periods: [{ periodId: 'p29', shiftName: 'Day', utcStart: P29.utcStart, isExcluded: false, workflow: 'approved', revision: 2, submittedBy: 'leila' }],
  certification: null, rollup: [{ uom: 't', periods: 1, target: '240', actual: '208', gap: '32', attributed: '32', residual: '0' }],
};

/** The period summary row of a period (`GET /period-summaries`): the grid's plan figures with their residual state. */
export const summaryOf = (period: Json, residualState: string, patch: Json = {}): Json => ({
  ...period, isExcluded: false, exclusionKind: null, stateReadiness: 'ready', workflowState: 'approved', revision: null, publishedRevision: 2, run: null,
  plan: { uom: 't', target: '240', actual: '208', gap: '32', attributed: '32', toleranceAdjustment: '0', residual: '0', overAccounted: '0', overproduction: '0', tolerance: '0', residualState, flags: [] },
  coverageRatio: '1', qualityStates: [], productIds: [], sla: null, ...patch,
});

export const RUN = { id: 'run29', status: 'completed', trigger: 'manual', engineVersion: '4.2.1', policyVersions: [{ kind: 'loss_policy', version: 2 }], inputHash: 'x', actualsRunId: null, startedAt: '2026-10-29T07:00:00.000Z', completedAt: '2026-10-29T07:03:00.000Z' };

/** What the stubbed server answers; a test changes it before rendering. */
export interface Page10Server {
  calls: URL[];
  plan: () => Response;
  reconciliation: (view: string) => Response;
  run: Json | null;
  rows: { list: Json[]; older: Json[]; newer: Json[] };
  /** the shown period's own summary rows (`from` / `to` = its window, no `sort`), by the revision choice */
  summary: (view: string) => Json[];
  users: Json[];
  replies: Record<string, () => Response>;
}

/** The period's own reads (any period id: a step or a choice opens another period of the same fixtures). */
function periodRoute(server: Page10Server, url: URL): Response | null {
  const path = url.pathname;
  if (/\/production-periods\/p\d+\/reconciliation$/.test(path)) return server.reconciliation(url.searchParams.get('view') ?? 'current');
  if (/\/production-periods\/p\d+\/accounting$/.test(path)) return json(envelope({ periodId: 'p29', unitId: 'u1', utcStart: P29.utcStart, utcEnd: P29.utcEnd, defaultLedgerView: null, revision: null, run: server.run, totals: [], coverageRatio: 1 }));
  if (/\/production-periods\/p\d+$/.test(path)) return json(envelope(DETAIL));
  if (/\/production-periods\/p\d+\/sla$/.test(path)) return json(SLA);
  return null;
}

/** Reads with one fixed answer; a test's own `replies` win over them. */
const fixedReplies = (server: Page10Server): Record<string, () => Response> => ({
  '/reports/waterfall': () => json(WATERFALL),
  '/production-days/u1/2026-10-29': () => json(DAY),
  '/units': () => list([{ id: 'u1', name: 'HDPE Extruder 1' }]),
  '/users/directory': () => list(server.users),
});

const routeOf = (server: Page10Server, url: URL): Response => {
  const path = url.pathname;
  const replies = { ...fixedReplies(server), ...server.replies };
  const own = Object.entries(replies).find(([suffix]) => path.endsWith(suffix));
  if (own) return own[1]();
  if (path.endsWith('/production-plans/plan1')) return server.plan();
  if (path.endsWith('/period-summaries')) return periodRows(server, url);
  return periodRoute(server, url) ?? list([]);
};

/** The steps (`limit=1`), the selector's list (`sort=-utcStart`) or the shown period's own summary (neither). */
function periodRows(server: Page10Server, url: URL): Response {
  const params = url.searchParams;
  if (params.get('limit') === '1') return list(params.get('sort') === '-utcStart' ? server.rows.older : server.rows.newer);
  if (params.get('sort') === '-utcStart') return list(server.rows.list);
  return list(server.summary(params.get('view') ?? 'current'));
}

/** Stubs `fetch` with the page 10 server and signs in as SuperAdmin; call in `beforeEach`. */
export function installPage10Server(): Page10Server {
  const server: Page10Server = {
    calls: [],
    plan: () => json(PLAN),
    reconciliation: () => json(recon()),
    run: RUN,
    rows: { list: [P29, P28, P27], older: [P28], newer: [] },
    summary: () => [summaryOf(P29, 'balanced')],
    users: [{ id: 'sara', name: 'Sara Accountant', isActive: true }, { id: 'leila', name: 'Leila Engineer', isActive: true }],
    replies: {},
  };
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(String(input));
    server.calls.push(url);
    return routeOf(server, url);
  }));
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  actAs('SuperAdmin');
  return server;
}

export const notFound = () => failure(404, 'NOT_FOUND');
export const serverError = () => failure(500, 'INTERNAL_ERROR');
export { envelope };

/** Renders `page` at `/plans/:planId/periods/:periodId/*`, with the address and its state in `location`. */
export function renderPage10(page: ReactElement, path: string, state?: unknown) {
  const routes = createElement(
    Routes,
    null,
    createElement(Route, { path: '/plans/:planId/periods/:periodId/*', element: createElement(Fragment, null, page, createElement(Page9Probe)) }),
    createElement(Route, { path: '*', element: createElement(Page9Probe) }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [{ pathname: path.split('?')[0], search: path.includes('?') ? `?${path.split('?')[1]}` : '', state }] }, routes)));
}

export const location = () => screen.getByTestId('location');
export const navState = () => JSON.parse(location().getAttribute('data-state') ?? 'null') as Json | null;
export const band = () => screen.getByRole('group', { name: 'Period' });
