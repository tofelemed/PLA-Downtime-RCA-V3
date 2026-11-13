import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { EventRcaChip } from './event-rca-chip';

const inRouter = (node: ReactNode) => render(<MemoryRouter>{node}</MemoryRouter>);

describe('EventRcaChip, opt-in recommendations link (page 21 Ask 21-2)', () => {
  it('a recommended event with `recommendedHref` is a link to the recommendations, with the exit glyph', () => {
    inRouter(<EventRcaChip rcaState="required" recommendedHref="/rca?tab=recommended" />);
    const chip = screen.getByTestId('event-rca-chip');
    expect(chip.tagName).toBe('A');
    expect(chip).toHaveAttribute('href', '/rca?tab=recommended');
    expect(screen.getByRole('link', { name: 'Investigation recommended: open the recommendations' })).toBe(chip);
    expect(chip.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(chip.querySelector('[data-tone="info"]')).not.toBeNull();
  });

  it('without it the recommended chip stays the plain info chip; a linked chip is unchanged', () => {
    const plain = inRouter(<EventRcaChip rcaState="required" />);
    expect(screen.getByTestId('event-rca-chip').tagName).not.toBe('A');
    expect(screen.getByTestId('event-rca-chip').textContent).toBe('Investigation recommended');
    plain.unmount();
    inRouter(<EventRcaChip rcaState="required" caseId="c9" recommendedHref="/rca?tab=recommended" />);
    expect(screen.getByTestId('event-rca-chip')).toHaveAttribute('href', '/rca/c9');
    expect(screen.getByTestId('event-rca-chip').textContent).toContain('Investigation linked');
  });
});
