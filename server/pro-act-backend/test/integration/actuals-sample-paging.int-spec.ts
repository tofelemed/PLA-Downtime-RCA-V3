import { SampleStore } from '../../src/signals/sample-store';
import {
  A,
  ActualsWorld,
  B,
  PeriodDetailBody,
  SliceActualsBody,
} from './support/actuals-world';

/** Samples of the 8 h shift A at 2 Hz: 57 601 instants, above the former 50 000 cap. */
const SAMPLES = 8 * 3600 * 2;

const only = (detail: PeriodDetailBody): SliceActualsBody => {
  expect(detail.data.slices).toHaveLength(1);
  const actuals = detail.data.slices[0].actuals;
  if (!actuals) throw new Error('slice without actuals');
  return actuals;
};

/**
 * P5 5.13a (I08): signals have no sample cap. An MQTT counter read every 0.5 s over shift A (57 601 samples, rising
 * 0.005 t a sample = 36 t/h) is read in keyset pages (`PERIOD_SAMPLE_PAGE_SIZE`) and quantified whole: 288 t by
 * counter delta, full coverage, never `too_many_samples`. Test data only.
 */
describe('actuals read every signal sample in pages (5.13a, I08)', () => {
  const env = new ActualsWorld();
  let periodId = '';
  let signalId = '';

  beforeAll(async () => {
    await env.start();
    const unit = env.world.unitA1;
    await env.approvedPlan(unit);
    await env.unitPolicy(unit, 'source_authority', {
      measurement: 'output',
      productId: null,
      primarySource: 'mqtt',
      fallback: null,
      cadenceSeconds: 60,
      conflictTolerance: 0,
      overrideRole: 'integration_admin',
    });
    await env.materialize([unit]);
    periodId = await env.periodId(unit, A);
    signalId = await env.signal({
      unitId: unit,
      semanticType: 'counter',
      connection: 'mqtt',
      from: A,
      to: B,
      maxGapSeconds: 60,
    });
    await env.app.get(SampleStore).ensurePartition(new Date(A));
    await env.rows(
      `INSERT INTO measurement_samples (id, observed_at, tenant_id, signal_id, value, quality, raw_id,
              raw_received_at, source_revision)
       SELECT uuid_generate_v4(), $1::timestamptz + make_interval(secs => i * 0.5), $2, $3, i * 0.005,
              'good', uuid_generate_v4(), now(), '1'
         FROM generate_series(0, $4::int) AS i`,
      [A, env.world.tenantA, signalId, SAMPLES],
    );
  }, 600_000);
  afterAll(() => env.stop());

  it('a 2 Hz counter over the 8 h shift gives 288 t by counter delta, no too_many_samples (I08)', async () => {
    const actuals = only(await env.recompute(periodId));
    expect(actuals).toMatchObject({
      gross: '288',
      method: 'counter_delta',
      coverageRatio: '1',
    });
    expect(actuals.exceptions.map((e) => e.code)).not.toContain(
      'too_many_samples',
    );
  });
});
