import { describe, expect, it } from 'vitest';
import { oeeGroupHelp, oeeTrendHelp } from './oee-trend-help';

const textOf = (value: unknown): string => JSON.stringify(value);

describe('OEE trend help (owner 13 Dec 2026, round 3: formula and essential rule only)', () => {
  it('the trend card: one "Formula" section with the policy\'s formulas and rules', () => {
    const help = oeeTrendHelp('operational');
    expect(help.title).toBe('About the OEE trend');
    expect(help.sections.map((entry) => entry.heading)).toEqual(['Formula']);
    expect(textOf(help)).toContain('run time ÷ scheduled time');
    expect(textOf(oeeTrendHelp('reconciled'))).toContain('good ÷ capacity');
    expect(textOf(oeeTrendHelp('reconciled'))).toContain('holds unaccounted loss');
  });

  it('the by unit / by product cards: the headline formula and the summing rule', () => {
    const help = oeeGroupHelp('unit', 'operational');
    expect(help.title).toBe('About OEE by unit');
    expect(help.sections[0].lines).toEqual(['OEE = Availability × Performance × Quality', 'Added up over the periods first, then divided: never an average of percentages']);
    expect(oeeGroupHelp('product', 'operational').title).toBe('About OEE by product');
  });

  it('never says "bucket", "server", "ISO 22400" or "Operational"', () => {
    for (const help of [oeeTrendHelp('operational'), oeeTrendHelp('reconciled'), oeeGroupHelp('unit', 'reconciled'), oeeGroupHelp('product', 'operational')]) {
      expect(textOf(help)).not.toMatch(/bucket|server|numerator|ISO 22400|Operational/i);
    }
  });
});
