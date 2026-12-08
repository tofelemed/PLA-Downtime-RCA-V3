import { ApiError, CalendarWorld } from './support/calendar-world';

/** Only `Date` is faked: timers stay real for the HTTP client and the database pool. */
const REAL_TIMERS = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;

interface RotationBody {
  id: string;
  crewId: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  started: boolean;
  rowVersion: number;
}

interface OverlapError extends ApiError {
  details: {
    clashes: Array<{ localDate: string; shiftName: string; crewId: string }>;
  };
}

/** HDPE-TRAIN shifts: Day 06:00–18:00, Night 18:00–06:00 Tehran. */
const DAY_NIGHT = {
  operationalDayStart: '06:00',
  shiftTemplates: [
    { name: 'Day', startLocal: '06:00', endLocal: '18:00' },
    { name: 'Night', startLocal: '18:00', endLocal: '06:00' },
  ],
};

/** HDPE crews (P4 4.11a): one 8-day cycle, crews A–D anchored on 1, 3, 5, 7 Nov. */
const CYCLE = ['Day', 'Day', 'Night', 'Night', null, null, null, null];
const pattern = (anchorDate: string) => ({ anchorDate, cycle: CYCLE });

/**
 * P7 7.2b (T10, D-P7-2): crew rotations can be ended at any time, changed and deleted only before they start,
 * and overlaps are refused. Clock 2026-11-04T00:00:00Z = 03:30 Tehran on 4 Nov → operational date 3 Nov.
 */
describe('crew rotations: change, delete, overlap (7.2b, T10)', () => {
  const env = new CalendarWorld();
  const crews: Record<string, string> = {};
  const rotations: Record<string, RotationBody> = {};

  const addCrew = async (name: string): Promise<string> =>
    ((await env.post('crews', { name }).expect(201)).body as { id: string }).id;
  const addRotation = (crew: string, from: string, to: string | null = null) =>
    env.post('crew-rotations', {
      crewId: crews[crew],
      pattern: pattern(crew === 'E' ? '2026-11-01' : from),
      effectiveFrom: from,
      effectiveTo: to,
    });
  const crewOn = async (date: string, shift: string) =>
    (
      await env.rows<{ crew_id: string | null }>(
        `SELECT crew_id FROM shift_instances WHERE unit_id = $1 AND local_date = $2 AND shift_name = $3`,
        [env.world.unitA1, date, shift],
      )
    )[0]?.crew_id;

  beforeAll(async () => {
    await env.start();
    jest.useFakeTimers({
      now: new Date('2026-11-04T00:00:00Z'),
      doNotFake: [...REAL_TIMERS],
    });
    await env.setPlantZone(env.world.tenantA, 'Asia/Tehran');
    for (const [name, anchor] of [
      ['A', '2026-11-01'],
      ['B', '2026-11-03'],
      ['C', '2026-11-05'],
      ['D', '2026-11-07'],
    ]) {
      crews[name] = await addCrew(`Crew ${name}`);
      rotations[name] = (
        (await addRotation(name, anchor).expect(201)).body as {
          rotation: RotationBody;
        }
      ).rotation;
    }
    crews.E = await addCrew('Crew E');
    // published after the rotations, so the publication assigns crews from 25 Oct on
    await env.publish({ ...DAY_NIGHT, effectiveFrom: '2026-10-25' });
  });

  afterAll(async () => {
    jest.useRealTimers();
    await env.stop();
  });

  it('the four HDPE rotations were accepted and name the crews of 3 Nov', async () => {
    expect(await crewOn('2026-11-03', 'Day')).toBe(crews.B);
    expect(await crewOn('2026-11-03', 'Night')).toBe(crews.A);
  });

  it('a second rotation of crew A over its dates is 409 CREW_ROTATION_OVERLAP (exclusion)', async () => {
    const res = await env
      .post('crew-rotations', {
        crewId: crews.A,
        pattern: pattern('2026-11-20'),
        effectiveFrom: '2026-11-20',
      })
      .expect(409);
    expect((res.body as ApiError).code).toBe('CREW_ROTATION_OVERLAP');
    await expect(
      env.rows(
        `INSERT INTO crew_rotations (tenant_id, crew_id, pattern, effective_from, row_version)
         VALUES ($1, $2, '{"anchorDate":"2026-11-20","cycle":["Day"]}', '2026-11-20', 1)`,
        [env.world.tenantA, crews.A],
      ),
    ).rejects.toThrow(/EX_crew_rotations_crew_no_overlap/);
  });

  it("crew E with crew A's pattern from 9 Nov is 409 naming 2026-11-09 Day (A is off 5–8 Nov)", async () => {
    const res = await addRotation('E', '2026-11-09').expect(409);
    const body = res.body as OverlapError;
    expect(body.code).toBe('CREW_ROTATION_OVERLAP');
    expect(body.details.clashes[0]).toMatchObject({
      localDate: '2026-11-09',
      shiftName: 'Day',
      crewId: crews.A,
    });
  });

  it('PATCH effectiveTo = 2026-11-06 ends crew A; its 9 Nov Day instance gets crew_id NULL; 3 and 4 Nov Night keep crew A', async () => {
    const a = rotations.A;
    const early = await env
      .patch(
        `crew-rotations/${a.id}`,
        { effectiveTo: '2026-11-03' },
        `"${a.rowVersion}"`,
      )
      .expect(422);
    expect((early.body as ApiError).code).toBe('INVALID_EFFECTIVE_DATES');
    const res = await env
      .patch(
        `crew-rotations/${a.id}`,
        { effectiveTo: '2026-11-06' },
        `"${a.rowVersion}"`,
      )
      .expect(200);
    rotations.A = (res.body as { rotation: RotationBody }).rotation;
    expect(rotations.A).toMatchObject({
      effectiveTo: '2026-11-06',
      started: true,
    });
    expect(await crewOn('2026-11-09', 'Day')).toBeNull();
    expect(await crewOn('2026-11-03', 'Night')).toBe(crews.A);
    expect(await crewOn('2026-11-04', 'Night')).toBe(crews.A);
  });

  it('PATCH pattern of a started rotation is 409 ROTATION_STARTED; DELETE of a started one too; DELETE before start is 204', async () => {
    const a = rotations.A;
    const patched = await env
      .patch(
        `crew-rotations/${a.id}`,
        { pattern: pattern('2026-11-02') },
        `"${a.rowVersion}"`,
      )
      .expect(409);
    expect((patched.body as ApiError).code).toBe('ROTATION_STARTED');
    const deleted = await env
      .http()
      .delete(`/api/v2/crew-rotations/${a.id}`)
      .set('Authorization', `Bearer ${env.admin}`)
      .expect(409);
    expect((deleted.body as ApiError).code).toBe('ROTATION_STARTED');
    const future = (
      (await addRotation('E', '2026-11-10', '2026-11-20').expect(201)).body as {
        rotation: RotationBody;
      }
    ).rotation;
    expect(future.started).toBe(false);
    await env
      .http()
      .delete(`/api/v2/crew-rotations/${future.id}`)
      .set('Authorization', `Bearer ${env.analyst}`)
      .expect(403);
    await env
      .http()
      .delete(`/api/v2/crew-rotations/${future.id}`)
      .set('Authorization', `Bearer ${env.admin}`)
      .expect(204);
    expect(await crewOn('2026-11-10', 'Day')).toBeNull();
  });

  it('the view says started: true for crew A and false for a rotation from 10 Nov; PATCH effectiveTo: null removes the 20 Nov end of a rotation when nothing overlaps', async () => {
    rotations.E = (
      (await addRotation('E', '2026-11-10', '2026-11-20').expect(201)).body as {
        rotation: RotationBody;
      }
    ).rotation;
    const listed = (
      (await env.get('crew-rotations?limit=200').expect(200)).body as {
        items: RotationBody[];
      }
    ).items;
    const startedOf = (id: string) => listed.find((r) => r.id === id)?.started;
    expect([startedOf(rotations.A.id), startedOf(rotations.E.id)]).toEqual([
      true,
      false,
    ]);
    const res = await env
      .patch(
        `crew-rotations/${rotations.E.id}`,
        { effectiveTo: null },
        `"${rotations.E.rowVersion}"`,
      )
      .expect(200);
    const reopened = (res.body as { rotation: RotationBody }).rotation;
    expect(reopened.effectiveTo).toBeNull();
    expect(await crewOn('2026-11-10', 'Day')).toBe(crews.E);
  });

  it('stale If-Match is 412', async () => {
    const res = await env
      .patch(
        `crew-rotations/${rotations.E.id}`,
        { effectiveTo: '2026-11-30' },
        `"${rotations.E.rowVersion}"`,
      )
      .expect(412);
    expect((res.body as ApiError).code).toBe('STALE_REVISION');
  });

  it('a482c0d6: a rotation stored before 7.2b that clashes (crew F on the pattern of crew B, written by SQL) can still be ended earlier: 200, not 409', async () => {
    crews.F = await addCrew('Crew F');
    const [stored] = await env.rows<{ id: string }>(
      `INSERT INTO crew_rotations (tenant_id, crew_id, pattern, effective_from, row_version)
       VALUES ($1, $2, $3::jsonb, '2026-11-03', 1) RETURNING id`,
      [env.world.tenantA, crews.F, JSON.stringify(pattern('2026-11-03'))],
    );
    const res = await env
      .patch(
        `crew-rotations/${stored.id}`,
        { effectiveTo: '2026-11-12' },
        '"1"',
      )
      .expect(200);
    expect((res.body as { rotation: RotationBody }).rotation).toMatchObject({
      effectiveTo: '2026-11-12',
      started: true,
    });
  });

  it('b1a485f5: a change or delete of a rotation another request deletes while it waits for the plant calendar lock is 404 NOT_FOUND, not 500', async () => {
    crews.G = await addCrew('Crew G');
    // crew A's slots are free from 7 Nov (A ends 6 Nov) until E takes its pattern on 10 Nov
    const future = () =>
      env
        .post('crew-rotations', {
          crewId: crews.G,
          pattern: pattern('2026-11-01'),
          effectiveFrom: '2026-11-07',
          effectiveTo: '2026-11-10',
        })
        .expect(201)
        .then((r) => (r.body as { rotation: RotationBody }).rotation);
    const racedByDelete = async (
      rotation: RotationBody,
      send: () => Promise<{ status: number; body: unknown }>,
    ) => {
      const holder = env.harness.dataSource.createQueryRunner();
      await holder.connect();
      await holder.startTransaction();
      await holder.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        `calendar_day_start:${env.world.tenantA}`,
      ]);
      const sent = send();
      await waitForLockWaiter();
      await holder.query('DELETE FROM crew_rotations WHERE id = $1', [
        rotation.id,
      ]);
      await holder.commitTransaction();
      await holder.release();
      return sent;
    };
    const waitForLockWaiter = async () => {
      for (let tries = 0; tries < 200; tries += 1) {
        const [row] = await env.rows<{ waiting: number }>(
          `SELECT count(*)::int AS waiting FROM pg_locks WHERE locktype = 'advisory' AND NOT granted`,
        );
        if (row.waiting > 0) return;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error('the request never waited for the plant calendar lock');
    };
    const changed = await future();
    const patch = await racedByDelete(changed, () =>
      env
        .patch(
          `crew-rotations/${changed.id}`,
          { effectiveTo: '2026-11-09' },
          `"${changed.rowVersion}"`,
        )
        .then((r) => r),
    );
    expect([patch.status, (patch.body as ApiError).code]).toEqual([
      404,
      'NOT_FOUND',
    ]);
    const deleted = await future();
    const remove = await racedByDelete(deleted, () =>
      env
        .http()
        .delete(`/api/v2/crew-rotations/${deleted.id}`)
        .set('Authorization', `Bearer ${env.admin}`)
        .then((r) => r),
    );
    expect([remove.status, (remove.body as ApiError).code]).toEqual([
      404,
      'NOT_FOUND',
    ]);
  });
});
