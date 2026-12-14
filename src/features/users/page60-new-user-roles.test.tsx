import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { renderAt, where } from './page60-test-world';
import { UserFormPage } from './user-form-page';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const GRANTABLE = { roles: ['Manager', 'Analyst'], scopeRoles: ['production_accountant', 'manager_approver', 'reliability_engineer'] };
const scrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
let calls: V2Call[];

function reply(call: V2Call): Response | undefined {
  const path = call.url.pathname.replace('/api/v2', '');
  if (path === '/users/grantable-roles') return jsonResponse(200, GRANTABLE);
  if (path === '/users' && call.method === 'POST') return jsonResponse(201, { id: 'new-1', name: 'Nima', email: 'nima@x.io', role: 'Analyst' });
  if (path === '/user-scopes' && call.method === 'POST') {
    if (call.body?.role === 'manager_approver') return jsonResponse(403, errorBody('ROLE_GRANT_NOT_ALLOWED', 'Not allowed'));
    if (call.body?.role === 'production_accountant') return jsonResponse(409, errorBody('SCOPE_EXISTS', 'Exists'));
    return jsonResponse(201, { id: 's1', userId: 'new-1', role: call.body?.role });
  }
  return jsonResponse(200, listPage([]));
}

const show = () => renderAt(<UserFormPage />, '/users/new', '/users/new');

async function chooseSignInType(label: string) {
  const trigger = await screen.findByRole('combobox', { name: /Sign-in type/ });
  await waitFor(() => expect(trigger).not.toBeDisabled());
  fireEvent.keyDown(trigger, { key: 'Enter' });
  fireEvent.keyDown(await screen.findByRole('option', { name: label }), { key: 'Enter' });
  await waitFor(() => expect(trigger).toHaveTextContent(label));
}

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  actAs('SuperAdmin');
  calls = stubV2Fetch(reply);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  vi.unstubAllGlobals();
  if (scrollIntoView) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollIntoView);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

const next = () => fireEvent.click(screen.getByTestId('user-form-next'));

/** Account filled, the sign-in type chosen: the form is on the Plant access step. */
async function toPlantAccess() {
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: 'Nima' } });
  fireEvent.change(screen.getByLabelText(/^E-mail/), { target: { value: 'nima@x.io' } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'secret-123' } });
  next();
  await chooseSignInType('Analyst');
  next();
  return screen.findByRole('group', { name: 'Plant roles' });
}

describe('page 60: New user, plant roles (2026-12-11; step form 14 Dec 2026)', () => {
  it('Plant access lists every plant role the grantable-roles endpoint allows, one checkbox each', async () => {
    show();
    const part = await toPlantAccess();
    const boxes = await within(part).findAllByRole('checkbox');
    expect(boxes).toHaveLength(3);
    for (const label of ['Production accountant', 'Manager (approver)', 'Reliability engineer']) {
      expect(within(part).getByRole('checkbox', { name: label })).toBeInTheDocument();
    }
    expect(calls.some((call) => call.url.pathname.endsWith('/users/grantable-roles'))).toBe(true);
  });

  it('creates the user, then grants each chosen role in the home plant; the success screen names a refusal, not a held role', async () => {
    show();
    const part = await toPlantAccess();
    for (const label of ['Production accountant', 'Manager (approver)', 'Reliability engineer']) {
      fireEvent.click(await within(part).findByRole('checkbox', { name: label }));
    }
    next();
    const review = screen.getByTestId('user-review');
    expect(review).toHaveTextContent('PasswordSet (hidden)');
    expect(review).not.toHaveTextContent('secret-123');
    expect(review).toHaveTextContent('Plant rolesProduction accountant, Manager (approver), Reliability engineer');
    fireEvent.click(screen.getByTestId('user-form-submit'));

    const done = await screen.findByTestId('step-result-success');
    expect(done).toHaveTextContent('User created');
    expect(within(done).getByRole('link', { name: 'View user' })).toHaveAttribute('href', '/users/new-1');
    const posts = calls.filter((call) => call.method === 'POST');
    expect(posts.map((call) => call.url.pathname.replace('/api/v2', ''))).toEqual(['/users', '/user-scopes', '/user-scopes', '/user-scopes']);
    expect(posts[0].body).toEqual({ name: 'Nima', email: 'nima@x.io', password: 'secret-123', role: 'Analyst' });
    expect(posts.slice(1).map((call) => call.body)).toEqual([
      { userId: 'new-1', role: 'production_accountant' },
      { userId: 'new-1', role: 'manager_approver' },
      { userId: 'new-1', role: 'reliability_engineer' },
    ]);
    expect(posts.slice(1).every((call) => call.headers.get('Idempotency-Key'))).toBe(true);
    expect(within(done).getByText(/^User created; role Manager \(approver\) could not be granted: /)).toBeInTheDocument();
    expect(within(done).queryByText(/role Production accountant could not be granted/)).toBeNull();
    expect(where.current).toBe('/users/new');
  });

  it('a refused create shows the failure screen and leads back to Account', async () => {
    calls = stubV2Fetch((call) => (call.method === 'POST' && call.url.pathname.endsWith('/users') ? jsonResponse(409, errorBody('EMAIL_TAKEN', 'This e-mail is already in use.')) : reply(call)));
    show();
    await toPlantAccess();
    next();
    fireEvent.click(screen.getByTestId('user-form-submit'));
    expect(await screen.findByTestId('step-result-error')).toHaveTextContent('The user was not created');
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('create-refused-back'));
    expect(await screen.findByLabelText(/^E-mail/)).toHaveValue('nima@x.io');
  });
});
