import { VALUATION_TABLES } from '../../src/database/migrations/1794900000000-UsdOnlyData';
import { A, HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { approvedValuation } from './support/approved-valuation';
import { revertThrough } from './support/migration-steps';
import { RcaWorld } from './support/rca-world';

const FX_COLUMNS = 'DropFxColumns1795800300000';
const TIME_COLUMNS = 'DropDuplicateTimeColumns1795800400000';

/** The FX columns 8.2a drops, per table. */
const FX_COLUMNS_OF: Readonly<Record<string, readonly string[]>> = {
  loss_line_valuations: ['native', 'provisional', 'fx_rate_ids'],
  approved_loss_line_valuations: ['provisional'],
  period_valuation_totals: [
    'native_amount',
    'fx_missing_lines',
    'fx_provisional_lines',
    'fx_rate_ids',
  ],
  approved_valuation_totals: [
    'native_amount',
    'fx_missing_lines',
    'fx_provisional_lines',
    'fx_rate_ids',
  ],
};

/**
 * Phase 8 lane B column drops (8.2a FX columns, 8.2c duplicated time columns): on a database with USD rows in all four immutable valuation tables
 * (approved period A1 of the RCA world with an approved valuation), each migration's columns are gone, the API serves
 * no FX field, and `down` restores the columns with their P2-era values before `up` runs again. The plant runs on
 * Asia/Tehran: sites and calendar versions no longer store a zone or a day start, and their views show the plant's.
 */
describe('P8 dropped columns', () => {
  const env = new RcaWorld();
  const q = <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ) => env.rows<T>(sql, params);
  const columnsOf = async (table: string) =>
    (
      await q<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
        [table],
      )
    ).map((r) => r.column_name);
  /** A v2 write naming a field its DTO no longer has: 422 VALIDATION_FAILED on that field. */
  const zoneRefused = {
    code: 'VALIDATION_FAILED',
    fieldErrors: [expect.objectContaining({ field: 'timezone' })],
  };
  /** The calendar-version immutability trigger: a published version refuses a definition change, nothing else. */
  const publishedVersionGuard = async (definitionChange: string) => {
    await q(
      `UPDATE "calendar_versions" SET "row_version" = "row_version" WHERE "state" = 'published'`,
    );
    await expect(
      q(
        `UPDATE "calendar_versions" SET ${definitionChange} WHERE "state" = 'published'`,
      ),
    ).rejects.toThrow(/published calendar versions are immutable/);
  };
  const enabledValuationTriggers = async () =>
    (
      await q<{ n: number }>(
        `SELECT count(*)::int AS n FROM pg_trigger WHERE tgname = ANY($1) AND tgenabled = 'O'`,
        [VALUATION_TABLES.map((t) => `trg_${t}_immutable`)],
      )
    )[0].n;

  beforeAll(async () => {
    await env.start();
    const reason = await env.reasonCode('EXT');
    await env.lossEvent(env.world.unitA1, plus(A, HOUR), 1, {
      reasonCodeId: reason,
    });
    await env.settle();
    await approvedValuation(env);
    await env.settle();
    await env.approvePeriodA1(reason);
  });
  afterAll(() => env.stop());

  it('DropFxColumns: the FX columns are gone and the period accounting view has no FX field but a USD value', async () => {
    for (const [table, columns] of Object.entries(FX_COLUMNS_OF)) {
      const present = await columnsOf(table);
      expect(present).toContain('amount');
      expect(present.filter((c) => columns.includes(c))).toEqual([]);
    }
    const res = await env
      .get(`production-periods/${env.periodA1}/accounting`)
      .expect(200);
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(
      /fxRateIds|fxMissingLines|fxProvisional|nativeAmount|"native"/,
    );
    const { valuationTotals } = (
      res.body as {
        data: {
          valuationTotals: Array<{ currency: string; amount: string | null }>;
        };
      }
    ).data;
    expect(
      valuationTotals.some((t) => t.currency === 'USD' && t.amount !== null),
    ).toBe(true);
  });

  it('DropDuplicateTimeColumns: sites and calendar versions store no zone or day start; views still show the plant zone', async () => {
    const siteColumns = await columnsOf('sites');
    expect(siteColumns).toContain('name');
    for (const gone of [
      'timezone',
      'timezone_fallback',
      'operational_day_start',
    ])
      expect(siteColumns).not.toContain(gone);
    const versionColumns = await columnsOf('calendar_versions');
    expect(versionColumns).toContain('operational_day_start');
    expect(versionColumns).not.toContain('timezone');
    await publishedVersionGuard(
      `"operational_day_start" = "operational_day_start" + interval '1 minute'`,
    );
    const refused = await env
      .post('sites', { name: 'Marun second site', timezone: 'Asia/Tehran' })
      .expect(422);
    expect(refused.body).toMatchObject(zoneRefused);
    const created = await env
      .post('sites', { name: 'Marun second site' })
      .expect(201);
    expect(created.body).toMatchObject({
      name: 'Marun second site',
      timezone: 'Asia/Tehran',
      timezoneFallback: false,
    });
    const versions = await env.get('calendar-versions?limit=5').expect(200);
    const items = (versions.body as { items: Array<{ timezone: string }> })
      .items;
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((v) => v.timezone === 'Asia/Tehran')).toBe(true);
    const zoned = await env
      .post('calendar-versions', {
        timezone: 'Asia/Tehran',
        shiftTemplates: [{ name: 'D', startLocal: '06:00', endLocal: '06:00' }],
        effectiveFrom: '2027-06-01',
      })
      .expect(422);
    expect(zoned.body).toMatchObject(zoneRefused);
  });

  it('DropDuplicateTimeColumns down restores the columns filled with the plant zone, the day start NULL; up drops them again', async () => {
    await revertThrough(env.harness, TIME_COLUMNS);
    expect(await columnsOf('sites')).toEqual(
      expect.arrayContaining([
        'timezone',
        'timezone_fallback',
        'operational_day_start',
      ]),
    );
    expect(await columnsOf('calendar_versions')).toContain('timezone');
    const [sites] = await q<{ n: number; zoned: number }>(
      `SELECT count(*)::int AS n,
              count(*) FILTER (WHERE s."timezone" = 'Asia/Tehran' AND NOT s."timezone_fallback"
                AND s."operational_day_start" IS NULL)::int AS zoned
         FROM "sites" s`,
    );
    expect(sites.n).toBeGreaterThan(1);
    expect(sites.zoned).toBe(sites.n);
    const [versions] = await q<{ n: number; zoned: number }>(
      `SELECT count(*)::int AS n, count(*) FILTER (WHERE "timezone" = 'Asia/Tehran')::int AS zoned
         FROM "calendar_versions"`,
    );
    expect(versions.n).toBeGreaterThan(0);
    expect(versions.zoned).toBe(versions.n);
    expect(
      await q(
        `SELECT tgenabled FROM pg_trigger WHERE tgname = 'trg_calendar_versions_published_immutable'`,
      ),
    ).toEqual([{ tgenabled: 'O' }]);
    await publishedVersionGuard(`"timezone" = 'UTC'`);
    await env.harness.runMigrations();
    expect(await columnsOf('sites')).not.toContain('timezone');
    expect(await columnsOf('calendar_versions')).not.toContain('timezone');
    await publishedVersionGuard(
      `"operational_day_start" = "operational_day_start" + interval '1 minute'`,
    );
  });

  it('DropFxColumns down restores the columns with USD-native values and keeps the triggers on; up drops them again', async () => {
    const rows = await q<{ n: number }>(
      `SELECT count(*)::int AS n FROM "approved_valuation_totals"`,
    );
    expect(rows[0].n).toBeGreaterThan(0);
    await revertThrough(env.harness, FX_COLUMNS);
    for (const [table, columns] of Object.entries(FX_COLUMNS_OF))
      expect(await columnsOf(table)).toEqual(
        expect.arrayContaining([...columns]),
      );
    expect(
      await q(
        `SELECT count(*)::int AS n FROM "loss_line_valuations" WHERE "native" <> ("amount" IS NOT NULL)
            OR "provisional" OR "fx_rate_ids" <> '[]'::jsonb`,
      ),
    ).toEqual([{ n: 0 }]);
    for (const table of [
      'period_valuation_totals',
      'approved_valuation_totals',
    ])
      expect(
        await q(
          `SELECT count(*)::int AS n FROM "${table}" WHERE "native_amount" <> COALESCE("amount", 0)
              OR "fx_missing_lines" <> 0 OR "fx_provisional_lines" <> 0 OR "fx_rate_ids" <> '[]'::jsonb`,
        ),
      ).toEqual([{ n: 0 }]);
    expect(
      await q(
        `SELECT count(*)::int AS n FROM "approved_valuation_totals" WHERE "amount" IS NOT NULL AND "native_amount" = "amount"`,
      ),
    ).not.toEqual([{ n: 0 }]);
    expect(await enabledValuationTriggers()).toBe(VALUATION_TABLES.length);
    await env.harness.runMigrations();
    expect(await columnsOf('loss_line_valuations')).not.toContain('native');
  });
});
