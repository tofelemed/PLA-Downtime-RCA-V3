import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

const TABLE = 'mqtt_code_aliases';
/** `TenantScopedEntity`'s tenant index (TypeORM's generated name), as MqttCodeAliases1795000300000 created it. */
const TENANT_INDEX = 'IDX_c733a59f7f6aa7e02b9b33ba61';

/** `mqtt_code_aliases` as MqttCodeAliases1795000300000 created it. */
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
 * MQTT simplification T3 (owner decision 12 Dec 2026): OT sends the plant's own codes, so the per-connection code
 * aliases go. Drops `mqtt_code_aliases` (its rows are lost); `down` recreates the empty table exactly as
 * MqttCodeAliases1795000300000 did, with its indexes, foreign key and row-level security.
 */
export class DropMqttCodeAliases1795940000000 implements MigrationInterface {
  name = 'DropMqttCodeAliases1795940000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "${TABLE}"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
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
}
