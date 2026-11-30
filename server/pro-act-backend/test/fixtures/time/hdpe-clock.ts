import type { PlantClockSettings } from '../../../src/domain/time/plant-clock';

/** F8: Marun runs 2 × 12 h from 06:00 — 28 t/h × 12 h = 336 t per shift, 672 t per production day (HD5502). */
export const HDPE_RATE_T_PER_H = 28;
export const HDPE_PLANNED_PER_SHIFT_T = 336;
export const HDPE_PLANNED_PER_DAY_T = 672;
export const HDPE_SHIFTS_06 = [
  { name: 'Day', startLocal: '06:00', endLocal: '18:00' },
  { name: 'Night', startLocal: '18:00', endLocal: '06:00' },
];
/** Only for the day-start-change cases (review focus 3, Task 1.5): the same pattern moved to 07:00. */
export const HDPE_SHIFTS_07 = [
  { name: 'Day', startLocal: '07:00', endLocal: '19:00' },
  { name: 'Night', startLocal: '19:00', endLocal: '07:00' },
];
export const HDPE_06: PlantClockSettings = {
  timeZone: 'Asia/Tehran',
  weekStart: 'saturday',
  weekendDays: [4, 5],
  calendarSystem: 'persian',
  dayStarts: [
    {
      calendarVersionId: 'cv-hdpe-1',
      version: 1,
      effectiveFrom: '2026-10-01',
      effectiveTo: null,
      dayStart: '06:00',
    },
  ],
};
export const HDPE_06_THEN_07: PlantClockSettings = {
  ...HDPE_06,
  calendarSystem: 'gregorian',
  dayStarts: [
    {
      calendarVersionId: 'cv-hdpe-1',
      version: 1,
      effectiveFrom: '2026-10-01',
      effectiveTo: '2026-12-01',
      dayStart: '06:00',
    },
    {
      calendarVersionId: 'cv-hdpe-2',
      version: 2,
      effectiveFrom: '2026-12-01',
      effectiveTo: null,
      dayStart: '07:00',
    },
  ],
};
export const NEW_YORK_06: PlantClockSettings = {
  timeZone: 'America/New_York',
  weekStart: 'sunday',
  weekendDays: [6, 7],
  calendarSystem: 'gregorian',
  dayStarts: [
    {
      calendarVersionId: 'cv-ny-1',
      version: 1,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
      dayStart: '06:00',
    },
  ],
};
export const NO_CALENDAR: PlantClockSettings = { ...HDPE_06, dayStarts: [] };
