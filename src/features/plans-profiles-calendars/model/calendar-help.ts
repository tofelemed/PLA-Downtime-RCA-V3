import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { siteWordsOf } from '@/features/ux-kit/site-words';

const HOW_CHOSEN = 'A unit uses its own calendar where one is published for the day, otherwise the site calendar. Of a calendar’s published versions whose days include the day, the newest wins.';
const PRODUCTION_DAY = 'The day start decides which production day a shift belongs to. A version stops before its “Effective to” day.';
const SCHEDULED_TIME = 'Scheduled time = the shifts − “No production” holidays − exclusions; a “Reduced hours” holiday keeps only its working windows. Sustained capacity = sustained rate × scheduled time.';
const PUBLISHED = 'A published version never changes: a change is a new version. Another calendar writer publishes it, never the one who drafted it.';

/** The Calendar versions card's "?" (owner 14 Dec 2026: the rules only): which calendar applies, the day, scheduled time. */
export function calendarVersionsHelp({ showsSites }: { showsSites: boolean }): CardHelpContent {
  return {
    title: 'Calendar rules',
    sections: [
      { heading: 'Which calendar applies', text: siteWordsOf(showsSites)(HOW_CHOSEN) },
      { heading: 'Production day', text: PRODUCTION_DAY },
      { heading: 'Scheduled time', text: SCHEDULED_TIME },
      { heading: 'Publishing', text: PUBLISHED },
    ],
  };
}

/** The Crew rotations card's "?": what a crew and a rotation do. */
export function crewsHelp({ showsSites }: { showsSites: boolean }): CardHelpContent {
  return {
    title: 'Crew rules',
    sections: [
      { heading: 'Crews', text: siteWordsOf(showsSites)('Crews belong to the whole site and only label shifts: they never change shift times or scheduled time.') },
      { heading: 'Rotations', text: 'A cycle of shift names from cycle day 1; “off” is a day off. Two crews on one shift are flagged in the calendar preview.' },
    ],
  };
}

/** The version facts card's "?": the day, the end day and the frozen rule. */
export function versionCardHelp(): CardHelpContent {
  return {
    title: 'Version rules',
    sections: [
      { heading: 'Production day', text: PRODUCTION_DAY },
      { heading: 'Publishing', text: PUBLISHED },
    ],
  };
}

/** The shifts' "?" in the version form and on the version page: the overnight and 24 h rule, and the save checks. */
export function detailsHelp(): CardHelpContent {
  return {
    title: 'Shift rules',
    sections: [
      { heading: 'End time', text: 'An end at or before its start is on the next day; equal start and end is 24 h.' },
      { heading: 'Checks on save', text: 'Shifts may not overlap and their names must differ.' },
    ],
  };
}

/** The Preview card's "?": what the preview covers. */
export function previewHelp(): CardHelpContent {
  return {
    title: 'Preview rules',
    sections: [{ heading: 'Preview', text: 'Up to 62 production days for one unit, from the unsaved edits when there are any, else the stored version; nothing is stored.' }],
  };
}
