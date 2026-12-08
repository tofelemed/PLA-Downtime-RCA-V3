import { validateGatewayPayload } from '../../../src/intake/adapters/mqtt/gateway/contract/gateway-validator';
import { GatewayMessageTypeName } from '../../../src/intake/adapters/mqtt/gateway/message-types/message-type';
import { counterSamples, measurementMessages } from './measurements';
import { plaMessage, stopMessages } from './messages';
import {
  plaFigures,
  shiftsOf,
  STOPS,
  TEST_DAYS,
  WEIGHER_FAULT_DAYS,
  WINDOW,
} from './schedule';

describe('test-weeks gateway messages (P4 4.11a)', () => {
  const at = new Date('2026-12-01T00:00:00Z');

  it('every message of the two weeks is a valid contract 1.0 payload', () => {
    const all = [
      ...TEST_DAYS.flatMap((d) =>
        WEIGHER_FAULT_DAYS.includes(d)
          ? [plaMessage(d, null, 1, 'DETECTED', at)]
          : [
              plaMessage(d, 'Day', 1, 'DETECTED', at),
              plaMessage(d, 'Night', 1, 'DETECTED', at),
            ],
      ),
      ...STOPS.filter((s) => s.via === 'gateway').flatMap((s) =>
        stopMessages(s, at),
      ),
    ];
    all.forEach((m) =>
      expect(
        validateGatewayPayload(m.message_type as GatewayMessageTypeName, m),
      ).toEqual([]),
    );
    expect(plaMessage('2026-11-04', null, 1, 'DETECTED', at)).toMatchObject({
      event_id: 'MRN-HDPE-EXT1-PLA-20261104-DAILY',
      cadence: 'day',
      period_start: '2026-11-04T02:30:00Z',
      period_end: '2026-11-05T02:30:00Z',
      measurement_quality: { weigher_fault: true },
    });
  });

  it('stop event ids are unique and a stop closes one revision after it opens', () => {
    const ids = STOPS.filter((s) => s.via === 'gateway').map(
      (s) => stopMessages(s, at)[0].event_id,
    );
    expect(new Set(ids).size).toBe(ids.length);
    const [open, closed] = stopMessages(STOPS[0], at);
    expect(open).toMatchObject({
      event_revision: 1,
      status: 'OPEN',
      end_time: null,
    });
    expect(closed).toMatchObject({
      event_revision: 2,
      status: 'CLOSED',
      end_time: STOPS[0].end,
    });
  });

  it('stop schedule classes follow the reason (planned maintenance planned, power external, else unplanned); no stop carries a description since 7.7e', () => {
    const bodies = STOPS.filter((s) => s.via === 'gateway').map(
      (s) => stopMessages(s, at)[0],
    );
    const expected: Record<string, string> = {
      'PLANNED-MAINT': 'planned',
      'UTIL-POWER': 'external',
    };
    bodies.forEach((b) => {
      expect(b.schedule_class).toBe(
        expected[typeof b.reason_code === 'string' ? b.reason_code : ''] ??
          'unplanned',
      );
      expect(b).not.toHaveProperty('description');
    });
  });

  it('the measurement messages are valid and the counter rises by each window’s declared actual', () => {
    const samples = counterSamples(WINDOW);
    const messages = measurementMessages(samples, at);
    messages.forEach((m) =>
      expect(validateGatewayPayload('measurement', m)).toEqual([]),
    );
    const reading = (instant: string) =>
      samples.find((s) => s.timestamp === instant)?.value ?? NaN;
    const day = plaFigures('2026-11-03', 'Day').actual;
    expect(
      reading('2026-11-03T14:30:00.000Z') - reading('2026-11-03T02:30:00.000Z'),
    ).toBeCloseTo(day, 2);
    const declared = TEST_DAYS.flatMap((d) =>
      shiftsOf(d).map((s) => plaFigures(d, s).actual),
    ).reduce((a, b) => a + b, 0);
    expect(samples[samples.length - 1].value - samples[0].value).toBeCloseTo(
      declared,
      1,
    );
  });

  it('the counter stays flat while POLY1 or DRY1 is stopped: Extruder1 has no powder, with no stop of its own (7.7e)', () => {
    const samples = counterSamples(WINDOW);
    const reading = (instant: string) =>
      samples.find((s) => s.timestamp === new Date(instant).toISOString())
        ?.value ?? NaN;
    const upstream = STOPS.filter(
      (s) => s.unitCode === 'POLY1' || s.unitCode === 'DRY1',
    );
    expect(upstream).toHaveLength(6);
    upstream.forEach((u) => expect(reading(u.end)).toBe(reading(u.start)));
    expect(STOPS.filter((s) => s.via === 'gateway')).toHaveLength(27);
  });
});
