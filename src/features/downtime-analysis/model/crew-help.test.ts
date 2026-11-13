import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { crewHelp } from './crew-help';

const textOf = (help: CardHelpContent) =>
  help.sections
    .flatMap((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])])
    .filter((part): part is string => typeof part === 'string')
    .join('\n');

/** The crew card's former ⓘ (`crew-comparison.tsx` before page 16), word for word. */
const CREW_INFO = 'Crew of the shift each period belongs to; periods without a crew rotation are “No crew”.';
const BASIS = 'Include drafts · 42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 12 Nov 02:28';

/** Page 16 rulings 9, 13, 19 and 21: one help for the crew card. */
describe('crew comparison help', () => {
  it('parts in order', () => {
    const help = crewHelp({ basis: BASIS });
    expect(help.title).toBe('About Crew comparison');
    expect(help.eyebrow).toBe('Downtime analysis');
    expect(help.sections.map((section) => section.heading)).toEqual([
      'What it shows', 'How the figures fit together', 'Figures', 'Where the rows lead', 'When figures are missing', 'Data basis',
    ]);
    expect(help.sections.at(-1)?.text).toBe(`${BASIS}. The time trend and Export period summary use the same snapshot.`);
    expect(crewHelp({ basis: null }).sections.map((section) => section.heading)).not.toContain('Data basis');
  });

  it('crew', () => {
    const text = textOf(crewHelp({ basis: BASIS }));
    for (const phrase of [CREW_INFO, 'Causes & Pareto › Downtime reasons', 'No stop list filters by crew yet', 'read the two together', 'Periods without a crew rotation: no filter for them', 'per unit and asset class']) {
      expect(text).toContain(phrase);
    }
    expect(text).not.toMatch(/60 s|60 seconds/);
    expect(text).not.toMatch(/\b(server|slice|bucket|payload|engine)\b/i);
  });
});
