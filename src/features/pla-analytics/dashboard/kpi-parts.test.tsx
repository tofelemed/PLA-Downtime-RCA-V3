import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { KpiInfo } from './kpi-info';
import { KpiTile } from './kpi-tile';

describe('KPI parts (owner rules, 11 Nov 2026)', () => {
  it('an explanation opens from a small "?" toggletip in a thin ring, not an icon', () => {
    render(<KpiInfo label="Plan target" text="Planned production" />);
    const button = screen.getByRole('button', { name: 'About Plan target' });
    expect(button.querySelector('svg')).toBeNull();
    const ring = button.querySelector('span');
    expect(ring).toHaveClass('rounded-full', 'border', 'font-normal', "before:content-['?']");
    // drawn by CSS: the "?" is not part of the tile's text
    expect(button).toHaveTextContent('');
  });

  it('a KPI tile drills down to the rows behind it', () => {
    render(
      <MemoryRouter>
        <KpiTile spec={{ title: 'Plan target', info: 'Planned production' }} value="1,392.00 t" testId="tile" drill={{ to: '/pla-analytics/statement?units=u1', label: 'Per day' }} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Per day ↗' })).toHaveAttribute('href', '/pla-analytics/statement?units=u1');
  });

  it('a tile without a drill has no link', () => {
    render(<KpiTile spec={{ title: 'Quality', info: 'Good / total' }} value="99.2 %" testId="tile" />);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
