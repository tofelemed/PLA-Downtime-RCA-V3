import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ToleranceView } from '@/api/v2/types/reconciliation';
import { ToleranceBadge } from './tolerance-badge';

type Justification = NonNullable<ToleranceView['justification']>;

const JUSTIFICATION = {
  found: true, reviewOverdue: false, valueMatchesExpandedUncertainty: true, expandedUncertainty: '8.48528137', combinedStandardUncertainty: '4.24264069', coverageFactor: '2',
  uom: 't', boundary: 'reactor_outlet', calibrationRef: 'CAL-FT101', reviewDueAt: '2026-10-01T00:00:00.000Z',
} as unknown as Justification;
const tolerance = (justification: Partial<Justification>) => ({ mode: 'absolute', value: 8.485, justification: { ...JUSTIFICATION, ...justification } }) as unknown as ToleranceView;
const badgeTone = () => screen.getByText(/^Tolerance:/).closest('[data-tone]');

/** Owner D17: a budget past its review is overdue, a warning; a missing budget or a value no longer equal to U is a failed check. */
describe('tolerance justification tone', () => {
  it('a budget past its review is a warning, its line in the warning tone', () => {
    render(<ToleranceBadge tolerance={tolerance({ reviewOverdue: true })} timezone="Asia/Tehran" />);
    expect(badgeTone()).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByText('The budget is past its review date.')).toHaveClass('text-warning');
  });

  it('a value that no longer equals the expanded uncertainty stays a failed check (danger)', () => {
    render(<ToleranceBadge tolerance={tolerance({ reviewOverdue: true, valueMatchesExpandedUncertainty: false })} timezone="Asia/Tehran" />);
    expect(badgeTone()).toHaveAttribute('data-tone', 'danger');
  });

  it('a justified, reviewed budget is neutral', () => {
    render(<ToleranceBadge tolerance={tolerance({})} timezone="Asia/Tehran" />);
    expect(badgeTone()).toHaveAttribute('data-tone', 'neutral');
  });
});
