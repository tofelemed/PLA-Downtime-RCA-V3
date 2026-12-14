import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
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
  return (
    <>
      <p data-testid="where">{location.search}</p>
      <p data-testid="path">{location.pathname}</p>
    </>
  );
}

const show = (path = '/master-data/standby-equipment') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={<><StandbyEquipmentPage /><Where /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const card = (title: string) => screen.getByRole('heading', { level: 2, name: title }).closest('section') as HTMLElement;
const headOf = (title: string) => within(card(title)).getByTestId('section-head');

// Page 47 on the CPA standard (owner 14 Dec 2026): Production rules title and tabs, three cards stacked, the header window
describe('page 47 · Standby equipment', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    state.noRegistrations = false;
    calls = stubV2Fetch(reply, CLOCK);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: "Configuration", the entry title "Production rules" and its tabs; no buttons; no view row or band', async () => {
    show();
    await screen.findByText('In duty');
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Production rules' })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: 'Standby equipment' })).toHaveAttribute('aria-current', 'page');
    expect(within(header).queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByRole('navigation', { name: 'Standby views' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Standby window' })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('three framed cards one under another: Registrations, Measures, Log entries', async () => {
    show();
    await screen.findByText('In duty');
    const titles = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    expect(titles).toEqual(['Registrations', 'Measures', 'Log entries']);
    for (const title of titles) expect(card(title as string)).toHaveClass('rounded-xl', 'border', 'bg-card');
  });

  it('registrations: Register standby (small, primary) at the head end, no "?"; code and name apart; short dates; Retire', async () => {
    show();
    await screen.findByText('In duty');
    const registrations = card('Registrations');
    expect(within(headOf('Registrations')).getByRole('button', { name: 'Register standby' })).toHaveClass('h-7');
    expect(within(registrations).queryByRole('button', { name: /^About this card:/ })).toBeNull();
    const table = within(registrations).getByRole('table', { name: 'Standby registrations' });
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent).slice(0, 5)).toEqual(['Asset', 'Name', 'Evaluated', 'Standby from', 'Until']);
    expect(within(table).getByText('P-101B')).toBeInTheDocument();
    expect(within(table).getByText('Standby feed pump')).toBeInTheDocument();
    expect(within(table).getByText('12 Oct 06:30')).toBeInTheDocument();
    expect(within(table).getByRole('button', { name: 'Retire standby duty of Standby feed pump · P-101B' })).toHaveTextContent('Retire');
  });

  it('measures: the header window (no date fields); a link\'s own dates apply until "Clear dates" drops them', async () => {
    const from = `${year}-10-16T00:00:00.000Z`;
    const to = `${year}-11-15T00:00:00.000Z`;
    show(`/master-data/standby-equipment?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/metrics') && call.url.searchParams.get('from') === from && call.url.searchParams.get('to') === to)).toBe(true));
    fireEvent.click(within(headOf('Measures')).getByTestId('standby-dates-chip'));
    await waitFor(() => expect(screen.getByTestId('where')).not.toHaveTextContent('from='));
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/metrics') && call.url.searchParams.get('from') !== from)).toBe(true));
    expect(screen.queryByTestId('standby-dates-chip')).toBeNull();
  });

  it('measures: the columns, the server fractions, "No failures in the window" and the running time in its own column; "?" holds the formulas', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'Standby measures per asset' });
    await waitFor(() => expect(within(table).getByText(/^5 ?% \(1 of 20\)$/)).toBeInTheDocument());
    const heads = within(table).getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(heads).toEqual(['Asset', 'Name', 'Evaluated', 'Failure on demand', 'Test failures', 'Operating MTBF', 'Running time', 'Time on standby']);
    expect(within(table).getByText('No failures in the window')).toBeInTheDocument();
    expect(within(table).queryByText(/infinit|∞|exposure/i)).toBeNull();
    expect(within(table).getByTitle('180000 s')).toBeInTheDocument();
    fireEvent.click(within(headOf('Measures')).getByRole('button', { name: 'About this card: Measures' }));
    expect(within(screen.getByRole('dialog')).getByText('Failure on demand = failed starts ÷ start demands')).toBeInTheDocument();
  });

  it('drill (Ask 47.3): a measures row filters the log to its asset; the chip says so and clears it', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'Standby measures per asset' });
    fireEvent.click(await within(table).findByText('P-101B'));
    expect(within(table).getByText(/Show the log of P-101B/)).toHaveClass('sr-only');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('assetId=a-p101b'));
    await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/standby-records') && call.url.searchParams.get('assetIds') === 'a-p101b')).toBe(true));
    const chip = within(headOf('Log entries')).getByTestId('standby-log-asset');
    expect(chip).toHaveTextContent('P-101B only');
    fireEvent.click(chip);
    await waitFor(() => expect(screen.getByTestId('where')).not.toHaveTextContent('assetId'));
    expect(screen.queryByTestId('standby-log-asset')).toBeNull();
  });

  it('log: Import (small, grey) at the head end; code and name apart; Still running; outcome badges; a linked row opens its stop', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'Standby log entries' });
    await waitFor(() => expect(within(table).getByText('Still running')).toBeInTheDocument());
    const imports = within(headOf('Log entries')).getByRole('link', { name: 'Import' });
    expect(imports).toHaveAttribute('href', '/master-data/standby-equipment/import');
    expect(imports).toHaveClass('h-7', 'bg-surface-raised');
    const failed = within(table).getByText('Failed to start');
    expect(failed).toHaveAttribute('data-tone', 'danger');
    expect(failed.querySelector('svg')).not.toBeNull();
    expect(within(table).getAllByText('Success')[0]).toHaveAttribute('data-tone', 'success');
    expect(within(table).getByText('Linked')).toBeInTheDocument();
    expect(within(table).getAllByText('Not linked')).toHaveLength(2);
    expect(within(table).getByText('Not recorded')).toBeInTheDocument();
    expect(within(table).queryByRole('link')).toBeNull();
    fireEvent.click(within(table).getByText('Linked'));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/events/e1'));
  });

  it('phone: registrations, measures and log stack in one column each', async () => {
    viewport(390);
    show();
    for (const name of ['Standby registrations', 'Standby measures per asset', 'Standby log entries']) {
      const table = await screen.findByRole('table', { name });
      await waitFor(() => expect(within(table).getAllByRole('columnheader')).toHaveLength(1));
    }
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
    await screen.findByRole('table', { name: 'Standby log entries' });
    expect(screen.queryByRole('link', { name: 'Import' })).toBeNull();
    second.unmount();
    state.noRegistrations = false;
    actAs('production_accountant');
    show();
    expect(screen.getByText(/^Your roles in this plant do not include/)).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
  });
});
