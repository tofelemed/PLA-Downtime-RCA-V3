import { bySourceId, isSourceId, WeekEvent } from './week-context';

const stored = (eventId: string | null) => ({ eventId }) as WeekEvent;

describe('test-weeks event lookup (4.11b)', () => {
  it('matches the gateway event id stored with its feed prefix (pla: / downtime:)', () => {
    const events = [
      stored('pla:MRN-HDPE-EXT1-PLA-20261101-SHIFT-DAY'),
      stored('downtime:MRN-HDPE-EXT1-DT-20261101T0510Z'),
      stored(null),
    ];
    expect(bySourceId(events, 'MRN-HDPE-EXT1-PLA-20261101-SHIFT-DAY')).toBe(
      events[0],
    );
    expect(
      isSourceId(events[1].eventId, 'MRN-HDPE-EXT1-DT-20261101T0510Z'),
    ).toBe(true);
    expect(
      isSourceId('downtime:XMRN-HDPE-EXT1-DT-1', 'MRN-HDPE-EXT1-DT-1'),
    ).toBe(false);
    expect(isSourceId(null, 'MRN-HDPE-EXT1-DT-1')).toBe(false);
  });
});
