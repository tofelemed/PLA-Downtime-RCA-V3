/**
 * P4 4.11a: the two HDPE test weeks of HDPE-TRAIN (1–14 Nov 2026) as pure data, retold from DECISIONS "2026-11-15 —
 * Marun only" on the corrected clock (F8: production day 06:00 Tehran = 02:30Z, Day 02:30Z–14:30Z, Night
 * 14:30Z–02:30Z, 336 t per shift and 672 t per day at 28 t/h). Teaching values, not Marun operating data.
 */
import { PLAN, PRODUCTS } from '../train-catalog';

/** From the approved plan of the catalogue (the backend image has no `test/` folder); the spec checks them against the P1 fixture. */
const HDPE_PLANNED_PER_SHIFT_T = PLAN.shiftTarget;
const HDPE_PLANNED_PER_DAY_T = Number(PLAN.headerTarget);
const HDPE_RATE_T_PER_H = Number(
  PRODUCTS.find((product) => product.code === PLAN.productCode)?.rate,
);

export type LineUnitCode = 'POLY1' | 'DRY1' | 'Extruder1' | 'BAG1';
export type ShiftName = 'Day' | 'Night';

export interface ScheduledStop {
  key: string;
  unitCode: LineUnitCode;
  equipmentCode: string | null;
  start: string;
  end: string;
  /** null = sent without a reason and left uncoded (12–14 Nov) */
  reasonCode: string | null;
  via: 'gateway' | 'omid';
}

export interface Window {
  from: string;
  to: string;
}

/** A span during which Extruder1 makes nothing (its own stop or an upstream one). */
export type IdleSpan = Pick<ScheduledStop, 'start' | 'end'>;

const MINUTE_MS = 60_000;
const DAY_START_Z = 'T02:30:00Z';
const SHIFT_SPLIT_Z = 'T14:30:00Z';

/** `date` plus `days` calendar days (yyyy-mm-dd, UTC arithmetic). */
export function addDays(date: string, days: number): string {
  const at = new Date(`${date}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

export const TEST_DAYS: readonly string[] = Array.from({ length: 14 }, (_, i) =>
  addDays('2026-11-01', i),
);

export const WINDOW: Window = {
  from: `${TEST_DAYS[0]}${DAY_START_Z}`,
  to: `${addDays(TEST_DAYS[TEST_DAYS.length - 1], 1)}${DAY_START_Z}`,
};

/** The production day (06:00–06:00 Tehran) or one of its shifts, as UTC instants. */
export function windowOf(date: string, shift: ShiftName | null): Window {
  const dayEnd = `${addDays(date, 1)}${DAY_START_Z}`;
  if (shift === 'Day')
    return { from: `${date}${DAY_START_Z}`, to: `${date}${SHIFT_SPLIT_Z}` };
  if (shift === 'Night') return { from: `${date}${SHIFT_SPLIT_Z}`, to: dayEnd };
  return { from: `${date}${DAY_START_Z}`, to: dayEnd };
}

/** The production date of an instant: the plant day starts at 06:00 Tehran = 02:30Z. */
export function productionDateOf(instant: string): string {
  const shifted = Date.parse(instant) - 150 * MINUTE_MS;
  return new Date(shifted).toISOString().slice(0, 10);
}

const isoMinute = (ms: number) =>
  `${new Date(ms).toISOString().slice(0, 16)}:00Z`;

function stop(
  key: string,
  where: [LineUnitCode, string | null],
  start: string,
  minutes: number,
  reasonCode: string | null,
  via: ScheduledStop['via'] = 'gateway',
): ScheduledStop {
  const from = Date.parse(`${start}:00Z`);
  const [unitCode, equipmentCode] = where;
  return {
    key,
    unitCode,
    equipmentCode,
    start: isoMinute(from),
    end: isoMinute(from + minutes * MINUTE_MS),
    reasonCode,
    via,
  };
}

const EXT1 = (equipment: string | null): [LineUnitCode, string | null] => [
  'Extruder1',
  equipment,
];
const bag = (
  key: string,
  equipment: string,
  start: string,
  minutes: number,
  reason: string | null,
) => stop(key, ['BAG1', equipment], start, minutes, reason, 'omid');

/**
 * Repeat failures: gear pump × 5, pelletizer knife × 4, screen changer × 3, compressor × 2 (upstream). A POLY1 or DRY1
 * stop has no Extruder1 "No powder feed" twin since P7 7.7e: the app derives that starvation (7.7a).
 */
export const STOPS: readonly ScheduledStop[] = [
  stop('GP-1', EXT1('EXT1-GP'), '2026-11-01T05:10', 27, 'MECH-VIBRATION'),
  stop('INSTR-1', EXT1(null), '2026-11-01T20:15', 18, 'INSTR-FAULT'),
  stop('KN-1', EXT1('Pelletizer1'), '2026-11-02T09:40', 24, 'MECH-KNIFE'),
  stop('CMP-1', ['POLY1', 'POLY1-CMP'], '2026-11-02T16:20', 46, 'MECH-SEAL'),
  stop('GP-2', EXT1('EXT1-GP'), '2026-11-03T12:05', 27, 'MECH-VIBRATION'),
  stop('SC-1', EXT1('EXT1-SC'), '2026-11-03T21:30', 33, 'PROC-SCREEN'),
  stop('KN-2', EXT1('Pelletizer1'), '2026-11-04T07:15', 21, 'MECH-KNIFE'),
  stop('DRY-1', ['DRY1', 'DRY1-CF'], '2026-11-04T17:50', 38, 'MECH-BEARING'),
  stop('PWR-1', EXT1(null), '2026-11-05T04:05', 14, 'UTIL-POWER'),
  stop('GP-3', EXT1('EXT1-GP'), '2026-11-05T16:40', 35, 'MECH-VIBRATION'),
  stop('SC-2', EXT1('EXT1-SC'), '2026-11-06T10:10', 29, 'PROC-SCREEN'),
  stop('JAM-1', EXT1('Pelletizer1'), '2026-11-06T22:35', 16, 'MECH-JAM'),
  stop('KN-3', EXT1('Pelletizer1'), '2026-11-07T06:50', 26, 'MECH-KNIFE'),
  stop('CMP-2', ['POLY1', 'POLY1-CMP'], '2026-11-07T18:25', 52, 'MECH-SEAL'),
  stop('R1-1', ['POLY1', 'POLY1-R1'], '2026-11-08T08:30', 64, 'PROC-REACTOR'),
  stop('GP-4', EXT1('EXT1-GP'), '2026-11-08T20:40', 22, 'MECH-VIBRATION'),
  stop('MAINT-1', EXT1(null), '2026-11-09T03:00', 40, 'PLANNED-MAINT'),
  stop('SC-3', EXT1('EXT1-SC'), '2026-11-09T11:15', 31, 'PROC-SCREEN'),
  stop('R2-1', ['POLY1', 'POLY1-R2'], '2026-11-09T15:40', 28, 'PROC-REACTOR'),
  stop('SEAL-1', EXT1(null), '2026-11-10T05:30', 19, 'MECH-SEAL'),
  stop('GP-5', EXT1('EXT1-GP'), '2026-11-10T19:05', 31, 'MECH-VIBRATION'),
  stop('INSTR-2', EXT1(null), '2026-11-11T08:20', 15, 'INSTR-FAULT'),
  stop('KN-4', EXT1('Pelletizer1'), '2026-11-11T13:10', 23, 'MECH-KNIFE'),
  stop(
    'DRY-2',
    ['DRY1', 'DRY1-DRYER'],
    '2026-11-11T23:00',
    41,
    'PROC-BLOCKAGE',
  ),
  stop('U-1', EXT1('EXT1-GP'), '2026-11-12T10:45', 26, null),
  stop('U-2', EXT1('Pelletizer1'), '2026-11-13T18:20', 21, null),
  stop('U-3', EXT1('EXT1-SC'), '2026-11-14T06:35', 30, null),
  bag('BAG-1', 'BAG1-BAG', '2026-11-01T11:20', 18, 'MECH-JAM'),
  bag('BAG-2', 'BAG1-BAG', '2026-11-02T23:05', 22, 'MECH-JAM'),
  bag('BAG-3', 'BAG1-SILO', '2026-11-03T07:40', 35, 'PROC-BLOCKAGE'),
  bag('BAG-4', 'BAG1-BAG', '2026-11-05T13:15', 16, 'MECH-JAM'),
  bag('BAG-5', 'BAG1-BAG', '2026-11-06T19:50', 24, 'MECH-JAM'),
  bag('BAG-6', 'BAG1-BAG', '2026-11-07T10:30', 19, 'MECH-JAM'),
  bag('BAG-7', 'BAG1-SILO', '2026-11-08T15:10', 41, 'PROC-BLOCKAGE'),
  bag('BAG-8', 'BAG1-BAG', '2026-11-09T21:25', 17, 'MECH-JAM'),
  bag('BAG-9', 'BAG1-BAG', '2026-11-10T09:05', 28, 'MECH-JAM'),
  bag('BAG-10', 'BAG1-BAG', '2026-11-11T17:35', 21, 'MECH-JAM'),
  bag('BAG-11', 'BAG1-BAG', '2026-11-12T12:40', 23, null),
  bag('BAG-12', 'BAG1-SILO', '2026-11-13T08:55', 30, null),
];

/** OT's weigher was faulty: the gateway declares these days as one daily total (substituted figures). */
export const WEIGHER_FAULT_DAYS: readonly string[] = [
  '2026-11-04',
  '2026-11-11',
];

/** The declared messages of a date: one daily total on a weigher-fault day, else Day and Night. */
export function shiftsOf(date: string): ReadonlyArray<ShiftName | null> {
  return WEIGHER_FAULT_DAYS.includes(date) ? [null] : ['Day', 'Night'];
}

export const SPEED_LOSS_PER_SHIFT_T = 2.9;
export const TRANSITION_OFFGRADE = {
  date: '2026-11-06',
  shift: 'Day',
  quantity: 8,
} as const;
/** 10 Nov Night: OT's shortfall is 4 t short of planned − actual (identity review item). */
export const IDENTITY_GAP = {
  date: '2026-11-10',
  shift: 'Night',
  quantity: 4,
} as const;

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** Minutes of `stop` inside `window` (0 when apart). */
export function minutesIn(
  stop: Pick<ScheduledStop, 'start' | 'end'>,
  window: Window,
): number {
  const from = Math.max(Date.parse(stop.start), Date.parse(window.from));
  const to = Math.min(Date.parse(stop.end), Date.parse(window.to));
  return Math.max(0, (to - from) / MINUTE_MS);
}

const isUpstream = (s: ScheduledStop) =>
  s.unitCode === 'POLY1' || s.unitCode === 'DRY1';
const EXTRUDER_OWN_STOPS = STOPS.filter((s) => s.unitCode === 'Extruder1');
const UPSTREAM_STOPS = STOPS.filter(isUpstream);

/** The stops during which Extruder1 makes nothing: its own and every POLY1 / DRY1 stop (no powder reaches it). */
export const EXTRUDER_IDLE_STOPS: readonly ScheduledStop[] = [
  ...EXTRUDER_OWN_STOPS,
  ...UPSTREAM_STOPS,
];

const covers = (stops: readonly ScheduledStop[], ms: number) =>
  stops.some((s) => Date.parse(s.start) <= ms && ms < Date.parse(s.end));

/** Extruder1's starvation in the window: POLY1 ∪ DRY1 stop minutes, minus Extruder1's own stop minutes there (7.7a). */
export function starvedMinutes(date: string, shift: ShiftName | null): number {
  const { from, to } = windowOf(date, shift);
  let minutes = 0;
  for (let ms = Date.parse(from); ms < Date.parse(to); ms += MINUTE_MS)
    if (covers(UPSTREAM_STOPS, ms) && !covers(EXTRUDER_OWN_STOPS, ms))
      minutes += 1;
  return minutes;
}

/** Extruder1's own stop minutes in the window by reason ('' = uncoded). */
export function extruderMinutes(window: Window): Map<string, number> {
  const byReason = new Map<string, number>();
  for (const s of EXTRUDER_OWN_STOPS) {
    const minutes = minutesIn(s, window);
    if (minutes > 0)
      byReason.set(
        s.reasonCode ?? '',
        (byReason.get(s.reasonCode ?? '') ?? 0) + minutes,
      );
  }
  return byReason;
}

export interface PlaFigures {
  planned: number;
  actual: number;
  shortfall: number;
  /** the coded part of the shortfall in tonnes (what leila codes); uncoded stop tonnes are only in the shortfall */
  reasons: Array<{ reasonCode: string; quantity: number }>;
}

function lossReasons(
  date: string,
  shift: ShiftName | null,
): { reasons: PlaFigures['reasons']; uncoded: number } {
  const reasons: PlaFigures['reasons'] = [];
  let uncoded = 0;
  for (const [code, minutes] of extruderMinutes(windowOf(date, shift))) {
    const quantity = round3((minutes * HDPE_RATE_T_PER_H) / 60);
    if (code) reasons.push({ reasonCode: code, quantity });
    else uncoded += quantity;
  }
  // The declared figures keep the starvation the twins carried (P4); the app now derives it (7.7a)
  const starved = starvedMinutes(date, shift);
  if (starved > 0)
    reasons.push({
      reasonCode: 'FEED-STARVED',
      quantity: round3((starved * HDPE_RATE_T_PER_H) / 60),
    });
  reasons.push({
    reasonCode: 'SPEED-LOSS',
    quantity: shift ? SPEED_LOSS_PER_SHIFT_T : 2 * SPEED_LOSS_PER_SHIFT_T,
  });
  const transition =
    TRANSITION_OFFGRADE.date === date &&
    (shift ?? 'Day') === TRANSITION_OFFGRADE.shift;
  // Declared transition off-grade is a quality loss (DECISIONS 2026-10-14); GRADE-CHANGE has no OEE component
  if (transition)
    reasons.push({
      reasonCode: 'QUALITY-DOWNGRADE',
      quantity: TRANSITION_OFFGRADE.quantity,
    });
  return { reasons, uncoded };
}

/**
 * OT's declared figures of a shift (or of the day when `shift` is null): shortfall = (Extruder1's own stop minutes +
 * its starved minutes under POLY1 / DRY1 stops, as FEED-STARVED) × 28 / 60 + 2.9 t speed loss per shift (5.8 t on a
 * day message) + 8 t transition off-grade on 6 Nov Day; actual = planned − shortfall, except 10 Nov Night where OT's
 * actual is 4 t lower (the identity gap).
 */
export function plaFigures(date: string, shift: ShiftName | null): PlaFigures {
  const planned = shift ? HDPE_PLANNED_PER_SHIFT_T : HDPE_PLANNED_PER_DAY_T;
  const { reasons, uncoded } = lossReasons(date, shift);
  const shortfall = round3(
    reasons.reduce((sum, r) => sum + r.quantity, uncoded),
  );
  const gap =
    IDENTITY_GAP.date === date && IDENTITY_GAP.shift === shift
      ? IDENTITY_GAP.quantity
      : 0;
  return {
    planned,
    actual: round3(planned - shortfall - gap),
    shortfall,
    reasons,
  };
}

/** Who does what over the two weeks (DECISIONS 2026-11-15); dates are production dates, inclusive. */
export const WORKFLOW = {
  /** rev 2 CONFIRMED follows rev 1 DETECTED up to this date; 14 Nov stays DETECTED */
  confirmedThrough: '2026-11-13',
  /** omid's BAG1 stops and leila's declared-loss coding */
  codedThrough: '2026-11-11',
  /** shirin verifies the coded stops */
  verifiedThrough: '2026-11-08',
  /** sara submits, reza approves */
  approvedThrough: '2026-11-06',
  /** sara submits, nobody approves yet */
  inReview: ['2026-11-07', '2026-11-08', '2026-11-09'],
  /** maryam certifies the day */
  certifiedThrough: '2026-11-04',
} as const;

export interface ScheduledLot {
  lotCode: string;
  dispositionClass: 'transition_off_grade' | 'downgrade';
  quantity: number;
  window: Window;
  approved: boolean;
  reason: string;
}

/** Leila records both lots; neda approves the transition lot, the downgrade waits for her. */
export const LOTS: readonly ScheduledLot[] = [
  {
    lotCode: 'HD5502-261106-T1',
    dispositionClass: 'transition_off_grade',
    quantity: TRANSITION_OFFGRADE.quantity,
    window: windowOf(TRANSITION_OFFGRADE.date, 'Day'),
    approved: true,
    reason: 'Off-grade pellets made during the grade transition',
  },
  {
    lotCode: 'HD5502-261111-D1',
    dispositionClass: 'downgrade',
    quantity: 5,
    window: windowOf('2026-11-11', null),
    approved: false,
    reason: 'Melt flow index above the HD5502 limit; sold as a lower grade',
  },
];
