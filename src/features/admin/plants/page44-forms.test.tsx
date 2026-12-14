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
          <Route path="/setup/plant-settings" element={<p>Plant settings page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const form = () => screen.getByTestId('hierarchy-form');
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
const fillIdentity = (code: string, name: string) => {
  fireEvent.change(screen.getByLabelText(/^Code/), { target: { value: code } });
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: name } });
};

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

describe('page 44 forms (owner 14 Dec 2026: step forms)', () => {
  it('new plant: "Plant setup › New plant" with the parent clickable; identity, then location & clock with the HDPE week, no "?" and no hints', async () => {
    show('/setup/plants/new?organizationId=o1', '/setup/plants/new', <PlantNewPage />);
    const heading = await screen.findByRole('heading', { level: 1, name: 'New plant' });
    expect(heading.parentElement).toHaveTextContent('Plant setup›New plant');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/setup/plants');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(within(screen.getByTestId('step-indicator')).getAllByRole('button').map((step) => step.textContent)).toEqual(['1Identity', '2Location & clock', '3Review']);
    for (const label of [/^Organization/, /^Code/, /^Name/, /^Description/]) expect(within(form()).getByLabelText(label)).toBeInTheDocument();
    expect(within(form()).queryByLabelText(/^Time zone/)).toBeNull();
    expect(screen.queryByText('Short and unique, e.g. HDPE-1.')).toBeNull();
    fillIdentity('NEW', 'New plant');
    next();
    expect(within(form()).getByLabelText(/^Time zone/)).toBeInTheDocument();
    // Task 1.6 (A26): chosen at creation, the HDPE week pre-set, never derived from the time zone
    expect(within(form()).getByRole('combobox', { name: /First day of the week/ })).toHaveTextContent('Saturday');
    const weekend = within(form()).getByRole('group', { name: /Weekend days/ });
    expect(within(weekend).getAllByRole('checkbox')).toHaveLength(7);
    expect(within(weekend).getAllByRole('checkbox', { checked: true })).toHaveLength(2);
    expect(within(weekend).getByRole('checkbox', { name: 'Thursday' })).toBeChecked();
    expect(within(weekend).getByRole('checkbox', { name: 'Friday' })).toBeChecked();
    // S4 (owner 10 Dec 2026): calendar type and digits are chosen at creation, Gregorian and Latin pre-set
    expect(within(form()).getByRole('combobox', { name: /^Calendar/ })).toHaveTextContent('Gregorian');
    expect(within(form()).getByRole('combobox', { name: /^Digits/ })).toHaveTextContent('Latin digits');
    expect(screen.queryByText(/Weekly trends and reports group the days/)).toBeNull();
  });

  it('new plant: Next stays closed until the step passes; the POST body always carries the week start, the weekend days, the calendar and the digits', async () => {
    show('/setup/plants/new?organizationId=o1', '/setup/plants/new', <PlantNewPage />);
    await screen.findByRole('heading', { level: 1, name: 'New plant' });
    await waitFor(() => expect(calls.some((call) => call.url.pathname === '/api/v2/organizations')).toBe(true));
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fillIdentity('NEW', 'New plant');
    next();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Time zone/), { target: { value: 'Asia/Tehran' } });
    next();
    const review = screen.getByTestId('hierarchy-review');
    for (const fact of ['Code:NEW', 'Name:New plant', 'Organization:Marun', 'Time zone:Asia/Tehran', 'Week starts:Saturday', 'Weekend:Thursday, Friday']) expect(review).toHaveTextContent(fact);
    fireEvent.click(screen.getByRole('button', { name: 'Create plant' }));
    await waitFor(() => expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1));
    const body = calls.find((call) => call.method === 'POST')?.body;
    expect(body).toEqual({ code: 'NEW', name: 'New plant', organizationId: 'o1', timezone: 'Asia/Tehran', weekStart: 'saturday', weekendDays: [4, 5], calendarSystem: 'gregorian', digits: 'latin' });
    expect(await screen.findByTestId('step-result-success')).toHaveTextContent('Plant created');
  });

  it('new plant: ticking all seven weekend days is refused, leaving a working day; Next stays closed', async () => {
    show('/setup/plants/new?organizationId=o1', '/setup/plants/new', <PlantNewPage />);
    await screen.findByRole('heading', { level: 1, name: 'New plant' });
    fillIdentity('NEW', 'New plant');
    next();
    fireEvent.change(screen.getByLabelText(/^Time zone/), { target: { value: 'Asia/Tehran' } });
    const weekend = within(form()).getByRole('group', { name: /Weekend days/ });
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Saturday', 'Sunday']) fireEvent.click(within(weekend).getByRole('checkbox', { name: day }));
    expect(await within(weekend).findByRole('alert')).toHaveTextContent('Leave at least one working day');
    const closed = screen.getByRole('button', { name: 'Next' });
    expect(closed).toBeDisabled();
    expect(document.getElementById(closed.getAttribute('aria-describedby')!)).toHaveTextContent('Leave at least one working day');
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0);
  });

  it('new organization: identity (Code, Name, Description) then the review with "Create organization"', async () => {
    show('/setup/plants/organizations/new', '/setup/plants/organizations/new', <OrganizationNewPage />);
    await screen.findByRole('heading', { level: 1, name: 'New organization' });
    for (const label of [/^Code/, /^Name/, /^Description/]) expect(within(form()).getByLabelText(label)).toBeInTheDocument();
    fillIdentity('NEW', 'Polymers Co');
    next();
    expect(screen.getByTestId('hierarchy-review')).toHaveTextContent('Name:Polymers Co');
    expect(screen.getByRole('button', { name: 'Create organization' })).toBeInTheDocument();
  });

  it('unsaved guard: with a name typed, Cancel asks first; with nothing typed it leaves at once', async () => {
    const first = show('/setup/plants/organizations/new', '/setup/plants/organizations/new', <OrganizationNewPage />);
    await screen.findByRole('heading', { level: 1, name: 'New organization' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Organizations and plants list')).toBeInTheDocument();
    first.unmount();
    show('/setup/plants/organizations/new', '/setup/plants/organizations/new', <OrganizationNewPage />);
    await screen.findByRole('heading', { level: 1, name: 'New organization' });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Polymers Co' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(screen.queryByText('Organizations and plants list')).toBeNull();
  });

  it('edit plant: the parent link, the kind badge, the code as monospace text (why on hover), the locked time zone with its reason as the card\'s "!"', async () => {
    show('/setup/plants/tenant-a/edit?from=hierarchy', '/setup/plants/:plantId/edit', <PlantEditPage />);
    const heading = await screen.findByRole('heading', { level: 1, name: 'Edit HDPE plant' });
    expect(heading.parentElement).toHaveTextContent('Plant');
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Plant hierarchy');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    const code = screen.getByRole('group', { name: 'Code' });
    expect(within(code).getByText('HDPE-TRAIN')).toHaveClass('font-mono');
    expect(within(code).queryByRole('textbox')).toBeNull();
    expect(code.closest('[title]')).toHaveAttribute('title', 'Codes can’t change after creation (referenced by history and integrations).');
    expect(screen.getByLabelText(/^Time zone/)).toBeDisabled();
    expect(screen.getByTestId('hierarchy-edit-notice')).toHaveAccessibleName(LOCK);
    expect(screen.queryByText(LOCK)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Plant hierarchy page')).toBeInTheDocument();
  });

  it('edit plant opened from Plant settings: the parent link and Cancel return there', async () => {
    show('/setup/plants/tenant-a/edit?from=settings', '/setup/plants/:plantId/edit', <PlantEditPage />);
    await screen.findByRole('heading', { level: 1, name: 'Edit HDPE plant' });
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Plant settings');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Plant settings page')).toBeInTheDocument();
  });
});
