import type { KnowledgeQualityPart } from '@/api/v2/types/rca-knowledge';
import type { CardHelpContent, HelpTerm } from '@/features/ux-kit/card-help';

/** The help of the knowledge entry's four cards (page 25 rulings 10, 13, 15): sentence-case titles, words only. */
const EYEBROW = 'Knowledge entry';

/** "About the lesson": what the entry says and what its lesson status means. */
export function lessonHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the lesson',
    sections: [
      {
        heading: 'What it shows',
        text:
          "What an investigation of this plant learned, written when it closed. Nothing in it is generated: the title, problem, root cause and recommendations are the investigation's own, and the failure mode is the one its linked stops carry most often.",
      },
      {
        heading: 'Lesson status',
        terms: [
          { term: 'Verified practice', text: "The investigation's actions were verified effective: a fix other units can consider, after checking that their equipment and conditions fit" },
          { term: 'Caution: not effective', text: 'The fix was verified not effective: kept as a warning, not as a success' },
          { term: 'Not verified', text: 'The investigation closed without an effective verdict, even if every action was done. Done actions are not proof that the fix worked' },
          { term: 'When it is set', text: 'When the investigation closes, and again if it closes again after a reopening. While it is reopened, its own status shows beside "Investigation"' },
        ],
      },
      {
        heading: 'Facts',
        terms: [
          { term: 'Investigation', text: 'The source investigation\'s status; "Source investigation" opens it. "No longer linked" when the investigation was removed' },
          { term: 'Closed', text: 'The plant day it closed, and who closed it; "Written" follows when the entry was first written on another day' },
          { term: 'Actions', text: 'Done actions of all actions not cancelled; it opens them on the investigation' },
        ],
      },
    ],
  };
}

/** "About publication": the two states and who may change them. */
export function publicationHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About publication',
    sections: [
      { heading: 'What it shows', text: 'Whether the entry has been reviewed and released in this plant, and whether it is shared with the other plants of your organization.' },
      {
        heading: 'States',
        terms: [
          { term: 'Unpublished', text: 'Written at closure, not reviewed yet. Every member of the plant can already read it' },
          { term: 'Published', text: 'Reviewed and released by a reliability engineer or manager approver, named with the day' },
          {
            term: 'Shared with other plants',
            text: 'A manager approver shared the published entry. Other plants read the lesson without people, assets, investigations or events, and check its fit before copying a change',
          },
        ],
      },
      {
        heading: 'Who does what',
        text:
          'Reliability engineers and manager approvers publish and unpublish; manager approvers share and stop sharing. Only a published entry can be shared, and unpublishing also stops sharing. If someone changed the entry while you were reading, the change is refused; reload and decide again.',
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
      {
        heading: 'What it shows',
        text: "How complete the investigation record is, 0–100. It measures what was written down and checked, not the product's quality and not whether the fix worked; the lesson status says that.",
      },
      { heading: 'How the figures fit together', lines },
      { heading: 'Factors', terms: FACTORS },
    ],
  };
}

/** "About helpful votes": one vote per person and where the votes count. */
export function votesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About helpful votes',
    sections: [
      { heading: 'What it shows', text: 'How many people found the entry helpful or not. One vote per person: a second vote replaces the first, and the button you chose stays selected.' },
      { heading: 'Where the votes go', text: 'They feed the "Helpful votes" factor of Record quality. Who voted is not shown. Read-only roles do not vote.' },
    ],
  };
}
