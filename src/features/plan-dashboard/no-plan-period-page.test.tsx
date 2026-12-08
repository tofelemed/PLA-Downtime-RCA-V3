import { createElement, Fragment } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { DETAIL, envelope, installPage10Server, json, location, type Page10Server } from './page10-test-kit';
import { Page9Probe } from './page9-probe';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PeriodPage } = await import('./period-page');

/** The 29 Oct day (HDPE-TRAIN c1adfd56…): no plan, its target declared by the OT feed (isolated test data). */
const DECLARED_TARGET = { value: '240', uom: 't', sourceTime: '2026-10-29T02:30:00.000Z', eventId: 'ev-29', grain: 'day' };

let server: Page10Server;

/** Both period routes, as `production-planning.tsx` registers them, with the address in `location`. */
function open(path: string) {
  const page = createElement(Fragment, null, createElement(PeriodPage), createElement(Page9Probe));
  const routes = createElement(
    Routes,
    null,
    createElement(Route, { path: '/plans/:planId/periods/:periodId/*', element: page }),
    createElement(Route, { path: '/periods/:periodId/*', element: page }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [path] }, routes)));
}

const detailWith = (patch: Record<string, unknown>) => () => json(envelope({ ...DETAIL, ...patch }));
const planCalls = () => server.calls.filter((url) => url.pathname.includes('/production-plans/'));
const flat = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();

describe('a period without a plan has its own page (owner, 8 Dec 2026)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('renders /periods/:id without a planId: the notice, the tabs under /periods, no plan read, no plan in the foot strip', async () => {
    server.replies['/production-periods/p29'] = detailWith({ planId: null, declaredTarget: DECLARED_TARGET });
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
    server.replies['/production-periods/p29'] = detailWith({ planId: null, declaredTarget: DECLARED_TARGET });
    open('/periods/p29/actuals');
    expect(await screen.findByTestId('no-plan-notice')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('period-section-heading')).toHaveTextContent('Actuals & quality'));
  });

  it('without a declared target it says only that the period has no plan', async () => {
    server.replies['/production-periods/p29'] = detailWith({ planId: null, declaredTarget: null });
    open('/periods/p29');
    expect(flat((await screen.findByTestId('no-plan-notice')).textContent)).toBe('This period has no production plan.');
  });

  it('a source that declared no planned figure is said, never shown as 0', async () => {
    server.replies['/production-periods/p29'] = detailWith({ planId: null, declaredTarget: { ...DECLARED_TARGET, value: null } });
    open('/periods/p29');
    const text = flat((await screen.findByTestId('no-plan-notice')).textContent);
    expect(text).toContain('The source declared no planned figure for it (29 Oct 06:00, plant time).');
    expect(text).not.toMatch(/\b0 t\b/);
  });

  it('/periods/:id of a period that has a plan redirects to its plan route, keeping the tab and the query', async () => {
    server.replies['/production-periods/p29'] = detailWith({ planId: 'plan1' });
    open('/periods/p29/review?view=approved');
    await waitFor(() => expect(location()).toHaveTextContent('/plans/plan1/periods/p29/review?view=approved'));
  });

  it('the plan route is unchanged: no notice, the plan named in the foot strip, tabs under the plan', async () => {
    open('/plans/plan1/periods/p29');
    await screen.findByTestId('loss-statement');
    expect(screen.queryByTestId('no-plan-notice')).toBeNull();
    expect(flat(screen.getByTestId('period-foot-strip').textContent)).toContain('plan Extruder1 HD5502 — 17 Oct 2026, version 1');
    expect(within(screen.getByRole('navigation', { name: 'Period sections' })).getByRole('link', { name: 'Value' })).toHaveAttribute('href', '/plans/plan1/periods/p29/value');
  });
});
