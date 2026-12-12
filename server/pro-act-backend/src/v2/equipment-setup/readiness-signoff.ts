import {
  AccountingPolicy,
  PolicyKind,
} from '../../periods/entities/accounting-policy.entity';
import { PLANT_POLICY_KINDS } from '../../policies/plant-policy-kinds';
import { plantDateTime, policyLabel } from '../../policies/policy-errors';
import { check, spanCoverage } from './readiness-checks';
import { EquipmentReadinessQueryDto } from './readiness-v2.dto';
import { PolicySpan, policySpans } from './readiness-policy-spans';

/**
 * The plant rules a unit needs in force: the registry's kinds and loss accounting. Source priority left the list with
 * its page (MQTT simplification, 12 Dec 2026): without an approved version the engine applies the default.
 */
export const SIGNOFF_KINDS: readonly PolicyKind[] = [
  ...PLANT_POLICY_KINDS,
  'loss_accounting',
];

/**
 * `policy_signoff` (owner N4): `missing` while a plant rule has no approved version covering the window for the
 * unit; else `needs_attention` while a version in force was approved by no person (a system row: a migration
 * backfill or a pre-P6 first-use seed); else `ready`.
 */
export function signoffCheck(
  rows: AccountingPolicy[],
  query: EquipmentReadinessQueryDto,
  timeZone: string,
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
      missingText(rows, missing, timeZone),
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

type KindSpans = { kind: PolicyKind; spans: PolicySpan[] };

/**
 * What is missing, in two sentences: the rules nobody approved yet, and the approved rules that do not cover the whole
 * window, each with the date it applies from.
 */
function missingText(
  rows: AccountingPolicy[],
  missing: KindSpans[],
  timeZone: string,
): string {
  const approved = ({ kind }: KindSpans) =>
    rows.some((row) => row.policyKind === kind && isApproved(row));
  const unset = missing.filter((item) => !approved(item));
  const partial = missing.filter(approved);
  return [
    unset.length &&
      `Not configured: ${labels(unset)}. Sign off a version of each in Plant settings.`,
    partial.length &&
      `Approved, but not in force for the whole window: ${partial.map((item) => startText(rows, item, timeZone)).join(', ')}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

const isApproved = (row: AccountingPolicy) =>
  Boolean(row.approvedAt) && !row.rejectedAt;

/** "OEE rules (applies from 3 Nov 2026, 03:30)": the first approved start of the rule. */
function startText(
  rows: AccountingPolicy[],
  { kind }: KindSpans,
  timeZone: string,
): string {
  const starts = rows
    .filter((row) => row.policyKind === kind && isApproved(row))
    .map((row) => row.effectiveFrom.getTime());
  return `${policyLabel(kind)} (applies from ${plantDateTime(new Date(Math.min(...starts)), timeZone)})`;
}

function labels(items: ReadonlyArray<{ kind: PolicyKind }>): string {
  return items.map(({ kind }) => policyLabel(kind)).join(', ');
}
