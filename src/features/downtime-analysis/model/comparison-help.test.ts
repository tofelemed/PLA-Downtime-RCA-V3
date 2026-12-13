import { describe, expect, it } from 'vitest';
import { comparisonHelp } from './comparison-help';

/** Owner 13 Dec 2026 (round 3): the previous-period comparison's "?" holds the window rule and the four formulas only. */
describe('previous-period comparison help', () => {
  it('one formula section', () => {
    const help = comparisonHelp();
    expect(help.title).toBe('About Previous-period comparison');
    expect(help.sections.map((section) => section.heading)).toEqual(['Formula']);
    const lines = help.sections[0].lines ?? [];
    expect(lines[0]).toBe('Previous window = the same length right before this window, same filters');
    expect(lines).toContain('Scheduled availability = run time ÷ scheduled time');
    expect(lines).toHaveLength(5);
  });
});
