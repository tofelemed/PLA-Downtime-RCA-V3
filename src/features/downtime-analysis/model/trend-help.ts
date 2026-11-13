import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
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
}

function fitTogether(grain: TrendGroup, unit: TrendUnit): HelpSection {
  const measure = unit === 'count' ? 'stops' : 'stop time';
  return {
    heading: 'How the figures fit together',
    lines: [
      `Each bar = Planned + Unplanned + External + Not classified ${measure} of that ${grain}${unit === 's' ? `; stop time is clipped to each ${grain}` : ''}`,
      unit === 's'
        ? 'Micro-stops are left out unless “Include micro-stops” is ticked, so the bars add up to Total downtime minus Micro-stops'
        : 'Micro-stops are left out unless “Include micro-stops” is ticked',
      'Days are the plant’s production days (from the plant’s day start); a shift is that day’s shift; weeks start on the plant’s week start',
      'The step (by day, shift, week or month) is “Trend by” on Trends & comparisons and the measure (stop time or stop count) is the one chosen on Causes & Pareto; the title names both',
      `Each class’s value ${PER[grain]} is stored; the chart stacks them and adds nothing`,
    ],
  };
}

function whenMissing(grain: TrendGroup, unit: TrendUnit): HelpSection {
  return {
    heading: 'When figures are missing',
    terms: [
      { term: `A ${grain} without figures`, text: `No bar and no label: the axis lists only ${MANY[grain]} with figures, so the window can look shorter. This drawing is due for review.` },
      { term: `A class without stops that ${grain}`, text: `No segment; until that review its tooltip reads ${unit === 's' ? '0 s' : '0'}.` },
      { term: 'No calculated period in this window', text: 'Nothing is calculated, so nothing is drawn.' },
      { term: 'No downtime in this window', text: 'Periods are calculated and hold no stop.' },
    ],
  };
}

/**
 * The trend card's one help dialog (page 13 rulings 20 and 26): what the bars hold and leave out (micro-stops unless
 * ticked), the class definitions word for word, the drills, how a missing day or class is drawn today, the data basis.
 */
export function trendHelp({ grain, unit = 's', basis }: TrendHelpInput): CardHelpContent {
  const what = `${unit === 'count' ? 'Stops' : 'Stop time'} ${PER[grain]} for the units in the band, stacked by schedule class.`;
  const sections: HelpSection[] = [
    { heading: 'What it shows', text: what },
    fitTogether(grain, unit),
    { heading: 'Figures', terms: tilesOf(['downtime_planned', 'downtime_unplanned', 'downtime_external', 'unknown_time']).map((tile) => ({ term: tile.title, text: tile.note })) },
    {
      heading: 'Where the figures lead',
      terms: [
        { term: 'Show what is behind a bar', text: `Each class opens Stop records with that class for the whole window, not one ${grain}.` },
        { term: 'View values', text: 'The same figures as a table.' },
      ],
    },
    whenMissing(grain, unit),
    ...(basis ? [{ heading: 'Data basis', text: basis }] : []),
  ];
  return { eyebrow: 'Downtime analysis', title: `About ${trendTitle(unit, grain).toLowerCase()}`, sections };
}
