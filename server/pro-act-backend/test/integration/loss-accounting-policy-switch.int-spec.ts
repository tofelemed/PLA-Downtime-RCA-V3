import { randomUUID } from 'crypto';
import { CalendarMaterializerService } from '../../src/calendar/calendar-materializer.service';
import { loadPlantClock } from '../../src/calendar/plant-clock.service';
import {
  CalendarVersionsService,
  NewCalendarVersion,
} from '../../src/calendar/calendar-versions.service';
import { RequestContext } from '../../src/common/context/request-context';
import { SitesService } from '../../src/calendar/sites.service';
import { addDays } from '../../src/domain/calendar/wall-clock';
import { PeriodMaterializerService } from '../../src/periods/period-materializer.service';
import { ActualsWorld } from './support/actuals-world';
import {
  REAL_TIMERS,
  storeLegacyUnitCalendar,
} from './support/legacy-calendar';

interface ApprovalBody {
  state: string;
  calendar: {
    versionId: string;
    effectiveFrom: string;
    retired: number;
    kept: number;
  } | null;
}

interface InstanceRow {
  id: string;
  utc_start: Date;
  utc_end: Date;
  local_end: string;
}

/** Start of a production day on the plant clock: 06:00 Asia/Tehran (+03:30), the site calendar's day start. */
const dayStart = (date: string): Date => new Date(`${date}T06:00:00+03:30`);

/**
 * Day-grain switch on a 3-shift site calendar (A 06-14, B 14-22, C 22-06, Asia/Tehran, day start 06:00;
 * declared mode, D12 follow-up). The daily calendar takes the plant clock's day start (Task 1.5: the calendar
 * version in force owns it, the policy has none) and starts at the first production day on or after the
 * effective date that is not before the end of the last calculated period; old shifts from there on are
 * removed with their open periods, and a legacy shift crossing the day start ends there. Test data only.
 */
describe('loss accounting policy: day-grain switch (declared mode, D12)', () => {
  const env = new ActualsWorld();
  // the plant clock's operational date now: the approval's effective operational date
  let today = '';

  beforeAll(async () => {
    await env.start();
    const clock = await loadPlantClock(
      env.harness.dataSource.manager,
      env.world.tenantA,
    );
    today = clock.operationalDateAt(new Date());
  });
  afterAll(() => env.stop());

  /** A new unit of tenant A with the site calendar's instances around today (or its legacy T06 calendar's). */
  async function freshUnit(legacy = false): Promise<string> {
    const id = randomUUID();
    await env.rows(
      `INSERT INTO units (id, code, name, tenant_id, organization_id) VALUES ($1, $2, $2, $3, $4)`,
      [id, `sw-${id.slice(0, 8)}`, env.world.tenantA, env.world.organizationId],
    );
    const site = await env.app.get(SitesService).defaultSite(env.world.tenantA);
    if (legacy) {
      const manager = env.harness.dataSource.manager;
      await storeLegacyUnitCalendar(manager, site, id, addDays(today, -10));
    }
    await env.app.get(CalendarMaterializerService).materialize({
      site,
      unitIds: [id],
      from: addDays(today, -3),
      to: addDays(today, 3),
      replaceFrom: null,
      actorId: null,
    });
    return id;
  }

  /** The period copied from a shift instance of the unit. */
  async function period(
    unitId: string,
    localDate: string,
    shift: string,
  ): Promise<string> {
    const [row] = await env.rows<{ id: string }>(
      `INSERT INTO production_periods (tenant_id, row_version, unit_id, shift_instance_id, calendar_version_id,
              utc_start, utc_end, local_date, shift_name)
       SELECT tenant_id, 1, unit_id, id, calendar_version_id, utc_start, utc_end, local_date, shift_name
         FROM shift_instances WHERE unit_id = $1 AND local_date = $2::date AND shift_name = $3
       RETURNING id`,
      [unitId, localDate, shift],
    );
    return row.id;
  }

  /** Calculation history: an actuals run of the period. */
  const calculated = (periodId: string) =>
    env.rows(
      `INSERT INTO actuals_runs (tenant_id, row_version, period_id, trigger, input_hash, engine_version, policy_versions, computed_at)
       VALUES ($1, 1, $2, 'test', 'h', 't', '{}', now())`,
      [env.world.tenantA, periodId],
    );

  async function approveDaily(unitId: string): Promise<{
    id: string;
    approver: string;
    version: number;
  }> {
    const author = await env.unitUser(unitId, 'integration_admin');
    const approver = await env.unitUser(unitId, 'manager_approver');
    const draft = await env
      .post(
        'loss-accounting/versions',
        { unitId, grain: 'day', lossBasis: 'declared' },
        author,
      )
      .expect(201);
    const created = draft.body as { id: string; version: number };
    return { id: created.id, approver, version: created.version };
  }

  const approve = (id: string, token: string) =>
    env.post(`loss-accounting/versions/${id}/approve`, {}, token);

  const instance = async (unitId: string, localDate: string, shift: string) =>
    (
      await env.rows<InstanceRow>(
        `SELECT id, utc_start, utc_end, local_end FROM shift_instances
          WHERE unit_id = $1 AND local_date = $2::date AND shift_name = $3`,
        [unitId, localDate, shift],
      )
    )[0];

  /** The unit's calendar versions this path or the spec wrote through the API (not the stored legacy one). */
  const calendarsOf = (unitId: string) =>
    env.rows<{ id: string; state: string; effective_from: string }>(
      `SELECT id, state, to_char(effective_from, 'YYYY-MM-DD') AS effective_from
         FROM calendar_versions WHERE unit_id = $1 AND shift_templates::text NOT LIKE '%"N1"%'
        ORDER BY version`,
      [unitId],
    );

  async function expectDailyFrom(
    unitId: string,
    calendarId: string,
    date: string,
  ) {
    const [old] = await env.rows<{ n: number }>(
      `SELECT count(*)::int AS n FROM shift_instances
        WHERE unit_id = $1 AND calendar_version_id <> $2 AND utc_start >= $3`,
      [unitId, calendarId, dayStart(date)],
    );
    expect(old.n).toBe(0);
    const [daily] = await env.rows<{
      n: number;
      days: number;
      first: string;
      start: Date;
    }>(
      `SELECT count(*)::int AS n,
              count(*) FILTER (WHERE utc_end - utc_start = interval '24 hours')::int AS days,
              to_char(min(local_date), 'YYYY-MM-DD') AS first, min(utc_start) AS start
         FROM shift_instances WHERE calendar_version_id = $1`,
      [calendarId],
    );
    expect(daily.n).toBeGreaterThan(1);
    expect(daily.days).toBe(daily.n);
    expect(daily.first).toBe(date);
    expect(new Date(daily.start)).toEqual(dayStart(date));
  }

  it('starts the day after the last calculated shift at the plant’s day start (shift C of that day ends there) and leaves a hand-made draft alone', async () => {
    const unitId = await freshUnit();
    const next = addDays(today, 1);
    await period(unitId, today, 'A');
    const shiftB = await period(unitId, today, 'B');
    await calculated(shiftB);
    const openAfter = await period(unitId, next, 'A');
    const handMade = await env
      .post('calendar-versions', {
        unitId,
        timezone: 'Asia/Tehran',
        operationalDayStart: '06:00',
        shiftTemplates: [
          { name: 'Day', startLocal: '06:00', endLocal: '06:00' },
        ],
        effectiveFrom: today,
      })
      .expect(201);
    const handMadeId = (handMade.body as { id: string }).id;

    const { id, approver, version } = await approveDaily(unitId);
    const body = (await approve(id, approver).expect(200)).body as ApprovalBody;
    expect(body.state).toBe('approved');
    expect(body.calendar).toMatchObject({
      effectiveFrom: next,
      retired: 1,
      kept: 0,
    });
    const dailyId = body.calendar?.versionId ?? '';
    // owner D27, UI review 52.2: the daily calendar says which policy version published it; never the stored marker
    const daily = (await env.get(`calendar-versions/${dailyId}`).expect(200))
      .body as Record<string, unknown>;
    expect(daily).toMatchObject({
      publishedWithPolicyVersion: version,
      publishedAgainReason: null,
    });
    const own = (await env.get(`calendar-versions/${handMadeId}`).expect(200))
      .body as Record<string, unknown>;
    expect(own).toMatchObject({
      publishedWithPolicyVersion: null,
      publishedAgainReason: null,
    });
    expect(dailyId).not.toBe(handMadeId);
    expect(await calendarsOf(unitId)).toEqual([
      { id: handMadeId, state: 'draft', effective_from: today },
      { id: dailyId, state: 'published', effective_from: next },
    ]);

    const shiftC = await instance(unitId, today, 'C');
    expect(new Date(shiftC.utc_end)).toEqual(dayStart(next));
    expect(shiftC.local_end).toBe(`${next}T06:00:00+03:30`);
    await expectDailyFrom(unitId, dailyId, next);
    const left = await env.rows<{ id: string }>(
      `SELECT id FROM production_periods WHERE id = ANY($1::uuid[])`,
      [[shiftB, openAfter]],
    );
    expect(left.map((row) => row.id)).toEqual([shiftB]);

    const [audit] = await env.rows<{
      detail: { dailyCalendar: { effectiveFrom: string } };
    }>(
      `SELECT detail FROM audit_log WHERE entity_id = $1 AND action = 'loss_accounting.approved'`,
      [id],
    );
    expect(audit.detail.dailyCalendar.effectiveFrom).toBe(next);
  });

  it('starts today when today has no calculated shift, clips a legacy shift crossing the day start with its period, and converges on retry', async () => {
    const unitId = await freshUnit(true);
    const yesterday = addDays(today, -1);
    await calculated(await period(unitId, yesterday, 'N2'));
    // yesterday's N1 runs 00:00–08:00 today, across the 06:00 day start
    const crossing = await period(unitId, yesterday, 'N1');
    const [window] = await env.rows<{ utc_start: Date; utc_end: Date }>(
      `SELECT utc_start, utc_end FROM production_periods WHERE id = $1`,
      [crossing],
    );
    await env.rows(
      `INSERT INTO period_product_slices (tenant_id, row_version, period_id, product_id, source, window_from, window_to)
       VALUES ($1, 1, $2, $3, 'profile_default', $4, $5)`,
      [
        env.world.tenantA,
        crossing,
        env.products.p1,
        window.utc_start,
        window.utc_end,
      ],
    );
    const after = await period(unitId, today, 'N2');

    const { id, approver } = await approveDaily(unitId);
    const failing = jest
      .spyOn(env.app.get(PeriodMaterializerService), 'materialize')
      .mockRejectedValueOnce(new Error('materialization failed'));
    await approve(id, approver).expect(500);
    failing.mockRestore();
    const [left] = await calendarsOf(unitId);
    expect(left).toMatchObject({ state: 'draft', effective_from: today });
    const untouched = await instance(unitId, yesterday, 'N1');
    expect(new Date(untouched.utc_end)).toEqual(
      new Date(`${today}T08:00:00+03:30`),
    );

    const body = (await approve(id, approver).expect(200)).body as ApprovalBody;
    expect(body.calendar).toMatchObject({ effectiveFrom: today, kept: 0 });
    const calendars = await calendarsOf(unitId);
    expect(calendars).toEqual([
      { id: left.id, state: 'published', effective_from: today },
    ]);

    const switchAt = dayStart(today);
    const instanceN1 = await instance(unitId, yesterday, 'N1');
    expect(new Date(instanceN1.utc_end)).toEqual(switchAt);
    expect(instanceN1.local_end).toBe(`${today}T06:00:00+03:30`);
    const [periodN1] = await env.rows<{ utc_end: Date; window_to: Date }>(
      `SELECT p.utc_end, s.window_to FROM production_periods p
         JOIN period_product_slices s ON s.period_id = p.id WHERE p.id = $1`,
      [crossing],
    );
    expect(new Date(periodN1.utc_end)).toEqual(switchAt);
    expect(new Date(periodN1.window_to)).toEqual(switchAt);
    await expectDailyFrom(unitId, calendars[0].id, today);
    const retired = await env.rows(
      `SELECT id FROM production_periods WHERE id = $1`,
      [after],
    );
    expect(retired).toHaveLength(0);
  });

  it('a failed approval changes nothing but its marked draft; a retry on the next day reuses it from there', async () => {
    const unitId = await freshUnit();
    const next = addDays(today, 1);
    const shiftA = await period(unitId, today, 'A');
    const { id, approver } = await approveDaily(unitId);
    const failing = jest
      .spyOn(env.app.get(PeriodMaterializerService), 'materialize')
      .mockRejectedValueOnce(new Error('materialization failed'));
    await approve(id, approver).expect(500);
    failing.mockRestore();
    const [draft] = await calendarsOf(unitId);
    expect(draft).toMatchObject({ state: 'draft', effective_from: today });
    const yesterdayC = await instance(unitId, addDays(today, -1), 'C');
    expect(new Date(yesterdayC.utc_end)).toEqual(
      new Date(`${today}T06:00:00+03:30`),
    );

    jest.useFakeTimers({
      now: new Date(`${next}T12:00:00+03:30`),
      doNotFake: [...REAL_TIMERS],
    });
    let body: ApprovalBody;
    try {
      const nextDayApprover = await env.unitUser(unitId, 'manager_approver');
      body = (await approve(id, nextDayApprover).expect(200))
        .body as ApprovalBody;
    } finally {
      jest.useRealTimers();
    }
    expect(body.calendar).toMatchObject({
      versionId: draft.id,
      effectiveFrom: next,
    });
    expect(await calendarsOf(unitId)).toEqual([
      { id: draft.id, state: 'published', effective_from: next },
    ]);
    const todayC = await instance(unitId, today, 'C');
    expect(new Date(todayC.utc_end)).toEqual(dayStart(next));
    await expectDailyFrom(unitId, draft.id, next);
    expect(
      await env.rows(`SELECT id FROM production_periods WHERE id = $1`, [
        shiftA,
      ]),
    ).toHaveLength(1);
  });

  it('409 SWITCH_CROSSES_CALCULATION when a period after the switch is calculated meanwhile; nothing changes, a retry starts after it', async () => {
    const unitId = await freshUnit();
    const yesterday = addDays(today, -1);
    const shiftC = await period(unitId, yesterday, 'C');
    const shiftA = await period(unitId, today, 'A');
    const { id, approver } = await approveDaily(unitId);
    const versions: CalendarVersionsService = env.app.get(
      CalendarVersionsService,
    );
    // a calculation lands after the switch was planned, before the approval writes anything
    const racing = jest
      .spyOn(versions, 'create')
      .mockImplementationOnce(
        async (context: RequestContext, input: NewCalendarVersion) => {
          await calculated(shiftA);
          racing.mockRestore();
          return versions.create(context, input);
        },
      );
    const refused = await approve(id, approver).expect(409);
    racing.mockRestore();
    expect((refused.body as { code: string }).code).toBe(
      'SWITCH_CROSSES_CALCULATION',
    );

    const sixAm = dayStart(today);
    expect(new Date((await instance(unitId, yesterday, 'C')).utc_end)).toEqual(
      sixAm,
    );
    const [old] = await env.rows<{ n: number }>(
      `SELECT count(*)::int AS n FROM shift_instances WHERE unit_id = $1 AND local_date = $2::date`,
      [unitId, today],
    );
    expect(old.n).toBe(3);
    const [periodC] = await env.rows<{ utc_end: Date }>(
      `SELECT utc_end FROM production_periods WHERE id = $1`,
      [shiftC],
    );
    expect(new Date(periodC.utc_end)).toEqual(sixAm);
    const calendars = await calendarsOf(unitId);
    expect(calendars.map((row) => row.state)).toEqual(['draft']);

    const body = (await approve(id, approver).expect(200)).body as ApprovalBody;
    expect(body.calendar).toMatchObject({
      versionId: calendars[0].id,
      effectiveFrom: addDays(today, 1),
    });
  });
});
