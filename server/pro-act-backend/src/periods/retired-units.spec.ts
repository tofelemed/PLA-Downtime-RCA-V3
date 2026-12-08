import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { serviceActor } from '../reconciliation/workflow-recorder';
import { beforeRetirement, retireUnitFuture } from './retired-units';

const row = (unitId: string, utcStart: string) => ({
  unitId,
  utcStart: new Date(utcStart),
});

describe('beforeRetirement (7.1, F08)', () => {
  it('keeps only rows that start before their unit retired', () => {
    const at = new Map([['line2', new Date('2026-11-10T02:30:00Z')]]);
    expect(
      beforeRetirement(
        [
          row('line2', '2026-11-09T14:30:00Z'),
          row('line2', '2026-11-10T02:30:00Z'),
          row('ext1', '2026-11-12T02:30:00Z'),
        ],
        at,
      ).map((r) => [r.unitId, r.utcStart.toISOString()]),
    ).toEqual([
      ['line2', '2026-11-09T14:30:00.000Z'],
      ['ext1', '2026-11-12T02:30:00.000Z'],
    ]);
  });
});

/** A manager answering the SQL of `retireUnitFuture` from a script; records each statement. */
function scriptedManager(answers: {
  periods: Array<{ id: string }>;
  blockers: Array<{ date: string; kind: string }>;
}) {
  const statements: string[] = [];
  const query = jest.fn((sql: string) => {
    statements.push(sql);
    if (sql.includes('CROSS JOIN LATERAL'))
      return Promise.resolve(answers.blockers);
    if (sql.includes('FROM "current_production_periods"'))
      return Promise.resolve(answers.periods);
    if (sql.startsWith('DELETE FROM "shift_instances"'))
      return Promise.resolve([[], 5]);
    if (sql.startsWith('UPDATE "production_periods"'))
      return Promise.resolve([[], answers.periods.length]);
    return Promise.resolve([]);
  });
  const manager = {
    query,
    find: jest.fn(() => Promise.resolve([])),
  } as unknown as EntityManager;
  return { manager, statements };
}

const input = {
  tenantId: 't1',
  unitId: 'u1',
  at: new Date('2026-11-10T08:00:00Z'),
  actor: serviceActor('test'),
};

describe('retireUnitFuture (7.1, F08)', () => {
  it('locks the later periods in id order before checking them, then deletes later instances and retires the periods', async () => {
    const { manager, statements } = scriptedManager({
      periods: [{ id: 'p1' }, { id: 'p2' }],
      blockers: [],
    });
    await expect(retireUnitFuture(manager, input)).resolves.toEqual({
      instancesDeleted: 5,
      periodsRetired: 2,
    });
    const firstLock = statements.findIndex((s) =>
      s.includes('pg_advisory_xact_lock'),
    );
    const blockerCheck = statements.findIndex((s) =>
      s.includes('CROSS JOIN LATERAL'),
    );
    expect(firstLock).toBeGreaterThan(-1);
    expect(blockerCheck).toBeGreaterThan(firstLock);
    expect(
      statements.some((s) => s.startsWith('DELETE FROM "shift_instances"')),
    ).toBe(true);
  });

  it('refuses with 409 UNIT_HAS_ACCOUNTED_PERIODS naming the dates when a later period has a blocker; nothing is deleted', async () => {
    const { manager, statements } = scriptedManager({
      periods: [{ id: 'p1' }],
      blockers: [
        { date: '2026-11-12', kind: 'approved_revision' },
        { date: '2026-11-12', kind: 'data_hold' },
      ],
    });
    const refusal = await retireUnitFuture(manager, input).catch(
      (error: unknown) => error,
    );
    expect(refusal).toBeInstanceOf(ConflictException);
    const body = (refusal as ConflictException).getResponse() as {
      code: string;
      details: { dates: string[] };
    };
    expect(body.code).toBe('UNIT_HAS_ACCOUNTED_PERIODS');
    expect(body.details.dates).toEqual(['2026-11-12']);
    expect(statements.some((s) => s.startsWith('DELETE'))).toBe(false);
  });
});
