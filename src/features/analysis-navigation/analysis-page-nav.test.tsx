import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AnalysisPageNav } from './analysis-page-nav';

const PAGES = [
  { path: '/pla-analytics', label: 'Overview' },
  { path: '/pla-analytics/statement', label: 'Accounting statement' },
];

/** Skill §13 rule 7: a selected tab is surface.selected with action.primary text (was a solid primary pill). */
describe('AnalysisPageNav', () => {
  it('marks the current page as the selected tab with the design-system selection', () => {
    render(
      <MemoryRouter initialEntries={['/pla-analytics?units=u1']}>
        <AnalysisPageNav label="Production loss analysis pages" pages={PAGES} />
      </MemoryRouter>,
    );
    const current = screen.getByRole('link', { name: 'Overview' });
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(current).toHaveClass('bg-surface-selected', 'text-action-primary', 'font-semibold');
    expect(current).not.toHaveClass('bg-primary');
    const other = screen.getByRole('link', { name: 'Accounting statement' });
    expect(other).not.toHaveAttribute('aria-current');
    expect(other).toHaveClass('text-muted-foreground');
  });

  it('below 640 px the tab row is one line that scrolls sideways; from 640 px it wraps (UI review X2)', () => {
    render(
      <MemoryRouter initialEntries={['/pla-analytics']}>
        <AnalysisPageNav label="Production loss analysis pages" pages={PAGES} />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Production loss analysis pages' });
    expect(nav).toHaveClass('flex-nowrap', 'overflow-x-auto', 'sm:flex-wrap');
    for (const link of screen.getAllByRole('link')) expect(link).toHaveClass('shrink-0', 'whitespace-nowrap');
  });
});
