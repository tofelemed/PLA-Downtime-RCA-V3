import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * One card's "?" on Reports (owner P01 D4, 13 Dec 2026): the formula and at most one short hard rule. Cards that only
 * list events, rows or states have no "?" at all.
 */
export interface ReportHelpEntry {
  formula: readonly string[];
  /** one short sentence of a rule a reader could not guess; none by default */
  rule?: string;
  /** the card's meaning in words: only for hosts that still hand it to a card's `info` (unused in the report look) */
  shows?: string;
}

/** The "?" content of a card: "Formula" with its lines, then the rule when the card has one. */
export function ruleHelpOf(entry: ReportHelpEntry): CardHelpContent {
  return { sections: [{ heading: 'Formula', lines: entry.formula }, ...(entry.rule ? [{ heading: 'Rule', text: entry.rule }] : [])] };
}

/** OEE and its three parts over the same periods: said by every OEE card and column on Reports. */
export const OEE_FORMULA: readonly string[] = [
  'OEE = Availability × Performance × Quality',
  'Availability = Run time ÷ Planned production time',
  'Performance = Output ÷ (Reference rate × Run time)',
  'Quality = Good output ÷ Total output',
];

/** The Reports cards of the PLA side that keep a "?" (OEE by day, Loss value, Economic impact). */
export const PLA_REPORT_HELP = {
  oeeByDay: {
    formula: OEE_FORMULA,
    rule: 'A date no approved plan or declared target covers shows no figures.',
  },
  lossValue: {
    shows: 'The money value of the losses per unit in US dollars, largest first, with the total.',
    formula: ['Unit value = Σ its loss lines × the rate its period’s calculation captured', 'Total = Σ the units the plant total counts'],
    rule: 'A loss without a value reads “Not valued” with its reason, never 0.',
  },
  economicBreakdown: {
    shows: 'The economic impact of the losses by component, with the total.',
    formula: [
      'Economic impact = Σ components',
      'Scrap = Lost contribution + Variable cost spent − Salvage + Disposal',
      'Downgrade = Price difference + Disposal',
      'Rework = Rework cost + Yield loss + Displaced output',
    ],
    rule: 'Values from before the breakdown are listed as not broken down.',
  },
} satisfies Readonly<Record<string, ReportHelpEntry>>;
