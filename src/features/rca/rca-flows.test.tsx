import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { RcaCaseView, RcaOutcomeView } from '@/api/v2/types/rca';
import { actAs } from '@/test/acting-user';
import { CaseWorkspaceContext } from './case/case-context';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { NewCasePage } = await import('./pages/new-case-page');
const { OutcomePanel } = await import('./outcome-panel');
const { NextStepCard } = await import('./case/overview/next-step-card');
const { WorkflowMoves } = await import('./case/workflow/workflow-moves');
const { ProblemCard } = await import('./case/overview/problem-card');
const { DefinitionPage } = await import('./case/definition/definition-page');
const { FiveWhyTool } = await import('./case/analysis/tools/five-why/five-why-tool');
const { RecommendationBadges } = await import('./components/recommendation-badges');

interface Call {
  method: string;
  url: URL;
  body: Record<string, unknown> | null;
  headers: Headers;
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const list = (items: unknown[]) => ({ items, nextCursor: null, asOf: '2026-10-10T00:00:00Z', scope: { tenantId: 'tenant-a' } });
const NO_ANALYSES = { fiveWhy: null, fishbone: null, fmea: null, faultTree: null, barrier: null, change: null };

const CASE: RcaCaseView = {
  id: 'c1', title: 'Pump trips', status: 'Draft', priority: 'High', unitId: 'u-1', assetId: null, teamLeadId: null,
  targetCloseDate: null, actualCloseDate: null, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z', rowVersion: 4,
  description: 'Trips after the seal change', teamMemberIds: [], rootCause: null, templateId: null, teamCharter: null,
  recommendations: [{ id: 'rec-1', title: 'Realign', description: null, priority: null, ownerId: null, dueDate: null, status: 'Open', estimatedCost: null }],
  evidence: [], logicTree: [], eventDiagram: { nodes: [], edges: [] },
  createdBy: 'u-author', consequenceClass: null, residualRisk: null, closureRequestedBy: null, closureRequestedAt: null,
  closureApprovedBy: null, closureApprovedAt: null, closureNote: null, effectivenessVerdict: null,
};

/** `GET /v2/rcas/{id}/readiness` of a case in analysis (RCA-01 / CA1). */
const READINESS = {
  rcaId: 'c1',
  status: 'Analysis',
  next: [
    { to: 'In Progress', gates: [] },
    { to: 'Monitoring', gates: ['investigation'] },
  ],
  investigation: { blockers: [], advice: [{ code: 'FIVE_WHY_BELOW_GUIDELINE', field: 'fiveWhy.whyLevels', message: '3 of the 5 levels of the guideline' }] },
  closure: { blockers: [], effectiveness: null },
  approver: { canApprove: false, reason: 'closure is approved by a manager approver' },
  linkedRecurrences: 0,
  rules: { fiveWhyGuidelineLevels: 5, fiveWhyUnsupportedRootCauses: ['operator error'], consequenceClass: 'minor' },
};

const reviewReadiness = (canApprove: boolean) => ({
  ...READINESS,
  status: 'Closure Review',
  next: [
    { to: 'Monitoring', gates: ['independent_approval', 'note'] },
    { to: 'Closed', gates: ['independent_approval'] },
  ],
  closure: { blockers: [], effectiveness: 'effective' },
  approver: { canApprove, reason: canApprove ? null : 'not independent of the investigation (team lead)' },
});

const NO_OUTCOME = { rcaId: 'c1', approvedHistoricalLoss: { lines: 0, quantities: [], values: [], basis: 'b' }, claimedAvoided: [], realized: [], note: '' };

/** A GET answer of the workspace: readiness, analyses, links, outcome or an empty list. */
const overviewGet = (call: { url: URL }, readiness: unknown = READINESS) => {
  if (call.url.pathname.endsWith('/readiness')) return json(200, readiness);
  if (call.url.pathname.endsWith('/actions') || call.url.pathname.endsWith('/links')) return json(200, []);
  if (call.url.pathname.endsWith('/outcome')) return json(200, NO_OUTCOME);
  return json(200, call.url.pathname.endsWith('/analyses') ? NO_ANALYSES : list([]));
};

describe('RCA flows (v2 case workspace)', () => {
  let calls: Call[];
  let reply: (call: Call) => Response;
  let client: QueryClient;
  const wrap = (node: ReactNode, readOnly = false) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <CaseWorkspaceContext.Provider value={{ rca: CASE, readOnly, canWrite: !readOnly, closed: false, basePath: '/rca/c1' }}>{node}</CaseWorkspaceContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

  /** Start investigation (owner P03 D10) at `entry`. */
  const startAt = (entry: string) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[entry]}>
          <NewCasePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

  beforeEach(() => {
    calls = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      const call = { method: init.method ?? 'GET', url: new URL(url), body: init.body ? JSON.parse(String(init.body)) : null, headers: new Headers(init.headers) };
      calls.push(call);
      return reply(call);
    }));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('links an event to an existing case found by asset, with the evidence preview, as a §15.2 command', async () => {
    reply = (call) => {
      if (call.url.pathname.endsWith('/rca-evidence')) {
        return json(200, { kind: 'event', builtAt: '2026-10-10T00:00:00Z', event: { unitId: 'u-1', assetId: 'a1', start: '2026-10-09T00:00:00Z', end: '2026-10-09T01:00:00Z' }, revisions: [{}], causeCodes: { reasonCode: null, impactCode: null, failureMode: null }, recurrence: { windowDays: 90, sameAsset: 3, sameReason: null }, trendWindow: { from: '2026-10-09T00:00:00Z', to: '2026-10-09T02:00:00Z', signalIds: [] }, approvedImpact: { lines: 0, quantities: [], values: [], basis: 'b' } });
      }
      if (call.method === 'POST') return json(201, { created: true, caseCreated: false, link: {}, rca: { id: 'c1', title: 'Pump trips' } });
      if (call.url.pathname.endsWith('/similar')) return json(200, []);
      return json(200, list([{ ...CASE }]));
    };
    startAt('/rca/new?eventId=e1');
    expect((await screen.findByTestId('evidence-recurrence')).textContent).toContain('same asset 3');
    fireEvent.click(screen.getByLabelText('Add to an existing investigation'));
    fireEvent.click(screen.getByTestId('start-steps-next'));
    fireEvent.click(await screen.findByRole('option', { name: /Pump trips/ }));
    const search = calls.find((call) => call.url.pathname.endsWith('/rcas'));
    expect(search?.url.searchParams.get('assetId')).toBe('a1');
    fireEvent.click(screen.getByTestId('start-steps-next'));
    fireEvent.click(screen.getByTestId('start-steps-next'));
    fireEvent.click(screen.getByTestId('start-steps-submit'));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.url.pathname).toBe('/api/v2/production-events/e1/rca-link');
    expect(post?.body).toEqual({ rcaId: 'c1' });
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
  });

  it('shows approved, claimed and realized as three separate figures (never summed)', async () => {
    const outcome: RcaOutcomeView = {
      rcaId: 'c1',
      approvedHistoricalLoss: { lines: 2, quantities: [{ kind: 'availability', uom: 't', quantity: '150' }], values: [{ currency: 'USD', amount: null, valuedLines: 0, unvaluedLines: 2 }], basis: 'b' },
      claimedAvoided: [{ currency: 'USD', amount: '1000', actions: 1 }],
      realized: [{ actionId: 'a1', title: 'Realign', metric: 'recurrences', expected: '3', observed: '1', difference: '2', verdict: 'effective' }],
      note: 'separate',
    };
    reply = () => json(200, outcome);
    wrap(<OutcomePanel rcaId="c1" />);
    expect((await screen.findByTestId('approved-impact')).textContent).toContain('Not valued');
    expect(screen.getByTestId('outcome-claimed').textContent).toContain('1,000');
    // controller ruling F3b: the word carries the sign (no minus)
    expect(screen.getByTestId('outcome-realized').textContent).toContain('Realign: 2 fewer recurrences than expected (expected 3, observed 1)');
  });

  it('QA re-test N1: an operator sees the approved quantities but no claimed avoided loss (the server omits money)', async () => {
    actAs('operator');
    const outcome = {
      rcaId: 'c1',
      approvedHistoricalLoss: { lines: 1, quantities: [{ kind: 'availability', uom: 't', quantity: '28' }], basis: 'b' },
      realized: [],
      note: 'separate',
    } as RcaOutcomeView;
    reply = () => json(200, outcome);
    wrap(<OutcomePanel rcaId="c1" />);
    expect((await screen.findByTestId('approved-impact')).textContent).toContain('28 t');
    expect(screen.queryByTestId('outcome-claimed')).toBeNull();
    expect(screen.getByTestId('outcome-panel').textContent).not.toContain('USD');
    actAs('SuperAdmin');
  });

  it('SME V8: the approved impact names its view (economic impact); no exchange-rate mark is shown (USD only)', async () => {
    const outcome: RcaOutcomeView = {
      rcaId: 'c1',
      approvedHistoricalLoss: {
        lines: 1,
        quantities: [{ kind: 'availability', uom: 't', quantity: '50' }],
        view: 'economic_impact',
        values: [{ currency: 'USD', amount: '50', valuedLines: 1, unvaluedLines: 0, status: 'valued' }],
        basis: 'b',
      },
      claimedAvoided: [],
      realized: [],
      note: 'separate',
    };
    reply = () => json(200, outcome);
    wrap(<OutcomePanel rcaId="c1" />);
    await screen.findByTestId('approved-impact');
    expect(screen.getByTestId('approved-impact-view').textContent).toContain('Economic impact');
    expect(screen.queryByTestId('approved-impact-provisional')).toBeNull();
    expect(screen.getByTestId('approved-impact')).not.toHaveTextContent(/exchange rate/);
  });

  it('saves the definition with If-Match and only the declared scalar fields', async () => {
    reply = (call) => (call.method === 'PATCH' ? json(200, { ...CASE, rowVersion: 5 }) : overviewGet(call));
    wrap(<DefinitionPage />);
    fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: 'Pump trips (P-101)' } });
    fireEvent.click(screen.getByTestId('save-case'));
    await screen.findByTestId('definition-saved');
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.url.pathname).toBe('/api/v2/rcas/c1');
    expect(patch?.headers.get('If-Match')).toBe('"4"');
    expect(patch?.body).toMatchObject({ title: 'Pump trips (P-101)', teamCharter: null });
    expect(patch?.body).not.toHaveProperty('recommendations');
    expect(patch?.body).not.toHaveProperty('tenantId');
    // RCA-01: the status never travels with an edit
    expect(patch?.body).not.toHaveProperty('status');
  });

  it('saves the first 5-Why without If-Match and copies its root cause to the case', async () => {
    reply = (call) => {
      if (call.method === 'PUT') return json(200, { id: 'fw1', rowVersion: 1, updatedAt: '2026-10-11T00:00:00Z', ...call.body });
      if (call.method === 'PATCH') return json(200, { ...CASE, rowVersion: 5, rootCause: 'Seal' });
      return call.url.pathname.endsWith('/readiness') ? json(200, READINESS) : json(200, NO_ANALYSES);
    };
    wrap(<FiveWhyTool />);
    fireEvent.change(await screen.findByLabelText('Answer (cause found)'), { target: { value: 'Seal leak' } });
    fireEvent.change(screen.getByLabelText('Root cause'), { target: { value: 'Seal' } });
    fireEvent.click(screen.getByTestId('save-tool'));
    await screen.findByText('Saved.');
    const put = calls.find((call) => call.method === 'PUT');
    expect(put?.url.pathname).toBe('/api/v2/rcas/c1/analyses/five-why');
    expect(put?.headers.get('If-Match')).toBeNull();
    expect(put?.body).toMatchObject({ problem: CASE.description, rootCause: 'Seal', whyLevels: [{ level: 1, answer: 'Seal leak' }] });
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ rootCause: 'Seal' });
  });

  it('RCA-01: moves the case through POST /transitions with If-Match, the moves coming from /readiness', async () => {
    reply = (call) => (call.method === 'POST' ? json(200, { ...CASE, status: 'Monitoring', rowVersion: 5 }) : overviewGet(call));
    wrap(<><NextStepCard /><WorkflowMoves /></>);
    expect((await screen.findByTestId('next-step-advice')).textContent).toContain('3 of the 5 levels');
    fireEvent.click(await screen.findByTestId('workflow-move-monitoring'));
    // F-5: accepting locks the team, so it is confirmed first (owner P03 D6: in the move's dialog)
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    fireEvent.click(await screen.findByTestId('workflow-confirm-monitoring'));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.url.pathname).toBe('/api/v2/rcas/c1/transitions');
    expect(post?.headers.get('If-Match')).toBe('"4"');
    expect(post?.body).toEqual({ to: 'Monitoring' });
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
  });

  it('shows the server blockers of a refused move in plain words', async () => {
    const refusal = {
      code: 'INVESTIGATION_BLOCKED',
      message: ['set the consequence class (minor, significant, major) to know the investigation tier'],
      fieldErrors: [{ field: 'consequenceClass', message: 'set the consequence class (minor, significant, major) to know the investigation tier' }],
      correlationId: 'x',
      retryable: false,
    };
    reply = (call) => (call.method === 'POST' ? json(422, refusal) : overviewGet(call));
    wrap(<WorkflowMoves />);
    fireEvent.click(await screen.findByTestId('workflow-move-monitoring'));
    fireEvent.click(await screen.findByTestId('workflow-confirm-monitoring'));
    const alert = await screen.findByTestId('rca-refusal');
    expect(alert.textContent).toContain('The investigation cannot be accepted yet');
    expect(alert.textContent).toContain('Set the consequence class');
  });

  it('CA1: approve and reject only for an independent approver; others see why', async () => {
    reply = (call) => overviewGet(call, reviewReadiness(false));
    const first = wrap(<><NextStepCard /><WorkflowMoves /></>);
    expect((await screen.findByTestId('next-step-approver')).textContent).toContain('team lead');
    const blocked = await screen.findByTestId('workflow-move-closed');
    expect(blocked).toBeDisabled();
    expect(blocked).toHaveAccessibleDescription(/not independent of the investigation \(team lead\)/);
    first.unmount();
    client.clear();
    reply = (call) => (call.method === 'POST' ? json(200, { ...CASE, status: 'Closed', rowVersion: 5 }) : overviewGet(call, reviewReadiness(true)));
    wrap(<WorkflowMoves />);
    expect(await screen.findByTestId('workflow-move-monitoring')).toBeEnabled();
    fireEvent.click(screen.getByTestId('workflow-move-closed'));
    fireEvent.click(await screen.findByTestId('workflow-confirm-closed'));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ to: 'Closed' });
  });

  it('dismisses an open recommendation with the required reason', async () => {
    const rec = { id: 'r1', eventId: 'e1', occurrenceId: null, unitId: 'u-1', trigger: 'downtime_threshold', source: { kind: 'rule', id: 'p', version: 1 }, firedOn: 'event', provisional: false, outcome: 'recommended', state: 'open', rcaId: null, event: null, detail: {}, firedAt: '2026-10-10T00:00:00Z', confirmedAt: null, resolvedAt: null };
    reply = () => json(200, { ...rec, state: 'dismissed' });
    wrap(<RecommendationBadges items={[rec]} canDismiss />);
    fireEvent.click(screen.getByTestId('dismiss-recommendation'));
    const confirm = await screen.findByRole('button', { name: 'Dismiss recommendation' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Planned stop' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.url.pathname).toBe('/api/v2/rca-recommendations/r1/dismiss');
    expect(post?.body).toEqual({ reason: 'Planned stop' });
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
  });

  it('offers no dismiss without the RCA writer capability', () => {
    reply = () => json(200, {});
    const rec = { id: 'r1', eventId: 'e1', occurrenceId: null, unitId: 'u-1', trigger: 't', source: { kind: 'rule', id: 'p', version: 1 }, firedOn: 'event', provisional: false, outcome: 'recommended', state: 'open', rcaId: null, event: null, detail: {}, firedAt: '2026-10-10T00:00:00Z', confirmedAt: null, resolvedAt: null };
    wrap(<RecommendationBadges items={[rec]} />);
    expect(screen.queryByTestId('dismiss-recommendation')).toBeNull();
  });

  describe('controls follow RCA_WRITERS', () => {
    afterEach(() => actAs('SuperAdmin'));

    it('a read-only user sees the problem without Edit problem and gets no move', async () => {
      reply = (call) => overviewGet(call);
      actAs('Engineer');
      wrap(<><ProblemCard /><WorkflowMoves /></>, true);
      await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/readiness'))).toBe(false));
      expect(screen.queryByTestId('save-case')).toBeNull();
      expect(screen.queryByTestId(/^workflow-move-/)).toBeNull();
      expect(screen.queryByTestId('edit-definition')).toBeNull();
      expect(screen.getByText(CASE.description!)).toBeVisible();
    });
  });
});
