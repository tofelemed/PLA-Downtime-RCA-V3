import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';
import { UserManagementPage } from './user-management-page';
import { UserManagementRedirect } from './user-management-redirect';
import { DelegationsRoute } from './delegations-route';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('./users-page', () => ({ UsersPage: () => <p>User membership content</p> }));
vi.mock('@/features/delegations/delegations-page', () => ({ DelegationsPage: () => <p>Delegation content</p> }));
function Location() { const location = useLocation(); return <output>{location.pathname}{location.search}{location.hash}</output>; }
function show(path: string) {
  configureV2Session({ getAccessToken: () => 'token', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  return render(<MemoryRouter initialEntries={[path]}><Location /><Routes>
    <Route path="/users" element={<UserManagementPage />} />
    <Route path="/users/:userId" element={<p>User page</p>} />
    <Route path="/permissions" element={<UserManagementRedirect tab="permissions" />} />
    <Route path="/delegations" element={<DelegationsRoute />} />
  </Routes></MemoryRouter>);
}
const tabLinks = () => screen.getAllByRole('link').filter((link) => link.closest('nav[aria-label="User management"]'));
afterEach(() => actAs('SuperAdmin'));
describe('consolidated User Management (page 60: Users · Delegations)', () => {
  it.each([['/users', 'User membership content', 'Users'], ['/users?tab=delegations', 'Delegation content', 'Delegations']])('opens %s inside one workspace', async (path, content, current) => {
    actAs('SuperAdmin'); show(path);
    expect(await screen.findByText(content)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(tabLinks().map((link) => link.textContent)).toEqual(['Users', 'Delegations']);
    expect(screen.getByRole('link', { name: current })).toHaveAttribute('aria-current', 'page');
  });
  it('an old permission link opens the user it named (Ask 60.1)', async () => {
    actAs('TenantAdmin'); show('/permissions?user=u1&q=Anna#access');
    expect(await screen.findByText('User page')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^\/users\/u1$/);
  });
  it('an old permission link without a user opens the users list', async () => {
    actAs('TenantAdmin'); show('/users?tab=permissions');
    expect(await screen.findByText('User membership content')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^\/users$/);
  });
  it('a manager is sent to their own Approval delegations page even when a permission tab is typed', async () => {
    actAs('Manager'); show('/users?tab=permissions');
    expect(await screen.findByText('Delegation content')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^\/delegations$/);
    expect(screen.queryByRole('navigation', { name: 'User management' })).toBeNull();
  });
  it('an administrator opening /delegations lands on the Delegations tab of User management', async () => {
    actAs('TenantAdmin'); show('/delegations');
    expect(await screen.findByText('Delegation content')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('/users?tab=delegations');
    expect(tabLinks()).toHaveLength(2);
  });
  it('a viewer cannot reach any tab', () => {
    actAs('viewer'); show('/users?tab=delegations');
    expect(screen.queryByRole('navigation', { name: 'User management' })).toBeNull();
    expect(screen.getByText('Your roles in this plant do not include User management.')).toBeInTheDocument();
  });
});
