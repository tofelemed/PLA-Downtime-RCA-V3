import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null, setSelection: vi.fn(), loading: false }) }));

const { UnitDetailPage } = await import('./unit-detail-page');

const UNIT = {
  id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', description: null, siteId: null, siteName: 'HDPE plant', retiredAt: null, rowVersion: 1,
  createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
};
const LIST = '/master-data/units?status=all&q=line';

beforeEach(() => {
  // the Radix switch "Counts in plant total" (5.7b) measures its hidden input
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin');
  stubV2Fetch((call) => (call.url.pathname === '/api/v2/units/u1' ? jsonResponse(200, UNIT) : jsonResponse(200, listPage([]))));
});
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });

/** Page 45 ruling 8: the unit opened from a filtered list returns to that list, its search, status and sort kept. */
describe('unit page way back', () => {
  it('Cancel and the band’s way back return to the list address it was opened from', async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[`/master-data/units/u1?back=${encodeURIComponent(LIST)}`]}>
          <Routes>
            <Route path="/master-data/units/:unitId" element={<UnitDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole('textbox', { name: /^Name/ });
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', LIST);
    // page 46: the band names the way back "Production units"
    expect(within(screen.getByRole('group', { name: 'Production unit' })).getByRole('link', { name: 'Production units' })).toHaveAttribute('href', LIST);
  });
});
