import { DataSource } from 'typeorm';

/** Advisory lock key (via `hashtext`) shared by every process that applies migrations at boot. */
export const MIGRATION_LOCK_KEY = 'traverse_forge:boot_migrations';

export interface MigrationLockWait {
  /** give up after this long (DB_MIGRATION_LOCK_TIMEOUT_MS) */
  timeoutMs: number;
  /** pause between two tries */
  pollMs?: number;
}

const DEFAULT_POLL_MS = 2_000;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Query = (sql: string, params: unknown[]) => Promise<unknown>;

/**
 * Runs `work` while this process holds the database-wide boot-migration lock, so two API processes
 * started together never migrate the same database at once: the second waits, then finds nothing
 * pending. The wait is bounded: the lock is tried every `pollMs` until `timeoutMs`, then the boot fails
 * with an error naming the lock (a stuck runner elsewhere) instead of hanging. The session lock lives on
 * a dedicated connection (the migrations use another one from the pool) and is released on success, on
 * failure, and by Postgres if the process dies.
 */
export async function withMigrationLock<T>(
  dataSource: DataSource,
  work: () => Promise<T>,
  wait: MigrationLockWait,
): Promise<T> {
  const runner = dataSource.createQueryRunner();
  await runner.connect();
  try {
    await acquire((sql, params) => runner.query(sql, params), wait);
    try {
      return await work();
    } finally {
      await runner.query('SELECT pg_advisory_unlock(hashtext($1))', [
        MIGRATION_LOCK_KEY,
      ]);
    }
  } finally {
    await runner.release();
  }
}

async function acquire(query: Query, wait: MigrationLockWait): Promise<void> {
  const deadline = Date.now() + wait.timeoutMs;
  for (;;) {
    const rows = (await query(
      'SELECT pg_try_advisory_lock(hashtext($1)) AS "locked"',
      [MIGRATION_LOCK_KEY],
    )) as Array<{ locked: boolean }>;
    if (rows[0]?.locked === true) return;
    if (Date.now() >= deadline) {
      throw new Error(
        `The boot-migration lock (${MIGRATION_LOCK_KEY}) was not acquired within ${wait.timeoutMs} ms: ` +
          'another process is still applying migrations or holds the lock. Check the other API ' +
          'processes, or raise DB_MIGRATION_LOCK_TIMEOUT_MS.',
      );
    }
    await pause(wait.pollMs ?? DEFAULT_POLL_MS);
  }
}
