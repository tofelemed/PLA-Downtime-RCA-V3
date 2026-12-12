import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CountRow, FigureRow } from './status-counts';

const ITEMS = [
  { key: 'draft', label: 'Draft', count: 37 },
  { key: 'in_review', label: 'In review', count: 0 },
  { key: 'none', label: 'Not calculated', count: 1 },
];

/** One neutral chip look for every count (page 6 ruling 7): a non-zero linked count is a link, zero is muted. */
describe('CountRow', () => {
  it('a non-zero linked count is a link in the action colour with its accessible name; zero is muted plain text', () => {
    render(<MemoryRouter initialEntries={['/x?units=u1']}><CountRow title="Workflow (43 periods)" testId="workflow-count" items={ITEMS} linked /></MemoryRouter>);
    const links = screen.getAllByTestId('workflow-count-link');
    expect(links.map((link) => link.getAttribute('data-key'))).toEqual(['draft', 'none']);
    expect(links[0].tagName).toBe('A');
    expect(links[0]).toHaveClass('text-primary', 'hover:underline');
    expect(links[0]).not.toHaveClass('underline');
    expect(links[0]).toHaveAccessibleName('List the 37 periods: Draft');
    expect(links[1]).toHaveAccessibleName('List the 1 period: Not calculated');
    expect(links[0].getAttribute('href')).toBe('/x?units=u1&periods=draft');
    const zero = screen.getAllByTestId('workflow-count').find((chip) => chip.getAttribute('data-key') === 'in_review') as HTMLElement;
    expect(zero.closest('a')).toBeNull();
    expect(zero).toHaveClass('text-muted-foreground');
    expect(zero).toHaveAttribute('data-count', '0');
    expect(zero).toHaveTextContent('In review: 0');
    expect(screen.getByText('Workflow (43 periods)')).toBeInTheDocument();
  });

  it('an unlinked row keeps every count plain, the data attributes kept', () => {
    render(<MemoryRouter><CountRow title="Age (not approved)" testId="age-count" items={ITEMS} /></MemoryRouter>);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    const chips = screen.getAllByTestId('age-count');
    expect(chips.map((chip) => [chip.getAttribute('data-key'), chip.getAttribute('data-count')])).toEqual([['draft', '37'], ['in_review', '0'], ['none', '1']]);
    expect(chips[0]).not.toHaveClass('text-muted-foreground');
  });

  it('a figure row holds a label and its figure in the same look', () => {
    render(<FigureRow title="Lowest coverage"><strong>62 %</strong></FigureRow>);
    expect(screen.getByText('Lowest coverage')).toBeInTheDocument();
    expect(screen.getByText('62 %')).toBeInTheDocument();
  });
});
