import type { CardHelpContent } from '@/features/ux-kit/card-help';
import type { OeePolicy } from './analytics-scope';
import { OEE_FORMULAS, OEE_RULES } from './oee-definitions';

/** The OEE over time card's "?" (owner 13 Dec 2026, round 3): the policy's formulas and its essential rule only. */
export function oeeTrendHelp(policy: OeePolicy): CardHelpContent {
  return { title: 'About the OEE trend', sections: [{ heading: 'Formula', lines: [...OEE_FORMULAS[policy], ...OEE_RULES[policy]] }] };
}

/** The OEE by unit / by product cards' "?": the headline formula and the essential rule only. */
export function oeeGroupHelp(group: 'unit' | 'product', policy: OeePolicy): CardHelpContent {
  return { title: `About OEE by ${group}`, sections: [{ heading: 'Formula', lines: [OEE_FORMULAS[policy][0], ...OEE_RULES[policy]] }] };
}
