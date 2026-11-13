import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** "About the investigation" on the event page (page 30 ruling 18), under the page's eyebrow "Event". */
export function investigationHelp(): CardHelpContent {
  return {
    eyebrow: 'Event',
    title: 'About the investigation',
    sections: [
      {
        heading: 'Recommendations',
        text: 'The plant’s RCA trigger policy recommends an investigation (a long unplanned stop, a share of the daily plan, the same failure repeating…); a person creates, links or dismisses it. A recommendation never changes the event’s state.',
      },
      { heading: 'Linked investigation', text: 'The investigation this event belongs to; it opens in RCA analysis.' },
      {
        heading: 'Similar past investigations',
        text: 'Knowledge entries ranked by what they share with this event: failure mode first, then asset, reason, words of the description, unit. This event’s own investigation is left out. Lesson status and record quality are classifications, not alarms.',
      },
      { heading: 'Who can', text: 'Reliability engineers and manager approvers create, link and dismiss.' },
    ],
  };
}
