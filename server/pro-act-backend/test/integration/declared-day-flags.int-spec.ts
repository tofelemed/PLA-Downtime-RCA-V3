import { GATEWAY_DECLARED_FROM } from '../fixtures/cadence/hdpe-cadence';
import { TOPIC } from '../fixtures/mqtt/gateway';
import {
  approvedCadence,
  declaredPlant,
  tenantUser,
} from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

interface ItemRow {
  id: string;
  kind: string;
  state: string;
}

const DAILY_4NOV = 'pla:MRN-HDPE-EXT1-PLA-20261104-DAILY';

/**
 * P4 4.7 (I10, R2, A25, A26): declared-day review items and the one-click "Account this day per day". HDPE-TRAIN
 * (Day/Night from 06:00 Asia/Tehran), a plant-wide declared version from 31 Oct, Extruder1 on a shift cadence from
 * 1 Nov; periods of 4–5 Nov materialised. The cases build on each other in order. Test data only.
 */
describe('declared day flags and account this day per day (4.7)', () => {
  const env = new GatewayWorld();
  let approver = '';

  const rowIdOf = async (eventId: string) => (await env.events(eventId))[0].id;
  const itemsOf = (eventId: string) =>
    env.rows<ItemRow>(
      `SELECT i.id, i.kind::text AS kind, i.state::text AS state
         FROM event_review_items i JOIN production_events e ON e.id = i.event_id
        WHERE e.event_id = $1 ORDER BY i.created_at, i.id`,
      [eventId],
    );
  const openItem = async (eventId: string, kind: string) =>
    (await itemsOf(eventId)).filter(
      (item) => item.kind === kind && item.state === 'open',
    );
  const itemById = async (id: string) =>
    (
      await env.rows<ItemRow>(
        `SELECT id, kind::text AS kind, state::text AS state FROM event_review_items WHERE id = $1`,
        [id],
      )
    )[0];
  const periodsOn = (date: string) =>
    env.rows<{ id: string }>(
      `SELECT id FROM current_production_periods WHERE unit_id = $1 AND local_date = $2::date ORDER BY utc_start`,
      [env.extruder1, date],
    );
  /** No plan covers November 2026 here: each period gets its product slice by SQL, then a recompute. */
  const recalculateDay = async (date: string) => {
    const periods = await periodsOn(date);
    for (const { id } of periods) {
      await env.rows(
        `INSERT INTO period_product_slices (tenant_id, row_version, period_id, product_id, source, window_from, window_to)
         SELECT p.tenant_id, 1, p.id, $2, 'profile_default', p.utc_start, p.utc_end FROM production_periods p
          WHERE p.id = $1
            AND NOT EXISTS (SELECT 1 FROM period_product_slices s WHERE s.period_id = p.id AND s.superseded_at IS NULL)`,
        [id, env.products.p1],
      );
      await env.post(`production-periods/${id}/recompute`, {}).expect(202);
    }
    await env.settle();
    return Promise.all(
      periods.map(async ({ id }) => {
        const body = await env.accounting(id);
        return body.data.totals.find((t) => t.ledger === 'plan');
      }),
    );
  };

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    await declaredPlant(env, GATEWAY_DECLARED_FROM);
    approver = await tenantUser(env, 'manager_approver');
    await approvedCadence(env, env.extruder1, [
      { fromDate: '2026-11-01', grain: 'shift' },
    ]);
    await env.materialize(
      [env.extruder1],
      '2026-11-04T02:30:00Z',
      '2026-11-06T02:30:00Z',
    );
  }, 600_000);
  afterAll(() => env.stop());

  it('R2: sample 2 on a shift-cadence day is flagged; a second person approving "account this day per day" books 672 / 618 t on one day period', async () => {
    await env.deliver(TOPIC.pla, env.fresh(2));
    const [item] = await openItem(DAILY_4NOV, 'declared_grain_mismatch');
    expect(item).toBeDefined();
    const shifts = await recalculateDay('2026-11-04');
    expect(shifts.map((t) => t?.flags)).toEqual([
      expect.arrayContaining([
        'declared_loss_missing',
        'declared_grain_mismatch',
      ]),
      expect.arrayContaining([
        'declared_loss_missing',
        'declared_grain_mismatch',
      ]),
    ]);
    const request = await env
      .post('unit-period-grains', {
        unitId: env.extruder1,
        fromDate: '2026-11-04',
        grain: 'day',
        untilDate: '2026-11-05',
        reason:
          'Account 2026-11-04 per day: MRN-HDPE-EXT1-PLA-20261104-DAILY is a daily total',
        reviewItemId: item.id,
      })
      .expect(201);
    const { requestId } = request.body as { requestId: string };
    await env
      .post(`unit-period-grains/requests/${requestId}/approve`, {}, approver)
      .expect(200);
    expect((await itemById(item.id)).state).toBe('accepted_source');
    const [day] = await recalculateDay('2026-11-04');
    expect(day).toMatchObject({ target: '672', actual: '618' });
    expect(day?.flags).toContain('declared_actual_estimated');
    expect(day?.flags).not.toContain('declared_grain_mismatch');
  });

  it('a reviewItemId that is not an open grain item of the unit is 422 INVALID_REFERENCE', async () => {
    const [resolved] = await openItem(DAILY_4NOV, 'declared_grain_mismatch');
    expect(resolved).toBeUndefined();
    const [item] = await itemsOf(DAILY_4NOV);
    const res = await env
      .post('unit-period-grains', {
        unitId: env.extruder1,
        fromDate: '2026-11-05',
        grain: 'day',
        untilDate: '2026-11-06',
        reason: 'test',
        reviewItemId: item.id,
      })
      .expect(422);
    expect(res.body).toMatchObject({ code: 'INVALID_REFERENCE' });
  });

  it('a day message stored before its periods exist gets its grain item when the periods are materialised (A25)', async () => {
    const eventId = 'MRN-HDPE-EXT1-PLA-20261103-DAILY';
    await env.deliver(
      TOPIC.pla,
      env.fresh(2, {
        event_id: eventId,
        production_date: '2026-11-03',
        period_start: '2026-11-03T02:30:00Z',
        period_end: '2026-11-04T02:30:00Z',
      }),
    );
    expect(await openItem(`pla:${eventId}`, 'declared_grain_mismatch')).toEqual(
      [],
    );
    await env.materialize(
      [env.extruder1],
      '2026-11-03T02:30:00Z',
      '2026-11-04T02:30:00Z',
    );
    expect(
      await openItem(`pla:${eventId}`, 'declared_grain_mismatch'),
    ).toHaveLength(1);
  });

  it('unknown shift Swing, the OT midnight window and a stop dated a day off raise their items; each can be dismissed', async () => {
    const swing = 'MRN-HDPE-EXT1-PLA-20261103-SHIFT-SWING';
    await env.deliver(
      TOPIC.pla,
      env.fresh(1, { event_id: swing, shift_name: 'Swing' }),
    );
    const [unknownShift] = await openItem(
      `pla:${swing}`,
      'declared_unknown_shift',
    );
    expect(unknownShift).toBeDefined();
    const midnight = 'MRN-HDPE-EXT1-PLA-20261104-DAILY-OT';
    await env.deliver(
      TOPIC.pla,
      env.fresh(2, {
        event_id: midnight,
        period_start: '2026-11-03T20:30:00Z',
        period_end: '2026-11-04T20:30:00Z',
      }),
    );
    const [window] = await openItem(
      `pla:${midnight}`,
      'declared_date_window_mismatch',
    );
    expect(window).toBeDefined();
    await env.deliver(
      TOPIC.downtime,
      env.fresh(4, { production_date: '2026-11-02' }),
    );
    const stop = 'downtime:MRN-HDPE-EXT1-DT-20261103T1205Z';
    const [stopRow] = await env.rows<{ d: string }>(
      `SELECT to_char(production_date, 'YYYY-MM-DD') AS d FROM production_events WHERE id = $1`,
      [await rowIdOf(stop)],
    );
    expect(stopRow.d).toBe('2026-11-03');
    const [dateItem] = await openItem(stop, 'production_date_mismatch');
    expect(dateItem).toBeDefined();
    for (const item of [unknownShift, window, dateItem]) {
      await env
        .post(`event-review-items/${item.id}/resolve`, { decision: 'dismiss' })
        .expect(200);
      expect((await itemById(item.id)).state).toBe('dismissed');
    }
  });
});
