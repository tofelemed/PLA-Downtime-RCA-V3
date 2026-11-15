import { isInForceAt } from '../../code-library/version-in-force';
import { AnalogThresholds } from '../../domain/reliability/analog-state';
import { StateRule } from '../../domain/reliability/unit-state';
import { UnitStateMapping } from '../../reliability/entities/unit-state-mapping.entity';
import { toIso } from './reliability-v2-common';

export interface UnitStateMappingV2View {
  id: string;
  unitId: string;
  signalId: string;
  version: number;
  rules: StateRule[];
  /** plan 1.10 analog thresholds; null = rules only */
  thresholds: AnalogThresholds | null;
  expectedIntervalSeconds: number;
  jitterSeconds: number;
  staleAfterIntervals: number;
  isHeartbeat: boolean;
  /** seconds after a heartbeat sample until it is stale */
  staleAfterSeconds: number | null;
  notes: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  /**
   * owner D24, X-4 (UI review 51.7): whether this version applies now, its half-open validity containing the read
   * instant; a version that starts later is not in force although its end is open
   */
  inForce: boolean;
}

/** One state mapping version as the v2 API sends it, with the server's `inForce` mark at `now`. */
export function toUnitStateMappingView(
  m: UnitStateMapping,
  now: Date = new Date(),
): UnitStateMappingV2View {
  return {
    id: m.id,
    unitId: m.unitId,
    signalId: m.signalId,
    version: m.version,
    rules: m.rules,
    thresholds: m.thresholds ?? null,
    expectedIntervalSeconds: m.expectedIntervalSeconds,
    jitterSeconds: m.jitterSeconds,
    staleAfterIntervals: m.staleAfterIntervals,
    isHeartbeat: m.isHeartbeat,
    staleAfterSeconds: m.isHeartbeat
      ? m.staleAfterIntervals * m.expectedIntervalSeconds + m.jitterSeconds
      : null,
    notes: m.notes,
    effectiveFrom: m.effectiveFrom.toISOString(),
    effectiveTo: toIso(m.effectiveTo),
    inForce: isInForceAt(m.effectiveFrom, m.effectiveTo, now),
  };
}
