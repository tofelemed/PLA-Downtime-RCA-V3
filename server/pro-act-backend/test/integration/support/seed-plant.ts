import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { approvedPlantRules } from './plant-rules';

/**
 * Inserts an organisation and a plant (tenant) with the given id: every v1 `tenant_id` references
 * `tenants` since DB-05, so a spec that writes rows for a made-up tenant id seeds it first. The plant runs
 * on UTC: a plant without a zone has no plant clock (`PLANT_TIMEZONE_MISSING`, Task 1.4, A17b). Its plant rules are
 * approved template versions (`approvedPlantRules`; reads never seed a rule, Task 6.3a) unless `plantRules: false`.
 */
export async function seedPlant(
  dataSource: DataSource,
  tenantId: string,
  options: { plantRules?: boolean } = {},
): Promise<void> {
  const organizationId = randomUUID();
  await dataSource.query(
    `INSERT INTO organizations (id, code, name, is_active) VALUES ($1, $2, 'Org', true)`,
    [organizationId, `ORG-${organizationId.slice(0, 8)}`],
  );
  await dataSource.query(
    `INSERT INTO tenants (id, code, name, organization_id, is_active, timezone, week_start, weekend_days)
     VALUES ($1, $2, $2, $3, true, 'UTC', 'monday', '{6,7}')`,
    [tenantId, `TEN-${tenantId.slice(0, 8)}`, organizationId],
  );
  if (options.plantRules !== false) {
    await approvedPlantRules(dataSource.manager, {
      tenantId,
      approvedBy: null,
    });
  }
}
