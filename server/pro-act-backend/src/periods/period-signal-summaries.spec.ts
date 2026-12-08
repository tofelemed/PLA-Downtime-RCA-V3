import { EntityManager } from 'typeorm';
import { EngineSample } from '../domain/actuals/actuals.types';
import { SourceAuthorityPolicy } from '../domain/actuals/period/period-actuals.types';
import { Signal } from '../signals/entities/signal.entity';
import { engineSignalOf } from '../signals/signal-preview.service';
import { ResolvedPolicies } from './accounting-policies.service';
import { actualsInputHash } from './actuals-input-hash';
import { PeriodInputs, SignalInput } from './actuals-inputs.loader';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import { computePeriodActuals } from './period-actuals.compute';
import {
  loadSignalSummaries,
  sampleHorizon,
  signalSummariesOf,
} from './period-signal-summaries';
import { COVERAGE_GATE_DEFAULT } from './policy-bodies';
import { readsSummaries } from './signal-inputs.loader';
import { quantifiedWindows, WindowQuantities } from './signal-windows';
import {
  hierarchyLags,
  sliceSignalCandidates,
} from './slice-signal-candidates';

const FROM = new Date('2026-11-03T02:30:00Z');
const TO = new Date('2026-11-03T14:30:00Z');
const LAG = 1800;

const slice = {
  id: 'slice-day',
  tenantId: 'tenant-1',
  periodId: 'period-1',
  productId: 'product-hd5502',
  windowFrom: FROM,
  windowTo: TO,
  quantityUom: 't',
} as unknown as PeriodProductSlice;

const signalOf = (id: string, sourceKey: string, isAuthority = false) =>
  ({
    id,
    sourceKey,
    productId: null,
    isAuthority,
    version: 1,
    semanticType: 'counter',
    interpolation: 'step',
    maxGapSeconds: 43200,
    rateTimebase: null,
    resetPolicy: 'none',
    rolloverModulus: null,
    expectedMin: null,
    expectedMax: null,
    qualityPolicy: {},
    canonicalUom: 't',
  }) as unknown as Signal;

const plus = (at: Date, seconds: number) =>
  new Date(at.getTime() + seconds * 1000);

/** The slice window and its lag: the windows the loader quantifies for these policies (I08). */
const WINDOWS = quantifiedWindows(
  [slice],
  new Map([['mqtt' as const, [LAG]]]),
  'mqtt',
);

const counter = (
  signal: Signal,
  values: Array<[Date, string]>,
): SignalInput => {
  const samples = values.map(
    ([at, value]): EngineSample => ({ at, value, quality: 'good' }),
  );
  return {
    signal,
    source: 'mqtt' as const,
    sampleCount: samples.length,
    quantities: WindowQuantities.of(samples, engineSignalOf(signal), WINDOWS),
    versions: 1,
  };
};

const fq1001 = counter(signalOf('signal-fq1001', 'FQ1001.TOT'), [
  [FROM, '182400.00'],
  [TO, '182721.40'],
  [plus(TO, LAG), '182740.00'],
]);
const fq1002 = counter(signalOf('signal-fq1002', 'FQ1002.TOT'), [
  [FROM, '5000.00'],
  [TO, '5320.00'],
]);

const sourceAuthority: SourceAuthorityPolicy = {
  measurement: 'output',
  productId: null,
  primarySource: 'mqtt',
  fallback: null,
  conflictTolerance: 0,
  overrideRole: 'integration_admin',
  lateDataWindowDays: 45,
};

const withLag: SourceAuthorityPolicy = {
  ...sourceAuthority,
  measurementHierarchy: {
    boundary: 'reactor',
    conditions: [],
    entries: [
      {
        rank: 1,
        sourceClass: 'calibrated_primary',
        source: 'mqtt',
        signalSourceKey: null,
        boundary: 'reactor',
        boundaryAdjustment: {
          inventoryChangeAccounted: true,
          lagSeconds: LAG,
          evidenceRef: 'silo-lag',
        },
      },
    ],
  },
};

const policiesOf = (policy: SourceAuthorityPolicy): ResolvedPolicies => ({
  coverageGate: COVERAGE_GATE_DEFAULT,
  sourceAuthority: policy,
  refs: [],
  sourceAuthorityId: 'policy-1',
});

const inputs = (signals: SignalInput[]): PeriodInputs => ({
  events: [],
  stops: [],
  signals,
  adjustments: [],
});

const candidatesOf = (signals: SignalInput[], policy = sourceAuthority) =>
  sliceSignalCandidates([slice], inputs(signals), hierarchyLags(policy));

/**
 * The inputs a later run past the horizon reads: the rows the sample-based run stores, through JSON as Postgres
 * hands them back, loaded by `loadSignalSummaries`.
 */
/** Object keys in reverse order, deeply: jsonb hands stored objects back in its own key order. */
function reversedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reversedKeys);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .reverse()
      .map(([key, inner]) => [key, reversedKeys(inner)]),
  );
}

async function storedInputs(
  signals: SignalInput[],
  policy = sourceAuthority,
  readBack: (value: unknown) => unknown = (value) => value,
): Promise<SignalInput[]> {
  const rows = signalSummariesOf([slice], candidatesOf(signals, policy));
  const back = rows.map((row) => ({
    ...(readBack(JSON.parse(JSON.stringify(row))) as typeof row),
    slice_id: row.sliceId,
    signal_id: row.signalId,
    lag_seconds: row.lagSeconds,
  }));
  const manager = {
    query: () => Promise.resolve(back),
    findBy: () => Promise.resolve(signals.map((input) => input.signal)),
  } as unknown as EntityManager;
  return loadSignalSummaries(manager, 'period-1');
}

describe('sampleHorizon', () => {
  it('is one day inside the sample retention', () => {
    expect(sampleHorizon(new Date('2027-02-11T00:00:00Z'), 90)).toEqual(
      new Date('2026-11-14T00:00:00Z'),
    );
  });
});

describe('readsSummaries (P3 fix wave: the read margin decides)', () => {
  it('reads summaries once the period start less the max gap is past the horizon', () => {
    const horizon = sampleHorizon(new Date(), 90);
    const period = { utcStart: plus(horizon, 3600) };
    expect(readsSummaries(period, [{ maxGapSeconds: 0 }], new Date())).toBe(
      false,
    );
    expect(readsSummaries(period, [{ maxGapSeconds: 7200 }], new Date())).toBe(
      true,
    );
  });
});

describe('signalSummariesOf', () => {
  it('writes one row per slice, signal and lag from its samples', () => {
    const rows = signalSummariesOf([slice], candidatesOf([fq1001], withLag));
    expect(rows.map((row) => row.lagSeconds)).toEqual([0, LAG]);
    expect(rows[0]).toMatchObject({
      tenantId: 'tenant-1',
      periodId: 'period-1',
      sliceId: 'slice-day',
      signalId: 'signal-fq1001',
      source: 'mqtt',
      method: 'counter_delta',
      label: 'signal:signal-fq1001',
      quantity: '321.4',
      uom: 't',
      computedFromSamples: 3,
    });
  });

  it('stores every signal of a group, not only the authoritative one', () => {
    const rows = signalSummariesOf([slice], candidatesOf([fq1001, fq1002]));
    expect(rows.map((row) => row.signalId)).toEqual([
      'signal-fq1001',
      'signal-fq1002',
    ]);
  });

  it('never writes back a candidate read from a summary', async () => {
    const stored = await storedInputs([fq1001]);
    expect(signalSummariesOf([slice], candidatesOf(stored))).toEqual([]);
  });

  it('keeps the candidate of an unquantified signal, label included, through the store', async () => {
    const empty = counter(fq1001.signal, []);
    const [before] = candidatesOf([empty]);
    const [after] = candidatesOf(await storedInputs([empty]));
    expect(before.candidate.quantity).toBeNull();
    expect(after.candidate).toEqual(before.candidate);
  });
});

describe('computePeriodActuals from stored summaries', () => {
  const same = async (signals: SignalInput[], policy = sourceAuthority) => {
    const policies = policiesOf(policy);
    const before = computePeriodActuals([slice], inputs(signals), policies);
    const stored = await storedInputs(signals, policy);
    const after = computePeriodActuals([slice], inputs(stored), policies);
    expect(after.get('slice-day')).toEqual(before.get('slice-day'));
    return before.get('slice-day');
  };

  it('gives the same slice actuals as the samples did', async () => {
    expect(await same([fq1001])).toMatchObject({
      gross: '321.4',
      method: 'counter_delta',
    });
  });

  it('reproduces an ambiguous group (two unflagged signals) past the horizon', async () => {
    expect((await same([fq1001, fq1002]))?.gross).toBeNull();
  });

  it('reproduces the lagged hierarchy rank past the horizon', async () => {
    await same([fq1001], withLag);
  });

  it('a summary of another slice is not evidence for this one', async () => {
    const [other] = await storedInputs([fq1001]);
    other.summary = {
      ...(other.summary as NonNullable<SignalInput['summary']>),
      sliceId: 'slice-night',
    };
    const result = computePeriodActuals(
      [slice],
      inputs([other]),
      policiesOf(sourceAuthority),
    );
    expect(result.get('slice-day')?.gross).toBeNull();
  });
});

describe('actualsInputHash across the sample horizon (P3 fix wave)', () => {
  it('is the same from samples and from the stored summaries', async () => {
    const hashOf = (signals: SignalInput[]) =>
      actualsInputHash('2.4.6', {
        slices: [slice],
        inputs: inputs(signals),
        policies: policiesOf(withLag),
        candidates: candidatesOf(signals, withLag),
      });
    const stored = await storedInputs([fq1001, fq1002], withLag);
    expect(hashOf(stored)).toBe(hashOf([fq1001, fq1002]));
  });

  it('does not depend on the key order the stored summaries come back in', async () => {
    const hashOf = (signals: SignalInput[]) =>
      actualsInputHash('2.4.6', {
        slices: [slice],
        inputs: inputs(signals),
        policies: policiesOf(sourceAuthority),
        candidates: candidatesOf(signals),
      });
    const stored = await storedInputs([fq1001], sourceAuthority, reversedKeys);
    expect(hashOf(stored)).toBe(hashOf([fq1001]));
  });

  it('changes when a signal figure changes', () => {
    const changed = counter(fq1001.signal, [
      [FROM, '182400.00'],
      [TO, '182722.40'],
    ]);
    const hashOf = (signal: SignalInput) =>
      actualsInputHash('2.4.6', {
        slices: [slice],
        inputs: inputs([signal]),
        policies: policiesOf(sourceAuthority),
        candidates: candidatesOf([signal]),
      });
    expect(hashOf(changed)).not.toBe(hashOf(fq1001));
  });
});
