import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';
import { SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import type { ScheduleClass } from './downtime-filters';
import { SUMMARY_TILES } from './kpi-display';

/** The Overview tile that defines each class: its note is the class's meaning here (never retyped). */
const CLASS_TILES: ReadonlyArray<[ScheduleClass, string]> = [
  ['unplanned', 'downtime_unplanned'],
  ['planned', 'downtime_planned'],
  ['external', 'downtime_external'],
  ['unknown', 'unknown_time'],
];

const classTerms = (): HelpTerm[] =>
  CLASS_TILES.map(([scheduleClass, metric]) => ({ term: SCHEDULE_CLASS_LABELS[scheduleClass], text: SUMMARY_TILES.find((tile) => tile.metric === metric)?.note ?? '' }));

const WHAT_IT_SHOWS: HelpSection = {
  heading: 'What it shows',
  text: 'One row per unit with a stop in the window, in name order. Each bar is one stop, from its start to its end, clipped to the window and coloured by schedule class. It draws stops, not unit states: running, starved, blocked and standby time are under Configuration › Production rules › Unit state.',
};

/** "ticks mark production days, which start at 06:00" from the plant clock's day start; said when it is not configured. */
const ticksLine = (dayStart: string | null) =>
  `The row is the window on a time scale; ticks mark ${dayStart === null ? 'production days, once the plant’s production day start is configured' : `production days, which start at ${dayStart}`}, and a window of up to two days is ticked in hours`;

const readIt = (dayStart: string | null): HelpSection => ({
  heading: 'How to read it',
  lines: [
    ticksLine(dayStart),
    'Hatched bar: schedule class not set yet (Not classified)',
    'Not drawn yet: the finely hatched start of each row while older stops are not loaded',
    'Outlined: still ongoing, drawn up to the time the stops were loaded',
    'A short stop is drawn at a minimum width so it stays clickable: bar length is position, not a figure',
    'Overlapping stops of one unit lie on top of each other',
    'Hover or focus a bar for its unit, start, duration, class and reason',
  ],
});

const FOLLOWS: HelpSection = {
  heading: 'What it follows',
  text: 'The units and window from the band. Every class is drawn in its colour: a schedule class chosen on Stop records does not apply here, and a note says so when one is carried. Micro-stops are drawn too.',
};

const LEADS: HelpSection = { heading: 'Where the bars lead', text: 'A bar opens its stop’s page; Back returns here with the same view.' };

const MISSING: HelpSection = {
  heading: 'When stops are missing',
  terms: [
    {
      term: 'Timeline is incomplete',
      text: 'Stops load newest first, 500 at a time. Until the older ones are loaded, the note says from when the timeline is drawn, a dashed line marks it and the time before the line is hatched “Not drawn yet”: not drawn yet, not stop-free. “Load more stops” draws the next 500.',
    },
    { term: 'A unit with no row', text: 'No stop of that unit overlaps the window, or, while the timeline is incomplete, none of its stops is loaded yet.' },
    { term: 'Blank time on a row', text: 'Means no stop was recorded, not that the unit ran: the timeline has no state data. The Overview’s note says how much of the window the data covers.' },
    { term: 'No stops recorded in this window', text: 'No stop of these units overlaps the window.' },
  ],
};

/**
 * The Stop timeline card's one help (page 14 rulings 2, 5, 17, 18, 22): what it draws (stops, not unit states), how to
 * read the bars and the axis, the classes with the Overview's definitions, what it follows, where bars lead and why
 * time can be blank. Replaces the card's ⓘ; no figure is printed.
 */
export function stopTimelineHelp({ dayStart }: { dayStart: string | null }): CardHelpContent {
  return {
    eyebrow: 'Downtime analysis',
    title: 'About Stop timeline',
    sections: [WHAT_IT_SHOWS, readIt(dayStart), { heading: 'Classes', terms: classTerms() }, FOLLOWS, LEADS, MISSING],
  };
}
