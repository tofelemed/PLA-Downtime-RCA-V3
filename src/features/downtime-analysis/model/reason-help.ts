import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import type { DowntimeMetric } from './downtime-filters';

const EYEBROW = 'Downtime analysis';

/** The reason card's name (page 15 ruling 5): the measure first, as page 13 names its trend. */
export function reasonCardTitle(metric: DowntimeMetric): string {
  return metric === 'frequency' ? 'Stops by reason' : 'Downtime by reason';
}

const WHAT_IT_SHOWS: HelpSection = {
  heading: 'What it shows',
  text: 'Stop time (Duration) or stop count (Frequency) per reason for the units, products, shifts, crews, schedule class and revision in the band, largest first, with the cumulative share as a line. All schedule classes unless one is chosen in the band. The first level holds the top reasons; a reason with sub-reasons opens its level, and the path above the chart leads back.',
};

const FIT: HelpSection = {
  heading: 'How the figures fit together',
  lines: [
    'Durations are allocated: each stop second is charged once to one cause (first-out by default), so overlapping stops share their time and the rows add up to the scope’s stop time',
    'Stop time is counted in the calendar window, including time outside the schedule',
    'Micro-stops are left out unless “Include micro-stops” is ticked: by Duration the rows then add up to Total downtime minus Micro-stops (Overview), not to Total downtime',
    'A stop split across weighted reasons shares its time by weight; its count stays with its main reason',
    'The lost rate of a stop with partial impact is Equivalent downtime, never stop time: it is not in this ranking',
    'Share and Cumulative are of all rows at this level; Cumulative reaches 100 %',
    'The rows are ranked and every figure is added up before it reaches this page; the page adds nothing',
  ],
};

function figures(metric: DowntimeMetric): HelpSection {
  const downtime = { term: 'Downtime', text: 'Allocated stop time of the reason and the codes under it' };
  const stops = { term: 'Stops', text: 'Stop occurrences starting in the window (Frequency)' };
  return {
    heading: 'Figures',
    terms: [
      ...(metric === 'frequency' ? [stops, downtime] : [downtime, stops]),
      { term: 'Share · Cumulative', text: 'The row’s share of this level, and that share added to every larger row before it' },
      { term: 'Not coded', text: 'Stop time with no reason yet; it stays in the ranking' },
      {
        term: 'Starved by upstream (derived)',
        text: 'Time this unit stood because an upstream unit stopped, derived from the flow map: charged to that stop and not coded here',
      },
    ],
  };
}

const LEADS: HelpSection = {
  heading: 'Where the rows lead',
  terms: [
    { term: 'A reason with ›', text: 'Its sub-reasons, one level down.' },
    { term: 'Starved by upstream', text: 'The upstream unit’s stops in Event Hub, for the same window: code the cause there.' },
    { term: 'Any other row', text: '“Stops · <reason>” under the chart: the stops of the same units, window and schedule class coded in it (or not coded). A bar of the chart does the same as its row.' },
    { term: 'Start investigation', text: 'A new investigation prefilled with the reason and the window; for investigation writers, never on “Not coded”.' },
  ],
};

const MICRO_STOPS: HelpSection = {
  heading: 'Micro-stops',
  text: 'A micro-stop is a stop shorter than the micro-stop threshold of the unit’s OEE policy, set per unit and asset class; reason codes listed as process trips are never micro-stops. They stay in run time and are not in Stops.',
};

const WHEN_MISSING: HelpSection = {
  heading: 'When figures are missing',
  terms: [
    { term: 'Totals are incomplete', text: 'The share of periods calculated and how many are missing; units and days without a plan or calendar are on calendar basis in the Downtime summary.' },
    { term: 'No calculated period in this window', text: 'Nothing is calculated, so nothing is ranked.' },
    { term: 'No coded or uncoded downtime in the calculated periods', text: 'Periods are calculated and hold no stop.' },
  ],
};

export interface ReasonHelpInput {
  metric: DowntimeMetric;
  /** revision, runs, policy, coverage and as-of in words; null while unknown */
  basis: string | null;
}

/**
 * The Downtime reasons card's one help (page 15 rulings 9, 23, 24): what the ranking holds, why by Duration it is not
 * Total downtime (micro-stops), the figures, where rows lead, the micro-stop rule and its source without a value, the
 * missing-data rules and the data basis. The dialog prints no figure.
 */
export function reasonHelp({ metric, basis }: ReasonHelpInput): CardHelpContent {
  const sections: HelpSection[] = [
    WHAT_IT_SHOWS,
    FIT,
    figures(metric),
    LEADS,
    MICRO_STOPS,
    WHEN_MISSING,
    ...(basis ? [{ heading: 'Data basis', text: `${basis}.` }] : []),
  ];
  return { eyebrow: EYEBROW, title: `About ${reasonCardTitle(metric).toLowerCase()}`, sections };
}

/** The stops list's former ⓘ, word for word (page 15 ruling 19). */
const DRILL_INFO =
  'Stops of the same units, window and schedule class coded in this reason. Frequency counts stop occurrences starting in the window; durations are allocated, so an overlapping stop shares its time with the other causes.';

const CARRIES: HelpSection = {
  heading: 'Filters it carries',
  text: 'Units, window and schedule class. It does not carry products, shifts, crews or “Include micro-stops”, and it lists stops overlapping the window, ongoing and ended, while the bar sums periods starting in it; so its stops can differ from the bar’s figure. A row opens the event page; Back returns here with the list open.',
};

const CODING: HelpSection = {
  heading: 'Coding from here',
  text: 'Event writers code an uncoded stop with “Code”. The bar’s figure moves to the new reason when the period is recalculated.',
};

/** The help of the stops list under the chart, "Stops · <reason>" (page 15 rulings 19, 20). */
export function drillHelp({ label }: { label: string }): CardHelpContent {
  return { eyebrow: EYEBROW, title: `About Stops · ${label}`, sections: [{ heading: 'What it shows', text: DRILL_INFO }, CARRIES, CODING] };
}
