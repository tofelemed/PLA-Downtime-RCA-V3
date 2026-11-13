import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { drillHelp, reasonHelp } from './reason-help';

const headings = (help: CardHelpContent) => help.sections.map((section) => section.heading);
const textOf = (help: CardHelpContent) =>
  help.sections
    .flatMap((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])])
    .filter((part): part is string => typeof part === 'string')
    .join('\n');

const SCREEN_WORDS = /\b(server|slice|bucket|payload|engine)\b/i;
const BASIS = 'Include drafts · 42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 10 Nov 23:40';
/** The stops list's former ⓘ (`drill-events.tsx` before page 15), word for word. */
const DRILL_INFO =
  'Stops of the same units, window and schedule class coded in this reason. Frequency counts stop occurrences starting in the window; durations are allocated, so an overlapping stop shares its time with the other causes.';

describe('Downtime reasons help (page 15 rulings 9, 23, 24)', () => {
  it('parts in order, the data basis last; the title names the measure', () => {
    const help = reasonHelp({ metric: 'duration', basis: BASIS });
    expect(help.title).toBe('About Downtime by reason');
    expect(help.eyebrow).toBe('Downtime analysis');
    expect(headings(help)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Where the rows lead', 'Micro-stops', 'When figures are missing', 'Data basis']);
    expect(help.sections.at(-1)?.text).toBe(`${BASIS}.`);
    expect(reasonHelp({ metric: 'frequency', basis: null }).title).toBe('About Stops by reason');
    expect(headings(reasonHelp({ metric: 'frequency', basis: null }))).not.toContain('Data basis');
  });

  it('micro-stops and totals: the ranking is not Total downtime; the threshold source, no value', () => {
    const text = textOf(reasonHelp({ metric: 'duration', basis: BASIS }));
    for (const phrase of ['Total downtime minus Micro-stops', 'calendar window, including time outside the schedule', 'per unit and asset class', 'process trips', 'Cumulative reaches 100 %', 'All schedule classes unless one is chosen']) {
      expect(text).toContain(phrase);
    }
    expect(text).not.toMatch(/60 s|60 seconds/);
    expect(text).not.toMatch(SCREEN_WORDS);
  });
});

describe('Stops list help (page 15 rulings 19, 20)', () => {
  it('parts in order, titled with the list', () => {
    const help = drillHelp({ label: 'Not coded' });
    expect(help.title).toBe('About Stops · Not coded');
    expect(headings(help)).toEqual(['What it shows', 'Filters it carries', 'Coding from here']);
  });

  it('keeps the old ⓘ word for word and says which filters the list carries', () => {
    const text = textOf(drillHelp({ label: 'Not coded' }));
    expect(text).toContain(DRILL_INFO);
    expect(text).toContain('does not carry products, shifts, crews');
    expect(text).toContain('overlapping the window');
    expect(text).not.toMatch(SCREEN_WORDS);
  });
});
