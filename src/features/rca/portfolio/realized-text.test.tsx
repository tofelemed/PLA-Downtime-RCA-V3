import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import type { RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { RealizedLine } from './realized-text';

type Entry = RcaPortfolioRowView['realized'][number];
const text = (entry: Entry) => {
  const { container, unmount } = render(<RealizedLine entry={entry} />);
  const words = container.textContent;
  unmount();
  return words;
};

describe('page 23: the realised difference in words (ruling 23.8)', () => {
  it('recurrences with two decimals and the sign as sent', () => {
    expect(text({ metric: 'recurrences', difference: '3', cases: 1 })).toBe('3.00 recurrences · 1 investigation');
    expect(text({ metric: 'recurrences', difference: '-0.5', cases: 1 })).toBe('−0.50 recurrences · 1 investigation');
  });

  it('downtime as a duration, never seconds; the sign is never dropped', () => {
    expect(text({ metric: 'downtime_seconds', difference: '-3900', cases: 1 })).toBe('−1 h 05 min downtime · 1 investigation');
    expect(text({ metric: 'downtime_seconds', difference: '7200', cases: 2 })).toBe('2 h downtime · 2 investigations');
  });
});
