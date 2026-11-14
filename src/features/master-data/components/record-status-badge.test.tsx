import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CodeStatusBadge } from '@/features/codes-admin/codes/code-status-badge';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { RecordStatusBadge } from './record-status-badge';

/** Pages 43–63 C-2, design system §13 rule 5: one status, one word, one colour — "Active" is info with its glyph. */
describe('record status words', () => {
  it('Active is the info tone with the info glyph', () => {
    render(<RecordStatusBadge retired={false} />);
    const badge = screen.getByText('Active');
    expect(badge).toHaveAttribute('data-tone', 'info');
    expect(badge.querySelector('svg.lucide-info')).not.toBeNull();
    expect(badge.querySelector('svg.lucide-circle-check')).toBeNull();
  });

  it('Retired is neutral, with no glyph', () => {
    render(<RecordStatusBadge retired />);
    const badge = screen.getByText('Retired');
    expect(badge).toHaveAttribute('data-tone', 'neutral');
    expect(badge.querySelector('svg')).toBeNull();
  });

  it('a code’s status reads the same words and tones (Codes & failures)', () => {
    const { rerender } = render(<CodeStatusBadge active />);
    expect(screen.getByText('Active')).toHaveAttribute('data-tone', 'info');
    rerender(<CodeStatusBadge active={false} />);
    expect(screen.getByText('Retired')).toHaveAttribute('data-tone', 'neutral');
  });

  it('a version in force is success with its glyph', () => {
    render(<InForceBadge />);
    const badge = screen.getByTestId('in-force');
    expect(badge).toHaveTextContent('In force');
    expect(badge).toHaveAttribute('data-tone', 'success');
    expect(badge.querySelector('svg.lucide-circle-check')).not.toBeNull();
  });
});
