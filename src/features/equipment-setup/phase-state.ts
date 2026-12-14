import type { EquipmentReadinessView, ReadinessStatus } from '@/api/v2/types/equipment-readiness';
import { stepReadiness } from './readiness-model';
import { stepsOfPhase, type SetupPhaseId } from './setup-steps';

/**
 * A phase's state on the guide's landing (owner 14 Dec 2026), from the server's checks of the chosen unit only:
 * `ready` of `total` steps the checks cover (a step only "optional" by its checks is left out); none while no check
 * covers the phase (no unit, the checks loading, or a phase no check reads, such as Go live).
 */
export type PhaseState =
  | { kind: 'ready'; total: number }
  | { kind: 'not-started'; total: number }
  | { kind: 'partial'; ready: number; total: number };

/** The status of each of the phase's steps a check covers, in step order. */
function stepStatuses(snapshot: EquipmentReadinessView, phase: SetupPhaseId): ReadinessStatus[] {
  return stepsOfPhase(phase)
    .map((step) => snapshot.checks.filter((check) => check.stepId === step.id))
    .filter((checks) => checks.length > 0)
    .map(stepReadiness)
    .filter((status) => status !== 'optional');
}

export function phaseState(snapshot: EquipmentReadinessView | null, phase: SetupPhaseId): PhaseState | null {
  if (!snapshot) return null;
  const statuses = stepStatuses(snapshot, phase);
  const total = statuses.length;
  if (total === 0) return null;
  const ready = statuses.filter((status) => status === 'ready').length;
  if (ready === total) return { kind: 'ready', total };
  if (statuses.every((status) => status === 'missing')) return { kind: 'not-started', total };
  return { kind: 'partial', ready, total };
}
