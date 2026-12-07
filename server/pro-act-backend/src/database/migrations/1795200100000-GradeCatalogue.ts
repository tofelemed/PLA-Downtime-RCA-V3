import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

const TABLE = 'plant_products';
/** `TenantScopedEntity`'s primary key and tenant index (TypeORM's generated names). */
const PRIMARY_KEY = 'PK_578e5ca209bcd27abde4c861523';
const TENANT_INDEX = 'IDX_d575f2058312a7d9460ce80775';

const CREATE =
  `CREATE TABLE "${TABLE}" (` +
  `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
  `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
  `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, ` +
  `"product_id" uuid NOT NULL, "enabled_by" uuid, "enabled_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), ` +
  `CONSTRAINT "UQ_plant_products_product" UNIQUE ("tenant_id", "product_id"), ` +
  `CONSTRAINT "${PRIMARY_KEY}" PRIMARY KEY ("id"))`;

/**
 * Every (plant, product) a plant's rows already reference: profiles, plan slices, transition standards and
 * grade-transition events. Compared as text: older tables keep `tenant_id` as varchar.
 */
const REFERENCES =
  `SELECT "tenant_id"::text, "product_id"::text FROM "production_profiles" ` +
  `UNION SELECT "tenant_id"::text, "product_id"::text FROM "plan_product_slices" ` +
  `UNION SELECT "tenant_id"::text, "from_product_id"::text FROM "transition_standards" ` +
  `UNION SELECT "tenant_id"::text, "to_product_id"::text FROM "transition_standards" ` +
  `UNION SELECT "tenant_id"::text, "from_product_id"::text FROM "production_events" WHERE "from_product_id" IS NOT NULL ` +
  `UNION SELECT "tenant_id"::text, "to_product_id"::text FROM "production_events" WHERE "to_product_id" IS NOT NULL`;

/**
 * Valuation rates reference products through their profile, so the profiles row covers them. Only organisation
 * products (no plant) of the plant's own organisation are enabled; plant products need no row.
 */
const BACKFILL =
  `INSERT INTO "${TABLE}" ("tenant_id", "product_id", "row_version") ` +
  `SELECT DISTINCT t."id", p."id", 1 FROM (${REFERENCES}) r ("tenant_id", "product_id") ` +
  `JOIN "products" p ON p."id"::text = r."product_id" AND p."tenant_id" IS NULL ` +
  `JOIN "tenants" t ON t."id"::text = r."tenant_id" AND p."organization_id" = t."organization_id"::text`;

/**
 * P5 5.3a (F1): the organisation grade catalogue. Products gain `family` and `spec`; `plant_products` records the
 * organisation grades a plant enabled (profiles, plans, transition standards and the gateway accept only the plant's
 * own products plus these). Tenant-scoped with row-level security; the FK index serves the `product_id` look-ups the
 * unique (tenant first) does not lead with. `up` enables, per plant, every organisation grade its rows already
 * reference, so nothing in use is cut off. `down` drops the table and the two columns.
 */
export class GradeCatalogue1795200100000 implements MigrationInterface {
  name = 'GradeCatalogue1795200100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "products" ADD "family" character varying(64)`,
    );
    await queryRunner.query(`ALTER TABLE "products" ADD "spec" text`);
    await queryRunner.query(CREATE);
    await queryRunner.query(
      `CREATE INDEX "${TENANT_INDEX}" ON "${TABLE}" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_plant_products_product" ON "${TABLE}" ("product_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD CONSTRAINT "FK_plant_products_product" FOREIGN KEY ("product_id") ` +
        `REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE POLICY tenant_isolation ON "${TABLE}" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
    );
    await queryRunner.query(`ALTER TABLE "${TABLE}" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "${TABLE}" FORCE ROW LEVEL SECURITY`);
    await queryRunner.query(BACKFILL);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP POLICY tenant_isolation ON "${TABLE}"`);
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" DROP CONSTRAINT "FK_plant_products_product"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_plant_products_product"`);
    await queryRunner.query(`DROP INDEX "public"."${TENANT_INDEX}"`);
    await queryRunner.query(`DROP TABLE "${TABLE}"`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "spec"`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "family"`);
  }
}
