import {
  contractSample,
  gatewayPacket,
  TOPIC,
} from '../../../../../../test/fixtures/mqtt/gateway';
import { Signal } from '../../../../../signals/entities/signal.entity';
import { EnvelopeSample } from '../../../../envelope/canonical-envelope';
import { gatewayDecoder } from '../gateway.decoder';
import {
  batchRowsOf,
  SampleRowContext,
  sampleRowOf,
  signalAt,
} from './sample-rows';

const TOTALISER = 'MRN.HDPE.EXT1.FQ1001.TOT';
const RUN_STATE = 'MRN.HDPE.EXT1.YS1001.ST';
const RATE = 'MRN.HDPE.EXT1.FI1001.PV';

/** The `values.samples` the decoder builds from contract sample `n` (8: Extruder1, 9: DRY1). */
function samplesOf(n: 8 | 9): EnvelopeSample[] {
  const unit = n === 8 ? 'Extruder1' : 'DRY1';
  const decoded = gatewayDecoder.decode(
    gatewayPacket(
      TOPIC.measurement(unit),
      contractSample(n),
      '2026-11-05T00:00:00Z',
    ),
  );
  if (!decoded.ok) throw new Error(decoded.detail);
  return decoded.envelope.values?.samples ?? [];
}

function signal(change: Partial<Signal> = {}): Signal {
  return Object.assign(new Signal(), {
    id: 'signal-tot',
    tenantId: 'tenant-a',
    connectionId: 'connection-a',
    sourceKey: TOTALISER,
    semanticType: 'counter',
    canonicalUom: 't',
    effectiveFrom: new Date(0),
    effectiveTo: null,
    ...change,
  });
}

const CONTEXT: SampleRowContext = {
  receivedAt: new Date('2026-11-05T00:00:00Z'),
  staleDays: 7,
  rawId: 'raw-1',
  rawReceivedAt: new Date('2026-11-05T00:00:01Z'),
};

/** 06 §3.3 / §4.4: one stored row per bound sample, flagged and never converted; unbound points listed. */
describe('sampleRowOf', () => {
  const [rate, total, state] = samplesOf(8);

  it('a point no signal is bound to stores nothing and is unmapped', () => {
    expect(sampleRowOf(rate, null, CONTEXT)).toEqual({
      row: null,
      issue: 'unmapped',
    });
  });

  it('a bound totaliser sample keeps its value as text, its quality and the raw row', () => {
    const { row, issue } = sampleRowOf(total, signal(), CONTEXT);
    expect(issue).toBeNull();
    expect(row).toEqual({
      tenantId: 'tenant-a',
      signalId: 'signal-tot',
      observedAt: new Date('2026-11-03T12:05:00Z'),
      value: '182734.62',
      stateName: null,
      stateValue: null,
      quality: 'good',
      qualityFlags: null,
      rawId: 'raw-1',
      rawReceivedAt: new Date('2026-11-05T00:00:01Z'),
      sourceRevision: expect.stringMatching(/^[0-9a-f]{16}$/) as string,
    });
  });

  it('the revision is the sample content: the same sample keeps it, an edited value changes it', () => {
    const revision = (sample: EnvelopeSample) =>
      sampleRowOf(sample, signal(), CONTEXT).row?.sourceRevision;
    expect(revision({ ...total })).toBe(revision(total));
    expect(revision({ ...total, value: 182734.7 })).not.toBe(revision(total));
    expect(revision(samplesOf(8)[1])).toBe(revision(total));
  });

  it('a text value on a state signal is the state name; on any other signal it is bad, non_numeric', () => {
    const stateSignal = signal({
      id: 'signal-st',
      sourceKey: RUN_STATE,
      semanticType: 'state',
      canonicalUom: null,
    });
    expect(sampleRowOf(state, stateSignal, CONTEXT).row).toMatchObject({
      value: null,
      stateName: 'STOP',
      quality: 'good',
      qualityFlags: null,
    });
    expect(sampleRowOf(state, signal(), CONTEXT)).toMatchObject({
      row: { value: null, quality: 'bad', qualityFlags: ['non_numeric'] },
      issue: null,
    });
  });

  it('a PI system state is stored as the state name, bad, flagged system_state', () => {
    const [timeout, substituted] = samplesOf(9);
    expect(
      sampleRowOf(timeout, signal({ canonicalUom: 't/h' }), CONTEXT),
    ).toEqual({
      row: expect.objectContaining({
        value: null,
        stateName: 'I/O Timeout',
        quality: 'bad',
        qualityFlags: ['system_state'],
      }) as unknown,
      issue: null,
    });
    expect(sampleRowOf(substituted, signal(), CONTEXT).row).toMatchObject({
      value: '96211.4',
      quality: 'uncertain',
      qualityFlags: ['substituted'],
    });
  });

  it('a value in another unit is stored bad and flagged uom_mismatch, never converted; case is ignored', () => {
    expect(sampleRowOf(rate, signal({ canonicalUom: 't' }), CONTEXT)).toEqual({
      row: expect.objectContaining({
        value: '27.84',
        quality: 'bad',
        qualityFlags: ['uom_mismatch'],
      }) as unknown,
      issue: 'uom_mismatch',
    });
    expect(
      sampleRowOf(rate, signal({ canonicalUom: 'T/H' }), CONTEXT),
    ).toMatchObject({
      row: { value: '27.84', quality: 'good', qualityFlags: null },
      issue: null,
    });
    expect(
      sampleRowOf(rate, signal({ canonicalUom: null }), CONTEXT).issue,
    ).toBeNull();
  });

  it('a sample older than staleDays before the packet arrived is flagged stale, its quality kept', () => {
    const at = (iso: string) =>
      sampleRowOf(total, signal(), { ...CONTEXT, receivedAt: new Date(iso) })
        .row;
    expect(at('2026-11-10T12:05:00Z')).toMatchObject({
      quality: 'good',
      qualityFlags: null,
    });
    expect(at('2026-11-10T12:05:00.001Z')).toMatchObject({
      quality: 'good',
      qualityFlags: ['stale'],
    });
  });

  it('a value beyond numeric(24,8) is stored without a value, bad, out_of_bounds', () => {
    expect(
      sampleRowOf({ ...total, value: 1e16 }, signal(), CONTEXT).row,
    ).toMatchObject({
      value: null,
      quality: 'bad',
      qualityFlags: ['out_of_bounds'],
    });
  });
});

describe('signalAt', () => {
  const v1 = signal({
    id: 'v1',
    effectiveFrom: new Date(0),
    effectiveTo: new Date('2026-11-03T12:05:30Z'),
  });
  const v2 = signal({
    id: 'v2',
    effectiveFrom: new Date('2026-11-03T12:05:30Z'),
  });
  const other = signal({ id: 'other', sourceKey: RUN_STATE });

  it('picks the version of the point whose effective interval holds the time (half-open)', () => {
    const versions = [v2, other, v1];
    expect(
      signalAt(versions, TOTALISER, new Date('2026-11-03T12:05:00Z'))?.id,
    ).toBe('v1');
    expect(
      signalAt(versions, TOTALISER, new Date('2026-11-03T12:05:30Z'))?.id,
    ).toBe('v2');
    expect(
      signalAt(versions, RATE, new Date('2026-11-03T12:05:30Z')),
    ).toBeNull();
    expect(
      signalAt([v2], TOTALISER, new Date('2026-11-03T12:05:00Z')),
    ).toBeNull();
  });
});

describe('batchRowsOf', () => {
  it('sample 8 with the totaliser and the run state bound: three rows, the rate point unmapped twice', () => {
    const stateSignal = signal({
      id: 'signal-st',
      sourceKey: RUN_STATE,
      semanticType: 'state',
      canonicalUom: null,
    });
    const batch = batchRowsOf(samplesOf(8), [signal(), stateSignal], CONTEXT);
    expect(
      batch.rows.map((row) => [row.signalId, row.value ?? row.stateName]),
    ).toEqual([
      ['signal-tot', '182734.62'],
      ['signal-st', 'STOP'],
      ['signal-tot', '182734.65'],
    ]);
    expect(batch).toMatchObject({
      unmapped: 2,
      uomMismatch: 0,
      issues: [
        { point: RATE, issue: 'unmapped', deliveredUom: 't/h', samples: 2 },
      ],
    });
  });

  it('counts a unit mismatch once per sample and keeps the delivered unit', () => {
    const rateSignal = signal({
      id: 'signal-rate',
      sourceKey: RATE,
      canonicalUom: 'kg/h',
    });
    const batch = batchRowsOf(samplesOf(8), [rateSignal], CONTEXT);
    expect(batch).toMatchObject({
      unmapped: 3,
      uomMismatch: 2,
      issues: [
        { point: RATE, issue: 'uom_mismatch', deliveredUom: 't/h', samples: 2 },
        { point: TOTALISER, issue: 'unmapped', deliveredUom: 't', samples: 2 },
        { point: RUN_STATE, issue: 'unmapped', deliveredUom: null, samples: 1 },
      ],
    });
    expect(batch.rows).toHaveLength(2);
  });
});
