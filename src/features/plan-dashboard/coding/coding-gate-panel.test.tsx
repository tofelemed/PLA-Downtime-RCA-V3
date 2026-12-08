import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import type { CodingGateView } from '@/api/v2/types/stop-coding';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CodingGatePanel } = await import('./coding-gate-panel');

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

const GATE: CodingGateView = {
  mode: 'warn',
  target: '0.95',
  stops: 3,
  coded: 1,
  investigationPending: 1,
  uncoded: 1,
  codedRatio: '0.8',
  codedSeconds: '4800',
  stoppedSeconds: '6000',
  passes: false,
  issues: [
    { code: 'STOPS_UNCODED', message: '1 stop(s)', sliceId: null },
    { code: 'CODING_COVERAGE_LOW', message: 'below', sliceId: null },
  ],
  verification: { verified: 0, unverified: 3, failureDetailed: 1, validated: 0, unvalidated: 1 },
};

/** Every stop coded (re-test N8: the shift is verified only then). */
const CODED: CodingGateView = { ...GATE, coded: 2, uncoded: 0, issues: [GATE.issues[1]] };

const view = (gate: CodingGateView | undefined) =>
  ({ periodId: 'p1', unitId: 'u1', utcStart: '2026-10-15T06:00:00.000Z', utcEnd: '2026-10-15T14:00:00.000Z', codingGate: gate }) as unknown as ReconciliationView;

/** SME D12 / D13: the server's gate verdict and verification counts on the period page, bulk verify of the shift. */
describe('coding gate panel (SME D12 / D13)', () => {
  let bodies: unknown[];
  let outcome: unknown;
  const wrap = (node: ReactNode) =>
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{node}</QueryClientProvider>
      </MemoryRouter>,
    );

  beforeEach(() => {
    bodies = [];
    outcome = { done: ['e1', 'e2'], doneByKind: { stops: 2, lossEvents: 0 }, skipped: [{ eventId: 'e3', reason: 'NOT_CODED' }], at: '2026-10-15T06:00:00.000Z' };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        bodies.push(init.body ? JSON.parse(String(init.body)) : null);
        return json(outcome);
      }),
    );
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin', 'user-1');
  });

  it('shows the warn verdict, the failed rules and what waits for verification', () => {
    actAs('viewer');
    wrap(<CodingGatePanel view={view(GATE)} />);
    const panel = screen.getByTestId('coding-gate');
    expect(panel.dataset.mode).toBe('warn');
    // page 10 ruling 21: the verdict is a badge on the card's title — a warning-mode gap is a warning
    expect(screen.getByTestId('coding-gate-verdict')).toHaveTextContent(/^Incomplete — shown as a warning$/);
    expect(screen.getByTestId('coding-gate-verdict')).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByRole('heading', { name: 'Stop coding' })).toBeInTheDocument();
    expect(panel.textContent).toContain('80 %');
    // UI review 10.6: the shift's target names its rule, beside the day's "to certify the day"
    expect(panel.textContent).toContain('(target 95 %, to submit)');
    expect(screen.getByTestId('coding-gate-issues').querySelectorAll('li')).toHaveLength(2);
    expect(screen.getByTestId('coding-verification').textContent).toContain('waiting: 3');
    expect(screen.queryByTestId('verify-shift')).toBeNull();
  });

  it('a block gate says the submission is blocked; nothing to show without stops', () => {
    const { unmount } = wrap(<CodingGatePanel view={view({ ...GATE, mode: 'block' })} />);
    expect(screen.getByTestId('coding-gate-verdict')).toHaveTextContent(/^Incomplete — submission is blocked$/);
    expect(screen.getByTestId('coding-gate-verdict')).toHaveAttribute('data-tone', 'danger');
    unmount();
    wrap(<CodingGatePanel view={view({ ...GATE, stops: 0 })} />);
    expect(screen.queryByTestId('coding-gate')).toBeNull();
  });

  it('UI review 10.5: the badge says the verdict only; the card title is said once (declared and computed)', () => {
    const { unmount } = wrap(<CodingGatePanel view={view({ ...GATE, passes: true, issues: [] })} />);
    expect(screen.getByTestId('coding-gate-verdict')).toHaveTextContent(/^Complete$/);
    expect(screen.getAllByText(/Stop coding/)).toHaveLength(1);
    unmount();
    wrap(<CodingGatePanel view={view({ ...GATE, passes: true, issues: [] })} declared />);
    expect(screen.getByTestId('coding-gate-verdict')).toHaveTextContent(/^Complete$/);
    expect(screen.getAllByText(/Production loss coding/)).toHaveLength(1);
    expect(screen.getByTestId('coding-gate').closest('section')).toHaveClass('rounded-lg', 'border', 'bg-card');
    expect(screen.getByTestId('coding-gate')).not.toHaveClass('border');
  });

  it('E-7: the uncoded count opens the Event Hub on the period\'s uncoded stops of the unit', () => {
    actAs('viewer');
    wrap(<CodingGatePanel view={view(GATE)} />);
    const link = screen.getByTestId('coding-gate-uncoded-link');
    expect(link).toHaveTextContent('1 stop uncoded');
    const target = new URL(link.getAttribute('href') ?? '', 'http://test');
    expect(target.pathname).toBe('/events');
    expect(Object.fromEntries(target.searchParams)).toEqual({
      from: '2026-10-15T06:00:00.000Z', to: '2026-10-15T14:00:00.000Z', window: 'This period', units: 'u1', kinds: 'downtime', coding: 'uncoded',
    });
  });

  it('E-7: verifying the shift asks first, stating how many stops wait; cancel sends nothing', async () => {
    actAs('production_engineer');
    wrap(<CodingGatePanel view={view(CODED)} />);
    fireEvent.click(screen.getByTestId('verify-shift'));
    expect(await screen.findByRole('alertdialog', { name: 'Verify 3 stops of this shift?' })).toBeInTheDocument();
    const review = screen.getByTestId('verify-shift-review-link');
    expect(review).toHaveTextContent('Review the 3 stops waiting for verification');
    const target = new URL(review.getAttribute('href') ?? '', 'http://test');
    expect(target.searchParams.get('verified')).toBe('not_verified');
    expect(target.searchParams.get('coding')).toBeNull();
    expect(target.searchParams.get('units')).toBe('u1');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(bodies).toHaveLength(0);
  });

  it('re-test N8: with an uncoded stop the shift cannot be verified; the button says to code it first', () => {
    actAs('production_engineer');
    wrap(<CodingGatePanel view={view(GATE)} />);
    const button = screen.getByTestId('verify-shift');
    expect(button).toBeDisabled();
    expect(document.getElementById(button.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Code the stop first');
  });

  it('a production engineer verifies the shift and sees what was skipped', async () => {
    actAs('production_engineer');
    wrap(<CodingGatePanel view={view(CODED)} />);
    fireEvent.click(screen.getByTestId('verify-shift'));
    fireEvent.click(await screen.findByRole('button', { name: 'Verify 3 stops' }));
    await waitFor(() => expect(screen.getByTestId('verify-outcome').textContent).toContain('2 verified, 1 skipped'));
    expect(bodies[0]).toEqual({ periodId: 'p1' });
  });

  it('declared: with the day’s loss event uncoded the button says to code the loss event first', () => {
    actAs('production_engineer');
    wrap(<CodingGatePanel view={view({ ...GATE, stops: 1, coded: 0, investigationPending: 0, uncoded: 1 })} declared />);
    const button = screen.getByTestId('verify-shift');
    expect(button).toBeDisabled();
    const reason = document.getElementById(button.getAttribute('aria-describedby') ?? '');
    expect(reason).toHaveTextContent('Code the loss event first');
    expect(reason).not.toHaveTextContent('stop');
  });

  it('declared: the result names the loss event and the stops the server verified', async () => {
    actAs('production_engineer');
    outcome = { done: ['l1', 's1', 's2'], doneByKind: { stops: 2, lossEvents: 1 }, skipped: [], at: '2026-10-28T06:00:00.000Z' };
    wrap(<CodingGatePanel view={view({ ...CODED, stops: 1, coded: 1, investigationPending: 0, verification: { ...CODED.verification, unverified: 1 } })} declared />);
    fireEvent.click(screen.getByTestId('verify-shift'));
    fireEvent.click(await screen.findByRole('button', { name: 'Verify 1 loss event' }));
    await waitFor(() => expect(screen.getByTestId('verify-outcome').textContent).toBe('1 loss event and 2 stops verified'));
  });
});
