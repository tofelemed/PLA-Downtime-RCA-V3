import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { ConnectionView, IngestionExceptionDetailView, IngestionJobView } from '@/api/v2/types/integrations';
import { actAs } from '@/test/acting-user';
import { PI_RETIRED_TEXT } from './model/source-types';
import { MQTT_CONNECTION } from './mqtt/mqtt-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { ConnectionWizard } = await import('./connections/connection-wizard');
const { ConnectionDetail } = await import('./connections/connection-detail');
const { ExceptionActions } = await import('./quarantine/exception-actions');
const { JobCommandDialog } = await import('./jobs/job-command-dialog');
const { ConnectionBand } = await import('./connections/connection-band');
const { ConsoleTabRow } = await import('./console/console-tab-row');

interface Call {
  method: string;
  url: URL;
  headers: Headers;
  body: Record<string, unknown> | null;
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const refusal = (code: string) => ({ code, message: code, correlationId: 'corr-1', retryable: false });
const isCapabilities = (call: Call) => call.url.pathname.endsWith('/v2/intake/capabilities');
const capabilities = (legacyIntakeEnabled: boolean) => json(200, { legacyIntakeEnabled });

/** A PI Web API row stored before P8 (history only). */
const PI_CONNECTION: ConnectionView = {
  id: 'c1', sourceType: 'pi_web_api', displayName: 'PI sim', endpointConfig: { piWebApiUrl: 'http://127.0.0.1:9/piwebapi' }, hasSecret: true, effectiveClientId: null,
  capabilities: {}, configVersion: 1, isActive: true, rowVersion: 1, createdAt: '2026-10-10T00:00:00Z', updatedAt: null,
};

describe('integration console flows (plan 3.7)', () => {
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
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('New connection opens the MQTT gateway form directly: no source-type picker (P8 8.1a)', async () => {
    reply = () => json(200, { items: [], nextCursor: null });
    wrap(<ConnectionWizard connection={null} onClose={() => undefined} onSaved={() => undefined} />);
    expect(await screen.findByTestId('mqtt-wizard', {}, { timeout: 5000 })).toHaveAttribute('data-step', 'gateway');
    expect(screen.queryByTestId('source-type-pi_web_api')).toBeNull();
    expect(screen.queryByTestId('source-type-mqtt')).toBeNull();
  });

  it('a stored PI Web API row reads "PI Web API — no longer supported" and offers no edit, even to an integration admin', () => {
    reply = () => json(200, { items: [], nextCursor: null });
    actAs('integration_admin');
    const band = wrap(<ConnectionBand connectionId={PI_CONNECTION.id} connection={PI_CONNECTION} tab={null} />);
    expect(screen.getByTestId('connection-retired')).toHaveTextContent(PI_RETIRED_TEXT);
    expect(screen.queryByTestId('connection-edit')).toBeNull();
    expect(screen.queryByTestId('connection-toggle')).toBeNull();
    band.unmount();
    const editor = wrap(<ConnectionWizard connection={PI_CONNECTION} onClose={() => undefined} onSaved={() => undefined} />);
    expect(screen.getByTestId('connection-read-only')).toHaveTextContent(PI_RETIRED_TEXT);
    expect(screen.queryByTestId('connection-save')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    editor.unmount();
    wrap(<ConnectionDetail connection={PI_CONNECTION} timezone="UTC" />);
    expect(screen.getByTestId('connection-detail')).toHaveTextContent(PI_RETIRED_TEXT);
  });

  describe('legacy intake switched off (GET /v2/intake/capabilities, P3 3.2)', () => {
    const settled = async () => {
      await waitFor(() => expect(calls.some(isCapabilities)).toBe(true));
      await waitFor(() => expect(client.isFetching()).toBe(0));
    };

    it('the console shows no Source mappings tab when legacyIntakeEnabled is false, and shows it when true', async () => {
      reply = (call) => (isCapabilities(call) ? capabilities(false) : json(200, []));
      const off = wrap(<ConsoleTabRow current="connections" />);
      await settled();
      const nav = screen.getByRole('navigation', { name: 'Connectivity tabs' });
      expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Connections', 'Quarantine']);
      off.unmount();
      client.clear();
      reply = (call) => (isCapabilities(call) ? capabilities(true) : json(200, []));
      wrap(<ConsoleTabRow current="connections" />);
      expect(await screen.findByRole('link', { name: 'Source mappings' })).toHaveAttribute('href', expect.stringContaining('tab=mappings'));
    });
  });

  it('stop asks for confirmation and sends the audited reason with an Idempotency-Key; 409 is shown', async () => {
    reply = (call) => (call.method === 'POST' ? json(409, refusal('INVALID_TRANSITION')) : json(200, []));
    const job: IngestionJobView = {
      id: 'j1', connectionId: 'c1', scope: { mode: 'window', purpose: 'limited' }, state: 'running', leaseOwner: null, leaseExpiry: null, heartbeatAt: null,
      committedCursor: { checkpoint: '2026-10-10T06:00:00.000Z' }, lastObservationAt: null, lastSuccessAt: null, retryCount: 0, lastError: null,
      cadence: { intervalSeconds: 60, pageSize: 50 }, nextRunAt: null, health: {}, rowVersion: 1, createdAt: null, updatedAt: null,
    };
    wrap(<JobCommandDialog job={job} action="stop" onClose={() => undefined} />);
    fireEvent.change(screen.getByLabelText('Reason (audited)'), { target: { value: 'mapping check done' } });
    fireEvent.click(screen.getByTestId('job-command-confirm'));
    await waitFor(() => expect(screen.getByTestId('refusal').getAttribute('data-code')).toBe('INVALID_TRANSITION'));
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.url.pathname).toMatch(/\/v2\/ingestion-jobs\/j1\/stop$/);
    expect(post?.body).toEqual({ reason: 'mapping check done' });
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
  });

  it('quarantine: dry run counts first, then replay-and-resolve (202) shows the run', async () => {
    reply = (call) => {
      if (call.url.pathname.endsWith('/replays')) return json(202, { jobId: 'dry-1', statusUrl: '/api/v2/replay-runs/dry-1' });
      if (call.url.pathname.endsWith('/replay-runs/dry-1')) return json(200, { id: 'dry-1', connectionId: 'c1', dryRun: true, state: 'completed', counts: { objects: 1 }, reason: 'x', from: null, to: null, scopes: null, requestedBy: null, lastError: null, createdAt: null, finishedAt: null });
      if (call.url.pathname.endsWith('/resolve')) return json(202, { jobId: 'run-2', statusUrl: '/api/v2/replay-runs/run-2' });
      return json(200, { id: 'run-2', connectionId: 'c1', dryRun: false, state: 'completed', counts: { objects: 1, normalized: 1 }, reason: 'x', from: null, to: null, scopes: null, requestedBy: null, lastError: null, createdAt: null, finishedAt: null });
    };
    const exception = { id: 'e1', connectionId: 'c1', sourceObjectId: 'EF-1', rawId: 'r', errorCode: 'unknown_unit', detail: null, state: 'open', ownerId: null, firstSeen: null, lastSeen: null, occurrences: 1, resolution: null, replayRunId: null, rowVersion: 1, raw: null } as IngestionExceptionDetailView;
    wrap(<ExceptionActions exception={exception} />);
    expect(screen.getByTestId('exception-replay')).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'unit bound' } });
    fireEvent.click(screen.getByTestId('exception-dry-run'));
    await waitFor(() => expect(screen.getByTestId('exception-replay')).not.toBeDisabled());
    expect(calls.find((call) => call.url.pathname.endsWith('/replays'))?.body).toEqual({ reason: 'unit bound', exceptionIds: ['e1'], dryRun: true });
    fireEvent.click(screen.getByTestId('exception-replay'));
    await waitFor(() => expect(screen.getByTestId('replay-run').getAttribute('data-dry-run')).toBe('false'));
    expect(calls.find((call) => call.url.pathname.endsWith('/resolve'))?.body).toEqual({ action: 'replay', reason: 'unit bound' });
  });

  describe('commands follow INTEGRATION_WRITERS (owner decision 2026-10-12)', () => {
    it('canWriteIntegration: an integration admin edits the connection; a production engineer only reads it', () => {
      reply = () => json(200, { items: [], nextCursor: null });
      actAs('integration_admin');
      const admin = wrap(<ConnectionBand connectionId={MQTT_CONNECTION.id} connection={MQTT_CONNECTION} tab={null} />);
      expect(screen.getByTestId('connection-edit')).toBeTruthy();
      admin.unmount();
      actAs('production_engineer');
      wrap(<ConnectionBand connectionId={MQTT_CONNECTION.id} connection={MQTT_CONNECTION} tab={null} />);
      expect(screen.queryByTestId('connection-edit')).toBeNull();
      expect(screen.queryByTestId('connection-toggle')).toBeNull();
      expect(screen.getByTestId('connection-endpoint')).toBeTruthy();
    });
  });
});
