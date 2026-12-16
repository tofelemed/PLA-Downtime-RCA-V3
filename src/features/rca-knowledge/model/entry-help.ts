import type { KnowledgeQualityPart } from '@/api/v2/types/rca-knowledge';
import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The "?" of the knowledge entry's Lesson and Record quality cards (page 25 rulings 10, 15): rules and the formula only. */
const EYEBROW = 'Knowledge entry';

/** "About the lesson": the lesson status rule only (owner 14–16 Dec 2026: "?" only for a formula or a hard rule, a few lines). */
export function lessonHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the lesson',
    sections: [
      {
        heading: 'Lesson status',
        lines: [
          'Verified practice: the actions were verified effective.',
          'Caution: not effective: the fix was verified not effective.',
          'Not verified: closed without an effective verdict. Done actions are not proof that the fix worked.',
          'Set when the investigation closes, and again if it closes again after a reopening.',
        ],
      },
    ],
  };
}

const FORMULA =
  'Record quality = root cause written 30 + problem statement 15 + recommendations 10 + actions tracked 10 + verified effective 10 + unit or asset named 10 + linked investigation 5 + helpful votes 10, each rounded to a whole point';
const VOTES = 'Helpful votes = helpful ÷ all votes × 10, 0 until someone votes; done actions alone earn no “verified effective” points';

/** "About record quality": the formula, and this entry's points as recorded with its score. */
export function qualityHelp(parts: readonly KnowledgeQualityPart[], score: number): CardHelpContent {
  const lines = [FORMULA, VOTES];
  if (parts.length > 0) lines.push(`Here: ${parts.map((part) => part.points).join(' + ')} = ${score}`);
  return { eyebrow: EYEBROW, title: 'About record quality', sections: [{ heading: 'Formula', lines }] };
}
