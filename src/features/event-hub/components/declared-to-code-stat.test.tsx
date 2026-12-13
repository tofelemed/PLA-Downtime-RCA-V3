import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { defaultFilters } from '../model/event-filters';

const state = { pages: [{ items: [{ id: 'a' }, { id: 'b' }] }], hasNextPage: false, isError: false };
const sent: unknown[] = [];
vi.mock('@/api/v2/queries/production-events', () => ({
  useProductionEvents: (query: unknown) => {
    sent.push(query);
    return { data: { pages: state.pages }, hasNextPage: state.hasNextPage, isLoading: false, isError: state.isError };
  },
}));
vi.mock('@/api/v2/queries/use-v2-list', () => ({
  flattenPages: (pages: Array<{ items: unknown[] }> | undefined) => (pages ?? []).flatMap((page) => page.items),
}));
vi.mock('../use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC' }) }));
vi.mock('@/features/ux-kit/use-number-format', () => ({ useNumberFormat: () => ({ number: (value: number) => String(value) }) }));

const { ToCodeTile } = await import('./declared-to-code-stat');
const filters = { ...defaultFilters({ from: '2026-10-01T00:00:00.000Z', to: '2026-10-31T00:00:00.000Z', label: 'October' }), unitIds: ['u1'], q: 'seal' };
const show = (declared: boolean) => render(<MemoryRouter initialEntries={['/events']}><ToCodeTile filters={filters} declared={declared} /></MemoryRouter>);
const valueOf = (testId: string) => within(screen.getByTestId(testId)).getByTestId('kpi-card-value').textContent;

describe('to-code tile (page 29 ruling 8, Ask 3)', () => {
  it('declared plant: production loss days to code, the count only, with a plus when more pages exist', () => {
    const { unmount } = show(true);
    const tile = screen.getByTestId('quick-stats-production-loss');
    expect(tile).toHaveTextContent('Production loss days to code');
    expect(valueOf('quick-stats-production-loss')).toBe('2');
    expect(sent.at(-1)).toMatchObject({ physicalTypes: ['production_loss'], codingStates: ['uncoded'], limit: 100, unitIds: ['u1'] });
    unmount();
    state.hasNextPage = true;
    show(true);
    expect(valueOf('quick-stats-production-loss')).toBe('2+');
    state.hasNextPage = false;
  });

  it('declared plant: the whole card applies the To code preset in the page (P01 KPI card, no "List" link)', () => {
    show(true);
    const link = screen.getByTestId('quick-stats-production-loss');
    expect(link.tagName).toBe('A');
    expect(screen.getAllByRole('link')).toHaveLength(1);
    const url = new URL(link.getAttribute('href') ?? '', 'http://app');
    expect(url.pathname).toBe('/events');
    expect(url.searchParams.get('kinds')).toBe('production_loss');
    expect(url.searchParams.get('coding')).toBe('uncoded');
    expect(url.searchParams.get('units')).toBe('u1');
    expect(url.searchParams.has('q')).toBe(false);
  });

  it('computed plant: stops to code, its own drill; "—" when the count failed', () => {
    const { unmount } = show(false);
    expect(screen.getByTestId('quick-stats-stops-to-code')).toHaveTextContent('Stops to code');
    expect(sent.at(-1)).toMatchObject({ physicalTypes: ['downtime'], codingStates: ['uncoded'] });
    expect(new URL(screen.getByTestId('quick-stats-stops-to-code').getAttribute('href') ?? '', 'http://app').searchParams.get('kinds')).toBe('downtime');
    unmount();
    state.isError = true;
    show(false);
    expect(valueOf('quick-stats-stops-to-code')).toBe('—');
    state.isError = false;
  });
});
