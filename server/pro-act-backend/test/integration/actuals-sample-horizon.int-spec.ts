import { ActualsRunnerService } from '../../src/periods/actuals-runner.service';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

const DAY_START = '2026-11-03T02:30:00.000Z';

/**
 * P3 3.8b (I13, F2), isolated proact_p3_test: the Extruder1 Day shift of 3 Nov 2026 (02:30Z–14:30Z, HDPE-TRAIN
 * calendar, product HD5502) measured by the MQTT totaliser FQ1001.TOT (182400.00 → 182721.40 t = 321.4 t, MQTT the
 * only approved source) keeps its actuals when raw observations expire (30 days) and when its samples expire
 * (90 days): past the sample horizon the period is recomputed from the per-slice signal summaries the
 * sample-based run stored. Drops raw partitions of the file's cloned database: one test only.
 */
describe('Period actuals past the sample horizon (P3 3.8b)', () => {
  const env = new GatewayWorld();
  const trigger = { reason: 'test', requestedBy: null };
  let runner: ActualsRunnerService;
  let periodId: string;
  let signalId: string;

  /** One actuals run in its own transaction, as the worker runs it, at `now`. */
  const runAt = (now: Date) =>
    env.harness.dataSource.transaction((manager) =>
      runner.runIn(manager, periodId, trigger, now),
    );

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    runner = env.app.get(ActualsRunnerService);
    // HD5502 is Extruder1's only normal profile, so the Day period gets its default-product slice
    await env.rows(
      `UPDATE production_profiles SET operating_mode = 'test_retired' WHERE unit_id = $1 AND product_id = $2`,
      [env.extruder1, env.products.p2],
    );
    await env.unitPolicy(env.extruder1, 'source_authority', {
      measurement: 'output',
      productId: null,
      primarySource: 'mqtt',
      fallback: null,
      cadenceSeconds: 60,
      conflictTolerance: 0,
      overrideRole: 'integration_admin',
    });
    signalId = await env.signal({
      unitId: env.extruder1,
      semanticType: 'counter',
      connection: 'mqtt',
      from: '2026-11-01T00:00:00Z',
      to: '2030-01-01T00:00:00Z',
      maxGapSeconds: 43_200,
    });
    await env.rows(
      `UPDATE signals SET source_key = 'FQ1001.TOT', name = 'FQ1001.TOT' WHERE id = $1`,
      [signalId],
    );
    await env.samples(signalId, DAY_START, [
      [0, '182400.00'],
      [720, '182721.40'],
    ]);
    await env.materialize(
      [env.extruder1],
      '2026-11-03T02:30:00Z',
      '2026-11-03T14:30:00Z',
    );
    periodId = await env.periodId(env.extruder1, DAY_START);
  });
  afterAll(() => env.stop());

  it('recomputing after raw expiry (60 days) and after sample expiry (100 days) gives the same actuals', async () => {
    const actual = async () => {
      const a = await env.currentSliceActuals(periodId);
      return [Number(a.gross), a.method];
    };
    await runAt(new Date('2026-11-04T00:00:00Z'));
    expect(await actual()).toEqual([321.4, 'counter_delta']);
    expect(
      await env.rows(
        'SELECT signal_id FROM period_signal_summaries WHERE period_id = $1',
        [periodId],
      ),
    ).toHaveLength(1);
    await env.dropRawPartitionsBefore(new Date('2026-12-04T00:00:00Z')); // raw gone, samples kept
    await runAt(new Date('2027-01-02T00:00:00Z'));
    expect(await actual()).toEqual([321.4, 'counter_delta']);
    await env.rows('DELETE FROM measurement_samples WHERE signal_id = $1', [
      signalId,
    ]); // samples expired
    await runAt(new Date('2027-02-11T00:00:00Z')); // past the 90-day horizon → summaries
    expect(await actual()).toEqual([321.4, 'counter_delta']);
  });
});
