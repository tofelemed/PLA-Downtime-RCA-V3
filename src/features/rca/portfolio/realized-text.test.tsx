import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import type { RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { RealizedLine } from './realized-text';

type Entry = RcaPortfolioRowView['realized'][number];
const text = (entry: Entry) => {
  const { container, unmount } = render(<RealizedLine entry={entry} />);
  const words = container.textContent ?? '';
  unmount();
  return words;
};

describe('page 23: the realised difference in words (controller ruling F3b: the word carries the sign)', () => {
  it('recurrences: the magnitude with at most two decimals, "fewer" when better than the baseline, "more" when worse', () => {
    expect(text({ metric: 'recurrences', difference: '0.0111', cases: 1 })).toBe('0.01 fewer recurrences than expected · 1 investigation');
    expect(text({ metric: 'recurrences', difference: '3', cases: 1 })).toBe('3 fewer recurrences than expected · 1 investigation');
    expect(text({ metric: 'recurrences', difference: '-0.5', cases: 1 })).toBe('0.5 more recurrences than expected · 1 investigation');
  });

  it('downtime as a duration, never seconds: "less" when better, "more" when worse', () => {
    expect(text({ metric: 'downtime_seconds', difference: '-3900', cases: 1 })).toBe('1 h 05 min more downtime than expected · 1 investigation');
    expect(text({ metric: 'downtime_seconds', difference: '7200', cases: 2 })).toBe('2 h less downtime than expected · 2 investigations');
  });

  it('exactly zero reads "As expected"; no minus ever appears', () => {
    expect(text({ metric: 'recurrences', difference: '0', cases: 1 })).toBe('As expected · 1 investigation');
    expect(text({ metric: 'downtime_seconds', difference: '0', cases: 2 })).toBe('As expected · 2 investigations');
    for (const difference of ['-0.5', '-3900', '-0.0111']) {
      for (const metric of ['recurrences', 'downtime_seconds'] as const) {
        const words = text({ metric, difference, cases: 1 });
        expect(words).not.toContain('−');
        expect(words).not.toContain('-');
      }
    }
  });
});
