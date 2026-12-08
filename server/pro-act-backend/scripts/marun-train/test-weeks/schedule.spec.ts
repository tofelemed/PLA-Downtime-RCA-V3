import {
  HDPE_PLANNED_PER_DAY_T,
  HDPE_PLANNED_PER_SHIFT_T,
} from '../../../test/fixtures/time/hdpe-clock';
import { REASONS } from '../train-catalog-codes';
import { LINE_REASONS } from '../train-catalog-line';
import {
  plaFigures,
  shiftsOf,
  STOPS,
  TEST_DAYS,
  WEIGHER_FAULT_DAYS,
} from './schedule';

describe('test-weeks schedule (P4 4.11a)', () => {
  it('every shift plans 336 t and every day 672 t; shortfall = planned − actual except 10 Nov Night (4 t gap)', () => {
    for (const date of TEST_DAYS)
      for (const shift of WEIGHER_FAULT_DAYS.includes(date)
        ? [null]
        : (['Day', 'Night'] as const)) {
        const f = plaFigures(date, shift);
        expect(f.planned).toBe(
          shift ? HDPE_PLANNED_PER_SHIFT_T : HDPE_PLANNED_PER_DAY_T,
        );
        expect(Math.abs(f.planned - f.actual - f.shortfall)).toBeCloseTo(
          date === '2026-11-10' && shift === 'Night' ? 4 : 0,
          6,
        );
      }
  });

  it('every reason leila codes has an OEE component, so no declared share is unaccounted_classified (4.11b; transition off-grade = quality, DECISIONS 2026-10-14)', () => {
    const components = new Map(
      [...REASONS, ...LINE_REASONS].map((r) => [r.code, r.oee ?? null]),
    );
    const without = TEST_DAYS.flatMap((date) =>
      shiftsOf(date).flatMap((shift) =>
        plaFigures(date, shift)
          .reasons.filter((r) => !components.get(r.reasonCode))
          .map((r) => `${date} ${shift ?? 'day'} ${r.reasonCode}`),
      ),
    );
    expect(without).toEqual([]);
  });

  it('every stop lies inside the window and each upstream stop has its Extruder1 "No powder feed" twin', () => {
    expect(
      STOPS.every(
        (s) =>
          s.start >= '2026-11-01T02:30:00Z' &&
          s.end <= '2026-11-15T02:30:00Z' &&
          s.start < s.end,
      ),
    ).toBe(true);
    const upstream = STOPS.filter(
      (s) => s.unitCode === 'POLY1' || s.unitCode === 'DRY1',
    );
    upstream.forEach((u) =>
      expect(STOPS).toContainEqual(
        expect.objectContaining({
          unitCode: 'Extruder1',
          reasonCode: 'FEED-STARVED',
          start: u.start,
          via: 'gateway',
        }),
      ),
    );
    expect(STOPS.filter((s) => s.unitCode === 'BAG1')).toHaveLength(12);
  });

  it('33 gateway stops, the repeat failures, no overlapping Extruder1 stops and uncoded stops only from 12 Nov', () => {
    expect(STOPS.filter((s) => s.via === 'gateway')).toHaveLength(33);
    const on = (equipment: string) =>
      STOPS.filter((s) => s.equipmentCode === equipment).length;
    expect([
      on('EXT1-GP'),
      on('Pelletizer1'),
      on('EXT1-SC'),
      on('POLY1-CMP'),
    ]).toEqual([6, 6, 4, 2]);
    const ext1 = STOPS.filter((s) => s.unitCode === 'Extruder1').sort((a, b) =>
      a.start.localeCompare(b.start),
    );
    ext1.slice(1).forEach((s, i) => expect(s.start >= ext1[i].end).toBe(true));
    STOPS.filter((s) => s.reasonCode === null).forEach((s) =>
      expect(s.start >= '2026-11-12T02:30:00Z').toBe(true),
    );
  });

  it('every declared day lies between 600 t and the 672 t plan', () => {
    for (const date of TEST_DAYS) {
      const actual = shiftsOf(date)
        .map((shift) => plaFigures(date, shift).actual)
        .reduce((a, b) => a + b, 0);
      expect(actual).toBeGreaterThanOrEqual(600);
      expect(actual).toBeLessThan(672);
    }
  });
});
