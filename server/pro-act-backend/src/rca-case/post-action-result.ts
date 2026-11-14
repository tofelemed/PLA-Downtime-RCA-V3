import {
  effectivenessOf,
  EffectivenessResult,
  ExposureWindow,
} from '../domain/rca/effectiveness';
import {
  ActionBaseline,
  correctionInForce,
  realizedDifference,
  windowDays,
} from '../domain/rca/rca-verification';
import { StoredPostAction } from '../rca/entities/rca-action.entity';

/**
 * CA2 verdict against the frozen baseline: the approved correction in force replaces the counted value, and the
 * verdict records which (owner, 14 Nov 2026). Null for a baseline typed before CA3: no exposure to compare.
 */
function verdictOf(
  baseline: ActionBaseline,
  post: ExposureWindow,
): EffectivenessResult | null {
  if (!baseline.window || !baseline.criteria) return null;
  const inForce = correctionInForce(baseline);
  return effectivenessOf({
    metric: baseline.metric,
    baseline: baseline.window,
    correctedBaseline: inForce?.value ?? null,
    correctionApprovedAt: inForce?.decidedAt ?? null,
    post,
    criteria: baseline.criteria,
  });
}

/**
 * What the verification stores once an action's window has ended: the observation of the window, the realized
 * difference and the verdict. Both results read the same baseline — the approved correction in force, else the
 * counted value — scaled by the same run-hour exposure (calendar days only when it is unknown, 13 Nov 2026),
 * and each records the baseline it used (owner, 14 Nov 2026).
 */
export function postActionResult(input: {
  baseline: ActionBaseline;
  exposure: ExposureWindow;
  window: { from: Date; to: Date };
  now: Date;
}): StoredPostAction {
  const { baseline, exposure, window } = input;
  const observation = {
    windowDays: windowDays(window.from, window.to),
    recurrences: exposure.incidents,
    observedLossSeconds: exposure.downtimeSeconds,
  };
  const effectiveness = verdictOf(baseline, exposure);
  return {
    ...observation,
    from: window.from.toISOString(),
    to: window.to.toISOString(),
    evaluatedAt: input.now.toISOString(),
    realized: realizedDifference(baseline, observation, exposure),
    exposure,
    ...(effectiveness ? { effectiveness } : {}),
  };
}
