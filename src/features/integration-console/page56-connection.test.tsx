import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ConnectionView, IngestionJobView } from '@/api/v2/types/integrations';
import type { SignalView } from '@/api/v2/types/integration-mappings';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { MQTT_CONNECTION } from './mqtt/mqtt-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const { ConnectionPage } = await import('./pages/connection-page');
const { UnitReadiness } = await import('./mqtt/mqtt-unit-readiness');
const { APPROVED_SOURCE_HELP, DERIVED_STOPS_HELP } = await import('./mqtt/model/setup-help');

const CONNECTION: ConnectionView = {
  ...MQTT_CONNECTION,
  displayName: 'Marun HDPE gateway (UI e2e)',
  endpointConfig: {
    mqtt: { ...(MQTT_CONNECTION.endpointConfig.mqtt as Record<string, unknown>), topics: ['proact/marun/hdpe/#'] },
    payloadProfile: { kind: 'gateway', schemaVersion: '1.0', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-', monitoring: { plaUnits: ['Extruder1'], plaDueMinutes: 30, confirmDueMinutes: 120 } },
  },
};
const UNIT = { id: 'u1', code: 'Extruder1', name: 'Extruder 1' };

const JOB = {
  id: 'j1', connectionId: 'c1', scope: { mode: 'subscribe' }, state: 'running', leaseOwner: 'host-1', leaseExpiry: '2099-01-01T00:00:00Z', heartbeatAt: '2026-10-28T16:10:00Z',
  committedCursor: null, lastObservationAt: '2026-10-28T16:09:00Z', lastSuccessAt: null, retryCount: 0, lastError: null, cadence: null, nextRunAt: null,
  health: { connected: true, configVersion: 1, lastMessageAt: '2026-10-28T16:09:00Z', lastPersistAt: '2026-10-28T16:09:00Z', counters: { received: 15, accepted: 14, duplicate: 1, stale: 0, conflict: 0, quarantined: 0, quarantined_open: 0, parked: 1 } },
  rowVersion: 1, createdAt: '2026-10-28T10:00:00Z', updatedAt: null,
} as unknown as IngestionJobView;
const SIGNAL = { id: 's1', name: 'EXT1 throughput', semanticType: 'rate', canonicalUom: 't/h', rateTimebase: 'h', unitId: 'u1', version: 1, effectiveFrom: '2026-10-01T00:00:00Z', effectiveTo: null } as unknown as SignalView;

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/connections/c1')) return jsonResponse(200, CONNECTION);
  if (path.endsWith('/connections')) return jsonResponse(200, listPage([CONNECTION]));
  if (path.endsWith('/ingestion-jobs')) return jsonResponse(200, listPage([JOB]));
  if (path.endsWith('/signals')) return jsonResponse(200, listPage([SIGNAL]));
  if (path.endsWith('/units')) return jsonResponse(200, listPage([UNIT]));
  if (path.endsWith('/intake/capabilities')) return jsonResponse(200, { legacyIntakeEnabled: false, gateway: { schemaVersion: '1.0', messageTypes: [{ messageType: 'pla_declared', topic: '<prefix>/pla', retained: false, schemaId: 'pla_declared.schema.json' }] } });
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
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('band: selector, facts, state; Edit, Deactivate and two exits at its end; the h1 is "Connection"', async () => {
    show();
    expect(screen.getByRole('heading', { level: 1, name: 'Connection' })).toBeInTheDocument();
    const band = screen.getByRole('group', { name: 'Connection' });
    expect(await within(band).findByTestId('connection-endpoint')).toHaveTextContent('mqtt://mqtt:1883 · MQTT 5 · user lab · gateway proact/marun/hdpe');
    expect(band).toHaveTextContent('Settings version 1 · Credential stored (write-only)');
    expect(within(band).getByTestId('connection-active')).toHaveTextContent('Active');
    expect(within(band).getByTestId('connection-edit')).toHaveTextContent('Edit');
    expect(within(band).getByTestId('connection-toggle')).toHaveTextContent('Deactivate');
    const events = await within(band).findByRole('link', { name: 'Production loss events' });
    expect(events.getAttribute('href')).toBe('/events?kinds=production_loss&units=u1');
    expect(events.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(band).getByRole('link', { name: 'All connections' })).toHaveAttribute('href', '/connectivity');
    expect(document.title).toMatch(/^Marun HDPE gateway \(UI e2e\) · Connection/);
  });

  it('tabs: seven links in work order, no Production loss events or Message profile tab; the old tab opens Subscription', async () => {
    show('?tab=production-loss-events');
    const nav = await screen.findByRole('navigation', { name: 'Connection tabs' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Subscription', 'Gateway health', 'Message types', 'Code aliases', 'Quarantine', 'Signals', 'Setup readiness']);
    expect(within(nav).getByRole('link', { name: 'Subscription' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('link', { name: /^Production loss events$/, current: 'page' })).toBeNull();
  });

  it('subscription card: one framed card with the status beside the title and the commands in its head; no "worker"', async () => {
    show();
    const card = await screen.findByRole('region', { name: 'Subscription health' });
    const head = within(card).getByTestId('section-head');
    expect(within(head).getByTestId('mqtt-status-badge')).toHaveTextContent('Connected');
    expect(within(head).getAllByRole('button').map((button) => button.textContent)).toEqual(expect.arrayContaining(['Pause', 'Drain', 'Stop']));
    expect(card).toHaveTextContent('(since the data intake last restarted)');
    expect(card.textContent).not.toMatch(/worker/i);
  });

  it('counters: eight tiles; the two open counts list their items on the Quarantine tab, the others open nothing', async () => {
    show();
    const counters = await screen.findByTestId('mqtt-counters');
    expect(counters.querySelectorAll('[data-counter]')).toHaveLength(8);
    const links = within(counters).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual(['List the open quarantined items', 'List the parked items']);
    for (const link of links) expect(link.getAttribute('href')).toBe('/connectivity/connections/c1?tab=quarantine');
  });

  it('words: no payload, server or worker on Subscription, Message types and Signals; the backfill help names the data engineering team', async () => {
    for (const tab of ['', '?tab=message-types', '?tab=signals']) {
      const view = show(tab);
      await screen.findByRole('navigation', { name: 'Connection tabs' });
      if (tab === '?tab=message-types') await screen.findByText('proact/marun/hdpe/pla');
      else await screen.findByText(tab === '?tab=signals' ? 'EXT1 throughput' : 'Subscription health');
      expect(document.body.textContent, tab).not.toMatch(/payload|server|worker/i);
      if (tab === '?tab=signals') {
        fireEvent.click(screen.getByRole('button', { name: 'Preview EXT1 throughput' }));
        const card = await screen.findByRole('region', { name: 'EXT1 throughput' });
        fireEvent.click(within(card).getByRole('button', { name: 'About this card: EXT1 throughput' }));
        expect(await screen.findByRole('dialog')).toHaveTextContent('ask the data engineering team to publish the data again');
      }
      view.unmount();
    }
  });

  it('words (UI review 56.6, page 51.2): Setup readiness names the stop settings "Stop detection" as page 51 does; the helps say no "engine" and quote the field', () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <UnitReadiness unitId="u1" connectionId="c1" timezone="Asia/Tehran" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const remaining = screen.getByRole('navigation', { name: 'Remaining extruder setup' });
    const names = within(remaining).getAllByRole('link').map((link) => link.textContent);
    expect(names).toEqual(['Stop detection', 'Profiles and approved rates', 'Published calendars', 'Plans and period accounting', 'Valuation']);
    expect(within(remaining).getByRole('link', { name: 'Stop detection' })).toHaveAttribute('href', '/master-data/stop-policy?unitId=u1');
    expect(remaining.textContent).not.toMatch(/engine/i);
    expect(DERIVED_STOPS_HELP.sections[0].text).toBe('The stops and slowdowns Traverse Forge would derive from the stored state samples of the period. Nothing is written.');
    expect(APPROVED_SOURCE_HELP.sections[0].text).toContain("ticking “Authoritative source for this unit's output” does not approve MQTT");
    expect(JSON.stringify([DERIVED_STOPS_HELP, APPROVED_SOURCE_HELP])).not.toMatch(/engine|authority”/);
  });

});
