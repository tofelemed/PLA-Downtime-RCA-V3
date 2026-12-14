import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { StandbyImportPage } = await import('./standby-import-page');

const refused = () =>
  jsonResponse(422, errorBody('STANDBY_IMPORT_INVALID', 'The import has 1 invalid row(s)', { errors: [{ line: 1, message: 'assetId / assetCode must name an asset of this plant' }] }));

function renderPage(reply: (call: V2Call) => Response | undefined) {
  const calls = stubV2Fetch(reply);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/master-data/standby-equipment/import']}><StandbyImportPage /></MemoryRouter>
    </QueryClientProvider>,
  );
  return calls;
}

const box = () => screen.getByLabelText('Or paste the rows') as HTMLTextAreaElement;
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
const ROWS = 'assetCode,kind,startedAt,outcome\nP-9,demand,2026-10-01T08:00:00Z,success';

/** File → Check (the local shaping check, nothing sent) → Confirm → Import. */
async function importRows(rows: string) {
  fireEvent.change(box(), { target: { value: rows } });
  next();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
  next();
  fireEvent.click(screen.getByRole('button', { name: 'Import' }));
}

// owner 14 Dec 2026: "Production rules › Import standby log" on the shared CSV import steps
describe('Standby log import page (steps)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('the check step lists the rows to fix here and sends nothing; Next stays closed', async () => {
    actAs('operator');
    const calls = renderPage(() => undefined);
    fireEvent.change(box(), { target: { value: 'assetCode,kind,startedAt,outcome\nP-9,demand,2026-10-01 08:00,success' } });
    next();
    const check = await screen.findByTestId('csv-check-step');
    expect(await within(check).findByText(/startedAt must be an ISO 8601 time/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('a refused import is the failure step with the server row problems; Back to the file keeps the rows', async () => {
    actAs('operator');
    const calls = renderPage((call) => (call.url.pathname.endsWith('/standby-records/import') ? refused() : undefined));
    await importRows(ROWS);
    const result = await screen.findByTestId('step-result-error');
    expect(within(result).getByRole('list', { name: 'Row problems' }).textContent).toContain('Row 1: assetId / assetCode must name an asset');
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ records: [{ assetCode: 'P-9', kind: 'demand', startedAt: '2026-10-01T08:00:00Z', endedAt: null, outcome: 'success' }] });
    fireEvent.click(within(result).getByRole('button', { name: 'Back to the file' }));
    expect(box().value).toBe(ROWS);
  });

  it('a stored log import ends in the success step with its counts and the list', async () => {
    renderPage((call) => (call.url.pathname.endsWith('/standby-records/import') ? jsonResponse(201, { total: 3, created: 2, updated: 1 }) : undefined));
    await importRows(ROWS);
    const result = await screen.findByTestId('step-result-success');
    expect(within(result).getByText('Standby log imported')).toBeInTheDocument();
    expect(within(result).getByText('Imported 3 entries: 2 new, 1 replaced (same externalRef).')).toBeInTheDocument();
    expect(within(result).getByRole('link', { name: 'Standby equipment' })).toHaveAttribute('href', '/master-data/standby-equipment');
  });

  it('"Production rules › Import standby log", the parent clickable; the steps; the expected columns with their rule', () => {
    renderPage(() => undefined);
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('heading', { level: 1 })).toHaveTextContent('Import standby log');
    expect(within(banner).getByTestId('page-parent')).toHaveAttribute('href', '/master-data/standby-equipment');
    expect(within(banner).getByTestId('page-parent')).toHaveTextContent('Production rules');
    expect(screen.getByTestId('step-indicator')).toHaveTextContent(/File.*Check.*Confirm/);
    expect(screen.getByText('assetCode,kind,startedAt,endedAt,outcome,externalRef,notes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Expected columns' }));
    expect(within(screen.getByRole('dialog')).getByText(/replaces that entry/)).toBeInTheDocument();
  });

  it('a role that may not write the log gets no import form', () => {
    actAs('master_data_admin');
    renderPage(() => undefined);
    expect(screen.queryByLabelText('Or paste the rows')).toBeNull();
    expect(screen.getByText('Your role does not record the standby log.')).toBeInTheDocument();
  });
});
