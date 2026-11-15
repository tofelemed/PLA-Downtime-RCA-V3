import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CalendarVersion } from '../../calendar/entities/calendar-version.entity';
import { RequestContext } from '../../common/context/request-context';
import { scopedQuery } from '../../common/query/scoped-query';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { LOSS_ACCOUNTING_KIND } from '../loss-accounting/loss-accounting-v2.service';
import {
  ApprovedPolicyRef,
  isDailyCalendar,
  publishingPolicyVersions,
} from './calendar-published-with';

const unique = (values: ReadonlyArray<string | null>): string[] => [
  ...new Set(values.filter((value): value is string => Boolean(value))),
];

/**
 * How a daily calendar was published (owner D27, UI review 52.2): the loss accounting policy version whose day-grain
 * approval published it. One read of the tenant's approved loss accounting policies, only when the rows hold a daily
 * calendar; nothing is stored.
 */
@Injectable()
export class CalendarPublishedWithV2Service {
  constructor(
    @InjectRepository(AccountingPolicy)
    private readonly policies: Repository<AccountingPolicy>,
  ) {}

  /** Calendar version id → policy version, for the daily calendars among the rows. */
  async policyVersions(
    context: RequestContext,
    rows: readonly CalendarVersion[],
  ): Promise<Map<string, number>> {
    const daily = rows.filter(isDailyCalendar);
    if (daily.length === 0) return new Map();
    const latest = new Date(
      Math.max(...daily.map((row) => row.publishedAt?.getTime() ?? 0)),
    );
    const unitIds = unique(daily.map((row) => row.unitId));
    const query = scopedQuery(this.policies, 'p', { context })
      .select(['p.id', 'p.version', 'p.unitId', 'p.approvedAt'])
      .andWhere('p.policyKind = :kind', { kind: LOSS_ACCOUNTING_KIND })
      .andWhere('p.approvedAt IS NOT NULL')
      .andWhere('p.approvedAt <= :latest', { latest });
    if (unitIds.length > 0)
      query.andWhere('(p.unitId IS NULL OR p.unitId IN (:...unitIds))', {
        unitIds,
      });
    else query.andWhere('p.unitId IS NULL');
    const approved = await query.getMany();
    return publishingPolicyVersions(daily, approved.map(toRef));
  }
}

const toRef = (row: AccountingPolicy): ApprovedPolicyRef => ({
  version: row.version,
  unitId: row.unitId,
  approvedAt: row.approvedAt ?? new Date(0),
});
