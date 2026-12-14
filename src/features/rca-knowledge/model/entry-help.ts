import type { KnowledgeQualityPart } from '@/api/v2/types/rca-knowledge';
import type { CardHelpContent, HelpTerm } from '@/features/ux-kit/card-help';

/** The "?" of the knowledge entry's Lesson and Record quality cards (page 25 rulings 10, 15): rules and the formula only. */
const EYEBROW = 'Knowledge entry';

/** "About the lesson": the lesson status rule only (owner 14 Dec 2026: "?" only for a formula or a hard rule). */
export function lessonHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the lesson',
    sections: [
      {
        heading: 'Lesson status',
        terms: [
          { term: 'Verified practice', text: "The investigation's actions were verified effective: a fix other units can consider, after checking that their equipment and conditions fit" },
          { term: 'Caution: not effective', text: 'The fix was verified not effective: kept as a warning, not as a success' },
          { term: 'Not verified', text: 'The investigation closed without an effective verdict, even if every action was done. Done actions are not proof that the fix worked' },
          { term: 'When it is set', text: 'When the investigation closes, and again if it closes again after a reopening' },
        ],
      },
    ],
  };
}

const FACTORS: readonly HelpTerm[] = [
  { term: 'Root cause written · 30', text: 'The root cause is written down' },
  { term: 'Problem statement · 15', text: 'A problem statement or description is written down' },
  { term: 'Recommendations · 10', text: 'At least one recommendation' },
  { term: 'Actions tracked · 10', text: 'The investigation has at least one tracked action' },
  { term: 'Verified effective · 10', text: 'Its actions were verified effective; done actions alone earn nothing' },
  { term: 'Unit or asset named · 10', text: 'The entry names a unit or an asset' },
  { term: 'Linked investigation · 5', text: 'The entry is still linked to its investigation' },
  { term: 'Helpful votes · 10', text: 'Helpful votes ÷ all votes × 10; 0 until someone votes' },
];

/** "About record quality": the eight factors, and this entry's points as recorded with its score. */
export function qualityHelp(parts: readonly KnowledgeQualityPart[], score: number): CardHelpContent {
  const lines = ['Record quality = the sum of the eight factors below, each rounded to a whole point'];
  if (parts.length > 0) lines.push(`Here: ${parts.map((part) => part.points).join(' + ')} = ${score}`);
  return {
    eyebrow: EYEBROW,
    title: 'About record quality',
    sections: [
      { heading: 'How the figures fit together', lines },
      { heading: 'Factors', terms: FACTORS },
    ],
  };
}
