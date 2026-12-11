import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { renderAt, where } from './page60-test-world';
import { UserFormPage } from './user-form-page';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));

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
  toast.mockClear();
  calls = stubV2Fetch(reply);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  vi.unstubAllGlobals();
  if (scrollIntoView) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollIntoView);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

describe('page 60: Add user, plant roles (2026-12-11)', () => {
  it('lists every plant role the grantable-roles endpoint allows, one checkbox each; the sign-in hint points below', async () => {
    show();
    const part = await screen.findByRole('group', { name: 'Plant roles' });
    const boxes = await within(part).findAllByRole('checkbox');
    expect(boxes).toHaveLength(3);
    for (const label of ['Production accountant', 'Manager (approver)', 'Reliability engineer']) {
      expect(within(part).getByRole('checkbox', { name: label })).toBeInTheDocument();
    }
    expect(calls.some((call) => call.url.pathname.endsWith('/users/grantable-roles'))).toBe(true);
    expect(screen.getByText('How the user signs in, not what they may do: choose plant roles below.')).toBeInTheDocument();
  });

  it('creates the user, then grants each chosen role in the home plant; a refusal is named, a held role is not', async () => {
    show();
    fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: 'Nima' } });
    fireEvent.change(screen.getByLabelText(/^E-mail/), { target: { value: 'nima@x.io' } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'secret-123' } });
    await chooseSignInType('Analyst');
    const part = screen.getByRole('group', { name: 'Plant roles' });
    for (const label of ['Production accountant', 'Manager (approver)', 'Reliability engineer']) {
      fireEvent.click(await within(part).findByRole('checkbox', { name: label }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Create user' }));

    await waitFor(() => expect(where.current).toBe('/users/new-1'));
    const posts = calls.filter((call) => call.method === 'POST');
    expect(posts.map((call) => call.url.pathname.replace('/api/v2', ''))).toEqual(['/users', '/user-scopes', '/user-scopes', '/user-scopes']);
    expect(posts[0].body).toEqual({ name: 'Nima', email: 'nima@x.io', password: 'secret-123', role: 'Analyst' });
    expect(posts.slice(1).map((call) => call.body)).toEqual([
      { userId: 'new-1', role: 'production_accountant' },
      { userId: 'new-1', role: 'manager_approver' },
      { userId: 'new-1', role: 'reliability_engineer' },
    ]);
    expect(posts.slice(1).every((call) => call.headers.get('Idempotency-Key'))).toBe(true);
    const failure = toast.mock.calls.map(([arg]) => arg as { variant?: string; description?: unknown }).find((arg) => arg.variant === 'destructive');
    expect(failure).toBeDefined();
    renderAt(<>{failure?.description}</>, '/x', '/x');
    expect(screen.getByText(/^User created; role Manager \(approver\) could not be granted: /)).toBeInTheDocument();
    expect(screen.queryByText(/role Production accountant could not be granted/)).toBeNull();
  });
});
