import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * The Downtime by asset card's "?" (owner 13 Dec 2026: the formula only, trimmed): the share and the allocation rule that
 * makes the asset rows add up to the unit downtime (decision 2.7).
 */
export const BAD_ACTORS_HELP: CardHelpContent = {
  eyebrow: 'Downtime analysis',
  title: 'About downtime by asset',
  sections: [
    { heading: 'Formula', lines: ['Share = the asset’s allocated stop time ÷ all asset rows'] },
    { heading: 'Rule', text: 'Allocated: overlapping stops of several assets share each moment, so the asset rows add up to the unit downtime.' },
  ],
};
