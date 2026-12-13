import { MigrationInterface, QueryRunner } from 'typeorm';

const NAME = 'FirstPolicyVersionsFromPlantStart1795920000000';
const ACTION = 'policy.first_version_start';
const EPOCH = `to_timestamp(0)`;

/**
 * Owner rule of 11 Dec 2026, for plants that already have approved rules: the first approved version of each plant rule
 * applies from the plant's beginning (the epoch the seeds use), as `policyStart` now does at approval. Moved is the
 * earliest approved version of a tenant and kind, the plant-wide one; a unit's own earliest only while the plant has no
 * approved version of the kind. Only the time before it, which had no version, is filled, so no instant that resolved
 * to a version resolves to another one. Left alone: a version whose start a person typed (`requested_effective_from`)
 * and `valuation_basis`, whose start its author always states. Each move keeps the former start in an append-only
 * history entry of the service 'migration'; `down` restores it from there. Literal and unqualified for the db/ export.
 */
export class FirstPolicyVersionsFromPlantStart1795920000000
  implements MigrationInterface
{
  name = NAME;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `WITH "first" AS (
         SELECT DISTINCT ON (p."tenant_id", p."policy_kind", p."scope_key") p."id"
           FROM "accounting_policies" p
          WHERE p."approved_at" IS NOT NULL AND p."policy_kind"::text <> 'valuation_basis'
            AND (p."unit_id" IS NULL OR NOT EXISTS (
                  SELECT 1 FROM "accounting_policies" w
                   WHERE w."tenant_id" = p."tenant_id" AND w."policy_kind" = p."policy_kind"
                     AND w."unit_id" IS NULL AND w."approved_at" IS NOT NULL))
          ORDER BY p."tenant_id", p."policy_kind", p."scope_key", p."effective_from", p."version" DESC
       ), "target" AS (
         SELECT p."id", p."tenant_id", p."version", p."effective_from"
           FROM "accounting_policies" p JOIN "first" f ON f."id" = p."id"
          WHERE p."effective_from" > ${EPOCH} AND p."requested_effective_from" IS NULL
       ), "moved" AS (
         UPDATE "accounting_policies" p SET "effective_from" = ${EPOCH}
           FROM "target" t WHERE p."id" = t."id"
         RETURNING t."id", t."tenant_id", t."version", t."effective_from" AS "former"
       )
       INSERT INTO "audit_log" ("tenant_id", "actor_id", "service", "action", "entity_type", "entity_id",
              "revision", "reason", "detail")
       SELECT m."tenant_id", NULL, 'migration', '${ACTION}', 'accounting_policy', m."id", m."version",
              'The first approved version of a rule applies from the beginning of the plant',
              jsonb_build_object('migration', '${NAME}'::text, 'formerEffectiveFrom', m."former")
         FROM "moved" m`,
    );
  }

  /**
   * The former start of every version this migration moved; a version approved later keeps its own start. A moved
   * version that has since ended at or before its former start (a later version backdated before it) keeps the
   * beginning: its former interval is empty, which CHK_accounting_policies_effective refuses.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "accounting_policies" p SET "effective_from" = h."former"
         FROM (SELECT DISTINCT ON (a."entity_id") a."entity_id",
                      (a."detail" ->> 'formerEffectiveFrom')::timestamptz AS "former"
                 FROM "audit_log" a
                WHERE a."entity_type" = 'accounting_policy' AND a."action" = '${ACTION}'
                  AND a."detail" ->> 'migration' = '${NAME}'
                ORDER BY a."entity_id", a."at" DESC) h
        WHERE p."id" = h."entity_id" AND p."effective_from" = ${EPOCH}
          AND (p."effective_to" IS NULL OR p."effective_to" > h."former")`,
    );
  }
}
