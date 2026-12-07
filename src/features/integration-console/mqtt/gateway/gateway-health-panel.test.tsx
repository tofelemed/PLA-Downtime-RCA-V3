import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { GatewayAlertView, GatewayHealthView, GatewayStateView } from '@/api/v2/types/gateway';
import { jsonResponse, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { GatewayHealthPanel } = await import('./gateway-health-panel');

const offline = (since: string): GatewayStateView => ({
  gatewayId: 'gw-hdpe-1', bootId: 'b1', state: 'OFFLINE', publishedAt: since, receivedAt: since, heartbeatIntervalS: 60, piConnected: false, bufferedMessages: 12, offline: true, offlineSince: since,
});

function healthWith({ gateway, alert }: { gateway: GatewayStateView; alert: Pick<GatewayAlertView, 'kind' | 'unitCode' | 'productionDate' | 'shiftName'> }): GatewayHealthView {
  return {
    gateways: [gateway],
    arrivals: [{ messageType: 'pla_declared', unitCode: 'Extruder1', lastReceivedAt: '2026-11-03T02:00:00Z', lastPublishedAt: '2026-11-03T02:00:00Z', lastEventId: 'MRN-HDPE-EXT1-PLA-20261102-SHIFT-NIGHT', messages: 4 }],
    pointIssues: [{ point: 'EXT1.MELT_TEMP', unitCode: 'EXT1', issue: 'unmapped', deliveredUom: null, lastSeen: '2026-11-03T12:00:00Z', samples: 30 }],
    alerts: [{ ...alert, dueAt: '2026-11-03T15:00:00Z', raisedAt: '2026-11-03T15:01:00Z' }],
    alertsNextCursor: null,
  };
}

function serve(path: string, body: unknown) {
  return stubV2Fetch((call) => (call.url.pathname === `/api/v2${path}` ? jsonResponse(200, body) : undefined));
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <GatewayHealthPanel connectionId="c1" timezone="Asia/Tehran" />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Gateway health tab (P3 3.10)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the offline gateway and the missing Day-shift PLA in plant time', async () => {
    serve('/connections/c1/gateway-health', healthWith({ gateway: offline('2026-11-03T12:10:00Z'), alert: { kind: 'pla_missing', unitCode: 'Extruder1', productionDate: '2026-11-03', shiftName: 'Day' } }));
    show();
    expect(await screen.findByText(/Offline since/)).toBeInTheDocument();
    expect(screen.getByText(/No PLA for Extruder1, 3 Nov .* Day shift/)).toBeInTheDocument();
    // 12:10Z is 15:40 on the Tehran clock
    expect(screen.getByText('Offline since 3 Nov 15:40')).toBeInTheDocument();
    expect(screen.getByText('No signal bound: samples not stored')).toBeInTheDocument();
  });

  it('a day-cadence alert names the whole day, not a shift (P4 4.6b)', async () => {
    serve('/connections/c1/gateway-health', healthWith({ gateway: offline('2026-11-03T12:10:00Z'), alert: { kind: 'pla_missing', unitCode: 'Extruder1', productionDate: '2026-11-04', shiftName: null } }));
    show();
    expect(await screen.findByText(/No PLA for Extruder1, 4 Nov .*, whole day$/)).toBeInTheDocument();
    expect(screen.queryByText(/4 Nov .* shift/)).toBeNull();
  });

  it('never calls a gateway online when it has not reported', async () => {
    serve('/connections/c1/gateway-health', { gateways: [], arrivals: [], pointIssues: [], alerts: [], alertsNextCursor: null });
    show();
    expect(await screen.findByText(/Not reported: no heartbeat/)).toBeInTheDocument();
    expect(screen.queryByText('Online')).toBeNull();
  });

  it('pages older open alerts from the alerts endpoint on request, newest first (P3 fix wave)', async () => {
    const first = healthWith({ gateway: offline('2026-11-03T12:10:00Z'), alert: { kind: 'pla_missing', unitCode: 'Extruder1', productionDate: '2026-11-03', shiftName: 'Day' } });
    const olderAlert = { kind: 'pla_missing' as const, unitCode: 'Extruder1', productionDate: '2026-11-02', shiftName: 'Night', dueAt: '2026-11-02T15:00:00Z', raisedAt: '2026-11-02T15:01:00Z' };
    const calls = stubV2Fetch((call) => {
      if (call.url.pathname === '/api/v2/connections/c1/gateway-health') return jsonResponse(200, { ...first, alertsNextCursor: 'cur-1' });
      if (call.url.pathname === '/api/v2/connections/c1/gateway-health/alerts') return jsonResponse(200, { items: [olderAlert], nextCursor: null });
      return undefined;
    });
    show();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Show older alerts' }));
    expect(await screen.findByText(/No PLA for Extruder1, 2 Nov .* Night shift/)).toBeInTheDocument();
    expect(calls.find((call) => call.url.pathname.endsWith('/alerts'))?.url.searchParams.get('cursor')).toBe('cur-1');
    expect(screen.queryByRole('button', { name: 'Show older alerts' })).toBeNull();
  });
});
