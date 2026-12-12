import { describe, expect, it } from 'vitest';
import { unaccountedTrendHelp } from './unaccounted-trend-help';

const termText = (declared: boolean, term: string) => {
  const figures = unaccountedTrendHelp({ declared, approvedOnly: false }).help.sections.find((entry) => entry.heading === 'Figures');
  return String(figures?.terms?.find((entry) => entry.term === term)?.text ?? '');
};

describe('unaccounted trend help (page 4 rulings 5 and 13)', () => {
  it('has its sections in order; "Declared accounting" only on a declared plant', () => {
    const computed = unaccountedTrendHelp({ declared: false, approvedOnly: false });
    expect(computed.help.title).toBe('About the unaccounted trend');
    expect(computed.help.sections.map((entry) => entry.heading)).toEqual(['How the figures fit together', 'Figures', 'Where the figures lead', 'Ledger and grain', 'When figures are missing']);
    const declared = unaccountedTrendHelp({ declared: true, approvedOnly: false });
    expect(declared.help.sections.map((entry) => entry.heading)).toEqual(['How the figures fit together', 'Figures', 'Where the figures lead', 'Ledger and grain', 'Declared accounting', 'When figures are missing']);
    expect(JSON.stringify(declared.help)).toContain('The OEE trends of a declared unit come from its declared production and say so; performance and quality stay blank.');
  });

  it('"Unaccounted / gap" names its numerator and says it is not the Unaccounted column (pla-sme M6)', () => {
    const text = termText(false, 'Unaccounted / gap');
    for (const part of ['open remainder', 'tolerance adjustments', 'classified', 'capped']) expect(text).toContain(part);
    expect(text).toContain('not the Unaccounted column');
    expect(text).toContain('sum of the positive gaps');
    // at most two sentences: the formula is in "How the figures fit together" (UI review 4.6)
    expect(text.split('. ').length).toBeLessThanOrEqual(2);
  });

  it('says "day (or shift, week, month)" or "row", never "bucket" (UI review 4.5)', () => {
    for (const declared of [false, true]) expect(JSON.stringify(unaccountedTrendHelp({ declared, approvedOnly: false }))).not.toMatch(/bucket/i);
  });

  it('keeps the GLOSSARY names of the seven columns\' figures', () => {
    const figures = unaccountedTrendHelp({ declared: false, approvedOnly: false }).help.sections.find((entry) => entry.heading === 'Figures');
    expect(figures?.terms?.map((entry) => entry.term)).toEqual(['Unaccounted', 'Over-accounted', 'Overproduction', 'Unaccounted / gap', 'Unaccounted / plan', 'Periods']);
  });

  it('states the ledger, the revision selection and where the bars lead', () => {
    const help = JSON.stringify(unaccountedTrendHelp({ declared: false, approvedOnly: true }).help);
    expect(help).toContain('Plan ledger');
    expect(help).toContain('approved revisions only');
    expect(help).toContain('Reconciliation & data quality');
    expect(help).not.toMatch(/ISO 22400|Operational/);
  });
});
