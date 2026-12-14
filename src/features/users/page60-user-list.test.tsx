import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';
import { actAs } from '@/test/acting-user';
import { stubUsers } from './page60-test-fixtures';
import { renderAt, where } from './page60-test-world';
import { UserManagementPage } from './user-management-page';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/delegations/delegations-page', () => ({ DelegationsPage: () => <p>Delegation content</p> }));

const show = (entry = '/users') => renderAt(<UserManagementPage />, entry, '/users');

beforeEach(() => {
  actAs('SuperAdmin');
  stubUsers();
});
afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 60: User management list', () => {
  it('header: eyebrow "Administration" above the h1, the tabs Users · Delegations top right in it, no Permissions, no "Next" strip', async () => {
    show();
    const header = (await screen.findByRole('heading', { level: 1, name: 'User management' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    const tabs = within(header).getByRole('navigation', { name: 'User management' });
    expect(within(tabs).getByRole('link', { name: 'Users' })).toHaveAttribute('aria-current', 'page');
    expect(within(tabs).getByRole('link', { name: 'Delegations' })).toHaveAttribute('href', '/users?tab=delegations');
    expect(within(header).queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Permissions' })).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('the users card: search, role and status in its head after the title (no visible labels), no band and no "?"', async () => {
    show();
    const card = (await screen.findByRole('heading', { name: 'Users', level: 2 })).closest('section') as HTMLElement;
    const filters = within(card).getByTestId('section-filters');
    const search = within(filters).getByRole('searchbox', { name: 'Search users by name or e-mail' });
    const role = within(filters).getByRole('combobox', { name: 'Role' });
    const status = within(filters).getByRole('combobox', { name: 'Status' });
    expect(search).toHaveAttribute('placeholder', 'Search name or e-mail');
    expect(search.compareDocumentPosition(role) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(role.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(role).toHaveDisplayValue('All plant roles');
    expect(status).toHaveDisplayValue('Active users');
    expect(screen.queryByRole('group', { name: 'Users scope' })).toBeNull();
    expect(within(card).queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('the card head ends with Grant access… (grey) and New user (primary), both small', async () => {
    show();
    const card = (await screen.findByRole('heading', { name: 'Users', level: 2 })).closest('section') as HTMLElement;
    const end = within(card).getByTestId('section-head-end');
    const grant = within(end).getByRole('button', { name: 'Grant access…' });
    const create = within(end).getByRole('link', { name: /New user/ });
    expect(create).toHaveAttribute('href', '/users/new');
    expect(grant.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(grant).toHaveClass('h-7');
    expect(create).toHaveClass('h-7', 'bg-primary');
  });

  it('a changed filter is kept in the URL', async () => {
    show();
    fireEvent.change(await screen.findByRole('combobox', { name: 'Status' }), { target: { value: 'all' } });
    await waitFor(() => expect(where.current).toBe('/users?status=all'));
  });

  it('wide rows: Name · E-mail · Plant roles · Status, one value per cell; plant roles, the "From" badge and the info-tone Active badge', async () => {
    show('/users?status=all');
    const reza = await screen.findByRole('row', { name: /Reza/ });
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Name', 'E-mail', 'Plant roles', 'Status']);
    expect(within(reza).getByRole('cell', { name: 'reza@hdpe-train.mpc' })).toBeInTheDocument();
    expect(within(reza).getByText('Manager (approver)')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /Grace/ })).getByText('From Demo Plant 2')).toBeInTheDocument();
    const active = within(reza).getByText('Active').closest('[data-tone]') as HTMLElement;
    expect(active).toHaveAttribute('data-tone', 'info');
    expect(active.querySelector('svg')).not.toBeNull();
    const kamran = screen.getByRole('row', { name: /Kamran/ });
    expect(within(kamran).getByText('Deactivated').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
  });

  it('wide rows under "Active users": no Status column, the filter states it once (UI review 60.2)', async () => {
    show();
    const reza = await screen.findByRole('row', { name: /Reza/ });
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Name', 'E-mail', 'Plant roles']);
    expect(within(reza).queryByText('Active')).toBeNull();
  });

  it('phone rows: one column; a row stacks name, e-mail, plant roles and status', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    show('/users?status=all');
    const reza = await screen.findByRole('row', { name: /Reza/ });
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
    const cell = within(reza).getByTestId('user-stacked-row');
    expect(cell).toHaveTextContent('Reza');
    expect(cell).toHaveTextContent('reza@hdpe-train.mpc');
    expect(cell).toHaveTextContent('Manager (approver)');
    expect(cell).toHaveTextContent('Active');
  });

  it('phone rows under "Active users": no status line (UI review 60.2)', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    show();
    const cell = within(await screen.findByRole('row', { name: /Reza/ })).getByTestId('user-stacked-row');
    expect(cell).toHaveTextContent('Manager (approver)');
    expect(cell).not.toHaveTextContent('Active');
  });

  it('a row opens the user page with the list address as `back`', async () => {
    show('/users?status=all');
    fireEvent.click(await screen.findByRole('row', { name: /Reza/ }));
    await waitFor(() => expect(where.current).toBe('/users/reza?back=%2Fusers%3Fstatus%3Dall'));
  });

  it('old permission links open that user, or the list without a user', async () => {
    show('/users?tab=permissions&user=reza');
    await waitFor(() => expect(where.current).toBe('/users/reza'));
  });

  it('an old permission link without a user opens the list', async () => {
    show('/users?tab=permissions');
    await waitFor(() => expect(where.current).toBe('/users'));
    expect(await screen.findByRole('heading', { name: 'Users', level: 2 })).toBeInTheDocument();
  });

  it('the role filter asks for plant roles', async () => {
    const calls = stubUsers();
    show('/users?role=production_accountant');
    await screen.findByRole('row', { name: /Reza/ });
    const list = calls.find((call) => call.url.pathname.endsWith('/users'));
    expect(list?.url.searchParams.getAll('plantRoles')).toEqual(['production_accountant']);
    expect(list?.url.searchParams.get('roles')).toBeNull();
  });

  it('roles: a manager approver goes to Approval delegations; an engineer is refused under "Administration"', async () => {
    actAs('manager_approver');
    show();
    await waitFor(() => expect(where.current).toBe('/delegations'));
  });

  it('an engineer is refused under the "Administration" eyebrow', () => {
    actAs('production_engineer');
    show();
    const header = screen.getByRole('heading', { level: 1, name: 'User management' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(screen.getByText('Your roles in this plant do not include User management.')).toBeInTheDocument();
  });
});
