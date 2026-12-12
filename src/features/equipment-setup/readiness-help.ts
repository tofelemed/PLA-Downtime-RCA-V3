import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/** What the checks read (the readiness ⓘ until page 43, word for word). */
const READINESS_INFO =
  'Checks saved records, effective approvals and the MQTT messages received for the setup unit, for the product, mode and window chosen here (whole production days, at most 31). Updates on return and every minute while this page is visible. Passed refers to the named check; review the remaining evidence on its actual page; manual review and period evidence gates remain required. Nothing is saved or approved here.';

/** The operating-mode field's ⓘ until page 43, word for word. */
const MODE_INFO = 'Must match the production profile. Applied when you leave this field.';

const WINDOW_TEXT = 'Whole production days, at most 31.';

/** The window rule, plus the production-day boundary when the plant's day does not start at midnight. */
function windowText(dayStart: string | null): string {
  if (!dayStart || dayStart === '00:00') return WINDOW_TEXT;
  return `${WINDOW_TEXT} Each production day runs from ${dayStart} to ${dayStart} the next day, named by the date it starts on.`;
}

const STATUSES: HelpSection = {
  heading: 'Statuses',
  terms: [
    { term: 'Passed', text: 'The named check passed; review the remaining evidence on its page.' },
    { term: 'Missing', text: 'Blocks the setup.' },
    { term: 'Needs attention', text: 'A data check to look at.' },
    { term: 'Not checked', text: 'Not checked for this scope yet.' },
    { term: 'Optional', text: 'Needed only when its rule applies.' },
    { term: 'Coverage', text: 'The share of the chosen window the check’s records cover.' },
  ],
};

/**
 * "About readiness checks" (page 43 ruling 12): what the checks read, the window, the operating mode, the statuses and
 * the data basis; every sentence of the former ⓘ kept.
 */
export function readinessHelp(dayStart: string | null): CardHelpContent {
  return {
    eyebrow: 'Configuration',
    title: 'About readiness checks',
    sections: [
      { heading: 'What it checks', text: READINESS_INFO },
      { heading: 'Window', text: windowText(dayStart) },
      { heading: 'Operating mode', text: MODE_INFO },
      STATUSES,
      { heading: 'Data basis', text: 'The time after “As of” on the card, in the plant time zone.' },
    ],
  };
}
