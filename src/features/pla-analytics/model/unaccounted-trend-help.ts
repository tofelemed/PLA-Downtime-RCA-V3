import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

const DECLARED: HelpSection = {
  heading: 'Declared accounting',
  text: 'Availability, performance and quality in these losses are labels from the reason code, not measured parts.',
};

/**
 * The unaccounted trend card's "?" (owner 13 Dec 2026, round 3: the formula and the rule only): the two ratios, why
 * "Unaccounted / gap" is not one column divided by another, and on a declared plant what its loss kinds are.
 */
export function unaccountedTrendHelp({ declared }: { declared: boolean }): CardHelpContent {
  const sections: HelpSection[] = [
    {
      heading: 'Formula',
      lines: ['Unaccounted / gap = loss nobody explained ÷ the sum of the positive gaps', 'Unaccounted / plan = loss nobody explained ÷ planned production'],
    },
    {
      heading: 'Rule',
      text: 'Loss nobody explained is the open remainder, tolerance adjustments and lines classified as unaccounted, capped at each product’s own gap, so Unaccounted / gap is not the Unaccounted column divided by another column.',
    },
    ...(declared ? [DECLARED] : []),
  ];
  return { title: 'About the unaccounted trend', sections };
}
