import { randomUUID } from 'crypto';
import { WORK_REMINDER_DEFAULT } from '../../src/domain/notifications/work-reminder-policy';
import { WorkReminderJob } from '../../src/notifications/work-reminder.job';
import { WorkReminderNotifier } from '../../src/notifications/work-reminder-notifier';
import { HDPE_REMINDERS } from '../fixtures/policies/hdpe-plant-rules';
import { PlanWorld } from './support/plan-world';
import { at } from './support/seed-event-world';
import { signToken } from './support/test-app';

interface Person {
  id: string;
  token: string;
}

/** Each plant's Extruder stop started 12:00 on 7 Oct; at 14:30 it has run 2 h 30 min. */
const STOP_START = at('12:00');
const AS_OF = at('14:30');
/** Commissioning backdate of the reminder versions, so they are in force on 7 Oct (approval alone takes effect now). */
const COMMISSIONED = '2026-10-01T00:00:00Z';
/** Plant C sorts before every random tenant id: the sweep (`ORDER BY t."id"`) reaches it first. */
const PLANT_C = '00000000-0000-4000-8000-000000000001';

/**
 * Decision 26 / C08 on real Postgres: the reminder timings are each plant's own approved `work_reminders` version.
 * Plant A (HDPE-TRAIN shape, unit A2 for Extruder1) keeps the 2 h long-stop default; plant B signs off 3 h. Each has
 * an open unplanned stop running 2 h 30 min at `AS_OF`. Plant C has no approved version: the sweep skips it and goes
 * on to the next plant. Every version is drafted by one manager approver and approved by another. Test data only.
 */
describe('work reminder timings per plant (6.6, decision 26)', () => {
  const env = new PlanWorld();
  env.plantRules = false;
  const people = new Map<string, { reza: Person; approver: Person }>();

  const rows = <T = unknown>(sql: string, params: unknown[] = []) =>
    env.harness.dataSource.query<T>(sql, params);

  const person = async (tenantId: string, role: string): Promise<Person> => {
    const id = randomUUID();
    await rows(
      `INSERT INTO users (id, name, email, password_hash, role, tenant_id) VALUES ($1, $2, $3, 'x', 'Operator', $4)`,
      [id, role, `${id}@test.local`, tenantId],
    );
    await rows(
      `INSERT INTO user_scopes (tenant_id, user_id, scope_kind, scope_id, role, row_version)
       VALUES ($1, $2, 'tenant', $1, $3, 1)`,
      [tenantId, id, role],
    );
    return {
      id,
      token: signToken(env.app, { userId: id, tenantId, role: 'Operator' }),
    };
  };

  const approveDraft = async (tenantId: string, body: object) => {
    const { reza, approver } = people.get(tenantId) as {
      reza: Person;
      approver: Person;
    };
    const drafted = await env
      .post(
        'work-reminder-policies',
        {
          ...body,
          effectiveFrom: COMMISSIONED,
          backdateReason: 'reminder timings of the plant',
        },
        reza.token,
      )
      .expect(201);
    const id = (drafted.body as { id: string }).id;
    await env
      .post(`policy-versions/${id}/approve`, {}, approver.token)
      .expect(200);
  };

  const notificationKinds = async (tenantId: string): Promise<string[]> =>
    (
      await rows<Array<{ kind: string }>>(
        `SELECT DISTINCT kind FROM user_notifications WHERE tenant_id = $1 ORDER BY kind`,
        [tenantId],
      )
    ).map((row) => row.kind);

  /**
   * The plant's one open unplanned stop from 12:00 (stopping impact: 7.5, D-P7-4); every other event of the plant is an
   * advisory.
   */
  const openStop = async (tenantId: string, eventId: string) => {
    await rows(
      `UPDATE production_events SET physical_type = 'advisory' WHERE tenant_id = $1`,
      [tenantId],
    );
    await rows(
      `UPDATE production_events SET physical_type = 'downtime', schedule_class = 'unplanned', physical_state = 'open',
              start_time = $2, end_time = NULL, impact_mode = 'full_stop' WHERE id = $1`,
      [eventId, STOP_START],
    );
  };

  beforeAll(async () => {
    await env.start();
    const { tenantA, tenantB, organizationId, events } = env.world;
    await rows(
      `INSERT INTO tenants (id, code, name, organization_id, is_active, timezone, calendar_system, week_start, weekend_days)
       VALUES ($1, 'PLANT-C', 'Plant C', $2, true, 'Asia/Tehran', 'persian', 'saturday', '{4,5}')`,
      [PLANT_C, organizationId],
    );
    for (const tenantId of [tenantA, tenantB, PLANT_C]) {
      people.set(tenantId, {
        reza: await person(tenantId, 'manager_approver'),
        approver: await person(tenantId, 'manager_approver'),
      });
      await person(tenantId, 'production_engineer'); // told of a long stop
    }
    await openStop(tenantA, events.e4);
    await openStop(tenantB, events.eB1);
  });

  afterAll(async () => {
    await env.stop();
  });

  it('two plants with different long-stop hours: A (2 h) is reminded, B (3 h) is not yet', async () => {
    const { tenantA, tenantB } = env.world;
    await approveDraft(tenantA, WORK_REMINDER_DEFAULT);
    await approveDraft(tenantB, HDPE_REMINDERS); // longStopHours 3
    const notifier = env.app.get(WorkReminderNotifier);
    await notifier.notify(tenantA, AS_OF);
    await notifier.notify(tenantB, AS_OF);
    expect(await notificationKinds(tenantA)).toContain('long_open_stop');
    expect(await notificationKinds(tenantB)).not.toContain('long_open_stop');
  });

  it('a plant without an approved reminders version gets no reminder and the sweep goes on to the next plant', async () => {
    const { tenantA } = env.world;
    await rows(`DELETE FROM user_notifications`);
    await expect(
      env.app.get(WorkReminderNotifier).notify(PLANT_C, AS_OF),
    ).resolves.toBe(0); // skipped, not an error
    await env.app.get(WorkReminderJob).sweep(AS_OF);
    expect(await notificationKinds(PLANT_C)).toEqual([]);
    expect(await notificationKinds(tenantA)).toContain('long_open_stop'); // after C in the sweep order
  });
});
