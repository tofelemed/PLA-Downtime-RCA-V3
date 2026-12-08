import { shortenTransitionDays, TimedInstance } from './transition-days';

/** A Tehran (+03:30) instance from `start` to `end` (UTC ISO). */
function inst(localDate: string, start: string, end: string): TimedInstance {
  return {
    localDate,
    utcStart: new Date(start),
    utcEnd: new Date(end),
    localStart: `local ${start}`,
    localEnd: `local ${end}`,
    utcOffsetStart: 210,
    utcOffsetEnd: 210,
  };
}

describe('day-start transition rule (P4 review #3)', () => {
  const day3 = inst(
    '2026-11-03',
    '2026-11-03T02:30:00Z',
    '2026-11-03T14:30:00Z',
  );
  const night3 = inst(
    '2026-11-03',
    '2026-11-03T14:30:00Z',
    '2026-11-04T02:30:00Z',
  );

  it('leaves contiguous and gapped days alone', () => {
    const day4 = inst(
      '2026-11-04',
      '2026-11-04T03:30:00Z',
      '2026-11-04T15:30:00Z',
    );
    const rows = [day3, night3, day4];
    expect(shortenTransitionDays(rows)).toEqual(rows);
  });

  it('shortens the transition day so it ends at the new day start (an hour earlier)', () => {
    const day4 = inst(
      '2026-11-04',
      '2026-11-04T01:30:00Z',
      '2026-11-04T13:30:00Z',
    );
    const [a, b, c] = shortenTransitionDays([day3, night3, day4]);
    expect(a).toBe(day3);
    expect(c).toBe(day4);
    expect(b).toEqual({
      ...night3,
      utcEnd: day4.utcStart,
      localEnd: day4.localStart,
      utcOffsetEnd: day4.utcOffsetStart,
    });
  });

  it('drops an instance of the transition day that starts at or after the new day start', () => {
    const late = inst(
      '2026-11-03',
      '2026-11-04T01:30:00Z',
      '2026-11-04T02:30:00Z',
    );
    const day4 = inst(
      '2026-11-04',
      '2026-11-04T01:00:00Z',
      '2026-11-04T13:00:00Z',
    );
    expect(shortenTransitionDays([late, day4])).toEqual([null, day4]);
  });

  it('bounds by the earliest start of any later date, in any input order', () => {
    const day5 = inst(
      '2026-11-05',
      '2026-11-04T02:00:00Z',
      '2026-11-05T02:00:00Z',
    );
    const [n] = shortenTransitionDays([night3, day5]);
    expect(n?.utcEnd).toEqual(day5.utcStart);
  });
});
