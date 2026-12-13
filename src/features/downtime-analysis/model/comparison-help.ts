import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The four figures each column shows, in the summary's order. */
export const COMPARED_METRICS: readonly string[] = ['downtime_total', 'stop_count', 'mean_stop_duration', 'scheduled_availability'];

/**
 * The previous-period comparison's "?" (owner 13 Dec 2026, round 3: the formula and its essential rule only): which
 * window is compared and the four figures' formulas. Each column is read on its own; nothing is subtracted.
 */
export function comparisonHelp(): CardHelpContent {
  return {
    title: 'About Previous-period comparison',
    sections: [
      {
        heading: 'Formula',
        lines: [
          'Previous window = the same length right before this window, same filters',
          'Total downtime = stop time in the window, including time outside the schedule and micro-stops',
          'Stops = stops starting in the window; micro-stops are left out',
          'Mean completed stop = stop time of the stops completed in the window ÷ those stops',
          'Scheduled availability = run time ÷ scheduled time',
        ],
      },
    ],
  };
}
