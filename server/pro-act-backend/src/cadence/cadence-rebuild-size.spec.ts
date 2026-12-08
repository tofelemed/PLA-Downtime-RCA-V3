import { EntityManager } from 'typeorm';
import {
  measureRebuild,
  rebuildRunsAsJob,
  REBUILD_SIZE_SQL,
} from './cadence-rebuild-size';

const LIMITS = { maxEvents: 1000, maxDays: 31 };

describe('cadence rebuild size (P7 perf C)', () => {
  it('stays synchronous up to both limits and becomes a job past either one', () => {
    expect(rebuildRunsAsJob({ days: 31, events: 1000 }, LIMITS)).toBe(false);
    expect(rebuildRunsAsJob({ days: 0, events: 0 }, LIMITS)).toBe(false);
    expect(rebuildRunsAsJob({ days: 32, events: 10 }, LIMITS)).toBe(true);
    expect(rebuildRunsAsJob({ days: 3, events: 1001 }, LIMITS)).toBe(true);
  });

  it('measures the range’s current-period dates and the events starting inside them, counting no further than the limit', async () => {
    const query = jest.fn().mockResolvedValue([{ days: 4, events: 1001 }]);
    const manager = { query } as unknown as EntityManager;
    const range = {
      tenantId: 't',
      unitId: 'u',
      fromDate: '2026-11-01',
      toDate: null,
    };
    await expect(measureRebuild(manager, range, LIMITS)).resolves.toEqual({
      days: 4,
      events: 1001,
    });
    expect(query).toHaveBeenCalledWith(REBUILD_SIZE_SQL, [
      't',
      'u',
      '2026-11-01',
      null,
      1001,
    ]);
    expect(REBUILD_SIZE_SQL).toContain('"current_production_periods"');
    expect(REBUILD_SIZE_SQL).toContain('LIMIT $5');
  });

  it('reads an empty range as zero', async () => {
    const manager = {
      query: jest.fn().mockResolvedValue([{ days: null, events: null }]),
    } as unknown as EntityManager;
    await expect(
      measureRebuild(
        manager,
        {
          tenantId: 't',
          unitId: 'u',
          fromDate: '2026-11-01',
          toDate: '2026-11-02',
        },
        LIMITS,
      ),
    ).resolves.toEqual({ days: 0, events: 0 });
  });
});
