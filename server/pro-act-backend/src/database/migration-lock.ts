import { DataSource } from 'typeorm';

/** Advisory lock key (via `hashtext`) shared by every process that applies migrations at boot. */
export const MIGRATION_LOCK_KEY = 'traverse_forge:boot_migrations';

/**
 * Runs `work` while this process holds the database-wide boot-migration lock, so two API processes
 * started together never migrate the same database at once: the second waits, then finds nothing
 * pending. The session lock lives on a dedicated connection (the migrations use another one from the
 * pool) and is released on success, on failure, and by Postgres if the process dies.
 */
export async function withMigrationLock<T>(
  dataSource: DataSource,
  work: () => Promise<T>,
): Promise<T> {
  const runner = dataSource.createQueryRunner();
  await runner.connect();
  try {
    await runner.query('SELECT pg_advisory_lock(hashtext($1))', [
      MIGRATION_LOCK_KEY,
    ]);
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
