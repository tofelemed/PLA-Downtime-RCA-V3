import { EntityManager } from 'typeorm';
import { RequestContext } from '../../common/context/request-context';
import { ApprovalDefinition } from './approval-catalog';
import { ApprovalInboxQueryDto } from './approval-inbox-v2.dto';
import { inboxRowsQuery } from './approval-inbox-query';

type QueryPart = [sql: string, parameters: unknown[]];

/**
 * One statement summing the per-kind counts. Each part is a raw SQL query numbered from $1; its placeholders are
 * shifted past the parameters of the parts before it so the parameter list is the parts' lists in order.
 */
export function unionCountQuery(parts: readonly QueryPart[]): QueryPart {
  let offset = 0;
  const sql: string[] = [];
  const parameters: unknown[] = [];
  for (const [partSql, partParameters] of parts) {
    const shift = offset;
    sql.push(
      `(${partSql.replace(/\$(\d+)/g, (_, n: string) => `$${Number(n) + shift}`)})`,
    );
    parameters.push(...partParameters);
    offset += partParameters.length;
  }
  return [
    `SELECT coalesce(sum(n), 0)::int AS "count" FROM (${sql.join(' UNION ALL ')}) inbox_counts`,
    parameters,
  ];
}

/**
 * The number of records pending the caller's approval (the header badge): the inbox list's tenant, role / record
 * scope and decidable rules, counted in one aggregate statement instead of one row query per kind (P7 perf A).
 */
export async function countInbox(
  manager: EntityManager,
  context: RequestContext,
  definitions: readonly ApprovalDefinition[],
  decidable: ApprovalInboxQueryDto['decidable'],
): Promise<number> {
  const parts: QueryPart[] = [];
  for (const definition of definitions) {
    const qb = inboxRowsQuery(manager, context, definition, { decidable });
    if (!qb) continue;
    parts.push(
      qb
        .select('count(DISTINCT r.id)', 'n')
        .getQueryAndParameters() as QueryPart,
    );
  }
  if (parts.length === 0) return 0;
  const [sql, parameters] = unionCountQuery(parts);
  const [row] = await manager.query<{ count: number }[]>(sql, parameters);
  return Number(row?.count ?? 0);
}
