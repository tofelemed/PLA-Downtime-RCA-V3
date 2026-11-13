import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { lostProductionHelp } from './lost-production-help';

const headings = (help: CardHelpContent) => help.sections.map((section) => section.heading);
const textOf = (help: CardHelpContent) =>
  help.sections
    .flatMap((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])])
    .filter((part): part is string => typeof part === 'string')
    .join('\n');

const SCREEN_WORDS = /\b(server|slice|bucket|payload|engine)\b/i;
const BASIS = 'Plan ledger · Include drafts · 42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 10 Nov 23:40';
/** The card's former ⓘ (`lost-production-pareto.tsx` before page 15), word for word. */
const LEDGER_INFO = 'Availability losses of the plan ledger: approved lines where the period is approved, else its current calculation.';

describe('Lost production help (page 15 rulings 9, 14–17, 22)', () => {
  it('parts in order; Declared accounting only on a declared plant; the data basis last', () => {
    const computed = lostProductionHelp({ declared: false, basis: BASIS });
    expect(computed.title).toBe('About lost production by stop reason');
    expect(computed.eyebrow).toBe('Downtime analysis');
    expect(headings(computed)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Where the rows lead', 'When figures are missing', 'Data basis']);
    expect(headings(lostProductionHelp({ declared: true, basis: null }))).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Where the rows lead', 'Declared accounting', 'When figures are missing']);
  });

  it('starts with the old ⓘ word for word', () => {
    const [first] = lostProductionHelp({ declared: false, basis: BASIS }).sections;
    expect(typeof first.text === 'string' && first.text.startsWith(LEDGER_INFO)).toBe(true);
  });

  it('basis words: not the statement total, the whole of Share, the rows without a link, where to investigate', () => {
    const text = textOf(lostProductionHelp({ declared: false, basis: BASIS }));
    for (const phrase of ['not the Accounting statement’s gross attributed loss', 'Share and Cumulative are of the total of all groups', 'Manual loss lines with no event: nothing to open', 'Manual line, no event', 'On Downtime reasons and Assets / bad actors']) {
      expect(text).toContain(phrase);
    }
    expect(text).not.toMatch(SCREEN_WORDS);
  });

  it('owner 2026-11-13: on a declared plant the rows lead to the production loss events of the reason, not to stops', () => {
    const lead = lostProductionHelp({ declared: true, basis: null }).sections.find((section) => section.heading === 'Where the rows lead');
    const words = JSON.stringify(lead);
    expect(words).toContain('production loss events of that reason');
    expect(words).toContain('uncoded production loss events');
    expect(words).not.toContain('the stops coded in that reason');
    expect(JSON.stringify(lostProductionHelp({ declared: false, basis: null }).sections.find((section) => section.heading === 'Where the rows lead'))).toContain('the stops coded in that reason');
  });

  it('the declared part names the stops cross-check', () => {
    const declared = lostProductionHelp({ declared: true, basis: null }).sections.find((section) => section.heading === 'Declared accounting');
    expect(declared?.text).toContain('stops cross-check');
  });

  /** Screenshot check F3: a declared plant has availability loss lines, from its declared production loss events. */
  it('a declared plant: the lines come from the declared production loss events, never "empty by construction"', () => {
    const help = lostProductionHelp({ declared: true, basis: null });
    const declared = help.sections.find((section) => section.heading === 'Declared accounting');
    expect(declared?.text).toBe(
      'This plant declares its losses: the loss lines here come from the production loss events the OT system declares, by their reasons; stops add no loss line of their own. Each period page shows the stops cross-check (stop time × planned rate) beside the declared shortfall; it is never a loss line. Downtime reasons ranks stopped time and stop count.',
    );
    const text = textOf(help);
    expect(text).not.toMatch(/empty by construction/);
    expect(text).not.toContain('stopped time × planned rate');
    expect(text).toContain('No declared availability loss in this window');
    expect(text).not.toContain('No availability losses in this scope');
  });

  it('a computed plant keeps the stop rule and its own empty text', () => {
    const text = textOf(lostProductionHelp({ declared: false, basis: null }));
    expect(text).toContain('stopped time × planned rate');
    expect(text).toContain('No availability losses in this scope');
    expect(text).not.toContain('No declared availability loss in this window');
  });
});
