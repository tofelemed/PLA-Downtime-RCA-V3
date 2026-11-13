import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { STATES_ACCOUNTING_INFO } from '../components/states-header';
import { currentStopsHelp, DAY_GRAIN_HINT, eventListHelp, windowFiguresHelp, windowHint } from './event-hub-help';

const headings = (content: CardHelpContent) => content.sections.map((section) => section.heading);
const textOf = (content: CardHelpContent) => renderToStaticMarkup(<>{content.sections.map((section) => <div key={section.heading}>{section.text}{section.terms?.map((term) => <p key={term.term}>{term.term} {term.text}</p>)}</div>)}</>);

describe('page 29: card helps (ruling 11)', () => {
  it('window figures: parts in order, the eyebrow, the basis per status and plant', () => {
    const help = windowFiguresHelp({ runs: 31, provisional: true, declared: true });
    expect(help.eyebrow).toBe('Event Hub');
    expect([help.title, currentStopsHelp().title, eventListHelp({ declared: false, dayGrain: false }).title]).toEqual(['About window figures', 'About current stops', 'About the event list']);
    expect(headings(help)).toEqual(['What it shows', 'Figures', 'Why the list can differ', 'Where the figures lead', 'Data basis']);
    const text = textOf(help);
    expect(text).toContain('micro-stops included');
    expect(text).toContain('Production loss days to code');
    expect(text).not.toContain('Stops to code');
    expect(text).toContain('Provisional: draft revisions are included · based on 31 calculation runs');
    const computed = textOf(windowFiguresHelp({ runs: 1, provisional: false, declared: false }));
    expect(computed).toContain('Stops to code');
    expect(computed).not.toContain('Production loss days to code');
    expect(computed).toContain('Approved: every period counted is approved · based on 1 calculation run.');
  });

  it('current stops: parts in order, live and not limited to the window', () => {
    const help = currentStopsHelp();
    expect(headings(help)).toEqual(['What it shows', 'On each card', 'What you can do']);
    expect(textOf(help)).toContain('whatever the window. Refreshed every 30 seconds.');
  });

  it('event list: parts in order; States keeps the accounting sentence word for word; the window sentences', () => {
    const help = eventListHelp({ declared: true, dayGrain: true });
    expect(headings(help)).toEqual(['What it shows', 'Columns', 'Selection', 'Window', 'Who can change events']);
    const text = textOf(help);
    expect(text).toContain(STATES_ACCOUNTING_INFO);
    expect(text).toContain('Declared loss (t)');
    expect(text).toContain(`Shifts are listed for one unit at a time. ${DAY_GRAIN_HINT}`);
    const computed = textOf(eventListHelp({ declared: false, dayGrain: false }));
    expect(computed).not.toContain('Declared loss (t)');
    expect(computed).not.toContain(DAY_GRAIN_HINT);
  });

  it('the window select description: the shift sentence by unit count, then the day-grain one', () => {
    expect(windowHint(0, false)).toBe('Choose one unit to pick a shift.');
    expect(windowHint(2, true)).toBe(`Shifts are listed for one unit at a time. ${DAY_GRAIN_HINT}`);
    expect(windowHint(1, true)).toBe('This plant accounts losses by production day, so windows shorter than a day are not offered.');
    expect(windowHint(1, false)).toBeNull();
  });

  it('no internal words on screen', () => {
    const all = [windowFiguresHelp({ runs: 2, provisional: true, declared: true }), currentStopsHelp(), eventListHelp({ declared: true, dayGrain: true })].map(textOf).join(' ');
    expect(all).not.toMatch(/\b(server|payload|slice|bucket|engine|upsert)\b/i);
  });
});
