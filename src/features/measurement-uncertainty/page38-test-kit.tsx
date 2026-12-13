import { vi } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { PolicyVersionView } from '@/api/v2/types/plant-policies';
import { plantClockReply } from '@/test/plant-clock-view';
import type { ToleranceInForceView, UncertaintyBudgetView } from '@/api/v2/types/uncertainty';
import { NewBudgetPage } from './new-budget-page';
import { UncertaintyPage } from './uncertainty-page';
import { LocationProbe } from './page38-location-probe';

/** Isolated component-test data for page 38; never sent to a running backend. */
export interface Call { method: string; url: URL; body: Record<string, unknown> | null }

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const UNITS = [{ id: 'unit-1', name: 'HDPE line 1' }, { id: 'unit-2', name: 'HDPE line 2' }];

export const PROPOSED: UncertaintyBudgetView = {
  id: 'b1', unitId: 'unit-1', boundary: 'reactor_outlet', uom: 't',
  components: [
    { kind: 'meter', label: 'FT-101', standardUncertainty: '3', sensitivity: '1' },
    { kind: 'scale', label: 'Packing scale', standardUncertainty: '3', sensitivity: '-1' },
  ],
  correlations: [], coverageFactor: '2', combinedStandardUncertainty: '4.24264069', expandedUncertainty: '8.48528137',
  contributions: [
    { index: 0, kind: 'meter', label: 'FT-101', contribution: '3', shareOfVariance: '0.5' },
    { index: 1, kind: 'scale', label: 'Packing scale', contribution: '3', shareOfVariance: null },
  ],
  covarianceTerm: '0', calibrationRef: 'CAL-FT101-2027-01', reviewDueAt: '2028-01-01T00:00:00.000Z', reviewOverdue: false,
  evidenceRef: null, notes: null, effectiveFrom: '2027-01-01T00:00:00.000Z', effectiveTo: null, inForce: false, state: 'proposed',
  authorId: 'author-1', decidedBy: null, decidedAt: null, decisionReason: null, createdAt: '2027-01-01T00:00:00.000Z', rowVersion: 1,
};

export const IN_FORCE: UncertaintyBudgetView = {
  ...PROPOSED, id: 'b2', state: 'approved', inForce: true, decidedBy: 'checker-1', decidedAt: '2027-01-01T01:00:00.000Z',
  correlations: [{ a: 0, b: 1, coefficient: '0.5' }],
};

export const ENDED: UncertaintyBudgetView = { ...IN_FORCE, id: 'b3', inForce: false, effectiveTo: '2027-02-01T00:00:00.000Z' };

export const NO_TOLERANCE: ToleranceInForceView = {
  unitId: 'unit-1', policyId: null, version: null, scope: null, mode: 'zero', value: 0, effectiveFrom: null,
  uncertaintyBudgetId: null, justification: null, asOf: '2026-11-13T08:00:00.000Z',
};

/** A tolerance version of unit 1 as `/policy-versions` returns it (C02: an adoption is a draft until approved). */
export const toleranceVersion = (over: Partial<PolicyVersionView> = {}): PolicyVersionView => ({
  id: 'tol-1', kind: 'reconciliation_tolerance', unitId: 'unit-1', version: 1, state: 'approved', signedOff: false,
  body: { mode: 'zero', value: 0, epsilon: 0.000001, allowUnaccountedClassification: false, unaccountedTargetOfShortfall: 0.02 },
  effectiveFrom: '1970-01-01T00:00:00.000Z', effectiveTo: null, requestedEffectiveFrom: null, backdateReason: null, basedOnId: null, notes: null,
  createdBy: null, approvedBy: null, approvedAt: null, approvedByService: null, rejectedBy: null, rejectedAt: null, rejectionReason: null, selfDecided: false,
  ...over,
});

export interface Replies {
  budgets: () => UncertaintyBudgetView[] | null;
  /** the unit's tolerance in force; null = the read fails */
  tolerance: () => ToleranceInForceView | null;
  post?: (call: Call) => Response;
  /** pending tolerance drafts of unit 1 (none when absent) */
  drafts?: () => PolicyVersionView[];
}

/** The unit's tolerance version in force and its pending drafts (`/policy-versions/current` and the proposed list). */
function policyReply(call: Call, drafts: PolicyVersionView[]) {
  if (call.url.pathname.endsWith('/policy-versions/current')) {
    return json(200, { kind: 'reconciliation_tolerance', unitId: 'unit-1', inForce: toleranceVersion(), drafts });
  }
  return json(200, { items: drafts, nextCursor: null });
}

/** The reads other than the budget list: the units, the tolerance in force and the plant-rule versions. */
function readReply(call: Call, replies: Replies): Response | null {
  if (call.url.pathname.endsWith('/units')) return json(200, { items: UNITS, nextCursor: null });
  if (call.url.pathname.endsWith('/tolerance-in-force')) {
    const tolerance = replies.tolerance();
    return tolerance === null ? json(500, { code: 'INTERNAL', message: 'down', retryable: true }) : json(200, tolerance);
  }
  if (call.url.pathname.includes('/policy-versions')) return policyReply(call, replies.drafts?.() ?? []);
  return null;
}

/** Answers the units, the tolerance in force, the budget list (null = a failure) and the commands; records every call. */
export function stubUncertainty(replies: Replies, calls: Call[]) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const call = { method: init.method ?? 'GET', url: new URL(url), body: init.body ? JSON.parse(String(init.body)) : null };
    calls.push(call);
    if (call.method === 'POST') return replies.post ? replies.post(call) : json(200, { ...IN_FORCE, policyId: 'p', version: 4 });
    const clock = plantClockReply(call.url);
    if (clock) return json(200, clock);
    const read = readReply(call, replies);
    if (read) return read;
    const items = replies.budgets();
    return items === null ? json(500, { code: 'INTERNAL', message: 'down', retryable: true }) : json(200, { items, nextCursor: null });
  }));
  return configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
}

export function renderUncertainty(path = '/measurement-uncertainty') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <UncertaintyPage />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The list and its New budget sub page, routed as in the app, starting at `path`. */
export function renderBudgetRoutes(path = '/measurement-uncertainty/new?unitId=unit-1') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/measurement-uncertainty" element={<UncertaintyPage />} />
          <Route path="/measurement-uncertainty/new" element={<NewBudgetPage />} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
export function viewport(width: number) {
  return (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
}
