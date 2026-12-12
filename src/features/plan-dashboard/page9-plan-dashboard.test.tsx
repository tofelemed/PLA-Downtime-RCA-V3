import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bodyRows, DONE_SLA, figures, inDocumentOrder, installPage9Server, json, location, PLAN1, planOf, renderPage9, row, ROW_A, ROW_B, ROW_C, toneOf, U1, U2, type Json, type Page9Server } from './page9-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PlanDashboardPage } = await import('./plan-dashboard-page');

let server: Page9Server;
const renderAt = (path: string) => renderPage9(<PlanDashboardPage />, path);
const isPlanRead = (url: URL) => /\/production-plans\/plan1$/.test(url.pathname);

describe('page 9 — Period accounting: plan dashboard', () => {
  beforeEach(() => {
    server = installPage9Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('1 · header is eyebrow and title; the tab title keeps the plan', async () => {
    renderAt('/plans/plan1');
    await screen.findAllByTestId('period-row');
    expect(screen.getByRole('heading', { level: 1, name: 'Period accounting' })).toBeInTheDocument();
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    expect(document.querySelector('nav[aria-label="Breadcrumb"]')).toBeNull();
    // no breadcrumb to the plan list: the only link to it is the band's exit "All plans" (UI review 9.13)
    expect(screen.getAllByRole('link', { name: 'All plans' }).filter((link) => !link.closest('[data-testid="plan-band"]'))).toEqual([]);
    await waitFor(() => expect(document.title.startsWith('Extruder1 HD5502 — 17 Oct 2026 · period accounting')).toBe(true));
  });

  it('2 · band line 1: plan selector, steppers, meta and badge, then the exits; line 2: the filters (UI review 9.5, 9.13)', async () => {
    renderAt('/plans/plan1');
    const band = await screen.findByRole('group', { name: 'Plan' });
    const select = within(band).getByRole('combobox', { name: 'Plan' });
    await waitFor(() => expect(select).toHaveAttribute('placeholder', 'Extruder1 HD5502 — 17 Oct 2026'));
    expect(band.querySelector('input, select, button, a')).toBe(select);
    const meta = await within(band).findByText('HDPE Extruder 1 · Version 1');
    const badge = within(band).getByTestId('version-state');
    expect(badge).toHaveAttribute('data-tone', 'success');
    expect(badge.querySelector('svg')).not.toBeNull();
    const [plan, list] = within(band).getAllByRole('link');
    expect(plan).toHaveTextContent(/^Plan$/);
    expect(plan.querySelector('[data-exit-glyph]')).toHaveAttribute('aria-hidden', 'true');
    expect(plan).toHaveAttribute('href', '/planning/plans/plan1');
    expect(plan.className).toMatch(/\bborder\b/);
    expect(list).toHaveTextContent(/^All plans$/);
    expect(list.className).not.toMatch(/\bborder\b/);
    expect(list.querySelector('[data-exit-glyph]')).toHaveAttribute('aria-hidden', 'true');
    expect(list).toHaveAttribute('href', '/planning');
    // one exit glyph, never a bare "↗" in the text (X3)
    expect(band.textContent).not.toContain('↗');
    const lineOne = band.querySelector('[data-band-line="1"]') as HTMLElement;
    const lineTwo = within(band).getByRole('group', { name: 'Filters' });
    for (const element of [select, meta, badge, plan, list]) expect(lineOne).toContainElement(element);
    const filters = ['#gridWorkflow', '#gridResidual', '#gridView', '#gridDate'].map((id) => band.querySelector(id) as HTMLElement);
    for (const field of filters) expect(lineTwo).toContainElement(field);
    expect(inDocumentOrder([select, within(band).getByRole('button', { name: 'Newer plan' }), within(band).getByRole('button', { name: 'Older plan' }), meta, badge, plan, list, ...filters])).toBe(true);
  });

  it('9.5 · Go to date is the band date field: its label before it, typed in the plant format, with the calendar', async () => {
    renderAt('/plans/plan1');
    const band = await screen.findByRole('group', { name: 'Plan' });
    const field = await within(band).findByRole('textbox', { name: 'Go to date' });
    expect(field).toHaveAttribute('id', 'gridDate');
    expect(field).toHaveAttribute('placeholder', 'YYYY-MM-DD');
    expect(field).toHaveClass('h-8', 'md:w-[7.5rem]');
    expect(within(band).getByRole('button', { name: 'Open calendar for Go to date' })).toBeInTheDocument();
    const label = within(band).getByText('Go to date', { selector: 'label' });
    expect(label.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(band).getByTestId('grid-go-to-date')).toHaveClass('items-center');
  });

  it('3 · no tabs; ?tab=plan still shows the grid', async () => {
    renderAt('/plans/plan1?tab=plan');
    await waitFor(() => expect(screen.getAllByTestId('period-row')).toHaveLength(3));
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByTestId('tab-periods')).toBeNull();
    expect(screen.queryByTestId('tab-plan')).toBeNull();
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

  it('4 · with several units each option names its unit; the field shows the plan name only, in full on hover (UI review 9.4)', async () => {
    const user = userEvent.setup();
    server.units = [U1, U2];
    renderAt('/plans/plan1');
    const field = await screen.findByRole('combobox', { name: 'Plan' });
    await user.click(screen.getByRole('button', { name: 'Open the plan list' }));
    expect(await screen.findByRole('option', { name: 'Extruder1 HD5502 — 17 Oct 2026 · HDPE Extruder 1' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Extruder2 — 17 Oct 2026 · EXT-Line2' })).toBeInTheDocument();
    expect(field).toHaveAttribute('placeholder', 'Extruder1 HD5502 — 17 Oct 2026');
    expect(field).toHaveAttribute('title', 'Extruder1 HD5502 — 17 Oct 2026');
    expect(field).toHaveClass('text-ellipsis');
  });

  it('5 · steppers step to the newer and older plan of the unit; without a step they stay focusable and say why (UI review 9.14)', async () => {
    const user = userEvent.setup();
    renderAt('/plans/plan1');
    const newer = await screen.findByRole('button', { name: 'Newer plan' });
    await waitFor(() => expect(newer).not.toHaveAttribute('aria-disabled'));
    await user.click(newer);
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan2$/));
    const blocked = await screen.findByRole('button', { name: 'Newer plan' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Older plan' })).not.toHaveAttribute('aria-disabled'));
    await waitFor(() => expect(blocked).toHaveAttribute('aria-disabled', 'true'));
    expect(blocked).not.toHaveAttribute('disabled');
    expect(blocked).toHaveAttribute('title', 'No newer plan for this unit');
    expect(blocked).toHaveAccessibleDescription('No newer plan for this unit');
    blocked.focus();
    expect(blocked).toHaveFocus();
    await user.click(blocked);
    expect(location()).toHaveTextContent(/^\/plans\/plan2$/);
    await user.click(screen.getByRole('button', { name: 'Older plan' }));
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan1$/));
    await user.click(screen.getByRole('button', { name: 'Older plan' }));
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan0$/));
    expect(server.calls.some((url) => /\/production-plans\/planX$/.test(url.pathname))).toBe(false);
  });

  it('6 · the band stays while the plan loads or fails; Retry refetches; 404 detail only', async () => {
    const user = userEvent.setup();
    server.planReply = () => json({ code: 'INTERNAL_ERROR', message: 'boom', correlationId: 'c-1', retryable: false }, 500);
    const { unmount } = renderAt('/plans/plan1');
    expect(screen.getByRole('group', { name: 'Plan' })).toBeInTheDocument();
    const alert = await screen.findByRole('alert');
    expect(screen.getByRole('group', { name: 'Plan' })).toBeInTheDocument();
    const before = server.calls.filter(isPlanRead).length;
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(server.calls.filter(isPlanRead).length).toBe(before + 1));
    expect(screen.queryByText(/This plan has no versioned plan yet/)).toBeNull();
    unmount();
    server.planReply = () => json({ code: 'NOT_FOUND', message: 'not found', correlationId: 'c-2', retryable: false }, 404);
    renderAt('/plans/plan1');
    expect(await screen.findByText(/This plan has no versioned plan yet/)).toBeInTheDocument();
    expect(within(screen.getByRole('alert')).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('7 · one help button; the grid note and the rules are in the dialog, titled in sentence case (UI review 9.11)', async () => {
    const user = userEvent.setup();
    renderAt('/plans/plan1');
    await screen.findAllByTestId('period-row');
    expect(screen.queryByRole('button', { name: 'About Production periods' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'About this card: Production periods' }));
    const dialog = await screen.findByRole('dialog', { name: 'About production periods' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'What it shows', 'How the figures fit together', 'Figures', 'Filters', 'Where the rows lead', 'When figures are missing', 'Data basis',
    ]);
    for (const text of ['Plan ledger', 'Gap = Target − Actual', 'Gap = Attributed + Tolerance adjustment + Unaccounted', 'bridge', 'lowest share', 'Above tolerance', 'Unaccounted, Over-accounted and Conflict']) {
      expect(dialog).toHaveTextContent(text);
    }
    expect(dialog.textContent).not.toMatch(/ISO 22400|server|slice/i);
  });

  it('7 · rows all declared: the help says OT declares the figures', async () => {
    const user = userEvent.setup();
    server.rows = [row(['pD', 'Day', '2026-10-16T20:30:00.000Z'], figures('189', '35'), { isDayGrain: true, lossBasis: 'declared' })];
    renderAt('/plans/plan1');
    await screen.findAllByTestId('period-row');
    await user.click(screen.getByRole('button', { name: 'About this card: Production periods' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('OT declares');
  });

  it('8 · unit once in the headings, in its own case; per cell when rows differ (UI review 9.6)', async () => {
    const { unmount } = renderAt('/plans/plan1');
    await screen.findAllByTestId('period-row');
    const headers = screen.getAllByRole('columnheader');
    expect(headers.map((header) => header.textContent)).toEqual(expect.arrayContaining(['Target (t)', 'Actual (t)', 'Gap (t)', 'Attributed (t)', 'Unaccounted (t)']));
    for (const name of ['Target', 'Actual', 'Gap', 'Attributed', 'Unaccounted']) {
      const header = screen.getByRole('columnheader', { name: `${name} (t)` });
      expect(header.querySelector('span.normal-case')).toHaveTextContent(/^\(t\)$/);
    }
    expect(screen.getAllByTestId('cell-target')[0]).toHaveTextContent(/^224$/);
    unmount();
    server.rows = [ROW_A, row(['pK', 'B', '2026-10-17T10:30:00.000Z'], figures('223', '1', { uom: 'kg' }))];
    renderAt('/plans/plan1');
    await waitFor(() => expect(screen.getAllByTestId('period-row')).toHaveLength(2));
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toContain('Target');
    const targets = screen.getAllByTestId('cell-target');
    expect(targets[0]).toHaveTextContent('224 t');
    expect(targets[1]).toHaveTextContent('224 kg');
  });

  it('9 · Unaccounted: signed figure and a state badge, no red text', async () => {
    server.rows = [
      ROW_A,
      row(['pB', 'B', '2026-10-17T10:30:00.000Z'], figures('198', '26', { attributed: '14', residual: '12', residualState: 'unaccounted' })),
      row(['pC', 'C', '2026-10-17T18:30:00.000Z'], figures('209', '15', { residual: null, residualState: 'not_computable' })),
    ];
    renderAt('/plans/plan1');
    await waitFor(() => expect(screen.getAllByTestId('cell-residual')).toHaveLength(3));
    const [balanced, unaccounted, unknown] = screen.getAllByTestId('cell-residual');
    const badgeOf = (cell: HTMLElement) => cell.querySelector('[data-tone]');
    expect(balanced).toHaveTextContent(/^0/);
    expect(badgeOf(balanced)).toHaveAttribute('data-tone', 'success');
    expect(badgeOf(balanced)).toHaveTextContent('Balanced');
    expect(badgeOf(balanced)?.querySelector('svg')).not.toBeNull();
    expect(unaccounted).toHaveTextContent(/^12/);
    expect(badgeOf(unaccounted)).toHaveAttribute('data-tone', 'danger');
    expect(badgeOf(unknown)).toHaveAttribute('data-tone', 'neutral');
    expect(badgeOf(unknown)?.querySelector('svg')).toBeNull();
    for (const cell of [balanced, unaccounted, unknown]) expect(cell.outerHTML).not.toMatch(/text-destructive/);
  });

  it('10 · Workflow badge with tone and glyph', async () => {
    server.rows = [ROW_A, { ...ROW_B, workflowState: 'stale' }, { ...ROW_C, workflowState: 'draft' }];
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

  it('11 · Due and Calculated say each fact once; an approved row is a plain "—" (UI review 9.2, 9.10)', async () => {
    server.rows = [
      ROW_A,
      { ...ROW_B, workflowState: 'none', run: null, sla: { ...DONE_SLA, stage: 'waiting_for_data', onHold: true } },
      { ...ROW_C, workflowState: 'in_review', sla: { ...DONE_SLA, stage: 'review', dueAt: '2026-10-19T02:30:00.000Z' } },
    ];
    renderAt('/plans/plan1');
    await waitFor(() => expect(screen.getAllByTestId('cell-due')).toHaveLength(3));
    const [done, waiting, review] = screen.getAllByTestId('cell-due');
    expect(done).toHaveTextContent(/^—$/);
    expect(done.querySelector('[data-testid="sla-badges"]')).toBeNull();
    expect(waiting.textContent?.match(/Waiting for data/g)).toHaveLength(1);
    // "In review" already says the stage: the word "To approve" goes, the due time stays
    expect(review).not.toHaveTextContent('To approve');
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
    server.planReply = () => json(planOf('plan1', 'Extruder1 HD5502 — winter', 'u1', ['2025-12-20T02:30:00.000Z', '2026-01-10T02:30:00.000Z']));
    server.rows = [{ ...ROW_A, localDate: '2025-12-20', utcStart: '2025-12-20T02:30:00.000Z' }];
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

  it('14 · no foot strip: the help\'s data basis states the window, basis and header target once (UI review 9.12, owner 9 Dec 2026)', async () => {
    const user = userEvent.setup();
    const openHelp = async () => {
      await screen.findAllByTestId('period-row');
      await user.click(screen.getByRole('button', { name: 'About this card: Production periods' }));
      return screen.findByRole('dialog', { name: 'About production periods' });
    };
    const { unmount } = renderAt('/plans/plan1');
    expect(await openHelp()).toHaveTextContent('plan window 17 Oct 2026 06:00 – 18 Oct 2026 06:00 · Quantity-based · header target 224 (profile unit)');
    expect(screen.queryByTestId('plan-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Next: Month close →' })).toBeNull();
    unmount();
    server.planReply = () => json({ ...PLAN1, version: { ...(PLAN1.version as Json), headerTarget: null } });
    renderAt('/plans/plan1');
    expect(await openHelp()).toHaveTextContent('header target — (profile unit)');
  });

  it('15 · not generated: the empty state says so', async () => {
    server.rows = [];
    server.planReply = () => json({ ...PLAN1, version: { ...(PLAN1.version as Json), periodsGeneratedAt: null } });
    const first = renderAt('/plans/plan1');
    expect(await screen.findByText('Plan periods not generated yet: generate and approve the plan first.')).toBeInTheDocument();
    first.unmount();
    server.planReply = () => json(PLAN1);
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
