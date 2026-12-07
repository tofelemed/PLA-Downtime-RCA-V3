import { Injectable } from '@nestjs/common';
import { RequestContext } from '../../common/context/request-context';
import { viewBases } from '../../domain/valuation/economic-view';
import { DefaultBasis } from '../../domain/valuation/valuation.types';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { ValuationRate } from '../../profiles/entities/valuation-rate.entity';
import { snapshotOf } from '../../valuation/valuation-policy.store';
import { check, coverageCheck, overlapping } from './readiness-checks';
import { intersection, ProfileFacts } from './readiness-profiles.service';
import { ReadinessStore } from './readiness-store';
import { EquipmentReadinessQueryDto } from './readiness-v2.dto';

const VIEW_WORDS: Readonly<Record<DefaultBasis, string>> = {
  contribution_margin: 'contribution margin',
  standard_cost: 'standard cost',
  economic_impact: 'economic impact',
};

/**
 * Finance readiness: approved rate coverage of the selected profiles for the plant's valuation view (6.3b): the
 * default basis of the approved plant-wide valuation policy in force at the window start (contribution margin while
 * none is approved), priced through `viewBases`. USD only (owner decision 9): rates are entered in USD and nothing is
 * converted, so there is no exchange-rate check.
 */
@Injectable()
export class ReadinessFinanceService {
  constructor(private readonly store: ReadinessStore) {}
  async read(
    context: RequestContext,
    query: EquipmentReadinessQueryDto,
    facts: { profiles: ProfileFacts },
  ) {
    const profiles = facts.profiles.profiles;
    if (!profiles.length)
      return [
        check(
          'margin',
          'not_checked',
          'Choose a product and approve its effective profile before checking margin.',
        ),
      ];
    const view = await this.viewAt(context, query.from);
    const rates = await this.store.rows(
      overlapping(
        this.store
          .query(ValuationRate, context)
          .andWhere('r.profileId IN (:...ids) AND r.basis IN (:...bases)', {
            ids: profiles.map((row) => row.id),
            bases: viewBases(view),
          }),
        query,
      ),
    );
    const covered = rates.flatMap((rate) => {
      const profile = profiles.find((row) => row.id === rate.profileId);
      const usable =
        rate.state === 'approved' &&
        rate.currency &&
        rate.perUom === profile?.quantityUom;
      return usable && profile ? [intersection(rate, profile)] : [];
    });
    const result = coverageCheck('margin', covered, query, rates.length > 0);
    return [
      {
        ...result,
        detail: `${result.detail} Valuation view: ${VIEW_WORDS[view]}.`,
      },
    ];
  }

  /** The default basis of the approved plant-wide valuation policy in force at `at`; contribution margin without one. */
  private async viewAt(
    context: RequestContext,
    at: string,
  ): Promise<DefaultBasis> {
    const policy = await this.store
      .query(AccountingPolicy, context)
      .andWhere(
        "r.policyKind = 'valuation_basis' AND r.unitId IS NULL AND r.approvedAt IS NOT NULL",
      )
      .andWhere(
        'r.effectiveFrom <= :at AND (r.effectiveTo IS NULL OR r.effectiveTo > :at)',
        { at },
      )
      .orderBy('r.version', 'DESC')
      .getOne();
    return policy ? snapshotOf(policy).defaultBasis : 'contribution_margin';
  }
}
