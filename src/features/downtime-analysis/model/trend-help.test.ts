import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { trendHelp, trendTitle } from './trend-help';

const textOf = (help: CardHelpContent) =>
  help.sections.map((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])].join('\n')).join('\n');

/** Page 13 rulings 19, 20 and 26: the trend names its measure and grain; one help dialog says what the bars hold. */
describe('trend title and help', () => {
  it('the title names the measure and the grain', () => {
    expect(trendTitle('s', 'day')).toBe('Downtime by day');
    expect(trendTitle('count', 'shift')).toBe('Stops by shift');
    expect(trendTitle('s', 'month')).toBe('Downtime by month');
  });

  it('trend help', () => {
    const help = trendHelp({ grain: 'day', basis: 'Same calculation runs as the Downtime summary · as of 12 Nov 02:28.' });
    const text = textOf(help);
    expect(help.eyebrow).toBe('Downtime analysis');
    expect(help.sections.map((section) => section.heading)).toEqual([
      'What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'When figures are missing', 'Data basis',
    ]);
    expect(text).toContain('Total downtime minus Micro-stops');
    expect(text).toContain('whole window, not one day');
    expect(text).toContain('the axis lists only days with figures');
    expect(text).toContain('Same calculation runs as the Downtime summary');
    expect(text).not.toMatch(/server|bucket|slice|payload|engine/i);
  });

  it('speaks of the chosen grain', () => {
    const text = textOf(trendHelp({ grain: 'shift', basis: null }));
    expect(text).toContain('the axis lists only shifts with figures');
    expect(text).toContain('whole window, not one shift');
  });
});
