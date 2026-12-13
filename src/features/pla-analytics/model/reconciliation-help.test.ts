import { describe, expect, it } from 'vitest';
import type { HelpSection } from '@/features/ux-kit/card-help';
import { overdueCardHelp, qualityCardHelp, statusCardHelp } from './reconciliation-help';

const count = (value: number) => String(value);
const SLA = { version: 3, submitWithinHours: 12, approveWithinHours: 24, escalations: [], rejectionEscalationCount: 3 };
const headings = (sections: readonly HelpSection[]) => sections.map((section) => section.heading);
const sectionOf = (sections: readonly HelpSection[], heading: string) => sections.find((section) => section.heading === heading);
/** Every word of a help as one string (texts, lines and terms), to read what it says. */
const textOf = (sections: readonly HelpSection[]) =>
  sections.map((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])].join(' ')).join(' ');

describe('status card help (page 6 ruling 17; owner P01 D4)', () => {
  const help = statusCardHelp({ periods: 43 }, count);

  it('is the formula and one rule only', () => {
    expect(headings(help.sections)).toEqual(['Formula', 'Rule']);
    expect(String(sectionOf(help.sections, 'Rule')?.text)).toContain('current revision');
    expect(help.eyebrow).toBeUndefined();
  });

  it('fits the counts together with the server\'s period count and no other number', () => {
    const lines = (sectionOf(help.sections, 'Formula')?.lines ?? []).join(' ');
    expect(lines).toContain('the 43 periods');
    expect(lines.match(/\d+/g)).toEqual(['43', '43']);
    expect(statusCardHelp({ periods: 1 }, count).sections[0].lines?.[0]).toContain('the 1 period.');
    expect(textOf(help.sections)).not.toMatch(/ISO 22400|What it shows|Data basis/);
  });
});

describe('overdue card help (owner P01 D4)', () => {
  it('is the SLA formula with the response\'s hours and the one rule', () => {
    const help = overdueCardHelp(SLA, count);
    expect(headings(help.sections)).toEqual(['Formula', 'Rule']);
    expect(String(sectionOf(help.sections, 'Formula')?.lines?.[0])).toMatch(/not submitted within 12 h, or not approved within 24 h/);
    expect(String(sectionOf(help.sections, 'Rule')?.text)).toBe('Time waiting for data is not counted.');
    expect(textOf(help.sections)).not.toMatch(/oldest are listed|policy version/);
  });
});

describe('actuals quality card help (owner 13 Dec 2026: formula and rule only)', () => {
  const help = qualityCardHelp(40, count);

  it('is the formula with the server\'s slice count and the state rule', () => {
    expect(headings(help.sections)).toEqual(['Formula', 'Rule']);
    expect(sectionOf(help.sections, 'Formula')?.lines?.[0]).toContain('the same 40 product parts');
    const rule = String(sectionOf(help.sections, 'Rule')?.text);
    for (const part of ['Complete: a quantity with full coverage', 'Partial:', 'Missing: no quantity and no source', 'Conflict: sources disagree']) expect(rule).toContain(part);
    expect(help.eyebrow).toBeUndefined();
    expect(textOf(help.sections)).not.toMatch(/What it shows|Data basis|Where the figures lead/);
  });
});
