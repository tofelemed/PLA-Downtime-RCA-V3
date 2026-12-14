import type { UnitImpactRuleView } from '@/api/v2/types/unit-impact';
import type { ImpactRuleColumnContext } from './impact-rule-cells';
import { IMPACT_MODE_LABELS } from './impact-rule-form-model';

/** "Full stop (the unit stops)", "Partial: 50 % of the rate", "None (the unit keeps running)" (page 51 ruling 23). */
export function impactText(rule: Pick<UnitImpactRuleView, 'mode' | 'fraction'>, share: (fraction: string) => string): string {
  return rule.mode === 'fractional' && rule.fraction ? `Partial: ${share(rule.fraction)} of the rate` : IMPACT_MODE_LABELS[rule.mode];
}

/** "Version 1 · drafted by Farid · approved by Reza, 17 Oct 10:12" (page 51 Ask 51.3, X-4); a draft names its author. */
export function auditLine(rule: UnitImpactRuleView, context: ImpactRuleColumnContext): string {
  const parts = [`Version ${rule.version}`];
  if (rule.createdBy) parts.push(`drafted by ${context.names.nameOf(rule.createdBy)}`);
  if (rule.approvedBy) parts.push(`approved by ${context.names.nameOf(rule.approvedBy)}${rule.approvedAt ? `, ${context.shortDateTime(rule.approvedAt)}` : ''}`);
  if (!context.approver && rule.state === 'retired') parts.push('Retired — kept as history');
  return parts.join(' · ');
}
