import { MigrationInterface, QueryRunner } from 'typeorm';

/** The quarantine codes before P3 3.4 (`MqttSubscribeJobsAndDecodeErrorCodes`), in enum order. */
const CODES_BEFORE = [
  'unknown_template',
  'unknown_code',
  'unknown_unit',
  'mapping_ambiguous',
  'mapping_invalid_target',
  'schema_invalid',
  'unit_conflict',
  'duration_conflict',
  'order_conflict',
  'no_handler',
  'processing_failed',
  'unknown_signal',
  'topic_shape',
  'not_json',
  'too_large',
  'unsupported_version',
  'identity_mismatch',
  'future_timestamp',
  'stale_timestamp',
  'topic_not_allowed',
  'unmapped_value',
];

/** The gateway's code mapping (06 §4.2): rows linked to an applied event whose code or split the plant must fix. */
const GATEWAY_CODES = [
  'unknown_equipment',
  'unknown_product',
  'reason_split_invalid',
  'uom_mismatch',
];

const listOf = (codes: readonly string[]): string =>
  codes.map((code) => `'${code}'`).join(', ');

/**
 * P3 3.4: the quarantine enum gains the four codes of the gateway's code mapping. Rebuilt as its precedent
 * `MqttSubscribeJobsAndDecodeErrorCodes` (not `ADD VALUE`), so `down` works: it deletes the rows parked with the new
 * codes (the raw rows are kept and a replay re-parks them), then rebuilds the enum without them.
 */
export class GatewayIngestionErrorCodes1795000200000
  implements MigrationInterface
{
  name = 'GatewayIngestionErrorCodes1795000200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.rebuildErrorCodes(
      queryRunner,
      listOf([...CODES_BEFORE, ...GATEWAY_CODES]),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "ingestion_exceptions" WHERE "error_code"::text = ANY($1)`,
      [GATEWAY_CODES],
    );
    await this.rebuildErrorCodes(queryRunner, listOf(CODES_BEFORE));
  }

  private async rebuildErrorCodes(
    queryRunner: QueryRunner,
    values: string,
  ): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."UQ_ingestion_exceptions_open_object_code"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."ingestion_error_code" RENAME TO "ingestion_error_code_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ingestion_error_code" AS ENUM(${values})`,
    );
    await queryRunner.query(
      `ALTER TABLE "ingestion_exceptions" ALTER COLUMN "error_code" TYPE "public"."ingestion_error_code" ` +
        `USING "error_code"::"text"::"public"."ingestion_error_code"`,
    );
    await queryRunner.query(`DROP TYPE "public"."ingestion_error_code_old"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_ingestion_exceptions_open_object_code" ON "ingestion_exceptions" ` +
        `("tenant_id", "connection_id", "source_object_id", "error_code") WHERE "state" = 'open'`,
    );
  }
}
