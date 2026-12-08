import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { DayView } from '@/api/v2/types/production-day';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { DayCertificationPanel } = await import('./day/day-certification-panel');

const confirmCertify = async () => fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Certify the day' }));

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const shift = (name: string) => ({ periodId: `p-${name}`, shiftName: name, utcStart: '2026-10-08T02:30:00.000Z', isExcluded: false, workflow: 'approved', revision: 1, submittedBy: 'preparer-1' });

const READY: DayView = {
  unitId: 'u1',
  localDate: '2026-10-08',
  state: 'ready',
  isDayGrain: false,
  lossBasis: 'computed',
  periods: [shift('A'), shift('B'), shift('C')],
  certification: null,
  rollup: [{ uom: 't', periods: 3, target: '3000', actual: '300', gap: '2700', attributed: '2700', residual: '0' }],
  codingGate: {
    mode: 'warn',
    target: '0.99',
    stops: 4,
    coded: 3,
    investigationPending: 0,
    uncoded: 1,
    codedRatio: '0.9',
    codedSeconds: '3240',
    stoppedSeconds: '3600',
    passes: false,
    issues: [{ code: 'CODING_COVERAGE_LOW', message: 'below', sliceId: null }],
    verification: { verified: 0, unverified: 4, failureDetailed: 0, validated: 0, unvalidated: 0 },
  },
};

describe('day certification panel (SME R2, owner decision 14 Oct)', () => {
  let posts: string[];
  beforeEach(() => {
    posts = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      if (init.method === 'POST') {
        posts.push(new URL(url).pathname);
        return json(200, { ...READY, state: 'certified' });
      }
      return json(200, READY);
    }));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin', 'user-1');
  });

  const wrap = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <DayCertificationPanel unitId="u1" localDate="2026-10-08" />
      </QueryClientProvider>,
    );

  it('plant management certifies a ready day; the roll-up is the server’s', async () => {
    actAs('manager_approver', 'manager-1');
    wrap();
    expect((await screen.findByTestId('day-rollup')).textContent).toContain('3 shifts');
    fireEvent.click(screen.getByTestId('day-certify'));
    await confirmCertify();
    await waitFor(() => expect(posts).toEqual(['/api/v2/production-days/u1/2026-10-08/certify']));
  });

  it('a historic shift day keeps its shift wording under a daily declared policy; a whole-day period reads per day', async () => {
    const DAILY_DECLARED = { lossBasis: 'declared', targetSource: 'declared', accountingProductId: null, stopsCrossCheck: true, identityTolerance: 0 };
    // P4 4.2b: the unit is on a production-day PLA cadence
    const DAY_CADENCE = { unitId: 'u1', date: '2026-10-08', lossBasis: 'declared', grain: 'day', cadenceRowId: 'g1' };
    let day: DayView = READY;
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      new URL(url).pathname.endsWith('/loss-accounting')
        ? json(200, { policyId: 'p', version: 2, unitId: null, effectiveFrom: '2026-10-01T00:00:00.000Z', notes: null, policy: DAILY_DECLARED, unit: DAY_CADENCE, anyDeclared: true })
        : json(200, day)));
    actAs('manager_approver', 'manager-1');
    const first = wrap();
    expect((await screen.findByTestId('day-rollup')).textContent).toContain('Day total (approved shifts)');
    first.unmount();
    day = { ...READY, isDayGrain: true, lossBasis: 'declared', periods: [shift('Day')], rollup: [{ ...READY.rollup[0], periods: 1 }] };
    wrap();
    expect((await screen.findByTestId('day-rollup')).textContent).toContain('Day total (approved period)');
  });

  it('Marun E2E: certifying asks for confirmation with the roll-up and the coding verdict', async () => {
    actAs('manager_approver', 'manager-1');
    wrap();
    fireEvent.click(await screen.findByTestId('day-certify'));
    const dialog = await screen.findByRole('alertdialog');
    const summary = within(dialog).getByTestId('day-certify-summary').textContent ?? '';
    expect(summary).toContain('Good 300.00 t of target 3,000.00 t');
    expect(summary).toContain('loss 2,700.00 t');
    expect(summary).toContain('residual 0.00 t');
    expect(within(dialog).getByTestId('day-coding-gate').textContent).toContain('shown as a warning');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(posts).toEqual([]);
  });

  it('SME D12: the server’s daily coding verdict is shown with the daily target', async () => {
    actAs('manager_approver', 'manager-1');
    wrap();
    const gate = await screen.findByTestId('day-coding-gate');
    expect(gate.getAttribute('data-mode')).toBe('warn');
    // UI review 10.6: one line named by its purpose, the verdict a badge (tone, glyph, word), no frame or bold title
    expect(gate.textContent).toBe('Day coding · Incomplete — shown as a warning · 4 stops, 1 uncoded · coded stop time 90 % (daily target 99 %, to certify the day)');
    const verdict = within(gate).getByTestId('day-coding-verdict');
    expect(verdict).toHaveAttribute('data-tone', 'warning');
    expect(verdict.querySelector('svg')).not.toBeNull();
    expect(gate.classList.contains('border')).toBe(false);
    expect(gate.querySelector('.font-medium')).toBeNull();
  });

  it('UI review 10.6: a day-grain day with one period — no period list, the day statement folded with its badge, the day verdict one line', async () => {
    const statement = { uom: 't', planned: '240', actual: '208', shortfall: '32', availability: '32', performance: '0', quality: '0', transitionWithinStandard: '0', transitionOverStandard: '0', transitionExcess: '0', idleNoDemand: '0', unaccountedClassified: '0', grossAttributed: '32', recovery: '0', recoveryVerified: true, netAccounted: '32', toleranceAdjustment: '0', unaccounted: '0', revisionState: 'approved' };
    const gate = { ...READY.codingGate, stops: 1, coded: 1, uncoded: 0, codedRatio: '1', passes: true, issues: [] };
    const day = { ...READY, isDayGrain: true, lossBasis: 'declared', periods: [shift('Day')], rollup: [{ ...READY.rollup[0], periods: 1 }], codingGate: gate, accounting: { statement, incomplete: 0 } };
    vi.stubGlobal('fetch', vi.fn(async () => json(200, day)));
    actAs('manager_approver', 'manager-1');
    wrap();
    const card = await screen.findByTestId('day-certification');
    expect(card.querySelector('ul')).toBeNull();
    expect(card).not.toHaveTextContent('Day: Approved');
    const folded = screen.getByTestId('day-statement').closest('details') as HTMLDetailsElement;
    expect(folded).not.toBeNull();
    expect(folded.open).toBe(false);
    const summary = folded.querySelector('summary') as HTMLElement;
    expect(summary).toHaveTextContent('Day accounting');
    expect(within(summary).getByTestId('statement-marker')).toHaveTextContent('Approved');
    // recapture fix: a flex summary loses the disclosure triangle, so nothing says the line opens (as "Raw calculation" does)
    expect(summary.className.split(/\s+/)).not.toContain('flex');
    expect(within(folded).getByRole('button', { name: 'About this card: Day accounting' })).toBeInTheDocument();
    const verdict = within(screen.getByTestId('day-coding-gate')).getByTestId('day-coding-verdict');
    expect(verdict).toHaveTextContent(/^Complete$/);
    expect(verdict).toHaveAttribute('data-tone', 'success');
    expect(screen.getByTestId('day-coding-gate')).toHaveTextContent('Day coding · Complete · 1 loss event, 0 uncoded · coded share of the shortfall 100 % (daily target 99 %, to certify the day)');
    // no frame inside the card: only badges and buttons keep their own outline
    const frames = [...card.querySelectorAll('div, section, p, details')].filter((el) => el.classList.contains('border') && !el.hasAttribute('data-tone'));
    expect(frames).toHaveLength(0);
    expect(screen.getByTestId('day-certify')).toBeInTheDocument();
  });

  it('UI review 10.6: a shift-grain day keeps its shift list and an open day statement', async () => {
    const statement = { uom: 't', planned: '3000', actual: '300', shortfall: '2700', availability: '2700', performance: '0', quality: '0', transitionWithinStandard: '0', transitionOverStandard: '0', transitionExcess: '0', idleNoDemand: '0', unaccountedClassified: '0', grossAttributed: '2700', recovery: '0', recoveryVerified: true, netAccounted: '2700', toleranceAdjustment: '0', unaccounted: '0', revisionState: 'approved' };
    vi.stubGlobal('fetch', vi.fn(async () => json(200, { ...READY, accounting: { statement, incomplete: 0 } })));
    actAs('manager_approver', 'manager-1');
    wrap();
    const card = await screen.findByTestId('day-certification');
    expect(within(card).getByText('A: Approved')).toBeInTheDocument();
    expect(screen.getByTestId('day-statement').closest('details')).toBeNull();
    expect(within(card).getByRole('heading', { name: 'Day accounting' })).toBeInTheDocument();
  });

  it('SuperAdmin certifies a day whose shifts they submitted', async () => {
    actAs('SuperAdmin', 'preparer-1');
    wrap();
    const button = await screen.findByTestId('day-certify');
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(button);
    await confirmCertify();
    await waitFor(() => expect(posts).toEqual(['/api/v2/production-days/u1/2026-10-08/certify']));
  });

  it('a submitter of a shift cannot certify the day, and the button says why (page 10 ruling 21)', async () => {
    actAs('manager_approver', 'preparer-1');
    wrap();
    const certify = await screen.findByTestId('day-certify');
    expect((certify as HTMLButtonElement).disabled).toBe(true);
    expect(certify).toHaveAccessibleDescription('You submitted a shift of this day; another manager certifies it.');
  });

  it('page 10 ruling 21: a titled card "Production day 8 Oct" with its state as tone, glyph and word, and one help button', async () => {
    actAs('manager_approver', 'manager-1');
    wrap();
    expect(await screen.findByRole('heading', { name: 'Production day 8 Oct' })).toBeInTheDocument();
    const state = screen.getByTestId('day-state');
    expect(state).toHaveTextContent('Ready to certify');
    expect(state).toHaveAttribute('data-tone', 'info');
    expect(state.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'About this card: Production day 8 Oct' })).toBeInTheDocument();
  });

  it('a day without an approved tolerance: "Plant rule not configured" inside the Production day panel, no verdict and no Certify (owner N4)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(422, {
      code: 'POLICY_NOT_APPROVED',
      message: 'Tolerance and coding gates is not configured: no approved version is in force. Sign off a version in Plant settings.',
      details: { kind: 'reconciliation_tolerance', unitId: 'u1' },
    })));
    actAs('manager_approver', 'manager-1');
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <MemoryRouter>
          <DayCertificationPanel unitId="u1" localDate="2026-10-08" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const panel = (await screen.findByRole('heading', { name: /Production day 8 Oct/ })).closest('section') as HTMLElement;
    await waitFor(() => expect(panel).toHaveTextContent('Plant rule not configured'));
    expect(panel).toHaveTextContent('Tolerance and coding gates');
    expect(within(panel).getByTestId('plant-rule-link')).toHaveAttribute('href', '/admin?tab=settings#plant-rule-reconciliation_tolerance');
    expect(screen.queryByTestId('day-certify')).toBeNull();
    expect(screen.queryByTestId('day-coding-gate')).toBeNull();
  });
});
