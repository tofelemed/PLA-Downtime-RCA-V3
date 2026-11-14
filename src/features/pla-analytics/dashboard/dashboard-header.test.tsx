import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashboardHeader } from './dashboard-header';

describe('DashboardHeader (page 39 ruling 1)', () => {
  it('is the eyebrow "Overview" and the title only: no period control, no "As of" line, no badge, no note', () => {
    render(
      <MemoryRouter>
        <DashboardHeader />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Overview')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByText(/^As of /)).toBeNull();
    expect(screen.queryByText(/Provisional|Approved/)).toBeNull();
    expect(screen.queryByTestId('dashboard-org-note')).toBeNull();
  });
});
