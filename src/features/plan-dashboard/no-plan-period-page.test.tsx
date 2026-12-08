import { createElement, Fragment } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { DETAIL, envelope, installPage10Server, json, location, notFound, recon, type Page10Server } from './page10-test-kit';
import { Page9Probe } from './page9-probe';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PeriodPage } = await import('./period-page');
const { ProposeAdjustmentPage } = await import('./adjustments/propose-adjustment-page');

/** The 29 Oct day (HDPE-TRAIN c1adfd56…): no plan; the target its run took from the OT feed (isolated test data). */
const DECLARED_TARGET = { value: '240', uom: 't', sourceTime: '2026-10-29T02:30:00.000Z', eventId: 'ev-29', grain: 'day', live: null };

let server: Page10Server;

/** Both period routes, as `production-planning.tsx` registers them, with the address in `location`. */
function open(path: string) {
  const page = createElement(Fragment, null, createElement(PeriodPage), createElement(Page9Probe));
  const form = createElement(Fragment, null, createElement(ProposeAdjustmentPage), createElement(Page9Probe));
  const routes = createElement(
    Routes,
    null,
    createElement(Route, { path: '/plans/:planId/periods/:periodId/*', element: page }),
    createElement(Route, { path: '/periods/:periodId/*', element: page }),
    createElement(Route, { path: '/plans/:planId/periods/:periodId/adjustments/new', element: form }),
    createElement(Route, { path: '/periods/:periodId/adjustments/new', element: form }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [path] }, routes)));
}

const detailWith = (patch: Record<string, unknown>) => () => json(envelope({ ...DETAIL, ...patch }));
/** A period without a plan whose shown revision's run used `target` (null = none stated). */
const planless = (target: Record<string, unknown> | null) => {
  server.replies['/production-periods/p29'] = detailWith({ planId: null });
  server.reconciliation = () => json(recon({ declaredTarget: target }));
};
const planCalls = () => server.calls.filter((url) => url.pathname.includes('/production-plans/'));
const flat = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();

describe('a period without a plan has its own page (owner, 8 Dec 2026)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('renders /periods/:id without a planId: the notice, the tabs under /periods, no plan read, no plan in the foot strip', async () => {
    planless(DECLARED_TARGET);
    open('/periods/p29');
    await screen.findByTestId('loss-statement');
    const notice = await screen.findByTestId('no-plan-notice');
    expect(flat(notice.textContent)).toBe('Planned figure from the OT feed — this day has no production plan. Target 240.00 t declared by the source on 29 Oct 06:00 (plant time).');
    expect(notice).toHaveAttribute('role', 'note');
    expect(notice.className).toContain('bg-status-info-bg');
    expect(notice.className).not.toContain('warning');
    const tabs = within(screen.getByRole('navigation', { name: 'Period sections' }));
    for (const [name, href] of [['Reconciliation', '/periods/p29'], ['Actuals & quality', '/periods/p29/actuals'], ['Review & close', '/periods/p29/review'], ['Value', '/periods/p29/value'], ['History & exports', '/periods/p29/history']]) {
      expect(tabs.getByRole('link', { name })).toHaveAttribute('href', href);
    }
    const foot = flat(screen.getByTestId('period-foot-strip').textContent);
    expect(foot).not.toContain('outside the plan');
    expect(foot).not.toContain('· plan ');
    expect(within(screen.getByRole('group', { name: 'Period' })).getByRole('link', { name: 'Period accounting' })).toHaveAttribute('href', '/period-accounting');
    expect(planCalls()).toEqual([]);
    expect(location()).toHaveTextContent('/periods/p29');
    await waitFor(() => expect(document.title.startsWith('HDPE Extruder 1 — 29 Oct 2026 · Day')).toBe(true));
  });

  it('a sub-tab of /periods/:id renders that tab', async () => {
    planless(DECLARED_TARGET);
    open('/periods/p29/actuals');
    expect(await screen.findByTestId('no-plan-notice')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('period-section-heading')).toHaveTextContent('Actuals & quality'));
  });

  it('without a declared target it says only that the period has no plan', async () => {
    planless(null);
    open('/periods/p29');
    expect(flat((await screen.findByTestId('no-plan-notice')).textContent)).toBe('This period has no production plan.');
  });

  it('a run without a planned figure is said once, without contradiction, never shown as 0', async () => {
    planless({ ...DECLARED_TARGET, value: null });
    open('/periods/p29');
    const text = flat((await screen.findByTestId('no-plan-notice')).textContent);
    expect(text).toBe('This period has no production plan. The OT feed declared no planned figure for it.');
  });

  it('a shift period says "this shift"', async () => {
    planless({ ...DECLARED_TARGET, grain: 'shift' });
    open('/periods/p29');
    expect(flat((await screen.findByTestId('no-plan-notice')).textContent)).toContain('this shift has no production plan.');
  });

  it('shows the figure of the shown revision; a newer OT figure is one more line, never swapped in', async () => {
    planless({ ...DECLARED_TARGET, live: { value: '250', uom: 't' } });
    open('/periods/p29?view=approved');
    const notice = await screen.findByTestId('no-plan-notice');
    expect(flat(notice.textContent)).toContain('Target 240.00 t declared by the source on 29 Oct 06:00 (plant time).');
    expect(flat(screen.getByTestId('no-plan-notice-live').textContent)).toBe('OT has since declared 250.00 t — recalculate to apply.');
    expect(server.calls.some((url) => url.pathname.endsWith('/reconciliation') && url.searchParams.get('view') === 'approved')).toBe(true);
  });

  it('/periods/:id of a period that has a plan redirects to its plan route, keeping the tab, the query and the hash', async () => {
    server.replies['/production-periods/p29'] = detailWith({ planId: 'plan1' });
    open('/periods/p29/review?view=approved#approval');
    await waitFor(() => expect(location().textContent).toBe('/plans/plan1/periods/p29/review?view=approved#approval'));
    await screen.findByTestId('period-section-heading');
    expect(location().textContent).toBe('/plans/plan1/periods/p29/review?view=approved#approval');
  });

  it('an operator opening /periods/:id of a period with a plan lands on its Actuals & quality in one step', async () => {
    actAs('Operator');
    server.replies['/production-periods/p29'] = detailWith({ planId: 'plan1' });
    open('/periods/p29');
    await waitFor(() => expect(location().textContent).toBe('/plans/plan1/periods/p29/actuals'));
  });

  it('a plan route whose plan is not the period’s goes to the period’s own address (stored links, old bookmarks), without looping', async () => {
    planless(DECLARED_TARGET);
    server.replies['/production-plans/plan-old'] = notFound;
    open('/plans/plan-old/periods/p29/value?view=approved#statement');
    await waitFor(() => expect(location().textContent).toBe('/periods/p29/value?view=approved#statement'));
    await screen.findByTestId('no-plan-notice');
    expect(location().textContent).toBe('/periods/p29/value?view=approved#statement');
  });

  it('a plan route under another plan goes to the period’s own plan', async () => {
    server.replies['/production-periods/p29'] = detailWith({ planId: 'plan1' });
    server.replies['/production-plans/plan-old'] = notFound;
    open('/plans/plan-old/periods/p29#lines');
    await waitFor(() => expect(location().textContent).toBe('/plans/plan1/periods/p29#lines'));
    await screen.findByTestId('loss-statement');
    expect(location().textContent).toBe('/plans/plan1/periods/p29#lines');
  });

  it('/periods/:id/adjustments/new of a period with a plan goes to the plan form route, keeping the query', async () => {
    server.replies['/production-periods/p29'] = detailWith({ planId: 'plan1' });
    open('/periods/p29/adjustments/new?view=approved');
    await waitFor(() => expect(location().textContent).toBe('/plans/plan1/periods/p29/adjustments/new?view=approved'));
  });

  it('the plan route is unchanged: no notice, the plan named in the foot strip, tabs under the plan', async () => {
    open('/plans/plan1/periods/p29');
    await screen.findByTestId('loss-statement');
    expect(screen.queryByTestId('no-plan-notice')).toBeNull();
    expect(flat(screen.getByTestId('period-foot-strip').textContent)).toContain('plan Extruder1 HD5502 — 17 Oct 2026, version 1');
    expect(within(screen.getByRole('navigation', { name: 'Period sections' })).getByRole('link', { name: 'Value' })).toHaveAttribute('href', '/plans/plan1/periods/p29/value');
  });
});
