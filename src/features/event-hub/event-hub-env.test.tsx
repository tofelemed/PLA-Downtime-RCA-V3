import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { useEventHubEnv } from './use-event-hub-env';

const zone = vi.hoisted(() => ({ value: { timezone: 'UTC', source: 'loading', loading: true } }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => zone.value }));
vi.mock('@/api/v2/queries/units', () => ({ useUnits: () => ({ data: undefined, isLoading: false }) }));
vi.mock('@/api/v2/queries/reference-data', () => ({ useAllCodes: () => ({ data: undefined, complete: true, isError: false }) }));
const urlDays = vi.hoisted(() => ({ value: { window: null as { from: string; to: string } | null, pending: false } }));
vi.mock('@/features/ux-kit/use-url-plant-days', () => ({ useUrlPlantDays: () => urlDays.value }));

const { EventHubEnvProvider } = await import('./event-hub-env');

const inRouter = (ui: ReactNode) => <MemoryRouter initialEntries={['/events?from=2026-11-01&to=2026-11-15']}>{ui}</MemoryRouter>;

function Zone() {
  const env = useEventHubEnv();
  return <p data-testid="env-zone">{env.timezone}</p>;
}

describe('EventHubEnvProvider waits for the plant zone (1.9 review fix 10)', () => {
  it('while the plant clock loads it shows the loading state, never UTC as plant time', () => {
    zone.value = { timezone: 'UTC', source: 'loading', loading: true };
    render(
      inRouter(
        <EventHubEnvProvider tenantId="tenant-a">
          <Zone />
        </EventHubEnvProvider>,
      ),
    );
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(screen.queryByTestId('env-zone')).toBeNull();
  });

  it('once the clock answers, its pages and forms get the plant zone', () => {
    zone.value = { timezone: 'Asia/Tehran', source: 'plant', loading: false };
    render(
      inRouter(
        <EventHubEnvProvider tenantId="tenant-a">
          <Zone />
        </EventHubEnvProvider>,
      ),
    );
    expect(screen.getByTestId('env-zone')).toHaveTextContent('Asia/Tehran');
  });

  it('waits while date-only address bounds resolve to production days on the server (1.9 review fix 11)', () => {
    zone.value = { timezone: 'Asia/Tehran', source: 'plant', loading: false };
    urlDays.value = { window: null, pending: true };
    render(
      inRouter(
        <EventHubEnvProvider tenantId="tenant-a">
          <Zone />
        </EventHubEnvProvider>,
      ),
    );
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    urlDays.value = { window: null, pending: false };
  });
});
