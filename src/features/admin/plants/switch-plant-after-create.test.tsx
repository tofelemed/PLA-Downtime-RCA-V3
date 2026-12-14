import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const setSelection = vi.fn();
const selection = {
  organization: { id: 'o1', code: 'OWN', name: 'Own organization' },
  tenant: { id: 'tenant-a', code: 'P1', name: 'Own plant', organizationId: 'o1' },
};
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection, loading: false }) }));

const { PlantNewPage, OrganizationNewPage } = await import('./hierarchy-form-page');

const ORG = { id: 'o1', code: 'OWN', name: 'Own organization', description: null, isActive: true, canAddPlants: true, canDelete: false, canEdit: true, rowVersion: 1 };
const CREATED = {
  id: 'tenant-b', code: 'P2', name: 'Plant B', description: null, organizationId: 'o1', organizationName: 'Own organization', timezone: 'Asia/Tehran',
  calendarSystem: 'jalali', digits: 'latin', weekStart: 'saturday', isActive: true, canDelete: true, canEdit: true, rowVersion: 1,
};
const DIRECTORY_KEY = ['v2', 'directory', 'user-1', 'tenants'];

describe('after creating a plant (owner decision 22 Oct 2026)', () => {
  let calls: V2Call[];
  let client: QueryClient;

  const show = (node: JSX.Element, path: string) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/setup/plants/*" element={node} />
            <Route path="/setup/plants" element={<p>Organizations and plants list</p>} />
            <Route path="/setup/plants/organizations/:id/edit" element={<p>Organization page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

  const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  /** Walks the plant step form: identity, location & clock, review, then Create plant. */
  const submitPlant = (code: string) => {
    fireEvent.change(screen.getByLabelText(/^Code/), { target: { value: code } });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Plant B' } });
    next();
    fireEvent.change(screen.getByLabelText(/^Time zone/), { target: { value: 'Asia/Tehran' } });
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Create plant' }));
  };
  const createPlant = async () => {
    show(<PlantNewPage />, '/setup/plants/new?organizationId=o1');
    await waitFor(() => expect(calls.some((call) => call.url.pathname === '/api/v2/organizations')).toBe(true));
    submitPlant('P2');
    return screen.findByTestId('step-result-success');
  };
  const createOrganization = () => {
    show(<OrganizationNewPage />, '/setup/plants/organizations/new');
    fireEvent.change(screen.getByLabelText(/^Code/), { target: { value: 'NEW' } });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'New Co' } });
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Create organization' }));
    return screen.findByTestId('step-result-success');
  };

  beforeEach(() => {
    // the weekend checkboxes (Radix) measure themselves
    vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
    actAs('OrgAdmin');
    setSelection.mockReset();
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    client.setQueryData(DIRECTORY_KEY, [selection.tenant]);
    calls = stubV2Fetch((call) => {
      if (call.method === 'POST' && call.url.pathname === '/api/v2/tenants') return jsonResponse(201, CREATED);
      if (call.method === 'POST' && call.url.pathname === '/api/v2/organizations') return jsonResponse(201, { ...ORG, id: 'o9', name: 'New Co' });
      if (call.url.pathname === '/api/v2/organizations') return jsonResponse(200, listPage([ORG]));
      return undefined;
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('refreshes the plant directory and switches to the new plant on request (the success screen)', async () => {
    const result = await createPlant();
    expect(client.getQueryState(DIRECTORY_KEY)?.isInvalidated).toBe(true);
    expect(result).toHaveTextContent('Plant created');
    expect(within(result).getByText(/Plant B · P2/)).toBeTruthy();
    // the switch is the primary action
    const switchTo = within(result).getByRole('button', { name: 'Switch to Plant B' });
    expect(switchTo).not.toHaveClass('bg-surface-raised');
    fireEvent.click(switchTo);
    expect(setSelection).toHaveBeenCalledWith({
      organization: { id: 'o1', code: 'OWN', name: 'Own organization', canEdit: true },
      tenant: { id: 'tenant-b', code: 'P2', name: 'Plant B', organizationId: 'o1', timezone: 'Asia/Tehran', calendarSystem: 'jalali', digits: 'latin', weekStart: 'saturday', canEdit: true },
    });
    expect(await screen.findByText('Organizations and plants list')).toBeTruthy();
  });

  it('keeps the current plant when the user goes back to the list', async () => {
    const result = await createPlant();
    expect(within(result).getByText(/you stay in Own plant/)).toBeTruthy();
    expect(within(result).getByRole('link', { name: 'View plant' })).toHaveAttribute('href', '/setup/plants/tenant-b/edit');
    fireEvent.click(within(result).getByRole('link', { name: 'Plant setup' }));
    expect(await screen.findByText('Organizations and plants list')).toBeTruthy();
    expect(setSelection).not.toHaveBeenCalled();
  });

  it('a server refusal ends on the failure screen; Back to the form returns to the refused field, the input kept', async () => {
    calls = stubV2Fetch((call) => {
      if (call.method === 'POST' && call.url.pathname === '/api/v2/tenants') return jsonResponse(409, errorBody('CODE_EXISTS', 'A plant with this code already exists'));
      if (call.url.pathname === '/api/v2/organizations') return jsonResponse(200, listPage([ORG]));
      return undefined;
    });
    show(<PlantNewPage />, '/setup/plants/new?organizationId=o1');
    submitPlant('P1');
    const failure = await screen.findByTestId('step-result-error');
    expect(failure).toHaveTextContent('The plant was not created');
    fireEvent.click(within(failure).getByRole('button', { name: 'Back to the form' }));
    expect(await screen.findByText(/This code is already used/)).toBeTruthy();
    expect((screen.getByLabelText(/^Name/) as HTMLInputElement).value).toBe('Plant B');
    expect(screen.getByLabelText(/^Code/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('ends an organization create on the success screen with "Add a plant" next; Add another empties the form', async () => {
    actAs('SuperAdmin');
    const result = await createOrganization();
    expect(client.getQueryState(DIRECTORY_KEY)?.isInvalidated).toBe(true);
    expect(result).toHaveTextContent('Organization created');
    expect(within(result).getByRole('link', { name: 'Add a plant' }).getAttribute('href')).toBe('/setup/plants/new?organizationId=o9');
    expect(within(result).getByRole('link', { name: 'View organization' }).getAttribute('href')).toBe('/setup/plants/organizations/o9/edit');
    fireEvent.click(within(result).getByRole('button', { name: 'Add another' }));
    expect(screen.queryByTestId('step-result-success')).toBeNull();
    expect((screen.getByLabelText(/^Code/) as HTMLInputElement).value).toBe('');
  });

  it('opens the new organization from the success screen', async () => {
    actAs('SuperAdmin');
    const result = await createOrganization();
    fireEvent.click(within(result).getByRole('link', { name: 'View organization' }));
    expect(await screen.findByText('Organization page')).toBeTruthy();
  });
});
