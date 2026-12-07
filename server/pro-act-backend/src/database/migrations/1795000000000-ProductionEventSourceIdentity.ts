import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * P3-2 (MQTT gateway intake): the source identity of an event lives on the event itself — the delivering
 * connection, the gateway's own `event_revision` (not `current_source_revision`, the internal revision counter)
 * and the content hash of that revision — so connection-scoped lookup (I03), revision-first ordering and
 * `order_conflict` detection survive the 30-day pruning of raw rows and source objects (06 §4.6). Expand only:
 * three nullable columns, the partial index of the connection-scoped lookup, and a backfill of the connection of
 * events a source object already links (trivially idempotent). The revision and hash start empty: the first
 * gateway message of an older event applies and records them.
 */
export class ProductionEventSourceIdentity1795000000000
  implements MigrationInterface
{
  name = 'ProductionEventSourceIdentity1795000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "production_events" ADD "source_connection_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" ADD "source_event_revision" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" ADD "source_content_hash" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" ADD CONSTRAINT "CHK_production_events_source_event_revision" CHECK ("source_event_revision" >= 1)`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" ADD CONSTRAINT "FK_production_events_source_connection" FOREIGN KEY ("source_connection_id") REFERENCES "integration_connections"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_production_events_source_identity" ON "production_events" ("tenant_id", "source_connection_id", "event_id") WHERE "source_connection_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `UPDATE "production_events" e SET "source_connection_id" = so."connection_id"
         FROM "source_objects" so
        WHERE so."canonical_event_id" = e."id" AND e."source_connection_id" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_production_events_source_identity"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" DROP CONSTRAINT "FK_production_events_source_connection"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" DROP CONSTRAINT "CHK_production_events_source_event_revision"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" DROP COLUMN "source_content_hash"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" DROP COLUMN "source_event_revision"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" DROP COLUMN "source_connection_id"`,
    );
  }
}
