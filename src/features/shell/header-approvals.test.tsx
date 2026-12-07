import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { HeaderApprovals } from './header-approvals';

const state = vi.hoisted(() => ({ canReachApprovals: true, count: undefined as number | undefined }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canReachApprovals: state.canReachApprovals }) }));
vi.mock('@/api/v2/queries/approvals', () => ({
  useApprovalInboxCount: () => ({ data: state.count === undefined ? undefined : { count: state.count } }),
}));

const renderButton = () =>
  render(
    <MemoryRouter>
      <TooltipProvider>
        <HeaderApprovals />
      </TooltipProvider>
    </MemoryRouter>,
  );

describe('HeaderApprovals', () => {
  beforeEach(() => Object.assign(state, { canReachApprovals: true, count: 3 }));

  it('links to /approvals and shows the pending count in the name and badge', () => {
    renderButton();
    const link = screen.getByRole('link', { name: 'Pending approvals, 3 pending' });
    expect(link).toHaveAttribute('href', '/approvals');
    expect(link).toHaveTextContent('3');
    // the one place the count shows (owner rule: each fact once); "pending" is the warning tone (skill §4)
    expect(screen.getByText('3')).toHaveClass('bg-status-warning-bg', 'text-status-warning-fg');
  });

  it('shows the server’s exact count, formatted, beyond one inbox page (P7 perf A)', () => {
    state.count = 1234;
    renderButton();
    expect(screen.getByRole('link', { name: 'Pending approvals, 1,234 pending' })).toHaveTextContent('1,234');
  });

  it('hides the badge at 0 and while the count loads', () => {
    state.count = 0;
    const { unmount } = renderButton();
    expect(screen.getByRole('link', { name: 'Pending approvals' })).not.toHaveTextContent(/\d/);
    unmount();
    state.count = undefined;
    renderButton();
    expect(screen.getByRole('link', { name: 'Pending approvals' })).not.toHaveTextContent(/\d/);
  });

  it('is hidden without the approvals capability', () => {
    state.canReachApprovals = false;
    renderButton();
    expect(screen.queryByRole('link', { name: /Pending approvals/ })).toBeNull();
  });
});
