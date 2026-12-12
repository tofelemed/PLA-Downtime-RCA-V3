import { DOWNTIME_STOP } from '../../../src/intake/adapters/mqtt/gateway/message-types/downtime-stop';
import { PLA_DECLARED } from '../../../src/intake/adapters/mqtt/gateway/message-types/pla-declared';
import { plaMessage, stopMessages } from './messages';
import { STOPS, TEST_DAYS, WEIGHER_FAULT_DAYS } from './schedule';

describe('test-weeks gateway messages (P4 4.11a)', () => {
  it('every PLA and downtime message of the two weeks parses as a flat OT message', () => {
    const pla = TEST_DAYS.flatMap((d) =>
      WEIGHER_FAULT_DAYS.includes(d)
        ? [plaMessage(d, null, 1, 'DETECTED')]
        : [
            plaMessage(d, 'Day', 1, 'DETECTED'),
            plaMessage(d, 'Night', 1, 'DETECTED'),
          ],
    );
    const stops = STOPS.filter((s) => s.via === 'gateway').flatMap((s) =>
      stopMessages(s),
    );
    pla.forEach((m) => expect(() => PLA_DECLARED.parse(m)).not.toThrow());
    stops.forEach((m) => expect(() => DOWNTIME_STOP.parse(m)).not.toThrow());
    const day = plaMessage('2026-11-04', null, 1, 'DETECTED');
    expect(day).toMatchObject({
      event_id: 'MRN-HDPE-EXT1-PLA-20261104-DAILY',
      period_start: '2026-11-04T02:30:00Z',
      period_end: '2026-11-05T02:30:00Z',
      estimated: true,
    });
    expect(day).not.toHaveProperty('shift_name');
    expect(PLA_DECLARED.parse(day)).toMatchObject({
      cadence: 'day',
      estimated: true,
    });
    expect(plaMessage('2026-11-03', 'Day', 1, 'DETECTED')).toMatchObject({
      shift_name: 'Day',
      estimated: false,
    });
  });

  it('stop event ids are unique and a stop closes one revision after it opens', () => {
    const ids = STOPS.filter((s) => s.via === 'gateway').map(
      (s) => stopMessages(s)[0].event_id,
    );
    expect(new Set(ids).size).toBe(ids.length);
    const [open, closed] = stopMessages(STOPS[0]);
    expect(open).toMatchObject({
      event_revision: 1,
      status: 'OPEN',
    });
    expect(open).not.toHaveProperty('end_time');
    expect(closed).toMatchObject({
      event_revision: 2,
      status: 'CLOSED',
      end_time: STOPS[0].end,
    });
  });

  it('no stop carries a schedule class (the plant classifies by reason) or a description since 7.7e', () => {
    STOPS.filter((s) => s.via === 'gateway')
      .flatMap((s) => stopMessages(s))
      .forEach((b) => {
        expect(b).not.toHaveProperty('schedule_class');
        expect(b).not.toHaveProperty('description');
      });
  });

  it('27 stops go through the gateway', () => {
    expect(STOPS.filter((s) => s.via === 'gateway')).toHaveLength(27);
  });
});
