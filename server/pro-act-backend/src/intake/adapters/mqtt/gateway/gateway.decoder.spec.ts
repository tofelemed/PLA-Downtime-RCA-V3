import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  contractSample,
  gatewayPacket,
  OT_EXAMPLES,
  otExample,
  TOPIC,
} from '../../../../../test/fixtures/mqtt/gateway';
import { CanonicalEnvelope } from '../../../envelope/canonical-envelope';
import { validateEnvelope } from '../../../envelope/envelope-validator';
import { DecodeFailure, DecodeResult } from '../decode-result';
import { decodeMqttMessage } from '../profiles';
import { gatewayDecoder } from './gateway.decoder';
import { DowntimeStopMessage } from './message-types/downtime-stop';
import { PlaDeclaredMessage } from './message-types/pla-declared';
import { GATEWAY_MESSAGE_TYPES } from './message-types/registry';

const OT_DOC = resolve(
  __dirname,
  ...Array<string>(7).fill('..'),
  'docs',
  'MQTT_PAYLOADS_FOR_OT.md',
);

/** The envelope of a decoded packet, proven valid against the canonical contract. */
function decoded(result: DecodeResult): CanonicalEnvelope {
  if (!result.ok) throw new Error(`${result.code}: ${result.detail}`);
  const validation = validateEnvelope(result.envelope);
  expect(validation.valid ? [] : validation.violations).toEqual([]);
  return result.envelope;
}

const decode = (topic: string, payload: unknown, receivedAt: string) =>
  gatewayDecoder.decode(gatewayPacket(topic, payload, receivedAt));

const ok = (topic: string, payload: unknown, receivedAt: string) =>
  decoded(decode(topic, payload, receivedAt));

/** Received after every sample's period closed: no instant is in the future. */
const LATE = '2026-11-05T03:20:01Z';

const pla = (change: Record<string, unknown> = {}) =>
  decode(TOPIC.pla, { ...contractSample(1), ...change }, LATE);
const stop = (n: number, change: Record<string, unknown> = {}) =>
  decode(TOPIC.downtime, { ...contractSample(n), ...change }, LATE);

const plaMessage = (envelope: CanonicalEnvelope) =>
  GATEWAY_MESSAGE_TYPES.pla_declared.parse(
    envelope.provenance.rawPayload as Record<string, unknown>,
  ) as PlaDeclaredMessage;
const stopMessage = (envelope: CanonicalEnvelope) =>
  GATEWAY_MESSAGE_TYPES.downtime_stop.parse(
    envelope.provenance.rawPayload as Record<string, unknown>,
  ) as DowntimeStopMessage;

function failureOf(result: DecodeResult, code: string): string {
  expect(result).toMatchObject({ ok: false, code });
  return (result as DecodeFailure).detail;
}

describe('gateway decoder: the flat OT messages (docs/MQTT_PAYLOADS_FOR_OT.md)', () => {
  it('the example fixtures are exactly the examples of the OT document', () => {
    const blocks = [
      ...readFileSync(OT_DOC, 'utf8').matchAll(/```json\r?\n([\s\S]*?)```/g),
    ].map((match) => JSON.parse(match[1]) as Record<string, unknown>);
    const examples = blocks.filter((block) => !('$schema' in block));
    expect(examples).toEqual(OT_EXAMPLES.map((name) => otExample(name)));
  });

  it('the document stop opens, then closes at revision 2', () => {
    const open = ok(
      TOPIC.downtime,
      otExample('downtime-open'),
      '2026-12-11T05:42:05Z',
    );
    expect(open).toMatchObject({
      kind: 'interval_event',
      sourceObjectId: 'downtime:HDPE-EXT1-DT-20261211-001',
      sourceRevision: '1',
      observedAt: '2026-12-11T05:42:05.000Z',
      startTime: '2026-12-11T05:42:00.000Z',
      endTime: null,
      sourceControls: {
        mqtt: {
          messageType: 'downtime_stop',
          eventId: 'HDPE-EXT1-DT-20261211-001',
          unitCode: 'Extruder1',
        },
      },
    });
    expect(stopMessage(open)).toEqual({
      messageType: 'downtime_stop',
      eventId: 'HDPE-EXT1-DT-20261211-001',
      eventRevision: 1,
      status: 'OPEN',
      unitCode: 'Extruder1',
      startTime: '2026-12-11T05:42:00.000Z',
      endTime: null,
      equipmentCode: 'EXT1-GP',
      reasonCode: 'MECH-VIBRATION',
      capacityLossFraction: null,
      description: 'Melt gear pump trip',
    });
    const closed = ok(
      TOPIC.downtime,
      otExample('downtime-closed'),
      '2026-12-11T06:17:05Z',
    );
    expect([closed.sourceRevision, closed.endTime]).toEqual([
      '2',
      '2026-12-11T06:17:00.000Z',
    ]);
    expect(closed.messageId).toMatch(
      /^downtime:HDPE-EXT1-DT-20261211-001:2:[0-9a-f]{32}$/,
    );
  });

  it('the document PLA: the Day shift of 11 Dec in tonnes, cadence shift', () => {
    const e = ok(TOPIC.pla, otExample('pla-day-shift'), '2026-12-11T14:31:00Z');
    expect(e).toMatchObject({
      sourceObjectId: 'pla:HDPE-EXT1-PLA-20261211-DAY-SHIFT',
      startTime: '2026-12-11T02:30:00.000Z',
      endTime: '2026-12-11T14:30:00.000Z',
      values: { templateName: 'pla_declared' },
    });
    expect(plaMessage(e)).toEqual({
      messageType: 'pla_declared',
      eventId: 'HDPE-EXT1-PLA-20261211-DAY-SHIFT',
      eventRevision: 1,
      status: 'DETECTED',
      unitCode: 'Extruder1',
      productionDate: '2026-12-11',
      cadence: 'shift',
      shiftName: 'Day',
      periodStart: '2026-12-11T02:30:00.000Z',
      periodEnd: '2026-12-11T14:30:00.000Z',
      productCode: 'HD5502',
      planned: { value: 336, uom: 't' },
      actualGood: { value: 321.4, uom: 't' },
      shortfall: { value: 14.6, uom: 't' },
      reasons: [
        { reasonCode: 'MECH-VIBRATION', quantity: { value: 11.7, uom: 't' } },
        { reasonCode: 'SPEED-LOSS', quantity: { value: 2.9, uom: 't' } },
      ],
      estimated: null,
    });
  });

  it('a message without shift_name is a whole day; a capacity_loss_fraction is a slowdown', () => {
    const day = plaMessage(ok(TOPIC.pla, contractSample(2), LATE));
    expect([day.cadence, day.shiftName, day.estimated]).toEqual([
      'day',
      null,
      true,
    ]);
    const slow = stopMessage(decoded(stop(5, { capacity_loss_fraction: 0.3 })));
    expect(slow.capacityLossFraction).toBe(0.3);
  });

  it('unknown fields are ignored, the 1.0 envelope fields included', () => {
    const extra = {
      seq: 41,
      schema_version: '9.9',
      message_type: 'something_else',
      published_at: '1999-01-01T00:00:00Z',
      cadence: 'day',
      pi_source: { points: 'not even a list' },
      schedule_class: 'planned',
      production_date: 'not a date',
    };
    expect(stop(5, extra)).toMatchObject({ ok: true });
    expect(pla({ ...extra, production_date: '2026-11-03' })).toMatchObject({
      ok: true,
    });
    expect(plaMessage(decoded(pla({ cadence: 'day' }))).cadence).toBe('shift');
  });

  it('optional fields may be null or left out', () => {
    const nulls = {
      end_time: null,
      equipment_code: null,
      reason_code: null,
      capacity_loss_fraction: null,
      description: null,
    };
    expect(stopMessage(decoded(stop(4, nulls)))).toMatchObject({
      endTime: null,
      equipmentCode: null,
      reasonCode: null,
      description: null,
    });
    const bare = {
      shift_name: null,
      product_code: null,
      estimated: null,
      reasons: null,
    };
    expect(plaMessage(decoded(pla(bare)))).toMatchObject({
      cadence: 'day',
      productCode: null,
      estimated: null,
      reasons: null,
    });
  });
});

describe('gateway decoder: content hash over the fields read', () => {
  it('a resend with an extra field that changes every time (seq) keeps its message id: a duplicate, never a conflict', () => {
    const first = decoded(pla({ seq: 1 }));
    const resend = decoded(pla({ seq: 2, sent_by: 'gateway-b' }));
    expect(resend.messageId).toBe(first.messageId);
    expect(resend.sourceControls?.mqtt?.contentHash).toBe(
      first.sourceControls?.mqtt?.contentHash,
    );
    const stopFirst = decoded(stop(5, { seq: 1 }));
    expect(decoded(stop(5, { seq: 99 })).messageId).toBe(stopFirst.messageId);
  });

  it('the same instant in another offset is the same content; a changed value read is not', () => {
    const utc = decoded(stop(5));
    const tehran = decoded(stop(5, { end_time: '2026-11-03T16:02:03+03:30' }));
    expect(tehran.messageId).toBe(utc.messageId);
    const changed = decoded(stop(5, { end_time: '2026-11-03T12:33:03Z' }));
    expect(changed.messageId).not.toBe(utc.messageId);
    expect(changed.messageId).toMatch(/^downtime:[^:]+:2:/);
    expect(decoded(pla({ actual_good_t: 321.5 })).messageId).not.toBe(
      decoded(pla()).messageId,
    );
  });
});

describe('gateway decoder: measurement stays contract 1.0', () => {
  it.each([8, 9])('sample %d decodes through the profile registry', (n) => {
    const sample = contractSample(n);
    const topic = TOPIC.measurement(String(sample.unit_code));
    const e = decoded(decodeMqttMessage(gatewayPacket(topic, sample, LATE)));
    expect(e.sourceControls?.mqtt).toMatchObject({
      messageType: 'measurement',
      publishedAt: new Date(String(sample.published_at)).toISOString(),
      contentHash: expect.stringMatching(/^sha256:[0-9a-f]{64}$/) as string,
    });
  });

  it('a measurement batch is one source object per distinct content (06 §4.3)', () => {
    const topic = TOPIC.measurement('Extruder1');
    const e = ok(topic, contractSample(8), '2026-11-03T12:06:03Z');
    const edited = contractSample(8);
    (edited.samples as Array<Record<string, unknown>>)[4].value = 182734.7;
    const f = ok(topic, edited, '2026-11-03T12:07:00Z');
    expect(e.sourceObjectId).toMatch(
      /^measurement:MRN-HDPE-EXT1-MEAS-20261103T120600Z:[0-9a-f]{16}$/,
    );
    expect(f.sourceObjectId).not.toBe(e.sourceObjectId);
    expect(e.values?.samples).toHaveLength(5);
  });

  it.each([
    [TOPIC.measurement('DRY1'), {}, 'TOPIC_SHAPE', 'unit_code'],
    [
      TOPIC.measurement('Extruder1'),
      { schema_version: '1.1' },
      'UNSUPPORTED_VERSION',
      '1.1',
    ],
    [
      TOPIC.measurement('Extruder1'),
      { plant: 'MARUN' },
      'SCHEMA_INVALID',
      '/plant',
    ],
  ])('%s %j → %s naming %s', (topic, change, code, named) => {
    const payload = { ...contractSample(8), ...change };
    const failure = decode(topic, payload, '2026-11-04T08:13:02Z');
    expect(failureOf(failure, code)).toContain(named);
  });

  it('a measurement published 31 days before receipt is STALE_TIMESTAMP', () => {
    const topic = TOPIC.measurement('Extruder1');
    const late = decode(topic, contractSample(8), '2026-12-05T00:00:00Z');
    expect(late).toMatchObject({ ok: false, code: 'STALE_TIMESTAMP' });
  });
});
