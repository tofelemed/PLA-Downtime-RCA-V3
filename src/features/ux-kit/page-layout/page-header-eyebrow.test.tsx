import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PageHeader } from './page-header';

/** Owner page pattern (11 Nov 2026): the header is an eyebrow and the title only. */
describe('PageHeader eyebrow', () => {
  it('shows the eyebrow above the single h1 and keeps the full name as the tab title', () => {
    render(
      <MemoryRouter>
        <PageHeader eyebrow="Production loss analysis" title="Overview" />
      </MemoryRouter>,
    );
    const eyebrow = screen.getByText('Production loss analysis');
    const heading = screen.getByRole('heading', { level: 1, name: 'Overview' });
    expect(eyebrow.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(eyebrow).toHaveClass('uppercase', 'text-muted-foreground');
    expect(document.title.startsWith('Production loss analysis · Overview')).toBe(true);
  });

  it('without an eyebrow the header is unchanged', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Production plans" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Production plans' })).toBeInTheDocument();
    expect(document.title.startsWith('Production plans')).toBe(true);
  });

  it('a sub-page reads as one trail, the parent a plain link before the title (owner 13 Dec): no arrow, no breadcrumb trail', () => {
    render(
      <MemoryRouter initialEntries={['/approvals/plan/p1']}>
        <PageHeader parent={{ to: '/approvals', label: 'Pending approvals' }} title="Plan version 3" />
      </MemoryRouter>,
    );
    const parent = screen.getByRole('link', { name: 'Pending approvals' });
    expect(parent).toHaveAttribute('href', '/approvals');
    expect(parent).toHaveClass('no-underline');
    expect(parent.closest('div')).toContainElement(screen.getByRole('heading', { level: 1, name: 'Plan version 3' }));
    expect(parent.querySelector('svg')).toBeNull();
    expect(screen.queryByRole('navigation', { name: /breadcrumb/i })).toBeNull();
    expect(document.title.startsWith('Pending approvals · Plan version 3')).toBe(true);
  });
});
