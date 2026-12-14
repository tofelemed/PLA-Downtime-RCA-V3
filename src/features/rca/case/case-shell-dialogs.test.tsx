import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { RcaCaseView } from '@/api/v2/types/rca';
import type { RcaCaseCauseView } from '@/api/v2/types/rca-causes';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import { actAs } from '@/test/acting-user';
import { CaseWorkspaceContext } from './case-context';
import { workspaceOf } from './workspace-of';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CaseMoreMenu } = await import('./case-more-menu');
const { MoveButtons } = await import('./workflow/workflow-moves');
const { DefinitionPage } = await import('./definition/definition-page');
const { CauseItem } = await import('./causes/cause-item');
const { AddLinkForm } = await import('../links/add-link-form');

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const list = (items: unknown[]) => ({ items, nextCursor: null, asOf: '2026-10-19T00:00:00Z', scope: { tenantId: 'tenant-a' } });

const CASE: RcaCaseView = {
  id: 'c1', title: 'Gearbox trip', status: 'Analysis', priority: 'High', unitId: 'u-1', assetId: null, teamLeadId: null,
  targetCloseDate: null, actualCloseDate: null, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z', rowVersion: 4,
  description: 'Extruder stopped', teamMemberIds: [], rootCause: null, templateId: null, teamCharter: null,
  recommendations: [], evidence: [], logicTree: [], eventDiagram: { nodes: [], edges: [] },
  createdBy: 'u-author', consequenceClass: null, residualRisk: null, closureRequestedBy: null, closureRequestedAt: null,
  closureApprovedBy: null, closureApprovedAt: null, closureNote: null, effectivenessVerdict: null,
};

const READINESS = {
  rcaId: 'c1', status: 'Analysis', next: [{ to: 'Monitoring', gates: ['investigation'] }],
  investigation: { blockers: [], advice: [] }, closure: { blockers: [], effectiveness: null },
  approver: { canApprove: true, reason: null }, linkedRecurrences: 0, rules: { fiveWhyGuidelineLevels: 5, consequenceClass: null },
} as unknown as RcaCaseReadinessView;

const CAUSE = {
  id: 'k1', rcaId: 'c1', kind: 'root', statement: 'Inspection plan missed contamination', causeCodeId: null, causeCode: null,
  evidenceIds: [], nodeIds: [], rowVersion: 1,
} as unknown as RcaCaseCauseView;

const REEVALUATE = {
  id: 'r1', eventId: 'e1', occurrenceId: null, unitId: 'u-1', trigger: 'reevaluate', source: { kind: 'rca', id: 'c1', version: 1 },
  firedOn: '2026-10-20', provisional: false, outcome: 'recommended', state: 'open', rcaId: 'c1', event: null, detail: {},
  firedAt: '2026-10-20T00:00:00Z', confirmedAt: null, resolvedAt: null,
};

function reply(path: string): unknown {
  if (path.endsWith('/links')) return [];
  if (path.endsWith('/outcome')) return { approvedHistoricalLoss: { lines: 0, quantities: [], values: [], basis: 'b' }, claimedAvoided: [], realized: [], note: '' };
  if (path.endsWith('/rca-recommendations')) return list([REEVALUATE]);
  return list([]);
}

let client: QueryClient;
function renderInCase(node: ReactNode, rca: RcaCaseView = CASE) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/rca/c1']}>
        <CaseWorkspaceContext.Provider value={workspaceOf(rca, true)}>
          <Routes>
            <Route path="*" element={node} />
          </Routes>
        </CaseWorkspaceContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The open dialog: its title, the secondary button before the primary one, and Esc closes it. */
async function expectDialog(title: string, primary: string, secondary = 'Cancel', role: 'alertdialog' | 'dialog' = 'alertdialog') {
  const dialog = await screen.findByRole(role);
  expect(within(dialog).getByRole('heading', { name: title })).toBeInTheDocument();
  const buttons = within(dialog).getAllByRole('button').map((button) => button.textContent?.trim());
  expect(buttons.indexOf(secondary)).toBeGreaterThanOrEqual(0);
  expect(buttons.indexOf(secondary)).toBeLessThan(buttons.indexOf(primary));
  return dialog;
}

async function expectEscCloses(role: 'alertdialog' | 'dialog' = 'alertdialog') {
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole(role)).toBeNull());
}

/** Opens the header's More menu and picks an item. */
async function pickFromMore(item: string) {
  await userEvent.click(screen.getByRole('button', { name: 'More' }));
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

describe('RCA case shell dialogs: title, fields, buttons, Esc', () => {
  beforeEach(() => {
    actAs('SuperAdmin', 'u-1');
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    Element.prototype.scrollIntoView ??= () => undefined;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => json(reply(new URL(url).pathname))));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('Delete… (More, owner P03 D6): destructive confirm, one-line description, Cancel focused, Esc closes', async () => {
    renderInCase(<CaseMoreMenu />);
    await waitFor(() => expect(vi.mocked(globalThis.fetch).mock.calls.some(([url]) => String(url).endsWith('/links'))).toBe(true));
    await pickFromMore('Delete…');
    const dialog = await expectDialog('Delete this investigation?', 'Delete investigation');
    expect(within(dialog).getByRole('button', { name: 'Delete investigation' }).className).toMatch(/destructive/);
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(within(dialog).getByText(/analysis records are deleted with it/)).toBeInTheDocument();
    await expectEscCloses();
  });

  it('Accept and start monitoring… (header move): its confirm dialog names the move, Esc closes without moving', async () => {
    const fetch = vi.mocked(globalThis.fetch);
    renderInCase(<MoveButtons readiness={READINESS} />);
    fireEvent.click(screen.getByTestId('workflow-move-monitoring'));
    await expectDialog('Accept the investigation?', 'Accept and start monitoring', 'Cancel', 'dialog');
    await expectEscCloses('dialog');
    expect(fetch.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === 'POST')).toBe(false);
  });

  it('Request closure… asks the residual risk (required) in its dialog; Back to analysis… asks the reason; no text box stays open', async () => {
    const closing = { ...READINESS, status: 'Monitoring', next: [{ to: 'Closure Review', gates: ['closure_request'] }, { to: 'Analysis', gates: ['note'] }] } as unknown as RcaCaseReadinessView;
    renderInCase(<MoveButtons readiness={closing} />, { ...CASE, status: 'Monitoring' });
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByTestId('workflow-move-closure-review'));
    const request = await screen.findByTestId('workflow-dialog-closure-review');
    expect(within(request).getByLabelText(/Residual risk/)).toHaveAttribute('rows', '3');
    expect(within(request).getByTestId('workflow-confirm-closure-review')).toBeDisabled();
    fireEvent.change(within(request).getByLabelText(/Residual risk/), { target: { value: 'Spare seal kept on site' } });
    expect(within(request).getByTestId('workflow-confirm-closure-review')).toBeEnabled();
    await expectEscCloses('dialog');
    fireEvent.click(screen.getByTestId('workflow-move-analysis'));
    const back = await screen.findByTestId('workflow-dialog-analysis');
    expect(within(back).getByLabelText(/Reason/)).toBeInTheDocument();
    expect(within(back).getByTestId('workflow-confirm-analysis')).toBeDisabled();
  });

  it('Cancel with changes (Edit problem): destructive confirm with "Keep editing", Esc keeps the edits; Cancel before Save', async () => {
    renderInCase(<DefinitionPage />);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Edited title' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const dialog = await expectDialog('Discard your changes?', 'Discard changes', 'Keep editing');
    expect(within(dialog).getByRole('button', { name: 'Discard changes' }).className).toMatch(/destructive/);
    await expectEscCloses();
    expect(screen.getByLabelText('Title')).toHaveValue('Edited title');
    const header = screen.getByRole('heading', { level: 1, name: 'Edit problem' }).closest('header') as HTMLElement;
    expect(within(header).getAllByRole('button').map((button) => button.textContent)).toEqual(['Cancel', 'Save']);
  });

  it('Delete cause: destructive confirm naming the action, Esc closes', async () => {
    renderInCase(<CauseItem cause={CAUSE} canWrite onEdit={() => undefined} />);
    fireEvent.click(screen.getByTestId('delete-cause'));
    const dialog = await expectDialog('Delete this cause?', 'Delete cause');
    expect(within(dialog).getByRole('button', { name: 'Delete cause' }).className).toMatch(/destructive/);
    await expectEscCloses();
  });

  it('Dismiss the re-evaluation… (More on a recurring closed case): required labelled Reason focused on open, confirm disabled until written', async () => {
    renderInCase(<CaseMoreMenu />, { ...CASE, status: 'Closed' });
    await waitFor(() => expect(vi.mocked(globalThis.fetch).mock.calls.some(([url]) => String(url).includes('/rca-recommendations'))).toBe(true));
    await pickFromMore('Dismiss the re-evaluation…');
    const dialog = await expectDialog('Dismiss this recommendation?', 'Dismiss recommendation');
    expect(within(dialog).getByLabelText(/Reason/)).toHaveAttribute('rows', '3');
    await waitFor(() => expect(within(dialog).getByLabelText(/Reason/)).toHaveFocus());
    expect(within(dialog).getByRole('button', { name: 'Dismiss recommendation' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'Seasonal' } });
    expect(within(dialog).getByRole('button', { name: 'Dismiss recommendation' })).toBeEnabled();
    await expectEscCloses();
  });

  it('Add a link: titled parts (the card title belongs to the page, ruling 40), labelled h-9 controls; the Reason popover opens with its search and Esc closes it', async () => {
    renderInCase(<AddLinkForm rcaId="c1" />);
    expect(screen.getByRole('group', { name: 'What to link' })).toContainElement(screen.getByLabelText('Link'));
    expect(screen.getByRole('group', { name: 'Find it' })).toContainElement(screen.getByLabelText('Unit'));
    expect(screen.getByLabelText('Link').className).toMatch(/h-8/);
    expect(screen.getByLabelText('Unit').className).toMatch(/h-8/);
    expect(screen.getByTestId('link-reference').className).toMatch(/\bh-8\b/);
    fireEvent.change(screen.getByLabelText('Link'), { target: { value: 'work_order' } });
    expect(screen.getByRole('button', { name: 'Link' }).className).toMatch(/\bh-8\b/);
    fireEvent.change(screen.getByLabelText('Link'), { target: { value: 'event' } });
    expect(screen.getByLabelText('From')).toBeInTheDocument();
    expect(screen.getByLabelText('To')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: /Reason/ }));
    const popover = await screen.findByRole('dialog');
    expect(within(popover).getByPlaceholderText('Search code or name…')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('More (header, owner P03 D6): Export data and Copy link, Esc closes it', async () => {
    renderInCase(<CaseMoreMenu />);
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Evidence (CSV)' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Copy link' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Create investigation task' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});
