import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { HDPE_ENTRY } from '../knowledge-test-fixtures';
import { lessonHelp, qualityHelp } from './entry-help';

function wordsOf(content: CardHelpContent): string {
  return content.sections
    .flatMap((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])])
    .filter((part): part is string => typeof part === 'string')
    .join(' ');
}

const headings = (content: CardHelpContent) => content.sections.map((section) => section.heading);

describe('page 25: knowledge entry "?" (rulings 10, 15; owner 14 Dec: rules and formulas only)', () => {
  it('two "?" left, titled in sentence case under the eyebrow "Knowledge entry": the lesson status rule and the quality formula', () => {
    const quality = qualityHelp(HDPE_ENTRY.quality, HDPE_ENTRY.qualityScore);
    expect([lessonHelp(), quality].map((help) => [help.eyebrow, help.title])).toEqual([
      ['Knowledge entry', 'About the lesson'],
      ['Knowledge entry', 'About record quality'],
    ]);
    expect(headings(lessonHelp())).toEqual(['Lesson status']);
    expect(headings(quality)).toEqual(['Formula']);
  });

  it('says what a lesson status means', () => {
    expect(wordsOf(lessonHelp())).toContain('Done actions are not proof that the fix worked');
  });

  it('gives the formula of the eight factors with their points and the entry\'s own sum, as recorded', () => {
    const words = wordsOf(qualityHelp(HDPE_ENTRY.quality, HDPE_ENTRY.qualityScore));
    expect(words).toContain('root cause written 30 + problem statement 15 + recommendations 10 + actions tracked 10 + verified effective 10 + unit or asset named 10 + linked investigation 5 + helpful votes 10');
    expect(words).toContain('Helpful votes = helpful ÷ all votes × 10');
    expect(words).toContain('done actions alone earn no “verified effective” points');
    expect(words).toContain('30 + 15 + 10 + 10 + 0 + 10 + 5 + 10 = 90');
  });

  it('no code words anywhere', () => {
    for (const help of [lessonHelp(), qualityHelp(HDPE_ENTRY.quality, 90)]) {
      expect(wordsOf(help)).not.toMatch(/server|payload|slice|bucket|upsert/i);
    }
  });
});
