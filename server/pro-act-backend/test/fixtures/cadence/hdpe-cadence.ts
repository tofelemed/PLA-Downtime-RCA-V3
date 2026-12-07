import { DateTime } from 'luxon';
import type {
  DeclaredEventKey,
  DeclaredPeriodKey,
} from '../../../src/domain/accounting/declared-match';
import type { CadenceRow } from '../../../src/domain/cadence/unit-cadence';
import { addDays } from '../../../src/domain/calendar/wall-clock';
import type { InstancePiece } from '../../../src/domain/periods/period-builder';
import type { BoundedInterval } from '../../../src/domain/time/interval-algebra';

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

/** The whole production day of 4 Nov: 06:00 on 4 Nov – 06:00 on 5 Nov Tehran. */
export const DAY_4NOV: CadenceWindow = {
  start: '2026-11-04T02:30:00Z',
  end: '2026-11-05T02:30:00Z',
};

/** A planned stop inside the 3 Nov Day shift: 10:00–12:00 Tehran. */
export const EXCLUSION_3NOV: CadenceWindow = {
  start: '2026-11-03T06:30:00Z',
  end: '2026-11-03T08:30:00Z',
};

const HOUR_MS = 3_600_000;
const TEHRAN_DAY_START_UTC_MS = 2.5 * HOUR_MS;

/** A piece of `shift` cut by the excluded window: the parts before, inside and after it. */
function cutPieces(
  base: Omit<
    InstancePiece,
    'id' | 'utcStart' | 'utcEnd' | 'isExcluded' | 'exclusionKind'
  >,
  shift: { start: number; end: number },
  excluded: CadenceWindow | undefined,
): InstancePiece[] {
  const from = excluded ? Date.parse(excluded.start) : shift.end;
  const to = excluded ? Date.parse(excluded.end) : shift.end;
  const cuts = [
    shift.start,
    Math.max(shift.start, Math.min(from, shift.end)),
    Math.min(shift.end, Math.max(to, shift.start)),
    shift.end,
  ];
  const parts = [
    { start: cuts[0], end: cuts[1], excluded: false },
    { start: cuts[1], end: cuts[2], excluded: true },
    { start: cuts[2], end: cuts[3], excluded: false },
  ].filter((part) => part.end > part.start);
  return parts.map((part, index) => ({
    ...base,
    id: `${base.unitId}-${base.localDate}-${base.shiftName}-${index}`,
    utcStart: new Date(part.start),
    utcEnd: new Date(part.end),
    isExcluded: part.excluded,
    exclusionKind: part.excluded ? 'planned_shutdown' : null,
  }));
}

/**
 * The stored shift instances of an HDPE-TRAIN date (Day 06:00–18:00, Night 18:00–06:00 Tehran, UTC+03:30), cut by an
 * excluded window like the calendar generator does. Test data only.
 */
export function hdpePieces(
  unitId: string,
  date: string,
  options: { excluded?: CadenceWindow } = {},
): InstancePiece[] {
  const dayStart = Date.parse(`${date}T00:00:00Z`) + TEHRAN_DAY_START_UTC_MS;
  return [
    { name: 'Day', start: dayStart, end: dayStart + 12 * HOUR_MS },
    {
      name: 'Night',
      start: dayStart + 12 * HOUR_MS,
      end: dayStart + 24 * HOUR_MS,
    },
  ].flatMap((shift) =>
    cutPieces(
      {
        unitId,
        localDate: date,
        shiftName: shift.name,
        calendarVersionId: 'cv-hdpe-1',
      },
      shift,
      options.excluded,
    ),
  );
}

/**
 * Shift instances in America/New_York (Day 06:00–18:00, Night 18:00–06:00 local) for the dates from `fromDate` up to,
 * not including, `toDate`: the R1 DST cases (31 Oct 2026 is 25 h, 13 Mar 2027 is 23 h). Test data only.
 */
export function newYorkPieces(
  unitId: string,
  fromDate: string,
  toDate: string,
): InstancePiece[] {
  const at = (date: string, time: string) =>
    DateTime.fromISO(`${date}T${time}`, {
      zone: 'America/New_York',
    }).toJSDate();
  const pieces: InstancePiece[] = [];
  for (let date = fromDate; date < toDate; date = addDays(date, 1)) {
    const next = addDays(date, 1);
    for (const [name, start, end] of [
      ['Day', at(date, '06:00'), at(date, '18:00')],
      ['Night', at(date, '18:00'), at(next, '06:00')],
    ] as const) {
      pieces.push({
        id: `${unitId}-${date}-${name}`,
        unitId,
        localDate: date,
        shiftName: name,
        utcStart: start,
        utcEnd: end,
        isExcluded: false,
        exclusionKind: null,
        calendarVersionId: 'cv-ny-1',
      });
    }
  }
  return pieces;
}

/** A fixture window as a bounded interval. */
export const win = (w: CadenceWindow): BoundedInterval => ({
  start: new Date(w.start),
  end: new Date(w.end),
});

/** The 3 Nov Day shift period, its Night shift period and its production day period (P4 4.6). */
export const DAY_SHIFT_KEY: DeclaredPeriodKey = {
  localDate: '2026-11-03',
  shiftName: 'Day',
  grain: 'shift',
  window: win(DAY_SHIFT_3NOV),
};
export const NIGHT_KEY: DeclaredPeriodKey = {
  localDate: '2026-11-03',
  shiftName: 'Night',
  grain: 'shift',
  window: win(NIGHT_SHIFT_3NOV),
};
export const DAY3_KEY: DeclaredPeriodKey = {
  localDate: '2026-11-03',
  shiftName: null,
  grain: 'day',
  window: win(DAY_3NOV),
};

/** The windows of the 3 Nov shift periods, by start. */
export const SHIFT_WINDOWS_3NOV: readonly BoundedInterval[] = [
  win(DAY_SHIFT_3NOV),
  win(NIGHT_SHIFT_3NOV),
];

/** A declared event's matching key: production date, shift name and window. Test data only. */
export const ev = (
  productionDate: string,
  shiftName: string | null,
  w: CadenceWindow,
): DeclaredEventKey => ({
  productionDate,
  shiftName,
  start: new Date(w.start),
  end: new Date(w.end),
});
