import { Injectable } from '@nestjs/common';
import { RequestContext } from '../../common/context/request-context';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { parseOeePolicy } from '../../periods/engine-policy-bodies';
import {
  lossBasisForUnit,
  parseLossAccounting,
} from '../../periods/loss-accounting-policy';
import { parseSourceAuthority } from '../../periods/policy-bodies';
import { STOP_EVENT_DEFAULTS } from '../../periods/stop-event-options';
import {
  atSliceBoundary,
  hierarchyOf,
  measuredEntries,
} from '../../domain/actuals/period/measurement-hierarchy';
import { check, coverageCheck, overlapping } from './readiness-checks';
import { PolicySpan, policySpans } from './readiness-policy-spans';
import { SIGNOFF_KINDS, signoffCheck } from './readiness-signoff';
import { ReadinessStore } from './readiness-store';
import { EquipmentReadinessQueryDto } from './readiness-v2.dto';

export { PolicySpan, policySpans } from './readiness-policy-spans';

export interface PolicyFacts {
  stop: PolicySpan[];
  authority: PolicySpan[];
  valuation: PolicySpan[];
  checks: ReturnType<typeof check>[];
}

/** The policy checks of readiness: they read the plant's approved choices, never a code default (C03, owner N4). */
@Injectable()
export class ReadinessPoliciesService {
  constructor(private readonly store: ReadinessStore) {}
  async read(
    context: RequestContext,
    query: EquipmentReadinessQueryDto,
  ): Promise<PolicyFacts> {
    const rows = await this.store.rows(
      overlapping(
        this.store
          .query(AccountingPolicy, context)
          .andWhere(
            '(r.unitId = :unitId OR r.unitId IS NULL) AND r.policyKind IN (:...kinds)',
            {
              unitId: query.unitId,
              kinds: [...SIGNOFF_KINDS, 'valuation_basis'],
            },
          ),
        query,
      )
        .orderBy('r.unitId', 'ASC', 'NULLS LAST')
        .addOrderBy('r.version', 'DESC'),
    );
    const stop = policySpans(rows, 'oee_policy', query);
    const authority = policySpans(rows, 'source_authority', query);
    const valuation = policySpans(rows, 'valuation_basis', query);
    const checks = [
      this.stopCheck(stop, rows, query),
      this.authorityCheck(authority, rows, query),
      coverageCheck(
        'valuation_policy',
        valuation,
        query,
        rows.some((row) => row.policyKind === 'valuation_basis'),
      ),
      signoffCheck(rows, query),
    ];
    return { stop, authority, valuation, checks };
  }

  /**
   * Stop derivation from state, or a declared unit (its `loss_accounting` basis), where stops come from the PLA
   * feed and coding, so derivation off is the plant's choice, not a gap (C03).
   */
  private stopCheck(
    spans: PolicySpan[],
    rows: AccountingPolicy[],
    query: EquipmentReadinessQueryDto,
  ) {
    const coverage = coverageCheck(
      'stop_policy',
      spans,
      query,
      rows.some((row) => row.policyKind === 'oee_policy'),
    );
    if (coverage.status !== 'ready') return coverage;
    const loss = policySpans(rows, 'loss_accounting', query);
    const declared = spans.filter((span) => !derivesFromState(span));
    const covered = declared.every((span) => isDeclaredAt(loss, span, query));
    if (!covered) {
      return check(
        'stop_policy',
        'needs_attention',
        'Stop derivation from state is disabled during part of this window.',
        1,
      );
    }
    return check(
      'stop_policy',
      'ready',
      declared.length
        ? 'Declared basis: stops come from the PLA feed and coding'
        : 'Effective stored stop policies cover the window and enable derivation from state.',
      1,
    );
  }

  /** Ready when approved versions cover the window; the detail names the plant's primary output source (C03). */
  private authorityCheck(
    spans: PolicySpan[],
    rows: AccountingPolicy[],
    query: EquipmentReadinessQueryDto,
  ) {
    const coverage = coverageCheck(
      'authority',
      spans,
      query,
      rows.some((row) => row.policyKind === 'source_authority'),
    );
    if (coverage.status !== 'ready') return coverage;
    const sources = [...new Set(spans.map(({ policy }) => primaryOf(policy)))];
    return check(
      'authority',
      'ready',
      `Approved primary output source: ${sources.join(', ')}`,
      1,
    );
  }
}

function derivesFromState({ policy }: PolicySpan): boolean {
  return (
    parseOeePolicy(policy.body).stopEvents?.deriveFromState ??
    STOP_EVENT_DEFAULTS.deriveFromState
  );
}

/** The unit's approved `loss_accounting` version at the span's start is declared on it. */
function isDeclaredAt(
  loss: PolicySpan[],
  span: PolicySpan,
  query: EquipmentReadinessQueryDto,
): boolean {
  const at = span.effectiveFrom.getTime();
  const version = loss.find(
    (l) =>
      l.effectiveFrom.getTime() <= at &&
      (!l.effectiveTo || l.effectiveTo.getTime() > at),
  );
  return (
    version !== undefined &&
    lossBasisForUnit(parseLossAccounting(version.policy.body), query.unitId) ===
      'declared'
  );
}

/** The source ranked first at the slice boundary, else the version's primary source. */
function primaryOf(policy: AccountingPolicy): string {
  const body = parseSourceAuthority(policy.body);
  const hierarchy = hierarchyOf(body);
  return (
    measuredEntries(hierarchy).find((entry) =>
      atSliceBoundary(hierarchy, entry),
    )?.source ?? body.primarySource
  );
}
