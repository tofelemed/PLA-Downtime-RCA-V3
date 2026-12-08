/**
 * DEMO DATA ONLY (6.3a c6, 6.6 c4): a demo plant is inserted by SQL, not through plant creation, so it gets no
 * draft plant rules, and reads no longer seed one (owner N4): every rule read would answer 422
 * POLICY_NOT_APPROVED. Each demo seeder therefore puts one approved plant-wide template version of every kind
 * a new plant gets a draft of in force (the seven plant rules incl. work reminders, loss accounting and source
 * priority), from 2000-01-01 so the showcase history resolves. A kind with an approved plant-wide version is
 * kept; a pending draft stays pending (the approved version takes the next number). Real plants never use this.
 */
import type { Client } from 'pg';
import { plantPolicyTemplates } from '../../src/policies/plant-policy-seeds';

/**
 * The demo plants book their output from people's production reports (showcase v1 shift reports and the e2e
 * worlds' output events, all `source_kind = 'manual'`), not from an MQTT feed: the template's
 * `primarySource: 'mqtt'` would leave every demo period `actuals_missing`. `pi_output_ef` reads PI-delivered
 * output only (5.10, I04) and PI is gone (8.1a), so the demo source priority is the explicit manual override (3.9, I06).
 */
function demoBodyOf(kind: string, body: object): object {
  return kind === 'source_authority'
    ? { ...body, primarySource: 'manual' }
    : body;
}

export const DEMO_PLANT_RULES_NOTE =
  'Demo: approved template version so the demo plant runs (demo seeder, never a real plant)';

const ENSURE_APPROVED = `
  INSERT INTO "accounting_policies" ("tenant_id", "row_version", "policy_kind", "unit_id", "scope_key",
         "version", "body", "effective_from", "approved_at", "notes")
  SELECT $1, 1, $2::accounting_policy_kind, NULL, 'tenant',
         (SELECT coalesce(max("version"), 0) + 1 FROM "accounting_policies"
           WHERE "tenant_id" = $1 AND "policy_kind" = $2::accounting_policy_kind AND "scope_key" = 'tenant'),
         $3::jsonb, '2000-01-01T00:00:00Z', now(), $4
   WHERE NOT EXISTS (SELECT 1 FROM "accounting_policies"
                      WHERE "tenant_id" = $1 AND "policy_kind" = $2::accounting_policy_kind
                        AND "unit_id" IS NULL AND "approved_at" IS NOT NULL)`;

/** Ensures the approved demo rules of one plant; returns the kinds it inserted. */
export async function ensureDemoPlantRules(
  client: Pick<Client, 'query'>,
  tenantId: string,
): Promise<string[]> {
  const created: string[] = [];
  for (const { kind, body } of plantPolicyTemplates()) {
    const result = await client.query(ENSURE_APPROVED, [
      tenantId,
      kind,
      JSON.stringify(demoBodyOf(kind, body)),
      DEMO_PLANT_RULES_NOTE,
    ]);
    if ((result.rowCount ?? 0) > 0) created.push(kind);
  }
  return created;
}
