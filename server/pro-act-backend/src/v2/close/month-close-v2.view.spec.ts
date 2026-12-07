import { PlantClock } from '../../domain/time/plant-clock';
import { HDPE_06 } from '../../../test/fixtures/time/hdpe-clock';
import { monthStartedAt } from './month-close-v2.view';

describe('monthStartedAt (QA re-test: a future month says it has not started)', () => {
  // HDPE: Asia/Tehran, published site calendar from 06:00 (Task 1.7, A24: the production day, not the local date)
  const clock = new PlantClock(HDPE_06);

  it('is false before the first production day (Aban 1405 seen on 19 Oct 2026)', () => {
    expect(
      monthStartedAt(new Date('2026-10-19T11:30:00Z'), '2026-10-23', clock),
    ).toBe(false);
  });

  it('starts at the 06:00 day start of the first date, not at local midnight or UTC', () => {
    // 2026-10-22T21:00Z is 2026-10-23 00:30 in Tehran: still production day 22 Oct
    expect(
      monthStartedAt(new Date('2026-10-22T21:00:00Z'), '2026-10-23', clock),
    ).toBe(false);
    // 2026-10-23T02:29Z is 05:59 Tehran; 02:30Z is the 06:00 day start of 23 Oct
    expect(
      monthStartedAt(new Date('2026-10-23T02:29:00Z'), '2026-10-23', clock),
    ).toBe(false);
    expect(
      monthStartedAt(new Date('2026-10-23T02:30:00Z'), '2026-10-23', clock),
    ).toBe(true);
  });

  it('refuses to answer without a published calendar (nothing falls back)', () => {
    const none = new PlantClock({ ...HDPE_06, dayStarts: [] });
    expect(() =>
      monthStartedAt(new Date('2026-10-23T08:00:00Z'), '2026-10-23', none),
    ).toThrow();
  });
});
