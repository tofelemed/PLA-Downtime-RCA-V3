import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Shared rate-limit buckets (multi-process API, security review 8 Dec 2026): the hits of the sign-in routes
 * (`@SharedRateLimit()`) count here, so every API process enforces one limit together. Not tenant data (the
 * key is a hash of route and user or IP), so no row-level security; the hourly cleanup reads `expires_at`.
 */
export class ThrottleBuckets1795910000000 implements MigrationInterface {
  name = 'ThrottleBuckets1795910000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "throttle_buckets" ("key" character varying(128) NOT NULL, "hits" integer NOT NULL, ` +
        `"expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "blocked_until" TIMESTAMP WITH TIME ZONE, ` +
        `CONSTRAINT "PK_36e08342fdd33ed74c58e52153d" PRIMARY KEY ("key"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_throttle_buckets_expires_at" ON "throttle_buckets" ("expires_at")`,
    );
    await queryRunner.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "throttle_buckets" TO proact_rls_user`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_throttle_buckets_expires_at"`);
    await queryRunner.query(`DROP TABLE "throttle_buckets"`);
  }
}
