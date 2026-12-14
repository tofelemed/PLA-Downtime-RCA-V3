import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { READ_ONLY_REASON } from './week-start-choices';

/** The ⓘ texts of Plant settings, word for word, now inside each card's one help (page 62 ruling 4). */
export const DISPLAY_INFO = 'Applies to every screen and PDF export of this plant, for every user. CSV exports keep ISO dates.';
export const WEEK_INFO = "Weekly trends and reports group the plant's days from this weekday on. Which days are worked is set by the shift calendar.";
export const PLANT_INFO = 'The time zone is set on the plant, under Organizations & plants.';
export const LOSS_ACCOUNTING_INFO =
  'How the plant accounts its production losses: one period per shift or per day, and whether the loss is computed from measurements and stops or declared by OT. A change is a draft by the plant administrator or production accounting; it applies only once production accounting or the manager approves it.';
export const CADENCE_INFO =
  "Declared applies only to units with a PLA cadence; each unit's cadence, requested and approved per unit, also sets whether its periods are shifts or production days. Every other unit is computed per shift.";
export const BASIS_INFO =
  'Computed: the loss is target − measured actual, explained by stops and quality events. Declared: the loss is the shortfall OT reports in its production loss event, coded by reason in the Event Hub; stops no longer price the loss and OEE is not available.';
export const TARGET_INFO = "Traverse Forge plan, or the planned figure in OT's event.";
export const EFFECTIVE_INFO = 'The new rules apply from this date. Approved periods before it are untouched; open ones are rebuilt.';

const EYEBROW = 'Admin panel';
const RULES_EYEBROW = 'Loss accounting rules';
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
      { heading: 'Weekend days', text: 'The days month close does not count as working days. Changing them moves the close deadlines of months not yet closed; a closed month keeps its own. At least one working day stays.' },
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

/** Loss accounting's "?" (owner 14 Dec 2026): the identity tolerance formula and the hard rules only. */
export function lossAccountingHelp(): CardHelpContent {
  return {
    eyebrow: RULES_EYEBROW,
    title: 'About loss accounting',
    sections: [
      { heading: 'Identity tolerance', lines: ['| (target − actual) − declared shortfall | ≤ identity tolerance'] },
      { heading: 'Declared basis', text: 'Applies only to units with a PLA cadence; every other unit is computed per shift.' },
      { heading: 'Approval', text: 'A change applies once production accounting or the manager approves it, never its author.' },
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
      { heading: 'Which units', text: CADENCE_INFO },
      { heading: 'Loss basis', text: BASIS_INFO },
      { heading: 'Target', text: TARGET_INFO },
      { heading: 'Effective from', text: EFFECTIVE_INFO },
    ],
  };
}

/** The PLA cadence's "?" (owner 14 Dec 2026): its hard rules only. */
export function cadenceHelp(): CardHelpContent {
  return {
    eyebrow: RULES_EYEBROW,
    title: 'About the PLA cadence',
    sections: [
      { heading: 'Rules', text: 'Per unit and dated: per shift or per day (per day only on the declared basis). The until date is not included. Approved days are never rebuilt; another approver decides each request.' },
    ],
  };
}
