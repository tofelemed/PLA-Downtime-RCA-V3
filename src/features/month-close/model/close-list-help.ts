import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { EYEBROW } from './close-help';

/**
 * The card helps of the month close's list tabs (page 37 ruling 23, owner D10): what each list holds, its columns,
 * where its links lead and why a row may have none. The former ⓘ sentences are kept word for word.
 */
export const UNCOVERED_INFO =
  'Their periods are not counted above and need no approval until a plan covers them. Create or approve a plan version to include them.';

export const EXCEPTIONS_INFO =
  'Open problems of this month’s periods that are not approved yet, from the latest calculation and the recorded stops. Fix each one on the screen its link opens.';

const CAPPED = 'A list shows at most 50 rows; the count above it is always complete, and “The first 50 of 70 are listed.” says when rows are left out.';

export function periodsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About periods not approved',
    sections: [
      { heading: 'What it shows', text: 'The month’s checked periods whose latest revision is not approved yet, earliest first.' },
      {
        heading: 'Columns',
        terms: [
          { term: 'Date · Unit', text: 'The period’s operational date and unit' },
          { term: 'Shift', text: 'The shift; “Day” for a period accounted per day. Left out when every row has the same shift' },
          { term: 'Status', text: 'The latest revision: Not calculated, Draft, In review, or In review (inputs changed). “Declared target missing” when OT has not stated the target of a declared period: it cannot be approved until OT does, so it holds the close' },
          { term: 'Period', text: '“Open period” opens its page; “This unit has no plan to open the period from · Plans” when its unit has no plan' },
        ],
      },
      { heading: 'Where the work is', text: '“My work” lists the periods you can prepare or review.' },
      { heading: 'Data basis', text: CAPPED },
    ],
  };
}

export function daysHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About days not certified',
    sections: [
      { heading: 'What it shows', text: 'Production days (a unit on a date) with a checked period that no manager has certified yet.' },
      { heading: 'Why a day has no link', text: 'A day is certified on its period’s page, on Review & close; this list does not carry the day’s period, so it opens nothing.' },
      { heading: 'Data basis', text: CAPPED },
    ],
  };
}

export function uncoveredHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About days without a plan or target',
    sections: [
      { heading: 'What it shows', text: `The month’s production days that have ended whose periods and scheduled shifts have no approved plan or declared target. A day still to come is not listed: it cannot be missing its plan or target yet. ${UNCOVERED_INFO}` },
      { heading: 'Declared units', text: 'On a declared unit a period is checked once it is calculated on the declared basis, its OT target stated or not; a missing target holds its approval and the close. Until it is calculated its day is listed here.' },
      {
        heading: 'Columns',
        terms: [
          { term: 'Date · Unit', text: 'The production day and its unit' },
          { term: 'Shifts', text: 'Periods and scheduled shifts of the day that wait for a plan' },
        ],
      },
      { heading: 'Data basis', text: CAPPED },
    ],
  };
}

export function proposalsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About open change proposals',
    sections: [
      { heading: 'What it shows', text: 'Change proposals still open on the month’s periods, oldest first.' },
      {
        heading: 'Columns',
        terms: [
          { term: 'Date', text: 'The period’s operational date' },
          { term: 'Change', text: 'What opened it: an event, actuals, the plan, a rate, the calendar, a source record, a recalculation, a valuation input or a proposed correction' },
          { term: 'Reason', text: 'The reason of a proposed correction; “System proposal” when a change opened it' },
          { term: 'Created · Period', text: 'When it opened, and the period’s page' },
        ],
      },
      { heading: 'Data basis', text: CAPPED },
    ],
  };
}

export function exceptionsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About accounting exceptions',
    sections: [
      { heading: 'What it shows', text: EXCEPTIONS_INFO },
      {
        heading: 'Problems',
        terms: [
          { term: 'Residual beyond tolerance', text: 'Unaccounted loss above the unit’s tolerance: opens the period’s reconciliation' },
          { term: 'Claims exceed measurement', text: 'Loss claims larger than what was measured: opens the reconciliation' },
          { term: 'Bridge decision needed', text: 'Loss candidates larger than the plan gap: opens the reconciliation' },
          { term: 'Plan allocation needed', text: 'The plan target needs allocating to the period’s products: opens the reconciliation' },
          { term: 'Stale submission', text: 'Inputs changed after submission: opens the review' },
          { term: 'Substitute actuals source', text: 'Actuals came from a substitute source: opens the actuals' },
          { term: 'Uncoded stops', text: 'Stops without a reason in the period: opens the stops to code' },
          { term: 'Duplicate stops to review', text: 'A duplicate-stop suggestion waits for a decision: opens the review of duplicates' },
        ],
      },
      { heading: 'Filters', text: 'Unit and problem filter the list; they stay in the address, so a shared link keeps them.' },
    ],
  };
}

export function historyHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About close history',
    sections: [
      { heading: 'What it shows', text: 'Every step recorded for this month, newest first: who did it, when, and the comment or reason given.' },
      { heading: 'Self-decided (SuperAdmin)', text: 'The badge marks a step a SuperAdmin signed in a month whose earlier step they had signed: separation of duties was waived under the SuperAdmin authority.' },
      { heading: 'Data basis', text: 'The latest 50 steps of the month.' },
    ],
  };
}
