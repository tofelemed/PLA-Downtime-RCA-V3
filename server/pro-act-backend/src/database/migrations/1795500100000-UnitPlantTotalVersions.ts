import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

const AUDIT =
  `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
  `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
  `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL`;

const TABLE = 'unit_plant_total_versions';

const VERSIONS =
  `CREATE TABLE "${TABLE}" (${AUDIT}, "unit_id" uuid NOT NULL, "counts_in_plant_total" boolean NOT NULL, ` +
  `"reason" text NOT NULL, "effective_from" TIMESTAMP WITH TIME ZONE NOT NULL, "effective_to" TIMESTAMP WITH TIME ZONE, ` +
  `"version" integer NOT NULL, "state" "public"."unit_plant_total_version_state" NOT NULL DEFAULT 'draft', ` +
  `"approved_by" uuid, "approved_at" TIMESTAMP WITH TIME ZONE, ` +
  `CONSTRAINT "UQ_unit_plant_total_versions_version" UNIQUE ("unit_id", "version"), ` +
  `CONSTRAINT "CHK_unit_plant_total_versions_effective" CHECK ("effective_to" IS NULL OR "effective_to" > "effective_from"), ` +
  `CONSTRAINT "CHK_unit_plant_total_versions_approved_at" CHECK ("state" <> 'approved' OR "approved_at" IS NOT NULL), ` +
  `CONSTRAINT "EX_unit_plant_total_versions_approved_no_overlap" EXCLUDE USING gist ("unit_id" WITH =, ` +
  `tstzrange("effective_from", "effective_to", '[)') WITH &&) WHERE ("state" = 'approved'), ` +
  `CONSTRAINT "PK_0dcbcc7f2cebbebfdb696389f61" PRIMARY KEY ("id"))`;

const INDEXES: ReadonlyArray<[name: string, definition: string]> = [
  ['IDX_db407d9ac9249f905f3b2196e3', `"${TABLE}" ("tenant_id")`],
  [
    'IDX_unit_plant_total_versions_tenant_unit',
    `"${TABLE}" ("tenant_id", "unit_id", "effective_from")`,
  ],
  [
    'IDX_approval_inbox_unit_plant_total_versions',
    `"${TABLE}" (tenant_id, created_at, id) WHERE state = 'draft'`,
  ],
];

const FK = 'FK_unit_plant_total_versions_unit';

/** Every unit starts with one approved version, in force since 1970, carrying its current flag. */
const BACKFILL = `INSERT INTO "${TABLE}" ("tenant_id", "unit_id", "counts_in_plant_total", "reason", "effective_from",
    "version", "state", "approved_at", "row_version")
  SELECT u."tenant_id", u."id", u."counts_in_plant_total", 'Setting before effective-dated changes',
         '1970-01-01T00:00:00Z', 1, 'approved', now(), 1
    FROM "units" u`;

/**
 * P5 review I7 (owner rule: two-person approval, SuperAdmin self-approves): "counts in plant total" becomes an
 * effective-dated, versioned setting per unit, so a change never rewrites the totals of a closed month. Each unit
 * gets one approved version from 1970 with its current flag; `units.counts_in_plant_total` stays as the cache of
 * the version in force now. The backfill runs before row-level security is forced.
 */
export class UnitPlantTotalVersions1795500100000 implements MigrationInterface {
  name = 'UnitPlantTotalVersions1795500100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."unit_plant_total_version_state" AS ENUM('draft', 'approved', 'retired')`,
    );
    await queryRunner.query(VERSIONS);
    for (const [name, definition] of INDEXES) {
      await queryRunner.query(`CREATE INDEX "${name}" ON ${definition}`);
    }
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD CONSTRAINT "${FK}" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(BACKFILL);
    await queryRunner.query(
      `CREATE POLICY tenant_isolation ON "${TABLE}" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
    );
    await queryRunner.query(`ALTER TABLE "${TABLE}" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "${TABLE}" FORCE ROW LEVEL SECURITY`);
  }

  /** The cache column keeps the flag in force; only the history goes. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP POLICY tenant_isolation ON "${TABLE}"`);
    await queryRunner.query(`ALTER TABLE "${TABLE}" DROP CONSTRAINT "${FK}"`);
    for (const [name] of [...INDEXES].reverse()) {
      await queryRunner.query(`DROP INDEX "public"."${name}"`);
    }
    await queryRunner.query(`DROP TABLE "${TABLE}"`);
    await queryRunner.query(
      `DROP TYPE "public"."unit_plant_total_version_state"`,
    );
  }
}
