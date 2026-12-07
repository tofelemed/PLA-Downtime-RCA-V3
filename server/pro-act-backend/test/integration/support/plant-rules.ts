import { EntityManager } from 'typeorm';
import { VALUATION_POLICY_V4_BODY } from '../../../src/domain/valuation/valuation-policy';
import { PolicyKind } from '../../../src/periods/entities/accounting-policy.entity';
import { plantPolicyTemplates } from '../../../src/policies/plant-policy-seeds';

export const PLANT_RULES_NOTE = 'Integration world: approved template version';
const VALUATION_DRAFT_NOTE =
  'Integration world: valuation draft (not approved)';

/**
 * One approved tenant-wide template version of every plant rule (the kinds a new plant gets a draft of) that has no
 * tenant-wide row yet, effective from 2000-01-01, approved by `approvedBy` (Task 6.3a). Reads no longer seed a rule
 * (owner N4), so a world whose specs read or calculate with plant rules starts with these in force. The templates
 * equal the former built-in defaults, so the figures stay. The world also gets the unapproved valuation draft a new
 * plant gets (6.3b; reads no longer seed it), at the former first-use row's effective date, so valuation still values
 * nothing (`policy_unapproved`) until a spec approves it.
 */
export async function approvedPlantRules(
  manager: EntityManager,
  input: {
    tenantId: string;
    approvedBy: string | null;
    except?: readonly PolicyKind[];
  },
): Promise<void> {
  const except = input.except ?? [];
  for (const { kind, body } of plantPolicyTemplates()) {
    if (except.includes(kind)) continue;
    await manager.query(
      `INSERT INTO "accounting_policies" ("tenant_id", "row_version", "policy_kind", "unit_id", "scope_key",
              "version", "body", "effective_from", "approved_at", "approved_by", "notes", "created_by", "updated_by")
       SELECT $1, 1, $2::accounting_policy_kind, NULL, 'tenant', 1, $3::jsonb, '2000-01-01T00:00:00Z', now(), $4, $5, $4, $4
        WHERE NOT EXISTS (SELECT 1 FROM "accounting_policies"
                           WHERE "tenant_id" = $1 AND "policy_kind" = $2::accounting_policy_kind AND "unit_id" IS NULL)`,
      [
        input.tenantId,
        kind,
        JSON.stringify(body),
        input.approvedBy,
        PLANT_RULES_NOTE,
      ],
    );
  }
  if (!except.includes('valuation_basis'))
    await valuationDraft(manager, input.tenantId);
}

/** Version 1 of the plant's valuation policy, unapproved, with P2's version 4 body, unless it has one (6.3b). */
async function valuationDraft(
  manager: EntityManager,
  tenantId: string,
): Promise<void> {
  await manager.query(
    `INSERT INTO "accounting_policies" ("tenant_id", "row_version", "policy_kind", "unit_id", "scope_key",
            "version", "body", "effective_from", "approved_at", "notes")
     SELECT $1, 1, 'valuation_basis', NULL, 'tenant', 1, $2::jsonb, '1970-01-01T00:00:00Z', NULL, $3
      WHERE NOT EXISTS (SELECT 1 FROM "accounting_policies"
                         WHERE "tenant_id" = $1 AND "policy_kind" = 'valuation_basis')`,
    [tenantId, JSON.stringify(VALUATION_POLICY_V4_BODY), VALUATION_DRAFT_NOTE],
  );
}
