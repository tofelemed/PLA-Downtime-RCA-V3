import { randomUUID } from 'crypto';
import { loadPlantClock } from '../../src/calendar/plant-clock.service';
import { HDPE_SHIFTS_06, HDPE_SHIFTS_07 } from '../fixtures/time/hdpe-clock';
import { ApiError, CalendarWorld } from './support/calendar-world';
import { signToken } from './support/test-app';

interface Refusal extends ApiError {
  details?: Record<string, unknown>;
}

/** A valid HDPE calendar version body (F8) with day start `dayStart`; the zone is left to the plant. */
function hdpeCalendar(
  shiftTemplates: ReadonlyArray<{
    name: string;
    startLocal: string;
    endLocal: string;
  }>,
  dayStart: string,
): { operationalDayStart: string; shiftTemplates: object[] } {
  return { operationalDayStart: dayStart, shiftTemplates: [...shiftTemplates] };
}

/** New York 2 × 12 h from 01:30 (the fall-back night repeats 01:00–02:00 on 2026-11-01). */
const NEW_YORK_0130 = [
  { name: 'Day', startLocal: '01:30', endLocal: '13:30' },
  { name: 'Night', startLocal: '13:30', endLocal: '01:30' },
];

/**
 * Task 1.5 (owner #5, T05, T06) on real Postgres: the calendar version in force owns the production day start.
 * HDPE plant (tenant A on Asia/Tehran): a 06:00 site version (HDPE_SHIFTS_06) published from 2026-10-01 on the
 * default site, a second (non-default) site, and unit A1 standing in for Extruder1. Tenant B starts without a
 * calendar. Test data only.
 */
describe('the calendar version in force owns the day start (Task 1.5)', () => {
  const env = new CalendarWorld();
  let secondSiteId = '';
  let publisherB = '';
  const extruder1 = () => env.world.unitA1;
  const refusal = async (body: object, token = env.admin) =>
    (await env.post('calendar-versions', body, token).expect(422))
      .body as Refusal;

  beforeAll(async () => {
    await env.start();
    await env.setPlantZone(env.world.tenantA, 'Asia/Tehran');
    await env.publish({
      ...hdpeCalendar(HDPE_SHIFTS_06, '06:00'),
      effectiveFrom: '2026-10-01',
    });
    const site = await env.post('sites', { name: 'Bagging hall' }).expect(201);
    secondSiteId = (site.body as { id: string }).id;
    publisherB = signToken(env.app, {
      userId: randomUUID(),
      tenantId: env.world.tenantB,
      role: 'TenantAdmin',
    });
  });
  afterAll(() => env.stop());

  it('a unit override with day start 07:00 under a 06:00 site calendar is 422 DAY_START_DIFFERS_FROM_SITE', async () => {
    const res = await refusal({
      ...hdpeCalendar(HDPE_SHIFTS_07, '07:00'),
      unitId: extruder1(),
      effectiveFrom: '2026-11-10',
    });
    expect(res.code).toBe('DAY_START_DIFFERS_FROM_SITE');
  });

  it('a version of a non-default site with day start 07:00 under the 06:00 plant clock is 422 DAY_START_DIFFERS_FROM_SITE naming the site (A18c)', async () => {
    const res = await refusal({
      ...hdpeCalendar(HDPE_SHIFTS_07, '07:00'),
      siteId: secondSiteId,
      effectiveFrom: '2026-11-10',
    });
    expect(res).toMatchObject({
      code: 'DAY_START_DIFFERS_FROM_SITE',
      details: { siteId: secondSiteId },
    });
  });

  it('a version without a day start takes the plant clock’s; the other site and the unit accept 06:00', async () => {
    const own = await env
      .post('calendar-versions', {
        shiftTemplates: HDPE_SHIFTS_06,
        siteId: secondSiteId,
        effectiveFrom: '2026-11-10',
      })
      .expect(201);
    expect(own.body).toMatchObject({ operationalDayStart: '06:00' });
    await env
      .post('calendar-versions', {
        ...hdpeCalendar(HDPE_SHIFTS_06, '06:00'),
        unitId: extruder1(),
        effectiveFrom: '2026-11-10',
      })
      .expect(201);
  });

  it('editing a draft meets the same rules: no shift start is 422 DAY_START_OFF_SHIFT_BOUNDARY, another day start than the site’s 422 DAY_START_DIFFERS_FROM_SITE', async () => {
    const draft = await env
      .post('calendar-versions', {
        ...hdpeCalendar(HDPE_SHIFTS_06, '06:00'),
        unitId: extruder1(),
        effectiveFrom: '2026-11-12',
      })
      .expect(201);
    const path = `calendar-versions/${(draft.body as { id: string }).id}`;
    const etag = draft.headers.etag;
    const offShift = await env
      .patch(path, { operationalDayStart: '07:00' }, etag)
      .expect(422);
    expect((offShift.body as ApiError).code).toBe(
      'DAY_START_OFF_SHIFT_BOUNDARY',
    );
    const moved = await env
      .patch(path, hdpeCalendar(HDPE_SHIFTS_07, '07:00'), etag)
      .expect(422);
    expect((moved.body as ApiError).code).toBe('DAY_START_DIFFERS_FROM_SITE');
  });

  it('a day start that is no shift start is 422 DAY_START_OFF_SHIFT_BOUNDARY (T06)', async () => {
    const res = await refusal({
      ...hdpeCalendar(HDPE_SHIFTS_07, '06:00'),
      effectiveFrom: '2026-11-15',
    });
    expect(res.code).toBe('DAY_START_OFF_SHIFT_BOUNDARY');
  });

  it('a 07:00 site version is 422 DAY_START_DIFFERS_FROM_UNIT_OVERRIDE while a winning 06:00 Extruder1 override is in force on a later date', async () => {
    await env.publish({
      ...hdpeCalendar(HDPE_SHIFTS_06, '06:00'),
      unitId: extruder1(),
      effectiveFrom: '2026-12-01',
    }); // open-ended override
    const res = await refusal({
      ...hdpeCalendar(HDPE_SHIFTS_07, '07:00'),
      effectiveFrom: '2026-11-20',
    });
    expect(res).toMatchObject({
      code: 'DAY_START_DIFFERS_FROM_UNIT_OVERRIDE',
      details: { unitIds: [extruder1()] },
    });
  });

  it('the first calendar of a plant without operationalDayStart is 422 OPERATIONAL_DAY_START_REQUIRED', async () => {
    const { operationalDayStart, ...body } = hdpeCalendar(
      HDPE_SHIFTS_06,
      '06:00',
    );
    expect(operationalDayStart).toBe('06:00');
    const res = await refusal(
      { ...body, effectiveFrom: '2026-11-01' },
      env.adminB,
    );
    expect(res.code).toBe('OPERATIONAL_DAY_START_REQUIRED');
  });

  it('a unit override needs the plant’s published site calendar first: create and publish are 422 NO_PUBLISHED_CALENDAR (ruling 5)', async () => {
    const override = {
      ...hdpeCalendar(HDPE_SHIFTS_06, '06:00'),
      unitId: env.world.unitB1,
      effectiveFrom: '2026-11-01',
    };
    expect((await refusal(override, env.adminB)).code).toBe(
      'NO_PUBLISHED_CALENDAR',
    );
    const [site] = await env.rows<{ id: string }>(
      `SELECT id FROM sites WHERE tenant_id = $1 AND is_default`,
      [env.world.tenantB],
    );
    const [draft] = await env.rows<{ id: string }>(
      `INSERT INTO calendar_versions (tenant_id, row_version, site_id, unit_id, version, state, timezone,
         operational_day_start, shift_templates, effective_from)
       VALUES ($1, 1, $2, $3, 1, 'draft', 'UTC', '06:00', $4::jsonb, '2026-11-01') RETURNING id`,
      [
        env.world.tenantB,
        site.id,
        env.world.unitB1,
        JSON.stringify(HDPE_SHIFTS_06),
      ],
    );
    const publish = await env
      .post(`calendar-versions/${draft.id}/publish`, {}, publisherB)
      .expect(422);
    expect((publish.body as ApiError).code).toBe('NO_PUBLISHED_CALENDAR');
  });

  it('a day start inside a DST gap of the plant zone is 422 DAY_START_IN_DST_GAP (America/New_York 02:30)', async () => {
    await env.setPlantZone(env.world.tenantB, 'America/New_York');
    const res = await refusal(
      {
        operationalDayStart: '02:30',
        shiftTemplates: [
          { name: 'Day', startLocal: '02:30', endLocal: '14:30' },
          { name: 'Night', startLocal: '14:30', endLocal: '02:30' },
        ],
        effectiveFrom: '2026-03-01',
      },
      env.adminB,
    );
    expect(res).toMatchObject({
      code: 'DAY_START_IN_DST_GAP',
      message: expect.stringContaining('2026-03-08') as unknown,
    });
  });

  it('an ambiguous day start (01:30 on the New York fall-back night) is the later 01:30 in TS and in SQL (ruling 1)', async () => {
    await env.publish(
      {
        ...hdpeCalendar(NEW_YORK_0130, '01:30'),
        effectiveFrom: '2026-01-01',
      },
      env.adminB,
      publisherB,
    );
    const clock = await loadPlantClock(
      env.harness.dataSource.manager,
      env.world.tenantB,
    );
    expect(clock.dayWindow('2026-11-01').start).toEqual(
      new Date('2026-11-01T06:30:00Z'),
    );
    const [sql] = await env.rows<{ start: Date }>(
      `SELECT ('2026-11-01'::date + plant_day_start_on($1, '2026-11-01')) AT TIME ZONE 'America/New_York' AS "start"`,
      [env.world.tenantB],
    );
    expect(sql.start).toEqual(clock.dayWindow('2026-11-01').start);
    const instants = [
      '2026-11-01T05:30:00Z',
      '2026-11-01T06:00:00Z',
      '2026-11-01T06:29:59Z',
      '2026-11-01T06:30:00Z',
    ];
    const rows = await env.rows<{ date: string }>(
      `SELECT to_char(plant_operational_date($1, t::timestamptz), 'YYYY-MM-DD') AS "date"
         FROM unnest($2::text[]) WITH ORDINALITY AS u(t, n) ORDER BY n`,
      [env.world.tenantB, instants],
    );
    expect(rows.map((r) => r.date)).toEqual(
      instants.map((at) => clock.operationalDateAt(new Date(at))),
    );
    expect(rows.map((r) => r.date)).toEqual([
      '2026-10-31',
      '2026-10-31',
      '2026-10-31',
      '2026-11-01',
    ]);
  });
});
