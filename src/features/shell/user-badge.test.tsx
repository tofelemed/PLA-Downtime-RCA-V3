import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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
