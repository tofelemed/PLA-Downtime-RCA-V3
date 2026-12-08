import { DataSource } from 'typeorm';
import { PostgresThrottlerStorage } from '../../src/common/throttling/postgres-throttler-storage';
import { ThrottlerRecord } from '../../src/common/throttling/shared-rate-limit';
import { IntegrationHarness } from './harness';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Multi-process API, security review 8 Dec 2026: the sign-in routes count in `throttle_buckets`, so two API
 * processes (two connection pools here) enforce ONE limit together, with the in-memory store's rules
 * (window, block over the limit, blocked hits not counted, fresh window afterwards). Test data only.
 */
describe('PostgresThrottlerStorage: one rate-limit bucket shared by every API process', () => {
  const harness = new IntegrationHarness();
  let second: DataSource;
  let processA: PostgresThrottlerStorage;
  let processB: PostgresThrottlerStorage;

  beforeAll(async () => {
    await harness.start();
    second = new DataSource(harness.dataSource.options);
    await second.initialize();
    processA = new PostgresThrottlerStorage(harness.dataSource);
    processB = new PostgresThrottlerStorage(second);
  });
  afterAll(async () => {
    await second?.destroy();
    await harness.stop();
  });
  beforeEach(() => harness.truncateAll());

  it('counts the hits of both processes in one bucket and blocks the one past the limit', async () => {
    const key = 'shared:login-ip:10.0.0.7';
    const hits: ThrottlerRecord[] = [];
    for (const store of [processA, processB, processA, processB, processA]) {
      hits.push(await store.increment(key, 60_000, 4, 30_000));
    }
    expect(hits.map((hit) => hit.totalHits)).toEqual([1, 2, 3, 4, 5]);
    expect(hits.map((hit) => hit.isBlocked)).toEqual([
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(hits[4].timeToBlockExpire).toBeGreaterThan(0);
    expect(hits[4].timeToBlockExpire).toBeLessThanOrEqual(30);
    expect(hits[0].timeToExpire).toBeLessThanOrEqual(60);

    const whileBlocked = await processB.increment(key, 60_000, 4, 30_000);
    expect(whileBlocked).toMatchObject({ totalHits: 5, isBlocked: true });
  });

  it('serialises concurrent hits from both processes: no hit is lost', async () => {
    const key = 'shared:refresh-ip:10.0.0.8';
    await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        (index % 2 ? processA : processB).increment(key, 60_000, 100, 60_000),
      ),
    );
    const [row] = await harness.dataSource.query<Array<{ hits: number }>>(
      `SELECT "hits" FROM "throttle_buckets" WHERE "key" = $1`,
      [key],
    );
    expect(row.hits).toBe(20);
  });

  it('starts a fresh window once the window or the block has ended, and the purge drops ended buckets only', async () => {
    const windowKey = 'shared:login-ip:10.0.0.9';
    const blockKey = 'shared:login-ip:10.0.0.10';
    const liveKey = 'shared:login-ip:10.0.0.11';
    await processA.increment(windowKey, 1_000, 5, 1_000);
    await processA.increment(blockKey, 1_000, 1, 1_000);
    expect(
      (await processB.increment(blockKey, 1_000, 1, 1_000)).isBlocked,
    ).toBe(true);
    await processA.increment(liveKey, 60_000, 5, 60_000);
    await pause(1_200);

    expect(await processB.increment(windowKey, 1_000, 5, 1_000)).toMatchObject({
      totalHits: 1,
      isBlocked: false,
    });
    expect(await processB.increment(blockKey, 1_000, 1, 1_000)).toMatchObject({
      totalHits: 1,
      isBlocked: false,
    });

    await pause(1_200);
    expect(await processA.purgeExpired()).toBe(2);
    const keys = await harness.dataSource.query<Array<{ key: string }>>(
      `SELECT "key" FROM "throttle_buckets" ORDER BY "key"`,
    );
    expect(keys.map((row) => row.key)).toEqual([liveKey]);
  });
});
