import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { actAs } from '@/test/acting-user';
import { installPage10Server, json, location, navState, notFound, PLAN, recon, renderPage10, serverError, type Page10Server } from './page10-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PeriodPage } = await import('./period-page');

let server: Page10Server;
const BASE = '/plans/plan1/periods/p29';
const open = (path = BASE, state?: unknown) => renderPage10(<PeriodPage />, path, state);
const ready = () => screen.findByTestId('loss-statement');
const periodField = () => screen.getByRole('combobox', { name: 'Period' });
const labels = () => screen.getByTestId('period-labels');
const reconciliationCalls = () => server.calls.filter((url) => url.pathname.endsWith('/reconciliation'));

describe('page 10 — Period accounting: frame (owner P02)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('1 · title "Period accounting › 29 Oct", the parent the way back to the register; the tab title keeps the period', async () => {
    const first = open(BASE, { gridSearch: '?state=draft' });
    await ready();
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('29 Oct'));
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Period accounting');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/period-accounting?state=draft');
    expect(screen.queryByText('Production loss analysis')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Production period' })).toBeNull();
    await waitFor(() => expect(document.title.startsWith('HDPE Extruder 1 — 29 Oct 2026 · Day')).toBe(true));
    first.unmount();
    actAs('operator', 'omid');
    open(`${BASE}/actuals`);
    await screen.findByRole('heading', { name: 'Product dispositions' });
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Events');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/events');
  });

  it('2 · one period dropdown top right (D9): the shared period name, no ‹ › steppers', async () => {
    open();
    await ready();
    await waitFor(() => expect(periodField()).toHaveAttribute('placeholder', '29 Oct'));
    expect(screen.queryByTestId('period-next')).toBeNull();
    expect(screen.queryByTestId('period-previous')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Period' })).toBeNull();
  });

  it('3 · choosing a period keeps the tab, view, ledger and the register\'s filters', async () => {
    const user = userEvent.setup();
    open(`${BASE}/history?view=approved&ledger=plan`, { gridSearch: '?state=draft' });
    // the title line moves into the loaded period's frame once it is ready: open the list there
    await screen.findByTestId('period-labels');
    await user.click(screen.getByRole('button', { name: 'Open the period list' }));
    const option = await screen.findByRole('option', { name: '28 Oct' });
    const list = screen.getByRole('listbox', { name: 'Period' });
    expect(within(list).getAllByRole('option').map((o) => o.textContent)).toEqual(['29 Oct', '28 Oct', '27 Oct']);
    await user.click(option);
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan1\/periods\/p28\/history\?view=approved&ledger=plan$/));
    expect(navState()).toEqual({ gridSearch: '?state=draft' });
    const options = server.calls.find((url) => url.pathname.endsWith('/period-summaries') && url.searchParams.get('limit') === '50');
    expect(options?.searchParams.get('sort')).toBe('-utcStart');
    expect(options?.searchParams.getAll('unitIds')).toEqual(['u1']);
  });

  it('3 · a period outside its plan’s window: the list reads the unit’s periods by date, with no plan bound (owner 10.10)', async () => {
    const user = userEvent.setup();
    const version = { ...(PLAN.version as object), validFrom: '2026-10-16T20:30:00.000Z', validTo: '2026-10-17T20:30:00.000Z' };
    server.plan = () => json({ ...PLAN, version });
    open();
    // the title line moves into the loaded period's frame once it is ready: open the list there
    await screen.findByTestId('period-labels');
    await user.click(screen.getByRole('button', { name: 'Open the period list' }));
    await screen.findByRole('option', { name: '29 Oct' });
    const calls = server.calls.filter((url) => url.pathname.endsWith('/period-summaries') && url.searchParams.get('limit') === '50');
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect([call.searchParams.get('from'), call.searchParams.get('to')]).toEqual([null, null]);
      expect([call.searchParams.get('sort'), call.searchParams.getAll('unitIds')]).toEqual(['-utcStart', ['u1']]);
    }
  });

  it('5 · the revision select only when an approved revision exists; the ledger only on a computed period', async () => {
    server.reconciliation = () => json(recon({ publishedRevision: null }, { lifecycle: 'draft', revision: 1 }));
    const first = open(`${BASE}?keep=1`);
    await ready();
    expect(document.querySelector('#periodView')).toBeNull();
    expect(document.querySelector('#periodLedger')).toBeNull();
    first.unmount();
    server.reconciliation = () => json(recon({ lossBasis: 'computed' }));
    open(`${BASE}?keep=1`);
    await ready();
    const shown = await waitFor(() => document.querySelector('#periodView') as HTMLSelectElement);
    expect(shown).toHaveAccessibleName('Revision shown');
    expect(document.querySelector('#periodLedger')).toHaveAccessibleName('Ledger');
    fireEvent.change(shown, { target: { value: 'approved' } });
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan1\/periods\/p29\?keep=1&view=approved$/));
  });

  it('6 · "Back to the event" is a grey header action when the period was opened from an event', async () => {
    open(BASE, { listSearch: '/events/e1' });
    await ready();
    const back = screen.getByRole('link', { name: 'Back to the event' });
    expect(back).toHaveAttribute('href', '/events/e1');
  });

  it('7 · the title line stays while loading or failing; Retry; 404 detail only', async () => {
    const user = userEvent.setup();
    server.reconciliation = serverError;
    const first = open();
    expect(periodField()).toBeInTheDocument();
    const alert = await screen.findByRole('alert');
    expect(alert).not.toHaveTextContent('No accounting revision');
    const before = reconciliationCalls().length;
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(reconciliationCalls().length).toBeGreaterThan(before));
    expect(periodField()).toBeInTheDocument();
    first.unmount();
    server.reconciliation = notFound;
    const second = open();
    expect(await screen.findByText(/No accounting revision for this view yet/)).toBeInTheDocument();
    expect(within(screen.getByRole('alert')).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    second.unmount();
    server.reconciliation = () => json(recon());
    server.plan = serverError;
    open();
    expect(periodField()).toBeInTheDocument();
    const planAlert = await screen.findByRole('alert');
    const planCalls = () => server.calls.filter((url) => url.pathname.endsWith('/production-plans/plan1')).length;
    const plans = planCalls();
    await user.click(within(planAlert).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(planCalls()).toBeGreaterThan(plans));
  });

  it('8 · one row of labels: unit, grain, basis, revision, Unaccounted state, plan and calculated; no strip, no facts line', async () => {
    const first = open();
    await ready();
    const row = labels();
    for (const text of ['HDPE Extruder 1', 'Day', 'Declared', 'Revision 2 · Approved', 'Plan Extruder1 HD5502 — 17 Oct 2026 · version 1']) expect(row).toHaveTextContent(text);
    await waitFor(() => expect(within(row).getByTestId('residual-state')).toHaveTextContent('Balanced'));
    await waitFor(() => expect(within(row).getByTestId('period-calculated')).toHaveTextContent('Calculated 29 Oct 10:33'));
    expect(within(row).getByTestId('period-revision')).toHaveAttribute('data-tone', 'success');
    for (const id of ['sticky-workflow-bar', 'sticky-lifecycle', 'period-facts', 'no-plan-notice']) expect(screen.queryByTestId(id)).toBeNull();
    expect(within(screen.getByTestId('loss-statement')).queryByTestId('statement-marker')).toBeNull();
    first.unmount();
    server.reconciliation = () => json(recon({ statement: { ...recon().statement as object, revisionState: 'provisional' } }, { revision: 3, lifecycle: 'draft', id: 'rev3' }));
    open();
    await ready();
    expect(labels()).toHaveTextContent('Revision 3 · Draft');
    expect(within(labels()).getByTestId('period-in-force')).toHaveTextContent('Approved revision 2 in force');
  });

  it('9 · only blocking notices: stale, returned, month lock', async () => {
    server.reconciliation = () => json(recon({}, { lifecycle: 'in_review', isStale: true, staleReason: 'inputs changed after submission (loss_event_changed)' }));
    const first = open();
    await ready();
    const stale = within(screen.getByTestId('period-notes')).getByText(/^Inputs changed after submission/).closest('[role="status"]') as HTMLElement;
    expect(stale).toHaveTextContent('Inputs changed after submission (loss event changed): recompute and resubmit.');
    expect(within(labels()).getByTestId('period-revision')).toHaveAttribute('data-tone', 'warning');
    first.unmount();
    server.reconciliation = () => json(recon({}, { lifecycle: 'draft', revision: 3, rejectedBy: 'sara', rejectReason: 'the 12 t share needs the OT confirmation' }));
    const second = open();
    await ready();
    await waitFor(() => expect(screen.getByTestId('reject-reason')).toHaveTextContent('Returned by Sara Accountant: the 12 t share needs the OT confirmation'));
    second.unmount();
    server.reconciliation = () => json(recon({ monthClose: { state: 'locked', monthKey: '2026-10', correctionPath: 'proposal' } }));
    const third = open();
    await ready();
    const lock = screen.getByTestId('month-lock-banner');
    expect(within(lock).getByRole('link', { name: 'Month close' })).toHaveAttribute('href', '/month-close?month=2026-10');
    third.unmount();
    server.reconciliation = () => json(recon());
    open();
    await ready();
    expect(screen.queryByTestId('month-lock-banner')).toBeNull();
    expect(screen.queryByTestId('reject-reason')).toBeNull();
    expect(screen.queryByText(/Inputs changed after submission/)).toBeNull();
  });

  it('10 · no time zone or ISO date on the page', async () => {
    open();
    await ready();
    await waitFor(() => expect(within(labels()).getByTestId('period-calculated')).toHaveTextContent('Calculated'));
    expect(document.body.textContent).not.toMatch(/Asia\/Tehran|\+03:30/);
    expect(document.body.textContent).not.toMatch(/2026-10-29/);
  });

  it('11 · three tabs (D2), the section heading is for screen readers', async () => {
    open();
    await ready();
    const tabs = within(screen.getByRole('navigation', { name: 'Period sections' })).getAllByRole('link');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Accounting', 'Actuals & quality', 'History']);
    expect(screen.getByRole('navigation', { name: 'Period sections' })).toHaveClass('overflow-x-auto');
    const heading = screen.getByTestId('period-section-heading');
    expect(heading).toHaveClass('sr-only');
    expect(heading).toHaveTextContent('Accounting');
  });
});
