import { describe, expect, it } from 'vitest';
import { crewHelp } from './crew-help';

/** Owner 13 Dec 2026 (round 3): the crew card's "?" holds the formulas and the essential rule only. */
describe('crew comparison help', () => {
  it('one formula section', () => {
    const help = crewHelp();
    expect(help.title).toBe('About Crew comparison');
    expect(help.sections.map((section) => section.heading)).toEqual(['Formula']);
    const lines = help.sections[0].lines ?? [];
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe('Share = the crew’s figure ÷ all crew rows');
    expect(lines.join('\n')).toContain('Include micro-stops');
    expect(lines.join('\n')).not.toMatch(/\b(server|slice|bucket|payload|engine)\b/i);
  });
});
