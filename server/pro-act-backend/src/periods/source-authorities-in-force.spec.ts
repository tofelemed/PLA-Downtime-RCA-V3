import { EntityManager } from 'typeorm';
import { SOURCE_AUTHORITY_DEFAULT } from './policy-bodies';
import { sourceAuthoritiesInForce } from './source-authorities-in-force';

/** A manager double: the first query answers the units, the second the bodies in force by position. */
function managerDouble(
  units: string[],
  bodies: Array<{ ord: number; body: unknown }>,
) {
  const queries: string[] = [];
  const answers: unknown[][] = [units.map((id) => ({ id })), bodies];
  const query = (sql: string) => {
    queries.push(sql);
    return Promise.resolve(answers[queries.length - 1] ?? []);
  };
  return { manager: { query } as unknown as EntityManager, queries };
}

describe('sourceAuthoritiesInForce (5.13b)', () => {
  it('reads the units and their approved versions in two statements; an unreadable body sets no policy', async () => {
    const double = managerDouble(
      ['ext1', 'bag1', 'pel1'],
      [
        {
          ord: 1,
          body: { ...SOURCE_AUTHORITY_DEFAULT, lateDataWindowDays: 7 },
        },
        { ord: 3, body: { measurement: 'state' } },
      ],
    );
    const found = await sourceAuthoritiesInForce(
      double.manager,
      't1',
      new Date('2026-11-13T15:00:00Z'),
    );
    expect(double.queries).toHaveLength(2);
    expect(double.queries[1]).toMatch(/a\."approved_at" IS NOT NULL/);
    expect(found.unitIds).toEqual(['ext1', 'bag1', 'pel1']);
    expect([...found.policies.keys()]).toEqual(['ext1']);
    expect(found.policies.get('ext1')?.lateDataWindowDays).toBe(7);
  });
});
