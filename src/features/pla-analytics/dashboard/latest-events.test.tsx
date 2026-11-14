import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { dashboardScope } from '../model/dashboard-scope';

const calls = vi.hoisted(() => [] as Array<Record<string, unknown>>);
const rows = vi.hoisted(() => ({ value: [] as unknown[] }));
vi.mock('@/api/v2/queries/production-events', () => ({
  useProductionEvents: (filters: Record<string, unknown>) => {
    calls.push(filters);
    return { data: { pages: [{ items: rows.value }] }, isLoading: false, isError: false, isSuccess: true, error: null, refetch: vi.fn() };
  },
}));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ timezone: 'UTC', unitName: (id: string) => id, reasonName: (id: string) => id }),
}));

const { LatestEvents } = await import('./latest-events');

describe('Dashboard latest loss events', () => {
  it('asks the server for the newest five loss events of the unit in scope', () => {
    const scope = dashboardScope('7d', { unitId: 'u-7' }, Date.parse('2026-10-24T12:00:00Z'));
    render(
      <MemoryRouter>
        <LatestEvents scope={scope} />
      </MemoryRouter>,
    );
    expect(calls.at(-1)).toMatchObject({
      unitIds: ['u-7'],
      from: scope.from,
      to: scope.to,
      limit: 5,
      sort: '-startTime',
      physicalTypes: ['downtime', 'slowdown', 'quality_loss', 'production_loss'],
      physicalStates: ['open', 'closed'],
    });
  });

  it('leaves the units open for the whole plant', () => {
    render(
      <MemoryRouter>
        <LatestEvents scope={dashboardScope('7d', {}, Date.parse('2026-10-24T12:00:00Z'))} />
      </MemoryRouter>,
    );
    expect(calls.at(-1)?.unitIds).toBeUndefined();
  });

  it('shows the start in the short plant form without the zone, and links the Event Hub (page 39 rulings 7, 15)', () => {
    rows.value = [
      {
        id: 'e1',
        unitId: 'u-1',
        startTime: '2026-10-23T08:30:00Z',
        durationSeconds: 600,
        reasonCodeId: null,
        classification: { physicalType: 'downtime' },
      },
    ];
    const { container } = render(
      <MemoryRouter>
        <LatestEvents scope={dashboardScope('7d', {}, Date.parse('2026-10-24T12:00:00Z'))} />
      </MemoryRouter>,
    );
    rows.value = [];
    const events = screen.getByTestId('dashboard-latest-events');
    expect(events).toHaveTextContent('23 Oct 08:30');
    expect(events.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}|\(|UTC/);
    expect(within(events).getByText('Not coded')).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByRole('link', { name: 'Event Hub' }).getAttribute('href')).toMatch(/^\/events/);
    expect(container.querySelector('[data-exit-glyph]')).not.toBeNull();
  });
});
