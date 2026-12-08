import { describe, expect, it } from 'vitest';
import type { HelpSection } from '@/features/ux-kit/card-help';
import { economicHelp } from './economic-help';
import { lossValueHelp } from './valuation-help';

const headings = (sections: readonly HelpSection[]) => sections.map((section) => section.heading);
const sectionOf = (sections: readonly HelpSection[], heading: string) => sections.find((section) => section.heading === heading);
const termOf = (sections: readonly HelpSection[], heading: string, term: string) => String(sectionOf(sections, heading)?.terms?.find((entry) => entry.term === term)?.text ?? '');
/** Every word of a help as one string (info, texts, lines and terms), to read what it says. */
const textOf = ({ info, help }: { info: string; help: { sections: readonly HelpSection[] } }) =>
  [info, ...help.sections.map((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])].join(' '))].join(' ');

const COMPUTED = { metric: 'margin', ledger: 'plan', isDeclared: false, approvedOnly: false } as const;
const PARTS = ['How the figures fit together', 'Figures', 'Where the figures lead', 'Valuation view and currency', 'Ledger and revisions', 'When figures are missing'];
const DECLARED_PARTS = [...PARTS.slice(0, 5), 'Declared accounting', 'When figures are missing'];

describe('loss value help (page 7 ruling 15)', () => {
  it('loss value help has its parts in order', () => {
    const { info, help } = lossValueHelp(COMPUTED);
    expect(info).toContain('Contribution margin');
    expect(headings(help.sections)).toEqual(PARTS);
    expect(headings(lossValueHelp({ ...COMPUTED, isDeclared: true }).help.sections)).toEqual(DECLARED_PARTS);
    expect(headings(help.sections)).not.toContain('Data basis');
    expect(headings(help.sections)).not.toContain('What it shows');
  });

  it('both valuation cards title their help "About loss valuation" (the card title is hidden; batch B1 check)', () => {
    expect(lossValueHelp(COMPUTED).help.title).toBe('About loss valuation');
    expect(economicHelp({ ledger: 'plan', isDeclared: false, approvedOnly: false }).help.title).toBe('About loss valuation');
  });

  it('never points to a currency choice', () => {
    for (const help of [lossValueHelp(COMPUTED), economicHelp({ ledger: 'plan', isDeclared: false, approvedOnly: false })]) {
      const text = textOf(help);
      expect(text).not.toMatch(/page header|follows the choice/);
      expect(text).toContain('US dollars');
      expect(text).toMatch(/converts nothing|nothing is converted/);
    }
  });

  it('names the three cost views and that views are never added', () => {
    const text = String(sectionOf(lossValueHelp(COMPUTED).help.sections, 'Valuation view and currency')?.text);
    for (const words of ['Contribution margin', 'Standard cost', 'Operational cost', 'never added together']) expect(text).toContain(words);
  });

  it('states what the total covers', () => {
    const lines = (sectionOf(lossValueHelp(COMPUTED).help.sections, 'How the figures fit together')?.lines ?? []).join(' ');
    expect(lines).toContain('Recovery is not subtracted');
    expect(lines).toContain('neither the accounting statement’s nor the loss tree’s figure');
    expect(lines).toContain('Idle time with no demand carries no value');
    expect(lines).toContain('units the plant total counts');
  });

  it('ledger part per ledger', () => {
    const plan = String(sectionOf(lossValueHelp(COMPUTED).help.sections, 'Ledger and revisions')?.text);
    expect(plan).toContain('keep the values stored when they were approved');
    expect(plan).not.toContain('always the calculation’s values');
    expect(plan).toContain('Approved revision, else the open draft (provisional)');
    const capacity = String(sectionOf(lossValueHelp({ ...COMPUTED, ledger: 'capacity', approvedOnly: true }).help.sections, 'Ledger and revisions')?.text);
    expect(capacity).toContain('always the calculation’s values');
    expect(capacity).toContain('Approved revisions only');
  });

  it('where the figures lead', () => {
    const { sections } = lossValueHelp(COMPUTED).help;
    expect(termOf(sections, 'Where the figures lead', 'A unit')).toContain('lost quantities, not values');
    expect(termOf(sections, 'Where the figures lead', 'Total')).toContain('No link of its own');
    expect(termOf(sections, 'Figures', 'Value (USD) · Contribution margin')).toContain('cash forgone');
  });

  it('the declared part says what a declared value prices and that there is no capacity ledger', () => {
    const declared = String(sectionOf(lossValueHelp({ ...COMPUTED, isDeclared: true }).help.sections, 'Declared accounting')?.text);
    expect(declared).toContain('share of the day’s shortfall');
    expect(declared).toContain('no capacity ledger');
  });
});

describe('economic help (page 7 rulings 12, 13, 15, 17)', () => {
  const help = economicHelp({ ledger: 'plan', isDeclared: false, approvedOnly: false });

  it('has the same parts in order, with Declared accounting only on a declared plant', () => {
    expect(headings(help.help.sections)).toEqual(PARTS);
    expect(headings(economicHelp({ ledger: 'plan', isDeclared: true, approvedOnly: false }).help.sections)).toEqual(DECLARED_PARTS);
  });

  it('economic help explains the parts in plain words', () => {
    const lines = (sectionOf(help.help.sections, 'How the figures fit together')?.lines ?? []).join(' ');
    for (const words of ['only when demand was not met', 'Scrap →', 'Downgrade →', 'Successful rework →', 'Not broken down']) expect(lines).toContain(words);
    expect(termOf(help.help.sections, 'Where the figures lead', 'Not broken down')).toMatch(/no list of its own/i);
    expect(termOf(help.help.sections, 'Where the figures lead', 'Not valued')).toMatch(/no amount.*Notes/i);
  });

  it('names the possible causes of an empty view in the help, not on screen', () => {
    expect(String(sectionOf(help.help.sections, 'When figures are missing')?.text)).toContain('the valuation policy has no economic view');
  });

  it('prints no figure', () => {
    for (const shown of [lossValueHelp(COMPUTED), lossValueHelp({ ...COMPUTED, isDeclared: true, ledger: 'capacity' }), help]) expect(textOf(shown)).not.toMatch(/\d[\d,]*\.\d{2}/);
  });
});
