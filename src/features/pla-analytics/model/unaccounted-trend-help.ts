import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * The unaccounted trend card's "?" (owner 13 Dec 2026, round 3: formula and essential rule only): what the three series
 * are and the two shares' formulas.
 */
export function unaccountedTrendHelp(): CardHelpContent {
  return {
    title: 'About the unaccounted trend',
    sections: [
      {
        heading: 'Formula',
        lines: [
          'Unaccounted, Over-accounted and Overproduction = the Overview waterfall’s closing steps, per day (or shift, week or month)',
          'Unaccounted / gap = loss nobody explained ÷ the sum of the positive gaps',
          'Unaccounted / plan = loss nobody explained ÷ planned production',
        ],
      },
    ],
  };
}
