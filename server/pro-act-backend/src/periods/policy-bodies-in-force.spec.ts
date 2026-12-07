import { EntityManager } from 'typeorm';
import { policyBodiesInForce } from './policy-bodies-in-force';

interface ManagerDouble {
  manager: EntityManager;
  queries: string[];
  params: unknown[][];
}

/** An EntityManager double that records each query and answers `rows`. */
function managerDouble(options: { rows: unknown[] }): ManagerDouble {
  const queries: string[] = [];
  const params: unknown[][] = [];
  const query = (sql: string, values: unknown[] = []) => {
    queries.push(sql);
    params.push(values);
    return Promise.resolve(options.rows);
  };
  return {
    manager: { query } as unknown as EntityManager,
    queries,
    params,
  };
}

describe('policyBodiesInForce (F01, D-P6-3)', () => {
  it('the bulk resolver never returns an unapproved version of any kind', async () => {
    const double = managerDouble({ rows: [] });
    await policyBodiesInForce(double.manager, 'reconciliation_tolerance', [
      { tenantId: 't', unitId: 'u', at: new Date() },
    ]);
    expect(double.queries[0]).toMatch(/a\."approved_at" IS NOT NULL/);
    expect(double.queries[0]).not.toMatch(/NOT IN \('source_authority'/);
    expect(double.params[0][3]).toBe('reconciliation_tolerance');
  });

  it('answers the bodies by lookup position, undefined where none is in force; no lookup, no query', async () => {
    const double = managerDouble({
      rows: [{ ord: 2, body: { mode: 'zero' } }],
    });
    const lookups = [
      { tenantId: 't', unitId: 'u1', at: new Date() },
      { tenantId: 't', unitId: 'u2', at: new Date() },
    ];
    expect(
      await policyBodiesInForce(double.manager, 'oee_policy', lookups),
    ).toEqual([undefined, { mode: 'zero' }]);
    const idle = managerDouble({ rows: [] });
    expect(await policyBodiesInForce(idle.manager, 'oee_policy', [])).toEqual(
      [],
    );
    expect(idle.queries).toHaveLength(0);
  });
});
