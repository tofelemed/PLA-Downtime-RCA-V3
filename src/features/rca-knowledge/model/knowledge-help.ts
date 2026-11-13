import type { CardHelpContent, HelpTerm } from '@/features/ux-kit/card-help';

/**
 * The help of the knowledge base's two cards (page 24 ruling 7, owner D10): one dialog per card, titled in sentence
 * case, with the cards' former ⓘ texts word for word. Words only: every figure is the record's own.
 */
const EYEBROW = 'Knowledge base';

const COLUMNS: readonly HelpTerm[] = [
  { term: 'Entry', text: "The investigation's title, with its root cause under it" },
  { term: 'Lesson', text: "Whether the investigation's fix was verified effective when it closed (below)" },
  {
    term: 'Record quality',
    text:
      'How complete the investigation record is, 0–100, from eight factors: root cause written 30, problem statement 15, recommendations 10, actions tracked 10, verified effective 10, unit or asset named 10, still linked to its investigation 5, helpful votes 10. The entry shows each factor',
  },
  { term: 'State', text: 'Published: reviewed and released by a reliability engineer or manager approver. Unpublished: written at closure, not reviewed yet. Every member sees both' },
  { term: 'Unit · Asset', text: 'Named on the entry; "Whole plant" when no unit is named. The Unit column is left out while one unit is chosen' },
  { term: 'Helpful', text: 'People who marked the entry helpful; one vote per person' },
  { term: 'Closed', text: 'The plant day the investigation closed' },
];

const LESSON_STATUS: readonly HelpTerm[] = [
  { term: 'Verified practice', text: "The investigation's actions were verified effective: a fix other units can consider" },
  { term: 'Caution: not effective', text: 'The fix was verified not effective: shared early as a warning, not as a success' },
  { term: 'Not verified', text: 'The investigation closed without an effective verdict; treat the fix as unproven' },
];

const FILTERS: readonly HelpTerm[] = [
  { term: 'Search', text: 'Words in the title, root cause, problem statement or description' },
  { term: 'Unit', text: 'The unit named on the entry' },
  { term: 'Asset', text: 'The asset named on the entry, or an asset of an event linked to its investigation' },
  { term: 'Reason code', text: 'Entries whose investigation links an event coded with that reason' },
  { term: 'State', text: 'Published, unpublished or both' },
];

const EMPTY: readonly HelpTerm[] = [
  { term: 'No knowledge entry yet', text: 'No investigation of this plant has closed yet, or none in your units' },
  { term: 'No entry matches these filters', text: 'Entries exist, but none matches; Clear filters shows them all' },
];

/** "About knowledge entries": the Entries card. */
export function entriesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About knowledge entries',
    sections: [
      {
        heading: 'What it shows',
        text:
          "Learning from closed investigations of this plant. Entries are written when an investigation closes; a reliability engineer or manager publishes them. Newest first, by when the entry was written; 20 a page. Nothing in an entry is generated: it carries the investigation's own title, problem, root cause and recommendations.",
      },
      { heading: 'Columns', terms: COLUMNS },
      { heading: 'Lesson status', terms: LESSON_STATUS },
      { heading: 'Filters', terms: FILTERS },
      { heading: 'When the list is empty', terms: EMPTY },
      {
        heading: 'Export',
        text:
          'Export CSV writes every entry that matches the filters, up to 2,000: title, problem, root cause, lesson, recommendations, unit, asset, record quality, published, helpful and not helpful votes, and the closing time in UTC.',
      },
    ],
  };
}

const SHARED_STATUS: readonly HelpTerm[] = [
  { term: 'Verified practice', text: 'The fix was verified effective at the other plant' },
  { term: 'Caution: not effective', text: 'The fix was verified not effective: a warning' },
  { term: 'Not verified', text: 'Closed without an effective verdict' },
];

/** "About lessons from other plants": the From other plants card. */
export function sharedHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About lessons from other plants',
    sections: [
      {
        heading: 'What it shows',
        text: 'Lessons other plants of your organization shared. Check the fit (process, operating envelope, design) and use your own change control before copying a change.',
      },
      {
        heading: 'What is shared',
        text:
          'A manager approver of the other plant shares a published entry. You read it here as it was shared: the title, problem, root cause, recommendations, failure mode, equipment category and lesson status. People, assets, investigations and events stay with the other plant. Newest first. The filters of Entries do not apply here.',
      },
      { heading: 'Lesson status', terms: SHARED_STATUS },
    ],
  };
}
