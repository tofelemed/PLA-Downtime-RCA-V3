import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { siteWordsOf } from '@/features/ux-kit/site-words';

const LIST_EYEBROW = 'Calendars & crews';
const VERSION_EYEBROW = 'Calendar version';

export interface CalendarVersionsHelpInput {
  /** the rows carry the server's in-force mark (Ask 52.1) */
  inForceKnown: boolean;
  /** the plant shows its sites (two or more) */
  showsSites: boolean;
}

const HOW_CHOSEN = 'A unit uses its own calendar where one is published for the day, otherwise the site calendar. Of a calendar’s published versions whose days include the day, the newest wins.';
const IN_FORCE_SHOWN = 'The version that governs today is marked “In force”.';

/** The Calendar versions card's help (page 52 ruling 7): what it shows, how a calendar is chosen, what it feeds, who changes it. */
export function calendarVersionsHelp({ inForceKnown, showsSites }: CalendarVersionsHelpInput): CardHelpContent {
  const howChosen = siteWordsOf(showsSites)(HOW_CHOSEN);
  return {
    eyebrow: LIST_EYEBROW,
    title: 'About calendar versions',
    sections: [
      { heading: 'What it shows', text: 'The versions of the calendar chosen above, 20 per page. A row opens the version.' },
      { heading: 'How a unit’s calendar is chosen', lines: inForceKnown ? [howChosen, IN_FORCE_SHOWN] : [howChosen] },
      { heading: 'States', text: 'Draft → Published. A published version never changes: a change is a new version.' },
      {
        heading: 'Production day',
        text: 'The day start decides which production day a shift belongs to. Dates are production days; the day a version ends is not included.',
      },
      {
        heading: 'Holidays and exclusions',
        lines: [
          'A “No production” holiday removes the day from the schedule.',
          'A “Reduced hours” holiday keeps only the working windows entered for it. An older reduced-hours holiday without windows keeps its shifts and is flagged in the preview.',
          'Planned shutdowns, turnarounds and no-demand periods leave the schedule.',
        ],
      },
      {
        heading: 'What it feeds',
        text: 'Scheduled time is the basis of sustained capacity, of operational availability (stops inside the schedule count against it) and of time-based plan targets.',
      },
      {
        heading: 'Who can change it',
        text: 'Master-data administrators and manager approvers draft versions; another calendar writer publishes a version, never the one who drafted it.',
      },
    ],
  };
}

/** The Rotations card's help (page 52 ruling 10). */
export function crewsHelp({ showsSites }: { showsSites: boolean }): CardHelpContent {
  return {
    eyebrow: LIST_EYEBROW,
    title: 'About crews and rotations',
    sections: [
      { heading: 'Crews', text: siteWordsOf(showsSites)('Crews belong to the whole site. They only label shifts: they never change shift times or scheduled time.') },
      { heading: 'Rotations', text: 'A rotation is a cycle of shift names from cycle day 1; “off” is a day off. Adding a rotation assigns the crew to its future shifts.' },
      { heading: 'Warnings', text: '“More than one crew rotates onto this shift” shows in the calendar preview when two crews rotate onto one shift.' },
      { heading: 'Who can change them', text: 'Master-data administrators and manager approvers add crews and rotations.' },
    ],
  };
}

/** The version card's help on the version page (page 52 ruling 16). */
export function versionCardHelp(): CardHelpContent {
  return {
    eyebrow: VERSION_EYEBROW,
    title: 'About this version',
    sections: [
      { heading: 'What it shows', text: 'The version’s calendar: its time zone, when each production day starts, and the production days it covers, the end day excluded.' },
      { heading: 'States', text: 'Published versions cannot be changed; changes are a new version (“New version from this”).' },
      { heading: 'Who and when', text: 'Who drafted the version, who published it and when. Another calendar writer publishes a version, never the one who drafted it.' },
      { heading: 'In force', text: 'Marked on the version that governs its calendar today: the newest published version whose days include today.' },
    ],
  };
}

/** The Details card's help on a draft (page 52 ruling 18). */
export function detailsHelp(): CardHelpContent {
  return {
    eyebrow: VERSION_EYEBROW,
    title: 'About the details',
    sections: [
      {
        heading: 'Calendar',
        text: 'The time zone of the calendar’s clock, when each production day starts on it, and the production days the version covers. It stops before the “Effective to” day.',
      },
      { heading: 'Shifts', text: 'Each shift’s name, start and end on the calendar’s clock, and its days. An end at or before its start is on the next day; equal start and end is 24 h.' },
      { heading: 'Holidays', text: '“No production” removes the day from the schedule; “Reduced hours” keeps only the working windows entered.' },
      { heading: 'Exclusions', text: 'Planned shutdowns, turnarounds and no-demand periods, on the calendar’s clock, leave the schedule.' },
      { heading: 'Checks on save', text: 'Shifts may not overlap, shift names must differ and the time zone must be known. Saving keeps the version a draft.' },
    ],
  };
}

/** The Preview card's help (page 52 ruling 20). */
export function previewHelp(): CardHelpContent {
  return {
    eyebrow: VERSION_EYEBROW,
    title: 'About the preview',
    sections: [
      {
        heading: 'What it shows',
        text: 'The shifts this version would generate for one unit, for up to 62 production days, compared with what is stored. Nothing is stored. With unsaved edits the preview uses them; otherwise the stored version.',
      },
      {
        heading: 'Warnings',
        terms: [
          { term: 'Clock changes', text: 'A clock that jumps forward or falls back inside a shift changes its length; the preview says how.' },
          { term: 'Reduced holiday without windows', text: 'Its shifts are kept until a new version enters the working hours.' },
          { term: 'Crew assigned twice', text: 'More than one crew rotates onto the shift.' },
        ],
      },
    ],
  };
}

/** The Publish card's help (page 52 ruling 21; Ask 52.3). */
export function publishHelp(): CardHelpContent {
  return {
    eyebrow: VERSION_EYEBROW,
    title: 'About publishing',
    sections: [
      {
        heading: 'What publishing does',
        text: 'The stored draft becomes the published version of its calendar. Shifts are generated up to 90 days ahead; past days keep their shifts. A published version never changes.',
      },
      { heading: 'Who publishes', text: 'A calendar writer other than the one who drafted the version (separation of duties).' },
    ],
  };
}
