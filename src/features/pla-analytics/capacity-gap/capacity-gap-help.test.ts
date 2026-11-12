import { describe, expect, it } from 'vitest';
import type { HelpSection } from '@/features/ux-kit/card-help';
import { capacityGapHelp } from './capacity-gap-help';

const headings = (sections: readonly HelpSection[]) => sections.map((section) => section.heading);
const sectionOf = (sections: readonly HelpSection[], heading: string) => sections.find((section) => section.heading === heading);
const terms = (sections: readonly HelpSection[], heading: string) => (sectionOf(sections, heading)?.terms ?? []).map((term) => term.term);
const termOf = (sections: readonly HelpSection[], heading: string, term: string) => String(sectionOf(sections, heading)?.terms?.find((entry) => entry.term === term)?.text ?? '');
const sectionText = (section: HelpSection) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])].join(' ');
/** Every word of the help as one string (info, texts, lines and terms). */
const textOf = ({ info, help }: ReturnType<typeof capacityGapHelp>) => [info, ...help.sections.map(sectionText)].join(' ');

const AS_OF = '12 Nov 14:05';
const PARTS = ['How the figures fit together', 'Figures', 'Where the figures lead', 'As of and approval', 'When figures are missing', 'Data basis'];

describe('capacity gap help (page 8 ruling 8)', () => {
  const { info, help } = capacityGapHelp({ asOfText: AS_OF });

  it('parts in order', () => {
    expect(help.eyebrow).toBe('Capacity gap');
    expect(headings(help.sections)).toEqual(PARTS);
    expect(info.length).toBeGreaterThan(0);
    expect(headings(help.sections)).not.toContain('What it shows');
  });

  it('every kind with its definition', () => {
    expect(terms(help.sections, 'Figures').slice(0, 6)).toEqual(['Nameplate', 'Demonstrated', 'Sustained', 'Planning', 'Budget', 'Forecast']);
    expect(termOf(help.sections, 'Figures', 'Sustained')).toContain('capacity ledger');
    expect(termOf(help.sections, 'Figures', 'Planning')).toContain('plan ledger');
    expect(terms(help.sections, 'Figures')).toEqual(expect.arrayContaining(['Sustained ÷ Nameplate', 'Planning ÷ Sustained', 'Product']));
  });

  it('as of and approval', () => {
    const text = String(sectionOf(help.sections, 'As of and approval')?.text);
    for (const words of ['00:00 plant time', 'empty means now', 'drafts, retired and superseded versions never show', 'nothing here is provisional']) expect(text).toContain(words);
  });

  it('never adds or converts', () => {
    const text = textOf({ info, help });
    expect(text).toContain('never added together');
    expect(text).toContain('nothing is converted');
  });

  it('gap is not the production gap', () => {
    expect(textOf({ info, help })).toContain('not the production gap');
  });

  it('where the figures lead', () => {
    const product = termOf(help.sections, 'Where the figures lead', 'Product');
    expect(product).toContain('Profiles & rates');
    expect(product).toContain('Operators: no link');
    expect(termOf(help.sections, 'Where the figures lead', 'Steps and ratios')).toContain('No rows of their own');
    expect(termOf(help.sections, 'Where the figures lead', 'From the Overview')).toContain('in force in each period of its window');
  });

  it('missing-data terms', () => {
    expect(terms(help.sections, 'When figures are missing')).toEqual([
      'not set',
      'Not set on any profile',
      '—',
      'different timebases (not converted)',
      'different units (not converted)',
      'zero base',
      'Only the first … profiles are shown',
      'No approved production profile …',
    ]);
    expect(termOf(help.sections, 'When figures are missing', 'No approved production profile …')).toContain('Configuration › Profiles & rates');
  });

  it('data basis from the response time', () => {
    const last = help.sections[help.sections.length - 1];
    expect(last.heading).toBe('Data basis');
    expect(String(last.text)).toBe(`Approved production profiles and their approved rate versions, as stored · ordered by unit, product and operating mode · as of ${AS_OF}`);
    expect(headings(capacityGapHelp({ asOfText: null }).help.sections)).not.toContain('Data basis');
  });

  it('prints no figure', () => {
    const withoutBasis = capacityGapHelp({ asOfText: null });
    const text = textOf(withoutBasis).replace('00:00', '').replace('100 %', '');
    expect(text).not.toMatch(/\d/);
    expect(textOf({ info, help })).toContain('above 100 %');
  });
});
