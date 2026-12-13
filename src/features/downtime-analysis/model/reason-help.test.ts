import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { reasonHelp } from './reason-help';

const headings = (help: CardHelpContent) => help.sections.map((section) => section.heading);
const textOf = (help: CardHelpContent) => help.sections.flatMap((section) => [section.text, ...(section.lines ?? [])]).filter(Boolean).join('\n');

describe('Downtime reasons "?" (owner 13 Dec 2026: the formula only, trimmed)', () => {
  it('holds the formula and the micro-stop rule only; the title names the measure', () => {
    const help = reasonHelp('duration');
    expect(help.title).toBe('About downtime by reason');
    expect(headings(help)).toEqual(['Formula', 'Rule']);
    expect(reasonHelp('frequency').title).toBe('About stops by reason');
  });

  it('gives share and cumulative share, and why the total is not Total downtime (downtime-sme: micro-stops differ)', () => {
    const text = textOf(reasonHelp('duration'));
    expect(text).toContain('Share = the reason’s stop time ÷ all rows at this level');
    expect(text).toContain('Cumulative = running sum of the shares, largest first');
    expect(text).toContain('Total downtime − Micro-stops');
    expect(text).toContain('micro-stop threshold of the unit’s OEE policy');
    expect(textOf(reasonHelp('frequency'))).toContain('Share = the reason’s stops ÷ all rows at this level');
  });

  it('has no documentation sections any more (what it shows, where rows lead, data basis)', () => {
    expect(headings(reasonHelp('duration'))).not.toEqual(expect.arrayContaining(['What it shows', 'Where the rows lead', 'Data basis']));
  });
});
