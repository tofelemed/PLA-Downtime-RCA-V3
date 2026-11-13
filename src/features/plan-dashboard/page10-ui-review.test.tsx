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

  it('10.1 · the summary’s “Balanced” with no state flag, once, in the Accounting result head', async () => {
    server.reconciliation = () => json(recon({ slices: [slice([])] }));
    open();
    await ready();
    const state = await screen.findByTestId('residual-state');
    expect(state).toHaveTextContent('Balanced');
    expect(state).toHaveAttribute('data-tone', 'success');
    const card = screen.getByTestId('reconciliation-summary');
    expect(within(card).getByTestId('section-head')).toContainElement(state);
    expect(within(card).getByRole('heading', { name: 'Accounting result' })).toBeInTheDocument();
    expect(screen.getAllByTestId('residual-state')).toHaveLength(1);
  });

  it('10.1 · “Within tolerance” where the flags say unaccounted, also in the approve dialog; read on the band’s revision', async () => {
    const user = userEvent.setup();
    server.reconciliation = () => json(recon({ slices: [slice(['unaccounted'], { residual: '0.4', tolerance: '0.5' })] }, { lifecycle: 'in_review' }));
    server.summary = () => [summaryOf(P29, 'within_tolerance')];
    open(`${BASE}/review`);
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
    const note = screen.getByText(/^Inputs changed after submission/).closest('[role="status"]') as HTMLElement;
    expect(note).toHaveTextContent('Inputs changed after submission (loss event changed): recompute and resubmit.');
    first.unmount();
    open(`${BASE}/history`);
    const history = await screen.findByTestId('revision-history');
    await waitFor(() => expect(history).toHaveTextContent('Inputs changed after submission (loss event changed)'));
    for (const cell of within(history).getAllByRole('cell')) expect(cell.textContent).not.toContain('_');
  });
});

describe('page 10 UI review — the Approval card says when nothing applies (10.2)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  for (const [role, id] of [['production_engineer', 'leila'], ['reliability_engineer', 'farid'], ['quality_approver', 'neda']] as const) {
    it(`10.2 · ${id} on revision 2 approved: one muted line, no empty box`, async () => {
      actAs(role, id);
      open(`${BASE}/review`);
      const box = await screen.findByTestId('workflow-bar');
      expect(box).toHaveTextContent('No action for your role on this revision.');
      expect(within(box).queryAllByRole('button')).toHaveLength(0);
    });
  }

  it('10.2 · reza may reopen: the command, no such line', async () => {
    actAs('manager_approver', 'reza');
    open(`${BASE}/review`);
    const box = await screen.findByTestId('workflow-bar');
    expect(within(box).getByRole('button', { name: 'Reopen for revision…' })).toBeInTheDocument();
    expect(box).not.toHaveTextContent('No action for your role');
  });
});

describe('page 10 UI review — a period outside its plan’s window (owner 10.10)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  const P30: Json = { ...P29, periodId: 'p30', utcStart: P29.utcEnd, utcEnd: '2026-10-30T20:30:00.000Z', localDate: '2026-10-30' };

  it('10.10 · both steps read the unit’s periods by date, each without its far bound; the foot strip says it once', async () => {
    const version = { ...(PLAN.version as object), validFrom: '2026-10-16T20:30:00.000Z', validTo: '2026-10-18T20:30:00.000Z' };
    server.plan = () => json({ ...PLAN, version });
    server.rows = { list: [P30, P29, P28], older: [P28], newer: [P30] };
    open();
    await ready();
    expect(await screen.findByLabelText('Newer period: 30 Oct · Day')).toHaveAttribute('href', '/plans/plan1/periods/p30');
    expect(await screen.findByLabelText('Older period: 28 Oct · Day')).toHaveAttribute('href', '/plans/plan1/periods/p28');
    const steps = server.calls.filter((url) => url.pathname.endsWith('/period-summaries') && url.searchParams.get('limit') === '1');
    const older = steps.filter((url) => url.searchParams.get('sort') === '-utcStart');
    const newer = steps.filter((url) => !url.searchParams.get('sort'));
    for (const call of older) expect([call.searchParams.get('from'), call.searchParams.get('to')]).toEqual([null, P29.utcStart]);
    for (const call of newer) expect([call.searchParams.get('from'), call.searchParams.get('to')]).toEqual([P29.utcEnd, null]);
    expect(older.length).toBeGreaterThan(0);
    expect(newer.length).toBeGreaterThan(0);
    const strip = await screen.findByTestId('period-foot-strip');
    await waitFor(() => expect(strip).toHaveTextContent('outside the plan’s window (17 – 18 Oct 2026)'));
    expect(strip.textContent?.match(/outside the plan/g)).toHaveLength(1);
  });

  it('10.10 · inside the window nothing changes: plan-bound steps and no outside note', async () => {
    server.rows = { list: [P29, P28], older: [P28], newer: [] };
    open();
    await ready();
    const newer = await screen.findByTestId('period-next');
    expect(newer).toHaveAttribute('title', 'No newer period of this unit in the plan');
    expect(await screen.findByTestId('period-foot-strip')).not.toHaveTextContent('outside the plan');
    expect(P28.periodId).toBe('p28');
  });
});
