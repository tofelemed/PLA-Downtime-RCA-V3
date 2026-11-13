import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { HDPE_ENTRY } from '../knowledge-test-fixtures';
import { lessonHelp, publicationHelp, qualityHelp, votesHelp } from './entry-help';

function wordsOf(content: CardHelpContent): string {
  return content.sections
    .flatMap((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])])
    .filter((part): part is string => typeof part === 'string')
    .join(' ');
}

const headings = (content: CardHelpContent) => content.sections.map((section) => section.heading);

describe('page 25: knowledge entry help (rulings 10, 15)', () => {
  it('titles in sentence case under the eyebrow "Knowledge entry", parts in order', () => {
    const quality = qualityHelp(HDPE_ENTRY.quality, HDPE_ENTRY.qualityScore);
    expect([lessonHelp(), publicationHelp(), quality, votesHelp()].map((help) => [help.eyebrow, help.title])).toEqual([
      ['Knowledge entry', 'About the lesson'],
      ['Knowledge entry', 'About publication'],
      ['Knowledge entry', 'About record quality'],
      ['Knowledge entry', 'About helpful votes'],
    ]);
    expect(headings(lessonHelp())).toEqual(['What it shows', 'Lesson status', 'Facts']);
    expect(headings(publicationHelp())).toEqual(['What it shows', 'States', 'Who does what']);
    expect(headings(quality)).toEqual(['What it shows', 'How the figures fit together', 'Factors']);
    expect(headings(votesHelp())).toEqual(['What it shows', 'Where the votes go']);
  });

  it('says what a lesson status means and what unpublishing does', () => {
    expect(wordsOf(lessonHelp())).toContain('Done actions are not proof that the fix worked');
    expect(wordsOf(publicationHelp())).toContain('unpublishing also stops sharing');
  });

  it('lists the eight factor rules with their points and the entry\'s own sum, as recorded', () => {
    const words = wordsOf(qualityHelp(HDPE_ENTRY.quality, HDPE_ENTRY.qualityScore));
    for (const factor of ['Root cause written · 30', 'Problem statement · 15', 'Recommendations · 10', 'Actions tracked · 10', 'Verified effective · 10', 'Unit or asset named · 10', 'Linked investigation · 5', 'Helpful votes · 10']) {
      expect(words).toContain(factor);
    }
    expect(words).toContain('done actions alone earn nothing');
    expect(words).toContain('30 + 15 + 10 + 10 + 0 + 10 + 5 + 10 = 90');
  });

  it('no code words anywhere', () => {
    for (const help of [lessonHelp(), publicationHelp(), qualityHelp(HDPE_ENTRY.quality, 90), votesHelp()]) {
      expect(wordsOf(help)).not.toMatch(/server|payload|slice|bucket|upsert/i);
    }
  });
});
