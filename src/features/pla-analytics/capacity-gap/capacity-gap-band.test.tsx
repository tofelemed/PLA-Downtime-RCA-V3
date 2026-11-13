import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureV2Session } from '@/api/v2/config';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ timezone: 'Asia/Tehran', units: [{ id: 'u1', name: 'HDPE Extruder 1' }, { id: 'u2', name: 'EXT-Line2' }], unitName: (id: string) => id }),
}));

const { CapacityGapFilters } = await import('./capacity-gap-filters');

const PRODUCTS = [{ id: 'pr1', name: 'HDPE grade A' }, { id: 'pr2', name: 'HDPE grade B' }];
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

describe('Capacity gap band (page 8 rulings 2–4)', () => {
  let client: QueryClient;
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async () => json({ items: PRODUCTS, nextCursor: null, asOf: '2026-11-12T10:00:00.000Z', scope: { tenantId: 'tenant-a' } })));
  });
  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
  });

  const renderBand = (unitIds: string[] = [], onFilters = vi.fn()) => {
    render(
      <QueryClientProvider client={client}>
        <CapacityGapFilters unitIds={unitIds} filters={{ productIds: [], asOf: '' }} onUnits={vi.fn()} onFilters={onFilters} end={<a href="/reports">Reports &amp; exports ↗</a>} />
        <button type="button">elsewhere</button>
      </QueryClientProvider>,
    );
    return onFilters;
  };
  const band = () => screen.getByRole('group', { name: 'Capacity gap scope' });
  const follows = (first: Element, second: Element) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

  it('band order: Units, Products, As of, then the end', () => {
    renderBand();
    const group = within(band());
    const units = group.getByRole('combobox', { name: 'Units' });
    const products = group.getByRole('combobox', { name: 'Products' });
    const asOf = group.getByLabelText('As of');
    const end = group.getByRole('link', { name: 'Reports & exports ↗' });
    expect(follows(units, products)).toBe(true);
    expect(follows(products, asOf)).toBe(true);
    expect(follows(asOf, end)).toBe(true);
    expect(band()).toHaveAttribute('data-testid', 'capacity-gap-filters');
  });

  it('on a phone the band is one button reading units, products and the time the rates are read (UI review X2)', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: 390 >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    renderBand(['u1']);
    await userEvent.click(within(band()).getByRole('button', { name: 'Capacity gap scope: HDPE Extruder 1 · All products · As of now' }));
    const sheet = screen.getByRole('dialog', { name: 'Capacity gap scope' });
    for (const id of ['capacity-filter-units', 'capacity-filter-products']) expect(within(sheet).getByTestId(id)).toBeInTheDocument();
    expect(within(sheet).getByLabelText('As of')).toBeInTheDocument();
  });

  it('8.3 · As of is the plant-date field of the window controls: typed date sized to a date, with the calendar button', () => {
    renderBand();
    const field = within(band()).getByRole('textbox', { name: 'As of' });
    expect(field).toHaveClass('md:w-[7.5rem]');
    expect(field).toHaveAttribute('placeholder', 'YYYY-MM-DD');
    expect(within(band()).getByRole('button', { name: 'Open calendar for As of' })).toBeInTheDocument();
  });

  it('named by their options', () => {
    renderBand();
    expect(screen.getByRole('combobox', { name: 'Units' })).toHaveAttribute('placeholder', 'All units');
    expect(screen.getByRole('combobox', { name: 'Products' })).toHaveAttribute('placeholder', 'All products');
  });

  it('one unit ticked reads its name', () => {
    renderBand(['u1']);
    expect(screen.getByRole('combobox', { name: 'Units' })).toHaveAttribute('placeholder', 'HDPE Extruder 1');
  });

  it('no checklist buttons, no Clear, no info button', () => {
    renderBand();
    expect(screen.queryByRole('button', { name: /^Units:/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Products:/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Clear/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'About As of' })).toBeNull();
    expect(within(band()).getByText('As of')).toBeVisible();
  });

  it('products apply when the list closes', async () => {
    const onFilters = renderBand();
    await userEvent.click(screen.getByRole('button', { name: 'Show all products' }));
    await userEvent.click(await screen.findByRole('option', { name: 'HDPE grade A' }));
    expect(onFilters).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'elsewhere' }));
    expect(onFilters).toHaveBeenCalledTimes(1);
    expect(onFilters).toHaveBeenCalledWith({ productIds: ['pr1'] });
  });
});
