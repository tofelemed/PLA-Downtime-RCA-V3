import type { PeriodGrain } from './period-grain';

/** An approved cadence row of a unit: from `fromDate` (operational date) its periods have `grain` (P4 4.2a). */
export interface CadenceRow {
  id: string;
  unitId: string;
  fromDate: string;
  grain: PeriodGrain;
}

export type CadenceRuleCode =
  | 'CADENCE_SAME_GRAIN'
  | 'CADENCE_OVERLAP'
  | 'CADENCE_UNTIL_BEFORE_FROM';

/** A cadence request the timeline refuses (422 with its code). */
export class CadenceRuleError extends Error {
  constructor(
    readonly code: CadenceRuleCode,
    message: string,
  ) {
    super(message);
    this.name = 'CadenceRuleError';
  }
}

export interface CadenceRequestInput {
  unitId: string;
  fromDate: string;
  grain: PeriodGrain;
  untilDate: string | null;
}

export interface RequestedRow {
  fromDate: string;
  grain: PeriodGrain;
}

export interface CadenceRange {
  fromDate: string;
  /** exclusive; null = open-ended */
  toDate: string | null;
}

const ofUnit = (rows: readonly CadenceRow[], unitId: string) =>
  rows.filter((row) => row.unitId === unitId);

/** The unit's row in force on `date`: the one with the latest `fromDate` on or before it, else null. */
export function cadenceOn(
  rows: readonly CadenceRow[],
  unitId: string,
  date: string,
): CadenceRow | null {
  let found: CadenceRow | null = null;
  for (const row of ofUnit(rows, unitId)) {
    if (row.fromDate > date) continue;
    if (!found || row.fromDate > found.fromDate) found = row;
  }
  return found;
}

/** The grain of the unit's periods on `date`; a unit without a row in force is accounted per shift. */
export function grainOn(
  rows: readonly CadenceRow[],
  unitId: string,
  date: string,
): PeriodGrain {
  return cadenceOn(rows, unitId, date)?.grain ?? 'shift';
}

/**
 * The rows a request adds to the approved timeline: its own, and with `untilDate` a return row to the grain in
 * force there (unless an approved row already starts on that date). Refuses an until date not after the start,
 * the grain already in force, and an approved row strictly inside the requested days.
 */
export function requestRows(
  input: CadenceRequestInput,
  approved: readonly CadenceRow[],
): RequestedRow[] {
  const { unitId, fromDate, grain, untilDate } = input;
  if (untilDate !== null && untilDate <= fromDate) {
    throw new CadenceRuleError(
      'CADENCE_UNTIL_BEFORE_FROM',
      'the until date must be after the first date',
    );
  }
  // Compared with the row in force, not the shift default: a unit without a row is computed, and its first row makes it declared
  if (cadenceOn(approved, unitId, fromDate)?.grain === grain) {
    throw new CadenceRuleError(
      'CADENCE_SAME_GRAIN',
      `the unit is already accounted per ${grain} on ${fromDate}`,
    );
  }
  const own: RequestedRow = { fromDate, grain };
  if (untilDate === null) return [own];
  const rows = ofUnit(approved, unitId);
  if (rows.some((row) => row.fromDate > fromDate && row.fromDate < untilDate)) {
    throw new CadenceRuleError(
      'CADENCE_OVERLAP',
      'an approved cadence change lies inside the requested days',
    );
  }
  if (rows.some((row) => row.fromDate === untilDate)) return [own];
  return [
    own,
    { fromDate: untilDate, grain: grainOn(approved, unitId, untilDate) },
  ];
}

/**
 * The dates a request's approval rebuilds: from its first date to its until date, else to the unit's next approved
 * row after the first date, else open-ended (every later date with a current period).
 */
export function rebuildRange(
  input: Omit<CadenceRequestInput, 'grain'>,
  approved: readonly CadenceRow[],
): CadenceRange {
  if (input.untilDate !== null)
    return { fromDate: input.fromDate, toDate: input.untilDate };
  const next = ofUnit(approved, input.unitId)
    .map((row) => row.fromDate)
    .filter((date) => date > input.fromDate)
    .sort()[0];
  return { fromDate: input.fromDate, toDate: next ?? null };
}
