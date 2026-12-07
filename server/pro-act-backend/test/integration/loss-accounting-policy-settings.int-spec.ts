import { randomUUID } from 'crypto';
import { CalendarMaterializerService } from '../../src/calendar/calendar-materializer.service';
import { loadPlantClock } from '../../src/calendar/plant-clock.service';
import { SitesService } from '../../src/calendar/sites.service';
import { addDays } from '../../src/domain/calendar/wall-clock';
import { ActualsWorld } from './support/actuals-world';
import { storeMarkedDailyCalendar } from './support/legacy-calendar';

interface ApprovalBody {
  state: string;
  policy: { accountingProductId: string | null };
  calendar: {
    versionId: string;
    effectiveFrom: string;
    retired: number;
    kept: number;
  } | null;
}

interface PolicyFields {
  grain?: 'shift' | 'day';
  accountingProductId?: string;
}

/**
 * A version that follows an approved day-grain switch (3-shift site calendar, Asia/Tehran, day start 06:00,
 * daily calendar from tomorrow because today's shifts are calculated): settings only (same grain and scope)
 * adopt the published daily calendar; a different grain or accounting unit is refused (422
 * GRAIN_CHANGE_UNSUPPORTED, a follow-up). A version cannot name a day start at all: the calendar version in
 * force owns it (Task 1.5). Test data only.
 */
describe('loss accounting policy: a version after a day-grain switch', () => {
  const env = new ActualsWorld();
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

  /** A new unit with the site calendar's instances around today, or its stored marked daily calendar's. */
  async function freshUnit(daily?: { dayStart: string }): Promise<string> {
    const id = randomUUID();
    await env.rows(
      `INSERT INTO units (id, code, name, tenant_id, organization_id) VALUES ($1, $2, $2, $3, $4)`,
      [id, `st-${id.slice(0, 8)}`, env.world.tenantA, env.world.organizationId],
    );
    const site = await env.app.get(SitesService).defaultSite(env.world.tenantA);
    if (daily) {
      const start = { effectiveFrom: addDays(today, -5), ...daily };
      const manager = env.harness.dataSource.manager;
      await storeMarkedDailyCalendar(manager, site, id, start);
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

  /** The period of a shift instance of the unit (created from the instance when missing). */
  async function period(
    unitId: string,
    localDate: string,
    shift: string,
  ): Promise<string> {
    await env.rows(
      `INSERT INTO production_periods (tenant_id, row_version, unit_id, shift_instance_id, calendar_version_id,
              utc_start, utc_end, local_date, shift_name)
       SELECT si.tenant_id, 1, si.unit_id, si.id, si.calendar_version_id, si.utc_start, si.utc_end, si.local_date, si.shift_name
         FROM shift_instances si WHERE si.unit_id = $1 AND si.local_date = $2::date AND si.shift_name = $3
          AND NOT EXISTS (SELECT 1 FROM production_periods p WHERE p.shift_instance_id = si.id)`,
      [unitId, localDate, shift],
    );
    const [row] = await env.rows<{ id: string }>(
      `SELECT p.id FROM production_periods p JOIN shift_instances si ON si.id = p.shift_instance_id
        WHERE si.unit_id = $1 AND si.local_date = $2::date AND si.shift_name = $3`,
      [unitId, localDate, shift],
    );
    return row.id;
  }

  const calculated = (periodId: string) =>
    env.rows(
      `INSERT INTO actuals_runs (tenant_id, row_version, period_id, trigger, input_hash, engine_version, policy_versions, computed_at)
       VALUES ($1, 1, $2, 'test', 'h', 't', '{}', now())`,
      [env.world.tenantA, periodId],
    );

  const calendarsOf = (unitId: string) =>
    env.rows<{ id: string; state: string; effective_from: string }>(
      `SELECT id, state, to_char(effective_from, 'YYYY-MM-DD') AS effective_from
         FROM calendar_versions WHERE unit_id = $1 ORDER BY version`,
      [unitId],
    );

  /** Drafts a day-grain version for the unit, approves it as another user and expects the status. */
  async function approveDay(
    unitId: string,
    status: number,
    fields: PolicyFields = {},
  ): Promise<ApprovalBody & { code?: string; message?: string }> {
    const author = await env.unitUser(unitId, 'integration_admin');
    const approver = await env.unitUser(unitId, 'manager_approver');
    const draft = await env
      .post(
        'loss-accounting/versions',
        {
          unitId,
          grain: 'day',
          lossBasis: 'declared',
          ...fields,
        },
        author,
      )
      .expect(201);
    const id = (draft.body as { id: string }).id;
    const res = await env.post(
      `loss-accounting/versions/${id}/approve`,
      {},
      approver,
    );
    expect({ status: res.status, body: res.body as unknown }).toMatchObject({
      status,
    });
    return res.body as ApprovalBody;
  }

  /** Today's A and B calculated: the switch lands on tomorrow. */
  async function switchedFromTomorrow(unitId: string): Promise<string> {
    await calculated(await period(unitId, today, 'A'));
    await calculated(await period(unitId, today, 'B'));
    const body = await approveDay(unitId, 200);
    expect(body.calendar?.effectiveFrom).toBe(addDays(today, 1));
    return body.calendar?.versionId ?? '';
  }

  it('a version changing only the accounting product adopts the daily calendar that starts tomorrow', async () => {
    const unitId = await freshUnit();
    const next = addDays(today, 1);
    const dailyId = await switchedFromTomorrow(unitId);
    // tomorrow's daily period already approved: a fresh switch from today would be refused (422)
    const tomorrow = await period(unitId, next, 'Day');
    await env.rows(
      `INSERT INTO accounting_revisions (tenant_id, row_version, period_id, revision, lifecycle)
       VALUES ($1, 1, $2, 1, 'approved')`,
      [env.world.tenantA, tomorrow],
    );

    const body = await approveDay(unitId, 200, {
      accountingProductId: env.products.p1,
    });
    expect(body.state).toBe('approved');
    expect(body.policy.accountingProductId).toBe(env.products.p1);
    expect(body.calendar).toMatchObject({
      versionId: dailyId,
      effectiveFrom: next,
    });
    expect(await calendarsOf(unitId)).toEqual([
      { id: dailyId, state: 'published', effective_from: next },
    ]);
    const kept = await env.rows(
      `SELECT id FROM production_periods WHERE id = $1`,
      [tomorrow],
    );
    expect(kept).toHaveLength(1);
  });

  it('a version naming a day start is refused at the boundary (422 VALIDATION_FAILED): the calendar owns it (Task 1.5)', async () => {
    const unitId = await freshUnit();
    const firstId = await switchedFromTomorrow(unitId);
    const author = await env.unitUser(unitId, 'integration_admin');
    const refused = await env
      .post(
        'loss-accounting/versions',
        { unitId, grain: 'day', dayStart: '06:00', lossBasis: 'declared' },
        author,
      )
      .expect(422);
    const body = refused.body as {
      code: string;
      fieldErrors: Array<{ field: string }>;
    };
    expect(body.code).toBe('VALIDATION_FAILED');
    expect(body.fieldErrors.map((error) => error.field)).toEqual(['dayStart']);
    expect(await calendarsOf(unitId)).toEqual([
      { id: firstId, state: 'published', effective_from: addDays(today, 1) },
    ]);
  });

  it('back to shifts is refused: GRAIN_CHANGE_UNSUPPORTED', async () => {
    const unitId = await freshUnit();
    await switchedFromTomorrow(unitId);
    const shift = await approveDay(unitId, 422, { grain: 'shift' });
    expect(shift.code).toBe('GRAIN_CHANGE_UNSUPPORTED');
  });

  it('HDPE-like: a settings-only version adopts the stored 00:00 daily calendar under the 06:00 site; no new calendar, no period cut (fix round 1)', async () => {
    // Extruder1's daily calendar (00:00) and its approved day-grain policy, stored before Task 1.5
    const unitId = await freshUnit({ dayStart: '00:00' });
    const [daily] = await calendarsOf(unitId);
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2, 1, $3::jsonb, $4::date, now())`,
      [
        env.world.tenantA,
        unitId,
        JSON.stringify({
          grain: 'day',
          dayStart: '00:00',
          lossBasis: 'declared',
        }),
        addDays(today, -5),
      ],
    );
    const yesterday = await period(unitId, addDays(today, -1), 'Day');
    await calculated(yesterday);
    const before = await env.rows<{ id: string; utc_end: Date }>(
      `SELECT id, utc_end FROM production_periods WHERE unit_id = $1 ORDER BY utc_start`,
      [unitId],
    );

    const body = await approveDay(unitId, 200, {
      accountingProductId: env.products.p1,
    });
    expect(body.calendar).toMatchObject({
      versionId: daily.id,
      effectiveFrom: daily.effective_from,
      retired: 0,
    });
    expect(await calendarsOf(unitId)).toEqual([daily]);
    const after = await env.rows<{ id: string; utc_end: Date }>(
      `SELECT id, utc_end FROM production_periods WHERE id = ANY($1::uuid[]) ORDER BY utc_start`,
      [before.map((row) => row.id)],
    );
    expect(after).toEqual(before);
  });
});
