import { OPEN_ENDED } from './period-recalc';

/** Payload of `ProfileBaselineChanged` (profiles/profile-events.ts), as far as recalculation needs it. */
export interface BaselineChangedPayload {
  subject?: string;
  unitId?: string;
  profileIds?: string[];
  effectiveFrom?: string;
  effectiveTo?: string | null;
}

export interface BaselineLookups {
  /** profile id → unit id of the profiles named by the message */
  profileUnits: ReadonlyMap<string, string>;
  /** effective window of the rates an applied import wrote, null when it wrote none */
  importWindow: { from: Date; to: Date | null } | null;
  /**
   * F03 (7.7c), `plant_flow` only: the units downstream of the named unit over the message window and the window end
   * extended through their buffers (`downstreamUnits`, `recalcEndThroughBuffers`; `OPEN_ENDED` when open)
   */
  flowClosure?: { unitIds: string[]; to: Date } | null;
}

/** Units (null = every unit of the tenant) and window whose periods a baseline change recalculates. */
export interface BaselineRecalcScope {
  unitIds: string[] | null;
  from: Date;
  /** `OPEN_ENDED` when the change has no end: future periods are recalculated too */
  to: Date;
}

function windowOf(
  payload: BaselineChangedPayload,
): { from: Date; to: Date } | null {
  if (!payload.effectiveFrom) return null;
  return {
    from: new Date(payload.effectiveFrom),
    to: payload.effectiveTo ? new Date(payload.effectiveTo) : OPEN_ENDED,
  };
}

function importScope(
  payload: BaselineChangedPayload,
  lookups: BaselineLookups,
): BaselineRecalcScope | null {
  const unitIds = (payload.profileIds ?? []).flatMap(
    (id) => lookups.profileUnits.get(id) ?? [],
  );
  const window = lookups.importWindow;
  if (!window || unitIds.length === 0) return null;
  return {
    unitIds: [...new Set(unitIds)],
    from: window.from,
    to: window.to ?? OPEN_ENDED,
  };
}

/**
 * Subjects whose message names their unit (a transition standard is per unit, LA-08; streams and stream
 * runs are per unit, SME E6).
 */
const UNIT_SUBJECTS: ReadonlySet<string> = new Set([
  'profile',
  'transition_standard',
  'unit_stream',
  'stream_run',
]);

/**
 * F03 (7.7c): a flow route or buffer level names its downstream unit (SME E2); its change also moves the starvation
 * of every unit further downstream, behind buffers up to their refill horizon, so the scope is the named unit plus
 * the lookup's closure.
 */
function flowScope(
  payload: BaselineChangedPayload,
  window: { from: Date; to: Date },
  lookups: BaselineLookups,
): BaselineRecalcScope | null {
  if (!payload.unitId) return null;
  const closure = lookups.flowClosure;
  const unitIds = [payload.unitId, ...(closure?.unitIds ?? [])];
  return {
    unitIds: [...new Set(unitIds)].sort(),
    from: window.from,
    to: closure?.to ?? window.to,
  };
}
/**
 * Subjects of valuation inputs (SME V7): they apply to every unit of the tenant. USD only (owner decision 9):
 * FX rates are gone, so an `fx_rate` message queued before the deploy matches no subject and recalculates
 * nothing (review focus 4).
 */
export const VALUATION_SUBJECTS = [
  'valuation_policy',
  'demand_status',
] as const;
export type ValuationSubject = (typeof VALUATION_SUBJECTS)[number];

/**
 * SME V7: the periods a valuation-input change revalues: exactly its own validity (a policy or demand status;
 * the FX month widening of T11 went with the FX rates).
 */
export function revaluationWindow(
  from: Date,
  to: Date | null,
): { from: Date; to: Date } {
  return { from, to: to ?? OPEN_ENDED };
}

function valuationScope(
  payload: BaselineChangedPayload,
): BaselineRecalcScope | null {
  if (!payload.effectiveFrom) return null;
  const window = revaluationWindow(
    new Date(payload.effectiveFrom),
    payload.effectiveTo ? new Date(payload.effectiveTo) : null,
  );
  return { unitIds: null, ...window };
}

/**
 * LA-03: which periods an approved-baseline change recalculates. A profile or a transition standard
 * names its unit; a rate or a profile's valuation rate is located through its profile (the message's
 * aggregate id); a valuation rate of a cost code applies to every unit; an applied import covers its
 * profiles' units over the window of the rates it wrote; a valuation policy or demand status revalues
 * every unit (SME V7). Null = nothing can be located (the recompute is skipped).
 */
export function baselineRecalcScope(
  aggregateId: string,
  payload: BaselineChangedPayload,
  lookups: BaselineLookups,
): BaselineRecalcScope | null {
  if (payload.subject === 'rate_import') return importScope(payload, lookups);
  if ((VALUATION_SUBJECTS as readonly string[]).includes(payload.subject ?? ''))
    return valuationScope(payload);
  const window = windowOf(payload);
  if (!window) return null;
  if (payload.subject === 'plant_flow')
    return flowScope(payload, window, lookups);
  if (UNIT_SUBJECTS.has(payload.subject ?? '') && payload.unitId) {
    return { unitIds: [payload.unitId], ...window };
  }
  const unitId = lookups.profileUnits.get(aggregateId);
  if (unitId) return { unitIds: [unitId], ...window };
  return payload.subject === 'valuation_rate'
    ? { unitIds: null, ...window }
    : null;
}
