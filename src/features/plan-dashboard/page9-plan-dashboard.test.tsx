import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PlanDashboardPage } = await import('./plan-dashboard-page');

type Json = Record<string, unknown>;

const versionOf = (planId: string, unitId: string, validFrom: string, validTo: string): Json => ({
  id: `v-${planId}`, planId, version: 1, unitId, validFrom, validTo, basis: 'quantity', headerTarget: '224', approvalState: 'approved',
  periodsGeneratedAt: '2026-10-16T10:00:00.000Z', slices: [],
});
const planOf = (id: string, name: string, unitId: string, [validFrom, validTo]: [string, string]): Json => ({ id, name, currentVersion: 1, version: versionOf(id, unitId, validFrom, validTo) });

const PLAN1 = planOf('plan1', 'Extruder1 HD5502 — 17 Oct 2026', 'u1', ['2026-10-17T02:30:00.000Z', '2026-10-18T02:30:00.000Z']);
const PLAN0 = planOf('plan0', 'Extruder1 HD5502 — 16 Oct 2026', 'u1', ['2026-10-16T02:30:00.000Z', '2026-10-17T02:30:00.000Z']);
const PLAN2 = planOf('plan2', 'Extruder1 HD5502 — 18 Oct 2026', 'u1', ['2026-10-18T02:30:00.000Z', '2026-10-19T02:30:00.000Z']);
const PLANX = planOf('planX', 'Extruder2 — 17 Oct 2026', 'u2', ['2026-10-17T02:30:00.000Z', '2026-10-18T02:30:00.000Z']);
const PLANS: Record<string, Json> = { plan1: PLAN1, plan0: PLAN0, plan2: PLAN2, planX: PLANX };
const U1 = { id: 'u1', name: 'HDPE Extruder 1' };
const U2 = { id: 'u2', name: 'EXT-Line2' };

const DONE_SLA = {
  stage: 'done', submitDueAt: '2026-10-18T14:30:00.000Z', approveDueAt: '2026-10-19T02:30:00.000Z', dueAt: null, overdue: false, ageSeconds: 0, pausedSeconds: 0,
  onHold: false, escalationLevel: 0, escalatedTo: null, rejections: 0, rejectionEscalated: false, dayEnd: '2026-10-18T02:30:00.000Z', policyVersion: 1,
};
const figures = (actual: string, gap: string, patch: Json = {}): Json => ({
  uom: 't', target: '224', actual, gap, attributed: gap, toleranceAdjustment: '0', residual: '0', overAccounted: '0', overproduction: '0', tolerance: '0', residualState: 'balanced', flags: [], ...patch,
});
const row = ([periodId, shiftName, utcStart]: [string, string, string], plan: Json, patch: Json = {}): Json => ({
  periodId, unitId: 'u1', utcStart, utcEnd: utcStart, localDate: '2026-10-17', shiftName, isDayGrain: false, lossBasis: 'computed', isExcluded: false, exclusionKind: null,
  stateReadiness: 'reconciled', workflowState: 'approved', revision: null, publishedRevision: 1,
  run: { id: `run-${periodId}`, status: 'completed', startedAt: '2026-10-18T16:00:00.000Z', completedAt: '2026-10-18T16:09:00.000Z' },
  plan, coverageRatio: '1', qualityStates: ['complete'], productIds: [], sla: DONE_SLA, ...patch,
});
const ROW_A = row(['pA', 'A', '2026-10-17T02:30:00.000Z'], figures('189', '35'));
const ROW_B = row(['pB', 'B', '2026-10-17T10:30:00.000Z'], figures('223', '1'));
const ROW_C = row(['pC', 'C', '2026-10-17T18:30:00.000Z'], figures('209', '15'));

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

let rows: Json[];
let units: Json[];
let planReply: (id: string) => Response;
let calls: URL[];

function Probe() {
  const location = useLocation();
  return (
    <output data-testid="location" data-state={JSON.stringify(location.state ?? null)}>
      {location.pathname}
      {location.search}
    </output>
  );
}

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/plans/:planId" element={<><PlanDashboardPage /><Probe /></>} />
          <Route path="/plans/:planId/periods/:periodId" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const isPlanRead = (url: URL) => /\/production-plans\/plan1$/.test(url.pathname);
const location = () => screen.getByTestId('location');
const bodyRows = () => screen.getAllByTestId('period-row').map((marker) => marker.closest('tr') as HTMLElement);
const toneOf = (element: Element | null) => element?.closest('[data-tone]');

/** Each element comes after the one before it in the document. */
function expectInOrder(elements: Element[]) {
  elements.slice(1).forEach((element, index) => {
    expect(elements[index].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
}

describe('page 9 — Period accounting: plan dashboard', () => {
  beforeEach(() => {
    rows = [ROW_A, ROW_B, ROW_C];
    units = [U1];
    calls = [];
    planReply = (id) => (PLANS[id] ? json(PLANS[id]) : json({ code: 'NOT_FOUND', message: 'not found', correlationId: null, retryable: false }, 404));
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const parsed = new URL(String(url));
      calls.push(parsed);
      const one = /\/production-plans\/([^/]+)$/.exec(parsed.pathname);
      if (one) return planReply(one[1]);
      if (parsed.pathname.endsWith('/production-plans')) return json({ items: [PLAN1, PLAN0, PLAN2, PLANX], nextCursor: null });
      if (parsed.pathname.endsWith('/period-summaries')) return json({ items: rows, nextCursor: null });
      if (parsed.pathname.endsWith('/units')) return json({ items: units, nextCursor: null });
      return json({ items: [], nextCursor: null });
    }));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    actAs('SuperAdmin');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('1 · header is eyebrow and title; the tab title keeps the plan', async () => {
    renderAt('/plans/plan1');
    await screen.findAllByTestId('period-row');
    expect(screen.getByRole('heading', { level: 1, name: 'Period accounting' })).toBeInTheDocument();
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    expect(document.querySelector('nav[aria-label="Breadcrumb"]')).toBeNull();
    // no breadcrumb "Plans": the only one is the band's exit, named by its words since the ↗ became an icon (UI review X3)
    expect(screen.getAllByRole('link', { name: 'Plans' }).filter((link) => !link.closest('[data-testid="plan-band"]'))).toEqual([]);
    await waitFor(() => expect(document.title.startsWith('Extruder1 HD5502 — 17 Oct 2026 · period accounting')).toBe(true));
  });

  it('2 · band order: plan selector, steppers, meta and badge, filters, then the exits', async () => {
    renderAt('/plans/plan1');
    const band = await screen.findByRole('group', { name: 'Plan' });
    const select = within(band).getByRole('combobox', { name: 'Plan' });
    await waitFor(() => expect(select).toHaveAttribute('placeholder', 'Extruder1 HD5502 — 17 Oct 2026'));
    expect(band.querySelector('input, select, button, a')).toBe(select);
    const meta = await within(band).findByText('HDPE Extruder 1 · Version 1');
    const badge = within(band).getByTestId('version-state');
    expect(badge).toHaveAttribute('data-tone', 'success');
    expect(badge.querySelector('svg')).not.toBeNull();
    const links = within(band).getAllByRole('link');
    const [plan, list] = links.slice(-2);
    expect(plan).toHaveTextContent(/^Plan$/);
    expect(plan.querySelector('[data-exit-glyph]')).toHaveAttribute('aria-hidden', 'true');
    expect(plan).toHaveAttribute('href', '/planning/plans/plan1');
    expect(plan.className).toMatch(/\bborder\b/);
    expect(list).toHaveTextContent(/^Plans$/);
    expect(list.querySelector('[data-exit-glyph]')).toHaveAttribute('aria-hidden', 'true');
    expect(list).toHaveAttribute('href', '/planning');
    expectInOrder([
      select,
      within(band).getByRole('button', { name: 'Newer plan' }),
      within(band).getByRole('button', { name: 'Older plan' }),
      meta,
      badge,
      within(band).getByRole('combobox', { name: 'Workflow state' }),
      within(band).getByRole('combobox', { name: 'Unaccounted' }),
      within(band).getByRole('combobox', { name: 'Figures of' }),
      within(band).getByLabelText('Go to date'),
      plan,
      list,
    ]);
  });

  it('X2 · on a phone the band is one button reading the plan, its unit and version; the sheet holds the controls and exits', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: 390 >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    renderAt('/plans/plan1');
    await userEvent.click(await within(await screen.findByRole('group', { name: 'Plan' })).findByRole('button', { name: 'Plan: Extruder1 HD5502 — 17 Oct 2026 · HDPE Extruder 1 · Version 1' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Plan' }));
    for (const name of ['Plan', 'Workflow state']) expect(sheet.getByRole('combobox', { name })).toBeInTheDocument();
    expect(sheet.getByRole('link', { name: /^Plans/ })).toHaveAttribute('href', '/planning');
  });

  it('3 · no tabs; ?tab=plan still shows the grid', async () => {
    renderAt('/plans/plan1?tab=plan');
    await waitFor(() => expect(screen.getAllByTestId('period-row')).toHaveLength(3));
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByTestId('tab-periods')).toBeNull();
    expect(screen.queryByTestId('tab-plan')).toBeNull();
    expect(screen.getByTestId('plan-foot-strip')).toBeInTheDocument();
  });

  it('4 · choosing a plan opens it with the same filters, without the date', async () => {
    const user = userEvent.setup();
    renderAt('/plans/plan1?state=draft&residual=above&view=approved&date=2026-10-17');
    await screen.findByRole('combobox', { name: 'Plan' });
    await user.click(screen.getByRole('button', { name: 'Open the plan list' }));
    const option = await screen.findByRole('option', { name: 'Extruder1 HD5502 — 18 Oct 2026' });
    const list = screen.getByRole('listbox', { name: 'Plan' });
    expect(list).toHaveAttribute('aria-multiselectable', 'false');
    expect(list.querySelectorAll('[role="option"] [aria-hidden]')).toHaveLength(0);
    await user.click(option);
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan2\?state=draft&residual=above&view=approved$/));
  });

  it('4 · with several units each option names its unit', async () => {
    const user = userEvent.setup();
    units = [U1, U2];
    renderAt('/plans/plan1');
    await screen.findByRole('combobox', { name: 'Plan' });
    await user.click(screen.getByRole('button', { name: 'Open the plan list' }));
    expect(await screen.findByRole('option', { name: 'Extruder1 HD5502 — 17 Oct 2026 · HDPE Extruder 1' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Extruder2 — 17 Oct 2026 · EXT-Line2' })).toBeInTheDocument();
  });

  it('5 · steppers step to the newer and older plan of the unit; disabled says why', async () => {
    const user = userEvent.setup();
    renderAt('/plans/plan1');
    const newer = await screen.findByRole('button', { name: 'Newer plan' });
    await waitFor(() => expect(newer).toBeEnabled());
    await user.click(newer);
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan2$/));
    const disabled = await screen.findByRole('button', { name: 'Newer plan' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Older plan' })).toBeEnabled());
    expect(disabled).toBeDisabled();
    expect(disabled).toHaveAttribute('title', 'No newer plan for this unit');
    expect(disabled).toHaveAccessibleDescription('No newer plan for this unit');
    await user.click(screen.getByRole('button', { name: 'Older plan' }));
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan1$/));
    await user.click(screen.getByRole('button', { name: 'Older plan' }));
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan0$/));
    expect(calls.some((url) => /\/production-plans\/planX$/.test(url.pathname))).toBe(false);
  });

  it('6 · the band stays while the plan loads or fails; Retry refetches; 404 detail only', async () => {
    const user = userEvent.setup();
    planReply = () => json({ code: 'INTERNAL_ERROR', message: 'boom', correlationId: 'c-1', retryable: false }, 500);
    const { unmount } = renderAt('/plans/plan1');
    expect(screen.getByRole('group', { name: 'Plan' })).toBeInTheDocument();
    const alert = await screen.findByRole('alert');
    expect(screen.getByRole('group', { name: 'Plan' })).toBeInTheDocument();
    const before = calls.filter(isPlanRead).length;
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(calls.filter(isPlanRead).length).toBe(before + 1));
    expect(screen.queryByText(/This plan has no versioned plan yet/)).toBeNull();
    unmount();
    planReply = () => json({ code: 'NOT_FOUND', message: 'not found', correlationId: 'c-2', retryable: false }, 404);
    renderAt('/plans/plan1');
    expect(await screen.findByText(/This plan has no versioned plan yet/)).toBeInTheDocument();
    expect(within(screen.getByRole('alert')).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('7 · one help button; the grid note and the rules are in the dialog', async () => {
    const user = userEvent.setup();
    renderAt('/plans/plan1');
    await screen.findAllByTestId('period-row');
    expect(screen.queryByRole('button', { name: 'About Production periods' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'About this card: Production periods' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'What it shows', 'How the figures fit together', 'Figures', 'Filters', 'Where the rows lead', 'When figures are missing', 'Data basis',
    ]);
    for (const text of ['Plan ledger', 'Gap = Target − Actual', 'Gap = Attributed + Tolerance adjustment + Unaccounted', 'bridge', 'lowest share', 'Above tolerance', 'Unaccounted, Over-accounted and Conflict']) {
      expect(dialog).toHaveTextContent(text);
    }
    expect(dialog.textContent).not.toMatch(/ISO 22400/);
  });

  it('7 · rows all declared: the help says OT declares the figures', async () => {
    const user = userEvent.setup();
    rows = [row(['pD', 'Day', '2026-10-16T20:30:00.000Z'], figures('189', '35'), { isDayGrain: true, lossBasis: 'declared' })];
    renderAt('/plans/plan1');
    await screen.findAllByTestId('period-row');
    await user.click(screen.getByRole('button', { name: 'About this card: Production periods' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('OT declares');
  });

  it('8 · unit once in the headings; per cell when rows differ', async () => {
    const { unmount } = renderAt('/plans/plan1');
    await screen.findAllByTestId('period-row');
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual(expect.arrayContaining(['Target (t)', 'Actual (t)', 'Gap (t)', 'Attributed (t)', 'Unaccounted (t)']));
    expect(screen.getAllByTestId('cell-target')[0]).toHaveTextContent(/^224\.00$/);
    unmount();
    rows = [ROW_A, row(['pK', 'B', '2026-10-17T10:30:00.000Z'], figures('223', '1', { uom: 'kg' }))];
    renderAt('/plans/plan1');
    await waitFor(() => expect(screen.getAllByTestId('period-row')).toHaveLength(2));
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toContain('Target');
    const targets = screen.getAllByTestId('cell-target');
    expect(targets[0]).toHaveTextContent('224.00 t');
    expect(targets[1]).toHaveTextContent('224.00 kg');
  });

  it('9 · Unaccounted: signed figure and a state badge, no red text', async () => {
    rows = [
      ROW_A,
      row(['pB', 'B', '2026-10-17T10:30:00.000Z'], figures('198', '26', { attributed: '14', residual: '12', residualState: 'unaccounted' })),
      row(['pC', 'C', '2026-10-17T18:30:00.000Z'], figures('209', '15', { residual: null, residualState: 'not_computable' })),
    ];
    renderAt('/plans/plan1');
    await waitFor(() => expect(screen.getAllByTestId('cell-residual')).toHaveLength(3));
    const [balanced, unaccounted, unknown] = screen.getAllByTestId('cell-residual');
    const badgeOf = (cell: HTMLElement) => cell.querySelector('[data-tone]');
    expect(balanced).toHaveTextContent('0.00');
    expect(badgeOf(balanced)).toHaveAttribute('data-tone', 'success');
    expect(badgeOf(balanced)).toHaveTextContent('Balanced');
    expect(badgeOf(balanced)?.querySelector('svg')).not.toBeNull();
    expect(unaccounted).toHaveTextContent('12.00');
    expect(badgeOf(unaccounted)).toHaveAttribute('data-tone', 'danger');
    expect(badgeOf(unknown)).toHaveAttribute('data-tone', 'neutral');
    expect(badgeOf(unknown)?.querySelector('svg')).toBeNull();
    for (const cell of [balanced, unaccounted, unknown]) expect(cell.outerHTML).not.toMatch(/text-destructive/);
  });

  it('10 · Workflow badge with tone and glyph', async () => {
    rows = [ROW_A, { ...ROW_B, workflowState: 'stale' }, { ...ROW_C, workflowState: 'draft' }];
    renderAt('/plans/plan1');
    await waitFor(() => expect(screen.getAllByTestId('period-row')).toHaveLength(3));
    const [approved, stale, draft] = bodyRows();
    const approvedBadge = toneOf(within(approved).getByText('Approved'));
    expect(approvedBadge).toHaveAttribute('data-tone', 'success');
    expect(approvedBadge?.querySelector('svg')).not.toBeNull();
    const staleBadge = toneOf(within(stale).getByText('In review (inputs changed)'));
    expect(staleBadge).toHaveAttribute('data-tone', 'warning');
    expect(staleBadge?.querySelector('svg')).not.toBeNull();
    const draftBadge = toneOf(within(draft).getByText('Draft'));
    expect(draftBadge).toHaveAttribute('data-tone', 'neutral');
    expect(draftBadge?.querySelector('svg')).toBeNull();
  });

  it('11 · Due and Calculated say each fact once', async () => {
    rows = [
      ROW_A,
      { ...ROW_B, workflowState: 'none', run: null, sla: { ...DONE_SLA, stage: 'waiting_for_data', onHold: true } },
      { ...ROW_C, workflowState: 'in_review', sla: { ...DONE_SLA, stage: 'review', dueAt: '2026-10-19T02:30:00.000Z' } },
    ];
    renderAt('/plans/plan1');
    await waitFor(() => expect(screen.getAllByTestId('cell-due')).toHaveLength(3));
    const [done, waiting, review] = screen.getAllByTestId('cell-due');
    expect(done).not.toHaveTextContent('Approved');
    expect(done).toHaveTextContent('—');
    expect(waiting.textContent?.match(/Waiting for data/g)).toHaveLength(1);
    expect(review).toHaveTextContent('To approve');
    expect(review).toHaveTextContent('19 Oct 06:00');
    const [rowA, rowB] = bodyRows();
    expect(within(rowA).getByText('18 Oct 19:39')).toBeInTheDocument();
    const lastCell = within(rowB).getAllByRole('cell').at(-1);
    expect(lastCell).toHaveTextContent(/^—$/);
    expect(document.body.textContent).not.toMatch(/Asia\/Tehran|\+03:30|not yet/);
  });

  it('12 · periods read "17 Oct · A"; the year only across a year', async () => {
    const { unmount } = renderAt('/plans/plan1');
    await waitFor(() => expect(screen.getAllByTestId('period-row')).toHaveLength(3));
    expect(screen.getAllByTestId('period-row').map((marker) => marker.textContent?.slice(0, 10))).toEqual(['17 Oct · A', '17 Oct · B', '17 Oct · C']);
    expect(screen.getByText('Open period 17 Oct · A.')).toBeInTheDocument();
    unmount();
    planReply = () => json(planOf('plan1', 'Extruder1 HD5502 — winter', 'u1', ['2025-12-20T02:30:00.000Z', '2026-01-10T02:30:00.000Z']));
    rows = [{ ...ROW_A, localDate: '2025-12-20', utcStart: '2025-12-20T02:30:00.000Z' }];
    renderAt('/plans/plan1');
    await waitFor(() => expect(screen.getByTestId('period-row').textContent?.startsWith('20 Dec 2025 · A')).toBe(true));
  });

  it('13 · a row opens the period on the grid\'s revision and hands back the filters', async () => {
    const { unmount } = renderAt('/plans/plan1?view=approved&state=approved');
    fireEvent.click((await screen.findAllByTestId('period-row'))[0]);
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan1\/periods\/pA\?view=approved$/));
    expect(JSON.parse(location().getAttribute('data-state') ?? 'null')).toEqual({ gridSearch: '?view=approved&state=approved' });
    unmount();
    renderAt('/plans/plan1?state=draft');
    fireEvent.click((await screen.findAllByTestId('period-row'))[0]);
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan1\/periods\/pA$/));
  });

  it('14 · the foot strip states the window and basis once and leads to Month close', async () => {
    const { unmount } = renderAt('/plans/plan1');
    const strip = await screen.findByTestId('plan-foot-strip');
    expect(strip).toHaveTextContent("17 Oct 2026 06:00 – 18 Oct 2026 06:00 · Quantity-based · header target 224.00 (unit of each slice's profile)");
    expect(within(strip).getByRole('link', { name: 'Next: Month close →' })).toHaveAttribute('href', '/month-close');
    unmount();
    planReply = () => json({ ...PLAN1, version: { ...(PLAN1.version as Json), headerTarget: null } });
    renderAt('/plans/plan1');
    expect(await screen.findByTestId('plan-foot-strip')).toHaveTextContent('header target —');
  });

  it('15 · not generated: the empty state says so', async () => {
    rows = [];
    planReply = () => json({ ...PLAN1, version: { ...(PLAN1.version as Json), periodsGeneratedAt: null } });
    const first = renderAt('/plans/plan1');
    expect(await screen.findByText('Plan periods not generated yet: generate and approve the plan first.')).toBeInTheDocument();
    first.unmount();
    planReply = () => json(PLAN1);
    const second = renderAt('/plans/plan1');
    expect(await screen.findByText('No production periods in the plan window yet: generate and approve the plan first.')).toBeInTheDocument();
    second.unmount();
    renderAt('/plans/plan1?state=draft');
    expect(await screen.findByText('No production periods match these filters.')).toBeInTheDocument();
  });

  it('16 · filters live in the band with short options; URL and ids unchanged', async () => {
    const { unmount } = renderAt('/plans/plan1');
    const band = await screen.findByRole('group', { name: 'Plan' });
    const workflow = await within(band).findByRole('combobox', { name: 'Workflow state' });
    expect(workflow).toHaveAttribute('id', 'gridWorkflow');
    expect(within(workflow).getAllByRole('option')[0]).toHaveTextContent('All workflow states');
    const residual = within(band).getByRole('combobox', { name: 'Unaccounted' });
    expect(residual).toHaveAttribute('id', 'gridResidual');
    expect(within(residual).getAllByRole('option').map((option) => option.textContent)).toEqual(['All Unaccounted states', 'Unaccounted only', 'Above tolerance']);
    const view = within(band).getByRole('combobox', { name: 'Figures of' });
    expect(view).toHaveAttribute('id', 'gridView');
    expect(within(view).getAllByRole('option').map((option) => option.textContent)).toEqual(['Current revision', 'Approved revision only']);
    fireEvent.change(residual, { target: { value: 'above' } });
    await waitFor(() => expect(location()).toHaveTextContent('/plans/plan1?residual=above'));
    unmount();
    renderAt('/plans/plan1?date=2026-09-01');
    const outsideBand = await screen.findByRole('group', { name: 'Plan' });
    expect(await within(outsideBand).findByTestId('grid-date-outside')).toHaveTextContent('is outside this plan');
  });
});
