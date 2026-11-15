import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { legendText } from '@/features/ux-kit/chart-legend';

describe('dashboard chart labels', () => {
  it('draws legend text in the chart text token, never the series colour (Traverse §6)', () => {
    render(<>{legendText('Not classified')}</>);
    expect(screen.getByText('Not classified')).toHaveStyle({ color: 'var(--traverse-text-secondary)' });
  });
});
