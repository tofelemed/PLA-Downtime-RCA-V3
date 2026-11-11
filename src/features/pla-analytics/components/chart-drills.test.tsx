import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ChartDrills } from './chart-drills';

const ITEMS = [
  { key: 'availability', label: 'Availability', to: '/pla-analytics/losses?breakdown=loss-events&oee=availability' },
  { key: 'quality', label: 'Quality', to: { pathname: '/pla-analytics/reconciliation', search: '?periods=quality' } },
];

describe('ChartDrills (page 1 pattern, shared with page 4)', () => {
  it('shows the lead and one link per line or bar that leads somewhere, with the given test ids', () => {
    render(<MemoryRouter><ChartDrills lead="Show what is behind a line:" items={ITEMS} testId="trend-drills" itemTestId="trend-drill" /></MemoryRouter>);
    const row = screen.getByTestId('trend-drills');
    expect(row).toHaveTextContent(/^Show what is behind a line:/);
    const links = within(row).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Availability', 'Quality']);
    expect(links[0]).toHaveAttribute('href', ITEMS[0].to);
    expect(links[1]).toHaveAttribute('href', '/pla-analytics/reconciliation?periods=quality');
    expect(links.map((link) => [link.getAttribute('data-testid'), link.getAttribute('data-key')])).toEqual([['trend-drill', 'availability'], ['trend-drill', 'quality']]);
  });

  it('renders nothing when no line or bar leads anywhere', () => {
    const { container } = render(<MemoryRouter><ChartDrills lead="Show what is behind a bar:" items={[]} /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });
});
