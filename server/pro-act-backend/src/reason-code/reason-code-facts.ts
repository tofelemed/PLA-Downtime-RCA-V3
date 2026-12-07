import { EntityManager } from 'typeorm';
import { ReasonCodeFacts } from '../domain/codes/reason-code-usable';

interface FactsRow {
  id: string;
  is_active: boolean;
  effective_from: Date | null;
  effective_to: Date | null;
  updated_at: Date;
  has_active_child: boolean;
}

/**
 * The plant's own reason codes among `ids`, with what the usability rule needs (D-P7-5), in one query; a code of
 * another plant or an unknown id is simply absent. The child test uses `IDX_reason_codes_parent_id`.
 */
export async function reasonCodeFactsOf(
  manager: EntityManager,
  tenantId: string,
  ids: readonly string[],
): Promise<ReasonCodeFacts[]> {
  if (ids.length === 0) return [];
  const rows = await manager.query<FactsRow[]>(
    `SELECT rc."id", rc."is_active", rc."effective_from", rc."effective_to", rc."updated_at",
            EXISTS (SELECT 1 FROM "reason_codes" ch
                     WHERE ch."parent_id" = rc."id" AND ch."is_active") AS "has_active_child"
       FROM "reason_codes" rc
      WHERE rc."tenant_id" = $1 AND rc."id" = ANY($2::uuid[])`,
    [tenantId, [...new Set(ids)]],
  );
  return rows.map((row) => ({
    id: row.id,
    isActive: row.is_active,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    updatedAt: row.updated_at,
    hasActiveChild: row.has_active_child,
  }));
}
