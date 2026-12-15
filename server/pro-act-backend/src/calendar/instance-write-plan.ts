import { datesInRange } from '../domain/calendar/wall-clock';
import type {
  InstanceRow,
  MaterializeRequest,
} from './calendar-materializer.service';
import { ShiftInstance } from './entities/shift-instance.entity';
import { shortenTransitionDays } from './transition-days';

/** The dates a materialization covers and from which it replaces (the request without its site and actor). */
type PlanRange = Pick<MaterializeRequest, 'from' | 'to' | 'replaceFrom'>;

export interface WritePlan {
  deleteIds: string[];
  insert: InstanceRow[];
  final: InstanceRow[];
  unchangedDates: number;
}

export type InstanceEnd = Pick<
  InstanceRow,
  'utcEnd' | 'localEnd' | 'utcOffsetEnd'
>;

export interface TransitionPlan extends WritePlan {
  /** stored rows that stay but end earlier */
  shorten: Array<{ id: string; end: InstanceEnd }>;
  shortenedDates: string[];
}

const isRow = <T>(row: T | null): row is T => row !== null;

/**
 * The transition rule over what stays stored (the dates on each side of the range and the kept dates) and what is
 * inserted (P4 review #3): a day start moved earlier shortens the earlier date instead of aborting with
 * INSTANCE_OVERLAP. A stored row is shortened in place (or deleted when nothing is left); an inserted row is
 * shortened before it is written.
 */
function withTransitions(
  plan: WritePlan,
  stored: ShiftInstance[],
  request: PlanRange,
): TransitionPlan {
  const deleted = new Set(plan.deleteIds);
  const staying = stored.filter((row) => !deleted.has(row.id));
  const rows = [...staying.map(rowOf), ...plan.insert];
  const result = shortenTransitionDays(rows);
  const next: TransitionPlan = {
    ...plan,
    deleteIds: [...plan.deleteIds],
    insert: result.slice(staying.length).filter(isRow),
    shorten: [],
    shortenedDates: [],
  };
  staying.forEach((entity, i) => {
    const row = result[i];
    if (row === rows[i]) return;
    if (row === null) next.deleteIds.push(entity.id);
    else next.shorten.push({ id: entity.id, end: endOf(row) });
    next.shortenedDates.push(entity.localDate);
  });
  next.shortenedDates = [...new Set(next.shortenedDates)].sort();
  next.final = rowsInRange(result.filter(isRow), request);
  return next;
}

const endOf = (row: InstanceRow): InstanceEnd => ({
  utcEnd: row.utcEnd,
  localEnd: row.localEnd,
  utcOffsetEnd: row.utcOffsetEnd,
});

const rowsInRange = (rows: InstanceRow[], request: PlanRange) =>
  rows
    .filter((r) => r.localDate >= request.from && r.localDate <= request.to)
    .sort((a, b) => a.utcStart.getTime() - b.utcStart.getTime());

/** Per date: keep (past or equal), fill (missing) or replace (from `replaceFrom`, when different). */
function planWrites(
  request: PlanRange,
  stored: ShiftInstance[],
  generated: InstanceRow[],
): WritePlan {
  const storedByDate = groupByDate(stored.map(rowOf));
  const idsByDate = groupIds(stored);
  const generatedByDate = groupByDate(generated);
  const plan: WritePlan = {
    deleteIds: [],
    insert: [],
    final: [],
    unchangedDates: 0,
  };
  for (const date of datesInRange(request.from, request.to)) {
    const current = storedByDate.get(date) ?? [];
    const next = generatedByDate.get(date) ?? [];
    const replaceable =
      request.replaceFrom !== null && date >= request.replaceFrom;
    const missing = current.length === 0;
    if ((!replaceable && !missing) || sameInstances(current, next)) {
      plan.final.push(...current);
      if (current.length || next.length) plan.unchangedDates += 1;
      continue;
    }
    plan.deleteIds.push(...(idsByDate.get(date) ?? []));
    plan.insert.push(...next);
    plan.final.push(...next);
  }
  return plan;
}

function groupByDate(rows: InstanceRow[]): Map<string, InstanceRow[]> {
  const map = new Map<string, InstanceRow[]>();
  for (const row of rows)
    map.set(row.localDate, [...(map.get(row.localDate) ?? []), row]);
  return map;
}

function groupIds(rows: ShiftInstance[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const row of rows)
    map.set(row.localDate, [...(map.get(row.localDate) ?? []), row.id]);
  return map;
}

/** Stored row in the generator's shape (for hashing and the final view). */
export function rowOf(entity: ShiftInstance): InstanceRow {
  return {
    calendarVersionId: entity.calendarVersionId,
    localDate: entity.localDate,
    shiftName: entity.shiftName,
    utcStart: new Date(entity.utcStart),
    utcEnd: new Date(entity.utcEnd),
    utcOffsetStart: entity.utcOffsetStart,
    utcOffsetEnd: entity.utcOffsetEnd,
    localStart: entity.localStart,
    localEnd: entity.localEnd,
    isExcluded: entity.isExcluded,
    exclusionKind: entity.exclusionKind,
    exclusionReason: entity.exclusionReason,
    crewId: entity.crewId,
  };
}

/** One unit's writes: the per-date plan, then the transition rule over what stays stored and what is inserted. */
export function planUnitWrites(
  range: PlanRange,
  stored: ShiftInstance[],
  generated: InstanceRow[],
): TransitionPlan {
  const inRange = stored.filter(
    (row) => row.localDate >= range.from && row.localDate <= range.to,
  );
  const own = shortenTransitionDays(generated).filter(isRow);
  return withTransitions(planWrites(range, inRange, own), stored, range);
}

/** The fields `instancesHash` covers, in its order: two dates are unchanged when these match row by row. */
const HASHED = (
  i: InstanceRow,
): ReadonlyArray<string | number | boolean | null> => [
  i.calendarVersionId,
  i.localDate,
  i.shiftName,
  i.utcStart.getTime(),
  i.utcEnd.getTime(),
  i.utcOffsetStart,
  i.utcOffsetEnd,
  i.isExcluded,
  i.exclusionKind ?? null,
  i.exclusionReason ?? null,
  i.crewId ?? null,
];

const byStart = (rows: InstanceRow[]) =>
  [...rows].sort((a, b) => a.utcStart.getTime() - b.utcStart.getTime());

/** Equal content, as equal `instancesHash` values say, without serialising and hashing both sides for every date. */
export function sameInstances(a: InstanceRow[], b: InstanceRow[]): boolean {
  if (a.length !== b.length) return false;
  const left = byStart(a);
  const right = byStart(b);
  return left.every((row, i) => {
    const x = HASHED(row);
    const y = HASHED(right[i]);
    return x.every((value, k) => value === y[k]);
  });
}
