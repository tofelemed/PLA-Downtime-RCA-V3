import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { MQTT_CONNECTION as CONNECTION, REMOVED_PROFILE_CONNECTION } from './mqtt-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { MqttConnectionForm } = await import('./mqtt-connection-form');

interface Call {
  method: string;
  url: URL;
  headers: Headers;
  body: Record<string, unknown> | null;
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const SECRET = 'typed-once-mqtt-secret';

describe('MQTT connection form on one page (12 Dec 2026)', () => {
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

  const fillMain = (name = 'HDPE gateway') => {
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } });
    fireEvent.change(screen.getByLabelText('Broker URL'), { target: { value: 'mqtt://mqtt:1883' } });
    fireEvent.change(screen.getByLabelText('Topic prefix'), { target: { value: 'proact/marun/hdpe' } });
  };

  it('one page: name, broker, user, password, topic prefix; Advanced closed; no wizard steps or removed fields', () => {
    reply = () => json(200, { items: [], nextCursor: null });
    wrap(<MqttConnectionForm connection={null} onClose={() => undefined} onSaved={() => undefined} />);
    for (const label of ['Name', 'Broker URL', 'User name', 'Password', 'Topic prefix']) expect(screen.getByLabelText(label)).toBeVisible();
    expect(screen.getByTestId('mqtt-advanced')).not.toHaveAttribute('open');
    expect(screen.getByLabelText('Session expiry (s)')).not.toBeVisible();
    expect(screen.queryByRole('list', { name: 'Wizard steps' })).toBeNull();
    expect(screen.queryByTestId('mqtt-next')).toBeNull();
    for (const gone of [/Event id prefix/, /PLA units/, /due after shift end/, /Protocol version/]) expect(screen.queryByLabelText(gone)).toBeNull();
    fireEvent.change(screen.getByLabelText('Topic prefix'), { target: { value: 'proact/marun/hdpe' } });
    expect(screen.getByText('Subscribes proact/marun/hdpe/pla and proact/marun/hdpe/downtime.')).toBeInTheDocument();
  });

  it('save: the create body subscribes the two topics, sends no monitoring block, and the password travels once', async () => {
    reply = (call) => (call.method === 'POST' ? json(201, CONNECTION) : json(200, { items: [], nextCursor: null }));
    const onSaved = vi.fn();
    wrap(<MqttConnectionForm connection={null} onClose={() => undefined} onSaved={onSaved} />);
    fireEvent.click(screen.getByTestId('connection-save'));
    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText(/Must be proact\/<site>\/<plant>/)).toBeInTheDocument();
    fillMain();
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
        mqtt: { brokerUrl: 'mqtt://mqtt:1883', protocolVersion: 5, username: 'lab', qos: 1, cleanStart: false, sessionExpirySeconds: 86400, keepaliveSeconds: 60, connectTimeoutSeconds: 30, reconnect: { minSeconds: 1, maxSeconds: 60 }, tls: { mode: 'system' }, topics: ['proact/marun/hdpe/pla', 'proact/marun/hdpe/downtime'], maxMessageBytes: 65536 },
        payloadProfile: { kind: 'gateway', schemaVersion: '1.0', topicPrefix: 'proact/marun/hdpe', eventIdPrefix: 'MARUN-HDPE-' },
      },
    });
    expect(JSON.stringify(create?.body.endpointConfig)).not.toContain(SECRET);
  });

  it('a session expiry below a day stops the save and opens Advanced at the field', () => {
    reply = () => json(200, { items: [], nextCursor: null });
    wrap(<MqttConnectionForm connection={null} onClose={() => undefined} onSaved={() => undefined} />);
    fillMain('Lab');
    fireEvent.click(screen.getByText('Advanced'));
    fireEvent.change(screen.getByLabelText('Session expiry (s)'), { target: { value: '3600' } });
    fireEvent.click(screen.getByText('Advanced'));
    fireEvent.click(screen.getByTestId('connection-save'));
    expect(screen.getByTestId('mqtt-advanced')).toHaveAttribute('open');
    expect(screen.getByText(/between 86400 and/)).toBeVisible();
  });

  it('a 422 with field errors shows the message inline on its field, inside Advanced when it belongs there', async () => {
    reply = (call) =>
      call.method === 'POST'
        ? json(422, { code: 'INVALID_ENDPOINT_CONFIG', message: 'bad', correlationId: 'corr-2', retryable: false, fieldErrors: [{ field: 'endpointConfig.mqtt.keepaliveSeconds', message: 'must be an integer between 1 and 65535' }] })
        : json(200, { items: [], nextCursor: null });
    wrap(<MqttConnectionForm connection={null} onClose={() => undefined} onSaved={() => undefined} />);
    fillMain('Lab');
    fireEvent.click(screen.getByTestId('connection-save'));
    expect(await screen.findByText('must be an integer between 1 and 65535')).toBeVisible();
    expect(screen.getByTestId('mqtt-advanced')).toHaveAttribute('open');
    expect(screen.getByTestId('refusal')).toHaveAttribute('data-code', 'INVALID_ENDPOINT_CONFIG');
  });

  it('a connection of a removed profile kind opens the form with an empty topic prefix and the parked status (P8 8.1c)', () => {
    reply = () => json(200, { items: [], nextCursor: null });
    wrap(<MqttConnectionForm connection={REMOVED_PROFILE_CONNECTION} onClose={() => undefined} onSaved={() => undefined} />);
    const notice = screen.getByTestId('mqtt-removed-profile');
    expect(notice).toHaveTextContent('Parked: message profile no longer supported');
    expect(notice).toHaveTextContent('Save the connection with a topic prefix: it reads no data until then.');
    expect(screen.getByLabelText('Topic prefix')).toHaveValue('');
  });
});
