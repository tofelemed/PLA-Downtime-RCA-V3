import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

describe('OT connection step form (owner 14 Dec 2026)', () => {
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

  const next = () => fireEvent.click(screen.getByTestId('connection-form-next'));
  const reasonOf = (button: HTMLElement) => document.getElementById(button.getAttribute('aria-describedby') ?? '')?.textContent;
  const fillBroker = (name = 'HDPE gateway') => {
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } });
    fireEvent.change(screen.getByLabelText('Broker URL'), { target: { value: 'mqtt://mqtt:1883' } });
  };
  const fillTopics = () => fireEvent.change(screen.getByLabelText('Topic prefix'), { target: { value: 'proact/marun/hdpe' } });

  it('steps: Broker, Topics, Advanced, Review; each Next waits for the save\'s own rules, the reason on hover; no removed fields', () => {
    reply = () => json(200, { items: [], nextCursor: null });
    wrap(<MqttConnectionForm connection={null} onClose={() => undefined} onSaved={() => undefined} />);
    for (const label of ['Name', 'Broker URL', 'User name', 'Password']) expect(screen.getByLabelText(label)).toBeVisible();
    expect(screen.getByTestId('connection-form-next')).toBeDisabled();
    expect(reasonOf(screen.getByTestId('connection-form-next'))).toBe('Name: Name is required');
    fillBroker();
    next();
    expect(screen.getByTestId('connection-form-next')).toBeDisabled();
    expect(reasonOf(screen.getByTestId('connection-form-next'))).toMatch(/^Topic prefix: Must be proact\/<site>\/<plant>/);
    fillTopics();
    expect(screen.getByTestId('mqtt-subscribes')).toHaveTextContent('Subscribes proact/marun/hdpe/pla and proact/marun/hdpe/downtime');
    next();
    expect(screen.getByLabelText('Session expiry (s)')).toBeVisible();
    expect(screen.getByTestId('mqtt-tls-off')).toHaveTextContent('None (mqtt://)');
    for (const gone of [/Event id prefix/, /PLA units/, /due after shift end/, /Protocol version/]) expect(screen.queryByLabelText(gone)).toBeNull();
    next();
    expect(screen.getByTestId('connection-review')).toHaveTextContent('proact/marun/hdpe/pla, proact/marun/hdpe/downtime');
    expect(screen.getByTestId('connection-form-submit')).toHaveTextContent('Create connection');
  });

  it('save: the create body subscribes the two topics, sends no monitoring block, the password travels once and is never shown', async () => {
    reply = (call) => (call.method === 'POST' ? json(201, CONNECTION) : json(200, { items: [], nextCursor: null }));
    const onSaved = vi.fn();
    wrap(<MqttConnectionForm connection={null} onClose={() => undefined} onSaved={onSaved} />);
    fillBroker();
    fireEvent.change(screen.getByLabelText('User name'), { target: { value: 'lab' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: SECRET } });
    next();
    fillTopics();
    next();
    next();
    expect(screen.getByTestId('review-password')).toHaveTextContent('Will be stored');
    expect(document.body.textContent).not.toContain(SECRET);
    fireEvent.click(screen.getByTestId('connection-form-submit'));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(await screen.findByTestId('step-result-success')).toHaveTextContent('Connection created');
    expect(screen.getByTestId('connection-saved-open')).toHaveAttribute('href', '/connectivity/connections/c1');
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
        payloadProfile: { kind: 'gateway', topicPrefix: 'proact/marun/hdpe' },
      },
    });
    expect(JSON.stringify(create?.body.endpointConfig)).not.toContain(SECRET);
  });

  it('a session expiry below a day keeps Advanced from moving on, the rule on hover', () => {
    reply = () => json(200, { items: [], nextCursor: null });
    wrap(<MqttConnectionForm connection={null} onClose={() => undefined} onSaved={() => undefined} />);
    fillBroker('Lab');
    next();
    fillTopics();
    next();
    fireEvent.change(screen.getByLabelText('Session expiry (s)'), { target: { value: '3600' } });
    expect(screen.getByTestId('connection-form-next')).toBeDisabled();
    expect(reasonOf(screen.getByTestId('connection-form-next'))).toMatch(/^Session expiry: Must be an integer between 86400 and/);
  });

  it('a 422 with field errors: the failure screen, then back to the step of the refused field with the message on it', async () => {
    reply = (call) =>
      call.method === 'POST'
        ? json(422, { code: 'INVALID_ENDPOINT_CONFIG', message: 'bad', correlationId: 'corr-2', retryable: false, fieldErrors: [{ field: 'endpointConfig.mqtt.keepaliveSeconds', message: 'must be an integer between 1 and 65535' }] })
        : json(200, { items: [], nextCursor: null });
    wrap(<MqttConnectionForm connection={null} onClose={() => undefined} onSaved={() => undefined} />);
    fillBroker('Lab');
    next();
    fillTopics();
    next();
    next();
    fireEvent.click(screen.getByTestId('connection-form-submit'));
    const failure = await screen.findByTestId('step-result-error');
    expect(within(failure).getByTestId('refusal')).toHaveAttribute('data-code', 'INVALID_ENDPOINT_CONFIG');
    fireEvent.click(screen.getByTestId('connection-refused-back'));
    expect(screen.getByText('must be an integer between 1 and 65535')).toBeVisible();
    expect(screen.getByLabelText('Keep-alive (s)')).toBeVisible();
  });

  it('a connection of a removed profile kind opens Topics with an empty prefix and the parked status (P8 8.1c)', () => {
    reply = () => json(200, { items: [], nextCursor: null });
    wrap(<MqttConnectionForm connection={REMOVED_PROFILE_CONNECTION} onClose={() => undefined} onSaved={() => undefined} />);
    expect(screen.getByLabelText('Replace password')).toHaveValue('');
    next();
    const notice = screen.getByTestId('mqtt-removed-profile');
    expect(notice).toHaveTextContent('Parked: message profile no longer supported');
    expect(within(notice).getByTestId('warn-glyph')).toHaveAttribute('aria-label', 'Save the connection with a topic prefix: it reads no data until then.');
    expect(screen.getByLabelText('Topic prefix')).toHaveValue('');
  });
});
