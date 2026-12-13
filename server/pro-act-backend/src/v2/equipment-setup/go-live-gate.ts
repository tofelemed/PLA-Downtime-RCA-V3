import { ReadinessCheckView } from './readiness-v2.view';

/**
 * The checks a unit must pass to be marked live (D-P7-10, N18): configuration and approvals, P6's plant-rule sign-off
 * and the intake checks. Workflow evidence (`product`, `impact`, `fx`, `plan`, `period`, `day`, `events`, `analysis`)
 * stays advice. Since the MQTT simplification (owner decision 2026-12-12) the checks that read measurements or removed
 * screens (`signals`, `state_mapping`, `authority`, `state_coverage`, `output_coverage`, `code_mapping`) are gone, so
 * the gate is the same on the computed and the declared basis.
 */
export const GO_LIVE_CHECK_IDS: readonly string[] = [
  'unit',
  'assets',
  'codes',
  'stop_policy',
  'calendar',
  'profile',
  'planning_rate',
  'sustained_rate',
  'connection',
  'valuation_policy',
  'margin',
  'policy_signoff',
  'cadence',
  'message_types',
];

const BLOCKING = new Set(['missing', 'needs_attention']);

/** The gate over readiness checks: a gate check blocks when it is `missing` or `needs_attention`. */
export function gateVerdict(checks: readonly ReadinessCheckView[]): {
  passed: boolean;
  failing: ReadinessCheckView[];
} {
  const gate = new Set(GO_LIVE_CHECK_IDS);
  const failing = checks.filter(
    (item) => gate.has(item.id) && BLOCKING.has(item.status),
  );
  return { passed: failing.length === 0, failing };
}
