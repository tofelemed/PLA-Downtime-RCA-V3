import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

const TABLES = [
  'attribute_mapping_versions',
  'source_mappings',
  'source_hierarchy_mappings',
  'pi_mappings',
  'af_bindings',
] as const;

/** The five tables as the schema held them before P8 (read-only pg_dump of the dev database, 8 Dec 2026). */
const RECREATE: readonly string[] = [
  `CREATE TYPE "source_mapping_match_kind" AS ENUM ('exact_id', 'exact_path', 'pattern', 'af_binding')`,
  `CREATE TYPE "source_mapping_target_type" AS ENUM ('unit', 'asset')`,
  `CREATE TABLE "af_bindings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "tenant_id" uuid, "organization_id" character varying(36), "web_id" character varying(255), "local_id" character varying(36), "bound_type" character varying(100), "mapping_config" text, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_3253600520c1b5087dd810f612b" PRIMARY KEY ("id"))`,
  `CREATE TABLE "attribute_mapping_versions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, "connection_id" uuid, "template_name" character varying(255) NOT NULL, "version" integer NOT NULL, "field_rules" jsonb NOT NULL, "effective_from" TIMESTAMP WITH TIME ZONE NOT NULL, "effective_to" TIMESTAMP WITH TIME ZONE, "event_type" character varying(64), CONSTRAINT "PK_7f599418a14f8f02391b1fb4589" PRIMARY KEY ("id"), CONSTRAINT "UQ_attribute_mapping_versions_tenant_template_version" UNIQUE ("tenant_id", "template_name", "version"))`,
  `CREATE TABLE "pi_mappings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "tenant_id" uuid, "organization_id" character varying(36), "source_type" character varying(100), "source_id" character varying(255), "target_type" character varying(100), "target_id" character varying(36), "mapping_rules" text, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_47985c609cdcbe0c5c483b036e0" PRIMARY KEY ("id"))`,
  `CREATE TABLE "source_hierarchy_mappings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source_type" character varying(50) NOT NULL, "source_connection_id" uuid, "source_identifier" character varying(1000) NOT NULL, "source_path" character varying(1000), "target_type" character varying(50) NOT NULL, "target_id" uuid NOT NULL, "tenant_id" uuid NOT NULL, "organization_id" character varying(36), "is_pattern" boolean NOT NULL DEFAULT false, "pattern" character varying(500), "priority" integer NOT NULL DEFAULT 50, "is_active" boolean NOT NULL DEFAULT true, "description" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_2c866d3bc72058309481c3d36cf" PRIMARY KEY ("id"))`,
  `CREATE TABLE "source_mappings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, "connection_id" uuid, "source_system" character varying(50) NOT NULL DEFAULT 'PI', "match_kind" "source_mapping_match_kind" NOT NULL, "match_value" text NOT NULL, "normalized_value" text NOT NULL, "precedence" integer NOT NULL DEFAULT 0, "target_type" "source_mapping_target_type" NOT NULL, "target_id" uuid NOT NULL, "effective_from" TIMESTAMP WITH TIME ZONE, "effective_to" TIMESTAMP WITH TIME ZONE, "version" integer NOT NULL DEFAULT 1, "is_active" boolean NOT NULL DEFAULT true, "description" text, "legacy_mapping_id" uuid, CONSTRAINT "PK_416b3a7ce8cd3fbf4347ffaee2c" PRIMARY KEY ("id"))`,
  `CREATE INDEX "IDX_1463179e78a90d088ae8374743" ON "af_bindings" ("tenant_id")`,
  `CREATE INDEX "IDX_268ab8531f11ebd5d619fc33ae" ON "af_bindings" ("web_id")`,
  `CREATE INDEX "IDX_6f2183f735a5b87eaf2f557f60" ON "af_bindings" ("created_at")`,
  `CREATE INDEX "IDX_86d28b5a6cccf3bd81c0cbb327" ON "af_bindings" ("bound_type")`,
  `CREATE INDEX "IDX_90d257c2c4f58a6b01c7211c7c" ON "af_bindings" ("local_id")`,
  `CREATE INDEX "IDX_92c1f2c75417c27d0b2559d012" ON "af_bindings" ("organization_id")`,
  `CREATE INDEX "IDX_1510a82722301bb123b7211fbf" ON "attribute_mapping_versions" ("tenant_id")`,
  `CREATE INDEX "IDX_attribute_mapping_versions_tenant_template" ON "attribute_mapping_versions" ("tenant_id", "template_name")`,
  `CREATE INDEX "IDX_7fa81bd4264b9df8d18f9d26f0" ON "pi_mappings" ("tenant_id")`,
  `CREATE INDEX "IDX_a15f110084e26bf1a96caef2bd" ON "pi_mappings" ("organization_id")`,
  `CREATE INDEX "IDX_ee8876d8d96b2ec9e7356b5933" ON "pi_mappings" ("created_at")`,
  `CREATE INDEX "IDX_0adf29d9a8e4b154d18dfd2d8c" ON "source_hierarchy_mappings" ("source_type")`,
  `CREATE INDEX "IDX_5f6667abd5bde682568dc0e831" ON "source_hierarchy_mappings" ("pattern")`,
  `CREATE INDEX "IDX_78d0844a70c25eda3dabeed97a" ON "source_hierarchy_mappings" ("source_identifier")`,
  `CREATE INDEX "IDX_8915d9aba8665e9fd0e74ba600" ON "source_hierarchy_mappings" ("is_active")`,
  `CREATE INDEX "IDX_bf3eb0c0607310d1195ed28d33" ON "source_hierarchy_mappings" ("tenant_id")`,
  `CREATE INDEX "IDX_ea042a30a025ca09ee724ba571" ON "source_hierarchy_mappings" ("priority")`,
  `CREATE INDEX "IDX_fdb271a23d58c7a948ee730e40" ON "source_hierarchy_mappings" ("target_type")`,
  `CREATE INDEX "IDX_ae9a6d92f453c8773b2227e0ee" ON "source_mappings" ("tenant_id")`,
  `CREATE INDEX "IDX_source_mappings_legacy" ON "source_mappings" ("legacy_mapping_id")`,
  `CREATE INDEX "IDX_source_mappings_tenant_kind" ON "source_mappings" ("tenant_id", "match_kind")`,
  `CREATE UNIQUE INDEX "UQ_source_mappings_active_any_connection" ON "source_mappings" ("tenant_id", "source_system", "match_kind", "normalized_value") WHERE "is_active" AND "connection_id" IS NULL`,
  `CREATE UNIQUE INDEX "UQ_source_mappings_active_connection" ON "source_mappings" ("tenant_id", "source_system", "connection_id", "match_kind", "normalized_value") WHERE "is_active" AND "connection_id" IS NOT NULL`,
  `ALTER TABLE "af_bindings" ADD CONSTRAINT "FK_1463179e78a90d088ae8374743e" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id")`,
  `ALTER TABLE "pi_mappings" ADD CONSTRAINT "FK_7fa81bd4264b9df8d18f9d26f03" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id")`,
  `ALTER TABLE "source_hierarchy_mappings" ADD CONSTRAINT "FK_bf3eb0c0607310d1195ed28d338" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id")`,
];

/**
 * Deletes the attribute, source and hierarchy mappings with the PI mapping and AF binding stores (P8 8.1d): the
 * gateway names units and codes in its messages (06 §4.2), so nothing reads them. up drops the five tables and the two
 * source-mapping types. down restores the empty structure (tables, keys, indexes, foreign keys, the tenant row-level
 * security policy; grants come from the schema's default privileges); the rows (8.0 on the dev database:
 * attribute_mapping_versions 0, source_mappings 6, source_hierarchy_mappings 2, pi_mappings 0, af_bindings 0) are lost.
 */
export class DropMappingTables1795800200000 implements MigrationInterface {
  name = 'DropMappingTables1795800200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(`DROP TABLE "${table}"`);
    }
    await queryRunner.query(`DROP TYPE "source_mapping_match_kind"`);
    await queryRunner.query(`DROP TYPE "source_mapping_target_type"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const sql of RECREATE) await queryRunner.query(sql);
    for (const table of TABLES) {
      await queryRunner.query(
        `CREATE POLICY tenant_isolation ON "${table}" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY`,
      );
    }
  }
}
