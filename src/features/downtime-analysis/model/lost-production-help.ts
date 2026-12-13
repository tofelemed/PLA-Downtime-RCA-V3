import type { CardHelpContent } from '@/features/ux-kit/card-help';

const ROW_COMPUTED = 'Row = stopped time × planned rate of the stops coded in the reason (availability loss lines)';
const ROW_DECLARED = 'Row = the declared shortfall of each production loss event × the reason’s share (declared plant: stops add no line)';

/**
 * The Lost production card's "?" (owner 13 Dec 2026: the formula only, trimmed, as the PLA loss tree's): what one row
 * is on a computed or a declared plant, the share and cumulative share, and why the total is not the statement's gross.
 */
export function lostProductionHelp(declared: boolean): CardHelpContent {
  return {
    eyebrow: 'Downtime analysis',
    title: 'About lost production by stop reason',
    sections: [
      {
        heading: 'Formula',
        lines: [declared ? ROW_DECLARED : ROW_COMPUTED, 'Share = row ÷ total of all groups', 'Cumulative = running sum of the shares, largest first'],
      },
      { heading: 'Total', text: 'The sum of these loss lines, not the Accounting statement’s gross attributed loss (taken after each period’s decisions).' },
    ],
  };
}
