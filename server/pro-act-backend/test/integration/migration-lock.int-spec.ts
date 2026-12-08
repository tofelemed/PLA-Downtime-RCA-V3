import { Client } from 'pg';
import { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { dataSourceOptions } from '../../src/database/data-source';
import {
  MIGRATION_LOCK_KEY,
  withMigrationLock,
} from '../../src/database/migration-lock';
import { IntegrationHarness } from './harness';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const wait = { timeoutMs: 10_000, pollMs: 50 };

/**
 * Multi-process API (8 Dec 2026): the boot-migration lock is a real Postgres session advisory lock, so a
 * second API process that starts while another one applies migrations waits for it instead of running
 * them concurrently. Advisory locks only: the schema is left as found.
 */
describe('boot-migration advisory lock on Postgres', () => {
  const harness = new IntegrationHarness();
  let other: Client;

  beforeAll(async () => {
    await harness.connect();
    const options = dataSourceOptions as PostgresConnectionOptions;
    other = new Client({
      host: options.host,
      port: options.port,
      user: options.username,
      password: typeof options.password === 'string' ? options.password : '',
      database: harness.database,
    });
    await other.connect();
  });
  afterAll(async () => {
    await other?.end();
    await harness.stop();
  });

  it('waits while another session holds the lock, then runs', async () => {
    await other.query('SELECT pg_advisory_lock(hashtext($1))', [
      MIGRATION_LOCK_KEY,
    ]);
    let ran = false;
    const waiting = withMigrationLock(
      harness.dataSource,
      () => {
        ran = true;
        return Promise.resolve('done');
      },
      wait,
    );
    await pause(500);
    expect(ran).toBe(false);
    await other.query('SELECT pg_advisory_unlock(hashtext($1))', [
      MIGRATION_LOCK_KEY,
    ]);
    await expect(waiting).resolves.toBe('done');
    expect(ran).toBe(true);
  });

  it('never lets two runners overlap and leaves the lock free afterwards', async () => {
    let active = 0;
    let peak = 0;
    const runner = () =>
      withMigrationLock(
        harness.dataSource,
        async () => {
          active += 1;
          peak = Math.max(peak, active);
          await pause(200);
          active -= 1;
        },
        wait,
      );
    await Promise.all([runner(), runner(), runner()]);
    expect(peak).toBe(1);
    const [row] = (
      await other.query<{ free: boolean }>(
        'SELECT pg_try_advisory_lock(hashtext($1)) AS free',
        [MIGRATION_LOCK_KEY],
      )
    ).rows;
    expect(row.free).toBe(true);
    await other.query('SELECT pg_advisory_unlock(hashtext($1))', [
      MIGRATION_LOCK_KEY,
    ]);
  });

  it('fails with a clear error when the lock stays held past the bounded wait', async () => {
    await other.query('SELECT pg_advisory_lock(hashtext($1))', [
      MIGRATION_LOCK_KEY,
    ]);
    const work = jest.fn(() => Promise.resolve());
    await expect(
      withMigrationLock(harness.dataSource, work, {
        timeoutMs: 300,
        pollMs: 50,
      }),
    ).rejects.toThrow(/not acquired within 300 ms/);
    expect(work).not.toHaveBeenCalled();
    await other.query('SELECT pg_advisory_unlock(hashtext($1))', [
      MIGRATION_LOCK_KEY,
    ]);
  });
});
