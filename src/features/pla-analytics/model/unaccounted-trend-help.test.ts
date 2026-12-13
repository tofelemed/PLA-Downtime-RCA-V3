import { describe, expect, it } from 'vitest';
import { unaccountedTrendHelp } from './unaccounted-trend-help';

describe('unaccounted trend help (owner 13 Dec 2026, round 3: formula only)', () => {
  it('one "Formula" section: the three series and the two shares', () => {
    const help = unaccountedTrendHelp();
    expect(help.title).toBe('About the unaccounted trend');
    expect(help.sections.map((entry) => entry.heading)).toEqual(['Formula']);
    const lines = (help.sections[0].lines ?? []).map(String);
    expect(lines[0]).toContain('waterfall’s closing steps');
    expect(lines[1]).toBe('Unaccounted / gap = loss nobody explained ÷ the sum of the positive gaps');
    expect(lines[2]).toBe('Unaccounted / plan = loss nobody explained ÷ planned production');
  });

  it('says "day (or shift, week or month)", never "bucket"', () => {
    expect(JSON.stringify(unaccountedTrendHelp())).not.toMatch(/bucket|ISO 22400|Operational/i);
  });
});
