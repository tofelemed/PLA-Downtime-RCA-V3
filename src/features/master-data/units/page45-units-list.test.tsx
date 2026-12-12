import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null, setSelection: vi.fn(), loading: false }) }));

const writer = vi.hoisted(() => ({ canWrite: true }));
vi.mock('../hooks/use-master-data-writer', () => ({ useMasterDataWriter: () => writer.canWrite }));

const { UnitsPage } = await import('./units-page');

const LONG = 'Extruder production function; owns the production account (pellet output at the extruder outlet)';
const unit = (id: string, code: string, name: string, extra: Record<string, unknown> = {}) => ({
  id, code, name, description: 'test', siteId: null, siteName: 'HDPE plant', retiredAt: null, rowVersion: 1, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z', ...extra,
});
const ACTIVE = [
  unit('u2', 'EXT-Line2', 'EXT-Line2'),
  unit('u1', 'Extruder1', 'HDPE Extruder 1', { description: LONG, siteId: 's2', siteName: 'North yard' }),
  unit('u3', 'Blank', 'Blank unit', { description: null, liveFrom: '2026-10-01T02:30:00Z', liveBasis: 'migration' }),
];
const RETIRED = unit('u4', 'Old', 'Old line', { retiredAt: '2026-10-05T00:00:00Z' });
const MAIN = { id: 's1', name: 'HDPE plant', timezone: 'Asia/Tehran', operationalDayStart: '06:00:00', isDefault: true, unitCount: 3 };
const NORTH = { id: 's2', name: 'North yard', timezone: 'Asia/Tehran', operationalDayStart: '07:00:00', isDefault: false, unitCount: 1 };

const world = { sites: [MAIN] as unknown[], empty: false, fail: false };

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}
const show = (path = '/master-data/units') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Location />
        <UnitsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
const table = () => screen.getByRole('table', { name: 'Production units' });
const headers = () => within(table()).getAllByRole('columnheader').map((cell) => cell.textContent);
const rowOf = (name: string) => screen.findByRole('row', { name: new RegExp(name) });

beforeEach(() => {
  actAs('SuperAdmin');
  Object.assign(world, { sites: [MAIN], empty: false, fail: false });
  writer.canWrite = true;
  stubV2Fetch((call) => {
    const path = call.url.pathname;
    if (path === '/api/v2/sites') return jsonResponse(200, listPage(world.sites));
    if (path !== '/api/v2/units') return undefined;
    if (world.fail) return jsonResponse(500, errorBody('INTERNAL', 'Units could not be read'));
    const status = call.url.searchParams.get('status');
    const rows = status === 'retired' ? [RETIRED] : status === 'all' ? [...ACTIVE, RETIRED] : ACTIVE;
    return jsonResponse(200, listPage(world.empty ? [] : rows));
  });
});
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });

describe('page 45 units list', () => {
  it('header: the eyebrow "Configuration" and the title, no breadcrumb and no "Add unit" in it', async () => {
    show();
    const heading = await screen.findByRole('heading', { level: 1, name: 'Production units' });
    expect(heading.previousElementSibling).toHaveTextContent('Configuration');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(within(heading.closest('header')!).queryByRole('link', { name: /Add unit/ })).toBeNull();
    expect(document.title.startsWith('Configuration · Production units')).toBe(true);
  });

  it('area tabs: "Production units" is the current tab in the shared tab look', async () => {
    show();
    const tabs = await screen.findByRole('navigation', { name: 'Pages of this setup area' });
    const current = within(tabs).getByRole('link', { name: 'Production units' });
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(current.className).toContain('bg-surface-selected');
  });

  it('band: search, Status and Sort named by their options before the card; "Active and retired units" adds the Status column', async () => {
    show();
    await rowOf('HDPE Extruder 1');
    const band = screen.getByRole('group', { name: 'Units scope' });
    const card = screen.getByRole('region', { name: 'Unit list' });
    expect(band.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(band).getByRole('searchbox', { name: 'Search units' })).toBeInTheDocument();
    const status = within(band).getByRole('combobox', { name: 'Status' });
    expect(status).toHaveDisplayValue('Active units');
    expect(within(band).getByRole('combobox', { name: 'Sort' })).toHaveDisplayValue('Code (A–Z)');
    // no visible labels: the selects' labels are for screen readers only
    for (const word of ['Search', 'Status', 'Sort']) {
      const label = within(band).queryByText(word, { exact: true });
      expect(label === null || label.classList.contains('sr-only'), word).toBe(true);
    }
    expect(headers()).not.toContain('Status');
    fireEvent.change(status, { target: { value: 'all' } });
    expect(screen.getByTestId('location')).toHaveTextContent('status=all');
    await rowOf('Old line');
    expect(headers()).toContain('Status');
  });

  // a plant administrator writes units through its legacy manager_approver role, so the read-only branch is driven here
  it('card: "Unit list" with "Add unit" and one help; a role that cannot write units gets the read-only note instead', async () => {
    const { unmount } = show();
    await rowOf('HDPE Extruder 1');
    const card = screen.getByRole('region', { name: 'Unit list' });
    expect(card).toHaveAttribute('data-testid', 'units-card');
    expect(within(card).getByRole('link', { name: /Add unit/ })).toHaveAttribute('href', '/master-data/units/new');
    expect(within(card).getAllByRole('button', { name: /^About this card: / }).map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Unit list']);
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Unit list' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('About production units');
    expect(dialog).toHaveTextContent('rate import files');
    expect(dialog).toHaveTextContent('a unit with active assets cannot be retired');
    unmount();
    writer.canWrite = false;
    show();
    await rowOf('HDPE Extruder 1');
    const readCard = screen.getByRole('region', { name: 'Unit list' });
    expect(within(readCard).queryByRole('link', { name: /Add unit/ })).toBeNull();
    expect(within(readCard).getByTestId('read-only-hint')).toHaveTextContent('Read-only');
  });

  it('cells: monospace code, "No description" for an empty one, no unit of measure column (6.4c), the whole description on hover', async () => {
    show();
    const extruder = await rowOf('HDPE Extruder 1');
    expect(within(extruder).getByText('Extruder1')).toHaveClass('font-mono');
    expect(within(extruder).getByText(LONG)).toHaveAttribute('title', LONG);
    // UI review 45.2: no fixed 448 px cap; the description takes the column's remaining width and is cut only when it overflows
    expect(within(extruder).getByText(LONG)).not.toHaveClass('max-w-md');
    expect(within(extruder).getByText(LONG)).toHaveClass('truncate', 'w-0', 'min-w-full');
    expect(screen.getByRole('columnheader', { name: 'Description' })).toHaveStyle({ width: '100%' });
    expect(within(extruder).getByRole('link', { name: 'HDPE Extruder 1' }).closest('td')).toHaveClass('whitespace-nowrap');
    const blank = await rowOf('Blank unit');
    expect(screen.queryByRole('columnheader', { name: 'Unit of measure' })).toBeNull();
    expect(within(blank).getByText('No description')).toBeInTheDocument();
  });

  it('Live column (7.8): "Not live", or "Live before the go-live gate (checks not run)" for a unit the migration made live', async () => {
    show();
    await rowOf('HDPE Extruder 1');
    expect(headers()).toContain('Live');
    expect(within(await rowOf('HDPE Extruder 1')).getByText('Not live')).toBeInTheDocument();
    expect(within(await rowOf('Blank unit')).getByText('Live before the go-live gate (checks not run)')).toBeInTheDocument();
  });

  it('site column: none with one site; with two, the site of each unit and the default named', async () => {
    const { unmount } = show();
    await rowOf('HDPE Extruder 1');
    await waitFor(() => expect(headers()).not.toContain('Site'));
    unmount();
    world.sites = [MAIN, NORTH];
    show();
    await rowOf('HDPE Extruder 1');
    await waitFor(() => expect(headers()).toContain('Site'));
    expect(within(await rowOf('EXT-Line2')).getByText('HDPE plant (default)')).toBeInTheDocument();
    expect(within(await rowOf('HDPE Extruder 1')).getByText('North yard')).toBeInTheDocument();
  });

  it('row link: a row and its name open the unit with the list address as the way back', async () => {
    show('/master-data/units?status=all');
    const row = await rowOf('HDPE Extruder 1');
    const expected = `/master-data/units/u1?back=${encodeURIComponent('/master-data/units?status=all')}`;
    expect(within(row).getByRole('link', { name: 'HDPE Extruder 1' })).toHaveAttribute('href', expected);
    fireEvent.click(within(row).getByText('Extruder1'));
    expect(screen.getByTestId('location')).toHaveTextContent(expected);
  });

  it('phone: one stacked column per unit and the band folded to one summary button', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    show();
    const row = await rowOf('HDPE Extruder 1');
    expect(headers()).toHaveLength(1);
    const text = row.textContent?.split(String.fromCharCode(160)).join(' ') ?? '';
    for (const part of ['HDPE Extruder 1', 'Extruder1', LONG]) expect(text).toContain(part);
    expect(text).not.toContain('Extruder1 · t');
    expect(within(screen.getByRole('group', { name: 'Units scope' })).getByRole('button', { name: /Active units · Code \(A–Z\)/ })).toBeInTheDocument();
  });

  it('empty texts: the actual reason; a refused request shows Retry and none of them', async () => {
    world.empty = true;
    const cases: Array<[string, string]> = [
      ['/master-data/units', 'No units in this plant yet.'],
      ['/master-data/units?status=retired', 'No retired units.'],
      ['/master-data/units?q=zzz', 'No unit matches the search.'],
    ];
    for (const [path, text] of cases) {
      const { unmount } = show(path);
      expect(await screen.findByText(text)).toBeInTheDocument();
      unmount();
    }
    world.fail = true;
    show();
    expect(await screen.findByRole('button', { name: /Retry/ }, { timeout: 5000 })).toBeInTheDocument();
    for (const [, text] of cases) expect(screen.queryByText(text)).toBeNull();
  });

  it('no foot strip "Next" link (owner 9 Dec 2026)', async () => {
    show();
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });
});
