import { EntityManager } from 'typeorm';
import { loadDayCodingGate } from './day-coding-gate';
import { DayPeriodRow } from './day-periods';

interface ManagerDouble extends EntityManager {
  queries: string[];
}

/** An EntityManager double whose every query answers `rows`; the SQL texts are recorded. */
function managerDouble(options: { rows: unknown[] }): ManagerDouble {
  const queries: string[] = [];
  const double = {
    queries,
    query: (sql: string) => {
      queries.push(sql);
      return Promise.resolve(options.rows);
    },
  };
  return double as unknown as ManagerDouble;
}

const dayShiftRow: DayPeriodRow = {
  periodId: 'p1',
  isExcluded: false,
  workflow: 'approved',
  submittedBy: null,
  unitId: 'u1',
  localDate: '2026-11-03',
  shiftName: 'Day',
  utcStart: new Date('2026-11-03T02:30:00Z'),
  utcEnd: new Date('2026-11-03T14:30:00Z'),
  grain: 'shift',
  revisionId: 'r1',
  revision: 1,
};

describe('loadDayCodingGate (owner N4: no code default)', () => {
  it("no approved tolerance at the day's first period is 422 POLICY_NOT_APPROVED, never DAY_GATE_DEFAULT", async () => {
    const manager = managerDouble({ rows: [] });
    await expect(
      loadDayCodingGate(manager, { tenantId: 't', unitId: 'u1' }, [
        dayShiftRow,
      ]),
    ).rejects.toMatchObject({
      response: {
        code: 'POLICY_NOT_APPROVED',
        details: { kind: 'reconciliation_tolerance', unitId: 'u1' },
      },
    });
    // the tolerance lookup is the gate's first query; once it fails only why it did is read
    expect(manager.queries).toHaveLength(2);
    for (const sql of manager.queries) {
      expect(sql).toMatch(/"accounting_policies"/);
    }
  });

  it('a day without a period has no gate and reads nothing', async () => {
    const manager = managerDouble({ rows: [] });
    expect(
      await loadDayCodingGate(manager, { tenantId: 't', unitId: 'u1' }, []),
    ).toBeNull();
    expect(manager.queries).toHaveLength(0);
  });
});
