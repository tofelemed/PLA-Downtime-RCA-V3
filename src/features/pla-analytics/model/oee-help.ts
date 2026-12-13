import type { CardHelpContent } from '@/features/ux-kit/card-help';
import type { OeePolicy } from './analytics-scope';
import { OEE_FORMULAS, OEE_RULES } from './oee-definitions';
import { TREND_POLICY_LABELS } from './view-modes';

/**
 * One OEE page card's "?" (owner 13 Dec 2026, round 3: formula only): the policy's identity, its parts and the essential
 * rule. Each figure's meaning is its KPI card's hover; the figures themselves are on the cards.
 */
export function oeeCardHelp(policy: OeePolicy): CardHelpContent {
  return { title: `About ${TREND_POLICY_LABELS[policy]}`, sections: [{ heading: 'Formula', lines: [...OEE_FORMULAS[policy], ...OEE_RULES[policy]] }] };
}
