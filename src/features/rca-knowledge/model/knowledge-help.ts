import type { CardHelpContent, HelpTerm } from '@/features/ux-kit/card-help';

/**
 * The "?" of the knowledge base's two cards, trimmed to the rules and the data basis (owner 14 Dec 2026: "?" only for a
 * formula, a ranking rule or the data basis). Words only: every figure is the record's own.
 */
const EYEBROW = 'Knowledge base';

const LESSON_STATUS: readonly HelpTerm[] = [
  { term: 'Verified practice', text: "The investigation's actions were verified effective" },
  { term: 'Caution: not effective', text: 'The fix was verified not effective: a warning, not a success' },
  { term: 'Not verified', text: 'Closed without an effective verdict; the fix is unproven' },
];

const RECORD_QUALITY =
  'Record quality, 0–100 = root cause written 30 + problem statement 15 + recommendations 10 + actions tracked 10 + verified effective 10 + unit or asset named 10 + still linked to its investigation 5 + helpful votes 10.';

/** "About knowledge entries": the Entries card. */
export function entriesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About knowledge entries',
    sections: [
      {
        heading: 'Data basis',
        text: "An entry is written, unpublished, when an investigation of this plant closes, with the investigation's own title, problem, root cause and recommendations. Newest first.",
      },
      { heading: 'Lesson status', terms: LESSON_STATUS },
      { heading: 'Record quality', text: RECORD_QUALITY },
    ],
  };
}

/** "About lessons from other plants": the From other plants card. */
export function sharedHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About lessons from other plants',
    sections: [
      {
        heading: 'Data basis',
        text:
          'Published entries a manager approver of another plant of your organization shared, as they were shared: title, problem, root cause, recommendations, failure mode, equipment category and lesson status. People, assets, investigations and events stay with that plant. Newest first.',
      },
      { heading: 'Lesson status', terms: LESSON_STATUS },
    ],
  };
}
