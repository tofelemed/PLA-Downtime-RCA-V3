import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { evidencePackageHelp, newCaseHelp, similarHelp } from './new-case-help';

const headings = (content: CardHelpContent) => content.sections.map((section) => section.heading);
const words = (content: CardHelpContent) => JSON.stringify(content);

const STANDALONE = 'The investigation starts as Draft. Link events, approved loss lines or work orders from it afterwards.';
const LOSS_LINE = 'The new investigation is linked to the loss line, with its approved impact in the evidence package.';
const EVENT = 'Add the event to an existing investigation or open a new one. The link stores the evidence package; it never codes the event or changes its loss.';
const TWICE = 'Linking twice is harmless: an existing link is kept.';
const STORED = 'Stored with the link: revisions, cause codes, trend window, recurrence and approved impact.';

describe('page 20: the help of the three cards (rulings 5, 10, 11)', () => {
  it('the Investigation help has the parts of its path', () => {
    expect(headings(newCaseHelp('standalone'))).toEqual(['What it does', 'Fields', 'Who may open']);
    expect(headings(newCaseHelp('lossLine'))).toEqual(['What it does', 'Fields', 'Starting from a loss line', 'Who may open']);
    expect(headings(newCaseHelp('event'))).toEqual(['What it does', 'Fields', 'Starting from an event', 'Who may open']);
  });

  it('the former header sentences and the link sentence, word for word', () => {
    expect(words(newCaseHelp('standalone'))).toContain(STANDALONE);
    expect(words(newCaseHelp('lossLine'))).toContain(LOSS_LINE);
    expect(words(newCaseHelp('event'))).toContain(EVENT);
    expect(words(newCaseHelp('event'))).toContain(TWICE);
    expect(words(newCaseHelp('standalone'))).not.toContain(TWICE);
  });

  it('fields name the consequence class (Ask 1); the event path names the search and the link note', () => {
    const fields = (path: 'standalone' | 'event') => newCaseHelp(path).sections[1].terms?.map((term) => term.term) ?? [];
    expect(fields('standalone')).toEqual(['Title', 'Problem statement', 'Priority', 'Target close date', 'Unit', 'Consequence class', 'Template']);
    expect(fields('event')).toEqual([
      'Title', 'Problem statement', 'Priority', 'Target close date', 'Unit', 'Consequence class', 'Template', 'New or existing', 'Find the investigation', 'Why this link',
    ]);
    expect(words(newCaseHelp('event'))).toContain('reopen it before linking');
  });

  it('who may open names the writers and the independent closure approver', () => {
    expect(words(newCaseHelp('standalone'))).toContain('Reliability engineers and manager approvers');
    expect(words(newCaseHelp('standalone'))).toContain('cannot later approve its closure');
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
    const all = [newCaseHelp('standalone'), newCaseHelp('lossLine'), newCaseHelp('event'), evidencePackageHelp(), similarHelp()];
    expect(all.map((content) => content.title)).toEqual([
      'About new investigations', 'About new investigations', 'About new investigations', 'About the evidence package', 'About similar past investigations',
    ]);
    for (const content of all) expect(words(content)).not.toMatch(/server/i);
  });

  it('the eyebrow is the page title of the path', () => {
    expect(newCaseHelp('standalone').eyebrow).toBe('New investigation');
    expect(newCaseHelp('event').eyebrow).toBe('Investigate an event');
    expect(evidencePackageHelp().eyebrow).toBe('Investigate an event');
  });
});
