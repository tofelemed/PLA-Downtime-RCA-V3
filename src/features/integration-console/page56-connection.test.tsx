import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ConnectionView, IngestionJobView } from '@/api/v2/types/integrations';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { MQTT_CONNECTION } from './mqtt/mqtt-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const { ConnectionPage } = await import('./pages/connection-page');

const CONNECTION: ConnectionView = {
  ...MQTT_CONNECTION,
  displayName: 'Marun HDPE gateway (UI e2e)',
  endpointConfig: {
    mqtt: { ...(MQTT_CONNECTION.endpointConfig.mqtt as Record<string, unknown>), topics: ['proact/marun/hdpe/#'] },
    payloadProfile: { kind: 'gateway', schemaVersion: '1.0', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-', monitoring: { plaUnits: ['Extruder1'], plaDueMinutes: 30, confirmDueMinutes: 120 } },
  },
  lastMessages: [
    { messageType: 'pla_declared', receivedAt: '2026-10-28T16:05:00Z', count: 12 },
  ],
};
let connection = CONNECTION;
const UNIT = { id: 'u1', code: 'Extruder1', name: 'Extruder 1' };

const JOB = {
  id: 'j1', connectionId: 'c1', scope: { mode: 'subscribe' }, state: 'running', leaseOwner: 'host-1', leaseExpiry: '2099-01-01T00:00:00Z', heartbeatAt: '2026-10-28T16:10:00Z',
  committedCursor: null, lastObservationAt: '2026-10-28T16:09:00Z', lastSuccessAt: null, retryCount: 0, lastError: null, cadence: null, nextRunAt: null,
  health: { connected: true, configVersion: 1, lastMessageAt: '2026-10-28T16:09:00Z', lastPersistAt: '2026-10-28T16:09:00Z', counters: { received: 15, accepted: 14, duplicate: 1, stale: 0, conflict: 0, quarantined: 0, quarantined_open: 2, parked: 1 } },
  rowVersion: 1, createdAt: '2026-10-28T10:00:00Z', updatedAt: null,
} as unknown as IngestionJobView;

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/connections/c1')) return jsonResponse(200, connection);
  if (path.endsWith('/connections')) return jsonResponse(200, listPage([connection]));
  if (path.endsWith('/ingestion-jobs')) return jsonResponse(200, listPage([JOB]));
  if (path.endsWith('/units')) return jsonResponse(200, listPage([UNIT]));
  return undefined;
}

const show = (search = '') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/connectivity/connections/c1${search}`]}>
        <Routes>
          <Route path="/connectivity/connections/:connectionId" element={<ConnectionPage />} />
        </Routes>
        <UnsavedChangesDialogHost />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('page 56 — one connection', () => {
  beforeEach(() => stubV2Fetch(reply));
  afterEach(() => {
    connection = CONNECTION;
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('header: "Connectivity › <connection>", the state beside it, Production loss events, Deactivate and Edit top right', async () => {
    show();
    const header = screen.getByRole('banner');
    expect(await within(header).findByRole('heading', { level: 1, name: 'Marun HDPE gateway (UI e2e)' })).toBeInTheDocument();
    expect(within(header).getByTestId('page-parent')).toHaveAttribute('href', '/connectivity');
    expect(within(header).getByTestId('connection-active')).toHaveTextContent('Active');
    expect(within(header).getByTestId('connection-edit')).toHaveTextContent('Edit');
    expect(within(header).getByTestId('connection-toggle')).toHaveTextContent('Deactivate');
    const events = await within(header).findByRole('link', { name: 'Production loss events' });
    expect(events.getAttribute('href')).toBe('/events?kinds=production_loss&units=u1');
    expect(screen.queryByRole('group', { name: 'Connection' })).toBeNull();
    expect(document.title).toMatch(/^Marun HDPE gateway \(UI e2e\) · Connection/);
  });

  it('facts card: one value per row; the password only as Stored, never shown', async () => {
    show();
    const card = await screen.findByRole('region', { name: 'Connection' });
    expect(within(card).getByTestId('connection-endpoint')).toHaveTextContent('mqtt://mqtt:1883');
    for (const [label, value] of [['Type', 'MQTT 5'], ['User name', 'lab'], ['Password', 'Stored'], ['Topic prefix', 'proact/marun/hdpe'], ['TLS', 'None (mqtt://)'], ['Settings version', '1']]) {
      expect(within(card).getByText(label).nextElementSibling).toHaveTextContent(value);
    }
    expect(within(card).getByTestId('connection-secret')).toHaveTextContent('Stored');
  });

  it('no tabs (12 Dec 2026): an old ?tab= link opens the same card stack', async () => {
    for (const tab of ['?tab=gateway-health', '?tab=code-aliases', '?tab=quarantine', '?tab=setup']) {
      const view = show(tab);
      await screen.findByRole('region', { name: 'Subscription' });
      expect(screen.queryByRole('navigation', { name: 'Connection tabs' }), tab).toBeNull();
      expect(screen.queryByText(/Gateway health|Message types|Code aliases|Setup readiness/), tab).toBeNull();
      view.unmount();
    }
  });

  it('subscription card: the status beside the title, the small grey commands in its head, no "?"; no "worker"', async () => {
    show();
    const card = await screen.findByRole('region', { name: 'Subscription' });
    const head = within(card).getByTestId('section-head');
    expect(within(head).getByTestId('mqtt-status-badge')).toHaveTextContent('Connected');
    expect(within(head).getAllByRole('button').map((button) => button.textContent)).toEqual(expect.arrayContaining(['Pause', 'Drain', 'Stop', 'Audit trail']));
    expect(within(head).queryByRole('button', { name: /^About this card: / })).toBeNull();
    expect(card.textContent).not.toMatch(/worker/i);
  });

  it('last PLA message on the plant clock; no downtime message reads "None received"', async () => {
    show();
    expect(await screen.findByTestId('mqtt-last-pla')).toHaveTextContent(/28 Oct.*19:35.*ago/);
    expect(screen.getByTestId('mqtt-last-downtime')).toHaveTextContent('None received');
  });

  it('received since restart, and rejected = open quarantined + parked, listed on Rejected messages for this connection', async () => {
    show();
    expect(await screen.findByTestId('mqtt-received')).toHaveTextContent('15');
    expect(screen.getByTestId('mqtt-rejected')).toHaveTextContent('3');
    expect(screen.getByRole('link', { name: 'List the open rejected messages of this connection' })).toHaveAttribute('href', '/connectivity?tab=rejected&connection=c1');
    expect(screen.getByTestId('mqtt-rejected')).toHaveAttribute('title', 'Open rejected messages of this connection, parked ones included.');
    for (const gone of ['Heartbeat', 'In flight', 'Reconnects', 'Last observation', 'Technical connection details']) expect(screen.queryByText(gone)).toBeNull();
    expect(screen.queryByTestId('mqtt-counters')).toBeNull();
  });

  it('a connection that never received a message reads "None received" twice', async () => {
    connection = { ...CONNECTION, lastMessages: [] };
    show();
    expect(await screen.findByTestId('mqtt-last-pla')).toHaveTextContent('None received');
    expect(screen.getByTestId('mqtt-last-downtime')).toHaveTextContent('None received');
  });

  it('words: no payload, server, worker or gateway on the page', async () => {
    show();
    await screen.findByRole('region', { name: 'Subscription' });
    expect(document.body.textContent).not.toMatch(/payload|server|worker|gateway health/i);
  });
});
