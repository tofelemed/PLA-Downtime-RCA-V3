import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { WorkOrderImportPage } = await import('./work-order-import-page');

const refused = () =>
  jsonResponse(422, errorBody('WORK_ORDER_IMPORT_INVALID', 'Some rows are not valid', { errors: [{ line: 2, message: 'no active asset with the code PEL-01 in your units' }] }));

function renderPage(reply: (call: V2Call) => Response | undefined) {
  const calls = stubV2Fetch(reply);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/master-data/work-orders/import']}><WorkOrderImportPage /></MemoryRouter>
    </QueryClientProvider>,
  );
  return calls;
}

const box = () => screen.getByLabelText('Or paste the rows') as HTMLTextAreaElement;
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
const ROWS = 'workOrderId,operationId,kind,startedAt,assetCode\nWO-1,0010,repair,2026-10-29T10:35:00Z,EXT2-GP';
const IMPORT = '/work-order-operations/import';

/** File → Check (the local shaping check, nothing sent) → Confirm → Import. */
async function importRows(rows: string) {
  fireEvent.change(box(), { target: { value: rows } });
  next();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
  next();
  fireEvent.click(screen.getByRole('button', { name: 'Import' }));
}

// owner 15 Dec 2026: "Work-order operations › Import operations" on the shared CSV import steps; same import call
describe('Work-order operations import page (steps)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('"Work-order operations › Import operations", the parent clickable; the steps; the expected columns with the matching rule', () => {
    actAs('reliability_engineer');
    renderPage(() => undefined);
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('heading', { level: 1 })).toHaveTextContent('Import operations');
    expect(within(banner).getByTestId('page-parent')).toHaveAttribute('href', '/master-data/work-orders');
    expect(within(banner).getByTestId('page-parent')).toHaveTextContent('Work-order operations');
    expect(screen.getByTestId('step-indicator')).toHaveTextContent(/File.*Check.*Confirm/);
    expect(screen.getByText('workOrderId,operationId,kind,startedAt,endedAt,waitingSeconds,waitingReason,assetCode,eventId,description,source')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Expected columns' }));
    const help = screen.getByRole('dialog');
    expect(help).toHaveTextContent('A row replaces the stored operation with the same work-order and operation numbers, or adds it');
    expect(help).toHaveTextContent('never the work order’s creation or closure');
    expect(help.textContent).not.toMatch(/upsert|server|MQTT|gateway/i);
  });

  it('the check step lists the rows to fix here and sends nothing; Next stays closed', async () => {
    actAs('reliability_engineer');
    const calls = renderPage(() => undefined);
    fireEvent.change(box(), { target: { value: 'workOrderId,operationId,kind,startedAt,assetCode\nWO-1,0010,repair,2026-10-29 10:35,EXT2-GP' } });
    next();
    const check = await screen.findByTestId('csv-check-step');
    expect(await within(check).findByText(/startedAt/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('a stored import ends in the success step with its counts, after the confirm step names the recalculation', async () => {
    actAs('reliability_engineer');
    const calls = renderPage((call) => (call.url.pathname.endsWith(IMPORT) ? jsonResponse(200, { total: 1, created: 1, updated: 0, linked: 1 }) : undefined));
    fireEvent.change(box(), { target: { value: ROWS } });
    next();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
    next();
    expect(screen.getByTestId('csv-confirm-step')).toHaveTextContent('The periods of the linked stops are recalculated.');
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    const result = await screen.findByTestId('step-result-success');
    expect(within(result).getByText('Operations imported')).toBeInTheDocument();
    expect(within(result).getByText('Imported 1 operation: 1 new, 0 updated, 1 linked to a stop.')).toBeInTheDocument();
    expect(within(result).getByRole('link', { name: 'Work-order operations' })).toHaveAttribute('href', '/master-data/work-orders');
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ operations: [{ workOrderId: 'WO-1', operationId: '0010', kind: 'repair', startedAt: '2026-10-29T10:35:00Z', endedAt: null, assetCode: 'EXT2-GP' }] });
  });

  it('a refused import is the failure step with the server row problems; Back to the file keeps the rows', async () => {
    actAs('manager_approver');
    renderPage((call) => (call.url.pathname.endsWith(IMPORT) ? refused() : undefined));
    await importRows(ROWS);
    const result = await screen.findByTestId('step-result-error');
    expect(result).toHaveTextContent('The rows were refused; nothing was stored');
    expect(within(result).getByRole('list', { name: 'Row problems' }).textContent).toContain('Row 2: no active asset with the code PEL-01 in your units');
    fireEvent.click(within(result).getByRole('button', { name: 'Back to the file' }));
    expect(box().value).toBe(ROWS);
  });

  it('a master-data administrator (reads the list, does not import) gets no import form', () => {
    actAs('master_data_admin');
    renderPage(() => undefined);
    expect(screen.queryByLabelText('Or paste the rows')).toBeNull();
    expect(screen.getByText('Your role does not import work-order operations.')).toBeInTheDocument();
  });

  it('a role outside the list gets the refusal with the eyebrow "Reliability"', () => {
    actAs('operator');
    renderPage(() => undefined);
    expect(screen.getByText('Your roles in this plant do not include Import operations.')).toBeInTheDocument();
    expect(screen.getByText('Reliability')).toBeInTheDocument();
  });
});
