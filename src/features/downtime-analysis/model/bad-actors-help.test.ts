import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { badActorsHelp } from './bad-actors-help';

const headings = (help: CardHelpContent) => help.sections.map((section) => section.heading);
const textOf = (help: CardHelpContent) =>
  help.sections
    .flatMap((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])])
    .filter((part): part is string => typeof part === 'string')
    .join('\n');

const SCREEN_WORDS = /\b(server|slice|bucket|payload|engine)\b/i;
const BASIS = 'Include drafts · 42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 10 Nov 23:40';
/** The card's former ⓘ (`bad-actors.tsx` before page 15), word for word. */
const ALLOCATION_INFO = 'Allocated: overlapping stops of several assets share each moment, so asset totals add up to the unit downtime. Stops without an asset are listed as “No asset”.';

describe('Downtime by asset help (page 15 rulings 9, 21; page 21 Ask S2)', () => {
  it('parts in order, the data basis last', () => {
    const help = badActorsHelp({ basis: BASIS, withExport: true });
    expect(help.title).toBe('About downtime by asset');
    expect(headings(help)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Where the rows lead', 'When figures are missing', 'Data basis']);
    expect(help.sections.at(-1)?.text).toContain('Export period summary');
    expect(badActorsHelp({ basis: BASIS, withExport: false }).sections.at(-1)?.text).not.toContain('Export');
  });

  it('the allocation note word for word first in How the figures fit together; allocated, not own outage time', () => {
    const fit = badActorsHelp({ basis: null, withExport: false }).sections.find((section) => section.heading === 'How the figures fit together');
    expect(fit?.lines?.[0]).toBe(ALLOCATION_INFO);
    const text = textOf(badActorsHelp({ basis: BASIS, withExport: true }));
    expect(text).toContain('not its own outage time');
    expect(text).toContain('Stops with no asset: no list of their own');
    expect(text).toContain('Asset reliability › Bad actors is a different list');
    expect(text).not.toMatch(SCREEN_WORDS);
  });
});
