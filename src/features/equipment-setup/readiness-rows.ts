import type { ReadinessCheckView, ReadinessStatus } from '@/api/v2/types/equipment-readiness';
import { GUIDE_STEPS, SETUP_PHASES, stepsOfPhase, type SetupPhaseId } from './setup-steps';

/** Today's order of severity: missing first, optional last. */
export const PRIORITY: readonly ReadinessStatus[] = ['missing', 'needs_attention', 'not_checked', 'ready', 'optional'];

/** The heading of the checks of no listed step (a step the guide no longer lists, owner 12 Dec 2026). */
export const OTHER_CHECKS = 'Other checks';

const bySeverity = (a: ReadinessCheckView, b: ReadinessCheckView) => PRIORITY.indexOf(a.status) - PRIORITY.indexOf(b.status);

/** The index of the phase a check's step belongs to; after every phase for a step the guide does not list. */
function phaseIndexOf(check: ReadinessCheckView): number {
  const phase = GUIDE_STEPS.find((step) => step.id === check.stepId)?.phase;
  const index = SETUP_PHASES.findIndex((candidate) => candidate.id === phase);
  return index < 0 ? SETUP_PHASES.length : index;
}

/** A phase's checks by severity (its sub page's Readiness card). */
export function checksOfPhase(checks: readonly ReadinessCheckView[], phase: SetupPhaseId): ReadinessCheckView[] {
  const stepIds = stepsOfPhase(phase).map((step) => step.id);
  return checks.filter((check) => stepIds.includes(check.stepId)).sort(bySeverity);
}

/** Every check, phase by phase in guide order and by severity within a phase (the "Check readiness" dialog). */
export function checksByPhase(checks: readonly ReadinessCheckView[]): ReadinessCheckView[] {
  return [...checks].sort((a, b) => phaseIndexOf(a) - phaseIndexOf(b) || bySeverity(a, b));
}

/** The group heading of a check in the dialog: "2 · Define production rules", or "Other checks". */
export function phaseGroupOf(check: ReadinessCheckView, number: (value: number) => string): string {
  const index = phaseIndexOf(check);
  const phase = SETUP_PHASES[index];
  return phase ? `${number(index + 1)} · ${phase.title}` : OTHER_CHECKS;
}
