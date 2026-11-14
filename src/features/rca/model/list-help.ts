import { pageNameOf } from '@/features/auth/navigation-items';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/**
 * The one help of each RCA list card (page 18 rulings 8, 9, 21): the former ⓘ texts and the operator description word
 * for word, then what each count, column and filter means, where a row leads and who decides.
 */
const CASES_INFO = 'Triggers only recommend an investigation; a person opens and closes it.';
const ACTIONS_INFO = 'Actions of the investigations you can see, earliest due date first; actions without a due date come last.';
const RECOMMENDED_INFO = 'Stops where an RCA trigger fired and no investigation is linked yet. Triggers only recommend; a person decides.';
const OWNER_INFO =
  'Corrective and preventive actions you own. Open the investigation to record progress and completion evidence; someone else checks the evidence and marks the action done.';

const OVERDUE_ACTION = 'The due plant day is over and the action is open or in progress.';
const ACTION_ROW_LEADS = 'To its investigation’s Recommendations & actions.';

const CASE_COUNTS: HelpSection = {
  heading: 'The counts',
  text: 'A count filters the list; it is drawn pressed while the list shows exactly what it counts.',
  terms: [
    { term: 'All', text: 'Every investigation you can see.' },
    { term: 'Draft … Closed', text: 'Investigations in that status.' },
    { term: 'Overdue', text: 'The target close day is over and the investigation is not closed. Overdue actions are counted per row, in the Actions column.' },
    { term: 'Open critical', text: 'Priority Critical and not closed.' },
  ],
};

const CASE_COLUMNS: HelpSection = {
  heading: 'Columns',
  terms: [
    {
      term: 'Status',
      text: 'Draft, In progress, Analysis, Monitoring, Closure review (waiting for an independent manager approver), Closed. “Re-evaluate”: the failure mode recurs above its baseline since the closure; a person decides whether to reopen.',
    },
    { term: 'Priority', text: 'Chosen by the team. “Not set” when nobody chose one.' },
    { term: 'Lead, Unit', text: 'The team lead (“No lead” when none is named) and the unit (“Whole plant” when the investigation names no unit).' },
    { term: 'Trigger', text: 'The first event linked to the investigation, by link time; “No linked stop” when none is linked.' },
    {
      term: 'Actions',
      text: 'Done of all actions, cancelled ones left out; “overdue” = open or in progress past the due day. Opens the investigation’s Recommendations & actions.',
    },
    { term: 'Target close, Opened', text: 'Plant days.' },
  ],
};

const CASE_FILTERS: HelpSection = {
  heading: 'Filters',
  terms: [
    { term: 'Search titles', text: 'Words in the investigation’s title.' },
    { term: 'Status, priority', text: 'One status or one priority.' },
    { term: 'Target date', text: 'Overdue (as counted above) or not overdue.' },
    { term: 'Open or closed', text: 'Open only: every status but Closed. Closed only: the closed investigations.' },
    { term: 'Cause', text: 'Set from Recurring causes: the investigations that name that cause code. Remove it on its chip.' },
  ],
};

export function casesHelp(): CardHelpContent {
  return {
    eyebrow: pageNameOf('/rca'),
    title: 'About investigations',
    sections: [
      { heading: 'What it shows', text: `${CASES_INFO} The investigations of the plant and units you can see, newest first, 20 per page.` },
      CASE_COUNTS,
      CASE_COLUMNS,
      CASE_FILTERS,
      {
        heading: 'Who does what',
        text: 'Reliability engineers and manager approvers open investigations, link stops and dismiss recommendations. An independent manager approver approves or rejects the closure and reopens a closed investigation.',
      },
    ],
  };
}

export function actionsHelp(): CardHelpContent {
  return {
    eyebrow: pageNameOf('/rca'),
    title: 'About actions',
    sections: [
      { heading: 'What it shows', text: ACTIONS_INFO },
      {
        heading: 'Filters',
        terms: [
          { term: 'Mine', text: 'On by default: only the actions you own.' },
          { term: 'Overdue', text: OVERDUE_ACTION },
          {
            term: 'Effectiveness pending',
            text: 'Waiting for the effectiveness result: a baseline is set and the verification window has an end, but no result is in yet; cancelled actions are left out. The Dashboard counts the same actions.',
          },
          { term: 'Status', text: 'Open, In progress, Done, Cancelled.' },
        ],
      },
      { heading: 'Where a row leads', text: ACTION_ROW_LEADS },
      {
        heading: 'Who does what',
        text: 'Owners update the progress and evidence of their own open actions. Someone other than the owner checks the evidence and marks the action done.',
      },
    ],
  };
}

export function recommendedHelp(): CardHelpContent {
  return {
    eyebrow: pageNameOf('/rca'),
    title: 'About recommended investigations',
    sections: [
      { heading: 'What it shows', text: RECOMMENDED_INFO },
      {
        heading: 'What a row says',
        text: 'What fired and the RCA policy or rule version; “provisional (event still open)” until the stop ends; “added to the open investigation about the same problem” when a repeat was linked to an open investigation.',
      },
      {
        heading: 'The decisions',
        terms: [
          { term: 'Create investigation', text: 'Opens a new investigation with the stop and its evidence package.' },
          { term: 'Link to existing', text: 'Adds the stop to an investigation that is open.' },
          { term: 'Dismiss', text: 'With a reason, kept with the recommendation.' },
          { term: 'Open investigation', text: 'Re-evaluate rows: the closed investigation, where an independent manager approver may reopen it.' },
        ],
      },
      { heading: 'Who decides', text: 'Reliability engineers and manager approvers.' },
    ],
  };
}

/**
 * The help of the operator's own list and of My work's RCA actions tab (one shared body, page 36 ruling 15): `eyebrow`
 * names the page it sits on (default the operator's page, "My RCA actions").
 */
export function myActionsHelp({ eyebrow = 'My RCA actions' }: { eyebrow?: string } = {}): CardHelpContent {
  return {
    eyebrow,
    title: 'About my RCA actions',
    sections: [
      { heading: 'What it shows', text: OWNER_INFO },
      {
        heading: 'Status',
        terms: [
          { term: 'To do', text: 'Open or in progress.' },
          { term: 'Overdue', text: 'The due plant day is over and the action is still to do.' },
        ],
      },
      { heading: 'Where a row leads', text: ACTION_ROW_LEADS },
    ],
  };
}
