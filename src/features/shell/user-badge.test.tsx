import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { UserBadge } from './user-badge';

const caps = vi.hoisted(() => ({ isReadOnly: true, roles: ['viewer'] as string[] }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ session: { user: { name: 'Neda', role: 'Viewer' } }, logout: vi.fn() }),
}));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => caps }));

const renderBadge = () =>
  render(
    <TooltipProvider>
      <UserBadge />
    </TooltipProvider>,
  );

describe('UserBadge', () => {
  it('marks a read-only user with a warning badge: tone, glyph and word (owner rule)', () => {
    caps.isReadOnly = true;
    renderBadge();
    const badge = screen.getByText('Read-only').closest('span') as HTMLElement;
    expect(badge).toHaveClass('bg-status-warning-bg', 'text-status-warning-fg');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(badge).toHaveAttribute('title', expect.stringContaining('read-only'));
  });

  it('shows no marker for a user who can change things', () => {
    caps.isReadOnly = false;
    renderBadge();
    expect(screen.queryByText('Read-only')).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });
});

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

/** UI review 0.1 (owner D15/D16): below 1024 px the user, roles and Read-only badge sit in an account popover. */
describe('UserBadge below 1024 px (UI review 0.1)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('from 1024 px nothing changes: name, roles and the badge in the header, no account button', () => {
    viewport(1440);
    caps.isReadOnly = true;
    renderBadge();
    expect(screen.getByText('Neda')).toBeInTheDocument();
    expect(screen.getByTestId('user-plant-roles')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Account: Neda' })).toBeNull();
  });

  it('640 to 1023 px: "Account: <name>" opens the name, roles and Read-only; Sign out stays in the header', async () => {
    viewport(1000);
    caps.isReadOnly = true;
    renderBadge();
    expect(screen.queryByText('Neda')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Account: Neda' }));
    const popover = screen.getByTestId('account-popover');
    expect(within(popover).getByText('Neda')).toBeInTheDocument();
    expect(within(popover).getByTestId('user-plant-roles')).toBeInTheDocument();
    expect(within(popover).getByText('Read-only')).toBeInTheDocument();
    expect(within(popover).queryByRole('button', { name: 'Sign out' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('below 640 px Sign out moves into the account popover', async () => {
    viewport(390);
    caps.isReadOnly = false;
    renderBadge();
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Account: Neda' }));
    expect(within(screen.getByTestId('account-popover')).getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });
});
