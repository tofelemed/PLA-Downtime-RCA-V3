import {
  contractSample,
  gatewayPacket,
  TOPIC,
} from '../../../../../test/fixtures/mqtt/gateway';
import { DecodeFailure, DecodeResult } from '../decode-result';
import { gatewayDecoder } from './gateway.decoder';

/** The rejections of the flat OT messages (`docs/MQTT_PAYLOADS_FOR_OT.md`, "What is rejected"). */
const decode = (topic: string, payload: unknown, receivedAt: string) =>
  gatewayDecoder.decode(gatewayPacket(topic, payload, receivedAt));

/** Received after every sample's period closed: no instant is in the future. */
const LATE = '2026-11-05T03:20:01Z';

const pla = (change: Record<string, unknown> = {}) =>
  decode(TOPIC.pla, { ...contractSample(1), ...change }, LATE);
const stop = (n: number, change: Record<string, unknown> = {}) =>
  decode(TOPIC.downtime, { ...contractSample(n), ...change }, LATE);

function failureOf(result: DecodeResult, code: string): string {
  expect(result).toMatchObject({ ok: false, code });
  return (result as DecodeFailure).detail;
}

describe('gateway decoder: what is rejected', () => {
  const elevenReasons = Array.from({ length: 11 }, (_, i) => ({
    reason_code: `R${i}`,
    quantity_t: 1,
  }));

  it.each([
    ['event_id missing', { event_id: undefined }, '/event_id is missing'],
    ['event_id of 97 characters', { event_id: 'E'.repeat(97) }, '/event_id'],
    ['event_revision 0', { event_revision: 0 }, '/event_revision'],
    ['event_revision 1.5', { event_revision: 1.5 }, '/event_revision'],
    ['event_revision as text', { event_revision: '2' }, '/event_revision'],
    ['an unknown status', { status: 'CORRECTED' }, '/status'],
    ['unit_code missing', { unit_code: undefined }, '/unit_code'],
    ['unit_code a number', { unit_code: 7 }, '/unit_code'],
    [
      'production_date missing',
      { production_date: undefined },
      '/production_date',
    ],
    [
      'an impossible production_date',
      { production_date: '2026-02-30' },
      '/production_date',
    ],
    [
      'a time without offset',
      { period_start: '2026-11-03T02:30:00' },
      '/period_start',
    ],
    [
      'a boundary not a whole minute',
      { period_end: '2026-11-03T14:29:59Z' },
      '/period_end',
    ],
    [
      'a boundary with a fraction',
      { period_end: '2026-11-03T14:30:00.000Z' },
      '/period_end',
    ],
    [
      'the end not after the start',
      { period_end: '2026-11-03T02:30:00Z' },
      '/period_end is not after',
    ],
    ['planned_t below zero', { planned_t: -1 }, '/planned_t'],
    ['actual_good_t below zero', { actual_good_t: -0.1 }, '/actual_good_t'],
    ['shortfall_t missing', { shortfall_t: undefined }, '/shortfall_t'],
    ['shortfall_t as text', { shortfall_t: '14.6' }, '/shortfall_t'],
    ['estimated as text', { estimated: 'yes' }, '/estimated'],
    [
      'more than 10 reasons',
      { reasons: elevenReasons },
      '/reasons has more than 10 items',
    ],
    [
      'a reason without quantity_t',
      { reasons: [{ reason_code: 'X' }] },
      '/reasons/0/quantity_t',
    ],
    [
      'a reason of zero tonnes',
      { reasons: [{ reason_code: 'X', quantity_t: 0 }] },
      '/reasons/0/quantity_t',
    ],
    ['a reason that is not an object', { reasons: ['X'] }, '/reasons/0'],
  ])('PLA: %s → SCHEMA_INVALID', (_case, change, named) => {
    expect(failureOf(pla(change), 'SCHEMA_INVALID')).toContain(named);
  });

  it.each([
    [4, 'start_time missing', { start_time: undefined }, '/start_time'],
    [
      4,
      'a time without offset',
      { start_time: '2026-11-03T12:05:03' },
      '/start_time',
    ],
    [
      4,
      'an offset without colon',
      { start_time: '2026-11-03T15:35:03+0330' },
      '/start_time',
    ],
    [
      4,
      'a date that does not exist',
      { start_time: '2026-11-31T12:05:03Z' },
      '/start_time',
    ],
    [
      4,
      'OPEN with an end',
      { end_time: '2026-11-03T12:30:03Z' },
      '/end_time must be left out',
    ],
    [
      5,
      'CLOSED without an end',
      { end_time: undefined },
      '/end_time is missing',
    ],
    [5, 'CLOSED with a null end', { end_time: null }, '/end_time is missing'],
    [
      5,
      'the end not after the start',
      { end_time: '2026-11-03T12:05:03Z' },
      '/end_time is not after',
    ],
    [
      5,
      'a capacity loss of 0',
      { capacity_loss_fraction: 0 },
      '/capacity_loss',
    ],
    [
      5,
      'a capacity loss above 1',
      { capacity_loss_fraction: 1.2 },
      '/capacity',
    ],
    [5, 'a long description', { description: 'x'.repeat(501) }, '/description'],
    [5, 'equipment_code a number', { equipment_code: 12 }, '/equipment_code'],
    [5, 'an unknown status', { status: 'ENDED' }, '/status'],
  ])('downtime sample %d: %s → SCHEMA_INVALID', (n, _case, change, named) => {
    expect(failureOf(stop(n, change), 'SCHEMA_INVALID')).toContain(named);
  });

  it('more than 300 s after receipt is FUTURE_TIMESTAMP, a PLA period_end included', () => {
    const atLimit = decode(
      TOPIC.pla,
      contractSample(1),
      '2026-11-03T14:25:00Z',
    );
    expect(atLimit).toMatchObject({ ok: true });
    const early = decode(TOPIC.pla, contractSample(1), '2026-11-03T14:24:59Z');
    expect(failureOf(early, 'FUTURE_TIMESTAMP')).toContain('/period_end');
    const ahead = decode(
      TOPIC.downtime,
      contractSample(4),
      '2026-11-03T11:59:00Z',
    );
    expect(failureOf(ahead, 'FUTURE_TIMESTAMP')).toContain('/start_time');
  });

  it('an old message is never refused for its age (no stale check on pla or downtime)', () => {
    const old = decode(
      TOPIC.downtime,
      contractSample(5),
      '2028-06-01T00:00:00Z',
    );
    expect(old).toMatchObject({ ok: true });
  });

  it('not JSON, not an object, over 64 KiB', () => {
    const packet = gatewayPacket(TOPIC.downtime, {}, LATE);
    const truncated = Buffer.from('{"event_id":');
    expect(
      gatewayDecoder.decode({ ...packet, payload: truncated }),
    ).toMatchObject({ ok: false, code: 'NOT_JSON' });
    expect(decode(TOPIC.downtime, [contractSample(4)], LATE)).toMatchObject({
      ok: false,
      code: 'NOT_JSON',
    });
    const padded = (bytes: number) => {
      const base = JSON.stringify({ ...contractSample(4), description: '' });
      const fill = 'x'.repeat(bytes - Buffer.byteLength(base));
      return Buffer.from(
        base.replace('"description":""', `"description":"${fill}"`),
      );
    };
    expect(
      gatewayDecoder.decode({ ...packet, payload: padded(65_537) }),
    ).toMatchObject({ ok: false, code: 'TOO_LARGE' });
    expect(
      gatewayDecoder.decode({ ...packet, payload: padded(65_536) }),
    ).not.toMatchObject({ code: 'TOO_LARGE' });
  });

  it.each([
    [TOPIC.status, '"status"'],
    ['proact/marun/hdpe/alarm', 'alarm'],
    ['proact/marun/hdpe/pla/Extruder1', 'takes no further level'],
    ['proact/marun/hdpe/measurement', '"measurement"'],
    ['proact/marun/hdpe/measurement/Extruder1', '"measurement"'],
    ['proact/other/hdpe/pla', 'not under the gateway prefix'],
  ])(
    'a topic that is not pla or downtime under the prefix (%s) is TOPIC_SHAPE',
    (topic, named) => {
      const failure = decode(topic, contractSample(1), LATE);
      expect(failureOf(failure, 'TOPIC_SHAPE')).toContain(named);
    },
  );
});
