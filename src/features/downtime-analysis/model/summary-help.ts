import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * The Downtime summary's "?" (owner 13 Dec 2026: the formulas only, trimmed): how Total downtime splits, the three
 * availabilities with their denominators (downtime-sme invariant 9), the coding share, the calendar MTBF and what the
 * trend's bars leave out (invariant 11). Each figure's meaning is its card's hover; why a figure is missing too.
 */
export const SUMMARY_HELP: CardHelpContent = {
  eyebrow: 'Downtime analysis',
  title: 'About the downtime summary',
  sections: [
    {
      heading: 'Formulas',
      lines: [
        'Total downtime = Planned + Unplanned + External + Not classified + Micro-stops (each stop second once)',
        'Scheduled availability = run time ÷ scheduled time; run time = scheduled time − Downtime in schedule',
        'Controllable availability = run time ÷ (scheduled time − stop time classed external)',
        'Onstream factor = (calendar time − Total downtime) ÷ calendar time',
        'Stop time coded = coded stop time ÷ stop time, micro-stops and time starved by an upstream stop left out',
        'Calendar MTBF = calendar run time ÷ failures (calendar basis only)',
        'Trend bars = Planned + Unplanned + External + Not classified; micro-stops only with “Include micro-stops”',
      ],
    },
  ],
};
