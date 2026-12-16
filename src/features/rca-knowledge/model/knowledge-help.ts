import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * The "?" of the knowledge base's two cards, trimmed to the rules and the data basis in a few short lines (owner 14–16
 * Dec 2026: "?" only for a formula, a ranking rule or the data basis). Words only: every figure is the record's own.
 */
const EYEBROW = 'Knowledge base';

const LESSON_STATUS = 'Verified practice = actions verified effective; Caution: not effective = verified not effective; Not verified = closed without an effective verdict.';

const RECORD_QUALITY =
  'Record quality, 0–100 = root cause written 30 + problem statement 15 + recommendations 10 + actions tracked 10 + verified effective 10 + unit or asset named 10 + still linked to its investigation 5 + helpful votes 10.';

/** "About knowledge entries": the Entries card. */
export function entriesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About knowledge entries',
    sections: [
      { heading: 'Data basis', text: 'Written, unpublished, from the investigation’s own record when an investigation of this plant closes. Newest first.' },
      { heading: 'Lesson status', text: LESSON_STATUS },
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
        text: 'Published entries a manager approver of another plant of your organization shared, as shared; its people, assets, investigations and events stay with that plant. Newest first.',
      },
      { heading: 'Lesson status', text: LESSON_STATUS },
    ],
  };
}
