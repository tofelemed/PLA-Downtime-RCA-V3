import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FigureStatus } from './figure-status';

/** Page 13 ruling 8: one status badge with tone, glyph and word; none under "Approved only", which the band says. */
describe('FigureStatus', () => {
  it('Provisional: warning tone, glyph and word', () => {
    render(<FigureStatus provisional testId="status" />);
    const badge = screen.getByTestId('figure-status');
    expect(badge).toHaveTextContent(/^Provisional$/);
    expect(badge).toHaveAttribute('data-tone', 'warning');
    expect(badge.querySelector('svg')).not.toBeNull();
  });

  it('Approved: success tone', () => {
    render(<FigureStatus provisional={false} testId="status" data={{ 'data-run-ids': 'run-1' }} />);
    const badge = screen.getByTestId('figure-status');
    expect(badge).toHaveTextContent(/^Approved$/);
    expect(badge).toHaveAttribute('data-tone', 'success');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(screen.getByTestId('status')).toHaveAttribute('data-run-ids', 'run-1');
  });

  it('approved only and not provisional: nothing', () => {
    const { container } = render(<FigureStatus provisional={false} approvedOnly testId="status" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('no ⓘ without info; cards not yet on card help keep it', () => {
    const { unmount } = render(<FigureStatus provisional testId="status" />);
    expect(screen.queryByRole('button')).toBeNull();
    unmount();
    render(<FigureStatus provisional testId="status" info="2 calculation runs" />);
    expect(screen.getByRole('button', { name: 'About Provisional figures' })).toBeInTheDocument();
  });
});
