import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';

const selection = { tenant: { id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', organizationId: 'o1', timezone: 'Asia/Tehran' } };
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { OrganizationNewPage, PlantEditPage, PlantNewPage } = await import('./hierarchy-form-page');

const ORG = { id: 'o1', code: 'MPC-TRAIN', name: 'Marun', description: null, isActive: true, canAddPlants: true, canDelete: false, canEdit: true, rowVersion: 3 };
const LOCK = 'The time zone can no longer change: this plant already has production events, whose local dates and shifts were worked out in the current time zone.';
const PLANT = {
  id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', description: null, organizationId: 'o1', organizationName: 'Marun', timezone: 'Asia/Tehran',
  calendarSystem: 'gregorian', digits: 'latin', weekStart: 'saturday', isActive: true, canDelete: false, canEdit: true, rowVersion: 7, timezoneEditable: false, timezoneLockedReason: LOCK,
};

let calls: V2Call[];
function show(path: string, route: string, node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <UnsavedChangesDialogHost />
        <Routes>
          <Route path={route} element={node} />
          <Route path="/setup/plants" element={<p>Organizations and plants list</p>} />
          <Route path="/setup/hierarchy" element={<p>Plant hierarchy page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const details = () => screen.getByRole('region', { name: 'Details' });

beforeEach(() => {
  // the weekend checkboxes (Radix) measure themselves
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
  actAs('SuperAdmin');
  calls = stubV2Fetch((call) => {
    if (call.method === 'POST' && call.url.pathname === '/api/v2/tenants') return jsonResponse(201, { ...PLANT, id: 'tenant-new', code: 'NEW', name: 'New plant' });
    if (call.url.pathname === '/api/v2/organizations') return jsonResponse(200, listPage([ORG]));
    if (call.url.pathname === '/api/v2/tenants/tenant-a') return jsonResponse(200, PLANT);
    return undefined;
  });
});
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });

describe('page 44 forms', () => {
  it('add plant: eyebrow and title, no breadcrumb or back button, one Details card with help and two titled parts', async () => {
    show('/setup/plants/new?organizationId=o1', '/setup/plants/new', <PlantNewPage />);
    const heading = await screen.findByRole('heading', { level: 1, name: 'Add plant' });
    expect(heading.previousElementSibling).toHaveTextContent('Configuration');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('link', { name: /Back to/ })).toBeNull();
    expect(within(details()).getByRole('button', { name: 'About this card: Details' })).toBeInTheDocument();
    const plantPart = within(details()).getByRole('group', { name: 'Plant' });
    for (const label of [/^Organization/, /^Code/, /^Name/, /^Time zone/, /^Description/]) expect(within(plantPart).getByLabelText(label)).toBeInTheDocument();
    const week = within(details()).getByRole('group', { name: 'Reporting week' });
    // Task 1.6 (A26): chosen at creation, the HDPE week pre-set; no "Automatic" any more
    expect(within(week).getByRole('combobox', { name: /First day of the week/ })).toHaveTextContent('Saturday');
    expect(within(week).queryByText('Automatic')).toBeNull();
    const weekend = within(week).getByRole('group', { name: /Weekend days/ });
    expect(within(weekend).getAllByRole('checkbox')).toHaveLength(7);
    expect(within(weekend).getAllByRole('checkbox', { checked: true })).toHaveLength(2);
    expect(within(weekend).getByRole('checkbox', { name: 'Thursday' })).toBeChecked();
    expect(within(weekend).getByRole('checkbox', { name: 'Friday' })).toBeChecked();
    expect(within(weekend).getByRole('checkbox', { name: 'Saturday' })).not.toBeChecked();
    // S4 (owner 10 Dec 2026): calendar type and digits are chosen at creation, Gregorian and Latin pre-set
    const calendar = within(details()).getByRole('group', { name: 'Calendar and digits' });
    expect(within(calendar).getByRole('combobox', { name: /^Calendar/ })).toHaveTextContent('Gregorian');
    expect(within(calendar).getByRole('combobox', { name: /^Digits/ })).toHaveTextContent('Latin digits');
  });

  it('add plant: the POST body always carries the week start, the weekend days, the calendar and the digits', async () => {
    show('/setup/plants/new?organizationId=o1', '/setup/plants/new', <PlantNewPage />);
    await screen.findByRole('heading', { level: 1, name: 'Add plant' });
    await waitFor(() => expect(calls.some((call) => call.url.pathname === '/api/v2/organizations')).toBe(true));
    fireEvent.change(screen.getByLabelText(/^Code/), { target: { value: 'NEW' } });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'New plant' } });
    fireEvent.change(screen.getByLabelText(/^Time zone/), { target: { value: 'Asia/Tehran' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create plant' }));
    await waitFor(() => expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1));
    const body = calls.find((call) => call.method === 'POST')?.body;
    expect(body).toEqual({ code: 'NEW', name: 'New plant', organizationId: 'o1', timezone: 'Asia/Tehran', weekStart: 'saturday', weekendDays: [4, 5], calendarSystem: 'gregorian', digits: 'latin' });
  });

  it('add plant: ticking all seven weekend days is refused, leaving a working day', async () => {
    show('/setup/plants/new?organizationId=o1', '/setup/plants/new', <PlantNewPage />);
    await screen.findByRole('heading', { level: 1, name: 'Add plant' });
    const weekend = within(details()).getByRole('group', { name: /Weekend days/ });
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Saturday', 'Sunday']) fireEvent.click(within(weekend).getByRole('checkbox', { name: day }));
    expect(await within(details()).findByText('Leave at least one working day')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create plant' }));
    await waitFor(() => expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0));
  });

  it('add organization: one untitled part with Code, Name and Description', async () => {
    show('/setup/plants/organizations/new', '/setup/plants/organizations/new', <OrganizationNewPage />);
    await screen.findByRole('heading', { level: 1, name: 'Add organization' });
    expect(within(details()).queryAllByRole('group').filter((group) => group.tagName === 'FIELDSET')).toHaveLength(0);
    for (const label of [/^Code/, /^Name/, /^Description/]) expect(within(details()).getByLabelText(label)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create organization' })).toBeInTheDocument();
  });

  it('unsaved guard: with a name typed, Cancel asks first; with nothing typed it leaves at once', async () => {
    const first = show('/setup/plants/organizations/new', '/setup/plants/organizations/new', <OrganizationNewPage />);
    await screen.findByRole('heading', { level: 1, name: 'Add organization' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Organizations and plants list')).toBeInTheDocument();
    first.unmount();
    show('/setup/plants/organizations/new', '/setup/plants/organizations/new', <OrganizationNewPage />);
    await screen.findByRole('heading', { level: 1, name: 'Add organization' });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Polymers Co' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(screen.queryByText('Organizations and plants list')).toBeNull();
  });

  it('edit plant: the title with its kind badge, the code as monospace text with its hint, the locked time zone and its reason', async () => {
    show('/setup/plants/tenant-a/edit?from=hierarchy', '/setup/plants/:plantId/edit', <PlantEditPage />);
    const heading = await screen.findByRole('heading', { level: 1, name: 'Edit HDPE plant' });
    expect(heading.parentElement).toHaveTextContent('Plant');
    expect(screen.getByText('Configuration')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('link', { name: /Back to/ })).toBeNull();
    const code = within(details()).getByRole('group', { name: 'Code' });
    expect(within(code).getByText('HDPE-TRAIN')).toHaveClass('font-mono');
    expect(within(code).queryByRole('textbox')).toBeNull();
    expect(within(details()).getByText('Codes can’t change after creation (referenced by history and integrations).')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Time zone/)).toBeDisabled();
    expect(screen.getByText(LOCK)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Plant hierarchy page')).toBeInTheDocument();
  });
});
