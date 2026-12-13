import type { CardHelpContent } from '@/features/ux-kit/card-help';
import type { DowntimeMetric } from './downtime-filters';

/** The reason card's name (page 15 ruling 5): the measure first, as page 13 names its trend. */
export function reasonCardTitle(metric: DowntimeMetric): string {
  return metric === 'frequency' ? 'Stops by reason' : 'Downtime by reason';
}

/**
 * The Downtime reasons card's "?" (owner 13 Dec 2026: the formula only, trimmed): the share and cumulative share, what
 * the rows add up to (downtime-sme: a Pareto total is not Total downtime, micro-stops differ) and where the micro-stop
 * threshold comes from. Each figure's meaning is its column; notices are the card's "!".
 */
export function reasonHelp(metric: DowntimeMetric): CardHelpContent {
  const measure = metric === 'frequency' ? 'stops' : 'stop time';
  return {
    eyebrow: 'Downtime analysis',
    title: `About ${reasonCardTitle(metric).toLowerCase()}`,
    sections: [
      {
        heading: 'Formula',
        lines: [
          `Share = the reason’s ${measure} ÷ all rows at this level`,
          'Cumulative = running sum of the shares, largest first',
          'By Duration the rows add up to Total downtime − Micro-stops, unless “Include micro-stops” is ticked',
        ],
      },
      { heading: 'Rule', text: 'A micro-stop is shorter than the micro-stop threshold of the unit’s OEE policy.' },
    ],
  };
}
