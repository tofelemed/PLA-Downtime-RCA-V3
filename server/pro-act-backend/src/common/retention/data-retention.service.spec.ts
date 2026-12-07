import { DataSource } from 'typeorm';
import {
  DataRetentionService,
  RAW_EXPIRED_REASON,
} from './data-retention.service';
import { RetentionPolicy } from './retention-policy';

const NOW = new Date('2027-06-01T00:00:00Z');
const CUTOFF_30_D = new Date('2027-05-02T00:00:00Z');

const RAW_ONLY: RetentionPolicy = {
  requestLogDays: null,
  auditTrailDays: null,
  rawDays: 30,
  sampleDays: null,
  batchSize: 2,
};

interface Call {
  sql: string;
  params: unknown[];
}

/**
 * A data source whose `query` answers by statement: the old raw partitions, then `[rows, affected]` for the batched
 * statements from the queued counts of each table (an empty queue = 0 affected, which ends the batches).
 */
function fakeDataSource(
  partitions: string[],
  affected: Record<'exceptions' | 'identities' | 'objects', number[]>,
) {
  const calls: Call[] = [];
  const query = jest.fn((sql: string, params: unknown[] = []) => {
    calls.push({ sql, params });
    if (sql.includes('pg_inherits')) {
      return Promise.resolve(partitions.map((name) => ({ name })));
    }
    if (sql.startsWith('DROP TABLE')) return Promise.resolve([]);
    const queue = sql.includes('"ingestion_exceptions"')
      ? affected.exceptions
      : sql.includes('"raw_identities"')
        ? affected.identities
        : affected.objects;
    return Promise.resolve([[], queue.shift() ?? 0]);
  });
  const dataSource = { query, manager: { query } } as unknown as DataSource;
  return { dataSource, calls };
}

describe('DataRetentionService raw window (P3 3.8a, I16)', () => {
  it('drops daily and older monthly raw partitions, then reports the pruned identities and source objects', async () => {
    const { dataSource, calls } = fakeDataSource(
      ['raw_observations_y2027m04', 'raw_observations_d20270501', 'other_x'],
      { exceptions: [1], identities: [2, 2, 1], objects: [2, 0] },
    );

    const result = await new DataRetentionService(dataSource).apply(
      NOW,
      RAW_ONLY,
    );

    expect(result).toEqual({
      requestLog: 0,
      auditTrail: 0,
      rawPartitions: [
        'raw_observations_y2027m04',
        'raw_observations_d20270501',
      ],
      rawIdentities: 5,
      sourceObjects: 2,
      samplePartitions: [],
    });
    const drops = calls.filter((c) => c.sql.startsWith('DROP TABLE'));
    expect(drops.map((c) => c.sql)).toEqual([
      'DROP TABLE "raw_observations_y2027m04"',
      'DROP TABLE "raw_observations_d20270501"',
    ]);
    const batches = calls.filter(
      (c) => !c.sql.includes('pg_inherits') && !c.sql.startsWith('DROP'),
    );
    // exceptions 1 (< batch, done), identities 2 + 2 + 1, objects 2 + 0
    expect(batches).toHaveLength(6);
    for (const call of batches) {
      expect(call.params.slice(0, 2)).toEqual([CUTOFF_30_D, 2]);
    }
  });

  it('marks an open exception of an expired raw message irrecoverable, with the reason, before its identity goes', async () => {
    const { dataSource, calls } = fakeDataSource([], {
      exceptions: [1],
      identities: [1],
      objects: [],
    });

    const pruned = await new DataRetentionService(
      dataSource,
    ).pruneRawIdentities(CUTOFF_30_D, 10);

    expect(pruned).toBe(1);
    const [expire, identities] = calls;
    expect(expire.sql).toMatch(/UPDATE "ingestion_exceptions"/);
    expect(expire.sql).toMatch(/SET "state" = 'irrecoverable'/);
    expect(expire.sql).toMatch(/"state" = 'open' AND "raw_received_at" < \$1/);
    expect(expire.params).toEqual([CUTOFF_30_D, 10, RAW_EXPIRED_REASON]);
    expect(RAW_EXPIRED_REASON).toBe('raw message expired (RAW_RETENTION_DAYS)');
    expect(identities.sql).toMatch(/DELETE FROM "raw_identities"/);
    expect(identities.sql).toMatch(
      /"received_at" < \$1 ORDER BY "received_at"/,
    );
  });

  it('prunes source objects by last_seen, oldest first, in batches', async () => {
    const { dataSource, calls } = fakeDataSource([], {
      exceptions: [],
      identities: [],
      objects: [3, 3, 1],
    });

    const pruned = await new DataRetentionService(
      dataSource,
    ).pruneSourceObjects(CUTOFF_30_D, 3);

    expect(pruned).toBe(7);
    expect(calls).toHaveLength(3);
    expect(calls[0].sql).toMatch(
      /"last_seen" < \$1 ORDER BY "last_seen" LIMIT \$2/,
    );
  });

  it('touches no identity or source object without a raw window', async () => {
    const { dataSource, calls } = fakeDataSource([], {
      exceptions: [],
      identities: [],
      objects: [],
    });

    const result = await new DataRetentionService(dataSource).apply(NOW, {
      ...RAW_ONLY,
      rawDays: null,
    });

    expect(result).toMatchObject({
      rawPartitions: [],
      rawIdentities: 0,
      sourceObjects: 0,
    });
    expect(calls).toEqual([]);
  });
});
