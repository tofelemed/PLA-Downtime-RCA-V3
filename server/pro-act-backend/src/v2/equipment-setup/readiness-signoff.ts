import {
  AccountingPolicy,
  PolicyKind,
} from '../../periods/entities/accounting-policy.entity';
import { PLANT_POLICY_KINDS } from '../../policies/plant-policy-kinds';
import { policyLabel } from '../../policies/policy-errors';
import { check, spanCoverage } from './readiness-checks';
import { EquipmentReadinessQueryDto } from './readiness-v2.dto';
import { policySpans } from './readiness-policy-spans';

/** The plant rules a unit needs in force: the registry's kinds, loss accounting and source priority. */
export const SIGNOFF_KINDS: readonly PolicyKind[] = [
  ...PLANT_POLICY_KINDS,
  'loss_accounting',
  'source_authority',
];

/**
 * `policy_signoff` (owner N4): `missing` while a plant rule has no approved version covering the window for the
 * unit; else `needs_attention` while a version in force was approved by no person (a system row: a migration
 * backfill or a pre-P6 first-use seed); else `ready`.
 */
export function signoffCheck(
  rows: AccountingPolicy[],
  query: EquipmentReadinessQueryDto,
) {
  const spans = SIGNOFF_KINDS.map((kind) => ({
    kind,
    spans: policySpans(rows, kind, query),
  }));
  const missing = spans.filter((s) => spanCoverage(s.spans, query) < 1);
  if (missing.length) {
    return check(
      'policy_signoff',
      'missing',
      `Not configured: ${labels(missing)}. Sign off a version of each in Plant settings.`,
      null,
    );
  }
  const unsigned = spans.filter((s) =>
    s.spans.some(({ policy }) => policy.approvedAt && !policy.approvedBy),
  );
  if (unsigned.length) {
    return check(
      'policy_signoff',
      'needs_attention',
      `No person signed off: ${labels(unsigned)}. These system versions apply until a signed-off version replaces them.`,
      null,
    );
  }
  return check(
    'policy_signoff',
    'ready',
    'Every plant rule has a version signed off by a person covering this window.',
    null,
  );
}

function labels(items: ReadonlyArray<{ kind: PolicyKind }>): string {
  return items.map(({ kind }) => policyLabel(kind)).join(', ');
}
