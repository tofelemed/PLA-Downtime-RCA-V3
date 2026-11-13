import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bodyRows, DONE_SLA, figures, installPage9Server, renderPage9, row, viewport, type Json, type Page9Server } from './page9-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PlanDashboardPage } = await import('./plan-dashboard-page');

let server: Page9Server;
const renderAt = (path: string) => renderPage9(<PlanDashboardPage />, path);

/** "To submit", due 2 Nov 14:30 plant time, overdue and escalated: the congested Due cell of the demo plan (UI review 9.2). */
const LATE_SLA: Json = { ...DONE_SLA, stage: 'preparation', dueAt: '2026-11-02T11:00:00.000Z', overdue: true, escalationLevel: 1, escalatedTo: 'manager_approver' };
const DRAFT_LATE = row(['pD', 'Morning', '2026-11-01T02:30:00.000Z'], figures('126.04', '102.11', { target: '228.15', attributed: '38.95', residual: '63.16', residualState: 'unaccounted' }), {
  localDate: '2026-11-01', workflowState: 'draft', run: { id: 'run-pD', status: 'completed', startedAt: '2026-11-12T04:30:00.000Z', completedAt: '2026-11-12T04:38:00.000Z' }, sla: LATE_SLA,
});
const NOT_CALCULATED = row(['pN', 'Night', '2026-11-01T18:30:00.000Z'], figures('0', '0', { target: null, actual: null, gap: null, attributed: null, residual: null, residualState: 'not_computable' }), {
  localDate: '2026-11-01', workflowState: 'none', run: null, qualityStates: [], coverageRatio: null, sla: { ...LATE_SLA, overdue: false, escalationLevel: 0 },
});

describe('page 9 — UI review batch B2', () => {
  beforeEach(() => {
    server = installPage9Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('9.2 · a draft row drops "To submit"; the due time and Overdue share line 1, Escalated is on line 2', async () => {
    server.rows = [DRAFT_LATE, NOT_CALCULATED];
    renderAt('/plans/plan1');
    const [draft, notCalculated] = await screen.findAllByTestId('cell-due');
    expect(draft).not.toHaveTextContent('To submit');
    const line = within(draft).getByTestId('due-line');
    expect(line).toHaveTextContent('2 Nov 14:30');
    expect(line).toContainElement(within(draft).getByTestId('sla-overdue'));
    expect(line).not.toContainElement(within(draft).getByTestId('sla-escalated'));
    expect(draft.children).toHaveLength(2);
    // "Not calculated" says no stage, so the word stays and adds a fact
    expect(notCalculated).toHaveTextContent('To submit · 2 Nov 14:30');
  });

  it('9.9 · Overdue is a warning with its glyph and word; the blocking balance stays red', async () => {
    server.rows = [DRAFT_LATE];
    renderAt('/plans/plan1');
    const overdue = await screen.findByTestId('sla-overdue');
    expect(overdue).toHaveAttribute('data-tone', 'warning');
    expect(overdue.querySelector('svg')).not.toBeNull();
    expect(overdue).toHaveTextContent(/^Overdue$/);
    expect(screen.getByTestId('cell-residual').querySelector('[data-tone]')).toHaveAttribute('data-tone', 'danger');
  });

  it('9.7 · from 640 px the Period column stays at the start edge while the figures scroll', async () => {
    renderAt('/plans/plan1');
    await screen.findAllByTestId('period-row');
    expect(screen.getByRole('columnheader', { name: 'Period' }).className).toMatch(/\bsticky\b/);
    expect(bodyRows()[0].querySelector('td')?.className).toMatch(/\bsticky\b/);
  });

  it('9.3 · below 640 px each period is one stacked row in decision order, still opened by "Open period …"', async () => {
    viewport(390);
    server.rows = [DRAFT_LATE, NOT_CALCULATED];
    renderAt('/plans/plan1');
    const [late, uncalculated] = await screen.findAllByTestId('period-row');
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Period']);
    const lines = Array.from(late.children).map((line) => line.textContent ?? '');
    expect(lines[0]).toMatch(/^1 Nov · Morning\u00a0· 06:00 ?Draft$/);
    expect(lines[1]).toMatch(/^Unaccounted 63\.16 t ?Unaccounted$/);
    expect(within(late).getByTestId('cell-due')).toHaveTextContent('2 Nov 14:30');
    expect(lines[3]).toBe('Target 228.15\u00a0· Actual 126.04 (100 % covered)\u00a0· Gap 102.11\u00a0· Attributed 38.95');
    expect(lines[4]).toBe('Data quality: Complete\u00a0· Inputs: Reconciled\u00a0· Calculated 12 Nov 08:08');
    for (const name of ['Draft', 'Unaccounted']) expect(within(late).getAllByText(name).some((element) => element.closest('[data-tone]'))).toBe(true);
    expect(late).toHaveAttribute('data-period-id', 'pD');
    expect(screen.getByText('Open period 1 Nov · Morning.')).toBeInTheDocument();
    // nothing the row does not have is shown as a bare "—"; Calculated is left out before the first run
    const tail = Array.from(uncalculated.children).slice(-1)[0].textContent ?? '';
    expect(tail).not.toMatch(/Calculated|^—|—$/);
    expect(uncalculated.textContent).not.toContain('Data quality');
  });

  it('9.8 · below 640 px line 1 stays; the filters fold into one button that opens them in a sheet', async () => {
    viewport(390);
    const user = userEvent.setup();
    renderAt('/plans/plan1?residual=above');
    const band = await screen.findByRole('group', { name: 'Plan' });
    expect(within(band).getByRole('combobox', { name: 'Plan' })).toBeInTheDocument();
    expect(within(band).getByRole('link', { name: 'All plans' })).toBeInTheDocument();
    expect(band.querySelector('#gridWorkflow')).toBeNull();
    await waitFor(() => expect(within(band).getByRole('button', { name: 'Filters: All workflow states · Above tolerance · Current revision' })).toBeInTheDocument());
    await user.click(within(band).getByRole('button', { name: /^Filters: / }));
    const sheet = screen.getByRole('dialog', { name: 'Filters' });
    for (const id of ['#gridWorkflow', '#gridResidual', '#gridView', '#gridDate']) expect(sheet.querySelector(id)).not.toBeNull();
  });
});
