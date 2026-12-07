import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * P4 review #4: the event re-derive (`src/periods/event-day-rederive.ts`) selects a unit's events by
 * `production_date` for every event, not only declared ones. The declared partial index
 * `IDX_production_events_declared_day` cannot serve it, so a non-partial `(tenant_id, unit_id, production_date)`
 * index is added. `down` drops it.
 */
export class ProductionEventsUnitDayIndex1795450100000
  implements MigrationInterface
{
  name = 'ProductionEventsUnitDayIndex1795450100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "IDX_production_events_tenant_unit_day" ON "production_events" ("tenant_id", "unit_id", "production_date")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_production_events_tenant_unit_day"`,
    );
  }
}
