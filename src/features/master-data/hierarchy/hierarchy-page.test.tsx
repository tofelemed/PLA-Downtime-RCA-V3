import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';
import { codeAndName } from './record-label';

const ORG = { id: 'o1', code: 'MARUN', name: 'Marun', canEdit: true };
const PLANT = { id: 'tenant-a', code: 'P1', name: 'HDPE plant', organizationId: 'o1', canEdit: true };
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: { organization: ORG, tenant: PLANT }, setSelection: vi.fn(), loading: false }) }));
vi.mock('@/features/plant-selector/use-plant-directory', () => ({
  usePlantDirectory: () => ({ organizations: [ORG], tenants: [PLANT], isLoading: false, error: null, retry: vi.fn() }),
}));

const { HierarchyPage } = await import('./hierarchy-page');

const UNITS = [
  { id: 'u1', code: 'EXT-Line2', name: 'EXT-Line2', retiredAt: null },
  { id: 'u2', code: 'Extruder1', name: 'HDPE Extruder 1', retiredAt: null },
];

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/setup/hierarchy']}>
        <HierarchyPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

// Plant & equipment cleanup (25 Oct 2026)
describe('plant hierarchy page', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    stubV2Fetch((call) => (call.url.pathname === '/api/v2/units' ? jsonResponse(200, listPage(UNITS)) : undefined));
  });
  afterEach(() => vi.unstubAllGlobals());

  // owner 14 Dec 2026: the search sits on the left of the card head (a table's filters in its card head); no band, no "?", no description
  it('has no header or section description; the tree is in a card without "?"; the card head holds the search', async () => {
    show();
    const tree = await screen.findByRole('list', { name: 'Plant hierarchy' });
    expect(screen.queryByText('Organization, plants, units and assets of the plants you can work in.')).toBeNull();
    expect(screen.queryByText(/are managed in/)).toBeNull();
    const card = screen.getByTestId('hierarchy-card');
    expect(card).toContainElement(tree);
    expect(within(card).queryByRole('button', { name: /About this card/ })).toBeNull();
    expect(within(screen.getByRole('banner')).queryByRole('searchbox')).toBeNull();
    expect(within(card).getByRole('searchbox', { name: 'Search units and assets' })).toHaveClass('h-8');
  });

  // page 48 ruling 5: the name is the link ("Open" goes), the other actions stay; the code has its own column (14 Dec 2026)
  it('names a unit once in the name column, its code in the code column; the name opens it; actions stay', async () => {
    show();
    expect(await screen.findByRole('link', { name: 'Open unit EXT-Line2' })).toHaveTextContent(/^EXT-Line2$/);
    // one value per cell: the name in its column, the code in the code column
    expect(screen.getAllByText('EXT-Line2', { exact: true }).map((cell) => cell.closest('[data-testid]')?.getAttribute('data-testid'))).toEqual(['hierarchy-name', 'hierarchy-code']);
    expect(screen.queryByText('EXT-Line2 · EXT-Line2')).toBeNull();
    expect(screen.getByText('HDPE Extruder 1', { exact: true })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open unit EXT-Line2' })).toHaveTextContent('EXT-Line2');
    expect(screen.getByRole('link', { name: 'Add unit to HDPE plant' })).toBeTruthy();
  });

  it('the search replaces the tree in the same card; the search box stays the same element (keeps focus)', async () => {
    show();
    await screen.findByRole('list', { name: 'Plant hierarchy' });
    const box = screen.getByRole('searchbox', { name: 'Search units and assets' });
    fireEvent.change(box, { target: { value: 'EXT' } });
    expect(await screen.findByRole('table', { name: 'Search results' }, { timeout: 3000 })).toBeTruthy();
    expect(screen.getByRole('searchbox', { name: 'Search units and assets' })).toBe(box);
  });

  it('codeAndName compares code and name without case or spaces', () => {
    expect(codeAndName('EXT-1', ' ext-1 ')).toBe(' ext-1 ');
    expect(codeAndName('EXT-1', 'Extruder')).toBe('Extruder · EXT-1');
  });
});
