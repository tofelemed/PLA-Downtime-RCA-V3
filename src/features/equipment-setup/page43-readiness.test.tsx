import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch } from '@/test/v2-fetch';
import type { EquipmentReadinessView, ReadinessCheckView } from '@/api/v2/types/equipment-readiness';
import { EquipmentSetupPage } from './equipment-setup-page';

vi.mock('./use-step-records', () => ({ useMqttConnectionId: () => null, useUnitPlanId: () => null }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Dubai', loading: false }) }));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
const unitId = '10000000-0000-4000-8000-000000000001';
const productId = '10000000-0000-4000-8000-000000000002';
const productB = '10000000-0000-4000-8000-000000000003';
vi.mock('@/features/master-data/api/use-record-queries', () => ({
  useRecordLookup: (source: { path: string }) => ({
    items: source.path === '/units'
      ? [{ id: '10000000-0000-4000-8000-000000000001', code: 'Extruder1', name: 'HDPE Extruder 1' }]
      : [{ id: '10000000-0000-4000-8000-000000000002', code: 'HDPE-A', name: 'HDPE A' }, { id: '10000000-0000-4000-8000-000000000003', code: 'HDPE-B', name: 'HDPE B' }],
    isLoading: false,
    isPending: false,
    isError: false,
    complete: true,
  }),
}));
vi.mock('@/features/master-data/api/use-master-data-summary', () => ({ useMasterDataSummary: () => ({ data: undefined, isLoading: true, isError: false, refetch: vi.fn() }) }));

const year = new Date().getUTCFullYear();
const from = `${year}-06-14T20:00:00.000Z`, to = `${year}-06-15T20:00:00.000Z`;
const asOf = `${year}-06-15T08:30:00.000Z`;
const storageKey = `proact:equipment-readiness:v2:tenant-a:user-1:${unitId}`;
const check = (id: string, stepId: string, status: ReadinessCheckView['status'], coverage: number | null = null): ReadinessCheckView => ({ id, stepId, label: `${id} label`, status, detail: `${id} detail`, coverage });
const MIXED = [check('profile', 'profiles', 'ready', 1), check('planning_rate', 'profiles', 'missing', 0), check('state_coverage', 'telemetry', 'needs_attention', 0.8), check('events', 'events', 'not_checked')];
const snapshot = (checks = MIXED, product = productId): EquipmentReadinessView => ({ tenantId: 'tenant-a', unitId, productId: product, operatingMode: 'normal', from, to, asOf, checks });

function show(path = `/equipment-setup?unitId=${unitId}&phase=rules`) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><EquipmentSetupPage /></MemoryRouter></QueryClientProvider>);
}
const card = () => screen.getByRole('region', { name: 'Readiness checks' });
const saveRange = (start: string, end: string) => sessionStorage.setItem(storageKey, JSON.stringify({ productId, operatingMode: 'normal', range: { from: start, to: end } }));

beforeEach(() => { actAs('SuperAdmin'); vi.clearAllMocks(); sessionStorage.clear(); saveRange(from, to); });
afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear(); });

describe('page 43 readiness checks', () => {
  it('card: a framed card with its filters and Refresh checks (grey, small) in its head, no help', async () => {
    stubV2Fetch(() => jsonResponse(200, snapshot()));
    show();
    await within(card()).findByText('profile detail');
    const refresh = within(card()).getByRole('button', { name: 'Refresh checks' });
    expect(refresh).toBeEnabled();
    expect(refresh).toHaveClass('bg-surface-raised');
    expect(within(card()).getByTestId('readiness-filters')).toBeInTheDocument();
    expect(within(card()).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(screen.queryByText('Automatic readiness checks')).toBeNull();
  });

  it('non-zero line: the parts in order of severity, zero parts left out', async () => {
    stubV2Fetch(() => jsonResponse(200, snapshot()));
    const { unmount } = show();
    expect(await within(card()).findByTestId('readiness-line')).toHaveTextContent('Missing 1 · Needs attention 1 · Not checked 1 · Passed 1');
    unmount();
    stubV2Fetch(() => jsonResponse(200, snapshot([check('a', 'unit', 'ready'), check('b', 'assets', 'ready'), check('c', 'products', 'ready'), check('d', 'codes', 'ready')])));
    show();
    const line = await within(card()).findByTestId('readiness-line');
    expect(line).toHaveTextContent('Passed 4');
    expect(line).not.toHaveTextContent('Missing');
  });

  it('as of: the short plant form, no year in the current plant year, no seconds', async () => {
    stubV2Fetch(() => jsonResponse(200, snapshot()));
    show();
    expect(await within(card()).findByText('As of 15 Jun 12:30')).toBeInTheDocument();
    expect(screen.queryByText(/Last checked/)).toBeNull();
  });

  it('always open: every check is a row of the shared table with no disclosure, also when all passed', async () => {
    stubV2Fetch(() => jsonResponse(200, snapshot([check('profile', 'profiles', 'ready', 1)])));
    show();
    const table = await within(card()).findByRole('table', { name: 'Equipment readiness checks' });
    expect(within(table).getByText('profile label')).toBeVisible();
    expect(card().querySelector('details')).toBeNull();
    expect(within(table).getByRole('columnheader', { name: 'Coverage' })).toBeInTheDocument();
    expect(within(table).getByText(/^100(\.0)? %$/)).toBeInTheDocument();
  });

  it('check page: a small grey button named "Go to <page>", hidden for a role that cannot open the step', async () => {
    stubV2Fetch(() => jsonResponse(200, snapshot()));
    const { unmount } = show();
    const list = await within(card()).findByRole('table', { name: 'Equipment readiness checks' });
    const link = within(list).getAllByRole('link', { name: 'Go to Profiles & rates' })[0];
    expect(link).toHaveAttribute('href', '/setup/profiles');
    expect(link).toHaveTextContent('Profiles & rates');
    expect(link).toHaveClass('bg-surface-raised');
    // a check of a step the guide no longer lists (telemetry, owner 12 Dec 2026) is shown without a link
    expect(within(list).getByText('state_coverage label')).toBeInTheDocument();
    expect(within(list).queryByRole('link', { name: 'Go to Connectivity' })).toBeNull();
    unmount();
    actAs('manager_approver');
    show();
    const reza = await within(card()).findByRole('table', { name: 'Equipment readiness checks' });
    expect(within(reza).queryByRole('link', { name: 'Go to Connectivity' })).toBeNull();
  });

  it('invalid window: a window over 31 days says so beside the window, sends nothing and disables Refresh checks with its reason', async () => {
    // the calendar opens on the plant's own week start (Task 1.6)
    const calls = stubV2Fetch((call) => jsonResponse(200, call.url.pathname.includes('readiness') ? snapshot() : { id: 'tenant-a', weekStart: 'saturday' }));
    show();
    await within(card()).findByText('profile detail');
    fireEvent.click(within(card()).getByRole('button', { name: /^To: .*Open calendar$/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Next month' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    const sent = calls.filter((call) => call.url.pathname.includes('readiness')).length;
    fireEvent.click(screen.getByRole('button', { name: `${year}-08-20` }));
    expect(await within(card()).findByTestId('readiness-window-error')).toHaveTextContent('Choose an ordered window of at most 31 whole days.');
    const refresh = within(card()).getByRole('button', { name: 'Refresh checks' });
    expect(refresh).toBeDisabled();
    expect(document.getElementById(refresh.getAttribute('aria-describedby')!)).toHaveTextContent('Choose a valid window first.');
    expect(within(card()).queryByRole('table', { name: 'Equipment readiness checks' })).toBeNull();
    expect(calls.filter((call) => call.url.pathname.includes('readiness'))).toHaveLength(sent);
  });

  it('window: From and To are picked from a calendar only (no text entry), the rule on hover', async () => {
    stubV2Fetch(() => jsonResponse(200, snapshot()));
    show();
    await within(card()).findByText('profile detail');
    const window = within(card()).getByRole('group', { name: 'Window' });
    expect(window).toHaveAttribute('title', 'Whole production days, at most 31.');
    expect(within(window).queryAllByRole('textbox')).toHaveLength(0);
    expect(within(window).getByRole('button', { name: /^From: .*Open calendar$/ })).toBeInTheDocument();
    expect(within(window).getByRole('button', { name: /^To: .*Open calendar$/ })).toBeInTheDocument();
  });

  it('next step: the first required step the checks hold back has the primary button; its phase shows the worst badge', async () => {
    stubV2Fetch(() => jsonResponse(200, snapshot()));
    show();
    await within(card()).findByText('profile detail');
    const profiles = within(document.getElementById('setup-step-profiles')!.closest('li')!).getByRole('link', { name: 'Go to Profiles & rates' });
    expect(profiles).toHaveAttribute('data-next-step');
    expect(profiles).not.toHaveClass('bg-surface-raised');
    expect(document.querySelectorAll('[data-next-step]')).toHaveLength(1);
    expect(within(screen.getByTestId('setup-phase-rules')).getByLabelText('Phase readiness')).toHaveTextContent('Missing');
  });

  it('error: the alert with Retry, no check list, and the step badges cleared', async () => {
    let fail = false;
    stubV2Fetch(() => (fail ? jsonResponse(503, { code: 'SERVICE_UNAVAILABLE', message: 'Readiness is temporarily unavailable', retryable: false }) : jsonResponse(200, snapshot())));
    show();
    await within(card()).findByText('profile detail');
    expect(document.getElementById('setup-step-profiles')!.closest('li')!.querySelector('[aria-label="Readiness check"]')).not.toBeNull();
    fail = true;
    fireEvent.click(within(card()).getByRole('button', { name: 'Refresh checks' }));
    await waitFor(() => expect(within(card()).queryByText('profile detail')).toBeNull(), { timeout: 5000 });
    expect(within(card()).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(within(card()).queryByRole('list', { name: 'Equipment readiness checks' })).toBeNull();
    expect(document.getElementById('setup-step-profiles')!.closest('li')!.querySelector('[aria-label="Readiness check"]')).toBeNull();
  });

  it('filters: the product in the card head re-sends the request and only the filters are stored', async () => {
    const products: string[] = [];
    stubV2Fetch((call) => {
      const product = call.url.searchParams.get('productId') ?? '';
      products.push(product);
      return jsonResponse(200, snapshot(MIXED, product));
    });
    show();
    await within(card()).findByText('profile detail');
    const select = within(card()).getByRole('combobox', { name: 'Product grade' });
    expect(within(select).getAllByRole('option')[0]).toHaveTextContent('Choose a product grade');
    fireEvent.change(select, { target: { value: productB } });
    await waitFor(() => expect(products).toContain(productB));
    const saved = JSON.parse(sessionStorage.getItem(storageKey)!);
    expect(saved.productId).toBe(productB);
    expect(saved.checks).toBeUndefined();
    expect(within(card()).getByLabelText('Operating mode')).toHaveValue('normal');
  });
});
