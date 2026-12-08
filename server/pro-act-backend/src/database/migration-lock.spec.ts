import { DataSource } from 'typeorm';
import { MIGRATION_LOCK_KEY, withMigrationLock } from './migration-lock';

/** A data source whose single query runner records what it is asked to do, in order. */
function recordingDataSource(calls: string[]): DataSource {
  const runner = {
    connect: jest.fn(() => {
      calls.push('connect');
      return Promise.resolve();
    }),
    query: jest.fn((sql: string, params: unknown[]) => {
      calls.push(`${sql} ${JSON.stringify(params)}`);
      return Promise.resolve([]);
    }),
    release: jest.fn(() => {
      calls.push('release');
      return Promise.resolve();
    }),
  };
  return { createQueryRunner: () => runner } as unknown as DataSource;
}

const LOCK = `SELECT pg_advisory_lock(hashtext($1)) ["${MIGRATION_LOCK_KEY}"]`;
const UNLOCK = `SELECT pg_advisory_unlock(hashtext($1)) ["${MIGRATION_LOCK_KEY}"]`;

describe('withMigrationLock (multi-process API: one migration runner at a time)', () => {
  it('holds the session advisory lock on its own connection while the work runs', async () => {
    const calls: string[] = [];
    const result = await withMigrationLock(recordingDataSource(calls), () => {
      calls.push('work');
      return Promise.resolve(3);
    });
    expect(result).toBe(3);
    expect(calls).toEqual(['connect', LOCK, 'work', UNLOCK, 'release']);
  });

  it('unlocks and releases the connection when the work fails', async () => {
    const calls: string[] = [];
    await expect(
      withMigrationLock(recordingDataSource(calls), () =>
        Promise.reject(new Error('migration failed')),
      ),
    ).rejects.toThrow('migration failed');
    expect(calls).toEqual(['connect', LOCK, UNLOCK, 'release']);
  });
});
