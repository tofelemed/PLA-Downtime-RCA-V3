import { MigrationInterface, QueryRunner } from 'typeorm';
import { PlantOperationalDateFunction1794800100000 } from './migrations/1794800100000-PlantOperationalDateFunction';
import { PlantClockFunctionsPlanCache1795470100000 } from './migrations/1795470100000-PlantClockFunctionsPlanCache';

async function record(
  migration: MigrationInterface,
  step: 'up' | 'down',
): Promise<string[]> {
  const seen: string[] = [];
  const runner = {
    isTransactionActive: true,
    query: (sql: string, params?: unknown) => {
      if (params !== undefined) throw new Error('no bound parameters');
      seen.push(sql);
      return Promise.resolve([]);
    },
  } as unknown as QueryRunner;
  await migration[step](runner);
  return seen;
}

/** The query between the `$fn$` quotes of a CREATE FUNCTION statement. */
const bodyOf = (sql: string) => sql.split('$fn$')[1].trim();
const nameOf = (sql: string) => /FUNCTION "(\w+)"/.exec(sql)?.[1];

/**
 * P7 perf C: `trg_production_events_day` re-planned the SQL bodies of the plant clock functions on every row (a SQL
 * function with a FROM clause is never inlined, and its plan lives only as long as the calling statement). The
 * migration makes them PL/pgSQL, whose statement plans are kept for the session; each returns exactly the query it
 * returned before.
 */
describe('PlantClockFunctionsPlanCache1795470100000', () => {
  const migration = new PlantClockFunctionsPlanCache1795470100000();
  const original = new PlantOperationalDateFunction1794800100000();

  it('replaces both plant clock functions with PL/pgSQL returning the same query, stable and parallel safe', async () => {
    const before = await record(original, 'up');
    const after = await record(migration, 'up');
    expect(after.map(nameOf)).toEqual(before.map(nameOf));
    after.forEach((sql, index) => {
      expect(sql).toMatch(/CREATE OR REPLACE FUNCTION/);
      expect(sql).toMatch(/LANGUAGE plpgsql STABLE PARALLEL SAFE/);
      const body = bodyOf(sql);
      expect(body.startsWith('BEGIN\n  RETURN (')).toBe(true);
      expect(body.endsWith(');\nEND')).toBe(true);
      const query = body.slice('BEGIN\n  RETURN ('.length, -');\nEND'.length);
      expect(query.trim()).toBe(bodyOf(before[index]));
    });
  });

  it('down restores the SQL functions exactly as 1794800100000 created them', async () => {
    expect(await record(migration, 'down')).toEqual(
      await record(original, 'up'),
    );
  });
});
