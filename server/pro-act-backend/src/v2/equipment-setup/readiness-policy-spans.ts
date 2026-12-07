import {
  AccountingPolicy,
  PolicyKind,
} from '../../periods/entities/accounting-policy.entity';
import { EffectiveSpan } from './readiness-checks';
import { EquipmentReadinessQueryDto } from './readiness-v2.dto';

export interface PolicySpan extends EffectiveSpan {
  policy: AccountingPolicy;
}

/** Highest effective unit version, then plant version; approved versions only, of every kind (D-P6-3). No first-use seeding. */
export function policySpans(
  rows: AccountingPolicy[],
  kind: PolicyKind,
  query: EquipmentReadinessQueryDto,
): PolicySpan[] {
  const from = Date.parse(query.from),
    to = Date.parse(query.to);
  const candidates = rows.filter(
    (row) =>
      row.policyKind === kind && Boolean(row.approvedAt) && !row.rejectedAt,
  );
  const cuts = [
    ...new Set([
      from,
      to,
      ...candidates
        .flatMap((row) => [
          row.effectiveFrom.getTime(),
          row.effectiveTo?.getTime() ?? to,
        ])
        .filter((at) => at > from && at < to),
    ]),
  ].sort((a, b) => a - b);
  return cuts.slice(0, -1).flatMap((at, index) => {
    const policy = candidates.find(
      (row) =>
        row.effectiveFrom.getTime() <= at &&
        (!row.effectiveTo || row.effectiveTo.getTime() > at),
    );
    return policy
      ? [
          {
            policy,
            effectiveFrom: new Date(at),
            effectiveTo: new Date(cuts[index + 1]),
          },
        ]
      : [];
  });
}
