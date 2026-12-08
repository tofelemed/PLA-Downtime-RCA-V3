import { randomUUID } from 'crypto';
import { EntityManager } from 'typeorm';
import { PolicyKind } from '../../../src/periods/entities/accounting-policy.entity';
import { HDPE_SHIFTS_06 } from '../../fixtures/time/hdpe-clock';
import { approvedPlantRules } from './plant-rules';

export interface HdpePlant {
  tenantId: string;
  siteId: string;
  /** unit `HDPE Extruder 1` */
  extruder1Id: string;
}

/**
 * An HDPE-TRAIN-shaped plant seeded with SQL (Task 1.7): Asia/Tehran, Persian months, Saturday weeks,
 * Thursday–Friday weekend, a default site whose published site calendar (2 × 12 h, HDPE_SHIFTS_06) starts
 * the production day at 06:00 from 1 Jan 2026, and the unit `HDPE Extruder 1`. No shift instances or periods.
 * `publishCalendar: false` leaves the site without a published calendar (no production day can be named).
 * The plant rules are the approved template versions (`approvedPlantRules`): reads and reminders need a rule in force
 * since Task 6.3a (owner N4), and the SQL tenant gets no drafts at creation. `exceptRules` leaves those kinds without
 * an approved version (a spec that approves its own, or needs none).
 */
export async function seedHdpePlant(
  manager: EntityManager,
  organizationId: string,
  options: {
    publishCalendar?: boolean;
    exceptRules?: readonly PolicyKind[];
  } = {},
): Promise<HdpePlant> {
  const tenantId = randomUUID();
  const extruder1Id = randomUUID();
  const code = `HDPE-${tenantId.slice(0, 8)}`;
  await manager.query(
    `INSERT INTO tenants (id, code, name, organization_id, is_active, timezone, calendar_system, week_start, weekend_days)
     VALUES ($1, $2, $2, $3, true, 'Asia/Tehran', 'persian', 'saturday', '{4,5}')`,
    [tenantId, code, organizationId],
  );
  const [site] = await manager.query<Array<{ id: string }>>(
    `INSERT INTO sites (tenant_id, name, is_default, row_version)
     VALUES ($1, 'HDPE', true, 1) RETURNING id`,
    [tenantId],
  );
  if (options.publishCalendar !== false) {
    await manager.query(
      `INSERT INTO calendar_versions (tenant_id, row_version, site_id, unit_id, version, state,
         operational_day_start, shift_templates, effective_from, published_at)
       VALUES ($1, 1, $2, NULL, 1, 'published', '06:00', $3::jsonb, '2026-01-01', now())`,
      [tenantId, site.id, JSON.stringify(HDPE_SHIFTS_06)],
    );
  }
  await manager.query(
    `INSERT INTO units (id, code, name, tenant_id, organization_id) VALUES ($1, $2, 'HDPE Extruder 1', $3, $4)`,
    [extruder1Id, `EXT1-${extruder1Id.slice(0, 8)}`, tenantId, organizationId],
  );
  await approvedPlantRules(manager, {
    tenantId,
    approvedBy: null,
    except: options.exceptRules,
  });
  return { tenantId, siteId: site.id, extruder1Id };
}

/**
 * Gives an existing plant a default site with a published site calendar from `dayStart` (in the plant's zone), so
 * the plant clock (and SQL `plant_operational_date`) can name its production days (Task 1.7).
 */
export async function publishSiteDayStart(
  manager: EntityManager,
  input: { tenantId: string; dayStart: string },
): Promise<void> {
  const [site] = await manager.query<Array<{ id: string }>>(
    `INSERT INTO sites (tenant_id, name, is_default, row_version)
     VALUES ($1, 'Site', true, 1) RETURNING id`,
    [input.tenantId],
  );
  const shifts = [
    { name: 'Day', startLocal: input.dayStart, endLocal: input.dayStart },
  ];
  await manager.query(
    `INSERT INTO calendar_versions (tenant_id, row_version, site_id, unit_id, version, state,
       operational_day_start, shift_templates, effective_from, published_at)
     VALUES ($1, 1, $2, NULL, 1, 'published', $3, $4::jsonb, '2026-01-01', now())`,
    [input.tenantId, site.id, input.dayStart, JSON.stringify(shifts)],
  );
}

/** A closed, uncoded, unplanned full stop of `unitId` over `[start, end)` (no reason yet); returns its id. */
export async function insertUncodedStop(
  manager: EntityManager,
  stop: { tenantId: string; unitId: string; start: string; end: string },
): Promise<string> {
  const id = randomUUID();
  await manager.query(
    `INSERT INTO production_events
       (id, unit_id, tenant_id, start_time, end_time, source, event_type, physical_type, schedule_class,
        oee_component, impact_mode, physical_state, coding_state, status)
     VALUES ($1, $2, $3, $4, $5, 'Manual', 'ProductionLoss', 'downtime', 'unplanned', 'availability',
             'full_stop', 'closed', 'uncoded', 'Open')`,
    [id, stop.unitId, stop.tenantId, stop.start, stop.end],
  );
  return id;
}
