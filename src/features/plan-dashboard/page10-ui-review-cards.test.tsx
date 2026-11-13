import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { DETAIL, envelope, installPage10Server, json, recon, renderPage10, SLA, slice, type Json, type Page10Server } from './page10-test-kit';
import { viewport } from './page9-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PeriodPage } = await import('./period-page');

let server: Page10Server;
const BASE = '/plans/plan1/periods/p29';
const open = (path = BASE) => renderPage10(<PeriodPage />, path);
const reply = (suffix: string, body: unknown) => {
  server.replies[suffix] = () => json(body);
};
const FRAME = ['rounded-lg', 'border', 'bg-card', 'p-4'];
const GATE = { mode: 'warn', target: '0.95', stops: 1, coded: 1, investigationPending: 0, uncoded: 0, codedRatio: '1', codedSeconds: null, stoppedSeconds: null, passes: true, issues: [], verification: { verified: 1, unverified: 0, failureDetailed: 0, validated: 0, unvalidated: 0 } };
const RESTATEMENT = {
  periodId: 'p29', revision: 2, lifecycle: 'in_review', afterClose: false, supersededRevision: 1, operationalEffectiveDate: '2026-10-29', posting: null,
  totals: [{ uom: 't', figures: { actual: { old: '210', new: '208', delta: '-2' } } }], actuals: [], lines: [],
};
const LOSS_VALUE = envelope({ metric: 'contribution_margin', view: 'contribution_margin', label: 'Contribution margin', defaultView: true, valuationStatus: 'approved', approvedPeriods: 1, periods: 1, ledger: 'plan', groupBy: 'kind', basis: 'x', groups: [], total: { key: 'total', label: 'Total', currencies: [{ currency: 'USD', amount: '5120', nativeAmount: '5120', status: 'valued', reasons: [] }], unvalued: [] }, calculationRunIds: [] });
const action = (patch: Json): Json => ({ id: 'a1', revisionId: 'rev2', action: 'approve', fromLifecycle: 'in_review', toLifecycle: 'approved', actorId: 'sara', service: null, reason: 'checked against the OT log', submittedHash: 'h', correlationId: null, at: '2026-10-29T07:04:00.000Z', ...patch });

/** Every card title of the tab (dialogs closed) sits in a framed card. */
async function expectFramedCards(path: string, titles: string[]) {
  const page = open(path);
  for (const name of titles) expect(await screen.findByRole('heading', { level: 3, name })).toBeInTheDocument();
  const headings = [...screen.getByTestId('period-detail').querySelectorAll('h3')];
  expect(headings.length).toBeGreaterThanOrEqual(titles.length);
  for (const heading of headings) expect(heading.closest('section'), heading.textContent ?? '').toHaveClass(...FRAME);
  page.unmount();
}

describe('page 10 UI review — one card look (10.4 X20, 10.12)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  const TABS: ReadonlyArray<[string, string[]]> = [
    ['', ['Accounting result', 'Loss lines (plan ledger)', 'Waterfall · plan ledger']],
    ['/actuals', ['Actuals', 'Actuals adjustments', 'Product dispositions']],
    ['/review', ['Approval', 'Production loss coding', 'Deadlines', 'Restatement of approved revision 1', 'Production day 29 Oct']],
    ['/value', ['Loss value · Contribution margin']],
    ['/history', ['Revision history', 'Change proposals', 'Export approved loss lines']],
  ];
  for (const [path, titles] of TABS) {
    it(`10.4 · every card of ${path || '/'} is a framed card, its title, badge and help inside the frame`, async () => {
      server.reconciliation = () => json(recon({ codingGate: GATE }, { lifecycle: 'in_review', supersedesId: 'rev1' }));
      reply('/production-periods/p29/sla', { ...SLA, sla: { ...(SLA.sla as Json), stage: 'approval' } });
      reply('/production-periods/p29/restatement', RESTATEMENT);
      reply('/reports/loss-value', LOSS_VALUE);
      await expectFramedCards(`${BASE}${path}`, titles);
      // the first render of a file loads the lazy cards (waterfall, history): slow under a loaded run, not a defect
    }, 15_000);
  }

  it('recapture fix (D10) · each History & exports card has its one help button in its head', async () => {
    server.reconciliation = () => json(recon({}, { lifecycle: 'approved' }));
    open(`${BASE}/history`);
    for (const title of ['Revision history', 'Change proposals', 'Export approved loss lines']) {
      const heading = await screen.findByRole('heading', { name: title });
      const head = heading.closest('[data-testid="section-head"]') as HTMLElement;
      expect(within(head).getAllByRole('button', { name: `About this card: ${title}` })).toHaveLength(1);
    }
  }, 15_000);

  it('10.4 · “Accounting result” once, sharing its head with its help; the restatement has its own help', async () => {
    server.reconciliation = () => json(recon({}, { lifecycle: 'in_review', supersedesId: 'rev1' }));
    reply('/production-periods/p29/restatement', RESTATEMENT);
    const first = open();
    const card = await screen.findByTestId('reconciliation-summary');
    expect(within(card).getAllByText('Accounting result')).toHaveLength(1);
    const head = within(card).getByTestId('section-head');
    expect(head).toContainElement(within(card).getByRole('heading', { name: 'Accounting result' }));
    expect(head).toContainElement(within(card).getByRole('button', { name: 'About this card: Accounting result' }));
    expect(card).toContainElement(screen.getByTestId('loss-statement'));
    first.unmount();
    open(`${BASE}/review`);
    const restatement = await screen.findByTestId('restatement-panel');
    expect(within(restatement).getByRole('button', { name: 'About this card: Restatement of approved revision 1' })).toBeInTheDocument();
    expect(restatement).toHaveClass(...FRAME);
  });

  it('10.12 · empty adjustments and dispositions: one plain line each, no “No data” heading', async () => {
    open(`${BASE}/actuals`);
    const adjustments = await screen.findByText('No adjustments for this period.');
    const dispositions = await screen.findByText('No dispositions recorded for this period.');
    for (const line of [adjustments, dispositions]) {
      expect(line.tagName).toBe('P');
      expect(line).toHaveClass('text-muted-foreground');
      expect(line.closest('[role="alert"]')).toBeNull();
    }
    expect(screen.queryByText('No data')).toBeNull();
  });
});

describe('page 10 UI review — phones (10.9 X16, 10.11)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('10.9 · below 640 px each history row is one stacked cell: when, action and by, then the state, then the reason', async () => {
    viewport(390);
    reply('/production-periods/p29/approval-actions', { items: [action({}), action({ id: 'a0', action: 'submit', fromLifecycle: 'draft', toLifecycle: 'in_review', actorId: 'leila', reason: null, at: '2026-10-29T03:41:00.000Z' })], nextCursor: null });
    open(`${BASE}/history`);
    const history = await screen.findByTestId('revision-history');
    const rows = await within(history).findAllByTestId('history-row');
    expect(within(history).getAllByRole('columnheader')).toHaveLength(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('29 Oct 10:34');
    expect(rows[0]).toHaveTextContent('Approved');
    await waitFor(() => expect(rows[0]).toHaveTextContent('Sara Accountant'));
    expect(within(rows[0]).getByTestId('history-state')).toHaveTextContent('In review → Approved');
    expect(within(rows[0]).getByTestId('history-state')).toHaveClass('text-muted-foreground');
    expect(within(rows[0]).getByTestId('history-reason')).toHaveTextContent('checked against the OT log');
    expect(within(rows[0]).getByTestId('history-action')).toHaveAttribute('data-action', 'approve');
    expect(within(rows[1]).queryByTestId('history-reason')).toBeNull();
  });

  it('10.9 · from 640 px the table keeps its five columns', async () => {
    reply('/production-periods/p29/approval-actions', { items: [action({})], nextCursor: null });
    open(`${BASE}/history`);
    const history = await screen.findByTestId('revision-history');
    await waitFor(() => expect(within(history).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['When', 'Action', 'State', 'By', 'Reason']));
  });

  it('10.11 · the checks read like statement rows on a phone; no rule above them when nothing sits above', async () => {
    server.reconciliation = () => json(recon({ slices: [slice([], { overAccounted: '0', overproduction: '0', tolerance: '0' })] }));
    open();
    const checks = await screen.findByTestId('slice-checks');
    expect(checks).not.toHaveClass('border-t');
    for (const key of ['overAccounted', 'overproduction', 'tolerance']) {
      const figure = within(checks).getByTestId(`figure-${key}`);
      expect(figure).toHaveClass('flex', 'justify-between', 'sm:block');
      expect(figure.querySelector('dd')).toHaveClass('tabular-nums', 'text-right');
    }
    const lead = within(checks).getByText('Checks').parentElement as HTMLElement;
    expect(lead).toContainElement(within(checks).getByText('Tolerance: none'));
  });
});

describe('page 10 UI review — history words (10.16)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('10.16 · the By cell says “You” for the user’s own action', async () => {
    actAs('production_accountant', 'sara');
    reply('/production-periods/p29/approval-actions', { items: [action({})], nextCursor: null });
    reply('/production-periods/p29', envelope(DETAIL));
    open(`${BASE}/history`);
    const history = await screen.findByTestId('revision-history');
    await waitFor(() => expect(within(history).getByRole('cell', { name: 'You' })).toBeInTheDocument());
  });
});
