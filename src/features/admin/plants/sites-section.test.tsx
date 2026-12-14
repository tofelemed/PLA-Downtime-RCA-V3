import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { actAs } from '@/test/acting-user';
import { hdpeClockView } from '@/test/plant-clock-view';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { siteCreateOf, validateSite } from './site-form-model';

const selection = { tenant: { id: 'tenant-a', code: 'P1', name: 'Own plant', organizationId: 'o1' } };
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { SitesSection } = await import('./sites-section');

const MAIN = { id: 's-main', name: 'Main site', timezone: 'Asia/Tehran', operationalDayStart: '06:00', isDefault: true, unitCount: 3 };
const NORTH = { id: 's-north', name: 'North yard', timezone: 'Asia/Tehran', operationalDayStart: '06:00', isDefault: false, unitCount: 0 };

describe('sites of the selected plant (Setup UX Phase 1)', () => {
  let calls: V2Call[];
  let refuse: number | null;
  let listed: Array<typeof MAIN | (Omit<typeof MAIN, 'operationalDayStart'> & { operationalDayStart: string | null })>;

  const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><SitesSection /></QueryClientProvider>);
  const commands = () => calls.filter((call) => call.method !== 'GET');

  beforeEach(() => {
    actAs('TenantAdmin');
    refuse = null;
    listed = [MAIN, NORTH];
    calls = stubV2Fetch((call) => {
      if (call.method === 'POST' && call.url.pathname === '/api/v2/sites') {
        return refuse ? jsonResponse(refuse, errorBody('DUPLICATE_SITE_NAME', 'taken')) : jsonResponse(201, { ...NORTH, id: 's-new', name: 'South yard' });
      }
      if (call.method === 'PATCH') return jsonResponse(200, { ...NORTH, name: 'North field' });
      if (call.url.pathname === '/api/v2/sites') return jsonResponse(200, listPage(listed));
      return undefined;
    }, { plantClock: hdpeClockView() });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('lists name, day start, default and unit count of the acting plant only (the zone is the plant one, not repeated)', async () => {
    show();
    const row = await screen.findByRole('row', { name: /Main site/ });
    expect(within(row).getByText('Default')).toBeTruthy();
    expect(within(row).queryByText('Asia/Tehran')).toBeNull();
    expect(within(row).getByText('06:00')).toBeTruthy();
    expect(within(row).getByText('3')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sites of Own plant' })).toBeTruthy();
    expect(calls.filter((call) => call.url.pathname === '/api/v2/sites')[0].headers.get('X-Tenant-Id')).toBe('tenant-a');
  });

  it('shows "Not set" as the day start before the plant has a published calendar (Task 1.5: the calendar owns it)', async () => {
    listed = [{ ...MAIN, operationalDayStart: null }];
    show();
    const row = await screen.findByRole('row', { name: /Main site/ });
    expect(within(row).getByText('Not set')).toBeTruthy();
  });

  it('adds a site with exactly the entered fields; the plant zone is shown, never sent', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add site' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add site to Own plant' });
    expect(await within(dialog).findByRole('group', { name: 'Time zone' })).toHaveTextContent('Asia/Tehran');
    expect(within(dialog).queryByRole('textbox', { name: /Time zone/ })).toBeNull();
    expect(within(dialog).queryByLabelText(/^Day start/)).toBeNull();
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: ' South yard ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add site' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(commands()).toHaveLength(1);
    expect(commands()[0]).toMatchObject({ method: 'POST', body: { name: 'South yard' } });
    expect(commands()[0].body).not.toHaveProperty('timezone');
    expect(commands()[0].body).not.toHaveProperty('operationalDayStart');
  });

  it('marks a duplicate name on the field and keeps the dialog open', async () => {
    refuse = 409;
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add site' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Main site' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add site' }));
    expect(await within(dialog).findByText('A site with this name already exists in this plant.')).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('renames a site with its name only', async () => {
    show();
    fireEvent.click(await screen.findByRole('row', { name: /Rename site North yard/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Rename North yard' });
    expect(within(dialog).queryByLabelText(/^Time zone/)).toBeNull();
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'North field' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Rename site' }));
    await waitFor(() => expect(commands()).toHaveLength(1));
    expect(commands()[0]).toMatchObject({ method: 'PATCH', body: { name: 'North field' } });
    expect(commands()[0].url.pathname).toBe('/api/v2/sites/s-north');
  });

  it('is read-only for roles that cannot manage sites', async () => {
    actAs('viewer');
    show();
    const row = await screen.findByRole('row', { name: /North yard/ });
    expect(screen.queryByRole('button', { name: 'Add site' })).toBeNull();
    expect(row).not.toHaveAttribute('tabindex');
    expect(screen.queryByRole('row', { name: /Rename site/ })).toBeNull();
  });
});

describe('site form model', () => {
  it('requires a name and sends only the name: never a time zone or a day start (Tasks 1.4, 1.5)', () => {
    expect(validateSite({ name: ' ' })).toEqual({ name: 'Enter a name.' });
    expect(validateSite({ name: 'A' })).toEqual({});
    expect(siteCreateOf({ name: ' A ' })).toEqual({ name: 'A' });
  });
});
