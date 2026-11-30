import {
  contractSample,
  gatewayPacket,
  HDPE_PLANNED_PER_DAY_T,
  TOPIC,
  withPublishedAt,
} from '../../../../../test/fixtures/mqtt/gateway';
import { CanonicalEnvelope } from '../../../envelope/canonical-envelope';
import { validateEnvelope } from '../../../envelope/envelope-validator';
import { DecodeFailure, DecodeResult } from '../decode-result';
import { decodeMqttMessage } from '../profiles';
import { gatewayDecoder } from './gateway.decoder';

/** The envelope of a decoded packet, proven valid against the canonical contract. */
function decoded(result: DecodeResult): CanonicalEnvelope {
  if (!result.ok) throw new Error(`${result.code}: ${result.detail}`);
  const validation = validateEnvelope(result.envelope);
  expect(validation.valid ? [] : validation.violations).toEqual([]);
  return result.envelope;
}

const ok = (topic: string, n: number, receivedAt: string) =>
  decoded(
    gatewayDecoder.decode(gatewayPacket(topic, contractSample(n), receivedAt)),
  );

describe('gateway decoder (P3 3.3a, contract 1.0)', () => {
  it('sample 1 → one interval envelope for the Day shift of 3 Nov (02:30Z–14:30Z)', () => {
    const e = ok(TOPIC.pla, 1, '2026-11-03T14:42:11Z');
    expect(e).toMatchObject({
      kind: 'interval_event',
      sourceObjectId: 'pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY',
      sourceRevision: '1',
      startTime: '2026-11-03T02:30:00.000Z',
      endTime: '2026-11-03T14:30:00.000Z',
      sourceControls: {
        mqtt: { messageType: 'pla_declared', unitCode: 'Extruder1' },
      },
    });
    expect(e.messageId).toMatch(
      /^pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY:1:[0-9a-f]{32}$/,
    );
  });

  it('sample 2 is the whole day 4 Nov, 02:30Z → 02:30Z, planned 672 t', () => {
    const e = ok(TOPIC.pla, 2, '2026-11-05T03:20:01Z');
    expect([e.startTime, e.endTime]).toEqual([
      '2026-11-04T02:30:00.000Z',
      '2026-11-05T02:30:00.000Z',
    ]);
    expect(
      (e.provenance.rawPayload as { planned: { value: number } }).planned.value,
    ).toBe(HDPE_PLANNED_PER_DAY_T);
  });

  it('published_at is not content: sample 1 restamped keeps its message id; sample 3 (rev 2) gets another', () => {
    const a = ok(TOPIC.pla, 1, '2026-11-03T14:42:11Z');
    const b = decoded(
      gatewayDecoder.decode(
        gatewayPacket(
          TOPIC.pla,
          withPublishedAt(contractSample(1), new Date('2026-11-03T15:00:00Z')),
          '2026-11-03T15:00:01Z',
        ),
      ),
    );
    expect(b.messageId).toBe(a.messageId);
    expect(ok(TOPIC.pla, 3, '2026-11-04T07:15:01Z').messageId).toMatch(
      /^pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY:2:/,
    );
  });

  it('sample 4 opens a stop, sample 9 keeps a PI system state as a bad null sample', () => {
    expect(ok(TOPIC.downtime, 4, '2026-11-03T12:05:22Z')).toMatchObject({
      startTime: '2026-11-03T12:05:03.000Z',
      endTime: null,
    });
    const batch =
      ok(TOPIC.measurement('DRY1'), 9, '2026-11-04T08:13:02Z').values
        ?.samples ?? [];
    expect(batch[0]).toMatchObject({
      signalRef: 'MRN.HDPE.DRY1.FI3001.PV',
      value: null,
      systemState: 'I/O Timeout',
      quality: { status: 'bad' },
    });
    expect(batch[1]).toMatchObject({
      value: 96211.4,
      quality: { status: 'uncertain', sourceFlags: ['substituted'] },
    });
  });

  it('status: heartbeat revision is published_at, a Last Will takes the receive time', () => {
    expect(ok(TOPIC.status, 10, '2026-11-03T12:06:01Z').sourceRevision).toBe(
      String(Date.parse('2026-11-03T12:06:00Z')),
    );
    expect(ok(TOPIC.status, 11, '2026-11-03T12:10:00Z').sourceRevision).toBe(
      String(Date.parse('2026-11-03T12:10:00Z')),
    );
  });

  it.each([
    ['proact/marun/hdpe/alarm', 1, {}, 'TOPIC_SHAPE', 'alarm'],
    [TOPIC.downtime, 1, {}, 'TOPIC_SHAPE', 'pla_declared'],
    [TOPIC.measurement('DRY1'), 8, {}, 'TOPIC_SHAPE', 'unit_code'],
    [TOPIC.pla, 1, { schema_version: '1.1' }, 'UNSUPPORTED_VERSION', '1.1'],
    [TOPIC.pla, 1, { plant: 'MARUN' }, 'SCHEMA_INVALID', '/plant'],
    [
      TOPIC.pla,
      1,
      { period_end: '2026-11-03T14:29:59Z' },
      'SCHEMA_INVALID',
      '/period_end',
    ],
    [
      TOPIC.downtime,
      4,
      { start_time: '2026-11-03T12:05:03' },
      'SCHEMA_INVALID',
      '/start_time',
    ],
    [
      TOPIC.downtime,
      4,
      { start_time: '2026-11-03T15:35:03+0330' },
      'SCHEMA_INVALID',
      '/start_time',
    ],
    [
      TOPIC.downtime,
      4,
      { end_time: '2026-11-03T12:30:03Z' },
      'SCHEMA_INVALID',
      '/end_time',
    ], // OPEN with an end
    [
      TOPIC.pla,
      1,
      { event_id: 'ABC-HDPE-EXT1-PLA-20261103-SHIFT-DAY' },
      'IDENTITY_MISMATCH',
      'MRN-HDPE-',
    ],
  ])('%s sample %d %j → %s naming %s', (topic, n, change, code, named) => {
    const failure = gatewayDecoder.decode(
      gatewayPacket(
        topic,
        { ...contractSample(n), ...change },
        '2026-11-04T08:13:02Z',
      ),
    );
    expect(failure).toMatchObject({ ok: false, code });
    expect((failure as DecodeFailure).detail).toContain(named);
  });

  it('65 536 bytes pass the size stage; 65 537 bytes are TOO_LARGE (06 §1.2)', () => {
    const padded = (bytes: number) => {
      const base = JSON.stringify({ ...contractSample(4), description: '' });
      return Buffer.from(
        base.replace(
          '"description":""',
          `"description":"${'x'.repeat(bytes - Buffer.byteLength(base))}"`,
        ),
      );
    };
    expect(
      gatewayDecoder.decode({
        ...gatewayPacket(TOPIC.downtime, {}, '2026-11-03T12:05:22Z'),
        payload: padded(65_537),
      }),
    ).toMatchObject({ ok: false, code: 'TOO_LARGE' });
    expect(
      gatewayDecoder.decode({
        ...gatewayPacket(TOPIC.downtime, {}, '2026-11-03T12:05:22Z'),
        payload: padded(65_536),
      }),
    ).not.toMatchObject({ code: 'TOO_LARGE' });
  });

  it.each(Array.from({ length: 11 }, (_, i) => i + 1))(
    'sample %d decodes through the profile registry into a valid canonical envelope',
    (n) => {
      const sample = contractSample(n);
      const topic = topicOf(sample);
      const e = decoded(
        decodeMqttMessage(gatewayPacket(topic, sample, '2026-11-05T03:20:01Z')),
      );
      expect(e.sourceControls?.mqtt).toMatchObject({
        messageType: sample.message_type,
        contentHash: expect.stringMatching(/^sha256:[0-9a-f]{64}$/) as string,
      });
    },
  );

  it('sample 6 closes the stop earlier at revision 3; every envelope keeps the delivery facts', () => {
    const e = ok(TOPIC.downtime, 6, '2026-11-03T18:55:01Z');
    expect(e).toMatchObject({
      sourceObjectId: 'downtime:MRN-HDPE-EXT1-DT-20261103T1205Z',
      sourceRevision: '3',
      operation: 'observe',
      observedAt: '2026-11-03T18:55:00.000Z',
      endTime: '2026-11-03T12:30:03.000Z',
      values: { templateName: 'downtime_stop' },
      sourceControls: {
        mqtt: {
          topic: TOPIC.downtime,
          eventId: 'MRN-HDPE-EXT1-DT-20261103T1205Z',
          unitCode: 'Extruder1',
          publishedAt: '2026-11-03T18:55:00.000Z',
        },
      },
    });
    expect(e.messageId).toMatch(
      /^downtime:MRN-HDPE-EXT1-DT-20261103T1205Z:3:[0-9a-f]{32}$/,
    );
  });

  it('a measurement batch is one source object per distinct content (06 §4.3)', () => {
    const e = ok(TOPIC.measurement('Extruder1'), 8, '2026-11-03T12:06:03Z');
    const edited = contractSample(8);
    (edited.samples as Array<Record<string, unknown>>)[4].value = 182734.7;
    const f = decoded(
      gatewayDecoder.decode(
        gatewayPacket(
          TOPIC.measurement('Extruder1'),
          edited,
          '2026-11-03T12:07:00Z',
        ),
      ),
    );
    expect(e.sourceObjectId).toMatch(
      /^measurement:MRN-HDPE-EXT1-MEAS-20261103T120600Z:[0-9a-f]{16}$/,
    );
    expect(f.sourceObjectId).not.toBe(e.sourceObjectId);
    expect([e.kind, e.sourceRevision, f.sourceRevision]).toEqual([
      'measurement',
      '1',
      '1',
    ]);
    expect(e.values?.samples).toHaveLength(5);
    expect(e.values?.samples?.[2]).toMatchObject({
      signalRef: 'MRN.HDPE.EXT1.YS1001.ST',
      value: 'STOP',
      unit: null,
      observedAt: '2026-11-03T12:05:03.000Z',
      quality: { status: 'good' },
    });
  });

  it('status: one state per gateway; the Last Will is observed at its receive time', () => {
    const will = ok(TOPIC.status, 11, '2026-11-03T12:10:00Z');
    expect(will).toMatchObject({
      kind: 'state',
      sourceObjectId: 'status:mrn-hdpe-pi2mqtt-gw01',
      observedAt: '2026-11-03T12:10:00.000Z',
      values: {
        state: { stateRef: 'status:mrn-hdpe-pi2mqtt-gw01', value: 'OFFLINE' },
      },
      sourceControls: {
        mqtt: {
          gatewayId: 'mrn-hdpe-pi2mqtt-gw01',
          unitCode: null,
          retained: true,
        },
      },
    });
    expect(will.messageId).toMatch(
      /^status:mrn-hdpe-pi2mqtt-gw01:20261101T043512Z:2026-11-01T04:35:12\.000Z:[0-9a-f]{32}$/,
    );
    const again = ok(TOPIC.status, 11, '2026-11-03T12:20:00Z');
    expect(again.messageId).toBe(will.messageId);
  });

  it.each([
    [TOPIC.pla, 1, 'published_at', '2026-11-03T14:42Z'],
    [TOPIC.pla, 1, 'published_at', '2026-11-03T14:42:10'],
    [TOPIC.status, 10, 'published_at', '2026-11-03 12:06:00Z'],
    [TOPIC.downtime, 5, 'end_time', '2026-11-03T12:32:03.1234Z'],
    [TOPIC.downtime, 5, 'end_time', '9999-12-31T23:59:59Z'],
    [TOPIC.downtime, 4, 'start_time', 1793707503000],
  ])(
    'every instant needs seconds and an offset (%s sample %d %s = %j)',
    (topic, n, field, value) => {
      const failure = gatewayDecoder.decode(
        gatewayPacket(
          topic,
          { ...contractSample(n), [field]: value },
          '2026-11-04T08:13:02Z',
        ),
      );
      expect(failure).toMatchObject({ ok: false, code: 'SCHEMA_INVALID' });
      expect((failure as DecodeFailure).detail).toContain(`/${field}`);
    },
  );

  it('a topic outside the connection filters is TOPIC_NOT_ALLOWED; a measurement topic needs one unit level', () => {
    expect(
      gatewayDecoder.decode(
        gatewayPacket(
          'proact/other/hdpe/pla',
          contractSample(1),
          '2026-11-03T14:42:11Z',
        ),
      ),
    ).toMatchObject({ ok: false, code: 'TOPIC_NOT_ALLOWED' });
    expect(
      gatewayDecoder.decode(
        gatewayPacket(
          'proact/marun/hdpe/measurement',
          contractSample(8),
          '2026-11-03T12:06:03Z',
        ),
      ),
    ).toMatchObject({ ok: false, code: 'TOPIC_SHAPE' });
    expect(
      gatewayDecoder.decode(
        gatewayPacket(
          'proact/marun/hdpe/pla/Extruder1',
          contractSample(1),
          '2026-11-03T14:42:11Z',
        ),
      ),
    ).toMatchObject({ ok: false, code: 'TOPIC_SHAPE' });
  });
});

function topicOf(sample: Record<string, unknown>): string {
  switch (sample.message_type) {
    case 'pla_declared':
      return TOPIC.pla;
    case 'downtime_stop':
      return TOPIC.downtime;
    case 'measurement':
      return TOPIC.measurement(String(sample.unit_code));
    default:
      return TOPIC.status;
  }
}
