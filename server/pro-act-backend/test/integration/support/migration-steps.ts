import { IntegrationHarness } from '../harness';

/**
 * Reverts migrations one at a time (each undo committed on its own) until `name` is no longer in the migrations
 * table, so a round-trip case of one migration works whatever later migrations sit on top of it (Task 6.3a).
 * Throws when `name` was never applied: a case that reverts nothing must not pass.
 */
export async function revertThrough(
  harness: IntegrationHarness,
  name: string,
): Promise<void> {
  if (!(await isApplied(harness, name))) {
    throw new Error(`migration ${name} is not applied`);
  }
  while (await isApplied(harness, name)) {
    await harness.dataSource.undoLastMigration({ transaction: 'all' });
  }
}

async function isApplied(
  harness: IntegrationHarness,
  name: string,
): Promise<boolean> {
  const rows: unknown[] = await harness.dataSource.query(
    `SELECT 1 FROM "migrations" WHERE "name" = $1`,
    [name],
  );
  return rows.length > 0;
}
