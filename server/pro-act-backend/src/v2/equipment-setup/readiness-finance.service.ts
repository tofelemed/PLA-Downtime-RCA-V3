import { Injectable } from '@nestjs/common';
import { RequestContext } from '../../common/context/request-context';
import { ValuationRate } from '../../profiles/entities/valuation-rate.entity';
import { check, coverageCheck, overlapping } from './readiness-checks';
import { intersection, ProfileFacts } from './readiness-profiles.service';
import { ReadinessStore } from './readiness-store';
import { EquipmentReadinessQueryDto } from './readiness-v2.dto';

/**
 * Finance readiness: approved contribution-margin coverage of the selected profiles. USD only (owner
 * decision 9): margins are entered in USD and nothing is converted, so there is no exchange-rate check.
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
    const rates = await this.store.rows(
      overlapping(
        this.store
          .query(ValuationRate, context)
          .andWhere('r.profileId IN (:...ids) AND r.basis = :basis', {
            ids: profiles.map((row) => row.id),
            basis: 'contribution_margin',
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
    return [coverageCheck('margin', covered, query, rates.length > 0)];
  }
}
