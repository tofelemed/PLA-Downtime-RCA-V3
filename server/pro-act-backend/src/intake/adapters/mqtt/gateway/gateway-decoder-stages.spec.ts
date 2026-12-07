import {
  contractSample,
  gatewayPacket,
  TOPIC,
} from '../../../../../test/fixtures/mqtt/gateway';
import { DecodeFailure } from '../decode-result';
import { gatewayDecoder } from './gateway.decoder';

/** The two decoder stages after the prefix stage (P3 3.5): time rules, then meaning checks (06 §4.1). */
describe('gateway decoder time and meaning stages (P3 3.5)', () => {
  it.each([
    [
      TOPIC.pla,
      1,
      {},
      '2026-11-03T14:37:09Z',
      'FUTURE_TIMESTAMP',
      '/published_at',
    ],
    [
      TOPIC.pla,
      1,
      {},
      '2026-12-04T14:42:11Z',
      'STALE_TIMESTAMP',
      '/published_at',
    ],
    [
      TOPIC.pla,
      1,
      { production_date: '2026-11-31' },
      '2026-11-03T14:42:11Z',
      'SCHEMA_INVALID',
      '/production_date',
    ],
    [
      TOPIC.downtime,
      5,
      { end_time: '2026-11-03T12:05:03Z' },
      '2026-11-03T12:32:21Z',
      'SCHEMA_INVALID',
      '/end_time',
    ],
    [
      TOPIC.status,
      10,
      { buffered_messages: 2_147_483_648 },
      '2026-11-03T12:06:01Z',
      'SCHEMA_INVALID',
      '/buffered_messages',
    ],
  ])(
    'time and meaning stages after the prefix (%s sample %d %j at %s → %s naming %s)',
    (topic, n, change, receivedAt, code, named) => {
      const failure = gatewayDecoder.decode(
        gatewayPacket(topic, { ...contractSample(n), ...change }, receivedAt),
      );
      expect(failure).toMatchObject({ ok: false, code });
      expect((failure as DecodeFailure).detail).toContain(named);
    },
  );

  it('the prefix stage still comes first: a foreign event id that is also stale is IDENTITY_MISMATCH', () => {
    const foreign = {
      ...contractSample(1),
      event_id: 'ABC-HDPE-EXT1-PLA-20261103-SHIFT-DAY',
    };
    expect(
      gatewayDecoder.decode(
        gatewayPacket(TOPIC.pla, foreign, '2026-12-04T14:42:11Z'),
      ),
    ).toMatchObject({ ok: false, code: 'IDENTITY_MISMATCH' });
  });

  it('buffered_messages of 2 147 483 647 (the int column maximum) still decodes', () => {
    expect(
      gatewayDecoder.decode(
        gatewayPacket(
          TOPIC.status,
          { ...contractSample(10), buffered_messages: 2_147_483_647 },
          '2026-11-03T12:06:01Z',
        ),
      ),
    ).toMatchObject({ ok: true });
  });
});
