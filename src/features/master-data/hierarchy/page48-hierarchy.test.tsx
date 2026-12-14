import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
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
// the header plant may resolve after the directory (UI review 48.2): `selected.known` switches it on between renders
const selected = vi.hoisted(() => ({ known: true }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({
  usePlantSelection: () => ({ selection: selected.known ? { organization: ORGS[2], tenant: PLANTS[2] } : null, setSelection: vi.fn(), loading: false }),
}));
vi.mock('@/features/plant-selector/use-plant-directory', () => ({
  usePlantDirectory: () => ({ organizations: ORGS, tenants: PLANTS, isLoading: false, error: null, retry: vi.fn() }),
}));

const { HierarchyPage } = await import('./hierarchy-page');

const UNITS = [
  { id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', retiredAt: null },
  { id: 'u2', code: 'EXT-Line2', name: 'EXT-Line2', retiredAt: null },
];
const ASSETS = [{ id: 'a1', code: 'EXT1-Main', name: 'Main drive and gearbox', unitId: 'u1', retiredAt: null }];

const state = vi.hoisted(() => ({ failUnits: false, failSearch: false, moreMatches: false }));

function reply(call: V2Call) {
  const path = call.url.pathname;
  const searching = call.url.searchParams.has('q');
  if (searching && state.failSearch) return jsonResponse(500, errorBody('INTERNAL', 'Boom'));
  if (path === '/api/v2/units' && state.failUnits && !searching) return jsonResponse(500, errorBody('INTERNAL', 'Boom'));
  if (path === '/api/v2/units') return jsonResponse(200, listPage(UNITS, searching && state.moreMatches ? 'next' : null));
  if (path === '/api/v2/assets') return jsonResponse(200, listPage(ASSETS));
  return undefined;
}

const page = (path: string, client: QueryClient) => (
  <QueryClientProvider client={client}>
    <MemoryRouter initialEntries={[path]}>
      <HierarchyPage />
    </MemoryRouter>
  </QueryClientProvider>
);
const show = (path = '/setup/hierarchy') => render(page(path, new QueryClient({ defaultOptions: { queries: { retry: false } } })));
const backOf = (link: HTMLElement) => new URLSearchParams((link.getAttribute('href') ?? '').split('?')[1]).get('back');

// Page 48 (owner D24; CPA standard 14 Dec 2026): the entry header with tabs and search, one framed tree table, rows that open
describe('page 48 · Plant hierarchy', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    selected.known = true;
    state.failUnits = false;
    state.failSearch = false;
    state.moreMatches = false;
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow, the entry title "Plant setup", the entry tabs top right, the unlabelled search in the card head; no band, no breadcrumb', async () => {
    show();
    await screen.findByRole('list', { name: 'Plant hierarchy' });
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Plant setup' })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: 'Plant hierarchy' })).toHaveAttribute('aria-current', 'page');
    expect(within(header).queryByRole('searchbox')).toBeNull();
    expect(within(screen.getByTestId('hierarchy-card')).getByRole('searchbox', { name: 'Search units and assets' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Hierarchy scope' })).toBeNull();
    // the band's "Organizations & plants ↗" exit went: that page is the entry's first tab
    expect(document.querySelector('[data-exit-glyph]')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });

  it('card: framed, titleless on screen, no "?", the tree table inside with its grey column head', async () => {
    show();
    const tree = await screen.findByRole('list', { name: 'Plant hierarchy' });
    const card = screen.getByTestId('hierarchy-card');
    expect(card).toHaveClass('rounded-xl', 'border', 'bg-card');
    expect(card).toContainElement(tree);
    expect(within(card).getByRole('heading', { level: 2, name: 'Plant hierarchy' })).toHaveClass('sr-only');
    expect(within(card).queryByRole('button', { name: /About this card/ })).toBeNull();
    const head = within(card).getByTestId('hierarchy-head');
    expect(head).toHaveClass('bg-surface-raised', 'uppercase');
    expect(head).toHaveTextContent('NameCode');
  });

  it('one value per cell: the name, then the code in its own column; the name links to the unit with the way back; Add asset stays', async () => {
    show();
    const unit = await screen.findByRole('link', { name: 'Open unit HDPE Extruder 1' });
    expect(unit).toHaveTextContent(/^HDPE Extruder 1$/);
    const row = unit.closest('[data-testid="hierarchy-row"]') as HTMLElement;
    expect(within(row).getByTestId('hierarchy-code')).toHaveTextContent('Code: Extruder1');
    expect(unit.getAttribute('href')).toContain('/master-data/units/u1');
    expect(decodeURIComponent(unit.getAttribute('href') ?? '')).toContain('back=/setup/hierarchy');
    expect(screen.queryByRole('link', { name: 'Open' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Add asset to HDPE Extruder 1' })).toHaveClass('h-7');
    fireEvent.click(screen.getByRole('button', { name: 'Expand Unit HDPE Extruder 1' }));
    const asset = await screen.findByRole('link', { name: 'Open asset Main drive and gearbox' });
    expect(asset).toHaveTextContent(/^Main drive and gearbox$/);
    expect(within(asset.closest('[data-testid="hierarchy-row"]') as HTMLElement).getByTestId('hierarchy-code')).toHaveTextContent('EXT1-Main');
  });

  it('a click anywhere on a unit row opens the unit; a click on its button does not', async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/setup/hierarchy']}>
          <Routes>
            <Route path="/setup/hierarchy" element={<HierarchyPage />} />
            <Route path="/master-data/units/:id" element={<p>Unit page</p>} />
            <Route path="/master-data/assets/new" element={<p>New asset</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const row = (await screen.findByRole('link', { name: 'Open unit HDPE Extruder 1' })).closest('[data-testid="hierarchy-row"]') as HTMLElement;
    expect(row).toHaveClass('cursor-pointer');
    fireEvent.click(within(row).getByRole('button', { name: 'Expand Unit HDPE Extruder 1' }));
    expect(screen.queryByText('Unit page')).toBeNull();
    fireEvent.click(within(row).getByTestId('hierarchy-code'));
    expect(await screen.findByText('Unit page')).toBeInTheDocument();
  });

  it('"Selected plant" is a neutral status badge', async () => {
    show();
    await screen.findByRole('list', { name: 'Plant hierarchy' });
    expect(screen.getByText('Selected plant')).toHaveAttribute('data-tone', 'neutral');
  });

  // UI review 48.4: below 640 px a name never truncates; the actions keep the row's end column and wrap there
  it('phone: names never truncate below 640 px; the code column folds away; the actions sit in the row end column', async () => {
    show();
    await screen.findByRole('list', { name: 'Plant hierarchy' });
    const nameBox = screen.getAllByTestId('hierarchy-name').find((box) => box.textContent === 'Plant: HDPE plant') as HTMLElement;
    expect(nameBox.className.split(' ')).not.toContain('truncate');
    const row = nameBox.closest('[data-testid="hierarchy-row"]') as HTMLElement;
    expect(row).toHaveClass('grid', 'text-[13px]');
    expect(within(row).getByTestId('hierarchy-code')).toHaveClass('hidden', 'sm:block');
    expect(within(row).getByTestId('hierarchy-actions')).toHaveClass('justify-end', 'flex-wrap');
  });

  // UI review 48.2: the selected plant opens whenever it becomes the selected one, unless the reader closed it
  it('the selected plant opens when the header plant resolves after the directory', async () => {
    selected.known = false;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { rerender } = render(page('/setup/hierarchy', client));
    await screen.findByRole('list', { name: 'Plant hierarchy' });
    expect(screen.queryByText('HDPE Extruder 1')).toBeNull();
    selected.known = true;
    rerender(page('/setup/hierarchy', client));
    expect(await screen.findByText('HDPE Extruder 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Plant HDPE plant' }));
    expect(screen.queryByText('HDPE Extruder 1')).toBeNull();
    expect(screen.getByRole('button', { name: 'Expand Plant HDPE plant' })).toHaveAttribute('aria-expanded', 'false');
  });

  // UI review 48.5: results link as the tree does and return to the results with the search words kept
  it('search results: the shared table (name, code, type, unit), names link as in the tree with the way back', async () => {
    show('/setup/hierarchy?q=ext');
    const results = await screen.findByRole('table', { name: 'Search results' });
    expect(within(results).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Name', 'Code', 'Type', 'Unit']);
    const asset = within(results).getByRole('link', { name: 'Open asset Main drive and gearbox' });
    expect(asset.getAttribute('href')).toContain('/master-data/assets/a1');
    expect(backOf(asset)).toBe('/setup/hierarchy?q=ext');
    const unit = within(results).getByRole('link', { name: 'Open unit HDPE Extruder 1' });
    expect(backOf(unit)).toBe('/setup/hierarchy?q=ext');
    expect(asset).toHaveClass('focus-visible:ring-2');
    expect(asset).not.toHaveClass('font-medium');
  });

  it('errors: a failed units read and a failed search each say so with Retry', async () => {
    state.failUnits = true;
    const { unmount } = show();
    expect(await screen.findByText('The units could not be loaded.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    unmount();
    state.failUnits = false;
    state.failSearch = true;
    show('/setup/hierarchy?q=ext');
    expect(await screen.findByText('The search could not be completed.')).toBeInTheDocument();
    const before = calls.filter((call) => call.url.searchParams.get('q') === 'ext').length;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(calls.filter((call) => call.url.searchParams.get('q') === 'ext').length).toBeGreaterThan(before));
  });

  // UI review 48.3: the tree follows the page gates the reader has; unit pages stay closed to manager approvers
  it('roles: a manager approver sees no "Add unit", unit names as text and asset names as links', async () => {
    actAs('manager_approver');
    show();
    expect(await screen.findByText('HDPE Extruder 1')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add unit to HDPE plant' })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Open unit/ })).toBeNull();
    expect(screen.getAllByTestId('hierarchy-name').some((box) => box.textContent === 'Unit: HDPE Extruder 1')).toBe(true);
    expect(screen.getByRole('link', { name: 'Add asset to HDPE Extruder 1' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand Unit HDPE Extruder 1' }));
    expect(await screen.findByRole('link', { name: 'Open asset Main drive and gearbox' })).toBeInTheDocument();
  });

  it('roles: a master-data administrator sees "Add unit", unit links and asset links', async () => {
    actAs('master_data_admin');
    show();
    expect(await screen.findByRole('link', { name: 'Open unit HDPE Extruder 1' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add unit to HDPE plant' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand Unit HDPE Extruder 1' }));
    expect(await screen.findByRole('link', { name: 'Open asset Main drive and gearbox' })).toBeInTheDocument();
  });

  it('roles: a manager approver reads unit names in the search results as text, asset names as links', async () => {
    actAs('manager_approver');
    show('/setup/hierarchy?q=ext');
    const results = await screen.findByRole('table', { name: 'Search results' });
    expect(within(results).queryByRole('link', { name: /^Open unit/ })).toBeNull();
    expect(within(results).getByText('HDPE Extruder 1')).toBeInTheDocument();
    expect(within(results).getByRole('link', { name: 'Open asset Main drive and gearbox' })).toBeInTheDocument();
  });

  it('more matches: the card’s one "!" names only the lists the reader may open; no text under the table', async () => {
    state.moreMatches = true;
    const { unmount } = show('/setup/hierarchy?q=ext');
    expect(await screen.findByTestId('hierarchy-more-matches')).toHaveAccessibleName('More matches exist; refine the search, or use the Production units and Assets lists.');
    expect(screen.queryByText(/More matches exist/)).toBeNull();
    unmount();
    actAs('manager_approver');
    show('/setup/hierarchy?q=ext');
    expect(await screen.findByTestId('hierarchy-more-matches')).toHaveAccessibleName('More matches exist; refine the search, or use the Assets list.');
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
