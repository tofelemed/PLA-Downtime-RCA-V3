import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import type { UnitValuationMetric } from './valuation-card';

/**
 * The "?" of the Loss valuation cards (owner 13 Dec 2026: formula and the essential rule only): what a value multiplies,
 * what the total adds, and the rules a reader must not miss — views never added, frozen approved values, "Not valued"
 * never 0. Each figure's meaning is its KPI card's hover; no documentation.
 */
export interface ValuationHelpInput {
  isDeclared: boolean;
}

/** The title of both valuation cards' help. */
export const VALUATION_HELP_TITLE = 'About loss valuation';

/** The rules every view shares (pla-sme §3.7, invariants 8 and 10). */
export const SHARED_RULES = [
  'One view at a time: the views are alternative costings of the same losses and are never added together.',
  'Approved periods keep the values stored at approval (plan ledger).',
  'A missing price, policy or demand status reads “Not valued (reason)”, never 0.',
];

/** A declared plant (ruling 18): what a declared line's value prices. */
export const DECLARED_RULE = 'Declared plant: each loss line is a reason’s share of the day’s shortfall, priced in this view.';

const VALUE_FORMULA: Readonly<Record<UnitValuationMetric, string>> = {
  margin: 'Value = quantity lost × (selling price − variable cost)',
  standard_cost: 'Value = quantity lost × standard cost',
  operational_cost: 'Value = hours lost × cost per hour of the line’s cost code',
};

/** The rule section: the shared rules, then the declared one on a declared plant. */
export function rulePart(own: readonly string[], { isDeclared }: ValuationHelpInput): HelpSection {
  return { heading: 'Rule', lines: [...own, ...SHARED_RULES, ...(isDeclared ? [DECLARED_RULE] : [])] };
}

/** The unit card of the three cost views (contribution margin, standard cost, operational cost). */
export function lossValueHelp({ metric, ...input }: ValuationHelpInput & { metric: UnitValuationMetric }): CardHelpContent {
  const formula: HelpSection = { heading: 'Formula', lines: [VALUE_FORMULA[metric], 'Total = the rows of the units the plant total counts'] };
  const own = ['Recovery is not subtracted and unaccounted loss no line explains carries no value, so the total is not the accounting statement’s.'];
  return { title: VALUATION_HELP_TITLE, sections: [formula, rulePart(own, input)] };
}
