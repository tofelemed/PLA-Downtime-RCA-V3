import type { MonthCloseView } from '@/api/v2/types/month-close';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { roleListLabel } from '@/features/ux-kit/labels';
import { weekendText } from './close-labels';

/**
 * The card helps of the month close's Overview (page 37 ruling 23, owner D10): the former ⓘ texts word for word where
 * still true, then what each figure means, how the steps follow each other and the data basis. No "server".
 */
export const EYEBROW = 'Month close';

/** The former ⓘ of "Sign-offs", kept word for word. */
export const SIGN_OFFS_INFO = 'Plant management closes the quantities; finance signs off independently and locks the month.';

/** The former ⓘ of the month end, kept word for word. */
export const MONTH_END_INFO = 'The month must have ended in plant time, and each scheduled shift needs its period approved before the close.';

/** The working-day line of "About close status": the weekend is the plant setting (Task 1.6), kept by an acted-on month (1.9). */
export const workingDayLine = (view: Pick<MonthCloseView, 'policy'>) =>
  `Working days skip ${weekendText(view.policy.weekendDays)}, the weekend in Plant settings (a month keeps the weekend it was first acted on under), and the plant's holidays.`;

const HEADLINE_TERMS: HelpSection = {
  heading: 'The headline',
  terms: [
    { term: 'Prerequisites met.', text: 'Every count that blocks the close is settled and the month has ended' },
    { term: 'Prerequisites met — waiting for the month to end.', text: 'Only the month end is still to come' },
    { term: 'Prerequisites need attention.', text: 'A count, or an expected period that does not exist yet, still blocks the close' },
    { term: 'This month has not started yet.', text: 'Its first production day has not begun on the plant clock' },
    { term: 'Month locked.', text: 'Finance has locked the month; nothing is checked any more' },
  ],
};

/** "About prerequisites": the counts, the headline, missing expected periods and the days the close leaves out. */
export function prerequisitesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About prerequisites',
    sections: [
      { heading: 'What it shows', text: 'What still holds this month’s close: periods not approved, production days not certified and open change proposals, counted by operational date over every unit.' },
      HEADLINE_TERMS,
      {
        heading: 'Counts',
        terms: [
          { term: 'Periods not approved', text: 'Periods of the month whose latest revision is not approved; “x of y approved” counts the periods the close checks' },
          { term: 'Days not certified', text: 'Production days (a unit on a date) with a checked period that no manager has certified. “Certification does not block close under this policy” when the policy does not require it' },
          { term: 'Open proposals', text: 'Change proposals still open on the month’s periods. “Open proposals do not block close under this policy” when the policy lets the month close with them' },
        ],
      },
      { heading: 'Expected periods missing', text: `A scheduled shift an approved plan covers that has no production period yet: it cannot be approved, so it holds the close. ${MONTH_END_INFO}` },
      {
        heading: 'Not in this close',
        text: 'A period is checked when an approved plan covers it or, on a declared unit, once it is calculated on the declared basis; a missing OT target then holds its approval, and so the close. A day whose periods have neither is not part of the close: its periods need no approval until a plan or a target covers them. Only days that have ended are counted: a day still to come cannot be missing its plan or target yet. The Days tab lists those days.',
      },
      { heading: 'Where the counts lead', text: 'Each tile opens its tab for the same month.' },
    ],
  };
}

/** "About close status": the states, the working-day rule, the deadlines, the month end and the time of the figures. */
export function closeStatusHelp(view: MonthCloseView, asOfText: string): CardHelpContent {
  const { policy } = view;
  return {
    eyebrow: EYEBROW,
    title: 'About close status',
    sections: [
      { heading: 'What it shows', text: 'Where the month’s close stands and by when each sign-off is due.' },
      {
        heading: 'States',
        terms: [
          { term: 'Open', text: 'Nothing signed yet' },
          { term: 'Quantities closed', text: 'Plant management has closed the quantities; finance signs off next' },
          { term: 'Finance signed off', text: 'Finance has signed off; the lock comes next' },
          { term: 'Locked', text: 'The month is locked and is never reopened' },
        ],
      },
      {
        heading: 'Deadlines',
        lines: [
          workingDayLine(view),
          `Quantities are closed by working day ${policy.quantitiesCloseWorkingDay} after the month ends; finance signs off by working day ${policy.financeSignOffWorkingDay}.`,
          'A deadline ends at midnight plant time after its day; “Overdue” shows once it has passed.',
          '“Holidays counted” lists the plant’s holidays that moved a deadline.',
        ],
      },
      { heading: 'Month end', text: `The month ends when its last production day ends in plant time (a production day can run past midnight). ${MONTH_END_INFO}` },
      { heading: 'Data basis', text: `The plant’s month close policy, version ${policy.version}, and its published calendar · as of ${asOfText}.` },
    ],
  };
}

/** "About sign-offs": who signs each step, separation of duties, materiality, lock and reopen, the correction path. */
export function signOffsHelp(view: MonthCloseView): CardHelpContent {
  const reviewers = roleListLabel(view.policy.materialityReviewerRoles);
  return {
    eyebrow: EYEBROW,
    title: 'About sign-offs',
    sections: [
      { heading: 'What it shows', text: `${SIGN_OFFS_INFO} Each step shows who signed it and when, or “Not yet”.` },
      {
        heading: 'Who signs',
        terms: [
          { term: 'Quantities closed (plant management)', text: 'A manager approver confirms every period of the month is approved, every day certified when the policy requires it, and the month has ended' },
          { term: 'Materiality review', text: `When the month’s adjustments reach the policy’s threshold, a reviewer (${reviewers}) confirms them before finance signs off` },
          { term: 'Finance sign-off', text: 'A finance approver signs off the closed quantities' },
          { term: 'Locked', text: 'A finance approver locks the month after the sign-off, typing the month to confirm; a locked month is never reopened' },
        ],
      },
      { heading: 'Separation of duties', text: 'Whoever closed the quantities does not sign off finance; SuperAdmin may sign both.' },
      { heading: 'Reopen', text: 'Plant management or finance can reopen a month that is closing, with a reason: every sign-off is cleared and the close starts again.' },
      {
        heading: 'Corrections',
        lines: [
          'Production accounting or plant management propose one from the period page (“Propose a correction”); another approver decides it.',
          'While the month is closing, a correction is proposed now and decided after the month is locked or reopened.',
          'After the lock, approved periods change only through a correction proposal, marked “after close”.',
        ],
      },
    ],
  };
}

/** "About materiality": how the threshold is checked, what is summed (sizes, per unit of measure), who reviews. */
export function materialityHelp(view: MonthCloseView): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About materiality',
    sections: [
      { heading: 'What it shows', text: 'Whether this month needs the extra materiality review before finance signs off, and what the month adjusted.' },
      {
        heading: 'How it is checked',
        text: 'The adjustment lines of the month’s approved revisions — bridge, classified as unaccounted and tolerance adjustment — are summed per unit of measure as sizes, signs ignored. When a sum reaches the policy’s threshold for its unit, the review is required.',
      },
      {
        heading: 'Figures',
        terms: [
          { term: 'Adjusted this month', text: 'That sum for one unit of measure; sums of different units are never added' },
          { term: 'Adjusted, threshold', text: 'A unit of measure whose sum reached the policy’s threshold, with the threshold' },
        ],
      },
      { heading: 'Who reviews', text: `${roleListLabel(view.policy.materialityReviewerRoles)}, as the policy names; never the person who closed the quantities.` },
      { heading: 'Where the lines are', text: 'Each adjustment line is on its period’s page, on Review & close.' },
    ],
  };
}
