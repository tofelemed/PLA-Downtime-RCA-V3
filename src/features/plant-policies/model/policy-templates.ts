import type { PlantPolicyKind } from '@/api/v2/types/plant-policies';
import coverageGate from '../../../../contracts/policies/defaults/coverage_gate.default.json';
import monthClose from '../../../../contracts/policies/defaults/month_close.default.json';
import oeePolicy from '../../../../contracts/policies/defaults/oee_policy.default.json';
import reconciliationSla from '../../../../contracts/policies/defaults/reconciliation_sla.default.json';
import reconciliationTolerance from '../../../../contracts/policies/defaults/reconciliation_tolerance.default.json';
import type { Body } from './policy-body';

/**
 * The contract template body of each kind drafted from Plant settings (contracts/policies/defaults, ruling 6.3a c3).
 * It only prefills a draft that a second person signs off; nothing applies from it (owner N4). Work reminders and RCA
 * triggers have no Plant-settings template (no contract file; RCA triggers are drafted on their own page).
 */
const TEMPLATES: Partial<Record<PlantPolicyKind, Body>> = {
  month_close: monthClose.body,
  reconciliation_sla: reconciliationSla.body,
  coverage_gate: coverageGate.body,
  reconciliation_tolerance: reconciliationTolerance.body,
  oee_policy: oeePolicy.body,
};

/** A copy of the kind's template body to start a draft from, or null when the kind has none. */
export function policyTemplate(kind: PlantPolicyKind): Body | null {
  const template = TEMPLATES[kind];
  return template ? structuredClone(template) : null;
}
