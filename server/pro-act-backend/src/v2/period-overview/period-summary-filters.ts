import { SelectQueryBuilder } from 'typeorm';
import { closeCoveredSql } from '../../close/plan-coverage-sql';
import { applyOverlapWindow } from '../../common/query/overlap-window';
import { ProductionPeriod } from '../../periods/entities/production-period.entity';
import { PeriodSummaryQueryDto } from './period-overview.dto';
import { RevisionSelector } from './period-states';

/** Shown revision's workflow state in SQL (the same rule as `pickRevision` / `workflowOf`). */
function workflowStateSql(selector: RevisionSelector): string {
  const filter =
    selector === 'approved'
      ? `r."lifecycle" = 'approved'`
      : `r."lifecycle" <> 'cancelled'`;
  return `COALESCE((SELECT CASE WHEN r."lifecycle" = 'in_review' AND r."is_stale" THEN 'stale' ELSE r."lifecycle"::text END
      FROM "accounting_revisions" r WHERE r."period_id" = p."id" AND ${filter}
      ORDER BY r."revision" DESC LIMIT 1), 'none')`;
}

/**
 * The period grid's filters over `p` (plan 3.5): the overlap window, units, workflow state of the shown revision, and —
 * when the Dashboard's reconciliation drills ask (`coveredOnly`, UI review 39.2) — the month close coverage rule
 * (owner D21, `closeCoveredSql`), so the list holds exactly the periods the tile counts.
 */
export function applySummaryFilters(
  qb: SelectQueryBuilder<ProductionPeriod>,
  query: PeriodSummaryQueryDto,
  selector: RevisionSelector,
): void {
  applyOverlapWindow(
    qb,
    { alias: 'p', start: 'utcStart', end: 'utcEnd' },
    query.from,
    query.to,
  );
  if (query.unitIds?.length)
    qb.andWhere('p.unitId IN (:...unitIds)', { unitIds: query.unitIds });
  if (query.workflowState?.length) {
    qb.andWhere(`${workflowStateSql(selector)} IN (:...workflowStates)`, {
      workflowStates: query.workflowState,
    });
  }
  if (query.coveredOnly) qb.andWhere(closeCoveredSql('p'));
  // every residual state but not_computable needs a calculated revision: skip periods without one in SQL
  const residual = query.residualStates;
  if (residual?.length && !residual.includes('not_computable')) {
    qb.andWhere(`${workflowStateSql(selector)} <> 'none'`);
  }
}
