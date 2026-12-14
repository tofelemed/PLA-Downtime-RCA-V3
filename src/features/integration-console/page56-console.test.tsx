import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ConnectionView, IngestionExceptionView } from '@/api/v2/types/integrations';
import { actAs } from '@/test/acting-user';
import { PI_RETIRED_TEXT } from './model/source-types';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

let wide = true;
vi.mock('@/features/ux-kit/use-media-query', () => ({ useMediaQuery: (query: string, fallback: boolean) => (query === '(min-width: 640px)' ? wide : fallback) }));

const { ConsolePage } = await import('./pages/console-page');

const base = { endpointConfig: {}, effectiveClientId: null, capabilities: {}, rowVersion: 1, createdAt: '2026-10-10T00:00:00Z', updatedAt: null };
const DAY_MS = 86_400_000;
const BROKER = { mqtt: { brokerUrl: 'mqtt://mqtt:1885', protocolVersion: 5, username: 'proact-test', topics: ['plant/#'] } };
const FEED_MQTT: ConnectionView = { ...base, id: 'c1', sourceType: 'mqtt', displayName: 'Marun OT feeds (UI e2e)', hasSecret: true, configVersion: 1, isActive: true, feed: { status: 'connected', label: 'Connected', since: null } };
const MEASURE_MQTT: ConnectionView = {
  ...base, id: 'c2', sourceType: 'mqtt', displayName: 'Extruder1 MQTT measurements', endpointConfig: BROKER, hasSecret: true, configVersion: 1, isActive: true,
  feed: { status: 'disconnected', label: 'Disconnected', since: new Date(Date.now() - 18 * DAY_MS).toISOString() },
};
const OLD_PI: ConnectionView = { ...base, id: 'c3', sourceType: 'pi_web_api', displayName: 'PI archive', endpointConfig: { piWebApiUrl: 'https://pi.example/piwebapi' }, hasSecret: false, configVersion: 3, isActive: false, feed: null };

const exception = (id: string, errorCode: IngestionExceptionView['errorCode'], sourceObjectId: string, detail: Record<string, unknown>): IngestionExceptionView => ({
  id, connectionId: 'c1', sourceObjectId, rawId: 'r', errorCode, detail, state: 'open', ownerId: null, firstSeen: '2026-10-28T13:00:00Z', lastSeen: '2026-10-28T13:00:00Z', occurrences: 3, resolution: null, replayRunId: null, rowVersion: 1,
});
const ITEMS = [exception('e1', 'unknown_unit', 'Pelletizer1', { sourcePath: 'HDPE/Pelletizer1' }), exception('e2', 'unknown_code', 'MARUN-1', { delivered: 'SCREEN-CHANGE' })];

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/connections')) return jsonResponse(200, listPage(call.url.searchParams.get('includeInactive') === 'false' ? [FEED_MQTT, MEASURE_MQTT] : [FEED_MQTT, MEASURE_MQTT, OLD_PI]));
  if (path.endsWith('/ingestion-exceptions')) return jsonResponse(200, listPage(ITEMS));
  return undefined;
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{`${location.pathname}|${JSON.stringify(location.state)}`}</output>;
}

const show = (path = '/connectivity') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/connectivity" element={<ConsolePage />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('page 56 — the Connectivity console', () => {
  beforeEach(() => {
    wide = true;
    stubV2Fetch(reply);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('header: the eyebrow "Administration" above the h1, the tabs top right, no New connection in the header, the tab title', () => {
    show();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Connectivity' })).toBeInTheDocument();
    expect(within(header).getByRole('navigation', { name: 'Connectivity tabs' })).toBeInTheDocument();
    expect(within(header).queryByText('New connection')).toBeNull();
    expect(document.title).toMatch(/^Administration · Connectivity/);
  });

  it('tabs: two links (no Source mappings since P8 8.1d), the current one marked; each link carries only its own tab', () => {
    show('/connectivity?inactive=yes');
    const nav = screen.getByRole('navigation', { name: 'Connectivity tabs' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Connections', 'Rejected messages']);
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(links[1].getAttribute('href')).toContain('tab=rejected');
    expect(links[1].getAttribute('href')).not.toContain('inactive');
  });

  it('card heads (owner 14 Dec 2026): Show inactive left and New connection right in the Connections head; no band, no "?"', async () => {
    show();
    expect(screen.queryByRole('group', { name: 'Connections scope' })).toBeNull();
    const card = screen.getByRole('region', { name: 'Connections' });
    const head = within(card).getByTestId('section-head');
    expect(within(within(head).getByTestId('section-filters')).getByRole('switch', { name: 'Show inactive' })).toBeInTheDocument();
    expect(within(within(head).getByTestId('section-head-end')).getByRole('link', { name: 'New connection' })).toBeInTheDocument();
    expect(within(card).queryAllByRole('button', { name: /^About this card: / })).toHaveLength(0);
    await within(card).findByText('Marun OT feeds (UI e2e)');
  });

  it('Rejected messages head: three unlabelled selects reading their defaults on the left, Refresh on the right', () => {
    show('/connectivity?tab=rejected');
    expect(screen.queryByRole('group', { name: 'Rejected messages scope' })).toBeNull();
    const card = screen.getByRole('region', { name: 'Rejected messages' });
    const filters = within(card).getByTestId('section-filters');
    const value = (name: string) => {
      const select = within(filters).getByRole('combobox', { name }) as HTMLSelectElement;
      return select.options[select.selectedIndex].text;
    };
    expect([value('Connection'), value('Problem'), value('State')]).toEqual(['All connections', 'All problems', 'Open']);
    expect(within(filters).queryByText('Problem', { selector: 'label' })).toBeNull();
    expect(within(within(card).getByTestId('section-head-end')).getByTestId('quarantine-refresh')).toHaveTextContent('Refresh');
  });

  it('columns: Name · Type · Broker · Topic prefix · Feed · Last message · State, one value per cell; Type only while the rows differ', async () => {
    const view = show('/connectivity?inactive=yes');
    let table = await screen.findByRole('table', { name: 'Connections' });
    await within(table).findByText('Marun OT feeds (UI e2e)');
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Name', 'Type', 'Broker', 'Topic prefix', 'Feed', 'Last message', 'State']);
    const row = (name: string) => within(table).getByText(name).closest('tr') as HTMLElement;
    const feed = within(row('Marun OT feeds (UI e2e)')).getByTestId('connection-feed');
    expect(feed).toHaveTextContent('Connected');
    expect(feed.className).toContain('text-success');
    expect(within(row('PI archive')).getByText('Not a subscription')).toBeInTheDocument();
    expect(within(row('PI archive')).getByText('Not read')).toBeInTheDocument();
    expect(within(row('PI archive')).getByTestId('connection-source')).toHaveTextContent(PI_RETIRED_TEXT);
    expect(within(row('Extruder1 MQTT measurements')).getByText('mqtt://mqtt:1885')).toBeInTheDocument();
    expect(within(row('Extruder1 MQTT measurements')).getByText('1 topic filter')).toBeInTheDocument();
    expect(within(row('Marun OT feeds (UI e2e)')).getByTestId('connection-state').className).toContain('text-info');
    expect(within(row('PI archive')).getByTestId('connection-state').className).toContain('text-neutral');
    expect(within(table).queryByText('https://pi.example/piwebapi')).toBeNull();
    view.unmount();
    show();
    table = await screen.findByRole('table', { name: 'Connections' });
    await within(table).findByText('Marun OT feeds (UI e2e)');
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Name', 'Broker', 'Topic prefix', 'Feed', 'Last message', 'State']);
  });

  it('last message (UI review 56.5, owner D27): the age in its own column, "None" when unknown', async () => {
    show('/connectivity?inactive=yes');
    const table = await screen.findByRole('table', { name: 'Connections' });
    const row = (name: string) => (within(table).getByText(name).closest('tr') as HTMLElement);
    await within(table).findByText('Extruder1 MQTT measurements');
    expect(within(row('Extruder1 MQTT measurements')).getByTestId('connection-feed-age')).toHaveTextContent('18 d ago');
    expect(within(row('Extruder1 MQTT measurements')).getByTestId('connection-feed')).toHaveTextContent('Disconnected');
    expect(within(row('Marun OT feeds (UI e2e)')).queryByTestId('connection-feed-age')).toBeNull();
    expect(within(row('Marun OT feeds (UI e2e)')).getByText('None')).toBeInTheDocument();
  });

  it('the whole row opens the connection', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'Connections' });
    fireEvent.click(await within(table).findByText('mqtt://mqtt:1885'));
    expect(screen.getByTestId('where')).toHaveTextContent('/connectivity/connections/c2');
  });

  it('phone row (UI review 56.2): name and state, then the broker wrapping inside a long token only when it must', async () => {
    wide = false;
    show('/connectivity?inactive=yes');
    const table = await screen.findByRole('table', { name: 'Connections' });
    await within(table).findByText('Extruder1 MQTT measurements');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    const broker = within(table).getByText('mqtt://mqtt:1885');
    expect(broker.className).toContain('[overflow-wrap:anywhere]');
    expect(table.innerHTML).not.toContain('break-all');
  });

  it('rejected message row (an old ?tab=quarantine link still opens the tab): Last seen in the short plant form; Open is a warning badge with its glyph; the row opens the message', async () => {
    show('/connectivity?tab=quarantine');
    const table = await screen.findByRole('table', { name: 'Rejected messages' });
    const row = (await within(table).findByText('Source not mapped to a unit')).closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('28 Oct 16:30');
    expect(row).not.toHaveTextContent('2026-10-28');
    const open = within(row).getByText('Open');
    expect(open.className).toContain('text-warning');
    expect(open.querySelector('svg')).not.toBeNull();
    fireEvent.click(row);
    expect(screen.getByTestId('where')).toHaveTextContent('/connectivity/quarantine/e1|{"from":"/connectivity?tab=quarantine"}');
  });

  it('phone: one column per table; the rejected message row keeps the problem, connection, source and counts', async () => {
    wide = false;
    show('/connectivity?tab=quarantine');
    const table = await screen.findByRole('table', { name: 'Rejected messages' });
    await within(table).findByText('Source not mapped to a unit');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    const row = within(table).getByText('Source not mapped to a unit').closest('tr') as HTMLElement;
    for (const text of ['Marun OT feeds (UI e2e)', 'Pelletizer1', '3 occurrences · last 28 Oct 16:30']) expect(row).toHaveTextContent(text);
  });

  it('no foot strip "Next" link on any tab (owner 9 Dec 2026)', () => {
    const one = show();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
    one.unmount();
    show('/connectivity?tab=rejected');
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });
});
