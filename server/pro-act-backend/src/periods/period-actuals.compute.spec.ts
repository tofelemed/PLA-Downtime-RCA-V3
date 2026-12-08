import { Dec } from '../domain/actuals/decimal';
import { EngineSample } from '../domain/actuals/actuals.types';
import {
  HierarchyEntry,
  SourceAuthorityPolicy,
} from '../domain/actuals/period/period-actuals.types';
import { Signal } from '../signals/entities/signal.entity';
import { engineSignalOf } from '../signals/signal-preview.service';
import { ResolvedPolicies } from './accounting-policies.service';
import { PeriodInputs, SignalInput } from './actuals-inputs.loader';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import { computePeriodActuals } from './period-actuals.compute';
import { COVERAGE_GATE_DEFAULT } from './policy-bodies';
import { quantifiedWindows, WindowQuantities } from './signal-windows';

const T0 = Date.parse('2027-03-01T06:00:00Z');
const at = (hours: number) => new Date(T0 + hours * 3_600_000);

const slice = {
  id: 'slice-1',
  productId: 'product-hdpe',
  windowFrom: at(0),
  windowTo: at(8),
  quantityUom: 't',
} as unknown as PeriodProductSlice;

function signal(sourceKey: string, isAuthority = false): Signal {
  return {
    id: `signal-${sourceKey}`,
    sourceKey,
    productId: null,
    isAuthority,
    version: 1,
    semanticType: 'counter',
    interpolation: 'step',
    maxGapSeconds: 3600,
    rateTimebase: null,
    resetPolicy: 'none',
    rolloverModulus: null,
    expectedMin: null,
    expectedMax: null,
    qualityPolicy: {},
    canonicalUom: 't',
  } as unknown as Signal;
}

/** Hourly totalizer readings from `fromHour` to `toHour`, +25 t an hour. */
function hourly(fromHour: number, toHour: number): EngineSample[] {
  return Array.from({ length: toHour - fromHour + 1 }, (_, i) => ({
    at: at(fromHour + i),
    value: String(1000 + 25 * i),
    quality: 'good' as const,
  }));
}

/** The slice window and its 2 h packing lag: the windows the loader quantifies for these policies (I08). */
const LAGS = new Map([['mqtt' as const, [7200]]]);

const input = (
  source: SignalInput['source'],
  of: Signal,
  samples: EngineSample[],
): SignalInput => ({
  signal: of,
  source,
  sampleCount: samples.length,
  quantities: WindowQuantities.of(
    samples,
    engineSignalOf(of),
    quantifiedWindows([slice], LAGS, source),
  ),
  versions: 1,
});

const entry = (overrides: Partial<HierarchyEntry>): HierarchyEntry => ({
  rank: 1,
  sourceClass: 'calibrated_primary',
  source: 'pi_counter',
  signalSourceKey: null,
  boundary: 'reactor_outlet',
  boundaryAdjustment: null,
  ...overrides,
});

function policies(packingAccounted: boolean): ResolvedPolicies {
  const sourceAuthority: SourceAuthorityPolicy = {
    measurement: 'output',
    productId: null,
    primarySource: 'pi_counter',
    fallback: null,
    conflictTolerance: 0,
    overrideRole: 'integration_admin',
    lateDataWindowDays: 45,
    measurementHierarchy: {
      boundary: 'reactor_outlet',
      conditions: ['primary_missing', 'primary_bad_quality'],
      entries: [
        entry({ rank: 1, signalSourceKey: 'FT-101.TOT' }),
        entry({
          rank: 2,
          sourceClass: 'redundant_measurement',
          signalSourceKey: 'FT-102.TOT',
        }),
        entry({
          rank: 3,
          sourceClass: 'reconciled_record',
          source: 'mqtt',
          signalSourceKey: 'PK-1.BAGGED',
          boundary: 'packing',
          boundaryAdjustment: {
            inventoryChangeAccounted: packingAccounted,
            lagSeconds: 7200,
            evidenceRef: 'silo S-1 level-to-mass reconciliation PA-2027-03',
          },
        }),
      ],
    },
  };
  return {
    coverageGate: COVERAGE_GATE_DEFAULT,
    sourceAuthority,
    refs: [],
    sourceAuthorityId: 'policy-1',
  };
}

function inputs(signals: SignalInput[]): PeriodInputs {
  return { events: [], stops: [], signals, adjustments: [] };
}

const primary = signal('FT-101.TOT', true);
const redundant = signal('FT-102.TOT');
const packing = signal('PK-1.BAGGED');

describe('computePeriodActuals with an SME E7 measurement hierarchy', () => {
  it('a redundant meter named by its signal stands in for the unavailable totalizer, flagged', () => {
    const result = computePeriodActuals(
      [slice],
      inputs([
        input('pi_counter', primary, []),
        input('pi_counter', redundant, hourly(0, 8)),
      ]),
      policies(true),
    ).get('slice-1');
    expect(result?.gross).toBe('200');
    expect(result?.qualityState).toBe('complete');
    expect(result?.substitution).toMatchObject({
      used: { rank: 2, sourceClass: 'redundant_measurement' },
      replaced: { rank: 1, sourceClass: 'calibrated_primary' },
      reason: 'primary_missing',
      crossBoundary: null,
    });
    expect(result?.findings.map((f) => f.code)).not.toContain(
      'ambiguous_signal',
    );
  });

  it('a packing counter 2 h downstream counts over the lagged window once the stock change is accounted for', () => {
    const result = computePeriodActuals(
      [slice],
      inputs([
        input('pi_counter', primary, []),
        input('pi_counter', redundant, []),
        input('mqtt', packing, hourly(2, 10)),
      ]),
      policies(true),
    ).get('slice-1');
    expect(result?.gross).toBe('200');
    expect(result?.coverageRatio).toBe('1');
    expect(result?.substitution?.crossBoundary).toEqual({
      fromBoundary: 'packing',
      lagSeconds: 7200,
      evidenceRef: 'silo S-1 level-to-mass reconciliation PA-2027-03',
    });
    expect(result?.findings.map((f) => f.code)).toContain(
      'cross_boundary_substitution',
    );
  });

  it('without the stock change the packing total is never a silent substitute', () => {
    const result = computePeriodActuals(
      [slice],
      inputs([
        input('pi_counter', primary, []),
        input('pi_counter', redundant, []),
        input('mqtt', packing, hourly(2, 10)),
      ]),
      policies(false),
    ).get('slice-1');
    expect(result?.gross).toBeNull();
    expect(result?.substitution).toBeNull();
    expect(result?.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'boundary_mismatch',
          severity: 'problem',
        }),
      ]),
    );
  });
});

describe('computePeriodActuals past the sample security bound (5.13a)', () => {
  it('a signal with more than PERIOD_SAMPLE_MAX_TOTAL samples is not quantified and says too_many_samples', () => {
    const result = computePeriodActuals(
      [slice],
      inputs([{ ...input('pi_counter', primary, []), truncated: true }]),
      policies(true),
    ).get('slice-1');
    expect(result?.gross).toBeNull();
    expect(result?.findings.map((f) => f.code)).toContain('too_many_samples');
  });
});

describe('computePeriodActuals with a manual primary (3.9, I06)', () => {
  const event = (
    identity: string,
    sourceKind: 'manual' | 'source',
    quantity: string,
  ) => ({
    identity,
    revision: 1,
    start: at(0),
    end: at(8),
    quantity,
    rejects: null,
    uom: 't',
    sourceKind,
  });

  it('counts only people-entered output when the version names manual', () => {
    const manual: ResolvedPolicies = {
      ...policies(true),
      sourceAuthority: {
        ...policies(true).sourceAuthority,
        primarySource: 'manual',
        measurementHierarchy: undefined,
      },
    };
    const results = computePeriodActuals(
      [slice],
      {
        ...inputs([]),
        events: [
          event('m-1', 'manual', '321.4'),
          event('f-1', 'source', '300'),
        ],
      },
      manual,
    );
    expect(results.get('slice-1')).toMatchObject({
      gross: '321.4',
      method: 'output_events',
    });
  });
});

describe('computePeriodActuals: outputs count once per source authority (5.10, I04)', () => {
  const output = (
    identity: string,
    quantity: string,
    origin: 'pi' | 'mqtt' | 'manual',
  ) => ({
    identity,
    revision: 1,
    start: at(3),
    end: at(4),
    quantity,
    rejects: null,
    uom: 't',
    sourceKind: origin === 'manual' ? ('manual' as const) : ('source' as const),
    origin,
  });
  const primaryOf = (
    primarySource: SourceAuthorityPolicy['primarySource'],
  ): ResolvedPolicies => ({
    ...policies(true),
    sourceAuthority: {
      ...policies(true).sourceAuthority,
      primarySource,
      measurementHierarchy: undefined,
    },
  });
  const gross = (
    events: ReturnType<typeof output>[],
    primarySource: SourceAuthorityPolicy['primarySource'],
  ) =>
    computePeriodActuals(
      [slice],
      { ...inputs([]), events },
      primaryOf(primarySource),
    ).get('slice-1')?.gross;

  it('a PI and a manual output event for the same hour count once (I04)', () => {
    expect(
      gross(
        [output('pi1', '28', 'pi'), output('m1', '28', 'manual')],
        'pi_output_ef',
      ),
    ).toBe('28');
  });

  it('a PI and an MQTT output event for the same hour count once (04 row 5.10, T10.1)', () => {
    expect(
      gross(
        [output('pi1', '28', 'pi'), output('q1', '28', 'mqtt')],
        'pi_output_ef',
      ),
    ).toBe('28');
  });

  it('guard: with manual as primary the same input gives 28 t from the manual event', () => {
    expect(
      gross(
        [output('pi1', '28', 'pi'), output('m1', '28', 'manual')],
        'manual',
      ),
    ).toBe('28');
  });

  it('MQTT output events form the mqtt candidate when the unit has no MQTT signal', () => {
    expect(
      gross([output('pi1', '20', 'pi'), output('q1', '28', 'mqtt')], 'mqtt'),
    ).toBe('28');
  });

  it('a slice gets no external_report candidate: report lines are no longer an input (8.1b, I17 moot)', () => {
    expect(gross([output('q1', '28', 'mqtt')], 'external_report')).toBeNull();
  });
});

describe('computePeriodActuals: other-product evidence (5.3b, P03)', () => {
  it('a TRAIN-B lot in a period whose only slice is HD5502 raises other_product_evidence, not silence', () => {
    const lot = {
      id: 'L1',
      start: at(1),
      end: at(3),
      dispositionClass: 'wide_spec' as const,
      quantity: new Dec('3'),
      uom: 't',
      remeasured: false,
      productId: 'product-train-b',
    };
    const result = computePeriodActuals(
      [slice],
      { ...inputs([]), dispositions: [lot] },
      policies(true),
    );
    expect(result.get('slice-1')?.findings).toContainEqual(
      expect.objectContaining({
        code: 'other_product_evidence',
        detail: expect.objectContaining({
          kind: 'disposition',
          productId: 'product-train-b',
          count: 1,
        }) as unknown,
      }),
    );
  });
});
