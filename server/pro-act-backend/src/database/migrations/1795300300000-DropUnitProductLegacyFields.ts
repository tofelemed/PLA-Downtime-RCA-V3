import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Each profile with the legacy values of its unit and product, as the `ProfilesAndRates` seed
 * (`1792275200000-ProfilesAndRates.ts:218-225`) read them: the quantity unit is the product's, else the unit's.
 */
const PROFILE_LEGACY = `
  SELECT p."id" AS "profile_id", u."code" AS "unit_code", pr."code" AS "product_code",
         NULLIF(btrim(p."quantity_uom"), '') AS "quantity_uom", p."legacy_values",
         COALESCE(NULLIF(btrim(pr."uom"), ''), NULLIF(btrim(u."unit_of_measure"), '')) AS "legacy_uom",
         NULLIF(btrim(u."unit_of_measure"), '') AS "unit_uom",
         u."capacity", u."ideal_cycle_time", pr."standard_rate"
    FROM "production_profiles" p
    JOIN "units" u ON u."id" = p."unit_id"
    JOIN "products" pr ON pr."id" = p."product_id"`;

/** A legacy value the profile already holds differently: the migration refuses instead of choosing one. */
const CONFLICTS = `
  SELECT "unit_code", "product_code", "quantity_uom", "legacy_uom", "legacy_values"::text AS "held",
         "capacity"::text AS "capacity", "ideal_cycle_time"::text AS "ideal_cycle_time",
         "standard_rate"::text AS "standard_rate"
    FROM (${PROFILE_LEGACY}) l
   WHERE ("quantity_uom" IS NOT NULL AND "legacy_uom" IS NOT NULL AND "quantity_uom" <> "legacy_uom")
      OR ("legacy_values" IS NOT NULL AND (
            ("capacity" IS NOT NULL AND ("legacy_values"->>'capacity')::numeric IS DISTINCT FROM "capacity")
         OR ("ideal_cycle_time" IS NOT NULL
             AND ("legacy_values"->>'idealCycleTime')::numeric IS DISTINCT FROM "ideal_cycle_time")
         OR ("standard_rate" IS NOT NULL
             AND ("legacy_values"->>'standardRate')::numeric IS DISTINCT FROM "standard_rate")))
   ORDER BY "unit_code", "product_code"`;

/** Fills an unset profile quantity unit with the legacy one. */
const COPY_UOM = `
  UPDATE "production_profiles" t SET "quantity_uom" = l."legacy_uom"
    FROM (${PROFILE_LEGACY}) l
   WHERE t."id" = l."profile_id" AND l."quantity_uom" IS NULL AND l."legacy_uom" IS NOT NULL`;

/** Records capacity, cycle time and standard rate on a profile without legacy values, in the seed's shape. */
const COPY_LEGACY_VALUES = `
  UPDATE "production_profiles" t SET "legacy_values" = jsonb_build_object(
           'capacity', l."capacity"::text, 'capacityUom', l."unit_uom",
           'idealCycleTime', l."ideal_cycle_time"::text, 'standardRate', l."standard_rate"::text,
           'standardRateStatus', 'unconfirmed_legacy_cost')
    FROM (${PROFILE_LEGACY}) l
   WHERE t."id" = l."profile_id" AND l."legacy_values" IS NULL
     AND (l."capacity" IS NOT NULL OR l."ideal_cycle_time" IS NOT NULL OR l."standard_rate" IS NOT NULL)`;

/** The single value the profiles of one unit / product agree on (several or none: null). */
const singleValue = (expr: string, key: string, column: string): string =>
  `(SELECT CASE WHEN count(DISTINCT ${expr}) = 1 THEN min(${expr}) END ` +
  `FROM "production_profiles" p WHERE p."${key}" = t."id" AND ${expr} IS NOT NULL) AS "${column}"`;

const RESTORE_UNITS = `
  UPDATE "units" t SET "unit_of_measure" = s."unit_of_measure", "capacity" = s."capacity",
         "ideal_cycle_time" = s."ideal_cycle_time"
    FROM (SELECT t."id",
                 ${singleValue(`NULLIF(btrim(p."quantity_uom"), '')`, 'unit_id', 'unit_of_measure')},
                 ${singleValue(`(p."legacy_values"->>'capacity')::numeric`, 'unit_id', 'capacity')},
                 ${singleValue(`(p."legacy_values"->>'idealCycleTime')::numeric`, 'unit_id', 'ideal_cycle_time')}
            FROM "units" t) s
   WHERE s."id" = t."id"`;

const RESTORE_PRODUCTS = `
  UPDATE "products" t SET "uom" = s."uom", "standard_rate" = s."standard_rate"
    FROM (SELECT t."id",
                 ${singleValue(`NULLIF(btrim(p."quantity_uom"), '')`, 'product_id', 'uom')},
                 ${singleValue(`(p."legacy_values"->>'standardRate')::numeric`, 'product_id', 'standard_rate')}
            FROM "products" t) s
   WHERE s."id" = t."id"`;

interface Conflict {
  unit_code: string;
  product_code: string;
  quantity_uom: string | null;
  legacy_uom: string | null;
  held: string | null;
  capacity: string | null;
  ideal_cycle_time: string | null;
  standard_rate: string | null;
}

/** The refusal message: every conflicting profile, with both values, so the plant can resolve them first. */
function legacyConflictMessage(conflicts: readonly Conflict[]): string {
  const lines = conflicts.map(
    (c) =>
      `unit ${c.unit_code} / product ${c.product_code}: profile quantity unit ${c.quantity_uom ?? 'not set'} ` +
      `vs legacy ${c.legacy_uom ?? 'not set'}; profile legacy values ${c.held ?? 'none'} vs unit capacity ` +
      `${c.capacity ?? '-'}, ideal cycle time ${c.ideal_cycle_time ?? '-'}, product standard rate ${c.standard_rate ?? '-'}`,
  );
  return (
    'DropUnitProductLegacyFields refused: the unit / product legacy fields disagree with what their production ' +
    `profiles hold (${conflicts.length}). Correct the profile or clear the legacy field, then migrate again.\n` +
    lines.join('\n')
  );
}

/**
 * P6 Task 6.4c (C07, K7): the unit of measure and the rates have one owner, the production profile. `up` first
 * makes every profile hold its unit's and product's legacy values: an unset `quantity_uom` gets the product's
 * unit of measure, else the unit's (the `ProfilesAndRates` rule), and a profile without `legacy_values` gets the
 * unit's capacity and cycle time and the product's standard rate as review values. A profile that already holds
 * a different value stops the migration with every conflict listed; nothing is chosen silently. Units and
 * products without a profile have no owner to hold their values: those values are dropped (no reader is left).
 * Then `units.capacity`, `units.ideal_cycle_time`, `units.unit_of_measure`, `products.uom` and
 * `products.standard_rate` are dropped. `down` re-adds them with the Baseline types
 * (`1791411016572-Baseline.ts:19,109`) and fills each from the value all profiles of the unit / product agree on.
 */
export class DropUnitProductLegacyFields1795300300000
  implements MigrationInterface
{
  name = 'DropUnitProductLegacyFields1795300300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const conflicts = (await queryRunner.query(CONFLICTS)) as Conflict[];
    if (conflicts.length > 0) {
      throw new Error(legacyConflictMessage(conflicts));
    }
    await queryRunner.query(COPY_UOM);
    await queryRunner.query(COPY_LEGACY_VALUES);
    await queryRunner.query(
      `ALTER TABLE "units" DROP COLUMN "capacity", DROP COLUMN "unit_of_measure", DROP COLUMN "ideal_cycle_time"`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" DROP COLUMN "uom", DROP COLUMN "standard_rate"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "units" ADD "capacity" numeric(15,4), ADD "unit_of_measure" character varying(50), ` +
        `ADD "ideal_cycle_time" numeric(10,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" ADD "uom" character varying(50), ADD "standard_rate" numeric(15,4)`,
    );
    await queryRunner.query(RESTORE_UNITS);
    await queryRunner.query(RESTORE_PRODUCTS);
  }
}
