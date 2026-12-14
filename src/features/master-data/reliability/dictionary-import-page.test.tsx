import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { DictionaryImportPage } = await import('./dictionary-import-page');

const CSV = 'kind,equipmentClass,code,name,description,category,assetTypes,isPending\nequipment_class,,PU,Pumps,,,Pump,';
const RESULT = { dryRun: false, total: 3, created: 2, superseded: 1, unchanged: 0 };

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/master-data/failure-dictionary/import']}>
        <DictionaryImportPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const csvBox = () => screen.getByLabelText('Or paste the rows') as HTMLTextAreaElement;

const isDryRun = (call: V2Call) => call.body?.dryRun === true;
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));

// owner 14 Dec 2026: "Codes & failures › Import failure dictionary" as a step form, file → check → confirm → result
describe('failure dictionary import page (steps)', () => {
  let reply: (call: V2Call) => Response | undefined;
  let calls: V2Call[];
  beforeEach(() => {
    actAs('SuperAdmin');
    toast.mockReset();
    reply = () => undefined;
    calls = stubV2Fetch((call) => (call.url.pathname.endsWith('/failure-dictionary/import') ? reply(call) : undefined));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is titled under Codes & failures with the parent leading back; the steps, the expected columns and a template', () => {
    show();
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('heading', { level: 1 })).toHaveTextContent('Import failure dictionary');
    expect(within(banner).getByTestId('page-parent')).toHaveAttribute('href', '/master-data/failure-dictionary');
    expect(screen.queryByRole('navigation', { name: 'Pages of this setup area' })).toBeNull();
    expect(screen.getByTestId('step-indicator')).toHaveTextContent(/File.*Check.*Confirm/);
    expect(screen.getByText('kind,equipmentClass,code,name,description,category,assetTypes,isPending')).toBeInTheDocument();
    expect(screen.getByTestId('dictionary-template')).toBeInTheDocument();
  });

  it('Next on the file step is the server dry run: the counts on the check step, nothing stored, the text kept', async () => {
    reply = () => jsonResponse(200, { ...RESULT, dryRun: true });
    show();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.change(csvBox(), { target: { value: CSV } });
    next();
    expect((await within(await screen.findByTestId('csv-check-step')).findByRole('status')).textContent).toContain('3 rows');
    expect(calls.filter((c) => c.method === 'POST').map((c) => c.body)).toEqual([{ csv: CSV, dryRun: true }]);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(csvBox().value).toBe(CSV);
  });

  it('a stored import ends in the success step with the counts and the list; no toast', async () => {
    reply = (call) => jsonResponse(200, isDryRun(call) ? { ...RESULT, dryRun: true } : RESULT);
    show();
    fireEvent.change(csvBox(), { target: { value: CSV } });
    next();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    const result = await screen.findByTestId('step-result-success');
    expect(within(result).getByText('Failure dictionary imported')).toBeInTheDocument();
    expect(within(result).getByText(/3 rows: 2 new, 1 changed \(new version\), 0 unchanged/)).toBeInTheDocument();
    expect(within(result).getByRole('link', { name: 'Failure dictionary' }).getAttribute('href')).toBe('/master-data/failure-dictionary');
    expect(calls.filter((c) => c.method === 'POST' && !isDryRun(c))).toHaveLength(1);
    expect(toast).not.toHaveBeenCalled();
  });

  it('a refused import is the failure step with the line problems; Back to the file keeps the text', async () => {
    reply = (call) =>
      isDryRun(call)
        ? jsonResponse(200, { ...RESULT, dryRun: true })
        : jsonResponse(422, errorBody('DICTIONARY_IMPORT_INVALID', 'invalid', { errors: [{ line: 2, message: 'code and name are required' }] }));
    show();
    fireEvent.change(csvBox(), { target: { value: CSV } });
    next();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    const result = await screen.findByTestId('step-result-error');
    expect(result.textContent).toContain('The rows were refused; nothing was stored');
    expect(within(result).getByRole('list', { name: 'Row problems' }).textContent).toContain('Line 2: code and name are required');
    fireEvent.click(within(result).getByRole('button', { name: 'Back to the file' }));
    expect(csvBox().value).toBe(CSV);
  });

  it('a role that reads but does not write the dictionary gets no import form, with the writers named (Ask 50.1)', () => {
    actAs('reliability_engineer');
    show();
    expect(screen.queryByLabelText('Or paste the rows')).toBeNull();
    expect(screen.getByText('Master-data administrators and manager approvers import the failure dictionary.')).toBeInTheDocument();
  });

  it('a manager approver imports (Ask 50.1)', () => {
    actAs('manager_approver');
    show();
    expect(screen.getByLabelText('Or paste the rows')).toBeInTheDocument();
  });
});
