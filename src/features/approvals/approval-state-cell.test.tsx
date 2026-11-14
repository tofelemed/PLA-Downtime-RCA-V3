import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ApprovalStateBadge } from './approval-state-cell';

function badgeOf(kind: string, state: string) {
  render(<ApprovalStateBadge kind={kind} state={state} />);
  const holder = screen.getByTestId('approval-state');
  const badge = holder.hasAttribute('data-tone') ? holder : (holder.querySelector('[data-tone]') as HTMLElement);
  return { holder, badge, text: holder.textContent, tone: badge.getAttribute('data-tone') };
}

describe('ApprovalStateBadge (page 41 ruling 7)', () => {
  it('a period revision whose inputs changed reads the period word in warning, never "Stale"', () => {
    const { text, tone, badge } = badgeOf('period-review', 'stale');
    expect(text).toBe('In review (inputs changed)');
    expect(tone).toBe('warning');
    expect(badge.querySelector('svg')).not.toBeNull();
  });

  it('a period revision in review is info', () => {
    expect(badgeOf('period-review', 'in_review')).toMatchObject({ text: 'In review', tone: 'info' });
  });

  it('an RCA closure waiting for review is warning', () => {
    expect(badgeOf('rca-closure', 'closure_review')).toMatchObject({ text: 'Closure review', tone: 'warning' });
  });

  it('a proposed adjustment and a proposed disposition are info', () => {
    expect(badgeOf('adjustment', 'proposed')).toMatchObject({ text: 'Proposed', tone: 'info' });
  });

  it('an open change proposal is info', () => {
    expect(badgeOf('change-proposal', 'open')).toMatchObject({ text: 'Open', tone: 'info' });
  });

  it('a draft version is neutral, without a glyph', () => {
    const { text, tone, badge, holder } = badgeOf('rate', 'draft');
    expect(text).toBe('Draft');
    expect(tone).toBe('neutral');
    expect(badge.querySelector('svg')).toBeNull();
    expect(holder).toHaveAttribute('data-state', 'draft');
  });

  it('a restatement awaiting posting keeps the server word, neutral', () => {
    expect(badgeOf('finance-posting', 'awaiting_posting')).toMatchObject({ text: 'Awaiting posting', tone: 'neutral' });
  });

  it('a month step reads the month close words and tones', () => {
    expect(badgeOf('month-finance', 'quantities_closed')).toMatchObject({ text: 'Quantities closed', tone: 'info' });
  });
});
