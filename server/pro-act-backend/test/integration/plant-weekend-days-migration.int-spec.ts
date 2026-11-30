import { randomUUID } from 'crypto';
import { IntegrationHarness } from './harness';

const WEEKEND_DAYS = 'PlantWeekendDays1794800000000';

interface PlantSeed {
  timezone: string | null;
  calendar: 'gregorian' | 'persian';
  /** month_close versions: body weekendDays, approved or not */
  policies?: Array<{ weekendDays: unknown; approved: boolean }>;
}

/**
 * Task 1.3 `PlantWeekendDays` backfill (owner #7, A19): the latest approved tenant-wide `month_close` version's
 * weekend days when they are valid, else today's rule a last time (Asia/Tehran or Persian → Thu + Fri, else
 * Sat + Sun); the CHECK keeps ISO weekdays and at least one working day. Test data only.
 */
describe('PlantWeekendDays migration: weekend days from month close or the old rule', () => {
  const harness = new IntegrationHarness();
  const org = randomUUID();
  const plants: Record<string, PlantSeed> = {
    tehran: { timezone: 'Asia/Tehran', calendar: 'gregorian' },
    persianBerlin: { timezone: 'Europe/Berlin', calendar: 'persian' },
    berlin: { timezone: 'Europe/Berlin', calendar: 'gregorian' },
    noZone: { timezone: null, calendar: 'gregorian' },
    closedTehran: {
      timezone: 'Asia/Tehran',
      calendar: 'persian',
      policies: [
        { weekendDays: [4, 5], approved: true },
        { weekendDays: [5], approved: true },
        { weekendDays: [1], approved: false },
      ],
    },
    invalidBody: {
      timezone: 'Europe/Berlin',
      calendar: 'gregorian',
      policies: [{ weekendDays: [0, 8], approved: true }],
    },
    noWorkingDay: {
      timezone: 'Asia/Tehran',
      calendar: 'gregorian',
      policies: [{ weekendDays: [1, 2, 3, 4, 5, 6, 7], approved: true }],
    },
  };
  const ids: Record<string, string> = Object.fromEntries(
    Object.keys(plants).map((key) => [key, randomUUID()]),
  );

  async function executed(name: string): Promise<boolean> {
    const rows = await harness.dataSource.query<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM migrations WHERE name = $1`,
      [name],
    );
    return rows[0].n > 0;
  }

  async function seedPlant(key: string, seed: PlantSeed): Promise<void> {
    await harness.dataSource.query(
      `INSERT INTO tenants (id, code, name, organization_id, is_active, timezone, calendar_system)
       VALUES ($1, $2, $2, $3, true, $4, $5)`,
      [
        ids[key],
        `WD-${key}-${org.slice(0, 6)}`,
        org,
        seed.timezone,
        seed.calendar,
      ],
    );
    for (const [index, policy] of (seed.policies ?? []).entries()) {
      await harness.dataSource.query(
        `INSERT INTO accounting_policies ("tenant_id", "row_version", "policy_kind", "unit_id", "scope_key",
           "version", "body", "effective_from", "approved_at")
         VALUES ($1, 1, 'month_close', NULL, 'tenant', $2, $3::jsonb, '1970-01-01T00:00:00Z', $4)`,
        [
          ids[key],
          index + 1,
          JSON.stringify({ weekendDays: policy.weekendDays }),
          policy.approved ? new Date('2026-10-01T00:00:00Z') : null,
        ],
      );
    }
  }

  const weekendOf = async (key: string): Promise<number[]> =>
    (
      await harness.dataSource.query<Array<{ weekend_days: number[] }>>(
        `SELECT weekend_days FROM tenants WHERE id = $1`,
        [ids[key]],
      )
    )[0].weekend_days;

  beforeAll(async () => {
    await harness.start();
    while (await executed(WEEKEND_DAYS)) {
      await harness.dataSource.undoLastMigration({ transaction: 'all' });
    }
    await harness.dataSource.query(
      `INSERT INTO organizations (id, code, name, is_active) VALUES ($1, $2, 'Org', true)`,
      [org, `ORG-${org.slice(0, 8)}`],
    );
    for (const [key, seed] of Object.entries(plants))
      await seedPlant(key, seed);
    await harness.runMigrations();
  });

  afterAll(() => harness.stop());

  it('gives plants without a month close policy the old rule: Tehran or Persian → Thu + Fri, else Sat + Sun', async () => {
    expect(await weekendOf('tehran')).toEqual([4, 5]);
    expect(await weekendOf('persianBerlin')).toEqual([4, 5]);
    expect(await weekendOf('berlin')).toEqual([6, 7]);
    expect(await weekendOf('noZone')).toEqual([6, 7]);
  });

  it('takes the latest approved month close version, never a draft, and skips bodies the CHECK would refuse', async () => {
    expect(await weekendOf('closedTehran')).toEqual([5]);
    expect(await weekendOf('invalidBody')).toEqual([6, 7]);
    expect(await weekendOf('noWorkingDay')).toEqual([4, 5]);
  });

  it('refuses weekend days that are not ISO weekdays or leave no working day', async () => {
    const set = (days: string) =>
      harness.dataSource.query(
        `UPDATE tenants SET weekend_days = $2::smallint[] WHERE id = $1`,
        [ids.berlin, days],
      );
    await expect(set('{1,2,3,4,5,6,7}')).rejects.toThrow(
      /CHK_tenants_weekend_days/,
    );
    await expect(set('{0,6}')).rejects.toThrow(/CHK_tenants_weekend_days/);
    await expect(set('{8}')).rejects.toThrow(/CHK_tenants_weekend_days/);
    await expect(set('{5,6}')).resolves.toBeDefined();
  });
});
