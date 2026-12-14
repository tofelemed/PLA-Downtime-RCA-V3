import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/**
 * The "?" of the task cards (owner P01 D4, 15 Dec Reliability brief): the rules only — list order, when a task is
 * overdue, and that completing a task never completes an investigation's action. Column meanings and how-to text are gone.
 */
const EYEBROW = 'Tasks';

const NEVER_COMPLETES_ACTION =
  'A task that carries an investigation’s action never completes the action: the action still needs its completion evidence and a verifier other than its owner.';

const OVERDUE_RULE = 'Overdue: the due plant day has ended and the task is neither completed nor cancelled.';

/** The "?" of the Tasks card: order, overdue, completion. */
export function taskListHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the task list',
    sections: [
      { heading: 'Order', text: 'Earliest due date first; tasks without a due date last. 20 per page.' },
      { heading: 'Overdue', text: OVERDUE_RULE },
      { heading: 'Completing a task', text: NEVER_COMPLETES_ACTION },
    ],
  };
}

/** The "?" of the task page's Linked record card: what completing and Remove link do to an action. */
export function taskLinkHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the linked record',
    sections: [
      { heading: 'Completing a task', text: NEVER_COMPLETES_ACTION },
      { heading: 'Remove link', text: 'A task made for an action then no longer tells the action when it is completed.' },
    ],
  };
}

const LIST_COLUMNS: HelpSection = {
  heading: 'Columns',
  terms: [
    { term: 'Task', text: 'The title (the description on hover)' },
    { term: 'Priority', text: 'Low, Medium, High or Critical: how urgent the work is, set by people' },
    { term: 'Status', text: 'Open or In progress' },
    { term: 'Due', text: 'The plant day the task is due; “Overdue” once that day has ended and the task is still open or in progress' },
    {
      term: 'Linked to',
      text: '“Investigation” or “Investigation action” opens the investigation, or the action’s page. RCA recommendation, Production event and Production plan have no page to open here',
    },
  ],
};

/** The help of My work's Tasks card "My open tasks" (page 36 ruling 16). */
export function myOpenTasksHelp(): CardHelpContent {
  return {
    eyebrow: 'My work',
    title: 'About my open tasks',
    sections: [
      {
        heading: 'What it shows',
        text: 'Open and in-progress tasks assigned to you, earliest due date first; tasks without a due date come last. 20 per page. A row opens the task.',
      },
      LIST_COLUMNS,
      { heading: 'Completing a task', text: `Open the task to complete it. ${NEVER_COMPLETES_ACTION}` },
      { heading: 'All my tasks', text: 'Opens Tasks with My tasks on, every status.' },
    ],
  };
}
