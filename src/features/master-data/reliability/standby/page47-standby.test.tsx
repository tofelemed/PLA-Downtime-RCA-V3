import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { StandbyEquipmentView, StandbyMetricsView, StandbyRecordView } from '@/api/v2/types/reliability';
import { actAs } from '@/test/acting-user';
import { hdpeClockView } from '@/test/plant-clock-view';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
/** the HDPE plant clock on UTC (these tests read times in UTC); the page waits for the server's production day (1.9 review fix 13) */
const CLOCK = { plantClock: hdpeClockView({ timeZone: 'UTC' }) };

const { StandbyEquipmentPage } = await import('./standby-page');

const ASSETS = [
  { id: 'a-p101b', code: 'P-101B', name: 'Standby feed pump', unitId: 'u1', assetType: 'Pump', retiredAt: null, rowVersion: 1 },
  { id: 'a-k201b', code: 'K-201B', name: 'Standby compressor', unitId: 'u1', assetType: 'Compressor', retiredAt: null, rowVersion: 1 },
];
const year = new Date().getUTCFullYear();
const REGISTRATIONS: StandbyEquipmentView[] = [
  { id: 's1', assetId: 'a-p101b', unitId: 'u1', evaluation: 'demand', notes: null, effectiveFrom: `${year}-10-12T06:30:00.000Z`, effectiveTo: null, rowVersion: 1 },
  { id: 's2', assetId: 'a-k201b', unitId: 'u1', evaluation: 'running', notes: null, effectiveFrom: `${year}-09-01T00:00:00.000Z`, effectiveTo: `${year}-10-01T00:00:00.000Z`, rowVersion: 2 },
];
const METRICS: StandbyMetricsView = {
  assetId: 'a-p101b', unitId: 'u1', evaluation: 'demand', demands: 20, failedStarts: 1,
  failureOnDemand: { numerator: 1, denominator: 20, value: 0.05, reason: null }, tests: 0, failedTests: 0,
  testFailureFraction: { numerator: 0, denominator: 0, value: null, reason: 'no_tests' }, runningSeconds: 180000, failuresWhileRunning: 0,
  operatingMtbf: { numerator: 180000, denominator: 0, value: null, reason: 'no_failures' }, standbySeconds: 2_520_000,
};
const RECORDS: StandbyRecordView[] = [
  { id: 'r1', assetId: 'a-p101b', unitId: 'u1', kind: 'run', startedAt: `${year}-11-10T08:00:00.000Z`, endedAt: null, outcome: 'success', eventId: null, externalRef: 'LOG-7', notes: null },
  { id: 'r2', assetId: 'a-p101b', unitId: 'u1', kind: 'demand', startedAt: `${year}-11-09T08:00:00.000Z`, endedAt: `${year}-11-09T08:00:30.000Z`, outcome: 'failed_start', eventId: 'e1', externalRef: 'LOG-6', notes: null },
  { id: 'r3', assetId: 'a-k201b', unitId: 'u1', kind: 'test', startedAt: `${year}-11-08T08:00:00.000Z`, endedAt: `${year}-11-08T08:10:00.000Z`, outcome: 'success', eventId: null, externalRef: null, notes: null },
];

const state = vi.hoisted(() => ({ noRegistrations: false }));

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/assets')) return jsonResponse(200, listPage(ASSETS));
  if (path.endsWith('/standby-equipment/metrics')) return jsonResponse(200, [METRICS]);
  if (path.endsWith('/standby-equipment') && call.method === 'GET') return jsonResponse(200, listPage(state.noRegistrations ? [] : REGISTRATIONS));
  if (path.endsWith('/standby-records')) return jsonResponse(200, listPage(RECORDS));
  return undefined;
}

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.search}</p>;
}

const show = (path = '/master-data/standby-equipment') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <StandbyEquipmentPage />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const card = (title: string) => screen.getByRole('heading', { level: 2, name: title }).closest('section') as HTMLElement;
const MEASURES = '/master-data/standby-equipment?view=measures';

// Page 47 (owner D24): eyebrow header, two views, framed cards with their actions, short dates, the drills of Ask 47.3
describe('page 47 · Standby equipment', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    state.noRegistrations = false;
    calls = stubV2Fetch(reply, CLOCK);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow and the title, no header buttons', async () => {
    show();
    await screen.findByText('In duty');
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Standby equipment' })).toBeInTheDocument();
    expect(within(header).queryAllByRole('button')).toHaveLength(0);
    expect(within(header).queryByRole('link', { name: 'Import log CSV' })).toBeNull();
  });

  it('views: Registrations (current) and Measures; the foot strip leads to Measures', async () => {
    show();
    const views = screen.getByRole('navigation', { name: 'Standby views' });
    expect(within(views).getByRole('link', { name: 'Registrations' })).toHaveAttribute('aria-current', 'page');
    expect(within(views).getByRole('link', { name: 'Measures' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Next: Measures →' })).toHaveAttribute('href', MEASURES);
  });

  it('registrations: a framed card with Register standby and one help; short dates; an accessible Retire', async () => {
    show();
    await screen.findByText('In duty');
    const registrations = card('Registrations');
    expect(registrations).toHaveClass('rounded-lg', 'border', 'bg-card');
    // UI review 47.5: the view row names the view; the card's heading is for screen readers only, the region keeps its name
    expect(within(registrations).getByRole('heading', { level: 2, name: 'Registrations' })).toHaveClass('sr-only');
    expect(screen.getByRole('region', { name: 'Registrations' })).toBe(registrations);
    expect(within(registrations).getByRole('button', { name: 'Register standby' })).toBeInTheDocument();
    expect(within(registrations).getAllByRole('button', { name: /^About this card:/ })).toHaveLength(1);
    expect(within(registrations).getByText('12 Oct 06:30')).toBeInTheDocument();
    expect(within(registrations).getByRole('button', { name: 'Retire standby duty of P-101B — Standby feed pump' })).toHaveTextContent('Retire');
  });

  it('measures band: the window with From and To (inclusive); a window in the address is the one asked for', async () => {
    const from = `${year}-10-16T00:00:00.000Z`;
    const to = `${year}-11-15T00:00:00.000Z`;
    show(`${MEASURES}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    const band = await screen.findByRole('group', { name: 'Standby window' });
    expect(band).toHaveAttribute('data-testid', 'standby-window');
    expect(within(band).getByLabelText('From')).toBeInTheDocument();
    expect(within(band).getByLabelText('To (inclusive)')).toBeInTheDocument();
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/metrics') && call.url.searchParams.get('from') === from && call.url.searchParams.get('to') === to)).toBe(true));
  });

  it('measures: the columns, the server fractions, "No failures in the window" and the running time in its own column', async () => {
    show(MEASURES);
    const table = await screen.findByRole('table', { name: 'Standby measures per asset' });
    await waitFor(() => expect(within(table).getByText(/^5\.0 ?% \(1 of 20\)$/)).toBeInTheDocument());
    const heads = within(table).getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(heads.slice(0, 7)).toEqual(['Asset', 'Evaluated', 'Failure on demand', 'Test failures', 'Operating MTBF', 'Running time', 'Time on standby']);
    expect(within(table).getByText('No failures in the window')).toBeInTheDocument();
    expect(within(table).queryByText(/infinit|∞|exposure/i)).toBeNull();
    expect(within(table).getByTitle('180000 s')).toBeInTheDocument();
  });

  it('drill (Ask 47.3): "Log ↓" filters the log to the asset; the head says so; "Show every asset" clears it', async () => {
    show(MEASURES);
    fireEvent.click(await screen.findByRole('button', { name: 'Show the log of P-101B' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('assetId=a-p101b'));
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/standby-records') && call.url.searchParams.get('assetIds') === 'a-p101b')).toBe(true));
    const log = card('Log entries');
    expect(within(log).getByText('P-101B — Standby feed pump only')).toBeInTheDocument();
    fireEvent.click(within(log).getByRole('button', { name: 'Show every asset' }));
    await waitFor(() => expect(screen.getByTestId('where')).not.toHaveTextContent('assetId'));
    expect(within(card('Log entries')).queryByText(/only$/)).toBeNull();
  });

  it('log: Import log CSV in its head; Still running; outcome badges; the Stop column; "Not recorded"', async () => {
    show(MEASURES);
    const table = await screen.findByRole('table', { name: 'Standby log entries' });
    await waitFor(() => expect(within(table).getByText('Still running')).toBeInTheDocument());
    const log = card('Log entries');
    expect(within(log).getByRole('link', { name: 'Import log CSV' })).toHaveAttribute('href', '/master-data/standby-equipment/import');
    const failed = within(table).getByText('Failed to start');
    expect(failed).toHaveAttribute('data-tone', 'danger');
    expect(failed.querySelector('svg')).not.toBeNull();
    expect(within(table).getAllByText('Success')[0]).toHaveAttribute('data-tone', 'success');
    expect(within(table).getByRole('link', { name: 'Open the stop' })).toHaveAttribute('href', '/events/e1');
    expect(within(table).getAllByText('Not linked')).toHaveLength(2);
    expect(within(table).getByText('Not recorded')).toBeInTheDocument();
    expect(within(table).queryByText('—')).toBeNull();
  });

  it('phone: registrations, measures and log stack; the Measures band is one button reading the window', async () => {
    viewport(390);
    const { unmount } = show();
    const registrations = await screen.findByRole('table', { name: 'Standby registrations' });
    await waitFor(() => expect(within(registrations).getAllByRole('columnheader')).toHaveLength(1));
    unmount();
    show(MEASURES);
    for (const name of ['Standby measures per asset', 'Standby log entries']) {
      const table = await screen.findByRole('table', { name });
      await waitFor(() => expect(within(table).getAllByRole('columnheader')).toHaveLength(1));
    }
    expect(screen.getByRole('button', { name: /^Standby window: \d+ \w+ – \d+ \w+/ })).toBeInTheDocument();
  });

  it('roles: operators register; master-data administrators read; production accountants are refused', async () => {
    actAs('operator');
    const first = show();
    expect(await screen.findByRole('button', { name: 'Register standby' })).toBeInTheDocument();
    first.unmount();
    actAs('master_data_admin');
    state.noRegistrations = true;
    const second = show();
    expect(await screen.findByText(/Reliability engineers register them/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Register standby' })).toBeNull();
    second.unmount();
    state.noRegistrations = false;
    const third = show(MEASURES);
    await screen.findByRole('table', { name: 'Standby log entries' });
    expect(screen.queryByRole('link', { name: 'Import log CSV' })).toBeNull();
    third.unmount();
    actAs('production_accountant');
    show();
    expect(screen.getByText('Your roles in this plant do not include Standby equipment.')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
  });
});
