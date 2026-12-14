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

const USERS_INFO = 'Members of the selected plant. A user granted access from another plant shows a "From <home plant>" badge.';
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
  it('header: eyebrow "Administration" above the h1, no button in the header', async () => {
    show();
    const header = (await screen.findByRole('heading', { level: 1, name: 'User management' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(within(header).queryByRole('button')).toBeNull();
  });

  it('route tabs Users · Delegations, no Permissions; no foot strip "Next" link', async () => {
    show();
    const users = await screen.findByRole('link', { name: 'Users' });
    expect(users).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Delegations' })).toHaveAttribute('href', '/users?tab=delegations');
    expect(screen.queryByRole('link', { name: 'Permissions' })).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('the band comes first: search, Role and Status with no visible labels', async () => {
    show();
    const band = await screen.findByRole('group', { name: 'Users scope' });
    const list = await screen.findByRole('heading', { name: 'User list' });
    expect(band.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(band).getByRole('searchbox', { name: 'Search users by name or e-mail' })).toHaveAttribute('placeholder', 'Search name or e-mail');
    expect(within(band).getByRole('combobox', { name: 'Role' })).toHaveTextContent('All plant roles');
    expect(within(band).getByRole('combobox', { name: 'Status' })).toHaveTextContent('Active users');
    expect(screen.queryByText('Role', { selector: 'label' })).toBeNull();
    expect(screen.queryByText('Status', { selector: 'label' })).toBeNull();
  });

  it('phone: the band is one button reading what it is set to', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    show('/users?q=ar');
    expect(await screen.findByRole('button', { name: /All plant roles · Active users · “ar”/ })).toBeInTheDocument();
  });

  it('the list card: "User list", Add user (primary), Grant access… (owner D29: shorter words at 390), its help at the head’s right end with the old ⓘ text', async () => {
    show();
    const card = (await screen.findByRole('heading', { name: 'User list' })).closest('section') as HTMLElement;
    expect(within(card).getByRole('link', { name: /Add user/ })).toHaveAttribute('href', '/users/new');
    expect(within(card).getByRole('button', { name: 'Grant access…' })).toBeInTheDocument();
    const head = within(card).getByTestId('section-head');
    const buttons = within(head).getAllByRole('button');
    expect(buttons[0]).toHaveAccessibleName('About this card: User list');
    expect(within(head).getByTestId('section-head-end')).toContainElement(buttons[0]);
    fireEvent.click(buttons[0]);
    expect(await screen.findByRole('dialog', { name: 'About the user list' })).toHaveTextContent(USERS_INFO);
  });

  it('wide rows: Name · Plant roles · Status; plant roles, the "From" badge and the info-tone Active badge', async () => {
    show('/users?status=all');
    const reza = await screen.findByRole('row', { name: /Reza/ });
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Name', 'Plant roles', 'Status', 'Open']);
    expect(within(reza).getByText('Manager (approver)')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /Grace/ })).getByText('From Demo Plant 2')).toBeInTheDocument();
    const active = within(reza).getByText('Active').closest('[data-tone]') as HTMLElement;
    expect(active).toHaveAttribute('data-tone', 'info');
    expect(active.querySelector('svg')).not.toBeNull();
    const kamran = screen.getByRole('row', { name: /Kamran/ });
    expect(within(kamran).getByText('Deactivated').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
  });

  it('wide rows under "Active users": no Status column, the band states it once (UI review 60.2)', async () => {
    show();
    const reza = await screen.findByRole('row', { name: /Reza/ });
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Name', 'Plant roles', 'Open']);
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
    expect(await screen.findByRole('heading', { name: 'User list' })).toBeInTheDocument();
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
