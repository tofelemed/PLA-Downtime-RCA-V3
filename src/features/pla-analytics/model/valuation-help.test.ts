import { describe, expect, it } from 'vitest';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { economicHelp } from './economic-help';
import { lossValueHelp } from './valuation-help';

const headings = (sections: readonly HelpSection[]) => sections.map((section) => section.heading);
const linesOf = (help: CardHelpContent, heading: string) => (help.sections.find((section) => section.heading === heading)?.lines ?? []).join(' ');
/** Every word of a help as one string, to read what it says. */
const textOf = (help: CardHelpContent) => help.sections.map((section) => [section.heading, section.text, ...(section.lines ?? [])].join(' ')).join(' ');

const COMPUTED = { metric: 'margin', isDeclared: false } as const;

describe('loss valuation "?" (owner 13 Dec 2026: formula and the essential rule only)', () => {
  it('holds a formula and a rule, nothing else', () => {
    for (const help of [lossValueHelp(COMPUTED), lossValueHelp({ ...COMPUTED, isDeclared: true }), economicHelp({ isDeclared: false })]) {
      expect(headings(help.sections)).toEqual(['Formula', 'Rule']);
      expect(help.title).toBe('About loss valuation');
    }
  });

  it('gives each cost view its own formula', () => {
    expect(linesOf(lossValueHelp(COMPUTED), 'Formula')).toContain('selling price − variable cost');
    expect(linesOf(lossValueHelp({ ...COMPUTED, metric: 'standard_cost' }), 'Formula')).toContain('standard cost');
    expect(linesOf(lossValueHelp({ ...COMPUTED, metric: 'operational_cost' }), 'Formula')).toContain('hours lost');
    expect(linesOf(lossValueHelp(COMPUTED), 'Formula')).toContain('units the plant total counts');
  });

  it('keeps the rules a reader must not miss: views never added, frozen approved values, never 0', () => {
    for (const help of [lossValueHelp(COMPUTED), economicHelp({ isDeclared: false })]) {
      const rule = linesOf(help, 'Rule');
      expect(rule).toContain('never added together');
      expect(rule).toContain('stored at approval');
      expect(rule).toContain('“Not valued (reason)”, never 0');
    }
    expect(linesOf(lossValueHelp(COMPUTED), 'Rule')).toContain('Recovery is not subtracted');
  });

  it('says what a declared value prices only on a declared plant', () => {
    expect(linesOf(lossValueHelp({ ...COMPUTED, isDeclared: true }), 'Rule')).toContain('share of the day’s shortfall');
    expect(linesOf(lossValueHelp(COMPUTED), 'Rule')).not.toContain('share of the day’s shortfall');
  });

  it('economic help states the parts in plain words', () => {
    const formula = linesOf(economicHelp({ isDeclared: false }), 'Formula');
    for (const words of ['only when demand was not met', 'Scrap →', 'Downgrade →', 'Successful rework →']) expect(formula).toContain(words);
    expect(linesOf(economicHelp({ isDeclared: false }), 'Rule')).toContain('Not broken down');
  });

  it('prints no figure and points to no currency choice', () => {
    for (const help of [lossValueHelp(COMPUTED), economicHelp({ isDeclared: true })]) {
      expect(textOf(help)).not.toMatch(/\d[\d,]*\.\d{2}/);
      expect(textOf(help)).not.toMatch(/page header|follows the choice|IRR|exchange/);
    }
  });
});
