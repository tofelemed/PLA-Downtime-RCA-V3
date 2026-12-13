import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { lostProductionHelp } from './lost-production-help';

const headings = (help: CardHelpContent) => help.sections.map((section) => section.heading);
const textOf = (help: CardHelpContent) => help.sections.flatMap((section) => [section.text, ...(section.lines ?? [])]).filter(Boolean).join('\n');

describe('Lost production "?" (owner 13 Dec 2026: the formula only, as the PLA loss tree)', () => {
  it('a computed plant: a row is stopped time × planned rate; share, cumulative and the total rule', () => {
    const help = lostProductionHelp(false);
    expect(headings(help)).toEqual(['Formula', 'Total']);
    const text = textOf(help);
    expect(text).toContain('stopped time × planned rate');
    expect(text).toContain('Share = row ÷ total of all groups');
    expect(text).toContain('Cumulative = running sum of the shares, largest first');
    expect(text).toContain('not the Accounting statement’s gross attributed loss');
  });

  it('a declared plant: a row is the declared shortfall by reason, stops add no line', () => {
    const text = textOf(lostProductionHelp(true));
    expect(text).toContain('declared shortfall of each production loss event × the reason’s share');
    expect(text).not.toContain('stopped time × planned rate');
  });
});
