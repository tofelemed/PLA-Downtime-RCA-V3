import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { MQTT_CONNECTION as CONNECTION, REMOVED_PROFILE_CONNECTION } from './mqtt-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { MqttWizardBody } = await import('./mqtt-wizard-body');

interface Call {
  method: string;
  url: URL;
  headers: Headers;
  body: Record<string, unknown> | null;
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const SECRET = 'typed-once-mqtt-secret';



describe('MQTT console flows (plan 1.8 step 5)', () => {
  let calls: Call[];
  let reply: (call: Call) => Response;
  let client: QueryClient;
  const wrap = (node: ReactNode) => render(<MemoryRouter><QueryClientProvider client={client}>{node}</QueryClientProvider></MemoryRouter>);

  beforeEach(() => {
    calls = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      const call = { method: init.method ?? 'GET', url: new URL(url), headers: new Headers(init.headers), body: init.body ? JSON.parse(String(init.body)) : null };
      calls.push(call);
      return reply(call);
    }));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  const fillGateway = () => {
    fireEvent.change(screen.getByLabelText('Topic prefix'), { target: { value: 'proact/marun/hdpe' } });
    fireEvent.change(screen.getByLabelText('Event id prefix'), { target: { value: 'MRN-HDPE-' } });
  };

  it('wizard: next stops on the owning step, the create body is the exact gateway endpoint_config, the password travels once', async () => {
    reply = (call) => (call.method === 'POST' ? json(201, CONNECTION) : json(200, { items: [], nextCursor: null }));
    const onSaved = vi.fn();
    wrap(<MqttWizardBody connection={null} onClose={() => undefined} onSaved={onSaved} />);
    expect(screen.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'gateway');
    fireEvent.click(screen.getByTestId('mqtt-next'));
    expect(screen.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'gateway');
    expect(screen.getByText(/Must be proact\/<site>\/<plant>/)).toBeInTheDocument();
    fillGateway();
    fireEvent.click(screen.getByTestId('mqtt-next'));
    expect(screen.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'basics');
    fireEvent.click(screen.getByTestId('mqtt-next'));
    expect(screen.getByText('Name is required')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'HDPE gateway' } });
    fireEvent.change(screen.getByLabelText('Broker URL'), { target: { value: 'mqtt://mqtt:1883' } });
    fireEvent.click(screen.getByTestId('mqtt-next'));
    expect(screen.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'connection');
    expect(screen.getByTestId('mqtt-tls-off')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Availability topic/)).toBeNull();
    fireEvent.change(screen.getByLabelText('User name'), { target: { value: 'lab' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: SECRET } });
    fireEvent.click(screen.getByTestId('connection-save'));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const create = calls.find((call) => call.method === 'POST');
    expect(create?.url.pathname).toBe('/api/v2/connections');
    expect(create?.headers.get('Idempotency-Key')).toBeTruthy();
    expect(create?.body).toEqual({
      sourceType: 'mqtt',
      displayName: 'HDPE gateway',
      isActive: true,
      secret: SECRET,
      endpointConfig: {
        mqtt: { brokerUrl: 'mqtt://mqtt:1883', protocolVersion: 5, username: 'lab', qos: 1, cleanStart: false, sessionExpirySeconds: 86400, keepaliveSeconds: 60, connectTimeoutSeconds: 30, reconnect: { minSeconds: 1, maxSeconds: 60 }, tls: { mode: 'system' }, topics: ['proact/marun/hdpe/#'], maxMessageBytes: 65536 },
        payloadProfile: { kind: 'gateway', schemaVersion: '1.0', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MRN-HDPE-', monitoring: { plaUnits: [], plaDueMinutes: 30, confirmDueMinutes: 120 } },
      },
    });
    expect(JSON.stringify(create?.body.endpointConfig)).not.toContain(SECRET);
  });

  it('wizard: session expiry below a day stops the save on Connection, as the server would refuse it', () => {
    reply = () => json(200, { items: [], nextCursor: null });
    wrap(<MqttWizardBody connection={null} onClose={() => undefined} onSaved={() => undefined} />);
    fillGateway();
    fireEvent.click(screen.getByTestId('mqtt-next'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Lab' } });
    fireEvent.change(screen.getByLabelText('Broker URL'), { target: { value: 'mqtt://mqtt:1883' } });
    fireEvent.click(screen.getByTestId('mqtt-next'));
    fireEvent.change(screen.getByLabelText('Session expiry (s)'), { target: { value: '3600' } });
    fireEvent.click(screen.getByTestId('connection-save'));
    expect(screen.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'connection');
    expect(screen.getByText(/between 86400 and/)).toBeInTheDocument();
  });

  it('wizard: a 422 with field errors lands on the owning step with the message inline', async () => {
    reply = (call) =>
      call.method === 'POST'
        ? json(422, { code: 'INVALID_ENDPOINT_CONFIG', message: 'bad', correlationId: 'corr-2', retryable: false, fieldErrors: [{ field: 'endpointConfig.mqtt.keepaliveSeconds', message: 'must be an integer between 1 and 65535' }] })
        : json(200, { items: [], nextCursor: null });
    wrap(<MqttWizardBody connection={null} onClose={() => undefined} onSaved={() => undefined} />);
    fillGateway();
    fireEvent.click(screen.getByTestId('mqtt-next'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Lab' } });
    fireEvent.change(screen.getByLabelText('Broker URL'), { target: { value: 'mqtt://mqtt:1883' } });
    fireEvent.click(screen.getByTestId('connection-save'));
    await waitFor(() => expect(screen.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'connection'));
    expect(screen.getByText('must be an integer between 1 and 65535')).toBeInTheDocument();
    expect(screen.getByTestId('refusal')).toHaveAttribute('data-code', 'INVALID_ENDPOINT_CONFIG');
  });

  it('a connection of a removed profile kind opens the gateway form empty with the parked status (P8 8.1c)', () => {
    reply = () => json(200, { items: [], nextCursor: null });
    wrap(<MqttWizardBody connection={REMOVED_PROFILE_CONNECTION} onClose={() => undefined} onSaved={() => undefined} />);
    const notice = screen.getByTestId('mqtt-removed-profile');
    expect(notice).toHaveTextContent('Parked: message profile no longer supported');
    expect(notice).toHaveTextContent('Re-save the connection as a gateway connection: it reads no data until then.');
    expect(screen.getByLabelText('Topic prefix')).toHaveValue('');
    expect(screen.getByLabelText('Event id prefix')).toHaveValue('');
  });
});
