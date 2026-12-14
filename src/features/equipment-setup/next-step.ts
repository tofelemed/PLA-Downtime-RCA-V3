import type { EquipmentReadinessView, ReadinessCheckView, ReadinessStatus } from '@/api/v2/types/equipment-readiness';
import type { Capabilities } from '@/features/auth/capabilities';
import { stepReadiness } from './readiness-model';
import { canDoStep, GUIDE_STEPS, stepsOfPhase, type SetupPhaseId } from './setup-steps';

const checksOf = (snapshot: EquipmentReadinessView, stepIds: readonly string[]): ReadinessCheckView[] =>
  snapshot.checks.filter((check) => stepIds.includes(check.stepId));

/**
 * The guide's next step (owner 14 Dec 2026: its button is the primary one): the first required step, in guide order,
 * that the server's readiness checks of the chosen unit hold back (any status but Passed) and that the user can do.
 * Nothing without a unit's checks: the guide never guesses what is done.
 */
export function nextStepId(snapshot: EquipmentReadinessView | null, capabilities: Capabilities): string | null {
  if (!snapshot) return null;
  const open = GUIDE_STEPS.find((step) => {
    if (step.optional || !canDoStep(step, capabilities)) return false;
    const checks = checksOf(snapshot, [step.id]);
    return checks.length > 0 && stepReadiness(checks) !== 'ready';
  });
  return open?.id ?? null;
}

/** A phase's readiness: the worst of its steps' checks; null while it has none (no unit, or no check covers it). */
export function phaseReadiness(snapshot: EquipmentReadinessView | null, phase: SetupPhaseId): ReadinessStatus | null {
  if (!snapshot) return null;
  const checks = checksOf(snapshot, stepsOfPhase(phase).map((step) => step.id));
  return checks.length > 0 ? stepReadiness(checks) : null;
}
