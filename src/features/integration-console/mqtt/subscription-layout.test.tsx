import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { ConnectionView, IngestionJobView } from '@/api/v2/types/integrations';
import type { MqttSubscription } from './hooks/use-mqtt-subscription';
import { mqttHealthOf, subscriptionStatus } from './model/mqtt-health';
import { MQTT_CONNECTION } from './mqtt-test-fixtures';

// the card head carries the job commands, which follow the acting user's roles (page 56 C18)
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { SubscriptionStatus } = await import('./subscription-status');

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

const NOW = Date.parse('2026-10-11T08:00:00Z');
const JOB: IngestionJobView = {
  id: 'j1', connectionId: 'c1', scope: { mode: 'subscribe' }, state: 'running', leaseOwner: 'worker-1', leaseExpiry: '2026-10-11T08:01:00Z', heartbeatAt: '2026-10-11T07:59:50Z',
  committedCursor: null, lastObservationAt: '2026-10-11T07:59:49Z', lastSuccessAt: null, retryCount: 0, lastError: null, cadence: null, nextRunAt: null, health: {}, rowVersion: 1, createdAt: '2026-10-11T07:00:00Z', updatedAt: null,
};

function subscription(patch: Record<string, unknown> = {}, job: IngestionJobView | null = JOB): MqttSubscription {
  const health = mqttHealthOf({ connected: true, configVersion: 1, reconnects: 2, lastMessageAt: '2026-10-11T07:59:49Z', lastPersistAt: '2026-10-11T07:59:50Z', counters: { received: 10, accepted: 7, duplicate: 1, stale: 1, conflict: 1, quarantined: 2, quarantined_open: 4, parked: 3 }, ...patch });
  return { job, health, now: NOW, status: subscriptionStatus(job, health, NOW), isLoading: false, isError: false, error: null };
}

const FED: ConnectionView = {
  ...MQTT_CONNECTION,
  lastMessages: [
    { messageType: 'pla_declared', receivedAt: '2026-10-11T07:07:29Z', count: 3 },
    { messageType: 'downtime_stop', receivedAt: '2026-10-11T07:59:00Z', count: 9 },
  ],
};

describe('MQTT subscription card (12 Dec 2026)', () => {
  it('shows the status, the last PLA and downtime message on the plant clock, received and rejected', () => {
    render(<SubscriptionStatus connection={FED} subscription={subscription()} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-status-badge')).toHaveTextContent('Connected');
    expect(screen.getByTestId('mqtt-last-pla')).toHaveTextContent('11 Oct 10:37 (53 min ago)');
    expect(screen.getByTestId('mqtt-last-downtime')).toHaveTextContent('11 Oct 11:29 (1 min ago)');
    expect(screen.getByTestId('mqtt-received')).toHaveTextContent('10');
    expect(screen.getByTestId('mqtt-rejected')).toHaveTextContent('7');
    for (const gone of ['Last observation', 'Heartbeat', 'In flight', 'Reconnects', 'Technical connection details']) expect(screen.queryByText(gone)).toBeNull();
  });

  it('reads "None received" for a topic with no message, also when the server sends no lastMessages', () => {
    const view = render(<SubscriptionStatus connection={{ ...FED, lastMessages: [FED.lastMessages![0]] }} subscription={subscription()} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-last-downtime')).toHaveTextContent('None received');
    view.rerender(<SubscriptionStatus connection={{ ...MQTT_CONNECTION, lastMessages: undefined }} subscription={subscription()} timezone="Asia/Tehran" />);
    expect(screen.getByTestId('mqtt-last-pla')).toHaveTextContent('None received');
    expect(screen.getByTestId('mqtt-last-downtime')).toHaveTextContent('None received');
  });

  it('says a time ahead of the Traverse Forge clock instead of "0 s ago"', () => {
    const ahead = { ...MQTT_CONNECTION, lastMessages: [{ messageType: 'pla_declared' as const, receivedAt: '2026-10-11T08:03:00Z', count: 1 }] };
    render(<SubscriptionStatus connection={ahead} subscription={subscription()} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-last-pla')).toHaveTextContent('ahead of the Traverse Forge clock');
    expect(screen.getByTestId('mqtt-last-pla')).not.toHaveTextContent('ago');
  });

  it('keeps a persist failure prominent, never reporting healthy: the badge says so and the card\'s one "!" holds the error', () => {
    render(<SubscriptionStatus connection={MQTT_CONNECTION} subscription={subscription({ persistFailed: { at: '2026-10-11T07:59:45Z', error: 'Database write unavailable' } })} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'persist_failed');
    expect(screen.getByTestId('mqtt-status-badge')).toHaveTextContent('Receiving but cannot persist');
    expect(screen.getByTestId('mqtt-notice')).toHaveAttribute('aria-label', expect.stringContaining('Persist failed: Database write unavailable'));
    expect(screen.getByTestId('mqtt-notice').className).toContain('text-status-danger-fg');
  });

  it('keeps the no-job and pending-restart states', () => {
    const view = render(<SubscriptionStatus connection={MQTT_CONNECTION} subscription={subscription({}, null)} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'no_job');
    expect(screen.getByTestId('mqtt-status-badge')).toHaveTextContent('No subscription yet');
    expect(screen.getByTestId('mqtt-notice')).toHaveAttribute('aria-label', expect.stringContaining('starts within 10 s'));
    view.rerender(<SubscriptionStatus connection={{ ...MQTT_CONNECTION, configVersion: 2 }} subscription={subscription()} timezone="Asia/Tehran" />);
    expect(screen.getByTestId('mqtt-notice')).toHaveAttribute('aria-label', expect.stringContaining('Restart pending'));
  });
});
