import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { IngestionJobView } from '@/api/v2/types/integrations';
import type { MqttSubscription } from './hooks/use-mqtt-subscription';
import { mqttHealthOf, subscriptionStatus } from './model/mqtt-health';
import { MQTT_CONNECTION } from './mqtt-test-fixtures';

// the card head carries the job commands, which follow the acting user's roles (page 56 C18)
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { SubscriptionCounters } = await import('./subscription-counters');
const { SubscriptionStatus } = await import('./subscription-status');

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;

const NOW = Date.parse('2026-10-11T08:00:00Z');
const JOB: IngestionJobView = {
  id: 'j1', connectionId: 'c1', scope: { mode: 'subscribe' }, state: 'running', leaseOwner: 'worker-1', leaseExpiry: '2026-10-11T08:01:00Z', heartbeatAt: '2026-10-11T07:59:50Z',
  committedCursor: null, lastObservationAt: '2026-10-11T07:59:49Z', lastSuccessAt: null, retryCount: 0, lastError: null, cadence: null, nextRunAt: null, health: {}, rowVersion: 1, createdAt: '2026-10-11T07:00:00Z', updatedAt: null,
};

function subscription(patch: Record<string, unknown> = {}, job: IngestionJobView | null = JOB): MqttSubscription {
  const health = mqttHealthOf({ connected: true, configVersion: 1, sourceAvailable: true, effectiveClientId: 'proact-c1', sessionPresent: true, reconnects: 2, lastMessageAt: '2026-10-11T07:59:49Z', lastPersistAt: '2026-10-11T07:59:50Z', subscribedTopics: ['proact/v1/+/+/+/+/events'], counters: { received: 10, accepted: 7, duplicate: 1, stale: 1, conflict: 1, quarantined: 2, quarantined_open: 4, parked: 3 }, ...patch });
  return { job, health, now: NOW, status: subscriptionStatus(job, health, NOW), isLoading: false, isError: false, error: null };
}

describe('MQTT subscription health presentation', () => {
  it('keeps health, observation and operational facts visible with technical details collapsed', () => {
    render(<SubscriptionStatus connection={MQTT_CONNECTION} subscription={subscription()} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-status-badge')).toHaveTextContent('Connected');
    expect(screen.getByTestId('mqtt-source-available')).toBeVisible();
    for (const label of ['Last observation', 'Last message', 'Last persist (since the data intake last restarted)', 'Heartbeat', 'In flight', 'Reconnects']) expect(screen.getByText(label)).toBeVisible();
    expect(screen.getByTestId('mqtt-technical-details')).not.toHaveAttribute('open');
    expect(screen.getByTestId('mqtt-client-id')).not.toBeVisible();
    expect(screen.getByText('Session present on last connect')).not.toBeVisible();
  });

  it('says the persist fact restarts with the data intake, and "none received" when no message ever arrived (QA L24)', () => {
    const silent = { ...MQTT_CONNECTION, feed: { status: 'connected' as const, label: 'Connected', since: null } };
    render(<SubscriptionStatus connection={silent} subscription={subscription({ lastMessageAt: null, lastPersistAt: null })} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-last-message')).toHaveTextContent('none received');
    expect(screen.getByText('none since the data intake last restarted')).toBeVisible();
    expect(screen.queryByText('never')).toBeNull();
  });

  it('role check #9: the last message is the list row’s (stored deliveries included), not only since the restart', () => {
    const fed = { ...MQTT_CONNECTION, feed: { status: 'disconnected' as const, label: 'Disconnected', since: '2026-10-11T07:07:29Z' } };
    render(<SubscriptionStatus connection={fed} subscription={subscription({ lastMessageAt: null })} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-last-message')).toHaveTextContent('11 Oct 10:37 (53 min ago)');
    expect(screen.getByTestId('mqtt-last-message')).not.toHaveTextContent('none');
  });

  it('says a time ahead of the Traverse Forge clock instead of "0 s ago"', () => {
    const ahead = { ...MQTT_CONNECTION, feed: { status: 'connected' as const, label: 'Connected', since: '2026-10-11T08:03:00Z' } };
    render(<SubscriptionStatus connection={ahead} subscription={subscription({ lastMessageAt: '2026-10-11T08:03:00Z' })} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-last-message')).toHaveTextContent('ahead of the Traverse Forge clock');
    expect(screen.getByTestId('mqtt-last-message')).not.toHaveTextContent('ago');
  });

  it('keeps persistence failures and source unavailability prominent, never reporting healthy', () => {
    render(<SubscriptionStatus connection={MQTT_CONNECTION} subscription={subscription({ sourceAvailable: false, persistFailed: { at: '2026-10-11T07:59:45Z', error: 'Database write unavailable' } })} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'persist_failed');
    expect(screen.getByTestId('mqtt-status-badge')).toHaveTextContent('Receiving but cannot persist');
    expect(screen.getByTestId('mqtt-persist-failure')).toBeVisible();
    expect(screen.getByTestId('mqtt-persist-failure')).toHaveTextContent('Database write unavailable');
    expect(screen.getByTestId('mqtt-source-available')).toHaveTextContent('unavailable');
    expect(screen.getByTestId('mqtt-technical-details')).not.toHaveAttribute('open');
  });

  it('reveals every technical fact on request and preserves all eight counters', () => {
    const current = subscription({ lastAvailabilityAt: '2026-10-11T07:59:00Z' });
    render(<><SubscriptionStatus connection={MQTT_CONNECTION} subscription={current} timezone="Asia/Tehran" /><SubscriptionCounters health={current.health} /></>, { wrapper });
    fireEvent.click(screen.getByText('Technical connection details'));
    const details = screen.getByTestId('mqtt-technical-details');
    expect(details).toHaveAttribute('open');
    expect(screen.getByTestId('mqtt-client-id')).toHaveTextContent('proact-c1');
    for (const label of ['Effective client id', 'Session present on last connect', 'Lease', 'Subscribed filters', 'Last availability message']) expect(within(details).getByText(label)).toBeVisible();
    expect(details).toHaveTextContent('worker-1 until 11 Oct 11:31');
    expect(details).toHaveTextContent('proact/v1/+/+/+/+/events');
    for (const [key, value] of Object.entries(current.health.counters)) expect(screen.getByTestId(`mqtt-counter-${key}`)).toHaveTextContent(String(value));
    expect(screen.getByTestId('mqtt-counters').querySelectorAll('[data-counter]')).toHaveLength(8);
  });

  it('separates decode rejections from open normalisation quarantine, listed before the open parking (F6)', () => {
    render(<SubscriptionCounters health={subscription().health} />, { wrapper });
    const counters = screen.getByTestId('mqtt-counters');
    const label = (key: string) => counters.querySelector(`[data-counter="${key}"]`);
    expect(label('quarantined')).toHaveTextContent('Rejected at decode');
    expect(label('quarantined_open')).toHaveTextContent('Quarantined (open)');
    expect(counters.querySelector('[data-counter="quarantined_open"]')).toHaveTextContent('4');
    const keys = Array.from(counters.querySelectorAll('[data-counter]')).map((row) => row.getAttribute('data-counter'));
    expect(keys.indexOf('quarantined_open')).toBe(keys.indexOf('parked') - 1);
  });

  it('retains the existing no-job and pending-restart states', () => {
    const view = render(<SubscriptionStatus connection={MQTT_CONNECTION} subscription={subscription({}, null)} timezone="Asia/Tehran" />, { wrapper });
    expect(screen.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'no_job');
    expect(screen.getByTestId('mqtt-status-badge')).toHaveTextContent('No subscription yet');
    view.rerender(<SubscriptionStatus connection={{ ...MQTT_CONNECTION, configVersion: 2 }} subscription={subscription()} timezone="Asia/Tehran" />);
    expect(screen.getByText('Restart pending (settings version 2, running version 1)')).toBeVisible();
  });
});
