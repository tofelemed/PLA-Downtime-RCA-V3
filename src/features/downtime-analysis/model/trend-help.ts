import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';
import type { TrendGroup } from './downtime-filters';
import { tilesOf } from './kpi-display';

/** The trend's measure as the report sends it: stop time in seconds or a stop count. */
export type TrendUnit = 's' | 'count';

/** "Downtime by day", "Stops by shift" (page 13 ruling 19): the title names the measure and the grain. */
export function trendTitle(unit: TrendUnit, grain: TrendGroup): string {
  return `${unit === 'count' ? 'Stops' : 'Downtime'} by ${grain}`;
}

const PER: Readonly<Record<TrendGroup, string>> = { shift: 'per shift', day: 'per production day', week: 'per week', month: 'per month' };
const MANY: Readonly<Record<TrendGroup, string>> = { shift: 'shifts', day: 'days', week: 'weeks', month: 'months' };

export interface TrendHelpInput {
  grain: TrendGroup;
  /** the measure; stop time by default */
  unit?: TrendUnit;
  /** where the bars come from, in words (the page's runs, or "Same calculation runs as the Downtime summary"); null while unknown */
  basis: string | null;
  /** opt-in: the trend on Trends & comparisons, with its own measure toggle and no drill per bar (page 16 rulings 5, 9, 12, 21) */
  onTrends?: boolean;
}

/** Page 16 ruling 21: where the micro-stop threshold comes from, never its value. */
const MICRO_SOURCE = 'shorter than the micro-stop threshold of the unit’s OEE policy, set per unit and asset class; process trips never';

function whatItShows(grain: TrendGroup, unit: TrendUnit, onTrends: boolean): string {
  if (!onTrends) return `${unit === 'count' ? 'Stops' : 'Stop time'} ${PER[grain]} for the units in the band, stacked by schedule class.`;
  return `Stop time (Duration) or stop count (Frequency) ${PER[grain]} for the units, products, shifts, crews, schedule class and revision in the band, stacked by schedule class, from the page’s one calculation snapshot. All four classes unless one is chosen in the band.`;
}

/** The Overview's lines (page 13 ruling 20); the measure is now chosen on two pages. */
function overviewFit(grain: TrendGroup, unit: TrendUnit): HelpSection {
  const measure = unit === 'count' ? 'stops' : 'stop time';
  return {
    heading: 'How the figures fit together',
    lines: [
      `Each bar = Planned + Unplanned + External + Not classified ${measure} of that ${grain}${unit === 's' ? `; stop time is clipped to each ${grain}` : ''}`,
      unit === 's'
        ? 'Micro-stops are left out unless “Include micro-stops” is ticked, so the bars add up to Total downtime minus Micro-stops'
        : 'Micro-stops are left out unless “Include micro-stops” is ticked',
      'Days are the plant’s production days (from the plant’s day start); a shift is that day’s shift; weeks start on the plant’s week start',
      'The step (by day, shift, week or month) is “Trend by” on Trends & comparisons and the measure (stop time or stop count) is the one chosen on Causes & Pareto or Trends & comparisons; the title names both',
      `Each class’s value ${PER[grain]} is stored; the chart stacks them and adds nothing`,
    ],
  };
}

/** Trends & comparisons (page 16 rulings 5, 9, 21): allocation, the micro-stop source, Frequency and the shared measure. */
function trendsFit(grain: TrendGroup, unit: TrendUnit): HelpSection {
  return {
    heading: 'How the figures fit together',
    lines: [
      `Each bar = Planned + Unplanned + External + Not classified of that ${grain}, as calculated${unit === 's' ? `; stop time is clipped to each ${grain}` : ''}. The chart stacks the values and adds nothing: no total is printed`,
      'Durations are allocated: each stop second is charged once to one cause, so overlapping stops share their time',
      `Micro-stops (${MICRO_SOURCE}) are left out unless “Include micro-stops” is ticked, so by Duration the bars add up to Total downtime minus Micro-stops (Overview)`,
      `Frequency: stop occurrences starting in the ${grain}; a stop split in two counts once`,
      'Days are the plant’s production days (from the plant’s day start); By shift uses each day’s shifts, By week the plant’s week (from its week start), By month the plant’s month',
      'Duration · Frequency here also sets the crew comparison, the Overview’s trend and Causes & Pareto’s reasons: one choice, kept in the link',
    ],
  };
}

/** The class definitions word for word; on Trends also the stop count. */
function figures(grain: TrendGroup, onTrends: boolean): HelpSection {
  const classes = tilesOf(['downtime_planned', 'downtime_unplanned', 'downtime_external', 'unknown_time']).map((tile) => ({ term: tile.title, text: tile.note }));
  const stops = tilesOf(['stop_count']).map((tile) => ({ term: `${tile.title} (Frequency)`, text: `${tile.note}, counted per ${grain}` }));
  return { heading: 'Figures', terms: onTrends ? [...classes, ...stops] : classes };
}

/** The class drills; on Trends what they carry and why a bar opens nothing (page 16 ruling 12). */
function leads(grain: TrendGroup, onTrends: boolean): HelpSection {
  const drill = `Each class opens Stop records with that class for the whole window, not one ${grain}`;
  const carries = ': the stops of the same units, window and class, overlapping the window. It does not carry products, shifts, crews or “Include micro-stops”.';
  const bar: HelpTerm = { term: 'A bar', text: 'Opens nothing on its own: the figures name a day, shift, week or month, not its start and end. To see one day’s stops, choose that day in the band.' };
  return {
    heading: 'Where the figures lead',
    terms: [
      { term: 'Show what is behind a bar', text: onTrends ? `${drill}${carries}` : `${drill}.` },
      ...(onTrends ? [bar] : []),
      { term: 'View values', text: 'The same figures as a table.' },
    ],
  };
}

/** Missing figures (page 16 rulings 10, 11; shared with the Overview): no segment and "—", never 0; the axis rule. */
function whenMissing(grain: TrendGroup, onTrends: boolean): HelpSection {
  const incomplete: HelpTerm = {
    term: 'Totals are incomplete',
    text: 'The share of periods calculated and how many are missing; units and days without a plan or calendar are on calendar basis in the Downtime summary.',
  };
  return {
    heading: 'When figures are missing',
    terms: [
      { term: `A class without figures that ${grain}`, text: 'No segment, and “—” in the tooltip and in View values: the figures hold no value for it, and it is never drawn as 0.' },
      { term: `A ${grain} without figures`, text: `No bar and no label: no stop time that ${grain}, or no calculated period; the axis lists only ${MANY[grain]} with figures, so the window can look shorter than the band’s.` },
      ...(onTrends ? [incomplete] : []),
      { term: 'No calculated period in this window', text: 'Nothing is calculated, so nothing is drawn.' },
      { term: 'No downtime in this window', text: 'Periods are calculated and hold no stop.' },
    ],
  };
}

/**
 * The trend card's one help dialog (page 13 rulings 20 and 26; page 16 rulings 9–12, 21): what the bars hold and leave
 * out (micro-stops unless ticked), the class definitions word for word, the drills, how a missing day or class is drawn,
 * the data basis. On Trends & comparisons also the measure toggle, the micro-stop source and why a bar opens nothing.
 */
export function trendHelp({ grain, unit = 's', basis, onTrends = false }: TrendHelpInput): CardHelpContent {
  const sections: HelpSection[] = [
    { heading: 'What it shows', text: whatItShows(grain, unit, onTrends) },
    onTrends ? trendsFit(grain, unit) : overviewFit(grain, unit),
    figures(grain, onTrends),
    leads(grain, onTrends),
    whenMissing(grain, onTrends),
    ...(basis ? [{ heading: 'Data basis', text: basis }] : []),
  ];
  return { eyebrow: 'Downtime analysis', title: `About ${trendTitle(unit, grain).toLowerCase()}`, sections };
}
