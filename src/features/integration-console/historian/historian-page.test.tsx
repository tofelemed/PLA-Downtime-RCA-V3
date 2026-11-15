import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { HistorianPage } = await import('./historian-page');

const page = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/enhanced-historian']}>
        <HistorianPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Enhanced Historian page gate (the route gate decides; the page keeps its own analysis gate)', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn(async () => new Response(JSON.stringify({ items: [], nextCursor: null }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it.each(['viewer', 'Analyst', 'production_engineer', 'reliability_engineer'])('opens for the reader role %s', async (role) => {
    actAs(role);
    page();
    expect(await screen.findByTestId('historian')).toBeTruthy();
    expect(screen.queryByText('No access')).toBeNull();
  });

  it('refuses an operator without asking the server for signals', () => {
    actAs('Operator');
    page();
    expect(screen.getByText('No access')).toBeTruthy();
    expect(screen.queryByTestId('historian')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('cleanup: no header description; Trend card with its help; the band holds the signals field and the From / To dates; own empty message', async () => {
    actAs('SuperAdmin');
    page();
    await screen.findByTestId('historian');
    expect(screen.queryByText(/Trends of the signals your connections deliver/)).toBeNull();
    const card = screen.getByRole('region', { name: 'Trend' });
    expect(card.className).toContain('bg-card');
    expect(within(card).getByRole('button', { name: 'About this card: Trend' })).toBeInTheDocument();
    const band = screen.getByTestId('historian-filters');
    expect(band.className).toContain('items-end');
    expect(within(band).getByRole('combobox', { name: 'Signals' })).toBeInTheDocument();
    expect(within(band).queryByTestId('trend-add')).toBeNull();
    expect(within(band).getByLabelText('From date')).toBeInTheDocument();
    expect(within(band).getByLabelText('To date')).toBeInTheDocument();
    expect(within(band).getByLabelText('From time')).toBeInTheDocument();
    expect(within(band).queryByText('To (inclusive)')).toBeNull();
    expect(band.querySelector('input[type="date"]')).toBeNull();
    expect(await within(card).findByText(/No signals are defined yet|Choose one or more signals to trend/)).toBeInTheDocument();
  });
});
