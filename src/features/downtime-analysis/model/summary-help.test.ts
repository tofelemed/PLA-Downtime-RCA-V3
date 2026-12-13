import { describe, expect, it } from 'vitest';
import { SUMMARY_HELP } from './summary-help';

const lines = SUMMARY_HELP.sections.flatMap((section) => section.lines ?? []).map(String);

/** Owner 13 Dec 2026: the Downtime summary's "?" holds the formulas only. */
describe('SUMMARY_HELP', () => {
  it('is one formulas section, no definitions or documentation', () => {
    expect(SUMMARY_HELP.sections.map((section) => section.heading)).toEqual(['Formulas']);
    expect(SUMMARY_HELP.sections[0].terms).toBeUndefined();
    expect(SUMMARY_HELP.sections[0].text).toBeUndefined();
  });

  it('the identity and every availability with its denominator (downtime-sme invariant 9)', () => {
    expect(lines).toContain('Total downtime = Planned + Unplanned + External + Not classified + Micro-stops (each stop second once)');
    expect(lines.some((line) => line.startsWith('Scheduled availability = run time ÷ scheduled time'))).toBe(true);
    expect(lines).toContain('Controllable availability = run time ÷ (scheduled time − stop time classed external)');
    expect(lines).toContain('Onstream factor = (calendar time − Total downtime) ÷ calendar time');
  });

  it('says the trend bars leave micro-stops out unless included (invariant 11), with no threshold value', () => {
    expect(lines.some((line) => line.startsWith('Trend bars =') && line.includes('Include micro-stops'))).toBe(true);
    expect(lines.join(' ')).not.toContain('60 s');
  });
});
