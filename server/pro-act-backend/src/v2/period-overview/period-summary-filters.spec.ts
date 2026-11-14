import { SelectQueryBuilder } from 'typeorm';
import { closeCoveredSql } from '../../close/plan-coverage-sql';
import { ProductionPeriod } from '../../periods/entities/production-period.entity';
import { PeriodSummaryQueryDto } from './period-overview.dto';
import { applySummaryFilters } from './period-summary-filters';

/** A query builder that records its `andWhere` conditions. */
function recordingBuilder(): {
  qb: SelectQueryBuilder<ProductionPeriod>;
  conditions: string[];
} {
  const conditions: string[] = [];
  const qb = {
    andWhere(condition: string) {
      conditions.push(condition);
      return qb;
    },
  } as unknown as SelectQueryBuilder<ProductionPeriod>;
  return { qb, conditions };
}

const query = (over: Partial<PeriodSummaryQueryDto>): PeriodSummaryQueryDto =>
  Object.assign(new PeriodSummaryQueryDto(), over);

/**
 * UI review 39.2 (owner D22): a Dashboard reconciliation tile counts the periods the month close counts (D21), so its
 * drill asks the period list for the same periods with `coveredOnly`. The list reuses `closeCoveredSql`, never a copy.
 */
describe('period summary filters (UI review 39.2)', () => {
  it('coveredOnly keeps the periods an approved plan or a declared target covers, with the month close rule', () => {
    const { qb, conditions } = recordingBuilder();
    applySummaryFilters(
      qb,
      query({ coveredOnly: true, workflowState: ['draft'] }),
      'current',
    );
    expect(conditions).toContain(closeCoveredSql('p'));
  });

  it('without coveredOnly the list keeps every period of the window (page 6 lists)', () => {
    const { qb, conditions } = recordingBuilder();
    applySummaryFilters(
      qb,
      query({ workflowState: ['draft'], coveredOnly: false }),
      'current',
    );
    expect(conditions.join(' ')).not.toContain('declared');
    expect(conditions).not.toContain(closeCoveredSql('p'));
  });

  it('still filters by workflow state of the shown revision', () => {
    const { qb, conditions } = recordingBuilder();
    applySummaryFilters(qb, query({ workflowState: ['draft'] }), 'approved');
    expect(conditions.join(' ')).toContain(`r."lifecycle" = 'approved'`);
    expect(conditions.join(' ')).toContain('IN (:...workflowStates)');
  });
});
