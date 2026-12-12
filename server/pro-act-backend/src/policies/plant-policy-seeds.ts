import { EntityManager } from 'typeorm';
import { VALUATION_POLICY_V4_BODY } from '../domain/valuation/valuation-policy';
import { PolicyKind } from '../periods/entities/accounting-policy.entity';
import {
  LOSS_ACCOUNTING_DEFAULT,
  newPolicyBody,
} from '../periods/loss-accounting-policy';
import { PLANT_POLICY_KINDS, plantPolicy } from './plant-policy-kinds';

export const PLANT_POLICY_SEED_NOTE =
  'Template default for a new plant; a second person signs it off before it applies.';

/** The plant rules and module policies of `plantPolicyTemplates`; the valuation draft is added at creation only. */
export type SeededPolicyKind = Exclude<PolicyKind, 'valuation_basis'>;

export interface PlantPolicySeedInput {
  tenantId: string;
  /** the plant's creator (a user id), or null for a script or a self-registration */
  createdBy: string | null;
  at: Date;
}

/**
 * The template body of every seeded kind: the registry's for the plant rules, the module defaults for the others. No
 * source priority draft since the MQTT simplification (12 Dec 2026): its page is gone and, without an approved
 * version, period calculation applies `SOURCE_AUTHORITY_DEFAULT` (`AccountingPoliciesService.resolve`).
 */
export function plantPolicyTemplates(): Array<{
  kind: SeededPolicyKind;
  body: object;
}> {
  return [
    ...PLANT_POLICY_KINDS.map((kind) => ({
      kind,
      body: plantPolicy(kind).template(),
    })),
    { kind: 'loss_accounting', body: newPolicyBody(LOSS_ACCOUNTING_DEFAULT) },
  ];
}

/**
 * Drafts version 1 of every plant rule of a new plant (C04, C05, owner N4) and of its valuation policy (P2's
 * version 4 body: USD only, economic view; 6.3b): the template body, plant-wide, effective from the creation
 * instant, not approved. Nothing applies until a person signs each draft off; until then every reader of a rule
 * answers 422 POLICY_NOT_APPROVED and valuation values nothing (`policy_unapproved`). One statement, inside the
 * caller's transaction; a scope that already has a version 1 keeps it.
 */
export async function seedPlantPolicyDrafts(
  manager: EntityManager,
  input: PlantPolicySeedInput,
): Promise<void> {
  const templates: Array<{ kind: PolicyKind; body: object }> = [
    ...plantPolicyTemplates(),
    { kind: 'valuation_basis', body: { ...VALUATION_POLICY_V4_BODY } },
  ];
  const rows = templates.map(
    (_, i) =>
      `($1, 1, $${i * 2 + 5}::accounting_policy_kind, NULL, 'tenant', 1, $${i * 2 + 6}::jsonb, $2, NULL, $3, $4, $4)`,
  );
  const params: unknown[] = [
    input.tenantId,
    input.at,
    PLANT_POLICY_SEED_NOTE,
    input.createdBy,
    ...templates.flatMap((t) => [t.kind, JSON.stringify(t.body)]),
  ];
  await manager.query(
    `INSERT INTO "accounting_policies" ("tenant_id", "row_version", "policy_kind", "unit_id", "scope_key",
            "version", "body", "effective_from", "approved_at", "notes", "created_by", "updated_by")
     VALUES ${rows.join(', ')}
     ON CONFLICT DO NOTHING`,
    params,
  );
}
