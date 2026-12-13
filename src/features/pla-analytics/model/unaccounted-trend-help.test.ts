import { describe, expect, it } from 'vitest';
import { unaccountedTrendHelp } from './unaccounted-trend-help';

describe('unaccounted trend help (owner 13 Dec 2026, round 3: the formula and the rule only)', () => {
  it('is the two ratios and the rule; "Declared accounting" only on a declared plant', () => {
    const computed = unaccountedTrendHelp({ declared: false });
    expect(computed.title).toBe('About the unaccounted trend');
    expect(computed.sections.map((entry) => entry.heading)).toEqual(['Formula', 'Rule']);
    expect(computed.sections[0].lines).toEqual(['Unaccounted / gap = loss nobody explained ÷ the sum of the positive gaps', 'Unaccounted / plan = loss nobody explained ÷ planned production']);
    expect(unaccountedTrendHelp({ declared: true }).sections.map((entry) => entry.heading)).toEqual(['Formula', 'Rule', 'Declared accounting']);
  });

  it('the rule names what "loss nobody explained" holds and that the ratio is not one column over another (pla-sme M6)', () => {
    const rule = String(unaccountedTrendHelp({ declared: false }).sections[1].text);
    for (const part of ['open remainder', 'tolerance adjustments', 'classified', 'capped']) expect(rule).toContain(part);
    expect(rule).toContain('not the Unaccounted column');
  });

  it('holds no documentation: no eyebrow, no figures list, no data basis, never "bucket"', () => {
    const help = unaccountedTrendHelp({ declared: true });
    expect(help.eyebrow).toBeUndefined();
    expect(JSON.stringify(help)).not.toMatch(/bucket|Figures|Ledger and grain|Where the figures lead|ISO 22400/i);
  });
});
