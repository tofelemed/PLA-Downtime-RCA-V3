import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * The Capacity gap "?" (owner P01 D4, 13 Dec 2026: the formula and the essential rule only, no documentation): how a gap,
 * its share and the two utilisation ratios are worked out, and which rates are read and compared.
 */
export const CAPACITY_GAP_HELP: CardHelpContent = {
  eyebrow: 'Capacity gap',
  title: 'About the capacity gap',
  sections: [
    {
      heading: 'Formula',
      lines: [
        'Gap = upper rate − next rate (Nameplate → Demonstrated → Sustained → Planning)',
        'Share = gap ÷ upper rate',
        'Utilisation = Sustained ÷ Nameplate and Planning ÷ Sustained',
      ],
    },
    {
      heading: 'Rule',
      text: 'Approved rates in force at the start of the As of production day (now when empty). Rates in different units or timebases are never compared or converted.',
    },
  ],
};
