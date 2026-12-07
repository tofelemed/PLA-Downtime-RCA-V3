import type { PeriodGrain } from '../cadence/period-grain';

/** One stored shift instance (a shift, or a piece of one split by an exclusion or a DST change). */
export interface InstancePiece {
  id: string;
  unitId: string;
  localDate: string;
  shiftName: string;
  utcStart: Date;
  utcEnd: Date;
  isExcluded: boolean;
  exclusionKind: string | null;
  calendarVersionId: string;
}

/** A production period the cadence asks for: one per shift, or one per operational day (D-P4-4). */
export interface DesiredPeriod {
  unitId: string;
  localDate: string;
  grain: PeriodGrain;
  /** null for a day period */
  shiftName: string | null;
  /** the first piece of the shift; null for a day period */
  shiftInstanceId: string | null;
  calendarVersionId: string;
  utcStart: Date;
  utcEnd: Date;
  /** excluded only when every piece is (a partial exclusion stays inside the period, T03) */
  isExcluded: boolean;
  exclusionKind: string | null;
}

const byStart = (a: InstancePiece, b: InstancePiece) =>
  a.utcStart.getTime() - b.utcStart.getTime();

/** The pieces of each unit and operational date, each list in start order. */
function piecesByDate(
  pieces: readonly InstancePiece[],
): Map<string, InstancePiece[]> {
  const groups = new Map<string, InstancePiece[]>();
  for (const piece of [...pieces].sort(byStart)) {
    const key = `${piece.unitId}|${piece.localDate}`;
    groups.set(key, [...(groups.get(key) ?? []), piece]);
  }
  return groups;
}

/** Consecutive pieces of one shift name: one group per shift of the date. */
function piecesByShift(pieces: readonly InstancePiece[]): InstancePiece[][] {
  const groups: InstancePiece[][] = [];
  for (const piece of pieces) {
    const last = groups[groups.length - 1];
    if (last && last[0].shiftName === piece.shiftName) last.push(piece);
    else groups.push([piece]);
  }
  return groups;
}

/** One period over `pieces` (non-empty, start order): first start to last end. */
function periodOver(
  pieces: readonly InstancePiece[],
  grain: PeriodGrain,
): DesiredPeriod {
  const first = pieces[0];
  const excluded = pieces.every((piece) => piece.isExcluded);
  return {
    unitId: first.unitId,
    localDate: first.localDate,
    grain,
    shiftName: grain === 'shift' ? first.shiftName : null,
    shiftInstanceId: grain === 'shift' ? first.id : null,
    calendarVersionId: first.calendarVersionId,
    utcStart: first.utcStart,
    utcEnd: pieces[pieces.length - 1].utcEnd,
    isExcluded: excluded,
    exclusionKind: excluded ? first.exclusionKind : null,
  };
}

/**
 * The periods the calendar's pieces give under the cadence (D-P4-4, T01, T03): per unit and operational date, one
 * period per shift (its pieces merged) when `grainOf` says shift, else one period from the first shift start to the
 * last shift end of the date. The calendar is never changed: holidays, crews and exclusions stay on its instances.
 * Sorted by unit, then start.
 */
export function buildPeriods(
  pieces: readonly InstancePiece[],
  grainOf: (unitId: string, localDate: string) => PeriodGrain,
): DesiredPeriod[] {
  const periods: DesiredPeriod[] = [];
  for (const group of piecesByDate(pieces).values()) {
    const grain = grainOf(group[0].unitId, group[0].localDate);
    if (grain === 'day') periods.push(periodOver(group, 'day'));
    else
      periods.push(
        ...piecesByShift(group).map((shift) => periodOver(shift, 'shift')),
      );
  }
  return periods.sort(
    (a, b) =>
      a.unitId.localeCompare(b.unitId) ||
      a.utcStart.getTime() - b.utcStart.getTime(),
  );
}
