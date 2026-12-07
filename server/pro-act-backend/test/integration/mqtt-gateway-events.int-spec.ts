import {
  contractSample,
  TOPIC,
  withPublishedAt,
} from '../fixtures/mqtt/gateway';
import { GatewayWorld } from './support/gateway-world';

const SHIFT_DAY = 'pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY';
const DAILY = 'pla:MRN-HDPE-EXT1-PLA-20261104-DAILY';
const EXT1_STOP = 'downtime:MRN-HDPE-EXT1-DT-20261103T1205Z';
const POLY1_STOP = 'downtime:MRN-HDPE-POLY1-DT-20261104T0550Z';

const minutesAfterNow = (minutes: number) =>
  new Date(GatewayWorld.WORLD_NOW.getTime() + minutes * 60_000);

/**
 * P3 3.3b, isolated proact_p3_test, `LEGACY_INTAKE_ENABLED` at its default (off): `pla_declared` and `downtime_stop`
 * messages of contract 1.0 (06 §3.1, §3.2) become declared production losses and stops on the HDPE-TRAIN units,
 * revised by higher revisions, retracted by `CANCELLED`, scoped by connection (I03), and judged against the revision
 * and content stored on the event (P3-2). The cases build on each other in order.
 */
describe('MQTT gateway PLA and downtime events (P3 3.3b)', () => {
  const env = new GatewayWorld();

  // the accounting world runs every migration and seeds plans, profiles and a calendar: close to 300 s on a busy host
  beforeAll(() => env.start(), 600_000);
  afterAll(() => env.stop());

  it('sample 1 becomes one declared loss of 14.6 t on Extruder1 for the Day shift', async () => {
    const { outcome } = await env.deliver(TOPIC.pla, env.fresh(1));
    expect(outcome).toMatchObject({
      result: { status: 'applied', outcome: 'created' },
    });
    const [e, ...others] = await env.events(SHIFT_DAY);
    expect(others).toEqual([]);
    expect(e).toMatchObject({
      unit_id: env.extruder1,
      physical_type: 'production_loss',
      quantity: 14.6,
      quantity_uom: 't',
      source_event_revision: 1,
      source_connection_id: env.connection,
      start_time: new Date('2026-11-03T02:30:00Z'),
      end_time: new Date('2026-11-03T14:30:00Z'),
      declared_figures: expect.objectContaining({
        planned: 336,
        actual: 321.4,
        shortfall: 14.6,
        sourceStatus: 'DETECTED',
        measurementQuality: 'GOOD',
      }) as unknown,
    });
    expect(await env.latestSourceFacts(e.id)).toMatchObject({
      productionDate: '2026-11-03',
      shiftName: 'Day',
      cadence: 'shift',
      productCode: 'HD5502',
    });
    // 4.1 (I10): the message's production date and canonical shift on the row
    expect(
      await env.rows(
        `SELECT to_char(production_date, 'YYYY-MM-DD') AS production_date, shift_name FROM production_events WHERE id = $1`,
        [e.id],
      ),
    ).toEqual([{ production_date: '2026-11-03', shift_name: 'Day' }]);
  });

  it('sample 3 revises it to 12.8 t CONFIRMED (revision 2)', async () => {
    const { outcome } = await env.deliver(TOPIC.pla, env.fresh(3));
    expect(outcome).toMatchObject({
      result: { status: 'applied', outcome: 'updated' },
    });
    const [e, ...others] = await env.events(SHIFT_DAY);
    expect(others).toEqual([]);
    expect(e).toMatchObject({
      quantity: 12.8,
      source_event_revision: 2,
      declared_figures: expect.objectContaining({
        actual: 323.2,
        shortfall: 12.8,
        sourceStatus: 'CONFIRMED',
        piSource: null,
      }) as unknown,
    });
  });

  it('sample 2 is a 672 t day plan with the weigher fault kept', async () => {
    await env.deliver(TOPIC.pla, env.fresh(2));
    const [e] = await env.events(DAILY);
    expect(e).toMatchObject({
      start_time: new Date('2026-11-04T02:30:00Z'),
      end_time: new Date('2026-11-05T02:30:00Z'),
      quantity: 54,
      declared_figures: expect.objectContaining({
        planned: 672,
        measurementQuality: 'SUBSTITUTED',
        weigherFault: true,
        qualityNote: expect.stringContaining('WIT-1001') as string,
      }) as unknown,
    });
    expect(await env.latestSourceFacts(e.id)).toMatchObject({
      cadence: 'day',
      shiftName: null,
      reasonSplit: [
        { reasonCode: 'FEED-STARVED', share: 0.5 },
        { reasonCode: 'PROC-SCREEN', share: 0.35 },
      ],
    });
  });

  it('a CANCELLED revision retracts the event; a negative shortfall is stored as quantity 0', async () => {
    await env.deliver(
      TOPIC.pla,
      env.fresh(1, { event_revision: 4, status: 'CANCELLED' }),
    );
    const [cancelled] = await env.events(SHIFT_DAY);
    expect([
      cancelled.retracted_at !== null,
      cancelled.source_event_revision,
    ]).toEqual([true, 4]);
    const unknown = await env.deliver(
      TOPIC.pla,
      env.fresh(1, {
        event_id: 'MRN-HDPE-EXT1-PLA-20261106-SHIFT-DAY',
        status: 'CANCELLED',
      }),
    );
    expect(unknown.outcome).toMatchObject({
      result: { status: 'applied', outcome: 'cancelled_unknown' },
    });
    expect(
      await env.events('pla:MRN-HDPE-EXT1-PLA-20261106-SHIFT-DAY'),
    ).toEqual([]);
    await env.deliver(
      TOPIC.pla,
      env.fresh(1, {
        event_id: 'MRN-HDPE-EXT1-PLA-20261105-SHIFT-DAY',
        production_date: '2026-11-05',
        period_start: '2026-11-05T02:30:00Z',
        period_end: '2026-11-05T14:30:00Z',
        actual_good: { value: 340, uom: 't' },
        shortfall: { value: -4, uom: 't' },
        reasons: undefined,
      }),
    );
    expect(
      (await env.events('pla:MRN-HDPE-EXT1-PLA-20261105-SHIFT-DAY'))[0],
    ).toMatchObject({
      quantity: 0,
      declared_figures: expect.objectContaining({ shortfall: -4 }) as unknown,
    });
  });

  it('samples 4 and 7: an open coded stop on EXT1-GP and an open uncoded stop on POLY1', async () => {
    await env.deliver(TOPIC.downtime, env.fresh(4));
    await env.deliver(TOPIC.downtime, env.fresh(7));
    const [stop] = await env.events(EXT1_STOP);
    expect(stop).toMatchObject({
      unit_id: env.extruder1,
      physical_type: 'downtime',
      asset_id: env.world.assetA1,
      reason_code_id: env.reasons['MECH-VIBRATION'],
      impact_mode: 'full_stop',
      schedule_class: 'unplanned',
      start_time: new Date('2026-11-03T12:05:03Z'),
      end_time: null,
      source_event_revision: 1,
    });
    expect(await env.latestSourceFacts(stop.id)).toMatchObject({
      reason: 'MECH-VIBRATION',
      productionDate: '2026-11-03',
      piSource: expect.objectContaining({
        eventFrameId: 'a71c0d52-4e9b-4c3a-8f16-2b7e93d0c58a',
      }) as unknown,
    });
    const [uncoded] = await env.events(POLY1_STOP);
    expect(uncoded).toMatchObject({
      unit_id: env.poly1,
      asset_id: null,
      reason_code_id: null,
      coding_state: 'uncoded',
      schedule_class: 'unknown',
      end_time: null,
    });
  });

  it('the same event id from a second site (connection B) is its own stop; connection A keeps its own (I03)', async () => {
    const { outcome } = await env.deliver(TOPIC.downtime, env.fresh(5), {
      connectionId: env.connectionB,
    });
    expect(outcome).toMatchObject({
      result: { status: 'applied', outcome: 'created' },
    });
    const stops = await env.events(EXT1_STOP);
    expect(
      stops.map((s) => [
        s.source_connection_id,
        s.source_event_revision,
        s.end_time,
      ]),
    ).toEqual([
      [env.connection, 1, null],
      [env.connectionB, 2, new Date('2026-11-03T12:32:03Z')],
    ]);
  });

  it('a lower revision published later is out_of_order; the same revision with other content is order_conflict', async () => {
    // since 3.5 intake orders a gateway source object by its revision first (06 §4.3): the late lower revision is kept
    // raw as `stale` (no normalization), the same revision with other content is quarantined order_conflict at intake;
    // each carries other content than what was stored before (a restamped copy keeps its message id: a duplicate)
    const stop = { event_id: 'MRN-HDPE-EXT1-DT-20261103T1205Z-B' };
    await env.deliver(TOPIC.downtime, env.fresh(4, stop));
    await env.deliver(TOPIC.downtime, env.fresh(5, stop));
    const late = await env.deliver(
      TOPIC.downtime,
      withPublishedAt(
        { ...contractSample(4), ...stop, description: 'late first revision' },
        minutesAfterNow(1),
      ),
    );
    expect(late.outcome).toBeNull();
    const changed = await env.deliver(
      TOPIC.downtime,
      withPublishedAt(
        { ...contractSample(5), ...stop, end_time: '2026-11-03T12:40:03Z' },
        minutesAfterNow(2),
      ),
    );
    expect(changed.outcome).toBeNull();
    expect(await env.rawOutcomes(`downtime:${stop.event_id}`)).toEqual([
      'accepted',
      'revision',
      'stale',
      'conflict',
    ]);
    const [event, ...others] = await env.events(`downtime:${stop.event_id}`);
    expect(others).toEqual([]);
    expect(event).toMatchObject({
      end_time: new Date('2026-11-03T12:32:03Z'),
      source_event_revision: 2,
    });
    const conflicts = await env.openExceptions('order_conflict');
    expect(
      conflicts.map((c) => [c.source_object_id, c.detail.sourceRevision]),
    ).toEqual([[`downtime:${stop.event_id}`, '2']]);
  });

  it('an unknown unit code is quarantined unknown_unit and creates nothing', async () => {
    const eventId = 'MRN-HDPE-EXT9-DT-20261103T1205Z';
    const { outcome } = await env.deliver(
      TOPIC.downtime,
      env.fresh(4, { unit_code: 'EXT9', event_id: eventId }),
    );
    expect(outcome).toMatchObject({
      result: { status: 'quarantined', errorCode: 'unknown_unit' },
    });
    expect(await env.openExceptions('unknown_unit')).toEqual([
      expect.objectContaining({
        source_object_id: `downtime:${eventId}`,
        detail: expect.objectContaining({
          field: 'unit_code',
          delivered: 'EXT9',
        }) as unknown,
      }),
    ]);
    expect(await env.events(`downtime:${eventId}`)).toEqual([]);
  });
});
