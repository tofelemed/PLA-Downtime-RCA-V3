import type { PlantClockView } from '@/api/v2/types/plant-clock';

/** A complete plant clock answer (every field of `PlantClockV2View`) for HDPE-TRAIN on 2 Nov 2026, 06:00 Tehran day start. */
export function hdpeClockView(overrides: Partial<PlantClockView> = {}): PlantClockView {
  return {
    timeZone: 'Asia/Tehran',
    at: '2026-11-03T00:30:00.000Z',
    operationalDate: '2026-11-02',
    dayStart: '06:00',
    dayWindow: { start: '2026-11-02T02:30:00.000Z', end: '2026-11-03T02:30:00.000Z' },
    calendarVersionId: '00000000-0000-4000-8000-000000000001',
    weekStart: 'saturday',
    weekKey: '2026-10-31',
    weekendDays: [4, 5],
    calendarSystem: 'persian',
    monthKey: '1405-08',
    range: null,
    ...overrides,
  };
}
