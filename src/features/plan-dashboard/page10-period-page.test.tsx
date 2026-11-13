import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { actAs } from '@/test/acting-user';
import { band, installPage10Server, json, location, navState, notFound, PLAN, recon, renderPage10, serverError, type Page10Server } from './page10-test-kit';
import { viewport } from './page9-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PeriodPage } = await import('./period-page');

let server: Page10Server;
const BASE = '/plans/plan1/periods/p29';
const open = (path = BASE, state?: unknown) => renderPage10(<PeriodPage />, path, state);
const ready = () => screen.findByTestId('loss-statement');
const reconciliationCalls = () => server.calls.filter((url) => url.pathname.endsWith('/reconciliation'));

describe('page 10 — Production period: frame', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('1 · header is eyebrow and title; the tab title keeps the period', async () => {
    open();
    await ready();
    const h1 = screen.getByRole('heading', { level: 1, name: 'Production period' });
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    expect(document.querySelector('nav[aria-label="Breadcrumb"]')).toBeNull();
    for (const link of screen.getAllByRole('link')) expect(h1.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await waitFor(() => expect(document.title.startsWith('HDPE Extruder 1 — 29 Oct 2026 · Day')).toBe(true));
  });

  it('2 · band order: period selector, steppers, unit, revision and ledger, then the exits', async () => {
    open();
    await ready();
    const group = band();
    const select = within(group).getByRole('combobox', { name: 'Period' });
    await waitFor(() => expect(select).toHaveAttribute('placeholder', '29 Oct · Day'));
    expect(select).toHaveAttribute('title', '29 Oct · Day');
    expect(group.querySelector('input, select, button, a')).toBe(select);
    const newer = within(group).getByLabelText(/^Newer period/);
    const older = await within(group).findByLabelText(/^Older period: 28 Oct · Day/);
    const unit = within(group).getByText('HDPE Extruder 1');
    const view = group.querySelector('#periodView') as HTMLElement;
    const ledger = group.querySelector('#periodLedger') as HTMLElement;
    const links = within(group).getAllByRole('link');
    const exit = links.at(-1) as HTMLElement;
    expect(exit).toHaveAccessibleName('Period accounting');
    expect(exit).toHaveAttribute('href', '/plans/plan1');
    expect(exit.className).toMatch(/\bborder\b/);
    expect(exit.querySelector('[data-exit-glyph]')).toHaveAttribute('aria-hidden', 'true');
    expect(group.textContent).not.toContain('↗');
    const lineOne = group.querySelector('[data-band-line="1"]') as HTMLElement;
    const lineTwo = within(group).getByRole('group', { name: 'Revision and ledger' });
    for (const element of [select, newer, older, unit, exit]) expect(lineOne).toContainElement(element);
    for (const element of [view, ledger]) expect(lineTwo).toContainElement(element);
    const order = [select, newer, older, unit, exit, view, ledger];
    expect(order.slice(1).every((element, index) => order[index].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });

  it('2 · below 640 px line 1 stays; the revision and ledger fold into one button that opens them in a sheet (X18, X2)', async () => {
    const user = userEvent.setup();
    viewport(390);
    open(`${BASE}?ledger=plan`);
    await ready();
    const group = band();
    const lineOne = group.querySelector('[data-band-line="1"]') as HTMLElement;
    expect(within(lineOne).getByRole('combobox', { name: 'Period' })).toBeInTheDocument();
    expect(within(lineOne).getByRole('link', { name: 'Period accounting' })).toBeInTheDocument();
    expect(group.querySelector('#periodView')).toBeNull();
    await user.click(within(group).getByRole('button', { name: 'Revision and ledger: Current revision · Plan ledger' }));
    const sheet = await screen.findByRole('dialog', { name: 'Revision and ledger' });
    expect(sheet.querySelector('#periodView')).not.toBeNull();
    expect(sheet.querySelector('#periodLedger')).not.toBeNull();
  });

  it('3 · choosing a period keeps the section, view, ledger and the grid\'s filters', async () => {
    const user = userEvent.setup();
    open(`${BASE}/review?view=approved&ledger=plan`, { gridSearch: '?state=draft' });
    await screen.findByRole('combobox', { name: 'Period' });
    await user.click(screen.getByRole('button', { name: 'Open the period list' }));
    const option = await screen.findByRole('option', { name: '28 Oct · Day' });
    const list = screen.getByRole('listbox', { name: 'Period' });
    expect(list).toHaveAttribute('aria-multiselectable', 'false');
    expect(list.querySelectorAll('[role="option"] [aria-hidden]')).toHaveLength(0);
    expect(within(list).getAllByRole('option').map((o) => o.textContent)).toEqual(['29 Oct · Day', '28 Oct · Day', '27 Oct · Day']);
    await user.click(option);
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan1\/periods\/p28\/review\?view=approved&ledger=plan$/));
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
    await screen.findByRole('combobox', { name: 'Period' });
    await user.click(screen.getByRole('button', { name: 'Open the period list' }));
    await screen.findByRole('option', { name: '29 Oct · Day' });
    const calls = server.calls.filter((url) => url.pathname.endsWith('/period-summaries') && url.searchParams.get('limit') === '50');
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect([call.searchParams.get('from'), call.searchParams.get('to')]).toEqual([null, null]);
      expect([call.searchParams.get('sort'), call.searchParams.getAll('unitIds')]).toEqual(['-utcStart', ['u1']]);
    }
  });

  it('4 · steppers: ‹ newer, › older; disabled says why', async () => {
    const user = userEvent.setup();
    open(`${BASE}/review`, { gridSearch: '?state=draft' });
    await ready();
    const newer = screen.getByTestId('period-next');
    expect(newer).toHaveAccessibleName('Newer period');
    expect(newer).toHaveAttribute('aria-disabled', 'true');
    expect(newer).not.toHaveAttribute('disabled');
    expect(newer).toHaveAttribute('title', 'No newer period of this unit in the plan');
    expect(newer).toHaveAccessibleDescription('No newer period of this unit in the plan');
    newer.focus();
    expect(newer).toHaveFocus();
    await user.click(newer);
    expect(location()).toHaveTextContent(/^\/plans\/plan1\/periods\/p29\/review$/);
    const older = await screen.findByLabelText('Older period: 28 Oct · Day');
    expect(older).toHaveAttribute('data-testid', 'period-previous');
    expect(older).toHaveAttribute('data-period-id', 'p28');
    expect(older).toHaveAttribute('href', '/plans/plan1/periods/p28/review');
    expect(newer.compareDocumentPosition(older) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/within the 7 days/);
    await user.click(older);
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan1\/periods\/p28\/review$/));
    expect(navState()).toEqual({ gridSearch: '?state=draft' });
  });

  it('5 · revision and ledger selects; disabled options say why', async () => {
    server.reconciliation = () => json(recon({ publishedRevision: null }, { lifecycle: 'draft', revision: 1 }));
    const first = open(`${BASE}?keep=1`);
    await ready();
    const view = band().querySelector('#periodView') as HTMLSelectElement;
    expect(view).toHaveAccessibleName('Revision shown');
    expect([...view.options].map((o) => [o.textContent, o.disabled])).toEqual([['Current revision', false], ['Approved revision — none yet', true]]);
    const ledger = band().querySelector('#periodLedger') as HTMLSelectElement;
    expect(ledger).toHaveAccessibleName('Ledger');
    // page 10 check: one width for both, so the long disabled option does not widen the closed field
    for (const select of [view, ledger]) expect(select).toHaveClass('sm:w-44');
    expect([...ledger.options].map((o) => [o.textContent, o.disabled])).toEqual([['Plan ledger', false], ['Capacity ledger — not computed (declared basis)', true]]);
    first.unmount();
    server.reconciliation = () => json(recon({ lossBasis: 'computed' }));
    open(`${BASE}?keep=1`);
    await ready();
    const shown = band().querySelector('#periodView') as HTMLSelectElement;
    expect([...shown.options].every((o) => !o.disabled)).toBe(true);
    expect([...(band().querySelector('#periodLedger') as HTMLSelectElement).options].every((o) => !o.disabled)).toBe(true);
    fireEvent.change(shown, { target: { value: 'approved' } });
    await waitFor(() => expect(location()).toHaveTextContent(/^\/plans\/plan1\/periods\/p29\?keep=1&view=approved$/));
  });

  it('6 · exits: event origin first, grid with its filters, Events for the operator', async () => {
    const first = open(BASE, { listSearch: '/events/e1' });
    await ready();
    const back = within(band()).getByRole('link', { name: 'Back to the event' });
    const grid = within(band()).getByRole('link', { name: 'Period accounting' });
    expect(back).toHaveAttribute('href', '/events/e1');
    expect(back.className).toMatch(/\bborder\b/);
    expect(grid.className).not.toMatch(/\bborder\b/);
    expect(back.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    first.unmount();
    const second = open(BASE, { gridSearch: '?residual=above' });
    await ready();
    expect(within(band()).getByRole('link', { name: 'Period accounting' })).toHaveAttribute('href', '/plans/plan1?residual=above');
    second.unmount();
    actAs('operator', 'omid');
    open(`${BASE}/actuals`);
    await screen.findByRole('heading', { name: 'Product dispositions' });
    const events = within(band()).getByRole('link', { name: 'Events' });
    expect(events).toHaveAttribute('href', '/events');
    expect(within(band()).queryByRole('link', { name: /Period accounting|Back to the event/ })).toBeNull();
  });

  it('7 · the band stays while loading or failing; Retry; 404 detail only', async () => {
    const user = userEvent.setup();
    server.reconciliation = serverError;
    const first = open();
    expect(band()).toBeInTheDocument();
    const alert = await screen.findByRole('alert');
    expect(alert).not.toHaveTextContent('No accounting revision');
    const before = reconciliationCalls().length;
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(reconciliationCalls().length).toBeGreaterThan(before));
    expect(band()).toBeInTheDocument();
    first.unmount();
    server.reconciliation = notFound;
    const second = open();
    expect(await screen.findByText(/No accounting revision for this view yet/)).toBeInTheDocument();
    expect(within(screen.getByRole('alert')).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    second.unmount();
    server.reconciliation = () => json(recon());
    server.plan = serverError;
    open();
    expect(band()).toBeInTheDocument();
    const planAlert = await screen.findByRole('alert');
    const planCalls = () => server.calls.filter((url) => url.pathname.endsWith('/production-plans/plan1')).length;
    const plans = planCalls();
    await user.click(within(planAlert).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(planCalls()).toBeGreaterThan(plans));
  });

  it('8 · the revision state once, in the strip, with tone and glyph', async () => {
    const first = open();
    await ready();
    const badge = screen.getByTestId('sticky-lifecycle');
    expect(badge).toHaveTextContent('Revision 2 · Approved');
    expect(badge).toHaveAttribute('data-tone', 'success');
    expect(badge.querySelector('svg')).not.toBeNull();
    for (const id of ['revision-badge', 'scope-header', 'sticky-review-link', 'run-badge', 'calculation-details']) expect(screen.queryByTestId(id)).toBeNull();
    // page 10 check, owner 10.19: the statement has no second Approved / Provisional marker; its help is in its card's head (X20)
    expect(within(screen.getByTestId('loss-statement')).queryByTestId('statement-marker')).toBeNull();
    expect(within(screen.getByTestId('reconciliation-summary')).getByTestId('section-head')).toContainElement(screen.getByRole('button', { name: 'About this card: Accounting result' }));
    expect(document.body.textContent).not.toMatch(/Approved: revision/);
    // the pinned strip is the page's one revision marker, on every tab
    for (const tab of ['Actuals & quality', 'Review & close', 'Value', 'History & exports']) {
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Period sections' })).getByRole('link', { name: tab }));
      await waitFor(() => expect(screen.getByTestId('period-section-heading')).toHaveTextContent(tab));
      expect(screen.getAllByText('Revision 2 · Approved')).toHaveLength(1);
      expect(screen.queryByTestId('statement-marker')).toBeNull();
    }
    expect(screen.queryByText(/Approved revision \d in force/)).toBeNull();
    first.unmount();
    server.reconciliation = () => json(recon({ statement: { ...recon().statement as object, revisionState: 'provisional' } }, { revision: 3, lifecycle: 'draft', id: 'rev3' }));
    open();
    await ready();
    expect(screen.getByTestId('sticky-lifecycle')).toHaveTextContent('Revision 3 · Draft');
    expect(within(screen.getByTestId('sticky-workflow-bar')).getByText('Approved revision 2 in force')).toBeInTheDocument();
  });

  it('9 · notes under the strip: stale, returned, month lock', async () => {
    // UI review 10.3: the server's own sentence, its trigger code said once in words
    server.reconciliation = () => json(recon({}, { lifecycle: 'in_review', isStale: true, staleReason: 'inputs changed after submission (loss_event_changed)' }));
    const first = open();
    await ready();
    const stale = screen.getByText(/^Inputs changed after submission/).closest('[role="status"]') as HTMLElement;
    expect(stale).toHaveTextContent('Inputs changed after submission (loss event changed): recompute and resubmit.');
    expect(stale.querySelector('svg')).not.toBeNull();
    expect(screen.getByTestId('sticky-lifecycle')).toHaveAttribute('data-tone', 'warning');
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
    expect(lock.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(lock.querySelector('svg')).not.toBeNull();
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
    await screen.findByTestId('waterfall');
    await screen.findByTestId('period-foot-strip');
    expect(document.body.textContent).not.toMatch(/Asia\/Tehran|\+03:30/);
    expect(document.body.textContent).not.toMatch(/2026-10-29/);
  });

  it('11 · tabs stay, the section heading is for screen readers', async () => {
    open();
    await ready();
    const tabs = within(screen.getByRole('navigation', { name: 'Period sections' })).getAllByRole('link');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Reconciliation', 'Actuals & quality', 'Review & close', 'Value', 'History & exports']);
    // page 10 check: one row that scrolls sideways on a phone (no second line of tabs)
    expect(screen.getByRole('navigation', { name: 'Period sections' })).toHaveClass('overflow-x-auto');
    expect(screen.getByRole('navigation', { name: 'Period sections' }).querySelector('ul')).toHaveClass('flex-nowrap');
    const heading = screen.getByTestId('period-section-heading');
    expect(heading).toHaveClass('sr-only');
    expect(heading).toHaveTextContent('Reconciliation');
  });

  it('12 · foot strip: window, plan, run, and the next tab', async () => {
    const first = open(`${BASE}?ledger=plan`, { gridSearch: '?state=draft' });
    await ready();
    const strip = await screen.findByTestId('period-foot-strip');
    await waitFor(() => expect(strip).toHaveTextContent('29 Oct 2026 00:00 – 30 Oct 2026 00:00 · plan Extruder1 HD5502 — 17 Oct 2026, version 1 · calculated 29 Oct 10:33'));
    const next = within(strip).getByRole('link', { name: 'Next: Actuals & quality →' });
    expect(next).toHaveAttribute('href', '/plans/plan1/periods/p29/actuals?ledger=plan');
    fireEvent.click(next);
    await waitFor(() => expect(location()).toHaveTextContent(/\/actuals\?ledger=plan$/));
    expect(navState()).toEqual({ gridSearch: '?state=draft' });
    first.unmount();
    const second = open(`${BASE}/history`);
    await ready().catch(() => undefined);
    expect(within(await screen.findByTestId('period-foot-strip')).getByRole('link', { name: 'Next: Month close →' })).toHaveAttribute('href', '/month-close');
    second.unmount();
    server.run = null;
    actAs('operator', 'omid');
    open(`${BASE}/actuals`);
    const operatorStrip = await screen.findByTestId('period-foot-strip');
    await waitFor(() => expect(operatorStrip).toHaveTextContent(/· not calculated yet$/));
    expect(within(operatorStrip).queryByRole('link')).toBeNull();
  });
});
