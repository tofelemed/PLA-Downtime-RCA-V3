import type { CadenceRow } from '../../../src/domain/cadence/unit-cadence';

/**
 * P4 cadence windows of the HDPE-TRAIN plant (Asia/Tehran, UTC+03:30, day start 06:00, Day 06:00–18:00 and
 * Night 18:00–06:00): the production day of 3 Nov 2026 and its pieces, as UTC instants. Test data only.
 */
export interface CadenceWindow {
  start: string;
  end: string;
}

/** Day shift of 3 Nov: 06:00–18:00 Tehran. */
export const DAY_SHIFT_3NOV: CadenceWindow = {
  start: '2026-11-03T02:30:00Z',
  end: '2026-11-03T14:30:00Z',
};

/** Night shift of 3 Nov: 18:00 on 3 Nov – 06:00 on 4 Nov Tehran. */
export const NIGHT_SHIFT_3NOV: CadenceWindow = {
  start: '2026-11-03T14:30:00Z',
  end: '2026-11-04T02:30:00Z',
};

/** The whole production day of 3 Nov: 06:00 on 3 Nov – 06:00 on 4 Nov Tehran. */
export const DAY_3NOV: CadenceWindow = {
  start: '2026-11-03T02:30:00Z',
  end: '2026-11-04T02:30:00Z',
};

/** An OT day cut at midnight (I10): 00:00 on 3 Nov – 00:00 on 4 Nov Tehran; its midpoint lies in the 3 Nov Day shift. */
export const OT_MIDNIGHT_3NOV: CadenceWindow = {
  start: '2026-11-02T20:30:00Z',
  end: '2026-11-03T20:30:00Z',
};

/** The commissioning backdate of the gateway specs' declared plant: 06:00 on 31 Oct Tehran (before their dates). */
export const GATEWAY_DECLARED_FROM = '2026-10-31T02:30:00Z';

/**
 * Extruder1's approved cadence rows (P4 4.2a): shift from 1 Nov 2026, one production day on 4 Nov (weigher fault),
 * back to shift from 5 Nov. Test data only.
 */
export const EXT1_CADENCE: readonly CadenceRow[] = [
  { id: 'g1', unitId: 'ext1', fromDate: '2026-11-01', grain: 'shift' },
  { id: 'g2', unitId: 'ext1', fromDate: '2026-11-04', grain: 'day' },
  { id: 'g3', unitId: 'ext1', fromDate: '2026-11-05', grain: 'shift' },
];
