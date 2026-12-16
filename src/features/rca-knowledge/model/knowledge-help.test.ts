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

describe('page 24: knowledge base "?" (owner 14 Dec: data basis and rules only)', () => {
  it('the entries "?" holds the data basis, the lesson status and the record quality formula', () => {
    const help = entriesHelp();
    expect(help.title).toBe('About knowledge entries');
    expect(help.eyebrow).toBe('Knowledge base');
    expect(help.sections.map((section) => section.heading)).toEqual(['Data basis', 'Lesson status', 'Record quality']);
    expect(wordsOf(help)).toContain('Written, unpublished, from the investigation’s own record when an investigation of this plant closes');
    expect(wordsOf(help)).toContain('Verified practice = actions verified effective');
    expect(wordsOf(help)).toContain('root cause written 30 + problem statement 15');
  });

  it('the shared "?" holds the data basis and the lesson status', () => {
    const help = sharedHelp();
    expect(help.title).toBe('About lessons from other plants');
    expect(help.eyebrow).toBe('Knowledge base');
    expect(help.sections.map((section) => section.heading)).toEqual(['Data basis', 'Lesson status']);
    expect(wordsOf(help)).toContain('its people, assets, investigations and events stay with that plant.');
  });

  it('no code words in either help', () => {
    for (const help of [entriesHelp(), sharedHelp()]) {
      expect(wordsOf(help)).not.toMatch(/server|payload|slice|bucket|upsert/i);
    }
  });
});
