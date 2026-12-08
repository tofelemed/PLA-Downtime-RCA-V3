import { DataSource } from 'typeorm';
import {
  EngineSample,
  EngineSignal,
  QuantityResult,
} from '../../src/domain/actuals/actuals.types';
import { formatDec, toDec, ZERO } from '../../src/domain/actuals/decimal';
import { SignalQuantity } from '../../src/domain/actuals/signal-quantity';
import { foldSamples } from '../../src/periods/signal-inputs.loader';
import { WindowQuantities } from '../../src/periods/signal-windows';
import { SampleStore } from '../../src/signals/sample-store';
import {
  perStepCounterDelta,
  perStepIntegrateRate,
} from '../support/actuals-per-step-reference';
import {
  A,
  ActualsWorld,
  B,
  C,
  HOUR,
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

/** The figures a period reads from a result (quantity, coverage, measured / estimated, findings by code). */
function figures(result: QuantityResult) {
  const observed = new Set(['delta', 'reset', 'rollover', 'integral']);
  const sum = (basis: string) =>
    formatDec(
      result.segments
        .filter(
          (s) => observed.has(s.kind) && (s.basis ?? 'measured') === basis,
        )
        .reduce((total, s) => total.plus(toDec(s.quantity) ?? ZERO), ZERO),
    );
  return {
    quantity: result.quantity,
    qualityState: result.qualityState,
    coverage: result.coverage,
    measured: sum('measured'),
    estimated: sum('estimated'),
    codes: [...new Set(result.exceptions.map((e) => e.code))].sort(),
  };
}

const resultOf = (quantity: SignalQuantity | undefined): QuantityResult => {
  if (
    !quantity ||
    quantity.engine === 'none' ||
    quantity.engine === 'output_events'
  )
    throw new Error('no counter / rate result');
  return quantity.result;
};

/**
 * 5.13a-b (I08): page-cut equality on proact_test. A 2 Hz signal over shift A and half of shift B (86 401 samples,
 * about 61 000 in the read range of shift A with its margin and 30 min lag) with a 200 s hole, three bad samples every 997 and a rollover at 250 t is folded page by page from
 * measurement_samples at page sizes 1 000 and 997 and in one page; every window (shift A, shift A shifted by the 30 min
 * lag, a 2 h window inside) gives the identical result, and its figures equal the per-step engine over the whole
 * array. Test data only.
 */
describe('paged quantification equals the whole period on real samples (5.13a-b, I08)', () => {
  const env = new ActualsWorld();
  let signalId = '';
  const COUNT = 12 * 3600 * 2;
  const windows = [
    { from: new Date(A), to: new Date(B) },
    {
      from: new Date(Date.parse(A) + 1800_000),
      to: new Date(Date.parse(B) + 1800_000),
    },
    {
      from: new Date(Date.parse(A) + HOUR),
      to: new Date(Date.parse(A) + 3 * HOUR),
    },
  ];
  const counter: EngineSignal = {
    semanticType: 'counter',
    interpolation: 'linear',
    maxGapSeconds: 60,
    resetPolicy: 'detect_drop',
    rolloverModulus: '250',
    rateTimebase: 'h',
    canonicalUom: 't',
  };
  const rate: EngineSignal = {
    semanticType: 'rate',
    interpolation: 'step',
    maxGapSeconds: 60,
    rateTimebase: 'h',
    canonicalUom: 't',
  };

  beforeAll(async () => {
    await env.start();
    signalId = await env.signal({
      unitId: env.world.unitA2,
      semanticType: 'counter',
      connection: 'mqtt',
      from: A,
      to: C,
      maxGapSeconds: 60,
    });
    await env.app.get(SampleStore).ensurePartition(new Date(A));
    await env.rows(
      `INSERT INTO measurement_samples (id, observed_at, tenant_id, signal_id, value, quality, raw_id,
              raw_received_at, source_revision)
       SELECT uuid_generate_v4(), $1::timestamptz + make_interval(secs => i * 0.5), $2, $3,
              mod(i * 0.005, 250), (CASE WHEN mod(i, 997) < 3 THEN 'bad' ELSE 'good' END)::measurement_sample_quality,
              uuid_generate_v4(), now(), '1'
         FROM generate_series(0, $4::int) AS i
        WHERE i NOT BETWEEN 20000 AND 20400`,
      [A, env.world.tenantA, signalId, COUNT],
    );
  }, 600_000);
  afterAll(() => env.stop());

  const fold = async (signal: EngineSignal, pageSize: number) => {
    const sink = new WindowQuantities(signal, windows);
    const read = await foldSamples(
      env.app.get(DataSource).manager,
      env.app.get(SampleStore),
      {
        tenantId: env.world.tenantA,
        signalIds: [signalId],
        from: new Date(Date.parse(A) - 60_000),
        to: new Date(Date.parse(B) + 1860_000 + 60_000),
        pageSize,
        maxTotal: 10_000_000,
        sink,
      },
    );
    return { read, quantities: sink.finish() };
  };

  it.each([
    ['counter', counter],
    ['rate', rate],
  ])(
    '%s: pages of 1 000 and 997 give exactly the one-page result; figures equal the per-step engine',
    async (_name, signal) => {
      const one = await fold(signal, COUNT + 10);
      expect(one.read.truncated).toBe(false);
      expect(one.read.count).toBeGreaterThan(60_000);
      for (const pageSize of [1000, 997]) {
        const paged = await fold(signal, pageSize);
        expect(paged.read).toEqual(one.read);
        expect(paged.quantities).toEqual(one.quantities);
      }
      const rows = await env.app
        .get(SampleStore)
        .samplesPage(env.app.get(DataSource).manager, {
          tenantId: env.world.tenantA,
          signalId,
          after: null,
          from: new Date(Date.parse(A) - 60_000),
          to: new Date(Date.parse(B) + 1860_000 + 60_000),
          limit: COUNT + 10,
        });
      const all: EngineSample[] = rows.map((row) => ({
        at: row.observedAt,
        value: row.value,
        quality: row.quality,
      }));
      const perStep =
        signal.semanticType === 'counter'
          ? perStepCounterDelta
          : perStepIntegrateRate;
      for (const window of windows) {
        const key = `${window.from.getTime()}|${window.to.getTime()}`;
        const coalesced = resultOf(one.quantities.get(key)?.quantity);
        const before = perStep(all, signal, window);
        expect(figures(coalesced)).toEqual(figures(before));
        expect(coalesced.segments.length).toBeLessThan(
          before.segments.length / 100,
        );
      }
    },
  );
});
