import type { CardHelpContent } from '@/features/ux-kit/card-help';
import type { TrendGroup } from './downtime-filters';

/** The trend's measure as the report sends it: stop time in seconds or a stop count. */
export type TrendUnit = 's' | 'count';

/** "Downtime by day", "Stops by shift" (page 13 ruling 19): the title names the measure and the grain. */
export function trendTitle(unit: TrendUnit, grain: TrendGroup): string {
  return `${unit === 'count' ? 'Stops' : 'Downtime'} by ${grain}`;
}

export interface TrendHelpInput {
  grain: TrendGroup;
  /** the measure; stop time by default */
  unit?: TrendUnit;
}

const CLASSES = 'Planned + Unplanned + External + Not classified';
const MICRO = 'Micro-stops are left out unless “Include micro-stops” is ticked';

/** The drawn figure as a formula: a stacked bar, or by shift one line per shift for the chosen class. */
function figureLine(grain: TrendGroup, unit: TrendUnit): string {
  if (grain === 'shift') return `Line = the chosen class’s ${unit === 's' ? 'stop time' : 'stops'} in each shift of the production day`;
  return unit === 's' ? `Bar = ${CLASSES} stop time in the ${grain}; a stop is clipped to each ${grain}` : `Bar = ${CLASSES} stops starting in the ${grain}`;
}

/**
 * The trend card's "?" on Trends & comparisons (owner 13 Dec 2026, round 3: the formula and its essential rule only):
 * what a bar (or a shift line) adds up, the allocation of stop time and the micro-stop rule.
 */
export function trendHelp({ grain, unit = 's' }: TrendHelpInput): CardHelpContent {
  const allocation = unit === 's' ? ['Each stop second is charged once, to one cause'] : [];
  return { title: `About ${trendTitle(unit, grain).toLowerCase()}`, sections: [{ heading: 'Formula', lines: [figureLine(grain, unit), ...allocation, MICRO] }] };
}
