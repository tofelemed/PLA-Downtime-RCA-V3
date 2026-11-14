import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const ORGS = [
  { id: 'o-aspc', code: 'ASPC', name: 'ASPC', canEdit: true },
  { id: 'o-demo', code: 'DEMO', name: 'Demo Org', canEdit: true },
  { id: 'o-marun', code: 'MARUN', name: 'Marun', canEdit: true },
  { id: 'o-partner', code: 'PARTNER', name: 'Partner Org', canEdit: true },
];
const PLANTS = [
  { id: 'p-aspc', code: 'HDPE', name: 'HDPE', organizationId: 'o-aspc', canEdit: true },
  { id: 'p-demo2', code: 'DP2', name: 'Demo Plant 2', organizationId: 'o-demo', canEdit: true },
  { id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', organizationId: 'o-marun', canEdit: true },
  { id: 'p-partner', code: 'PP', name: 'Partner Plant', organizationId: 'o-partner', canEdit: true },
];
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: { organization: ORGS[2], tenant: PLANTS[2] }, setSelection: vi.fn(), loading: false }) }));
vi.mock('@/features/plant-selector/use-plant-directory', () => ({
  usePlantDirectory: () => ({ organizations: ORGS, tenants: PLANTS, isLoading: false, error: null, retry: vi.fn() }),
}));

const { HierarchyPage } = await import('./hierarchy-page');

const UNITS = [
  { id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', retiredAt: null },
  { id: 'u2', code: 'EXT-Line2', name: 'EXT-Line2', retiredAt: null },
];
const ASSETS = [{ id: 'a1', code: 'EXT1-Main', name: 'Main drive and gearbox', unitId: 'u1', retiredAt: null }];

const state = vi.hoisted(() => ({ failUnits: false, failSearch: false }));

function reply(call: V2Call) {
  const path = call.url.pathname;
  const searching = call.url.searchParams.has('q');
  if (searching && state.failSearch) return jsonResponse(500, errorBody('INTERNAL', 'Boom'));
  if (path === '/api/v2/units') return state.failUnits && !searching ? jsonResponse(500, errorBody('INTERNAL', 'Boom')) : jsonResponse(200, listPage(UNITS));
  if (path === '/api/v2/assets') return jsonResponse(200, listPage(ASSETS));
  return undefined;
}

const show = (path = '/master-data/hierarchy') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <HierarchyPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

// Page 48 (owner D24): eyebrow header, the band, one framed card, names as links, the neutral plant badge, wrapping rows
describe('page 48 · Plant hierarchy', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    state.failUnits = false;
    state.failSearch = false;
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow and the title, no breadcrumb', async () => {
    show();
    await screen.findByRole('list', { name: 'Plant hierarchy' });
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Plant hierarchy' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });

  it('band: the unlabelled search and, for tenant administrators, "Organizations & plants ↗" at its end', async () => {
    const { unmount } = show();
    const band = screen.getByRole('group', { name: 'Hierarchy scope' });
    expect(within(band).getByRole('searchbox', { name: 'Search units and assets' })).toBeInTheDocument();
    expect(screen.queryByText('Search', { selector: 'p, label:not(.sr-only)' })).toBeNull();
    const plants = within(band).getByRole('link', { name: 'Organizations & plants' });
    expect(plants).toHaveAttribute('href', '/setup/plants');
    expect(plants.querySelector('[data-exit-glyph]')).not.toBeNull();
    unmount();
    actAs('master_data_admin');
    show();
    expect(within(screen.getByRole('group', { name: 'Hierarchy scope' })).queryByRole('link')).toBeNull();
  });

  it('card: framed, titleless on screen, one help button, the tree inside', async () => {
    show();
    const tree = await screen.findByRole('list', { name: 'Plant hierarchy' });
    const card = screen.getByTestId('hierarchy-card');
    expect(card).toHaveClass('rounded-lg', 'border', 'bg-card');
    expect(card).toContainElement(tree);
    expect(within(card).getByRole('heading', { level: 2, name: 'Plant hierarchy' })).toHaveClass('sr-only');
    expect(within(card).getAllByRole('button', { name: 'About this card: Plant hierarchy' })).toHaveLength(1);
  });

  it('names are links: the unit row opens the unit with the way back; no "Open" button; Add asset stays', async () => {
    show();
    const unit = await screen.findByRole('link', { name: 'Open unit Extruder1 — HDPE Extruder 1' });
    expect(unit).toHaveTextContent('Extruder1 — HDPE Extruder 1');
    expect(unit.getAttribute('href')).toContain('/master-data/units/u1');
    expect(decodeURIComponent(unit.getAttribute('href') ?? '')).toContain('back=/master-data/hierarchy');
    expect(screen.queryByRole('link', { name: 'Open' })).toBeNull();
    expect(screen.queryByText('Open', { selector: 'a, button' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Add asset to HDPE Extruder 1' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand Unit Extruder1 — HDPE Extruder 1' }));
    const asset = await screen.findByRole('link', { name: 'Open asset Main drive and gearbox' });
    expect(asset).toHaveTextContent('EXT1-Main — Main drive and gearbox');
  });

  it('"Selected plant" is a neutral status badge', async () => {
    show();
    await screen.findByRole('list', { name: 'Plant hierarchy' });
    expect(screen.getByText('Selected plant')).toHaveAttribute('data-tone', 'neutral');
  });

  it('phone: names never truncate below 640 px; the actions take their own line there', async () => {
    show();
    await screen.findByRole('list', { name: 'Plant hierarchy' });
    const nameBox = screen.getAllByTestId('hierarchy-name').find((box) => box.textContent === 'Plant: HDPE plant') as HTMLElement;
    expect(nameBox.className.split(' ')).not.toContain('truncate');
    const row = nameBox.parentElement as HTMLElement;
    expect(row.querySelector('[data-testid="hierarchy-actions"]')).toHaveClass('basis-full', 'sm:basis-auto');
  });

  it('errors: a failed units read and a failed search each say so with Retry', async () => {
    state.failUnits = true;
    const { unmount } = show();
    expect(await screen.findByText('The units could not be loaded.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    unmount();
    state.failUnits = false;
    state.failSearch = true;
    show('/master-data/hierarchy?q=ext');
    expect(await screen.findByText('The search could not be completed.')).toBeInTheDocument();
    const before = calls.filter((call) => call.url.searchParams.get('q') === 'ext').length;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(calls.filter((call) => call.url.searchParams.get('q') === 'ext').length).toBeGreaterThan(before));
  });

  it('roles (Ask 47.2): a manager approver opens the tree; an operator is refused under the eyebrow', async () => {
    actAs('manager_approver');
    const { unmount } = show();
    expect(await screen.findByRole('list', { name: 'Plant hierarchy' })).toBeInTheDocument();
    unmount();
    actAs('operator');
    show();
    expect(screen.getByText('Your roles in this plant do not include Plant hierarchy.')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
  });
});
