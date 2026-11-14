import type { UnitImpactRuleView } from '@/api/v2/types/unit-impact';
import { IMPACT_MODE_LABELS } from './impact-rule-form-model';

/** "Full stop (the unit stops)", "Partial: 50 % of the rate", "None (the unit keeps running)" (page 51 ruling 23). */
export function impactText(rule: Pick<UnitImpactRuleView, 'mode' | 'fraction'>, share: (fraction: string) => string): string {
  return rule.mode === 'fractional' && rule.fraction ? `Partial: ${share(rule.fraction)} of the rate` : IMPACT_MODE_LABELS[rule.mode];
}
