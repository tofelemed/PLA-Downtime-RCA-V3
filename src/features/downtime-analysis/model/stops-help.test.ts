import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { STATES_ACCOUNTING_INFO } from '@/features/event-hub/components/states-header';
import { stopRecordsHelp } from './stop-records-help';
import { stopTimelineHelp } from './stop-timeline-help';

const headings = (help: CardHelpContent) => help.sections.map((section) => section.heading);
const textOf = (help: CardHelpContent) =>
  help.sections
    .flatMap((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])])
    .filter((part): part is string => typeof part === 'string')
    .join('\n');

const RECORDS_PARTS = ['What it shows', 'How the list fits the figures', 'Columns', 'What the list follows', 'Where the rows lead', 'Micro-stops', 'When rows are missing'];
const SCREEN_WORDS = /\b(server|slice|bucket|payload|engine)\b/i;

describe('Stop records help (ruling 5)', () => {
  it('parts in order; Declared plant only on a declared plant', () => {
    const computed = stopRecordsHelp({ declared: false });
    expect(computed.title).toBe('About Stop records');
    expect(computed.eyebrow).toBe('Downtime analysis');
    expect(headings(computed)).toEqual(RECORDS_PARTS);
    expect(headings(stopRecordsHelp({ declared: true }))).toEqual([...RECORDS_PARTS, 'Declared plant']);
  });

  it('the basis of the list: overlap, carry-in, own duration, impact, what it follows, quarantine', () => {
    const text = textOf(stopRecordsHelp({ declared: true }));
    for (const phrase of [
      'overlaps the window', 'periods starting in it', 'carry-in', 'not the part inside the window', 'never adds them', 'partial impact',
      'Equivalent downtime', 'units, window and schedule class', 'products, shifts, crews', 'quarantine', 'stops carry no lost tonnes',
    ]) {
      expect(text).toContain(phrase);
    }
    expect(text).toContain(STATES_ACCOUNTING_INFO);
    expect(text).not.toMatch(SCREEN_WORDS);
  });

  it('micro-stops: the source, no value', () => {
    const text = textOf(stopRecordsHelp({ declared: false }));
    expect(text).toContain('per unit and asset class');
    expect(text).toContain('process trips');
    expect(text).not.toMatch(/60 s|60 seconds/);
  });
});

describe('Stop timeline help (ruling 5)', () => {
  it('parts in order', () => {
    const help = stopTimelineHelp({ dayStart: '06:00' });
    expect(help.title).toBe('About Stop timeline');
    expect(headings(help)).toEqual(['What it shows', 'How to read it', 'Classes', 'What it follows', 'Where the bars lead', 'When stops are missing']);
  });

  it('stops, not unit states; the partial drawing; the drawing rules; no zoom', () => {
    const text = textOf(stopTimelineHelp({ dayStart: '06:00' }));
    for (const phrase of ['stops, not unit states', 'Unit state', '500', 'not drawn yet', 'Hatched', 'Not drawn yet', 'none of its stops is loaded yet', 'Outlined', 'no stop was recorded', 'start at 06:00', 'Not classified']) {
      expect(text).toContain(phrase);
    }
    expect(text).not.toMatch(/zoom/i);
    expect(text).not.toMatch(SCREEN_WORDS);
  });

  it('a 00:00 day start is a production day like any other; no day start is said, never midnight (Task 1.8b)', () => {
    expect(textOf(stopTimelineHelp({ dayStart: '00:00' }))).toContain('ticks mark production days, which start at 00:00');
    expect(textOf(stopTimelineHelp({ dayStart: null }))).toContain('once the plant’s production day start is configured');
  });
});
