import { randomUUID } from 'crypto';
import { EntityManager } from 'typeorm';
import { CalendarMaterializerService } from '../../src/calendar/calendar-materializer.service';
import { loadPlantClock } from '../../src/calendar/plant-clock.service';
import { SitesService } from '../../src/calendar/sites.service';
import { appConfig } from '../../src/config/app-config';
import { addDays } from '../../src/domain/calendar/wall-clock';
import {
  HDPE_PLANNED_PER_SHIFT_T,
  HDPE_RATE_T_PER_H,
  HDPE_SHIFTS_06,
  HDPE_SHIFTS_07,
} from '../fixtures/time/hdpe-clock';
import type { PlantClockV2View } from '../../src/v2/calendars/plant-clock-v2.view';
import { ApiError, CalendarWorld } from './support/calendar-world';

interface InstanceRow {
  shiftName: string;
  utcStart: Date;
  utcEnd: Date;
}

const clockOf = (res: { body: unknown }) => res.body as PlantClockV2View;
const codeOf = (res: { body: unknown }) => (res.body as ApiError).code;

interface SiteVersionSeed {
  version: number;
  dayStart: string;
  from: string;
  to: string | null;
}

/**
 * The plant clock on the database (Task 1.3): tenant A is HDPE-TRAIN (Asia/Tehran, Saturday weeks, Thu + Fri
 * weekend, Persian months, site v1 06:00 [1 Oct, 1 Dec) and v2 07:00 from 1 Dec, unit Extruder1); tenant B the
 * same zone without a calendar; tenant C a gap between site versions (A20); tenant D no zone; tenant NY the
 * America/New_York DST plant (review focus 1 in SQL). Test data only.
 */
describe('plant clock: loader, SQL function, GET /v2/plant-clock (Task 1.3)', () => {
  const world = new CalendarWorld();
  const worldB = { get: (path: string) => world.get(path, world.adminB) };
  let manager: EntityManager;
  let tenantId = '';
  let tenantC = '';
  let tenantD = '';
  let tenantNy = '';
  let extruder1 = '';

  /** A plant with a zone and its default site's published versions, seeded directly with SQL. */
  async function seedSqlPlant(
    timezone: string,
    versions: readonly SiteVersionSeed[],
  ): Promise<string> {
    const id = randomUUID();
    await manager.query(
      `INSERT INTO tenants (id, code, name, organization_id, is_active, timezone, week_start, weekend_days)
       VALUES ($1, $2, $2, $3, true, $4, 'monday', '{6,7}')`,
      [id, `SQL-${id.slice(0, 8)}`, world.world.organizationId, timezone],
    );
    const [site] = await manager.query<Array<{ id: string }>>(
      `INSERT INTO sites (tenant_id, name, timezone, timezone_fallback, operational_day_start, is_default, row_version)
       VALUES ($1, 'Site', $2, false, '06:00', true, 1) RETURNING id`,
      [id, timezone],
    );
    for (const v of versions) {
      await manager.query(
        `INSERT INTO calendar_versions (tenant_id, row_version, site_id, unit_id, version, state, timezone,
           operational_day_start, shift_templates, effective_from, effective_to, published_at)
         VALUES ($1, 1, $2, NULL, $3, 'published', $4, $5, $6::jsonb, $7, $8, now())`,
        [
          id,
          site.id,
          v.version,
          timezone,
          v.dayStart,
          JSON.stringify(HDPE_SHIFTS_06),
          v.from,
          v.to,
        ],
      );
    }
    return id;
  }

  /** Tenant A as HDPE-TRAIN with Extruder1 and both published site versions; shift instances of 1–3 Nov. */
  async function seedHdpe(): Promise<void> {
    await manager.query(
      `UPDATE tenants SET timezone = 'Asia/Tehran', week_start = 'saturday', weekend_days = '{4,5}',
         calendar_system = 'persian' WHERE id = $1`,
      [tenantId],
    );
    await manager.query(
      `INSERT INTO units (id, code, name, tenant_id, organization_id) VALUES ($1, $2, 'Extruder1', $3, $4)`,
      [
        extruder1,
        `EXT1-${extruder1.slice(0, 8)}`,
        tenantId,
        world.world.organizationId,
      ],
    );
    const zone = { timezone: 'Asia/Tehran' };
    await world.publish({
      ...zone,
      operationalDayStart: '06:00',
      shiftTemplates: HDPE_SHIFTS_06,
      effectiveFrom: '2026-10-01',
      effectiveTo: '2026-12-01',
    });
    await world.publish({
      ...zone,
      operationalDayStart: '07:00',
      shiftTemplates: HDPE_SHIFTS_07,
      effectiveFrom: '2026-12-01',
    });
    const site = await world.app.get(SitesService).defaultSite(tenantId);
    await world.app.get(CalendarMaterializerService).materialize({
      site,
      unitIds: [extruder1],
      from: '2026-11-01',
      to: '2026-11-03',
      replaceFrom: null,
      actorId: null,
    });
  }

  const instancesOf = (unitId: string, localDate: string) =>
    manager.query<InstanceRow[]>(
      `SELECT shift_name AS "shiftName", utc_start AS "utcStart", utc_end AS "utcEnd"
         FROM shift_instances WHERE unit_id = $1 AND local_date = $2 ORDER BY utc_start`,
      [unitId, localDate],
    );

  const sqlOperationalDate = async (tenant: string, at: string) => {
    const [row] = await manager.query<Array<{ d: string | null }>>(
      `SELECT to_char(plant_operational_date($1, $2), 'YYYY-MM-DD') AS d`,
      [tenant, at],
    );
    return row.d;
  };

  beforeAll(async () => {
    await world.start();
    manager = world.harness.dataSource.manager;
    tenantId = world.world.tenantA;
    extruder1 = randomUUID();
    await seedHdpe();
    await manager.query(
      `UPDATE tenants SET timezone = 'Asia/Tehran' WHERE id = $1`,
      [world.world.tenantB],
    );
    tenantC = await seedSqlPlant('Asia/Tehran', [
      { version: 1, dayStart: '06:00', from: '2026-10-01', to: '2026-11-15' },
      { version: 2, dayStart: '07:00', from: '2026-12-01', to: null },
    ]);
    tenantNy = await seedSqlPlant('America/New_York', [
      { version: 1, dayStart: '06:00', from: '2026-01-01', to: null },
    ]);
    tenantD = randomUUID();
    await manager.query(
      `INSERT INTO tenants (id, code, name, organization_id, is_active, week_start, weekend_days)
       VALUES ($1, $2, $2, $3, true, 'monday', '{6,7}')`,
      [tenantD, `NOZONE-${tenantD.slice(0, 8)}`, world.world.organizationId],
    );
  });
  afterAll(() => world.stop());

  it('the 2 Nov production day is exactly the union of its Day and Night shift instances (F8)', async () => {
    const clock = await loadPlantClock(manager, tenantId);
    const shifts = await instancesOf(extruder1, '2026-11-02'); // shift_instances, ordered by utc_start
    expect(
      shifts.map((s) => [
        s.shiftName,
        s.utcStart.toISOString(),
        s.utcEnd.toISOString(),
      ]),
    ).toEqual([
      ['Day', '2026-11-02T02:30:00.000Z', '2026-11-02T14:30:00.000Z'],
      ['Night', '2026-11-02T14:30:00.000Z', '2026-11-03T02:30:00.000Z'],
    ]);
    expect({ start: shifts[0].utcStart, end: shifts[1].utcEnd }).toEqual(
      clock.dayWindow('2026-11-02'),
    );
    expect(
      shifts.map(
        (s) =>
          ((s.utcEnd.getTime() - s.utcStart.getTime()) / 3_600_000) *
          HDPE_RATE_T_PER_H,
      ),
    ).toEqual([HDPE_PLANNED_PER_SHIFT_T, HDPE_PLANNED_PER_SHIFT_T]); // 336 t + 336 t = 672 t
  });

  it('SQL plant_operational_date equals PlantClock.operationalDateAt on boundary instants, a date before the first version and a gap date (A20)', async () => {
    const cases: Array<[string, string[]]> = [
      [
        tenantId,
        [
          '2026-09-15T02:29:59Z',
          '2026-09-15T02:30:00Z', // before the first version → v1 06:00
          '2026-11-02T02:29:59Z',
          '2026-11-02T02:30:00Z',
          '2026-11-03T00:30:00Z',
          '2026-11-30T23:30:00Z',
          '2026-12-01T03:00:00Z',
          '2026-12-01T03:30:00Z',
        ],
      ],
      [
        tenantC,
        [
          '2026-11-20T02:29:59Z',
          '2026-11-20T02:30:00Z',
          '2026-11-20T03:30:00Z',
        ],
      ], // gap 15 Nov–1 Dec → the earlier version, 06:00
    ];
    for (const [tenant, instants] of cases) {
      const clock = await loadPlantClock(manager, tenant);
      for (const at of instants) {
        expect(await sqlOperationalDate(tenant, at)).toBe(
          clock.operationalDateAt(new Date(at)),
        );
      }
    }
  });

  it('SQL and PlantClock agree across the New York DST days, both 01:30s of the fall-back night included (R1)', async () => {
    const clock = await loadPlantClock(manager, tenantNy);
    const instants = [
      '2026-10-31T09:59:59Z',
      '2026-10-31T10:00:00Z',
      '2026-11-01T05:30:00Z',
      '2026-11-01T06:30:00Z',
      '2026-11-01T10:59:59Z',
      '2026-11-01T11:00:00Z',
      '2027-03-14T06:30:00Z',
      '2027-03-14T09:59:59Z',
      '2027-03-14T10:00:00Z',
    ];
    const sql = await Promise.all(
      instants.map((at) => sqlOperationalDate(tenantNy, at)),
    );
    expect(sql).toEqual(
      instants.map((at) => clock.operationalDateAt(new Date(at))),
    );
    expect(sql).toEqual([
      '2026-10-30',
      '2026-10-31',
      '2026-10-31',
      '2026-10-31',
      '2026-10-31',
      '2026-11-01',
      '2027-03-13',
      '2027-03-13',
      '2027-03-14',
    ]);
  });

  it('the SQL functions answer NULL without a published calendar or a zone, and the dated day start otherwise', async () => {
    const dayStart = async (tenant: string, date: string) =>
      (
        await manager.query<Array<{ t: string | null }>>(
          `SELECT to_char(plant_day_start_on($1, $2), 'HH24:MI') AS t`,
          [tenant, date],
        )
      )[0].t;
    expect(await dayStart(tenantId, '2026-11-30')).toBe('06:00');
    expect(await dayStart(tenantId, '2026-12-01')).toBe('07:00');
    expect(await dayStart(tenantC, '2026-11-20')).toBe('06:00');
    expect(await dayStart(world.world.tenantB, '2026-11-02')).toBeNull();
    expect(
      await sqlOperationalDate(world.world.tenantB, '2026-11-03T00:30:00Z'),
    ).toBeNull();
    expect(
      await sqlOperationalDate(tenantD, '2026-11-03T00:30:00Z'),
    ).toBeNull();
  });

  it('a tenant without a time zone is refused at load (A17b)', async () => {
    await expect(loadPlantClock(manager, tenantD)).rejects.toMatchObject({
      code: 'PLANT_TIMEZONE_MISSING',
    });
  });

  it('GET /v2/plant-clock answers the HDPE 04:00 case and a 1–14 Nov range', async () => {
    const res = await world
      .get(
        'plant-clock?at=2026-11-03T00:30:00Z&fromDate=2026-11-01&toDate=2026-11-14',
      )
      .expect(200);
    expect(res.body).toMatchObject({
      timeZone: 'Asia/Tehran',
      operationalDate: '2026-11-02',
      dayStart: '06:00',
      dayWindow: {
        start: '2026-11-02T02:30:00.000Z',
        end: '2026-11-03T02:30:00.000Z',
      },
      weekStart: 'saturday',
      weekKey: '2026-10-31',
      weekendDays: [4, 5],
      calendarSystem: 'persian',
      monthKey: '1405-08',
      range: {
        start: '2026-11-01T02:30:00.000Z',
        end: '2026-11-15T02:30:00.000Z',
      },
    });
    expect(clockOf(res).range?.days).toHaveLength(14);
  });

  // v2 answers a validation failure with 422 VALIDATION_FAILED naming the field (the filter upgrades the
  // pipe's 400 on /api/v2, as Task 1.2 records); v1 keeps 400
  it('refuses an offset-less at and a half range', async () => {
    const offsetLess = await world
      .get('plant-clock?at=2026-11-03T04:00:00')
      .expect(422);
    expect(offsetLess.body).toMatchObject({
      code: 'VALIDATION_FAILED',
      fieldErrors: [{ field: 'at', constraint: 'isInstant' }],
    });
    const half = await world.get('plant-clock?fromDate=2026-11-01').expect(422);
    expect(codeOf(half)).toBe('INVALID_DATE_RANGE');
  });

  it('refuses a reversed range and one longer than REPORT_MAX_WINDOW_DAYS', async () => {
    const reversed = await world
      .get('plant-clock?fromDate=2026-11-14&toDate=2026-11-01')
      .expect(422);
    expect(codeOf(reversed)).toBe('INVALID_DATE_RANGE');
    const maxDays = appConfig().REPORT_MAX_WINDOW_DAYS;
    const range = (days: number) =>
      `plant-clock?fromDate=2026-01-01&toDate=${addDays('2026-01-01', days - 1)}`;
    const tooLong = await world.get(range(maxDays + 1)).expect(422);
    expect(codeOf(tooLong)).toBe('INVALID_DATE_RANGE');
    const longest = await world.get(range(maxDays)).expect(200);
    expect(clockOf(longest).range?.days).toHaveLength(maxDays);
  });

  it('a plant without a published calendar gets nulls, and 422 for a range (B-1.3 b)', async () => {
    const res = await worldB
      .get('plant-clock?at=2026-11-03T00:30:00Z')
      .expect(200);
    expect(res.body).toMatchObject({
      timeZone: 'Asia/Tehran',
      operationalDate: null,
      dayStart: null,
      dayWindow: null,
      calendarVersionId: null,
      weekKey: null,
      monthKey: null,
      range: null,
    });
    const range = await worldB
      .get('plant-clock?fromDate=2026-11-01&toDate=2026-11-14')
      .expect(422);
    expect(codeOf(range)).toBe('NO_PUBLISHED_CALENDAR');
  });

  it('a raw tenant insert without week_start or weekend_days fails once the defaults are gone (Task 1.6, A19)', async () => {
    await expect(
      manager.query(
        `INSERT INTO tenants (id, code, name, organization_id, is_active) VALUES ($1, 'x', 'x', $2, true)`,
        [randomUUID(), world.world.organizationId],
      ),
    ).rejects.toThrow(/null value in column "(week_start|weekend_days)"/);
  });
});
