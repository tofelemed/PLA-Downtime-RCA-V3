import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';
import { actAs } from '@/test/acting-user';
import type { V2Call } from '@/test/v2-fetch';
import { REZA_GRANTS, stubUsers } from './page60-test-fixtures';
import { renderAt, where } from './page60-test-world';
import { UserFormPage } from './user-form-page';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const BACK = '/users/reza?back=%2Fusers%3Fstatus%3Dall';
const show = (entry = BACK) => renderAt(<UserFormPage />, entry, '/users/:userId');
const scrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
let calls: V2Call[];

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  actAs('SuperAdmin');
  calls = stubUsers();
});
afterEach(() => {
  vi.unstubAllGlobals();
  if (scrollIntoView) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollIntoView);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  actAs('SuperAdmin');
});

const card = async (title: string) => (await screen.findByRole('heading', { name: title })).closest('section') as HTMLElement;

async function chooseSignInType(label: string) {
  const trigger = await screen.findByRole('combobox', { name: /Sign-in type/ });
  await waitFor(() => expect(trigger).not.toBeDisabled());
  fireEvent.keyDown(trigger, { key: 'Enter' });
  const option = await screen.findByRole('option', { name: label });
  fireEvent.keyDown(option, { key: 'Enter' });
  await waitFor(() => expect(trigger).toHaveTextContent(label));
}

describe('page 60: the user page', () => {
  it('header and band: eyebrow, the name, no breadcrumb or roles line; the user band with its exit', async () => {
    show();
    const header = (await screen.findByRole('heading', { level: 1, name: 'Reza' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(within(header).queryByRole('navigation')).toBeNull();
    expect(screen.queryByText('Manager (approver) · HDPE plant')).toBeNull();
    const band = screen.getByRole('group', { name: 'User' });
    expect(within(band).getByRole('combobox', { name: 'Choose a user' })).toHaveAttribute('placeholder', 'Reza');
    expect(within(band).getByText('Active')).toBeInTheDocument();
    const exit = within(band).getByRole('link', { name: /User management/ });
    expect(exit).toHaveAttribute('href', '/users?status=all');
    expect(exit.querySelector('[data-exit-glyph]')).not.toBeNull();
  });

  // a site grant covers the units stored on that site only (hide-site review, item 1)
  it('access: a site grant names its site even in a plant that hides the Site level; never the whole plant or all units', async () => {
    const [, viewer] = REZA_GRANTS;
    calls = stubUsers({ grants: [{ ...viewer, scopeKind: 'site', scopeId: 's1', scopeName: 'HDPE plant' }, { ...viewer, id: 'g-x', scopeKind: 'site', scopeId: 's2', scopeName: null, role: 'operator' }] });
    show();
    const access = await card('Access in this plant');
    expect(await within(access).findByText('Site: HDPE plant')).toBeInTheDocument();
    expect(within(access).getByText('Site')).toBeInTheDocument();
    expect(within(access).queryByText(/All units|Whole plant/)).toBeNull();
  });

  it('details: titled parts Profile and Sign-in at 40 px, one primary Save, the full hint in the help', async () => {
    show();
    const details = await card('Details');
    expect(within(details).getByRole('group', { name: 'Profile' })).toBeInTheDocument();
    expect(within(details).getByRole('group', { name: 'Sign-in' })).toBeInTheDocument();
    within(details).getAllByRole('textbox').forEach((input) => expect(input).toHaveClass('h-10'));
    expect(within(details).getByRole('combobox', { name: /Sign-in type/ })).toHaveClass('h-10');
    expect(within(details).getByLabelText('New password')).toHaveClass('h-10');
    expect(within(details).getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
    expect(within(details).getByText('How the user signs in, not what they may do: plant roles are under Access.')).toBeInTheDocument();
    fireEvent.click(within(details).getByRole('button', { name: 'About this card: Details' }));
    expect(await screen.findByRole('dialog', { name: 'About the details' })).toHaveTextContent('Changing it also changes the plant role it gave there');
  });

  it('a new sign-in type asks first; Cancel sends nothing, Confirm sends the role only', async () => {
    show();
    await chooseSignInType('Analyst');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Change the sign-in type of Reza?' });
    expect(confirm).toHaveTextContent('It also replaces the plant role it gave in HDPE plant.');
    expect(confirm).toHaveTextContent('The change is recorded in the audit log.');
    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Change sign-in type' }));
    await waitFor(() => expect(calls.filter((call) => call.method === 'PATCH')).toHaveLength(1));
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ role: 'Analyst' });
  });

  it('a name change saves without asking', async () => {
    show();
    const name = await screen.findByLabelText(/^Name/);
    fireEvent.change(name, { target: { value: 'Reza K.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ name: 'Reza K.' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('access: short plant dates, "Not recorded", the sign-in type lock in short words', async () => {
    show();
    const access = await card('Access in this plant');
    expect(await within(access).findByText('18 Oct 15:59')).toBeInTheDocument();
    expect(within(access).getByText('Not recorded')).toBeInTheDocument();
    const lock = within(access).getByText('Given by the sign-in type');
    expect(lock).toHaveAttribute('title', 'Comes from the user’s role; change the role instead');
    expect(within(access).getByRole('button', { name: 'Remove Viewer access' })).toBeInTheDocument();
  });

  it('access on a phone: stacked grant rows with a Remove button where removable', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    show();
    const access = await card('Access in this plant');
    const rows = await within(access).findAllByTestId('grant-stacked-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Granted by HDPE-TRAIN administrator');
    expect(within(rows[0]).getByText('18 Oct 15:59')).toHaveClass('whitespace-nowrap');
    expect(within(rows[0]).getByText(/^Granted by/)).not.toHaveClass('whitespace-nowrap');
    expect(within(rows[1]).getByRole('button', { name: /Remove/ })).toBeInTheDocument();
  });

  it('pages reached: read-only, the sections as one row each, no save and no "Open user and access"', async () => {
    show();
    const pages = await card('Pages reached');
    expect(within(pages).getByText(/^Administration:/).closest('li')).toHaveTextContent(/Administration: .*Approval delegations/);
    expect(within(pages).getByText('Approval delegations')).toHaveClass('whitespace-nowrap');
    expect(within(pages).queryByRole('button', { name: /Save/ })).toBeNull();
    expect(within(pages).queryByRole('switch')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open user and access' })).toBeNull();
  });

  it('status: Deactivate first, Delete last; the delete confirm warns about the audit log', async () => {
    show();
    const status = await card('Status');
    const buttons = within(status).getAllByRole('button').filter((button) => button.textContent);
    expect(buttons[0]).toHaveTextContent('Deactivate user');
    expect(buttons.at(-1)).toHaveTextContent('Delete user');
    fireEvent.click(buttons.at(-1) as HTMLElement);
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete Reza?' });
    expect(confirm).toHaveTextContent('Their entries in the audit log will then read “Unknown user”.');
  });

  it('read-only: Grace keeps the note, her profile as text, no Status card', async () => {
    show('/users/grace');
    expect(await screen.findByText(/Home plant: Demo Plant 2\./)).toBeInTheDocument();
    expect(screen.getByTestId('user-details-read-only')).toHaveTextContent('grace@hdpe-train.mpc');
    expect(screen.queryByRole('heading', { name: 'Status' })).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Access in this plant' })).toBeInTheDocument();
  });

  it('Cancel returns to the list as it was left', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(where.current).toBe('/users?status=all'));
  });
});
