import { MigrationInterface, QueryRunner } from 'typeorm';

const OPEN_RAW_RECEIVED =
  `CREATE INDEX "IDX_ingestion_exceptions_open_raw_received" ON "ingestion_exceptions" ("raw_received_at") ` +
  `WHERE "state" = 'open'`;

const ALERTS_OPEN_RAISED =
  `CREATE INDEX "IDX_gateway_feed_alerts_open_raised" ON "gateway_feed_alerts" ` +
  `("tenant_id", "connection_id", "raised_at", "id") WHERE "cleared_at" IS NULL`;

const ALERTS_OPEN =
  `CREATE INDEX "IDX_gateway_feed_alerts_open" ON "gateway_feed_alerts" ("tenant_id", "connection_id") ` +
  `WHERE "cleared_at" IS NULL`;

/**
 * P3 phase fix wave (3.11): (1) retention marks the open quarantine rows of an expired raw message irrecoverable
 * (`raw_received_at < cutoff AND state = 'open'`): a partial index over the open rows serves it; (2) gateway health
 * pages the open feed alerts of a connection newest raised first (keyset on `raised_at, id`): the open-alert index
 * gains those columns, replacing `IDX_gateway_feed_alerts_open`, whose columns it starts with.
 */
export class OpenQuarantineAndAlertIndexes1795000900000
  implements MigrationInterface
{
  name = 'OpenQuarantineAndAlertIndexes1795000900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(OPEN_RAW_RECEIVED);
    await queryRunner.query(ALERTS_OPEN_RAISED);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_gateway_feed_alerts_open"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(ALERTS_OPEN);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_gateway_feed_alerts_open_raised"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_ingestion_exceptions_open_raw_received"`,
    );
  }
}
