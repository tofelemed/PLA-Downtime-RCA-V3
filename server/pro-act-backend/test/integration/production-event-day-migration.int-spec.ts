import { randomUUID } from 'crypto';
import {
  DAY_SHIFT_3NOV,
  NIGHT_SHIFT_3NOV,
} from '../fixtures/cadence/hdpe-cadence';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';
import { revertThrough } from './support/migration-steps';

const PRODUCTION_EVENT_DAY = 'ProductionEventDay1795100000000';
const FIGURES = JSON.stringify({ planned: 336, actual: 330, shortfall: 6 });

type Kind = 'gateway' | 'legacyFeed' | 'manualNight' | 'stop';

/**
 * Task 4.1 (A03): the `ProductionEventDay` backfill dates rows that exist before it runs — a gateway PLA takes the
 * `productionDate` / `shiftName` of its latest source revision (even where the rule would say otherwise); a legacy
 * feed declared event (a connection, no such fact), a manual declared loss and a stop are derived by
 * `event_production_day`. The periods-migration pattern: undo back past the migration, seed by raw SQL, run the
 * migrations again. Test data only.
 */
describe('ProductionEventDay migration backfill (4.1, A03)', () => {
  const env = new GatewayWorld();
  const ids: Record<Kind, string> = {
    gateway: randomUUID(),
    legacyFeed: randomUUID(),
    manualNight: randomUUID(),
    stop: randomUUID(),
  };

  const q = <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ) => env.rows<T>(sql, params);
  const executed = async (name: string) =>
    (await q(`SELECT 1 FROM migrations WHERE name = $1`, [name])).length > 0;

  async function seedEvent(
    id: string,
    columns: {
      start: string;
      end: string;
      type: string;
      declared: boolean;
      connection: string | null;
    },
  ): Promise<void> {
    await q(
      `INSERT INTO production_events (id, tenant_id, unit_id, start_time, end_time, physical_type, declared_figures,
              source_connection_id, event_id, source)
       VALUES ($1, $2, $3, $4::timestamptz, $5::timestamptz, $6, $7::jsonb, $8, $9, $10)`,
      [
        id,
        env.world.tenantA,
        env.extruder1,
        columns.start,
        columns.end,
        columns.type,
        columns.declared ? FIGURES : null,
        columns.connection,
        columns.connection ? `pla:${id}` : null,
        columns.connection ? 'MQTT' : 'Manual',
      ],
    );
  }

  async function seed(): Promise<void> {
    const declared = { type: 'production_loss', declared: true };
    await seedEvent(ids.gateway, {
      ...DAY_SHIFT_3NOV,
      ...declared,
      connection: env.connection,
    });
    await q(
      `INSERT INTO event_revisions (tenant_id, row_version, event_id, revision, kind, source_facts, effective_facts, actor_kind)
       VALUES ($1, 1, $2, 1, 'source', $3::jsonb, '{}'::jsonb, 'connector')`,
      [
        env.world.tenantA,
        ids.gateway,
        JSON.stringify({ productionDate: '2026-11-02', shiftName: 'Night' }),
      ],
    );
    await seedEvent(ids.legacyFeed, {
      ...NIGHT_SHIFT_3NOV,
      ...declared,
      connection: env.connection,
    });
    await seedEvent(ids.manualNight, {
      ...NIGHT_SHIFT_3NOV,
      ...declared,
      connection: null,
    });
    await seedEvent(ids.stop, {
      start: '2026-11-03T20:45:00Z',
      end: '2026-11-03T21:15:00Z',
      type: 'downtime',
      declared: false,
      connection: null,
    });
  }

  async function daysOf(): Promise<
    Record<Kind, [string | null, string | null]>
  > {
    const rows = await q<{
      id: string;
      production_date: string | null;
      shift_name: string | null;
    }>(
      `SELECT id, to_char(production_date, 'YYYY-MM-DD') AS production_date, shift_name
         FROM production_events WHERE id = ANY($1::uuid[])`,
      [Object.values(ids)],
    );
    const byId = new Map(
      rows.map((r) => [
        r.id,
        [r.production_date, r.shift_name] as [string | null, string | null],
      ]),
    );
    const kinds = Object.keys(ids) as Kind[];
    return Object.fromEntries(
      kinds.map((kind) => [kind, byId.get(ids[kind]) ?? [null, null]]),
    ) as Record<Kind, [string | null, string | null]>;
  }

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    while (await executed(PRODUCTION_EVENT_DAY)) {
      await env.harness.dataSource.undoLastMigration({ transaction: 'all' });
    }
    await seed();
    await env.harness.runMigrations();
  }, 600_000);
  afterAll(() => env.stop());

  it('the backfill dates every kind of stored row', async () => {
    expect(await daysOf()).toEqual({
      gateway: ['2026-11-02', 'Night'],
      legacyFeed: ['2026-11-03', 'Night'],
      manualNight: ['2026-11-03', 'Night'],
      stop: ['2026-11-03', null],
    });
  });

  it('down removes the columns, the functions and the trigger; up restores them', async () => {
    while (await executed(PRODUCTION_EVENT_DAY)) {
      await env.harness.dataSource.undoLastMigration({ transaction: 'all' });
    }
    const leftovers = await q(
      `SELECT proname FROM pg_proc WHERE proname IN ('event_production_day', 'production_events_set_day')
       UNION ALL SELECT tgname::text FROM pg_trigger WHERE tgname = 'trg_production_events_day'
       UNION ALL SELECT column_name::text FROM information_schema.columns
        WHERE table_name = 'production_events' AND column_name IN ('production_date', 'shift_name')`,
    );
    expect(leftovers).toEqual([]);
    await env.harness.runMigrations();
    expect(await daysOf()).toMatchObject({ stop: ['2026-11-03', null] });
  });

  it('ProductionEventsUnitDayIndex: up adds the non-partial (tenant, unit, production_date) index, down drops it (P4 review #4)', async () => {
    const indexDef = async () =>
      (
        await q<{ indexdef: string }>(
          `SELECT indexdef FROM pg_indexes WHERE indexname = 'IDX_production_events_tenant_unit_day'`,
        )
      ).map((row) => row.indexdef);
    expect(await indexDef()).toEqual([
      expect.stringMatching(/\(tenant_id, unit_id, production_date\)$/),
    ]);
    await revertThrough(
      env.harness,
      'ProductionEventsUnitDayIndex1795450100000',
    );
    expect(await indexDef()).toEqual([]);
    await env.harness.runMigrations();
    expect(await indexDef()).toHaveLength(1);
  });

  it('PlantClockFunctionsPlanCache: up makes the plant clock functions PL/pgSQL with the same answers, down restores SQL (P7 perf C)', async () => {
    const languages = async () =>
      (
        await q<{ proname: string; lanname: string }>(
          `SELECT p.proname, l.lanname FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang
            WHERE p.proname IN ('plant_day_start_on', 'plant_operational_date') ORDER BY p.proname`,
        )
      ).map((row) => `${row.proname}:${row.lanname}`);
    const answers = () =>
      q(
        `SELECT t.id, plant_operational_date(t.id, at) AS d, plant_day_start_on(t.id, at::date) AS s
           FROM tenants t
          CROSS JOIN unnest(ARRAY['2026-11-03T02:29:59Z', '2026-11-03T02:30:00Z', '2026-12-01T03:00:00Z']::timestamptz[]) at
          ORDER BY t.id, at`,
      );
    expect(await languages()).toEqual([
      'plant_day_start_on:plpgsql',
      'plant_operational_date:plpgsql',
    ]);
    const withPlpgsql = await answers();
    await revertThrough(
      env.harness,
      'PlantClockFunctionsPlanCache1795470100000',
    );
    expect(await languages()).toEqual([
      'plant_day_start_on:sql',
      'plant_operational_date:sql',
    ]);
    expect(await answers()).toEqual(withPlpgsql);
    await env.harness.runMigrations();
    expect(await languages()).toEqual([
      'plant_day_start_on:plpgsql',
      'plant_operational_date:plpgsql',
    ]);
  });
});
