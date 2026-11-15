import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusIcon } from '@/lib/icons';
import { INTEGRATION_TONES, PRIORITY_TONES, RCA_CASE_STATUS_TONES } from './labels';
import { StatusBadge } from './status-badge';
import { toneOf } from './status-tone';
import { VersionStateBadge } from './version-state-badge';

describe('StatusBadge (C-2)', () => {
  it('always shows the words, marks the tone and keeps the icon decorative', () => {
    render(
      <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="badge">
        Provisional
      </StatusBadge>,
    );
    const badge = screen.getByTestId('badge');
    expect(badge).toHaveTextContent('Provisional');
    expect(badge).toHaveAttribute('data-tone', 'warning');
    expect(badge.className).toMatch(/text-warning/);
    expect(badge.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('stays on one line, so a badge in a narrow cell is never two lines high (UI review 2.2)', () => {
    render(<StatusBadge tone="neutral" data-testid="badge">Not in selection</StatusBadge>);
    expect(screen.getByTestId('badge')).toHaveClass('whitespace-nowrap');
  });

  it('lets a caller keep its own data-tone token', () => {
    render(<StatusBadge tone="success" data-tone="ok" data-testid="badge">Connected</StatusBadge>);
    expect(screen.getByTestId('badge')).toHaveAttribute('data-tone', 'ok');
    expect(screen.getByTestId('badge').className).toMatch(/text-success/);
  });

  it('one shared version-state badge: approved / published success, submitted info, others neutral', () => {
    const { rerender } = render(<VersionStateBadge state="published" />);
    expect(screen.getByTestId('version-state')).toHaveTextContent('Published');
    expect(screen.getByTestId('version-state')).toHaveAttribute('data-tone', 'success');
    rerender(<VersionStateBadge state="submitted" />);
    expect(screen.getByTestId('version-state')).toHaveAttribute('data-tone', 'info');
    rerender(<VersionStateBadge state="retired" />);
    expect(screen.getByTestId('version-state')).toHaveAttribute('data-tone', 'neutral');
  });

  it('the version badge carries the glyph of its tone; neutral states have none (page 9 ruling 13)', () => {
    const { rerender } = render(<VersionStateBadge state="approved" />);
    expect(screen.getByTestId('version-state')).toHaveAttribute('data-tone', 'success');
    expect(screen.getByTestId('version-state').querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    rerender(<VersionStateBadge state="submitted" />);
    expect(screen.getByTestId('version-state').querySelector('svg')).not.toBeNull();
    rerender(<VersionStateBadge state="draft" />);
    expect(screen.getByTestId('version-state')).toHaveAttribute('data-tone', 'neutral');
    expect(screen.getByTestId('version-state').querySelector('svg')).toBeNull();
    expect(screen.getByTestId('version-state')).toHaveTextContent('Draft');
  });

  it('opt-in inForce (UI review 51.4): "In force" takes the state badge’s place, the state kept in data-state', () => {
    const { rerender } = render(<VersionStateBadge state="approved" inForce />);
    expect(screen.queryByTestId('version-state')).toBeNull();
    expect(screen.getByTestId('in-force')).toHaveTextContent('In force');
    expect(screen.getByTestId('in-force')).toHaveAttribute('data-tone', 'success');
    expect(screen.getByTestId('in-force')).toHaveAttribute('data-state', 'approved');
    rerender(<VersionStateBadge state="approved" inForce={false} />);
    expect(screen.getByTestId('version-state')).toHaveTextContent('Approved');
    expect(screen.queryByTestId('in-force')).toBeNull();
  });
});

describe('domain tones (§5.8 warning vs alarm)', () => {
  it('maps priority, case status and console health; unmapped values stay neutral, never red', () => {
    // R-1 (owner D20): priority is classification, one neutral badge; Closure review waits for a decision (warning)
    expect(toneOf(PRIORITY_TONES, 'Critical')).toBe('neutral');
    expect(toneOf(PRIORITY_TONES, 'High')).toBe('neutral');
    expect(toneOf(PRIORITY_TONES, 'Medium')).toBe('neutral');
    expect(toneOf(RCA_CASE_STATUS_TONES, 'Closed')).toBe('success');
    expect(toneOf(RCA_CASE_STATUS_TONES, 'Closure Review')).toBe('warning');
    expect(toneOf(RCA_CASE_STATUS_TONES, 'Draft')).toBe('neutral');
    expect(toneOf(INTEGRATION_TONES, 'error')).toBe('danger');
    expect(toneOf(INTEGRATION_TONES, 'busy')).toBe('info');
    expect(toneOf(PRIORITY_TONES, 'Someday')).toBe('neutral');
    expect(toneOf(PRIORITY_TONES, null)).toBe('neutral');
  });
});
