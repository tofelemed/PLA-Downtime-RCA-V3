import { MigrationInterface, QueryRunner } from 'typeorm';

const TABLE = 'plant_flow_routes';

/**
 * F04 / F05 (P7 7.7b, D-P7-7): a feed route's share of the downstream unit's supply (null = a required feed, today's
 * meaning) and its buffer's refill rate (a new buffered route version needs one; stored ones keep the full cover).
 */
export class FlowRouteSharesRefill1795600000000 implements MigrationInterface {
  name = 'FlowRouteSharesRefill1795600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD "feed_share" numeric(9,8), ADD "refill_rate_per_hour" numeric(24,8)`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD CONSTRAINT "CHK_plant_flow_routes_feed_share" ` +
        `CHECK ("feed_share" IS NULL OR ("feed_share" > 0 AND "feed_share" <= 1))`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD CONSTRAINT "CHK_plant_flow_routes_refill_rate" ` +
        `CHECK ("refill_rate_per_hour" IS NULL OR "refill_rate_per_hour" > 0)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" DROP CONSTRAINT "CHK_plant_flow_routes_refill_rate"`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" DROP CONSTRAINT "CHK_plant_flow_routes_feed_share"`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" DROP COLUMN "refill_rate_per_hour", DROP COLUMN "feed_share"`,
    );
  }
}
