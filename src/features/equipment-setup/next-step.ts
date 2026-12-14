import type { EquipmentReadinessView, ReadinessCheckView, ReadinessStatus } from '@/api/v2/types/equipment-readiness';
import type { Capabilities } from '@/features/auth/capabilities';
import { stepReadiness } from './readiness-model';
import { canDoStep, GUIDE_STEPS, linksToUnit, stepsOfPhase, type SetupPhaseId } from './setup-steps';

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

/**
 * The step the guide's "Continue" leads to (owner 14 Dec 2026): with a unit, the next step from its checks
 * (`nextStepId`); without one, the first required step whose link does not depend on a unit or its records (a
 * plant-level step) that the user can do.
 */
export function continueStepId(snapshot: EquipmentReadinessView | null, capabilities: Capabilities, unitChosen: boolean): string | null {
  if (unitChosen) return nextStepId(snapshot, capabilities);
  const plantStep = GUIDE_STEPS.find((step) => !step.optional && !step.record && !linksToUnit(step) && canDoStep(step, capabilities));
  return plantStep?.id ?? null;
}

/** A phase's readiness: the worst of its steps' checks; null while it has none (no unit, or no check covers it). */
export function phaseReadiness(snapshot: EquipmentReadinessView | null, phase: SetupPhaseId): ReadinessStatus | null {
  if (!snapshot) return null;
  const checks = checksOf(snapshot, stepsOfPhase(phase).map((step) => step.id));
  return checks.length > 0 ? stepReadiness(checks) : null;
}
