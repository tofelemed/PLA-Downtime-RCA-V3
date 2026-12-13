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

const NEW_USER_INFO = 'The user signs in with this e-mail and password. Their plant roles, given under Access, decide what they see.';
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

describe('page 60: Add user', () => {
  it('eyebrow and title, no ⓘ in the header; the Details help holds the old ⓘ text', async () => {
    show();
    const header = (await screen.findByRole('heading', { level: 1, name: 'Add user' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(within(header).queryByRole('button')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Details' }));
    expect(await screen.findByRole('dialog', { name: 'About adding a user' })).toHaveTextContent(NEW_USER_INFO);
  });

  it('parts Profile and Sign-in; the Plant field for a super administrator only', async () => {
    show();
    expect(await screen.findByRole('group', { name: 'Profile' })).toBeInTheDocument();
    const signIn = screen.getByRole('group', { name: 'Sign-in' });
    expect(within(signIn).getByRole('combobox', { name: /Plant/ })).toBeInTheDocument();
  });

  it('a plant administrator gets no Plant field', async () => {
    actAs('TenantAdmin');
    show();
    const signIn = await screen.findByRole('group', { name: 'Sign-in' });
    expect(within(signIn).queryByRole('combobox', { name: /Plant/ })).toBeNull();
  });

  it('an empty submit shows the four messages with the danger border and sends nothing', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Create user' }));
    for (const message of ['Enter the user’s name.', 'Enter a valid e-mail address.', 'Choose a sign-in type.', 'Enter a first password.']) {
      expect(await screen.findByText(message)).toBeInTheDocument();
    }
    expect(screen.getByLabelText(/^Name/)).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(false));
  });
});
