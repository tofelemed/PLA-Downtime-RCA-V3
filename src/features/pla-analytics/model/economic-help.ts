import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { rulePart, VALUATION_HELP_TITLE, type ValuationHelpInput } from './valuation-help';

/** The economic view's identity (server `economic-view.ts`, `rework-parts.ts`): the parts never overlap. */
const FORMULA = [
  'Total = the parts added up (the economic-impact total)',
  'Output never made → lost contribution, only when demand was not met',
  'Scrap → lost contribution + variable cost spent − salvage + disposal',
  'Downgrade → price difference + disposal',
  'Successful rework → rework cost + yield loss + displaced output',
];

/** The economic impact card's "?" (owner 13 Dec 2026: formula and the essential rule only). */
export function economicHelp(input: ValuationHelpInput): CardHelpContent {
  const own = ['Not broken down: values stored before the breakdown, kept so the parts still add up to the total.'];
  return { title: VALUATION_HELP_TITLE, sections: [{ heading: 'Formula', lines: FORMULA }, rulePart(own, input)] };
}
