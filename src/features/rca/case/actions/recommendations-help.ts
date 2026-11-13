import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * "About recommendations" (page 19 rulings 8, 32; Ask 7): what a recommendation is, its statuses, the closure rule that
 * moves them out of Open, tasks are not actions, and the estimated cost has no recorded currency.
 */
export function recommendationsHelp(): CardHelpContent {
  return {
    eyebrow: 'Investigation',
    title: 'About recommendations',
    sections: [
      { heading: 'What it shows', text: 'Proposed measures from the analysis; actions carry them out. A row lists its implementing actions with their status; each opens its action below.' },
      {
        heading: 'Statuses',
        terms: [
          { term: 'Open, Planned, In progress', text: 'Set by the team on the recommendation.' },
          { term: 'Done, Cancelled', text: 'Set by the team, or at closure as below.' },
        ],
      },
      {
        heading: 'At closure',
        text: 'When the closure is approved, a recommendation whose actions are all done (cancelled ones left out) becomes Done, and one whose actions were all cancelled becomes Cancelled. One without actions, or with an action still open, keeps its status.',
      },
      {
        heading: 'Tasks',
        text: 'Tasks are Task Management items, created for the investigation, a recommendation or an action; a done task never completes an action. The same title is never created twice for the investigation. "Tasks" opens Task Management.',
      },
      { heading: 'Est. cost', text: 'Shown as typed, for roles that see money: no currency is recorded with it.' },
      { heading: 'Who does what', text: 'Reliability engineers and manager approvers add and edit recommendations on an open investigation; a row opens its edit page. On a closed investigation they are read only.' },
    ],
  };
}
