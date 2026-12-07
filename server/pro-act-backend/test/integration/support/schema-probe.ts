import { IntegrationHarness } from '../harness';

/** Catalog reads of the migration round-trip specs (public schema of the harness database). */
export function schemaProbe(harness: IntegrationHarness) {
  const query = <T>(sql: string, params: unknown[] = []): Promise<T[]> =>
    harness.dataSource.query(sql, params);
  const any = async (sql: string, params: unknown[]) =>
    (await query(sql, params)).length > 0;
  return {
    query,
    columnExists: (table: string, column: string) =>
      any(
        `SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
        [table, column],
      ),
    tableExists: (table: string) =>
      any(
        `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1`,
        [table],
      ),
    constraintExists: (table: string, name: string) =>
      any(
        `SELECT 1 FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid WHERE t.relname = $1 AND c.conname = $2`,
        [table, name],
      ),
    indexExists: (name: string) =>
      any(
        `SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = $1`,
        [name],
      ),
    enumValues: async (type: string) =>
      (
        await query<{ value: string }>(
          `SELECT e.enumlabel AS "value" FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
            WHERE t.typname = $1 ORDER BY e.enumsortorder`,
          [type],
        )
      ).map((row) => row.value),
    rowCount: async (table: string, id: string) =>
      (await query(`SELECT 1 FROM "${table}" WHERE "id" = $1`, [id])).length,
  };
}
