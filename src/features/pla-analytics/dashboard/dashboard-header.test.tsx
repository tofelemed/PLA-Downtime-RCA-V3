import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashboardHeader } from './dashboard-header';

describe('DashboardHeader (owner P01 D5)', () => {
  it('shows no title (the sidebar names the page): the h1 is for screen readers; no period control, "As of", badge or note', () => {
    render(
      <MemoryRouter>
        <DashboardHeader />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toHaveClass('sr-only');
    expect(screen.queryByText('Overview')).toBeNull();
    expect(document.title).toContain('Overview · Dashboard');
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByText(/^As of /)).toBeNull();
    expect(screen.queryByText(/Provisional|Approved/)).toBeNull();
    expect(screen.queryByTestId('dashboard-org-note')).toBeNull();
  });
});
