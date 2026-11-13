import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { entriesHelp, sharedHelp } from './knowledge-help';

/** Every word of a help content, headings, terms and texts, as one string. */
function wordsOf(content: CardHelpContent): string {
  return content.sections
    .flatMap((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])])
    .filter((part): part is string => typeof part === 'string')
    .join(' ');
}

describe('page 24: knowledge base help (ruling 7)', () => {
  it('the entries help has its parts in order, the old ⓘ text word for word and its title', () => {
    const help = entriesHelp();
    expect(help.title).toBe('About knowledge entries');
    expect(help.eyebrow).toBe('Knowledge base');
    expect(help.sections.map((section) => section.heading)).toEqual(['What it shows', 'Columns', 'Lesson status', 'Filters', 'When the list is empty', 'Export']);
    expect(wordsOf(help)).toContain(
      'Learning from closed investigations of this plant. Entries are written when an investigation closes; a reliability engineer or manager publishes them.',
    );
  });

  it('the reason code filter says it matches a linked event coded with that reason', () => {
    const filters = entriesHelp().sections.find((section) => section.heading === 'Filters');
    const reason = filters?.terms?.find((term) => term.term === 'Reason code');
    expect(String(reason?.text)).toContain('links an event coded with that reason');
  });

  it('the shared help has its parts in order and the old ⓘ text word for word', () => {
    const help = sharedHelp();
    expect(help.title).toBe('About lessons from other plants');
    expect(help.eyebrow).toBe('Knowledge base');
    expect(help.sections.map((section) => section.heading)).toEqual(['What it shows', 'What is shared', 'Lesson status']);
    expect(wordsOf(help)).toContain(
      'Lessons other plants of your organization shared. Check the fit (process, operating envelope, design) and use your own change control before copying a change.',
    );
  });

  it('no code words in either help', () => {
    for (const help of [entriesHelp(), sharedHelp()]) {
      expect(wordsOf(help)).not.toMatch(/server|payload|slice|bucket|upsert/i);
    }
  });
});
