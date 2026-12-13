import { describe, expect, it } from 'vitest';
import { CAPACITY_GAP_HELP } from './capacity-gap-help';

const text = CAPACITY_GAP_HELP.sections.map((section) => [section.heading, section.text, ...(section.lines ?? [])].join(' ')).join(' ');

describe('capacity gap help (owner P01 D4, 13 Dec 2026: the formula and the rule only)', () => {
  it('two parts: Formula, Rule', () => {
    expect(CAPACITY_GAP_HELP.title).toBe('About the capacity gap');
    expect(CAPACITY_GAP_HELP.sections.map((section) => section.heading)).toEqual(['Formula', 'Rule']);
  });

  it('the gap, its share and the two utilisation ratios', () => {
    expect(CAPACITY_GAP_HELP.sections[0].lines).toEqual([
      'Gap = upper rate − next rate (Nameplate → Demonstrated → Sustained → Planning)',
      'Share = gap ÷ upper rate',
      'Utilisation = Sustained ÷ Nameplate and Planning ÷ Sustained',
    ]);
  });

  it('approved rates at the As of instant, never converted; no documentation', () => {
    expect(text).toContain('Approved rates in force at the start of the As of production day (now when empty)');
    expect(text).toContain('never compared or converted');
    expect(text).not.toMatch(/Where the figures lead|When figures are missing|Data basis|Figures/);
  });
});
