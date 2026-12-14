import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch } from '@/test/v2-fetch';
import { AdministrationRedirect } from './shared/administration-redirect';
import { AdminPage } from './admin-page';
import { SettingsPage } from '@/features/settings/settings-page';
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
function Location() { const location = useLocation(); return <output data-testid="location">{location.pathname}{location.search}{location.hash}</output>; }
function show(path: string) {
  stubV2Fetch((call) => {
    if (call.url.pathname === '/api/v2/policy-versions/current') return jsonResponse(200, { inForce: null, drafts: [] }); // the P6 plant rule cards
    return call.url.pathname === '/api/v2/tenants/tenant-a' ? jsonResponse(200, { id: 'tenant-a', name: 'Plant A', calendarSystem: 'gregorian', digits: 'latin', weekStart: 'saturday', weekendDays: [4, 5], timezone: 'Asia/Dubai' }) : undefined;
  });
  // the weekend checkboxes (Radix, Task 1.6) measure themselves
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[path]}><Location /><Routes>
    <Route path="/master-data/setup" element={<AdministrationRedirect kind="setup" />} />
    <Route path="/equipment-setup" element={<p>Equipment setup guide</p>} />
    <Route path="/settings" element={<AdministrationRedirect kind="settings" />} />
    <Route path="/codes-admin/*" element={<AdministrationRedirect kind="codes" />} />
    <Route path="/master-data/codes-rules/*" element={<p>Canonical code page</p>} />
    <Route path="/admin" element={<AdminPage />} />
    <Route path="/setup/plant-settings" element={<SettingsPage />} />
    <Route path="/admin/organizations/*" element={<AdministrationRedirect kind="plants" />} />
    <Route path="/admin/plants/*" element={<AdministrationRedirect kind="plants" />} />
    <Route path="/setup/plants/*" element={<p>Organizations and plants page</p>} />
  </Routes></MemoryRouter></QueryClientProvider>);
}
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });
describe('moved administration pages', () => {
  it('keeps old setup bookmarks working with their search and anchor', async () => {
    show('/master-data/setup?unitId=u1#rules');
    await screen.findByText('Equipment setup guide');
    expect(screen.getByTestId('location')).toHaveTextContent('/equipment-setup?unitId=u1#rules');
  });
  it.each(['/codes-admin/reason-codes/r1?library=reason-codes#history', '/codes-admin/rules/rule-1?tab=rules#versions'])('redirects the full old record path %s', async (path) => {
    show(path); await screen.findByText('Canonical code page');
    expect(screen.getByTestId('location')).toHaveTextContent(path.replace('/codes-admin', '/master-data/codes-rules'));
  });
  it.each([
    ['/admin?tab=plants', '/setup/plants'],
    // page 44 Ask 44.1: the bare address had no page (a 404 before)
    ['/admin/organizations', '/setup/plants'],
    ['/admin/plants/new?organizationId=o1', '/setup/plants/new?organizationId=o1'],
    ['/admin/organizations/new', '/setup/plants/organizations/new'],
    ['/admin/plants/tenant-a/edit?from=hierarchy#details', '/setup/plants/tenant-a/edit?from=hierarchy#details'],
    ['/admin/organizations/o1/edit', '/setup/plants/organizations/o1/edit'],
  ])('sends the old plant administration link %s to Setup › Organizations & plants', async (from, to) => {
    show(from);
    await screen.findByText('Organizations and plants page');
    expect(screen.getByTestId('location')).toHaveTextContent(to);
  });
  it('a manager retains Settings access without getting plant administration or branding', async () => {
    actAs('manager_approver'); show('/settings?unitId=u1#display');
    expect(await screen.findByTestId('display-settings-values')).toHaveTextContent('Calendar');
    // 10 Dec 2026: Plant settings is Configuration › Plant setup's second tab
    expect(screen.getByTestId('location')).toHaveTextContent('/setup/plant-settings?unitId=u1#display');
    expect(screen.queryByRole('navigation', { name: 'Admin panel' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Branding' })).toBeNull();
    // owner 14 Dec 2026: one Edit per card (calendar and digits; week start and weekend days, Task 1.6)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit reporting week' })).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Edit date and number display' })).toBeEnabled();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
  it('a production accountant reads Plant settings through the Settings deep link, display and week read only (page 62 Ask 62.1)', async () => {
    actAs('production_accountant'); show('/settings');
    // read-only users see the values as text and a closed Edit (cleanup 25 Oct 2026; owner 14 Dec 2026)
    expect(await screen.findByTestId('display-settings-values')).toHaveTextContent('Calendar');
    expect(screen.getByRole('button', { name: 'Edit date and number display' })).toBeDisabled();
    expect(screen.queryByRole('radio')).toBeNull();
  });
  it('a viewer is refused Plant settings under "Configuration", in the current words (page 62 Ask 62.1 (a), 10 Dec 2026)', async () => {
    actAs('viewer'); show('/settings');
    expect(await screen.findByText('Your roles in this plant do not include Plant settings.')).toBeInTheDocument();
    // the entry's title since 14 Dec 2026; the refusal names the tab
    const header = screen.getByRole('heading', { level: 1, name: 'Plant setup' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
  });
});
