import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ConnectionView, IngestionExceptionDetailView } from '@/api/v2/types/integrations';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { MQTT_CONNECTION } from './mqtt/mqtt-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const { ExceptionPage } = await import('./pages/exception-page');

const CONNECTION: ConnectionView = { ...MQTT_CONNECTION, displayName: 'Marun OT feeds (UI e2e)' };
const ITEM: IngestionExceptionDetailView = {
  id: 'e1', connectionId: 'c1', sourceObjectId: 'Pelletizer1', rawId: 'r1', errorCode: 'unknown_unit', detail: { delivered: 'Pelletizer1' }, state: 'open', ownerId: null,
  firstSeen: '2026-10-28T13:00:00Z', lastSeen: '2026-10-28T13:00:00Z', occurrences: 1, resolution: null, replayRunId: null, rowVersion: 1,
  raw: { payloadVisible: true, payload: { unit: 'Pelletizer1' } },
} as unknown as IngestionExceptionDetailView;

function reply(call: V2Call) {
  if (call.url.pathname.endsWith('/ingestion-exceptions/e1')) return jsonResponse(200, ITEM);
  if (call.url.pathname.endsWith('/connections/c1')) return jsonResponse(200, CONNECTION);
  return undefined;
}

const BACK = '/connectivity?tab=rejected&state=any';

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[{ pathname: '/connectivity/quarantine/e1', state: { from: BACK } }]}>
        <Routes>
          <Route path="/connectivity/quarantine/:exceptionId" element={<ExceptionPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('page 56 — the rejected message', () => {
  beforeEach(() => stubV2Fetch(reply));
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('header: "Connectivity › <problem>" with the list as left, the state beside it; the facts as rows; no red badge', async () => {
    show();
    const header = screen.getByRole('banner');
    expect(await within(header).findByRole('heading', { level: 1, name: 'Source not mapped to a unit' })).toBeInTheDocument();
    expect(within(header).getByTestId('page-parent')).toHaveAttribute('href', BACK);
    const state = within(header).getByTestId('exception-state');
    expect(state).toHaveTextContent('Open');
    expect(state.className).toContain('text-warning');
    expect(screen.queryByRole('group', { name: 'Rejected message' })).toBeNull();
    const facts = screen.getByRole('region', { name: 'What happened' });
    expect(await within(facts).findByRole('link', { name: 'Marun OT feeds (UI e2e)' })).toHaveAttribute('href', '/connectivity/connections/c1');
    expect(within(facts).getByText('Source object').nextElementSibling).toHaveTextContent('Pelletizer1');
    expect(document.querySelector('[data-tone="danger"]')).toBeNull();
    expect(screen.getAllByText('Source not mapped to a unit')).toHaveLength(1);
  });

  it('Resolve card: Dry run, Try again and Dismiss at the right end of its head', async () => {
    show();
    const card = await screen.findByRole('region', { name: 'Resolve' });
    const end = within(card).getByTestId('section-head-end');
    expect(within(end).getAllByRole('button').map((button) => button.textContent)).toEqual(['Dry run', 'Try again', 'Dismiss']);
  });

  it('disabled reasons: Try again and Dismiss say why beside them', async () => {
    show();
    const replay = await screen.findByTestId('exception-replay');
    expect(replay).toHaveTextContent('Try again');
    expect(replay).toBeDisabled();
    expect(document.getElementById(replay.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Enter the reason and run a dry run first.');
    const close = screen.getByTestId('exception-irrecoverable');
    expect(close).toHaveTextContent('Dismiss');
    expect(close).toBeDisabled();
    expect(document.getElementById(close.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Enter the reason first.');
  });

  it('technical detail: closed by default; it holds the raw message, credential-like keys redacted', async () => {
    show();
    const card = await screen.findByRole('region', { name: 'Technical detail' });
    const toggle = within(card).getByRole('button', { name: 'Technical detail' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    toggle.click();
    expect(await within(card).findByText('Raw message (credential-like keys redacted)')).toBeInTheDocument();
  });
});
