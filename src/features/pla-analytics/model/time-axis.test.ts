import { describe, expect, it } from 'vitest';
import { axisSlots, missingBuckets } from './time-axis';

/** A time axis is a time scale (Traverse §13.11, UI review 39.5, D16): the buckets between two rows are slots, never zeros. */
describe('missingBuckets', () => {
  it('lists the days between two day buckets', () => {
    expect(missingBuckets('2026-10-17', '2026-10-21', 'day')).toEqual(['2026-10-18', '2026-10-19', '2026-10-20']);
    expect(missingBuckets('2026-10-31', '2026-11-02', 'day')).toEqual(['2026-11-01']);
  });

  it('lists nothing between consecutive buckets, backwards, or across a key of another form', () => {
    expect(missingBuckets('2026-10-17', '2026-10-18', 'day')).toEqual([]);
    expect(missingBuckets('2026-10-20', '2026-10-17', 'day')).toEqual([]);
    expect(missingBuckets('2026-10-17', 'total', 'day')).toEqual([]);
    expect(missingBuckets(null, '2026-10-19', 'day')).toEqual([]);
  });

  it('steps plant weeks keyed by their first day by seven days, and ISO weeks across a 53-week year', () => {
    expect(missingBuckets('2026-10-03', '2026-10-24', 'week')).toEqual(['2026-10-10', '2026-10-17']);
    expect(missingBuckets('2025-W51', '2026-W02', 'week')).toEqual(['2025-W52', '2026-W01']);
    expect(missingBuckets('2026-W52', '2027-W02', 'week')).toEqual(['2026-W53', '2027-W01']);
  });

  it('a week key off the seven-day step is left as it is', () => {
    expect(missingBuckets('2026-10-03', '2026-10-20', 'week')).toEqual([]);
  });

  it('steps months across the new year, Gregorian and Persian keys alike', () => {
    expect(missingBuckets('2026-11', '2027-02', 'month')).toEqual(['2026-12', '2027-01']);
    expect(missingBuckets('1405-11', '1406-02', 'month')).toEqual(['1405-12', '1406-01']);
  });

  it('adds no slot between shifts (the shift pattern is not known here)', () => {
    expect(missingBuckets('2026-10-17 A', '2026-10-19 B', 'shift')).toEqual([]);
  });
});

describe('axisSlots', () => {
  it('keeps the server order and puts a gap slot for each missing day', () => {
    const slots = axisSlots(['2026-10-17', '2026-10-20'], 'day', {});
    expect(slots.map((slot) => [slot.key, slot.gap])).toEqual([
      ['2026-10-17', false],
      ['2026-10-18', true],
      ['2026-10-19', true],
      ['2026-10-20', false],
    ]);
    expect(axisSlots(['2026-10-14', '2026-10-12', '2026-10-13'], 'day', {}).map((slot) => slot.key)).toEqual(['2026-10-14', '2026-10-12', '2026-10-13']);
  });

  it('labels each slot in the plant short date and ticks it without the year inside one year', () => {
    const [first] = axisSlots(['2026-10-17', '2026-10-18'], 'day', {});
    expect(first.label).toBe('17 Oct 2026');
    expect(first.tick).toBe('17 Oct');
    expect(axisSlots(['2026-10-17 A'], 'shift', {})[0]).toMatchObject({ label: '17 Oct 2026 A', tick: '17 Oct A' });
    expect(axisSlots(['2026-10-17'], 'week', {})[0]).toMatchObject({ label: 'Week from 17 Oct 2026', tick: 'Week from 17 Oct' });
  });

  it('keeps the year on the ticks when the axis crosses a new year, and in the plant calendar', () => {
    expect(axisSlots(['2026-12-31', '2027-01-01'], 'day', {}).map((slot) => slot.tick)).toEqual(['31 Dec 2026', '1 Jan 2027']);
    expect(axisSlots(['2026-10-17'], 'day', { calendar: 'persian' })[0]).toMatchObject({ label: '25 Mehr 1405', tick: '25 Mehr' });
  });

  it('months and ISO weeks keep their labels as ticks', () => {
    expect(axisSlots(['2026-10'], 'month', {})[0]).toMatchObject({ label: '1 – 31 Oct 2026', tick: '1 – 31 Oct 2026' });
    expect(axisSlots(['2026-W41'], 'week', {})[0]).toMatchObject({ label: 'Week 41 of 2026', tick: 'Week 41 of 2026' });
  });
});
