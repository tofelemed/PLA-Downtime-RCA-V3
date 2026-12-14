import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

const toast = vi.fn();
const selection = {
  organization: { id: 'o1', code: 'OWN', name: 'Own organization' },
  tenant: { id: 'tenant-a', code: 'P1', name: 'Own plant', organizationId: 'o1' },
};
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { UnitDetailPage } = await import('../units/unit-detail-page');
const { CauseDialog } = await import('../rca/cause-dialog');

const UNIT = {
  id: 'u1', code: 'EXT-1', name: 'Extruder 1', siteId: null, siteName: null, description: null,
  retiredAt: null, rowVersion: 2, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
};
const CODE_TAKEN = { ...errorBody('MASTER_DATA_CODE_EXISTS', 'code exists'), fieldErrors: [{ field: 'code', message: 'code exists' }] };

let postReply = () => jsonResponse(201, { ...UNIT, id: 'u9', code: 'EXT-9', name: 'Extruder 9', rowVersion: 1 });

function stubServer() {
  return stubV2Fetch((call) => {
    const path = call.url.pathname;
    if (call.method === 'POST' && path === '/api/v2/units') return postReply();
    if (call.method === 'POST' && path === '/api/v2/rca-causes') return jsonResponse(201, { id: 'c1', code: 'C1', name: 'Wear', category: 'Equipment', rowVersion: 1 });
    if (call.method === 'PATCH' && path === '/api/v2/units/u1') return jsonResponse(200, { ...UNIT, description: 'Edited', rowVersion: 3 });
    if (path === '/api/v2/units/u1') return jsonResponse(200, UNIT);
    if (path === '/api/v2/organizations' || path === '/api/v2/tenants' || path === '/api/v2/sites') return jsonResponse(200, listPage([]));
    return undefined;
  });
}

const show = (path: string, route = '/master-data/units/new') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={<UnitDetailPage />} />
          <Route path="*" element={<p>Elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const createUnit = () => {
  show('/master-data/units/new');
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Extruder 9' } });
  fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'EXT-9' } });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create unit' }));
};

// owner 14 Dec 2026: a unit is created on a step form (its success / failure screens); an edit keeps the toast
describe('useRecordEditor save feedback (DECISIONS 2026-10-22)', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    // the unit form's "Counts in plant total" switch measures itself (Radix, 5.7b); jsdom has no ResizeObserver
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    toast.mockReset();
    postReply = () => jsonResponse(201, { ...UNIT, id: 'u9', code: 'EXT-9', name: 'Extruder 9', rowVersion: 1 });
    stubServer();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('ends a create on the success screen: View, Next, Add another, Back to list', async () => {
    createUnit();
    const result = await screen.findByTestId('step-result-success');
    expect(within(result).getByText('Unit created')).toBeTruthy();
    expect(within(result).getByText('Extruder 9 (EXT-9)')).toBeTruthy();
    expect(within(result).getByRole('link', { name: 'View unit' }).getAttribute('href')).toBe('/master-data/units/u9');
    expect(within(result).getByRole('link', { name: 'Back to Production units' }).getAttribute('href')).toBe('/master-data/units');
    expect(within(result).getByRole('link', { name: 'Next: Assets' }).getAttribute('href')).toBe('/master-data/assets');
    expect(toast).not.toHaveBeenCalled();
  });

  it('"Add another" empties the form and stays on the create page, on its first step', async () => {
    createUnit();
    const result = await screen.findByTestId('step-result-success');
    fireEvent.click(within(result).getByRole('button', { name: 'Add another' }));
    expect(screen.queryByTestId('step-result-success')).toBeNull();
    expect((screen.getByLabelText(/^Name/) as HTMLInputElement).value).toBe('');
    expect(screen.getByRole('heading', { level: 1, name: 'New unit' })).toBeTruthy();
  });

  it('shows a refusal on the failure screen; back on the form the field is marked and the input kept', async () => {
    postReply = () => jsonResponse(409, CODE_TAKEN);
    createUnit();
    expect(await screen.findByTestId('step-result-error')).toBeTruthy();
    fireEvent.click(screen.getByTestId('create-refused-back'));
    await waitFor(() => expect(screen.getAllByText(/This code is already used/).length).toBeGreaterThan(0));
    expect((screen.getByLabelText(/^Name/) as HTMLInputElement).value).toBe('Extruder 9');
    expect(toast).not.toHaveBeenCalled();
  });

  it('ends an edit in a toast and the facts again', async () => {
    show('/master-data/units/u1', '/master-data/units/:unitId');
    fireEvent.click(await screen.findByTestId('unit-edit'));
    const description = await screen.findByLabelText(/^Description/);
    fireEvent.change(description, { target: { value: 'Edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ title: 'Unit updated successfully' }));
    expect(await screen.findByTestId('unit-facts')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
  });

  it('keeps a toast and closes for dialogs without a page of their own (RCA cause)', async () => {
    const onClose = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <CauseDialog cause={null} parent={null} onClose={onClose} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByLabelText(/^Code/), { target: { value: 'C1' } });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Wear' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast).toHaveBeenCalledWith({ title: 'Cause created successfully' });
  });
});
