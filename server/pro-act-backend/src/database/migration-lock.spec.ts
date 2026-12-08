import { DataSource } from 'typeorm';
import { MIGRATION_LOCK_KEY, withMigrationLock } from './migration-lock';

/**
 * A data source whose single query runner records what it is asked to do, in order; `pg_try_advisory_lock`
 * answers the given results one after another (the last one repeats).
 */
function recordingDataSource(calls: string[], tries: boolean[]): DataSource {
  let attempt = 0;
  const runner = {
    connect: jest.fn(() => {
      calls.push('connect');
      return Promise.resolve();
    }),
    query: jest.fn((sql: string, params: unknown[]) => {
      calls.push(`${sql} ${JSON.stringify(params)}`);
      if (!sql.includes('pg_try_advisory_lock')) return Promise.resolve([]);
      const locked = tries[Math.min(attempt, tries.length - 1)];
      attempt += 1;
      return Promise.resolve([{ locked }]);
    }),
    release: jest.fn(() => {
      calls.push('release');
      return Promise.resolve();
    }),
  };
  return { createQueryRunner: () => runner } as unknown as DataSource;
}

const TRY = `SELECT pg_try_advisory_lock(hashtext($1)) AS "locked" ["${MIGRATION_LOCK_KEY}"]`;
const UNLOCK = `SELECT pg_advisory_unlock(hashtext($1)) ["${MIGRATION_LOCK_KEY}"]`;
const fast = { timeoutMs: 1_000, pollMs: 1 };

describe('withMigrationLock (multi-process API: one migration runner at a time)', () => {
  it('holds the session advisory lock on its own connection while the work runs', async () => {
    const calls: string[] = [];
    const result = await withMigrationLock(
      recordingDataSource(calls, [true]),
      () => {
        calls.push('work');
        return Promise.resolve(3);
      },
      fast,
    );
    expect(result).toBe(3);
    expect(calls).toEqual(['connect', TRY, 'work', UNLOCK, 'release']);
  });

  it('waits while another process holds the lock, then runs', async () => {
    const calls: string[] = [];
    await withMigrationLock(
      recordingDataSource(calls, [false, false, true]),
      () => {
        calls.push('work');
        return Promise.resolve();
      },
      fast,
    );
    expect(calls).toEqual([
      'connect',
      TRY,
      TRY,
      TRY,
      'work',
      UNLOCK,
      'release',
    ]);
  });

  it('gives up with a clear error after the bounded wait, without running the work', async () => {
    const calls: string[] = [];
    const work = jest.fn(() => Promise.resolve());
    await expect(
      withMigrationLock(recordingDataSource(calls, [false]), work, {
        timeoutMs: 20,
        pollMs: 5,
      }),
    ).rejects.toThrow(
      /boot-migration lock .* not acquired within 20 ms.*DB_MIGRATION_LOCK_TIMEOUT_MS/,
    );
    expect(work).not.toHaveBeenCalled();
    expect(calls).not.toContain(UNLOCK);
    expect(calls[calls.length - 1]).toBe('release');
  });

  it('unlocks and releases the connection when the work fails', async () => {
    const calls: string[] = [];
    await expect(
      withMigrationLock(
        recordingDataSource(calls, [true]),
        () => Promise.reject(new Error('migration failed')),
        fast,
      ),
    ).rejects.toThrow('migration failed');
    expect(calls).toEqual(['connect', TRY, UNLOCK, 'release']);
  });
});
