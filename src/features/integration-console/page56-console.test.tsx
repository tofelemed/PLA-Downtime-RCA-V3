import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ConnectionView, IngestionExceptionView } from '@/api/v2/types/integrations';
import type { SourceMappingView } from '@/api/v2/types/integration-mappings';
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
const RULE = { id: 'm1', matchKind: 'exact_path', matchValue: 'Pelletizer1', connectionId: 'c1', targetType: 'unit', targetId: 'u1', precedence: 0, version: 3, isActive: true } as unknown as SourceMappingView;

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/connections')) return jsonResponse(200, listPage([FEED_MQTT, MEASURE_MQTT, OLD_PI]));
  if (path.endsWith('/ingestion-exceptions')) return jsonResponse(200, listPage(ITEMS));
  if (path.endsWith('/source-mappings')) return jsonResponse(200, listPage([RULE]));
  // the legacy intake paths are on, so the Source mappings tab shows (P3 3.2)
  if (path.endsWith('/intake/capabilities')) return jsonResponse(200, { legacyIntakeEnabled: true });
  return undefined;
}

const show = (path = '/connectivity') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <ConsolePage />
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

  it('header: the eyebrow "Integration" above the h1, no New connection in the header, the tab title', () => {
    show();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Integration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Connectivity' })).toBeInTheDocument();
    expect(within(header).queryByText('New connection')).toBeNull();
    expect(document.title).toMatch(/^Integration · Connectivity/);
  });

  it('tab row: three links, the current one marked; each link carries only its own tab', async () => {
    show('/connectivity?inactive=yes');
    const nav = screen.getByRole('navigation', { name: 'Connectivity tabs' });
    await within(nav).findByRole('link', { name: 'Source mappings' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Connections', 'Quarantine', 'Source mappings']);
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(links[2].getAttribute('href')).toContain('tab=mappings');
    expect(links[2].getAttribute('href')).not.toContain('inactive');
    expect(links[1].getAttribute('href')).not.toContain('inactive');
  });

  it('bands at 390 (UI review 56.4): the one-switch Connections band does not fold; Quarantine still does', () => {
    wide = false;
    const view = show();
    const band = screen.getByRole('group', { name: 'Connections scope' });
    expect(within(band).getByRole('switch', { name: 'Show inactive' })).toBeInTheDocument();
    expect(screen.queryByTestId('band-summary')).toBeNull();
    view.unmount();
    show('/connectivity?tab=quarantine');
    expect(screen.getByTestId('band-summary')).toBeInTheDocument();
  });

  it('bands: Show inactive on Connections; three unlabelled selects on Quarantine reading their defaults', () => {
    const view = show();
    expect(within(screen.getByRole('group', { name: 'Connections scope' })).getByRole('switch', { name: 'Show inactive' })).toBeInTheDocument();
    view.unmount();
    show('/connectivity?tab=quarantine');
    const band = screen.getByRole('group', { name: 'Quarantine scope' });
    const value = (name: string) => {
      const select = within(band).getByRole('combobox', { name }) as HTMLSelectElement;
      return select.options[select.selectedIndex].text;
    };
    expect([value('Connection'), value('Problem'), value('State')]).toEqual(['All connections', 'All problems', 'Open']);
    expect(within(band).queryByText('Problem', { selector: 'label' })).toBeNull();
  });

  it('New connection sits in the Connections card head; exactly one help button per card', async () => {
    show();
    const card = screen.getByRole('region', { name: 'Connections' });
    const head = within(card).getByTestId('section-head');
    expect(within(head).getByRole('link', { name: /New connection/ })).toBeInTheDocument();
    expect(within(card).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    await within(card).findByText('Marun OT feeds (UI e2e)');
  });

  it('feed column: Name · Source · Feed · State · Settings version · Credential with their words and tones', async () => {
    show('/connectivity?inactive=yes');
    const table = await screen.findByRole('table', { name: 'Connections' });
    await within(table).findByText('Marun OT feeds (UI e2e)');
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Name', 'Source', 'Feed', 'State', 'Settings version', 'Credential']);
    const row = (name: string) => within(table).getByText(name).closest('tr') as HTMLElement;
    const feed = within(row('Marun OT feeds (UI e2e)')).getByTestId('connection-feed');
    expect(feed).toHaveTextContent('Connected');
    expect(feed.className).toContain('text-success');
    expect(within(row('PI archive')).getByText('Not a subscription')).toBeInTheDocument();
    expect(within(row('Marun OT feeds (UI e2e)')).getByTestId('connection-state').className).toContain('text-info');
    expect(within(row('PI archive')).getByTestId('connection-state').className).toContain('text-neutral');
    expect(within(row('PI archive')).getByText('Not stored')).toBeInTheDocument();
  });

  it('feed column (UI review 56.5, owner D27): the age of the last message beside the status, none when unknown', async () => {
    show('/connectivity?inactive=yes');
    const table = await screen.findByRole('table', { name: 'Connections' });
    const row = (name: string) => (within(table).getByText(name).closest('tr') as HTMLElement);
    await within(table).findByText('Extruder1 MQTT measurements');
    const age = within(row('Extruder1 MQTT measurements')).getByTestId('connection-feed-age');
    expect(age).toHaveTextContent('· last message 18 d ago');
    expect(within(age).getByText('18 d')).toBeVisible();
    expect(within(age).getByText('last message', { exact: false }).className).toContain('sr-only');
    expect(within(row('Extruder1 MQTT measurements')).getByTestId('connection-feed')).toHaveTextContent('Disconnected');
    expect(within(row('Marun OT feeds (UI e2e)')).queryByTestId('connection-feed-age')).toBeNull();
    expect(within(row('PI archive')).queryByTestId('connection-feed-age')).toBeNull();
  });

  it('name cell at every width (UI review 56.3): the endpoint as a muted line under the name', async () => {
    show('/connectivity?inactive=yes');
    const table = await screen.findByRole('table', { name: 'Connections' });
    await within(table).findByText('Extruder1 MQTT measurements');
    const endpoint = within(table).getByText('mqtt://mqtt:1885 · MQTT 5 · user proact-test · 1 topic filter');
    expect((endpoint.parentElement as HTMLElement).className).toContain('text-muted-foreground');
    expect(endpoint.closest('td')).toHaveTextContent(/^Extruder1 MQTT measurements/);
    const piRow = within(table).getByText('PI archive').closest('tr') as HTMLElement;
    expect(within(piRow).getByText('not read')).toBeInTheDocument();
    expect(within(piRow).getByTestId('connection-source')).toHaveTextContent(PI_RETIRED_TEXT);
    expect(within(table).queryByText('https://pi.example/piwebapi')).toBeNull();
  });

  it('phone row (UI review 56.2): line 2 starts with the endpoint, wraps at spaces first; a stored PI row reads that it is no longer supported', async () => {
    wide = false;
    show('/connectivity?inactive=yes');
    const table = await screen.findByRole('table', { name: 'Connections' });
    await within(table).findByText('Extruder1 MQTT measurements');
    const endpoint = within(table).getByText('mqtt://mqtt:1885 · MQTT 5 · user proact-test · 1 topic filter');
    const line = endpoint.closest('div') as HTMLElement;
    expect(line.textContent).toMatch(/^mqtt:\/\/mqtt:1885/);
    expect(line.textContent).not.toMatch(/^MQTT/);
    expect(endpoint.className).not.toContain('break-all');
    expect(endpoint.className).toContain('[overflow-wrap:anywhere]');
    const piLine = within(table).getByText(PI_RETIRED_TEXT).closest('div') as HTMLElement;
    expect(piLine.textContent).toMatch(/^PI Web API — no longer supported/);
    expect(table.innerHTML).not.toContain('break-all');
  });

  it('quarantine row: Last seen in the short plant form; Open is a warning badge with its glyph', async () => {
    show('/connectivity?tab=quarantine');
    const table = await screen.findByRole('table', { name: 'Quarantined items' });
    const row = (await within(table).findByText('Source not mapped to a unit')).closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('28 Oct 16:30');
    expect(row).not.toHaveTextContent('2026-10-28');
    const open = within(row).getByText('Open');
    expect(open.className).toContain('text-warning');
    expect(open.querySelector('svg')).not.toBeNull();
  });

  it('phone: one column per table; the quarantine row keeps every fact', async () => {
    wide = false;
    show('/connectivity?tab=quarantine');
    const table = await screen.findByRole('table', { name: 'Quarantined items' });
    await within(table).findByText('Source not mapped to a unit');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    const row = within(table).getByText('Source not mapped to a unit').closest('tr') as HTMLElement;
    for (const text of ['Marun OT feeds (UI e2e)', 'Pelletizer1', 'HDPE/Pelletizer1', '3 occurrences · last 28 Oct 16:30']) expect(row).toHaveTextContent(text);
  });

  it('foot strip: Next: Quarantine →, Next: Source mappings →, none on the last tab', async () => {
    const one = show();
    expect(screen.getByRole('link', { name: 'Next: Quarantine →' })).toBeInTheDocument();
    one.unmount();
    const two = show('/connectivity?tab=quarantine');
    expect(await screen.findByRole('link', { name: 'Next: Source mappings →' })).toBeInTheDocument();
    two.unmount();
    show('/connectivity?tab=mappings');
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });
});
