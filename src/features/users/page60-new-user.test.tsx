import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import type { V2Call } from '@/test/v2-fetch';
import { stubUsers } from './page60-test-fixtures';
import { renderAt } from './page60-test-world';
import { UserFormPage } from './user-form-page';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const show = () => renderAt(<UserFormPage />, '/users/new?back=%2Fusers%3Fq%3Dar', '/users/new');
let calls: V2Call[];

beforeEach(() => {
  actAs('SuperAdmin');
  calls = stubUsers();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 60: New user (owner 14 Dec 2026)', () => {
  it('"User management › New user", the parent the list as it was left, no "?"; the steps Account · Roles · Plant access · Review', async () => {
    show();
    const header = (await screen.findByRole('heading', { level: 1, name: 'New user' })).closest('header') as HTMLElement;
    expect(within(header).getByTestId('page-parent')).toHaveAttribute('href', '/users?q=ar');
    expect(within(header).queryByRole('button')).toBeNull();
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(screen.getByTestId('user-form')).toHaveTextContent(/Account.*Roles.*Plant access.*Review/);
  });

  it('Account: name, e-mail, password (hidden, its rule on hover) and the home plant for a super administrator', async () => {
    show();
    expect(await screen.findByLabelText(/^Name/)).toHaveClass('h-8');
    const password = screen.getByLabelText(/^Password/);
    expect(password).toHaveAttribute('type', 'password');
    expect(password).toHaveAttribute('title', 'At least 8 characters.');
    expect(screen.queryByText('At least 8 characters.')).toBeNull();
    expect(screen.getByRole('combobox', { name: /Home plant/ })).toBeInTheDocument();
  });

  it('a plant administrator gets no Home plant field', async () => {
    actAs('TenantAdmin');
    show();
    await screen.findByLabelText(/^Name/);
    expect(screen.queryByRole('combobox', { name: /Home plant/ })).toBeNull();
  });

  it('an empty step keeps Next closed with the first missing value on hover and sends nothing', async () => {
    show();
    await screen.findByLabelText(/^Name/);
    const next = screen.getByTestId('user-form-next');
    expect(next).toBeDisabled();
    expect(next).toHaveAttribute('title', 'Enter the user’s name.');
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Nima' } });
    fireEvent.change(screen.getByLabelText(/^E-mail/), { target: { value: 'nima@x' } });
    expect(next).toHaveAttribute('title', 'Enter a valid e-mail address.');
    fireEvent.change(screen.getByLabelText(/^E-mail/), { target: { value: 'nima@x.io' } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'short' } });
    expect(next).toHaveAttribute('title', 'Use at least 8 characters.');
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(false));
  });
});
