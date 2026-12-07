import { DataRetentionService } from '../../src/common/retention/data-retention.service';
import { RetentionPolicy } from '../../src/common/retention/retention-policy';
import { resetAppConfigForTests } from '../../src/config/app-config';
import { RawPartitionsService } from '../../src/intake/partitions/raw-partitions.service';
import { TOPIC } from '../fixtures/mqtt/gateway';
import { GatewayWorld } from './support/gateway-world';

const DAY_MS = 86_400_000;
const EXT1_STOP = 'downtime:MRN-HDPE-EXT1-DT-20261103T1205Z';

const addDays = (at: Date, days: number) =>
  new Date(at.getTime() + days * DAY_MS);

/** `raw_observations_dYYYYMMDD` of the UTC day of `at`. */
const dayPartition = (at: Date) =>
  `raw_observations_d${at.toISOString().slice(0, 10).replace(/-/g, '')}`;

/** Today 01:00Z + 200 days: no monthly partition covers it or the 31 days before it. */
const today = new Date();
const base = addDays(
  new Date(
    Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate(),
      1,
    ),
  ),
  200,
);

/**
 * P3 3.8a (I16, 06 §4.6), isolated proact_p3_test: raw MQTT messages are kept 30 days in UTC-day partitions; their
 * delivery identities and the source objects go at the same window, and ingestion order still holds afterwards,
 * because the gateway compares against the revision stored on the event, never against raw rows. The cases run in
 * order; the last one drops every partition older than its cutoff.
 */
describe('raw MQTT retention: 30 days, daily partitions (P3 3.8a)', () => {
  const env = new GatewayWorld();
  const policy: RetentionPolicy = {
    requestLogDays: null,
    auditTrailDays: null,
    rawDays: null,
    sampleDays: null,
    batchSize: 1000,
  };
  let retention: DataRetentionService;
  let partitions: RawPartitionsService;

  beforeAll(async () => {
    process.env.RAW_RETENTION_DAYS = '30';
    resetAppConfigForTests();
    await env.start();
    retention = new DataRetentionService(env.harness.dataSource);
    partitions = env.app.get(RawPartitionsService);
  }, 600_000);
  afterAll(() => env.stop());

  it('a correction after identity and source object are pruned still follows revision first (review focus 3)', async () => {
    for (const n of [4, 5]) await env.deliver(TOPIC.downtime, env.fresh(n));
    const later = addDays(new Date(), 1); // raw rows are never read for ordering
    await retention.pruneRawIdentities(later, 1000);
    await retention.pruneSourceObjects(later, 1000);
    expect(
      await env.rows(
        'SELECT 1 FROM source_objects WHERE source_object_id = $1',
        [EXT1_STOP],
      ),
    ).toEqual([]);
    await env.deliver(
      TOPIC.downtime,
      env.fresh(5, { end_time: '2026-11-03T12:31:03Z' }),
    ); // same revision 2, other content
    expect(await env.openExceptions('order_conflict')).toHaveLength(1);
    await env.deliver(TOPIC.downtime, env.fresh(6)); // revision 3
    expect((await env.events(EXT1_STOP))[0].end_time).toEqual(
      new Date('2026-11-03T12:30:03Z'),
    );
    await env.deliver(TOPIC.downtime, env.fresh(4)); // revision 1, late
    expect((await env.events(EXT1_STOP))[0].end_time).toEqual(
      new Date('2026-11-03T12:30:03Z'),
    );
  });

  it('an open exception whose raw message expired ends irrecoverable', async () => {
    // revision 3 applied above resolved the revision 2 conflict; a same-revision change of revision 3 opens a new one
    await env.deliver(
      TOPIC.downtime,
      env.fresh(6, { end_time: '2026-11-03T12:29:03Z' }),
    );
    const [open, ...others] = await env.openExceptions('order_conflict');
    expect(others).toEqual([]);
    await retention.expireQuarantines(addDays(new Date(), 1), 1000);
    const [row] = await env.rows<{ state: string; reason: string }>(
      `SELECT "state"::text AS "state", "detail"->>'reason' AS "reason" FROM "ingestion_exceptions" WHERE "id" = $1`,
      [open.id],
    );
    expect(row).toEqual({
      state: 'irrecoverable',
      reason: 'raw message expired (RAW_RETENTION_DAYS)',
    });
  });

  // last test of the file: apply() also drops today's partition, which the in-process partition cache still believes exists
  it('keeps raw rows exactly 30 days: the day-31 partition goes, day 29 stays', async () => {
    await partitions.ensureFor(addDays(base, -31));
    await partitions.ensureFor(addDays(base, -29));
    const result = await retention.apply(base, { ...policy, rawDays: 30 });
    expect(result.rawPartitions).toContain(dayPartition(addDays(base, -31)));
    expect(result.rawPartitions).not.toContain(
      dayPartition(addDays(base, -29)),
    );
    expect(await env.partitionExists(dayPartition(addDays(base, -29)))).toBe(
      true,
    );
  });
});
