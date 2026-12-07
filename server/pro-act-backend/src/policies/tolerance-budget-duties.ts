import { ForbiddenException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';

/** The uncertainty budgets a tolerance body cites: its own justification and its bridge limits'. */
export function citedBudgetIds(body: unknown): string[] {
  if (typeof body !== 'object' || body === null) return [];
  const raw = body as {
    uncertaintyBudgetId?: unknown;
    bridgeLimits?: { uncertaintyBudgetId?: unknown } | null;
  };
  const ids = [raw.uncertaintyBudgetId, raw.bridgeLimits?.uncertaintyBudgetId];
  return [...new Set(ids.filter((id): id is string => typeof id === 'string'))];
}

/**
 * SME E4 (`uncertainty-roles.ts`): a budget's author never puts the tolerance it justifies in force. Approving a
 * `reconciliation_tolerance` draft that cites a budget the approver wrote is 403 SEPARATION_OF_DUTIES, unless an
 * authenticated SuperAdmin (owner N3 revised). One tenant-scoped read.
 */
export async function assertNotBudgetAuthor(
  manager: EntityManager,
  context: RequestContext,
  draft: AccountingPolicy,
): Promise<void> {
  if (draft.policyKind !== 'reconciliation_tolerance') return;
  if (context.isSuperAdmin) return;
  const ids = citedBudgetIds(draft.body);
  if (ids.length === 0) return;
  const rows = await manager.query<unknown[]>(
    `SELECT 1 FROM "uncertainty_budgets"
      WHERE "tenant_id" = $1 AND "id" = ANY($2::uuid[]) AND "author_id" = $3 LIMIT 1`,
    [draft.tenantId, ids, context.userId],
  );
  if (rows.length === 0) return;
  throw new ForbiddenException({
    code: 'SEPARATION_OF_DUTIES',
    message:
      "a budget's author does not approve the tolerance it justifies; another approver decides",
  });
}
