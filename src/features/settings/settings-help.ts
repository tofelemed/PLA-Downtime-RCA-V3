import type { LossAccountingPolicyView } from '@/api/v2/types/loss-accounting';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { READ_ONLY_REASON } from './week-start-choices';

/** The ⓘ texts of Plant settings, word for word, now inside each card's one help (page 62 ruling 4). */
export const DISPLAY_INFO = 'Applies to every screen and PDF export of this plant, for every user. CSV exports keep ISO dates.';
export const WEEK_INFO = "Weekly trends and reports group the plant's days from this weekday on. Which days are worked is set by the shift calendar.";
export const PLANT_INFO = "The time zone is set on the plant's sites and calendars.";
export const LOSS_ACCOUNTING_INFO =
  'How the plant accounts its production losses: one period per shift or per day, and whether the loss is computed from measurements and stops or declared by OT. A change is a draft by the plant administrator or production accounting; it applies only once production accounting or the manager approves it.';
export const GRAIN_INFO = 'One accounting period per shift, or one per day starting at the day start.';
export const BASIS_INFO =
  'Computed: the loss is target − measured actual, explained by stops and quality events. Declared: the loss is the shortfall OT reports in its production loss event, coded by reason in the Event Hub; stops no longer price the loss and OEE is not available.';
export const TARGET_INFO = "Traverse Forge plan, or the planned figure in OT's event.";
export const EFFECTIVE_INFO = 'The new rules apply from this date. Approved periods before it are untouched; open ones are rebuilt.';

const EYEBROW = 'Admin panel';
const WHO_CHANGES = { heading: 'Who can change it', text: READ_ONLY_REASON };
const RECORDED = { heading: 'Recorded', text: 'Every change is recorded in the audit log with its old and new value.' };

export function displayHelp(): CardHelpContent {
  return { eyebrow: EYEBROW, title: 'About date and number display', sections: [{ heading: 'What it sets', text: DISPLAY_INFO }, WHO_CHANGES, RECORDED] };
}

export function weekHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the reporting week',
    sections: [
      { heading: 'What it sets', text: WEEK_INFO },
      { heading: 'Week names', text: 'A week from Monday keeps its ISO week name; a week from any other day is named by its first day.' },
      WHO_CHANGES,
      RECORDED,
    ],
  };
}

export function plantHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the plant',
    sections: [
      { heading: 'Time zone', text: `${PLANT_INFO} It locks once the plant has calculated periods or published calendars.` },
      { heading: 'Organization and code', text: 'Changed under Organizations & plants.' },
    ],
  };
}

/** The regime's parts, each in one line, with the tolerance and the cross-check of the version in force. */
export function lossAccountingHelp(policy: LossAccountingPolicyView | undefined): CardHelpContent {
  const tolerance = policy ? `${policy.identityTolerance} t in force: ` : '';
  const crossCheck = policy ? (policy.stopsCrossCheck ? 'On in force: ' : 'Off in force: ') : '';
  return {
    eyebrow: EYEBROW,
    title: 'About loss accounting',
    sections: [
      { heading: 'What it shows', text: LOSS_ACCOUNTING_INFO },
      {
        heading: 'The regime',
        terms: [
          { term: 'Accounting period', text: GRAIN_INFO },
          { term: 'Loss basis', text: BASIS_INFO },
          { term: 'Target', text: TARGET_INFO },
          { term: 'Accounting unit and product', text: 'The unit whose OT production loss event is accounted, and the product the declared figures are booked to when the unit runs several products and no plan covers the day.' },
          { term: 'Identity tolerance', text: `${tolerance}how far target − actual may differ from the declared shortfall, in the event's unit.` },
          { term: 'Stops cross-check', text: `${crossCheck}declared losses are checked against the recorded stops.` },
        ],
      },
      { heading: 'Effective from', text: EFFECTIVE_INFO },
      { heading: 'Separation of duties', text: 'The person who drafts a version never approves it; a super administrator’s own decision is flagged.' },
    ],
  };
}

/** The Change loss accounting sheet's one help: the four field ⓘ texts. */
export function lossChangeHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About a loss accounting change',
    sections: [
      { heading: 'Saved as a draft', text: 'It applies once production accounting or the manager approves it, never by its author.' },
      { heading: 'Accounting period', text: GRAIN_INFO },
      { heading: 'Loss basis', text: BASIS_INFO },
      { heading: 'Target', text: TARGET_INFO },
      { heading: 'Effective from', text: EFFECTIVE_INFO },
    ],
  };
}
