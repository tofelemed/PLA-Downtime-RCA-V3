import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { RcaCaseView } from '@/api/v2/types/rca';
import { actAs } from '@/test/acting-user';
import { CaseWorkspaceContext } from './case-context';
import { workspaceOf } from './workspace-of';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CaseNav } = await import('./case-nav');
const { CaseLabels } = await import('./case-labels');
const { CaseLockChip } = await import('./closed-case-notice');
const { OverviewPage } = await import('./overview/overview-page');
const { DefinitionPage } = await import('./definition/definition-page');
const { EvidenceListPage } = await import('./evidence/evidence-list-page');
const { OutcomePanel } = await import('../outcome-panel');
const { HistoryPage } = await import('./history/history-page');

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const list = (items: unknown[]) => ({ items, nextCursor: null, asOf: '2026-10-19T00:00:00Z', scope: { tenantId: 'tenant-a' } });

const SHELL_CASE: RcaCaseView = {
  id: 'c1', title: 'Gearbox trip', status: 'Analysis', priority: 'High', unitId: 'u-1', assetId: null, teamLeadId: 'u-lead',
  targetCloseDate: '2026-11-30', actualCloseDate: null, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z', rowVersion: 4,
  description: 'Extruder stopped for an hour', teamMemberIds: ['u-a'], rootCause: 'Inspection gap', templateId: null, teamCharter: 'Find why the gearbox tripped',
  recommendations: [], evidence: [], logicTree: [], eventDiagram: { nodes: [], edges: [] },
  createdBy: 'u-author', consequenceClass: 'significant', residualRisk: null, closureRequestedBy: null, closureRequestedAt: null,
  closureApprovedBy: null, closureApprovedAt: null, closureNote: null, effectivenessVerdict: null,
};

const READINESS = {
  rcaId: 'c1', status: 'Analysis', next: [], investigation: { blockers: [], advice: [] }, closure: { blockers: [], effectiveness: null },
  approver: { canApprove: false, reason: null }, linkedRecurrences: 0, rules: { fiveWhyGuidelineLevels: 5, consequenceClass: 'significant' },
};
const LINK = {
  id: 'l1', rcaId: 'c1', linkType: 'event', targetId: 'e1', source: 'manual', reason: 'Approved availability loss of 28 t', linkedAt: '2026-10-18T14:20:00Z',
  evidence: { event: { start: '2026-10-17T04:30:00Z', physicalType: 'STOP' } },
};
const OUTCOME = {
  approvedHistoricalLoss: { lines: 0, quantities: [], values: [], basis: 'b' }, claimedAvoided: [], realized: [],
  note: 'Claimed avoided loss, approved historical loss and realized difference are separate figures; they are never added together.',
};
const HISTORY = {
  id: 'h1', at: '2026-10-18T14:41:00Z', action: 'rca_case.transitioned', entityType: 'rca_case', entityId: 'c1', actorId: 'u-a', actorName: 'Farid',
  service: null, reason: 'Ready for review', revision: 5, changedFields: ['status'], values: { status: { from: 'Monitoring', to: 'Closure Review' } },
  beforeHash: null, afterHash: null, detail: {},
};

function reply(path: string): unknown {
  if (path.endsWith('/readiness')) return READINESS;
  if (path.endsWith('/links')) return [LINK];
  if (path.endsWith('/outcome')) return OUTCOME;
  if (path.endsWith('/history')) return list([HISTORY]);
  if (path.endsWith('/analyses')) return { fiveWhy: null, fishbone: null, fmea: null, faultTree: null, barrier: null, change: null };
  if (path.endsWith('/actions') || path.endsWith('/causes')) return [];
  return list([]);
}

let client: QueryClient;
function renderInCase(node: ReactNode, rca: RcaCaseView = SHELL_CASE, entry = '/rca/c1', canWrite = true) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <CaseWorkspaceContext.Provider value={workspaceOf(rca, canWrite)}>
          <Routes>
            <Route path="*" element={node} />
          </Routes>
        </CaseWorkspaceContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const CLOSED: RcaCaseView = { ...SHELL_CASE, status: 'Closed', actualCloseDate: '2026-10-18T14:41:00Z' };

describe('RCA case shell redesign', () => {
  beforeEach(() => {
    actAs('SuperAdmin', 'u-1');
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => json(reply(new URL(url).pathname))));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('tabs: one row of five links in the shared tab look, the active one marked', () => {
    renderInCase(<CaseNav />, SHELL_CASE, '/rca/c1/history');
    const nav = screen.getByRole('navigation', { name: 'Investigation sections' });
    expect(within(nav).getAllByRole('link')).toHaveLength(5);
    expect(screen.getByTestId('tab-history')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('tab-history')).toHaveAttribute('data-state', 'active');
    expect(screen.getByTestId('tab-overview')).not.toHaveAttribute('aria-current');
  });

  it('label row (owner P03 D5): status, priority, class, unit, lead, trigger, approved loss, target; no timezone', async () => {
    renderInCase(<CaseLabels />);
    const labels = screen.getByTestId('case-labels');
    expect(within(labels).getByTestId('case-status')).toHaveTextContent('Analysis');
    expect(within(labels).getByText('High priority')).toBeInTheDocument();
    expect(within(labels).getByTestId('case-class')).toHaveTextContent('Significant');
    expect(await within(labels).findByTestId('case-trigger')).toBeInTheDocument();
    expect(await within(labels).findByTestId('case-approved-loss')).toHaveTextContent('No approved loss yet');
    expect(within(labels).getByTestId('case-dates')).toHaveTextContent('Target 30 Nov');
    expect(labels.textContent).not.toMatch(/UTC|\+0[34]:/);
  });

  it('lock label: the lock and the short text, the reason on hover; no link', () => {
    renderInCase(<CaseLockChip />, CLOSED, '/rca/c1/evidence');
    const chip = screen.getByTestId('case-lock');
    expect(chip).toHaveTextContent('Closed: read only');
    expect(chip).toHaveAttribute('title', 'Reopen with a reason; an independent manager approver decides.');
    expect(within(chip).queryByRole('link')).toBeNull();
  });

  it('overview (owner P03 D7, D8): Next step | Problem, then Closure & effectiveness | Outcome; no Progress, Workflow or Team card', async () => {
    renderInCase(<OverviewPage />);
    const layout = screen.getByTestId('overview-layout');
    expect(within(layout).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Next step', 'Problem', 'Closure & effectiveness', 'Outcome']);
    expect(screen.queryByTestId('case-stepper')).toBeNull();
    expect(screen.getByText('Find why the gearbox tripped')).toBeInTheDocument();
    expect(await screen.findByTestId('next-step')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Investigation stages' }).querySelector('[aria-current="step"]')).toHaveTextContent('Analysis');
    expect(screen.getByTestId('closure-not-requested')).toHaveTextContent('Not requested');
  });

  it('Edit problem, read-only (closed): values as text, no inputs, the investigation as parent link, no Save', () => {
    renderInCase(<DefinitionPage />, CLOSED, '/rca/c1/definition');
    const editor = screen.getByTestId('case-editor');
    expect(within(editor).queryByRole('textbox')).toBeNull();
    expect(within(editor).queryByRole('combobox')).toBeNull();
    expect(within(editor).getByText('Extruder stopped for an hour')).toBeInTheDocument();
    expect(within(editor).getByText('Inspection gap')).toBeInTheDocument();
    expect(within(screen.getByTestId('team-editor')).queryByRole('combobox')).toBeNull();
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/rca/c1');
    expect(screen.queryByTestId('save-case')).toBeNull();
  });

  it('definition, writer on an open unlocked case: team lead and member selects are editable, Add member in the card size', () => {
    renderInCase(<DefinitionPage />, SHELL_CASE, '/rca/c1/definition');
    const team = screen.getByTestId('team-editor');
    expect(team).toHaveAttribute('data-mode', 'edit');
    expect(within(team).getByRole('combobox', { name: 'Team lead' })).toBeEnabled();
    expect(within(team).getByRole('combobox', { name: 'Add a team member' })).toBeEnabled();
    expect(within(team).getByRole('button', { name: 'Add member' }).className).toMatch(/\bh-8\b/);
  });

  it('Edit problem, editable: labelled inputs; no hint lines and no ⓘ (owner P03 §5)', () => {
    renderInCase(<DefinitionPage />, SHELL_CASE, '/rca/c1/definition');
    expect(screen.getByLabelText('Title')).toHaveValue('Gearbox trip');
    expect(screen.getByLabelText('Team charter')).toHaveValue('Find why the gearbox tripped');
    expect(screen.getByLabelText('Root cause')).toHaveValue('Inspection gap');
    expect(screen.getByLabelText('Team charter')).toHaveAttribute('placeholder', expect.stringMatching(/^Mission, scope and goals/));
    expect(screen.queryByText(/automation never sets it/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Team charter' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Root cause' })).toBeNull();
  });

  it('linked records: links in a compact table; the work-order note behind ⓘ; the outcome is on Overview now', async () => {
    renderInCase(<EvidenceListPage />, CLOSED, '/rca/c1/evidence');
    await waitFor(() => expect(within(screen.getByTestId('links-tab')).getAllByRole('row').length).toBeGreaterThan(1));
    expect(within(screen.getByTestId('links-tab')).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Record', 'Linked', 'By', 'Reason']);
    expect(screen.getByTestId('link-record')).toHaveAccessibleDescription('Reopen the investigation to link a record.');
    expect(screen.queryByText(/Work orders are referenced by their number/)).toBeNull();
    expect(screen.queryByTestId('outcome-panel')).toBeNull();
  });

  it('outcome help (owner P03 D8): the three bases with the server basis sentence, never added up, and the D14 rule', async () => {
    renderInCase(<OutcomePanel rcaId="c1" />, CLOSED);
    await screen.findByTestId('outcome-panel');
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Outcome' }));
    const help = await screen.findByTestId('card-help-body');
    expect(help).toHaveTextContent(/Three figures, never added up/);
    expect(help).toHaveTextContent('Not verifiable yet');
    expect(help).toHaveTextContent('B.');
  });

  it('links: an empty reason reads as a dash', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const path = new URL(url).pathname;
      return json(path.endsWith('/links') ? [{ ...LINK, reason: '' }] : reply(path));
    }));
    renderInCase(<EvidenceListPage />, CLOSED, '/rca/c1/evidence');
    await waitFor(() => expect(within(screen.getByTestId('links-tab')).getAllByRole('row')).toHaveLength(2));
    const row = within(screen.getByTestId('links-tab')).getAllByRole('row')[1];
    expect(within(row).getAllByRole('cell')[3]).toHaveTextContent(/^—$/);
  });

  it('history: entries in a compact table with when, by and the change', async () => {
    renderInCase(<HistoryPage />, SHELL_CASE, '/rca/c1/history');
    const entry = await screen.findByTestId('history-entry');
    expect(entry.tagName).toBe('TR');
    expect(within(screen.getByTestId('history-list')).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['When', 'By', 'Change']);
    expect(within(entry).getByTestId('history-reason')).toHaveTextContent('Ready for review');
  });
});
