import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ResidualBadge } from './residual-badge';
import { WorkflowBadge } from './workflow-badge';

/** The period's workflow and balance states as badges from the shared tone maps (page 6 ruling 8; pages 9 and 10 reuse them). */
describe('WorkflowBadge / ResidualBadge', () => {
  it('workflow: word, tone from the period grid map, a glyph unless neutral', () => {
    const { rerender } = render(<WorkflowBadge state="draft" data-testid="badge" />);
    expect(screen.getByTestId('badge')).toHaveTextContent(/^Draft$/);
    expect(screen.getByTestId('badge')).toHaveAttribute('data-tone', 'neutral');
    expect(screen.getByTestId('badge').querySelector('svg')).toBeNull();
    rerender(<WorkflowBadge state="stale" data-testid="badge" />);
    expect(screen.getByTestId('badge')).toHaveTextContent('In review (inputs changed)');
    expect(screen.getByTestId('badge')).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByTestId('badge').querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    rerender(<WorkflowBadge state="approved" data-testid="badge" />);
    expect(screen.getByTestId('badge')).toHaveAttribute('data-tone', 'success');
  });

  it('residual: blocking states danger with a glyph, closed ones success, "—" when unknown', () => {
    const { rerender, container } = render(<ResidualBadge state="unaccounted" data-testid="badge" />);
    expect(screen.getByTestId('badge')).toHaveTextContent('Unaccounted');
    expect(screen.getByTestId('badge')).toHaveAttribute('data-tone', 'danger');
    expect(screen.getByTestId('badge').querySelector('svg')).not.toBeNull();
    rerender(<ResidualBadge state="balanced" data-testid="badge" />);
    expect(screen.getByTestId('badge')).toHaveAttribute('data-tone', 'success');
    rerender(<ResidualBadge state={null} data-testid="badge" />);
    expect(screen.queryByTestId('badge')).toBeNull();
    expect(container).toHaveTextContent(/^—$/);
  });
});
