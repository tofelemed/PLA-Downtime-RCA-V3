import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The former ⓘ "About the queue", word for word (page 36 ruling 11). */
export const QUEUE_INFO =
  "Periods waiting for you, to prepare, to review, or escalated to your role, earliest due first. Deadlines follow the plant's reconciliation policy.";

const BASIS = 'Due times, Overdue, Waiting for data and escalations come with the list; nothing is worked out on this page.';

/**
 * The one help of the Periods card (page 36 ruling 11, owner D10): what it shows, the groups, the to-do words, the due
 * time, which periods the list holds and who sees which, where a row leads, where other work lives, and the list's time.
 * No plant values are written here (page 16 review). `asOf`: the list's time in the short plant form, null while not
 * loaded.
 */
export function periodsHelp({ asOf }: { asOf: string | null }): CardHelpContent {
  return {
    eyebrow: 'My work',
    title: 'About periods waiting for you',
    sections: [
      { heading: 'What it shows', text: QUEUE_INFO },
      {
        heading: 'Groups',
        terms: [
          { term: 'Overdue', text: 'The current stage is past its due time.' },
          { term: 'Due today', text: 'Due on today’s plant day.' },
          { term: 'Later', text: 'Due later, or waiting for data.' },
        ],
      },
      {
        heading: 'To do',
        terms: [
          { term: 'Prepare and submit', text: 'Not calculated or draft: reconcile it and submit it.' },
          { term: 'Review and approve', text: 'Submitted by someone else: approve or reject it. Your own submission never comes to you.' },
          { term: 'Escalated to …', text: 'Late enough to reach the role named, which you hold, so the period is yours to move.' },
          { term: 'Escalated to you', text: 'Rejected three times, or late enough to pass your role: Due names the role it reached, and the period is still yours to move.' },
        ],
      },
      {
        heading: 'Due',
        text: 'The current stage’s due time on the plant clock. While a period waits for data its deadlines pause, so it never turns overdue or escalates further.',
      },
      {
        heading: 'Which periods',
        text: 'Ended and not approved, from the last two months (62 production days), in your units, covered by an approved plan or declared target; a period with neither waits for one. Period writers prepare, revision approvers review other people’s submissions, and escalations reach the roles the plant’s reconciliation policy names.',
      },
      {
        heading: 'Where a row leads',
        text: 'A submitted period opens on Review & close (approval, stop coding, deadlines); a period still to prepare opens on Reconciliation. A period opens under its unit’s plan; “This unit has no plan to open the period from” leads to Plans instead.',
      },
      { heading: 'Elsewhere', text: 'Pending approvals holds period reviews among the decisions on other records. Stops to code or verify are in Event Hub.' },
      { heading: 'Data basis', text: asOf ? `${BASIS} As of ${asOf}.` : BASIS },
    ],
  };
}
