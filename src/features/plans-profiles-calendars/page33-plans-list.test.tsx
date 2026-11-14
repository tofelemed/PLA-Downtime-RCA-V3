import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PlanningPage } = await import('./planning-page');

const version = (planId: string, number: number, state: string, unitId = 'u1') => ({
  id: `${planId}-v${number}`, planId, version: number, unitId, scenarioId: 's1', validFrom: '2026-10-17T02:30:00.000Z', validTo: '2026-10-18T02:30:00.000Z',
  basis: 'quantity', headerTarget: '672', distribution: 'scheduled_capacity', approvalState: state, createdAt: '2026-10-16T05:00:00.000Z',
});
const HDPE = { id: 'p1', name: 'Extruder1 HD5502 — 17 Oct 2026', currentVersion: 1, version: version('p1', 1, 'approved') };
const DRAFT = { id: 'p2', name: 'unit200 – November 2026', currentVersion: 2, inForceVersion: 1, version: version('p2', 2, 'draft', 'u2') };
const UNITS = [{ id: 'u1', name: 'HDPE Extruder 1' }, { id: 'u2', name: 'unit200' }];

type Reply = (call: V2Call) => Response | undefined;
const plansReply = (plans: unknown[]): Reply => (call) => {
  if (call.url.pathname.endsWith('/production-plans')) return jsonResponse(200, listPage(plans));
  if (call.url.pathname.endsWith('/units')) return jsonResponse(200, listPage(UNITS));
  return undefined;
};

let calls: V2Call[] = [];
const narrow = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

function Address() {
  const { pathname, search } = useLocation();
  return <p data-testid="address">{`${pathname}${search}`}</p>;
}

function open(entry = '/planning', view: 'plans' | 'calendars' = 'plans') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/planning" element={<PlanningPage view={view} />} />
          <Route path="/setup/calendars" element={<PlanningPage view={view} />} />
          <Route path="/planning/plans/:planId" element={<p>plan page</p>} />
        </Routes>
        <Address />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const card = () => screen.getByRole('heading', { level: 2, name: 'Plan list' }).closest('section') as HTMLElement;
const requests = () => calls.filter((call) => call.url.pathname.endsWith('/production-plans'));

describe('page 33 — Plans list', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    calls = stubV2Fetch(plansReply([HDPE, DRAFT]));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow "Daily operations" above "Plans", no actions in it', async () => {
    open();
    // the first test pays for the lazy list's import
    await screen.findAllByTestId('plan-row', undefined, { timeout: 15000 });
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Daily operations')).toBeTruthy();
    expect(within(header).getByRole('heading', { level: 1, name: 'Plans' })).toBeTruthy();
    expect(within(header).queryByTestId('plan-new')).toBeNull();
    expect(within(header).queryByTestId('read-only-hint')).toBeNull();
  });

  it('band first: unlabelled unit and version-state selects, no "Superseded"', async () => {
    open();
    await screen.findAllByTestId('plan-row');
    const band = screen.getByRole('group', { name: 'Plans scope' });
    expect(band.compareDocumentPosition(card()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const unit = within(band).getByRole('combobox', { name: 'Unit' }) as HTMLSelectElement;
    const state = within(band).getByRole('combobox', { name: 'Current version' }) as HTMLSelectElement;
    expect(unit.selectedOptions[0].textContent).toBe('All units');
    expect([...state.options].map((option) => option.textContent)).toEqual(['All version states', 'Draft', 'Submitted for approval', 'Approved']);
    expect(document.querySelector('label:not(.sr-only)')?.textContent ?? '').not.toMatch(/^(Unit|Current version)$/);
  });

  it('phone band: one button reading the filters', async () => {
    narrow();
    open('/planning?unitId=u1&state=submitted');
    expect(await screen.findByRole('button', { name: /HDPE Extruder 1 · Submitted for approval/ })).toBeTruthy();
  });

  it('phone band without filters reads "All units · All version states"', async () => {
    narrow();
    open();
    expect(await screen.findByRole('button', { name: /All units · All version states/ })).toBeTruthy();
  });

  it('filters in the URL: choosing a state writes it and the request carries it', async () => {
    open('/planning?unitId=u1');
    await screen.findAllByTestId('plan-row');
    expect(requests()[0].url.searchParams.get('unitId')).toBe('u1');
    fireEvent.change(screen.getByRole('combobox', { name: 'Current version' }), { target: { value: 'approved' } });
    await waitFor(() => expect(screen.getByTestId('address').textContent).toContain('state=approved'));
    await waitFor(() => expect(requests().some((call) => call.url.searchParams.get('approvalState') === 'approved')).toBe(true));
  });

  it('card: "New plan" and the help in its head, the help last', async () => {
    open();
    await screen.findAllByTestId('plan-row');
    const head = within(card()).getByTestId('section-head');
    expect(within(head).getByTestId('plan-new').getAttribute('href')).toBe('/planning/plans/new?back=%2Fplanning');
    const help = within(head).getByRole('button', { name: 'About this card: Plan list' });
    const buttons = within(head).getAllByRole('button');
    expect(buttons[buttons.length - 1]).toBe(help);
    fireEvent.click(help);
    const dialog = await screen.findByRole('dialog', { name: 'About the plan list' });
    expect(within(dialog).queryByText(/an earlier approved version stays in force/)).toBeNull();
  });

  it('card help without the in-force field says the column shows the latest version', async () => {
    calls = stubV2Fetch(plansReply([HDPE]));
    open();
    await screen.findAllByTestId('plan-row');
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Plan list' }));
    const dialog = await screen.findByRole('dialog', { name: 'About the plan list' });
    expect(within(dialog).getByText(/an earlier approved version stays in force/)).toBeTruthy();
  });

  it('card head by role: a viewer gets the Read-only hint, an accountant neither', async () => {
    actAs('viewer');
    const first = open();
    await screen.findAllByTestId('plan-row');
    expect(within(card()).getByTestId('read-only-hint')).toBeTruthy();
    expect(within(card()).queryByTestId('plan-new')).toBeNull();
    first.unmount();
    actAs('production_accountant');
    open();
    await screen.findAllByTestId('plan-row');
    expect(within(card()).queryByTestId('read-only-hint')).toBeNull();
    expect(within(card()).queryByTestId('plan-new')).toBeNull();
  });

  it('wide row: six columns, the short window, one version cell, the in-force line and the exit link', async () => {
    open();
    await screen.findAllByTestId('plan-row');
    const table = within(card()).getByRole('table');
    expect(within(table).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Plan', 'Unit', 'Window', 'Basis', 'Current version', 'Period accounting']);
    const [first, second] = within(table).getAllByRole('row').slice(1);
    const window = [...first.querySelectorAll('span[title]')].find((span) => span.textContent === '17 Oct 06:00 – 18 Oct 06:00');
    expect(window?.getAttribute('title')).toMatch(/2026-10-17 06:00.*2026-10-18 06:00/);
    const badge = within(first).getByTestId('version-state');
    expect(badge.getAttribute('data-state')).toBe('approved');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(badge.closest('td')?.textContent).toMatch(/^Version 1/);
    expect(within(second).getByText('Version 1 in force')).toBeTruthy();
    expect(within(first).queryByText(/in force/)).toBeNull();
    const link = within(first).getByRole('link', { name: 'Period accounting of Extruder1 HD5502 — 17 Oct 2026' });
    expect(link.getAttribute('href')).toBe('/plans/p1');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
  });

  it('phone rows: one column of stacked facts', async () => {
    narrow();
    open();
    await screen.findAllByTestId('plan-row');
    const table = within(card()).getByRole('table');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    const text = (within(table).getAllByRole('row')[1].textContent ?? '').replace(/\u00a0/g, ' ');
    for (const fact of ['Extruder1 HD5502 — 17 Oct 2026', 'HDPE Extruder 1 · 17 Oct 06:00 – 18 Oct 06:00', 'Quantity-based', 'Version 1', 'Approved', 'Periods']) expect(text).toContain(fact);
  });

  it('empty texts by filters; an error shows Retry and no empty text', async () => {
    calls = stubV2Fetch(plansReply([]));
    const first = open();
    expect(await screen.findByText('No plans in this plant yet.')).toBeTruthy();
    first.unmount();
    const second = open('/planning?state=draft');
    expect(await screen.findByText('No plan matches these filters.')).toBeTruthy();
    second.unmount();
    calls = stubV2Fetch((call) => (call.url.pathname.endsWith('/production-plans') ? jsonResponse(500, errorBody('INTERNAL', 'boom')) : undefined));
    open();
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeTruthy();
    expect(screen.queryByText('No plans in this plant yet.')).toBeNull();
    expect(screen.queryByText('No plan matches these filters.')).toBeNull();
  });

  it('a row opens the plan with the list address as back', async () => {
    open('/planning?state=approved');
    const [row] = await screen.findAllByTestId('plan-row');
    fireEvent.click(row);
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe('/planning/plans/p1?back=%2Fplanning%3Fstate%3Dapproved'));
  });

  it('the Setup views do not take the plans view (Ask 33.1); Calendars & crews has its own header (page 52)', async () => {
    open('/setup/calendars', 'calendars');
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(heading.textContent).toBe('Calendars & crews');
    expect(screen.queryByText('Daily operations')).toBeNull();
    expect(screen.getByText('Configuration')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Plans scope' })).toBeNull();
    expect(screen.queryByTestId('decision-banner')).toBeNull();
  });
});
