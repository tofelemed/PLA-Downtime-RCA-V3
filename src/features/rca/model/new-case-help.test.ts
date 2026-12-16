import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { evidencePackageHelp, newCaseHelp, similarHelp } from './new-case-help';

const headings = (content: CardHelpContent) => content.sections.map((section) => section.heading);
const words = (content: CardHelpContent) => JSON.stringify(content);

const LOSS_LINE = 'The new investigation is linked to the loss line, with its approved impact in the evidence package.';
const TWICE = 'Linking twice is harmless: an existing link is kept.';
const STORED = 'Stored with the link: revisions, cause codes, trend window, recurrence and approved impact.';

/** The Investigation help, which a path must have. */
const helpOf = (path: 'standalone' | 'lossLine' | 'event'): CardHelpContent => {
  const help = newCaseHelp(path);
  if (!help) throw new Error(`no help for ${path}`);
  return help;
};

describe('page 20: the help of the cards (rulings 5, 10, 11; owner 16 Dec 2026: rules only, a few lines)', () => {
  it('a plain new investigation has no "?" (no rule left); the loss-line and event paths keep their linking rules', () => {
    expect(newCaseHelp('standalone')).toBeUndefined();
    expect(headings(helpOf('lossLine'))).toEqual(['Rules']);
    expect(headings(helpOf('event'))).toEqual(['Rules']);
    expect(words(helpOf('lossLine'))).toContain(LOSS_LINE);
  });

  it('the event path: the search rule, the closed-investigation rule, the evidence package and the repeat link', () => {
    const event = words(helpOf('event'));
    expect(event).toContain('same asset, same reason, within ±7 days of the event');
    expect(event).toContain('A closed investigation cannot take a link.');
    expect(event).toContain('it never codes the event or changes its loss');
    expect(event).toContain(TWICE);
    expect(helpOf('event').sections[0].lines).toHaveLength(2);
  });

  it('the evidence package help keeps the former description and states the recurrence rule', () => {
    const help = words(evidencePackageHelp());
    expect(help).toContain(STORED);
    expect(help).toContain('at link time');
    expect(help).toContain('in the 90 days before the event');
    expect(help).toContain('one per occurrence');
    expect(help).toContain('accounting link');
  });

  it('the similar help says what matches and that it is rule-based, not AI', () => {
    const help = words(similarHelp());
    expect(help).toContain('rule-based, not AI');
    expect(help).toContain('failure mode counts most');
    expect(help).toContain('Record quality');
    expect(help).toContain('Verified practice');
  });

  it('titles are in sentence case and no help says "server"', () => {
    const all = [helpOf('lossLine'), helpOf('event'), evidencePackageHelp(), similarHelp()];
    expect(all.map((content) => content.title)).toEqual(['Linking rules', 'Linking rules', 'About the evidence package', 'About similar past investigations']);
    for (const content of all) expect(words(content)).not.toMatch(/server/i);
  });

  it('the eyebrow is the page title of the path', () => {
    expect(helpOf('lossLine').eyebrow).toBe('New investigation');
    expect(helpOf('event').eyebrow).toBe('Investigate an event');
    expect(evidencePackageHelp().eyebrow).toBe('Investigate an event');
  });
});
