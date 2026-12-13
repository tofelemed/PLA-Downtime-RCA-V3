import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { actAs } from '@/test/acting-user';
import { installPage10Server, json, P28, P29, PLAN, recon, renderPage10, slice, summaryOf, type Json, type Page10Server } from './page10-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PeriodPage } = await import('./period-page');

let server: Page10Server;
const BASE = '/plans/plan1/periods/p29';
const open = (path = BASE) => renderPage10(<PeriodPage />, path);
const ready = () => screen.findByTestId('loss-statement');
const reply = (suffix: string, body: unknown) => {
  server.replies[suffix] = () => json(body);
};
const action = (patch: Json): Json => ({ id: 'a1', revisionId: 'rev2', action: 'approve', fromLifecycle: 'in_review', toLifecycle: 'approved', actorId: 'sara', service: null, reason: null, submittedHash: 'h', correlationId: null, at: '2026-10-29T07:04:00.000Z', ...patch });

describe('page 10 UI review — residual state and stale words (10.1 X22, 10.3 X21)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('10.1 (P02) · the summary’s “Balanced” with no state flag, once, in the row of labels', async () => {
    server.reconciliation = () => json(recon({ slices: [slice([])] }));
    open();
    await ready();
    const state = await screen.findByTestId('residual-state');
    expect(state).toHaveTextContent('Balanced');
    expect(state).toHaveAttribute('data-tone', 'success');
    expect(screen.getByTestId('period-labels')).toContainElement(state);
    expect(screen.getAllByTestId('residual-state')).toHaveLength(1);
  });

  it('10.1 · “Within tolerance” where the flags say unaccounted, also in the approve dialog; read on the band’s revision', async () => {
    const user = userEvent.setup();
    server.reconciliation = () => json(recon({ slices: [slice(['unaccounted'], { residual: '0.4', tolerance: '0.5' })] }, { lifecycle: 'in_review' }));
    server.summary = () => [summaryOf(P29, 'within_tolerance')];
    open();
    await user.click(await screen.findByTestId('wf-approve'));
    const dialog = await screen.findByRole('alertdialog');
    const state = await within(dialog).findByTestId('residual-state');
    expect(state).toHaveTextContent('Within tolerance');
    expect(state).toHaveAttribute('data-tone', 'success');
    expect(document.querySelector('[data-testid="residual-state"][data-state="unaccounted"]')).toBeNull();
    const reads = server.calls.filter((url) => url.pathname.endsWith('/period-summaries') && !url.searchParams.get('sort') && url.searchParams.get('limit') !== '1');
    expect(reads.length).toBeGreaterThan(0);
    for (const read of reads) expect([read.searchParams.get('from'), read.searchParams.get('to'), read.searchParams.getAll('unitIds')]).toEqual([P29.utcStart, P29.utcEnd, ['u1']]);
  });

  it('10.1 · the approved revision reads the approved summary', async () => {
    server.summary = (view) => [summaryOf(P29, view === 'approved' ? 'balanced' : 'unaccounted')];
    open(`${BASE}?view=approved`);
    await ready();
    expect(await screen.findByTestId('residual-state')).toHaveTextContent('Balanced');
  });

  it('10.3 · the stale note says the trigger once, in words; the history reason likewise, without codes', async () => {
    const sentence = 'inputs changed after submission (loss_event_changed)';
    server.reconciliation = () => json(recon({}, { lifecycle: 'in_review', isStale: true, staleReason: sentence }));
    reply('/production-periods/p29/approval-actions', { items: [action({ id: 's1', action: 'stale', fromLifecycle: 'in_review', toLifecycle: 'in_review', actorId: null, service: 'accounting-run', reason: sentence })], nextCursor: null });
    const first = open();
    await ready();
    const note = within(screen.getByTestId('period-notes')).getByText(/^Inputs changed after submission/).closest('[role="status"]') as HTMLElement;
    expect(note).toHaveTextContent('Inputs changed after submission (loss event changed): recompute and resubmit.');
    first.unmount();
    open(`${BASE}/history`);
    const history = await screen.findByTestId('revision-history');
    await waitFor(() => expect(history).toHaveTextContent('Inputs changed after submission (loss event changed)'));
    for (const cell of within(history).getAllByRole('cell')) expect(cell.textContent).not.toContain('_');
  });
});

describe('page 10 UI review — no command for the role, nothing in the header (10.2, P02 D3)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  const COMMANDS = ['wf-submit', 'wf-approve', 'wf-reject', 'wf-recompute', 'wf-revise'];

  for (const [role, id] of [['production_engineer', 'leila'], ['reliability_engineer', 'farid'], ['quality_approver', 'neda']] as const) {
    it(`10.2 · ${id} on revision 2 approved: no workflow command and no empty box`, async () => {
      actAs(role, id);
      open();
      await screen.findByTestId('period-labels');
      for (const testId of COMMANDS) expect(screen.queryByTestId(testId)).toBeNull();
      expect(screen.queryByTestId('workflow-bar')).toBeNull();
      expect(screen.queryByText('No action for your role on this revision.')).toBeNull();
    });
  }

  it('10.2 · reza may reopen: the primary command in the header', async () => {
    actAs('manager_approver', 'reza');
    open();
    expect(await screen.findByRole('button', { name: 'Reopen…' })).toHaveAttribute('data-testid', 'wf-revise');
  });
});

describe('page 10 UI review — a period outside its plan’s window (owner 10.10)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  const P30: Json = { ...P29, periodId: 'p30', utcStart: P29.utcEnd, utcEnd: '2026-10-30T20:30:00.000Z', localDate: '2026-10-30' };

  it('10.10 (P02) · a period outside its plan’s window says so once, in the row of labels, with the plan’s dates', async () => {
    const version = { ...(PLAN.version as object), validFrom: '2026-10-16T20:30:00.000Z', validTo: '2026-10-18T20:30:00.000Z' };
    server.plan = () => json({ ...PLAN, version });
    server.rows = { list: [P30, P29, P28], older: [P28], newer: [P30] };
    open();
    await ready();
    const outside = await screen.findByTestId('period-outside-plan');
    expect(outside).toHaveTextContent('Outside the plan’s window (17 – 18 Oct 2026)');
    expect(screen.getByTestId('period-labels')).toContainElement(outside);
    expect(screen.getAllByText(/outside the plan/i)).toHaveLength(1);
    expect(screen.queryByTestId('period-next')).toBeNull();
    expect(screen.queryByTestId('period-prev')).toBeNull();
  });

  it('10.10 · inside the window nothing changes: no outside label', async () => {
    server.rows = { list: [P29, P28], older: [P28], newer: [] };
    open();
    await ready();
    expect(await screen.findByTestId('period-plan-label')).toBeInTheDocument();
    expect(screen.queryByTestId('period-outside-plan')).toBeNull();
  });
});
