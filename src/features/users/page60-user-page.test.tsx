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

const next = () => fireEvent.click(screen.getByTestId('user-form-next'));
const openEdit = async () => fireEvent.click(await screen.findByTestId('user-edit'));
const patches = () => calls.filter((call) => call.method === 'PATCH');

describe('page 60: the user page (owner 14 Dec 2026)', () => {
  it('header: "User management › Reza", the parent the list as it was left; status badge; grey Deactivate / Delete then Edit (primary); no band', async () => {
    show();
    const header = (await screen.findByRole('heading', { level: 1, name: 'Reza' })).closest('header') as HTMLElement;
    expect(within(header).getByTestId('page-parent')).toHaveAttribute('href', '/users?status=all');
    expect(within(header).getByTestId('page-parent')).toHaveTextContent('User management');
    expect(within(header).getByText('Active')).toBeInTheDocument();
    const buttons = within(header).getAllByRole('button').map((button) => button.textContent?.trim());
    expect(buttons).toEqual(['Deactivate user', 'Delete user', 'Edit']);
    expect(within(header).getByRole('button', { name: 'Deactivate user' })).not.toHaveClass('bg-primary');
    expect(within(header).getByRole('button', { name: 'Delete user' })).not.toHaveClass('bg-destructive');
    expect(within(header).getByRole('button', { name: 'Edit' })).toHaveClass('bg-primary');
    expect(screen.queryByRole('group', { name: 'User' })).toBeNull();
  });

  it('account: label + value rows, no inputs and no "?"', async () => {
    show();
    const account = await card('Account');
    const facts = within(account).getByTestId('user-account-facts');
    expect(facts).toHaveTextContent('NameReza');
    expect(facts).toHaveTextContent('E-mailreza@hdpe-train.mpc');
    expect(facts).toHaveTextContent('Sign-in typeManager');
    expect(facts).toHaveTextContent('Home plantHDPE plant');
    expect(within(account).queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  // a site grant covers the units stored on that site only (hide-site review, item 1)
  it('access: a site grant names its site even in a plant that hides the Site level; never the whole plant or all units', async () => {
    const [, viewer] = REZA_GRANTS;
    calls = stubUsers({ grants: [{ ...viewer, scopeKind: 'site', scopeId: 's1', scopeName: 'HDPE plant' }, { ...viewer, id: 'g-x', scopeKind: 'site', scopeId: 's2', scopeName: null, role: 'operator' }] });
    show();
    const access = await card('Plant access');
    expect(await within(access).findByText('Site: HDPE plant')).toBeInTheDocument();
    expect(within(access).getByText('Site')).toBeInTheDocument();
    expect(within(access).queryByText(/All units|Whole plant/)).toBeNull();
  });

  it('Edit: the step form Account → Roles → Review in place of the cards, fields sized to content, hints on hover', async () => {
    show();
    await openEdit();
    const form = screen.getByTestId('user-form');
    expect(form).toHaveTextContent(/Account.*Roles.*Review/);
    expect(form).not.toHaveTextContent('Plant access');
    expect(screen.queryByRole('heading', { name: 'Account' })).toBeNull();
    expect(screen.queryByTestId('user-edit')).toBeNull();
    expect(within(form).getByLabelText(/^Name/)).toHaveValue('Reza');
    expect(within(form).getByLabelText('New password')).toHaveAttribute('title', 'Leave empty to keep the current password.');
    expect(within(form).getByLabelText('New password')).toHaveAttribute('type', 'password');
    next();
    expect(await screen.findByRole('combobox', { name: /Sign-in type/ })).toHaveAttribute('title', 'How the user signs in, not what they may do: plant roles are under Access.');
    expect(screen.queryByText('How the user signs in, not what they may do: plant roles are under Access.')).toBeNull();
  });

  it('an unchanged form cannot be saved: the Review step says why on hover', async () => {
    show();
    await openEdit();
    next();
    next();
    const save = screen.getByTestId('user-form-submit');
    expect(save).toBeDisabled();
    expect(save).toHaveAttribute('title', 'Nothing changed.');
  });

  it('a new sign-in type asks first; Cancel sends nothing, Confirm sends the role only and shows the success screen', async () => {
    show();
    await openEdit();
    next();
    await chooseSignInType('Analyst');
    next();
    expect(screen.getByTestId('user-review')).toHaveTextContent('Sign-in typeAnalyst');
    fireEvent.click(screen.getByTestId('user-form-submit'));
    const confirm = await screen.findByRole('alertdialog', { name: 'Change the sign-in type of Reza?' });
    expect(confirm).toHaveTextContent('It also replaces the plant role it gave in HDPE plant.');
    expect(confirm).toHaveTextContent('The change is recorded in the audit log.');
    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(patches()).toHaveLength(0);
    fireEvent.click(screen.getByTestId('user-form-submit'));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Change sign-in type' }));
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(patches()[0]?.body).toEqual({ role: 'Analyst' });
    expect(await screen.findByTestId('step-result-success')).toHaveTextContent('User updated');
  });

  it('a name change saves without asking', async () => {
    show();
    await openEdit();
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Reza K.' } });
    next();
    next();
    fireEvent.click(screen.getByTestId('user-form-submit'));
    await waitFor(() => expect(patches()[0]?.body).toEqual({ name: 'Reza K.' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('a refused save shows the failure screen and leads back to the form', async () => {
    calls = stubUsers({ refusePatch: true });
    show();
    await openEdit();
    fireEvent.change(screen.getByLabelText(/^E-mail/), { target: { value: 'sara@hdpe-train.mpc' } });
    next();
    next();
    fireEvent.click(screen.getByTestId('user-form-submit'));
    expect(await screen.findByTestId('step-result-error')).toHaveTextContent('The user was not updated');
    fireEvent.click(screen.getByTestId('edit-refused-back'));
    expect(await screen.findByLabelText(/^E-mail/)).toHaveValue('sara@hdpe-train.mpc');
  });

  it('access: short plant dates, "Not recorded", the sign-in type lock in short words; Grant access grey and small', async () => {
    show();
    const access = await card('Plant access');
    expect(await within(access).findByText('18 Oct 15:59')).toBeInTheDocument();
    expect(within(access).getByText('Not recorded')).toBeInTheDocument();
    const lock = within(access).getByText('Given by the sign-in type');
    expect(lock).toHaveAttribute('title', 'Comes from the user’s role; change the role instead');
    expect(within(access).getByRole('button', { name: 'Remove Viewer access' })).toBeInTheDocument();
    expect(within(access).getByRole('button', { name: 'Grant access' })).toHaveClass('h-7');
  });

  it('access on a phone: stacked grant rows with a Remove button where removable', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    show();
    const access = await card('Plant access');
    const rows = await within(access).findAllByTestId('grant-stacked-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Granted by HDPE-TRAIN administrator');
    expect(within(rows[0]).getByText('18 Oct 15:59')).toHaveClass('whitespace-nowrap');
    expect(within(rows[0]).getByText(/^Granted by/)).not.toHaveClass('whitespace-nowrap');
    expect(within(rows[1]).getByRole('button', { name: /Remove/ })).toBeInTheDocument();
  });

  it('pages reached: the shared table, one row per menu section, read-only', async () => {
    show();
    const pages = await card('Pages reached');
    expect(within(pages).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Menu section', 'Pages']);
    const row = within(pages).getByRole('row', { name: /Administration/ });
    expect(within(row).getByText('Approval delegations')).toHaveClass('whitespace-nowrap');
    expect(within(pages).queryByRole('button', { name: /Save/ })).toBeNull();
    expect(within(pages).queryByRole('switch')).toBeNull();
  });

  it('Delete: the confirmation is destructive and warns about the audit log', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete user' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete Reza?' });
    expect(confirm).toHaveTextContent('Their entries in the audit log will then read “Unknown user”.');
  });

  it('read-only: Grace has Edit closed with the reason on hover, her account as text, no Deactivate or Delete', async () => {
    show('/users/grace');
    const edit = await screen.findByRole('button', { name: 'Edit' });
    expect(edit).toBeDisabled();
    expect(screen.getByText(/Home plant: Demo Plant 2\./)).toBeInTheDocument();
    expect(screen.getByTestId('user-account-facts')).toHaveTextContent('grace@hdpe-train.mpc');
    expect(screen.queryByRole('button', { name: /Deactivate user|Delete user/ })).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Plant access' })).toBeInTheDocument();
  });

  it('Cancel in the edit form returns to the cards', async () => {
    show();
    await openEdit();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'Account' })).toBeInTheDocument();
    expect(where.current).toBe(BACK);
  });
});
