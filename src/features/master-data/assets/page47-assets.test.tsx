import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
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

const show = (path = '/master-data/assets') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <AssetsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const headers = () => within(screen.getByRole('table', { name: 'Assets' })).getAllByRole('columnheader').map((cell) => cell.textContent);

// Page 47 (owner D24): eyebrow header, the list band, one framed card, cell looks, stacked rows, Ask 47.2 roles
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

  it('header: the eyebrow and the title, no breadcrumb, no header action', async () => {
    show();
    await screen.findByText('Main drive and gearbox');
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Assets' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(within(header).queryByRole('link', { name: /Add asset/ })).toBeNull();
  });

  it('band: Unit, search, Status and Sort without visible labels; choosing a unit drops the Unit column', async () => {
    show();
    await screen.findByText('Main drive and gearbox');
    const band = screen.getByRole('group', { name: 'Assets scope' });
    expect(band.compareDocumentPosition(screen.getByRole('table', { name: 'Assets' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(band).getByRole('combobox', { name: 'Unit' })).toHaveAttribute('placeholder', 'All units');
    expect((within(band).getByRole('combobox', { name: 'Status' }) as HTMLSelectElement).selectedOptions[0].textContent).toBe('Active');
    expect((within(band).getByRole('combobox', { name: 'Sort' }) as HTMLSelectElement).selectedOptions[0].textContent).toBe('Code (A–Z)');
    expect(within(band).getByRole('searchbox', { name: 'Search assets' })).toBeInTheDocument();
    for (const word of ['Unit', 'Search', 'Status', 'Sort']) expect(screen.queryByText(word, { selector: 'label:not(.sr-only)' })).toBeNull();
    // UI review 47.4: the four controls fit one line from 1000 px (unit w-56, search sm:w-60, Status sm:w-48)
    expect(within(band).getByRole('combobox', { name: 'Unit' }).closest('.w-56')).not.toBeNull();
    expect(within(band).getByRole('searchbox', { name: 'Search assets' }).closest('[class~="sm:w-60"]')).not.toBeNull();
    expect(band.querySelector('[class~="sm:w-72"]')).toBeNull();
    expect(headers()).toContain('Unit');
    fireEvent.click(within(band).getByRole('button', { name: 'Open the unit list' }));
    fireEvent.click(await within(band).findByRole('option', { name: 'HDPE Extruder 1 · Extruder1' }));
    await waitFor(() => expect(headers()).not.toContain('Unit'));
  });

  it('card: framed, titleless on screen, "Add asset" and one help button in its head', async () => {
    show('/master-data/assets?unitId=u1');
    await screen.findByText('Main drive and gearbox');
    const card = screen.getByTestId('assets-card');
    expect(card).toHaveClass('rounded-lg', 'border', 'bg-card');
    expect(within(card).getByRole('heading', { level: 2, name: 'Assets' })).toHaveClass('sr-only');
    expect(within(card).getAllByRole('button', { name: 'About this card: Assets' })).toHaveLength(1);
    expect(within(card).getByRole('link', { name: /Add asset/ })).toHaveAttribute('href', '/master-data/assets/new?unitId=u1');
    // UI review 47.7: the help says where the critical list is set, and quotes no policy value
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Assets' }));
    const help = screen.getByRole('dialog');
    expect(help).toHaveTextContent('The RCA trigger policy treats the criticalities it names as critical and halves their production limits; RCA policy lists them.');
    expect(help).not.toHaveTextContent('“critical”');
  });

  it('cells: the code in the identifier style, criticality a neutral badge, "Not set" for a missing type or criticality', async () => {
    show();
    const code = await screen.findByText('EXT1-Main');
    expect(code).toHaveClass('font-mono');
    const table = screen.getByRole('table', { name: 'Assets' });
    expect(within(table).getAllByText('High')[0]).toHaveAttribute('data-tone', 'neutral');
    const unrated = within(table).getByText('Standby feed pump').closest('tr') as HTMLElement;
    expect(within(unrated).getAllByText('Not set')).toHaveLength(2);
    expect(within(table).queryByText('—')).toBeNull();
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

  it('phone: one stacked column per asset; the band folds into one button', async () => {
    viewport(390);
    show();
    await screen.findByText(/Main drive and gearbox/);
    expect(headers()).toHaveLength(1);
    const first = screen.getAllByTestId('asset-stacked')[0];
    expect(within(first).getByRole('link', { name: 'Main drive and gearbox · EXT1-Main' })).toBeInTheDocument();
    await waitFor(() => expect(first).toHaveTextContent('HDPE Extruder 1 · Equipment'));
    expect(within(first).getByText('High')).toHaveAttribute('data-tone', 'neutral');
    expect(screen.getByRole('button', { name: 'Assets scope: All units · Active · Code (A–Z)' })).toBeInTheDocument();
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
    expect(screen.getByRole('link', { name: /Add asset/ })).toBeInTheDocument();
    unmount();
    for (const role of ['reliability_engineer', 'operator']) {
      actAs(role);
      const view = show();
      expect(screen.getByText('Your roles in this plant do not include Assets.')).toBeInTheDocument();
      expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
      view.unmount();
    }
  });
});
