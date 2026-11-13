import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { RcaListPage } = await import('./rca-list-page');

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const list = { items: [], nextCursor: null, asOf: '2026-10-19T00:00:00Z', scope: { tenantId: 'tenant-a' } };
const SUMMARY = { total: 3, open: 2, overdue: 1, critical: 0, overdueActions: 0, effectivenessPending: 0, byStatus: [{ status: 'Closed', count: 1 }], asOf: '2026-10-19T00:00:00Z' };

const renderAt = (entry: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <RcaListPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

/** The band select look of pages 1–17: a native select, its name read by screen readers only (page 18 rulings 3–5). */
const expectBandSelect = (select: HTMLElement) => {
  expect(select.tagName).toBe('SELECT');
  expect(select.className).toContain('h-9');
  expect(document.querySelector(`label[for="${select.id}"]`)).toHaveClass('sr-only');
};

describe('/rca cleanup (owner direction 24 Oct 2026, redesigned on page 18)', () => {
  beforeEach(() => {
    actAs('SuperAdmin', 'u-1');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => json(new URL(url).pathname.endsWith('/rcas/summary') ? SUMMARY : list)));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('Investigations: no header description; counts in the card, New investigation in the band, the filters named by their options', async () => {
    renderAt('/rca');
    const card = screen.getByRole('region', { name: 'Investigations' });
    expect(await within(card).findByText('All: 3')).toBeInTheDocument();
    expect(screen.queryByText(/Investigations of this plant/)).toBeNull();
    expect(screen.queryByText(/Triggers only recommend/)).toBeNull();
    const band = screen.getByRole('group', { name: 'Investigation filters' });
    expect(within(band).getByTestId('new-case')).toHaveTextContent('New investigation');
    const filters = within(band).getByTestId('case-filters');
    for (const name of ['Status', 'Priority', 'Target date', 'Open or closed']) expectBandSelect(within(filters).getByRole('combobox', { name }));
    expect(within(band).getByRole('searchbox', { name: 'Search investigation titles' })).toHaveAttribute('placeholder', 'Search titles');
    expect(screen.queryByText('Search')).toBeNull();
    expect(card.className).toContain('bg-card');
    expect(within(card).getByRole('button', { name: 'About this card: Investigations' })).toBeInTheDocument();
  });

  it('Investigations: an empty list without filters says there is none yet (not "No data for these dates")', async () => {
    renderAt('/rca');
    expect(await screen.findByText('No investigations yet.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
    expect(screen.queryByText('No data for these dates')).toBeNull();
    expect(screen.queryByText(/Open one from an event in the Event Hub/)).toBeNull();
  });

  it('Investigations: an empty filtered list keeps its own message and the Clear filters action', async () => {
    renderAt('/rca?priority=High');
    expect(await screen.findByText('No investigation matches these filters.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
  });

  it('Actions: no description; unit first, band selects and the two checkboxes; own empty message with Reset filters', async () => {
    renderAt('/rca?tab=actions&mine=true');
    expect(await screen.findByText('You own no action that matches these filters.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset filters' })).toBeInTheDocument();
    expect(screen.queryByText(/earliest due date first/)).toBeNull();
    const card = screen.getByRole('region', { name: 'Actions' });
    expect(within(card).getByRole('button', { name: 'About this card: Actions' })).toBeInTheDocument();
    const bar = screen.getByTestId('action-filters');
    expectBandSelect(within(bar).getByRole('combobox', { name: 'Unit' }));
    expectBandSelect(within(bar).getByRole('combobox', { name: 'Status' }));
    expect(within(bar).getAllByRole('combobox')[0]).toBe(within(bar).getByRole('combobox', { name: 'Unit' }));
    expect(within(bar).getByLabelText('Mine')).toBeInTheDocument();
    expect(within(bar).getByLabelText('Overdue')).toBeInTheDocument();
  });

  it('Recommended: no description; the unit as a band select; own empty message', async () => {
    renderAt('/rca?tab=recommended');
    expect(await screen.findByText('No RCA trigger has fired on an event without an investigation.')).toBeInTheDocument();
    expect(screen.queryByText(/Stops where an RCA trigger fired/)).toBeNull();
    const card = screen.getByRole('region', { name: 'Recommended investigations' });
    expect(within(card).getByRole('button', { name: 'About this card: Recommended investigations' })).toBeInTheDocument();
    expectBandSelect(within(screen.getByTestId('recommendation-filters')).getByRole('combobox', { name: 'Unit' }));
  });
});
