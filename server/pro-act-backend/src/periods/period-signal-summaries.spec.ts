import { EngineSample } from '../domain/actuals/actuals.types';
import { SourceAuthorityPolicy } from '../domain/actuals/period/period-actuals.types';
import { Signal } from '../signals/entities/signal.entity';
import { ResolvedPolicies } from './accounting-policies.service';
import { PeriodInputs, SignalInput } from './actuals-inputs.loader';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import { computePeriodActuals } from './period-actuals.compute';
import {
  candidateOfStored,
  sampleHorizon,
  signalSummariesOf,
} from './period-signal-summaries';
import { COVERAGE_GATE_DEFAULT } from './policy-bodies';

const FROM = new Date('2026-11-03T02:30:00Z');
const TO = new Date('2026-11-03T14:30:00Z');

const slice = {
  id: 'slice-day',
  tenantId: 'tenant-1',
  periodId: 'period-1',
  productId: 'product-hd5502',
  windowFrom: FROM,
  windowTo: TO,
  quantityUom: 't',
} as unknown as PeriodProductSlice;

const fq1001 = {
  id: 'signal-fq1001',
  sourceKey: 'FQ1001.TOT',
  productId: null,
  isAuthority: false,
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
} as unknown as Signal;

const samples: EngineSample[] = [
  { at: FROM, value: '182400.00', quality: 'good' },
  { at: TO, value: '182721.40', quality: 'good' },
];

const fromSamples: SignalInput = {
  signal: fq1001,
  source: 'mqtt',
  samples,
  versions: 1,
  truncated: false,
};

const sourceAuthority: SourceAuthorityPolicy = {
  measurement: 'output',
  productId: null,
  primarySource: 'mqtt',
  fallback: null,
  cadenceSeconds: 60,
  conflictTolerance: 0,
  overrideRole: 'integration_admin',
};

const policies: ResolvedPolicies = {
  coverageGate: COVERAGE_GATE_DEFAULT,
  sourceAuthority,
  refs: [],
  sourceAuthorityId: 'policy-1',
};

const inputs = (signals: SignalInput[]): PeriodInputs => ({
  events: [],
  stops: [],
  signals,
  adjustments: [],
  reportLines: [],
});

/** The stored row of the sample-based run, through JSON as Postgres hands it back. */
function storedInput(): SignalInput {
  const [row] = signalSummariesOf([slice], inputs([fromSamples]));
  const back = JSON.parse(JSON.stringify(row)) as typeof row;
  const candidate = candidateOfStored(back.signalId, back);
  return {
    ...fromSamples,
    samples: [],
    summary: { signalId: back.signalId, sliceId: back.sliceId, candidate },
  };
}

describe('sampleHorizon', () => {
  it('is one day inside the sample retention', () => {
    expect(sampleHorizon(new Date('2027-02-11T00:00:00Z'), 90)).toEqual(
      new Date('2026-11-14T00:00:00Z'),
    );
  });
});

describe('signalSummariesOf', () => {
  it('writes one row per slice and authoritative signal from its samples', () => {
    const rows = signalSummariesOf([slice], inputs([fromSamples]));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      tenantId: 'tenant-1',
      periodId: 'period-1',
      sliceId: 'slice-day',
      signalId: 'signal-fq1001',
      source: 'mqtt',
      method: 'counter_delta',
      quantity: '321.4',
      uom: 't',
      computedFromSamples: 2,
    });
  });

  it('never writes back an input that came from a summary', () => {
    expect(signalSummariesOf([slice], inputs([storedInput()]))).toEqual([]);
  });

  it('a summary candidate round-trips through JSON with the same quantity and observed intervals', () => {
    const [row] = signalSummariesOf([slice], inputs([fromSamples]));
    const candidate = storedInput().summary?.candidate;
    expect(candidate?.quantity?.toFixed()).toBe('321.4');
    expect(candidate?.observed).toEqual([{ start: FROM, end: TO }]);
    expect(row.observed).toEqual([
      { start: FROM.toISOString(), end: TO.toISOString() },
    ]);
  });
});

describe('computePeriodActuals from stored summaries', () => {
  it('gives the same slice actuals as the samples did', () => {
    const before = computePeriodActuals(
      [slice],
      inputs([fromSamples]),
      policies,
    );
    const after = computePeriodActuals(
      [slice],
      inputs([storedInput()]),
      policies,
    );
    expect(before.get('slice-day')).toMatchObject({
      gross: '321.4',
      method: 'counter_delta',
    });
    expect(after.get('slice-day')).toEqual(before.get('slice-day'));
  });

  it('a summary of another slice is not evidence for this one', () => {
    const other = storedInput();
    other.summary = {
      ...(other.summary as NonNullable<SignalInput['summary']>),
      sliceId: 'slice-night',
    };
    const result = computePeriodActuals([slice], inputs([other]), policies);
    expect(result.get('slice-day')?.gross).toBeNull();
  });
});
