import type { LossBasis } from '../../periods/loss-accounting-policy';
import { ReadinessCheckView } from './readiness-v2.view';

/**
 * The checks a unit must pass to be marked live (D-P7-10, N18): configuration and approvals, P6's plant-rule sign-off
 * and the three intake checks. Workflow and telemetry evidence (`product`, `impact`, `fx`, `state_coverage`,
 * `output_coverage`, `plan`, `period`, `day`, `events`, `analysis`) stay advice.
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
  'authority',
  'valuation_policy',
  'margin',
  'policy_signoff',
  'cadence',
  'message_types',
  'code_mapping',
];

/** Gate checks that count only on a computed unit (its stops and output come from signals). */
export const COMPUTED_ONLY_CHECK_IDS: readonly string[] = [
  'signals',
  'state_mapping',
];

const BLOCKING = new Set(['missing', 'needs_attention']);

/** The gate over readiness checks: a gate check blocks when it is `missing` or `needs_attention`. */
export function gateVerdict(
  checks: readonly ReadinessCheckView[],
  basis: LossBasis,
): { passed: boolean; failing: ReadinessCheckView[] } {
  const gate = new Set([
    ...GO_LIVE_CHECK_IDS,
    ...(basis === 'computed' ? COMPUTED_ONLY_CHECK_IDS : []),
  ]);
  const failing = checks.filter(
    (item) => gate.has(item.id) && BLOCKING.has(item.status),
  );
  return { passed: failing.length === 0, failing };
}
