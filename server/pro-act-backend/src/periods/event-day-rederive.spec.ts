import { EntityManager } from 'typeorm';
import { rederiveEventDays } from './event-day-rederive';

function recordingManager(counts: number[]) {
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  const manager = {
    query: jest.fn((sql: string, params: unknown[]) => {
      calls.push({ sql, params });
      return Promise.resolve([[], counts[calls.length - 1] ?? 0]);
    }),
  } as unknown as EntityManager;
  return { manager, calls };
}

const scope = {
  tenantId: 't1',
  unitId: 'u1',
  dates: ['2026-11-03', '2026-11-04'],
  window: {
    start: new Date('2026-11-03T02:30:00Z'),
    end: new Date('2026-11-05T02:30:00Z'),
  },
};

describe('rederiveEventDays (B01, P4 review #4)', () => {
  it('runs one statement per index: the dated rows by production_date, then the window by start_time', async () => {
    const { manager, calls } = recordingManager([3, 2]);
    await expect(rederiveEventDays(manager, scope)).resolves.toBe(5);
    expect(calls).toHaveLength(2);
    expect(calls[0].sql).toContain('e."production_date" = ANY($3::date[])');
    expect(calls[0].sql).not.toContain('"start_time" >=');
    expect(calls[0].params).toEqual(['t1', 'u1', scope.dates]);
    expect(calls[1].sql).toContain(
      'e."start_time" >= $3 AND e."start_time" < $4',
    );
    expect(calls[1].sql).not.toContain('ANY(');
    expect(calls[1].params).toEqual([
      't1',
      'u1',
      scope.window.start,
      scope.window.end,
    ]);
    for (const { sql } of calls) {
      expect(sql).toContain('NOT EXISTS');
      expect(sql).toContain('"source_connection_id" IS NOT NULL');
    }
  });

  it('writes nothing without dates', async () => {
    const { manager, calls } = recordingManager([]);
    await expect(
      rederiveEventDays(manager, { ...scope, dates: [] }),
    ).resolves.toBe(0);
    expect(calls).toHaveLength(0);
  });
});
