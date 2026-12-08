import { scheduledIntervals } from './state-coverage';

const at = (h: number) => new Date(Date.UTC(2026, 10, 3, h));
const DAY_WIN = { start: at(2), end: at(14) };

/** T9.1 (5.9): state coverage follows the schedule spans only, as OEE does. */
describe('scheduledIntervals', () => {
  it('scheduledIntervals follows the spans only: a scheduled window with no excluded span is all scheduled (T9.1)', () => {
    expect(scheduledIntervals(DAY_WIN, [])).toEqual([DAY_WIN]);
  });

  it('an excluded span over the whole window leaves nothing scheduled', () => {
    expect(scheduledIntervals(DAY_WIN, [DAY_WIN])).toEqual([]);
  });

  it('cuts an excluded span out of the middle', () => {
    expect(scheduledIntervals(DAY_WIN, [{ start: at(6), end: at(8) }])).toEqual(
      [
        { start: at(2), end: at(6) },
        { start: at(8), end: at(14) },
      ],
    );
  });
});
