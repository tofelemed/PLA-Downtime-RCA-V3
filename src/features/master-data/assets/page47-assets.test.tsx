import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null, setSelection: vi.fn(), loading: false }) }));

const { AssetsPage } = await import('./assets-page');

const UNITS = [
  { id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', retiredAt: null },
  { id: 'u2', code: 'EXT2', name: 'EXT-Line2', retiredAt: null },
];
const EXT1 = { id: 'a1', code: 'EXT1-Main', name: 'Main drive and gearbox', unitId: 'u1', assetType: 'Equipment', criticality: 'High', retiredAt: null };
const EXT2 = { id: 'a2', code: 'EXT2', name: 'Extruder2', unitId: 'u2', assetType: 'Equipment', criticality: 'High', retiredAt: '2026-11-01T00:00:00Z' };
const UNRATED = { id: 'a3', code: 'P-101B', name: 'Standby feed pump', unitId: 'u1', assetType: null, criticality: null, retiredAt: null };

const state = vi.hoisted(() => ({ failAssets: false }));

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}
const show = (path = '/master-data/assets') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Location />
        <AssetsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const headers = () => within(screen.getByRole('table', { name: 'Assets' })).getAllByRole('columnheader').map((cell) => cell.textContent);

/** Owner 14 Dec 2026: Configuration › Plant & equipment › Assets; four filters in one row on the left; one card. */
describe('page 47 · Assets list', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    state.failAssets = false;
    stubV2Fetch((call) => {
      if (call.url.pathname === '/api/v2/units') return jsonResponse(200, listPage(UNITS));
      if (call.url.pathname !== '/api/v2/assets') return undefined;
      if (state.failAssets) return jsonResponse(500, errorBody('INTERNAL', 'Boom'));
      const status = call.url.searchParams.get('status');
      return jsonResponse(200, listPage(status === 'all' ? [EXT1, EXT2, UNRATED] : [EXT1, UNRATED]));
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow and "Plant & equipment", the Assets tab current; "New asset" in the card head keeping the unit', async () => {
    show('/master-data/assets?unitId=u1');
    await screen.findByText('Main drive and gearbox');
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Plant & equipment' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    const tabs = within(header).getByRole('navigation', { name: 'Pages of this setup area' });
    expect(within(tabs).getByRole('link', { name: 'Assets' })).toHaveAttribute('aria-current', 'page');
    expect(within(header).queryByRole('link', { name: /New asset/ })).toBeNull();
    expect(within(screen.getByTestId('assets-card')).getByRole('link', { name: /New asset/ })).toHaveAttribute('href', '/master-data/assets/new?unitId=u1');
  });

  it('filters: search first, then Unit, Status and Sort, unlabelled, in the card head after the title; choosing a unit drops the Unit column', async () => {
    show();
    await screen.findByText('Main drive and gearbox');
    const card = screen.getByTestId('assets-card');
    const row = within(card).getByRole('group', { name: 'Assets filters' });
    expect(within(card).getByRole('heading', { level: 2, name: 'Assets' }).compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(row).getByRole('combobox', { name: 'Status' }).className).toContain('[field-sizing:content]');
    const search = within(row).getByRole('searchbox', { name: 'Search assets' });
    const unit = within(row).getByRole('combobox', { name: 'Unit' });
    expect(search.compareDocumentPosition(unit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(unit).toHaveAttribute('placeholder', 'All units');
    expect(within(row).getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('Active');
    expect(within(row).getByRole('combobox', { name: 'Sort' })).toHaveDisplayValue('Code (A–Z)');
    for (const word of ['Unit', 'Search', 'Status', 'Sort']) expect(screen.queryByText(word, { selector: 'label:not(.sr-only)' })).toBeNull();
    expect(headers()).toContain('Unit');
    fireEvent.click(within(row).getByRole('button', { name: 'Open the unit list' }));
    fireEvent.click(await within(row).findByRole('option', { name: 'HDPE Extruder 1 · Extruder1' }));
    await waitFor(() => expect(headers()).not.toContain('Unit'));
  });

  it('card: framed, titled "Assets" on screen, no help', async () => {
    show();
    await screen.findByText('Main drive and gearbox');
    const card = screen.getByTestId('assets-card');
    expect(card).toHaveClass('rounded-xl', 'border', 'bg-card');
    expect(within(card).getByRole('heading', { level: 2, name: 'Assets' })).not.toHaveClass('sr-only');
    expect(within(card).queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('cells: the code in the identifier style, the name plain, criticality a neutral badge, "Not set" for a missing type or criticality', async () => {
    show();
    const code = await screen.findByText('EXT1-Main');
    expect(code).toHaveClass('font-mono');
    const table = screen.getByRole('table', { name: 'Assets' });
    expect(within(table).queryByRole('link')).toBeNull();
    expect(within(table).getAllByText('High')[0]).toHaveAttribute('data-tone', 'neutral');
    const unrated = within(table).getByText('Standby feed pump').closest('tr') as HTMLElement;
    expect(within(unrated).getAllByText('Not set')).toHaveLength(2);
    expect(within(table).queryByText('—')).toBeNull();
  });

  it('the whole row opens the asset', async () => {
    show();
    fireEvent.click(await screen.findByText('Main drive and gearbox'));
    expect(screen.getByTestId('location')).toHaveTextContent('/master-data/assets/a1');
  });

  it('status column: shown with "Active and retired", Active in the info tone with its glyph, Retired neutral', async () => {
    show('/master-data/assets?status=all');
    await screen.findByText('Extruder2');
    expect(headers()).toContain('Status');
    const retired = within(screen.getByText('Extruder2').closest('tr') as HTMLElement).getByText('Retired');
    expect(retired).toHaveAttribute('data-tone', 'neutral');
    const active = within(screen.getByText('Main drive and gearbox').closest('tr') as HTMLElement).getByText('Active');
    expect(active).toHaveAttribute('data-tone', 'info');
    expect(active.querySelector('svg.lucide-info')).not.toBeNull();
  });

  it('phone: one stacked column per asset', async () => {
    viewport(390);
    show();
    const first = (await screen.findAllByTestId('asset-stacked'))[0];
    expect(headers()).toHaveLength(1);
    expect(first).toHaveTextContent('Main drive and gearbox · EXT1-Main');
    await waitFor(() => expect(first).toHaveTextContent('HDPE Extruder 1 · Equipment'));
    expect(within(first).getByText('High')).toHaveAttribute('data-tone', 'neutral');
  });

  it('error: a failed request shows Retry, never the empty text', async () => {
    state.failAssets = true;
    show();
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByText('No asset matches the filters.')).toBeNull();
    expect(screen.queryByText('This plant has no assets with this status yet.')).toBeNull();
  });

  it('roles (Ask 47.2): a manager approver opens the list and adds; reliability engineers and operators are refused', async () => {
    actAs('manager_approver');
    const { unmount } = show();
    await screen.findByText('Main drive and gearbox');
    expect(screen.getByRole('link', { name: /New asset/ })).toBeInTheDocument();
    unmount();
    for (const role of ['reliability_engineer', 'operator']) {
      actAs(role);
      const view = show();
      expect(screen.getByText('Your roles in this plant do not include Plant & equipment.')).toBeInTheDocument();
      expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
      view.unmount();
    }
  });
});
