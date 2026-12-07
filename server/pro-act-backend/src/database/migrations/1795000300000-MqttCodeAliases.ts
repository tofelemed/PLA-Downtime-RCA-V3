import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

const TABLE = 'mqtt_code_aliases';
/** `TenantScopedEntity`'s tenant index (TypeORM's generated name). */
const TENANT_INDEX = 'IDX_c733a59f7f6aa7e02b9b33ba61';

const CREATE =
  `CREATE TABLE "${TABLE}" (` +
  `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
  `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
  `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, ` +
  `"connection_id" uuid NOT NULL, "field" character varying(16) NOT NULL, ` +
  `"source_code" character varying(64) NOT NULL, "target_code" character varying(64) NOT NULL, ` +
  `CONSTRAINT "CHK_mqtt_code_aliases_field" CHECK ("field" IN ('unit', 'equipment', 'reason', 'shift', 'product')), ` +
  `CONSTRAINT "PK_aceb8e317cd7264a4b6914a1e89" PRIMARY KEY ("id"))`;

/**
 * P3 3.4 (06 §4.2): `mqtt_code_aliases`, one alias table per MQTT connection — the plant's unit, equipment, reason,
 * shift or product code for a code the gateway sends. Tenant-scoped with row-level security; deleted with its
 * connection. The unique expression index `(tenant_id, connection_id, field, lower(source_code))` allows one alias
 * per field and source code ignoring case and serves the per-connection reads (one per message). Expand only.
 */
export class MqttCodeAliases1795000300000 implements MigrationInterface {
  name = 'MqttCodeAliases1795000300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(CREATE);
    await queryRunner.query(
      `CREATE INDEX "${TENANT_INDEX}" ON "${TABLE}" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_mqtt_code_aliases_source" ON "${TABLE}" ` +
        `("tenant_id", "connection_id", "field", lower("source_code"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD CONSTRAINT "FK_mqtt_code_aliases_connection" FOREIGN KEY ("connection_id") ` +
        `REFERENCES "integration_connections"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE POLICY tenant_isolation ON "${TABLE}" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
    );
    await queryRunner.query(`ALTER TABLE "${TABLE}" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "${TABLE}" FORCE ROW LEVEL SECURITY`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP POLICY tenant_isolation ON "${TABLE}"`);
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" DROP CONSTRAINT "FK_mqtt_code_aliases_connection"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_mqtt_code_aliases_source"`,
    );
    await queryRunner.query(`DROP INDEX "public"."${TENANT_INDEX}"`);
    await queryRunner.query(`DROP TABLE "${TABLE}"`);
  }
}
