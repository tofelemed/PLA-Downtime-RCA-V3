/** The plan version's half-open UTC validity window `[from, to)`. */
export interface PlanWindow {
  from: string;
  to: string;
}

/**
 * The window the selector and the steps read: the plan's, or open bounds (null) while the shown period lies outside its
 * plan's window, so the unit's periods are read by date in both directions alike (owner 10.10).
 */
export interface ListWindow {
  from: string | null;
  to: string | null;
}

/** The shown period's identity on the server. */
export interface PeriodSpan {
  unitId: string;
  utcStart: string;
  utcEnd: string;
}

/** `GET /period-summaries` parameters (server overlap semantics; ascending `utcStart` unless `sort` says otherwise). */
export interface NeighbourQuery {
  unitIds: string[];
  from?: string;
  to?: string;
  limit: number;
  sort?: '-utcStart';
}

/**
 * The next period: the first one of the unit overlapping `[utcEnd, plan end)` — the shown period ends at
 * `utcEnd` and so is not part of it (half-open). Null when the period ends at or after the plan end. Without a plan
 * bound (owner 10.10) the far bound is left out: the unit's next period by date.
 */
export function nextPeriodQuery(period: PeriodSpan, window: ListWindow): NeighbourQuery | null {
  if (window.to !== null && Date.parse(period.utcEnd) >= Date.parse(window.to)) return null;
  return { unitIds: [period.unitId], from: period.utcEnd, ...(window.to !== null ? { to: window.to } : {}), limit: 1 };
}

/**
 * The previous period: the latest one of the unit overlapping `[plan start, utcStart)`, newest first
 * (`sort=-utcStart`, one row) — exact however long the gap before the shown period is. Without a plan bound the far
 * bound is left out.
 */
export function previousPeriodQuery(period: PeriodSpan, window: ListWindow): NeighbourQuery | null {
  if (window.from !== null && Date.parse(period.utcStart) <= Date.parse(window.from)) return null;
  return { unitIds: [period.unitId], ...(window.from !== null ? { from: window.from } : {}), to: period.utcStart, limit: 1, sort: '-utcStart' };
}

/** The newest row that starts before the shown period (a row overlapping its start is not a neighbour). */
export function latestBefore<T extends { periodId: string; utcStart: string }>(rows: readonly T[], period: PeriodSpan & { periodId: string }): T | null {
  return rows.find((row) => row.periodId !== period.periodId && Date.parse(row.utcStart) < Date.parse(period.utcStart)) ?? null;
}
