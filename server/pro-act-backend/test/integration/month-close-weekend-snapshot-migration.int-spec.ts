import { randomUUID } from 'crypto';
import { IntegrationHarness } from './harness';

const SNAPSHOT = 'MonthCloseWeekendSnapshot1794800400000';

/**
 * 1.9 review fix `MonthCloseWeekendSnapshot`: existing month close rows are backfilled once from their plant's
 * current weekend days; the column is nullable and checked like the tenant column; `down` drops it. Test data only.
 */
describe('MonthCloseWeekendSnapshot migration: month closes keep their weekend', () => {
  const harness = new IntegrationHarness();
  const org = randomUUID();
  const tenantId = randomUUID();
  let closeId = '';

  async function executed(): Promise<boolean> {
    const rows = await harness.dataSource.query<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM migrations WHERE name = $1`,
      [SNAPSHOT],
    );
    return rows[0].n > 0;
  }

  const weekendOfClose = async (): Promise<number[] | null> =>
    (
      await harness.dataSource.query<Array<{ weekend_days: number[] | null }>>(
        `SELECT weekend_days FROM month_closes WHERE id = $1`,
        [closeId],
      )
    )[0].weekend_days;

  beforeAll(async () => {
    await harness.start();
    while (await executed()) {
      await harness.dataSource.undoLastMigration({ transaction: 'all' });
    }
    await harness.dataSource.query(
      `INSERT INTO organizations (id, code, name, is_active) VALUES ($1, $2, 'Org', true)`,
      [org, `ORG-${org.slice(0, 8)}`],
    );
    await harness.dataSource.query(
      `INSERT INTO tenants (id, code, name, organization_id, is_active, timezone, calendar_system, week_start, weekend_days)
       VALUES ($1, $2, $2, $3, true, 'Asia/Tehran', 'persian', 'saturday', '{4,5}')`,
      [tenantId, `MCW-${tenantId.slice(0, 8)}`, org],
    );
    const [row] = await harness.dataSource.query<Array<{ id: string }>>(
      `INSERT INTO month_closes (tenant_id, row_version, calendar, month_key, first_date, end_date, state,
         policy_id, policy_version)
       VALUES ($1, 1, 'persian', '1405-08', '2026-10-23', '2026-11-22', 'open', $2, 1) RETURNING id`,
      [tenantId, randomUUID()],
    );
    closeId = row.id;
    await harness.runMigrations();
  });

  afterAll(() => harness.stop());

  it("backfills an existing month close from its plant's weekend days", async () => {
    expect(await weekendOfClose()).toEqual([4, 5]);
  });

  it('keeps the snapshot when the plant weekend changes later', async () => {
    await harness.dataSource.query(
      `UPDATE tenants SET weekend_days = '{6,7}' WHERE id = $1`,
      [tenantId],
    );
    expect(await weekendOfClose()).toEqual([4, 5]);
  });

  it('refuses weekend days that are not ISO weekdays or leave no working day; null is allowed', async () => {
    const set = (days: string | null) =>
      harness.dataSource.query(
        `UPDATE month_closes SET weekend_days = $2::smallint[] WHERE id = $1`,
        [closeId, days],
      );
    await expect(set('{1,2,3,4,5,6,7}')).rejects.toThrow(
      /CHK_month_closes_weekend_days/,
    );
    await expect(set('{0}')).rejects.toThrow(/CHK_month_closes_weekend_days/);
    await expect(set(null)).resolves.toBeDefined();
  });

  it('down drops the column', async () => {
    // later migrations sit on top of this one: undo down to it, not only the newest
    while (await executed()) {
      await harness.dataSource.undoLastMigration({ transaction: 'all' });
    }
    const columns = await harness.dataSource.query<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM information_schema.columns
        WHERE table_name = 'month_closes' AND column_name = 'weekend_days'`,
    );
    expect(columns[0].n).toBe(0);
    await harness.runMigrations();
  });
});
