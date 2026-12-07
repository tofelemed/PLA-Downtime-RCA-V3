import { EntityManager } from 'typeorm';
import { closeCoveredSql } from '../../close/plan-coverage-sql';
import { params, SHOWN } from './report-sql';
import { ReportScope } from './report-scope';

/**
 * Owner decisions 2026-10-19 (QA P-0, re-test "No approved plan covers this period"): the period-level
 * groups of a report (`TIME_GROUPS` keys) whose every period neither an approved plan nor a declared run covers,
 * so a report row of such a day says so once instead of "Not available" per figure. Information only: no figure
 * changes. Coverage is the month close's rule (owner D31, UI review 37.7, `closeCoveredSql`).
 */
export async function uncoveredGroupKeys(
  manager: EntityManager,
  scope: ReportScope,
  groupSql: string,
): Promise<Set<string | null>> {
  const rows: Array<{ group_key: string | null }> = await manager.query(
    `${SHOWN}
     SELECT ${groupSql} AS "group_key"
       FROM shown s JOIN "current_production_periods" p ON p."id" = s."period_id"
      GROUP BY 1
     HAVING bool_and(NOT ${closeCoveredSql('p')})`,
    params(scope),
  );
  return new Set(rows.map((row) => row.group_key));
}
