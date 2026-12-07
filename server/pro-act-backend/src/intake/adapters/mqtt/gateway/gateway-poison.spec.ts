import { Logger } from '@nestjs/common';
import {
  contractSample,
  gatewayPacket,
  TOPIC,
} from '../../../../../test/fixtures/mqtt/gateway';
import { DecodeFailure, DecodeResult } from '../decode-result';
import { gatewayDecoder } from './gateway.decoder';
import { GATEWAY_MESSAGE_TYPES } from './message-types/registry';

/** A copy of sample `n` with the value at a JSON path replaced (`samples/0/timestamp`). */
function withValue(
  n: number,
  path: string,
  value: unknown,
): Record<string, unknown> {
  const sample = contractSample(n);
  const keys = path.split('/');
  const last = keys.pop() as string;
  const parent = keys.reduce<Record<string, unknown>>(
    (node, key) => node[key] as Record<string, unknown>,
    sample,
  );
  parent[last] = value;
  return sample;
}

function decode(topic: string, payload: unknown): DecodeResult {
  return gatewayDecoder.decode(
    gatewayPacket(topic, payload, '2026-11-04T08:13:02Z'),
  );
}

const NONEXISTENT = [
  '2026-11-03T12:05:60Z',
  '2026-11-03T25:30:00Z',
  '2026-13-03T12:06:00Z',
  '2026-11-03T12:06:00+25:00',
];

/** Where each message type carries an instant: one field per type, plus the PLA window and the stop end. */
const FIELDS: Array<[string, number, string]> = [
  [TOPIC.pla, 1, 'published_at'],
  [TOPIC.downtime, 4, 'start_time'],
  [TOPIC.measurement('Extruder1'), 8, 'samples/0/timestamp'],
  [TOPIC.status, 10, 'published_at'],
];

describe('a schema-valid message never makes the gateway decoder throw (P3 3.3a fix 1)', () => {
  it.each(
    FIELDS.flatMap(([topic, n, path]) =>
      NONEXISTENT.map((value) => [topic, n, path, value] as const),
    ),
  )(
    '%s sample %d /%s = %s → SCHEMA_INVALID naming the path',
    (topic, n, path, value) => {
      const result = decode(topic, withValue(n, path, value));
      expect(result).toMatchObject({ ok: false, code: 'SCHEMA_INVALID' });
      expect((result as DecodeFailure).detail).toContain(`/${path} ${value}`);
    },
  );

  it.each([
    [TOPIC.pla, 1, 'period_end', '2026-11-03T24:30:00Z'],
    [TOPIC.pla, 2, 'period_start', '2026-02-30T02:30:00Z'],
    [TOPIC.pla, 1, 'period_start', '2026-11-03T02:30:00+03:60'],
    [TOPIC.downtime, 5, 'end_time', '2026-11-31T12:32:03Z'],
    [TOPIC.downtime, 5, 'end_time', '2026-11-03T23:59:60Z'],
    [
      TOPIC.measurement('DRY1'),
      9,
      'samples/2/timestamp',
      '2025-02-29T08:13:00Z',
    ],
  ])(
    '%s sample %d /%s = %s (no such date, clock or offset) → SCHEMA_INVALID',
    (topic, n, path, value) => {
      const result = decode(topic, withValue(n, path, value));
      expect(result).toMatchObject({ ok: false, code: 'SCHEMA_INVALID' });
      expect((result as DecodeFailure).detail).toContain(`/${path}`);
    },
  );

  it('real instants in every form still decode: an offset, a leap day, milliseconds', () => {
    // received just after the leap-day stop ended, so the P3 3.5 time rules (no future instant) hold
    const leapDay = {
      ...contractSample(5),
      production_date: '2028-02-28',
      start_time: '2028-02-28T23:35:03+03:30',
      end_time: '2028-02-29T00:00:00.123Z',
      published_at: '2028-02-29T00:01:00Z',
    };
    expect(
      gatewayDecoder.decode(
        gatewayPacket(TOPIC.downtime, leapDay, '2028-02-29T00:01:01Z'),
      ),
    ).toMatchObject({ ok: true });
  });

  it('a throw while the envelope is built becomes a typed quarantine, never an exception', () => {
    const parse = jest
      .spyOn(GATEWAY_MESSAGE_TYPES.pla_declared, 'parse')
      .mockImplementation(() => {
        throw new RangeError('Invalid time value');
      });
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    try {
      const result = decode(TOPIC.pla, contractSample(1));
      expect(result).toMatchObject({ ok: false, code: 'SCHEMA_INVALID' });
      expect((result as DecodeFailure).detail).toContain('Invalid time value');
      expect((result as DecodeFailure).rawPayloadRef?.json).toMatchObject({
        event_id: 'MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY',
      });
      // a code defect or a broken stored profile is an error in the logs, not only a quarantine reason
      expect(logged).toHaveBeenCalledTimes(1);
      expect(logged).toHaveBeenCalledWith(
        expect.stringContaining(`${TOPIC.pla}: Invalid time value`),
        expect.stringContaining('RangeError: Invalid time value'),
      );
    } finally {
      parse.mockRestore();
      logged.mockRestore();
    }
  });

  it('an ordinary contract failure is a quarantine only, never an error log', () => {
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    try {
      const result = decode(TOPIC.pla, withValue(1, 'status', 'LOST'));
      expect(result).toMatchObject({ ok: false, code: 'SCHEMA_INVALID' });
      expect(logged).not.toHaveBeenCalled();
    } finally {
      logged.mockRestore();
    }
  });
});
