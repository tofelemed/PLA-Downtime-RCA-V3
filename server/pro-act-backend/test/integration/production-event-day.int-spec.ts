import { randomUUID } from 'crypto';
import {
  CadenceWindow,
  DAY_3NOV,
  DAY_SHIFT_3NOV,
  GATEWAY_DECLARED_FROM,
  NIGHT_SHIFT_3NOV,
  OT_MIDNIGHT_3NOV,
} from '../fixtures/cadence/hdpe-cadence';
import { PlaDeclaredHandler } from '../../src/intake/adapters/mqtt/gateway/handlers/pla-declared.handler';
import { decodeMqttMessage } from '../../src/intake/adapters/mqtt/profiles';
import { NormalizationInput } from '../../src/intake/normalization/normalization-handler';
import { TOPIC } from '../fixtures/mqtt/gateway';
import { HOUR } from './support/actuals-world';
import { declaredPlant } from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

interface DayRow {
  production_date: string | null;
  shift_name: string | null;
}

interface Figures {
  planned: number;
  actual: number;
  shortfall: number;
  uom: string;
}

const SHIFT_DAY = 'pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY';
const DAILY = 'pla:MRN-HDPE-EXT1-PLA-20261104-DAILY';
const DAY_COLUMNS = `to_char(production_date, 'YYYY-MM-DD') AS production_date, shift_name`;

/**
 * Task 4.1 (I10, part 1; D-P4-1): every production event carries its production date and shift, owned by the
 * trigger `trg_production_events_day` — a declared loss by its window midpoint and, when its window is exactly
 * one shift, that shift; a stop by its start; the unit's own shift instance first, else the plant clock. A
 * declared gateway loss keeps the date and shift of its message (`setDeclaredDay`, repeated on every delivery).
 * HDPE-TRAIN world: Day/Night from 06:00 Asia/Tehran, instances 1–5 Nov for Extruder1 and POLY1, a plant-wide
 * declared loss accounting version backdated to 31 Oct. The cases build on each other in order. Test data only.
 */
describe('production date and shift on events (4.1, I10)', () => {
  const env = new GatewayWorld();
  let overrideUnit = '';
  /** events of this file only: rows the world wrote before the HDPE calendar keep the day of the calendar then (B01 re-dates them) */
  let since = '';

  const q = <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ) => env.rows<T>(sql, params);

  const dayOf = async (id: string): Promise<DayRow> =>
    (
      await q<DayRow>(
        `SELECT ${DAY_COLUMNS} FROM production_events WHERE id = $1`,
        [id],
      )
    )[0];

  const dayOfEventId = async (eventId: string): Promise<DayRow> =>
    (
      await q<DayRow>(
        `SELECT ${DAY_COLUMNS} FROM production_events WHERE event_id = $1 ORDER BY created_at, id LIMIT 1`,
        [eventId],
      )
    )[0];

  const manualLoss = (unit: string, window: CadenceWindow, figures: Figures) =>
    env.lossEvent(
      unit,
      window.start,
      (Date.parse(window.end) - Date.parse(window.start)) / HOUR,
      { physicalType: 'production_loss', declaredFigures: figures },
    );

  const stopAt = (unit: string, start: string) =>
    env.lossEvent(unit, start, 0.5, { physicalType: 'downtime' });

  /** A unit without site instances: one 24 h piece 2026-11-02T20:30Z → 2026-11-03T20:30Z dated 3 Nov (a legacy 00:00 override). */
  async function unitWithLegacyOverride(): Promise<string> {
    const id = randomUUID();
    await q(
      `INSERT INTO units (id, code, name, tenant_id, organization_id) VALUES ($1, $2, $2, $3, $4)`,
      [id, `ov-${id.slice(0, 8)}`, env.world.tenantA, env.world.organizationId],
    );
    await q(
      `INSERT INTO shift_instances (tenant_id, row_version, calendar_version_id, unit_id, local_date, shift_name,
              utc_start, utc_end, utc_offset_start, utc_offset_end, local_start, local_end, is_excluded)
       SELECT tenant_id, 1, calendar_version_id, $1, '2026-11-03'::date, 'Day', '2026-11-02T20:30:00Z'::timestamptz,
              '2026-11-03T20:30:00Z'::timestamptz, utc_offset_start, utc_offset_end, '2026-11-03T00:00', '2026-11-04T00:00', false
         FROM shift_instances WHERE unit_id = $2 ORDER BY utc_start LIMIT 1`,
      [id, env.extruder1],
    );
    return id;
  }

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    await declaredPlant(env, GATEWAY_DECLARED_FROM);
    overrideUnit = await unitWithLegacyOverride();
    since = (await q<{ now: string }>(`SELECT now()::text AS now`))[0].now;
  }, 600_000);
  afterAll(() => env.stop());

  it('a manual Night-shift loss of 3 Nov gets 3 Nov / Night; a whole-day loss gets 3 Nov / no shift (review focus 5)', async () => {
    const night = await manualLoss(env.extruder1, NIGHT_SHIFT_3NOV, {
      planned: 336,
      actual: 330,
      shortfall: 6,
      uom: 't',
    });
    const day = await manualLoss(env.extruder1, DAY_3NOV, {
      planned: 672,
      actual: 660,
      shortfall: 12,
      uom: 't',
    });
    expect(await dayOf(night)).toEqual({
      production_date: '2026-11-03',
      shift_name: 'Night',
    });
    expect(await dayOf(day)).toEqual({
      production_date: '2026-11-03',
      shift_name: null,
    });
  });

  it('an OT day cut at 00:00 Tehran belongs to its own day by its midpoint (I10)', async () => {
    const id = await manualLoss(env.extruder1, OT_MIDNIGHT_3NOV, {
      planned: 672,
      actual: 640,
      shortfall: 32,
      uom: 't',
    });
    expect(await dayOf(id)).toEqual({
      production_date: '2026-11-03',
      shift_name: null,
    });
  });

  it('a stop at 00:15 Tehran on 4 Nov is dated 3 Nov and carries no shift', async () => {
    await env.deliver(
      TOPIC.downtime,
      env.fresh(4, {
        start_time: '2026-11-03T20:45:00Z',
        production_date: '2026-11-03',
      }),
    );
    expect(
      await dayOfEventId('downtime:MRN-HDPE-EXT1-DT-20261103T1205Z'),
    ).toEqual({
      production_date: '2026-11-03',
      shift_name: null,
    });
  });

  it('gateway sample 1 keeps the message values, also after its start moves; sample 2 (day) has no shift', async () => {
    await env.deliver(TOPIC.pla, env.fresh(1));
    await env.deliver(TOPIC.pla, env.fresh(2));
    await q(
      `UPDATE production_events SET start_time = start_time + interval '1 minute' WHERE event_id = $1`,
      [SHIFT_DAY],
    );
    expect(await dayOfEventId(SHIFT_DAY)).toEqual({
      production_date: '2026-11-03',
      shift_name: 'Day',
    });
    expect(await dayOfEventId(DAILY)).toEqual({
      production_date: '2026-11-04',
      shift_name: null,
    });
  });

  it('moving a manual event re-derives its day; stored days equal the derivation, and stops equal the plant clock on units without an override', async () => {
    const id = await manualLoss(env.extruder1, DAY_SHIFT_3NOV, {
      planned: 336,
      actual: 330,
      shortfall: 6,
      uom: 't',
    });
    expect(await dayOf(id)).toEqual({
      production_date: '2026-11-03',
      shift_name: 'Day',
    });
    await q(
      `UPDATE production_events SET start_time = $2, end_time = $3 WHERE id = $1`,
      [id, NIGHT_SHIFT_3NOV.start, NIGHT_SHIFT_3NOV.end],
    );
    expect(await dayOf(id)).toEqual({
      production_date: '2026-11-03',
      shift_name: 'Night',
    });
    expect(
      await q(
        `SELECT e.id FROM production_events e, event_production_day(e.tenant_id, e.unit_id, e.start_time, e.end_time,
            e.physical_type = 'production_loss' AND e.declared_figures IS NOT NULL) d
          WHERE e.created_at >= $1::timestamptz AND e.source_connection_id IS NULL
            AND (e.production_date, e.shift_name) IS DISTINCT FROM (d.production_date, d.shift_name)`,
        [since],
      ),
    ).toEqual([]);
    expect(
      await q(
        `SELECT id FROM production_events WHERE created_at >= $2::timestamptz AND physical_type <> 'production_loss'
            AND unit_id <> $1 AND production_date IS DISTINCT FROM plant_operational_date(tenant_id, start_time)`,
        [overrideUnit, since],
      ),
    ).toEqual([]);
  });

  it('a stop on a unit with a legacy 00:00 override is dated by the unit’s own instance, not the plant clock (A04)', async () => {
    // the 06:00 plant clock says 2 Nov for 01:30 Tehran on 3 Nov
    expect(
      await dayOf(await stopAt(overrideUnit, '2026-11-02T22:00:00Z')),
    ).toEqual({
      production_date: '2026-11-03',
      shift_name: null,
    });
  });

  it('a duplicate delivery repeats setDeclaredDay and heals a day a crash left behind (A02)', async () => {
    await env.deliver(TOPIC.pla, env.fresh(1));
    await q(
      `ALTER TABLE production_events DISABLE TRIGGER trg_production_events_day`,
    );
    await q(
      `UPDATE production_events SET production_date = '2026-11-04', shift_name = NULL WHERE event_id = $1`,
      [SHIFT_DAY],
    );
    await q(
      `ALTER TABLE production_events ENABLE TRIGGER trg_production_events_day`,
    );
    // intake absorbs a byte-identical redelivery before normalisation; a replay reaches the handler, whose
    // revision guard answers duplicate for the same revision and content
    const again = await env.deliver(TOPIC.pla, env.fresh(1));
    expect(again.accepted.status).toBe('duplicate');
    const packet = await env.packetOf(
      TOPIC.pla,
      env.fresh(1),
      env.connection,
      {},
    );
    const decoded = decodeMqttMessage(packet);
    if (!decoded.ok) throw new Error(decoded.detail);
    const result = await env.app.get(PlaDeclaredHandler).handle({
      envelope: decoded.envelope,
      raw: {} as NormalizationInput['raw'],
      canonicalEventId: null,
    });
    expect(result).toMatchObject({ status: 'applied', outcome: 'duplicate' });
    expect(await dayOfEventId(SHIFT_DAY)).toEqual({
      production_date: '2026-11-03',
      shift_name: 'Day',
    });
  });
});
