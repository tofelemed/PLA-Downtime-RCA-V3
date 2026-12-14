import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { StandbyEquipmentView, StandbyMetricsView } from '@/api/v2/types/reliability';
import { actAs } from '@/test/acting-user';
import { hdpeClockView } from '@/test/plant-clock-view';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
/** the HDPE plant clock on UTC (these tests read times in UTC) */
const CLOCK = { plantClock: hdpeClockView({ timeZone: 'UTC' }) };

const { StandbyEquipmentPage } = await import('./standby-page');

const ASSET = { id: 'a1', code: 'P-101B', name: 'Spare feed pump', unitId: 'u1', assetType: 'Pump', retiredAt: null, rowVersion: 1 };
const REGISTRATION: StandbyEquipmentView = {
  id: 's1', assetId: 'a1', unitId: 'u1', evaluation: 'demand_and_running', notes: null, effectiveFrom: '2026-01-01T00:00:00.000Z', effectiveTo: null, rowVersion: 1,
};
const METRICS: StandbyMetricsView = {
  assetId: 'a1', unitId: 'u1', evaluation: 'demand_and_running', demands: 20, failedStarts: 1,
  failureOnDemand: { numerator: 1, denominator: 20, value: 0.05, reason: null }, tests: 0, failedTests: 0,
  testFailureFraction: { numerator: 0, denominator: 0, value: null, reason: 'no_tests' }, runningSeconds: 180000, failuresWhileRunning: 0,
  operatingMtbf: { numerator: 180000, denominator: 0, value: null, reason: 'no_failures' }, standbySeconds: 3600,
};

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/assets')) return jsonResponse(200, listPage([ASSET]));
  if (path.endsWith('/standby-equipment/metrics')) return jsonResponse(200, [METRICS]);
  if (path.endsWith('/standby-equipment') && call.method === 'GET') return jsonResponse(200, listPage([REGISTRATION]));
  if (path.endsWith('/standby-equipment/s1/retire')) return jsonResponse(200, { ...REGISTRATION, effectiveTo: '2026-10-18T00:00:00.000Z' });
  return undefined;
}

const renderPage = (path = '/master-data/standby-equipment') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}><StandbyEquipmentPage /></MemoryRouter>
    </QueryClientProvider>,
  );
const RETIRE = 'Retire standby duty of Spare feed pump · P-101B';

describe('Standby equipment page (SME D9)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('shows the server measures: failure on demand with its counts; without failures the MTBF says so (exposure in its column)', async () => {
    stubV2Fetch(reply, CLOCK);
    actAs('reliability_engineer');
    renderPage();
    const table = await screen.findByRole('table', { name: 'Standby measures per asset' });
    await waitFor(() => expect(within(table).getByText(/\(1 of 20\)/)).toBeInTheDocument());
    expect(within(table).getByText('No failures in the window')).toBeInTheDocument();
    expect(within(table).queryByText(/infinit|∞/i)).toBeNull();
    expect(within(table).getByText('P-101B')).toBeInTheDocument();
    expect(within(table).getByText('Spare feed pump')).toBeInTheDocument();
  });

  it('Retire (small, grey) asks for confirmation before ending the duty', async () => {
    const calls = stubV2Fetch(reply, CLOCK);
    renderPage();
    const table = await screen.findByRole('table', { name: 'Standby registrations' });
    const retire = await within(table).findByRole('button', { name: RETIRE });
    expect(retire).toHaveClass('bg-surface-raised', 'h-7');
    fireEvent.click(retire);
    const dialog = await screen.findByRole('alertdialog');
    expect(calls.some((c) => c.url.pathname.endsWith('/retire'))).toBe(false);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(calls.some((c) => c.url.pathname.endsWith('/retire'))).toBe(false);
    fireEvent.click(within(table).getByRole('button', { name: RETIRE }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Retire standby' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url.pathname.endsWith('/standby-equipment/s1/retire'))).toBe(true));
  });

  it('a refused retire is a red alert inside the confirmation, which stays open', async () => {
    stubV2Fetch((call) => (call.url.pathname.endsWith('/retire') ? jsonResponse(409, errorBody('STALE_ROW_VERSION', 'The registration changed')) : reply(call)), CLOCK);
    renderPage();
    const table = await screen.findByRole('table', { name: 'Standby registrations' });
    fireEvent.click(await within(table).findByRole('button', { name: RETIRE }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retire standby' }));
    expect(await within(dialog).findByTestId('save-failure-alert')).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('Register standby opens the step dialog; Cancel and Esc close it', async () => {
    stubV2Fetch(reply, CLOCK);
    renderPage();
    fireEvent.click(await within(screen.getByTestId('standby-registrations')).findByRole('button', { name: 'Register standby' }));
    const dialog = await screen.findByTestId('standby-register-dialog');
    await waitFor(() => expect(within(dialog).getByLabelText(/^Asset/)).toHaveFocus());
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByTestId('standby-register-dialog')).toBeNull());
    fireEvent.click(screen.getByTestId('standby-register-new'));
    fireEvent.keyDown(await screen.findByTestId('standby-register-dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('standby-register-dialog')).toBeNull());
  });

  it('a role that may not write sees no register, retire or import', async () => {
    stubV2Fetch(reply, CLOCK);
    actAs('master_data_admin');
    renderPage();
    expect(await screen.findByRole('table', { name: 'Standby registrations' })).toBeInTheDocument();
    await screen.findByRole('table', { name: 'Standby log entries' });
    expect(screen.queryByRole('button', { name: /^Retire/ })).toBeNull();
    expect(screen.queryByTestId('standby-import-open')).toBeNull();
    expect(screen.queryByTestId('standby-register-new')).toBeNull();
  });

  it('framed cards with their own empty messages; no date fields on the page (the header window applies)', async () => {
    stubV2Fetch((call) => (call.url.pathname.endsWith('/standby-equipment/metrics') ? jsonResponse(200, []) : call.url.pathname.endsWith('/assets') ? reply(call) : undefined), CLOCK);
    renderPage();
    expect(await screen.findByText('No standby equipment in this window.')).toBeInTheDocument();
    expect(await screen.findByText('No log entries in this window.')).toBeInTheDocument();
    expect(screen.queryByText('No data for these dates')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Standby window' })).toBeNull();
    expect(screen.queryByLabelText('From')).toBeNull();
  });
});
