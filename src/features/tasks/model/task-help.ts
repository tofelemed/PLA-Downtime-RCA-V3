import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/**
 * The one help of each task card (page 27 ruling 6, owner D10): the former ⓘ sentence word for word, then how the counts
 * fit together, what each count and column means, where a count leads, and what completing a task does and does not do.
 */
export const SUMMARY_INFO = 'Counts use search, priority and My tasks. Status and Overdue only filter the task list.';

const EYEBROW = 'Tasks';

const NEVER_COMPLETES_ACTION =
  'A task that carries an investigation’s action never completes the action: the action still needs its completion evidence and a verifier other than its owner.';

const COUNT_TERMS: HelpSection = {
  heading: 'Counts',
  terms: [
    { term: 'All tasks', text: 'Every task that matches the search, priority and My tasks' },
    { term: 'Open · In progress', text: 'Not started yet · being worked on' },
    { term: 'Completed · Cancelled', text: 'Done · stopped, kept as a record' },
    { term: 'Overdue', text: 'The due day has ended on the plant clock and the task is neither completed nor cancelled' },
  ],
};

/** `asOf`: the counts’ time in the short plant form ("13 Nov 10:42"), null while the counts are not loaded. */
export function taskCountsHelp({ asOf }: { asOf: string | null }): CardHelpContent {
  const basis = 'The plant’s tasks that match the search, priority and My tasks';
  return {
    eyebrow: EYEBROW,
    title: 'About task counts',
    sections: [
      { heading: 'What it shows', text: SUMMARY_INFO },
      {
        heading: 'How the counts fit together',
        lines: ['All tasks = Open + In progress + Completed + Cancelled', 'Overdue is part of Open and In progress; it is never added to them'],
      },
      COUNT_TERMS,
      {
        heading: 'Where the counts lead',
        text: '“List ↓” shows the tasks behind a count in the list below: it sets the list’s status (or Overdue only) and keeps the search, priority and My tasks.',
      },
      { heading: 'Data basis', text: asOf ? `${basis} · as of ${asOf}.` : `${basis}.` },
    ],
  };
}

const LIST_COLUMNS: HelpSection = {
  heading: 'Columns',
  terms: [
    { term: 'Task', text: 'The title and the first line of the description (the whole description on hover)' },
    { term: 'Assignee', text: 'Who does it; “Former member” when that person has left the plant' },
    { term: 'Priority', text: 'Low, Medium, High or Critical: how urgent the work is, set by people' },
    { term: 'Status', text: 'Open, In progress, Completed or Cancelled' },
    { term: 'Due', text: 'The plant day the task is due; “Overdue” once that day has ended and the task is still open or in progress' },
    {
      term: 'Linked to',
      text: '“Investigation” or “Investigation action” opens the investigation, or the action on its Actions tab. RCA recommendation, Production event and Production plan have no page to open here',
    },
  ],
};

const FORM_FIELDS: HelpSection = {
  heading: 'Fields',
  terms: [
    { term: 'Title · Description', text: 'What is to be done; the title is required' },
    { term: 'Assignee', text: 'An active member of the plant; a person who has left stays shown by name until someone else is chosen' },
    { term: 'Due date', text: 'A plant day. The task is overdue once that day has ended on the plant clock and it is neither completed nor cancelled' },
    { term: 'Priority', text: 'Low, Medium, High or Critical: how urgent the work is' },
    { term: 'Status', text: 'Open, In progress, Completed or Cancelled. Setting it back from Completed clears the completion time' },
  ],
};

/** The help of the task page's one card "Details" (page 28 ruling 3). */
export function taskFormHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About tasks',
    sections: [
      {
        heading: 'What a task is',
        text: 'A piece of work in the plant with one assignee. Every member of the plant whose role is not read-only can create, change, complete or delete any task.',
      },
      FORM_FIELDS,
      {
        heading: 'Linked record',
        text: 'A task opened from an investigation, or made for one of its actions or recommendations, keeps that link and opens it. “Remove link” takes the link away; a task made for an action then no longer tells the action when it is completed.',
      },
      { heading: 'Completing a task', text: `“Mark complete” or the status Completed. ${NEVER_COMPLETES_ACTION}` },
      { heading: 'Delete or Cancelled', text: '“Delete task” removes it for good. The status Cancelled keeps the record.' },
    ],
  };
}

export function taskListHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the task list',
    sections: [
      {
        heading: 'What it shows',
        text: 'Every task of the plant that matches the band, earliest due date first; tasks without a due date come last. 20 per page. A row opens the task.',
      },
      LIST_COLUMNS,
      { heading: 'Completing a task', text: `“Mark complete” asks first. ${NEVER_COMPLETES_ACTION}` },
      { heading: 'Who can change tasks', text: 'Every member of the plant whose role is not read-only can create, change and complete tasks.' },
    ],
  };
}

/** Page 27's columns without Assignee (every row is the reader's own); only open and in-progress tasks are listed. */
const MY_LIST_COLUMNS: HelpSection = {
  heading: 'Columns',
  terms: (LIST_COLUMNS.terms ?? [])
    .filter((term) => term.term !== 'Assignee')
    .map((term) => (term.term === 'Status' ? { ...term, text: 'Open or In progress' } : term)),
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
      MY_LIST_COLUMNS,
      { heading: 'Completing a task', text: `Open the task to complete it. ${NEVER_COMPLETES_ACTION}` },
      { heading: 'All my tasks', text: 'Opens Tasks with My tasks on, every status.' },
    ],
  };
}
